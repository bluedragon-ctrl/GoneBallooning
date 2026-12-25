import { mix } from '../sim/math';

/** World positions are plain numbers; what is drawn is moved close to zero, so it never jitters far from the start. */
export interface Origin {
  x: number;
  z: number;
}

/** What every drawing module needs to know about the current frame. */
export interface Frame {
  /** Seconds since the last frame, and since the page opened. For looks only. */
  dt: number;
  t: number;
  /** Game seconds that passed in this frame. */
  gameDt: number;
  /** How far between the last two simulation steps this frame lies, 0 to 1. */
  alpha: number;
  /** Drawn position of the balloon in the world. */
  x: number;
  y: number;
  z: number;
  /** How far the balloon moved since the last frame. */
  dx: number;
  dz: number;
  origin: Origin;
  /** 1 by day, 0 by night. */
  daylight: number;
  /** How far the land is drawn, CFG.world.view or less: the player's choice. */
  reach: number;
  /** Fewer moving details, by system setting. */
  calm: boolean;
}

/** Clouds and the ribbons of wind rivers are equally see-through. */
export const airOpacity = (daylight: number) => mix(0.28, 0.36, daylight);
