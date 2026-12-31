import { CFG } from '../config';
import { FIRST_WEATHER, type WeatherId, type WeatherState } from '../data/windAndWeather';
import { AirBirds } from './airBirds';
import { StarlingCloud, TreeBirdLife } from './smallBirds';
import { Wildlife } from './animals';
import { Aurora } from './aurora';
import { BurnerNoise } from './burnerNoise';
import { NightSky } from './nightSky';
import { mend } from './damage';
import { levelLever, newBalloon, stepFlight, type Balloon, type FlightInput, type Ground } from './flight';
import { Land } from './land';
import { Landmarks } from './landmarks';
import { VillageFolk } from './villageFolk';
import { Villages } from './villages';
import { Fishes } from './fish';
import { groundAirAt } from './groundAir';
import { GustFront } from './gustFront';
import { GiantLilies } from './lilies';
import { clamp, mix, smooth } from './math';
import { createNoise, type Noise } from './noise';
import { Obstacles, stopAtFall } from './obstacles';
import { MarshAir } from './marshAir';
import { MountainAir } from './mountainAir';
import { Waves } from './waves';
import { Peaks } from './peaks';
import { Plants } from './plants';
import { mulberry, normalizeSeed, Stream } from './random';
import { Relief, type Air } from './relief';
import { IN_RIVER, Rivers } from './rivers';
import { RoughAir } from './roughAir';
import type { SaveData } from './save';
import { Shores } from './shores';
import { Showers } from './showers';
import { snowShare } from './snow';
import { findStart, type Start } from './start';
import { sunAt, type Sun } from './sun';
import { dailyWindAt, type DailyWind } from './dailyWind';
import { LakeBreeze } from './lakeBreeze';
import { hourAt } from './time';
import { endTrip, newTrip, stepTrip, type Trip } from './trip';
import { blendWeather, type Spell, WeatherPlan, weatherStateOf } from './weather';
import { Wind, windTurn } from './wind';

/** The relief's map can miss the real ground by this much at cliffs, with the calm air on top. */
const ROUGH = 90;

/** The land of a world, without anything else in it. */
export function landOf(seed: string): Land {
  const stream = (name: string) => new Stream(seed, name);
  return new Land(createNoise(stream('land').rng()), stream('sites'), stream('flower fields'), stream('waterfalls'));
}

/** The whole game without any drawing. Always advanced by CFG.step. */
export class Simulation {
  readonly seed: string;
  readonly land: Land;
  /** The free wind, before the land bends it. Use windAt() for what really blows. */
  readonly wind: Wind;
  readonly relief: Relief;
  private readonly lakeBreeze: LakeBreeze;
  readonly rivers: Rivers;
  readonly plants: Plants;
  readonly airBirds: AirBirds;
  readonly treeBirds: TreeBirdLife;
  readonly starlings: StarlingCloud;
  readonly wildlife: Wildlife;
  readonly landmarks: Landmarks;
  readonly villages: Villages;
  /** People and animals in the villages. */
  readonly folk: VillageFolk;
  readonly lilies: GiantLilies;
  readonly fishes: Fishes;
  readonly shores: Shores;
  readonly aurora: Aurora;
  readonly nightSky: NightSky;
  readonly peaks: Peaks;
  readonly waves: Waves;
  readonly roughAir: RoughAir;
  readonly gustFront: GustFront;
  readonly showers: Showers;
  readonly mountainAir: MountainAir;
  readonly marshAir: MarshAir;
  readonly balloon: Balloon;
  readonly weather: WeatherState;
  /** Wind at the balloon in the last step, also while time is skipped. */
  readonly windHere: Air = { x: 0, y: 0, z: 0 };
  /** Where the world began. */
  readonly start: Start;
  /** For the records. */
  trip: Trip = newTrip();
  /** Seconds since the world began. */
  time = 0;
  /** Set by the debug panel; null follows the world's own weather. */
  weatherOverride: WeatherId | null = null;
  /** What the balloon can touch. */
  readonly ground: Ground;
  /** When the burner last roared so that those on the ground noticed. */
  blastAt = -Infinity;
  private readonly noise = new BurnerNoise();
  private readonly plan: WeatherPlan;
  private steps = 0;
  /** How much rain or snow lies on the balloon, 0 to 1. Not saved: it begins as the weather is. */
  private covered = 0;
  private readonly bump: Air = { x: 0, y: 0, z: 0 };
  private readonly sunNow: Sun = { x: 0, z: 0, power: 0 };
  private readonly gusts: Noise;
  private readonly dailyNow: DailyWind = { valley: 0, slope: 0, day: 0 };
  private dailyTime = NaN;
  private sunTime = NaN;
  private sunDark = NaN;
  private snowNow = 0;
  private snowX = NaN;
  private snowZ = NaN;

  constructor(seed: string | number, save?: SaveData) {
    this.seed = normalizeSeed(save?.seed ?? seed);
    const stream = (name: string) => new Stream(this.seed, name);
    this.land = landOf(this.seed);
    this.wind = new Wind(createNoise(stream('wind').rng()), windTurn(stream('wind compass')));
    this.relief = new Relief(this.land, (x, z) => groundAirAt(this.land, x, z));
    this.lakeBreeze = new LakeBreeze(this.land.bare);
    this.gusts = createNoise(stream('day gusts').rng());
    this.rivers = new Rivers(this.land, stream('wind rivers'));
    const start = this.start = findStart(this.land);
    this.landmarks = new Landmarks(this.land, this.rivers, stream('landmarks'), start);
    this.villages = this.landmarks.villages = new Villages(this.land, this.rivers, stream('villages'), start, this.landmarks);
    this.folk = new VillageFolk(this.land, this.villages, stream('village folk').rng());
    this.lilies = new GiantLilies(this.land, stream('lilies'), this.landmarks);
    this.fishes = new Fishes(this.land, stream('fish'), this.landmarks);
    this.shores = new Shores(this.land, stream('shores'), this.landmarks);
    this.plants = new Plants(this.land, stream('plants'), this.landmarks);
    this.ground = { height: (x, z) => this.land.ground(x, z), water: (x, z) => this.land.at(x, z).water, cliffs: (b) => stopAtFall(b, this.land.falls), obstacles: new Obstacles((i, j) => this.plants.solidsOf(i, j), this.landmarks) };
    this.wildlife = new Wildlife(this.land, this.plants, this.landmarks, this.shores, stream('herds'), mulberry(stream('animal motion').seed), stream('herd travels').rng(), stream('outings').rng(), stream('flights').rng());
    this.airBirds = new AirBirds(this, stream('air birds').rng(), stream('wandering birds').rng());
    this.treeBirds = new TreeBirdLife(this, stream('tree birds').rng());
    this.starlings = new StarlingCloud(this, stream('starlings').rng());
    this.plan = new WeatherPlan(stream('weather'));
    this.aurora = new Aurora(stream('northern lights'));
    this.nightSky = new NightSky(stream('night sky'));
    this.peaks = new Peaks(this.land, stream('peaks'));
    this.waves = new Waves(this.peaks, this.wind);
    this.roughAir = new RoughAir(createNoise(stream('rough air').rng()), this.waves, this.relief);
    this.gustFront = new GustFront(stream('gust fronts'));
    this.showers = new Showers(stream('showers'), (storm) => this.gustFront.angleOf(storm));
    this.mountainAir = new MountainAir(stream('mountain air'));
    this.marshAir = new MarshAir(stream('marsh air'));

    this.balloon = newBalloon(start.x, this.land.surface(start.x, start.z) + 13, start.z);
    this.levelLever();
    this.weather = weatherStateOf(FIRST_WEATHER);
    if (save) {
      this.time = save.time;
      Object.assign(this.weather, save.weather);
      Object.assign(this.balloon, save.balloon);
      this.trip = { ...save.trip };
      this.collect(Infinity);
    } else {
      // a first herd in view of the starting place
      const s = Math.sin(start.yaw), c = Math.cos(start.yaw);
      this.wildlife.add(start.x - s * 26 - c * 17, start.z - c * 26 + s * 17, ['buck', 'doe', 'fawn', 'doe'], stream('first herd').rng());
    }
    this.wildlife.populate(this.balloon, this.moment);
    this.folk.populate(this.balloon, this.hour, this.weather.wet);
  }

  get hour(): number {
    return hourAt(this.time);
  }

  private get moment() {
    return { hour: this.hour, dark: this.weather.dark };
  }

  get weatherId(): WeatherId {
    return this.weatherOverride ?? this.plan.at(this.time);
  }

  /** When the next storm begins, if it is the next weather to come. None while the debug panel holds the weather. */
  nextStorm(time = this.time): number | undefined {
    return this.weatherOverride ? undefined : this.plan.nextStorm(time);
  }

  /** The present spell of weather. None while the debug panel holds the weather. */
  get spell(): Spell | undefined {
    return this.weatherOverride ? undefined : this.plan.spell(this.time);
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

  /** Night and day wind at this hour. One reused object. */
  get daily(): Readonly<DailyWind> {
    if (this.time !== this.dailyTime) {
      dailyWindAt(this.hour, this.dailyNow);
      this.dailyTime = this.time;
    }
    return this.dailyNow;
  }

  /** Share of what falls at the balloon that is snow, 0 to 1. The rest is rain. */
  get snow(): number {
    const { x, z } = this.balloon;
    if (!(Math.hypot(x - this.snowX, z - this.snowZ) < 4)) { // also true the first time
      this.snowNow = snowShare(this.land, x, z);
      this.snowX = x;
      this.snowZ = z;
    }
    return this.snowNow;
  }

  /** The part of the rising air that comes from the sun, m/s. */
  sunLift(x: number, z: number, y: number): number {
    return this.relief.sunLift(x, z, y, this.sun);
  }

  /** The part of the rising or sinking air that comes from mountain waves, m/s. */
  waveLift(x: number, z: number, y: number): number {
    return this.waves.rise(x, z, y, this.time, this.weather.wind);
  }

  /** The part of the rising or sinking air that comes from storm updrafts and what sinks between them, m/s. The ground weakens it like all wind. */
  stormLift(x: number, z: number, y: number): number {
    const v = this.roughAir.draft(x, z, y, this.time, this.weather.wind);
    return v && v * this.groundCalm(x, z, y);
  }

  /** How much faster the air sinks here because of a gust behind a steep slope, m/s, 0 or less. wind = as the land has shaped it, rise = how fast the air rises or sinks without. The ground weakens it like all wind. */
  sinkingGust(x: number, z: number, y: number, wind: Air, rise: number): number {
    const v = this.roughAir.gust(x, z, y, wind, rise, this.time);
    return v && v * this.groundCalm(x, z, y);
  }

  /** How bumpy the air is, 0 to 1. wind = the wind there as the land has shaped it, if it is known already. */
  roughness(x: number, z: number, y: number, wind = this.addDaily(this.shaped(x, z, y, { x: 0, y: 0, z: 0 }), x, z, y)): number {
    return this.roughAir.much(x, z, y, wind, this.time, this.weather.wind);
  }

  /** The free wind, turned, sped up and lifted by valleys and slopes. */
  private shaped(x: number, z: number, y: number, out: Air): Air {
    this.wind.at(x, z, y, this.time, this.weather.wind, out);
    return this.relief.shape(out, x, z, y, this.sun);
  }

  /** How many times as fast the level wind blows because of the hour, outside valleys: livelier by day, at night slower low down and faster above. */
  hourSpeed(x: number, z: number, y: number): number {
    const { size, seconds } = CFG.dailyWind.flat.day, { daily } = this;
    return this.relief.overHour(x, z, y, daily, this.weather.wind, daily.valley < 0 ? this.gusts(x / size, z / size + this.time / seconds) : 0);
  }

  /** How far the breeze of a large lake takes the place of the wind at a place right now, 0 to 1. Night and day wind of a valley go before it. */
  breeze(x: number, z: number, y: number): number {
    return this.lakeBreeze.share(x, z, y - this.relief.ground(x, z), this.daily, this.weather.wind) * (1 - this.relief.daily(x, z, y, this.daily, this.weather.wind));
  }

  /** Changes a wind that the land has shaped by the hour: its speed, then the breeze at lakes, and in valleys and on slopes the night or day wind, which this speed does not touch. */
  addDaily(wind: Air, x: number, z: number, y: number): Air {
    const speed = this.hourSpeed(x, z, y);
    wind.x *= speed;
    wind.z *= speed;
    this.lakeBreeze.add(wind, x, z, y - this.relief.ground(x, z), this.daily, this.weather.wind);
    return this.relief.addDaily(wind, x, z, y, this.daily, this.weather.wind);
  }

  /** The wind at a place, bent by the land; inside a wind river, the river. Without `high` it leaves out mountain waves and rough air: for things far away that only drift, because looking for new tops takes a moment. */
  windAt(x: number, z: number, y: number, out: Air, high = true): Air {
    return this.rivers.shape(this.landWind(x, z, y, out, high), x, z, y, this.weather.wind);
  }

  /** The same as if there were no wind rivers. */
  landWind(x: number, z: number, y: number, out: Air, high = true): Air {
    const { relief } = this;
    this.shaped(x, z, y, out);
    // what grows on the ground slows only the level wind, so slopes under a forest lift as well as others
    const all = this.groundShare(x, z, y), level = all * relief.overGround(x, z, y);
    // gusts come from the wind over the slope, before the night wind that slides down it
    const gust = high ? this.sinkingGust(x, z, y, out, out.y * all) : 0;
    this.addDaily(out, x, z, y);
    const rough = high ? this.roughness(x, z, y, out) : 0;
    if (this.gustFront.on) this.gustFront.add(out, x, z, y - relief.ground(x, z));
    out.x *= level;
    out.y *= all;
    out.z *= level;
    if (!high) return out;
    const b = this.roughAir.bump(x, z, y, this.time, rough, this.bump);
    out.x += b.x;
    out.y += this.waveLift(x, z, y) + this.stormLift(x, z, y) + gust + b.y;
    out.z += b.z;
    return out;
  }

  /** The wind above the plants at a place, or above the water: how plants lean and water ripples. */
  treetopWind(x: number, z: number, out: Air): Air {
    return this.windAt(x, z, this.land.surface(x, z) + CFG.treetop, out);
  }

  /** How many times as strong all wind is because of the ground below, rising and sinking air included: weaker close to it, stronger over tops. */
  groundShare(x: number, z: number, y: number): number {
    return this.groundCalm(x, z, y) * (1 + CFG.ground.tops.faster * this.relief.overTop(x, z, y));
  }

  /** Share of the wind that is left this close to the ground, 1 higher up. */
  groundCalm(x: number, z: number, y: number): number {
    const { left, top } = CFG.groundCalm;
    if (y > this.relief.ground(x, z) + ROUGH) return 1; // the exact ground costs more to work out
    return mix(left, 1, smooth(0, top, y - this.land.surface(x, z)));
  }

  /** Drops or raises the anchor. It only holds while the basket stands on the ground; false if it does not. */
  toggleAnchor(): boolean {
    const b = this.balloon;
    if (!b.anchored && !b.landed) return false;
    b.anchored = !b.anchored;
    return true;
  }

  step(input: FlightInput): void {
    const dt = CFG.step, b = this.balloon;
    this.time += dt;
    blendWeather(this.weather, this.weatherId, dt);
    this.gustFront.update(this.time, this.nextStorm(), b);
    this.collect(dt);
    stepFlight(b, input, this.windAt(b.x, b.z, b.y, this.windHere), this.ground, dt);
    stepTrip(this.trip, b, this.rivers.at(b.x, b.z, b.y) > IN_RIVER, dt);
    if (this.noise.step(b.power, dt)) {
      this.blastAt = this.time;
      this.wildlife.hear(b);
      this.folk.hear(b);
      this.treeBirds.hear();
    }
    if (this.steps++ % 15 === 0) {
      this.wildlife.populate(b, this.moment);
      this.folk.populate(b, this.hour, this.weather.wet);
    }
    this.wildlife.step(b, dt);
    this.folk.step(b, this.hour, this.weather.wet, dt);
    this.airBirds.step(dt);
    this.treeBirds.step(dt);
    this.starlings.step(dt);
  }

  /** One step in which the clock moves on to a later time while the landed balloon rests, as the landing screen does. The flight stands still. mending: the time goes into repairs. */
  rest(until: number, mending = false): void {
    const b = this.balloon, dt = until - this.time;
    this.time = until;
    blendWeather(this.weather, this.weatherId, dt);
    Object.assign(b, { vx: 0, vy: 0, vz: 0, power: 0, venting: false });
    if (mending) mend(b, dt);
    this.gustFront.update(until, this.nextStorm(), b);
    this.collect(dt);
    endTrip(this.trip);
    this.windAt(b.x, b.z, b.y, this.windHere);
    if (this.steps++ % 15 === 0) {
      this.wildlife.renew(b, this.moment);
      this.wildlife.populate(b, this.moment);
    }
    this.wildlife.step(b, CFG.step);
    this.folk.step(b, this.hour, this.weather.wet, CFG.step, true);
    this.airBirds.step(CFG.step);
    this.treeBirds.step(CFG.step);
    this.starlings.step(CFG.step);
  }

  /** Rain and snow gather on the balloon, or it dries. The burner feels it at every height. */
  private collect(dt: number): void {
    const { takes, seconds, rain } = CFG.flight.wetBalloon, most = dt / seconds;
    this.covered += clamp(smooth(rain[0], rain[1], this.weather.wet) - this.covered, -most, most);
    this.balloon.load = takes * this.covered;
  }

  /** For the debug panel. */
  teleport(x: number, z: number, above: number): void {
    const b = this.balloon;
    Object.assign(b, { x, z, y: this.land.surface(x, z) + above, vx: 0, vy: 0, vz: 0, anchored: false });
    this.gustFront.forget();
    this.trip = newTrip(true);
    this.levelLever();
    this.wildlife.populate(b, this.moment);
    this.folk.populate(b, this.hour, this.weather.wet);
  }

  private levelLever(): void {
    this.balloon.lever = levelLever(this.balloon.y, 0, this.balloon.load);
  }
}
