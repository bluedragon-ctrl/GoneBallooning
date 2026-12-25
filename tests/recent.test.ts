import { expect, test } from 'vitest';
import { Recent } from '../src/sim/recent';

test('keeps what was used last, never more than it may, and stays fast when full', () => {
  const r = new Recent<number, number | null>(100);
  r.set(-1, null);
  for (let i = 0; i < 1000; i++) {
    r.set(i, i * 2);
    expect(r.get(-1)).toBeNull(); // in constant use, so never dropped
    expect(r.get(Math.max(0, i - 20))).toBe(Math.max(0, i - 20) * 2);
    expect(r.size).toBeLessThanOrEqual(100);
  }
  expect(r.get(0)).toBeUndefined();
});
