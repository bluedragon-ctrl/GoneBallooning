import { WEATHER, type WeatherState } from '../data/weather';
import { normalizeSeed } from './random';
import type { Simulation } from './simulation';

/**
 * Raise this whenever a change to noise, streams, land(), biomes, sites or plants
 * makes the same seed give a different world.
 */
export const GENERATOR_VERSION = 1;
export const SAVE_FORMAT = 1;

export interface SaveData {
  format: number;
  generator: number;
  seed: string;
  time: number;
  weather: WeatherState;
  balloon: { x: number; y: number; z: number; vx: number; vy: number; vz: number; heat: number; distance: number; hovering: boolean };
}

export function toSave(sim: Simulation): SaveData {
  const { x, y, z, vx, vy, vz, heat, distance, hovering } = sim.balloon;
  return {
    format: SAVE_FORMAT, generator: GENERATOR_VERSION, seed: sim.seed, time: sim.time, weather: { ...sim.weather },
    balloon: { x, y, z, vx, vy, vz, heat, distance, hovering },
  };
}

/** Far beyond any real flight. Larger numbers would keep the land and weather loops busy forever. */
const LIMIT = 1e9;
const numbers = (o: unknown, keys: readonly string[]) =>
  typeof o === 'object' && o !== null && keys.every((k) => Math.abs(Number.isFinite((o as Record<string, unknown>)[k]) ? (o as Record<string, number>)[k] : Infinity) <= LIMIT);

/** Returns null for anything that is not a complete save of this format. The caller compares the generator version. */
export function parseSave(text: string): SaveData | null {
  let d: SaveData;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!numbers(d, ['format', 'generator', 'time']) || d.format !== SAVE_FORMAT || d.time < 0) return null;
  if (typeof d.seed !== 'string' || !(d.seed = normalizeSeed(d.seed))) return null;
  if (!numbers(d.balloon, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'heat', 'distance']) || typeof d.balloon.hovering !== 'boolean') return null;
  if (!numbers(d.weather, Object.keys(WEATHER.clear).filter((k) => typeof WEATHER.clear[k as keyof WeatherState] === 'number'))) return null;
  return d;
}
