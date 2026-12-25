import { CFG } from '../config';
import { BIOMES, SITES, TRIES_BIG, TRIES_SMALL, type Cover, type PlantKind } from '../data/biomes';
import type { Land } from './land';
import { WIDEST, type Landmarks } from './landmarks';
import { mix, TAU } from './math';
import type { Stream } from './random';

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
  /** Height of its foot. */
  y: number;
  kind: PlantKind;
  size: number;
}

const TREE_LINE = 78;
const CACHED_CHUNKS = 64;

/** Plants and rocks of each chunk, always the same for the same seed. */
export class Plants {
  private readonly solids = new Map<string, readonly Solid[]>();

  /** Nothing grows where landmarks stand. Without them it lists the land as it would be. */
  constructor(private readonly land: Land, private readonly stream: Stream, private readonly landmarks?: Landmarks) {}

  list(cx: number, cz: number, layer: 'big' | 'small'): Plant[] {
    const S = CFG.world.chunk, big = layer === 'big', tries = big ? TRIES_BIG : TRIES_SMALL;
    const r = this.stream.rngAt(cx, cz, big ? 0 : 1), out: Plant[] = [], built = this.landmarks?.around((cx + 0.5) * S, (cz + 0.5) * S, S * 0.71 + WIDEST) ?? [];
    for (let t = 0; t < tries; t++) {
      const lx = r() * S, lz = r() * S, x = cx * S + lx, z = cz * S + lz, l = this.land.at(x, z), y = l.h;
      const pickSite = r(), pickBiome = r(), pickPlant = r(), size = r(), turn = r() * TAU, tint = r(), clearing = r();
      const cover = coverAt(l.site, l.biome, pickSite, pickBiome);
      if (y < (cover.wet ? -0.7 : 1.3)) continue;
      let q = pickPlant * tries;
      for (const e of cover.set[layer]) {
        if ((q -= e.count) > 0) continue;
        const tree = big && e.kind !== 'rock';
        if (tree && (y > TREE_LINE || (clearing > 0.25 && this.land.noise(x / 62 + 20, z / 62) < -0.08))) break;
        if (built.length && this.landmarks!.covers(x, z, built)) break;
        out.push({
          kind: e.kind, lx, y, lz, size: mix(e.size[0], e.size[1], size), turn,
          tint: e.tints ? e.tints[Math.floor(tint * e.tints.length)] : '#ffffff',
        });
        break;
      }
    }
    return out;
  }

  /** Trees and rocks of a chunk as circles in world coordinates. */
  solidsOf(cx: number, cz: number): readonly Solid[] {
    const key = cx + ',' + cz;
    let s = this.solids.get(key);
    if (!s) {
      const S = CFG.world.chunk;
      s = this.list(cx, cz, 'big').map((p) => ({ x: cx * S + p.lx, z: cz * S + p.lz, r: p.kind === 'rock' ? 2.2 : 1, y: p.y, kind: p.kind, size: p.size }));
      if (this.solids.size >= CACHED_CHUNKS) this.solids.delete(this.solids.keys().next().value!);
      this.solids.set(key, s);
    }
    return s;
  }

  get cached(): number {
    return this.solids.size;
  }
}

function coverAt(site: Float32Array, biome: Float32Array, pickSite: number, pickBiome: number): { set: Cover; wet: boolean } {
  for (let i = 0; i < SITES.length; i++) {
    const cover = SITES[i].cover;
    if (cover && pickSite < site[i]) return { set: cover, wet: true };
  }
  let i = 0;
  while (i < BIOMES.length - 1 && (pickBiome -= biome[i]) > 0) i++;
  return { set: BIOMES[i], wet: false };
}
