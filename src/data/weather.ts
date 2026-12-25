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
