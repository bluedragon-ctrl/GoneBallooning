import { BIOMES, SITE_CELL, SITES } from '../data/biomes';
import { clamp, mix, smooth } from './math';
import type { Noise } from './noise';
import type { CellRandom } from './random';

export interface LandSample {
  /** Height of the ground. Water lies at 0 everywhere. */
  h: number;
  /** Share of each large biome, same order as BIOMES, adding up to 1. */
  biome: Float32Array;
  /** Strength of each small biome, same order as SITES. */
  site: Float32Array;
  mount: number;
  warm: number;
}

export interface PlacedSite {
  type: number;
  x: number;
  z: number;
  r: number;
}

/** The land. Everything follows from (x, z) and the seed. */
export class Land {
  private readonly sample: LandSample = {
    h: 0, biome: new Float32Array(BIOMES.length), site: new Float32Array(SITES.length), mount: 0, warm: 0,
  };
  private cellI = NaN;
  private cellJ = NaN;
  private near: PlacedSite[] = [];

  constructor(readonly noise: Noise, private readonly cells: CellRandom) {}

  sitesAround(x: number, z: number): readonly PlacedSite[] {
    const i = Math.floor(x / SITE_CELL), j = Math.floor(z / SITE_CELL);
    if (i === this.cellI && j === this.cellJ) return this.near;
    this.cellI = i;
    this.cellJ = j;
    this.near = [];
    const c = this.cells;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      let p = c.cell(a, b, 1);
      for (let type = 0; type < SITES.length; type++) {
        const s = SITES[type];
        if (p < s.share) {
          this.near.push({
            type,
            x: (a + 0.25 + 0.5 * c.cell(a, b, 2)) * SITE_CELL,
            z: (b + 0.25 + 0.5 * c.cell(a, b, 3)) * SITE_CELL,
            r: mix(s.radius[0], s.radius[1], c.cell(a, b, 4)),
          });
          break;
        }
        p -= s.share;
      }
    }
    return this.near;
  }

  /** The result is one reused object: read what you need before calling again. */
  at(x: number, z: number): Readonly<LandSample> {
    const { noise, sample: L } = this;
    const warm = clamp(0.5 + 0.62 * noise(x / 2600 + 3.7, z / 2600 + 8.1) + 0.06 * noise(x / 300, z / 300 + 5), 0, 1);
    const wet = clamp(0.5 + 0.62 * noise(x / 2100 + 31.3, z / 2100 + 17.9) + 0.06 * noise(x / 260 + 9, z / 260), 0, 1);
    let sum = 0, hill = 0;
    for (let i = 0; i < BIOMES.length; i++) {
      const b = BIOMES[i].at, d = (warm - b[0]) ** 2 + (wet - b[1]) ** 2;
      sum += L.biome[i] = Math.exp(-d * 95) + 1e-9;
    }
    for (let i = 0; i < BIOMES.length; i++) hill += (L.biome[i] /= sum) * BIOMES[i].hill;
    let h = 10 + hill * (1.1 * noise(x / 270, z / 270) + 0.4 * noise(x / 105 + 7, z / 105)) + 1.1 * noise(x / 38, z / 38 + 3);
    if (h < 3) h = 3 + (h - 3) * 0.2;

    const mount = smooth(0.16, 0.5, noise(x / 1900 + 51.2, z / 1900 + 4.4));
    if (mount > 0) {
      const k = 1 - Math.min(1, (Math.sqrt(noise(x / 340 + 2, z / 340) ** 2 + 0.02) - 0.1) * 1.7);
      h += mount * (34 + 88 * k * k + 20 * noise(x / 95, z / 95));
    }
    const river = smooth(0.007, 0.055, Math.abs(noise(x / 1600 + 13.7, z / 1600 + 71.3)));
    h = -4 + (h + 4) * river;

    L.site.fill(0);
    for (const s of this.sitesAround(x, z)) {
      const d = Math.hypot(x - s.x, z - s.z) / s.r;
      if (d > 1.7) continue;
      const t = SITES[s.type];
      const e = d * (1 + 0.28 * noise(x / 55 + s.r, z / 55));
      const k = (1 - smooth(t.edge, 1.2, e)) * (1 - mount);
      const floor = t.ripple ? t.floor + t.ripple * noise(x / 21, z / 21) : t.floor;
      h = mix(h, Math.min(h, floor), k);
      L.site[s.type] = Math.max(L.site[s.type], k);
    }
    L.h = h;
    L.mount = mount;
    L.warm = warm;
    return L;
  }

  ground(x: number, z: number): number {
    return this.at(x, z).h;
  }

  /** Ground or water, whichever is higher. */
  surface(x: number, z: number): number {
    return Math.max(0, this.at(x, z).h);
  }

  nameAt(x: number, z: number): string {
    const l = this.at(x, z);
    for (let i = 0; i < SITES.length; i++) if (l.site[i] > SITES[i].nameFrom) return SITES[i].name;
    if (l.h < 0) return 'River';
    if (l.mount > 0.45) return 'Mountains';
    return BIOMES[strongest(l.biome)].name;
  }
}

/** Whether a small biome, such as a lake or marsh, reaches this place. */
export const inSite = (l: Readonly<LandSample>) => l.site.some((v) => v > 0.05);

export function strongest(shares: ArrayLike<number>): number {
  let b = 0;
  for (let i = 1; i < shares.length; i++) if (shares[i] > shares[b]) b = i;
  return b;
}
