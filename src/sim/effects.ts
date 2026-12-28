import { CFG } from '../config';
import type { WindEffect } from '../data/windAndWeather';
import type { Balloon } from './flight';
import { smooth } from './math';
import type { Air } from './relief';
import { IN_RIVER } from './rivers';
import type { Simulation } from './simulation';
import type { Sun } from './sun';

/** Rising or sinking air counts from here, m/s. */
export const FELT = 0.25;
/** The ground calms the wind noticeably below this share. */
const CALMED = 0.75;
/** Trees slow the low wind noticeably below the first share, open land makes it faster above the second. */
const GROUND = [0.8, 1.1] as const;
/** And tops do from here on. */
const ON_TOP = 0.4;
/** The night or day wind has the say in a valley, or the breeze at a lake, from the first share on, and is told apart from that of the slopes from the second. */
const DAILY = 0.5, IN_VALLEY = 0.05;
const NO_SUN: Sun = { x: 1, z: 0, power: 0 };
/** The hour changes the speed of the wind noticeably from this part on. */
const HOUR = 0.1;
/** The air is called rough from here on. */
const BUMPY = 0.1;
const free: Air = { x: 0, y: 0, z: 0 }, bump: Air = { x: 0, y: 0, z: 0 }, shaped: Air = { x: 0, y: 0, z: 0 }, now: Air = { x: 0, y: 0, z: 0 };

/** What shapes the wind at a place right now, the same way windAt() puts it together. Never empty. */
export function windEffects(sim: Simulation, x: number, z: number, y: number): WindEffect[] {
  if (sim.rivers.at(x, z, y) > IN_RIVER) return ['river']; // it replaces all others
  const out: WindEffect[] = [];
  sim.wind.at(x, z, y, sim.time, sim.weather.wind, free);
  sim.relief.shape(Object.assign(shaped, free), x, z, y, NO_SUN);
  sim.addDaily(Object.assign(now, shaped), x, z, y);
  const before = Math.hypot(free.x, free.z), after = Math.hypot(shaped.x, shaped.z);
  const { daily } = sim, front = sim.gustFront.share(x, z, y - sim.relief.ground(x, z)) > DAILY, much = sim.relief.daily(x, z, y, daily, sim.weather.wind), breeze = sim.breeze(x, z, y), atLake = breeze > DAILY, inValley = much > DAILY, hour = sim.hourSpeed(x, z, y);
  if (front) out.push('gustFront'); // it takes the place of the others
  else if (atLake || inValley || Math.hypot(now.x - hour * shaped.x, now.z - hour * shaped.z) > Math.max(0.8, 0.2 * after)) {
    out.push(breeze > Math.max(IN_VALLEY, much) ? 'lakeBreeze' : (much > IN_VALLEY ? daily.valley : daily.slope) > 0 ? 'nightWind' : 'dayWind');
    if (inValley && sim.relief.pass(x, z, y) > DAILY) out.push('pass');
  } else if (Math.hypot(shaped.x - free.x, shaped.z - free.z) > Math.max(0.8, 0.2 * before))
    out.push(after > 1.15 * before ? 'pass' : after < 0.6 * before ? 'sheltered' : 'valley');
  const calm = sim.groundCalm(x, z, y);
  const share = sim.groundShare(x, z, y), slope = shaped.y * share, storm = sim.stormLift(x, z, y), rough = sim.roughness(x, z, y, now), warm = sim.sunLift(x, z, y) * share;
  const lifts: [WindEffect, number][] = [
    [slope > 0 ? 'slopeLift' : 'slopeSink', slope],
    ['sunLift', warm],
    ['wave', sim.waveLift(x, z, y)],
    [storm > 0 ? 'updraft' : 'downdraft', storm],
    ['gust', sim.roughAir.gust(x, z, y, shaped, slope + warm, sim.time)],
    ['rough', sim.roughAir.bump(x, z, y, sim.time, rough, bump).y],
  ];
  // weak ones can be felt together; then the one that does most is named
  const all = lifts.reduce((sum, [, v]) => sum + v, 0), most = Math.max(...lifts.map(([, v]) => v * Math.sign(all)));
  const together = Math.abs(all) > FELT && lifts.every(([, v]) => Math.abs(v) <= FELT);
  for (const [name, v] of lifts) if (Math.abs(v) > FELT || (name === 'rough' && rough > BUMPY) || (together && v * Math.sign(all) === most)) out.push(name);
  const over = sim.relief.overGround(x, z, y), usual = sim.relief.overHour(x, z, y, daily, sim.weather.wind);
  if (!front && !inValley && !atLake && calm >= CALMED && Math.abs(usual - 1) > HOUR) out.push(daily.valley < 0 ? 'dayAir' : usual < 1 ? 'slowNight' : 'fastNight');
  if (sim.relief.overTop(x, z, y) > ON_TOP) out.push('top');
  if (calm < CALMED) out.push('calm'); // close to the ground this matters more than what grows there
  else if (over < GROUND[0]) out.push('forest');
  else if (over > GROUND[1]) out.push('open');
  return out.length ? out : ['free'];
}

/** Rain or snow on the balloon is felt: it takes at least a third of what it can from the burner. */
export const isWet = (b: Balloon) => b.load >= CFG.flight.wetBalloon.takes / 3;

/** How strongly the land shapes the wind at a place, 0 to 1: rising and sinking air, mountain waves, storm updrafts, rough air and gusts in the mountains, valleys and passes, night and day wind, the breeze at lakes, a gust front, and windy tops. What grows on the ground and how fast the hour makes the wind do not count, or a whole forest or day would be full of it. 0 in the free wind, and in wind rivers, which have ribbons of their own. */
export function landEffect(sim: Simulation, x: number, z: number, y: number): number {
  if (sim.rivers.at(x, z, y) > 0) return 0;
  const { rise, turn, blows } = CFG.airPaths, top = sim.relief.overTop(x, z, y), left = sim.groundShare(x, z, y);
  sim.wind.at(x, z, y, sim.time, sim.weather.wind, free);
  sim.relief.shape(Object.assign(shaped, free), x, z, y, sim.sun);
  sim.addDaily(Object.assign(now, shaped), x, z, y);
  const hour = sim.hourSpeed(x, z, y), changed = Math.hypot(now.x - hour * free.x, now.z - hour * free.z) / (hour * Math.hypot(free.x, free.z) || 1);
  // the bumps of a storm are everywhere, so they alone do not count
  const lifts = shaped.y * left + sim.waveLift(x, z, y) + sim.stormLift(x, z, y) + sim.roughAir.gust(x, z, y, shaped, shaped.y * left, sim.time);
  const rough = sim.roughAir.land(x, z, y, now, sim.time, sim.weather.wind);
  // night and day wind and the breeze show also where they happen to blow like the free wind
  const daily = smooth(DAILY, 1, Math.max(sim.breeze(x, z, y), sim.relief.daily(x, z, y, sim.daily, sim.weather.wind)));
  const front = smooth(0.2, 0.8, sim.gustFront.share(x, z, y - sim.relief.ground(x, z)));
  return Math.max(
    front,
    smooth(rise[0], rise[1], Math.abs(lifts + sim.roughAir.bump(x, z, y, sim.time, rough, bump).y)),
    rough,
    Math.max(smooth(ON_TOP, 1, top), smooth(turn[0], turn[1], changed), daily) * smooth(blows[0], blows[1], Math.hypot(now.x, now.z) * left),
  );
}
