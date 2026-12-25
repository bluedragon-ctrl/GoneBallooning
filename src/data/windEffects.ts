/** Names of the wind effects as the player reads them. Their rules are in docs/wind-and-weather.md. */
export const WIND_EFFECTS = {
  free: 'Free wind',
  valley: 'Valley wind',
  pass: 'Narrow pass',
  sheltered: 'Sheltered valley',
  slopeLift: 'Slope lift',
  slopeSink: 'Slope sink',
  sunLift: 'Sun lift',
  calm: 'Calm near the ground',
  river: 'Wind river',
} as const;

export type WindEffect = keyof typeof WIND_EFFECTS;
