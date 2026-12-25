/**
 * Sizes everything in the world is measured against, in metres. The world is a little smaller than life: trees are about
 * half as tall as real ones, people a little taller, so that they can be seen from the air. tests/scale.test.ts checks
 * that the models still have these sizes.
 */
export const SCALE = {
  person: 2.3,
  /** Back of a grown deer. Larger than life, so that herds show from the air. */
  deer: 1.75,
  /** The basket's rim, and any railing or wall to lean on. */
  rail: 1.2,
  /** Height and half width of a door. */
  door: 3,
  doorHalf: 0.8,
  /** Lowest height of the walls of a house. Above the antlers of the largest animal. */
  eaves: 5.4,
  /** From one floor to the next in towers. */
  storey: 4.5,
  /** Smallest and largest trees of the open land, */
  trees: [4, 12],
  /** of the Pine forest, with young trees and the small pines of its bogs, */
  north: [3, 17],
  /** of the Wild wood, */
  forest: [6.5, 23],
  /** and its lone giants. */
  elder: 33,
  /** Lone old oaks in the meadows, much larger than anything else that grows. */
  oak: 17,
  balloon: 14.3,
} as const;
