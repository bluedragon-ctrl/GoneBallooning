export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
/** 1 close by, going down to 0 at far; it begins at this share of the way. For what fades or shrinks with distance. */
export const fade = (away: number, far: number, from = 0.8) => 1 - smooth(from * far, far, away);
/** Moves angle a towards b by share k, the short way round. */
export const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const mod = (a: number, n: number) => ((a % n) + n) % n;

interface Place { x: number; z: number }
/** Metres between two places on the map. */
export const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
/** The way from one place to another, as the `dir` of an animal. */
export const heading = (a: Place, to: Place) => Math.atan2(a.z - to.z, to.x - a.x);

/** The n of them closest to a place, closest first. */
export const nearest = <T extends { x: number; z: number }>(all: readonly T[], to: { x: number; z: number }, n: number): T[] =>
  [...all].sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z)).slice(0, n);

/** Points spread evenly on a circle, or only its middle if r is 0. */
export const circleOf = (x: number, z: number, r: number, n = 8): [number, number][] =>
  Array.from({ length: r ? n : 1 }, (_, i) => [x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * r]);

/** One number for a cell of the map, unique far beyond any real flight. */
export const cellKey = (a: number, b: number) => a * 2 ** 26 + b;

/** All cells of a square grid that a square around (x, z) touches, reach to each side. */
export function cellsWithin(x: number, z: number, reach: number, size: number): [number, number][] {
  const out: [number, number][] = [], i1 = Math.floor((x + reach) / size), j1 = Math.floor((z + reach) / size);
  for (let i = Math.floor((x - reach) / size); i <= i1; i++)
    for (let j = Math.floor((z - reach) / size); j <= j1; j++) out.push([i, j]);
  return out;
}
