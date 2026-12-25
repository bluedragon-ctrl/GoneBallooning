import { CFG } from '../config';
import { PLANT_SHAPES, type PlantShape } from '../data/biomes';
import type { Balloon } from './flight';
import { clamp, smooth } from './math';
import type { Solid } from './plants';

/** Basket: radius and height. */
const BASKET = 0.85, BASKET_TOP = 1.3;
/** The envelope hangs between these heights above the basket's bottom, and is widest at the middle one. */
const LOW = 2.9, MIDDLE = 10, WIDEST = 4.5;
/** Farther away than this nothing can touch, and nothing grows higher than TALLEST. */
const REACH = 9, TALLEST = 14;
/** A basket this little below a rock's top slides up onto it. */
const STEP = 0.3;

const envelopeAt = (h: number) => (h < LOW ? 0 : 0.75 + (WIDEST - 0.75) * Math.sin((Math.PI / 2) * clamp((h - LOW) / (MIDDLE - LOW), 0, 1)));

/** Radius of the branches at height h above the plant's foot. */
function branchesAt(s: PlantShape, size: number, h: number): number {
  const t = (h / size - s.from) / (s.top - s.from);
  if (t < 0 || t > 1) return 0;
  return s.wide * size * (s.pointed ? 1 - t : Math.sqrt(1 - (2 * t - 1) ** 2));
}

/** Trees and rocks as the balloon feels them. */
export class Obstacles {
  constructor(private readonly solidsOf: (cx: number, cz: number) => readonly Solid[]) {}

  /** How much branches hold the balloon, as drag per second. */
  branches(b: Balloon): number {
    let basket = 0, envelope = 0;
    this.near(b, (s, shape, d) => {
      if (s.kind === 'rock') return;
      const foot = s.y - b.y, top = foot + shape.top * s.size;
      if (top < 0) return;
      const low = foot + shape.from * s.size;
      for (const h of [0, BASKET_TOP]) basket = Math.max(basket, smooth(0, 1.2, branchesAt(shape, s.size, h - foot) + BASKET - d));
      if (top < LOW) return;
      const from = Math.max(low, LOW);
      for (const k of [0, 0.35, 0.7, 1]) {
        const h = from + (top - from) * k;
        envelope = Math.max(envelope, smooth(0, 3, branchesAt(shape, s.size, h - foot) + envelopeAt(h) - d));
      }
    });
    return basket * CFG.landing.branches + envelope * CFG.landing.brush;
  }

  /** Top of the rock that the basket stands on or drops onto; -Infinity without one. */
  rockUnder(b: Balloon): number {
    let top = -Infinity;
    this.near(b, (s, shape, d) => {
      const t = s.y + shape.top * s.size;
      if (s.kind === 'rock' && d < shape.wide * s.size + 0.5 && b.y >= t - STEP) top = Math.max(top, t);
    });
    return top;
  }

  /** Keeps the basket out of trunks and rocks. Returns how fast it hit one, m/s. */
  stop(b: Balloon): number {
    let hit = 0;
    this.near(b, (s, shape, d) => {
      const rock = s.kind === 'rock', radius = (rock ? shape.wide : shape.trunk) * s.size;
      const top = s.y + (rock ? shape.top * s.size - STEP : ((shape.from + shape.top) / 2) * s.size);
      if (!radius || b.y >= top || b.y + BASKET_TOP < s.y || d >= radius + BASKET) return;
      const nx = d > 0.001 ? (b.x - s.x) / d : 1, nz = d > 0.001 ? (b.z - s.z) / d : 0, into = -(b.vx * nx + b.vz * nz);
      b.x = s.x + nx * (radius + BASKET);
      b.z = s.z + nz * (radius + BASKET);
      if (into <= 0) return;
      b.vx += nx * into * 1.2; // a little of it bounces back
      b.vz += nz * into * 1.2;
      hit = Math.max(hit, into);
    });
    return hit;
  }

  private near(b: Balloon, visit: (s: Solid, shape: PlantShape, distance: number) => void): void {
    const S = CFG.world.chunk;
    for (let i = Math.floor((b.x - REACH) / S); i <= Math.floor((b.x + REACH) / S); i++)
      for (let j = Math.floor((b.z - REACH) / S); j <= Math.floor((b.z + REACH) / S); j++)
        for (const s of this.solidsOf(i, j)) {
          const shape = PLANT_SHAPES[s.kind];
          if (!shape || Math.abs(s.x - b.x) > REACH || Math.abs(s.z - b.z) > REACH || b.y > s.y + TALLEST) continue;
          visit(s, shape, Math.hypot(s.x - b.x, s.z - b.z));
        }
  }
}
