/** The landing screen: what it says about the surroundings, and how it skips time. The list is made in src/ui/surroundings.ts, the screen in src/ui/landing.ts. */

/** The hours the player can skip to, and the names of their buttons. */
export const SKIP_TO = [
  { name: 'Morning', hour: 7 },
  { name: 'Noon', hour: 12 },
  { name: 'Evening', hour: 18.5 },
  { name: 'Night', hour: 22 },
] as const;

export const LANDING = {
  /** Real seconds a skip takes: at least so many, and so many more for each hour. */
  skip: { least: 2, perHour: 0.3 },
  /** An hour that is this close, or has only just passed, cannot be skipped to. */
  same: 0.5,
  /** A repair shorter than this is not offered, hours. */
  leastRepair: 0.05,
  /** While time is skipped, herds farther away than this are exchanged for those of the new hour, metres. */
  renewBeyond: 150,
  /** How far landmarks are told, how many of them, and how many kinds of animals. */
  reach: 1000,
  landmarks: 3,
  animals: 3,
  /** Rare landmarks and animals this close are named, because the player sees them anyway. Farther ones are only hinted at. */
  plain: 250,
  /** A village in the woods is hidden: farther away than that, only its smoke is told, and the direction. */
  smoke: 'Smoke above the trees to the',
  /** This close to the middle of a village one is in it. */
  inVillage: 90,
} as const;

/** What a herd is called, by its species. */
const HERDS: Readonly<Record<string, readonly string[]>> = {
  Deer: ['fawn', 'buck', 'doe'], Reindeer: ['reindeer'], Antelopes: ['antelope'], Cranes: ['crane'], Herons: ['heron'], Ducks: ['drake', 'duck'], Storks: ['stork'],
  Horses: ['bay', 'dun', 'grey', 'foal'], Ponies: ['duncoat', 'chestnut', 'darkPony', 'ponyFoal'], Sheep: ['sheep', 'darkSheep', 'lamb'], Hares: ['hare'], 'Wild boar': ['boar', 'piglet'],
  Foxes: ['fox', 'foxCub'], Bears: ['bear', 'bearCub'], 'Polar bears': ['polarBear', 'polarCub'], 'Arctic foxes': ['arcticFox'], 'White hares': ['whiteHare'], Moose: ['mooseBull', 'mooseCow', 'mooseCalf'],
  Wolves: ['wolf', 'darkWolf'], 'White wolves': ['whiteWolf'], Capercaillies: ['capercaillie'], 'Long-haired cattle': ['redCow', 'darkCow', 'cowCalf'], 'Black grouse': ['blackcock', 'greyhen'],
  'Ground squirrels': ['squirrel'], 'Great bustards': ['bustard'], Vipers: ['viper'], Cows: ['cow'], Goats: ['goat'], Pigs: ['pig'], 'Work horses': ['workHorse'], Dogs: ['dog'], 'White geese': ['whiteGoose'], Hens: ['hen', 'whiteHen', 'cock'],
  'Musk oxen': ['muskOx', 'muskCalf'], 'Snow grouse': ['snowGrouse'], Chamois: ['chamois', 'chamoisKid'],
  Ibex: ['ibexBuck', 'ibexDoe', 'ibexKid'], Marmots: ['marmot'], Swans: ['swan', 'cob', 'cygnet'], 'Grey geese': ['goose'], Pelicans: ['pelican'], Otters: ['otter', 'otterAfloat'], Beavers: ['beaver'], Seals: ['seal', 'sealPup'],
};
export const HERD_NAMES: ReadonlyMap<string, string> = new Map(Object.entries(HERDS).flatMap(([name, ids]) => ids.map((id) => [id, name] as const)));
/** Never told by name from afar, like the giants. */
export const RARE_ANIMALS: readonly string[] = ['whiteStag', 'whiteCrane', 'pooka', 'windHorse'];
