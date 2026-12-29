import { CFG } from '../config';
import { FIRST_WEATHER, WEATHER, type WeatherId, type WeatherState } from '../data/windAndWeather';
import { mix } from './math';
import type { Stream } from './random';

export const weatherStateOf = (id: WeatherId): WeatherState => {
  const { cover, dark, fog, wet, wind } = WEATHER[id];
  return { cover, dark, fog, wet, wind };
};

/** One spell of weather, with what came before and what comes after. */
export interface Spell {
  /** Its number, counted from the beginning of the world. */
  index: number;
  id: WeatherId;
  /** In seconds since the world began. */
  start: number;
  end: number;
  before?: { id: WeatherId; start: number };
  next: WeatherId;
}

/** The weather of a world follows from its seed and the game time alone. */
export class WeatherPlan {
  private index = 0;
  private id: WeatherId = FIRST_WEATHER;
  private start = 0;
  private end: number = CFG.weather.firstSeconds;
  private before: Spell['before'];

  constructor(private readonly stream: Stream) {}

  at(time: number): WeatherId {
    if (time < this.start) {
      this.index = 0;
      this.id = FIRST_WEATHER;
      this.start = 0;
      this.end = CFG.weather.firstSeconds;
      this.before = undefined;
    }
    while (time >= this.end) {
      const [min, max] = CFG.weather.minutes;
      this.before = { id: this.id, start: this.start };
      this.id = this.follows();
      this.index++;
      this.start = this.end;
      this.end += 60 * mix(min, max, this.stream.cell(this.index, 1));
    }
    return this.id;
  }

  spell(time: number): Spell {
    this.at(time);
    const { index, id, start, end, before } = this;
    return { index, id, start, end, before, next: this.follows() };
  }

  /** When the next weather begins, if that is a storm. */
  nextStorm(time: number): number | undefined {
    this.at(time);
    return this.follows() === 'storm' ? this.end : undefined;
  }

  /** The weather after the present one. */
  private follows(): WeatherId {
    const { next } = WEATHER[this.id];
    return next[Math.floor(this.stream.cell(this.index + 1, 0) * next.length)];
  }
}

/** Eases the current state towards a kind of weather. The wind takes longer than the sky, so that it never jumps. */
export function blendWeather(now: WeatherState, id: WeatherId, dt: number): void {
  const { blendSeconds, windSeconds } = CFG.weather, k = 1 - Math.exp(-dt / blendSeconds), to = WEATHER[id];
  now.cover += (to.cover - now.cover) * k;
  now.dark += (to.dark - now.dark) * k;
  now.fog += (to.fog - now.fog) * k;
  now.wet += (to.wet - now.wet) * k;
  now.wind += (to.wind - now.wind) * (1 - Math.exp(-dt / windSeconds));
}
