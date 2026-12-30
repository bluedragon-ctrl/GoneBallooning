import { CFG } from '../config';
import { BIOMES, SITES } from '../data/biomes';
import { BANK, landmarkKind, LANDMARKS, type Block, type LandmarkId, type LandmarkKind, type Rarity } from '../data/landmarks';
import { VILLAGE } from '../data/villages';
import { inSite, type Land } from './land';
import { cellsWithin, circleOf, clamp, mix, TAU } from './math';
import type { Rng, Stream } from './random';
import { Recent } from './recent';
import type { Rivers } from './rivers';
import type { Start } from './start';
import type { Villages } from './villages';

export interface Landmark {
  /** The same for the same seed, whichever way you come. */
  id: string;
  kind: LandmarkId;
  x: number;
  /** Height of its foot. */
  y: number;
  z: number;
  turn: number;
  /** Lengthens it along its own x axis. */
  stretch: number;
  /** Built the other way that its kind has. */
  other?: true;
}

/** Something built, as the balloon and the eye meet it. */
export interface Standing {
  x: number;
  y: number;
  z: number;
  turn: number;
  stretch: number;
  blocks: readonly Block[];
  crowns?: LandmarkKind['crowns'];
  /** No part of it lies farther than this from its middle. */
  wide: number;
}

interface Layer {
  name: string;
  rarity: Rarity;
  kinds: readonly LandmarkId[];
}

const IDS = Object.keys(LANDMARKS) as LandmarkId[];
const isWet = (k: LandmarkKind) => k.place !== 'ground';
const having = (rarity: Rarity, wet?: boolean) => IDS.filter((id) => landmarkKind(id).rarity === rarity && (wet === undefined || isWet(landmarkKind(id)) === wet));
/** The rarest choose their place first. Common ones on water have a map of their own, so a boat never takes the place of a tower. */
const LAYERS: readonly Layer[] = [
  { name: 'legendary', rarity: 'legendary', kinds: having('legendary') },
  { name: 'rare', rarity: 'rare', kinds: having('rare') },
  { name: 'common', rarity: 'common', kinds: having('common', false) },
  { name: 'water', rarity: 'common', kinds: having('common', true) },
];

const CACHED = 400;
/** A landmark as something built. */
export const standing = (l: Landmark): Standing => ({ x: l.x, y: l.y, z: l.z, turn: l.turn, stretch: l.stretch, blocks: blocksOf(l), crowns: landmarkKind(l.kind).crowns, wide: WIDEST });
/** Heights and roughness of a block are drawn a little differently than they are felt; plants keep this far away. */
const MARGIN = 2.5;
/** What stands there, solid for the balloon. */
export const blocksOf = (l: Landmark): readonly Block[] => ((l.other && landmarkKind(l.kind).other) || landmarkKind(l.kind)).blocks;
export const heightOf = (id: LandmarkId) => Math.max(0, ...landmarkKind(id).blocks.map((b) => b.top), ...(landmarkKind(id).crowns ?? []).map((c) => c.y + c.tall));
export const TALLEST = Math.max(...IDS.map(heightOf));
/** No part of a landmark lies farther than this from its middle. */
export const WIDEST = 100;

/** How far a point lies outside a block at height y above the landmark's foot (negative: inside), and which way is out. */
export interface Gap {
  distance: number;
  nx: number;
  nz: number;
}

export function gapTo(b: Block, x: number, z: number, y: number, stretch: number, out: Gap): Gap {
  const k = clamp((y - b.y) / (b.top - b.y), 0, 1), dx = x - (b.x + (b.lean?.[0] ?? 0) * k) * stretch, dz = z - b.z - (b.lean?.[1] ?? 0) * k;
  const hx = b.half[0] * mix(1, b.taper?.[0] ?? 1, k) * stretch, hz = b.half[1] * mix(1, b.taper?.[1] ?? 1, k);
  if (b.sides) {
    const d = Math.hypot(dx, dz);
    out.distance = d - hz;
    out.nx = d > 0.001 ? dx / d : 1;
    out.nz = d > 0.001 ? dz / d : 0;
    return out;
  }
  const c = Math.cos(b.turn ?? 0), s = Math.sin(b.turn ?? 0), u = dx * c - dz * s, v = dx * s + dz * c, qu = Math.abs(u) - hx, qv = Math.abs(v) - hz;
  let nu = 0, nv = 0;
  if (qu > 0 || qv > 0) {
    out.distance = Math.hypot(Math.max(qu, 0), Math.max(qv, 0));
    nu = (Math.max(qu, 0) / out.distance) * Math.sign(u);
    nv = (Math.max(qv, 0) / out.distance) * Math.sign(v);
  } else {
    out.distance = Math.max(qu, qv);
    if (qu > qv) nu = u < 0 ? -1 : 1;
    else nv = v < 0 ? -1 : 1;
  }
  out.nx = nu * c + nv * s;
  out.nz = -nu * s + nv * c;
  return out;
}

/** A world place as the landmark sees it, before stretching. */
export function toLocal(l: Pick<Landmark, 'x' | 'z' | 'turn'>, x: number, z: number): [number, number] {
  const c = Math.cos(l.turn), s = Math.sin(l.turn), dx = x - l.x, dz = z - l.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** The other way round, stretching included. */
export function toWorld(l: Landmark, x: number, z: number): [number, number] {
  const c = Math.cos(l.turn), s = Math.sin(l.turn), u = x * l.stretch;
  return [l.x + u * c + z * s, l.z - u * s + z * c];
}

/** Landmarks of the marshes stand where no ground around them lies lower than this. */
const SHALLOW = -2.6;
/** For landmarks with their back to a hillside, metres: where their door and their front lie, how far the ground may cover the threshold, how far it may drop in front, and how far down the slope to look for a place. */
const AGAINST = { door: -9, front: 26, sunk: 2.5, drop: 13, look: [0, 30, -30, 60, -60, 90, -90] };

/** For landmarks at a shore, metres: how far to look for one, how far out in the water a hut stands, and how far up or down the beach a wreck lies. */
const SHORE = { look: 260, out: [20, 18, 16, 14], on: [0, 4, -4, 8] };

/**
 * Large things worth flying to. Each rarity has a map of its own with at most one landmark per cell, and what stands
 * there follows from the biome. They stand on the land as it is and never change it.
 */
export class Landmarks {
  /** A tall, common one in view of the starting place. */
  readonly first: Landmark | null;
  /** The villages of the same world: covers() without a list and built() include them. They look for places between the landmarks, so they come later. */
  villages: Villages | null = null;
  private readonly cells = new Recent<string, Landmark | null>(CACHED);

  constructor(
    private readonly land: Land,
    private readonly rivers: Rivers,
    private readonly stream: Stream,
    private readonly start: Start,
  ) {
    const kinds = IDS.filter((id) => !isWet(landmarkKind(id)) && landmarkKind(id).rarity === 'common' && heightOf(id) > 25);
    // beside the balloon as the player first sees it, and close if possible; where water leaves little room, anywhere in view, and then a low one will do, or at last one on the water
    const look = (tries: number, least: number, most: number, stream: Rng, wanted = kinds) => this.find('first', wanted, stream, tries, (r, t) => {
      const side = r() < 0.5 ? -1 : 1, a = start.yaw + side * (least + r() * mix(0.2, most - least, t)), d = 400 + r() * mix(300, 1300, t);
      return [start.x - Math.sin(a) * d, start.z - Math.cos(a) * d];
    }, (l) => this.inSight(l));
    const r = stream.rng();
    this.first = look(400, 0.2, 0.56, r) ?? look(1200, 0, 0.63, r) ?? look(1200, 0, 0.63, r, having('common', false)) ?? look(1200, 0, 0.63, r, having('common', true));
  }

  /** All landmarks whose middle lies up to this far from a place. */
  around(x: number, z: number, reach: number): Landmark[] {
    const out: Landmark[] = [], add = (l: Landmark | null) => { if (l && Math.hypot(l.x - x, l.z - z) <= reach) out.push(l); };
    add(this.first);
    LAYERS.forEach((_, n) => this.visit(n, x, z, reach, add));
    return out;
  }

  /** All that is built up to this far from a place, landmarks and houses alike. */
  built(x: number, z: number, reach: number): Standing[] {
    const houses = this.villages?.around(x, z, reach + VILLAGE.reach).flatMap((v) => v.solids.filter((s) => Math.hypot(s.x - x, s.z - z) <= reach + s.wide)) ?? [];
    return [...this.around(x, z, reach + WIDEST).map(standing), ...houses];
  }

  /** Whether something solid stands here, up to this far away. For plants and animals. With a list only landmarks in it count. */
  covers(x: number, z: number, near?: readonly Landmark[], room = MARGIN): boolean {
    if (!near) {
      if (this.villages?.covers(x, z, room)) return true;
      near = this.around(x, z, WIDEST);
    }
    const gap: Gap = { distance: 0, nx: 0, nz: 0 };
    return near.some((l) => {
      const kind = landmarkKind(l.kind);
      if (Math.hypot(l.x - x, l.z - z) < kind.open) return true;
      const [lx, lz] = toLocal(l, x, z), y = Math.max(0, this.land.bare.ground(x, z)) - l.y;
      return blocksOf(l).some((b) => b.y < y + 12 && b.top > y && gapTo(b, lx, lz, Math.max(y, b.y), l.stretch, gap).distance < room);
    });
  }

  /** Whether a point in the air lies inside a landmark, or this close to it. */
  inside(x: number, y: number, z: number, room = 0): boolean {
    const gap: Gap = { distance: 0, nx: 0, nz: 0 };
    return this.built(x, z, 0).some((l) => {
      const [lx, lz] = toLocal(l, x, z), h = y - l.y;
      return l.blocks.some((b) => !b.thin && h > b.y - room && h < b.top + room && gapTo(b, lx, lz, h, l.stretch, gap).distance < room);
    });
  }

  private visit(layer: number, x: number, z: number, reach: number, see: (l: Landmark | null) => void): void {
    for (const [i, j] of cellsWithin(x, z, reach, CFG.landmarks.cell[LAYERS[layer].rarity])) see(this.inCell(layer, i, j));
  }

  private inCell(n: number, i: number, j: number): Landmark | null {
    return this.cells.of(n + ',' + i + ',' + j, () => this.findIn(n, i, j));
  }

  private findIn(n: number, i: number, j: number): Landmark | null {
    const { name, rarity, kinds } = LAYERS[n], S = CFG.landmarks.cell[rarity], { apart, apartWater, tries, waterTries } = CFG.landmarks, r = this.stream.rngAt(i, j, n);
    const at = (r: Rng) => 0.1 + 0.8 * r(); // neighbours keep some distance
    const gap = name === 'water' ? apartWater : apart;
    const look = (wanted: readonly LandmarkId[], tries: number) => this.find(`${name} ${i} ${j}`, wanted, r, tries, () => [(i + at(r)) * S, (j + at(r)) * S], ({ kind, x, z }) => {
      // a pool may lie in the next cell, which would then find it too
      if (landmarkKind(kind).place === 'pool' && [x / S - i, z / S - j].some((k) => k < 0.1 || k > 0.9)) return false;
      let free = true;
      const check = (l: Landmark | null) => { if (l && Math.hypot(l.x - x, l.z - z) < gap) free = false; };
      check(this.first);
      for (let m = 0; m < n && free; m++) this.visit(m, x, z, gap, check); // only earlier layers, so this always ends
      return free;
    });
    // in large cells one kind is picked first, or those of the largest biomes would win nearly always, and boats over bridges
    const own = kinds[Math.floor(r() * kinds.length)], more = rarity !== 'common' && ['Lake', 'River'].includes(landmarkKind(own).home[0]) ? waterTries[rarity] : 1;
    return ((rarity !== 'common' || name === 'water') && look([own], tries * more)) || look(kinds, tries);
  }

  private find(id: string, kinds: readonly LandmarkId[], r: Rng, tries: number, pick: (r: Rng, t: number) => [number, number], free: (l: Landmark) => boolean): Landmark | null {
    let best: Landmark | null = null, wanted = 0;
    for (let t = 0; t < tries && (!best || wanted > 0); t++) {
      const [x, z] = pick(r, t / tries), turn = r() * TAU, choice = r(), name = this.land.bare.nameAt(x, z);
      const fits = best ? [best.kind].filter((k) => landmarkKind(k).home.includes(name)) : kinds.filter((k) => landmarkKind(k).home.includes(name));
      if (!fits.length) continue;
      const kind = fits[Math.floor(choice * fits.length)], l = this.suited(this.settle(id, kind, x, z, turn));
      if (!l || (best && l.y <= best.y) || !this.clear(l) || !free(l) || !this.land.untouched(l.x, l.z, landmarkKind(l.kind).radius * l.stretch + 4)) continue; // in this order: the last costs most
      if (!best && landmarkKind(kind).high) wanted = 5; // a few more looks for a higher place
      best = l;
      wanted--;
    }
    const other = best && landmarkKind(best.kind).other;
    // from the place alone, so that no other landmark moves
    if (best && other && Math.abs(best.stretch - 1) <= 0.25 && Math.abs(Math.sin(best.x * 12.9898 + best.z * 78.233) * 43758.5453) % 1 < other.share) best.other = true;
    return best;
  }

  /** Whether the ground is right wherever it matters to this kind; one across a river may be turned round. */
  private suited(l: Landmark | null): Landmark | null {
    const { needs, place } = l ? landmarkKind(l.kind) : {};
    if (!l || !needs) return l;
    const suits = (q: Landmark) => needs.every(([x, z, from, to]) => { const h = this.land.bare.ground(...toWorld(q, x, z)) - q.y; return h >= from && h <= to; });
    if (suits(l)) return l;
    const round = { ...l, turn: l.turn + Math.PI };
    return place === 'across' && suits(round) ? round : null;
  }

  /** Puts a landmark here if the ground suits it. */
  private settle(id: string, kind: LandmarkId, x: number, z: number, turn: number): Landmark | null {
    const { bare: land } = this.land, k = landmarkKind(kind);
    if (k.place === 'across') return this.across(id, kind, x, z);
    if (k.place === 'bank') return this.bank(id, kind, x, z);
    if (k.place === 'pool') return this.pool(id, kind, x, z, turn);
    if (k.against) { // the foot of the slope may be a little up or down from here
      for (const d of AGAINST.look) { const l = this.against(id, kind, x, z, d); if (l) return l; }
      return null;
    }
    if (k.place === 'water') {
      if ([0, k.radius].some((r) => circleOf(x, z, r).some((p) => land.ground(...p) > Math.min(-1.2, k.level)))) return null;
      return { id, kind, x, y: 0, z, turn, stretch: 1 };
    }
    if (k.place === 'marsh') return this.marsh(id, kind, x, z, turn);
    if (k.place === 'shore') return this.shore(id, kind, x, z);
    if (k.place === 'shoal') return this.shoal(id, kind, x, z);
    if (k.hollow) { // down to the bottom
      for (let step = 0; step < 14; step++) {
        let lowest = land.ground(x, z), nx = x, nz = z;
        for (const [px, pz] of circleOf(x, z, 12)) {
          const h = land.ground(px, pz);
          if (h < lowest) [lowest, nx, nz] = [h, px, pz];
        }
        if (nx === x && nz === z) break;
        [x, z] = [nx, nz];
      }
      if (!k.home.includes(land.nameAt(x, z))) return null;
    }
    let low = Infinity, high = -Infinity, sum = 0, n = 0;
    for (const r of [0, k.radius / 2, k.radius]) for (const p of circleOf(x, z, r)) {
      const l = land.at(...p);
      if (l.h < 2 || inSite(l)) return null;
      low = Math.min(low, l.h);
      high = Math.max(high, l.h);
      sum += l.h;
      n++;
    }
    if (high - low > k.level) return null;
    if (k.hollow || k.slope) {
      const middle = land.ground(x, z), at = (r: number) => circleOf(x, z, r).map((p) => land.ground(...p));
      if (k.hollow) {
        const rim = at(k.radius * 0.8);
        if (Math.min(...rim) < middle || rim.reduce((a, b) => a + b) / 8 < middle + k.hollow) return null;
      }
      if (k.slope) {
        const h = at(25), fallX = h[4] - h[0], fallZ = h[6] - h[2]; // falling towards +x and +z, over 50 m
        if (Math.hypot(fallX, fallZ) < k.slope) return null;
        turn = Math.atan2(fallX, fallZ);
      }
      return { id, kind, x, y: middle, z, turn, stretch: 1 };
    }
    return { id, kind, x, y: Math.min(sum / n, low + 6), z, turn, stretch: 1 };
  }

  /** Turned with its back to the hillside, with its foot where the ground before it is. */
  private against(id: string, kind: LandmarkId, x: number, z: number, down: number): Landmark | null {
    const { bare: land } = this.land, k = landmarkKind(kind), at = (a: number) => land.ground(x + Math.cos(a) * 30, z + Math.sin(a) * 30);
    const turn = Math.atan2(at(Math.PI) - at(0), at(1.5 * Math.PI) - at(0.5 * Math.PI)), s = Math.sin(turn), c = Math.cos(turn);
    x += down * s;
    z += down * c;
    /** Ground at a place as the landmark sees it. */
    const ground = (u: number, v: number) => land.ground(x + u * c + v * s, z - u * s + v * c);
    const threshold = [-12, 0, 12].map((u) => ground(u, AGAINST.door)), y = Math.max(...threshold) - AGAINST.sunk;
    if (y < 2 || y - Math.min(...[-22, 0, 22].flatMap((u) => [ground(u, 8), ground(u, AGAINST.front)])) > AGAINST.drop) return null;
    if (Math.max(ground(-27, 4), ground(27, 4), ...[-22, 0, 22].map((u) => ground(u, AGAINST.front))) > y + AGAINST.sunk + 1) return null;
    if (Math.min(...[-20, 0, 20].map((u) => ground(u, -45))) < y + k.against!) return null;
    for (const p of circleOf(x, z, k.radius)) { const l = land.at(...p); if (l.h < 2 || inSite(l)) return null; }
    if (!k.home.includes(land.nameAt(x, z))) return null;
    return { id, kind, x, y, z, turn, stretch: 1 };
  }

  /** From a point in a river to its middle, and square to it. */
  private across(id: string, kind: LandmarkId, x: number, z: number): Landmark | null {
    const { bare: land } = this.land, k = landmarkKind(kind), road = k.road ?? 3;
    /** Metres until the ground reaches the road. */
    const bank = (a: number) => {
      for (let d = 2; d <= 75; d += 2) if (land.ground(x + Math.cos(a) * d, z - Math.sin(a) * d) >= road) return d;
      return Infinity;
    };
    if (inSite(land.at(x, z))) return null;
    let turn = 0, width = Infinity, shift = 0;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI, right = bank(a), left = bank(a + Math.PI);
      if (right + left >= width) continue;
      width = right + left;
      turn = a;
      shift = (right - left) / 2;
    }
    if (width === Infinity) return null;
    x += Math.cos(turn) * shift;
    z -= Math.sin(turn) * shift;
    if (land.at(x, z).h > -0.5) return null;
    const stretch = k.road ? (width / 2 + 3) / k.radius : 1;
    const [least, most] = k.stretch ?? [0.5, 1.5];
    if (stretch < least || stretch > most) return null;
    for (const s of [-1, 1]) if (land.ground(x + Math.cos(turn) * s * k.radius * stretch, z - Math.sin(turn) * s * k.radius * stretch) > road + (k.level || 5)) return null;
    return { id, kind, x, y: 0, z, turn, stretch };
  }

  /** From a place in the wood to the nearest forest pool, if that lies deep in the wood and its shore is even enough. */
  private pool(id: string, kind: LandmarkId, x: number, z: number, turn: number): Landmark | null {
    const { bare: land } = this.land, { radius, level } = landmarkKind(kind), far = (p: { x: number; z: number }) => Math.hypot(p.x - x, p.z - z);
    const [near] = land.sitesAround(x, z).filter((p) => SITES[p.type].name === 'Forest pool').sort((a, b) => far(a) - far(b));
    if (!near) return null;
    const middle = land.at(near.x, near.z);
    if (middle.h > -1 || middle.biome[BIOMES.findIndex((b) => b.name === SITES[near.type].home)] < 0.7) return null;
    if (circleOf(near.x, near.z, radius, 18).some((p) => { const h = land.ground(...p); return h < -1 || h > level; })) return null;
    return { id, kind, x: near.x, y: 0, z: near.z, turn, stretch: 1 };
  }

  /** The nearest shallow water with enough room. Pools are small, so it looks around a little. */
  private marsh(id: string, kind: LandmarkId, x: number, z: number, turn: number): Landmark | null {
    const { bare: land } = this.land, { radius, level, home } = landmarkKind(kind);
    const suits = (px: number, pz: number) => [0, radius / 2, radius].every((r) => circleOf(px, pz, r).every((p) => {
      const h = land.ground(...p);
      return h <= level && h >= SHALLOW;
    }));
    for (const d of [0, 20, 40, 60]) for (let i = 0; i < (d ? 8 : 1); i++) {
      const px = x + Math.cos((i / 8) * TAU + d) * d, pz = z + Math.sin((i / 8) * TAU + d) * d;
      if (suits(px, pz) && home.includes(land.nameAt(px, pz))) return { id, kind, x: px, y: 0, z: pz, turn, stretch: 1 };
    }
    return null;
  }

  /** Which way the nearest dry ground lies, and how far, found in steps of so many metres. */
  private nearestShore(x: number, z: number, from = 4, step = 4, most = SHORE.look): { dir: number; far: number } | null {
    let far = Infinity, dir = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      for (let d = from; d < Math.min(far, most); d += step) if (this.land.bare.ground(x + Math.sin(a) * d, z + Math.cos(a) * d) > 0) {
        far = d;
        dir = a;
        break;
      }
    }
    return far < Infinity ? { dir, far } : null;
  }

  /** From a point in the water toward the nearest shore, as far out as its jetty reaches. */
  private shore(id: string, kind: LandmarkId, x: number, z: number): Landmark | null {
    const near = this.nearestShore(x, z);
    if (!near) return null;
    for (const out of SHORE.out) {
      const px = x + Math.sin(near.dir) * (near.far - out), pz = z + Math.cos(near.dir) * (near.far - out), l = { id, kind, x: px, y: 0, z: pz, turn: near.dir + Math.PI, stretch: 1 };
      if (!inSite(this.land.bare.at(px, pz)) && this.suited(l)) return l;
    }
    return null;
  }

  /** From a point in the water to a sandbank or a flat shore near it, along the water's edge. */
  private shoal(id: string, kind: LandmarkId, x: number, z: number): Landmark | null {
    const { bare: land } = this.land, { radius, level } = landmarkKind(kind), near = this.nearestShore(x, z);
    if (!near) return null;
    for (const on of SHORE.on) {
      const px = x + Math.sin(near.dir) * (near.far + on), pz = z + Math.cos(near.dir) * (near.far + on), l = { id, kind, x: px, y: 0, z: pz, turn: near.dir + 0.25, stretch: 1 };
      if (inSite(land.at(px, pz)) || !this.suited(l)) continue;
      if (circleOf(px, pz, radius).every((p) => land.ground(...p) <= level)) return l;
    }
    return null;
  }

  /** From a point in a river to the nearest shore, with the water in front. */
  private bank(id: string, kind: LandmarkId, x: number, z: number): Landmark | null {
    const { bare: land } = this.land, k = landmarkKind(kind);
    const near = this.nearestShore(x, z, 2, 1, 160);
    if (!near) return null;
    const turn = near.dir + Math.PI, s = Math.sin(turn), c = Math.cos(turn), px = x - s * (near.far + BANK.shore), pz = z - c * (near.far + BANK.shore);
    /** Ground at a place as the landmark sees it. */
    const at = (u: number, v: number) => land.ground(px + u * c + v * s, pz - u * s + v * c);
    if (inSite(land.at(px, pz)) || land.at(px, pz).mount > 0.2) return null;
    for (const u of [-10, 0, 7]) if (at(u, 14) > -0.8 || at(u, -1) < 0.1 || at(u, -8) < 0.5 || at(u, -8) > k.level) return null;
    return { id, kind, x: px, y: BANK.foot, z: pz, turn, stretch: 1 };
  }

  /** Whether its upper half shows from just above the starting place. */
  private inSight(l: Landmark): boolean {
    const { start } = this, { bare: land } = this.land, from = land.surface(start.x, start.z) + 16, to = l.y + heightOf(l.kind) / 2;
    for (let k = 0.05; k < 0.95; k += 0.05) if (land.ground(mix(start.x, l.x, k), mix(start.z, l.z, k)) + 6 > mix(from, to, k)) return false;
    return true;
  }

  /** Away from the starting place and wind rivers. */
  private clear(l: Landmark): boolean {
    const { start, rivers } = this, { radius } = landmarkKind(l.kind), reach = radius * l.stretch;
    if (Math.hypot(l.x - start.x, l.z - start.z) < reach + 120) return false;
    const top = l.y + heightOf(l.kind);
    const { halfHeight, halfWidth } = CFG.rivers;
    return rivers.near(l.x, l.z, halfWidth + reach).every((p) => p.y - halfHeight > top + 15);
  }
}
