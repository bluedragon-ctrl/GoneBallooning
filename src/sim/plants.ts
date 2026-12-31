import { CFG } from '../config';
import { BIOMES, FLOWER_FIELDS, REEDS, SITES, TRIES_BIG, TRIES_SMALL, type Cover, type Patches } from '../data/biomes';
import { landmarkKind, type Garden } from '../data/landmarks';
import { VILLAGE } from '../data/villages';
import { PLANTS, type PlantKind } from '../data/plants';
import { RAGGED } from './flowers';
import { finish, type Pieces } from './pieces';
import type { Land } from './land';
import { WIDEST, type Landmark, type Landmarks } from './landmarks';
import { mix, smooth, TAU } from './math';
import { patchAt } from './patches';
import type { Rng, Stream } from './random';
import { snowLineIn } from './snow';
import { Recent } from './recent';
import type { Village } from './villages';

export interface Plant {
  kind: PlantKind;
  /** Position inside the chunk; y is the ground height. */
  lx: number;
  y: number;
  lz: number;
  size: number;
  turn: number;
  tint: string;
}

export interface Solid {
  x: number;
  z: number;
  r: number;
  /** The way the plant is turned. */
  turn?: number;
  /** Height of its foot. */
  y: number;
  kind: PlantKind;
  size: number;
  tint?: string;
}

const TREE_LINE = 100;
/** A rise is this much higher than the land on two opposite sides, this far away. */
const RISE = 1.5, RISE_AWAY = 45;
const CACHED_CHUNKS = 128;
/** Places tried in one piece of the work. */
const PIECE = 40;

/** Plants and rocks of each chunk, always the same for the same seed. */
export class Plants {
  private readonly solids = new Recent<string, readonly Solid[]>(CACHED_CHUNKS);

  /** Nothing grows where landmarks stand. Without them it lists the land as it would be. */
  constructor(private readonly land: Land, private readonly stream: Stream, private readonly landmarks?: Landmarks) {}

  list(cx: number, cz: number, layer: 'big' | 'small'): Plant[] {
    return finish(this.listing(cx, cz, layer));
  }

  /** The same in small pieces. Between them others may use the land: read its reused sample again after every yield. */
  *listing(cx: number, cz: number, layer: 'big' | 'small'): Pieces<Plant[]> {
    const S = CFG.world.chunk, big = layer === 'big', tries = big ? TRIES_BIG : TRIES_SMALL;
    const r = this.stream.rngAt(cx, cz, big ? 0 : 1), out: Plant[] = [], lone: Plant[] = [], built = this.landmarks?.around((cx + 0.5) * S, (cz + 0.5) * S, S * 0.71 + WIDEST) ?? [];
    const { falls } = this.land, wild = falls.around((cx + 0.5) * S, (cz + 0.5) * S).length > 0;
    for (let t = 0; t < tries; t++) {
      if (t % PIECE === 0) yield;
      const lx = r() * S, lz = r() * S, x = cx * S + lx, z = cz * S + lz, l = this.land.at(x, z), { h: y, carved, lift, level } = l, above = y - snowLineIn(l.warm);
      const pickSite = r(), pickBiome = r(), pickPlant = r(), size = r(), turn = r() * TAU, tint = r(), clearing = r();
      const cover = coverAt(l.site, l.biome, pickSite, pickBiome);
      if (y < (cover.wet ? level + (cover.set.lowest ?? -0.7) : 1.3)) continue;
      if (wild && falls.near(x, z, 0)) continue;
      let q = pickPlant * tries;
      for (const listed of cover.set[layer]) {
        if ((q -= listed.count) > 0) continue;
        const own = listed.by && cover.patches ? listed.by[patchAt(this.land.noise, cover.patches, x, z, above)] : listed;
        if (!own || (own.between && (y - level < own.between[0] || y - level > own.between[1]))) break;
        const e = own.instead && this.land.noise(x / 150 + 31, z / 150 + 12) > 0.25 ? own.instead : own, { clearings } = cover.set, { room, rock } = PLANTS[e.kind];
        const tree = big && !rock;
        if (e.grove && this.land.noise(x / 80 + 50, z / 80 + 9) < 0.4) break;
        if (clearings && tree) {
          const open = this.land.noise(x / clearings.size + 20, z / clearings.size) - clearings.level;
          if (open < 0 ? clearing > 0.02 : e.edge && open > 0.1) break;
        }
        if (tree && (carved || y - lift > TREE_LINE || (!clearings && clearing > 0.25 && !e.grove && this.land.noise(x / 62 + 20, z / 62) < -0.08))) break;
        if (e.rise && y < RISE + (this.land.ground(x + RISE_AWAY, z) + this.land.ground(x - RISE_AWAY, z)) / 2) break;
        const plant: Plant = {
          kind: e.kind, lx, y, lz, size: mix(e.size[0], e.size[1], size), turn: e.leans ? (turn / TAU - 0.5) * 0.7 : turn,
          tint: e.tints ? e.tints[Math.floor(tint * e.tints.length)] : '#ffffff',
        };
        if (room) lone.push(plant); // also those a landmark clears away, so that landmarks change nothing else
        if (!built.length || !this.landmarks!.covers(x, z, built, room)) out.push(plant);
        for (let n = e.company ?? 0; n > 0; n--) {
          const a = r() * TAU, d = 3.2 + r() * 3.6, k = r(), dx = Math.cos(a) * d, dz = Math.sin(a) * d;
          // to the other side where it would leave the chunk
          const qx = lx + (lx + dx < 0 || lx + dx >= S ? -dx : dx), qz = lz + (lz + dz < 0 || lz + dz >= S ? -dz : dz), h = this.land.ground(cx * S + qx, cz * S + qz);
          if (h < (own.between?.[0] ?? 1.3) || h > (own.between?.[1] ?? Infinity) || (wild && falls.near(cx * S + qx, cz * S + qz, 0)) || (tree && h - lift > TREE_LINE) || (built.length && this.landmarks!.covers(cx * S + qx, cz * S + qz, built))) continue;
          out.push({ ...plant, lx: qx, lz: qz, y: h, size: mix(e.size[0], e.size[1], k), turn: a });
        }
        break;
      }
    }
    const towns = this.landmarks?.villages?.around((cx + 0.5) * S, (cz + 0.5) * S, S * 0.71 + VILLAGE.reach + 15) ?? [];
    yield* this.addShores(cx, cz, big, built, out);
    if (!big) {
      yield* this.addFields(cx, cz, built, out);
      yield* this.addGardens(cx, cz, built, out);
    }
    const all = lone.length ? out.filter((p) => PLANTS[p.kind].rock || !big || lone.every((o) => o === p || Math.hypot(o.lx - p.lx, o.lz - p.lz) > PLANTS[o.kind].room!)) : out;
    return towns.length ? yield* this.settled(cx, cz, big, towns, all) : all;
  }

  /** What is left of the wild plants around villages, and what people grow there. */
  private *settled(cx: number, cz: number, big: boolean, towns: readonly Village[], wild: readonly Plant[]): Pieces<Plant[]> {
    const S = CFG.world.chunk, { villages } = this.landmarks!, out: Plant[] = [];
    let n = 0;
    for (const p of wild) {
      if (++n % PIECE === 0) yield;
      if (!towns.some((v) => villages!.clears(v, cx * S + p.lx, cz * S + p.lz, big))) out.push(p);
    }
    for (const v of towns) for (const p of big ? v.trees : v.crops) {
      const lx = p.x - cx * S, lz = p.z - cz * S;
      if (lx < 0 || lx >= S || lz < 0 || lz >= S) continue;
      if (++n % PIECE === 0) yield;
      out.push({ kind: p.kind, lx, y: this.land.ground(p.x, p.z), lz, size: p.size, turn: p.turn, tint: p.tint });
    }
    return out;
  }

  /** Reeds in the shallows, and boulders below cliffs and on banks of gravel. */
  private *addShores(cx: number, cz: number, big: boolean, built: readonly Landmark[], out: Plant[]): Pieces<void> {
    const S = CFG.world.chunk;
    if (!this.land.nearBanks((cx + 0.5) * S, (cz + 0.5) * S, S / 2)) return;
    const r = this.stream.rngAt(cx, cz, big ? 4 : 5), [low, high] = big ? [-1.3, 1.6] : [-0.9, 0.7];
    for (let n = big ? 110 : 420; n > 0; n--) {
      if (n % PIECE === 0) yield;
      const lx = r() * S, lz = r() * S, pick = r(), size = r(), turn = r() * TAU, tint = r(), x = cx * S + lx, z = cz * S + lz;
      if (!this.land.nearBanks(x, z, 0)) continue;
      const l = this.land.at(x, z), y = l.h;
      if (y < low || y > high || l.carved || l.site.some((v) => v > 0.3) || pick > (big ? Math.max(l.rock, 0.3 * l.gravel) : l.reeds)) continue;
      if (this.land.falls.near(x, z, 0) || (built.length && this.landmarks!.covers(x, z, built))) continue; // open water where a stream comes in
      out.push(big ? { kind: 'boulder', lx, y, lz, size: mix(0.4, 2, size * size), turn, tint: '#ffffff' } : { kind: 'reedBed', lx, y, lz, size: mix(0.8, 1.35, size), turn, tint: REEDS[Math.floor(tint * REEDS.length)] });
    }
  }

  /** Flowers of the large fields. */
  private *addFields(cx: number, cz: number, built: readonly Landmark[], out: Plant[]): Pieces<void> {
    const S = CFG.world.chunk, { flowers, noise } = this.land, { per, size, cell } = FLOWER_FIELDS, r = this.stream.rngAt(cx, cz, 2);
    // a chunk is smaller than a cell of the fields, so those around its corners are all that can reach it
    const all = new Set([[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([i, j]) => flowers.around((cx + i * 0.999) * S, (cz + j * 0.999) * S)));
    if (S > cell) throw new Error('Flower fields need cells larger than a chunk');
    for (const f of all) yield* this.scatter(cx, cz, f.x, f.z, f.r * RAGGED, per, r, (x, z, pick) => {
      if (pick > flowers.strength(f, x, z) * smooth(-0.55, 0.35, noise(x / 11, z / 11 + 5))) return;
      const y = this.land.footing(x, z);
      if (y < 1.3 || (built.length && this.landmarks!.covers(x, z, built))) return;
      out.push({ kind: 'bloom', lx: x - cx * S, y, lz: z - cz * S, size: mix(size[0], size[1], r()), turn: r() * TAU, tint: r() < 0.05 ? '#f6f1e4' : f.colors[Math.floor(r() * f.colors.length)] });
    });
  }

  /** What grows around some landmarks and small biomes. */
  private *addGardens(cx: number, cz: number, built: readonly Landmark[], out: Plant[]): Pieces<void> {
    const S = CFG.world.chunk, r = this.stream.rngAt(cx, cz, 3);
    const plant = (l: { x: number; z: number; level?: number }, g: Garden, built: readonly Landmark[]) => this.scatter(cx, cz, l.x, l.z, g.to, g.per, r, (x, z, pick) => {
      const d = Math.hypot(x - l.x, z - l.z) + (g.ragged ?? 0) * this.land.noise(x / 13, z / 13);
      if (d < g.from || pick > smooth(g.to, g.to * 0.8, d)) return;
      const y = this.land.ground(x, z), above = y - (l.level ?? 0);
      if (g.height ? above < g.height[0] || above > g.height[1] || (built.length && this.landmarks!.covers(x, z, built)) : y <= 1) return;
      out.push({ kind: g.kind, lx: x - cx * S, y, lz: z - cz * S, size: mix(g.size[0], g.size[1], r()), turn: r() * TAU, tint: g.tints[Math.floor(r() * g.tints.length)] });
    });
    for (const l of built) for (const g of landmarkKind(l.kind).gardens ?? []) yield* plant(l, g, landmarkKind(l.kind).place === 'pool' ? built.filter((o) => o !== l) : built); // those around a pool grow in its own clearing
    const x = (cx + 0.5) * S, z = (cz + 0.5) * S;
    for (const s of this.land.sitesAround(x, z)) for (const g of SITES[s.type].gardens ?? []) if (Math.hypot(s.x - x, s.z - z) < g.to + S) yield* plant(s, g, built);
  }

  /** Calls grow for random places in the part of a square around (x, z) that lies in this chunk, per square metre. */
  private *scatter(cx: number, cz: number, x: number, z: number, reach: number, per: number, r: Rng, grow: (x: number, z: number, pick: number) => void): Pieces<void> {
    const S = CFG.world.chunk, x0 = Math.max(cx * S, x - reach), z0 = Math.max(cz * S, z - reach), w = Math.min((cx + 1) * S, x + reach) - x0, d = Math.min((cz + 1) * S, z + reach) - z0;
    if (w > 0 && d > 0) for (let n = Math.round(w * d * per); n > 0; n--) {
      if (n % PIECE === 0) yield;
      grow(x0 + r() * w, z0 + r() * d, r());
    }
  }

  /** Trees and rocks of a chunk as circles in world coordinates. */
  solidsOf(cx: number, cz: number): readonly Solid[] {
    const key = cx + ',' + cz;
    const S = CFG.world.chunk;
    return this.solids.get(key) ?? this.solids.set(key, this.list(cx, cz, 'big').map((p) =>
      ({ x: cx * S + p.lx, z: cz * S + p.lz, r: PLANTS[p.kind].rock ? 2.2 : Math.max(1, (PLANTS[p.kind].shape?.trunk ?? 0) + 0.9), y: p.y, kind: p.kind, size: p.size, turn: p.turn, tint: p.tint })));
  }

  get cached(): number {
    return this.solids.size;
  }
}

function coverAt(site: Float32Array, biome: Float32Array, pickSite: number, pickBiome: number): { set: Cover; wet: boolean; patches?: Patches } {
  for (let i = 0; i < SITES.length; i++) {
    const cover = SITES[i].cover;
    if (cover && pickSite < site[i]) return { set: cover, wet: true, patches: SITES[i].patches };
  }
  let i = 0;
  while (i < BIOMES.length - 1 && (pickBiome -= biome[i]) > 0) i++;
  return { set: BIOMES[i], wet: false, patches: BIOMES[i].patches };
}
