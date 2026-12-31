import { BURNER_NOISE as N } from '../data/balloon';
import type { Balloon } from './flight';
import { mix } from './math';
import type { Rng } from './random';

/** Tells when a blast of the burner begins that is worth a glance. Those who have just heard one do not look again. Not saved. */
export class BurnerNoise {
  private quiet: number = N.rest;

  /** True in the step in which such a blast begins. */
  step(power: number, dt: number): boolean {
    if (power < N.loud) {
      this.quiet += dt;
      return false;
    }
    const heard = this.quiet >= N.rest;
    this.quiet = 0;
    return heard;
  }
}

/** Whether a blast at the balloon is noticed at a place on the ground at height y. */
export const hears = (b: Balloon, x: number, y: number, z: number, far: number = N.far) => Math.hypot(b.x - x, b.z - z) < far && b.y - y < N.below;
/** Seconds until one has noticed, and how long it looks. */
export const noticing = (r: Rng) => mix(N.delay[0], N.delay[1], r());
export const looking = (r: Rng) => mix(N.looks[0], N.looks[1], r());
