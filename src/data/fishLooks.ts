/** Shapes and colours of all fish. Made into models by src/render/animals/fish.ts. */
export interface Fish {
  back: string;
  side: string;
  belly: string;
  fins: string;
  /** Half the height of the body, and its width compared with that. A fish is 1 long. */
  tall: number;
  wide: number;
  /** Where it is thickest: 0 at the tail, 1 at the head. */
  thick?: number;
  /** A long, flat snout. */
  snout?: number;
  stripes?: string;
  dots?: string;
  whiskers?: boolean;
  /** How deep the tail is cut in. */
  fork?: number;
  /** The fin on its back. */
  dorsal?: readonly [from: number, to: number, high: number];
  /** Rows of bony plates. */
  plates?: string;
}

export const FISH_LOOKS = {
  bleak: { back: '#5f8f96', side: '#d9e6e6', belly: '#f4f6f2', fins: '#a9bcbc', tall: 0.105, wide: 0.6, fork: 0.12 },
  roach: { back: '#55706a', side: '#c4cfc6', belly: '#f0efe4', fins: '#e0573a', tall: 0.15, wide: 0.52, fork: 0.11 },
  perch: { back: '#4f6a3a', side: '#b3b565', belly: '#f1ecce', fins: '#ea6a34', tall: 0.155, wide: 0.55, stripes: '#33472c', dorsal: [0.42, 0.72, 0.13] },
  trout: { back: '#6b6a3c', side: '#cfa961', belly: '#f4e6bd', fins: '#b9713a', tall: 0.12, wide: 0.66, dots: '#c5402f' },
  /** In the red of autumn, when they go up the rivers. */
  salmon: { back: '#8f3230', side: '#d2503f', belly: '#eec0a4', fins: '#8b4a3a', tall: 0.13, wide: 0.6, fork: 0.06 },
  carp: { back: '#6f5a30', side: '#c0984a', belly: '#ecd9a0', fins: '#a86a36', tall: 0.17, wide: 0.7, dorsal: [0.3, 0.66, 0.1], fork: 0.1 },
  pike: { back: '#4a5c34', side: '#8a9a50', belly: '#eee8c4', fins: '#b06a3a', tall: 0.085, wide: 0.8, thick: 0.5, snout: 0.1, dots: '#d6d692', dorsal: [0.16, 0.27, 0.1] },
  sturgeon: { back: '#4d5560', side: '#7d8790', belly: '#e6e2d6', fins: '#5b636c', tall: 0.08, wide: 1, thick: 0.62, snout: 0.12, plates: '#c9cdc6', dorsal: [0.14, 0.24, 0.07] },
  catfish: { back: '#3f433c', side: '#5d6152', belly: '#d9cfae', fins: '#474a40', tall: 0.1, wide: 1.25, thick: 0.76, dots: '#75795f', whiskers: true, fork: 0, dorsal: [0.62, 0.68, 0.07] },
  koi: { back: '#f3ead9', side: '#f8f3e8', belly: '#ffffff', fins: '#fbf4e6', tall: 0.15, wide: 0.85, dorsal: [0.32, 0.68, 0.12], fork: 0.16, whiskers: true },
} satisfies Record<string, Fish>;

export type FishLook = keyof typeof FISH_LOOKS;
