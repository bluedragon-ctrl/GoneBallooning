import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES } from '../src/data/biomes';
import { Aurora, nightAt, northOf } from '../src/sim/aurora';
import { Stream } from '../src/sim/random';
import { DAY_SECONDS, nextTimeAt } from '../src/sim/time';

const aurora = new Aurora(new Stream('lights', 'northern lights')), nights = Array.from({ length: 3000 }, (_, n) => aurora.strengthOf(n));
const over = (name: string) => northOf(BIOMES.map((b) => +(b.name === name)));
/** When the clock shows this hour in a night. */
const timeIn = (night: number, hour: number) => nextTimeAt(nextTimeAt(0, 12) + night * DAY_SECONDS, hour);
const best = nights.slice(1).reduce((b, s, n) => (s > nights[b] ? n + 1 : b), 1);

describe('northern lights', () => {
  it('come on some nights, mostly faint, the same ones in the same world', () => {
    const seen = nights.filter((s) => s > 0), { odds, faint, strong } = CFG.aurora, middle = (faint + strong) / 2;
    expect(seen.length / nights.length).toBeCloseTo(odds, 1);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(faint);
    expect(Math.max(...seen)).toBeLessThanOrEqual(strong);
    const good = seen.filter((s) => s > middle).length / seen.length;
    expect(good).toBeGreaterThan(0.1);
    expect(good).toBeLessThan(0.4);
    expect(new Aurora(new Stream('lights', 'northern lights')).strengthOf(best)).toBe(nights[best]);
  });

  it('last one night without a break at midnight', () => {
    expect(nightAt(timeIn(best, 23))).toBe(best);
    expect(nightAt(timeIn(best, 2))).toBe(best);
    const at = (h: number) => aurora.at(timeIn(best, h), 1);
    for (const h of [12, 18, 20.9, 4.7, 9]) expect(at(h)).toBe(0);
    expect(at(21.7)).toBeGreaterThan(0);
    for (const h of [23, 23.99, 0.01, 3]) expect(at(h)).toBeCloseTo(nights[best], 5);
    expect(at(4)).toBeLessThan(at(3));
  });

  it('show fully over snow and mountains, dimmer from the Pine forest when strong, and never over warm land', () => {
    const seenFrom = (name: string, night: number) => aurora.at(timeIn(night, 0), over(name));
    const faintest = nights.reduce((b, s, n) => (n && s > 0 && (!nights[b] || s < nights[b]) ? n : b), 0);
    for (const name of ['Snowfield', 'Mountains']) expect(seenFrom(name, faintest)).toBeCloseTo(nights[faintest]);
    expect(seenFrom('Pine forest', best)).toBeGreaterThan(0.3);
    expect(seenFrom('Pine forest', best)).toBeLessThan(nights[best]);
    expect(seenFrom('Pine forest', faintest)).toBe(0);
    for (const name of ['Meadow', 'Wild wood', 'Heath', 'Dry steppe']) expect(seenFrom(name, best)).toBe(0);
  });
});
