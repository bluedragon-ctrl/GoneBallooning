import * as THREE from 'three';
import { CFG } from '../config';
import { mix, mod, smooth, TAU } from '../sim/math';
import { Rivers, type River, type RiverPoint } from '../sim/rivers';
import type { Simulation } from '../sim/simulation';
import { airOpacity, type Frame } from './frame';
import type { Sky } from './sky';

const MAX = 1300;
/** Metres between two points of a course, and between two wisps along it. */
const STEP = 40, GAP = 22, PIECES = 9;
const key = (r: River) => r.family + ',' + r.line;
/** Always the same number from 0 to 1 for the same wisp. */
const chance = (j: number, k: number) => mod(Math.sin(j * 12.9898 + k * 78.233) * 43758.5453, 1);

/** The stretch of a river in view, as points STEP apart. It grows ahead and is dropped behind. */
class Course {
  private readonly points: RiverPoint[];
  /** Number of the first point. Numbers never change, so wisps keep their places. */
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

  get from(): number {
    return this.first * STEP;
  }

  get to(): number {
    return (this.first + this.points.length - 1) * STEP;
  }

  at(metres: number, out: RiverPoint): RiverPoint {
    const s = metres / STEP - this.first, i = Math.min(this.points.length - 2, Math.floor(s)), k = s - i, a = this.points[i], b = this.points[i + 1];
    for (const n of ['x', 'y', 'z', 'dx', 'dz', 'slope'] as const) out[n] = mix(a[n], b[n], k);
    return out;
  }
}

/** A waving ribbon, folded along its middle: 1 long, 2 wide at its thickest, wider towards the head at +x. */
function wisp(): THREE.BufferGeometry {
  const at = Array.from({ length: PIECES + 1 }, (_, i) => {
    const t = i / PIECES, half = Math.sin(Math.PI * t ** 1.5) ** 0.8, y = 0.9 * Math.sin(t * 5.2), z = 1.3 * Math.sin(t * 4.1 + 1);
    return [[t - 0.7, y - 0.3 * half, z - half], [t - 0.7, y + 0.3 * half, z], [t - 0.7, y - 0.3 * half, z + half]];
  });
  const out: number[] = [];
  for (let i = 0; i < PIECES; i++) for (const j of [0, 1]) {
    const a = at[i][j], b = at[i][j + 1], c = at[i + 1][j], d = at[i + 1][j + 1];
    out.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/** Wind rivers: ribbons of bright air that race along the edge of the stream and leave its middle open, like a tunnel without walls. */
export class RiverView {
  private readonly courses = new Map<string, Course>();
  private readonly look = new THREE.MeshLambertMaterial({ color: '#d6fbf6', side: THREE.DoubleSide, transparent: true, depthWrite: false });
  private readonly mesh = new THREE.InstancedMesh(wisp(), this.look, MAX);
  private readonly p: RiverPoint = { x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0 };
  private readonly place = new THREE.Matrix4();
  private readonly ahead = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly tint = new THREE.Color('#5fd6d2');
  /** How far the wisps have travelled. */
  private flown = 0;
  private wait = 0;
  private atX = NaN;
  private atZ = NaN;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  update(f: Frame, eye: THREE.Vector3, sky: Sky): void {
    const { sim, courses, mesh } = this;
    if ((this.wait -= f.dt) < 0 || !(Math.hypot(f.x - this.atX, f.z - this.atZ) < 60)) this.survey(f);
    this.look.opacity = airOpacity(f.daylight);
    this.look.emissive.copy(sky.tone.horizon).lerp(this.tint, 0.5).multiplyScalar(mix(0.45, 0.42, f.daylight));
    this.flown += Rivers.speed(sim.weather.wind) * f.gameDt;
    mesh.count = 0;
    for (const c of courses.values()) this.draw(c, f, eye);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private survey(f: Frame): void {
    const { rivers } = this.sim, { courses } = this, near = rivers.near(f.x, f.z, f.reach), keep = new Set(near.map((n) => key(n.river)));
    for (const k of courses.keys()) if (!keep.has(k)) courses.delete(k);
    for (const n of near) {
      let c = courses.get(key(n.river));
      if (!c) courses.set(key(n.river), (c = new Course(n.river, n, rivers)));
      c.follow(f.x, f.z, f.reach);
    }
    this.wait = 1;
    this.atX = f.x;
    this.atZ = f.z;
  }

  private draw(c: Course, f: Frame, eye: THREE.Vector3): void {
    const { p, place, ahead, up, side, mesh, flown } = this, { halfWidth: W, halfHeight: H } = CFG.rivers;
    for (let j = Math.ceil((c.from - flown) / GAP); mesh.count < MAX; j++) {
      const s = j * GAP + flown;
      if (s >= c.to) break;
      c.at(s, p);
      // slowly winding around the middle, never through it
      const a = chance(j, 1) * TAU + s * 0.002, r = 0.62 + 0.36 * chance(j, 2);
      const across = Math.cos(a) * r * W, x = p.x - p.dz * across, y = p.y + Math.sin(a) * r * H, z = p.z + p.dx * across;
      const far = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const shown = (1 - smooth(0.8 * f.reach, f.reach, Math.hypot(x - f.x, z - f.z))) * smooth(12, 34, Math.hypot(x - f.x, y - f.y - 6, z - f.z)) * smooth(10, 30, far);
      if (shown < 0.02) continue;
      const wide = mix(0.8, 1.9, chance(j, 3)) * (1 + far / 700) * shown, long = mix(45, 110, chance(j, 4)) * shown;
      ahead.set(p.dx, p.slope, p.dz).normalize();
      // the flat of the ribbon faces the middle of the stream
      up.set((-p.dz * Math.cos(a)) / W, Math.sin(a) / H, (p.dx * Math.cos(a)) / W);
      side.crossVectors(ahead, up).normalize();
      up.crossVectors(side, ahead);
      place.makeBasis(ahead.multiplyScalar(long), up.multiplyScalar(wide), side.multiplyScalar(wide)).setPosition(x - f.origin.x, y, z - f.origin.z);
      mesh.setMatrixAt(mesh.count++, place);
    }
  }
}
