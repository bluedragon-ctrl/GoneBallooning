import * as THREE from 'three';
import type { Species } from '../src/data/animals';
import { SPECIES } from '../src/data/animals';
import { both, EYE, tube } from '../src/render/animals/parts';
import { buildAnimal } from '../src/render/animals/models';
import { part, type Part, type Ring, type Triple } from '../src/render/geometry';

/** Drafts of the animals of the villages: models of the game in other colours and sizes. */
const of = (base: string, colors: Species['colors'], size: number, more: Partial<Species> = {}): Species => ({ ...SPECIES[base], colors, size, ...more });
export const TAME: Record<string, Species> = {
  cow: of('redCow', { coat: '#a8683c', dark: '#96592f', light: '#b87a4a' }, 0.86),
  paleCow: of('redCow', { coat: '#e6d9c0', dark: '#cdb999', light: '#efe6d2', nose: '#b98d7c' }, 0.86),
  goat: of('ibexDoe', { coat: '#efe9dc', belly: '#fbf7ee', dark: '#8d8073', horns: '#8a7a64', ridges: '#6f5c48' }, 0.68),
  kid: of('ibexKid', { coat: '#b98a5e', belly: '#ead9bd', dark: '#5c4334' }, 0.4),
  pig: of('piglet', { coat: '#e2a48f', stripes: '#e2a48f', tail: '#d0907b', ears: '#d0907b', snout: '#eebaa8', hooves: '#7a5548' }, 0.82),
  pigYoung: of('piglet', { coat: '#efb9a6', stripes: '#efb9a6', tail: '#e2a08c', ears: '#e2a08c', snout: '#f4cabb', hooves: '#7a5548' }, 0.38),
  dog: of('wolf', { coat: '#6d4a34', back: '#4c3226', belly: '#f0e4cc', eyes: '#2a1a14' }, 0.6),
  sheepdog: of('wolf', { coat: '#38343a', back: '#2a272d', belly: '#f2ece0', eyes: '#2a1a14' }, 0.62),
  whiteGoose: of('goose', { coat: '#f6f3ea', dark: '#e2ddd0', belly: '#fffdf6', bill: '#ea8f45', legs: '#e58a5a' }, 0.8),
  hen: of('snowGrouse', { coat: '#a8623a', breast: '#c07f4c', wings: '#8c4d2c', white: '#c07f4c', bill: '#e0b04a', legs: '#e0b04a', feet: '#d9a441', tail: '#5e3524' }, 0.72),
  whiteHen: of('snowGrouse', { coat: '#f3efe4', breast: '#fdfaf2', wings: '#e2dccd', white: '#fdfaf2', bill: '#e0b04a', legs: '#e0b04a', feet: '#d9a441', tail: '#d6cfbd' }, 0.72),
  cock: of('blackcock', { coat: '#b5562a', breast: '#7a3420', wings: '#d08a3c', white: '#2f5a4c', comb: '#e23a2c', bill: '#e0b04a', legs: '#e0b04a', feet: '#d9a441' }, 0.8),
  workHorse: of('chestnut', { coat: '#6d5344', mane: '#e8dcc2', light: '#f1e8d6', nose: '#4a3a34' }, 1.05),
};
export const tame = (id: string) => {
  const { root } = TAME[id] ? buildAnimal('village ' + id, TAME[id]) : buildAnimal(id, SPECIES[id]);
  root.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true; });
  return root;
};

/** One villager. All have the same simple body, so that they differ by clothes and by what they carry. */
export interface Villager {
  cloth: string; hose?: string; skin?: string; hair?: string;
  /** Long dress in place of tunic and legs. */
  dress?: boolean; apron?: string; beard?: string;
  hat?: 'straw' | 'hood' | 'coif' | 'cap'; hatColor?: string;
  /** Bare forearms. */
  bare?: boolean;
  /** Where the hands are, right then left: forward, height. */
  hands?: readonly [Triple, Triple];
  holds?: 'hoe' | 'basket' | 'hammer' | 'bucket' | 'stick' | 'crook';
  sits?: boolean; step?: number; size?: number;
}
const WOOD = '#8a6a48', IRON = '#7f858c', STRAWY = '#dcbd74', WICKER = '#b58a50', SHOE = '#4a3528';
const HANG: readonly [Triple, Triple] = [[0.06, 0.98, 0.4], [0.06, 0.98, -0.4]];
/** Faces +x and stands on y = 0, 2.3 m high like SCALE.person. */
export function villager(v: Villager): Part[] {
  const { cloth, hose = '#6d5a48', skin = '#e2ab84', hair = '#5a3d2a', hands = HANG, step = 0 } = v, down = v.sits ? -0.42 : 0, y = (h: number) => h + down;
  const limb = (path: readonly Ring[], c: string) => tube(path, c, 4);
  const arm = ([hx, hy, hz]: Triple, s: number) => {
    const from: Ring = [0, y(1.72), 0.11, s * 0.26], mid: Triple = [hx * 0.35 - 0.06, (y(1.72) + hy) / 2 - 0.02, s * 0.4], t = v.bare ? 0 : 0.7, wrist: Triple = [mid[0] + (hx - mid[0]) * t, mid[1] + (hy - mid[1]) * t, mid[2] + (hz - mid[2]) * t];
    return [limb(v.bare ? [from, [...mid.slice(0, 2), 0.1, mid[2]] as unknown as Ring] : [from, [mid[0], mid[1], 0.095, mid[2]], [wrist[0], wrist[1], 0.09, wrist[2]]], cloth), limb([[wrist[0], wrist[1], 0.065, wrist[2]], [hx, hy, 0.07, hz]], skin)];
  };
  const legs = v.sits
    ? both((s) => [limb([[0, 0.72, 0.15, s * 0.14], [0.5, 0.7, 0.12, s * 0.15], [0.52, 0.08, 0.09, s * 0.15]], v.dress ? cloth : hose), limb([[0.44, 0.06, 0.09, s * 0.15], [0.72, 0.05, 0.06, s * 0.16]], SHOE)])
    : v.dress ? both((s) => [limb([[-0.05, 0.06, 0.08, s * 0.12], [0.26, 0.05, 0.06, s * 0.13]], SHOE)])
    : both((s) => [limb([[0, 0.95, 0.15, s * 0.14], [s * step, 0.1, 0.09, s * 0.14]], hose), limb([[s * step - 0.08, 0.07, 0.09, s * 0.14], [s * step + 0.22, 0.05, 0.06, s * 0.15]], SHOE)]);
  const h: Triple = [0.03, y(2.02), 0], k = v.hatColor ?? STRAWY;
  return [
    ...legs, ...arm(hands[0], 1), ...arm(hands[1], -1),
    tube(v.sits ? [[0.06, 0.6, 0.27], [0.02, 0.85, 0.25], [0.04, y(1.62), 0.27], [0.02, y(1.86), 0.1]]
      : v.dress ? [[0, 0.1, 0.42], [0, 1.15, 0.22], [0, 1.62, 0.25], [0, 1.86, 0.1]] : [[0, 0.72, 0.31], [0, 1.12, 0.23], [0, 1.62, 0.27], [0, 1.86, 0.1]], cloth, 6, 1.2),
    ...(v.apron ? [tube(v.dress ? [[0.12, 0.3, 0.32], [0.05, 1.18, 0.2]] : [[0.08, 0.6, 0.28], [0.05, 1.15, 0.21], [0.06, 1.55, 0.23]], v.apron, 5, 0.95)] : v.sits ? [] : [tube([[0, 1.08, 0.255], [0, 1.18, 0.255]], '#4e382a', 6, 1.2)]),
    tube([[h[0], h[1] - 0.24, 0.09], [h[0] + 0.02, h[1] - 0.1, 0.17], [h[0] + 0.01, h[1] + 0.1, 0.19], [h[0] - 0.03, h[1] + 0.24, 0.09]], skin, 6),
    part(new THREE.ConeGeometry(0.04, 0.12, 3), skin, { rot: [0, 0, -1.4], at: [h[0] + 0.21, h[1] - 0.03, 0] }),
    ...both((s) => [part(new THREE.BoxGeometry(0.03, 0.05, 0.035), EYE, { at: [h[0] + 0.175, h[1] + 0.04, s * 0.075] })]),
    ...(v.beard ? [tube([[h[0] + 0.13, h[1] - 0.06, 0.12], [h[0] + 0.13, h[1] - 0.34, 0.03]], v.beard, 4)] : []),
    ...(v.hat === 'straw' ? [tube([[h[0], h[1] + 0.1, 0.42], [h[0], h[1] + 0.17, 0.22], [h[0] - 0.02, h[1] + 0.36, 0.1]], k, 7)]
      : v.hat === 'hood' ? [tube([[-0.02, h[1] - 0.32, 0.36], [-0.03, h[1] - 0.16, 0.2], [-0.05, h[1] + 0.08, 0.25], [-0.09, h[1] + 0.26, 0.15], [-0.32, h[1] + 0.2, 0.03]], k, 6)]
      : v.hat === 'coif' ? [tube([[-0.09, h[1] - 0.22, 0.17], [-0.07, h[1] + 0.07, 0.25], [-0.05, h[1] + 0.29, 0.13]], k, 6)]
      : v.hat === 'cap' ? [tube([[-0.02, h[1] + 0.07, 0.24], [-0.03, h[1] + 0.22, 0.24], [-0.06, h[1] + 0.3, 0.1]], k, 6)]
      : [tube([[-0.07, h[1] - 0.16, 0.16], [-0.06, h[1] + 0.09, 0.235], [-0.03, h[1] + 0.28, 0.12]], hair, 6)]),
    ...carried(v, hands),
  ];
}
function carried({ holds }: Villager, [[x, y, z]]: readonly [Triple, Triple]): Part[] {
  const pole = (a: Triple, b: Triple, r = 0.035) => tube([[a[0], a[1], r, a[2]], [b[0], b[1], r, b[2]]], WOOD, 3);
  switch (holds) {
    case 'hoe': return [pole([x - 0.35, y + 0.7, z], [x + 0.55, 0.12, z - 0.2]), part(new THREE.BoxGeometry(0.06, 0.28, 0.24), IRON, { rot: [0, 0, 0.5], at: [x + 0.5, 0.1, z - 0.2] })];
    case 'hammer': return [pole([x - 0.1, y - 0.04, z], [x + 0.34, y + 0.3, z]), part(new THREE.BoxGeometry(0.16, 0.16, 0.34), IRON, { rot: [0, 0, 0.7], at: [x + 0.34, y + 0.3, z] })];
    case 'stick': return [pole([x, y + 0.05, z], [x + 0.12, 0, z])];
    case 'crook': return [pole([x, 0, z], [x, 2.35, z]), tube([[x, 2.3, 0.035, z], [x + 0.1, 2.58, 0.035, z], [x + 0.28, 2.5, 0.03, z], [x + 0.26, 2.32, 0.02, z]], WOOD, 3)];
    case 'basket': return [tube([[x + 0.05, y - 0.16, 0.18], [x + 0.05, y + 0.06, 0.28]], WICKER, 7), ...[0, 1, 2].map((i) => part(new THREE.TetrahedronGeometry(0.14), ['#c8452f', '#d9a441', '#c8452f'][i], { at: [x + 0.05 + Math.cos(i * 2.1) * 0.11, y + 0.1, Math.sin(i * 2.1) * 0.12] }))];
    case 'bucket': return [tube([[x, y - 0.48, 0.13, z], [x, y - 0.18, 0.18, z]], WOOD, 6), part(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 6), '#6fa5b0', { at: [x, y - 0.17, z] }), tube([[x, y - 0.18, 0.012, z + 0.17], [x, y, 0.012, z], [x, y - 0.18, 0.012, z - 0.17]], IRON, 3)];
    default: return [];
  }
}
export const VILLAGERS: Record<string, Villager> = {
  farmer: { cloth: '#7d8a4e', hat: 'straw', holds: 'hoe', hands: [[0.36, 1.12, 0.2], [0.42, 0.98, -0.02]], beard: '#6b4a30' },
  woman: { cloth: '#9c4a3a', dress: true, apron: '#e9dfc8', hat: 'coif', hatColor: '#efe6d2', holds: 'basket', hands: [[0.4, 1.16, 0.22], [0.4, 1.16, -0.22]] },
  water: { cloth: '#4f6d86', dress: true, hat: 'hood', hatColor: '#c79a4a', holds: 'bucket', hands: [[0.05, 0.98, 0.44], [0.2, 1.1, -0.42]] },
  smith: { cloth: '#8d7a62', hose: '#4a4038', apron: '#6b4328', bare: true, hair: '#2e211d', beard: '#2e211d', holds: 'hammer', hands: [[0.42, 1.42, 0.38], [0.3, 1.1, -0.32]], skin: '#cf9670' },
  shepherd: { cloth: '#6b7a86', hose: '#7a6650', hat: 'hood', hatColor: '#6d4a34', holds: 'crook', hands: [[0.34, 1.38, 0.36], [0.06, 0.98, -0.4]], step: 0.18 },
  old: { cloth: '#6d5f7a', hat: 'cap', hatColor: '#8d3f34', beard: '#e6e0d4', sits: true, holds: 'stick', hands: [[0.62, 1.0, 0.12], [0.6, 0.98, -0.06]] },
  boy: { cloth: '#c79a4a', hose: '#5a6b52', hair: '#b5793f', step: 0.26, size: 0.62, hands: [[0.35, 1.35, 0.35], [-0.25, 1.1, -0.42]] },
  girl: { cloth: '#5f8a7a', dress: true, hair: '#8a5a34', size: 0.58, hands: [[0.3, 1.2, 0.3], [0.1, 1.0, -0.4]] },
};
