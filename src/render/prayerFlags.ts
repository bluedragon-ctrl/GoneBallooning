import type * as THREE from 'three';
import type { FlagLine } from '../data/landmarks';
import { round } from '../data/blocks';
import { blocksGeometry } from './landmarkModels';
import { Streamers, type Blow } from './streamers';

/** Blue, white, red, green, yellow, always in this order: sky, air, fire, water, earth. */
const COLORS = ['#2f6fb5', '#f4f1e8', '#cf3f35', '#3f9a5a', '#efbd3a'], CORD = '#5a4a40';
/** Metres from flag to flag, the size of one, half the thickness of the cord, and the height of its lower end above the ground. */
const EACH = 1.42, SIZE = 1.18, THICK = 0.045, TIED = 1.75;
/** Wind (m/s) in which flags hang halfway between down and straight out, and how far a line itself is blown aside in strong wind, metres. */
const LIFTS = 1.6, SWAY = 0.6;
const POINTS = 24; // of one flag: two halves of cloth, then two pieces of the cord

/** Lines of small flags around a pole. They flutter with the wind there and hang down when it is calm. */
export class PrayerFlags extends Streamers {
  /** Heaps of stones that hold the lower ends. */
  readonly heaps: THREE.BufferGeometry;
  private readonly lines: { line: FlagLine; end: number; n: number }[];

  /** ground gives the height of the ground at a place as the landmark sees it, above its foot. */
  constructor(all: readonly FlagLine[], ground: (x: number, z: number) => number) {
    const lines = all.map((line) => { const end = ground(line.x, line.z) + TIED; return { line, end, n: Math.max(4, Math.round(Math.hypot(line.x, line.z, line.from - end) / EACH)) }; });
    const colors = lines.flatMap(({ n }) => Array.from({ length: n }, (_, i) => COLORS[i % 5])), low = Math.min(...lines.map((l) => l.end)) - 3, high = Math.max(...all.map((l) => l.from));
    super(colors.length * POINTS, (v) => (v % POINTS < 12 ? colors[Math.floor(v / POINTS)] : CORD), LIFTS, low, high, Math.hypot((high - low) / 2, Math.max(...all.map((l) => Math.hypot(l.x, l.z)))) + 2);
    this.lines = lines;
    this.heaps = blocksGeometry(this.lines.flatMap(({ line: { x, z }, end }, i) => {
      const y = end - TIED, r = 0.85;
      return [round(x, z, y - 3, y + r * 0.55, r * 1.25, r, 7, ['#8f8a82', '#817c76', '#9b948a'][i % 3], { rough: 0.1, turn: i }), round(x + 0.1, z, y + r * 0.5, y + r * 1.15, r * 0.85, r * 0.45, 6, '#87817a', { rough: 0.12, turn: i * 2 }), round(x, z, y, end + 0.15, 0.1, 0.09, 5, '#5e4334')];
    }));
  }

  protected pose({ speed, out, dx, dz }: Blow, t: number, calm: boolean): void {
    const { at } = this;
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
  }

  override dispose(): void {
    super.dispose();
    this.heaps.dispose();
  }
}
