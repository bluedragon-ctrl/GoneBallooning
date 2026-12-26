import type { WindEffect } from '../data/windAndWeather';
import type { Air } from './relief';
import type { Simulation } from './simulation';
import type { Sun } from './sun';

/** Rising or sinking air counts from here, m/s. */
const FELT = 0.25;
/** A river counts as the wind around the balloon from this hold on. */
const IN_RIVER = 0.3;
/** The ground calms the wind noticeably below this share. */
const CALMED = 0.75;
const NO_SUN: Sun = { x: 1, z: 0, power: 0 };
const free: Air = { x: 0, y: 0, z: 0 }, shaped: Air = { x: 0, y: 0, z: 0 };

/** What shapes the wind at a place right now, the same way windAt() puts it together. Never empty. */
export function windEffects(sim: Simulation, x: number, z: number, y: number): WindEffect[] {
  if (sim.rivers.at(x, z, y) > IN_RIVER) return ['river']; // it replaces all others
  const out: WindEffect[] = [];
  sim.wind.at(x, z, y, sim.time, sim.weather.wind, free);
  sim.relief.shape(Object.assign(shaped, free), x, z, y, NO_SUN);
  const before = Math.hypot(free.x, free.z), after = Math.hypot(shaped.x, shaped.z);
  if (Math.hypot(shaped.x - free.x, shaped.z - free.z) > Math.max(0.8, 0.2 * before))
    out.push(after > 1.15 * before ? 'pass' : after < 0.6 * before ? 'sheltered' : 'valley');
  const calm = sim.groundCalm(x, z, y);
  if (shaped.y * calm > FELT) out.push('slopeLift');
  if (shaped.y * calm < -FELT) out.push('slopeSink');
  if (sim.sunLift(x, z, y) * calm > FELT) out.push('sunLift');
  if (calm < CALMED) out.push('calm');
  return out.length ? out : ['free'];
}
