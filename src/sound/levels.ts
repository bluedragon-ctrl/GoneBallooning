import { CFG } from '../config';
import { mix, smooth } from '../sim/math';
import { fixedChance as chance } from '../sim/random';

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
  /** Waterfalls: how high each is, and how far from the ear. */
  falls?: readonly { high: number; away: number }[];
  /** Share of marsh around the ear, 0 to 1, metres above it, the hour, how damp the last rain has left it, 0 to 1, and the rain now. */
  frogs?: { marsh: number; above: number; hour: number; damp: number; rain: number };
  /** How hard it rains or snows, 0 to 1, and the share of that which is snow. */
  rain?: { wet: number; snow: number };
}

/** What should be heard. Loudness is 1 for a strong sound (gusts go above it), tones are in Hz. */
export interface Levels {
  burner: number;
  burnerTone: number;
  vent: number;
  wind: number;
  windTone: number;
  water: number;
  waterTone: number;
  frogs: number;
  /** Rain all around, and on the balloon. */
  rain: number;
  patter: number;
}

function frogsOf({ marsh, above, hour, damp, rain }: NonNullable<Scene['frogs']>): number {
  const { hours: [from, full, tire, over], reach, high } = CFG.sound.frogs, h = hour < 12 ? hour + 24 : hour;
  const awake = Math.max(smooth(from, full, h) * (1 - smooth(tire, over, h)), damp) * (1 - 0.8 * smooth(0.2, 0.7, rain));
  return (marsh * awake * (1 - smooth(0.6 * high, high, above))) / (1 + (Math.max(0, above) / reach) ** 2);
}

export function levelsOf({ power, venting, away, speed, gust, falls = [], frogs, rain }: Scene): Levels {
  const S = CFG.sound, blow = 1 - Math.exp(-speed / S.windSpeed), near = 1 / (1 + away / S.burnerReach);
  const pours = rain ? smooth(0.04, 0.2, rain.wet) * rain.wet ** 1.5 * (1 - rain.snow) : 0;
  let water = 0, deep = 0;
  for (const { high, away } of falls) {
    const loud = Math.min(1, high / S.falls.high) ** 0.5 / (1 + (away / S.falls.reach) ** 2);
    water = Math.hypot(water, loud);
    deep = Math.max(deep, loud);
  }
  return {
    burner: power ** S.burnerCurve * near,
    burnerTone: mix(350, 1100, power),
    vent: venting ? near : 0,
    wind: blow * (1 + S.gusts.loud * gust),
    windTone: mix(180, 900, blow) * (1 + S.gusts.high * gust),
    water,
    waterTone: mix(450, 1500, deep), // from afar only the deep part arrives
    frogs: frogs ? frogsOf(frogs) : 0,
    rain: pours,
    patter: pours / (1 + (away / S.rain.reach) ** 2),
  };
}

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

/** Thunder of lightning this many metres away: seconds until it is heard, how close it sounds, 0 to 1, and how loud. */
export function thunderOf(away: number): { delay: number; close: number; loud: number } {
  const { loud, far, speed, distances: [near, most] } = CFG.sound.thunder, close = 1 - smooth(near, most, away);
  return { delay: away / speed, close, loud: loud * mix(far, 1, close) };
}
