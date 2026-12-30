import { expect, test } from 'vitest';
import { SPECIES } from '../src/data/animals';
import { CALLS, HERD_CALLS, type CallId } from '../src/data/calls';
import { mulberry } from '../src/sim/random';
import type { Simulation } from '../src/sim/simulation';
import { Callers, overDistance, sideOf, type Bird, type Called } from '../src/sound/callers';
import { CALL_SOUNDS, render } from '../src/sound/callSounds';

const NO_BIRDS = () => [];
const herdOf = (id: string, n: number, x = 40) => ({ all: Array.from({ length: n }, () => ({ species: SPECIES[id], x, z: 0, up: 0 })) });
const simWith = (herds: object[], hour: number) => ({ hour, land: { surface: () => 0 }, wildlife: { herds: new Set(herds) }, folk: { herds: () => [] } }) as unknown as Simulation;
function listen(sim: Simulation, seconds: number, birds: () => readonly Bird[] = NO_BIRDS, y = 30): (Called & { t: number })[] {
  const callers = new Callers(sim, mulberry(5)), out: (Called & { t: number })[] = [];
  for (let t = 0; t < seconds; t += 0.05) out.push(...callers.update(0.05, { x: 0, y, z: 0 }, birds).map((c) => ({ ...c, t })));
  return out;
}

test('every call can be made, without errors, clicks at its ends or clipping', () => {
  for (const [id, sing] of Object.entries(CALL_SOUNDS)) {
    const x = render(sing, 1, 22050), seconds = x.length / 22050;
    expect(x.every(Number.isFinite), id).toBe(true);
    expect(Math.max(...[0, 1, x.length - 2, x.length - 1].map((i) => Math.abs(x[i]))), id).toBeLessThan(0.02);
    expect(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), id).toBeLessThan(1.3);
    expect(seconds, id).toBeGreaterThan(0.2);
    expect(seconds, id).toBeLessThan(9);
    expect(render(sing, 1, 22050)).toEqual(x);
  }
});

test('only species that exist call', () => {
  for (const id of Object.keys(HERD_CALLS)) expect(SPECIES[id], id).toBeDefined();
});

test('a herd nearby calls now and then, not all the time, and only its own calls', () => {
  const heard = listen(simWith([herdOf('sheep', 5)], 12), 1200);
  expect(heard.length).toBeGreaterThan(30);
  expect(heard.length).toBeLessThan(80);
  expect(new Set(heard.map((c) => c.call))).toEqual(new Set(['sheep']));
});

test('several herds leave each other room', () => {
  const heard = listen(simWith([herdOf('sheep', 5), herdOf('redCow', 3), herdOf('bay', 3), herdOf('duck', 3)], 12), 600);
  expect(new Set(heard.map((c) => c.call)).size).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < heard.length; i++) expect(heard[i].t - heard[i - 1].t).toBeGreaterThan(2.2);
});

test('high up and far away there is only the wind', () => {
  expect(listen(simWith([herdOf('sheep', 5)], 12), 300, NO_BIRDS, 200)).toEqual([]);
  expect(listen(simWith([herdOf('sheep', 5, 250)], 12), 300)).toEqual([]);
});

test('wolves howl at night only, from afar, and a pack needs at least three', () => {
  expect(listen(simWith([herdOf('wolf', 4, 400)], 13), 600)).toEqual([]);
  expect(new Set(listen(simWith([herdOf('wolf', 4, 400)], 23), 1500).map((c) => c.call))).toEqual(new Set(['wolf', 'pack']));
  expect(new Set(listen(simWith([herdOf('wolf', 2, 400)], 23), 1500).map((c) => c.call))).toEqual(new Set(['wolf']));
});

test('geese that burst up call at once and keep calling', () => {
  const herd = herdOf('goose', 6), sim = simWith([herd], 12), callers = new Callers(sim, mulberry(3)), ear = { x: 0, y: 20, z: 0 };
  callers.update(0.3, ear, NO_BIRDS);
  for (const a of herd.all) a.up = 3;
  expect(callers.update(0.3, ear, NO_BIRDS).map((c) => c.call)).toEqual(['goose']);
  let more = 0;
  for (let t = 0; t < 10; t += 0.3) more += callers.update(0.3, ear, NO_BIRDS).length;
  expect(more).toBeGreaterThan(2);
});

test('marmots warn as they run to their burrows, grouse burst up with their wings, once, and without their song', () => {
  const run = (id: string, change: object) => {
    const herd = herdOf(id, 4);
    for (const a of herd.all) Object.assign(a, change);
    return listen(simWith([herd], 12), 20).map((c) => c.call);
  };
  expect(run('marmot', { state: 'run' }).length).toBeGreaterThan(4);
  expect(run('marmot', { state: 'run', up: -1 })).toEqual([]);
  expect(run('blackcock', { state: 'run', up: 3 })).toEqual(['wings']);
  expect(run('capercaillie', { state: 'run', up: 3 })).toEqual(['heavyWings']);
  expect(run('capercaillie', {})).toEqual([]);
});

test('stags roar from dusk until the morning', () => {
  expect(listen(simWith([herdOf('buck', 1)], 13), 600)).toEqual([]);
  expect(listen(simWith([herdOf('buck', 1)], 20), 600).length).toBeGreaterThan(5);
});

test('the rare animals call, each in its own voice, and mammoths rumble and trumpet', () => {
  for (const [id, ...calls] of [
    ['mammothCow', 'mammothRumble', 'mammothTrumpet', 'mammothTrumpetDeep'], ['mammothCalf', 'mammothCalf', 'mammothCalfDeep'],
    ['griffin', 'griffin'], ['northernWolf', 'northernWolf'], ['longNeck', 'longNeck'], ['lanternMaw', 'lanternBeast'], ['grovewalker', 'grovewalker'],
  ]) {
    const heard = listen(simWith([herdOf(id, 1)], 12), 600).map((c) => c.call);
    expect(heard.length, id).toBeGreaterThan(5);
    expect(new Set(heard), id).toEqual(new Set(calls));
  }
});

test('only one skylark sings at a time, and others may call meanwhile', () => {
  const larks: Bird[] = [30, 50, 60].map((x) => ({ of: {}, kind: 'skylark', x, y: 40, z: 0 }));
  const heard = listen(simWith([herdOf('sheep', 5)], 12), 300, () => larks), songs = heard.filter((c) => c.call === 'skylark');
  expect(songs.length).toBeGreaterThan(20);
  for (let i = 1; i < songs.length; i++) expect(songs[i].t - songs[i - 1].t).toBeGreaterThan(7);
  expect(heard.some((c) => c.call === 'sheep')).toBe(true);
});

test('calls fade with distance to nothing at their reach', () => {
  for (const id of Object.keys(CALLS) as CallId[]) {
    const { reach } = CALLS[id];
    expect(overDistance(id, reach).loud).toBe(0);
    for (let d = 10; d < reach; d += 10) expect(overDistance(id, d).loud).toBeLessThan(overDistance(id, d - 10).loud);
  }
});

test('left is left, also after turning around', () => {
  const ear = { x: 0, y: 10, z: 0 }, east = { x: 100, y: 10, z: 0 };
  expect(sideOf(east, ear, 0)).toBeCloseTo(1); // yaw 0 looks along -z
  expect(sideOf(east, ear, Math.PI)).toBeCloseTo(-1);
  expect(sideOf(east, ear, -Math.PI / 2)).toBeCloseTo(0);
  expect(sideOf({ x: 0, y: 0, z: 0 }, ear, 1)).toBeCloseTo(0);
});

test('village animals call: the cock mostly in the early morning, in its own time and with one voice', () => {
  const flock = () => ({ all: [...herdOf('hen', 3).all, ...herdOf('cock', 1).all] });
  const inVillage = (hour: number, herd: object) => ({ ...simWith([], hour), folk: { herds: () => [herd] } }) as unknown as Simulation;
  const crows = (hour: number) => listen(inVillage(hour, flock()), 1200).map((c) => c.call).filter((c) => c.startsWith('cock'));
  const [early, noon] = [crows(5), crows(12)];
  expect(early.length).toBeGreaterThan(30);
  expect(noon.length).toBeGreaterThan(5);
  expect(noon.length).toBeLessThan(early.length / 3);
  expect(new Set(early).size).toBe(1);
  expect(crows(22)).toEqual([]);
  expect(new Set(listen(inVillage(12, flock()), 1200).map((c) => c.call))).toContain('henCluck');
});

test('a dog barks more as the balloon comes near, then calms down', () => {
  const heard = (x: number, from: number) => { const t = listen(simWith([herdOf('dog', 1, x)], 12), 600).map((c) => c.t); return t.filter((v) => v >= from && v < from + 40).length; };
  expect(heard(30, 0)).toBeGreaterThanOrEqual(3);
  expect(heard(30, 300)).toBeLessThanOrEqual(1);
  expect(heard(150, 0)).toBeLessThanOrEqual(1);
});

test('young pigs, sheep and goats have the voice of young ones', () => {
  for (const [id, call] of [['pig', 'piglet'], ['sheep', 'lamb'], ['goat', 'goatSoft']]) {
    const herd = herdOf(id, 2);
    for (const a of herd.all) Object.assign(a, { size: SPECIES[id].size * 0.6 });
    expect(new Set(listen(simWith([herd], 12), 300).map((c) => c.call)), id).toEqual(new Set([call]));
  }
});
