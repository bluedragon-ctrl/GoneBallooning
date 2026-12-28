import { RECORDS } from '../data/records';
import type { Balloon } from './flight';

/** The flight that goes on, or after a landing the last one. Part of the save, so that a flight can last over several visits. */
export interface Trip {
  /** From take-off until the balloon comes to rest. */
  flying: boolean;
  /** Seconds towards the next take-off or landing. */
  wait: number;
  seconds: number;
  metres: number;
  /** Metres on the wind river the balloon is in, and the longest such ride of this flight. */
  ride: number;
  bestRide: number;
  /** The records when this flight began, 0 where there were none. Below 0 they are not noted yet. */
  oldFlight: number;
  oldRide: number;
  /** The debug panel has moved the balloon, so its place tells nothing about how far it flew. */
  moved: boolean;
}

export const newTrip = (moved = false): Trip => ({ flying: false, wait: 0, seconds: 0, metres: 0, ride: 0, bestRide: 0, oldFlight: -1, oldRide: -1, moved });

/** Follows the balloon for one step. Brushing the ground or a lake does not end a flight. */
export function stepTrip(t: Trip, b: Balloon, inRiver: boolean, dt: number): void {
  const touching = b.landed || b.floating || b.anchored, speed = Math.hypot(b.vx, b.vz);
  if (!t.flying) {
    t.wait = touching || b.hovering ? 0 : t.wait + dt;
    if (t.wait >= RECORDS.takeOff) Object.assign(t, newTrip(t.moved), { flying: true, seconds: t.wait });
    return;
  }
  t.seconds += dt;
  t.metres += speed * dt;
  t.ride = inRiver && !touching ? t.ride + speed * dt : 0;
  t.bestRide = Math.max(t.bestRide, t.ride);
  t.wait = b.floating || (b.landed && speed < RECORDS.still) ? t.wait + dt : 0;
  if (b.anchored || t.wait >= (b.floating ? RECORDS.afloat : RECORDS.rest)) endTrip(t);
}

export function endTrip(t: Trip): void {
  t.flying = false;
  t.wait = t.ride = 0;
}
