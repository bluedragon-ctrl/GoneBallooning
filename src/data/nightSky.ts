/**
 * Everything to see in the night sky: which sights there are, how rare, and how they move. A fantasy sky, by the user's wish,
 * but without creatures and without lines between stars.
 *
 * Where the formulas and the drawing are:
 *   sim/nightSky.ts          which sights a world has, where they stand, comets, phases of the moon, shooting stars and the nights with many
 *   sim/sun.ts               the way of the moon
 *   render/nightSky/         view.ts draws it all; paint.ts stars and facets; sights.ts nebulas, black hole, galaxies, figures, comet, river; globes.ts planets and moon
 *   render/glass.ts          takes hold of the moon, planets and comets, and follows the turning sky
 * Angles are in degrees.
 */
export const NIGHT_SKY = {
  /** The sky turns around a point this far from straight up, in the north. So sights sink and rise again, but stay upright. */
  tilt: 25,
  /** Days for one turn. Each night shows a somewhat different part. */
  turnDays: 12,
  /** Sights stand this far from that point: never overhead, where the envelope hides them from the basket. */
  away: [48, 84],
  /** Stars seen by the bare eye, and those only seen in the glass. */
  stars: { bare: 1900, faint: 3300, river: 60000 },
  /** The pole of the river of stars stands this far from the point the sky turns around. */
  river: [40, 58],
  /** No other bright star stands so close to a figure. */
  quiet: 13,
  moon: {
    /** Seen this wide. */
    wide: 3.4,
    /** Nights from one thin crescent to the next. */
    cycle: 12,
  },
  comet: {
    /** Nights from one to the next, at least and at most. */
    every: [10, 15],
    /** Nights in which it grows and fades. Most are there for three nights, so about one night in four has one. Great ones are rarer, larger and stay longer. */
    grows: 2,
    fades: 2,
    great: { odds: 0.12, longer: 1.6, larger: 1.5 },
    height: [16, 26],
    /** How far it moves along the horizon in a day. */
    drift: 6,
  },
  /** Every so many seconds of the game there may be a shooting star. */
  shooting: { slot: 25, odds: 0.35, seconds: [0.7, 1.5], length: [12, 26] },
  /**
   * One night in every so many has a great many, which all fly away from one place among the stars. height: where that place stands
   * at midnight. from: how far from it they begin.
   */
  shower: { every: 8, slot: 2, odds: 0.85, seconds: [0.6, 1.3], length: [9, 22], height: [32, 46], from: [6, 60] },
  /** At dusk, planets, the moon, comets and bright stars show first. Small stars, then nebulas, galaxies and the river of stars wait for a darker sky: higher is later. */
  waits: { small: 1, clouds: 2 },
} as const;

export type SightKind = 'nebula' | 'galaxy' | 'figure' | 'hole';
export interface Sight {
  name: string;
  kind: SightKind;
  /** Half its width. */
  wide: number;
  /** It leans by up to so much, drawn from the seed. */
  lean: number;
  /** How many times closer it is best seen. */
  zoom: number;
}
/** Each world has at least one nebula, galaxy and figure, and each other sight with the odds of its kind. The black hole is rare (decided by the user). */
export const SIGHT_ODDS: Record<SightKind, number> = { nebula: 0.6, galaxy: 0.6, figure: 0.6, hole: 0.2 };
export const SIGHTS = {
  rose: { name: 'Rose nebula', kind: 'nebula', wide: 6, lean: 180, zoom: 4 },
  hole: { name: 'Black hole', kind: 'hole', wide: 8, lean: 28, zoom: 4 },
  eye: { name: 'The eye', kind: 'nebula', wide: 4, lean: 180, zoom: 7 },
  pinwheel: { name: 'Pinwheel galaxy', kind: 'galaxy', wide: 4, lean: 180, zoom: 6 },
  spindle: { name: 'Spindle galaxy', kind: 'galaxy', wide: 4, lean: 180, zoom: 7 },
  dancers: { name: 'Two dancers', kind: 'galaxy', wide: 4, lean: 180, zoom: 7 },
  balloon: { name: 'The Balloon', kind: 'figure', wide: 9, lean: 8, zoom: 2 },
  stag: { name: 'The Stag', kind: 'figure', wide: 10, lean: 8, zoom: 2 },
  fish: { name: 'The Fish', kind: 'figure', wide: 9, lean: 25, zoom: 2 },
} as const satisfies Record<string, Sight>;
export type SightId = keyof typeof SIGHTS;

export interface Planet {
  name: string;
  /** Its colour as a point, and as a disc before the glass shows its surface. */
  color: string;
  /** Its disc is this wide at the glass's most, degrees; the opening of the glass then shows 6, and a disc fills no more than a quarter of it (decided by the user). On a tall screen the opening shows less, and all planets are drawn smaller by as much. */
  wide: number;
  odds: number;
  /** Degrees from the point the sky turns around: planets keep their own distances, so they never meet. */
  away: number;
  /** Degrees a day among the stars. */
  pace: number;
}
export const PLANETS = {
  ringed: { name: 'Ringed giant', color: '#ffdf9e', wide: 1, odds: 0.85, away: 60, pace: 1.5 },
  striped: { name: 'Striped planet', color: '#7cc0ff', wide: 1.5, odds: 0.8, away: 66, pace: 2.5 },
  red: { name: 'Red planet', color: '#ff8a62', wide: 1.2, odds: 0.8, away: 72, pace: 8 },
  living: { name: 'Living planet', color: '#8fe8c4', wide: 1.3, odds: 0.7, away: 77, pace: 5 },
  broken: { name: 'Broken planet', color: '#c9a4f0', wide: 1.3, odds: 0.2, away: 54, pace: 1 },
} as const satisfies Record<string, Planet>;
export type PlanetId = keyof typeof PLANETS;

/**
 * How many times closer the glass must show a planet: until then a point, then a plain disc that grows faster than all else,
 * and its surface, rings and moons only near the most the glass can do, CFG.glass.zoom.most (decided by the user).
 */
export const PLANET_SHOWS = { disc: [3, 3.8], grows: [3, 8], surface: [6.6, 7.8], parts: [6.4, 7.6], small: 0.3 } as const;
