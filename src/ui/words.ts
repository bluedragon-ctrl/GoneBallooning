import { WEATHER } from '../data/windAndWeather';
import { mod, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';

const HEADINGS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
const two = (n: number) => String(n).padStart(2, '0');

/** The direction of the compass this way points. x is east, z is south. */
export const heading = (x: number, z: number) => HEADINGS[Math.round((mod(Math.atan2(z, x), TAU) / TAU) * 8) % 8];

/** The hour in steps of ten minutes, and the weather. */
export function skyWords(sim: Simulation): string {
  const { hour } = sim, kind = WEATHER[sim.weatherId], name = sim.snow > 0.5 ? kind.coldName ?? kind.name : kind.name;
  return `${two(Math.floor(hour))}:${two(Math.floor(((hour * 60) % 60) / 10) * 10)}, ${name}`;
}
