import * as THREE from 'three';
import { TRAIL, type Animal } from '../sim/animals';
import { smooth } from '../sim/math';
import { earthSerpent, SERPENT } from './animals/snakes';
import type { Frame } from './frame';
import { merge } from './geometry';
import { material } from './stage';

/** How high it raises its head when awake, and how much of the body behind it rises too, metres. */
const RAISE = 4, NECK = 12;
/** It lies a little into the ground, so that no gap shows on uneven land. */
const SUNK = 0.35;

/** Where the body is at some distance behind the head: its place, its heading, and how steeply it rises. */
interface Joint { x: number; y: number; z: number; c: number; s: number; cp: number; sp: number }

/** Draws earth serpents: one model laid out straight, bent every frame along the way the head has come. */
export class SerpentView {
  private readonly straight = merge(earthSerpent());
  private readonly meshes: THREE.Mesh[] = [];
  /** How far each has raised its head, 0 to 1. */
  private readonly awake = new WeakMap<Animal, number>();
  private readonly joints: Joint[] = Array.from({ length: Math.ceil(SERPENT / TRAIL) + 1 }, () => ({ x: 0, y: 0, z: 0, c: 1, s: 0, cp: 1, sp: 0 }));
  private used = 0;

  constructor(private readonly scene: THREE.Scene) {}

  start(): void {
    this.used = 0;
    for (const m of this.meshes) m.visible = false;
  }

  draw(a: Animal, f: Frame): void {
    const m = (this.meshes[this.used++] ??= this.make());
    m.visible = true;
    m.position.set(a.x - f.origin.x, 0, a.z - f.origin.z);
    const before = this.awake.get(a) ?? 0, up = before + ((a.state === 'graze' ? 0 : 1) - before) * (1 - Math.exp(-f.gameDt / 2));
    this.awake.set(a, up);
    this.follow(a, up, a.state === 'look' && !f.calm ? 0.3 * Math.sin(f.t * 0.45) : 0);
    this.bend(m.geometry);
  }

  private make(): THREE.Mesh {
    const g = new THREE.BufferGeometry(), { position, color } = this.straight.attributes, m = new THREE.Mesh(g, material);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position.array.length), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', color);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  /** Works out the joints, one every TRAIL metres from the neck to the tail, seen from the head. */
  private follow(a: Animal, up: number, look: number): void {
    const { joints } = this, trail = a.trail!, part = (a.gone! % TRAIL) / TRAIL;
    joints.forEach((j, i) => { // the first place of the trail lies part of a step behind the head
      const k = Math.min(trail.length - 2, Math.max(0, i - part)), n = Math.floor(k), q = k - n, p = trail[n], o = trail[n + 1];
      j.x = p.x + (o.x - p.x) * q - a.x;
      j.z = p.z + (o.z - p.z) * q - a.z;
      j.y = p.y + (o.y - p.y) * q - SUNK + up * RAISE * smooth(NECK, 0, i * TRAIL);
    });
    joints.forEach((j, i) => { // looking over two metres each way keeps the skin smooth
      const n = joints[Math.max(0, i - 4)], o = joints[Math.min(joints.length - 1, i + 4)], dx = n.x - o.x, dz = n.z - o.z, flat = Math.hypot(dx, dz) || 1;
      const dir = Math.atan2(-dz, dx) + look * smooth(5, 0, i * TRAIL), rise = Math.atan2(n.y - o.y, flat) * smooth(-2, 6, i * TRAIL); // the head itself stays level
      j.c = Math.cos(dir);
      j.s = Math.sin(dir);
      j.cp = Math.cos(rise);
      j.sp = Math.sin(rise);
    });
  }

  private bend(g: THREE.BufferGeometry): void {
    const from = this.straight.attributes.position.array, to = g.attributes.position.array, { joints } = this, last = joints.length - 1;
    for (let i = 0; i < from.length; i += 3) {
      const x = from[i], y = from[i + 1], z = from[i + 2], k = Math.min(last - 0.001, Math.max(0, -x / TRAIL)), n = Math.floor(k), q = k - n, a = joints[n], b = joints[n + 1], w = 1 - q;
      const c = a.c * w + b.c * q, s = a.s * w + b.s * q, cp = a.cp * w + b.cp * q, sp = a.sp * w + b.sp * q, ahead = Math.max(0, x), along = ahead * cp - y * sp;
      to[i] = a.x * w + b.x * q + c * along + s * z;
      to[i + 1] = a.y * w + b.y * q + y * cp + ahead * sp;
      to[i + 2] = a.z * w + b.z * q - s * along + c * z;
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
}
