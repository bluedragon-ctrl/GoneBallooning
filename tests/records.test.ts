import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { newBalloon } from '../src/sim/flight';
import { addRecords, noRecords, plainRecords, readRecords } from '../src/sim/records';
import { GENERATOR_VERSION, parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import { newTrip, stepTrip } from '../src/sim/trip';
import { duration, RecordBook, recordLines } from '../src/ui/recordBook';
import { SaveStore } from '../src/ui/saves';

const memory = () => {
  const map = new Map<string, string>();
  return { map, storage: { get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), clear: () => map.clear() } as Storage };
};
const start = (seed: string, store = new SaveStore(memory().storage)) => {
  const sim = new Simulation(seed), book = new RecordBook(sim, store);
  sim.balloon.hovering = false;
  return { sim, book, store };
};

test('a flight lasts until the balloon rests: brushing the ground or a lake does not end it, the anchor does', () => {
  const t = newTrip(), b = Object.assign(newBalloon(0, 50, 0), { vx: 10 });
  const go = (seconds: number, o: Partial<typeof b> = {}, river = false) => {
    Object.assign(b, { landed: false, floating: false, vx: 10 }, o);
    for (let i = 0; i < seconds * 60; i++) stepTrip(t, b, river, CFG.step);
  };
  go(10);
  expect(t.flying).toBe(false); // it only hovers, the player has not begun
  b.hovering = false;
  go(20);
  expect(t.seconds).toBeCloseTo(20, 0);
  go(2, { landed: true, vx: 0 });
  go(5, { landed: true, vx: 3 });
  go(8, { floating: true, vx: 2 });
  go(10, {}, true);
  go(1);
  go(4, {}, true);
  expect(t.flying).toBe(true);
  expect(t.bestRide).toBeCloseTo(100, 0);
  expect(t.ride).toBeCloseTo(40, 0);
  go(4, { landed: true, vx: 0 });
  expect(t.flying).toBe(false);
  const { seconds } = t;
  go(2); // a hop
  go(5, { landed: true, vx: 0 });
  expect(t.seconds).toBe(seconds);
  go(5);
  expect([t.flying, t.bestRide]).toEqual([true, 0]);
  go(12, { floating: true, vx: 2 });
  expect(t.flying).toBe(false);
  go(5);
  go(0.1, { landed: true, anchored: true, vx: 0 });
  expect(t.flying).toBe(false);
});

test('the book keeps the best, and the landing screen tells only what beats an earlier record', () => {
  const { sim, book, store } = start('book'), { balloon: b, trip: t } = sim;
  Object.assign(t, { flying: true, seconds: 600, metres: 5000, bestRide: 2000 });
  b.x += 3000;
  b.distance = 5000;
  book.update();
  expect(book.best).toMatchObject({ flight: { seconds: 600, metres: 5000, seed: 'book' }, ride: { metres: 2000 }, farthest: { seed: 'book' } });
  expect(book.best.farthest!.metres).toBeCloseTo(3000, 3);
  Object.assign(b, { vx: 15, vz: 20, y: 300 });
  book.update();
  Object.assign(b, { vx: 1, vz: 0, y: 100 });
  book.update();
  expect(recordLines(book.best).slice(-2)).toEqual([
    { what: 'Top speed', best: '90\u00a0km/h', about: 'world book' },
    { what: 'Greatest height', best: '300\u00a0m', about: 'above water level, world book' },
  ]);
  t.flying = false;
  expect(book.news()).toEqual([]); // the first one is no news
  Object.assign(t, newTrip(), { flying: true, seconds: 5 });
  book.update();
  Object.assign(t, { seconds: 3900, metres: 31000, bestRide: 1500 });
  book.update();
  expect(book.news()).toEqual([]); // nothing during the flight
  t.flying = false;
  expect(book.news()).toEqual(['Your longest flight so far: 1\u00a0h 5\u00a0min']);
  book.keep();
  expect(plainRecords(store.records())).toEqual(plainRecords(book.best));
});

test('the highest landing counts when the anchor drops, and is told until it comes up', () => {
  const { sim, book } = start('high'), { balloon: b } = sim, heights = [20, 90, 60, 0];
  let height = 0;
  sim.land.surface = () => height;
  const told = heights.map((h) => {
    height = h;
    b.anchored = true;
    book.update();
    const news = book.news();
    b.anchored = false;
    book.update();
    expect(book.news()).toEqual([]);
    return news;
  });
  expect(told).toEqual([[], ['Your highest landing so far: 90\u00a0m'], [], []]);
  expect(book.best.landing).toMatchObject({ height: 90, seed: 'high' });
});

test('a balloon moved by the debug panel sets no farthest point', () => {
  const { sim, book } = start('moved');
  sim.balloon.x += 5000; // from before that was noted
  book.update();
  expect(book.best.farthest?.metres ?? 0).toBe(0);
  sim.balloon.distance = 1e5;
  sim.teleport(9000, 0, 50);
  book.update();
  expect(book.best.farthest?.metres ?? 0).toBe(0);
});

test('journeys from before there were records count: all they flew, and where they are', () => {
  const { map, storage } = memory(), store = new SaveStore(storage);
  for (const [seed, distance, dx] of [['a', 9000, 4000], ['b', 7000, 6000], ['c', 500, 400]] as const) {
    const sim = new Simulation(seed), save = toSave(sim);
    save.balloon.x += dx;
    save.balloon.distance = distance;
    const { trip: _, ...old } = save;
    map.set('gone-ballooning/journey/' + seed, JSON.stringify({ ...old, format: 3 }));
  }
  const { book } = start('new', store);
  for (const work = book.older(); !work.next().done;);
  expect(store.records().farthest!.seed).toBe('b');
  expect(store.records().farthest!.metres).toBeCloseTo(6000, 3);
  expect(recordLines(store.records())).toEqual([
    { what: 'Distance flown', best: '16.5\u00a0km', about: 'in 3 worlds' },
    { what: 'Farthest from the start', best: '6.0\u00a0km', about: 'world b' },
  ]);
});

test('a flight goes on after a save, and older saves can still be read', () => {
  const sim = new Simulation('kept');
  Object.assign(sim.trip, { flying: true, seconds: 100, oldFlight: 50 });
  const save = parseSave(JSON.stringify(toSave(sim)))!;
  expect(new Simulation('kept', save).trip).toEqual(sim.trip);
  const { trip: _, ...old } = toSave(sim);
  expect(parseSave(JSON.stringify({ ...old, format: 3 }))).toMatchObject({ format: 4, generator: GENERATOR_VERSION, trip: newTrip() });
  expect(parseSave(JSON.stringify(old))).toBeNull();
});

test('adding records never lowers one, and broken ones are left out', () => {
  const a = readRecords({ flown: [['x', 100], ['y', 50]], flight: { seconds: 90, metres: 5, seed: 'x' } });
  addRecords(a, readRecords({ flown: [['x', 40], ['z', 5]], flight: { seconds: 80, metres: 900, seed: 'z' }, ride: { metres: 7, seed: 'z' } }));
  expect(plainRecords(a)).toMatchObject({ flown: [['x', 100], ['y', 50], ['z', 5]], flight: { seconds: 90, seed: 'x' }, ride: { metres: 7 } });
  for (const bad of [null, 5, 'x', [], {}, { flown: 5, flight: 3, ride: { metres: 'a', seed: 'b' }, farthest: { metres: 1e300, seed: 'b' }, landing: { height: 5, seed: 'b' } }, { flown: [null, 3, ['', 5], ['a', -1], ['a', 'b']] }])
    expect(readRecords(bad)).toMatchObject(noRecords());
  expect(recordLines(noRecords())).toEqual([]);
});

test('durations', () => expect([59, 60, 2880, 3600, 4350].map(duration)).toEqual(['0\u00a0min', '1\u00a0min', '48\u00a0min', '1\u00a0h 0\u00a0min', '1\u00a0h 12\u00a0min']));
