export interface Species {
  name: string;
  body: 'deer' | 'crane';
  coat?: string;
  size: number;
  antlers?: boolean;
  spots?: boolean;
  /** Lowest ground it walks on; below 0 it wades. */
  lowest: number;
  walk: number;
  run: number;
}

const deer = { body: 'deer', lowest: 0.7, walk: 1.4, run: 9 } as const;

export const SPECIES: Readonly<Record<string, Species>> = {
  fawn: { ...deer, name: 'Fawn', coat: '#cf8a4e', size: 0.85, spots: true },
  buck: { ...deer, name: 'Buck', coat: '#a9643a', size: 1.5, antlers: true },
  doe: { ...deer, name: 'Doe', coat: '#bd7644', size: 1.32 },
  reindeer: { ...deer, name: 'Reindeer', coat: '#8d7f78', size: 1.4, antlers: true },
  antelope: { ...deer, name: 'Antelope', coat: '#d9a55c', size: 1.15 },
  crane: { name: 'Crane', body: 'crane', size: 1.25, lowest: -0.35, walk: 1.4, run: 9 },
};
