/** Main tuning numbers. 1 unit = 1 m. */
export const CFG = {
  /** Simulation step in seconds. Drawing runs at its own pace. */
  step: 1 / 60,
  world: {
    chunk: 180,
    /** Terrain cells along one side of a chunk at the finest detail. */
    grid: 36,
    /** How far the land reaches on a clear day. */
    view: 2500,
    near: 400,
    mid: 700,
    /** Shadows fade out at this distance from the camera. */
    shadows: 900,
    /** Milliseconds per frame spent on building new land. */
    buildMs: 5,
  },
  time: { dayMinutes: 20, startHour: 8 },
  weather: { minutes: [2.5, 5] as const, firstSeconds: 150, blendSeconds: 5 },
  /** layer = height of one wind layer, veer = turn between layers in radians. */
  wind: { layer: 45, layers: 7, veer: 1.25 },
  flight: {
    ceiling: 290,
    heatUp: 0.08,
    ventOut: 0.1,
    cool: 0.018,
    minHeat: 0.2,
    maxHeat: 0.96,
    startHeat: 0.52,
    lift: 13,
    /** How fast vertical speed and wind difference die out, per second. */
    climbDrag: 0.5,
    windGrip: 0.55,
    groundFriction: 2.2,
  },
  animals: { appear: 300, vanish: 420, herdChance: 0.5 },
  debugFastForward: 6,
};
