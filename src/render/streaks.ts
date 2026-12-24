import * as THREE from 'three';
import { mix, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

const COUNT = 150, HEIGHT = 170;
/** Length of a streak in seconds of wind. */
const TRAIL = 0.75;

/** Drifting ribbons that show the wind above and below the balloon. The bright, wide end leads. */
export class Streaks {
  /** Two triangles each: tail, left, right and right, left, head. */
  private readonly pos = new Float32Array(COUNT * 18);
  private readonly all = Array.from({ length: COUNT }, () => ({ age: 9, life: 0, x: 0, y: 0, z: 0 }));
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly w = { x: 0, y: 0, z: 0 };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.BufferGeometry(), colour = new Float32Array(COUNT * 24);
    for (let i = 0; i < COUNT * 6; i++) colour.set([1, 1, 1, i % 6 === 0 ? 0 : 1], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colour, 4));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(f: Frame, eye: THREE.Vector3): void {
    const { sim, w, pos } = this;
    this.all.forEach((s, i) => {
      if ((s.age += f.dt) > s.life) {
        const a = Math.random() * TAU, r = 12 + Math.random() * 110;
        s.age = 0;
        s.life = 2 + Math.random() * 2.5;
        s.x = f.x + Math.cos(a) * r;
        s.z = f.z + Math.sin(a) * r;
        s.y = Math.max(sim.land.surface(s.x, s.z) + 3, f.y + 5 + (Math.random() - 0.5) * HEIGHT);
      }
      sim.windAt(s.x, s.z, s.y, w);
      s.x += w.x * f.dt;
      s.y += w.y * f.dt;
      s.z += w.z * f.dt;
      const speed = Math.hypot(w.x, w.y, w.z) || 1, ex = s.x - eye.x, ey = s.y - eye.y, ez = s.z - eye.z, far = Math.hypot(ex, ey, ez);
      // across the wind and the line of sight, so the ribbon always shows its width
      let nx = ez * w.y - ey * w.z, ny = ex * w.z - ez * w.x, nz = ey * w.x - ex * w.y;
      const grow = Math.sin((s.age / s.life) * Math.PI), half = (grow * Math.max(0.05, far * 0.0011)) / (Math.hypot(nx, ny, nz) || 1);
      nx *= half;
      ny *= half;
      nz *= half;
      const k = grow * TRAIL, x = s.x - f.x, z = s.z - f.z, tip = Math.min(0.6, 0.1 * speed * k) / speed, o = i * 18;
      pos[o] = x - w.x * k; pos[o + 1] = s.y - w.y * k; pos[o + 2] = z - w.z * k;
      pos[o + 3] = pos[o + 12] = x + nx; pos[o + 4] = pos[o + 13] = s.y + ny; pos[o + 5] = pos[o + 14] = z + nz;
      pos[o + 6] = pos[o + 9] = x - nx; pos[o + 7] = pos[o + 10] = s.y - ny; pos[o + 8] = pos[o + 11] = z - nz;
      pos[o + 15] = x + w.x * tip; pos[o + 16] = s.y + w.y * tip; pos[o + 17] = z + w.z * tip;
    });
    this.mesh.position.set(f.x - f.origin.x, 0, f.z - f.origin.z);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.material.opacity = mix(0.25, 0.75, f.daylight);
  }
}
