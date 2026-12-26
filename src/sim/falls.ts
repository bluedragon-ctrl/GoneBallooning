import { GENERATOR } from '../data/generator';
import type { LandSample } from './land';
import { clamp, mix, smooth, TAU } from './math';
import type { CellRandom } from './random';
import { Recent } from './recent';
import { snowLineIn } from './snow';

const G = GENERATOR.waterfalls, CACHED_CELLS = 20000;

/** A place on the way of a mountain stream. */
export interface Step {
  x: number;
  z: number;
  /** Height of the water, and half its width. */
  y: number;
  half: number;
}

/** One waterfall: from the lip straight down to the pool, facing the way the stream runs (dx, dz). */
export interface Fall {
  x: number;
  z: number;
  top: number;
  foot: number;
  half: number;
  dx: number;
  dz: number;
  /** Where in Cascade.steps the lip is. The next step is the foot. */
  step: number;
}

export interface Tarn {
  x: number;
  z: number;
  y: number;
  r: number;
  /** Gives each lake its own outline. */
  shape: number;
}

/** A mountain stream with its falls, from a spring or a mountain lake down to the river or lake below. */
export interface Cascade {
  tarn?: Tarn;
  steps: Step[];
  falls: Fall[];
  /** A circle around all of it. */
  x: number;
  z: number;
  r: number;
}

/** Metres from the middle of a mountain lake to its shore, in the direction a. */
export const shoreOf = ({ r, shape }: Tarn, a: number) => r * (1 + 0.16 * Math.sin(2 * a + shape) + 0.1 * Math.sin(3 * a + 2.3 * shape) + 0.05 * Math.sin(5 * a + 4.1 * shape));

/** Half the width of the rock that a fall runs over. */
export const cliffHalf = (f: Fall) => f.half + 5 + 0.1 * (f.top - f.foot);

/** Mountain streams, their falls and lakes: the only water that does not lie at height 0. */
export class Falls {
  // nearly all cells are empty, so remembering many takes little room
  private readonly drafts = new Recent<number, Cascade | null>(CACHED_CELLS);
  private readonly kept = new Recent<number, Cascade | null>(CACHED_CELLS);
  private cellI = NaN;
  private cellJ = NaN;
  private here: Cascade[] = [];

  /** raw is the land without them; crest, much cheaper, says about how far up a mountain a place lies, 0 to 1. */
  constructor(private readonly raw: (x: number, z: number) => Readonly<LandSample>, private readonly crest: (x: number, z: number) => number, private readonly cells: CellRandom) {}

  /** Those that may reach this place. Uses the land's reused sample. */
  around(x: number, z: number): readonly Cascade[] {
    const i = Math.floor(x / G.cell), j = Math.floor(z / G.cell);
    if (i === this.cellI && j === this.cellJ) return this.here;
    const here: Cascade[] = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const c = this.in(a, b);
      if (c) here.push(c);
    }
    this.cellI = i;
    this.cellJ = j;
    return (this.here = here);
  }

  within(x: number, z: number, reach: number): Cascade[] {
    const out: Cascade[] = [], n = Math.ceil((reach + G.longest) / G.cell), i = Math.floor(x / G.cell), j = Math.floor(z / G.cell);
    for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) {
      const c = this.in(a, b);
      if (c && Math.hypot(c.x - x, c.z - z) < c.r + reach) out.push(c);
    }
    return out;
  }

  /** Whether their water, or the land shaped for it, comes this close to a place. */
  near(x: number, z: number, room: number): boolean {
    return this.around(x, z).some((c) => {
      if (c.tarn && Math.hypot(c.tarn.x - x, c.tarn.z - z) < c.tarn.r * 1.4 + room) return true;
      return c.steps.some((s) => Math.hypot(s.x - x, s.z - z) < s.half + 6 + room);
    });
  }

  private in(a: number, b: number): Cascade | null {
    const key = a * 2 ** 26 + b, known = this.kept.get(key);
    if (known !== undefined) return known;
    let c = this.draft(a, b);
    // where two would meet, one gives way
    if (c) for (let i = a - 1; i <= a + 1 && c; i++) for (let j = b - 1; j <= b + 1 && c; j++) {
      if (i === a && j === b) continue;
      const o = this.draft(i, j), mine: number = this.cells.cell(a, b, 9);
      if (o && Math.hypot(o.x - c.x, o.z - c.z) < o.r + c.r && this.cells.cell(i, j, 9) > mine) c = null;
    }
    return this.kept.set(key, c);
  }

  private draft(a: number, b: number): Cascade | null {
    const key = a * 2 ** 26 + b, known = this.drafts.get(key);
    if (known !== undefined) return known;
    const { cells } = this;
    let best: Cascade | null = null, most = 0, found = 0;
    // a mountain lake where one is wanted and finds a place, else a spring
    if (cells.cell(a, b, 0) < G.share && this.mountains(a, b)) for (const lake of cells.cell(a, b, 1) < G.lakes ? [true, false] : [false]) for (let t = 0; t < (lake ? G.lakeTries : G.tries) && found < (lake ? 1 : 3) && !(best?.tarn && !lake); t++) {
      const x = (a + 0.15 + 0.7 * cells.cell(a, b, 10 + 3 * t)) * G.cell, z = (b + 0.15 + 0.7 * cells.cell(a, b, 11 + 3 * t)) * G.cell;
      const c = this.from(x, z, lake, cells.cell(a, b, 12 + 3 * t), cells.cell(a, b, 2) < G.high.share);
      const worth = c ? Math.max(...c.falls.map((f) => f.top - f.foot)) : 0;
      if (c) found++;
      if (worth > most) [best, most] = [c, worth];
    }
    return this.drafts.set(key, best);
  }

  /** Whether there may be mountains in a cell. Nearly all cells end here, so this has to be quick. */
  private mountains(a: number, b: number): boolean {
    for (const i of [0.5, 0.15, 0.85]) for (const j of [0.5, 0.15, 0.85]) if (this.crest((a + i) * G.cell, (b + j) * G.cell) > 0.08) return true;
    return false;
  }

  private from(x: number, z: number, lake: boolean, luck: number, high: boolean): Cascade | null {
    if (this.crest(x, z) < 0.12) return null;
    const { h, mount, warm } = this.raw(x, z), ground = (x: number, z: number) => this.raw(x, z).h;
    if (mount < (lake ? 0.1 : 0.25) || h < G.start || h > snowLineIn(warm) + 5) return null;
    let tarn: Tarn | undefined, dx = 0, dz = 0;
    if (lake) {
      const r = mix(G.lake.radius[0], G.lake.radius[1], luck), ring = Array.from({ length: 16 }, (_, i) => ground(x + r * Math.cos((i / 16) * TAU), z + r * Math.sin((i / 16) * TAU)));
      if (Math.max(...ring) - Math.min(...ring) > G.lake.uneven * r) return null;
      const low = ring.indexOf(Math.min(...ring)), a = (low / 16) * TAU;
      tarn = { x, z, r, shape: luck * 50, y: Math.min(h, ring[low] + 3) };
      dx = Math.cos(a);
      dz = Math.sin(a);
      const out = shoreOf(tarn, a);
      x += dx * out;
      z += dz * out;
    }
    if (!this.scout(x, z, dx, dz, tarn?.y ?? h)) return null;
    const way = this.trace(x, z, dx, dz, tarn?.y ?? h);
    if (!way) return null;
    const steps = stepped(way, high ? G.high.drop : mix(G.drop[0], G.drop[1], luck)), falls: Fall[] = [];
    steps.forEach((s, i) => {
      const n = steps[i + 1];
      if (!n || s.y - n.y < G.least || Math.hypot(n.x - s.x, n.z - s.z) > FACE + 0.1) return;
      falls.push({ x: s.x, z: s.z, top: s.y, foot: n.y, half: s.half, dx: (n.x - s.x) / FACE, dz: (n.z - s.z) / FACE, step: i });
    });
    if (!falls.length) return null; // some springs come right out of the cliff
    const all = [...steps, ...(tarn ? [{ x: tarn.x - tarn.r * 1.6, z: tarn.z - tarn.r * 1.6 }, { x: tarn.x + tarn.r * 1.6, z: tarn.z + tarn.r * 1.6 }] : [])];
    const xs = all.map((s) => s.x), zs = all.map((s) => s.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    return { tarn, steps, falls, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + G.valley };
  }

  /** Most ways end in some hollow. This finds that out with long strides, before the way is followed closely. */
  private scout(x: number, z: number, dx: number, dz: number, low: number): boolean {
    const ground = (x: number, z: number) => this.raw(x, z).h, far = 3 * STRIDE, E = 14;
    for (let n = 0; n * far < G.longest; n++) {
      const h = ground(x, z), gx = h - ground(x + E, z), gz = h - ground(x, z + E), g = Math.hypot(gx, gz) || 1;
      if (n && h < 3) return true; // close to water, or on its way there
      if (n && h > low + G.through) return false;
      low = Math.min(low, h);
      dx = dx * 0.4 + (gx / g) * 0.6;
      dz = dz * 0.4 + (gz / g) * 0.6;
      const d = Math.hypot(dx, dz) || 1;
      x += (dx /= d) * far;
      z += (dz /= d) * far;
    }
    return false;
  }

  /** Follows the slope down to water. Null if it finds none, or would have to run uphill. */
  private trace(x: number, z: number, dx: number, dz: number, y: number): { x: number; z: number; h: number }[] | null {
    const way = [{ x, z, h: y }], ground = (x: number, z: number) => this.raw(x, z).h, E = 14;
    let low = y;
    for (let n = 0; n * STRIDE < G.longest; n++) {
      if (n % 2 === 0) { // looking around costs most, so only at every second step
        const gx = ground(x - E, z) - ground(x + E, z), gz = ground(x, z - E) - ground(x, z + E), g = Math.hypot(gx, gz) || 1;
        dx = dx * 0.45 + (gx / g) * 0.55;
        dz = dz * 0.45 + (gz / g) * 0.55;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d;
        dz /= d;
      }
      x += dx * STRIDE;
      z += dz * STRIDE;
      const h = ground(x, z);
      if (h > low + G.through) return null;
      low = Math.min(low, h);
      way.push({ x, z, h: Math.max(0, low) });
      if (h < -0.6) {
        // on into the water, so that the stream does not end at the shore
        for (let i = 1; i <= 2; i++) way.push({ x: x + dx * STRIDE * i, z: z + dz * STRIDE * i, h: 0 });
        return way.length > 8 ? way : null;
      }
    }
    return null;
  }

  /** The fall whose cliff stands right in front of a place, and how many metres in front. Beside the cliff there is none. */
  before(x: number, y: number, z: number, room: number): { fall: Fall; off: number } | null {
    for (const c of this.around(x, z)) if (Math.hypot(c.x - x, c.z - z) < c.r) for (const fall of c.falls) {
      const dx = x - fall.x, dz = z - fall.z, off = dx * fall.dx + dz * fall.dz;
      if (off > -1 && off < room && Math.abs(dx * fall.dz - dz * fall.dx) < cliffHalf(fall) && y < fall.top - 0.3 && y > fall.foot - 20) return { fall, off };
    }
    return null;
  }

  /** Shapes the land for the water at this place: changes the height of the ground, and sets how high the water lies. */
  shape(l: LandSample, x: number, z: number, near: readonly Cascade[], drawn: boolean): void {
    for (const c of near) {
      if (Math.hypot(c.x - x, c.z - z) > c.r) continue;
      if (c.tarn) this.basin(l, c.tarn, x, z);
      let best = Infinity, y = 0, half = 0;
      const { steps } = c;
      for (let i = 0; i < steps.length - 1; i++) {
        const a = steps[i], b = steps[i + 1], ux = b.x - a.x, uz = b.z - a.z, k = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), 0, 1);
        const d = Math.hypot(x - a.x - ux * k, z - a.z - uz * k);
        if (d >= best) continue;
        best = d;
        half = mix(a.half, b.half, k);
        // the drawn ground drops a little before the lip: the rock that is drawn there stands in front of it
        const fall = a.y - b.y >= G.least && Math.hypot(ux, uz) < FACE + 0.1, next = steps[i + 2], drops = next && b.y - next.y >= G.least && Math.hypot(next.x - b.x, next.z - b.z) < FACE + 0.1;
        y = fall ? b.y : drops ? mix(b.y, next.y, drawn ? smooth(1 - BACK / Math.hypot(ux, uz), 0.95, k) : 0) : mix(a.y, b.y, k);
      }
      const off = best - half, was = l.h;
      if (off > G.valley) continue;
      // a bank where the land beside is lower, walls where it is higher; the valley fades out with the distance
      const bank = y + 0.9 - 0.7 * Math.max(0, off - 7), wall = y + 0.9 + G.walls * Math.max(0, off - 1);
      if (off > 0) l.h = Math.min(Math.max(l.h, bank), wall);
      else {
        l.h = Math.min(l.h, y - 0.9 * smooth(0, -2, off));
        l.h = Math.max(l.h, y - 0.9);
      }
      if (off < 1 && y > 0.2) l.water = y;
      if (Math.abs(l.h - was) > 1.5 || off < 2) l.carved = true;
      if (c.tarn && off > 2) { // a fall close to the lake must not cut into its rim
        const { tarn: t } = c, dx = x - t.x, dz = z - t.z, out = Math.hypot(dx, dz) - shoreOf(t, Math.atan2(dz, dx));
        if (out > 0 && out < 11) l.h = Math.max(l.h, t.y + Math.min(1.2, 0.35 * out));
      }
    }
  }

  private basin(l: LandSample, t: Tarn, x: number, z: number): void {
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz), off = d - shoreOf(t, Math.atan2(dz, dx));
    if (off > G.valley) return;
    if (off < 0) l.h = t.y - Math.min(G.lake.depth, -off * 0.35);
    else l.h = Math.min(Math.max(l.h, t.y + 1.2 * smooth(0, 4, off) - 0.6 * Math.max(0, off - 11)), t.y + 1.2 * smooth(0, 4, off) + 0.95 * Math.max(0, off - 3));
    if (off < 1) l.water = t.y;
    if (off < 30) l.carved = true;
  }
}

/** Metres between two places on the way of a stream; from the lip of a fall to its foot; and how far before the lip the ground gives way. */
const STRIDE = 8, FACE = 3, BACK = 7;

/** Turns the way down into quiet stretches, rapids and falls, never above the land. */
function stepped(way: { x: number; z: number; h: number }[], most: number): Step[] {
  const out: Step[] = [], last = way.length - 1, half = (i: number) => mix(G.width[0], G.width[1], i / last);
  let y = way[0].h, wide = 0;
  for (let i = 0; i <= last; i++) {
    const p = way[i], calm = y - (i ? G.calm * STRIDE : 0);
    if (p.h >= calm - 0.01) {
      y = Math.max(0, calm);
      out.push({ x: p.x, z: p.z, y, half: half(i) + wide });
      wide *= 0.45;
      continue;
    }
    // the land falls away here: down to where it gets gentle again, in one go if that is not too high
    let k = i;
    while (k < last && way[k - 1].h - way[k + 1 > last ? last : k + 1].h > 0.24 * 2 * STRIDE) k++;
    const foot = Math.max(way[k].h, y - most), lip = out[out.length - 1];
    if (!lip || y - foot < G.least) { // a rapid
      y = p.h;
      out.push({ x: p.x, z: p.z, y, half: half(i) + wide });
      wide *= 0.45;
      continue;
    }
    const dx = (p.x - way[i - 1].x) / STRIDE, dz = (p.z - way[i - 1].z) / STRIDE;
    wide = 3 + 0.1 * (y - foot);
    out.push({ x: lip.x + dx * FACE, z: lip.z + dz * FACE, y: foot, half: half(i) + wide });
    y = foot;
    out.push({ x: p.x, z: p.z, y, half: half(i) + wide });
  }
  return out;
}
