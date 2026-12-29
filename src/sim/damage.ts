import { CFG } from '../config';
import { DAMAGE } from '../data/balloon';
import type { Balloon } from './flight';
import { clamp } from './math';
import { DAY_SECONDS } from './time';

/** Points that a hit this fast takes, m/s. */
export const hitCost = (speed: number) => Math.min(DAMAGE.most, DAMAGE.hard * Math.max(0, speed - DAMAGE.free) ** 2);

export const hurt = (b: Balloon, points: number) => { b.points = clamp(b.points - points, 0, DAMAGE.points); };

/** Branches scratch by the way through them, so a balloon that hangs still in a tree takes nothing. */
export const scratch = (b: Balloon, metres: number) => hurt(b, DAMAGE.branches * Math.min(1, b.branches / CFG.landing.branches) * metres);

/** Seconds of the world that a full repair takes. */
export const repairSeconds = (b: Balloon) => ((DAMAGE.points - b.points) / DAMAGE.mended) * (DAY_SECONDS / 24);

/** Repairs for so many seconds of the world. */
export function mend(b: Balloon, seconds: number): void {
  hurt(b, (-seconds * DAMAGE.mended) / (DAY_SECONDS / 24));
  if (b.points > DAMAGE.points - 1e-6) b.points = DAMAGE.points; // rounding must not leave a trace
}
