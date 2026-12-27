import * as THREE from 'three';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

const COUNT = 20, PER_SECOND = 11;

interface Wisp {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  /** Sideways speed when it left the balloon. */
  vx: number;
  vz: number;
  rise: number;
  size: number;
}

/** Faint wisps of hot air that rise out of the balloon's top while venting, then drift off with the wind. */
export class VentView {
  private readonly wisps: Wisp[] = [];
  private readonly w = { x: 0, y: 0, z: 0 };
  private owed = 0;
  private next = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const shape = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < COUNT; i++) {
      const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.visible = false;
      scene.add(mesh);
      this.wisps.push({ mesh, age: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, rise: 0, size: 0 });
    }
  }

  /** Until the next update. */
  hide(): void {
    for (const { mesh } of this.wisps) mesh.visible = false;
  }

  /** crown = top of the envelope in the world. */
  update(f: Frame, crown: THREE.Vector3): void {
    const { sim, w } = this, b = sim.balloon;
    this.owed = b.venting ? this.owed + f.dt * PER_SECOND : 0;
    for (; this.owed >= 1; this.owed--) {
      const p = this.wisps[this.next], a = Math.random() * TAU, r = Math.random() * 0.7;
      this.next = (this.next + 1) % COUNT;
      p.age = 0;
      p.life = 1.1 + Math.random() * 0.5;
      p.x = crown.x + Math.cos(a) * r;
      p.y = crown.y;
      p.z = crown.z + Math.sin(a) * r;
      p.vx = b.vx + Math.cos(a) * 0.6;
      p.vz = b.vz + Math.sin(a) * 0.6;
      p.rise = b.vy + 4 + Math.random() * 2;
      p.size = 0.07 + Math.random() * 0.07;
      p.mesh.rotation.y = a;
    }
    for (const p of this.wisps) {
      p.age += f.dt;
      p.mesh.visible = p.age < p.life;
      if (!p.mesh.visible) continue;
      const k = p.age / p.life, s = p.size * (1 + 1.6 * k);
      sim.windAt(p.x, p.z, p.y, w);
      p.x += mix(p.vx, w.x, k) * f.dt;
      p.y += (p.rise * (1 - 0.6 * k) + w.y * k) * f.dt;
      p.z += mix(p.vz, w.z, k) * f.dt;
      p.mesh.position.set(p.x - f.origin.x, p.y, p.z - f.origin.z);
      p.mesh.scale.set(s, s * 7, s);
      p.mesh.material.opacity = 0.32 * smooth(0, 0.2, k) * (1 - k);
      p.mesh.material.color.setScalar(mix(0.6, 1, f.daylight));
    }
  }
}
