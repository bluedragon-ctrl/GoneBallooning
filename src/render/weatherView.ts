import * as THREE from 'three';
import { CFG } from '../config';
import { mix, mod, smooth } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { airOpacity, type Frame } from './frame';
import { merge, part } from './geometry';
import type { Sky } from './sky';

/** Clouds fill a square this far to each side, with 16 of them per square km. A shorter view keeps fewer, equally dense. */
const MOST = CFG.world.view, CLOUDS = Math.round((MOST / 500) ** 2 * 16), SHAPES = 8;
const DROPS = 1700, BOX_W = 90, BOX_H = 60;
/** The wind at a cloud is worked out again after this many frames, a few clouds at a time. */
const FRESH = 8;
const random = mulberry(13), between = (a: number, b: number) => a + random() * (b - a);

interface Cloud {
  mesh: THREE.InstancedMesh;
  x: number;
  y: number;
  z: number;
  size: number;
  shown: number;
  /** Appears once the cloud cover is above this. */
  at: number;
  /** Wind at its place, and how much of it wind rivers leave. */
  wx: number;
  wz: number;
  whole: number;
  /** Just put somewhere else, so its wind is unknown. */
  moved: boolean;
}

/** Clouds, each drifting with the wind at its own height and trailing a tail, and rain or snow around the camera. */
export class WeatherView {
  private readonly cloudMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  private readonly shapes: THREE.InstancedMesh[] = [];
  private readonly clouds: Cloud[] = [];
  private readonly place = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly seeds = Float32Array.from({ length: DROPS * 3 }, Math.random);
  private readonly pos = new Float32Array(DROPS * 6);
  private readonly drops: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private reach = MOST;
  private frames = 0;
  private readonly fallen = { x: 0, y: 0, z: 0 };
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly white = new THREE.Color('#ffffff');

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    for (let k = 0; k < SHAPES; k++) {
      const n = 4 + Math.floor(random() * 2); // the thick end leads
      const mesh = new THREE.InstancedMesh(merge(Array.from({ length: n }, (_, j) =>
        part(new THREE.IcosahedronGeometry(between(5.5, 8) * mix(0.35, 1, Math.min(1, j / (n - 2))), 1), '#fff6ea', {
          at: [(j - n / 2) * 5, between(-0.6, 1.2), between(-3.2, 3.2)], scale: [1, 0.6, 0.9], jitter: 0.5, id: j, vary: 0.05,
        }))), this.cloudMaterial, Math.ceil(CLOUDS / SHAPES));
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.shapes.push(mesh);
    }
    for (let i = 0; i < CLOUDS; i++) {
      const at = (i + 0.5) / CLOUDS;
      this.clouds.push({ mesh: this.shapes[i % SHAPES], x: sim.balloon.x + between(-MOST, MOST), z: sim.balloon.z + between(-MOST, MOST), y: between(190, 330), size: between(1.5, 4.2), shown: at < sim.weather.cover ? 1 : 0, at, wx: 0, wz: 0, whole: 1, moved: true });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d5e6ef', transparent: true, opacity: 0.5, fog: false }));
    this.drops.frustumCulled = false;
    scene.add(this.drops);
  }

  update(f: Frame, eye: THREE.Vector3, camera: THREE.Camera, sky: Sky): void {
    const { sim, w, place } = this, { cover, dark } = sim.weather;
    this.cloudMaterial.opacity = airOpacity(f.daylight);
    this.cloudMaterial.emissive.copy(sky.tone.horizon).multiplyScalar(0.36 * (1 - dark * 0.3));
    for (const m of this.shapes) m.count = 0;
    this.frames++;
    const R = f.reach, share = (R / MOST) ** 2;
    if (R !== this.reach) {
      this.reach = R;
      for (const c of this.clouds) {
        c.x = f.x + between(-R, R);
        c.z = f.z + between(-R, R);
        c.moved = true;
      }
    }
    for (let i = 0; i < CLOUDS; i++) {
      if (Math.floor(i * share) === Math.floor((i + 1) * share)) continue; // evenly among those of light and of full cover
      const c = this.clouds[i];
      if (c.moved || (this.frames + i) % FRESH === 0) {
        sim.windAt(c.x, c.z, c.y, w);
        c.wx = w.x;
        c.wz = w.z;
        c.whole = 1 - smooth(0, 0.4, sim.rivers.at(c.x, c.z, c.y));
        c.moved = false;
      }
      c.x += c.wx * f.gameDt;
      c.z += c.wz * f.gameDt;
      // clouds that leave the square come back on the other side, at a new spot so they never bunch up
      if (Math.abs(c.x - f.x) > R) {
        c.x = f.x + mod(c.x - f.x + R, 2 * R) - R;
        c.z = f.z + between(-R, R);
        c.moved = true;
      }
      if (Math.abs(c.z - f.z) > R) {
        c.z = f.z + mod(c.z - f.z + R, 2 * R) - R;
        c.x = f.x + between(-R, R);
        c.moved = true;
      }
      const rx = c.x - f.x, rz = c.z - f.z;
      c.shown += ((c.at < cover ? 1 : 0) - c.shown) * Math.min(1, f.gameDt * 0.4);
      // wind rivers tear clouds apart, so the way along them stays clear
      const s = c.size * c.shown * c.whole * (1 - smooth(0.82 * R, R, Math.hypot(rx, rz)));
      if (s < 0.05) continue;
      c.mesh.setMatrixAt(c.mesh.count++, place.makeRotationY(-Math.atan2(c.wz, c.wx)).scale(this.size.setScalar(s)).setPosition(f.x + rx - f.origin.x, c.y, f.z + rz - f.origin.z));
    }
    for (const m of this.shapes) m.instanceMatrix.needsUpdate = true;
    this.fall(f, eye, camera, sky);
  }

  private fall(f: Frame, eye: THREE.Vector3, camera: THREE.Camera, sky: Sky): void {
    const { sim, w, drops, pos, seeds, fallen } = this, { wet } = sim.weather;
    drops.visible = wet > 0.04;
    if (!drops.visible) return;
    const cold = 1 - smooth(0.18, 0.28, sim.land.at(eye.x, eye.z).warm), snow = cold > 0.5, speed = mix(48, 5, cold), len = mix(1.5, 0.16, cold);
    sim.windAt(eye.x, eye.z, eye.y, w);
    fallen.x += w.x * f.gameDt;
    fallen.y += speed * f.gameDt;
    fallen.z += w.z * f.gameDt;
    const n = Math.floor(DROPS * wet), sx = (w.x / speed) * len * 0.8, sz = (w.z / speed) * len * 0.8;
    for (let i = 0; i < n; i++) {
      const x = mod(seeds[i * 3] * BOX_W + fallen.x - eye.x, BOX_W) - BOX_W / 2 + (snow ? Math.sin(f.t + i) * 0.5 : 0);
      const y = mod(seeds[i * 3 + 1] * BOX_H - fallen.y - eye.y, BOX_H) - BOX_H / 2;
      const z = mod(seeds[i * 3 + 2] * BOX_W + fallen.z - eye.z, BOX_W) - BOX_W / 2, o = i * 6;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pos[o + 3] = x - sx + (snow ? 0.1 : 0); pos[o + 4] = y + len; pos[o + 5] = z - sz;
    }
    drops.geometry.setDrawRange(0, n * 2);
    drops.geometry.attributes.position.needsUpdate = true;
    drops.position.copy(camera.position);
    drops.material.opacity = mix(0.42, 0.95, cold);
    drops.material.color.copy(sky.tone.horizon).lerp(this.white, snow ? 0.8 : 0.45);
  }
}
