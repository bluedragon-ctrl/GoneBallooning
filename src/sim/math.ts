export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
/** Moves angle a towards b by share k, the short way round. */
export const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const mod = (a: number, n: number) => ((a % n) + n) % n;
