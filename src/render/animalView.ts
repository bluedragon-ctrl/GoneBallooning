import * as THREE from 'three';
import type { Animal } from '../sim/animals';
import { clamp, mix, smooth, TAU, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { buildAnimal, type AnimalModel } from './animalModels';
import type { Frame } from './frame';

/** Draws the animals of the simulation, and one flock of birds that is only decoration. */
export class AnimalView {
  private readonly shown = new Map<Animal, AnimalModel & { pose: number }>();
  private readonly flock: Flock;

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {
    this.flock = new Flock(scene, sim);
  }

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
    this.flock.update(f);
  }

  private pose(a: Animal, m: AnimalModel & { pose: number }, f: Frame): void {
    const { land } = this.sim, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), dir = turn(a.pdir, a.dir, f.alpha);
    const c = Math.cos(dir), s = Math.sin(dir), run = smooth(3, 8, a.speed), w = Math.min(1, a.speed), wave = Math.sin(a.stride);
    m.root.position.set(x - f.origin.x, land.ground(x, z) - 0.05 + Math.abs(wave) * run * 0.55, z - f.origin.z);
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

class Flock {
  private x = Infinity;
  private y = 0;
  private z = 0;
  private dir = 0;
  private readonly birds: { root: THREE.Group; left: THREE.Mesh; right: THREE.Mesh; row: number; side: number }[] = [];

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([-0.35, 0, 0, 0.35, 0, 0, -0.2, 0, 1.5], 3));
    const look = new THREE.MeshBasicMaterial({ color: '#4a3b46', side: THREE.DoubleSide }), body = new THREE.ConeGeometry(0.16, 1.3, 4).rotateZ(-Math.PI / 2);
    for (let i = 0; i < 11; i++) {
      const root = new THREE.Group(), left = new THREE.Mesh(wing, look), right = new THREE.Mesh(wing, look);
      right.scale.z = -1;
      root.add(left, right, new THREE.Mesh(body, look));
      scene.add(root);
      this.birds.push({ root, left, right, row: Math.ceil(i / 2), side: i % 2 ? 1 : -1 });
    }
  }

  update(f: Frame): void {
    const { land, weather } = this.sim;
    if (!(Math.hypot(this.x - f.x, this.z - f.z) <= 420)) {
      const a = Math.random() * TAU;
      this.x = f.x + Math.cos(a) * 380;
      this.z = f.z + Math.sin(a) * 380;
      this.dir = a + Math.PI + (Math.random() - 0.5) * 0.7;
      this.y = Math.max(land.surface(this.x, this.z) + 30, f.y + (Math.random() - 0.3) * 25);
    }
    const c = Math.cos(this.dir), s = Math.sin(this.dir);
    this.x += c * 13 * f.dt;
    this.z += s * 13 * f.dt;
    this.y = Math.max(this.y, land.surface(this.x + c * 60, this.z + s * 60) + 18);
    for (const b of this.birds) {
      const flap = Math.sin(f.t * 7 + b.row) * 0.6, back = b.row * 2.6, out = b.row * b.side * 2.2;
      b.root.visible = f.daylight > 0.25 && weather.wet < 0.5;
      b.root.position.set(this.x - c * back - s * out - f.origin.x, this.y + Math.sin(f.t + b.row) * 0.4, this.z - s * back + c * out - f.origin.z);
      b.root.rotation.y = -this.dir;
      b.left.rotation.x = -flap;
      b.right.rotation.x = flap;
    }
  }
}
