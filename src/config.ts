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
    near: 400,
    mid: 700,
    /** Milliseconds per frame spent on building new land. */
    buildMs: 5,
  },
  /** The player picks one. size = points of the shadow map to each side, reach = metres from the camera to where shadows end. */
  shadows: {
    low: { size: 2048, reach: 500, soft: false },
    medium: { size: 4096, reach: 900, soft: false },
    /** Shadows grow softer the farther they fall, see render/softShadows.ts. */
    high: { size: 4096, reach: 900, soft: true },
  },
  time: { dayMinutes: 20, startHour: 8 },
  weather: { minutes: [2.5, 5] as const, firstSeconds: 150, blendSeconds: 5 },
  /** heights = where each wind layer blows purely, farther apart higher up. veer = turn between layers in radians. */
  wind: { heights: [0, 45, 95, 155, 225, 305, 400], veer: 1.25 },
  /** How the land bends the wind. */
  relief: {
    /** Distance between map points, and how far around each one it looks for valley walls. */
    cell: 45,
    rings: [75, 160] as const,
    /** Share of the wind that a deep valley turns along itself. */
    follow: 0.92,
    /** Higher means slanting winds lose more speed when they turn into a valley. */
    calm: 0.12,
    /** Extra speed in the narrowest passes: 0.6 is 1.6 times as fast. */
    pass: 0.6,
    /** Part of the climb (or drop) of the slope that the air follows. Less sink than lift keeps mountains forgiving. */
    lift: 0.9,
    sink: 0.5,
    /** Most the air rises or sinks, m/s. */
    maxLift: 4,
    maxSink: 2,
    /** Slopes below gentle do nothing, from steep on they work fully. 1 is 45 degrees. */
    gentle: 0.08,
    steep: 0.3,
    /** Full lift up to this far above the ground, none from there on. */
    liftFull: 25,
    liftNone: 170,
  },
  /** Close to the ground the wind is calmer: share of it left at the ground, and the height from which it blows fully. */
  groundCalm: { left: 0.35, top: 15 },
  /** Sun-warmed air that rises over slopes facing the sun. */
  sunLift: {
    /** Fastest rise, m/s: on a steep slope that faces the sun, in the early afternoon under a clear sky. */
    most: 2.2,
    /** Slopes below gentle do nothing, from steep on they work fully. Lower than for the wind's lift, so that plain hills count. */
    gentle: 0.03,
    steep: 0.12,
    /** It reaches this far above the ground when the sun is weak, and when it is strongest. */
    low: 90,
    high: 230,
    /** Hours: it begins, is full, begins to fade, and is over. */
    from: 6,
    full: 12.5,
    fading: 15.5,
    over: 19,
    /** Higher means that clouds take more of it. */
    clouds: 1.5,
  },
  /** Wind rivers: narrow, fast streams at a certain height. Lengths in metres. */
  rivers: {
    speed: 25,
    /** Part of the weather's wind factor that rivers follow. */
    weather: 0.4,
    /** From the middle to the edge, sideways and up or down. Inside core (a share of that) they blow fully. */
    halfWidth: 75,
    halfHeight: 30,
    core: 0.45,
    /** How fast the air drifts from the sides towards the middle, m/s. It keeps the balloon in through the bends. */
    pull: 3,
    /** Between neighbours of one family. */
    spacing: 4500,
    /** How far they wind to the sides, and over what distance. bend / bendLength must stay below 0.3, or they form loops. */
    bend: 800,
    bendLength: 3500,
    /** The two families keep apart in height. Over plains the height varies by wave, over about waveLength. */
    heights: [{ plain: 115, wave: 25, mountain: 230 }, { plain: 210, wave: 22, mountain: 300 }],
    waveLength: 1300,
  },
  flight: {
    /** Cold, thin air weakens the burner: fully strong up to from, only the share left at high, and less above. A full blast then climbs to about high.
     *  Flying is meant to reach the top wind layer, 400 m. The rest is margin for rising air, and later for turbulence in storms. */
    thinAir: { from: 200, high: 450, left: 0.53 },
    /** Only a safety net. The burner gives up long before. */
    ceiling: 520,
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
  /** Mist on low land, only drawn. It gathers in calm nights and goes as the sun climbs. */
  mist: {
    /** Hours: it begins, is full, gets thinner, and is gone. */
    from: 20,
    full: 3,
    thinning: 7,
    over: 10,
    /** Per metre, where it lies: at water level, or on the ground in biomes with a `mist` of their own. */
    density: 0.02,
    /** Metres of height over which it thins to about a third. */
    depth: 12,
    /** Most of the view it can cover. */
    most: 0.85,
    /** Wind factors of the weather: up to calm it lies undisturbed, at windy none is left. */
    calm: 1,
    windy: 1.5,
  },
  /** Northern lights, on some clear nights. */
  aurora: {
    /** Share of the nights that have them. */
    odds: 0.33,
    /** Strength of the weakest and of the best. The larger rare, the fewer strong ones. */
    faint: 0.45,
    strong: 1.2,
    rare: 2,
    /** Hours: they begin, are full, get weaker, and are gone. */
    from: 21,
    full: 22.5,
    fading: 3.5,
    over: 4.6,
    /** Strength lost over warm land. More than strong, so none show there. */
    south: 1.25,
    /** How slowly they follow a change of the land below. */
    followSeconds: 8,
  },
  /** Ice at the edges of the picture high up, only drawn. It begins at from, above the wind rivers, and is full at flight.thinAir.high. */
  frost: {
    from: 330,
    /** From nothing to full, and back. */
    growSeconds: 18,
    meltSeconds: 11,
    /** Share of it that a blast of the burner melts, and about how long that lasts. */
    blastMelts: 0.6,
    blastSeconds: 6,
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
  /** Smoke of landmarks rises this fast (m/s), this far above where it begins. */
  smoke: { rise: 4, top: 190 },
  landmarks: {
    /** One of each rarity per map cell of this size. Bridges and boats come on top, with the cells of the common ones. */
    cell: { common: 1500, rare: 3000, legendary: 10000 },
    /** Looks per cell for a place that suits. */
    tries: 60,
    /** Least distance to a rarer landmark, and that of bridges and boats to any other. */
    apart: 450,
    apartWater: 170,
  },
  animals: {
    appear: 300, vanish: 420, herdChance: 0.5,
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
    /** Wind of this speed, m/s, is at about two thirds of its full loudness. */
    windSpeed: 12,
    /** Heard only, they do not move the balloon. Each stretch of this many seconds has a gust with this chance; how much louder and higher one sounds. */
    gusts: { every: 11, share: 0.7, loud: 1, high: 0.5 },
  },
  debugFastForward: 6,
};
