import * as THREE from 'three';
import { within, type Hours } from '../data/animals';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { aside } from './aside';
import type { Frame } from './frame';

const BIRDS = 1500, FEW = 500, FAR = 750;
const HOME = 'Heath';
/** At dusk they gather before they sleep. */
const HOURS: Hours = [17, 20.2];
/** Metres above the ground, and the part of the wind that carries the cloud along. */
const HIGH = 52, DRIFT = 0.6;

/** Hundreds of starlings over the heath at dusk, as one cloud that swells and thins and drifts on the wind. Only decoration. */
export class Starlings {
  private readonly mesh: THREE.InstancedMesh;
  /** Place of each bird in the cloud: along it, and away from its middle line. */
  private readonly own = new Float32Array(BIRDS * 4);
  /** Where each bird was, to know where it is heading. */
  private readonly last = new Float32Array(BIRDS * 3);
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };
  private x = Infinity;
  private y = 0;
  private z = 0;
  private seen = 0;
  private wait = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const bird = new THREE.BufferGeometry(), bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    bird.setAttribute('position', new THREE.Float32BufferAttribute([0.6, 0, 0, -0.7, 0, 0.12, -0.7, 0, -0.12, 0.25, 0, 0, -0.35, 0, 0, -0.35, 0.3, 1.1, 0.25, 0, 0, -0.35, 0.3, -1.1, -0.35, 0, 0], 3));
    this.mesh = new THREE.InstancedMesh(bird, new THREE.MeshBasicMaterial({ color: '#33293a', side: THREE.DoubleSide }), BIRDS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.dummy.rotation.order = 'YXZ';
    for (let i = 0; i < BIRDS; i++) this.own.set([Math.random(), bell(), bell(), bell()], i * 4);
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { sim, w, mesh } = this, { land, weather } = sim, about = within(HOURS, sim.hour) && weather.wet < 0.3;
    if (!about && this.seen < 0.01) {
      this.x = Infinity;
      mesh.count = 0;
      return;
    }
    if (!(Math.hypot(this.x - f.x, this.z - f.z) < FAR)) this.arrive(f);
    if (this.x === Infinity) {
      mesh.count = 0;
      return;
    }
    sim.windAt(this.x, this.z, this.y, w);
    this.x += w.x * DRIFT * f.gameDt;
    this.z += w.z * DRIFT * f.gameDt;
    this.y = mix(land.surface(this.x, this.z) + HIGH, this.y, Math.exp(-f.gameDt * 0.25));
    const stays = about && land.nameAt(this.x, this.z) !== 'Mountains' && Math.hypot(this.x - f.x, this.z - f.z) < 0.9 * FAR;
    this.seen += ((stays ? 1 : 0) - this.seen) * (1 - Math.exp(-f.gameDt * 0.4));
    this.draw(f);
  }

  /** Looks for heath somewhere around the balloon, not too close. */
  private arrive(f: Frame): void {
    this.x = Infinity;
    this.seen = 0;
    if ((this.wait -= f.dt) > 0) return;
    this.wait = 1;
    const a = Math.random() * TAU, d = mix(160, 420, Math.random()), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (this.sim.land.nameAt(x, z) !== HOME) return;
    this.x = x;
    this.z = z;
    this.y = this.sim.land.surface(x, z) + HIGH;
  }

  private draw(f: Frame): void {
    const { own, last, dummy, mesh } = this, t = this.sim.time, turn = t * 0.12, c = Math.cos(turn), s = Math.sin(turn), size = 0.85 * this.seen * (1 - smooth(0.75 * FAR, 0.9 * FAR, Math.hypot(this.x - f.x, this.z - f.z)));
    const fat = 0.5 + 0.34 * Math.sin(t * 0.21), slim = 0.5 + 0.36 * Math.sin(t * 0.16 + 2.4), long = 80 + 14 * Math.sin(t * 0.13);
    mesh.count = size < 0.02 ? 0 : f.calm ? FEW : BIRDS;
    for (let i = 0; i < mesh.count; i++) {
      const k = own[i * 4], wide = 4 + 19 * Math.exp(-(((k - fat) / 0.17) ** 2)) + 11 * Math.exp(-(((k - slim) / 0.13) ** 2)), roll = t * 0.4 + k * 3, u = own[i * 4 + 2], v = own[i * 4 + 3];
      const lx = (k - 0.5) * long + own[i * 4 + 1] * wide * 0.7, lz = Math.cos(k * 4.6 - t * 0.27) * 15 + (u * Math.cos(roll) - v * Math.sin(roll)) * wide;
      const y = this.y + Math.sin(k * 5.5 + t * 0.33) * 9 + (u * Math.sin(roll) + v * Math.cos(roll)) * wide * 0.7, [x, z] = aside(this.x + lx * c + lz * s, y, this.z - lx * s + lz * c, f);
      const dx = x - last[i * 3], dy = y - last[i * 3 + 1], dz = z - last[i * 3 + 2];
      dummy.position.set(x - f.origin.x, y, z - f.origin.z);
      if (dx * dx + dz * dz > 1e-6) dummy.rotation.set(0.35 * Math.sin(t * 9 + i), Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)) * 0.6);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      last[i * 3] = x;
      last[i * 3 + 1] = y;
      last[i * 3 + 2] = z;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
