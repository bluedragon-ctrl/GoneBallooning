import { CFG } from '../config';
import { SUNRISE, SUNSET } from '../data/light';
import { mod, smooth } from './math';

/** How far south the sun and the moon stand, next to a way of 1 from east to west. x points east, z south. */
export const SOUTH = 0.5;

/** Where the sun, or at night the moon, is on its way across the sky: along runs from 0 (rising) to 1 (setting). */
export function skyPath(hour: number): { up: boolean; along: number } {
  const day = SUNSET - SUNRISE, up = hour > SUNRISE && hour < SUNSET;
  return { up, along: up ? (hour - SUNRISE) / day : mod(hour - SUNSET, 24) / (24 - day) };
}

/** The way to the sun, or at night the moon, 1 long. */
export function skyWay(hour: number, out: { x: number; y: number; z: number }) {
  const a = skyPath(hour).along * Math.PI, x = Math.cos(a), y = Math.sin(a) * 0.85, l = Math.hypot(x, y, SOUTH);
  return Object.assign(out, { x: x / l, y: y / l, z: SOUTH / l });
}

/** The sun as the ground feels it. */
export interface Sun {
  /** Level direction towards the sun, length 1. */
  x: number;
  z: number;
  /** How strongly sunny ground heats the air, 0 to 1. */
  power: number;
}

/** The ground warms slowly: little lift in the morning, most in the early afternoon, none from sunset to sunrise. dark = sunlight lost to clouds. */
export function sunAt(hour: number, dark: number, out: Sun): Sun {
  const { up, along } = skyPath(hour), { from, full, fading, over, clouds } = CFG.sunLift, x = Math.cos(along * Math.PI), l = Math.hypot(x, SOUTH);
  out.x = x / l;
  out.z = SOUTH / l;
  out.power = up ? smooth(from, full, hour) * (1 - smooth(fading, over, hour)) * Math.max(0, 1 - clouds * dark) : 0;
  return out;
}
