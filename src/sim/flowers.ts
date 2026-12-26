import { BIOMES, FLOWER_FIELDS as F, MOUNTAINS } from '../data/biomes';
import { inSite, type Land } from './land';
import { clamp, mix, TAU } from './math';
import type { CellRandom } from './random';
import { patchAt } from './patches';
import { Recent } from './recent';
import { snowLineIn } from './snow';

export interface FlowerField {
  x: number;
  z: number;
  /** Half its length, and its width compared with that. */
  r: number;
  narrow: number;
  turn: number;
  colors: readonly string[];
}

/** Nothing of a field lies farther from its middle than this many times its r. */
export const RAGGED = 1.75;

/** Fields of the mountains lie in this zone of theirs or below it, see biomes.ts. */
const HIGH_MEADOW = 2;
/** Steepest ground of such a field: metres up or down from its middle, this far away. */
const STEEP = 9, STEEP_AWAY = 30;

/** Fields of flowers in one colour, in the meadows. Their outlines are ragged, never round. */
export class Flowers {
  private readonly fields = new Recent<number, FlowerField | null>(200);
  private cellI = NaN;
  private cellJ = NaN;
  private near: FlowerField[] = [];

  constructor(private readonly land: Land, private readonly cells: CellRandom) {}

  /** Fields that may reach this place. Uses the land's reused sample: call it before land.at(). */
  around(x: number, z: number): readonly FlowerField[] {
    const i = Math.floor(x / F.cell), j = Math.floor(z / F.cell);
    if (i === this.cellI && j === this.cellJ) return this.near;
    this.cellI = i;
    this.cellJ = j;
    this.near = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const key = a * 2 ** 26 + b, known = this.fields.get(key), f = known === undefined ? this.fields.set(key, this.fieldIn(a, b)) : known;
      if (f) this.near.push(f);
    }
    return this.near;
  }

  /** How much a place belongs to a field, 0 to 1. */
  strength(f: FlowerField, x: number, z: number): number {
    const dx = x - f.x, dz = z - f.z, c = Math.cos(f.turn), s = Math.sin(f.turn), d = Math.hypot(dx * c - dz * s, (dx * s + dz * c) / f.narrow) / f.r;
    if (d > RAGGED) return 0;
    const { noise } = this.land;
    return clamp((1 - d + 0.75 * noise(x / (f.r * 0.8) + 3.1, z / (f.r * 0.8)) + 0.4 * noise(x / (f.r * 0.3), z / (f.r * 0.3) + 8.7)) * 2, 0, 1);
  }

  private fieldIn(a: number, b: number): FlowerField | null {
    const c = this.cells;
    if (c.cell(a, b, 0) > F.share) return null;
    const x = (a + 0.2 + 0.6 * c.cell(a, b, 1)) * F.cell, z = (b + 0.2 + 0.6 * c.cell(a, b, 2)) * F.cell, l = this.land.at(x, z);
    const { h, warm } = l, meadow = l.biome[0] >= 0.6, high = l.biome[MOUNTAINS] >= 0.6;
    if (!(meadow || high) || h < 3 || inSite(l) || this.land.falls.near(x, z, 15)) return null;
    if (high && (patchAt(this.land.noise, BIOMES[MOUNTAINS].patches!, x, z, h - snowLineIn(warm)) < HIGH_MEADOW || [0, 1, 2, 3].some((i) => Math.abs(this.land.ground(x + STEEP_AWAY * Math.cos(i * TAU / 4), z + STEEP_AWAY * Math.sin(i * TAU / 4)) - h) > STEEP))) return null;
    const colors = high ? F.alpine : F.colors;
    return {
      x, z, r: mix(F.radius[0], F.radius[1], c.cell(a, b, 3)), narrow: mix(0.4, 0.8, c.cell(a, b, 4)), turn: c.cell(a, b, 5) * TAU,
      colors: colors[Math.floor(c.cell(a, b, 6) * colors.length)],
    };
  }
}

if (BIOMES[0].name !== 'Meadow') throw new Error('Flower fields belong to the first biome, the meadow');
