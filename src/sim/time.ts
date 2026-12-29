import { CFG } from '../config';

/** Game time is one number: seconds since the world began. Hour and day follow from it. */
export const DAY_SECONDS = CFG.time.dayMinutes * 60;
const hours = (time: number) => CFG.time.startHour + (time / DAY_SECONDS) * 24;
export const hourAt = (time: number) => hours(time) % 24;
/** 0 on the first day. */
export const dayAt = (time: number) => Math.floor(hours(time) / 24);
/** The next moment the clock shows this hour. */
export const nextTimeAt = (time: number, hour: number) => time + ((((hour - hourAt(time)) % 24) + 24) % 24) * (DAY_SECONDS / 24);

/** While the clock runs faster than this many times real time, lightning and thunder would follow each other much too fast. */
const HURRY = 2.5;

/** Tells whether the clock has run at its normal pace for a while, not skipped or sped up. */
export class SteadyClock {
  private last = NaN;
  private steady = 0;

  /** Call once per frame. dt = real seconds since the last. */
  update(time: number, dt: number): boolean {
    const passed = time - this.last;
    this.last = time;
    this.steady = passed >= 0 && passed <= HURRY * Math.max(dt, 1 / 60) + 1 / 30 ? this.steady + dt : 0;
    return this.steady >= 2; // also so that no flash is met halfway
  }
}
