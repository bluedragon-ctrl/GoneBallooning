import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import { toWorld } from '../sim/landmarks';
import { mix, smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import type { Sky } from './sky';

const MAX = 24;
const { rise: RISE, top: TOP } = CFG.smoke;
/** Seconds between two puffs, and how many are in the air at once. */
const GAP = 0.36, PUFFS = Math.floor(TOP / RISE / GAP);
/** The path of the smoke is worked out at this many heights, */
const KNOTS = 24;
/** and again after this many frames. In between, the smoke moves on along the path it has. */
const FRESH = 6;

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
}

const nameOf = (c: Source) => c.x + ',' + c.z;

/** The smoke of landmarks, such as from a chimney. It bends with each wind layer it rises through. */
export class SmokeView {
  private sources: Source[] = [];
  private readonly smokeMaterial = new THREE.MeshLambertMaterial({ color: '#f4efe9', transparent: true, opacity: 0.55, flatShading: true });
  private readonly smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), this.smokeMaterial, MAX * PUFFS);
  private readonly dummy = new THREE.Object3D();
  private readonly plumes = new Map<string, Plume>();
  private frames = 0;
  private readonly w = { x: 0, y: 0, z: 0 };
  /** Follows the weather's wind factor slowly, or the whole plume would swing when the weather turns. */
  private strength: number;
  private readonly look = new Refresh(2, 200);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.strength = sim.weather.wind;
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    scene.add(this.smoke);
  }

  update(f: Frame, sky: Sky): void {
    const { sim, smoke } = this;
    this.strength += (sim.weather.wind - this.strength) * (1 - Math.exp(-f.gameDt / 25));
    if (this.look.due(f)) {
      this.sources = sim.landmarks.around(f.x, f.z, f.reach).flatMap((l): Source[] => {
        return (landmarkKind(l.kind).smoke ?? []).map((s) => {
          const [x, z] = toWorld(l, s.x, s.z);
          return { x, y: l.y + s.y, z, color: new THREE.Color(s.color), thick: 0.6 };
        });
      }).slice(0, MAX);
      const now = new Set(this.sources.map(nameOf));
      for (const name of this.plumes.keys()) if (!now.has(name)) this.plumes.delete(name);
    }
    this.frames++;
    this.smokeMaterial.emissive.copy(sky.tone.horizon).multiplyScalar(0.5);
    smoke.count = 0;
    this.sources.forEach((c, n) => this.plume(c, n, f));
    if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true;
    smoke.instanceMatrix.needsUpdate = true;
  }

  /** Where the wind of each height carries smoke that rises evenly through the air: also the way a balloon would take, climbing as fast. */
  private plume(c: Source, n: number, f: Frame): void {
    const { sim, smoke, dummy } = this, name = nameOf(c);
    let p = this.plumes.get(name);
    if (!p) {
      p = { path: new Float32Array(KNOTS * 3 + 3), goal: new Float32Array(KNOTS * 3 + 3) };
      this.plumes.set(name, p);
      this.follow(c, p.goal);
      p.path.set(p.goal);
    } else if ((this.frames + n) % FRESH === 0) this.follow(c, p.goal);
    const { path, goal } = p, soft = 1 - Math.exp(-f.gameDt * 8); // glides over to the new path, so it never jumps
    for (let i = 0; i < path.length; i++) path[i] += (goal[i] - path[i]) * soft;
    const born = Math.floor(sim.time / GAP), part = sim.time / GAP - born;
    const thick = c.thick * (1 - 0.45 * sim.weather.wet) * (1 - smooth(0.85 * f.reach, f.reach, Math.hypot(c.x - f.x, c.z - f.z)));
    for (let i = 0; i < PUFFS; i++) {
      const age = (i + part) / PUFFS, k = Math.min(KNOTS - 1, Math.floor(age * KNOTS)), q = age * KNOTS - k;
      const id = born - i, a = id * 2.4, size = mix(0.45, 7.5, Math.sqrt(age)) * (0.8 + 0.2 * Math.sin(id * 5.1)) * (1 - smooth(0.6, 1, age)) * thick;
      if (size < 0.05) continue;
      const loose = size * 0.45;
      dummy.position.set(
        c.x + mix(path[k * 3], path[k * 3 + 3], q) + Math.cos(a) * loose - f.origin.x,
        c.y + mix(path[k * 3 + 1], path[k * 3 + 4], q),
        c.z + mix(path[k * 3 + 2], path[k * 3 + 5], q) + Math.sin(a) * loose - f.origin.z,
      );
      dummy.rotation.set(a, id, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      smoke.setColorAt(smoke.count, c.color);
      smoke.setMatrixAt(smoke.count++, dummy.matrix);
    }
  }

  /** Fills path with places relative to where the smoke begins. */
  private follow(c: Source, path: Float32Array): void {
    const { sim, w } = this, time = TOP / RISE / KNOTS;
    for (let i = 0; i < KNOTS * 3; i += 3) {
      sim.windAt(c.x + path[i], c.z + path[i + 2], c.y + path[i + 1] + 0.5 * RISE * time, w, this.strength);
      path[i + 3] = path[i] + w.x * time;
      path[i + 4] = path[i + 1] + (RISE + w.y) * time;
      path[i + 5] = path[i + 2] + w.z * time;
    }
  }
}
