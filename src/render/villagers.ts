import * as THREE from 'three';
import { VILLAGERS, type Role, type Villager } from '../data/villagers';
import { both, EYE, tube } from './animals/parts';
import { merge, part, type Part, type Ring, type Triple } from './geometry';

/*
 * The people of the villages (looks approved by the user): one simple body in different clothes, 2.3 m high like
 * SCALE.person, facing +x. Who wears what is in data/villagers.ts.
 */

const WOOD = '#8a6a48', IRON = '#7f858c', STRAW = '#dcbd74', WICKER = '#b58a50', SHOE = '#4a3528';
const HANG: readonly [Triple, Triple] = [[0.06, 0.98, 0.4], [0.06, 0.98, -0.4]];
/** Where the legs turn, and the arm that waves. */
export const HIP = 0.95;
export const SHOULDER: Triple = [0, 1.7, 0.26];

const limb = (path: readonly Ring[], c: string) => tube(path, c, 4);

/** One leg, from the hip down. */
const leg = ({ hose = '#6d5a48' }: Villager): Part[] => [limb([[0, 0, 0.15], [0, 0.1 - HIP, 0.09]], hose), limb([[-0.08, 0.07 - HIP, 0.09], [0.22, 0.05 - HIP, 0.06]], SHOE)];
/** An arm stretched up, from the shoulder. */
const arm = ({ cloth, skin = '#e2ab84' }: Villager): Part[] => [limb([[0, -0.05, 0.11], [0.03, 0.5, 0.09]], cloth), limb([[0.03, 0.5, 0.065], [0.05, 0.72, 0.07]], skin)];

/** All but the legs of those who show them. up: one arm is left out, because it waves. */
function body(v: Villager, sits: boolean, up = false): Part[] {
  const { cloth, hose = '#6d5a48', skin = '#e2ab84', hair = '#5a3d2a', hands = HANG } = v, down = sits ? -0.42 : 0, y = (h: number) => h + down;
  const arms = ([hx, hy, hz]: Triple, s: number) => {
    const from: Ring = [0, y(1.72), 0.11, s * 0.26], mid: Triple = [hx * 0.35 - 0.06, (y(1.72) + hy) / 2 - 0.02, s * 0.4], t = v.bare ? 0 : 0.7, wrist = mid.map((m, i) => m + ([hx, hy, hz][i] - m) * t);
    return [limb([from, [mid[0], mid[1], 0.095, mid[2]], ...(v.bare ? [] : [[wrist[0], wrist[1], 0.09, wrist[2]] as Ring])], cloth), limb([[wrist[0], wrist[1], 0.065, wrist[2]], [hx, hy, 0.07, hz]], skin)];
  };
  const h: Triple = [0.03, y(2.02), 0], k = v.hatColor ?? STRAW;
  return [
    ...(sits ? both((s) => [limb([[0, 0.72, 0.15, s * 0.14], [0.5, 0.7, 0.12, s * 0.15], [0.52, 0.08, 0.09, s * 0.15]], hose), limb([[0.44, 0.06, 0.09, s * 0.15], [0.72, 0.05, 0.06, s * 0.16]], SHOE)])
      : v.dress ? both((s) => [limb([[-0.05, 0.06, 0.08, s * 0.12], [0.26, 0.05, 0.06, s * 0.13]], SHOE)]) : []),
    ...(up ? [] : arms(hands[0], 1)), ...arms(hands[1], -1),
    tube(sits ? [[0.06, 0.6, 0.27], [0.02, 0.85, 0.25], [0.04, y(1.62), 0.27], [0.02, y(1.86), 0.1]]
      : v.dress ? [[0, 0.1, 0.42], [0, 1.15, 0.22], [0, 1.62, 0.25], [0, 1.86, 0.1]] : [[0, 0.72, 0.31], [0, 1.12, 0.23], [0, 1.62, 0.27], [0, 1.86, 0.1]], cloth, 6, 1.2),
    ...(v.apron ? [tube(v.dress ? [[0.12, 0.3, 0.32], [0.05, 1.18, 0.2]] : [[0.08, 0.6, 0.28], [0.05, 1.15, 0.21], [0.06, 1.55, 0.23]], v.apron, 5, 0.95)] : sits ? [] : [tube([[0, 1.08, 0.255], [0, 1.18, 0.255]], '#4e382a', 6, 1.2)]),
    tube([[h[0], h[1] - 0.24, 0.09], [h[0] + 0.02, h[1] - 0.1, 0.17], [h[0] + 0.01, h[1] + 0.1, 0.19], [h[0] - 0.03, h[1] + 0.24, 0.09]], skin, 6),
    part(new THREE.ConeGeometry(0.04, 0.12, 3), skin, { rot: [0, 0, -1.4], at: [h[0] + 0.21, h[1] - 0.03, 0] }),
    ...both((s) => [part(new THREE.BoxGeometry(0.03, 0.05, 0.035), EYE, { at: [h[0] + 0.175, h[1] + 0.04, s * 0.075] })]),
    ...(v.beard ? [tube([[h[0] + 0.13, h[1] - 0.06, 0.12], [h[0] + 0.13, h[1] - 0.34, 0.03]], v.beard, 4)] : []),
    headgear(v, h[1], k, hair),
    ...carried(v, hands[0]),
  ];
}

function headgear({ hat }: Villager, y: number, k: string, hair: string): Part {
  switch (hat) {
    case 'straw': return tube([[0.03, y + 0.1, 0.42], [0.03, y + 0.17, 0.22], [0.01, y + 0.36, 0.1]], k, 7);
    case 'hood': return tube([[-0.02, y - 0.32, 0.36], [-0.03, y - 0.16, 0.2], [-0.05, y + 0.08, 0.25], [-0.09, y + 0.26, 0.15], [-0.32, y + 0.2, 0.03]], k, 6);
    case 'coif': return tube([[-0.09, y - 0.22, 0.17], [-0.07, y + 0.07, 0.25], [-0.05, y + 0.29, 0.13]], k, 6);
    case 'cap': return tube([[-0.02, y + 0.07, 0.24], [-0.03, y + 0.22, 0.24], [-0.06, y + 0.3, 0.1]], k, 6);
    default: return tube([[-0.07, y - 0.16, 0.16], [-0.06, y + 0.09, 0.235], [-0.03, y + 0.28, 0.12]], hair, 6);
  }
}

/** What is in the right hand, or in both. */
function carried({ holds }: Villager, [x, y, z]: Triple): Part[] {
  const pole = (a: Triple, b: Triple, r = 0.035) => tube([[a[0], a[1], r, a[2]], [b[0], b[1], r, b[2]]], WOOD, 3);
  switch (holds) {
    case 'hoe': return [pole([x - 0.35, y + 0.7, z], [x + 0.55, 0.12, z - 0.2]), part(new THREE.BoxGeometry(0.06, 0.28, 0.24), IRON, { rot: [0, 0, 0.5], at: [x + 0.5, 0.1, z - 0.2] })];
    case 'hammer': return [pole([x - 0.1, y - 0.04, z], [x + 0.34, y + 0.3, z]), part(new THREE.BoxGeometry(0.16, 0.16, 0.34), IRON, { rot: [0, 0, 0.7], at: [x + 0.34, y + 0.3, z] })];
    case 'stick': return [pole([x, y + 0.05, z], [x + 0.12, 0, z])];
    case 'crook': return [pole([x, 0, z], [x, 2.35, z]), tube([[x, 2.3, 0.035, z], [x + 0.1, 2.58, 0.035, z], [x + 0.28, 2.5, 0.03, z], [x + 0.26, 2.32, 0.02, z]], WOOD, 3)];
    case 'basket': return [tube([[x + 0.05, y - 0.16, 0.18], [x + 0.05, y + 0.06, 0.28]], WICKER, 7), ...['#c8452f', '#d9a441', '#c8452f'].map((c, i) => part(new THREE.TetrahedronGeometry(0.14), c, { at: [x + 0.05 + Math.cos(i * 2.1) * 0.11, y + 0.1, Math.sin(i * 2.1) * 0.12] }))];
    case 'bucket': return [tube([[x, y - 0.48, 0.13, z], [x, y - 0.18, 0.18, z]], WOOD, 6), part(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 6), '#6fa5b0', { at: [x, y - 0.17, z] }), tube([[x, y - 0.18, 0.012, z + 0.17], [x, y, 0.012, z], [x, y - 0.18, 0.012, z - 0.17]], IRON, 3)];
    default: return [];
  }
}

export type Figure = 'stands' | 'sits' | 'waves';
/** Geometry of each figure, leg and waving arm, made once. */
const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, parts: () => Part[]) => made.get(key) ?? made.set(key, merge(parts())).get(key)!;
export const figure = (role: Role, f: Figure): THREE.BufferGeometry => once(`${role} ${f}`, () => body(VILLAGERS[role], f === 'sits', f === 'waves'));
export const legOf = (role: Role): THREE.BufferGeometry | null => ('dress' in VILLAGERS[role] ? null : once(`${role} leg`, () => leg(VILLAGERS[role])));
export const armOf = (role: Role): THREE.BufferGeometry => once(`${role} arm`, () => arm(VILLAGERS[role]));
