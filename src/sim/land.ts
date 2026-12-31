import { BIOMES, MARSH, MOUNTAINS, SITE_CELL, SITES, STEPPE } from '../data/biomes';
import { GENERATOR as G } from '../data/generator';
import { Falls } from './falls';
import { Flowers } from './flowers';
import { cellKey, cellsWithin, circleOf, clamp, mix, smooth, TAU } from './math';
import type { Noise } from './noise';
import type { CellRandom } from './random';
import { CellMap, Recent } from './recent';

export interface LandSample {
  /** Height of the ground. */
  h: number;
  /** Height of the water, if there is any here: where the ground lies below it. 0 everywhere but in mountain lakes and streams. */
  water: number;
  /** Share of each large biome, same order as BIOMES, adding up to 1. */
  biome: Float32Array;
  /** Strength of each small biome, same order as SITES. */
  site: Float32Array;
  /** Strength of the mountains, and of the basin of a large lake. */
  mount: number;
  lake: number;
  /** How much of the place is a marsh that covers a whole region. It counts in `site` as well. */
  greatMarsh: number;
  warm: number;
  /** What the banks here are made of, 0 to 1 each: rock, gravel, reeds. The rest is sand. */
  rock: number;
  gravel: number;
  reeds: number;
  /** Whether water here is only a stream. */
  stream: boolean;
  /** Metres by which the cold highland lifts the land, and the height at which the small biome here lies: 0 but in the highland. */
  lift: number;
  level: number;
  /** Whether a mountain stream or lake has shaped the ground here. */
  carved: boolean;
}

export interface PlacedSite {
  type: number;
  x: number;
  z: number;
  r: number;
  /** Height that its floor and its water count from. */
  level: number;
}

/** The large shapes at one place, before any detail. The names stand for places in an array, so that they can be blended quickly. */
const enum At {
  /** 0 to 1: up to the middle of a mountain range, and through its foothills. */
  crest, foot,
  /** Rises to 1 well before the mountains begin. */
  near,
  /** A high meadow between the peaks, and a marsh that covers a whole region. */
  hollow, greatMarsh,
  /** A whole number in the middle of a river, one more at the next; and metres from the middle to the shore. */
  ramp, half,
  /** Metres along the large rivers, bent. Side rivers run across them. And a small bend for the streams. */
  along, wiggle,
  /** How strongly the large river bends here; the sign tells to which side. */
  turn,
  /** From the level of GENERATOR.lakes on it is a lake. */
  basin,
  /** Broad rises and dips of the plains, -1 to 1. */
  swell,
  /** Climate before mountains and rivers change it. */
  warm, wet,
  /** Metres by which the cold highland lifts the land, and the cool belt around it, 0 to 1. */
  lift, belt,
  /** 0 to 1: how surely the climate is that of the Dry steppe, before rivers and lakes turn it green. */
  dry,
  count,
}

/** The coarse maps of the highland, each made from an earlier one. */
const enum Cold { raw, open, fits, snow, belt, wide, rise }

/** A side river or stream: how far it reaches from where it joins, as a share of the way to the next one. */
interface Branch {
  reach: number;
  river: boolean;
}

/** Digs a valley with water into the land. away = metres to the middle of the water. Higher land gets a wider valley, or its sides would be walls. */
function dig(h: number, away: number, half: number, valley: number, depth: number): number {
  valley += 1.3 * Math.max(0, h - 12);
  if (away >= half + valley) return h;
  return Math.min(h, -depth + (h + depth) * smooth(half * 0.6, half + valley, away));
}

/** The large shapes are worked out on a map with points this far apart, and blended in between. */
const POINT = 30;
const CACHED_POINTS = 16384;
const CACHED_COLD = 8192;

/** Metres to the middle of the nearest river. */
const toRiver = (ramp: number) => Math.abs(ramp - Math.round(ramp)) * G.rivers.apart;
/** Leaves room for the numbers of the streams that join the branch. */
const branchKey = (k: number, t: number, side: number) => ((t * 2 ** 20 + k) * 2 + (side > 0 ? 1 : 0)) * 16;
const between = ([a, b]: readonly [number, number], v: number) => smooth(a, b, v);
const CACHED_CELLS = 400;

/** The land without mountain streams and lakes. Much quicker over large areas: for a search whose result is then checked with untouched(). */
export type BareLand = Pick<Land, 'at' | 'ground' | 'surface' | 'nameAt' | 'sitesAround'>;

/** The land. Everything follows from (x, z) and the seed. */
export class Land {
  private readonly sample: LandSample = {
    h: 0, water: 0, biome: new Float32Array(BIOMES.length), site: new Float32Array(SITES.length), mount: 0, lake: 0, greatMarsh: 0, warm: 0, rock: 0, gravel: 0, reeds: 0, lift: 0, level: 0, stream: false, carved: false,
  };
  private readonly branches = new Recent<number, Branch | null>(CACHED_CELLS);
  /** The coarse map of the highland: how cold, then with small places left out, how near to that, and how high. */
  private readonly cold = [0, 1, 2, 3, 4, 5, 6].map(() => new Recent<number, number>(CACHED_COLD));
  private readonly large = new Float64Array(At.count);
  private readonly points = new Recent<number, Float64Array>(CACHED_POINTS);
  private corners: readonly Float64Array[] = [];
  private pointI = NaN;
  private pointJ = NaN;
  /** Rivers of this world flow along one direction, more or less. This is the one across. */
  private readonly acrossX: number;
  private readonly acrossZ: number;
  private readonly shift: number;
  private readonly sites = new CellMap(SITE_CELL, CACHED_CELLS, (a, b) => this.siteIn(a, b));
  private beside = Infinity;

  readonly flowers: Flowers;
  readonly falls: Falls;
  readonly bare: BareLand = {
    at: (x, z) => this.raw(x, z),
    ground: (x, z) => this.raw(x, z).h,
    surface: (x, z) => Math.max(0, this.raw(x, z).h),
    nameAt: (x, z) => this.nameOf(this.raw(x, z), x, z),
    sitesAround: (x, z) => this.sitesAround(x, z),
  };

  constructor(readonly noise: Noise, private readonly cells: CellRandom, flowers: CellRandom = cells, falls: CellRandom = cells) {
    this.falls = new Falls((x, z) => this.raw(x, z), (x, z) => this.point(Math.round(x / POINT), Math.round(z / POINT))[At.crest], falls);
    this.flowers = new Flowers(this, flowers);
    const a = cells.cell(0, 0, 5) * TAU;
    this.acrossX = Math.cos(a);
    this.acrossZ = Math.sin(a);
    this.shift = cells.cell(0, 0, 6);
  }

  /** Blended between the four nearest map points. The result is one reused array. */
  private shape(x: number, z: number): Readonly<Float64Array> {
    const i = Math.floor(x / POINT), j = Math.floor(z / POINT), { large } = this;
    if (i !== this.pointI || j !== this.pointJ) {
      this.corners = [this.point(i, j), this.point(i + 1, j), this.point(i, j + 1), this.point(i + 1, j + 1)];
      this.pointI = i;
      this.pointJ = j;
    }
    const u = x / POINT - i, v = z / POINT - j, [a, b, c, d] = this.corners, ka = (1 - u) * (1 - v), kb = u * (1 - v), kc = (1 - u) * v, kd = u * v;
    for (let k = 0; k < At.count; k++) large[k] = a[k] * ka + b[k] * kb + c[k] * kc + d[k] * kd;
    return large;
  }

  private point(i: number, j: number): Float64Array {
    const key = cellKey(i, j);
    return this.points.get(key) ?? this.points.set(key, this.measure(i * POINT, j * POINT));
  }

  /** Warmth at a place before the mountains change it, and what else the climate is made of. */
  private warmth(x: number, z: number) {
    const { noise } = this, { climate: C, winding: W } = G;
    // everything large is looked up a little to the side, so that no border runs straight
    const w = W.length, v = w * 0.22;
    const wx = x + W.far * (noise(x / w + 4.3, z / w) + 0.2 * noise(x / v, z / v + 9.4));
    const wz = z + W.far * (noise(x / w, z / w + 40.6) + 0.2 * noise(x / v + 5.2, z / v));

    const P = C.patches, patchy = mix(P.strength[0], P.strength[1], between(P.level, noise(x / P.region + 5.5, z / P.region + 18.2)));
    // a mix of two noises, one with longer waves, and as strong as either alone
    const V = C.vast, vast = between(V.level, noise(x / V.region + 20.3, z / V.region + 66.9)), even = 1 / Math.hypot(1 - vast, vast);
    const broad = (size: number, a: number, b: number) => {
      const usual = vast < 1 ? (1 - vast) * noise(wx / size + a, wz / size + b) : 0;
      return even * (usual + (vast > 0 ? vast * noise(wx / (size * V.times) + b + 90.6, wz / (size * V.times) + a + 47.2) : 0));
    };
    const warm = 0.5 + C.contrast * broad(C.warm, 3.7, 8.1) + patchy * noise(wx / P.size, wz / P.size + 5);
    return { wx, wz, patchy, broad, warm };
  }

  /** Warmth, wetness and mountains at a place, before the highland changes them. */
  private climate(x: number, z: number, { wx, wz, patchy, broad, warm } = this.warmth(x, z)) {
    const { noise } = this, { climate: C, mountains: M, loneMountain, hollow } = G, P = C.patches;
    const wet = 0.5 + C.contrast * broad(C.wet, 31.3, 17.9) + patchy * noise(wx / P.size + 9, wz / P.size);

    // Ranges follow the lines where one noise is zero; another one breaks them into pieces, with gaps to fly through.
    const line = Math.abs(broad(M.apart, 51.2, 4.4) + 0.22 * broad(M.apart / 2.9, 1.7, 63.1));
    const huge = between(M.huge.level, noise(x / M.huge.region + 27.1, z / M.huge.region + 3.6)), width = mix(M.width[0], M.width[1], huge);
    const gaps = broad(M.pieces, 9.5, 77.7) + 0.15 * huge;
    const alone = noise(wx / loneMountain.size + 44.4, wz / loneMountain.size + 12.9), lone = between(loneMountain.level, alone);
    const range = (1 - smooth(0, width, line)) * smooth(-0.12, 0.12, gaps);
    const foot = Math.max((1 - smooth(0.6 * width, M.foothills.reach * width, line)) * smooth(-0.3, 0.05, gaps), 0.4 * lone), cool = warm - C.chill * foot;
    // none where it is cold
    const green = range > 0 ? between(hollow.level, noise(x / hollow.size + 7.7, z / hollow.size + 52.5)) * smooth(0.15, 0.4, range) * smooth(0.24, 0.34, cool) : 0;
    const crest = Math.max(range * (1 - green), loneMountain.height * lone);
    const near = 1 - (1 - (1 - smooth(width, width + 0.5, line)) * smooth(-0.7, -0.12, gaps)) * (1 - smooth(loneMountain.level[0] - 0.7, loneMountain.level[0], alone));
    return { wx, wz, warm, wet, cool, foot, hollow: green, crest, near };
  }

  /** One of the coarse maps of the highland at one of its points. Each is worked out from the one before. */
  private coldAt(map: number, i: number, j: number): number {
    return this.cold[map].of(cellKey(i, j), () => {
      const { grid, cold, near, least: room, on, belt, slope } = G.highland;
      /** The least or the most of a map in a circle. Looks no further than it has to. */
      const least = (reach: number, from: number) => { let v = 1; for (const [a, b] of disc(reach)) if (!(v = Math.min(v, this.coldAt(from, i + a, j + b)))) break; return v; };
      const most = (reach: number, from: number) => { let v = 0; for (const [a, b] of disc(reach)) if ((v = Math.max(v, this.coldAt(from, i + a, j + b))) >= 1) break; return v; };
      switch (map) {
        case Cold.raw: {
          const w = this.warmth(i * grid, j * grid);
          if (w.warm - G.climate.chill >= cold[0]) return 0; // no mountain could make it cold enough
          const c = this.climate(i * grid, j * grid, w);
          return smooth(cold[0], cold[1], c.cool) * between(near, c.near);
        }
        case Cold.open: return this.coldAt(Cold.raw, i, j) && this.coldAt(Cold.raw, i, j) * smooth(0.35, 0.15, this.climate(i * grid, j * grid).crest);
        // a circle fits in only where all of it is cold and free of mountains
        case Cold.fits: return least(room, Cold.open);
        case Cold.snow: { const c = this.coldAt(Cold.raw, i, j); return c > 0.3 ? smooth(0.3, 0.7, Math.min(c, most(room + on, Cold.fits))) : 0; }
        case Cold.belt: return most(belt, Cold.snow);
        case Cold.wide: return most(slope, Cold.snow);
        default: { const all = disc(slope); return all.reduce((sum, [a, b]) => sum + this.coldAt(Cold.wide, i + a, j + b), 0) / all.length; }
      }
    });
  }

  private coldness(map: number, x: number, z: number): number {
    const u = x / G.highland.grid, v = z / G.highland.grid, i = Math.floor(u), j = Math.floor(v);
    return mix(mix(this.coldAt(map, i, j), this.coldAt(map, i + 1, j), u - i), mix(this.coldAt(map, i, j + 1), this.coldAt(map, i + 1, j + 1), u - i), v - j);
  }

  private measure(x: number, z: number): Float64Array {
    const S = new Float64Array(At.count), { noise } = this, { rivers: R, greatMarsh, lakes, highland: H } = G, c = this.climate(x, z), { wx, wz } = c;
    const wetter = clamp(c.wet, 0, 1) - 0.5, rise = this.coldness(Cold.rise, x, z);
    const snow = this.coldness(Cold.snow, mix(x, wx, H.winding), mix(z, wz, H.winding));
    S[At.belt] = this.coldness(Cold.belt, x, z);
    // cold land outside the highland is only cool, but the mountains keep their snow
    const cool = mix(Math.max(c.cool, H.otherwise), c.cool, smooth(0.3, 0.42, c.crest)), mild = mix(cool, Math.min(cool, H.beltWarmth), S[At.belt]);
    S[At.warm] = mix(mild, Math.min(mild, H.warmth), snow) + G.climate.chill * c.foot;
    S[At.wet] = mix(c.wet, 0.5, snow); // or dry highland would be Heath
    S[At.hollow] = c.hollow;
    S[At.crest] = c.crest;
    S[At.foot] = c.foot;
    S[At.near] = Math.max(c.near, smooth(0, 1, rise)); // the wind rivers have to pass above the highland as well

    // An even ramp, bent by noise: rivers run where it is a whole number, so they never end.
    S[At.ramp] = (x * this.acrossX + z * this.acrossZ + this.riverBend(x, z)) / R.apart + this.shift;
    const [[wind, windLength], [curl, curlLength]] = G.branches.winds;
    const winds = wind * noise(x / windLength + 12.4, z / windLength + 58.8) + curl * noise(x / curlLength + 34.1, z / curlLength + 3.9);
    S[At.along] = z * this.acrossX - x * this.acrossZ + this.branchBend(x, z) + winds;
    S[At.wiggle] = 95 * noise(x / 480 + 70.4, z / 480 + 29.9) + 0.6 * winds;
    S[At.half] = mix(R.width[0], R.width[1], smooth(0, 0.55, noise(x / 1700 + 33.9, z / 1700 + 2.2)));

    S[At.dry] = dryness(S[At.warm] - G.climate.chill * S[At.foot], S[At.wet]);
    const [[bay, bayLength], [cove, coveLength]] = lakes.bays, pine = Math.exp(-((S[At.warm] - 0.32) ** 2 + (S[At.wet] - 0.7) ** 2) * 22);
    S[At.basin] = noise(wx / lakes.size + 22.6, wz / lakes.size + 91.3) + lakes.wetHelps * wetter - lakes.pineLess * pine
      + bay * noise(x / bayLength + 15.3, z / bayLength + 44.7) + cove * noise(x / coveLength + 66.2, z / coveLength + 7.1) - H.lakesLess * rise - G.dryLand.lakesLess * S[At.dry];
    S[At.lift] = H.height * rise * smooth(lakes.level[0], lakes.level[0] - H.bowl, S[At.basin]);
    S[At.half] += R.mouth.wider * smooth(lakes.level[0] - R.mouth.from, lakes.level[0] + 0.01, S[At.basin]);
    if (toRiver(S[At.ramp]) < 500) { // the river runs where across + bend is even, so it turns against the bend
      const d = 240, dx = -this.acrossZ * d, dz = this.acrossX * d;
      S[At.turn] = -(this.riverBend(x + dx, z + dz) + this.riverBend(x - dx, z - dz) - 2 * this.riverBend(x, z)) / (d * d);
    }
    S[At.swell] = noise(x / G.plains.swellLength + 6.4, z / G.plains.swellLength);
    const low = smooth(0.35, 0.1, S[At.foot]) * smooth(0.42, 0.5, S[At.wet]) * smooth(0.2, 0.28, S[At.warm]) * smooth(4, 0, S[At.lift]); // none in the snow
    S[At.greatMarsh] = low && low * between(greatMarsh.level, noise(wx / greatMarsh.size + 61.8, wz / greatMarsh.size + 35.2) + greatMarsh.wetHelps * wetter);
    return S;
  }

  private riverBend(x: number, z: number): number {
    const { noise } = this, R = G.rivers;
    return R.bend * noise(x / R.bendLength + 13.7, z / R.bendLength + 71.3) + R.smallBend * noise(x / R.smallBendLength + 2.6, z / R.smallBendLength + 8.8);
  }

  private branchBend(x: number, z: number): number {
    const { noise } = this, { bend, bendLength: L } = G.branches;
    return bend * noise(x / L + 81.2, z / L + 23.5) + bend * 0.3 * noise(x / (L * 0.3) + 6.1, z / (L * 0.3) + 47.7);
  }

  /** Whether a side river may still run at the place with these values of ramp and along: not up into mountains or the highland, into the Dry steppe, or on beyond a lake. */
  private open(ramp: number, along: number, first: boolean): boolean {
    let x = 0, z = 0;
    for (let i = 0; i < 14; i++) { // the bends depend on the place, so it is found step by step
      const across = (ramp - this.shift) * G.rivers.apart - this.riverBend(x, z), a = along - this.branchBend(x, z);
      x += 0.8 * (across * this.acrossX - a * this.acrossZ - x);
      z += 0.8 * (across * this.acrossZ + a * this.acrossX - z);
    }
    const S = this.point(Math.round(x / POINT), Math.round(z / POINT));
    return S[At.dry] < G.dryLand.streams && S[At.foot] < G.branches.spring && S[At.lift] < 0.15 * G.highland.height && (first || S[At.basin] < G.lakes.level[1]);
  }

  /** The branch that joins large river k from one side (1 or -1) at place t, if there is one. */
  private branch(k: number, t: number, side: number): Branch | null {
    const key = branchKey(k, t, side), known = this.branches.get(key);
    if (known !== undefined) return known;
    const B = G.branches, c = this.cells, i = t * 2 + (side > 0 ? 1 : 0), p = c.cell(i, k, 11), most = mix(B.reach[0], B.reach[1], c.cell(i, k, 12));
    if (p > B.rivers + B.streams) return this.branches.set(key, null);
    let reach = 0;
    for (let d = 0.02; d <= most && this.open(k + side * d, t * B.apart - B.slant * d * G.rivers.apart, d < 0.08); d += 0.02) reach = d;
    return this.branches.set(key, reach < 0.08 ? null : { reach, river: p < B.rivers });
  }

  /** The stream that joins that branch at place s, from one side of it. */
  private brook(k: number, t: number, side: number, s: number, bank: number): Branch | null {
    const key = branchKey(k, t, side) + s * 2 + (bank > 0 ? 1 : 0), known = this.branches.get(key);
    if (known !== undefined) return known;
    const B = G.branches, W = G.brooks, c = this.cells, i = t * 2 + (side > 0 ? 1 : 0), j = k * 16 + s * 2 + (bank > 0 ? 1 : 0), into = this.branch(k, t, side);
    const most = mix(W.reach[0], W.reach[1], c.cell(i, j, 14));
    if (!into?.river || (s * W.apart) / G.rivers.apart > into.reach - 0.03 || c.cell(i, j, 13) > W.share) return this.branches.set(key, null);
    let reach = 0;
    for (let d = 0.03; d <= most; d += 0.03) {
      const up = s * W.apart + W.slant * d * B.apart;
      if (up > 0.46 * G.rivers.apart || !this.open(k + (side * up) / G.rivers.apart, (t + bank * d) * B.apart - B.slant * up, false)) break;
      reach = d;
    }
    return this.branches.set(key, reach < 0.08 ? null : { reach, river: false });
  }

  /** Side rivers and streams at a place with these large shapes: digs their valleys into the land. Sets sample.stream, and beside to the metres to the nearest shore of a side river. */
  private digBranches(h: number, S: Readonly<Float64Array>): number {
    const B = G.branches, W = G.brooks, A = G.rivers.apart, k = Math.round(S[At.ramp]), f = S[At.ramp] - k, side = f < 0 ? -1 : 1, up = Math.abs(f) * A;
    const T = (S[At.along] + B.slant * up) / B.apart, t = Math.round(T), g = T - t, into = this.branch(k, t, side);
    this.beside = Infinity;
    if (!into) return h;
    const past = Math.max(0, up - into.reach * A), away = Math.hypot((Math.abs(g) * B.apart) / Math.hypot(1, B.slant), past), kind = into.river ? B.river : B.stream;
    const half = mix(kind.width[1], kind.width[0], Math.min(1, up / (into.reach * A)));
    const before = h;
    h = dig(h, away, half, kind.valley, kind.depth);
    if (!into.river) {
      this.sample.stream = before >= 0 && h < 0;
      return h;
    }
    this.beside = away - half;
    const V = (up - W.slant * Math.abs(g) * B.apart + S[At.wiggle] * Math.min(1, Math.abs(g) * 8)) / W.apart, s = Math.round(V), bank = g < 0 ? -1 : 1;
    const brook = s >= 1 && s < 8 ? this.brook(k, t, side, s, bank) : null;
    if (!brook) return h;
    const end = Math.max(0, Math.abs(g) - brook.reach) * B.apart, off = (Math.abs(V - s) * W.apart) / Math.hypot(1 - bank * W.slant * B.slant, W.slant);
    const dry = h >= 0, M = B.stream;
    h = dig(h, Math.hypot(off, end), mix(M.width[1], M.width[0], Math.min(1, Math.abs(g) / brook.reach)), M.valley, M.depth);
    this.sample.stream = dry && h < 0;
    return h;
  }

  sitesAround(x: number, z: number): readonly PlacedSite[] {
    return this.sites.around(x, z);
  }

  /** 0 to 1: how green a river makes dry land this far from its shore. In the steppe its valley is wider, and lakes have green land around them too. */
  private greenBanks(S: Readonly<Float64Array>, away: number): number {
    const { valley: V, lakeside } = G.dryLand, dry = S[At.dry], C = G.climate, reach = mix(C.greenBanks, V.reach + V.winding * S[At.wiggle], dry);
    const river = 1 - smooth(mix(0.3, V.from, dry) * reach, reach, away), lake = dry && dry * smooth(G.lakes.level[0] - lakeside[0], G.lakes.level[0] - lakeside[1], S[At.basin]);
    return Math.max(river, lake) * Math.max(dry, smooth(0.45, 0.3, S[At.wet]));
  }

  /** Ponds and marshes lie where the land around them suits them. */
  private siteIn(a: number, b: number): PlacedSite | null {
    const c = this.cells, x = (a + 0.25 + 0.5 * c.cell(a, b, 2)) * SITE_CELL, z = (b + 0.25 + 0.5 * c.cell(a, b, 3)) * SITE_CELL, S = this.shape(x, z);
    const away = toRiver(S[At.ramp]);
    const wet = smooth(0.35, 0.58, S[At.wet]), up = Math.max(S[At.foot], smooth(0.1, 0.45, S[At.swell]));
    this.digBranches(20, S);
    const shore = Math.max(1 - smooth(G.beside * 0.7, G.beside, Math.min(away - S[At.half], this.beside + 150)), smooth(-0.07, -0.03, S[At.basin] - G.lakes.level[0]));
    let p = c.cell(a, b, 1);
    const high = S[At.lift] > 4;
    const water = S[At.basin] > G.lakes.level[0] - 0.02 || away < S[At.half] + 60;
    const climate = nearestBiome(clamp(S[At.warm] - G.climate.chill * S[At.foot], 0, 1), clamp(S[At.wet], 0, 1)), home = S[At.crest] > 0.1 ? MOUNTAINS : climate;
    const green = S[At.dry] > 0 && this.greenBanks(S, away - S[At.half]) > 0.3;
    for (let type = 0; type < SITES.length; type++) {
      const s = SITES[type];
      if (s.home && (BIOMES[home].name !== s.home || water || green)) continue;
      if (s.notIn === BIOMES[climate].name || (high && !s.raised)) continue;
      const share = (1 - S[At.greatMarsh]) * mix(s.share[0], s.share[1], wet) * mix(s.inland, 1, shore) * mix(1, s.upland, up);
      if (p < share) {
        const r = mix(s.radius[0], s.radius[1], c.cell(a, b, 4)), level = s.raised ? this.levelFor(x, z, 1.5 * r) : 0;
        return level === null ? null : { type, x, z, r, level };
      }
      p -= share;
    }
    return null;
  }

  /** The height at which water could stand in this circle: that of its lowest land. Null where a river runs or the land is too uneven. */
  private levelFor(x: number, z: number, r: number): number | null {
    const { level: L } = G.highland;
    let low = Infinity, top = -Infinity;
    for (const [px, pz] of [[x, z], ...circleOf(x, z, r / 2), ...circleOf(x, z, r, 12)]) {
      const S = this.shape(px, pz), h = plainAt(S);
      if (S[At.crest] > 0.1 || toRiver(S[At.ramp]) - S[At.half] < L.river || S[At.basin] > G.lakes.level[0] - 0.02 || this.digBranches(h, S) < h) return null;
      low = Math.min(low, h);
      top = Math.max(top, h);
    }
    return top - low > L.uneven ? null : low;
  }

  /** All small biomes whose middle lies this close. */
  sitesWithin(x: number, z: number, reach: number): PlacedSite[] {
    return cellsWithin(x, z, reach, SITE_CELL).flatMap(([i, j]) => this.sites.in(i, j) ?? []).filter((s) => Math.hypot(s.x - x, s.z - z) < reach);
  }

  /** The result is one reused object: read what you need before calling again. drawn is the ground as it is drawn, behind the rock of the waterfalls. */
  at(x: number, z: number, drawn = false): Readonly<LandSample> {
    const near = this.falls.around(x, z), l = this.raw(x, z); // the falls first: they use the same reused sample
    if (near.length) this.falls.shape(l, x, z, near, drawn);
    return l;
  }

  /** The land without mountain lakes and streams. */
  private raw(x: number, z: number): LandSample {
    // sites first: working them out uses the same reused shape
    const sites = this.sitesAround(x, z), { noise, sample: L } = this, { climate: C, plains, mountains: M, lakes, rivers: R } = G, S = this.shape(x, z);
    const away = toRiver(S[At.ramp]);
    const mount = smooth(0.1, 0.6, S[At.crest]), lake = between(lakes.level, S[At.basin]) * (1 - mount);
    // it is colder near the ranges, and dry land turns green along rivers
    const banks = this.greenBanks(S, away - S[At.half]);
    const cool = S[At.warm] - C.chill * S[At.foot], hollow = smooth(0, 0.4, S[At.hollow]), green = Math.max(banks, hollow);
    const warm = clamp(mix(cool, clamp(cool, 0.45 * hollow, 0.62), green), 0, 1), wet = clamp(mix(S[At.wet], clamp(S[At.wet], 0.44, mix(1, 0.44, hollow)), green), 0, 1);
    // the foothills belong to the mountains, but not where snow covers the land anyway, nor in the green hollows
    const high = Math.max(smooth(0.25, 0.6, mount), smooth(M.foothills.from[0], M.foothills.from[1], S[At.foot]) * smooth(0.2, 0.34, warm) * (1 - hollow) * (1 - lake));
    let sum = 0, hill = 0;
    for (let i = 0; i < BIOMES.length; i++) {
      const b = BIOMES[i].at;
      sum += L.biome[i] = b ? Math.exp(-((warm - b[0]) ** 2 + (wet - b[1]) ** 2) * C.border) + 1e-9 : 0;
    }
    for (let i = 0; i < BIOMES.length; i++) hill += (L.biome[i] = i === MOUNTAINS ? high : (L.biome[i] / sum) * (1 - high)) * BIOMES[i].hill;
    const lift = S[At.lift];
    let h = plainAt(S) - lift + S[At.foot] * M.foothills.hills * noise(x / 420 + 8.3, z / 420) + hill * (1.1 * noise(x / 270, z / 270) + 0.4 * noise(x / 105 + 7, z / 105)) + 1.1 * noise(x / 38, z / 38 + 3);
    if (h < plains.least) h = plains.least + (h - plains.least) * 0.2;

    let peak = 0;
    if (mount > 0) {
      const k = 1 - Math.min(1, (Math.sqrt(noise(x / M.ridges + 2, z / M.ridges) ** 2 + 0.02) - 0.1) * 1.7);
      peak = mount * (M.base + M.peak * (0.45 + 0.55 * S[At.crest]) * k * k + 20 * noise(x / 95, z / 95));
    }
    h += lift > 0 ? higher(lift, peak) : peak; // the highland fills the valleys at the edge of a range and leaves the peaks as they are

    L.rock = L.gravel = L.reeds = 0;
    const shore = smooth(lakes.level[0] - 0.1, lakes.level[0], S[At.basin]) * (1 - mount), byRiver = 1 - smooth(20, 90, away - S[At.half]);
    if (shore > 0 || byRiver > 0) this.banks(x, z, shore, byRiver);
    if (shore > 0) {
      const rock = L.rock, floor = rock > 0 || lake > 0 ? this.lakeFloor(x, z, h) : 0, isle = L.rock; // where an island joins the shore, there is no cliff
      const cliff = rock * shore * smooth(2, -5, floor); // a steeper way down, and the shore farther out
      h += G.banks.cliffs.height * cliff * (0.75 + 0.5 * noise(x / 90 + 4, z / 90));
      const down = mix(lake, smooth(lakes.level[0] + 0.033, lakes.level[0] + 0.05, S[At.basin]) * (1 - mount), cliff);
      L.rock = Math.max(cliff * smooth(lakes.level[0] - 0.02, lakes.level[0] + 0.005, S[At.basin]), isle > rock ? isle * down : 0);
      if (down > 0) h = mix(h, floor, down);
    }

    const canyon = G.highland.canyon * lift;
    if (away < S[At.half] + 2.4 * R.valley[1] + canyon) {
      // between mountains the valley is wider, or its sides would be walls
      const wide = Math.max(mount, S[At.foot], (S[At.half] - R.width[0]) / (R.width[1] - R.width[0]));
      const valley = mix(R.valley[0], R.valley[1], wide) * (1 + Math.max(mount, 1.4 * S[At.foot])) + canyon;
      const dug = Math.min(h, -R.depth + (h + R.depth) * smooth(S[At.half] * 0.6, S[At.half] + valley, away));
      if (canyon > 0 && dug > 3) L.rock = Math.max(L.rock, smooth(0.3, 0.6, lift / G.highland.height) * smooth(valley, 0.9 * valley, away - S[At.half])); // bare rock on its walls
      h = mix(dug, h, smooth(0.35, 0.8, lake)); // in a lake it would cut through islands
      const { sandbanks: K, mouth: M } = R, turn = S[At.turn] * Math.sign(S[At.ramp] - Math.round(S[At.ramp])), inner = smooth(K.bend[0], K.bend[1], turn) * (1 - mount) * (1 - lake);
      if (inner > 0) h = Math.max(h, mix(h, mix(-R.depth, K.height, smooth(0, 1, (away / S[At.half]) * (1 + 0.2 * noise(x / 60 + 8, z / 60)))), inner));
      L.reeds *= 1 - inner;
      const mouth = smooth(lakes.level[0] - M.from, lakes.level[0], S[At.basin]) * smooth(lakes.level[0] + 0.06, lakes.level[0] + 0.03, S[At.basin]) * smooth(1.25, 0.9, away / S[At.half]) * (1 - mount);
      if (mouth > 0) h = Math.max(h, mix(h, M.bars.height, mouth * between(M.bars.level, noise(x / M.bars.size + 5.8, z / M.bars.size + 26.1))));
    }

    L.stream = false;
    h = this.digBranches(h, S);

    L.site.fill(0);
    L.water = L.level = 0;
    let most = 0;
    L.greatMarsh = 0;
    if (S[At.greatMarsh] > 0) {
      const k = S[At.greatMarsh] * (1 - mount) * (1 - lake);
      h = mix(h, Math.min(h, this.marshFloor(x, z, true)), k);
      L.site[MARSH] = L.greatMarsh = k;
    }
    for (const s of sites) {
      const d = Math.hypot(x - s.x, z - s.z) / s.r;
      if (d > 1.7) continue;
      const t = SITES[s.type];
      const e = d * (1 + 0.28 * noise(x / 55 + s.r, z / 55));
      const k = (1 - smooth(t.edge, 1.2, e)) * (1 - mount) * (1 - lake);
      if (s.level) h = mix(h, Math.max(h, s.level + 1.2), smooth(1.7, 1.2, d) * (1 - mount)); // its shore holds the water in
      const floor = s.level + (s.type === MARSH ? this.marshFloor(x, z, false) : t.ripple ? t.floor + t.ripple * noise(x / 21, z / 21) : t.floor);
      h = mix(h, Math.min(h, floor), k);
      L.site[s.type] = Math.max(L.site[s.type], k);
      if (k > most) {
        most = k;
        L.level = s.level;
        L.water = k > 0.1 && h < s.level ? s.level : 0;
      }
    }
    L.h = h;
    L.lift = lift;
    L.carved = false;
    L.mount = mount;
    L.lake = lake;
    L.warm = warm;
    return L;
  }

  /** Whether a lake or a large river may be this close. Quick, and rather says yes too often. */
  nearBanks(x: number, z: number, reach: number): boolean {
    const step = 90, n = Math.ceil(reach / step);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const S = this.shape(x + i * step, z + j * step);
      if (S[At.basin] > G.lakes.level[0] - 0.08 || toRiver(S[At.ramp]) < S[At.half] + 110) return true;
    }
    return false;
  }

  /** What the banks at a place are made of. shore, river = how near a lake or a large river is, 0 to 1. */
  private banks(x: number, z: number, shore: number, river: number): void {
    const { noise, sample: L } = this, B = G.banks, near = Math.max(shore, river);
    let cliffs = 0, gravel = 0, reeds = 0;
    for (let i = 0; i < BIOMES.length; i++) {
      cliffs += L.biome[i] * BIOMES[i].banks.cliffs;
      gravel += L.biome[i] * BIOMES[i].banks.gravel;
      reeds += L.biome[i] * BIOMES[i].banks.reeds;
    }
    L.rock = shore && between(B.cliffs.level, noise(x / B.cliffs.size + 38.5, z / B.cliffs.size + 11.6) - 0.35 * (1 - cliffs));
    L.gravel = near * smooth(0.3, 0.6, gravel);
    L.reeds = near * (1 - L.rock) * between(B.reeds.level, noise(x / B.reeds.size + 73.2, z / B.reeds.size + 19.4) - 0.4 * (1 - reeds));
  }

  /** The floor of a lake with its islands: a few large ones with hills, and groups of small ones, wooded, rocky or mere sand. */
  private lakeFloor(x: number, z: number, land: number): number {
    const { noise, sample: L } = this, { depth, islands: I, large: B } = G.lakes;
    const large = between(B.level, noise(x / B.size + 14.2, z / B.size + 83.4));
    const small = between(I.level, noise(x / I.size + 14.2, z / I.size) + I.group.helps * noise(x / I.group.size + 3.1, z / I.group.size + 29.5));
    let h = -depth;
    if (small > 0) {
      const kind = noise(x / I.kinds + 90.3, z / I.kinds + 41.7), rocky = smooth(0.05, 0.16, kind), sandy = smooth(-0.08, -0.18, kind);
      const rough = 0.6 + 0.75 * Math.abs(noise(x / 34 + 2, z / 34)) + 0.4 * noise(x / 90, z / 90 + 6);
      h = mix(h, mix(mix(I.height, I.rocky * rough, rocky), I.sandbar, sandy), mix(small, smooth(0.35, 0.65, small), rocky));
      L.rock = Math.max(L.rock, rocky * smooth(0, 0.3, small));
      L.reeds *= 1 - Math.max(rocky, sandy);
    }
    if (large > 0) h = Math.max(h, mix(-depth, B.height + B.hills * large * (0.55 + noise(x / 240 + 9, z / 240)) + 0.15 * Math.max(0, land), smooth(0, 0.55, large)));
    return h;
  }

  /** Shallow water between low, dry humps. Only a great marsh has the maze of channels. */
  private marshFloor(x: number, z: number, maze: boolean): number {
    const { noise } = this, { dry, humps, swell, depth, channels: C, pools: P } = G.marsh;
    const channel = maze ? smooth(C.wide[1], C.wide[0], Math.abs(noise(x / C.size + 17.3, z / C.size + 4.6))) : 0;
    const wet = Math.max(channel, smooth(P.level[0], P.level[1], noise(x / P.size + 40.2, z / P.size + 23.7)));
    return mix(dry + humps * noise(x / 21, z / 21) + swell * noise(x / 160 + 3.3, z / 160), -depth, wet);
  }

  /** 0 over plains, 1 over mountains, already rising well before them. */
  nearMountains(x: number, z: number): number {
    return this.shape(x, z)[At.near];
  }

  ground(x: number, z: number): number {
    return this.at(x, z).h;
  }

  /** Whether no mountain stream or lake has changed the land in this circle. */
  untouched(x: number, z: number, r: number): boolean {
    if (!this.falls.around(x, z).length) return true;
    if (this.falls.near(x, z, r)) return false;
    return ![0, r / 2, r].some((d) => circleOf(x, z, d).some(([px, pz]) => this.at(px, pz).carved));
  }

  /** How high dry ground lies; under water, how deep: below 0, at any height. For whatever grows and walks. */
  footing(x: number, z: number): number {
    const { h, water } = this.at(x, z);
    return h < water ? h - water : h;
  }

  /** Ground or water, whichever is higher. */
  surface(x: number, z: number): number {
    const l = this.at(x, z);
    return Math.max(l.water, l.h);
  }

  nameAt(x: number, z: number): string {
    return this.nameOf(this.at(x, z), x, z);
  }

  private nameOf(l: Readonly<LandSample>, x: number, z: number): string {
    for (let i = 0; i < SITES.length; i++) if (l.site[i] > SITES[i].nameFrom) return SITES[i].name;
    if (l.water > 0 && l.h < l.water) return this.falls.around(x, z).some(({ tarn: t }) => t && Math.hypot(t.x - x, t.z - z) < 1.35 * t.r) ? 'Mountain lake' : 'Stream';
    if (l.h < 0) return l.lake > 0.4 ? 'Lake' : l.stream ? 'Stream' : 'River';
    return BIOMES[strongest(l.biome)].name;
  }
}

/** The height of the land without hills, peaks and water. */
const plainAt = (S: Readonly<Float64Array>) => G.plains.height + G.plains.swell * S[At.swell] + S[At.foot] * G.mountains.foothills.height + S[At.lift];

/** The higher of two, without a crease where they meet. */
function higher(a: number, b: number): number {
  const k = Math.max(0, 1 - Math.abs(a - b) / 24);
  return Math.max(a, b) + 6 * k * k;
}

const DISCS = new Map<number, readonly (readonly [number, number])[]>();
/** The points of a grid that lie in a circle around one of them, the nearest first. */
function disc(r: number): readonly (readonly [number, number])[] {
  let all = DISCS.get(r);
  if (!all) {
    const side = Array.from({ length: 2 * r + 1 }, (_, i) => i - r);
    DISCS.set(r, all = side.flatMap((a) => side.filter((b) => Math.hypot(a, b) < r + 0.3).map((b) => [a, b] as const)).sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d)));
  }
  return all;
}

/** 0 to 1: how surely this climate is that of the Dry steppe. It is 0.5 or so at the border to the next biome. */
function dryness(warm: number, wet: number): number {
  const far = ([a, b]: readonly [number, number]) => (warm - a) ** 2 + (wet - b) ** 2, own = far(BIOMES[STEPPE].at!);
  let next = Infinity;
  for (let i = 0; i < BIOMES.length; i++) if (i !== STEPPE && BIOMES[i].at) next = Math.min(next, far(BIOMES[i].at!));
  return smooth(G.dryLand.border[0], G.dryLand.border[1], next - own);
}

/** The large biome that suits this climate best. */
function nearestBiome(warm: number, wet: number): number {
  const far = ({ at }: (typeof BIOMES)[0]) => (at ? (warm - at[0]) ** 2 + (wet - at[1]) ** 2 : Infinity);
  return BIOMES.reduce((best, b, i) => (far(b) < far(BIOMES[best]) ? i : best), 0);
}

/** Whether a small biome, such as a lake or marsh, reaches this place. */
export const inSite = (l: Readonly<LandSample>) => l.site.some((v) => v > 0.05);

export function strongest(shares: ArrayLike<number>): number {
  let b = 0;
  for (let i = 1; i < shares.length; i++) if (shares[i] > shares[b]) b = i;
  return b;
}
