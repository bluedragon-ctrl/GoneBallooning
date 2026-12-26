import * as THREE from 'three';
import type { FlagLine } from '../data/landmarks';
import { round } from '../data/blocks';
import { blocksGeometry } from './landmarkModels';

/** Blue, white, red, green, yellow, always in this order: sky, air, fire, water, earth. */
const COLORS = ['#2f6fb5', '#f4f1e8', '#cf3f35', '#3f9a5a', '#efbd3a'], CORD = '#5a4a40';
/** Metres from flag to flag, the size of one, half the thickness of the cord, and the height of its lower end above the ground. */
const EACH = 1.42, SIZE = 1.18, THICK = 0.045, TIED = 1.75;
/** Wind (m/s) in which flags hang halfway between down and straight out, and how far a line itself is blown aside in strong wind, metres. */
const LIFTS = 1.6, SWAY = 0.6;
const POINTS = 24; // of one flag: two halves of cloth, then two pieces of the cord

const look = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** Lines of small flags around a pole. They flutter with the wind there and hang down when it is calm. */
export class PrayerFlags {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** Heaps of stones that hold the lower ends. */
  readonly heaps: THREE.BufferGeometry;
  private readonly at: THREE.BufferAttribute;
  private readonly lines: { line: FlagLine; end: number; n: number }[];
  private wx = 0;
  private wz = 0;
  private fresh = true;

  /** ground gives the height of the ground at a place as the landmark sees it, above its foot. */
  constructor(lines: readonly FlagLine[], ground: (x: number, z: number) => number) {
    this.lines = lines.map((line) => { const end = ground(line.x, line.z) + TIED; return { line, end, n: Math.max(4, Math.round(Math.hypot(line.x, line.z, line.from - end) / EACH)) }; });
    const count = this.lines.reduce((sum, l) => sum + l.n, 0) * POINTS, colors = new Float32Array(count * 3), c = new THREE.Color(), g = new THREE.BufferGeometry();
    let v = 0;
    for (const { n } of this.lines) for (let i = 0; i < n; i++) for (let j = 0; j < POINTS; j++) c.set(j < 12 ? COLORS[i % 5] : CORD).toArray(colors, v++ * 3);
    this.at = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const low = Math.min(...this.lines.map((l) => l.end)) - 3, high = Math.max(...lines.map((l) => l.from));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (low + high) / 2, 0), Math.hypot((high - low) / 2, Math.max(...lines.map((l) => Math.hypot(l.x, l.z)))) + 2);
    this.mesh = new THREE.Mesh(g, look);
    this.mesh.castShadow = true;
    this.heaps = blocksGeometry(this.lines.flatMap(({ line: { x, z }, end }, i) => {
      const y = end - TIED, r = 0.85;
      return [round(x, z, y - 3, y + r * 0.55, r * 1.25, r, 7, ['#8f8a82', '#817c76', '#9b948a'][i % 3], { rough: 0.1, turn: i }), round(x + 0.1, z, y + r * 0.5, y + r * 1.15, r * 0.85, r * 0.45, 6, '#87817a', { rough: 0.12, turn: i * 2 }), round(x, z, y, end + 0.15, 0.1, 0.09, 5, '#5e4334')];
    }));
  }

  /** wx and wz are the wind as the landmark sees it, t the time in seconds, dt the time since the last picture. */
  update(wx: number, wz: number, t: number, dt: number, calm = false): void {
    const k = this.fresh ? 1 : 1 - Math.exp(-dt / 1.5);
    this.fresh = false;
    this.wx += (wx - this.wx) * k;
    this.wz += (wz - this.wz) * k;
    const speed = Math.hypot(this.wx, this.wz), out = speed / Math.hypot(speed, LIFTS), dx = speed > 0.01 ? this.wx / speed : 1, dz = speed > 0.01 ? this.wz / speed : 0, { at } = this;
    let v = 0;
    const a = [0, 0, 0], b = [0, 0, 0], p = [0, 0, 0], q = [0, 0, 0];
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, ex: number, ey: number, ez: number) => {
      at.setXYZ(v++, ax, ay, az); at.setXYZ(v++, bx, by, bz); at.setXYZ(v++, cx, cy, cz);
      at.setXYZ(v++, cx, cy, cz); at.setXYZ(v++, bx, by, bz); at.setXYZ(v++, ex, ey, ez);
    };
    /** How far one half of a flag reaches from its upper edge: lifted by the wind, with a little flutter to the side. */
    const reach = (to: number[], lift: number, side: number) => {
      const flat = Math.sin(lift) * SIZE / 2;
      to[0] = dx * flat - dz * side; to[1] = -Math.cos(lift) * SIZE / 2; to[2] = dz * flat + dx * side;
    };
    this.lines.forEach(({ line, end, n }, m) => {
      const point = (u: number, to: number[]) => { const bow = 4 * u * (1 - u); to[0] = line.x * u + dx * bow * SWAY * out; to[1] = line.from + (end - line.from) * u - line.sag * bow; to[2] = line.z * u + dz * bow * SWAY * out; };
      for (let i = 0; i < n; i++) {
        const wave = calm ? 0 : out, beat = t * (3 + speed * 0.5) - i * 0.9 + m * 2.1, lift = Math.asin(out) * 0.92 + 0.05 * Math.sin(i * 2.3 + m), curl = 0.3 * wave * Math.sin(beat);
        point((i + 0.12) / n, a); point((i + 0.88) / n, b);
        reach(p, lift + curl * 0.5, 0.1 * wave * Math.cos(beat * 0.8)); reach(q, lift - curl + 0.12 * wave, 0.16 * wave * Math.sin(beat * 0.8 + 1));
        quad(a[0], a[1], a[2], a[0] + p[0], a[1] + p[1], a[2] + p[2], b[0], b[1], b[2], b[0] + p[0], b[1] + p[1], b[2] + p[2]);
        quad(a[0] + p[0], a[1] + p[1], a[2] + p[2], a[0] + p[0] + q[0], a[1] + p[1] + q[1], a[2] + p[2] + q[2], b[0] + p[0], b[1] + p[1], b[2] + p[2], b[0] + p[0] + q[0], b[1] + p[1] + q[1], b[2] + p[2] + q[2]);
        for (const [from, to] of [[0, 0.5], [0.5, 1]]) { point((i + from) / n, a); point((i + to) / n, b); quad(a[0], a[1] + THICK, a[2], a[0], a[1] - THICK, a[2], b[0], b[1] + THICK, b[2], b[0], b[1] - THICK, b[2]); }
      }
    });
    at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.heaps.dispose();
  }
}
