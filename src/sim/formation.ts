import { FORMATION } from '../data/smallLife';
import { mix } from './math';
import type { Rng } from './random';

/*
 * The shape of one flock of geese or cranes: the first bird and two arms behind it, one mostly longer than the other, down to a
 * single slanting line, and no bird quite where an even shape would have it. Numbers: FORMATION in src/data/smallLife.ts.
 */

/** A place behind the first bird, in places of an arm: back, and to the side. */
export type Place = readonly [back: number, side: number];

/** Places for so many birds, the first one at [0, 0], those in front before those behind. */
export function formation(birds: number, r: Rng): Place[] {
  const { line, hook, longer, hooked, uneven } = FORMATION, kind = r(), long = r() < 0.5 ? 1 : -1, followers = birds - 1;
  const share = kind < line ? 1 : kind < line + hook ? mix(hooked[0], hooked[1], r()) : mix(longer[0], longer[1], r());
  const first = Math.round(followers * share), off = () => (r() - 0.5) * uneven;
  const places = Array.from({ length: followers }, (_, i): Place => {
    const rank = i < first ? i + 1 : i - first + 1, side = i < first ? long : -long;
    return [rank + off(), side * (rank + off())];
  });
  return [[0, 0], ...places.sort((a, b) => a[0] - b[0])];
}
