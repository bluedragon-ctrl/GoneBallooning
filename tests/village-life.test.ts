import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { LANDING } from '../src/data/landing';
import { VILLAGE_ID } from '../src/data/photos';
import { slopeAt } from '../src/render/photo';
import { recognise } from '../src/sim/recognise';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';
import { hearthAt, hearths, lampAt, lamps } from '../src/sim/villageLife';
import { surroundings } from '../src/ui/surroundings';

const sim = new Simulation('a'), all = sim.villages.around(0, 0, 13000), open = all.find((v) => !v.kind.clearing)!, wood = all.find((v) => v.kind.clearing)!;

test('one fire always burns, and most of them in the morning', () => {
  for (const v of all) {
    const fires = hearths(v), at = (hour: number) => fires.filter((h) => hearthAt(h, hour) > 0.5).length;
    for (let hour = 0; hour < 24; hour += 0.5) expect(at(hour), `${v.id} at ${hour}`).toBeGreaterThan(0);
    expect(at(7), v.id).toBeGreaterThan(fires.length * 0.6);
    expect(at(3), v.id).toBeLessThan(4);
    for (const h of fires) expect(Math.hypot(h.x - v.x, h.z - v.z)).toBeLessThan(165);
  }
});

test('windows are dark by day, lit in the evening, and go out one by one', () => {
  for (const v of all) {
    const panes = v.plan.houses.flatMap((_, n) => lamps(v, n)).filter((l) => !l.forge), at = (hour: number) => panes.filter((l) => lampAt(l, hour) > 0.5).length;
    expect(at(12)).toBe(0);
    expect(at(20.1), v.id).toBeGreaterThan(panes.length * 0.85);
    let last = at(20.1);
    for (let hour = 20.2; hour < 26; hour += 0.1) {
      const now = at(hour % 24);
      expect(now).toBeLessThanOrEqual(last);
      expect(last - now, `${v.id} at ${hour}`).toBeLessThan(10);
      last = now;
    }
    expect(last).toBe(0);
    expect(at(0.5), v.id).toBeGreaterThan(0); // one house stays up late
    expect(at(6)).toBeGreaterThan(0);
  }
});

test('a photo recognises a village, with three stars only from close by', () => {
  sim.time = nextTimeAt(0, 12);
  sim.wildlife.herds.clear();
  const stars = (away: number, zoom: number) => {
    const eye = { x: open.x, y: open.y + away * 0.7, z: open.z + away * 0.7 };
    Object.assign(sim.balloon, eye);
    return recognise(sim, { eye, yaw: 0, pitch: Math.atan2(eye.y - open.y - 5, eye.z - open.z), zoom, half: slopeAt(zoom), fog: { near: 2000, far: 2400 }, stars: 0, moon: 0, lights: 0 }).find((s) => s.id === VILLAGE_ID)?.stars;
  };
  expect(stars(300, 1)).toBe(3);
  expect(stars(1100, CFG.camera.zoom.most / 2)).toBe(2);
});

test('the landing screen tells of a village, but in the woods only of its smoke', () => {
  const told = (v: typeof open, away: number) => { Object.assign(sim.balloon, { x: v.x, z: v.z + away }); return surroundings(sim); };
  expect(told(open, 600)).toContainEqual({ what: 'Village', where: '600 m north' });
  expect(told(open, 40)).toContainEqual({ what: 'Village', where: 'right here' });
  expect(told(wood, 600)).toContainEqual({ what: `${LANDING.smoke} north` });
  expect(told(wood, 200)).toContainEqual({ what: 'Village', where: '200 m north' });
});
