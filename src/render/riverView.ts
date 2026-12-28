import * as THREE from 'three';
import { CFG } from '../config';
import { fade, mix, TAU } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import { Rivers, type River, type RiverPoint } from '../sim/rivers';
import type { Simulation } from '../sim/simulation';
import { LIT, SHADED } from './airPaths';
import { Refresh, type Frame } from './frame';

const MAX = 1300;
/** Metres between two points of a course. */
const STEP = 40;
/** Ribbons end where they come this close to the eye or the balloon, metres, and get thinner from `thin` on, or they would cover the view from inside. */
const CLOSE = { thin: 320, eye: [18, 65], balloon: [12, 34] } as const;
const key = (r: River) => r.family + ',' + r.line;

/** The stretch of a river in view, as points STEP apart. It grows ahead and is dropped behind. */
class Course {
  private readonly points: RiverPoint[];
  /** Number of the first point. Numbers never change, so ribbons keep their places. */
  private first = 0;

  constructor(readonly river: River, start: RiverPoint, private readonly rivers: Rivers) {
    this.points = [start];
  }

  follow(x: number, z: number, reach: number): void {
    const { points, river, rivers } = this, far = (p: RiverPoint) => Math.hypot(p.x - x, p.z - z);
    while (points.length > 1 && far(points[0]) > reach + 3 * STEP) {
      points.shift();
      this.first++;
    }
    while (points.length > 1 && far(points[points.length - 1]) > reach + 3 * STEP) points.pop();
    while (far(points[points.length - 1]) < reach) points.push(rivers.along(river, points[points.length - 1], STEP));
    while (far(points[0]) < reach) {
      points.unshift(rivers.along(river, points[0], -STEP));
      this.first--;
    }
  }

  /** After a jump in the debug panel no point may be left nearby, and then it cannot grow back. */
  lost(x: number, z: number, reach: number): boolean {
    return this.points.every((p) => Math.hypot(p.x - x, p.z - z) > reach + 3 * STEP);
  }

  get from(): number {
    return this.first * STEP;
  }

  get to(): number {
    return (this.first + this.points.length - 1) * STEP;
  }

  at(metres: number, out: RiverPoint): RiverPoint {
    const s = metres / STEP - this.first, i = Math.max(0, Math.min(this.points.length - 2, Math.floor(s))), k = s - i, a = this.points[i], b = this.points[i + 1];
    out.x = mix(a.x, b.x, k);
    out.y = mix(a.y, b.y, k);
    out.z = mix(a.z, b.z, k);
    out.dx = mix(a.dx, b.dx, k);
    out.dz = mix(a.dz, b.dz, k);
    out.slope = mix(a.slope, b.slope, k);
    return out;
  }
}

/** Pieces along a ribbon, and numbers per ribbon: tail, middle, head, half width and strength. */
const LONG = 16, NUMBERS = 11;

/**
 * Ribbons that look like those of `airPaths`: pale, with a lit and a shaded half, always turned to the eye. Each is a curve through
 * three points, and the graphics card does the rest, so that there can be many, seen from far away.
 */
class RiverRibbons {
  private readonly data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * NUMBERS), NUMBERS).setUsage(THREE.DynamicDrawUsage);
  private readonly shape = new THREE.InstancedBufferGeometry();
  private readonly look = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  private readonly balloon = { value: new THREE.Vector3() };
  readonly mesh = new THREE.Mesh(this.shape, this.look);
  count = 0;

  constructor() {
    // position: how far along from tail to head, and how far across from edge (-1) to edge (1)
    const at: number[] = [], color: number[] = [];
    for (let i = 0; i < LONG; i++) for (const [from, to, tone] of [[1, 0, LIT], [0, -1, SHADED]] as const) {
      const a = i / LONG, b = (i + 1) / LONG;
      at.push(a, from, 0, a, to, 0, b, from, 0, b, from, 0, a, to, 0, b, to, 0);
      for (let v = 0; v < 6; v++) color.push(...tone);
    }
    this.shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.shape.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    ['tail', 'middle', 'head'].forEach((name, i) => this.shape.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, 3, i * 3)));
    this.shape.setAttribute('size', new THREE.InterleavedBufferAttribute(this.data, 2, 9));
    this.mesh.frustumCulled = false;
    this.look.onBeforeCompile = (shader) => {
      shader.uniforms.balloon = this.balloon;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 tail, middle, head;
          attribute vec2 size;
          uniform vec3 balloon;
          varying float solid;`)
        .replace('#include <begin_vertex>', `float u = position.x;
          vec3 transformed = tail * (1. - u) * (1. - 2. * u) + middle * 4. * u * (1. - u) + head * u * (2. * u - 1.);
          vec3 onward = tail * (4. * u - 3.) + middle * (4. - 8. * u) + head * (4. * u - 1.);
          vec3 sight = transformed - cameraPosition;
          // across the wind and the line of sight; the lit half is the upper one
          vec3 across = cross(onward, sight);
          across *= (across.y < 0. ? -1. : 1.) / max(length(across), .001);
          solid = size.y * min(1., u * 1.6) * smoothstep(${CLOSE.eye[0]}., ${CLOSE.eye[1]}., length(sight)) * smoothstep(${CLOSE.balloon[0]}., ${CLOSE.balloon[1]}., distance(transformed, balloon));
          transformed += across * position.y * size.x * clamp(length(sight) / ${CLOSE.thin}., .12, 1.) * pow(max(0., sin(PI * pow(u, 1.6))), .7);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float solid;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= solid;');
    };
  }

  add(tail: THREE.Vector3, middle: THREE.Vector3, head: THREE.Vector3, wide: number, strength: number): void {
    if (this.count >= MAX) return;
    const to = this.data.array as Float32Array, at = this.count++ * NUMBERS;
    tail.toArray(to, at);
    middle.toArray(to, at + 3);
    head.toArray(to, at + 6);
    to[at + 9] = wide;
    to[at + 10] = strength;
  }

  finish(f: Frame): void {
    const { solid } = CFG.rivers.ribbons;
    this.shape.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.data.needsUpdate = true;
    this.balloon.value.set(f.x - f.origin.x, f.y + 6, f.z - f.origin.z);
    this.look.color.set('#ffffff').multiplyScalar(mix(0.6, 1, f.daylight));
    this.look.opacity = mix(solid[0], solid[1], f.daylight);
  }
}

/** Wind rivers: long, thick ribbons that race along the edge of the stream and leave its middle open, like a tunnel without walls. */
export class RiverView {
  private readonly ribbons = new RiverRibbons();
  private readonly courses = new Map<string, Course>();
  private readonly p: RiverPoint = { x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0 };
  private readonly tail = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly head = new THREE.Vector3();
  /** How far the ribbons have travelled. */
  private flown = 0;
  private readonly again = new Refresh(1, 60);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    scene.add(this.ribbons.mesh);
  }

  update(f: Frame, eye: THREE.Vector3): void {
    const { sim, courses } = this;
    if (this.again.due(f)) this.survey(f);
    this.flown += Rivers.speed(sim.weather.wind) * f.gameDt;
    this.ribbons.count = 0;
    for (const c of courses.values()) this.draw(c, f, eye);
    this.ribbons.finish(f);
  }

  private survey(f: Frame): void {
    const { rivers } = this.sim, { courses } = this, near = rivers.near(f.x, f.z, f.reach), keep = new Set(near.map((n) => key(n.river)));
    for (const k of courses.keys()) if (!keep.has(k)) courses.delete(k);
    for (const n of near) {
      let c = courses.get(key(n.river));
      if (!c || c.lost(f.x, f.z, f.reach)) courses.set(key(n.river), (c = new Course(n.river, n, rivers)));
      c.follow(f.x, f.z, f.reach);
    }
  }

  /** Runs for hundreds of ribbons in every frame, so it makes no arrays and no objects. */
  private draw(c: Course, f: Frame, eye: THREE.Vector3): void {
    const { flown, tail, middle, head } = this, { gap, long, wide, grows } = CFG.rivers.ribbons;
    for (let j = Math.ceil((c.from - flown) / gap); ; j++) {
      const s = j * gap + flown;
      if (s >= c.to) break;
      const turn = chance(j, 1) * TAU, r = 0.62 + 0.36 * chance(j, 2);
      this.edge(c, s, turn, r, f, middle);
      const dx = middle.x + f.origin.x - f.x, dz = middle.z + f.origin.z - f.z, shown = fade(Math.sqrt(dx * dx + dz * dz), f.reach);
      if (shown < 0.02) continue;
      const half = mix(long[0], long[1], chance(j, 4)) / 2, ex = middle.x + f.origin.x - eye.x, ey = middle.y - eye.y, ez = middle.z + f.origin.z - eye.z, far = Math.sqrt(ex * ex + ey * ey + ez * ez);
      this.ribbons.add(this.edge(c, s - half, turn, r, f, tail), middle, this.edge(c, s + half, turn, r, f, head), mix(wide[0], wide[1], chance(j, 3)) * (1 + far / grows), shown);
    }
  }

  /** Where a ribbon passes at this point of the course, as drawn. turn and r are its place around the middle, r as a share of the way out. It winds slowly around the middle, never through it. */
  private edge(c: Course, s: number, turn: number, r: number, f: Frame, out: THREE.Vector3): THREE.Vector3 {
    const { x, y, z, dx, dz } = c.at(s, this.p), a = turn + s * 0.002;
    const across = Math.cos(a) * r * CFG.rivers.halfWidth;
    return out.set(x - dz * across - f.origin.x, y + Math.sin(a) * r * CFG.rivers.halfHeight, z + dx * across - f.origin.z);
  }
}
