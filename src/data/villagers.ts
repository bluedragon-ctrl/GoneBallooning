import type { Hours } from './animals';

/*
 * Who lives in the villages: the people, their clothes and their day, and which animals of animals.ts they keep. How they go
 * about is in src/sim/villageFolk.ts, the model of the people in src/render/villagers.ts (looks approved by the user).
 */

type Triple = readonly [number, number, number];
/** One villager. All have the same simple body, so that they differ by clothes and by what they carry. */
export interface Villager {
  cloth: string;
  hose?: string;
  skin?: string;
  hair?: string;
  /** A long dress in place of tunic and legs. */
  dress?: boolean;
  apron?: string;
  beard?: string;
  hat?: 'straw' | 'hood' | 'coif' | 'cap';
  hatColor?: string;
  /** Bare forearms. */
  bare?: boolean;
  /** Where the hands are, right then left: ahead, up, to the side. */
  hands?: readonly [Triple, Triple];
  holds?: 'hoe' | 'basket' | 'hammer' | 'bucket' | 'stick' | 'crook';
  /** Waves at the balloon. */
  waves?: boolean;
  size?: number;
}
export const VILLAGERS = {
  farmer: { cloth: '#7d8a4e', hat: 'straw', holds: 'hoe', hands: [[0.36, 1.12, 0.2], [0.42, 0.98, -0.02]], beard: '#6b4a30' },
  woman: { cloth: '#9c4a3a', dress: true, apron: '#e9dfc8', hat: 'coif', hatColor: '#efe6d2', holds: 'basket', hands: [[0.4, 1.16, 0.22], [0.4, 1.16, -0.22]] },
  water: { cloth: '#4f6d86', dress: true, hat: 'hood', hatColor: '#c79a4a', holds: 'bucket', hands: [[0.05, 0.98, 0.44], [0.2, 1.1, -0.42]] },
  smith: { cloth: '#8d7a62', hose: '#4a4038', apron: '#6b4328', bare: true, hair: '#2e211d', beard: '#2e211d', holds: 'hammer', hands: [[0.42, 1.42, 0.38], [0.3, 1.1, -0.32]], skin: '#cf9670' },
  shepherd: { cloth: '#6b7a86', hose: '#7a6650', hat: 'hood', hatColor: '#6d4a34', holds: 'crook', hands: [[0.34, 1.38, 0.36], [0.06, 0.98, -0.4]] },
  old: { cloth: '#6d5f7a', hat: 'cap', hatColor: '#8d3f34', beard: '#e6e0d4', holds: 'stick', hands: [[0.62, 1.0, 0.12], [0.6, 0.98, -0.06]] },
  boy: { cloth: '#c79a4a', hose: '#5a6b52', hair: '#b5793f', size: 0.62, hands: [[0.12, 1.02, 0.42], [-0.05, 1.0, -0.42]], waves: true },
  girl: { cloth: '#5f8a7a', dress: true, hair: '#8a5a34', size: 0.58, hands: [[0.12, 1.02, 0.42], [0.1, 1.0, -0.4]], waves: true },
} as const satisfies Record<string, Villager>;
export type Role = keyof typeof VILLAGERS;

/** Where people go: a field, the well, the stalls, another house, a garden, the pens, somewhere on the green; the smith and the old man on his bench have places of their own. */
export type Aim = 'field' | 'well' | 'stall' | 'door' | 'garden' | 'pen' | 'open' | 'forge' | 'bench';
interface Life {
  /** So many in each village; those without their place, such as the smith without a smithy, are not there. */
  many: number;
  /** Hours outside. Each has times of their own, up to half an hour later. */
  out: Hours;
  /** Hours for a meal at home. */
  noon?: Hours;
  /** What they do, and how often compared with the rest. */
  aims: readonly (readonly [Aim, number])[];
  /** Least and most seconds at a place. An hour of the game lasts 50. */
  stays: readonly [number, number];
  walk: number;
}
export const LIVES: Readonly<Record<Role, Life>> = {
  farmer: { many: 3, out: [6.6, 18.6], noon: [11.8, 13], aims: [['field', 6], ['pen', 1], ['open', 1]], stays: [45, 110], walk: 1.5 },
  woman: { many: 2, out: [7.4, 18.5], noon: [11.4, 12.6], aims: [['stall', 3], ['door', 3], ['garden', 3], ['open', 1]], stays: [14, 45], walk: 1.4 },
  water: { many: 1, out: [6.4, 18.8], aims: [['well', 3], ['door', 2]], stays: [10, 24], walk: 1.3 },
  smith: { many: 1, out: [7, 18.4], aims: [['forge', 1]], stays: [200, 400], walk: 1.5 },
  shepherd: { many: 1, out: [6, 18.9], aims: [['pen', 5], ['open', 1]], stays: [50, 120], walk: 1.4 },
  old: { many: 1, out: [9, 18], aims: [['bench', 1]], stays: [200, 400], walk: 0.8 },
  boy: { many: 2, out: [8, 18.6], noon: [12, 12.8], aims: [['open', 1]], stays: [1, 7], walk: 3 },
  girl: { many: 1, out: [8.2, 18.5], noon: [12, 12.8], aims: [['open', 5], ['pen', 1]], stays: [1, 8], walk: 2.8 },
};

export const FOLK = {
  /** Villages this close to the balloon are lived in, and forgotten farther away, metres. */
  appear: 640,
  vanish: 780,
  /** Seconds someone takes to go through a door. */
  door: 0.6,
  /** How many times faster they walk when it is time to go in. */
  hurry: 1.6,
  /** Everybody goes in while it rains or snows more than this, 0 to 1. */
  wet: 0.45,
  /** They stop and look up when the balloon is this close, along the ground and in height, and go on after so many seconds. Children look longer. It counts as gone, and may surprise them again, beyond `gone`. */
  looks: { near: 60, below: 45, seconds: [9, 18], child: 2.5, gone: 130 },
  /** Nobody walks closer than this to a basket near the ground, metres. */
  basket: 4,
} as const;

export type Pen = 'sheep' | 'goats' | 'cattle' | 'horses' | 'pigs';
/** Animals by the pen they are in: which, how many, and how large compared with others of their kind; the last one is young. Few looks in one village, because each costs draws. */
export const PENNED: Readonly<Record<Pen, readonly (readonly [id: string, many: number, size: number])[]>> = {
  sheep: [['sheep', 4, 1], ['sheep', 2, 0.6]], goats: [['goat', 3, 1], ['goat', 2, 0.6]],
  cattle: [['cow', 2, 1], ['cow', 1, 0.6]], horses: [['workHorse', 2, 1]], pigs: [['pig', 1, 1], ['pig', 3, 0.46]],
};
/** Half the size of each pen, metres. */
export const PEN_SIZE: Readonly<Record<Pen, readonly [number, number]>> = { sheep: [7.5, 5.5], goats: [6.5, 5], cattle: [8, 6], horses: [7.5, 5.5], pigs: [4.2, 3.4] };
/** Those that go free: around a door or on the green, up to so many metres from there, and the hours they are out; some of them have hours of their own. */
export const FREE: readonly { of: readonly (readonly [id: string, many: number, out?: Hours])[]; at: 'door' | 'open'; roam: number; out: Hours; share: number }[] = [
  { of: [['hen', 3], ['whiteHen', 2], ['cock', 1, [3.9, 19]]], at: 'door', roam: 6, out: [5.8, 19], share: 1 },
  { of: [['whiteGoose', 4]], at: 'open', roam: 8, out: [6.5, 18.8], share: 0.7 },
  { of: [['dog', 1]], at: 'door', roam: 11, out: [6, 21], share: 0.9 },
];
