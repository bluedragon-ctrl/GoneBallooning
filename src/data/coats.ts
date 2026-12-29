/*
 * The named colours of each animal model, with the colours it has when its species in animals.ts says nothing else. A species
 * changes them with `colors`, and `coats` gives one species several looks. A model gets all of its own names, so a new
 * colour for a part starts with a name here. Eyes are dark on all animals unless they are named.
 * One of a kind, and so without names: the giants, the pooka and the wind horse.
 */
export const COATS = {
  deer: { coat: '#a9643a', belly: '#f7e2c3', antlers: '#f7e2c3', spots: '#fff1d6', nose: '#2d1b1b', hooves: '#5b3527' },
  crane: { coat: '#e9eaee', tail: '#4b4a57', legs: '#4b4a57', bill: '#c9873e', crown: '#d8432f' },
  /** Also colours the storks in the air and on nests, which are not animals of the simulation. */
  stork: { coat: '#f4f1ea', wings: '#2f2d35', legs: '#e2492f', bill: '#e2492f' },
  heron: { coat: '#8f9ba8', wings: '#4a5462', neck: '#d8dcdf', head: '#eceded', crest: '#2f343c', legs: '#8a7a4e', bill: '#d9a441' },
  horse: { coat: '#8d5434', mane: '#2e211d', socks: '#f1ebe0', blaze: '#f4efe6', hooves: '#3a2a26' },
  sheep: { fleece: '#f3ecdf', face: '#40383a', eyes: '#f1d98a' },
  hare: { coat: '#a8825c', belly: '#efe3cf', tail: '#f7f1e6', ears: '#43312a', nose: '#6b3b33' },
  boar: { coat: '#5a4438', bristles: '#33261f', stripes: '#f0d3a0', tail: '#3a2b26', ears: '#3f2f28', legs: '#46342b', snout: '#a77b70', tusks: '#f7efdc', hooves: '#241a17' },
  /** ears are only their tips. */
  fox: { coat: '#d06f34', belly: '#f6ead6', legs: '#33241f', ears: '#33241f', nose: '#33241f' },
  bear: { coat: '#6b4a35', muzzle: '#b08a66', nose: '#241a17', feet: '#3f2c22' },
  /** dark: the hanging nose and the beard. */
  moose: { coat: '#5e4436', dark: '#3d2e29', legs: '#a99480', antlers: '#e3cfa8', hooves: '#2c211d' },
  wolf: { coat: '#8b8580', back: '#4f4c50', belly: '#d9d0c2', nose: '#1f1a1c', eyes: '#f0b63e' },
  grouse: { coat: '#434b58', head: '#2a2d36', breast: '#2f7565', wings: '#6d5140', spots: '#f4efe4', comb: '#e2432f', bill: '#efe2bd', legs: '#8d8078', feet: '#5b4c43' },
  blackGrouse: { coat: '#262a3a', breast: '#3c4c7a', wings: '#4b3e42', white: '#f6f3ec', comb: '#e8402f', bill: '#2a2526', legs: '#a89c90', feet: '#5b4c43' },
  squirrel: { coat: '#bd9559', belly: '#f0dcae', back: '#8a6840', nose: '#3a2620' },
  /** light: strands in the mane and tail, and the hair above the hooves. */
  pony: { coat: '#7b4a34', mane: '#d9bd8c', light: '#efdcb4', nose: '#4a3a34', hooves: '#33272a' },
  /** dark and light: the hanging hair. */
  cattle: { coat: '#b0602f', dark: '#8d4825', light: '#ca7d42', nose: '#d3a390', horns: '#eee0c2', tips: '#54453f', hooves: '#3a2c2a' },
  muskOx: { coat: '#4f382c', dark: '#35261f', light: '#8b6d54', nose: '#5b4a42', horns: '#d9cbb0', tips: '#3a302c', hooves: '#2a2220' },
  mammoth: { coat: '#6d4833', dark: '#4e3325', light: '#8a6145', skin: '#6a5348', tusks: '#f3e7cb', nails: '#c9b79c' },
  /** The hen of the black grouse in white; tail is only its outer feathers. */
  snowGrouse: { coat: '#f4f3ef', breast: '#ffffff', wings: '#e3e6e8', white: '#ffffff', comb: '#d9473a', bill: '#2a2526', legs: '#eceae4', feet: '#d8d3c9', tail: '#33343c' },
  bustard: { coat: '#b9723f', head: '#b9bcc0', belly: '#f4efe4', breast: '#c98a54', bars: '#5a3b2b', wings: '#a7653a', tips: '#4b3a34', whiskers: '#f8f5ec', bill: '#7d7a72', legs: '#8d8a80', feet: '#6f6c64' },
  viper: { coat: '#c3a673', bands: '#5e4632', belly: '#ead9b0', eyes: '#f0a63a', tongue: '#a03a3a' },
  chamois: { coat: '#b98250', belly: '#ecd5ab', dark: '#3d2a22', face: '#f6e7c8', horns: '#27201f' },
  /** ridges: across the horns of a buck. */
  ibex: { coat: '#8a705b', belly: '#dccbb0', dark: '#4c392f', horns: '#a08a6c', ridges: '#6f5c48' },
  marmot: { coat: '#94806c', belly: '#cf8f4e', dark: '#453733', muzzle: '#eadcc0' },
  centaur: { coat: '#8d5434', hair: '#2e211d', skin: '#c98e68', cloth: '#5d7f86' },
  antlered: { coat: '#a08c68' },
  /** The drake: the hen has the same model. band: the blue on its wings. */
  duck: { coat: '#c3c4c2', back: '#8d8378', breast: '#6e4030', head: '#2f7a58', collar: '#f7f4ec', bill: '#e0b43c', tail: '#2f2d35', band: '#4a66c4' },
  /** knob: the black on the bill. */
  swan: { coat: '#fbfaf5', shade: '#e9ebec', bill: '#ee8a3c', knob: '#2a2529' },
  goose: { coat: '#94877b', dark: '#5f544d', belly: '#d9d1c4', bill: '#ea8f45', legs: '#e58a5a' },
  pelican: { coat: '#fbf6ee', dark: '#3a3638', bill: '#efc04e', pouch: '#ee9440' },
  otter: { coat: '#6d4a34', belly: '#c9a98a', dark: '#573a29', nose: '#2a1c18' },
  beaver: { coat: '#7a4e30', dark: '#3b2c27', muzzle: '#a0714c', teeth: '#e8963c' },
  seal: { coat: '#7f8993', dark: '#5c6670', belly: '#c3c8ca', nose: '#26232a' },
  lanternMaw: {}, longNeck: {}, giantFish: {}, tortoise: {}, tree: {}, pooka: {}, mossback: {}, northernWolf: {}, windHorse: {}, serpent: {}, griffin: {},
} as const satisfies Readonly<Record<string, Readonly<Record<string, string>>>>;

/** All kinds of animal models. */
export type BodyKind = keyof typeof COATS;

type Names<K> = K extends BodyKind ? keyof (typeof COATS)[K] : never;
/** All colours of one kind of model. */
export type Palette<K extends BodyKind> = Readonly<Record<Names<K>, string>>;
/** The colours of a species that differ from those of its model. A test checks that its model has them. */
export type Colors = Readonly<Partial<Record<Names<BodyKind>, string>>>;

/** The same for birds that are only drawn. Storks have theirs above. How many there are, and where, is in smallLife.ts. */
export const AIR_COATS = {
  /** tail: also the tips of the wings. */
  skylark: { coat: '#a5835a', belly: '#f0e2c4', bill: '#c9a06a', wings: '#b8966a', tail: '#7d5f42' },
  jay: { coat: '#c08d7c', belly: '#e0bfb0', face: '#f0e2d8', crest: '#a87868', dark: '#2c2a31', blue: '#4c9be8', white: '#f7f3ec', legs: '#8a6a58' },
  raven: { coat: '#292b36', sheen: '#3b4260', bill: '#17181f', eyes: '#c9d2e8' },
  owl: { coat: '#7d5f43', dark: '#4c3a2c', pale: '#d2b487', bill: '#33302e', eyes: '#ff9a2e', pupils: '#100c0a' },
  eagle: { coat: '#5c3f2c', head: '#d09a4a', bill: '#e8b93e', wings: '#a87a42', dark: '#3a2922', tail: '#efe3cb' },
  fishingEagle: { coat: '#46352c', head: '#f8f4ea', bill: '#f0b32e', wings: '#5f493b', dark: '#2c2220', tail: '#f8f4ea' },
  buzzard: { coat: '#6e4a30', head: '#7d5638', bill: '#3a3230', cere: '#eac04a', wings: '#7f5a3b', pale: '#e8d6b4', dark: '#3b2a22', tail: '#b9946a' },
  albatross: { white: '#f7f5ee', black: '#2b2a30', grey: '#d9d6cf', pink: '#f0a898', tip: '#e8c06a' },
  beardedVulture: { rust: '#d9823a', cream: '#f0d9ae', slate: '#4a4c5a', dark: '#2a2a33', black: '#1d1a1c', bill: '#8d8a8c' },
  redKite: { red: '#b5522c', rust: '#d0703a', head: '#d8d2c6', dark: '#2e2422', brown: '#6b3b2a', pale: '#f4ead6', yellow: '#eac04a' },
  snowPetrel: { white: '#ffffff', shade: '#d5dfeb', black: '#1c1b22' },
  starling: { coat: '#33293a' },
} as const;
