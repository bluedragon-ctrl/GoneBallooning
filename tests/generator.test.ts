import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES, MARSH } from '../src/data/biomes';
import { strongest } from '../src/sim/land';
import { circleOf } from '../src/sim/math';
import { parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';

const SEEDS = ['1', '2', '3', '4'], REACH = 15000, STEP = 100;
const index = (name: string) => BIOMES.findIndex((b) => b.name === name);
const each = (see: (s: Simulation, x: number, z: number) => void) => {
  for (const seed of SEEDS) {
    const s = new Simulation(seed);
    for (let x = -REACH; x < REACH; x += STEP) for (let z = -REACH; z < REACH; z += STEP) see(s, x, z);
  }
};

test('the land keeps to its rules', () => {
  const marsh = BIOMES.map(() => 0), warmth = { near: 0, nearCount: 0, far: 0, farCount: 0 }, share = BIOMES.map(() => 0);
  let all = 0, water = 0, highest = 0;
  each((s, x, z) => {
    const l = s.land.at(x, z), b = strongest(l.biome);
    all++;
    share[b]++;
    if (l.h < 0) water++;
    if (l.site[MARSH] > 0.5) marsh[b]++;
    highest = Math.max(highest, l.h);
    const { warm } = l, near = s.land.nearMountains(x, z);
    if (near > 0.9) { warmth.near += warm; warmth.nearCount++; }
    if (near < 0.1) { warmth.far += warm; warmth.farCount++; }
  });
  const marshes = marsh.reduce((a, b) => a + b);
  expect(marshes / all).toBeGreaterThan(0.01);
  expect(marsh[index('Dry steppe')] / marshes).toBeLessThan(0.05);
  expect(marsh[index('Mountains')] / marshes).toBeLessThan(0.04); // only in the foothills
  expect(warmth.near / warmth.nearCount).toBeLessThan(warmth.far / warmth.farCount - 0.05); // cold around the ranges
  expect(water / all).toBeGreaterThan(0.06);
  expect(water / all).toBeLessThan(0.2);
  for (const [i, v] of share.entries()) expect(v / all, BIOMES[i].name).toBeGreaterThan(0.03);
  // wind rivers have to pass above the peaks, at least with their middle
  expect(highest).toBeLessThan(CFG.rivers.heights[0].mountain);
});

test('biomes are regions to travel through, not a patchwork', () => {
  let changes = 0, metres = 0;
  for (const seed of SEEDS) {
    const { land } = new Simulation(seed);
    for (let z = -REACH; z < REACH; z += 1000) {
      let last = -1;
      for (let x = -REACH; x < REACH; x += STEP) {
        const b = strongest(land.at(x, z).biome);
        if (last >= 0 && b !== last) changes++;
        last = b;
        metres += STEP;
      }
    }
  }
  expect(metres / changes).toBeGreaterThan(1100);
});

test('a river can be followed across the land without an end', () => {
  for (const seed of SEEDS) {
    // whichever way the rivers run, a long line either north or east has to cross them again and again
    const { land } = new Simulation(seed), crossed = [[1, 0], [0, 1]].map(([dx, dz]) => {
      let n = 0, wet = false;
      for (let d = 0; d < 60000; d += 20) {
        const l = land.at(dx * d, dz * d), now = l.h < 0 && l.lake < 0.01;
        if (now && !wet) n++;
        wet = now;
      }
      return n;
    });
    expect(Math.max(...crossed)).toBeGreaterThan(4);
  }
});

test('a journey saved where a mountain now stands goes on above the ground', () => {
  const s = new Simulation('1');
  let x = 0, z = 0;
  for (let i = 0; s.land.ground(x, z) < 130; i++) [x, z] = [Math.cos(i * 2.4) * 60 * Math.sqrt(i), Math.sin(i * 2.4) * 60 * Math.sqrt(i)];
  const save = toSave(s), old = parseSave(JSON.stringify({ ...save, generator: 1, balloon: { ...save.balloon, x, z, y: 20 } }))!;
  const back = new Simulation('1', old);
  for (let i = 0; i < 120; i++) back.step({ burn: false, vent: false, lever: 0 });
  expect(back.balloon.y).toBeGreaterThanOrEqual(back.land.ground(back.balloon.x, back.balloon.z) - 0.5);
});

test('side rivers and streams run into larger water, and stay out of the mountains', () => {
  let streams = 0, joined = 0, high = 0;
  for (const seed of SEEDS) {
    const { land } = new Simulation(seed), wet = (x: number, z: number) => land.ground(x, z) < 0;
    for (let i = 0; i < 60000 && streams < 400; i++) {
      const x = Math.cos(i * 2.4) * 40 * Math.sqrt(i), z = Math.sin(i * 2.4) * 40 * Math.sqrt(i);
      if (land.nameAt(x, z) !== 'Stream') continue;
      streams++;
      if (land.at(x, z).mount > 0.5) high++;
      // follow the water on a grid until it meets something that is no stream
      const seen = new Set<string>(), next: [number, number][] = [[Math.round(x / 6), Math.round(z / 6)]];
      let found = false;
      while (next.length && !found && seen.size < 9000) {
        const [a, b] = next.pop()!;
        for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
          const key = (a + da) + ',' + (b + db), px = (a + da) * 6, pz = (b + db) * 6;
          if (seen.has(key) || !wet(px, pz)) continue;
          seen.add(key);
          if (land.nameAt(px, pz) !== 'Stream') found = true;
          next.push([a + da, b + db]);
        }
      }
      if (found) joined++;
      i += 40;
    }
  }
  expect(streams).toBeGreaterThan(20);
  expect(joined / streams).toBeGreaterThan(0.9);
  expect(high / streams).toBeLessThan(0.1);
});

test('lakes have different banks and islands, and rivers have sandbanks', () => {
  const shore = { all: 0, rock: 0, gravel: 0, reeds: 0 }, island = { low: 0, usual: 0, high: 0 };
  let sandbanks = 0;
  each((s, x, z) => {
    const l = s.land.bare.at(x, z);
    if (l.site.some((v) => v > 0.1)) return;
    if (Math.abs(l.h) < 1.5 && l.lake > 0.02) {
      shore.all++;
      if (l.rock > 0.5) shore.rock++;
      else if (l.reeds > 0.5) shore.reeds++;
      else if (l.gravel > 0.5) shore.gravel++;
    }
    if (l.lake > 0.95 && l.mount === 0 && l.h > 0) island[l.h < 1.5 ? 'low' : l.h < 10 ? 'usual' : 'high']++;
    if (l.lake === 0 && l.h > 0 && l.h < 0.86 && s.land.bare.nameAt(x, z) !== 'River') sandbanks++;
  });
  expect(shore.rock / shore.all).toBeGreaterThan(0.04); // cliffs are steep, so little of them lies close to the height of the water
  for (const kind of ['gravel', 'reeds'] as const) expect(shore[kind] / shore.all, kind).toBeGreaterThan(0.08);
  expect((shore.rock + shore.gravel + shore.reeds) / shore.all).toBeLessThan(0.9); // sand is left
  for (const v of Object.values(island)) expect(v).toBeGreaterThan(20);
  expect(sandbanks).toBeGreaterThan(20);
});

test('snow lies on highland beside the mountains, with only cool land around it', () => {
  const SNOW = index('Snowfield'), WARM = ['Meadow', 'Wild wood', 'Dry steppe'].map(index), rings = [250, 500];
  let snow = 0, high = 0, beside = 0, warm = 0;
  each((s, x, z) => {
    if (strongest(s.land.at(x, z).biome) !== SNOW) return;
    snow++;
    if (s.land.at(x, z).h > 60) high++;
    if (snow % 5) return;
    if (s.land.nearMountains(x, z) > 0.9) beside++;
    if (rings.some((r) => circleOf(x, z, r).some(([px, pz]) => WARM.includes(strongest(s.land.at(px, pz).biome))))) warm++;
  });
  expect(high / snow).toBeGreaterThan(0.8); // the rest are canyons and shores
  expect(beside / (snow / 5)).toBeGreaterThan(0.95);
  expect(warm / (snow / 5)).toBeLessThan(0.02);
});

test('the steppe lies away from water: none but salt lakes and ponds in it, and green land along the large rivers', () => {
  const STEPPE = index('Dry steppe'), rings = [150, 300, 500], waters = ['Lake', 'River', 'Stream'];
  let steppe = 0, wet = 0, close = 0, checked = 0;
  each((s, x, z) => {
    const l = s.land.at(x, z);
    if (strongest(l.biome) !== STEPPE) return;
    steppe++;
    if (l.h < 0 && waters.includes(s.land.nameAt(x, z))) wet++;
    if (steppe % 5) return;
    checked++;
    if (rings.some((r) => circleOf(x, z, r).some(([px, pz]) => s.land.ground(px, pz) < 0 && waters.includes(s.land.nameAt(px, pz))))) close++;
  });
  expect(steppe).toBeGreaterThan(15000); // about a tenth of the land
  expect(wet / steppe).toBeLessThan(0.002);
  expect(close / checked).toBeLessThan(0.12);
});
