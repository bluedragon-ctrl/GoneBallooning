/**
 * Measures the land over several seeds: shares, sizes and borders of the biomes. Also draws a map of each world.
 * node scripts/survey-land.mjs <folder for maps> [seed ...]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';

const [folder, ...given] = process.argv.slice(2);
const seeds = given.length ? given : ['1', '2', '3', '4', '5', '6', '7', '8'];
const SIZE = 40000, STEP = 50, N = SIZE / STEP, VIEW = 2500;

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, cacheDir: join(tmpdir(), 'gone-ballooning-survey') }); // a cache of its own, so that a running dev server keeps its own
const load = (path) => vite.ssrLoadModule(path);
const { BIOMES, SITES } = await load('/src/data/biomes.ts');
const { Land, strongest } = await load('/src/sim/land.ts');
const { createNoise } = await load('/src/sim/noise.ts');
const { Stream } = await load('/src/sim/random.ts');

const B = BIOMES.length;
const names = BIOMES.map((b) => b.name);
const K = names.length;
const zeros = (n) => Array(n).fill(0);
const quantile = (list, q) => list.length ? list[Math.min(list.length - 1, Math.floor(q * list.length))] : NaN;
const sorted = (list) => list.sort((a, b) => a - b);

const cells = zeros(K), marsh = zeros(B), peak = zeros(K).map(() => -Infinity);
const patches = names.map(() => []), runs = names.map(() => []), gaps = names.map(() => []);
const border = names.map(() => zeros(K));
const lakes = [], riverWidths = [];
const seen = [], heights = [], site = zeros(SITES.length);
let total = 0, water = 0, blended = 0, lowland = 0;

for (const seed of seeds) {
  const land = new Land(createNoise(new Stream(seed, 'land').rng()), new Stream(seed, 'sites'));
  const kind = new Uint8Array(N * N), wet = new Uint8Array(N * N), high = new Float32Array(N * N), swamp = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const l = land.at(i * STEP - SIZE / 2, j * STEP - SIZE / 2), c = j * N + i;
    const b = strongest(l.biome), k = b;
    kind[c] = k;
    high[c] = l.h;
    wet[c] = l.h < 0 ? 1 : 0;
    total++;
    cells[k]++;
    water += wet[c];
    lowland++;
    if (l.biome[b] < 0.8) blended++;
    if (l.site[1] > 0.5) { marsh[b]++; swamp[c] = 1; }
    peak[k] = Math.max(peak[k], l.h);
    l.site.forEach((v, s) => { if (v > SITES[s].nameFrom) site[s]++; });
    if (c % 7 === 0) heights.push(l.h);
  }

  // Lakes, and how wide rivers are: the shortest way across, in four directions.
  const isLake = (c) => waters[c] === 1, waters = new Uint8Array(N * N);
  for (let c = 0; c < N * N; c++) if (wet[c]) { const n = land.nameAt((c % N) * STEP - SIZE / 2, Math.floor(c / N) * STEP - SIZE / 2); waters[c] = n === 'Lake' ? 1 : n === 'River' ? 2 : 0; }
  for (const area of joined(isLake)) lakes.push(area);
  for (let c = 0; c < N * N; c += 997) if (waters[c] === 2) {
    const x = (c % N) * STEP - SIZE / 2, z = Math.floor(c / N) * STEP - SIZE / 2;
    const out = (a) => { let d = 0; while (d < 600 && land.ground(x + Math.cos(a) * d, z + Math.sin(a) * d) < 0) d += 4; return d; };
    riverWidths.push(Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => out(k * Math.PI / 8) + out(k * Math.PI / 8 + Math.PI))));
  }

  // Borders, counted across every cell edge.
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = kind[j * N + i];
    for (const b of [kind[j * N + i + 1], kind[(j + 1) * N + i]]) if (a !== b) { border[a][b]++; border[b][a]++; }
  }

  // Patches: joined cells of one kind. Those cut by the edge of the map are left out.
  const done = new Uint8Array(N * N);
  for (let c = 0; c < N * N; c++) {
    if (done[c]) continue;
    const k = kind[c], stack = [c];
    let area = 0, cut = false;
    done[c] = 1;
    while (stack.length) {
      const d = stack.pop(), i = d % N, j = (d - i) / N;
      area++;
      if (i === 0 || j === 0 || i === N - 1 || j === N - 1) cut = true;
      for (const e of [i > 0 ? d - 1 : -1, i < N - 1 ? d + 1 : -1, j > 0 ? d - N : -1, j < N - 1 ? d + N : -1])
        if (e >= 0 && !done[e] && kind[e] === k) { done[e] = 1; stack.push(e); }
    }
    if (!cut) patches[k].push((area * STEP * STEP) / 1e6);
  }

  // Straight flights: how long each kind lasts, and how long until it comes again.
  for (let j = 0; j < N; j += 10) {
    const last = zeros(K).map(() => -1);
    let from = 0;
    for (let i = 1; i <= N; i++) if (i === N || kind[j * N + i] !== kind[j * N + i - 1]) {
      const k = kind[j * N + i - 1];
      if (from > 0 && i < N) runs[k].push((i - from) * STEP / 1000);
      if (last[k] >= 0) gaps[k].push((from - last[k]) * STEP / 1000);
      last[k] = i;
      from = i;
    }
  }

  // Kinds that fill at least 3% of what is in view.
  const R = VIEW / STEP;
  for (let j = R; j < N - R; j += 20) for (let i = R; i < N - R; i += 20) {
    const count = zeros(K);
    let all = 0;
    for (let b = -R; b <= R; b += 4) for (let a = -R; a <= R; a += 4) if (a * a + b * b <= R * R) { count[kind[(j + b) * N + i + a]]++; all++; }
    seen.push(count.filter((n) => n / all >= 0.03).length);
  }

  if (folder) {
    mkdirSync(folder, { recursive: true });
    const rgb = Buffer.alloc(N * N * 3);
    const paint = BIOMES.map((b) => (b.at ? b.ground[0] : '#77706a')).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    for (let c = 0; c < N * N; c++) {
      const slope = c % N ? (high[c] - high[c - 1]) / STEP : 0;
      const light = Math.max(0.6, Math.min(1.3, 1 + slope * 1.2));
      const colour = wet[c] ? [70, 130, 190] : swamp[c] ? [40, 120, 110] : paint[kind[c]].map((v) => Math.min(255, v * light));
      rgb.set(colour, c * 3);
    }
    writeFileSync(join(folder, `land-${seed}.png`), png(rgb, N, N));
  }
}
await vite.close();

const pct = (v, of) => `${((100 * v) / of).toFixed(1)}%`;
const km = (v) => v.toFixed(1);
console.log(`${seeds.length} worlds of ${SIZE / 1000} x ${SIZE / 1000} km\n`);
console.table(Object.fromEntries(names.map((name, k) => {
  const area = sorted(patches[k]), run = sorted(runs[k]), gap = sorted(gaps[k]);
  return [name, {
    share: pct(cells[k], total),
    'patches per 1000 km2': ((area.length * 1000e6) / (total * STEP * STEP)).toFixed(1),
    'patch km2 median': km(quantile(area, 0.5)), 'largest': km(quantile(area, 1)),
    'under 0.25 km2': pct(area.filter((v) => v < 0.25).length, area.length),
    'crossing km median': km(quantile(run, 0.5)), '90%': km(quantile(run, 0.9)),
    'until next km median': km(quantile(gap, 0.5)), '90% ': km(quantile(gap, 0.9)),
    'highest m': Math.round(peak[k]),
  }];
})));
console.log('\nBorders: of each row, how much lies against each column');
console.table(Object.fromEntries(names.map((name, a) => {
  const sum = border[a].reduce((x, y) => x + y, 0);
  return [name, Object.fromEntries(names.map((other, b) => [other, a === b ? '' : pct(border[a][b], sum)]))];
})));
sorted(heights);
sorted(lakes);
sorted(riverWidths);
console.log('\nLakes over 0.1 km2, per 1000 km2:', ((lakes.filter((v) => v > 0.1).length * 1000e6) / (total * STEP * STEP)).toFixed(1), ' size km2 50/90/100%:', [0.5, 0.9, 1].map((q) => km(quantile(lakes.filter((v) => v > 0.1), q))).join(' / '));
console.log('Rivers, metres across 10/50/90%:', [0.1, 0.5, 0.9].map((q) => quantile(riverWidths, q)).join(' / '));
console.log('\nMarshes, by the biome around them:', names.map((n, i) => `${n} ${pct(marsh[i], site[1])}`).join(', '));
console.log('Water:', pct(water, total), ' Sites:', SITES.map((s, i) => `${s.name} ${pct(site[i], total)}`).join(', '));
console.log('Land where no biome reaches 80%:', pct(blended, lowland));
console.log('Kinds in view:', [1, 2, 3, 4, 5, 6, 7].map((n) => `${n}: ${pct(seen.filter((v) => v === n).length, seen.length)}`).join(', '));
console.log('Heights m, 5/50/95/99/100%:', [0.05, 0.5, 0.95, 0.99, 1].map((q) => Math.round(quantile(heights, q))).join(' / '));

/** Sizes in km2 of the areas of joined cells that pass the test. */
function joined(test) {
  const done = new Uint8Array(N * N), out = [];
  for (let c = 0; c < N * N; c++) {
    if (done[c] || !test(c)) continue;
    const stack = [c];
    let area = 0;
    done[c] = 1;
    while (stack.length) {
      const d = stack.pop(), i = d % N;
      area++;
      for (const e of [i > 0 ? d - 1 : -1, i < N - 1 ? d + 1 : -1, d - N, d + N]) if (e >= 0 && e < N * N && !done[e] && test(e)) { done[e] = 1; stack.push(e); }
    }
    out.push((area * STEP * STEP) / 1e6);
  }
  return out;
}

function png(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  let crc = ~0;
  for (const b of body) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  out.writeUInt32BE(~crc >>> 0, body.length + 4);
  return out;
}
