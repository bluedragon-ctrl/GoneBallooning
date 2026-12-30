import { CFG } from '../config';
import type { PlantKind } from '../data/plants';
import { VILLAGE, VILLAGES, type VillageKind } from '../data/villages';
import type { BareLand, Land } from './land';
import type { Landmarks, Standing } from './landmarks';
import { cellKey, cellsWithin, circleOf, mix, TAU } from './math';
import type { Rng, Stream } from './random';
import { Recent } from './recent';
import type { Rivers } from './rivers';
import type { Start } from './start';
import { holds, layOut, outOf, toPath, type Plan, type Plot } from './villagePlan';

/** A plant that people have put there. */
export interface Planted { kind: PlantKind; x: number; z: number; size: number; turn: number; tint: string }

export interface Village {
  /** The same for the same seed, whichever way you come. */
  id: string;
  /** The large biome it lies in. */
  home: string;
  kind: VillageKind;
  x: number;
  /** Height of the ground in its middle. */
  y: number;
  z: number;
  /** All places in it are metres from its middle. */
  plan: Plan;
  /** What is solid for the balloon. */
  solids: readonly Standing[];
  /** Fruit trees and the old oak, and what stands on the fields. */
  trees: readonly Planted[];
  crops: readonly Planted[];
}

const GREENS = ['#8fb84a', '#7fa842', '#9cc255'];

/**
 * Villages, at most one in a map cell. They give way to landmarks and never move one, and like them stand on the land as
 * it is. Finding and planning one takes a while, so each is remembered.
 */
export class Villages {
  private readonly cells = new Recent<number, Village | null>(60);

  constructor(private readonly land: Land, private readonly rivers: Rivers, private readonly stream: Stream, private readonly start: Start, private readonly landmarks: Pick<Landmarks, 'around'>) {}

  /** All villages whose middle lies up to this far from a place. */
  around(x: number, z: number, reach: number): Village[] {
    const out: Village[] = [];
    for (const [i, j] of cellsWithin(x, z, reach, VILLAGE.cell)) {
      const v = this.cells.of(cellKey(i, j), () => this.find(i, j));
      if (v && Math.hypot(v.x - x, v.z - z) <= reach) out.push(v);
    }
    return out;
  }

  /** Whether herds keep away from here: the middle of a village, its buildings, its fenced orchards and its pens. */
  covers(x: number, z: number, room: number): boolean {
    return this.around(x, z, VILLAGE.reach + room).some((v) => {
      const dx = x - v.x, dz = z - v.z, at = (p: Plot) => holds(p, dx, dz, room);
      return Math.hypot(dx, dz) < VILLAGE.core || v.plan.houses.some(at) || v.plan.orchards.some(at) || v.plan.pens.some(at) || v.plan.small.some(at);
    });
  }

  /** Whether nothing wild grows here: on fields, paths and beside houses, and no tree in the clearing, whose edge is ragged. */
  clears({ x: vx, z: vz, kind, plan }: Village, x: number, z: number, big: boolean): boolean {
    const dx = x - vx, dz = z - vz, d = Math.hypot(dx, dz), room = big ? 4.5 : 0.6, at = (p: Plot) => holds(p, dx, dz, room);
    if (d > VILLAGE.reach + 15) return false;
    if (big && kind.clearing && d < kind.clearing * (1.04 + 0.2 * this.land.noise(x / 38, z / 38))) return true;
    return (big && (holds(plan.open, dx, dz, 3) || plan.pens.some(at))) || plan.houses.some(at) || plan.fields.some(at) || plan.orchards.some(at) || plan.small.some(at) || plan.paths.some((l) => toPath(l, dx, dz) < l.wide + room * 0.4);
  }

  private find(i: number, j: number): Village | null {
    const { land: { bare }, landmarks, rivers, start } = this, S = VILLAGE.cell, r = this.stream.rngAt(i, j), luck = r(), place = (k: number) => (k + VILLAGE.edge + (1 - 2 * VILLAGE.edge) * r()) * S;
    // the first place decides in which land, or nearly every cell with a little meadow would get one
    const home = bare.nameAt(place(i), place(j)), kind = VILLAGES[home];
    if (!kind || luck > kind.share) return null;
    for (let t = 0, plans = 0; t < VILLAGE.tries && plans < VILLAGE.plans; t++) {
      const x = place(i), z = place(j);
      if (bare.nameAt(x, z) !== home || Math.hypot(x - start.x, z - start.z) < VILLAGE.fromStart || !this.suits(bare, x, z, home, kind)) continue;
      if (landmarks.around(x, z, VILLAGE.apart).length || rivers.near(x, z, CFG.rivers.halfWidth + 100).some((p) => p.y < 90) || !this.land.untouched(x, z, VILLAGE.reach)) continue;
      plans++;
      const plan = layOut(kind, r, (u, v) => bare.ground(x + u, z + v));
      if (plan) return this.build(`village ${i} ${j}`, home, kind, x, z, plan, r);
    }
    return null;
  }

  /** The same biome all around, dry and even enough. */
  private suits(land: BareLand, x: number, z: number, home: string, kind: VillageKind): boolean {
    let low = Infinity, high = -Infinity;
    for (const p of [[x, z] as const, ...circleOf(x, z, 35, 10), ...circleOf(x, z, 70, 10)]) {
      const h = land.ground(...p);
      low = Math.min(low, h);
      high = Math.max(high, h);
      if (low < VILLAGE.lowest || high - low > kind.steep) return false;
    }
    const reach = kind.clearing || 110;
    return [reach * 0.5, reach + 30].every((d) => circleOf(x, z, d, 10).every((p) => land.nameAt(...p) === home));
  }

  private build(id: string, home: string, kind: VillageKind, x: number, z: number, plan: Plan, r: Rng): Village {
    const solids = [...plan.houses, ...plan.small].filter((h) => h.model.blocks.some((b) => !b.thin)).map((h): Standing => ({ x: x + h.x, y: h.y, z: z + h.z, turn: h.turn, stretch: 1, blocks: h.model.blocks, wide: Math.hypot(...h.half) + 1 }));
    const trees: Planted[] = [], crops: Planted[] = [];
    /** Plants in rows, a little uneven. */
    const rows = (to: Planted[], kind: PlantKind, p: Plot, gap: number, [least, most]: readonly [number, number], loose: number, tints = ['#ffffff']) => {
      for (let u = -p.half[0] + gap / 2; u < p.half[0]; u += gap) for (let v = -p.half[1] + gap / 2; v < p.half[1]; v += gap) {
        const [px, pz] = outOf(p, u + (r() - 0.5) * gap * loose, v + (r() - 0.5) * gap * loose);
        to.push({ kind, x: x + px, z: z + pz, size: mix(least, most, r()), turn: r() * TAU, tint: tints[Math.floor(r() * tints.length)] });
      }
    };
    for (const f of plan.fields) {
      if (f.crop === 'wheat') rows(crops, 'wheat', f, 1.35, [0.9, 1.25], 0.6);
      if (f.crop === 'green') rows(crops, 'tuft', f, 1.3, [0.9, 1.3], 0.4, GREENS);
      if (f.crop === 'cabbage') rows(crops, 'cabbage', f, 1.9, [0.9, 1.3], 0.15);
      if (f.crop === 'stubble') rows(crops, 'sheaf', f, 6.5, [1, 1.3], 0.3);
    }
    for (const s of plan.small) if (s.id === 'garden') rows(crops, 'cabbage', s, 1.5, [0.7, 1.1], 0.2);
    for (const o of plan.orchards) rows(trees, o.fruit, o, 7.4, [0.8, 1.1], 0.2);
    if (plan.oak) trees.push({ kind: 'oak', x: x + plan.oak[0], z: z + plan.oak[1], size: 0.8, turn: r() * TAU, tint: '#ffffff' });
    return { id, home, kind, x, y: this.land.bare.ground(x, z), z, plan, solids, trees, crops };
  }
}
