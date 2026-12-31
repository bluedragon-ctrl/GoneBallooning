import { SCALE } from './scale';

/** Size of the balloon, for drawing and for touching things. Heights count from the bottom of the basket, in metres. */
export const BASKET = { radius: 0.85, top: 1.3 } as const;

/** The envelope as the balloon's surroundings feel it: it begins at low, is widest at middle and ends at crown. */
export const ENVELOPE = { low: 2.9, middle: 10, wide: 4.5, crown: SCALE.balloon } as const;

/** Outline of the envelope as it is drawn: radius, and height above ENVELOPE.low. A test keeps it close to the one above. */
export const PROFILE = [[0.75, 0], [1.6, 1.2], [3, 3.1], [4.15, 5.3], [4.5, 7.2], [4.05, 9.1], [2.7, 10.6], [1.1, 11.35], [0, 11.5]] as const;

/**
 * How rain, snow and frost show on the balloon, only drawn; src/render/balloonCoat.ts says how each grows. Pairs are the
 * amounts, 0 to 1, at which something begins and is complete. Heights are shares of the envelope's height.
 */
export const COAT = {
  /** Seconds in which all snow on the balloon turns into water over green land, and back. */
  turns: 40,
  wet: {
    /** Brightness left of wet cloth, and once more where water runs down. */
    dark: 0.73, runs: 0.86,
    /** Light of the sky on wet cloth, at a flat angle and from above. */
    sheen: 0.4, gleam: 0.22,
    drops: { from: 0.3, count: 26, speed: 0.9 },
  },
  snow: {
    /** Flakes spread and close to a cap, */
    dust: [0, 0.55],
    /** which then grows thick. */
    thick: [0.45, 1],
    /** Lower edge of the cap, and its thickness in metres. */
    edge: 0.74, depth: 0.32,
  },
  frost: { bloom: [0, 0.4], feathers: [0.35, 0.9], icicles: [0.6, 1] },
} as const;

/**
 * Knocks take points from the balloon, which has 100, and a repair on the landing screen gives them back. They change
 * nothing but how it looks (decided by the user). The rules are in src/sim/damage.ts, the drawing in src/render/damageView.ts.
 */
export const DAMAGE = {
  points: 100,
  /** A hit costs hard * (speed - free) squared, speeds in m/s, but never more than most. */
  free: 2.5,
  hard: 1.5,
  most: 40,
  /** Share of that on water, and the most a trunk takes. */
  water: 0.5,
  trunk: 5,
  /** Points for each metre dragged deep through branches; less where they only brush. */
  branches: 0.5,
  /** Points mended in an hour. */
  mended: 10,
  /** Below so many points the balloon looks scuffed, then torn, then tattered. Within the first two one mark follows another. */
  scuffed: 80,
  torn: 45,
  tattered: 10,
} as const;

/**
 * A strong blast of the burner is heard on the ground: animals raise their heads, people look up, a dog barks, and jays and
 * owls move on. Only a glance: nobody flees from it. The rules are in src/sim/burnerNoise.ts.
 */
export const BURNER_NOISE = {
  /** Burner power from which on it is a blast, 0 to 1. */
  loud: 0.8,
  /** Seconds without one until the next is noticed again. */
  rest: 25,
  /** How far off it is noticed, metres along the ground and in height; trees = by birds in trees, along the ground. */
  far: 130, below: 80, trees: 75,
  /** Seconds until each one has noticed, and how long animals and people look. */
  delay: [0.2, 1.6], looks: [2.5, 6],
} as const;
