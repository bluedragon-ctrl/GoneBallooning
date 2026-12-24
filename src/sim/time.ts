import { CFG } from '../config';

/** Game time is one number: seconds since the world began. Hour and day follow from it. */
export const DAY_SECONDS = CFG.time.dayMinutes * 60;
const hours = (time: number) => CFG.time.startHour + (time / DAY_SECONDS) * 24;
export const hourAt = (time: number) => hours(time) % 24;
/** 0 on the first day. */
export const dayAt = (time: number) => Math.floor(hours(time) / 24);
/** The next moment the clock shows this hour. */
export const nextTimeAt = (time: number, hour: number) => time + ((((hour - hourAt(time)) % 24) + 24) % 24) * (DAY_SECONDS / 24);
