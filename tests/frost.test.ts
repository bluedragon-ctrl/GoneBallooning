import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { Frost, frostAt } from '../src/render/frostView';

const TOP = CFG.wind.heights.at(-1)!;
const after = (frost: Frost, y: number, power: number, seconds: number) => {
  for (let t = 0; t < seconds; t += CFG.step) frost.update(y, power, CFG.step);
  return frost.amount;
};

describe('frost at height', () => {
  it('leaves the wind rivers clear and is not yet full at the top wind layer', () => {
    for (const { mountain } of CFG.rivers.heights) expect(frostAt(mountain)).toBe(0);
    expect(frostAt(CFG.frost.from)).toBe(0);
    expect(frostAt(TOP)).toBeGreaterThan(0.4);
    expect(frostAt(TOP)).toBeLessThan(0.75);
    expect(frostAt(CFG.flight.thinAir.high)).toBe(1);
  });

  it('grows slowly and melts away faster', () => {
    const frost = new Frost(100);
    expect(after(frost, 450, 0.8, 2)).toBeLessThan(0.2);
    expect(after(frost, 450, 0.8, CFG.frost.growSeconds)).toBeCloseTo(1);
    expect(CFG.frost.meltSeconds).toBeLessThan(CFG.frost.growSeconds);
    expect(after(frost, 100, 0, CFG.frost.meltSeconds + 1)).toBe(0);
  });

  it('is there at once when a journey goes on high up', () => {
    expect(new Frost(450).amount).toBe(1);
  });

  it('melts a little in a blast, but grows back even if the burner stays on', () => {
    const frost = new Frost(450), least = after(frost, 450, 1, 2);
    expect(least).toBeLessThan(0.85);
    expect(least).toBeGreaterThan(0.5);
    expect(after(frost, 450, 1, 40)).toBeGreaterThan(0.95);
  });
});
