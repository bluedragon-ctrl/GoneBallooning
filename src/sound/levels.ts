import { CFG } from '../config';
import { mix, smooth } from '../sim/math';

/** What there is to hear right now. */
export interface Scene {
  /** Burner, 0 to 1. */
  power: number;
  venting: boolean;
  /** Metres from the ear to the balloon. */
  away: number;
  /** Wind at the ear, m/s. */
  speed: number;
  /** From gustAt(). */
  gust: number;
}

/** What should be heard. Loudness is 1 for a strong sound (gusts go above it), tones are in Hz. */
export interface Levels {
  burner: number;
  burnerTone: number;
  vent: number;
  wind: number;
  windTone: number;
}

export function levelsOf({ power, venting, away, speed, gust }: Scene): Levels {
  const S = CFG.sound, blow = 1 - Math.exp(-speed / S.windSpeed), near = 1 / (1 + away / S.burnerReach);
  return {
    burner: power ** S.burnerCurve * near,
    burnerTone: mix(350, 1100, power),
    vent: venting ? near : 0,
    wind: blow * (1 + S.gusts.loud * gust),
    windTone: mix(180, 900, blow) * (1 + S.gusts.high * gust),
  };
}

/** The same number from 0 to 1 for the same n and k, without a pattern. */
const chance = (n: number, k: number) => {
  const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * How gusty it sounds at second t: a slow swell between about -0.2 and 0.2, and now and then a gust of up to 1 on top.
 * A gust comes up fast and dies away slowly. Only sound, it moves nothing.
 */
export function gustAt(t: number): number {
  const { every, share } = CFG.sound.gusts, n = Math.floor(t / every);
  const swell = 0.12 * Math.sin(0.53 * t) + 0.08 * Math.sin(1.27 * t + 1);
  if (chance(n, 1) > share) return swell;
  const long = every * mix(0.35, 0.7, chance(n, 2)), at = (t - n * every - (every - long) * chance(n, 3)) / long;
  return swell + mix(0.35, 0.8, chance(n, 4)) * smooth(0, 0.3, at) * (1 - smooth(0.3, 1, at));
}
