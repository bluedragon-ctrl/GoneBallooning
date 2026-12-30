import { AIR, THIN_AIR, WET_BALLOON } from './data/windAndWeather';

/** Main tuning numbers. 1 unit = 1 m. */
export const CFG = {
  /** Simulation step in seconds. Drawing runs at its own pace. */
  step: 1 / 60,
  world: {
    chunk: 180,
    /** Terrain cells along one side of a chunk at the finest detail. */
    grid: 36,
    /** How far the land reaches on a clear day, and the least the player can lower it to. */
    view: 2500,
    viewLeast: 600,
    /** At the start the game shows once land is built this far, and the haze opens for the rest. From view on: once all of it is. */
    first: 700,
    near: 400,
    /** Land changes its detail only once it is this many metres past the limit, so that it does not flicker there. */
    slack: 25,
    mid: 700,
    /** Metres from the camera to the middle of a chunk from where its trees, their shadows, and its small plants have fewer facets. */
    plain: { trees: 300, shadows: 230, small: 230 },
    /** Milliseconds per frame spent on building new land; a little more where frames take long. */
    buildMs: 5,
    /** The same behind the starting screen, between two chances for the browser to answer. */
    openingMs: 200,
  },
  /** The player picks one. size = points of the shadow map to each side, reach = metres from the camera to where shadows end. */
  shadows: {
    low: { size: 2048, reach: 500, soft: false },
    medium: { size: 4096, reach: 900, soft: false },
    /** Shadows grow softer the farther they fall, see render/softShadows.ts. */
    high: { size: 4096, reach: 900, soft: true },
  },
  time: { dayMinutes: 20, startHour: 8 },
  /** Wind, weather and everything seen in the air: weather, wind, relief, groundCalm, sunLift, waves, roughAir, rivers, mist, aurora, frost and more. */
  ...AIR,
  flight: {
    thinAir: THIN_AIR,
    wetBalloon: WET_BALLOON,
    /** Only a safety net. The burner gives up long before, and all rising air ends below it. */
    ceiling: 600,
    /** Heat gained at full burner, and lost through the open vent, per second. */
    heatUp: 0.14,
    ventOut: 0.16,
    /** Share of the heat that fades per second. Higher means less climbing on after a burn. */
    cool: 0.12,
    minHeat: 0.2,
    maxHeat: 0.96,
    startHeat: 0.52,
    /** lift / climbDrag sets how fast a hot balloon climbs in the end. */
    lift: 20,
    climbDrag: 0.8,
    /** Part of the lever's way it moves per second while its key is held. */
    leverSpeed: 0.25,
    /** The middle of the lever keeps the balloon level at this height. */
    leverHeight: 100,
    /** How fast the difference to the wind dies out, per second. */
    windGrip: 0.55,
  },
  /** Touching ground, water, trees and rocks. Slowing down is in m/s per second, drag is a share per second. */
  landing: {
    /** The heavier (colder) the balloon, the harder the ground holds the basket. */
    friction: 0.8,
    /** Even a weightless basket scrapes a little. */
    scrape: 0.4,
    anchorGrip: 8,
    waterDrag: 1,
    /** Hits slower than soft do not bounce; faster ones give back this share of their speed. */
    soft: 2,
    bounce: 0.35,
    waterBounce: 0.1,
    /** Drag while the basket is deep in a treetop, and while the envelope brushes one. */
    branches: 2.5,
    brush: 0.5,
  },
  landmarks: {
    /** One of each rarity per map cell of this size. Bridges and boats come on top, with the cells of the common ones. */
    cell: { common: 1500, rare: 3000, legendary: 10000 },
    /** Looks per cell for a place that suits. */
    tries: 60,
    /** So many times more for rare ones on lakes and rivers, which cover little of the land. */
    waterTries: { rare: 5, legendary: 25 },
    /** Least distance to a rarer landmark, and that of bridges and boats to any other. */
    apart: 450,
    apartWater: 170,
  },
  animals: {
    appear: 600, vanish: 720, herdChance: 0.55,
    /** Drawn up to this far away, and in the looking glass as many times farther as it shows things closer. */
    shows: 420,
    /** Met farther away than this, metres, they grow to their size over so many seconds. They shrink again over the last part of the way to where they vanish. */
    grow: { beyond: 120, seconds: 1.5, shrinks: 0.92 },
    /** The very rare ones: one map cell of this size, the share of cells of each kind that hold one, and how far away they show. */
    giants: { cell: 3500, share: 0.6, appear: 1300, vanish: 1600 },
  },
  sound: {
    volume: 0.8,
    /** Loudness follows power to this exponent: higher makes the everyday flame quieter next to a full blast. */
    burnerCurve: 1.5,
    /** Burner and vent are half as loud from this many metres away. */
    burnerReach: 45,
    /** Mix of the burner: deep part, roar, and how much both flutter. */
    rumble: 3,
    roar: 0.9,
    flutter: 11,
    vent: 0.16,
    wind: 0.8,
    water: 0.55,
    /** A waterfall of this many metres is at its full loudness, and half as loud from this many metres away. */
    falls: { high: 45, reach: 70 },
    /**
     * Frogs of the marshes. hours: they begin, are all awake, tire, and are silent. After rain they call at any hour, for about `damp`
     * seconds; while it pours most are quiet. They are half as loud from `reach` metres above, and not heard above `high`.
     */
    frogs: { loud: 0.3, hours: [18.5, 20, 23.5, 25] as const, damp: 300, reach: 32, high: 130 },
    /** All calls of animals, and the bells of villages. Who calls, how often and how far it is heard is in src/data/calls.ts. */
    calls: 0.4,
    /** Rain: its rush all around, and its patter on the balloon, which is half as loud from `reach` metres away. Snow is silent. */
    rain: { rush: 0.11, patter: 0.5, reach: 12 },
    /** Thunder: its loudness close by, and from far away as a share of that. It follows its lightning at the speed of sound, m/s. */
    thunder: { loud: 1.5, far: 0.3, speed: 340, distances: [450, 4300] as const },
    /** The click of the camera. */
    shutter: 0.5,
    /** Wind of this speed, m/s, is at about two thirds of its full loudness. */
    windSpeed: 12,
    /** Heard only, they do not move the balloon. Each stretch of this many seconds has a gust with this chance; how much louder and higher one sounds. */
    gusts: { every: 11, share: 0.7, loud: 1, high: 0.5 },
  },
  /** The looking glass, see render/glass.ts. */
  glass: {
    /** How many times closer it shows things. */
    zoom: { least: 2, most: 8, start: 4 },
    /** Takes hold of an animal this close to the middle of the picture, as a share of half the picture's height. */
    takes: 0.25,
  },
  /** The camera, see render/photo.ts and ui/camera.ts. */
  camera: {
    /** At 1 it sees as wide as the view from the basket on a wide screen. The looking glass is the stronger of the two (decided by the user). */
    zoom: { least: 1, most: 6 },
    /** Every photo has this many pixels, whatever the screen. */
    width: 1620, height: 1080,
    /** The small picture that the album shows in its list. */
    thumb: { width: 360, height: 240 },
    /** Strength of the JPEG pictures, 0 to 1. A photo then takes about 60 to 300 kB. */
    quality: 0.88,
    /** The frame takes at most this share of the screen's height and width. */
    frame: { tall: 0.86, wide: 0.94 },
    /** The album keeps so many of the newest photos, and besides them all favourites. */
    keeps: 100,
  },
  debugFastForward: 6,
};
