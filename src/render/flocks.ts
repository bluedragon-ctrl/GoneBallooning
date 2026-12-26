import * as THREE from 'three';
import { CFG } from '../config';
import { FLOCKS } from '../data/smallLife';
import { dayLife } from '../sim/daylight';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { layerHeight } from '../sim/wind';
import { Crowd } from './crowd';
import type { Frame } from './frame';

const { birds: BIRDS, far: FAR, air: FLY } = FLOCKS;
/** Lowest and highest flight of the flocks, in wind layers. */
const LOW = 0.55, HIGH = CFG.wind.heights.length - 1, TOP = layerHeight(HIGH);

/** Flocks at different heights. Each flies the way the wind blows where it is. Only decoration. */
export class Flocks {
  private readonly all: Flock[];
  private readonly crowd: Crowd;

  constructor(scene: THREE.Scene, sim: Simulation) {
    this.all = Array.from({ length: FLOCKS.flocks }, (_, i) => new Flock(sim, i));
    this.crowd = new Crowd(scene, new THREE.MeshBasicMaterial({ color: '#4a3b46', side: THREE.DoubleSide }), false);
  }

  update(f: Frame): void {
    this.crowd.start();
    for (const flock of this.all) flock.update(f, this.crowd);
    this.crowd.finish();
  }
}

/** Shared by all birds. */
const wing = new THREE.BufferGeometry(), body = new THREE.ConeGeometry(0.16, 1.3, 4).rotateZ(-Math.PI / 2);
wing.setAttribute('position', new THREE.Float32BufferAttribute([-0.35, 0, 0, 0.35, 0, 0, -0.2, 0, 1.5], 3));

class Flock {
  private x = Infinity;
  private y = 0;
  private z = 0;
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly birds: { root: THREE.Group; left: THREE.Mesh; right: THREE.Mesh; row: number; side: number }[] = [];

  constructor(private readonly sim: Simulation, private readonly band: number) {
    for (let i = 0; i < BIRDS; i++) {
      const root = new THREE.Group(), left = new THREE.Mesh(wing), right = new THREE.Mesh(wing);
      right.scale.z = -1;
      root.add(left, right, new THREE.Mesh(body));
      this.birds.push({ root, left, right, row: Math.ceil(i / 2), side: i % 2 ? 1 : -1 });
    }
  }

  update(f: Frame, crowd: Crowd): void {
    const { sim, w } = this, { land, weather } = sim;
    if (!(Math.hypot(this.x - f.x, this.z - f.z) <= FAR)) this.arrive(f);
    sim.windAt(this.x, this.z, this.y, w);
    const speed = Math.hypot(w.x, w.z) || 1, c = w.x / speed, s = w.z / speed;
    this.x += c * (speed + FLY) * f.gameDt;
    this.z += s * (speed + FLY) * f.gameDt;
    this.y = Math.max(Math.min(TOP, this.y + w.y * f.gameDt), land.surface(this.x + c * 60, this.z + s * 60) + 18);
    const size = FLOCKS.size * dayLife(f.daylight, weather.wet) * (1 - smooth(0.8 * FAR, FAR, Math.hypot(this.x - f.x, this.z - f.z))), shown = size > 0.02;
    if (shown) for (const b of this.birds) {
      const flap = Math.sin(f.t * 7 + b.row + this.band) * 0.6, back = b.row * 3.2, out = b.row * b.side * 2.8;
      b.root.position.set(this.x - c * back - s * out - f.origin.x, this.y + Math.sin(f.t + b.row) * 0.4, this.z - s * back + c * out - f.origin.z);
      b.root.rotation.y = -Math.atan2(s, c);
      b.root.scale.setScalar(size);
      b.left.rotation.x = -flap;
      b.right.rotation.x = flap;
      crowd.add(b.root);
    }
  }

  /** Comes in from the side that lets it pass close to the balloon. */
  private arrive(f: Frame): void {
    const { sim, w } = this, { land, balloon } = sim, ground = land.surface(f.x, f.z);
    this.y = Math.max(ground + 20, layerHeight(mix(LOW, HIGH, (this.band + Math.random()) / FLOCKS.flocks)));
    sim.windAt(f.x, f.z, this.y, w);
    const speed = Math.hypot(w.x, w.z) || 1, boost = 1 + FLY / speed;
    const a = Math.atan2(w.z * boost - balloon.vz, w.x * boost - balloon.vx), aside = Math.random() * TAU, r = 40 + Math.random() * 130, d = 0.9 * FAR - r;
    this.x = f.x + Math.cos(aside) * r - Math.cos(a) * d;
    this.z = f.z + Math.sin(aside) * r - Math.sin(a) * d;
  }
}
