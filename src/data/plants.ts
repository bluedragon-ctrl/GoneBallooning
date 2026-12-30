import type { SCALE } from './scale';

/**
 * Everything about each kind of plant and rock except its model, in one place. What grows where is in biomes.ts, the models
 * are in src/render/plants/. A new kind starts with an entry here; its name then has to have a model too.
 *
 * Used by src/sim/obstacles.ts (shape, rock), src/sim/plants.ts (room, rock), src/render/planting.ts (shadow, sinks, floats)
 * and src/render/chunks.ts (flex).
 */

/** Outline of a solid plant at size 1, as its model is drawn. Branches slow the balloon, trunks and rocks stop it. */
export interface PlantShape {
  top: number;
  /** Widest radius of the branches (or of the rock), and the height at which they begin. */
  wide: number;
  from: number;
  /** Radius of the trunk; 0 for none. */
  trunk: number;
  /** Branches narrow evenly to a point; otherwise they are round. */
  pointed?: boolean;
  /** How far the middle of the branches lies from the trunk, towards +x of the model. */
  off?: number;
}

interface PlantFacts {
  /** Null for what the balloon passes through. */
  shape: PlantShape | null;
  /** The sizes in scale.ts it has to keep to. Null for what is no tree, or a dead or crooked one. */
  tall: keyof Pick<typeof SCALE, 'trees' | 'north' | 'forest' | 'elder' | 'oak'> | null;
  /** How far it gives way to the wind: stiff trees 0.005, thin ones 0.013, grass 0.045. 0 stands still. */
  flex: number;
  /** Small plants are too low or too many for shadows of their own. */
  shadow: boolean;
  /** Solid all through: the balloon can stand on it, and no rule for trees applies. */
  rock?: boolean;
  /** No other tree stands this close to one of these, metres. */
  room?: number;
  /** How deep its foot is in the ground, metres. */
  sinks: number;
  /** Lies on the water at this height instead. */
  floats?: number;
}

type More = Partial<PlantFacts>;
const tree = (tall: PlantFacts['tall'], flex: number, shape: PlantShape, more: More = {}): PlantFacts => ({ shape, tall, flex, shadow: true, sinks: 0.15, ...more });
const rock = (top: number, wide: number): PlantFacts => ({ shape: { top, wide, from: 0, trunk: 0 }, tall: null, flex: 0, shadow: true, rock: true, sinks: 0 });
/** Grass, flowers and low bushes. */
const low = (flex: number, more: More = {}): PlantFacts => ({ shape: null, tall: null, flex, shadow: false, sinks: 0.15, ...more });

const ALL = {
  // the open land, and what grows in several biomes
  pine: tree('trees', 0.011, { top: 6.95, wide: 2.1, from: 1.25, trunk: 0.3, pointed: true }),
  snowpine: tree('trees', 0.011, { top: 6.95, wide: 2.1, from: 1.25, trunk: 0.3, pointed: true }),
  oak: tree('oak', 0.004, { top: 16.9, wide: 8.6, from: 7.6, trunk: 1.7 }, { room: 13 }),
  birch: tree('trees', 0.013, { top: 9.7, wide: 1.7, from: 4.4, trunk: 0.28 }),
  leafy: tree('trees', 0.013, { top: 5.9, wide: 1.9, from: 2, trunk: 0.25 }),
  dead: tree(null, 0, { top: 4.6, wide: 1, from: 1.8, trunk: 0.2 }),
  shrub: tree(null, 0.018, { top: 1.15, wide: 1, from: 0, trunk: 0 }),
  rock: rock(0.95, 1.25),
  reed: low(0.03),
  tuft: low(0.045),
  bloom: low(0.045),

  // the Wild wood
  beech: tree('forest', 0.005, { top: 18.4, wide: 6.6, from: 7.6, trunk: 0.75 }),
  copper: tree('forest', 0.005, { top: 18.4, wide: 6.6, from: 7.6, trunk: 0.75 }),
  lime: tree('forest', 0.007, { top: 15.8, wide: 3.9, from: 4.3, trunk: 0.5 }),
  cherry: tree('forest', 0.011, { top: 9.4, wide: 3.8, from: 3.9, trunk: 0.32 }),
  elder: tree('elder', 0.0025, { top: 32.6, wide: 11.6, from: 16, trunk: 2.4 }, { room: 9 }),
  fallen: low(0, { shadow: true }),
  fern: low(0.03),
  foxglove: low(0.04),
  lily: low(0, { floats: 0.04 }),

  // the Marshes
  willow: tree('trees', 0.012, { top: 10.1, wide: 4.4, from: 3.9, trunk: 0.85, off: 0.5 }),
  reedBed: low(0.03),

  // the Pine forest
  spruce: tree('north', 0.009, { top: 12.5, wide: 2, from: 0.9, trunk: 0.32, pointed: true }),
  scots: tree('north', 0.007, { top: 14.8, wide: 4.8, from: 9.2, trunk: 0.48 }),
  bogpine: tree('north', 0.012, { top: 4.3, wide: 1.55, from: 2.2, trunk: 0.16 }),
  boulder: rock(1.05, 1.25),
  blueberry: low(0.012),
  cotton: low(0.045),

  // the Heath
  heather: low(0.016),
  oldHeather: low(0.014),
  gorse: tree(null, 0.01, { top: 2.2, wide: 1.75, from: 0, trunk: 0 }),
  windPine: tree('trees', 0.006, { top: 7.9, wide: 3.4, from: 2.9, trunk: 0.55, off: 2.7 }),
  rowan: tree('trees', 0.012, { top: 7.3, wide: 2.5, from: 3.2, trunk: 0.24 }),
  granite: rock(1.3, 1.45),
  graniteStack: rock(3.4, 1.8),

  // the Dry steppe
  featherGrass: low(0.05),
  wormwood: low(0.012),
  saxaul: tree(null, 0.014, { top: 3.1, wide: 2.1, from: 0.9, trunk: 0.2 }),
  elm: tree('trees', 0.007, { top: 10.4, wide: 4.3, from: 3.2, trunk: 0.6, off: 0.6 }),
  slab: rock(1.15, 2),

  // the Snowfield
  iceBlock: rock(1.5, 1.45),
  crack: low(0, { sinks: -0.05 }),

  // the Mountains
  larch: tree('trees', 0.011, { top: 9.6, wide: 1.85, from: 1.6, trunk: 0.26, pointed: true }),
  dwarfPine: tree(null, 0.012, { top: 1.95, wide: 1.9, from: 0, trunk: 0 }),
  alpenrose: low(0.02),

  // fields and orchards of the villages
  apple: tree('trees', 0.009, { top: 6.3, wide: 2.4, from: 2.5, trunk: 0.3 }),
  plum: tree('trees', 0.009, { top: 6.3, wide: 2.4, from: 2.5, trunk: 0.3 }),
  wheat: low(0.04),
  cabbage: low(0.004, { sinks: 0.05 }),
  sheaf: low(0, { shadow: true, sinks: 0 }),
};

export type PlantKind = keyof typeof ALL;
export const PLANTS: Readonly<Record<PlantKind, Readonly<PlantFacts>>> = ALL;
export const PLANT_KINDS = Object.keys(ALL) as PlantKind[];
