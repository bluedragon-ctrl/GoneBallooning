import * as THREE from 'three';
import { SITES } from '../data/biomes';
import { SMOKE } from '../data/fires';
import { landmarkKind } from '../data/landmarks';
import { LIT_THROUGH } from '../data/light';
import { HEARTH } from '../data/villages';
import { toWorld } from '../sim/landmarks';
import { fade, mix, nearest, smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { hearthAt, hearths } from '../sim/villageLife';
import { Refresh, type Frame } from './frame';
import { Puffs } from './puffs';
import type { Sky } from './sky';

const { rise: RISE, top: TOP, count: MAX } = SMOKE;
/** Seconds between two puffs, and how many are in the air at once. */
const GAP = 0.5, PUFFS = Math.floor(TOP / RISE / GAP);
/** The path of the smoke is worked out at this many heights, */
const KNOTS = 24;
/** and again after this many frames. In between, the smoke moves on along the path it has. */
const FRESH = 6;
/** Between these distances a plume thins out: beyond, only every THIN-th puff is left, larger, with fewer facets, and drawn out along the smoke to close the gaps. */
const THINS = [220, 550] as const, THIN = 3, SWELL = 1.3;
/** Puffs dissolve at different heights, so weakening smoke has fewer of them: the first are gone this share of the way before the top, near and far. */
const EARLY = [0.4, 0.7] as const;
const AHEAD = new THREE.Vector3(0, 0, 1);

interface Plume {
  /** Three numbers per height: where the smoke is, and where the wind now sends it. */
  path: Float32Array;
  goal: Float32Array;
}

/** Something that smokes: where the smoke begins, its colour and how thick it is. */
interface Source {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  thick: number;
  /** Share of the usual height it rises to. */
  tall?: number;
  /** How strong its fire burns now, 0 to 1. */
  burns?: () => number;
}

const HOME = new THREE.Color(HEARTH.color);
const nameOf = (c: Source) => c.x + ',' + c.z;

const ball = (detail: number) => new THREE.IcosahedronGeometry(1, detail);

/** The smoke of landmarks, such as from a chimney, and of the hearths of villages, and the steam of hot springs. It bends with each wind layer it rises through. */
export class SmokeView {
  private sources: Source[] = [];
  private readonly smokeMaterial = new THREE.MeshLambertMaterial({ color: '#f4efe9', transparent: true, opacity: 0.55, flatShading: true });
  private readonly puffs: Puffs;
  private readonly dummy = new THREE.Object3D();
  private readonly along = new THREE.Vector3();
  private readonly plumes = new Map<string, Plume>();
  private frames = 0;
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly look = new Refresh(2, 200);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.puffs = new Puffs(scene, this.smokeMaterial, ball(1), ball(0), MAX * PUFFS);
  }

  update(f: Frame, sky: Sky): void {
    const { sim, puffs } = this;
    if (this.look.due(f)) {
      this.sources = sim.landmarks.around(f.x, f.z, f.reach).flatMap((l): Source[] => {
        return (landmarkKind(l.kind).smoke ?? []).map((s) => {
          const [x, z] = toWorld(l, s.x, s.z);
          return { x, y: l.y + s.y, z, color: new THREE.Color(s.color), thick: SMOKE.thick };
        });
      });
      for (const p of sim.land.sitesWithin(f.x, f.z, f.reach)) {
        const { steam } = SITES[p.type];
        if (steam) this.sources.push({ x: p.x, y: p.level + 0.5, z: p.z, color: new THREE.Color(steam.color), thick: steam.thick });
      }
      for (const v of sim.villages.around(f.x, f.z, f.reach)) for (const h of hearths(v)) {
        const burns = () => hearthAt(h, sim.hour);
        if (burns() > 0) this.sources.push({ x: h.x, y: h.y, z: h.z, color: HOME, thick: SMOKE.thick * (h.always ? 1 : HEARTH.thick), tall: h.always ? 1 : HEARTH.tall, burns });
      }
      this.sources = nearest(this.sources, f, MAX);
      const now = new Set(this.sources.map(nameOf));
      for (const name of this.plumes.keys()) if (!now.has(name)) this.plumes.delete(name);
    }
    this.frames++;
    this.smokeMaterial.emissive.copy(sky.tone.horizon).multiplyScalar(LIT_THROUGH.smoke);
    puffs.start();
    this.sources.forEach((c, n) => this.plume(c, n, f));
    puffs.finish();
  }

  /** Where the wind of each height carries smoke that rises evenly through the air: also the way a balloon would take, climbing as fast. */
  private plume(c: Source, n: number, f: Frame): void {
    const { sim, puffs, dummy, along } = this, name = nameOf(c), away = Math.hypot(c.x - f.x, c.z - f.z);
    const thin = smooth(THINS[0], THINS[1], Math.hypot(away, c.y - f.y));
    let p = this.plumes.get(name);
    if (!p) {
      p = { path: new Float32Array(KNOTS * 3 + 3), goal: new Float32Array(KNOTS * 3 + 3) };
      this.plumes.set(name, p);
      this.follow(c, p.goal);
      p.path.set(p.goal);
    } else if ((this.frames + n) % (thin < 1 ? FRESH : FRESH * THIN) === 0) this.follow(c, p.goal);
    const { path, goal } = p, soft = 1 - Math.exp(-f.gameDt * 8); // glides over to the new path, so it never jumps
    for (let i = 0; i < path.length; i++) path[i] += (goal[i] - path[i]) * soft;
    const born = Math.floor(sim.time / GAP), part = sim.time / GAP - born;
    const thick = c.thick * (1 - 0.45 * sim.weather.wet) * fade(away, f.reach, 0.85) * (c.burns?.() ?? 1), tall = c.tall ?? 1;
    if (thick < 0.01) return;
    const early = mix(EARLY[0], EARLY[1], thin);
    for (let i = 0; i < PUFFS; i++) {
      const id = born - i, stays = id % THIN === 0;
      if (thin === 1 && !stays) continue;
      const age = (i + part) / PUFFS, luck = id * 0.618, life = tall * (1 - early * (luck - Math.floor(luck)));
      if (age >= life) continue;
      const k = Math.min(KNOTS - 1, Math.floor(age * KNOTS)), q = age * KNOTS - k;
      const a = id * 2.4, full = mix(0.5, 8, Math.sqrt(age)) * (0.8 + 0.2 * Math.sin(id * 5.1)) * (1 - smooth(0.6 * life, life, age)) * thick;
      const size = full * (stays ? mix(1, SWELL, thin) : 1 - thin);
      if (size < 0.05) continue;
      const loose = full * 0.45 * (1 - 0.6 * thin);
      dummy.position.set(
        c.x + mix(path[k * 3], path[k * 3 + 3], q) + Math.cos(a) * loose - f.origin.x,
        c.y + mix(path[k * 3 + 1], path[k * 3 + 4], q),
        c.z + mix(path[k * 3 + 2], path[k * 3 + 5], q) + Math.sin(a) * loose - f.origin.z,
      );
      dummy.rotation.set(a, id, 0);
      dummy.scale.setScalar(size);
      if (thin > 0 && stays) {
        along.set(path[k * 3 + 3] - path[k * 3], path[k * 3 + 4] - path[k * 3 + 1], path[k * 3 + 5] - path[k * 3 + 2]);
        const gap = along.length() * KNOTS / PUFFS * THIN;
        dummy.quaternion.setFromUnitVectors(AHEAD, along.normalize());
        dummy.scale.z = mix(size, Math.max(size, 0.7 * gap * Math.min(1, size)), thin);
      }
      dummy.updateMatrix();
      puffs.add(dummy.matrix, c.color, thin === 1);
    }
  }

  /** Fills path with places relative to where the smoke begins. */
  private follow(c: Source, path: Float32Array): void {
    const { sim, w } = this, time = TOP / RISE / KNOTS;
    for (let i = 0; i < KNOTS * 3; i += 3) {
      sim.windAt(c.x + path[i], c.z + path[i + 2], c.y + path[i + 1] + 0.5 * RISE * time, w);
      path[i + 3] = path[i] + w.x * time;
      path[i + 4] = path[i + 1] + (RISE + w.y) * time;
      path[i + 5] = path[i + 2] + w.z * time;
    }
  }
}
