import * as THREE from 'three';
import { mix, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

const COUNT = 110;

/** Drifting lines that show the wind above and below the balloon. */
export class Streaks {
  private readonly pos = new Float32Array(COUNT * 6);
  private readonly all = Array.from({ length: COUNT }, () => ({ age: 9, life: 0, x: 0, y: 0, z: 0 }));
  private readonly lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly w = { x: 0, z: 0 };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }));
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  update(f: Frame): void {
    const { sim, w, pos } = this;
    this.all.forEach((s, i) => {
      if ((s.age += f.dt) > s.life) {
        const a = Math.random() * TAU, r = 12 + Math.random() * 95;
        s.age = 0;
        s.life = 2 + Math.random() * 2.5;
        s.x = f.x + Math.cos(a) * r;
        s.z = f.z + Math.sin(a) * r;
        s.y = Math.max(sim.land.surface(s.x, s.z) + 3, f.y + 5 + (Math.random() - 0.5) * 130);
      }
      sim.windAt(s.x, s.z, s.y, w);
      s.x += w.x * f.dt;
      s.z += w.z * f.dt;
      const k = Math.sin((s.age / s.life) * Math.PI) * 0.55, o = i * 6;
      pos[o] = s.x - f.x; pos[o + 1] = s.y; pos[o + 2] = s.z - f.z;
      pos[o + 3] = s.x - f.x - w.x * k; pos[o + 4] = s.y; pos[o + 5] = s.z - f.z - w.z * k;
    });
    this.lines.position.set(f.x - f.origin.x, 0, f.z - f.origin.z);
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.material.opacity = mix(0.22, 0.6, f.daylight);
  }
}
