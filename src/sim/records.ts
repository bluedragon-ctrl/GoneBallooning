import { normalizeSeed } from './random';

/** The best of all worlds together (decided by the user). Each says in which world it was. */
export interface Records {
  /** Metres flown in each world. */
  flown: Map<string, number>;
  /** Metres in a straight line from where that world began. */
  farthest?: { metres: number; seed: string };
  flight?: { seconds: number; metres: number; seed: string };
  /** On one wind river, without leaving it. */
  ride?: { metres: number; seed: string };
  /** Over the ground, m/s. */
  speed?: { speed: number; seed: string };
  /** Above the water level, like the heights of the winds. */
  height?: { height: number; seed: string };
  /** Height of the ground where the anchor was dropped. */
  landing?: { height: number; place: string; seed: string };
}

export const noRecords = (): Records => ({ flown: new Map() });

/** Puts the better of both into the first. So the same records can be added any number of times. */
export function addRecords(to: Records, from: Records): void {
  for (const [seed, metres] of from.flown) to.flown.set(seed, Math.max(metres, to.flown.get(seed) ?? 0));
  if (from.farthest && from.farthest.metres > (to.farthest?.metres ?? 0)) to.farthest = { ...from.farthest };
  if (from.flight && from.flight.seconds > (to.flight?.seconds ?? 0)) to.flight = { ...from.flight };
  if (from.ride && from.ride.metres > (to.ride?.metres ?? 0)) to.ride = { ...from.ride };
  if (from.speed && from.speed.speed > (to.speed?.speed ?? 0)) to.speed = { ...from.speed };
  if (from.height && from.height.height > (to.height?.height ?? 0)) to.height = { ...from.height };
  if (from.landing && from.landing.height > (to.landing?.height ?? 0)) to.landing = { ...from.landing };
}

/** As it is kept in the browser and in files. */
export const plainRecords = (r: Records) => ({ ...r, flown: [...r.flown] });

const MOST = 1e9, LONGEST = 200;
type Loose = Record<string, unknown>;

/** Reads what plainRecords() wrote, without anything that is broken, because anyone can have changed a file. */
export function readRecords(o: unknown): Records {
  const out = noRecords();
  if (typeof o !== 'object' || o === null) return out;
  const { flown, farthest, flight, ride, speed, height, landing } = o as Loose;
  const number = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= MOST;
  const seedOf = (s: unknown) => (typeof s === 'string' ? normalizeSeed(s) : '');
  const read = <T>(part: unknown, numbers: readonly string[], texts: readonly string[] = []): T | undefined => {
    if (typeof part !== 'object' || part === null) return undefined;
    const p = part as Loose, seed = seedOf(p.seed);
    if (!seed || !numbers.every((k) => number(p[k])) || !texts.every((k) => typeof p[k] === 'string' && (p[k] as string).length <= LONGEST)) return undefined;
    return { ...Object.fromEntries([...numbers, ...texts].map((k) => [k, p[k]])), seed } as T;
  };
  if (Array.isArray(flown)) for (const entry of flown) {
    const [seed, metres] = Array.isArray(entry) ? [seedOf(entry[0]), entry[1]] : ['', 0];
    if (seed && number(metres)) out.flown.set(seed, metres);
  }
  addRecords(out, {
    flown: new Map(), farthest: read(farthest, ['metres']), flight: read(flight, ['seconds', 'metres']), ride: read(ride, ['metres']), speed: read(speed, ['speed']), height: read(height, ['height']), landing: read(landing, ['height'], ['place']),
  });
  return out;
}
