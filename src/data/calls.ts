import type { Hours } from './animals';

/**
 * Which animals call, how often, and how far they are heard. How a call sounds is in src/sound/callSounds.ts, who calls
 * right now is decided by src/sound/callers.ts, and src/sound/callPlayer.ts plays it. Loudness of all: CFG.sound.calls.
 */

export type CallId = 'sheep' | 'lamb' | 'cow' | 'whinny' | 'snort' | 'wolf' | 'pack' | 'eagleOwl' | 'tawnyOwl' | 'raven' | 'duck' | 'goose' | 'crane' | 'skylark'
  | 'stag' | 'bark' | 'mooseCow' | 'boar' | 'piglet' | 'marmot' | 'grouse' | 'hiss' | 'jay' | 'fishingEagle' | 'goldenEagle' | 'swan' | 'seal' | 'stork' | 'mooseBull' | 'mooseBullNasal' | 'wings' | 'heavyWings'
  | 'mammothRumble' | 'mammothTrumpet' | 'mammothTrumpetDeep' | 'mammothCalf' | 'mammothCalfDeep' | 'griffin' | 'northernWolf' | 'longNeck' | 'lanternBeast' | 'grovewalker'
  | 'henCluck' | 'henCackle' | 'cockBright' | 'cockHoarse' | 'dogLarge' | 'dogSmall' | 'goatSoft' | 'goatNasal' | 'pigCalm' | 'pigSqueal'
  | 'bellSmall' | 'bellMiddle' | 'bellDeep' | 'ringSmall' | 'ringMiddle' | 'ringDeep' | 'bellPair';

/** Metres from the ear beyond which a call is not heard, in height too, and its loudness close by. */
export const CALLS: Readonly<Record<CallId, { reach: number; loud: number }>> = {
  sheep: { reach: 160, loud: 0.8 },
  lamb: { reach: 140, loud: 0.65 },
  cow: { reach: 190, loud: 1 },
  whinny: { reach: 190, loud: 0.85 },
  snort: { reach: 70, loud: 0.6 },
  wolf: { reach: 600, loud: 1 },
  pack: { reach: 600, loud: 1 },
  eagleOwl: { reach: 190, loud: 0.8 },
  tawnyOwl: { reach: 190, loud: 0.75 },
  raven: { reach: 180, loud: 0.8 },
  duck: { reach: 150, loud: 0.75 },
  goose: { reach: 300, loud: 0.9 },
  crane: { reach: 300, loud: 0.9 },
  skylark: { reach: 150, loud: 0.4 },
  stag: { reach: 350, loud: 1 },
  bark: { reach: 170, loud: 0.7 },
  mooseCow: { reach: 280, loud: 0.85 },
  boar: { reach: 90, loud: 0.7 },
  piglet: { reach: 110, loud: 0.5 },
  marmot: { reach: 280, loud: 0.6 },
  grouse: { reach: 220, loud: 0.7 },
  hiss: { reach: 110, loud: 0.5 },
  jay: { reach: 170, loud: 0.65 },
  fishingEagle: { reach: 280, loud: 0.7 },
  goldenEagle: { reach: 350, loud: 0.7 },
  swan: { reach: 250, loud: 0.85 },
  seal: { reach: 220, loud: 0.8 },
  stork: { reach: 160, loud: 0.65 },
  mooseBull: { reach: 200, loud: 0.85 },
  mooseBullNasal: { reach: 200, loud: 0.85 },
  wings: { reach: 110, loud: 0.6 },
  heavyWings: { reach: 130, loud: 0.75 },
  mammothRumble: { reach: 260, loud: 1 },
  mammothTrumpet: { reach: 450, loud: 1.35 },
  mammothTrumpetDeep: { reach: 450, loud: 1.35 },
  mammothCalf: { reach: 240, loud: 1 },
  mammothCalfDeep: { reach: 240, loud: 1 },
  griffin: { reach: 350, loud: 1 },
  northernWolf: { reach: 600, loud: 1 },
  longNeck: { reach: 450, loud: 0.9 },
  lanternBeast: { reach: 260, loud: 0.7 },
  grovewalker: { reach: 300, loud: 0.9 },
  henCluck: { reach: 70, loud: 0.4 },
  henCackle: { reach: 130, loud: 0.6 },
  cockBright: { reach: 380, loud: 0.85 },
  cockHoarse: { reach: 380, loud: 0.85 },
  dogLarge: { reach: 260, loud: 0.85 },
  dogSmall: { reach: 260, loud: 0.8 },
  goatSoft: { reach: 150, loud: 0.7 },
  goatNasal: { reach: 150, loud: 0.75 },
  pigCalm: { reach: 90, loud: 0.65 },
  pigSqueal: { reach: 120, loud: 0.65 },
  // the bells of the villages are played like calls; when they ring is in BELLS in villages.ts
  bellSmall: { reach: 900, loud: 0.8 },
  bellMiddle: { reach: 900, loud: 0.85 },
  bellDeep: { reach: 900, loud: 0.9 },
  ringSmall: { reach: 900, loud: 0.8 },
  ringMiddle: { reach: 900, loud: 0.85 },
  ringDeep: { reach: 900, loud: 0.9 },
  bellPair: { reach: 900, loud: 0.85 },
};

export interface CallHabit {
  /** Its calls and how often each is chosen. least = only if so many of the herd can call it. */
  calls: readonly (readonly [call: CallId, share: number, least?: number])[];
  /** Seconds from one call of the herd to the next. */
  every: readonly [least: number, most: number];
  hours?: Hours;
  /** Outside these hours it waits so many times longer. */
  keen?: { hours: Hours; else: number };
  /** Each animal keeps to one of the calls, its own voice. */
  own?: boolean;
  /** Calls in its own time, whatever the rest of its herd does. */
  apart?: boolean;
  /** What animals of less than YOUNG of the usual size call instead. */
  young?: CallId;
  /** Calls more often while the ear is this near, metres, but only for so many seconds after it came. A blast of the burner stirs it anew, also from farther off. */
  stirs?: { near: number; every: readonly [least: number, most: number]; lasts: number };
  /** Goes on without a pause, so it does not keep others silent, and only the nearest one sings. */
  song?: boolean;
  /** Calls as it flees into the air or its burrow. All others flee without a call. */
  warns?: boolean;
  /** Its wings, heard once as the herd bursts up. */
  bursts?: CallId;
}

/** Share of the size of its species below which an animal has the voice of a young one. */
export const YOUNG = 0.75;

const HERD = [15, 40] as const, DAY: Hours = [5, 21.5];
const sheep: CallHabit = { calls: [['sheep', 1]], every: HERD, hours: DAY, young: 'lamb' };
const cow: CallHabit = { calls: [['cow', 1]], every: HERD, hours: DAY };
const horse: CallHabit = { calls: [['whinny', 2], ['snort', 3]], every: HERD, hours: DAY };
const wolf: CallHabit = { calls: [['wolf', 1], ['pack', 1, 3]], every: [35, 80], hours: [19.5, 5.5] };
const duck: CallHabit = { calls: [['duck', 1]], every: HERD, warns: true };
const crane: CallHabit = { calls: [['crane', 1]], every: HERD, hours: DAY };
const swan: CallHabit = { calls: [['swan', 1]], every: HERD, hours: DAY };
/** Stags roar from dusk until the morning. */
const stag: CallHabit = { calls: [['stag', 1]], every: [40, 90], hours: [17.5, 8.5] };

const mammoth: CallHabit = { calls: [['mammothRumble', 4], ['mammothTrumpet', 1], ['mammothTrumpetDeep', 1]], every: [20, 45] };

const hen: CallHabit = { calls: [['henCluck', 5], ['henCackle', 1]], every: [10, 28], hours: DAY };

/** By species of src/data/animals.ts. All others are silent. */
export const HERD_CALLS: Readonly<Record<string, CallHabit>> = {
  sheep, darkSheep: sheep, lamb: { ...sheep, calls: [['lamb', 1]] },
  redCow: cow, darkCow: cow,
  bay: horse, dun: horse, grey: horse, duncoat: horse, chestnut: horse, darkPony: horse,
  wolf, darkWolf: wolf, whiteWolf: wolf,
  drake: duck, duck,
  goose: { calls: [['goose', 1]], every: HERD, hours: DAY, warns: true },
  crane, whiteCrane: crane,
  buck: stag, whiteStag: stag,
  doe: { calls: [['bark', 1]], every: [70, 150] },
  mooseCow: { calls: [['mooseCow', 1]], every: [25, 60] },
  boar: { calls: [['boar', 1]], every: HERD }, piglet: { calls: [['piglet', 1]], every: HERD },
  marmot: { calls: [['marmot', 1]], every: [20, 50], warns: true },
  mooseBull: { calls: [['mooseBull', 1], ['mooseBullNasal', 1]], every: [25, 60] },
  blackcock: { calls: [['grouse', 3], ['hiss', 1]], every: HERD, bursts: 'wings' },
  greyhen: { calls: [], every: HERD, bursts: 'wings' }, snowGrouse: { calls: [], every: HERD, bursts: 'wings' },
  capercaillie: { calls: [], every: HERD, bursts: 'heavyWings' },
  swan, cob: swan,
  seal: { calls: [['seal', 1]], every: [20, 50] },
  stork: { calls: [['stork', 1]], every: [20, 50], hours: DAY },
  // in the villages
  cow, workHorse: horse, hen, whiteHen: hen,
  cock: { calls: [['cockBright', 1], ['cockHoarse', 1]], every: [14, 35], hours: [4, 19], keen: { hours: [4, 8], else: 5 }, own: true, apart: true },
  dog: { calls: [['dogLarge', 1], ['dogSmall', 1]], every: [45, 110], stirs: { near: 70, every: [6, 14], lasts: 40 }, own: true },
  whiteGoose: { calls: [['goose', 1]], every: HERD, hours: DAY, warns: true },
  goat: { calls: [['goatSoft', 1], ['goatNasal', 1]], every: HERD, hours: DAY, own: true, young: 'goatSoft' },
  pig: { calls: [['pigCalm', 3], ['pigSqueal', 1]], every: HERD, hours: DAY, young: 'piglet' },
  // the rare ones are only about at their own hours, see GIANTS
  mammoth, mammothCow: mammoth, mammothRed: mammoth, mammothCalf: { calls: [['mammothCalf', 1], ['mammothCalfDeep', 1]], every: [20, 45] },
  griffin: { calls: [['griffin', 1]], every: [25, 60] },
  northernWolf: { calls: [['northernWolf', 1]], every: [40, 90] },
  longNeck: { calls: [['longNeck', 1]], every: [30, 70] },
  lanternMaw: { calls: [['lanternBeast', 1]], every: [25, 60] },
  grovewalker: { calls: [['grovewalker', 1]], every: [25, 60] },
};

/** Birds that are only drawn. They are out at their own hours, see smallLife.ts. */
export const BIRD_CALLS = {
  eagleOwl: { calls: [['eagleOwl', 1]], every: [14, 30] },
  tawnyOwl: { calls: [['tawnyOwl', 1]], every: [16, 34] },
  raven: { calls: [['raven', 1]], every: [18, 45] },
  skylark: { calls: [['skylark', 1]], every: [7.2, 8.5], song: true },
  jay: { calls: [['jay', 1]], every: [16, 40] },
  /** At its nest. */
  stork: { calls: [['stork', 1]], every: [25, 60] },
  fishingEagle: { calls: [['fishingEagle', 1]], every: [25, 60] },
  goldenEagle: { calls: [['goldenEagle', 1]], every: [30, 70] },
} as const satisfies Record<string, CallHabit>;

/** A herd that warns calls at once as it flees and again after so many seconds, until it is down or hidden. */
export const ALARM = [1.2, 3] as const;
/** Between the calls of different herds there are at least so many seconds. */
export const PAUSE = [2.5, 6] as const;
