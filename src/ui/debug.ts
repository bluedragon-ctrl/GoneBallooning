import * as THREE from 'three';
import { CFG } from '../config';
import { BIOMES, SITES } from '../data/biomes';
import { LANDMARKS, type LandmarkId } from '../data/landmarks';
import { WEATHER, type WeatherId } from '../data/weather';
import type { Stage } from '../render/stage';
import type { WorldView } from '../render/worldView';
import type { RiverPoint } from '../sim/rivers';
import { nextTimeAt } from '../sim/time';
import type { Simulation } from '../sim/simulation';
import { weatherStateOf } from '../sim/weather';

const BESIDE = 'Beside a wind river', INSIDE = 'In a wind river', SUNNY = 'Sunny slope, 14:00';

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
    <label>Go to<select id="d-place"><option value="">…</option>${options([...BIOMES, ...SITES].map((b) => b.name).concat('Mountains', 'River', BESIDE, INSIDE, SUNNY))}</select></label>
    <label>Landmark<select id="d-landmark"><option value="">…</option>${Object.entries(LANDMARKS).map(([id, k]) => `<option value="${id}">${k.name} (${k.rarity})</option>`).join('')}</select></label>
    <label>Weather<select id="d-weather"><option value="">by seed</option>${options(Object.keys(WEATHER))}</select></label>
    <label>Hour<input id="d-hour" type="range" min="0" max="23.75" step="0.25"></label>
    <label class="check"><input id="d-layers" type="checkbox">Show wind layers</label>
    <div>F fast, T +2 hours, N weather</div><pre></pre>`;
  document.body.append(box);
  const get = <T extends HTMLElement>(id: string) => box.querySelector<T>('#' + id)!;
  const place = get<HTMLSelectElement>('d-place'), landmark = get<HTMLSelectElement>('d-landmark'), weather = get<HTMLSelectElement>('d-weather'), hour = get<HTMLInputElement>('d-hour'), layers = get<HTMLInputElement>('d-layers'), info = box.querySelector('pre')!;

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
    view.rig.setView('balloon');
    view.rig.yaw = Math.atan2(-lookX, -lookZ);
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
  const goTo = (name: string) => {
    const { x, z } = sim.balloon;
    if (name === BESIDE || name === INSIDE) return goToRiver(name === INSIDE);
    if (name === SUNNY) return goToSun();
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
      view.rig.setView('balloon');
      view.rig.yaw = l.turn + 0.5;
      view.settle();
      return l;
    }
  };
  landmark.onchange = () => { goToLandmark(landmark.value as LandmarkId); landmark.value = ''; landmark.blur(); };
  place.onchange = () => { goTo(place.value); place.value = ''; place.blur(); };
  weather.onchange = () => { setWeather(weather.value); weather.blur(); };
  hour.oninput = () => { sim.time = nextTimeAt(sim.time, +hour.value); };
  hour.onchange = () => hour.blur();
  layers.onchange = () => layers.blur();
  press.KeyT = () => { if (!box.hidden) sim.time = nextTimeAt(sim.time, (sim.hour + 2) % 24); };
  press.KeyN = () => {
    if (box.hidden) return;
    const ids = Object.keys(WEATHER);
    setWeather(ids[(ids.indexOf(sim.weatherId) + 1) % ids.length]);
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !box.hidden && !e.ctrlKey && !(document.activeElement instanceof HTMLInputElement)) state.speed = CFG.debugFastForward; });
  addEventListener('keyup', (e) => { if (e.code === 'KeyF') state.speed = 1; });
  addEventListener('blur', () => { state.speed = 1; });

  const arrows = Array.from({ length: CFG.wind.layers }, (_, i) => {
    const a = new THREE.ArrowHelper(undefined, undefined, 1, new THREE.Color().setHSL(i / CFG.wind.layers, 0.8, 0.5));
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
    sim, view, stage, setWeather, goTo, goToLandmark,
    update(dt: number, workMs: number): void {
      const b = sim.balloon;
      arrows.forEach((a, i) => {
        a.visible = layers.checked && !box.hidden;
        if (!a.visible) return;
        sim.windAt(b.x, b.z, Math.max(i * CFG.wind.layer, sim.land.surface(b.x, b.z)), w);
        const speed = Math.hypot(w.x, w.y, w.z) || 1;
        a.position.set(b.x - view.origin.x, Math.max(i * CFG.wind.layer, 2), b.z - view.origin.z);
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
