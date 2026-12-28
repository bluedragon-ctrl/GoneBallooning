import type { Ribbon } from '../data/landmarks';
import { TAU } from '../sim/math';
import { Streamers, type Blow } from './streamers';

const COLORS = ['#3f9be6', '#62bdf2', '#3f9be6', '#fff6e0', '#4fabea'];
/** Pieces along a ribbon, and half its width in metres. */
const PIECES = 8, HALF = 0.2;
/** In wind of this speed (m/s) for each metre of the longest one, ribbons hang halfway between down and straight out: short ones are light. */
const LIFTS = 0.44;
const POINTS = PIECES * 6;

/** Ribbons tied to a landmark. They stream with the wind there and hang down when it is calm. */
export class Ribbons extends Streamers {
  private readonly row = new Float32Array((PIECES + 1) * 3);

  constructor(private readonly ties: readonly Ribbon[]) {
    const reach = Math.max(...ties.map((r) => r.long + Math.hypot(r.x, r.z))) + 2, low = Math.min(...ties.map((r) => r.y)), high = Math.max(...ties.map((r) => r.y));
    super(ties.length * POINTS, (i) => { const n = Math.floor(i / POINTS); return ties[n].color ?? COLORS[n % COLORS.length]; }, LIFTS * Math.max(...ties.map((r) => r.long)), low, high, (high - low) / 2 + reach);
  }

  protected pose({ speed, out, dx, dz }: Blow, t: number, calm: boolean): void {
    const { at, row } = this, wave = calm ? 0 : out;
    let v = 0;
    const put = (i: number, up: number) => at.setXYZ(v++, row[i * 3] - dx * up * (1 - out), row[i * 3 + 1] + up * out, row[i * 3 + 2] - dz * up * (1 - out));
    this.ties.forEach(({ x, y, z, long }, n) => {
      const step = long / PIECES;
      row.set([x, y, z]);
      for (let i = 1; i <= PIECES; i++) {
        const u = i / PIECES, phase = t * (2.5 + speed * 0.35) - u * TAU * 0.9 + n * 2.1;
        // sinks a little more towards its end; waves run along it, up and down and sideways
        const ahead = out * (1 - 0.12 * u), rise = -Math.sqrt(1 - ahead * ahead) * (0.55 + 0.45 * (1 - out) + 0.3 * u) + Math.sin(phase) * 0.3 * wave, side = Math.cos(phase * 0.8 + n) * 0.32 * wave * u;
        const px = dx * ahead - dz * side, pz = dz * ahead + dx * side, d = step / Math.hypot(px, rise, pz);
        row[i * 3] = row[i * 3 - 3] + px * d;
        row[i * 3 + 1] = row[i * 3 - 2] + rise * d;
        row[i * 3 + 2] = row[i * 3 - 1] + pz * d;
      }
      for (let i = 0; i < PIECES; i++) {
        put(i, HALF); put(i, -HALF); put(i + 1, HALF);
        put(i + 1, HALF); put(i, -HALF); put(i + 1, -HALF);
      }
    });
  }
}
