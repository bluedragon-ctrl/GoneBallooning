import { CFG } from '../config';
import { BASKET, ENVELOPE } from '../data/balloon';
import type { Block } from '../data/landmarks';
import { PLANTS, type PlantShape } from '../data/plants';
import type { Falls } from './falls';
import type { Balloon } from './flight';
import { gapTo, standing, TALLEST, toLocal, WIDEST, type Gap, type Landmarks, type Standing } from './landmarks';
import { cellsWithin, clamp, smooth } from './math';
import type { Solid } from './plants';

const { radius: RADIUS, top: BASKET_TOP } = BASKET, { low: LOW, middle: MIDDLE, wide: WIDE, crown: CROWN } = ENVELOPE;
/** Farther away than this nothing can touch, and nothing grows higher than GROWN. */
const REACH = 23, GROWN = 36;
/** A basket this little below a rock's top slides up onto it. */
const STEP = 0.3;

const envelopeAt = (h: number) => (h < LOW ? 0 : 0.75 + (WIDE - 0.75) * Math.sin((Math.PI / 2) * clamp((h - LOW) / (MIDDLE - LOW), 0, 1)));
/** The balloon as landmarks feel it: basket, burner and the envelope, which is round at the top too. */
export const outlineAt = (h: number) => (h < BASKET_TOP ? RADIUS : h > MIDDLE ? WIDE * Math.sqrt(Math.max(0, 1 - ((h - MIDDLE) / (CROWN - MIDDLE)) ** 2)) : Math.max(0.3, envelopeAt(h)));
/** Landmarks around a place are looked up again after this many metres. */
const LOOK_AGAIN = 60;

/** Radius of the branches at height h above the plant's foot. */
function branchesAt(s: PlantShape, size: number, h: number): number {
  const t = (h / size - s.from) / (s.top - s.from);
  if (t < 0 || t > 1) return 0;
  return s.wide * size * (s.pointed ? 1 - t : Math.sqrt(1 - (2 * t - 1) ** 2));
}

/** Takes away the speed towards something solid, and gives a little back. Returns how fast it was. */
function bounce(b: Balloon, nx: number, nz: number): number {
  const into = -(b.vx * nx + b.vz * nz);
  if (into <= 0) return 0;
  b.vx += nx * into * 1.2;
  b.vz += nz * into * 1.2;
  return into;
}

/** Keeps the whole balloon in front of the cliffs of waterfalls. Returns how fast it hit one, m/s. */
export function stopAtFall(b: Balloon, falls: Falls): number {
  const near = falls.before(b.x, b.y, b.z, WIDE);
  if (!near) return 0;
  const { fall, off } = near, top = fall.top - b.y, foot = fall.foot - b.y;
  let deep = 0;
  for (const h of [0, BASKET_TOP - 0.01, LOW, 5, 7.5, MIDDLE, 12.5, top]) if (h >= 0 && h <= Math.min(top, CROWN) && h >= foot) deep = Math.max(deep, outlineAt(h) - off);
  if (!deep) return 0;
  b.x += fall.dx * deep;
  b.z += fall.dz * deep;
  return bounce(b, fall.dx, fall.dz);
}

/** Trees, rocks and landmarks as the balloon feels them. */
export class Obstacles {
  /** The plant whose branches held the balloon most when branches() last looked; null for none, or for the crown of a landmark. */
  brushed: Solid | null = null;
  /** Whether what stop() last hit hardest was the trunk of a tree. */
  trunk = false;
  private built: Standing[] = [];
  private builtX = NaN;
  private builtZ = NaN;
  private readonly gap: Gap = { distance: 0, nx: 0, nz: 0 };

  constructor(private readonly solidsOf: (cx: number, cz: number) => readonly Solid[], private readonly landmarks?: Pick<Landmarks, 'around'> & Partial<Pick<Landmarks, 'built'>>) {}

  /** Whether a landmark is close enough to touch. They reach much higher than anything that grows. */
  tall(b: Balloon): boolean {
    return this.standing(b).length > 0;
  }

  /** How much branches hold the balloon, as drag per second. */
  branches(b: Balloon): number {
    let basket = 0, envelope = 0, most = 0;
    this.brushed = null;
    const felt = (s: Solid | null) => {
      const all = basket + envelope;
      if (all > most) this.brushed = s;
      most = Math.max(most, all);
    };
    this.near(b, (s, shape, trunk) => {
      if (PLANTS[s.kind].rock) return;
      const off = (shape.off ?? 0) * s.size, turn = s.turn ?? 0, d = off ? Math.hypot(b.x - s.x - off * Math.cos(turn), b.z - s.z + off * Math.sin(turn)) : trunk;
      const foot = s.y - b.y, top = foot + shape.top * s.size;
      if (top < 0) return;
      const low = foot + shape.from * s.size;
      for (const h of [0, BASKET_TOP]) basket = Math.max(basket, smooth(0, 1.2, branchesAt(shape, s.size, h - foot) + RADIUS - d));
      felt(s);
      if (top < LOW) return;
      const from = Math.max(low, LOW), to = Math.min(top, CROWN);
      if (from > to) return;
      for (const k of [0, 0.35, 0.7, 1]) {
        const h = from + (to - from) * k;
        envelope = Math.max(envelope, smooth(0, 3, branchesAt(shape, s.size, h - foot) + envelopeAt(h) - d));
      }
      felt(s);
    });
    for (const l of this.standing(b)) for (const c of l.crowns ?? []) {
      const [x, z] = toLocal(l, b.x, b.z), d = Math.hypot(x - c.x, z - c.z), foot = l.y + c.y - b.y;
      const leaves = (h: number) => c.wide * Math.sqrt(Math.max(0, 1 - ((h - foot) / c.tall) ** 2));
      for (const h of [0, BASKET_TOP]) basket = Math.max(basket, smooth(0, 1.2, leaves(h) && leaves(h) + RADIUS - d));
      for (const h of [LOW, 6, MIDDLE, 13]) envelope = Math.max(envelope, smooth(0, 3, leaves(h) && leaves(h) + envelopeAt(h) - d));
      felt(null);
    }
    return basket * CFG.landing.branches + envelope * CFG.landing.brush;
  }

  /** Top of the rock or landmark that the basket stands on or drops onto; -Infinity without one. */
  rockUnder(b: Balloon): number {
    let top = -Infinity;
    this.near(b, (s, shape, d) => {
      const t = s.y + shape.top * s.size;
      if (PLANTS[s.kind].rock && d < shape.wide * s.size + 0.5 && b.y >= t - STEP) top = Math.max(top, t);
    });
    this.blocks(b, (l, k, x, z) => {
      const t = l.y + k.top;
      if (b.y >= t - STEP && t > top && gapTo(k, x, z, k.top, l.stretch, this.gap).distance < 0.5) top = t;
    });
    return top;
  }

  /** Keeps the basket out of trunks and rocks, and the whole balloon out of landmarks. Returns how fast it hit one, m/s. */
  stop(b: Balloon): number {
    let hit = 0;
    const felt = (speed: number, trunk: boolean) => {
      if (speed <= hit) return;
      hit = speed;
      this.trunk = trunk;
    };
    this.near(b, (s, shape, d) => {
      const rock = PLANTS[s.kind].rock, radius = (rock ? shape.wide : shape.trunk) * s.size;
      const top = s.y + (rock ? shape.top * s.size - STEP : ((shape.from + shape.top) / 2) * s.size);
      if (!radius || b.y >= top || b.y + BASKET_TOP < s.y || d >= radius + RADIUS) return;
      const nx = d > 0.001 ? (b.x - s.x) / d : 1, nz = d > 0.001 ? (b.z - s.z) / d : 0;
      b.x = s.x + nx * (radius + RADIUS);
      b.z = s.z + nz * (radius + RADIUS);
      felt(bounce(b, nx, nz), !rock);
    });
    this.blocks(b, (l, k, x, z) => felt(this.keepOut(b, l, k, x, z), false));
    return hit;
  }

  /** Moves the balloon out of a block the shortest way: sideways, or down if it rose against it. */
  private keepOut(b: Balloon, l: Standing, k: Block, x: number, z: number): number {
    const foot = l.y + k.y - b.y, top = l.y + k.top - b.y, low = Math.max(0, foot), high = Math.min(CROWN, top), { gap } = this;
    if (top < STEP || low >= high) return 0;
    let deep = 0, nx = 0, nz = 0;
    for (const h of [low, high, BASKET_TOP - 0.01, LOW, 5, 7.5, MIDDLE, 12.5]) {
      if (h < low || h > high) continue;
      gapTo(k, x, z, h + b.y - l.y, l.stretch, gap);
      const d = outlineAt(h) - gap.distance;
      if (d <= deep) continue;
      deep = d;
      nx = gap.nx;
      nz = gap.nz;
    }
    if (!deep) return 0;
    if (foot > MIDDLE && CROWN - foot < deep) { // its top is under something
      const up = Math.max(0, b.vy);
      b.y -= CROWN - foot;
      b.vy = Math.min(b.vy, 0);
      return up;
    }
    const c = Math.cos(l.turn), s = Math.sin(l.turn), wx = nx * c + nz * s, wz = -nx * s + nz * c;
    b.x += wx * deep;
    b.z += wz * deep;
    return bounce(b, wx, wz);
  }

  /** Landmarks and houses near enough to touch. */
  private standing(b: Balloon): Standing[] {
    if (!this.landmarks) return this.built;
    if (!(Math.hypot(b.x - this.builtX, b.z - this.builtZ) < LOOK_AGAIN)) {
      const reach = REACH + LOOK_AGAIN;
      this.built = this.landmarks.built?.(b.x, b.z, reach) ?? this.landmarks.around(b.x, b.z, WIDEST + reach).map(standing);
      this.builtX = b.x;
      this.builtZ = b.z;
    }
    return this.built.filter((l) => b.y < l.y + TALLEST);
  }

  /** Every solid block of the landmarks around, with the balloon's place as that landmark sees it. */
  private blocks(b: Balloon, visit: (l: Standing, k: Block, x: number, z: number) => void): void {
    for (const l of this.standing(b)) for (const k of l.blocks) {
      if (k.thin || b.y > l.y + k.top + STEP || b.y + CROWN < l.y + k.y) continue;
      const [x, z] = toLocal(l, b.x, b.z); // again for each block, as the last one may have moved the balloon
      visit(l, k, x, z);
    }
  }

  private near(b: Balloon, visit: (s: Solid, shape: PlantShape, distance: number) => void): void {
    for (const [i, j] of cellsWithin(b.x, b.z, REACH, CFG.world.chunk)) for (const s of this.solidsOf(i, j)) {
      const shape = PLANTS[s.kind].shape;
      if (!shape || Math.abs(s.x - b.x) > REACH || Math.abs(s.z - b.z) > REACH || b.y > s.y + GROWN) continue;
      visit(s, shape, Math.hypot(s.x - b.x, s.z - b.z));
    }
  }
}
