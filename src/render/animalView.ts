import * as THREE from 'three';
import type { Animal } from '../sim/animals';
import { clamp, mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { buildAnimal, type AnimalModel } from './animalModels';
import type { Frame } from './frame';

/** Draws the animals of the simulation. */
export class AnimalView {
  private readonly shown = new Map<Animal, AnimalModel & { pose: number }>();

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {}

  update(f: Frame): void {
    const alive = new Set<Animal>();
    for (const h of this.sim.wildlife.herds) for (const a of h.all) {
      alive.add(a);
      let m = this.shown.get(a);
      if (!m) {
        m = { ...buildAnimal(a.id, a.species), pose: 0 };
        this.shown.set(a, m);
        this.scene.add(m.root);
      }
      this.pose(a, m, f);
    }
    for (const [a, m] of this.shown) if (!alive.has(a)) {
      this.scene.remove(m.root); // geometry is shared per species
      this.shown.delete(a);
    }
  }

  private pose(a: Animal, m: AnimalModel & { pose: number }, f: Frame): void {
    const { land } = this.sim, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), dir = turn(a.pdir, a.dir, f.alpha);
    const c = Math.cos(dir), s = Math.sin(dir), run = smooth(3, 8, a.speed), w = Math.min(1, a.speed), wave = Math.sin(a.stride);
    m.root.position.set(x - f.origin.x, land.ground(x, z) - 0.05 + Math.abs(wave) * run * 0.37, z - f.origin.z);
    m.root.rotation.y = dir;
    const slope = a.species.body === 'crane' ? 0 : clamp(Math.atan2(land.ground(x + c, z - s) - land.ground(x - c, z + s), 2), -0.5, 0.5);
    m.body.rotation.z = slope + (a.species.body === 'crane' ? 0 : wave * run * 0.13);
    m.legs.forEach((l, i) => {
      const shift = run > 0.5 ? (i > 1 ? 2.6 : 0) + (i % 2) * 0.4 : i === 0 || i === 3 ? 0 : Math.PI;
      l.rotation.z = w * (0.36 + run * 0.5) * Math.sin(a.stride + shift);
    });
    const want = a.state === 'graze' ? -1.9 + (f.calm ? 0 : 0.08 * Math.sin(f.t * 2.4 + a.x)) : a.state === 'run' ? -0.3 : 0.03 * Math.sin(f.t + a.x);
    m.pose += (want - m.pose) * Math.min(1, f.dt * 2.6);
    m.neck.rotation.z = m.pose;
    m.neck.rotation.y = a.state === 'look' ? Math.sin(f.t * 0.5 + a.z) * 0.4 : 0;
  }
}
