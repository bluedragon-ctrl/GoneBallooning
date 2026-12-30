/**
 * All settings of light in one place: the sky by hour, sun and moon, day and night, and everything that glows.
 *
 * Where the formulas and the drawing are:
 *   sim/sun.ts            the way of sun and moon across the sky
 *   sim/daylight.ts       how much of the day it is, for lamps and for small animals
 *   render/sky.ts         sky, sun, and the light of sun and moon on the land
 *   render/nightSky/      stars, moon, planets and all else in the night sky; its settings are in nightSky.ts
 *   render/cloudShadows.ts   shadows of clouds on the land
 *   render/haze.ts        the glow around the sun, and the pink light on high ground
 *   render/landmarkView.ts, animalView.ts, wisps.ts, marshView.ts, balloonView.ts   lights at night
 *   render/fallsView.ts   rainbows in spray
 *   render/rainbowView.ts, showerView.ts   rainbow in the sky, and rain far away; when they show is in windAndWeather.ts
 *   render/sunFlare.ts    glare and spots when the sun is in the picture
 *   render/sunbeams.ts    sunbeams through gaps in the clouds
 *   render/dither.ts      fine noise against steps between shades
 *   render/auroraView.ts  northern lights; when they show is in windAndWeather.ts
 * Fire of every kind and its light are in fires.ts. Colours of single lights are with their landmark or animal: `glow`, `glows`. Shadows are quality steps, CFG.shadows.
 */

export interface SkyKey {
  hour: number;
  top: string;
  middle: string;
  /** Also the colour of the haze. */
  horizon: string;
  /** Sun or moon. */
  light: string;
  lightPower: number;
  /** Soft light from above and below. */
  above: string;
  below: string;
  softPower: number;
}

const k = (hour: number, top: string, middle: string, horizon: string, light: string, lightPower: number, above: string, below: string, softPower: number): SkyKey =>
  ({ hour, top, middle, horizon, light, lightPower, above, below, softPower });

/** Between two of these hours the colours blend. */
export const SKY: readonly SkyKey[] = [
  k(0, '#0b1533', '#16264d', '#27406b', '#9db8ff', 0.34, '#7f9ad8', '#232f42', 0.46),
  k(4.6, '#0b1533', '#1b2b55', '#33496f', '#9db8ff', 0.3, '#7f9ad8', '#232f42', 0.46),
  k(5.9, '#2f4a7d', '#a9718c', '#f2a07a', '#ff9d66', 0.34, '#d6a8b4', '#4d4a55', 0.54),
  k(7.4, '#4f95b8', '#f0c9a8', '#ffd9a6', '#ffd09a', 0.68, '#ffe9d2', '#7d7a63', 0.62),
  k(10, '#3d92c4', '#8cc8dc', '#cfe8e6', '#fff1d6', 0.74, '#f2f6f4', '#7d7f66', 0.64),
  k(15.5, '#3d92c4', '#93c8d8', '#dbe8dc', '#ffedcc', 0.74, '#f6f3ea', '#7d7f66', 0.64),
  k(18, '#4a93b2', '#f3cdb0', '#f9cf9c', '#ffcb88', 0.74, '#ffe6cc', '#7a7260', 0.6),
  k(19.3, '#3a4580', '#c2667a', '#f78f5e', '#ff7f4a', 0.42, '#e0a0a4', '#4d4455', 0.52),
  k(20.6, '#0f1b40', '#2a3363', '#4d4a78', '#9db8ff', 0.25, '#8a94cc', '#2a3044', 0.46),
  k(24, '#0b1533', '#16264d', '#27406b', '#9db8ff', 0.34, '#7f9ad8', '#232f42', 0.46),
];

/** Hours. Together they set the way of sun and moon. */
export const SUNRISE = 5.5;
export const SUNSET = 19.8;

/** Daylight runs from 0 at night to 1 by day. */
export const DAYLIGHT = {
  /** Hours in which it grows, and in which it goes. */
  dawn: [5, 7],
  dusk: [18.8, 20.6],
  /** Animals of the day come out between these two amounts of daylight, those of the night between the other two. */
  dayLife: [0.35, 0.6],
  nightLife: [0.35, 0.12],
} as const;

/** What the darkest clouds take away, as shares: colour of the sky, sunlight, soft light and stars. */
export const CLOUDS_TAKE = { colour: 0.85, sun: 0.85, soft: 0.22, stars: 0.95 };

/** Shadows of clouds on the land. */
export const CLOUD_SHADOW = {
  /** Share of the sunlight they take at most. The soft light stays, so they are never black. */
  takes: 0.75,
  /** They are so many times as wide as the clouds, which are drawn small. At their true size they would be specks. */
  wider: 2.8,
  /** Metres over which their edges fade, to each side. */
  soft: 28,
  /** Height of the sun or moon, 0 to 1, from which they show, and from which they are full. Lower light would throw them too far from their clouds. */
  low: [0.22, 0.45],
  /** Heights above water level between which they end: where the clouds are. */
  above: [190, 330],
  /** Painted anew once in so many frames. */
  every: 3,
} as const;

/** Glow in the sky and the haze around the sun, and around the moon. */
export const SKY_GLOW = { sun: 0.9, moon: 0.16 };

/** Light of a thin and of a full moon, as shares of the light of the night in SKY: on the land and around the moon, and the soft light from the whole sky. */
export const MOONLIGHT = { direct: [0.2, 1.7], soft: [0.78, 1.18] } as const;

/** Pink and orange light on high ground around sunrise and sunset. */
export const PEAK_GLOW = {
  /** Red, green and blue added at most, as shares of the ground's own colour. */
  color: [0.85, 0.3, 0.22],
  /** Hours: it begins, is full, fades, and is gone. */
  morning: [5.1, 5.7, 6.2, 7],
  evening: [18.4, 19.2, 19.7, 20.3],
  /** None below the first height, all of it above the second. */
  heights: [75, 140],
  /** Higher means that fewer clouds put it out. */
  clouds: 1.8,
} as const;

/** Light in the air around things that shine at night: how strong each is at its best. Colours that vary are with the landmark or animal. */
export const NIGHT_LIGHTS = {
  /** Windows, lanterns, runes and the like. They breathe a little. */
  lamp: { power: 0.022, breathe: 0.004 },
  /** Windows of villages: the panes themselves, how they look as they are lit, and the light around a house. */
  village: { pane: '#ffcb73', unlit: '#2b2521', forge: '#ff8a3c', color: '#ffb35c', power: 0.013 },
  /** By day one colour; at night it goes through the others and stays with each for some seconds. */
  magic: { power: 0.026, day: '#66c4b6', night: ['#22b8a0', '#3f74f0', '#8a45e0', '#e0458c', '#e89a28', '#46b850'], seconds: 12 },
  animal: { power: 0.026, wide: 13 },
  eyes: { power: 0.02 },
  wisp: { color: '#7fc8ff', core: '#eefcff', power: 0.022 },
  firefly: { color: '#ffc93c', core: '#fff2a0', power: 0.1 },
  /** Giant water lilies: the light around the flower, and how much the flower itself shines. */
  lily: { color: '#ff9fcb', power: 0.018, flower: '#c4688f' },
} as const;

/** The burner lights up the ground this many metres around, and the envelope from inside, by night and by day. */
export const BURNER_LIGHT = { color: '#ffa040', reach: 46, power: 1.6, envelope: '#ff8a3a', night: 0.34, day: 0.06 };

/** Colour that northern lights throw on the land, and how much of the soft light they tint. */
export const AURORA_LIGHT = { color: '#58d898', share: 0.45 };

/** Green mist over the Marshes. It shines a little, most of all low over the water. */
export const GREEN_MIST = { r: 0.24, g: 0.4, b: 0.28 };

/** Rainbow in the spray of a waterfall. Height of the sun, 0 to 1: it shows from the first on, is full between the middle two, and is gone at the last. far = metres. */
export const RAINBOW = { power: 0.2, sun: [0.04, 0.16, 0.6, 0.78], far: 420 } as const;

/** The great bow in the sky opposite the sun: how solid it looks at most, by sun, by moon and in mist. */
export const SKY_BOW = {
  sun: 0.3, moon: 0.17, mist: 0.6,
  /** Degrees around the point opposite the sun: the inner and the outer edge of the colours. */
  edge: [38.6, 43.2],
  /** From inside to outside. */
  bands: ['#9a7fe0', '#5f9cf0', '#62d6a8', '#f6ec7a', '#ffb45e', '#f77a6a'],
  pale: '#dfe8ff',
  /** The moon must be lit this much, 0 to 1: from the first on it shows, at the second it is full. */
  moonLit: [0.55, 0.85],
  /** Below the horizon drops need room before the ground: it shows where the ground is this many metres away, and is full at the second. */
  room: [130, 330],
} as const;

/** Rain far away: how solid its cloud and its rain look, and their colour as a share of the horizon's. Snow is paler. */
export const FAR_RAIN = { cloud: 0.66, rain: 0.55, tint: [0.5, 0.56, 0.66], snow: [0.82, 0.86, 0.93] } as const;

/** Lightning far away, by night: light added to the sky on its side, on all sides, and to the soft light on the land as a share. By day only `day` of it. */
export const LIGHTNING = { color: '#c2ccff', side: 0.8, all: 0.09, land: 0.5, day: 0.45 } as const;

/** Glare when the sun is in the picture, and spots on the line from it through the middle. Sizes are in half heights of the picture; along: 0 = at the sun, 1 = the middle, 2 = as far beyond it. */
export const SUN_FLARE = {
  glare: { size: 1.3, power: 0.26 },
  spots: [
    { along: 0.55, size: 0.05, power: 0.09, color: '#ffd9a0' },
    { along: 0.8, size: 0.1, power: 0.045, color: '#ffb48a' },
    { along: 1.3, size: 0.035, power: 0.1, color: '#a8e0c8' },
    { along: 1.55, size: 0.17, power: 0.04, color: '#9cc4f0' },
    { along: 1.95, size: 0.075, power: 0.06, color: '#d0a8e8' },
  ],
  /** What a high sun takes from it, as a share. */
  highTakes: 0.6,
  /** How slowly it follows when something moves in front of the sun. */
  seconds: 0.18,
} as const;

/** Sunbeams through gaps between clouds. Lengths in metres; beside and wide are times the size of the cloud, `far` is where they end. */
export const SUNBEAMS = {
  power: 0.55,
  /** One cloud in so many has a gap beside it, and so many beams at most. */
  every: 4, most: 40,
  far: 1900, long: 1000,
  beside: 13, wide: [6, 12],
  /** They show from the first value on, are full between the middle two, and gone at the last. */
  cover: [0.35, 0.55, 0.8, 0.98],
  dark: [0.06, 0.2, 0.35, 0.55],
  /** Height of the sun, 0 to 1: they show from the first on and are full at the second; between the other two a high sun takes the share highTakes. */
  sun: [0.08, 0.22, 0.5, 0.9], highTakes: 0.5,
  /** Strength with the sun behind you, as a share. */
  behind: 0.15,
  /** How fast gaps open and close. */
  pace: 0.12,
} as const;

/** Strength of the noise that hides steps between shades: one step of a screen's colours. */
export const DITHER = 1 / 255;

/** Clouds, smoke and spray let light through: the share of the horizon's colour they show even in the shade. */
export const LIT_THROUGH = { cloud: 0.36, smoke: 0.5, spray: 0.35 };
