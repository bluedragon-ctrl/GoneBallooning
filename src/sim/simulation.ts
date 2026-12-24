import { CFG } from '../config';
import { FIRST_WEATHER, type WeatherId, type WeatherState } from '../data/weather';
import { Wildlife } from './animals';
import { Camps } from './camps';
import { levelLever, newBalloon, stepFlight, type Balloon, type FlightInput } from './flight';
import { Land } from './land';
import { createNoise } from './noise';
import { Plants } from './plants';
import { mulberry, normalizeSeed, Stream } from './random';
import { Relief, type Air } from './relief';
import { Rivers } from './rivers';
import type { SaveData } from './save';
import { findStart } from './start';
import { sunAt, type Sun } from './sun';
import { hourAt } from './time';
import { blendWeather, WeatherPlan, weatherStateOf } from './weather';
import { Wind } from './wind';

/** The whole game without any drawing. Always advanced by CFG.step. */
export class Simulation {
  readonly seed: string;
  readonly land: Land;
  /** The free wind, before the land bends it. Use windAt() for what really blows. */
  readonly wind: Wind;
  readonly relief: Relief;
  readonly rivers: Rivers;
  readonly plants: Plants;
  readonly wildlife: Wildlife;
  readonly camps: Camps;
  readonly balloon: Balloon;
  readonly weather: WeatherState;
  /** Wind at the balloon in the last step. */
  readonly windHere: Air = { x: 0, y: 0, z: 0 };
  readonly startYaw: number;
  /** Seconds since the world began. */
  time = 0;
  /** Set by the debug panel; null follows the world's own weather. */
  weatherOverride: WeatherId | null = null;
  private readonly plan: WeatherPlan;
  private steps = 0;
  private readonly sunNow: Sun = { x: 0, z: 0, power: 0 };
  private sunTime = NaN;
  private sunDark = NaN;

  constructor(seed: string | number, save?: SaveData) {
    this.seed = normalizeSeed(save?.seed ?? seed);
    const stream = (name: string) => new Stream(this.seed, name);
    this.land = new Land(createNoise(stream('land').rng()), stream('sites'));
    this.wind = new Wind(createNoise(stream('wind').rng()));
    this.relief = new Relief(this.land);
    this.rivers = new Rivers(this.land, stream('wind rivers'));
    this.plants = new Plants(this.land, stream('plants'));
    this.wildlife = new Wildlife(this.land, this.plants, stream('herds'), mulberry(stream('animal motion').seed));
    this.plan = new WeatherPlan(stream('weather'));

    const start = findStart(this.land);
    this.startYaw = start.yaw;
    this.camps = new Camps(this.land, this.plants, stream('camps'), start);
    this.balloon = newBalloon(start.x, this.land.surface(start.x, start.z) + 13, start.z);
    this.levelLever();
    this.weather = weatherStateOf(FIRST_WEATHER);
    if (save) {
      this.time = save.time;
      Object.assign(this.weather, save.weather);
      Object.assign(this.balloon, save.balloon);
    } else {
      // a first herd in view of the starting place
      const s = Math.sin(start.yaw), c = Math.cos(start.yaw);
      this.wildlife.add(start.x - s * 26 - c * 17, start.z - c * 26 + s * 17, ['buck', 'doe', 'fawn', 'doe'], stream('first herd').rng());
    }
    this.wildlife.populate(this.balloon);
  }

  get hour(): number {
    return hourAt(this.time);
  }

  get weatherId(): WeatherId {
    return this.weatherOverride ?? this.plan.at(this.time);
  }

  /** The sun as the ground feels it now. One reused object. */
  get sun(): Readonly<Sun> {
    const { time, weather: { dark } } = this;
    if (time !== this.sunTime || dark !== this.sunDark) {
      sunAt(this.hour, dark, this.sunNow);
      this.sunTime = time;
      this.sunDark = dark;
    }
    return this.sunNow;
  }

  /** The part of the rising air that comes from the sun, m/s. */
  sunLift(x: number, z: number, y: number): number {
    return this.relief.sunLift(x, z, y, this.sun);
  }

  /** The wind at a place, bent by the land; inside a wind river, the river. strength is the weather's wind factor. */
  windAt(x: number, z: number, y: number, out: Air, strength = this.weather.wind): Air {
    this.wind.at(x, z, y, this.time, strength, out);
    return this.rivers.shape(this.relief.shape(out, x, z, y, this.sun), x, z, y, strength);
  }

  step(input: FlightInput): void {
    const dt = CFG.step, b = this.balloon;
    this.time += dt;
    blendWeather(this.weather, this.weatherId, dt);
    stepFlight(b, input, this.windAt(b.x, b.z, b.y, this.windHere), this.surface, dt);
    if (this.steps++ % 15 === 0) this.wildlife.populate(b);
    this.wildlife.step(b, dt);
  }

  /** For the debug panel. */
  teleport(x: number, z: number, above: number): void {
    const b = this.balloon;
    Object.assign(b, { x, z, y: this.land.surface(x, z) + above, vx: 0, vy: 0, vz: 0 });
    this.levelLever();
    this.wildlife.populate(b);
  }

  private levelLever(): void {
    this.balloon.lever = levelLever(this.balloon.y);
  }

  private readonly surface = (x: number, z: number) => this.land.surface(x, z);
}
