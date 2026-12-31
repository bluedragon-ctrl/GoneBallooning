/**
 * How the land is made: all numbers of the world generator in one place, for tuning. The formulas are in sim/land.ts.
 * What grows where, and the lists of ponds and marshes, are in biomes.ts.
 *
 * To see what a change does: `node scripts/survey-land.mjs <folder>` draws maps of several worlds and measures them.
 * Any change here changes existing worlds: raise GENERATOR_VERSION in sim/save.ts and update the snapshot in tests/simulation.test.ts.
 *
 * Lengths are in metres. "Level" means a level of a noise that swings between about -1 and 1, mostly within 0.5:
 * something that needs level 0.2 is common, 0.35 is unusual, 0.5 is rare. [a, b] is a range from least to most,
 * or, for levels, from where something begins to where it is complete.
 */
export const GENERATOR = {
  /** Warmth and wetness, both 0 to 1. Together they decide the large biome, see `at` in biomes.ts. */
  climate: {
    /** Distance over which they change. Higher: larger biomes. */
    warm: 9000,
    wet: 7400,
    /**
     * In some regions the biomes and the ranges are up to this many times as wide as elsewhere. region = size of such a region;
     * a lower level makes them more common.
     */
    vast: { times: 2, region: 34000, level: [-0.2, 0.2] },
    /** Higher: more of the extremes (snow, steppe), less of the middle (meadow). */
    contrast: 0.74,
    /** Small patches of other biomes: how strong in calm regions and in patchy ones, how large a patch is, and how large such a region. */
    patches: { strength: [0.04, 0.34], size: 2100, region: 12500, level: [-0.1, 0.55] },
    /** Higher: sharper borders. Lower: biomes mix over a longer way. */
    border: 230,
    /** It is colder near mountains, by up to this much. Higher: more pine and snow around them. */
    chill: 0.2,
    /** Dry land turns to meadow up to this far from a river's shore. In the Dry steppe farther, see dryLand. */
    greenBanks: 320,
  },

  /**
   * Snow lies only on cold highland beside the ranges, so that its height explains the cold. A long slope leads up to it through a belt of cool land.
   * It is worked out on a coarse map with points `grid` apart; the distances below are counted in those.
   */
  highland: {
    /** Metres above the plains. Peaks do not get higher by it. */
    height: 80,
    grid: 250,
    /** Warmth at which it begins and is complete, and how near the mountains have to be, 0 to 1. */
    cold: [0.27, 0.2],
    near: [0.6, 0.85],
    /** A snowfield has room for a circle of this radius, or there is none. From there it reaches on this far, wherever it is cold: up to the mountains and into bays. */
    least: 2,
    on: 3,
    /** The cool belt around it reaches this far, and is no warmer than this: only Heath and Pine forest. */
    belt: 5,
    beltWarmth: 0.33,
    /** The highland itself is at least this cold. */
    warmth: 0.13,
    /** Its borders are pushed to the sides by this share of `winding`. */
    winding: 0.35,
    /** Land that is cold without being highland gets this warm. */
    otherwise: 0.33,
    /** Half the length of the slope. */
    slope: 3,
    /** Large lakes are rarer up there, by this level. Around those that are left the land comes down to the water, from this much below the level of the shore. */
    lakesLess: 0.12,
    bowl: 0.17,
    /** The rivers cut canyons: their valleys are this much wider, metres for each metre of height. */
    canyon: 1.3,
    /** Frozen lakes and hot springs lie as high as the land. Not where it differs by more than this around them, or this close to a river. */
    level: { uneven: 12, river: 190 },
  },

  /** The Dry steppe lies away from water: few lakes, no side rivers or streams, and green valleys along the large rivers, which have to cross it. */
  dryLand: {
    /** Where it begins and is complete, by how much nearer the climate is to the steppe than to the next biome. 0 is the border. */
    border: [-0.03, 0.02],
    /** Lakes are rarer there, by this level. Meadow lies around those that are left, from this much below the level of the shore to this much. */
    lakesLess: 0.32,
    lakeside: [0.24, 0.14],
    /** Side rivers and streams end where the land is this dry, 0 to 1. */
    streams: 0.2,
    /** The green valley of a large river, in metres from the shore. It thins out from this share of its reach on; winding makes it wider and narrower. */
    valley: { reach: 800, from: 0.55, winding: 1.2 },
  },

  /** Borders, lake shores and ranges are pushed to the sides by up to about this much, in bends of this length. Higher: more ragged. */
  winding: { far: 420, length: 1500 },

  /** The plains: usual height, broad rises and dips and their length, and the lowest dry ground. The hills on top come from `hill` in biomes.ts. */
  plains: { height: 13, swell: 11, swellLength: 1300, least: 3 },

  mountains: {
    /** Distance between ranges. Higher: longer ranges, farther apart. */
    apart: 7500,
    /** Half their width, as a share of about half that distance: in most regions, and in the rare huge ones. */
    width: [0.13, 0.42],
    huge: { region: 15000, level: [0.15, 0.6] },
    /** Gaps cut the ranges into pieces: length of the pieces. */
    pieces: 5600,
    /** Foothills reach this many times as far as the range. They lift the land by height, give or take hills. Where they are as strong as from, they are part of the Mountains. */
    foothills: { reach: 2.3, height: 14, hills: 16, from: [0.55, 0.85] },
    /** Lift at the foot of the steep part, and the peaks on top of that. The wind rivers in windAndWeather.ts must pass above the highest. */
    base: 30,
    peak: 150,
    /** Distance between the ridges. Lower: steeper. */
    ridges: 500,
  },

  /** A single mountain away from any range. size = distance over which it may come up, height = share of a range's. */
  loneMountain: { size: 2700, level: [0.5, 0.85], height: 0.85 },

  /** Green meadows in between the peaks. */
  hollow: { size: 1300, level: [0.28, 0.54] },

  /** Marsh over a whole region. Only in wet lowland, which raises its chance by up to wetHelps / 2. */
  greatMarsh: { size: 6800, level: [0.47, 0.54], wetHelps: 0.4 },

  /** The ground of every marsh, small or great: dry humps between pools, and in a great one also a maze of channels. */
  marsh: {
    /** Metres above the water: height of the dry ground, its humps, and its long swells. */
    dry: 0.8, humps: 0.75, swell: 0.55,
    /** Depth of the water. It is shallow: animals wade, and boats hardly float. */
    depth: 1.55,
    /** The channels wind where a noise of this size, in metres, passes through zero. wide = noise at the edge of the deep part, and of the whole channel. */
    channels: { size: 135, wide: [0.07, 0.21] },
    /** Pools. A lower level makes them larger. */
    pools: { size: 88, level: [0.14, 0.34] },
  },

  /** Each one crosses the whole land and never ends. All rivers of a world flow roughly the same way. */
  rivers: {
    /** Distance between neighbours. */
    apart: 6500,
    /** How far they wander to the sides and over what length, in large bends and small ones. Too much bend for the length makes them loop. */
    bend: 2500,
    bendLength: 6000,
    smallBend: 550,
    smallBendLength: 1500,
    /** From the middle to the shore, in the narrows and in the widest places. The largest bridges need narrows below about 40. */
    width: [24, 90],
    /** From the shore to the full height of the land: in the narrows, which are gorges, and in the widest places. Twice as far between mountains. */
    valley: [35, 110],
    depth: 6,
    /** Sandbanks on the inner side of bends: from which bend on, in 1/m, they begin and are complete, and how high they rise at the shore. */
    sandbanks: { bend: [0.0002, 0.0009], height: 0.85 },
    /** Where a river nears a lake it widens by up to this much, and sandbars lie in its mouth. */
    mouth: { wider: 85, from: 0.07, bars: { size: 85, level: [0.12, 0.34], height: 0.75 } },
  },

  /** Side rivers and streams. They rise in the land between two large rivers, or flow out of a lake, and join a large river downstream at a slant. */
  branches: {
    /** Distance between the places where they may join, along a large river. */
    apart: 2300,
    /** Share of those places with a side river, and with a mere stream. The rest have nothing. */
    rivers: 0.55,
    streams: 0.35,
    /** Length, as a share of the distance between large rivers. Below 0.47, or they reach over to the next one. */
    reach: [0.2, 0.46],
    /** How much they lean upstream: 0 joins at a right angle, 1 at 45 degrees. */
    slant: 0.7,
    bend: 380,
    bendLength: 1500,
    /** They rise where the foothills reach this strength, 0 to 1. Higher: springs closer to the mountains, in deeper valleys. */
    spring: 0.45,
    /** Middle to shore, at the spring and where it joins; shore to the full height of the land; depth. */
    river: { width: [7, 26], valley: 60, depth: 4 },
    stream: { width: [4, 9], valley: 62, depth: 2.2 },
    /** Small bends on top of the large ones, metres to the side and their length. */
    winds: [[62, 330], [17, 120]],
  },
  /** Streams that join the side rivers: distance between them along the river, share of places that have one, and length as a share of branches.apart. */
  brooks: { apart: 640, share: 0.68, reach: [0.12, 0.42], slant: 0.6 },

  lakes: {
    /** Higher: larger and fewer. Half of this is the usual length of one. */
    size: 4300,
    /** Lower: more and larger lakes. */
    level: [0.34, 0.46],
    /** Wet land has more lakes than dry land. */
    wetHelps: 0.25,
    depth: 11,
    /** Bays and headlands: how far they move the shore, as a change of the level, and their length. */
    bays: [[0.2, 1400], [0.075, 480]],
    /** The Pine forest is the wettest land; this much less level keeps it from drowning in lakes. */
    pineLess: 0.07,
    /** Small ones lie in groups. Each is wooded, rocky or a bare sandbar, by its region. */
    islands: { size: 330, level: [0.56, 0.74], height: 7, group: { size: 1900, helps: 0.45 }, kinds: 800, rocky: 17, sandbar: 0.75 },
    /** Large ones with hills. */
    large: { size: 1150, level: [0.27, 0.5], height: 11, hills: 22 },
  },

  /** Banks of lakes and rivers. How much of each a biome has is `banks` in biomes.ts. Where nothing else lies, there is sand. */
  banks: {
    /** Cliffs stand on stretches of lake shore of this size, this high. */
    cliffs: { size: 620, level: [0.02, 0.2], height: 13 },
    reeds: { size: 260, level: [-0.02, 0.16] },
  },

  /** Marshes from the list in biomes.ts look for water up to this far from a river's shore. */
  beside: 520,
  /** Mountain streams that run down to a river or lake over falls, some from a mountain lake. See sim/falls.ts. */
  waterfalls: {
    /** One at most in each square of this size, in this share of them, if one of so many tries finds a way down to water. */
    cell: 800,
    share: 0.95,
    tries: 14,
    lakeTries: 28,
    /** Share that begins in a mountain lake, where the land allows one. */
    lakes: 0.8,
    /** Least height at which they begin, their longest way, and how high a rise they may cut through. */
    start: 22,
    longest: 780,
    through: 7,
    /** Half the width of the water, from the beginning to the end. */
    width: [3.5, 6],
    /** How much quiet water falls per metre. */
    calm: 0.03,
    /** A lower step is only a rapid; a higher one is split, but in a few places a very high fall stays whole. */
    least: 7,
    drop: [20, 48],
    high: { share: 0.2, drop: 95 },
    /** Metres beside the water that are shaped for it, and how steep the walls are. */
    valley: 60,
    walls: 2.4,
    lake: { radius: [26, 66], depth: 5, /** Most difference in height around it, per metre of its radius. */ uneven: 0.75 },
  },
} as const;
