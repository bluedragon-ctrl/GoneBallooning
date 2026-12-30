import * as THREE from 'three';
import { CFG } from '../config';
import { GIANTS, HERDS, SPECIES, within } from '../data/animals';
import { LODGES, SHORE, SHORE_HERDS } from '../data/shores';
import { AIR_BIRDS, WANDERERS } from '../data/smallLife';
import { SCHOOLS } from '../data/fish';
import { BIOMES, SITES } from '../data/biomes';
import { LANDMARKS, type LandmarkId } from '../data/landmarks';
import { VILLAGES } from '../data/villages';
import { WEATHER, type WeatherId } from '../data/windAndWeather';
import type { Stage } from '../render/stage';
import type { WorldView } from '../render/worldView';
import type { Cascade } from '../sim/falls';
import { cellsWithin, mix, nearest } from '../sim/math';
import { direction } from '../sim/nightSky';
import type { RiverPoint } from '../sim/rivers';
import type { Peak } from '../sim/peaks';
import { SOUTH, skyPath, skyWay } from '../sim/sun';
import { nightAt } from '../sim/aurora';
import { along } from '../sim/fish';
import { SIGHTS, PLANETS } from '../data/nightSky';
import { dayAt, DAY_SECONDS, hourAt, nextTimeAt } from '../sim/time';
import type { Simulation } from '../sim/simulation';
import { weatherStateOf } from '../sim/weather';
import { Pointer } from './pointer';

const BESIDE = 'Beside a wind river', INSIDE = 'In a wind river', SUNNY = 'Sunny slope, 14:00', NIGHT_WIND = 'Night wind, 23:00', DAY_WIND = 'Day wind, 13:00', BREEZE = 'Lake breeze, 14:00', FRONT = 'Gust front, before a storm', LIGHTS = 'Northern lights', FALL = 'Waterfall', HIGH_FALL = 'Very high waterfall', PLUMES = 'Snow plumes', SEA = 'Sea of mist', GLOWING = 'Glowing peaks', CAP = 'Cloud cap', WAVE = 'Mountain wave', UPDRAFT = 'Storm updraft', ROUGH = 'Rough air', PASS = 'Rough narrow pass', GUST = 'Sinking gust', RINGS = 'Shadow on the mist', TARN = 'Mountain lake', GREEN = 'Green mist', RAINBOW = 'Rainbow, low sun', HIGH_BOW = 'Rainbow from high up, noon', MOONBOW = 'Moonbow', FOGBOW = 'Fogbow', FAR_RAIN = 'Rain on its way', FAR_STORM = 'Lightning far away, night', EAGLE = 'Fishing eagle';

const MOUNTAINS = BIOMES.findIndex((b) => b.name === 'Mountains');

/** Distances that can be tried out. They last until the page is loaded again; the numbers to keep are in config.ts. */
const W = CFG.world, DISTANCES: { name: string; about: string; least: number; most: number; get: () => number; set: (v: number) => void }[] = [
  { name: 'Trees high to mid', about: 'From the camera. No effect beyond the distance of near land.', least: 50, most: 800, get: () => W.plain.trees, set: (v) => { W.plain.trees = v; } },
  { name: 'Simple tree shadows', about: 'From the camera, for trees with a mid model. No effect beyond the distance of near land.', least: 50, most: 800, get: () => W.plain.shadows, set: (v) => { W.plain.shadows = v; } },
  { name: 'Near land', about: 'From the balloon. Fine ground, small plants, leaning trees, and the high model of trees without a mid one end here.', least: 200, most: 800, get: () => W.near, set: (v) => { W.near = v; } },
  { name: 'Middle land', about: 'From the balloon. Middle ground and the mid model of trees end here.', least: 200, most: 1500, get: () => W.mid, set: (v) => { W.mid = v; } },
];

const TOUCHES: Record<keyof WorldView['touches'], string> = { dither: 'Smooth shades (dithering)', flare: 'Sun flare', beams: 'Sunbeams' };

export interface DebugState {
  /** Simulation steps per normal step. */
  speed: number;
}

/** Tools for testing. Loaded in development builds, when switched on in the settings, or with ?debug in the address. */
const WANDERER_IDS = Object.keys(WANDERERS) as (keyof typeof WANDERERS)[];

export function createDebug(sim: Simulation, view: WorldView, stage: Stage, state: DebugState, press: Record<string, () => void>) {
  const box = document.createElement('div');
  box.id = 'debug';
  box.className = 'hud card';
  const options = (names: string[]) => names.map((n) => `<option>${n}</option>`).join('');
  box.innerHTML = `<h2>Debug</h2>
    <label>Go to<select id="d-place"><option value="">…</option>${options([...BIOMES, ...SITES].map((b) => b.name).concat('Lake', 'River', 'Stream', BESIDE, INSIDE, SUNNY, NIGHT_WIND, DAY_WIND, BREEZE, FRONT, LIGHTS, FALL, HIGH_FALL, TARN, SEA, RINGS, GLOWING, PLUMES, CAP, WAVE, ROUGH, PASS, GUST, UPDRAFT, GREEN, RAINBOW, HIGH_BOW, MOONBOW, FOGBOW, FAR_RAIN, FAR_STORM))}</select></label>
    <label>Village<select id="d-village"><option value="">…</option>${Object.keys(VILLAGES).map((home) => `<option>${home}</option>`).join('')}</select></label>
    <label>Landmark<select id="d-landmark"><option value="">…</option>${Object.entries(LANDMARKS).map(([id, k]) => `<option value="${id}">${k.name} (${k.rarity})</option>`).join('')}</select></label>
    <label>Animals<select id="d-animals"><option value="">…</option>${options([...GIANTS.map((g) => SPECIES[g.id].name), ...Object.values(HERDS).flat().map((h) => h.name), ...SHORE_HERDS.map((k) => k.name)].filter((n, i, all) => all.indexOf(n) === i).concat(LODGES.beavers.name, EAGLE, SCHOOLS.map((k) => k.name), WANDERER_IDS.map((id) => AIR_BIRDS[id].name)))}</select></label>
    <label>Night sky<select id="d-sky"><option value="">…</option>${options(['Moon', 'Comet', 'Great comet', 'Many shooting stars', ...sim.nightSky.planets.map((p) => PLANETS[p.id].name), ...sim.nightSky.sights.map((s) => SIGHTS[s.id].name)])}</select></label>
    <label>Weather<select id="d-weather"><option value="">by seed</option>${options(Object.keys(WEATHER))}</select></label>
    <label>Hour<input id="d-hour" type="range" min="0" max="23.75" step="0.25"></label>
    <label>Balloon, points left<input id="d-points" type="range" min="0" max="100" step="1"></label>
    <label class="check"><input id="d-layers" type="checkbox">Show wind layers</label>
    <label class="check"><input id="d-pointer" type="checkbox">Distance at the cursor</label>
    <label class="check"><input id="d-follow" type="checkbox" checked>Looking glass follows</label>
    ${Object.entries(TOUCHES).map(([id, name]) => `<label class="check"><input data-touch="${id}" type="checkbox" checked>${name}</label>`).join('\n    ')}
    <details><summary>Detail distances</summary>${DISTANCES.map(({ name, about, least, most }, i) => `<label title="${about}"><span>${name} <b></b></span><input data-distance="${i}" type="range" min="${least}" max="${most}" step="10"></label>`).join('')}<button id="d-distances" type="button">Reset distances</button></details>
    <div>F fast, T +2 hours, N weather</div><pre></pre>`;
  document.body.append(box);
  const get = <T extends HTMLElement>(id: string) => box.querySelector<T>('#' + id)!;
  const weather = get<HTMLSelectElement>('d-weather'), hour = get<HTMLInputElement>('d-hour'), layers = get<HTMLInputElement>('d-layers'), pointer = get<HTMLInputElement>('d-pointer'), info = box.querySelector('pre')!, pointed = new Pointer(sim, view, stage);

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
  type Spot = { x: number; z: number };
  const fromBalloon = (p: Spot) => Math.hypot(p.x - sim.balloon.x, p.z - sim.balloon.z);
  const arrive = (x: number, z: number, above: number) => {
    sim.teleport(x, z, above);
    view.settle();
  };
  /** The nearest of what find gives, farther than least, looking ever farther away: from one reach, doubled each time, up to another. */
  const search = <T extends Spot>(from: number, to: number, least: number, find: (reach: number) => readonly T[]): T | undefined => {
    for (let reach = from; reach < to; reach *= 2) {
      const [p] = nearest(find(reach).filter((q) => fromBalloon(q) > least), sim.balloon, 1);
      if (p) return p;
    }
  };
  /** The first place that suits on a spiral around the balloon, whose turns lie farther apart the larger step is, metres. */
  const spiral = (from: number, most: number, step: number, suits: (x: number, z: number) => boolean): Spot | undefined => {
    const { x, z } = sim.balloon;
    for (let i = from; i < most; i++) {
      const r = step * Math.sqrt(i), px = x + Math.cos(i * 2.4) * r, pz = z + Math.sin(i * 2.4) * r;
      if (suits(px, pz)) return { x: px, z: pz };
    }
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
    setWeather('clear');
    sim.time = nextTimeAt(sim.time, 14);
    const p = spiral(20, 40000, 40, (x, z) => sim.land.at(x, z).mount <= 0.05 && sim.sunLift(x, z, sim.land.surface(x, z) + 30) >= 1.6);
    if (p) arrive(p.x, p.z, 30);
  };
  /** Low in a long valley with a strong night or day wind, looking the way it blows. */
  const goToDaily = (night: boolean) => {
    setWeather('clear');
    Object.assign(sim.weather, weatherStateOf('clear'));
    sim.time = nextTimeAt(sim.time, night ? 23 : 13);
    const w = { x: 0, y: 0, z: 0 }, high = 35;
    const p = spiral(1, 40000, 90, (x, z) => {
      // still strong a kilometre down the wind
      for (let k = 0; k < 10; k++) {
        const y = sim.land.surface(x, z) + high;
        if (sim.relief.daily(x, z, y, sim.daily, 1) < 0.6 || sim.rivers.at(x, z, y)) return false;
        sim.windAt(x, z, y, w);
        const v = Math.hypot(w.x, w.z);
        if (v < 2.5) return false;
        x += (w.x / v) * 100;
        z += (w.z / v) * 100;
      }
      return true;
    });
    if (!p) return;
    sim.teleport(p.x, p.z, high);
    sim.windAt(p.x, p.z, sim.balloon.y, w);
    view.rig.showBalloon(Math.atan2(-w.x, -w.z));
    view.settle();
  };
  /** To the time shortly before the next storm by day, low over this place. The gust front then arrives within a minute. */
  const goToFront = () => {
    const { before, seen } = CFG.gustFront, { x, z } = sim.balloon;
    setWeather('');
    for (let t = sim.time + before + seen; t < sim.time + 1e6; t += 60) {
      const storm = sim.nextStorm(t);
      if (!storm || storm < t || Math.abs(hourAt(storm) - 13) > 4) continue;
      sim.time = storm - before - seen;
      Object.assign(sim.weather, weatherStateOf('rain'));
      return arrive(x, z, 45);
    }
  };
  /** To the next spell of weather that has this sight, looking at it. */
  const goToShowers = (name: string) => {
    const { x, z } = sim.balloon, sun = { x: 0, y: 0, z: 0 }, look = (angle: number, pitch: number) => { view.rig.showBalloon(Math.atan2(-Math.cos(angle), -Math.sin(angle)), pitch); };
    setWeather('');
    if (name === FOGBOW) {
      sim.time = nextTimeAt(sim.time, 7.1); // goToPeaks() goes on to its hour of the same day
      while (!sim.showers.fogbow(dayAt(sim.time)) || !sim.mountainAir.sea(sim.time)) sim.time += DAY_SECONDS;
      return goToPeaks(RINGS);
    }
    for (let i = 0, spell = sim.spell!; i < 4000; i++, sim.time = spell.end + 0.01, spell = sim.spell!) {
      if (name === FAR_RAIN || name === FAR_STORM) {
        const storm = name === FAR_STORM;
        if (spell.id !== (storm ? 'rain' : 'cloudy') || spell.next !== (storm ? 'storm' : 'rain') || (storm ? Math.abs(hourAt(spell.end) - 12) < 9.5 : Math.abs(hourAt(spell.end) - 13) > 4)) continue;
        sim.time = spell.end - (storm ? CFG.lightning.around : 25);
        Object.assign(sim.weather, weatherStateOf(spell.id));
        arrive(x, z, 60);
        return look(storm ? sim.gustFront.angleOf(spell.end) + Math.PI : sim.showers.at(spell, sim.time, 0).at(-1)!.angle, -0.05);
      }
      const time = spell.start + 25;
      skyWay(hourAt(time), sun);
      const { up } = skyPath(hourAt(time));
      if (!sim.showers.clearing(spell, time) || up === (name === MOONBOW) || (name === HIGH_BOW ? sun.y < 0.75 : sun.y < 0.15 || sun.y > 0.45) || (!up && sim.nightSky.moonLit(nightAt(time)) < 0.9)) continue;
      sim.time = time;
      Object.assign(sim.weather, weatherStateOf('cloudy'));
      arrive(x, z, name === HIGH_BOW ? 330 : 50);
      return look(Math.atan2(-sun.z, -sun.x), name === HIGH_BOW ? 0.7 : -0.15);
    }
  };
  /** Low at the shore of a large lake with a full breeze, looking the way it blows. */
  const goToBreeze = () => {
    setWeather('clear');
    Object.assign(sim.weather, weatherStateOf('clear'));
    sim.time = nextTimeAt(sim.time, 14);
    const w = { x: 0, y: 0, z: 0 }, high = 30;
    const p = spiral(1, 40000, 90, (x, z) => {
      const y = sim.land.surface(x, z) + high;
      return Math.abs(sim.land.at(x, z).h) < 2 && sim.breeze(x, z, y) > 0.95 && !sim.rivers.at(x, z, y);
    });
    if (!p) return;
    sim.teleport(p.x, p.z, high);
    sim.windAt(p.x, p.z, sim.balloon.y, w);
    view.rig.showBalloon(Math.atan2(-w.x, -w.z));
    view.settle();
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
    const p = spiral(1, 60000, 150, (x, z) => [[0, 0], [400, 0], [-400, 0], [0, 400], [0, -400]].every(([a, b]) => sim.land.at(x + a, z + b).greatMarsh >= 0.8));
    if (!p) return;
    setWeather('clear');
    sim.time = nextTimeAt(sim.time, 0.5);
    for (let n = 0; n < 400 && sim.marshAir.green(sim.time, p.x, p.z) < 1; n++) sim.time += DAY_SECONDS;
    arrive(p.x, p.z, 60);
  };
  const nearestOf = <T extends Spot>(pick: (c: Cascade) => readonly T[]) => search(3000, 50000, 250, (reach) => sim.land.falls.within(sim.balloon.x, sim.balloon.z, reach).flatMap(pick));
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
    near.sort((p, q) => fromBalloon(p) - fromBalloon(q));
    setWeather(name === CAP || name === PLUMES || name === WAVE || name === ROUGH ? 'cloudy' : 'clear');
    sim.time = nextTimeAt(sim.time, { [SEA]: 6.9, [RINGS]: 7.2, [GLOWING]: 19.2, [PLUMES]: 12, [CAP]: 11, [WAVE]: 11, [ROUGH]: 11 }[name]!);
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
    if (name === WAVE) {
      // on the windward side of the best wave among the nearest tops, where the burner gives out
      const y = CFG.flight.thinAir.high - 10, rise = (p: Peak) => sim.waveLift(p.x, p.z, y), p = near.slice(0, 40).sort((p, q) => rise(q) - rise(p))[0];
      if (!p) return;
      sim.wind.at(p.x, p.z, p.h, sim.time, sim.weather.wind, w);
      const d = (0.5 * CFG.waves.lift.long) / Math.hypot(w.x, w.z);
      return show(p.x - w.x * d, p.z - w.z * d, y, p.x, p.z, 0.3);
    }
    if (name === ROUGH) {
      // before the roughest air behind the nearest tops
      const { lee } = CFG.roughAir, places = near.slice(0, 40).map((p) => {
        sim.wind.at(p.x, p.z, p.h, sim.time, sim.weather.wind, w);
        const v = Math.hypot(w.x, w.z), at = (d: number) => [p.x + (w.x / v) * d, p.z + (w.z / v) * d] as const;
        return { p, at, much: sim.roughness(...at(lee.at), p.h + 30) * (1 - Math.max(...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((k) => sim.rivers.at(...at(k * lee.at), p.h + 30)))) };
      }).sort((a, b) => b.much - a.much)[0];
      if (places) show(...places.at(0.4 * lee.at), places.p.h + 30, ...places.at(lee.at), 0.1);
      return;
    }
    const capped = (p: Peak) => sim.mountainAir.cap(p, sim.time, speed(p), sim.weather.cover, 0) > 0.7;
    if (name === CAP) for (let i = 0; i < 60; i++, sim.time += DAY_SECONDS / 24) if (sim.hour > 7 && sim.hour < 18 && near.some(capped)) break;
    const p = name === CAP ? near.find(capped) : name === PLUMES ? near.slice(0, 60).sort((p, q) => speed(q) - speed(p))[0] : near[0];
    if (!p) return;
    speed(p);
    const side = name === GLOWING ? [-0.8, 0.6] : [-w.z / Math.hypot(w.x, w.z), w.x / Math.hypot(w.x, w.z)]; // across the wind, or with the sun behind
    show(p.x + side[0] * 420, p.z + side[1] * 420, p.h - 20, p.x - side[1] * 90, p.z + side[0] * 90, 0); // beside the balloon
  };
  const goTo = (name: string) => {
    const { x, z } = sim.balloon;
    if ([PLUMES, SEA, GLOWING, CAP, WAVE, ROUGH, RINGS].includes(name)) return goToPeaks(name);
    if (name === PASS || name === GUST) {
      // a little upwind of the best place around the tops nearby
      setWeather('cloudy');
      const w = { x: 0, y: 0, z: 0 }, still = { x: 1, z: 0, power: 0 }, { cell } = CFG.peaks, i0 = Math.floor(x / cell), j0 = Math.floor(z / cell), found = { much: 0, x: 0, y: 0, z: 0 };
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) if (sim.peaks.in(i0 + i, j0 + j)) for (let k = 0; k < 64; k++) {
        const px = (i0 + i + (k % 8) / 8) * cell, pz = (j0 + j + Math.floor(k / 8) / 8) * cell, py = sim.relief.ground(px, pz) + 80;
        if (sim.rivers.at(px, pz, py)) continue;
        sim.wind.at(px, pz, py, sim.time, sim.weather.wind, w);
        sim.relief.shape(w, px, pz, py, still);
        const much = name === GUST ? -sim.roughAir.gust(px, pz, py, w, w.y, sim.time) : sim.relief.pass(px, pz, py) * sim.roughAir.land(px, pz, py, w, sim.time, sim.weather.wind);
        if (much > found.much) Object.assign(found, { much, x: px - 3 * w.x, y: py, z: pz - 3 * w.z });
      }
      if (!found.much) return;
      sim.teleport(found.x, found.z, Math.max(50, found.y - sim.land.surface(found.x, found.z)));
      return view.settle();
    }
    if (name === UPDRAFT) {
      setWeather('storm');
      const y = CFG.flight.thinAir.high - 10, best = Array.from({ length: 1600 }, (_, i) => [x + ((i % 40) - 20) * 60, z + (Math.floor(i / 40) - 20) * 60] as const).map((p) => ({ p, rise: sim.stormLift(...p, y) })).sort((a, b) => b.rise - a.rise)[0].p;
      sim.teleport(...best, y - sim.land.surface(...best));
      return view.settle();
    }
    if (name === BESIDE || name === INSIDE) return goToRiver(name === INSIDE);
    if (name === SUNNY) return goToSun();
    if (name === NIGHT_WIND || name === DAY_WIND) return goToDaily(name === NIGHT_WIND);
    if (name === BREEZE) return goToBreeze();
    if ([RAINBOW, HIGH_BOW, MOONBOW, FOGBOW, FAR_RAIN, FAR_STORM].includes(name)) return goToShowers(name);
    if (name === FRONT) return goToFront();
    if (name === LIGHTS) return goToLights();
    if (name === FALL || name === HIGH_FALL) return goToFall(name === HIGH_FALL ? 60 : 10);
    if (name === TARN) return goToTarn();
    if (name === GREEN) return goToGreenMist();
    const type = SITES.findIndex((q) => q.name === name);
    // small biomes have known places; a search for their name could miss rare ones
    const site = type < 0 ? undefined : search(2000, 40000, 300, (reach) => sim.land.sitesWithin(x, z, reach).filter((q) => q.type === type && sim.land.nameAt(q.x, q.z) === name));
    if (site) return arrive(site.x, site.z + 1.2 * site.r, 40);
    const p = spiral(1, 40000, 60, (px, pz) => sim.land.nameAt(px, pz) === name);
    if (p) arrive(p.x, p.z, 40);
  };
  /** Beside the nearest landmark of a kind, looking at it. */
  const goToLandmark = (kind: LandmarkId, away = 260, above = 60) => {
    const l = search(1500, 60000, away + 20, (reach) => sim.landmarks.around(sim.balloon.x, sim.balloon.z, reach).filter((v) => v.kind === kind));
    if (!l) return;
    const x = l.x + away * Math.sin(l.turn + 0.5), z = l.z + away * Math.cos(l.turn + 0.5);
    sim.teleport(x, z, Math.max(20, l.y + above - sim.land.surface(x, z)));
    view.rig.showBalloon(l.turn + 0.5);
    view.settle();
    return l;
  };
  /** Beside the nearest village in this land, looking at it. */
  const goToVillage = (home: string, away = 230, above = 70, side = 0.6) => {
    const v = search(3000, 60000, away + 20, (reach) => sim.villages.around(sim.balloon.x, sim.balloon.z, reach).filter((q) => q.home === home));
    if (!v) return;
    const x = v.x + away * Math.sin(side), z = v.z + away * Math.cos(side);
    sim.teleport(x, z, Math.max(8, v.y + above - sim.land.surface(x, z)));
    view.rig.showBalloon(side);
    view.settle();
    return v;
  };
  /** Low over the nearest school of fish of this name. */
  const goToFish = (name: string) => {
    const s = search(400, 13000, 60, (reach) => sim.fishes.within(sim.balloon.x, sim.balloon.z, reach).filter((q) => q.kind.name === name));
    if (!s) return;
    const at = along(s, sim.time + 8, 0, { x: 0, z: 0, dir: 0 });
    sim.teleport(at.x, at.z + 14, 12);
    view.rig.showBalloon(0.35, 0.6);
    view.settle();
  };
  /** To the nearest shore with this herd, or the nearest lodge or fishing eagle. */
  const goToShore = (name: string) => {
    const b = sim.balloon, S = SHORE.cell, kind = SHORE_HERDS.find((k) => k.name === name), first = kind?.of[0][0];
    const hours = name === EAGLE ? [8, 17] as const : kind ? kind.hours ?? [0, 24] : LODGES.beavers.hours!;
    if (!within(hours, sim.hour)) sim.time = nextTimeAt(sim.time, hours[0] + 0.3);
    const spot = search<Spot>(600, 40000, 80, (reach) => {
      if (name === EAGLE) return sim.shores.eagles(b.x, b.z, reach);
      if (!kind) return sim.shores.lodges(b.x, b.z, reach);
      return cellsWithin(b.x, b.z, reach, S).flatMap(([i, j]) => {
        const met = sim.shores.herdAt(i, j, sim.hour);
        return met?.ids[0] === first ? [met!.shore.bank] : [];
      });
    });
    if (!spot) return;
    sim.teleport(spot.x, spot.z + (name === EAGLE ? 80 : 48), 20);
    view.rig.showBalloon(0);
    view.settle();
  };
  /** A herd is put beside the balloon. To a giant it travels, at its hour and in its weather. */
  const goToAnimals = (name: string) => {
    const b = sim.balloon, n = GIANTS.findIndex((g) => SPECIES[g.id].name === name), S = CFG.animals.giants.cell;
    if (SCHOOLS.some((k) => k.name === name)) return goToFish(name);
    const wanderer = WANDERER_IDS.find((id) => AIR_BIRDS[id].name === name);
    if (wanderer) return sim.airBirds.wanderers.add(wanderer, b.x - Math.sin(view.rig.yaw) * 60, b.z - Math.cos(view.rig.yaw) * 60);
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
      return direction(nightSky.cometCompass(c, sim.time), c.height + 0.12, at);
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
  /** Lists that show nothing again once something in them was picked. */
  const travels: [string, (name: string) => void][] = [['d-sky', goToSky], ['d-animals', goToAnimals], ['d-landmark', (id) => goToLandmark(id as LandmarkId)], ['d-village', goToVillage], ['d-place', goTo]];
  for (const [id, go] of travels) {
    const list = get<HTMLSelectElement>(id);
    list.onchange = () => { go(list.value); list.value = ''; list.blur(); };
  }
  weather.onchange = () => { setWeather(weather.value); weather.blur(); };
  hour.oninput = () => { sim.time = nextTimeAt(sim.time, +hour.value); };
  hour.onchange = () => hour.blur();
  const points = get<HTMLInputElement>('d-points');
  points.oninput = () => { sim.balloon.points = +points.value; };
  points.onchange = () => points.blur();
  layers.onchange = () => layers.blur();
  const follow = get<HTMLInputElement>('d-follow');
  follow.onchange = () => { view.rig.glass.follow(follow.checked); follow.blur(); };
  for (const input of box.querySelectorAll<HTMLInputElement>('[data-touch]')) input.onchange = () => { view.touches[input.dataset.touch as keyof typeof TOUCHES] = input.checked; input.blur(); };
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
    sim, view, stage, setWeather, goTo, goToLandmark, goToVillage, goToAnimals,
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
      info.textContent = `${Math.round(frames / time)} fps, worst frame ${worst.toFixed(1)} ms\n${render.calls} draws, ${(render.triangles / 1000).toFixed(0)}k triangles\n${view.chunks.count} chunks, ${memory.geometries} geometries\n${sim.wildlife.herds.size} herds, heat ${b.heat.toFixed(2)}, burner ${Math.round(b.power * 100)}%, ${b.points.toFixed(1)} points\nat ${Math.round(b.x)}, ${Math.round(b.z)}`;
      if (document.activeElement !== hour) hour.value = String(sim.hour);
      if (document.activeElement !== points) points.value = String(b.points);
      wait = 0.5;
      frames = time = worst = 0;
    },
  };
}
