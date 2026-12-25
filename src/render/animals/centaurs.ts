import * as THREE from 'three';
import { part, type Triple } from '../geometry';
import { horse } from './hoofed';
import { ball, both, EYE, tube, type Shape } from './parts';

interface Centaur { coat: string; hair: string; skin: string; cloth: string; holds?: 'bow' | 'spear'; beard?: boolean; short?: boolean; marked?: boolean }
/** A centaur: body and legs of the horse we have, with a rider's upper half in its place of the neck. About 3.7 m tall. */
export function centaur({ coat, hair, skin, cloth, holds, beard, short, marked }: Centaur): Shape {
  const s = horse({ coat, mane: hair, marked }), arm = (z: number, hand: Triple, elbow: Triple) => [
    tube([[-0.02, 1.08, 0.13, z * 0.36], [elbow[0], elbow[1], 0.1, elbow[2]], [hand[0], hand[1], 0.075, hand[2]]], skin, 5), ball(0.1, skin, hand), tube([[(elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2, 0.115, (elbow[2] + hand[2]) / 2], [hand[0], hand[1], 0.095, hand[2]]], '#7a4d33', 5),
  ];
  const right: Triple = holds === 'spear' ? [0.5, 0.75, 0.56] : [0.32, 0.22, 0.5], left: Triple = holds === 'bow' ? [0.72, 0.85, -0.5] : [0.3, 0.2, -0.5];
  return {
    ...s,
    neck: [
      tube([[-0.24, -0.22, 0.42], [-0.02, 0.12, 0.33], [0.02, 0.4, 0.27]], coat, 7, 0.86), tube([[0.02, 0.34, 0.28], [0.02, 0.5, 0.29]], '#5b3a28', 7, 1.05),
      tube([[0.02, 0.46, 0.25], [0.03, 0.84, 0.31], [0, 1.12, 0.29], [0, 1.24, 0.12]], cloth, 7, 1.3), tube([[0, 1.2, 0.11], [0.03, 1.42, 0.1]], skin, 6),
      ball(0.22, skin, [0.06, 1.58, 0], [0.95, 1.12, 0.9], 1), part(new THREE.ConeGeometry(0.045, 0.12, 4), skin, { rot: [0, 0, -1.3], at: [0.29, 1.56, 0] }),
      tube([[0.2, 1.74, 0.1], [0.02, 1.8, 0.2], [-0.16, 1.62, 0.2], ...(short ? [[-0.17, 1.4, 0.1]] as const : [[-0.26, 1.25, 0.17], [-0.38, 0.85, 0.04]] as const)], hair, 6, 1.1), ...(beard ? [tube([[0.17, 1.47, 0.13], [0.2, 1.28, 0.09], [0.2, 1.12, 0.02]], hair, 5)] : []),
      ...both((z) => [ball(0.026, EYE, [0.243, 1.61, z * 0.08])]), ...arm(1, right, [0.02, 0.68, 0.56]), ...arm(-1, left, holds === 'bow' ? [0.3, 0.8, -0.58] : [0.02, 0.68, -0.56]),
      ...(holds === 'spear' ? [tube([[0.5, -1.55, 0.032, 0.58], [0.5, 2.1, 0.028, 0.58]], '#8a6a48', 4), part(new THREE.ConeGeometry(0.085, 0.42, 4), '#cfd4d8', { at: [0.5, 2.3, 0.58] })] : []),
      ...(holds === 'bow' ? [tube([[0.5, 1.72, 0.012, -0.5], [0.76, 1.4, 0.03, -0.5], [0.78, 0.85, 0.042, -0.5], [0.76, 0.3, 0.03, -0.5], [0.5, -0.02, 0.012, -0.5]], '#7b4a2c', 4), tube([[0.5, 1.7, 0.007, -0.5], [0.5, 0, 0.007, -0.5]], '#efe6d0', 3), tube([[-0.36, 0.55, 0.1, 0.12], [-0.3, 1.3, 0.12, -0.1]], '#7a4d33', 5)] : []),
    ],
  };
}
/** Each species of centaur in data/animals.ts looks like one of these. */
export const CENTAURS: Readonly<Record<string, Centaur>> = {
  centaur: { coat: '#8d5434', hair: '#2e211d', skin: '#c98e68', cloth: '#5d7f86', holds: 'spear', beard: true, short: true, marked: true },
  centaurArcher: { coat: '#c9b18c', hair: '#6b4028', skin: '#d6a07a', cloth: '#a3503d', holds: 'bow' },
  centaurElder: { coat: '#b9b4b0', hair: '#ece8e2', skin: '#b97f5c', cloth: '#c79a4a', beard: true },
  centaurGuard: { coat: '#54463f', hair: '#2e211d', skin: '#b97f5c', cloth: '#7d6a4a', holds: 'spear', beard: true, short: true },
  centaurYoung: { coat: '#a5683f', hair: '#6b4028', skin: '#d6a07a', cloth: '#a3503d' },
};
