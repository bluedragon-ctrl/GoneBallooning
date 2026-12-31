import { TAU } from '../sim/math';

/**
 * A piece of a landmark: an upright prism that may narrow and lean. Drawn by render/landmarkModels.ts and solid for the
 * balloon in sim/obstacles.ts, so both always agree. Lengths in metres; y counts from the landmark's foot.
 */
export interface Block {
  x: number;
  z: number;
  y: number;
  top: number;
  /** Half its length along x and z at the foot. For round ones the first is the radius. */
  half: readonly [number, number];
  color: string;
  /** Size of the top compared with the foot, along x and z. */
  taper?: readonly [number, number];
  /** How far the top is moved sideways from the foot. */
  lean?: readonly [number, number];
  turn?: number;
  /** Number of sides of a round one; left out for a box. */
  sides?: number;
  /** How uneven its corners are drawn, as a share of its size. */
  rough?: number;
  /** Colours of layers one above another, instead of one colour. */
  bands?: readonly string[];
  /** Too thin or light to stop the balloon. */
  thin?: boolean;
  /** Stops the balloon but is not drawn: it stands for logs, or for what turns. */
  hidden?: boolean;
}

/** A cloud of leaves: slows the balloon but lets it through. */
export interface Crown {
  x: number;
  y: number;
  z: number;
  /** Radius sideways and up. */
  wide: number;
  tall: number;
  color: string;
}

/** A round trunk that may lie along the ground, which a block cannot. Only drawn: blocks hidden inside it stop the balloon. */
export interface Log { path: readonly Knot[]; sides: number; color: string }

/** Feet reach this far down, so that no gap shows on a slope. */
export const DEEP = -9;
export type Extra = Partial<Block>;
export const thin: Extra = { thin: true };
export type Knot = readonly [x: number, y: number, z: number, radius: number];

export const round = (x: number, z: number, y: number, top: number, r: number, upper: number, sides: number, color: string, more: Extra = {}): Block =>
  ({ x, z, y, top, half: [r, r], taper: [upper / r, upper / r], sides, color, ...more });
export const box = (x: number, z: number, y: number, top: number, hx: number, hz: number, color: string, more: Extra = {}): Block =>
  ({ x, z, y, top, half: [hx, hz], color, ...more });
/** Round pieces through knots, each higher than the one before. */
export const limb = (knots: readonly Knot[], sides: number, color: string, more: Extra = {}): Block[] =>
  knots.slice(1).map((b, i) => {
    const a = knots[i];
    return round(a[0], a[2], a[1], b[1], a[3], b[3], sides, color, { lean: [b[0] - a[0], b[2] - a[2]], ...more });
  });
export const ring = <T>(n: number, make: (a: number, i: number) => T): T[] => Array.from({ length: n }, (_, i) => make((i / n) * TAU, i));
/** Always the same number from 0 to 1 for the same i, for pieces that differ a little. */
export const hash = (i: number) => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };
export const cos = Math.cos, sin = Math.sin;
