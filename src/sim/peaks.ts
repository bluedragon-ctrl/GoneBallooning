import { CFG } from '../config';
import type { Land } from './land';
import type { CellRandom } from './random';
import { Recent } from './recent';
import { snowLineIn } from './snow';

export interface Peak {
  x: number;
  z: number;
  /** Height of the top. */
  h: number;
  /** Metres it rises above the snow line. Negative where it is bare. */
  white: number;
  /** A number of its own from 0 to 1, to give it a character. */
  luck: number;
}

/** The highest tops of the mountains, at most one per cell. They always come out the same. Finding one takes a moment, so ask for a few cells at a time. */
export class Peaks {
  private readonly known = new Recent<string, Peak | null>(1200);

  constructor(private readonly land: Land, private readonly random: CellRandom) {}

  /** The top in a cell of CFG.peaks.cell metres, if it has one. */
  in(i: number, j: number): Peak | null {
    const key = `${i},${j}`, known = this.known.get(key);
    return known === undefined ? this.known.set(key, this.find(i, j)) : known;
  }

  private find(i: number, j: number): Peak | null {
    const { cell, least } = CFG.peaks, { bare } = this.land, N = 5;
    let x = 0, z = 0, h = -Infinity;
    const look = (px: number, pz: number) => {
      const y = bare.at(px, pz).h;
      if (y <= h) return false;
      [x, z, h] = [px, pz, y];
      return true;
    };
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) look((i + (a + 0.5) / N) * cell, (j + (b + 0.5) / N) * cell);
    if (h < 0.6 * least) return null;
    for (const step of [36, 14, 5]) for (let k = 0; k < 30; k++) {
      const [px, pz] = [x, z];
      if (![[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([a, b]) => look(px + a * step, pz + b * step)).some(Boolean)) break;
    }
    if (h < least || Math.floor(x / cell) !== i || Math.floor(z / cell) !== j) return null; // it belongs to the cell its top is in
    const { warm, mount } = bare.at(x, z);
    return mount < 0.3 ? null : { x, z, h, white: h - snowLineIn(warm), luck: this.random.cell(i, j) };
  }
}
