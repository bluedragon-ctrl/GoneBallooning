import * as THREE from 'three';
import { CFG } from '../config';
import { GIANTS, HERDS, SPECIES, within } from '../data/animals';
import { LODGES, SHORE, SHORE_HERDS } from '../data/shores';
import { SCHOOLS } from '../data/fish';
import { BIOMES, SITES } from '../data/biomes';
import { LANDMARKS, type LandmarkId } from '../data/landmarks';
import { WEATHER, type WeatherId } from '../data/windAndWeather';
import type { Stage } from '../render/stage';
import type { WorldView } from '../render/worldView';
import type { Cascade } from '../sim/falls';
import { cellsWithin, mix } from '../sim/math';
import type { RiverPoint } from '../sim/rivers';
import type { Peak } from '../sim/peaks';
import { SOUTH, skyPath, skyWay } from '../sim/sun';
import { nightAt } from '../sim/aurora';
import { along } from '../sim/fish';
import { SIGHTS, PLANETS } from '../data/nightSky';
import { DAY_SECONDS, nextTimeAt } from '../sim/time';
import type { Simulation } from '../sim/simulation';
import { weatherStateOf } from '../sim/weather';
import { Pointer } from './pointer';

const BESIDE = 'Beside a wind river', INSIDE = 'In a wind river', SUNNY = 'Sunny slope, 14:00', LIGHTS = 'Northern lights', FALL = 'Waterfall', HIGH_FALL = 'Very high waterfall', PLUMES = 'Snow plumes', SEA = 'Sea of mist', GLOWING = 'Glowing peaks', CAP = 'Cloud cap', RINGS = 'Shadow on the mist', TARN = 'Mountain lake', GREEN = 'Green mist', EAGLE = 'Fishing eagle';

const MOUNTAINS = BIOMES.findIndex((b) => b.name === 'Mountains');

/** Distances that can be tried out. They last until the page is loaded again; the numbers to keep are in config.ts. */
const W = CFG.world, DISTANCES: { name: string; about: string; least: number; most: number; get: () => number; set: (v: number) => void }[] = [
  { name: 'Trees high to mid', about: 'From the camera. No effect beyond the distance of near land.', least: 50, most: 800, get: () => W.plain.trees, set: (v) => { W.plain.trees = v; } },
  { name: 'Simple tree shadows', about: 'From the camera, for trees with a mid model. No effect beyond the distance of near land.', least: 50, most: 800, get: () => W.plain.shadows, set: (v) => { W.plain.shadows = v; } },
  { name: 'Near land', about: 'From the balloon. Fine ground, small plants, leaning trees, and the high model of trees without a mid one end here.', least: 200, most: 800, get: () => W.near, set: (v) => { W.near = v; } },
  { name: 'Middle land', about: 'From the balloon. Middle ground and the mid model of trees end here.', least: 200, most: 1500, get: () => W.mid, set: (v) => { W.mid = v; } },
];

export interface DebugState {
  /** Simulation steps per normal step. */
  speed: number;
}

/** Tools for testing. Loaded in development builds, when switched on in the settings, or with ?debug in the address. */
export function createDebug(sim: Simulation, view: WorldView, stage: Stage, state: DebugState, press: Record<string, () => void>) {
  const box = document.createElement('div');
  box.id = 'debug';
  box.className = 'hud card';
  const options = (names: string[]) => names.map((n) => `<option>${n}</option>`).join('');
  box.innerHTML = `<h2>Debug</h2>
    <label>Go to<select id="d-place"><option value="">…</option>${options([...BIOMES, ...SITES].map((b) => b.name).concat('Lake', 'River', 'Stream', BESIDE, INSIDE, SUNNY, LIGHTS, FALL, HIGH_FALL, TARN, SEA, RINGS, GLOWING, PLUMES, CAP, GREEN))}</select></label>
    <label>Landmark<select id="d-landmark"><option value="">…</option>${Object.entries(LANDMARKS).map(([id, k]) => `<option value="${id}">${k.name} (${k.rarity})</option>`).join('')}</select></label>
    <label>Animals<select id="d-animals"><option value="">…</option>${options([...GIANTS.map((g) => SPECIES[g.id].name), ...Object.values(HERDS).flat().map((h) => h.name), ...SHORE_HERDS.map((k) => k.name)].filter((n, i, all) => all.indexOf(n) === i).concat(LODGES.beavers.name, EAGLE, SCHOOLS.map((k) => k.name)))}</select></label>
    <label>Night sky<select id="d-sky"><option value="">…</option>${options(['Moon', 'Comet', 'Great comet', 'Many shooting stars', ...sim.nightSky.planets.map((p) => PLANETS[p.id].name), ...sim.nightSky.sights.map((s) => SIGHTS[s.id].name)])}</select></label>
    <label>Weather<select id="d-weather"><option value="">by seed</option>${options(Object.keys(WEATHER))}</select></label>
    <label>Hour<input id="d-hour" type="range" min="0" max="23.75" step="0.25"></label>
    <label class="check"><input id="d-layers" type="checkbox">Show wind layers</label>
    <label class="check"><input id="d-pointer" type="checkbox">Distance at the cursor</label>
    <label class="check"><input id="d-follow" type="checkbox" checked>Looking glass follows</label>
    <details><summary>Detail distances</summary>${DISTANCES.map(({ name, about, least, most }, i) => `<label title="${about}"><span>${name} <b></b></span><input data-distance="${i}" type="range" min="${least}" max="${most}" step="10"></label>`).join('')}<button id="d-distances" type="button">Reset distances</button></details>
    <div>F fast, T +2 hours, N weather</div><pre></pre>`;
  document.body.append(box);
  const get = <T extends HTMLElement>(id: string) => box.querySelector<T>('#' + id)!;
  const place = get<HTMLSelectElement>('d-place'), landmark = get<HTMLSelectElement>('d-landmark'), weather = get<HTMLSelectElement>('d-weather'), hour = get<HTMLInputElement>('d-hour'), layers = get<HTMLInputElement>('d-layers'), pointer = get<HTMLInputElement>('d-pointer'), info = box.querySelector('pre')!, pointed = new Pointer(sim, view, stage);

  const distances = [...box.querySelectorAll<HTMLInputElement>('[data-distance]')], usual = DISTANCES.map((d) => d.get());
  const showDistances = () => distances.forEach((input, i) => {
    input.value = String(DISTANCES[i].get());
    input.parentElement!.querySelector('b')!.textContent = `${input.value} m`;
  });
  distances.forEach((input, i) => {
    input.addEventListener('input', () => { DISTANCES[i].set(Number(input.value)); showDistances(); });
    input.addEventListener('pointerup', () => input.blur()); // or the keys of the panel would not work
  });
  get('d-distances').addEventListener('click', (e) => {
    DISTANCES.forEach((d, i) => d.set(usual[i]));
    showDistances();
    (e.currentTarget as HTMLElement).blur();
  });
  showDistances();

  const setWeather = (id: string) => {
    sim.weatherOverride = (id || null) as WeatherId | null;
    if (id) Object.assign(sim.weather, weatherStateOf(id as WeatherId));
    weather.value = id;
  };
  /** To the nearest wind river, at its height. Beside it means where the wind then blows the balloon into it. */
  const goToRiver = (inside: boolean) => {
    const { x, z } = sim.balloon, [near] = sim.rivers.near(x, z, 2 * CFG.rivers.spacing), free = { x: 0, z: 0 };
    let p: RiverPoint = near, across = 0;
    for (let i = 0; i < 80; i++) {
      sim.wind.at(p.x, p.z, p.y, sim.time, sim.weather.wind, free);
      across = free.z * p.dx - free.x * p.dz;
      if (inside || Math.abs(across) > 5) break;
      p = sim.rivers.along(near.river, p, 40);
    }
    const off = inside ? 0 : -Math.sign(across) * 260, px = p.x - p.dz * off, pz = p.z + p.dx * off;
    sim.teleport(px, pz, p.y - sim.land.surface(px, pz));
    const lookX = p.dx + (p.x - px) / 200, lookZ = p.dz + (p.z - pz) / 200;
    view.rig.showBalloon(Math.atan2(-lookX, -lookZ));
    view.settle();
  };
  /** A hill with strong sun lift under a clear sky, with the balloon low above it. */
  const goToSun = () => {
    const { x, z } = sim.balloon;
    setWeather('clear');
    sim.time = nextTimeAt(sim.time, 14);
    for (let i = 20; i < 40000; i++) {
      const a = i * 2.4, r = 40 * Math.sqrt(i), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (sim.land.at(px, pz).mount > 0.05 || sim.sunLift(px, pz, sim.land.surface(px, pz) + 30) < 1.6) continue;
      sim.teleport(px, pz, 30);
      view.settle();
      return;
    }
  };
  /** To the next night with strong northern lights, over snow. */
  const goToLights = () => {
    const strong = (CFG.aurora.faint + CFG.aurora.strong) / 2;
    setWeather('clear');
    sim.time = nextTimeAt(sim.time, 23);
    for (let i = 0; i < 1000 && sim.aurora.strengthOf(nightAt(sim.time)) < strong; i++) sim.time += DAY_SECONDS;
    goTo('Snowfield');
    view.rig.yaw = 0; // north
    view.rig.pitch = -0.1;
    view.rig.cut();
  };
  /** Over the nearest great marsh, in the next night whose mist is green there. */
  const goToGreenMist = () => {
    const { x, z } = sim.balloon;
    for (let i = 1; i < 60000; i++) {
      const r = 150 * Math.sqrt(i), px = x + Math.cos(i * 2.4) * r, pz = z + Math.sin(i * 2.4) * r;
      if ([[0, 0], [400, 0], [-400, 0], [0, 400], [0, -400]].some(([a, b]) => sim.land.at(px + a, pz + b).greatMarsh < 0.8)) continue;
      setWeather('clear');
      sim.time = nextTimeAt(sim.time, 0.5);
      for (let n = 0; n < 400 && sim.marshAir.green(sim.time, px, pz) < 1; n++) sim.time += DAY_SECONDS;
      sim.teleport(px, pz, 60);
      view.settle();
      return;
    }
  };
  const nearestOf = <T extends { x: number; z: number }>(pick: (c: Cascade) => readonly T[]) => {
    const { x, z } = sim.balloon, away = (p: T) => Math.hypot(p.x - x, p.z - z);
    for (let reach = 3000; reach < 50000; reach *= 2) {
      const [p] = sim.land.falls.within(x, z, reach).flatMap(pick).filter((p) => away(p) > 250).sort((p, q) => away(p) - away(q));
      if (p) return p;
    }
  };
  /** In front of the nearest waterfall at least this high. */
  const goToFall = (least: number) => {
    const f = nearestOf((c) => c.falls.filter((f) => f.top - f.foot >= least));
    if (!f) return;
    const away = 60 + 1.3 * (f.top - f.foot), x = f.x + f.dx * away, z = f.z + f.dz * away;
    sim.teleport(x, z, Math.max(12, mix(f.foot, f.top, 0.6) - sim.land.surface(x, z)));
    view.rig.showBalloon(Math.atan2(f.dx, f.dz));
    view.settle();
    return f;
  };
  const goToTarn = () => {
    const t = nearestOf((c) => (c.tarn ? [c.tarn] : []));
    if (!t) return;
    sim.teleport(t.x, t.z + t.r + 60, Math.max(20, t.y + 35 - sim.land.surface(t.x, t.z + t.r + 60)));
    view.rig.showBalloon(0);
    view.settle();
    return t;
  };
  /** The best place around for a sight of the mountain air, at its hour and in its weather. */
  const goToPeaks = (name: string) => {
    const b = sim.balloon, { cell } = CFG.peaks, i0 = Math.floor(b.x / cell), j0 = Math.floor(b.z / cell), near: Peak[] = [];
    for (let i = -25; i <= 25; i++) for (let j = -25; j <= 25; j++) {
      const p = sim.peaks.in(i0 + i, j0 + j);
      if (p && p.white > 15) near.push(p);
    }
    const away = (p: Peak) => Math.hypot(p.x - b.x, p.z - b.z);
    near.sort((p, q) => away(p) - away(q));
    setWeather(name === CAP || name === PLUMES ? 'cloudy' : 'clear');
    sim.time = nextTimeAt(sim.time, { [SEA]: 6.9, [RINGS]: 7.2, [GLOWING]: 19.2, [PLUMES]: 12, [CAP]: 11 }[name]!);
    const w = { x: 0, y: 0, z: 0 }, speed = (p: Peak) => { sim.windAt(p.x, p.z, p.h + CFG.peaks.wind, w); return Math.hypot(w.x, w.z); };
    const show = (x: number, z: number, y: number, atX: number, atZ: number, down: number) => {
      sim.teleport(x, z, Math.max(25, y - sim.land.surface(x, z)));
      view.rig.showBalloon(Math.atan2(x - atX, z - atZ), down);
      view.settle();
    };
    if (name === SEA || name === RINGS) {
      for (let i = 0; i < 40 && !sim.mountainAir.sea(sim.time); i++) sim.time += DAY_SECONDS;
      // look down on a low valley with the sun behind
      const { along } = skyPath(sim.hour), sx = Math.cos(along * Math.PI), sy = Math.sin(along * Math.PI) * 0.85, l = Math.hypot(sx, SOUTH), rise = sy / l;
      for (const p of near) for (let k = 0; k < 16; k++) {
        const a = (k / 8) * Math.PI, r = k % 2 ? 350 : 600, vx = p.x + r * Math.cos(a), vz = p.z + r * Math.sin(a), low = sim.land.bare.at(vx, vz).h, d = 330;
        if (low < 2 || low > 60 || sim.land.nameAt(vx, vz) !== 'Mountains' || [0, 1, 2, 3].some((q) => sim.land.at(vx + 200 * Math.cos(q * 1.57), vz + 200 * Math.sin(q * 1.57)).biome[MOUNTAINS] < 0.9) || [90, 180, 270].some((e) => Math.abs(sim.land.bare.at(vx + e * Math.cos(e), vz + e * Math.sin(e)).h - low) > 45)) continue;
        const at = (e: number) => [vx + (sx / l) * e, vz + (SOUTH / l) * e] as const, y = low + 50 + d * rise;
        if ([0.2, 0.4, 0.6, 0.8, 1].some((e) => sim.land.bare.at(...at(e * d)).h > low + 35 + e * d * rise)) continue;
        return show(...at(d), y, vx, vz, name === SEA ? 0.12 : 0.3);
      }
      return;
    }
    if (name === CAP) for (let i = 0; i < 60; i++, sim.time += DAY_SECONDS / 24) if (sim.hour > 7 && sim.hour < 18 && near.some((p) => sim.mountainAir.cap(p, sim.time, speed(p), sim.weather.cover, 0) > 0.7)) break;
    const p = name === CAP ? near.find((p) => sim.mountainAir.cap(p, sim.time, speed(p), sim.weather.cover, 0) > 0.7) : name === PLUMES ? near.slice(0, 60).sort((p, q) => speed(q) - speed(p))[0] : near[0];
    if (!p) return;
    speed(p);
    const side = name === GLOWING ? [-0.8, 0.6] : [-w.z / Math.hypot(w.x, w.z), w.x / Math.hypot(w.x, w.z)]; // across the wind, or with the sun behind
    show(p.x + side[0] * 420, p.z + side[1] * 420, p.h - 20, p.x - side[1] * 90, p.z + side[0] * 90, 0); // beside the balloon
  };
  const goTo = (name: string) => {
    const { x, z } = sim.balloon;
    if ([PLUMES, SEA, GLOWING, CAP, RINGS].includes(name)) return goToPeaks(name);
    if (name === BESIDE || name === INSIDE) return goToRiver(name === INSIDE);
    if (name === SUNNY) return goToSun();
    if (name === LIGHTS) return goToLights();
    if (name === FALL || name === HIGH_FALL) return goToFall(name === HIGH_FALL ? 60 : 10);
    if (name === TARN) return goToTarn();
    if (name === GREEN) return goToGreenMist();
    const type = SITES.findIndex((q) => q.name === name), away = (p: { x: number; z: number }) => Math.hypot(p.x - x, p.z - z);
    // small biomes have known places; a search for their name could miss rare ones
    if (type >= 0) for (let reach = 2000; reach < 40000; reach *= 2) {
      const [p] = sim.land.sitesWithin(x, z, reach).filter((q) => q.type === type && away(q) > 300 && sim.land.nameAt(q.x, q.z) === name).sort((p, q) => away(p) - away(q));
      if (!p) continue;
      sim.teleport(p.x, p.z + 1.2 * p.r, 40);
      view.settle();
      return;
    }
    for (let i = 1; i < 40000; i++) {
      const a = i * 2.4, r = 60 * Math.sqrt(i), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (sim.land.nameAt(px, pz) !== name) continue;
      sim.teleport(px, pz, 40);
      view.settle();
      return;
    }
  };
  /** Beside the nearest landmark of a kind, looking at it. */
  const goToLandmark = (kind: LandmarkId, away = 260, above = 60) => {
    const b = sim.balloon, far = (l: { x: number; z: number }) => Math.hypot(l.x - b.x, l.z - b.z);
    for (let reach = 1500; reach < 60000; reach *= 2) {
      const [l] = sim.landmarks.around(b.x, b.z, reach).filter((v) => v.kind === kind && far(v) > away + 20).sort((p, q) => far(p) - far(q));
      if (!l) continue;
      const x = l.x + away * Math.sin(l.turn + 0.5), z = l.z + away * Math.cos(l.turn + 0.5);
      sim.teleport(x, z, Math.max(20, l.y + above - sim.land.surface(x, z)));
      view.rig.showBalloon(l.turn + 0.5);
      view.settle();
      return l;
    }
  };
  /** Low over the nearest school of fish of this name. */
  const goToFish = (name: string) => {
    const b = sim.balloon, far = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z);
    for (let reach = 400; reach < 13000; reach *= 2) {
      const [s] = sim.fishes.within(b.x, b.z, reach).filter((q) => q.kind.name === name && far(q) > 60).sort((p, q) => far(p) - far(q));
      if (!s) continue;
      const at = along(s, sim.time + 8, 0, { x: 0, z: 0, dir: 0 });
      sim.teleport(at.x, at.z + 14, 12);
      view.rig.showBalloon(0.35, 0.6);
      view.settle();
      return;
    }
  };
  /** To the nearest shore with this herd, or the nearest lodge or fishing eagle. */
  const goToShore = (name: string) => {
    const b = sim.balloon, S = SHORE.cell, kind = SHORE_HERDS.find((k) => k.name === name), first = kind?.of[0][0], far = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z);
    const hours = name === EAGLE ? [8, 17] as const : kind ? kind.hours ?? [0, 24] : LODGES.beavers.hours!;
    if (!within(hours, sim.hour)) sim.time = nextTimeAt(sim.time, hours[0] + 0.3);
    let spots: { x: number; z: number }[] = [];
    for (let reach = 600; reach < 40000 && !spots.length; reach *= 2) {
      if (name === EAGLE) spots = sim.shores.eagles(b.x, b.z, reach);
      else if (!kind) spots = sim.shores.lodges(b.x, b.z, reach);
      else for (const [i, j] of cellsWithin(b.x, b.z, reach, S)) {
        const met = sim.shores.herdAt(i, j, sim.hour);
        if (met && met.ids[0] === first) spots.push(met.shore.bank);
      }
      spots = spots.filter((p) => far(p) > 80).sort((p, q) => far(p) - far(q));
    }
    if (!spots.length) return;
    const away = name === EAGLE ? 80 : 48;
    sim.teleport(spots[0].x, spots[0].z + away, 20);
    view.rig.showBalloon(0);
    view.settle();
  };
  /** A herd is put beside the balloon. To a giant it travels, at its hour and in its weather. */
  const goToAnimals = (name: string) => {
    const b = sim.balloon, n = GIANTS.findIndex((g) => SPECIES[g.id].name === name), S = CFG.animals.giants.cell;
    if (SCHOOLS.some((k) => k.name === name)) return goToFish(name);
    if (name === EAGLE || name === LODGES.beavers.name || (name !== 'Ducks' && SHORE_HERDS.some((k) => k.name === name))) return goToShore(name);
    if (n < 0) {
      const kind = Object.values(HERDS).flat().find((h) => h.name === name), a = view.rig.yaw;
      if (kind) sim.wildlife.add(b.x - Math.sin(a) * 35, b.z - Math.cos(a) * 35, kind.of.flatMap(([id, , most]) => Array<string>(most).fill(id)), Math.random);
      return;
    }
    const i0 = Math.floor(b.x / S), j0 = Math.floor(b.z / S);
    let best = Infinity, spot = { x: 0, z: 0 };
    for (let reach = 2; best === Infinity && reach < 40; reach *= 2) for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const p = sim.wildlife.giantIn(i0 + i, j0 + j, n), d = p ? Math.hypot(p.x - b.x, p.z - b.z) : Infinity;
      if (!p || d >= best) continue;
      best = d;
      spot = p;
    }
    if (best === Infinity) return;
    if (GIANTS[n].clear) setWeather('clear');
    sim.time = nextTimeAt(sim.time, (GIANTS[n].hours[0] + 3) % 24);
    const { deep } = SPECIES[GIANTS[n].id];
    if (deep) sim.teleport(spot.x, spot.z + 26, 24); // seen from above
    else sim.teleport(spot.x, spot.z + 60, Math.max(22, sim.land.ground(spot.x, spot.z) + 14 - sim.land.surface(spot.x, spot.z + 60))); // level with a ledge
    view.rig.showBalloon(deep ? 0.4 : 0, deep ? 0.6 : 0.1);
    view.settle();
  };
  /** Aims the glass at something in the night sky, in the next clear night in which it stands well. */
  const goToSky = (name: string) => {
    const { nightSky } = sim, planet = nightSky.planets.find((p) => PLANETS[p.id].name === name), sight = nightSky.sights.find((s) => SIGHTS[s.id].name === name), at = { x: 0, y: 0, z: 0 };
    const look = () => {
      if (name === 'Moon') return skyWay(sim.hour, at);
      if (planet) return nightSky.wayTo(nightSky.planetAt(planet, sim.time), sim.time, at);
      if (sight) return nightSky.wayTo(sight, sim.time, at);
      if (name === 'Many shooting stars') {
        const middle = nightSky.showerOf(nightAt(sim.time));
        return middle ? nightSky.wayTo(middle, sim.time, at) : undefined;
      }
      const c = nightSky.cometOf(nightAt(sim.time));
      if (!c || c.strength < 1 || (name === 'Great comet' && !c.great)) return;
      const a = nightSky.cometCompass(c, sim.time), h = c.height + 0.12;
      return Object.assign(at, { x: Math.sin(a) * Math.cos(h), y: Math.sin(h), z: -Math.cos(a) * Math.cos(h) });
    };
    setWeather('clear');
    sim.time = nextTimeAt(sim.time, 22.5);
    let p = look();
    for (let i = 0; i < 1000 && (!p || p.y < 0.25 || p.y > 0.8); i++, p = look()) sim.time += DAY_SECONDS;
    if (!p) return;
    if (name === 'Many shooting stars') { // these need a wide view
      view.rig.setView('basket');
      view.rig.turn(Math.atan2(-p.x, -p.z) - view.rig.yaw, -Math.asin(p.y) - view.rig.pitch);
      return;
    }
    view.rig.setView('glass');
    view.rig.glass.zoom = sight ? SIGHTS[sight.id].zoom : planet || name === 'Moon' ? CFG.glass.zoom.most : 2;
    view.rig.glass.aim(Math.atan2(-p.x, -p.z), -Math.asin(p.y));
    view.rig.yaw = view.rig.glass.yaw;
  };
  const night = get<HTMLSelectElement>('d-sky');
  night.onchange = () => { goToSky(night.value); night.value = ''; night.blur(); };
  const animals = get<HTMLSelectElement>('d-animals');
  animals.onchange = () => { goToAnimals(animals.value); animals.value = ''; animals.blur(); };
  landmark.onchange = () => { goToLandmark(landmark.value as LandmarkId); landmark.value = ''; landmark.blur(); };
  place.onchange = () => { goTo(place.value); place.value = ''; place.blur(); };
  weather.onchange = () => { setWeather(weather.value); weather.blur(); };
  hour.oninput = () => { sim.time = nextTimeAt(sim.time, +hour.value); };
  hour.onchange = () => hour.blur();
  layers.onchange = () => layers.blur();
  const follow = get<HTMLInputElement>('d-follow');
  follow.onchange = () => { view.rig.glass.follow(follow.checked); follow.blur(); };
  pointer.onchange = () => pointer.blur();
  press.KeyT = () => { if (!box.hidden) sim.time = nextTimeAt(sim.time, (sim.hour + 2) % 24); };
  press.KeyN = () => {
    if (box.hidden) return;
    const ids = Object.keys(WEATHER);
    setWeather(ids[(ids.indexOf(sim.weatherId) + 1) % ids.length]);
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !box.hidden && !e.ctrlKey && !(document.activeElement instanceof HTMLInputElement)) state.speed = CFG.debugFastForward; });
  addEventListener('keyup', (e) => { if (e.code === 'KeyF') state.speed = 1; });
  addEventListener('blur', () => { state.speed = 1; });

  const arrows = CFG.wind.heights.map((_, i) => {
    const a = new THREE.ArrowHelper(undefined, undefined, 1, new THREE.Color().setHSL(i / CFG.wind.heights.length, 0.8, 0.5));
    a.visible = false;
    stage.scene.add(a);
    return a;
  });
  const dir = new THREE.Vector3(), w = { x: 0, y: 0, z: 0 };
  let wait = 0, frames = 0, time = 0, worst = 0;
  return {
    /** Its keys only work while it is shown. */
    show(on: boolean): void {
      box.hidden = !on;
      if (!on) state.speed = 1;
    },
    sim, view, stage, setWeather, goTo, goToLandmark, goToAnimals,
    update(dt: number, workMs: number): void {
      const b = sim.balloon;
      pointed.update(dt, pointer.checked && !box.hidden);
      arrows.forEach((a, i) => {
        a.visible = layers.checked && !box.hidden;
        if (!a.visible) return;
        sim.windAt(b.x, b.z, Math.max(CFG.wind.heights[i], sim.land.surface(b.x, b.z)), w);
        const speed = Math.hypot(w.x, w.y, w.z) || 1;
        a.position.set(b.x - view.origin.x, Math.max(CFG.wind.heights[i], 2), b.z - view.origin.z);
        a.setDirection(dir.set(w.x / speed, w.y / speed, w.z / speed));
        a.setLength(speed * 4, 6, 4);
      });
      frames++;
      time += dt;
      worst = Math.max(worst, workMs);
      if ((wait -= dt) > 0) return;
      const { render, memory } = stage.renderer.info;
      info.textContent = `${Math.round(frames / time)} fps, worst frame ${worst.toFixed(1)} ms\n${render.calls} draws, ${(render.triangles / 1000).toFixed(0)}k triangles\n${view.chunks.count} chunks, ${memory.geometries} geometries\n${sim.wildlife.herds.size} herds, heat ${b.heat.toFixed(2)}, burner ${Math.round(b.power * 100)}%\nat ${Math.round(b.x)}, ${Math.round(b.z)}`;
      if (document.activeElement !== hour) hour.value = String(sim.hour);
      wait = 0.5;
      frames = time = worst = 0;
    },
  };
}
