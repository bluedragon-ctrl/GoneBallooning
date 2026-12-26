import { mix } from '../sim/math';

/** World positions are plain numbers; what is drawn is moved close to zero, so it never jitters far from the start. */
export interface Origin {
  x: number;
  z: number;
}

/** What the looking glass shows: what lies this way is drawn as if it were `closer` times closer. */
export interface GlassSight {
  closer: number;
  /** The place it is aimed at, in the world. */
  x: number;
  z: number;
  /** Half the angle that it shows of the land, as a slope: metres to each side per metre along. */
  half: number;
}

/** How many times closer things look, 1 without the glass. What ends at a distance ends so many times farther away. */
export const closerIn = (f: Frame) => f.glass?.closer ?? 1;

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
  /** Only while the player looks through the looking glass. */
  glass?: GlassSight;
  /** Fewer moving details, by system setting. */
  calm: boolean;
}

/** Tells when something costly has to be worked out again: after some seconds, or once the balloon is this far from the last place, or the looking glass shows more. */
export class Refresh {
  private wait = 0;
  private x = NaN;
  private z = NaN;
  private closer = 1;

  constructor(private readonly seconds: number, private readonly metres: number) {}

  /** True starts the next wait. Always true the first time. */
  due(f: Frame): boolean {
    if ((this.wait -= f.dt) >= 0 && Math.hypot(f.x - this.x, f.z - this.z) < this.metres && closerIn(f) < 1.3 * this.closer) return false;
    this.closer = closerIn(f);
    this.wait = this.seconds;
    this.x = f.x;
    this.z = f.z;
    return true;
  }
}

/** Clouds and the ribbons of wind rivers are equally see-through. */
export const airOpacity = (daylight: number) => mix(0.28, 0.36, daylight);
