/**
 * All settings of fire and smoke in one place. Drawn by src/render/fireView.ts and src/render/smokeView.ts.
 *
 * A landmark lists its fires in `fires` and its smoke in `smoke`, see landmarks.ts. A new sort of fire is one more entry in FIRES.
 * The balloon's own burner is apart: CFG.flight, and BURNER_LIGHT in light.ts.
 */

interface FireLook {
  /** Height of the flame at night, metres, and half its width as a share of that. */
  tall: number;
  wide: number;
  /** By day it is this much smaller, 1 = the same. Large fires that are made to be seen from afar burn low by day. */
  day: number;
  /** Light around it at night: metres, and how strong. */
  light: number;
  power: number;
  /** Behind glass or walls: neither wind nor rain reaches it. */
  sheltered?: boolean;
}

const FIRES = {
  /** Oil lamp of a lighthouse. */
  beacon: { tall: 4.8, wide: 0.29, day: 0.5, light: 12, power: 0.025, sheltered: true },
  /** A large bowl of iron on a foot. */
  bowl: { tall: 4.8, wide: 0.29, day: 0.5, light: 12, power: 0.025 },
  /** Logs in a ring of stones, to sit around. */
  campfire: { tall: 1.9, wide: 0.36, day: 0.8, light: 8, power: 0.02 },
  /** A tall pile of wood for a feast. */
  bonfire: { tall: 6.5, wide: 0.4, day: 0.8, light: 17, power: 0.028 },
  /** On a pole or a wall. */
  torch: { tall: 1.1, wide: 0.3, day: 0.8, light: 5, power: 0.018 },
} satisfies Record<string, FireLook>;
export type FireKind = keyof typeof FIRES;
export const fireLook = (kind: FireKind): FireLook => FIRES[kind];

/** What all fires share. */
export const FIRE = {
  outer: '#ff9d2e', inner: '#ffd95e', light: '#ff9a3c',
  /** How much a flame rises and falls, as a share of its height. */
  flicker: 0.12,
  /** Wind at the flame, m/s, that bends it halfway to the ground, and the farthest it bends, radians. */
  bends: 9, most: 1.15,
  /** Share of an open flame that heavy rain takes. */
  rain: 0.4,
  /** At most this many are drawn, the nearest first. */
  count: 80,
};

/** Smoke of landmarks and villages (more in HEARTH in villages.ts) and steam of hot springs: how fast it rises (m/s), how far above where it begins, how thick, and how many at most, the nearest first. */
export const SMOKE = { rise: 4, top: 190, thick: 0.6, count: 36 };
