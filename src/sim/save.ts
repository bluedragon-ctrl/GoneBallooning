import { DAMAGE } from '../data/balloon';
import { WEATHER, type WeatherState } from '../data/windAndWeather';
import { levelLever } from './flight';
import { clamp } from './math';
import { normalizeSeed } from './random';
import type { Simulation } from './simulation';
import { newTrip, type Trip } from './trip';

/**
 * Raise this whenever a change to noise, streams, land(), biomes, sites or plants
 * makes the same seed give a different world.
 */
export const GENERATOR_VERSION = 14;
/** 1: first format. 2: adds the burner lever. 3: adds the anchor. 4: adds the flight so far, for the records. 5: adds the damage of the balloon. */
export const SAVE_FORMAT = 5;

export interface SaveData {
  format: number;
  generator: number;
  seed: string;
  time: number;
  weather: WeatherState;
  balloon: { x: number; y: number; z: number; vx: number; vy: number; vz: number; heat: number; lever: number; distance: number; hovering: boolean; anchored: boolean; points: number };
  trip: Trip;
}

export function toSave(sim: Simulation): SaveData {
  const { x, y, z, vx, vy, vz, heat, lever, distance, hovering, anchored, points } = sim.balloon;
  return {
    format: SAVE_FORMAT, generator: GENERATOR_VERSION, seed: sim.seed, time: sim.time, weather: { ...sim.weather },
    balloon: { x, y, z, vx, vy, vz, heat, lever, distance, hovering, anchored, points },
    trip: { ...sim.trip },
  };
}

/** Far beyond any real flight. Larger numbers would keep the land and weather loops busy forever. */
const LIMIT = 1e9;
const numbers = (o: unknown, keys: readonly string[]) =>
  typeof o === 'object' && o !== null && keys.every((k) => Math.abs(Number.isFinite((o as Record<string, unknown>)[k]) ? (o as Record<string, number>)[k] : Infinity) <= LIMIT);

/** Returns null for anything that is not a complete save. Older formats are brought up to date. The caller compares the generator version. */
export function parseSave(text: string): SaveData | null {
  let d: SaveData;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!numbers(d, ['format', 'generator', 'time']) || ![1, 2, 3, 4, SAVE_FORMAT].includes(d.format) || d.time < 0) return null;
  if (typeof d.seed !== 'string' || !(d.seed = normalizeSeed(d.seed))) return null;
  if (!numbers(d.balloon, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'heat', 'distance']) || typeof d.balloon.hovering !== 'boolean') return null;
  if (d.format === 1) d.balloon.lever = levelLever(d.balloon.y);
  if (d.format < 3) d.balloon.anchored = false;
  if (d.format < 4) d.trip = newTrip();
  if (d.format < 5) d.balloon.points = DAMAGE.points;
  d.format = SAVE_FORMAT;
  if (!numbers(d.trip, ['wait', 'seconds', 'metres', 'ride', 'bestRide', 'oldFlight', 'oldRide']) || typeof d.trip.flying !== 'boolean' || typeof d.trip.moved !== 'boolean') return null;
  if (typeof d.balloon.anchored !== 'boolean') return null;
  if (!numbers(d.balloon, ['lever', 'points'])) return null;
  d.balloon.lever = clamp(d.balloon.lever, 0, 1);
  d.balloon.points = clamp(d.balloon.points, 0, DAMAGE.points);
  if (!numbers(d.weather, Object.keys(WEATHER.clear).filter((k) => typeof WEATHER.clear[k as keyof WeatherState] === 'number'))) return null;
  return d;
}
