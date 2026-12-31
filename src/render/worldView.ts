import * as THREE from 'three';
import { CFG } from '../config';
import type { Shadows } from '../data/shadows';
import { nightAt } from '../sim/aurora';
import type { Subject } from '../data/photos';
import { recognise } from '../sim/recognise';
import { mix } from '../sim/math';
import { finish, type Pieces } from '../sim/pieces';
import { Stream } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import type { Bird } from '../sound/callers';
import { AnimalView } from './animalView';
import { AirPaths } from './airPaths';
import { AuroraView } from './auroraView';
import { NightSkyView } from './nightSky/view';
import { AirBirdView } from './airBirdView';
import { BalloonView } from './balloonView';
import { BirdView } from './birdView';
import { ButterflyView } from './butterflyView';
import { CameraRig, isHeld } from './cameraRig';
import { setDither } from './dither';
import { FishView } from './fishView';
import { FireView } from './fireView';
import { SmokeView } from './smokeView';
import { Chunks } from './chunks';
import { FallsView } from './fallsView';
import { SpringView } from './springView';
import { closerIn, type Frame, type Origin } from './frame';
import { FrostView } from './frostView';
import { GroundMist } from './groundMist';
import { LandmarkView } from './landmarkView';
import { FolkView } from './folkView';
import { VillageView } from './villageView';
import { Lightning } from './lightning';
import { MarshMist } from './marshMist';
import { MistShadow } from './mistShadow';
import { PeakView } from './peakView';
import { photoCamera, picture, SCREEN_TALL, slopeAt } from './photo';
import { Sky } from './sky';
import { RainbowView } from './rainbowView';
import { RiverView } from './riverView';
import { ShoreView } from './shoreView';
import { BlownLeaves } from './blownLeaves';
import { ShowerView } from './showerView';
import { GroundDrift } from './groundDrift';
import type { Stage } from './stage';
import { Starlings } from './starlings';
import { Sunbeams } from './sunbeams';
import { SunFlare } from './sunFlare';
import { Sway } from './sway';
import { WoodBirds } from './woodBirds';
import { MarshView } from './marshView';
import { Wisps } from './wisps';
import { WeatherView } from './weatherView';

/** Where frames take long, building land may take this share of them, or it would fall behind the balloon. */
const SHARE = 0.2;

/** Draws a simulation. Reads from it, never changes it. Go through opening() or settle() before the first draw(). */
export class WorldView {
  readonly rig: CameraRig;
  readonly chunks: Chunks;
  readonly origin: Origin = { x: 0, z: 0 };
  /** Finishing touches of the picture, which the debug panel can switch off. */
  readonly touches = { dither: true, flare: true, beams: true };
  /** Can be switched off in the settings. */
  readonly lightning: Lightning;
  private readonly sky: Sky;
  private readonly aurora: AuroraView;
  private readonly night: NightSkyView;
  private readonly weather: WeatherView;
  private readonly flare: SunFlare;
  private readonly beams: Sunbeams;
  private readonly showers: ShowerView;
  private readonly rainbow: RainbowView;
  private readonly airPaths: AirPaths;
  private readonly drift: GroundDrift;
  private readonly rivers: RiverView;
  private readonly balloon: BalloonView;
  private readonly animals: AnimalView;
  private readonly fish: FishView;
  private readonly airBirds: AirBirdView;
  private readonly fires: FireView;
  private readonly smoke: SmokeView;
  private readonly falls: FallsView;
  private readonly springs: SpringView;
  private readonly landmarks: LandmarkView;
  private readonly villages: VillageView;
  private readonly folk: FolkView;
  private readonly butterflies: ButterflyView;
  private readonly birds: BirdView;
  private readonly shores: ShoreView;
  private readonly woodBirds: WoodBirds;
  private readonly starlings: Starlings;
  private readonly wisps: Wisps;
  private readonly marshes: MarshView;
  private readonly marshMist: MarshMist;
  private readonly sway: Sway;
  private readonly blownLeaves: BlownLeaves;
  private readonly frost: FrostView;
  private readonly mist: GroundMist;
  private readonly peaks: PeakView;
  private readonly mistShadow: MistShadow;
  private readonly waterBase = new THREE.Color('#4fa3a8');
  private readonly frame: Frame;
  private readonly air = { x: 0, y: 0, z: 0 };
  private count = 0;
  /** How far the haze lets you see. After the view got longer it opens only as fast as the land is built. */
  private seen: number;

  /** Birds that are only drawn and may call. */
  get singers(): readonly Bird[] {
    return [...this.birds.singers, ...this.woodBirds.singers, ...this.airBirds.singers, ...this.shores.singers];
  }

  constructor(private readonly stage: Stage, private readonly sim: Simulation, calm: boolean, reach: number = CFG.world.view, shadows: Shadows = 'medium') {
    const { scene, camera, fog } = stage, b = sim.balloon;
    this.sky = new Sky(scene, fog);
    this.aurora = new AuroraView(scene, sim);
    this.night = new NightSkyView(scene, sim);
    this.useShadows(shadows);
    this.chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), this.origin);
    this.weather = new WeatherView(scene, sim);
    this.flare = new SunFlare(scene, sim);
    this.beams = new Sunbeams(scene, sim);
    this.showers = new ShowerView(scene, sim);
    this.rainbow = new RainbowView(scene, sim);
    this.lightning = new Lightning(sim);
    this.airPaths = new AirPaths(scene, sim);
    this.drift = new GroundDrift(scene, sim);
    this.rivers = new RiverView(scene, sim);
    this.balloon = new BalloonView(scene, sim);
    this.animals = new AnimalView(scene, sim);
    this.fish = new FishView(scene, sim);
    this.airBirds = new AirBirdView(scene, sim);
    this.fires = new FireView(scene, sim);
    this.smoke = new SmokeView(scene, sim);
    this.falls = new FallsView(scene, sim);
    this.springs = new SpringView(scene, sim, this.chunks.water);
    this.landmarks = new LandmarkView(scene, sim);
    this.villages = new VillageView(scene, sim);
    this.folk = new FolkView(scene, sim);
    this.butterflies = new ButterflyView(scene, sim);
    this.birds = new BirdView(scene, sim);
    this.shores = new ShoreView(scene, sim);
    this.woodBirds = new WoodBirds(scene, sim);
    this.starlings = new Starlings(scene, sim);
    this.wisps = new Wisps(scene, sim);
    this.marshes = new MarshView(scene, sim);
    this.marshMist = new MarshMist(scene, sim);
    this.sway = new Sway(sim);
    this.blownLeaves = new BlownLeaves(scene, sim);
    this.frost = new FrostView(scene, sim);
    this.mist = new GroundMist(sim.land);
    this.peaks = new PeakView(scene, sim);
    this.mistShadow = new MistShadow(scene, sim, this.mist);
    this.rig = new CameraRig(camera, sim);
    this.frame = { dt: 0, t: 0, gameDt: 0, alpha: 1, x: b.x, y: b.y, z: b.z, dx: 0, dz: 0, origin: this.origin, daylight: 1, reach, calm };
    this.seen = reach;
  }

  /** How far the land is drawn, in metres. */
  setReach(reach: number): void {
    this.frame.reach = reach;
    this.seen = Math.min(this.seen, reach);
  }

  setShadows(quality: Shadows): void {
    this.useShadows(quality);
    this.chunks.renewMaterials();
  }

  private useShadows(quality: Shadows): void {
    const { size, reach, soft } = CFG.shadows[quality];
    this.stage.renderer.shadowMap.type = soft ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    this.sky.setShadows(size, reach);
  }

  /** Builds everything in view at once, after a jump. */
  settle(): void {
    finish(this.build(Infinity, this.frame.reach));
  }

  /** The same in pieces, for the start: land up to CFG.world.first, while draw() builds the rest. Tells the share that is done. */
  *opening(tell: (share: number) => void): Pieces<void> {
    const first = Math.min(CFG.world.first, this.frame.reach);
    yield* this.build(CFG.world.openingMs, first, () => tell((this.chunks.ready / first) ** 2)); // land grows with the square of its reach
  }

  private *build(budgetMs: number, reach: number, each = () => {}): Pieces<void> {
    const b = this.sim.balloon, { chunks } = this;
    Object.assign(this.frame, { x: b.x, y: b.y, z: b.z });
    this.recentre();
    for (;;) {
      chunks.grow(b.x, b.z, budgetMs, reach, undefined, budgetMs === Infinity);
      each();
      if (chunks.ready >= reach) break;
      yield;
    }
    yield;
    this.mist.sea = this.sim.mountainAir.sea(this.sim.time);
    this.mist.green = (x, z) => this.sim.marshAir.green(this.sim.time, x, z);
    this.mist.fill(b.x, b.z);
    yield;
    this.peaks.settle(this.frame);
    this.seen = reach;
    this.rig.cut();
  }

  /** Draws the first picture. The shaders are made before, side by side and without holding up the page where the browser can do that. */
  async first(): Promise<void> {
    const { sim: { balloon }, stage: { renderer, scene, camera } } = this;
    this.chunks.grow(balloon.x, balloon.z, 0, this.seen);
    await renderer.compileAsync(scene, camera);
    this.draw(0, 0, 1, balloon);
  }

  /** before = where the balloon was one simulation step earlier. */
  draw(dt: number, gameDt: number, alpha: number, before: { x: number; y: number; z: number }): void {
    const { frame: f, sim, stage, rig, sky, origin } = this, b = sim.balloon;
    const x = mix(before.x, b.x, alpha), z = mix(before.z, b.z, alpha);
    f.dt = dt;
    f.t += dt;
    f.gameDt = gameDt;
    f.alpha = alpha;
    f.dx = x - f.x;
    f.dz = z - f.z;
    f.x = x;
    f.y = mix(before.y, b.y, alpha);
    f.z = z;
    if (Math.hypot(x - origin.x, z - origin.z) > 200) this.recentre(); // close, or shadow edges crawl as the sun moves
    const opening = this.seen < f.reach;
    f.glass = isHeld(rig.view) ? rig.glass.sight : undefined; // as it was held in the last frame
    if (this.count++ % 4 === 0 || opening || f.glass || this.chunks.busy) this.chunks.grow(x, z, Math.max(CFG.world.buildMs, SHARE * dt * 1000), f.reach, f.glass);
    if (opening) this.seen = Math.max(this.seen, this.chunks.ready);

    sky.update(sim.hour, sim.weather, this.seen, sim.nightSky.moonLit(nightAt(sim.time)));
    f.daylight = sky.daylight;
    sky.lighten(this.lightning.update(dt, f.daylight));
    this.chunks.water.material.color.copy(this.waterBase).lerp(sky.tone.horizon, 0.22);
    this.chunks.water.shade(f, sim.land);
    this.chunks.water.ripple(f, sky.tone.horizon, sim.treetopWind(x, z, this.air));
    this.balloon.update(f);
    this.sway.update(f);
    this.blownLeaves.update(f);
    this.animals.update(f);
    this.fish.update(f);
    this.airBirds.update(f);
    this.fires.update(f);
    this.smoke.update(f, sky);
    this.falls.update(f, sky);
    this.springs.update(f);
    this.landmarks.update(f);
    this.villages.update(f);
    this.folk.update(f);
    this.butterflies.update(f);
    this.birds.update(f);
    this.shores.update(f);
    this.woodBirds.update(f);
    this.starlings.update(f);
    this.wisps.update(f);
    this.marshes.update(f);
    this.marshMist.update(f, sky);
    rig.update(f);
    this.mist.sea = sim.mountainAir.sea(sim.time);
    this.mist.update(f, rig.eye);
    this.mistShadow.update(f, sky);
    this.peaks.update(f, sky);
    this.balloon.show(!isHeld(rig.view), rig.view === 'balloon');
    sky.follow(stage.camera);
    this.night.update(f, stage.camera, sky, stage.renderer.domElement.height, rig.view === 'camera' ? 1 : Math.min(1, stage.camera.aspect));
    this.aurora.update(f, stage.camera, sky);
    this.weather.update(f, rig.eye, stage.camera, sky);
    this.showers.update(f, stage.camera, sky, stage.fog.far, this.lightning.now);
    this.rainbow.update(f, stage.camera, sky, this.mistShadow.shown);
    this.beams.update(f, sky, this.weather, stage.fog.far, this.touches.beams);
    this.flare.update(f, rig, stage.camera, sky, this.weather, this.touches.flare);
    setDither(this.touches.dither);
    this.airPaths.update(f, rig.eye);
    this.drift.update(f);
    this.rivers.update(f, rig.eye);
    this.frost.update(f, rig, stage.camera, sky);
    sky.shadowsReach(closerIn(f));
    this.chunks.cull(stage.camera, closerIn(f));
    stage.renderer.render(stage.scene, stage.camera);
  }

  /** What the camera sees in its frame, as it was last drawn: pixels in rows from the bottom up. */
  photo(): Promise<Uint8Array<ArrayBuffer>> {
    const { stage, rig } = this;
    this.night.tall(SCREEN_TALL); // the next draw() sets it back to the screen
    return picture(stage, photoCamera(stage.camera, rig.glass.shown));
  }

  /** What the camera has in its frame now, the most striking first. */
  subjects(): Subject[] {
    const { sim, rig: { eye, glass }, sky, stage: { fog } } = this;
    return recognise(sim, { eye, yaw: glass.yaw, pitch: glass.pitch, zoom: glass.shown, half: slopeAt(glass.shown), fog, stars: sky.starlight, moon: sky.moonlight, lights: this.aurora.strength, calm: this.frame.calm });
  }

  private recentre(): void {
    const S = CFG.world.chunk;
    this.origin.x = Math.round(this.frame.x / S) * S;
    this.origin.z = Math.round(this.frame.z / S) * S;
    this.chunks.place();
  }
}
