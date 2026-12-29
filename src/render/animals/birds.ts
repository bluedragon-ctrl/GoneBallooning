import * as THREE from 'three';
import { AIR_COATS, COATS, type Palette } from '../../data/coats';
import { FISH_LOOKS } from '../../data/fishLooks';
import { moved, part, type Part, type Ring, type Triple } from '../geometry';
import { fish } from './fish';
import { ball, both, EYE, tube, wing, type Shape } from './parts';

/** The shoulders of birds that beat their wings. Each wing spreads along +z from there. */
export const WING = {
  jay: [0, 0.09, 0.08], raven: [0, 0.12, 0.12], owl: [0, 0.1, 0.2], skylark: [0, 0.07, 0.08],
  duck: [0, 0.39, 0.1], capercaillie: [0, 0.1, 0.2], blackGrouse: [0, 0.08, 0.14], bustard: [0, 0.12, 0.2], goose: [0, 0.1, 0.1], crane: [0, 0.08, 0.14], stork: [0, 0.08, 0.14], heron: [0, 0.08, 0.13], swan: [0, 0.12, 0.24], pelican: [0, 0.12, 0.34],
} as const;

/** The grey crane of the marshes. */
export const crane = ({ coat, tail, legs, bill, crown }: Palette<'crane'>): Shape => ({
  body: [tube([[-0.75, 1.3, 0.05], [-0.4, 1.42, 0.2], [0.1, 1.45, 0.26], [0.5, 1.5, 0.1]], coat), tube([[-0.95, 1.2, 0.04], [-0.55, 1.42, 0.17]], tail, 5)],
  moves: { eat: -1.9, bound: 0.37, upright: true },
  neckAt: [0.42, 1.5, 0],
  neck: [
    tube([[0, 0, 0.1], [0.2, 0.35, 0.06], [0.12, 0.8, 0.05], [0.2, 1.05, 0.08], [0.36, 1.05, 0.05]], coat, 5),
    tube([[0.34, 1.05, 0.04], [0.8, 0.98, 0.008]], bill, 4), ball(0.075, crown, [0.2, 1.13, 0]),
  ],
  legs: [-0.1, 0.1].map((z) => ({ at: [-0.05, 1.3, z], back: false })),
  leg: () => [tube([[0, 0, 0.04], [-0.05, -0.65, 0.025], [0, -1.3, 0.025]], legs, 4)],
});

/** A crane in the air, 2.6 m long: neck and legs stretched out, wings like boards with dark, spread fingers. Its middle is at height 0. */
export const craneFlying = ({ coat, tail, legs, bill, crown }: Palette<'crane'> = COATS.crane): Part[] => [
  tube([[-0.62, 0.02, 0.05], [-0.3, 0, 0.19], [0.15, 0, 0.24], [0.5, 0.04, 0.12]], coat, 7), tube([[0.45, 0.04, 0.11], [0.95, 0.06, 0.055], [1.32, 0.1, 0.06]], coat, 5),
  tube([[0.55, -0.01, 0.075], [1.0, 0.02, 0.05], [1.25, 0.05, 0.045]], tail, 5), ball(0.095, coat, [1.38, 0.11, 0], [1.25, 0.95, 0.9], 1), ball(0.06, crown, [1.4, 0.18, 0]), tube([[1.45, 0.1, 0.045], [1.85, 0.05, 0.01]], bill, 4),
  tube([[-0.5, 0.08, 0.14], [-0.8, 0.07, 0.13], [-1.0, 0.02, 0.03]], tail, 6, 1.5),
  ...both((s) => [ball(0.022, EYE, [1.43, 0.13, s * 0.08]), tube([[-0.45, -0.06, 0.03, s * 0.07], [-1.75, -0.05, 0.022, s * 0.05]], legs, 4)]),
];
/** One wing, spread along +z from the shoulder. */
export const craneWing = ({ coat, tail }: Palette<'crane'> = COATS.crane): Part[] => [
  wing(1, [[0, 0.32, -0.1, 0], [0.8, 0.42, -0.08, 0.06], [1.45, 0.32, -0.08, 0.08]], coat), wing(1, [[0, -0.1, -0.36, 0], [0.8, -0.08, -0.38, 0.06], [1.45, -0.08, -0.34, 0.08]], tail),
  ...[0, 1, 2, 3, 4].map((i) => wing(1, [[1.43, 0.32 - i * 0.13, 0.2 - i * 0.13, 0.08], [2.15 - i * 0.07, 0.24 - i * 0.17, 0.16 - i * 0.17, 0.12 - i * 0.012]], tail)),
];

type Stork = Palette<'stork'>;
const storkBody = ({ coat, wings }: Stork) => [
  tube([[-0.72, 1.28, 0.06], [-0.35, 1.42, 0.22], [0.12, 1.46, 0.27], [0.5, 1.52, 0.12]], coat),
  tube([[-1.0, 1.16, 0.03], [-0.6, 1.4, 0.2], [-0.25, 1.5, 0.21]], wings, 6, 1.15),
];
/** From where it joins the body. */
const storkNeck = ({ coat, bill }: Stork) => [
  tube([[0, 0, 0.12], [0.18, 0.33, 0.075], [0.1, 0.68, 0.06], [0.2, 0.9, 0.09], [0.34, 0.9, 0.05]], coat), tube([[0.3, 0.9, 0.05], [0.83, 0.76, 0.01]], bill, 4),
  ...both((z) => [ball(0.032, EYE, [0.25, 0.93, z * 0.085])]),
];
/** A white stork. Black flight feathers and red legs and beak tell it from the grey crane of the marshes. */
export const stork = (c: Stork): Shape => ({
  moves: { eat: -1.75, bound: 0.3, upright: true },
  body: storkBody(c), neckAt: [0.42, 1.52, 0], neck: storkNeck(c),
  leg: () => [tube([[0, 0, 0.045], [-0.03, -0.6, 0.03], [0.02, -1.28, 0.028]], c.legs, 4), tube([[-0.03, -1.28, 0.025], [0.25, -1.28, 0.02]], c.legs, 4)],
  legs: [-0.1, 0.1].map((z) => ({ at: [-0.05, 1.3, z], back: false })),
});
/** A white stork in the air, 2.7 m long: neck stretched out, red legs trailing. Its middle is at height 0. */
export const storkFlying = ({ coat, legs, bill }: Stork): Part[] => [
  tube([[-0.75, 0.02, 0.05], [-0.35, 0.02, 0.2], [0.15, 0, 0.24], [0.5, 0.03, 0.13]], coat, 7), tube([[0.45, 0.03, 0.12], [0.95, 0.06, 0.065], [1.24, 0.09, 0.07]], coat, 6), ball(0.1, coat, [1.31, 0.1, 0], [1.2, 0.95, 0.9], 1),
  tube([[1.38, 0.09, 0.05], [1.95, 0.03, 0.01]], bill, 4), part(new THREE.BoxGeometry(0.34, 0.035, 0.3), coat, { at: [-0.8, 0.03, 0] }),
  ...both((s) => [ball(0.024, EYE, [1.37, 0.13, s * 0.085]), tube([[-0.5, -0.05, 0.03, s * 0.07], [-1.6, -0.04, 0.024, s * 0.05], [-1.78, -0.05, 0.03, s * 0.05]], legs, 4)]),
];
/** White in front, black behind, with black fingers spread at the tip. */
export const storkWing = ({ coat, wings }: Stork): Part[] => [
  wing(1, [[0, 0.34, -0.06, 0], [0.75, 0.42, 0, 0.06], [1.35, 0.34, 0.02, 0.09]], coat), wing(1, [[0, -0.06, -0.4, 0], [0.75, 0, -0.42, 0.06], [1.35, 0.02, -0.34, 0.09]], wings),
  ...[0, 1, 2, 3, 4].map((i) => wing(1, [[1.33, 0.34 - i * 0.135, 0.21 - i * 0.135, 0.09], [2.0 - i * 0.07, 0.24 - i * 0.17, 0.15 - i * 0.17, 0.14 - i * 0.012]], wings)),
];
/** A grey heron: built like a stork, with a pale neck and a dark crest. */
export const heron = (c: Palette<'heron'>): Shape => ({ ...stork(c), neck: [...storkNeck({ ...c, coat: c.neck }), tube([[0.27, 0.98, 0.035], [0.1, 1.0, 0.04], [-0.2, 0.9, 0.008]], c.crest, 4)] });
/** A heron in the air: the neck folded back between the shoulders, which tells it from cranes and storks. */
export const heronFlying = ({ coat, neck, head, crest, legs, bill }: Palette<'heron'>): Part[] => [
  tube([[-0.7, 0.02, 0.05], [-0.35, 0, 0.18], [0.1, 0, 0.22], [0.42, 0.04, 0.16]], coat, 7),
  tube([[0.36, 0.0, 0.13], [0.72, -0.13, 0.1], [0.8, 0.0, 0.085], [0.6, 0.15, 0.08], [0.74, 0.23, 0.085]], neck, 6), ball(0.1, head, [0.86, 0.22, 0], [1.35, 0.9, 0.85], 1),
  tube([[0.92, 0.29, 0.035], [0.66, 0.31, 0.04], [0.36, 0.26, 0.008]], crest, 4), tube([[0.95, 0.21, 0.05], [1.45, 0.16, 0.01]], bill, 4), part(new THREE.BoxGeometry(0.28, 0.035, 0.26), coat, { at: [-0.75, 0.03, 0] }),
  ...both((s) => [ball(0.024, EYE, [0.95, 0.25, s * 0.075]), tube([[-0.45, -0.05, 0.03, s * 0.06], [-1.45, -0.05, 0.022, s * 0.05], [-1.65, -0.02, 0.028, s * 0.05]], legs, 4)]),
];
/** Broad and arched: up to the wrist, then down to a blunt, dark tip. */
export const heronWing = ({ coat, wings }: Palette<'heron'>): Part[] => [
  wing(1, [[0, 0.3, -0.12, 0], [0.7, 0.46, -0.06, 0.16], [1.1, 0.42, -0.04, 0.14]], coat), wing(1, [[0, -0.12, -0.42, 0], [0.7, -0.06, -0.46, 0.16], [1.1, -0.04, -0.44, 0.14]], wings),
  wing(1, [[1.1, 0.42, -0.44, 0.14], [1.55, 0.22, -0.4, 0.04], [1.85, -0.04, -0.3, -0.08]], wings),
];
/** Sitting, its belly at height 0. */
export const storkSitting = (c: Stork = COATS.stork): { body: Part[]; neck: Part[]; neckAt: Triple } => ({ body: moved(storkBody(c), 0, -1.2, 0), neck: storkNeck(c), neckAt: [0.42, 0.32, 0] });
export const storkGliding = ({ coat, wings, legs, bill }: Stork = COATS.stork): Part[] => [
    tube([[-0.75, 0, 0.05], [-0.35, 0.02, 0.2], [0.15, 0, 0.24], [0.5, 0.03, 0.12], [0.95, 0.06, 0.065], [1.3, 0.08, 0.09], [1.45, 0.07, 0.05]], coat),
    tube([[1.4, 0.07, 0.05], [2.0, 0.02, 0.01]], bill, 4), ball(0.03, EYE, [1.36, 0.12, 0.07]), ball(0.03, EYE, [1.36, 0.12, -0.07]),
    part(new THREE.ConeGeometry(0.2, 0.45, 5), coat, { rot: [0, 0, -1.57], scale: [1, 0.3, 1], at: [-0.85, 0, 0] }),
    ...both((s) => [
      wing(s, [[0.1, 0.42, 0.02, 0.1], [0.9, 0.5, 0.06, 0.2], [1.7, 0.4, 0.12, 0.24]], coat),
      wing(s, [[0.1, 0.02, -0.42, 0.1], [0.9, 0.06, -0.42, 0.2], [1.7, 0.12, -0.36, 0.24]], wings),
      ...[0, 1, 2, 3, 4].map((i) => wing(s, [[1.68, 0.4 - i * 0.15, 0.24 - i * 0.15, 0.24], [2.45 - i * 0.1, 0.34 - i * 0.2, 0.24 - i * 0.2, 0.34 - i * 0.015]], wings)),
      tube([[-0.5, -0.05, 0.03, s * 0.07], [-1.55, -0.02, 0.022, s * 0.06]], legs, 4),
    ]),
];

/** A skylark in the air, about 1 m long: larger than life, or it could not be seen from the balloon. */
export const skylark = (): Part[] => {
  const { coat: back, belly, bill, tail } = AIR_COATS.skylark;
  return [
    tube([[-0.36, 0, 0.07], [-0.08, -0.01, 0.17], [0.16, 0.05, 0.15], [0.3, 0.16, 0.1]], back),
    tube([[-0.3, -0.04, 0.04], [-0.06, -0.06, 0.15], [0.16, -0.01, 0.14], [0.27, 0.08, 0.07]], belly),
    ball(0.13, back, [0.34, 0.24, 0], undefined, 1), part(new THREE.ConeGeometry(0.035, 0.16, 4), bill, { rot: [0, 0, -1.6], at: [0.52, 0.22, 0] }),
    tube([[0.3, 0.34, 0.05], [0.18, 0.41, 0.03], [0.08, 0.45, 0.006]], back, 4),
    part(new THREE.BoxGeometry(0.34, 0.03, 0.18), tail, { at: [-0.48, -0.01, 0] }),
    ...both((s) => [part(new THREE.BoxGeometry(0.3, 0.028, 0.035), belly, { at: [-0.49, -0.01, s * 0.1] }), ball(0.024, EYE, [0.4, 0.27, s * 0.105])]),
  ];
};
/** One wing, spread along +z from the shoulder. */
export const skylarkWing = (): Part[] => [wing(1, [[0, 0.2, -0.2, 0], [0.34, 0.26, -0.18, 0]], AIR_COATS.skylark.wings), wing(1, [[0.34, 0.26, -0.18, 0], [0.72, 0.14, -0.2, 0], [0.9, -0.02, -0.18, 0]], AIR_COATS.skylark.tail)];

/* The Marshes. */

/** Metres that a duck lies in the water, at size 1. */
export const DRAFT = 0.16;
/** Duck, 1 m long: larger than life. It swims, or flies with its neck stretched out. Its water line is DRAFT above its lowest point. */
export function duck(c: Palette<'duck'>, pose: 'rest' | 'fly'): Part[] {
  const fly = pose === 'fly', hx = fly ? 0.74 : 0.42, hy = fly ? 0.2 : 0.5;
  return moved([
    tube([[-0.6, 0.2, 0.04], [-0.42, 0.13, 0.16], [-0.05, 0.08, 0.25], [0.24, 0.1, 0.2]], c.coat, 7), tube([[0.12, 0.09, 0.235], [0.3, 0.12, 0.19], [0.42, 0.18, 0.09]], c.breast, 7), tube([[-0.5, 0.24, 0.07], [-0.1, 0.24, 0.16], [0.18, 0.22, 0.09]], c.back, 6),
    part(new THREE.ConeGeometry(0.09, 0.26, 4), c.tail, { rot: [0, 0, 1.25], at: [-0.62, 0.24, 0] }), tube([[0.27, 0.17, 0.12], [hx - 0.07, hy - 0.13, 0.085]], c.collar, 6), ball(0.145, c.head, [hx, hy, 0], [1.12, 1, 0.9], 1), tube([[hx - 0.08, hy - 0.14, 0.095], [hx - 0.02, hy - 0.02, 0.11]], c.head, 6),
    part(new THREE.BoxGeometry(0.2, 0.045, 0.11), c.bill, { at: [hx + 0.21, hy - 0.04, 0] }),
    ...both((s) => [ball(0.024, EYE, [hx + 0.07, hy + 0.045, s * 0.12]), ...(fly ? [] : [tube([[-0.46, 0.24, 0.03, s * 0.12], [-0.12, 0.2, 0.12, s * 0.17], [0.12, 0.18, 0.04, s * 0.17]], c.back, 5), part(new THREE.BoxGeometry(0.14, 0.06, 0.02), c.band, { at: [-0.26, 0.2, s * 0.25], rot: [0, 0, -0.1] })])]),
  ], 0, 0.17, 0);
}
/** One wing, spread along +z from the shoulder. */
export const duckWing = ({ back, band }: Palette<'duck'>): Part[] => [wing(1, [[0, 0.22, -0.2, 0], [0.4, 0.26, -0.12, 0]], back), wing(1, [[0.14, -0.06, -0.18, 0.012], [0.4, 0, -0.13, 0.012]], band), wing(1, [[0.4, 0.26, -0.12, 0], [0.75, 0.1, -0.12, 0], [0.92, -0.06, -0.12, 0]], back)];

/* The Wild wood. Larger than life too. Their middle is at height 0. */

const fingers = (z: number, color: string, long = 1) => [0, 1, 2, 3, 4].map((i) => wing(1, [[z, 0.34 - i * 0.13, 0.22 - i * 0.13, 0], [z + (0.62 - i * 0.05) * long, 0.24 - i * 0.18, 0.16 - i * 0.18, 0.05 - i * 0.012]], color));

/** 1 m long. Blue on the wings, white above a black tail. */
export function jay(sit: boolean): Part[] {
  const { coat: pink, belly, face, crest, dark, blue, white, legs } = AIR_COATS.jay;
  return [
    tube([[-0.36, 0, 0.08], [-0.08, 0, 0.18], [0.16, 0.06, 0.17], [0.3, 0.18, 0.11]], pink, 7), tube([[-0.28, -0.05, 0.06], [0, -0.06, 0.14], [0.2, 0, 0.13]], belly),
    ball(0.15, pink, [0.36, 0.26, 0], undefined, 1), ball(0.1, face, [0.42, 0.2, 0], [1, 0.8, 1]),
    tube([[0.4, 0.36, 0.06], [0.26, 0.42, 0.07], [0.14, 0.38, 0.02]], crest, 5),
    part(new THREE.ConeGeometry(0.05, 0.19, 5), dark, { rot: [0, 0, -1.6], at: [0.56, 0.25, 0] }), ball(0.1, white, [-0.4, 0.03, 0], [1.3, 0.6, 1]),
    part(new THREE.BoxGeometry(0.46, 0.035, 0.2), dark, { at: [-0.68, 0, 0], rot: [0, 0, sit ? 0.12 : 0] }),
    ...both((s) => [
      ball(0.03, EYE, [0.42, 0.31, s * 0.12]), tube([[0.5, 0.2, 0.03, s * 0.05], [0.4, 0.13, 0.045, s * 0.11], [0.32, 0.08, 0.015, s * 0.13]], dark, 4), // moustache
      ...(sit ? [
        tube([[-0.5, 0.02, 0.03, s * 0.09], [-0.15, 0.05, 0.12, s * 0.13], [0.14, 0.11, 0.07, s * 0.14]], pink, 5),
        tube([[-0.56, 0.0, 0.02, s * 0.1], [-0.12, 0.0, 0.085, s * 0.19]], dark, 5), tube([[-0.14, 0.02, 0.05, s * 0.2], [0.1, 0.07, 0.07, s * 0.2]], blue, 5),
        ball(0.055, white, [-0.2, 0.0, s * 0.215]),
        tube([[0, -0.1, 0.02, s * 0.06], [0.02, -0.42, 0.016, s * 0.06]], legs, 4),
      ] : []),
    ]),
  ];
}
export const jayWing = (): Part[] => {
  const { coat, dark, blue, white } = AIR_COATS.jay;
  return [wing(1, [[0, 0.22, -0.22, 0], [0.37, 0.28, -0.24, 0]], coat), wing(1, [[0.32, -0.02, -0.26, 0.012], [0.48, 0.05, -0.24, 0.012]], white), wing(1, [[0.28, 0.29, 0.06, 0.02], [0.62, 0.25, 0.06, 0.02]], blue), wing(1, [[0.37, 0.27, -0.24, 0], [0.77, 0.12, -0.24, 0], [0.92, -0.05, -0.2, 0]], dark)];
};
/** 1.7 m long, 3 m across the wings. A heavy bill and a tail like a wedge. */
export function raven(sit: boolean): Part[] {
  const { coat: black, sheen, bill, eyes } = AIR_COATS.raven;
  return [
    tube([[-0.55, 0, 0.1], [-0.15, 0, 0.26], [0.25, 0.08, 0.25], [0.45, 0.22, 0.17]], black, 7), tube([[0.2, 0.0, 0.17], [0.42, 0.1, 0.16], [0.56, 0.2, 0.1]], sheen),
    ball(0.2, black, [0.55, 0.34, 0], [1.1, 0.95, 0.95], 1),
    tube([[0.68, 0.36, 0.09], [0.9, 0.34, 0.075], [1.06, 0.26, 0.015]], bill, 5),
    part(new THREE.CylinderGeometry(0.2, 0.09, 0.75, 5), black, { scale: [0.25, 1, 1], rot: [0, 0, 1.57 - (sit ? 0.12 : 0)], at: [-0.86, sit ? -0.05 : 0, 0] }),
    ...both((s) => [
      ball(0.035, eyes, [0.64, 0.4, s * 0.165]),
      ...(sit ? [tube([[-0.85, -0.03, 0.03, s * 0.1], [-0.2, 0.03, 0.15, s * 0.2], [0.24, 0.14, 0.09, s * 0.19]], sheen, 5), tube([[0, -0.15, 0.06, s * 0.09], [0.03, -0.6, 0.025, s * 0.09]], bill, 4), tube([[-0.08, -0.6, 0.02, s * 0.09], [0.2, -0.6, 0.02, s * 0.1]], bill, 4)] : []),
    ]),
  ];
}
export const ravenWing = (): Part[] => [wing(1, [[0, 0.3, -0.3, 0], [0.48, 0.4, -0.26, 0], [0.9, 0.34, -0.2, 0]], AIR_COATS.raven.sheen), ...fingers(0.88, AIR_COATS.raven.coat)];
/** A great owl: 1.6 m tall when it sits, 3.8 m across the wings. The eyes are apart, because they shine a little. */
export function owl(sit: boolean): { body: Part[]; head: Part[]; headAt: Triple; eyes: Part[] } {
  const { coat: brown, dark, pale, bill, eyes, pupils } = AIR_COATS.owl;
  const head = [
    ball(0.36, brown, [0, 0, 0], [0.95, 0.85, 1.12], 1), part(new THREE.ConeGeometry(0.06, 0.18, 4), bill, { rot: [0, 0, Math.PI + 0.35], at: [0.38, -0.08, 0] }),
    ...both((s) => [
      ball(0.21, pale, [0.25, 0, s * 0.15], [0.5, 1.05, 1], 1),
      part(new THREE.ConeGeometry(0.085, 0.4, 4), dark, { rot: [s * 0.5, 0, 0.35], at: [-0.03, 0.38, s * 0.24] }),
      tube([[0.34, 0.1, 0.035, s * 0.02], [0.24, 0.27, 0.05, s * 0.22]], dark, 4),
      ball(0.05, pupils, [0.415, 0.02, s * 0.16]),
    ]),
  ];
  const body = [
    ...(sit ? [
      tube([[-0.05, 0.12, 0.18], [0, 0.4, 0.36], [0, 0.85, 0.38], [0.02, 1.12, 0.3]], brown, 8), tube([[0.1, 0.22, 0.17], [0.15, 0.6, 0.27], [0.14, 0.95, 0.2]], pale, 7),
      ...Array.from({ length: 14 }, (_, i) => part(new THREE.ConeGeometry(0.035, 0.17, 3), dark, { rot: [Math.PI, 0, 0], at: [0.41 - Math.abs((i % 4) - 1.5) * 0.045, 0.42 + Math.floor(i / 4) * 0.15, ((i % 4) - 1.5) * 0.105] })),
      ...both((s) => [tube([[-0.38, -0.05, 0.04, s * 0.12], [-0.12, 0.5, 0.2, s * 0.3], [0, 1.0, 0.13, s * 0.29]], dark, 5), tube([[0.1, 0.25, 0.1, s * 0.13], [0.16, 0.0, 0.08, s * 0.13]], pale, 5), ...[-0.06, 0.06].map((q) => tube([[0.16, 0.02, 0.03, s * 0.13 + q], [0.32, -0.04, 0.012, s * 0.13 + q]], bill, 4))]),
      part(new THREE.BoxGeometry(0.1, 0.55, 0.36), brown, { rot: [0, 0, -0.35], at: [-0.32, -0.02, 0] }),
    ] : [
      tube([[-0.75, 0, 0.08], [-0.35, 0, 0.27], [0.15, 0, 0.34], [0.55, 0.05, 0.28]], brown, 8),
      tube([[-0.5, -0.1, 0.1], [-0.05, -0.12, 0.25], [0.4, -0.06, 0.22]], pale, 7),
      part(new THREE.CylinderGeometry(0.3, 0.12, 0.5, 6), brown, { scale: [0.2, 1, 1], rot: [0, 0, 1.57], at: [-0.88, 0, 0] }),
    ]),
  ];
  return { body, head, headAt: sit ? [0.05, 1.32, 0] : [0.72, 0.1, 0], eyes: both((s) => [ball(0.095, eyes, [0.345, 0.02, s * 0.155], undefined, 1)]) };
}
export const owlWing = (): Part[] => { const { coat, dark, pale } = AIR_COATS.owl; return [
  wing(1, [[0, 0.45, -0.4, 0], [0.65, 0.55, -0.42, 0], [1.2, 0.45, -0.32, 0]], coat),
  wing(1, [[0.1, -0.1, -0.24, 0.015], [0.65, -0.1, -0.24, 0.015], [1.2, -0.04, -0.16, 0.015]], dark),
  wing(1, [[0.1, 0.3, 0.14, 0.015], [0.65, 0.36, 0.2, 0.015]], pale), ...fingers(1.18, dark, 0.95),
]; };

/* The Pine forest. */

/** Capercaillie, a grouse 1.4 m long: larger than life, like all birds here. Showing off with a raised fan, or in the air. */
export function capercaillie({ coat, head, breast, wings, spots, comb, bill, legs, feet }: Palette<'grouse'>, pose: 'show' | 'rest' | 'fly'): Part[] {
  const fly = pose === 'fly', y = fly ? 0 : 0.72, show = pose === 'show', h: Triple = show ? [0.52, y + 0.74, 0] : [0.68, y + 0.42, 0];
  const fan = (i: number) => { const a = (i - 3.5) * 0.3; return show
    ? tube([[-0.45, y + 0.05, 0.05], [-0.7, y + 0.1 + Math.cos(a) * 0.45, 0.11, Math.sin(a) * 0.45], [-0.82, y + 0.1 + Math.cos(a) * 0.86, 0.085, Math.sin(a) * 0.86]], i % 2 ? head : coat, 4)
    : tube([[-0.45, y, 0.06], [-1.1, y - (fly ? 0 : 0.14), 0.08, (i - 3.5) * (fly ? 0.09 : 0.03)]], i % 2 ? head : coat, 4); };
  return [
    tube([[-0.6, y, 0.1], [-0.3, y, 0.32], [0.12, y + 0.02, 0.36], [0.42, y + 0.14, 0.22]], coat, 8, 0.9), tube([[0.12, y + 0.02, 0.33], [0.4, y + 0.12, 0.26], [0.5, y + 0.26, 0.15]], breast, 7, 0.95),
    tube([[0.32, y + 0.14, 0.2], [(h[0] + 0.36) / 2 + 0.05, (h[1] + y + 0.16) / 2, 0.14], [h[0], h[1], 0.13]], head, 6), ball(0.17, head, h, [1.1, 0.95, 0.9], 1), part(new THREE.ConeGeometry(0.075, 0.24, 5), bill, { rot: [0, 0, -1.75], at: [h[0] + 0.24, h[1] - 0.02, 0] }),
    tube([[h[0] + 0.1, h[1] - 0.1, 0.07], [h[0] + 0.06, h[1] - 0.3, 0.015]], head, 4), ...Array.from({ length: 8 }, (_, i) => fan(i)),
    ...both((s) => [
      ball(0.055, comb, [h[0] + 0.06, h[1] + 0.1, s * 0.12], [1.3, 0.7, 0.8]), ball(0.028, EYE, [h[0] + 0.08, h[1] + 0.03, s * 0.15]), ball(0.07, spots, [0.2, y + 0.12, s * 0.31]),
      ...(fly ? [] : [tube([[-0.62, y - 0.06, 0.04, s * 0.2], [-0.15, y - 0.02, 0.2, s * 0.25], [0.22, y + 0.06, 0.12, s * 0.28]], wings, 6), tube([[0, y - 0.25, 0.11, s * 0.14], [0, 0.18, 0.05, s * 0.14]], legs, 5), tube([[-0.08, 0.04, 0.03, s * 0.14], [0.22, 0.03, 0.02, s * 0.15]], feet, 4)]),
    ]),
  ];
}

/** One wing, spread along +z from the shoulder. */
export const capercaillieWing = ({ wings, head }: Palette<'grouse'>): Part[] => [wing(1, [[0, 0.3, -0.26, 0], [0.45, 0.36, -0.26, 0]], wings), wing(1, [[0.45, 0.36, -0.26, 0], [0.85, 0.2, -0.24, 0], [1.05, -0.04, -0.18, 0]], head)];

/* The Heath. */

/** Black grouse, 1.1 m long: the cock with a tail like a lyre, white below, and the brown hen. */
export function blackGrouse({ coat, breast, wings, white, comb, bill, legs, feet }: Palette<'blackGrouse'>, pose: 'rest' | 'fly', hen: boolean): Part[] {
  const fly = pose === 'fly', y = fly ? 0 : 0.56, h: Triple = [0.54, y + 0.36, 0];
  return [
    tube([[-0.48, y, 0.08], [-0.24, y, 0.25], [0.1, y + 0.01, 0.28], [0.34, y + 0.11, 0.17]], coat, 8, 0.92), tube([[0.08, y, 0.26], [0.32, y + 0.09, 0.2], [0.42, y + 0.22, 0.12]], breast, 7),
    tube([[0.26, y + 0.12, 0.16], [0.44, y + 0.26, 0.1], [h[0], h[1], 0.1]], breast, 6), ball(0.135, coat, h, [1.1, 0.95, 0.9], 1), part(new THREE.ConeGeometry(0.05, 0.17, 5), bill, { rot: [0, 0, -1.75], at: [h[0] + 0.18, h[1] - 0.02, 0] }),
    ...(hen ? [tube([[-0.4, y, 0.12], [-0.8, y - 0.04, 0.1]], wings, 5, 1.4)] : [ball(0.15, white, [-0.46, y - 0.05, 0], [1.3, 0.75, 1])]),
    ...both((s) => [
      ...(hen ? [ball(0.022, EYE, [h[0] + 0.07, h[1] + 0.03, s * 0.115])] : [
        ball(0.055, comb, [h[0] + 0.03, h[1] + 0.09, s * 0.09], [1.4, 0.8, 0.9]), ball(0.022, EYE, [h[0] + 0.07, h[1] + 0.02, s * 0.12]),
        ...[0, 1].map((i) => tube([[-0.42, y + 0.03, 0.05, s * 0.05], [-0.72, y + (fly ? 0 : 0.02), 0.06, s * (0.1 + i * 0.05)], [-0.9 + i * 0.08, y - 0.02, 0.05, s * (0.22 + i * 0.09)], [-0.88 + i * 0.12, y - 0.08, 0.015, s * (0.4 + i * 0.08)]], i ? breast : coat, 4)),
      ]),
      ...(fly ? [] : [tube([[-0.5, y - 0.03, 0.03, s * 0.15], [-0.12, y, 0.15, s * 0.19], [0.17, y + 0.05, 0.09, s * 0.21]], wings, 6), ...(hen ? [] : [ball(0.06, white, [-0.12, y - 0.02, s * 0.33], [2, 0.55, 0.5])]), tube([[0, y - 0.18, 0.08, s * 0.11], [0, 0.03, 0.035, s * 0.11]], legs, 5), tube([[-0.06, 0.03, 0.025, s * 0.11], [0.17, 0.02, 0.015, s * 0.12]], feet, 4)]),
    ]),
  ];
}
/** One wing, spread along +z from the shoulder. */
export const blackGrouseWing = ({ coat, wings, white }: Palette<'blackGrouse'>): Part[] => [
  wing(1, [[0, 0.24, -0.22, 0], [0.42, 0.3, -0.22, 0]], coat), wing(1, [[0.08, -0.02, -0.12, 0.02], [0.42, -0.02, -0.14, 0.02]], white), wing(1, [[0.42, 0.3, -0.22, 0], [0.76, 0.14, -0.2, 0], [0.92, -0.06, -0.15, 0]], wings),
];

/** Snow grouse: the black grouse in white, with a red comb, dark feathers at the sides of the tail, and legs feathered down to the toes. */
export function snowGrouse(c: Palette<'snowGrouse'>, pose: 'rest' | 'fly'): Part[] {
  const fly = pose === 'fly', y = fly ? 0 : 0.56;
  return [...blackGrouse(c, pose, true), ...both((s) => [
    ball(0.05, c.comb, [0.57, y + 0.46, s * 0.085], [1.5, 0.8, 0.9]), tube([[-0.45, y, 0.05, s * 0.1], [-0.86, y - 0.05, 0.065, s * 0.13]], c.tail, 4),
    ...(fly ? [] : [tube([[0, 0.42, 0.1, s * 0.11], [0, 0.03, 0.07, s * 0.11]], c.legs, 5)]),
  ])];
}

/** Great bustard, a cock 1.9 m tall: heavy, with a grey neck and barred, rust-red back. */
export function bustard({ coat, head, belly, breast, bars, wings, whiskers, bill, legs, feet }: Palette<'bustard'>, pose: 'rest' | 'fly'): Part[] {
  const fly = pose === 'fly', y = fly ? 0 : 0.98, h: Triple = fly ? [1.12, y + 0.34, 0] : [0.62, y + 0.86, 0];
  return [
    tube([[-0.62, y + 0.04, 0.1], [-0.36, y, 0.32], [0.08, y - 0.02, 0.39], [0.44, y + 0.08, 0.26]], belly, 8, 0.92), tube([[-0.68, y + 0.12, 0.08], [-0.34, y + 0.14, 0.3], [0.1, y + 0.13, 0.34], [0.42, y + 0.2, 0.2]], coat, 7, 0.95),
    ...[-0.42, -0.16, 0.1].map((x) => tube([[x, y + 0.145, 0.318 + x * 0.05], [x + 0.045, y + 0.145, 0.322 + x * 0.05]], bars, 7, 0.95)), tube([[0.3, y + 0.05, 0.27], [0.5, y + 0.2, 0.2]], breast, 7),
    tube([[0.4, y + 0.14, 0.2], [(h[0] + 0.44) / 2 + 0.02, (h[1] + y + 0.16) / 2, 0.12], [h[0] - 0.02, h[1], 0.1]], head, 6), ball(0.14, head, h, [1.25, 0.95, 0.9], 1), part(new THREE.ConeGeometry(0.05, 0.22, 5), bill, { rot: [0, 0, -1.65], at: [h[0] + 0.25, h[1] - 0.01, 0] }),
    tube([[-0.55, y + 0.12, 0.15], [-0.98, y + (fly ? 0.1 : 0.2), 0.12]], coat, 6, 2), tube([[-0.97, y + (fly ? 0.1 : 0.2), 0.12], [-1.1, y + (fly ? 0.1 : 0.23), 0.1]], belly, 6, 2.3),
    ...both((s) => [
      ball(0.024, EYE, [h[0] + 0.09, h[1] + 0.03, s * 0.12]), tube([[h[0] + 0.12, h[1] - 0.05, 0.03, s * 0.07], [h[0] - 0.08, h[1] - 0.12, 0.012, s * 0.24]], whiskers, 4),
      ...(fly ? [] : [tube([[-0.6, y + 0.05, 0.03, s * 0.2], [-0.14, y + 0.08, 0.17, s * 0.26], [0.24, y + 0.1, 0.1, s * 0.27]], wings, 6), tube([[0, y - 0.25, 0.1, s * 0.15], [0.02, 0.45, 0.045, s * 0.15], [0, 0.03, 0.04, s * 0.15]], legs, 5), tube([[-0.06, 0.03, 0.035, s * 0.15], [0.24, 0.02, 0.02, s * 0.17]], feet, 4)]),
    ]),
  ];
}
/** One wing of a bustard in the air, from its shoulder outwards. */
export const bustardWing = ({ coat, belly, tips }: Palette<'bustard'>): Part[] => [
  wing(1, [[0, 0.34, -0.36, 0], [0.6, 0.44, -0.3, 0]], coat), wing(1, [[0.6, 0.44, -0.3, 0], [1.15, 0.32, -0.28, 0]], belly), wing(1, [[1.15, 0.32, -0.28, 0], [1.7, -0.05, -0.3, 0]], tips),
];

/** Golden eagle on still wings, as large as the other birds that circle. */
export const eagle = ({ coat, head, bill, wings, dark, tail }: Readonly<Record<keyof typeof AIR_COATS.eagle, string>> = AIR_COATS.eagle): Part[] => [
  tube([[-0.95, 0, 0.12], [-0.3, 0, 0.3], [0.5, 0.02, 0.3], [0.95, 0.06, 0.17]], coat, 7), tube([[0.72, 0.1, 0.2], [1.05, 0.12, 0.18], [1.28, 0.08, 0.13]], head, 6), part(new THREE.ConeGeometry(0.08, 0.28, 5), bill, { rot: [0, 0, -1.9], at: [1.42, 0.03, 0] }),
  ...both((s) => [
    ball(0.035, EYE, [1.22, 0.14, s * 0.11]), wing(s, [[0.1, 0.66, -0.5, 0.05], [1.3, 0.82, -0.52, 0.3], [2.3, 0.62, -0.42, 0.48]], coat), wing(s, [[0.15, 0.72, 0.3, 0.09], [1.3, 0.88, 0.42, 0.34], [2.3, 0.66, 0.36, 0.52]], wings),
    ...[0, 1, 2, 3, 4].map((i) => wing(s, [[2.3 - (i > 3 ? 0.1 : 0), 0.62 - i * 0.21, 0.42 - i * 0.21, 0.48], [3.5 - i * i * 0.06, 0.5 - i * 0.32, 0.4 - i * 0.32, 0.74 - i * 0.03]], dark)),
    wing(s, [[0, -0.7, -1.45, 0.01], [0.55, -1.3, -1.6, 0.01]], tail), wing(s, [[0, -1.45, -1.78, 0.012], [0.6, -1.58, -1.82, 0.012]], dark),
  ]),
];

/** A common buzzard on still wings, as large as the golden eagle: broad wings in a shallow V, a short fan for a tail, pale fields under dark wing tips. */
export const buzzard = (c = AIR_COATS.buzzard): Part[] => [
  tube([[-0.8, 0, 0.14], [-0.25, -0.02, 0.33], [0.45, 0, 0.33], [0.85, 0.05, 0.2]], c.coat, 7), tube([[-0.05, -0.16, 0.2], [0.35, -0.13, 0.26], [0.62, -0.08, 0.17]], c.pale, 6),
  ball(0.24, c.head, [0.98, 0.09, 0], [1.1, 0.95, 0.95], 1), ball(0.07, c.cere, [1.21, 0.07, 0]), part(new THREE.ConeGeometry(0.06, 0.2, 5), c.bill, { rot: [0, 0, -2.0], at: [1.3, 0.02, 0] }),
  ...both((s) => [
    ball(0.035, EYE, [1.1, 0.16, s * 0.17]),
    wing(s, [[0.1, 0.72, -0.62, 0.06], [1.3, 0.86, -0.66, 0.26], [2.2, 0.68, -0.52, 0.42]], c.wings),
    // seen from below: a pale band behind a brown front edge, and a dark patch at the bend
    wing(s, [[0.2, 0.2, -0.6, 0.03], [1.3, 0.28, -0.64, 0.225], [2.2, 0.2, -0.5, 0.385]], c.pale), wing(s, [[1.75, 0.76, 0.18, 0.3], [2.25, 0.66, 0.12, 0.385]], c.dark), wing(s, [[0.2, -0.56, -0.68, 0.065], [1.3, -0.6, -0.74, 0.265], [2.2, -0.46, -0.6, 0.425]], c.dark),
    ...[0, 1, 2, 3, 4].map((i) => wing(s, [[2.18, 0.68 - i * 0.24, 0.45 - i * 0.24, 0.42], [3.3 - i * i * 0.055, 0.5 - i * 0.33, 0.38 - i * 0.33, 0.68 - i * 0.03]], i ? c.dark : c.wings)),
    wing(s, [[0, -0.6, -1.5, 0.01], [0.42, -0.9, -1.48, 0.01], [0.8, -1.25, -1.36, 0.01]], c.tail), wing(s, [[0, -1.5, -1.64, 0.012], [0.42, -1.48, -1.61, 0.012], [0.84, -1.36, -1.47, 0.012]], c.dark),
  ]),
];

/* Lakes and rivers. */

/** Swan, 1.7 m from the water to the top of its head. proud: with raised wings. */
export function swan({ coat, shade, bill, knob }: Palette<'swan'>, proud: boolean): Shape {
  return {
    body: [
      tube([[-1.05, 0.42, 0.04], [-0.75, 0.24, 0.24], [-0.15, 0.14, 0.4], [0.4, 0.18, 0.36], [0.72, 0.36, 0.16]], coat, 8, 0.95), part(new THREE.ConeGeometry(0.15, 0.4, 5), coat, { rot: [0, 0, 1.15], at: [-1.1, 0.4, 0] }),
      ...both((s) => (proud ? [0, 1, 2].map((i) => tube([[0.4 - i * 0.12, 0.42 + i * 0.05, 0.12, s * 0.3], [-0.25 - i * 0.12, 0.78 + i * 0.1, 0.17 - i * 0.02, s * (0.43 - i * 0.06)], [-0.95 - i * 0.05, 0.82 + i * 0.16, 0.03, s * (0.3 - i * 0.07)]], i % 2 ? shade : coat, 5, 1))
        : [tube([[0.42, 0.32, 0.1, s * 0.27], [-0.15, 0.4, 0.19, s * 0.27], [-0.95, 0.5, 0.03, s * 0.1]], coat, 6), tube([[-0.1, 0.27, 0.1, s * 0.36], [-0.85, 0.4, 0.03, s * 0.22]], shade, 5)])),
    ],
    neckAt: [0.62, 0.34, 0],
    neck: moved([
      tube([[0.55, 0.26, 0.2], [0.82, 0.62, 0.125], [0.72, 1.0, 0.095], [0.55, 1.28, 0.085], [0.62, 1.52, 0.09], [0.8, 1.58, 0.1]], coat, 7), ball(0.14, coat, [0.84, 1.55, 0], [1.2, 0.95, 0.9], 1),
      tube([[0.94, 1.54, 0.075], [1.22, 1.42, 0.04]], bill, 5, 1.1), ball(0.055, knob, [0.96, 1.6, 0]), ...both((s) => [ball(0.026, EYE, [0.9, 1.59, s * 0.11])]),
    ], -0.62, -0.34, 0),
    moves: { eat: -1.65, upright: true },
  };
}
/** A swan in the air, 2.9 m long: a heavy body and a very long, straight neck. */
export const swanFlying = ({ coat, shade, bill, knob }: Palette<'swan'>): Part[] => [
  tube([[-1.0, 0.08, 0.05], [-0.7, 0.03, 0.22], [-0.15, -0.02, 0.37], [0.35, 0, 0.32], [0.68, 0.05, 0.17]], coat, 8, 0.92), tube([[-0.75, -0.08, 0.08], [-0.15, -0.16, 0.26], [0.35, -0.12, 0.2]], shade, 6),
  tube([[0.6, 0.05, 0.18], [0.98, 0.08, 0.105], [1.4, 0.11, 0.082], [1.72, 0.15, 0.09]], coat, 7), ball(0.13, coat, [1.8, 0.16, 0], [1.25, 0.95, 0.9], 1), tube([[1.9, 0.15, 0.07], [2.17, 0.08, 0.035]], bill, 5, 1.1), ball(0.05, knob, [1.93, 0.215, 0]),
  part(new THREE.ConeGeometry(0.2, 0.42, 5), coat, { rot: [0, 0, 1.5], scale: [0.5, 1, 1], at: [-1.08, 0.09, 0] }),
  ...both((s) => [ball(0.024, EYE, [1.87, 0.2, s * 0.1]), part(new THREE.BoxGeometry(0.3, 0.035, 0.13), knob, { at: [-0.86, -0.07, s * 0.09] })]),
];
/** Long and pointed, all white, its back edge a little darker. */
export const swanWing = ({ coat, shade }: Palette<'swan'>): Part[] => [
  wing(1, [[0, 0.42, -0.2, 0], [0.75, 0.52, -0.14, 0.1], [1.35, 0.36, -0.16, 0.12], [1.95, 0.06, -0.24, 0.06], [2.25, -0.2, -0.3, 0]], coat),
  wing(1, [[0, -0.2, -0.46, 0], [0.75, -0.14, -0.44, 0.1], [1.35, -0.16, -0.4, 0.12], [1.95, -0.24, -0.34, 0.06]], shade),
];
/** Grey goose, 1.6 m tall. It feeds, looks about, or flies with its neck stretched out. */
export function goose({ coat, dark, belly, bill, legs }: Palette<'goose'>, pose: 'rest' | 'look' | 'fly'): Part[] {
  const fly = pose === 'fly', y = fly ? 0 : 0.68;
  const neck: Ring[] = fly ? [[0.42, y + 0.05, 0.14], [0.8, y + 0.08, 0.08], [1.12, y + 0.12, 0.08]] : pose === 'rest' ? [[0.4, y + 0.06, 0.15], [0.72, y, 0.08], [0.86, 0.3, 0.075], [0.95, 0.16, 0.08]] : [[0.38, y + 0.1, 0.16], [0.56, y + 0.4, 0.085], [0.54, y + 0.72, 0.07], [0.64, y + 0.84, 0.08]];
  const [hx, hy] = neck.at(-1)!;
  return [
    tube([[-0.72, y + 0.12, 0.04], [-0.45, y + 0.02, 0.2], [0, y, 0.29], [0.35, y + 0.05, 0.22], [0.5, y + 0.12, 0.1]], coat, 7), tube([[-0.68, y + 0.02, 0.05], [-0.4, y - 0.08, 0.17], [-0.08, y - 0.07, 0.22]], belly, 6), tube(neck, coat, 6), ball(0.115, coat, [hx + 0.03, hy, 0], [1.2, 1, 0.9], 1),
    pose === 'rest' ? tube([[hx + 0.06, hy - 0.02, 0.055], [hx + 0.14, 0.03, 0.02]], bill, 4) : tube([[hx + 0.1, hy, 0.06], [hx + 0.32, hy - 0.05, 0.025]], bill, 4), part(new THREE.BoxGeometry(0.3, 0.04, 0.24), belly, { at: [-0.78, y + 0.13, 0] }),
    ...both((s) => [ball(0.02, EYE, [hx + 0.07, hy + 0.035, s * 0.09]),
      ...(fly ? [] : [tube([[0.24, y + 0.12, 0.08, s * 0.2], [-0.2, y + 0.14, 0.15, s * 0.19], [-0.78, y + 0.14, 0.03, s * 0.08]], dark, 6)]),
      ...(fly ? [] : [tube([[0, 0.5, 0.035, s * 0.12], [0.02, 0.03, 0.028, s * 0.12]], legs, 4), part(new THREE.BoxGeometry(0.2, 0.03, 0.14), legs, { at: [0.08, 0.02, s * 0.12] })])]),
  ];
}
/** One wing of a goose in the air, from its shoulder outwards. */
export const gooseWing = ({ coat, dark }: Palette<'goose'>): Part[] => [wing(1, [[0, 0.28, -0.26, 0], [0.52, 0.36, -0.22, 0.02]], coat), wing(1, [[0.52, 0.36, -0.22, 0.02], [1.1, 0.16, -0.24, 0.02], [1.4, -0.1, -0.24, 0]], dark)];
/** Pelican, 1.5 m high in the water. It swims, or flies with its head drawn in. */
export function pelican({ coat, dark, bill, pouch }: Palette<'pelican'>, pose: 'rest' | 'fly'): Part[] {
  const glide = pose === 'fly', y = glide ? 0 : 0.24;
  const hx = glide ? 0.78 : 0.72, hy = glide ? 0.34 : 1.12;
  return [
    tube([[-0.95, y + 0.16, 0.06], [-0.6, y + 0.06, 0.28], [0, y, 0.42], [0.45, y + 0.08, 0.32], [0.7, y + 0.2, 0.14]], coat, 8), tube(glide ? [[0.5, 0.1, 0.2], [0.62, 0.3, 0.13], [hx, hy, 0.13]] : [[0.5, y + 0.12, 0.22], [0.74, y + 0.42, 0.13], [0.6, y + 0.7, 0.11], [hx, hy, 0.13]], coat, 6), ball(0.17, coat, [hx, hy, 0], [1.2, 1, 0.9], 1), tube([[hx - 0.08, hy + 0.12, 0.05], [hx - 0.32, hy + 0.12, 0.01]], coat, 4),
    tube([[hx + 0.12, hy + 0.01, 0.06], [hx + 0.95, hy - 0.2, 0.03]], bill, 4, 1.4), tube([[hx + 0.05, hy - 0.08, 0.07], [hx + 0.3, hy - 0.2, 0.13], [hx + 0.9, hy - 0.24, 0.015]], pouch, 6, 0.75),
    ...both((s) => [ball(0.03, EYE, [hx + 0.09, hy + 0.05, s * 0.13]), ...(glide ? [] : [tube([[0.35, y + 0.22, 0.12, s * 0.28], [-0.2, y + 0.26, 0.22, s * 0.27], [-1.0, y + 0.26, 0.03, s * 0.1]], coat, 6), tube([[-0.5, y + 0.2, 0.08, s * 0.3], [-1.02, y + 0.22, 0.02, s * 0.14]], dark, 4)])]),
  ];
}
/** One wing of a pelican in the air, from its shoulder outwards. */
export const pelicanWing = ({ coat, dark }: Palette<'pelican'>): Part[] => [
  wing(1, [[-0.24, 0.42, -0.34, 0], [0.76, 0.55, -0.3, 0.1], [1.36, 0.45, -0.22, 0.12]], coat), wing(1, [[-0.04, -0.3, -0.52, 0.01], [0.76, -0.28, -0.5, 0.09], [1.36, -0.2, -0.42, 0.12]], dark),
  wing(1, [[1.36, 0.45, -0.42, 0.12], [2.06, 0.2, -0.4, 0.1], [2.5, -0.15, -0.38, 0.06]], dark),
];
/** The golden eagle in other colours, and what it carries: its legs and a trout. */
export const fishingEagle = (): Part[] => eagle(AIR_COATS.fishingEagle);
export const eagleCatch = (): Part[] => {
  const { coat, bill } = AIR_COATS.fishingEagle, prey = fish(FISH_LOOKS.trout);
  for (const { pos } of prey) for (let i = 0; i < pos.length; i++) pos[i] *= 1.5;
  return [...both((s) => [tube([[-0.25, -0.2, 0.13, s * 0.17], [0, -0.55, 0.08, s * 0.14], [0.05, -0.8, 0.05, s * 0.07]], coat, 5), ball(0.1, bill, [0.05, -0.86, s * 0.07])]), ...moved(prey, 0.1, -1.05, 0)];
};

/* Seen from afar, in one colour. */

/** Three facets: there are more than a thousand of them. */
export const starling = (): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0.6, 0, 0, -0.7, 0, 0.12, -0.7, 0, -0.12, 0.25, 0, 0, -0.35, 0, 0, -0.35, 0.3, 1.1, 0.25, 0, 0, -0.35, 0.3, -1.1, -0.35, 0, 0], 3));
  return g;
};
