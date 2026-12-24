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

export const SUNRISE = 5.5;
export const SUNSET = 19.8;
