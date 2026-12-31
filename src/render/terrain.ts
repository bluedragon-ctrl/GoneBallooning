import * as THREE from 'three';
import { CFG } from '../config';
import { BIOMES, FLOWER_FIELDS, SITES } from '../data/biomes';
import type { FlowerField } from '../sim/flowers';
import type { Land } from '../sim/land';
import { smooth } from '../sim/math';
import { patchAt } from '../sim/patches';
import { finish, type Pieces } from '../sim/pieces';
import { snowLineAt, snowLineIn } from '../sim/snow';
import type { CellRandom } from '../sim/random';

const C = (c: string) => new THREE.Color(c);
const ground = BIOMES.map((b) => b.ground.map(C));
const patchGround = BIOMES.map((b) => b.patches?.grounds.map((g) => g.map(C)));
const siteIce = SITES.map((s) => s.ice?.map(C)), siteRings = SITES.map((s) => s.rings?.map(([upTo, color]) => ({ upTo, color: C(color) })));
const SNOW = BIOMES.findIndex((b) => b.name === 'Snowfield');
const siteGround = SITES.map((s) => (s.ground ? C(s.ground) : null)), sitePatches = SITES.map((s) => s.patches?.grounds.map((g) => g.map(C))), siteMud = SITES.map((s) => s.mud && C(s.mud));
const sand = C('#e6c98c'), icySand = C('#cdd6da'), snow = C('#cdd6dc'), bed = C('#587a6c'), gravel = C('#97958b'), reedy = C('#7f8347'), cliffFoot = C('#8b8985'), seam = C('#4c4a48');
/** Steep ground in the mountains is bare rock in layers of these colours, from below upwards, LAYER metres thick. Low down, grass holds on to steeper slopes. */
const ROCK = ['#8b8985', '#a8a39a', '#75757a', '#99958f', '#b9b2a4', '#807d7c'].map(C), LAYER = 13, GRASSY = 40;
/** The bed of lakes and rivers by large biome. DEEP = metres where the shallows begin to fade, and where the deep is complete. */
const WATERS = BIOMES.map((b) => b.water.map(C)), DEEP = [1, 9] as const;
const c = new THREE.Color(), t = new THREE.Color();

/**
 * How far ground near the water level is drawn above or below its real height, by detail. Far away the graphics card
 * cannot tell heights closer than this apart, and flat shores would flicker. The shoreline stays where it is.
 */
const APART = [0, 0.3, 0.8];
const apart = (h: number, lod: number) => h + Math.sign(h) * APART[lod] * (1 - smooth(1, 4, Math.abs(h)));

/** Corners worked out in one piece of the work. */
const PIECE = 40;

/** The border walls reach this far under the neighbour, so that no sky shows through hairline gaps, seen from high up. */
export const TUCK = 0.5;

/** Triangles of a piece of ground, three numbers for each corner. */
export interface Ground {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
}

export interface Terrain extends Ground {
  /** Its lowest place. */
  low: number;
}

export function terrainGeometry({ position, normal, color }: Ground): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

let blossom = 0;
/** The flower field at a place, if any; sets blossom to how much of its colour shows. */
function flowerTint(land: Land, x: number, z: number): FlowerField | null {
  let best: FlowerField | null = null;
  blossom = 0;
  for (const f of land.flowers.around(x, z)) {
    const k = land.flowers.strength(f, x, z) * FLOWER_FIELDS.tint;
    if (k <= blossom) continue;
    blossom = k;
    best = f;
  }
  return best;
}

/** Terrain of one chunk, in chunk coordinates. lod 0 is the finest. */
export const terrain = (land: Land, cells: CellRandom, cx: number, cz: number, lod: number): Terrain => finish(shaping(land, cells, cx, cz, lod));

/** The same in small pieces. */
export function* shaping(land: Land, cells: CellRandom, cx: number, cz: number, lod: number): Pieces<Terrain> {
  const S = CFG.world.chunk, GRID = CFG.world.grid;
  const step = 1 << lod, n = GRID / step, u = S / GRID, N = n + 1;
  const P = new Float32Array(N * N * 3), K = new Float32Array(N * N * 3), mount = new Float32Array(N * N), rocky = new Float32Array(N * N), carved = new Uint8Array(N * N), snowLine = new Float32Array(N * N);
  let low = Infinity;
  for (let v = 0; v < N * N; v++) {
    if (v % PIECE === 0) yield;
    const a = v % N, b = (v - a) / N;
    // Corners are moved by a hash of their global index, so neighbouring chunks meet. Corners on a border only
    // slide along it: chunks of different detail then share one straight edge, and no gap opens between them.
    const gi = cx * GRID + a * step, gj = cz * GRID + b * step, i = v * 3;
    const sideX = a === 0 || a === n, sideZ = b === 0 || b === n;
    const lx = a * step * u + (sideX ? 0 : (cells.cell(gi, gj, 0) - 0.5) * u * 0.6), lz = b * step * u + (sideZ ? 0 : (cells.cell(gi, gj, 1) - 0.5) * u * 0.6);
    const x = cx * S + lx, z = cz * S + lz, field = flowerTint(land, x, z), l = land.at(x, z, true), high = l.water > 0;
    P[i] = lx;
    P[i + 1] = high ? l.h : apart(l.h, lod);
    P[i + 2] = lz;
    low = Math.min(low, l.h);
    const m = 0.5 + 0.5 * land.noise(x / 70 + 4, z / 70);
    c.setRGB(0, 0, 0);
    for (let k = 0; k < BIOMES.length; k++) {
      const w = l.biome[k];
      if (w < 0.01) continue;
      const { patches } = BIOMES[k], [from, to] = patches ? patchGround[k]![patchAt(land.noise, patches, x, z, l.h - snowLineIn(l.warm))] : ground[k];
      t.copy(from).lerp(to, m);
      c.r += t.r * w;
      c.g += t.g * w;
      c.b += t.b * w;
    }
    if (field && l.h > 1.3) c.lerp(t.set(field.colors[0]), blossom);
    let covered = 0, rung = false;
    siteGround.forEach((g, k) => {
      if (!g || !l.site[k]) return;
      const { patches } = SITES[k], mud = siteMud[k];
      if (patches) {
        const [from, to] = sitePatches[k]![patchAt(land.noise, patches, x, z)];
        c.lerp(t.copy(from).lerp(to, m), l.site[k] * 0.9);
      } else c.lerp(g, l.site[k] * 0.75);
      if (mud) c.lerp(mud, 0.8 * l.site[k] * smooth(0.5, 0.05, l.h));
      covered = Math.max(covered, l.site[k]);
    });
    for (let k = 0; k < SITES.length; k++) {
      const s = l.site[k], ice = siteIce[k], rings = siteRings[k];
      if (!s || (!ice && !rings)) continue;
      covered = Math.max(covered, s);
      if (ice) {
        const v = land.noise(x / 34 + 9, z / 34) + 0.35 * land.noise(x / 11, z / 11 + 7);
        c.lerp(t.copy(ice[1]).lerp(ice[v > 0 ? 2 : 0], v > 0 ? smooth(0.12, 0.4, v) : smooth(-0.05, -0.35, v)), smooth(1.7, 0.9, l.h - l.level) * smooth(0.3, 0.6, s));
      } else if (rings) {
        rung = s > 0.4;
        const h = l.h - l.level + 0.5 * land.noise(x / 9, z / 9);
        c.lerp((rings.find((r) => h < r.upTo) ?? rings[rings.length - 1]).color, smooth(0.12, 0.45, s));
      }
    }
    if (l.h < 1.6 && covered < 0.4) c.lerp(t.copy(sand).lerp(icySand, smooth(0.3, 0.7, l.biome[SNOW])).lerp(gravel, l.gravel).lerp(reedy, 0.85 * l.reeds).lerp(cliffFoot, l.rock), 0.8 * smooth(1.6, 0.6, l.h));
    if (l.carved && l.mount > 0.05) c.lerp(gravel, high ? 0.75 : 0.25);
    const depth = l.water - l.h;
    if (high || covered >= 0.4) {
      if (depth > 0.6 && !rung) c.lerp(bed, 0.7);
    } else if (depth > 0) {
      const deep = smooth(DEEP[0], DEEP[1], depth), into = smooth(0, 1.4, depth) * 0.9;
      c.multiplyScalar(1 - into);
      for (let k = 0; k < BIOMES.length; k++) {
        const w = l.biome[k] * into;
        if (w < 0.01) continue;
        t.copy(WATERS[k][0]).lerp(WATERS[k][1], deep);
        c.r += t.r * w;
        c.g += t.g * w;
        c.b += t.b * w;
      }
    }
    c.toArray(K, i);
    mount[v] = l.mount;
    rocky[v] = l.rock;
    carved[v] = l.carved ? 1 : 0;
    snowLine[v] = high ? Infinity : l.biome[SNOW] > 0.5 ? Infinity : snowLineAt(land, x, z, l.warm); // the Snowfield has its own whites
  }

  const size = (n * n * 2 + n * 8) * 9, pos = new Float32Array(size), nor = new Float32Array(size), col = new Float32Array(size);
  let o = 0;
  const vertex = (i: number, drop: number, nx: number, ny: number, nz: number, r: number, g: number, b: number) => {
    pos[o] = P[i]; pos[o + 1] = P[i + 1] - drop; pos[o + 2] = P[i + 2];
    nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
    col[o] = r; col[o + 1] = g; col[o + 2] = b;
    o += 3;
  };
  const tri = (A: number, B: number, D: number) => {
    const a = A * 3, b = B * 3, d = D * 3;
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[d] - P[a], e2y = P[d + 1] - P[a + 1], e2z = P[d + 2] - P[a + 2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const q = Math.hypot(nx, ny, nz) || 1;
    nx /= q; ny /= q; nz /= q;
    c.setRGB((K[a] + K[b] + K[d]) / 3, (K[a + 1] + K[b + 1] + K[d + 1]) / 3, (K[a + 2] + K[b + 2] + K[d + 2]) / 3);
    const y = (P[a + 1] + P[b + 1] + P[d + 1]) / 3;
    if (rocky[A] > 0.3 && ny < 0.84 && y > -1) c.lerp(ROCK[((Math.floor((y + 9 * land.noise((cx * S + P[a]) / 120, (cz * S + P[a + 2]) / 120 + 3)) / 4) % 6) + 6) % 6], 0.85);
    if (mount[A] > 0.05 && ny < (y < snowLine[A] - GRASSY ? 0.78 : 0.86) && (y > 14 || carved[A])) {
      const x = cx * S + P[a], z = cz * S + P[a + 2], n = Math.floor((y + 16 * land.noise(x / 320, z / 320 + 3)) / LAYER);
      c.lerp(ROCK[((n % 6) + 6) % 6], 0.9);
    }
    if (y > snowLine[A] && ny > 0.55) c.copy(snow);
    c.multiplyScalar(0.95 + 0.1 * cells.cell(A + cx * 71, D + cz * 73, 2));
    for (const v of [a, b, d]) vertex(v, 0, nx, ny, nz, c.r, c.g, c.b);
  };
  const wall = (A: number, B: number, outX: number, outZ: number) => { // faces outwards and hides the seam between coarse and fine neighbours
    const a = A * 3, b = B * 3, deep = (v: number) => (carved[v / 3] ? 40 : 5 * step);
    for (const [v, drop] of [[a, 0], [a, deep(a)], [b, 0], [b, 0], [a, deep(a)], [b, deep(b)]]) {
      if (P[v + 1] > snowLine[v / 3] && !carved[v / 3]) vertex(v, drop, 0, 1, 0, snow.r, snow.g, snow.b);
      else if (carved[v / 3] || (rocky[v / 3] > 0.3 && P[v + 1] > 2)) vertex(v, drop, 0, 1, 0, seam.r, seam.g, seam.b); // lit from above, it would shine through on a dark cliff
      else vertex(v, drop, 0, 1, 0, K[v], K[v + 1], K[v + 2]);
      if (!drop) continue;
      pos[o - 3] += outX * TUCK;
      pos[o - 1] += outZ * TUCK;
    }
  };
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const i = b * N + a;
    if (i % (4 * PIECE) === 0) yield;
    tri(i, i + N, i + 1);
    tri(i + 1, i + N, i + N + 1);
  }
  for (let a = 0; a < n; a++) {
    wall(a + 1, a, 0, -1);
    wall(n * N + a, n * N + a + 1, 0, 1);
    wall(a * N, (a + 1) * N, -1, 0);
    wall((a + 1) * N + n, a * N + n, 1, 0);
  }
  return { position: pos, normal: nor, color: col, low };
}
