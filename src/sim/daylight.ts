import { DAYLIGHT, PEAK_GLOW } from '../data/light';
import { HIDE_FROM_RAIN } from '../data/smallLife';
import { smooth } from './math';

/** 1 by day, 0 at night. */
export function daylightAt(hour: number): number {
  const { dawn, dusk } = DAYLIGHT;
  return smooth(dawn[0], dawn[1], hour) * (1 - smooth(dusk[0], dusk[1], hour));
}

/** 1 in dry weather, 0 in rain that small animals hide from. */
export const dryness = (wet: number) => 1 - smooth(HIDE_FROM_RAIN[0], HIDE_FROM_RAIN[1], wet);
/** How far the small animals of the day are out, 0 to 1. Rain keeps them in. */
export const dayLife = (daylight: number, wet: number) => smooth(DAYLIGHT.dayLife[0], DAYLIGHT.dayLife[1], daylight) * dryness(wet);
/** The same for those of the night, which do not mind rain. */
export const nightLife = (daylight: number) => smooth(DAYLIGHT.nightLife[0], DAYLIGHT.nightLife[1], daylight);

/** Strength of the light on high tops around sunrise and sunset, 0 to 1. Clouds take it away. */
export function peakGlow(hour: number, dark: number): number {
  const { morning, evening, clouds } = PEAK_GLOW, [from, full, fading, over] = hour < 12 ? morning : evening;
  return smooth(from, full, hour) * (1 - smooth(fading, over, hour)) * Math.max(0, 1 - clouds * dark);
}
