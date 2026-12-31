/**
 * All settings of wind and weather in one place: numbers, names and kinds of weather.
 *
 * The rules in words are in docs/wind-bible.md for all wind and docs/weather.md for the rest; change both in the same commit. The formulas are in src/sim/:
 *   wind.ts        the layers of the free wind
 *   relief.ts      what the land does to it: valleys, passes, slope lift, and sun lift with sun.ts
 *   dailyWind.ts   the hours of the night and day wind, and how they change the speed of the wind over flat land; relief.ts knows where they blow
 *   lakeBreeze.ts  the wind at the shores of large lakes
 *   groundAir.ts   what kind of ground lies below: how far the sun warms it, and how it slows the low wind. Each biome's own is `air` in biomes.ts
 *   waves.ts       mountain waves, high above the highest tops
 *   gustFront.ts   the band of strong wind that announces a storm
 *   roughAir.ts    storm updrafts, bumps in storms, behind tops and in passes, and sinking gusts behind steep slopes
 *   rivers.ts      wind rivers
 *   simulation.ts  windAt() puts all of these together, and groundCalm()
 *   flight.ts      thin air
 *   weather.ts     which weather comes when, and snow.ts where rain falls as snow
 *   showers.ts     rain seen from afar, distant lightning, and when a rainbow stands
 *   effects.ts     which wind effects are named
 *   mountainAir.ts, peaks.ts, aurora.ts   sights that do not move the balloon
 * Mist and haze are drawn by src/render/: haze.ts (the shader), groundMist.ts (where low mist lies) and mistShadow.ts.
 * How thick low mist is over a large biome is `mist` in biomes.ts. Colours and strength of light are in light.ts.
 */

/** The parts of CFG in src/config.ts about the air. Read them there: CFG.wind, CFG.relief and so on. */
/** What a land gives to the wind, see blown. */
export interface Shed { share: number; high: readonly [number, number]; size: readonly [number, number]; sinks: number; life: readonly [number, number]; colors: readonly string[] }

export const AIR = {
  /** blendSeconds: how slowly the sky follows a change of the weather, windSeconds: the wind. */
  weather: { minutes: [2.5, 5] as const, firstSeconds: 150, blendSeconds: 5, windSeconds: 40 },
  wind: {
    /** Where each wind layer blows purely, farther apart higher up. */
    heights: [0, 45, 95, 155, 225, 305, 400],
    /** Direction of the lowest layer before the world's compass turns it, and the turn from each layer to the next, radians. */
    first: -1.1,
    veer: 1.25,
    /** How far each layer strays from that, radians, over how many metres of land and seconds. */
    turns: { wide: 1.1, size: 1700, seconds: 500 },
    /** Speed of the lowest layer, m/s, how much faster each next one is, and how far they stray from that. */
    speeds: { low: 4, more: 2.1, wide: 3, size: 900, seconds: 300 },
  },
  /** Plants and water show the wind that blows this many metres above them; right at the ground it is calmer. */
  treetop: 10,
  /**
   * The winds of all heights slowly swing to and fro together, so waiting can bring a wind that blows elsewhere, while they keep their order.
   * wide: the higher, the farther and faster, radians. seconds: about how long one swing takes. One game hour is 50 seconds.
   */
  windSwing: { wide: 3.5, seconds: 800 },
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
  /** What the hour does: night wind down slopes and valleys, day wind up them, the breeze at lakes, and the speed over flat land. Level wind only. */
  dailyWind: {
    /** Hours: it begins, is full, begins to fade, and is over. */
    night: { begins: 20, full: 23, fading: 6, over: 9 },
    day: { begins: 10, full: 13, fading: 16, over: 19 },
    /** Weather's wind factor up to which it blows fully, and from which there is none. Clear 1, clouds 1.15, rain 1.25. */
    weather: [1, 1.3] as const,
    valleys: {
      /** m/s in a shallow and in a deep valley, and which depths these are, metres. Narrow passes add relief.pass. */
      speed: [3, 4.5] as const,
      depth: [15, 60] as const,
      /** The day wind is this much weaker, and reaches this much higher. */
      day: 0.85,
      higher: 1.3,
      /** It is full up to this height above the ground, or to the depth of the valley if that is more, and ends at `ends` times that. */
      reaches: 50,
      ends: 1.6,
      /** Which end of a valley is down: it compares the lowest ground this far away both ways, and the lie of the land farther out, which counts by `share`. */
      floor: 300,
      lie: 700,
      share: 0.3,
      /** Metres of drop between both ends from which there is a daily wind, and from which it is full. */
      drop: [2, 7] as const,
    },
    /** On open slopes it is added to the wind: m/s, slopes from which it begins and is full, heights above the ground up to which it is full and where it ends, and hours by which slopes turn before valleys. */
    slopes: { speed: 2, steep: [0.06, 0.25] as const, reaches: [30, 90] as const, earlier: 0.75 },
    /**
     * Everywhere outside valleys the hour changes how fast the level wind blows, never where to. Factors, and metres above the ground.
     * day: faster from the first two heights of `high` on, so that landing stays gentle, up to the last two; soft gusts make it up to `gusts` faster or slower,
     * size metres across, changing over seconds. night: slow up to the first height of `high`, fast between the two in the middle, as usual above the last.
     */
    flat: {
      day: { fast: 1.2, high: [15, 35, 90, 160] as const, gusts: 0.2, size: 160, seconds: 25 },
      night: { slow: 0.8, fast: 1.25, high: [40, 110, 190, 260] as const },
    },
    /** The breeze at the shores of large lakes takes the place of the wind there: onto the land by day, out over the water at night. */
    lakes: {
      /** m/s */
      speed: { day: 3, night: 2.5 },
      /** Full up to this many metres above the ground or water, and where it ends. */
      reaches: [60, 110] as const,
      /** Distance between map points, and how far around each one it looks for water, metres. The breeze fades out a little before that. */
      cell: 125,
      far: 625,
      /** Only one side with water makes a shore: 1 is a straight one, 0 the middle of a lake or far inland. From where on there is a breeze, and it is full. */
      sure: [0.2, 0.7] as const,
      /** Square metres of lake within this distance: none up to the first, full from the second on. Ponds and small lakes have less, large ones more. */
      large: { within: 1500, area: [0.7e6, 1.4e6] as const },
      /** `lake` of the land at which water begins, and from which it counts fully. */
      shore: [0.3, 0.7] as const,
    },
  },
  /** Close to the ground the wind is calmer: share of it left at the ground, and the height from which it blows fully. */
  groundCalm: { left: 0.35, top: 15 },
  /** The kind of ground below, on top of what `air` in biomes.ts says for each biome. */
  ground: {
    /** Water warms the air this little, and so does snow, also on mountains. Next to a meadow, which is 1. */
    warms: { water: 0.05, snow: 0.15 },
    /** Metres above the ground up to which its trees slow the wind fully, or open land lets it blow faster, and from where on they do not count. */
    low: [20, 80] as const,
    /** Tops: this many metres above the land around, the wind begins to blow faster, and there it is `faster` by its full share. Full up to the first height above the top, none from the second on. */
    tops: { rise: [12, 45] as const, faster: 0.35, reaches: [30, 130] as const },
  },
  /** Wind on lakes and rivers, as seen: speeds in m/s as it blows at treetop height. Drawn by render/water.ts. */
  waterWind: {
    /** Below the first speed the water is a mirror, from the second on gusts darken it fully. */
    rough: [0.6, 3],
    /** White crests begin, and are thickest. */
    crests: [6, 15],
    /** Height of the waves in still air, as a part of the usual, and how much each m/s adds, up to most. */
    waves: { still: 0.4, each: 0.16, most: 16 },
  },
  /** Pale ribbons along the way of the air, drawn by render/airPaths.ts: short ones in the free wind, long ones where the land shapes the wind (landEffect in sim/effects.ts). */
  airPaths: {
    /** Seconds until a ribbon that found wind of the other kind looks at another place. So the number of long ones follows how much of the land around has an effect. */
    again: 2,
    /** count = most at once, far = metres from the balloon up to which they show, seconds = of wind in one path (the ribbon covers a little less than half of it), wide = factor; high = metres above the ground where they begin. */
    long: { count: 75, far: 350, seconds: 14, wide: 2.5, high: [4, 45] as const },
    /** They begin this far from the balloon, over this many metres of height around it, so that they show the wind of other layers. */
    short: { count: 90, from: 12, far: 140, seconds: 3.6, wide: 1.5, high: 170 },
    /** Rising or sinking air, m/s, from which long ones show, and with which they show fully. */
    rise: [0.5, 1.4] as const,
    /** The same for wind that a valley turns or speeds up, as a part of the free wind. Below the first speed, m/s, a sheltered valley is too calm to show any. */
    turn: [0.3, 0.6] as const,
    blows: [1.5, 3] as const,
  },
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
  /** Mountain waves: air that rises far above high tops in strong wind, and sinks behind them. They carry a balloon higher than its burner can. */
  waves: {
    /** Tops this high make them, the same as those that can wear a cloud cap. */
    least: 165,
    /** Free wind at the height of the top, m/s: from the first on there is a wave, with the second it is strongest. Above what clear days bring, so storms make the best ones. */
    wind: [6, 20] as const,
    /** Fastest rise, m/s. */
    most: 3.5,
    /** Metres above the top where the wave begins, and where it is full. */
    above: [70, 140] as const,
    /** Heights above water level up to which it is full, and where it ends. Keep the end below flight.ceiling. */
    ends: [530, 590] as const,
    /** Middle and half the length of the rising part, metres along the wind from the top, and half the width of the whole wave. */
    lift: { at: -100, long: 600 },
    wide: 450,
    /** The same for the sinking part behind it, with its fastest speed. */
    sink: { at: 650, long: 400, most: 1.2 },
  },
  /** Air that is not smooth. It never blows in wind rivers, and its bumps never reach the ground. Lengths in metres. */
  roughAir: {
    /** Wind factors of the weather at which the air of a storm begins, and is all there: above rain, up to a storm. */
    storm: [1.3, 1.7] as const,
    /** Metres above the ground where the bumps of storms and behind tops begin, and where they are all there. */
    low: [40, 120] as const,
    /** Wide updrafts with sinking air between them: fastest rise and sink, m/s; about the way from one to the next is twice `size`. */
    drafts: {
      up: 3, down: 1.4, size: 420,
      /** Metres of height, and seconds, over which the pattern changes to another. */
      tilt: 1500, seconds: 90,
      /** Of the noise: the higher the first, the more still air between them; the nearer the second, the sharper their edges. */
      edge: [0.05, 0.5] as const,
      /** Heights above water level up to which they are full, and where they end. Keep the end below flight.ceiling. */
      ends: [530, 590] as const,
    },
    /** Small bumps: most to the sides and up or down, m/s. storm = how rough storms are next to the worst air behind a mountain. */
    bumps: { side: 4, up: 2, size: 70, tilt: 90, seconds: 6, storm: 0.6 },
    /**
     * Behind mountain tops. least = height of the lowest top that does it, which has the share `low` of what one as high as waves.least has.
     * wind = free wind at the top, m/s, from which it begins and with which it is worst. Then the middle and half the length, half the width,
     * and metres above the top: none, full, full, none.
     */
    lee: { least: 100, low: 0.3, wind: [5, 16] as const, at: 450, long: 500, wide: 450, high: [-120, -50, 50, 130] as const },
    /** The same in narrow passes. */
    near: [40, 75] as const,
    /** Narrow passes: how rough at most, and the wind in them, m/s, from which it begins and with which it is worst. */
    pass: { most: 0.9, wind: [3.5, 10] as const },
    /** Now and then the air behind a steep slope drops as fast as this, m/s, in place of the usual slope sink. */
    gusts: {
      most: 3,
      /** How fast the wind runs down the slope, m/s, from which there are any, and with which they are full. */
      spill: [1.2, 3.5] as const,
      size: 320, seconds: 14,
      /** Of the noise: the higher the first, the rarer. */
      edge: [0.02, 0.3] as const,
    },
  },
  /** A band of strong wind that crosses the land before each storm. It takes the place of the level wind there. Lengths in metres. */
  gustFront: {
    /** It reaches the balloon this many seconds before the storm begins, and is on its way for so long before that. */
    before: 60,
    seen: 55,
    /** How fast the band moves over the land, and the air in it, m/s. The band is faster, so it passes also a balloon that it carries along. */
    speed: 25,
    wind: 14,
    /** Behind its front edge: full from here on, up to here, and its end. */
    long: [50, 200, 360] as const,
    /** Full up to this many metres above the ground, and where it ends. */
    reaches: [70, 130] as const,
    /** It dies down over the last seconds before the storm, far away by then. */
    fades: 12,
  },
  /**
   * What the wind carries low over dry land, drawn by render/blownLeaves.ts up to `far` metres around the balloon, all of it
   * below the first height of `below` and none above the second. wind = m/s in which the first is carried, and as much as
   * can be; more rain than `wet` holds it down. Each piece feels the wind anew after `again` seconds. high = metres above
   * the ground where one begins, size in metres, sinks in m/s, life in seconds. perSecond = tries to begin one, and share =
   * how many of them a land uses.
   */
  blown: {
    far: 75, below: [70, 130] as const, wind: [0.3, 1.4] as const, wet: 0.2, again: 0.8, perSecond: 60,
    lands: {
      'Wild wood': { share: 1, high: [14, 34] as const, size: [0.42, 0.62] as const, sinks: 0.7, life: [6, 10] as const, colors: ['#c3cf5c', '#e0c552', '#e3a94a', '#c9743f'] },
      'Meadow': { share: 0.35, high: [0.5, 6] as const, size: [0.22, 0.32] as const, sinks: 0, life: [6, 10] as const, colors: ['#fbf8ee', '#f3efdc'] },
      'Dry steppe': { share: 0.6, high: [0.4, 5] as const, size: [0.24, 0.36] as const, sinks: 0.1, life: [6, 10] as const, colors: ['#f4ead0', '#e9d9a8'] },
    } as Readonly<Record<string, Shed>>,
    /** From flower fields, in the colours of each. */
    petals: { perSecond: 30, high: [0.3, 3.5] as const, size: [0.28, 0.42] as const, sinks: 0.15, life: [6, 10] as const },
    /** Leaves and blades of a gust front. */
    front: { perSecond: 90, far: 110, high: [1, 32] as const, life: 3.5, colors: ['#d9c95e', '#b99a48', '#9dbb5c', '#dba556'] },
  },
  /**
   * Snow and dust that drift in streaks low over the ground, drawn by render/groundDrift.ts. wind = m/s in which it begins,
   * and in which all of it does. Dust needs dry weather and shows this strongly; grassy = the patch of the steppe that has none.
   */
  groundDrift: { snow: { wind: [0.6, 2.2] as const }, dust: { wind: [1.2, 2.8] as const, wet: 0.1, strong: 0.9, grassy: 2, color: '#fff4dc' } },
  /** Rain and lightning far away, and the rainbow after rain. Only sights. Times in seconds, angles in radians as seen from the balloon. Colours are in light.ts. */
  showers: {
    /** Rain that is on its way, and rain that has just passed: how long it is seen, how wide it is and how high its cloud reaches. */
    coming: { seconds: 80, wide: 1.3, high: [0.13, 0.42] as const },
    leaving: { seconds: 130, wide: 2.2, high: [0.62, 0.16] as const },
    /** A shower that passes far off under a cloudy sky, in this share of cloudy spells. It moves on by `moves` while it is seen. */
    passing: { odds: 0.6, seconds: 100, wide: [0.55, 1] as const, high: [0.15, 0.24] as const, moves: 0.35 },
    /** After rain has gone: the bow begins, is full, begins to fade, and is gone. */
    bow: [3, 14, 75, 115] as const,
    /** Share of mornings on which the shadow on the mist has a white fogbow around it. */
    fogbow: 0.35,
  },
  /** One flash at most in each `slot` seconds, and only in this share of them. A flash rises and fades softly, some with a weaker second one; never more than two in a second. */
  lightning: {
    slot: 9,
    odds: { storm: 0.7, near: 0.5, shower: 0.35 },
    /** Seconds before and after a storm in which it is seen far away, and its strength next to that in a storm. */
    around: 80,
    far: 0.75,
    /** How far away it is, metres: in a storm, around one from its edge outwards, and in a far shower. Only thunder tells. */
    away: { storm: [450, 2200] as const, near: [2300, 4300] as const, shower: 3800 },
    /** Share of passing showers that have some, and its strength there. */
    thundery: 0.35,
    shower: 0.5,
    /** Seconds in which a flash rises and fades; when the second one follows, how strong it is, and in what share of flashes. */
    rise: 0.09,
    fades: 0.55,
    again: { after: 0.55, power: 0.55, odds: 0.4 },
  },
  /** Wind rivers: narrow, fast streams at a certain height. Lengths in metres. */
  rivers: {
    speed: 25,
    /**
     * Their ribbons: metres from one to the next along the stream, length, half the width at the thickest place, and how solid
     * they look by night and by day. Those far away are drawn wider: twice as wide at `grows` metres.
     */
    ribbons: { gap: 30, long: [130, 270], wide: [1, 2.1], grows: 700, solid: [0.3, 0.5] },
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
    /** Most of the view it can cover, and the most in the sea of mist, which is this many times as thick as mist over lakes. */
    most: 0.85,
    mostThick: 0.97,
    thick: [1.8, 3] as const,
    /** Paler than the haze: from the colour of the horizon this far towards the soft light from above. */
    pale: 0.4,
    /** Wind factors of the weather: up to calm it lies undisturbed, at windy none is left. */
    calm: 1,
    windy: 1.5,
  },
  /** Haze hides far land; how far you see is `fog` in WEATHER below. It begins at this part of the way in the thickest weather and on clear days. */
  haze: {
    near: [0.05, 0.2] as const,
    /** `fog` of the weather at which haze begins to cover the sky overhead, and at which it hides it. */
    overhead: [0.4, 0.05] as const,
  },
  /** Mist of the Marshes, only drawn. */
  marshMist: {
    /** It lies in banks: metres from one to the next, large and small, and how thick it is in a gap and in a bank. They fade into even mist between the two distances. */
    banks: { size: [107, 40] as const, thick: [0.12, 2.12] as const, far: [900, 1900] as const },
    /** Green mist, in some nights over some great marshes. level: the higher, the rarer; it is there in about 1 night of 8. region = metres over which the choice changes. */
    green: {
      level: [0.757, 0.774] as const, region: 9000,
      /** Hours: it begins, is full, gets weaker, and is gone. */
      from: 21.7, full: 23.5, fading: 3.5, over: 5,
      /** Per metre, as for low mist. dark = clouds at which it begins to go, and at which none is left. */
      density: 0.045, dark: [0.3, 0.6] as const,
    },
    /** The small green cloud around a hag's hut, every calm night: density, and metres to all sides and up. */
    hut: { density: 0.24, wide: 40, high: 8 },
    /** Wisps that rise from the pools at dawn: one is looked for in each square of `cell` metres. They show up to `far`, and only to a balloon lower than `above`: from the first height on fewer, at the second none. */
    wisps: { cell: 13, far: 260, most: 1100, hours: [4, 5.2, 8, 9.3] as const, power: 0.42, above: [18, 45] as const },
  },
  /** The balloon's shadow with rings of colour on thick mist. */
  mistShadow: {
    /** Metres from the balloon to its shadow: nearer or farther there is none. */
    near: 45,
    far: 800,
    /** As many times as large as a real one, which would be hard to make out. */
    large: 1.7,
    /** It begins on mist this many times as thick as over lakes, and is full at the second. */
    thick: [1.7, 2.8] as const,
    /** Higher means that fewer clouds put it out. */
    clouds: 1.5,
  },
  /** Mountain tops: one is looked for in each cell of this size, and it has to be this high. Plumes and caps show the wind this far above one. */
  peaks: { cell: 400, least: 85, wind: 14 },
  /** What the air of the mountains shows. Only sights. */
  mountainAir: {
    /** Snow blows off tops this far above the snow line: from the first wind on, m/s, and in the second as much as can be. */
    plumes: { white: 8, wind: [12.7, 18] as const },
    /** Share of the nights whose mist fills the valleys, how high it stands above their floor, and how thick it is next to the mist over lakes. */
    sea: { odds: 0.6, deep: 48, strength: 3.5 },
    /** A cloud cap needs a top this high, a wind there (m/s) and some cloud in the sky. odds: share of such tops that have one, drawn again after this many hours. */
    caps: { least: 165, wind: [9.4, 12] as const, cover: [0.3, 0.5] as const, odds: 0.22, hours: 8 },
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
  /** Ice at the edges of the picture and on the balloon high up, only drawn. It begins at from, above the wind rivers, and is full at flight.thinAir.high. */
  frost: {
    from: 330,
    /** From nothing to full, and back. */
    growSeconds: 18,
    meltSeconds: 11,
    /** Share of it that a blast of the burner melts, and about how long that lasts. */
    blastMelts: 0.6,
    blastSeconds: 6,
    /** Frost at any height, on the balloon only: under a clear sky over snowy land, and in a snowstorm. */
    cold: { land: 0.2, storm: 0.55 },
  },
};

/**
 * Cold, thin air weakens the burner: fully strong up to from, only the share left at high, and less above. A full blast then climbs to about high.
 * Flying is meant to reach the top wind layer, 400 m. Higher than about high it goes only in rising air: mountain waves and storm updrafts.
 */
export const THIN_AIR = { from: 200, high: 450, left: 0.53 };

/**
 * Rain and snow collect on the balloon and take this share of the burner's strength. It takes as many seconds to be all covered, and as many to dry.
 */
export const WET_BALLOON = { takes: 0.1, seconds: 60, /** Of what falls: collects from the first on, and wholly from the second. Rain is 0.7. */ rain: [0.1, 0.6] as const };

/** What is added to the names of the wind effects while rain or snow on the balloon is felt. Rules in docs/weather.md. */
export const WET = 'wet';

/** Names of the wind effects as the player reads them. Their rules are in docs/wind-bible.md. */
export const WIND_EFFECTS = {
  free: 'Free wind',
  nightWind: 'Night wind',
  dayWind: 'Day wind',
  lakeBreeze: 'Lake breeze',
  dayAir: 'Lively day air',
  slowNight: 'Slow night air',
  fastNight: 'Fast night air',
  valley: 'Along the valley',
  pass: 'Narrow pass',
  sheltered: 'Sheltered valley',
  slopeLift: 'Slope lift',
  slopeSink: 'Slope sink',
  sunLift: 'Sun lift',
  wave: 'Mountain wave',
  updraft: 'Storm updraft',
  downdraft: 'Storm downdraft',
  rough: 'Rough air',
  gust: 'Sinking gust',
  gustFront: 'Gust front',
  forest: 'Slowed by trees',
  open: 'Open land',
  top: 'Windy top',
  calm: 'Calm near the ground',
  river: 'Wind river',
} as const;

export type WindEffect = keyof typeof WIND_EFFECTS;

export interface WeatherState {
  /** Share of clouds shown. */
  cover: number;
  /** Lost sunlight. */
  dark: number;
  /** How far you see, 1 = the clear-day view. Cloudy, rain, storm and mist: about 1450, 800, 310 and 120 m. */
  fog: number;
  /** Rain, or snow where it is cold. */
  wet: number;
  /** Wind strength factor. */
  wind: number;
}

export interface WeatherKind extends WeatherState {
  name: string;
  coldName?: string;
  /** What can follow; listing one twice makes it twice as likely. */
  next: readonly WeatherId[];
}

export type WeatherId = 'clear' | 'cloudy' | 'rain' | 'storm' | 'mist';

/** Clouds turn from one to the other as the weather gets darker, some sooner than others. */
export const CLOUD_COLORS = { fair: '#fff6ea', storm: '#59616e' };

export const FIRST_WEATHER: WeatherId = 'clear';

export const WEATHER: Readonly<Record<WeatherId, WeatherKind>> = {
  clear: { name: 'clear', cover: 0.22, dark: 0, fog: 1, wet: 0, wind: 1, next: ['cloudy', 'cloudy', 'mist'] },
  cloudy: { name: 'cloudy', cover: 0.65, dark: 0.25, fog: 0.6, wet: 0, wind: 1.15, next: ['clear', 'clear', 'rain'] },
  rain: { name: 'rain', coldName: 'snow', cover: 1, dark: 0.6, fog: 0.33, wet: 0.7, wind: 1.25, next: ['cloudy', 'storm', 'mist'] },
  storm: { name: 'storm', coldName: 'snowstorm', cover: 1, dark: 0.82, fog: 0.13, wet: 1, wind: 1.75, next: ['rain'] },
  mist: { name: 'mist', cover: 0.35, dark: 0.4, fog: 0.05, wet: 0, wind: 0.55, next: ['clear', 'cloudy'] },
};
