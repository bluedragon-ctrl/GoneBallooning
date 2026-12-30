import type { Block } from '../data/blocks';
import { EMBERS, GLASS } from '../data/timber';
import { VILLAGE_DAY as DAY } from '../data/villages';
import { mix, smooth } from './math';
import { fixedChance } from './random';
import { outOf, type Built } from './villagePlan';
import type { Village } from './villages';

/*
 * What tells that people live in a village: when its fires burn and when its windows are lit. Follows from the village and
 * the hour alone, so nothing of it is saved. Drawn by smokeView.ts and villageLights.ts in src/render.
 */

type Range = readonly [from: number, to: number];
/** Hours between which something burns. */
type Times = readonly Range[];

/** A chimney in the world, and when there is a fire below it. */
export interface Hearth { x: number; y: number; z: number; times: Times; /** The one that never goes out. */ always: boolean }
/** A window, or the fire of the smith, in the axes of its house. */
export interface Lamp { block: Block; forge: boolean; times: Times }

/** How much of it burns at an hour, 0 to 1. ease = hours in which it comes and goes. */
function burning(times: Times, hour: number, ease: number): number {
  let most = 0;
  for (const [from, to] of times) for (let h = hour; h < 48; h += 24) if (h > from && h < to + ease) most = Math.max(most, smooth(from, from + ease, h) * (1 - smooth(to, to + ease, h)));
  return most;
}

/** A number of its own for a house and a purpose, always the same. */
export const own = (v: Village, n: number, what: number) => fixedChance(Math.round(v.x) * 31 + Math.round(v.z) + n * 7, what);
const within = (r: Range, k: number) => mix(r[0], r[1], k);
/** The house that stays up late. */
function lateOne(v: Village): number {
  const lived = v.plan.houses.flatMap((h, n) => (h.id !== 'bakehouse' && h.model.windows.some((b) => b.color === GLASS) ? [n] : []));
  return lived[Math.floor(own(v, 0, 1) * lived.length)];
}
const bedOf = (v: Village, n: number) => (n === lateOne(v) ? DAY.late : within(DAY.bed, own(v, n, 2)));
export const riseOf = (v: Village, n: number) => within(DAY.rise, own(v, n, 3));

export function hearths(v: Village): Hearth[] {
  const smoking = v.plan.houses.map((h, n) => ({ h, n })).filter(({ h }) => h.model.smoke.length), kept = smoking.find(({ h }) => h.id !== 'smithy' && h.id !== 'bakehouse');
  return smoking.flatMap((s) => s.h.model.smoke.map(([u, up, w]): Hearth => {
    const [x, z] = outOf(s.h, u, w);
    return { x: v.x + x, y: s.h.y + up, z: v.z + z, always: s === kept, times: fires(v, s.h, s.n) };
  }));
}

function fires(v: Village, h: Built, n: number): Times {
  if (h.id === 'smithy') return [DAY.smith];
  if (h.id === 'bakehouse') return [DAY.baker];
  const up = riseOf(v, n), noon = within(DAY.noon.from, own(v, n, 5)), all: Range[] = [[up, up + within(DAY.morning, own(v, n, 4))]];
  if (own(v, n, 8) < DAY.supper.share) all.push([within(DAY.supper.from, own(v, n, 6)), bedOf(v, n)]);
  if (own(v, n, 7) < DAY.noon.share) all.push([noon, noon + DAY.noon.long]);
  return all;
}

export const hearthAt = (h: Hearth, hour: number): number => (h.always ? 1 : burning(h.times, hour, DAY.fires));

/** The lamps of the n-th house. One goes out after the other, the first in the list last. */
export function lamps(v: Village, n: number): Lamp[] {
  const h = v.plan.houses[n], bed = bedOf(v, n), out: Lamp[] = [];
  for (const block of h.model.windows) {
    if (block.color === EMBERS) out.push({ block, forge: true, times: [DAY.smith] });
    if (block.color !== GLASS) continue;
    const i = out.length, first = !out.some((l) => !l.forge), k = 10 + i * 4;
    if (!first && own(v, n, k) > DAY.lamps) continue;
    const times: Range[] = [[within(DAY.dusk, own(v, n, k + 1)), first ? bed : bed - DAY.before * own(v, n, k + 2)]];
    if (first) times.push([h.id === 'bakehouse' ? DAY.baker[0] : riseOf(v, n), within(DAY.bright, own(v, n, k + 3))]);
    out.push({ block, forge: false, times });
  }
  return out;
}

export const lampAt = (l: Lamp, hour: number): number => burning(l.times, hour, DAY.lights);
