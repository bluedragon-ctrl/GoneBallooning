import { CFG } from '../config';
import { mix, smooth } from './math';

/** Night and day wind as the hour makes them, under a clear sky. */
export interface DailyWind {
  /** Wind along valleys: 1 = the full night wind down the valley, -1 = the full day wind up it. Between them, this is the share of it next to the usual wind of the valley. */
  valley: number;
  /** The same on slopes, which turn earlier. */
  slope: number;
  /** 0 at night, 1 by day: the warm air of the day reaches higher. */
  day: number;
}

const flow = (hour: number): number => {
  const { begins, full, fading, over } = CFG.dailyWind.night, { day } = CFG.dailyWind, h = (hour + 24) % 24;
  const night = h > 12 ? smooth(begins, full, h) : 1 - smooth(fading, over, h);
  return night - smooth(day.begins, day.full, h) * (1 - smooth(day.fading, day.over, h));
};

export function dailyWindAt(hour: number, out: DailyWind): DailyWind {
  const { night, day, slopes } = CFG.dailyWind;
  out.valley = flow(hour);
  out.slope = flow(hour + slopes.earlier);
  out.day = smooth(night.over, day.full, hour) * (1 - smooth(day.fading, night.begins, hour));
  return out;
}

/** How many times as fast the level wind blows outside valleys this many metres above the ground, under a clear sky. gust = -1 to 1. */
export function flatSpeed(above: number, now: Readonly<DailyWind>, gust: number): number {
  const { day, night } = CFG.dailyWind.flat, n = night.high, d = day.high;
  if (now.valley > 0) return mix(1, above < n[1] ? mix(night.slow, night.fast, smooth(n[0], n[1], above)) : mix(night.fast, 1, smooth(n[2], n[3], above)), now.valley);
  return 1 - now.valley * (day.fast - 1 + day.gusts * gust) * smooth(d[0], d[1], above) * (1 - smooth(d[2], d[3], above));
}

/** What the weather leaves of it, 0 to 1. strength = the weather's wind factor, which changes slowly, so this does as well. */
export const dailyShare = (strength: number): number => 1 - smooth(CFG.dailyWind.weather[0], CFG.dailyWind.weather[1], strength);
