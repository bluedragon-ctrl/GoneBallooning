import { WASHING } from '../data/villages';
import type { Built } from '../sim/villagePlan';
import { Streamers, type Blow } from './streamers';

const { long: LONG, y: TOP, cloths: CLOTHS } = WASHING;
/** Pieces of each cloth across and down. */
const COLS = 2, ROWS = 3, CORNERS = COLS * ROWS * 6;

/** The washing of one village on its lines. It swings away from the wind and hangs down when it is calm. */
export class Washing extends Streamers {
  constructor(private readonly lines: readonly Built[]) {
    const heights = lines.map((l) => l.y);
    super(lines.length * CLOTHS.length * CORNERS, (i) => CLOTHS[Math.floor(i / CORNERS) % CLOTHS.length][3], 5, Math.min(...heights), Math.max(...heights) + TOP, Math.max(...lines.map((l) => Math.hypot(l.x, l.z))) + LONG + Math.max(...heights) - Math.min(...heights));
  }

  protected pose({ speed, out, dx, dz }: Blow, t: number, calm: boolean): void {
    let v = 0;
    this.lines.forEach((l, n) => {
      const c = Math.cos(l.turn), s = Math.sin(l.turn), across = dx * s + dz * c, wave = calm ? 0 : out;
      CLOTHS.forEach(([along, half, tall], m) => {
        /** A place on the cloth: u from side to side, w from the line down, both in pieces. */
        const put = (u: number, w: number) => {
          const k = w / ROWS, phase = t * (2.2 + speed * 0.3) - k * 2.4 + u * 1.1 + m * 1.7 + n;
          const swing = 1.15 * out * across + 0.22 * wave * k * Math.sin(phase), x = (along - 0.5) * LONG + (u / COLS - 0.5) * 2 * half + 0.05 * wave * k * Math.sin(phase * 0.7), z = tall * k * Math.sin(swing);
          this.at.setXYZ(v++, l.x + x * c + z * s, l.y + TOP - tall * k * Math.cos(swing), l.z - x * s + z * c);
        };
        for (let u = 0; u < COLS; u++) for (let w = 0; w < ROWS; w++) {
          put(u, w); put(u, w + 1); put(u + 1, w);
          put(u + 1, w); put(u, w + 1); put(u + 1, w + 1);
        }
      });
    });
  }
}
