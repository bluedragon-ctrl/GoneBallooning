import * as THREE from 'three';
import { CFG } from '../config';
import type { BodyKind } from '../data/animals';
import { NIGHT_LIGHTS } from '../data/light';
import type { Animal } from '../sim/animals';
import { nightLife } from '../sim/daylight';
import { clamp, mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { buildAnimal, type AnimalModel } from './animals/models';
import { beat } from './animals/parts';
import { AFLOAT } from './animals/lanternMaw';
import { VIPER_WAVE } from './animals/snakes';
import { Crowd } from './crowd';
import type { Frame } from './frame';
import { glowShells } from './geometry';
import { SerpentView } from './serpentView';
import { airLight, crowdMaterial, crowdShine } from './stage';

/** How far the head goes down to eat, how high it bounds when running, and whether it leans with the slope. */
const POSE: Record<BodyKind, { eat: number; bound: number; lean: boolean }> = {
  deer: { eat: -1.9, bound: 0.37, lean: true },
  crane: { eat: -1.9, bound: 0.37, lean: false },
  stork: { eat: -1.75, bound: 0.3, lean: false },
  horse: { eat: -1.38, bound: 0.3, lean: true },
  sheep: { eat: -1.05, bound: 0.15, lean: true },
  hare: { eat: -0.5, bound: 0.4, lean: true },
  boar: { eat: -0.45, bound: 0.16, lean: true },
  fox: { eat: -0.9, bound: 0.3, lean: true },
  bear: { eat: -0.8, bound: 0.2, lean: true },
  antlered: { eat: -0.55, bound: 0, lean: true },
  moose: { eat: -1, bound: 0.3, lean: true },
  wolf: { eat: -0.55, bound: 0.35, lean: true },
  grouse: { eat: -0.3, bound: 0, lean: false },
  blackGrouse: { eat: -0.3, bound: 0, lean: false },
  squirrel: { eat: 0, bound: 0.12, lean: true },
  pony: { eat: -1.25, bound: 0.28, lean: true },
  cattle: { eat: -0.75, bound: 0.15, lean: true },
  muskOx: { eat: -0.7, bound: 0.15, lean: true },
  mammoth: { eat: -0.16, bound: 0.1, lean: true },
  snowGrouse: { eat: -0.3, bound: 0, lean: false },
  pooka: { eat: -1.3, bound: 0.34, lean: true },
  mossback: { eat: -0.55, bound: 0, lean: true },
  northernWolf: { eat: -0.5, bound: 0, lean: true },
  bustard: { eat: -0.3, bound: 0, lean: false },
  duck: { eat: -1.15, bound: 0, lean: false },
  lanternMaw: { eat: 0, bound: 0, lean: false },
  chamois: { eat: -1.75, bound: 0.4, lean: true },
  ibex: { eat: -1.15, bound: 0.28, lean: true },
  marmot: { eat: 0, bound: 0.1, lean: true },
  griffin: { eat: -0.42, bound: 0, lean: false },
  viper: { eat: 0, bound: 0, lean: true },
  windHorse: { eat: -1.38, bound: 0.3, lean: true },
  centaur: { eat: 0.04, bound: 0.28, lean: true }, // its neck is a whole upper body, which stays upright
  serpent: { eat: 0, bound: 0, lean: false },
  tortoise: { eat: -0.75, bound: 0, lean: true },
  tree: { eat: 0, bound: 0, lean: false },
};
/** Wolves raise their heads this far to howl, at night. */
const HOWL = 0.75;
/** A resting tortoise lies on the ground with its legs drawn in, metres. */
const LIES = 2.4;

/** Metres that a duck lies in the water, at size 1. */
const DRAFT = 0.16;
/** A resting lantern beast sinks this far, so that only its eyes, its moss and its light stay above the water, and shuts its mouth, radians. */
const SINKS = 3, SHUTS = -0.24;

/** The ground where an animal stands: its height, and its slope along the animal. */
interface Footing { x: number; z: number; dir: number; y: number; slope: number }
type Shown = AnimalModel & { pose: number; rest: number; on: Footing };

/** Draws the animals of the simulation. */
export class AnimalView {
  private readonly shown = new Map<Animal, Shown>();
  private readonly eyes = new THREE.Vector3();

  private readonly serpents: SerpentView;
  private readonly crowd: Crowd;
  /** Marks that shine, and the soft light around their animal. */
  private readonly lights: Crowd;
  private readonly halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.serpents = new SerpentView(scene);
    this.crowd = new Crowd(scene, crowdMaterial, true);
    this.lights = new Crowd(scene, crowdShine, false);
    this.halo = new THREE.Mesh(glowShells(16), airLight('#ffffff'));
    this.halo.visible = false;
    scene.add(this.halo);
  }

  update(f: Frame): void {
    const alive = new Set<Animal>(), { crowd, lights, halo } = this;
    crowd.start();
    lights.start();
    halo.visible = false;
    this.serpents.start();
    for (const h of this.sim.wildlife.herds) for (const a of h.all) {
      if (a.trail) {
        this.serpents.draw(a, f);
        continue;
      }
      alive.add(a);
      let m = this.shown.get(a);
      if (!m) {
        m = { ...buildAnimal(a.id, a.species, a.look, a.size), pose: 0, rest: 1, on: { x: NaN, z: NaN, dir: 0, y: 0, slope: 0 } };
        this.shown.set(a, m);
      }
      this.pose(a, m, f);
      if (a.up > -1) crowd.add(m.root);
      if (m.burrow) this.dig(a, m.burrow, f);
      if (m.glow) {
        m.root.matrixWorld.decompose(m.glow.position, m.glow.quaternion, m.glow.scale);
        m.glow.position.y += m.body.position.y * a.size;
        m.glow.rotateZ(m.body.rotation.z);
        lights.add(m.glow);
      }
      if (m.headGlow) {
        m.neck.matrixWorld.decompose(m.headGlow.position, m.headGlow.quaternion, m.headGlow.scale);
        lights.add(m.headGlow);
      }
      if (!a.species.glows) continue;
      halo.material.color.set(a.species.glows);
      halo.visible = f.daylight < 0.95;
      halo.material.opacity = (1 - f.daylight) * NIGHT_LIGHTS.animal.power * (a.species.shine ?? 1);
      halo.position.copy(m.root.position).setY(m.root.position.y + (a.species.top ?? 3) * 0.65);
      halo.scale.setScalar(a.species.eyeLight ?? NIGHT_LIGHTS.animal.wide);
      if (a.species.eyeLight && m.headGlow instanceof THREE.Mesh) {
        const { geometry, matrixWorld } = m.headGlow;
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        m.headGlow.updateMatrixWorld();
        halo.position.copy(this.eyes.copy(geometry.boundingSphere!.center).applyMatrix4(matrixWorld));
        halo.material.opacity = (1 - f.daylight) * NIGHT_LIGHTS.eyes.power * (a.species.shine ?? 1);
      }
    }
    crowd.finish();
    lights.finish();
    for (const a of this.shown.keys()) if (!alive.has(a)) this.shown.delete(a); // geometry is shared per look of a species
  }

  /** Puts the animal where it is and turns it. half = half its length for the slope, 0 if it does not lean. Most animals stand still, so the ground is remembered. */
  private stand(a: Animal, m: Shown, f: Frame, half: number): Footing {
    const { land } = this.sim, { on } = m, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), dir = turn(a.pdir, a.dir, f.alpha);
    if (x !== on.x || z !== on.z || dir !== on.dir) {
      const c = Math.cos(dir) * half, s = Math.sin(dir) * half;
      Object.assign(on, { x, z, dir, y: a.species.swims ? land.surface(x, z) : land.ground(x, z), slope: half ? Math.atan2(land.ground(x + c, z - s) - land.ground(x - c, z + s), 2 * half) : 0 });
    }
    m.root.position.set(x - f.origin.x, on.y, z - f.origin.z);
    m.root.rotation.y = dir;
    return on;
  }

  private pose(a: Animal, m: Shown, f: Frame): void {
    if (a.species.body === 'tortoise') return this.poseTortoise(a, m, f);
    if (a.species.body === 'lanternMaw') return this.poseLanternMaw(a, m, f);
    if (a.species.body === 'tree') return this.poseTree(a, m, f);
    if (a.species.soars) return this.poseGriffin(a, m, f);
    if (a.species.flies) return this.poseGrouse(a, m, f);
    if (a.species.digs) return this.poseSquirrel(a, m, f);
    if (m.waves) return this.poseViper(a, m, f);
    const how = POSE[a.species.body];
    const on = this.stand(a, m, f, how.lean ? 1 : 0), run = smooth(3, 8, a.speed), w = Math.min(1, a.speed), wave = Math.sin(a.stride);
    const hop = m.leap ? smooth(0.4, 1.2, a.speed) * a.size : run;
    m.root.position.y = on.y - 0.05 + Math.abs(wave) * hop * how.bound;
    if (m.leap) {
      m.leap.visible = a.speed > 0.6;
      m.body.visible = !m.leap.visible;
      m.leap.rotation.z = 0.22 * Math.sin(2 * a.stride);
      m.glow?.children.forEach((g, i) => { g.visible = m.leap!.visible === (i === 1); });
    }
    m.body.rotation.z = clamp(on.slope, -0.5, 0.5) + (how.lean ? wave * run * 0.13 : 0);
    m.legs.forEach((l, i) => {
      const shift = run > 0.5 ? (i > 1 ? 2.6 : 0) + (i % 2) * 0.4 : i === 0 || i === 3 ? 0 : Math.PI;
      l.rotation.z = w * (0.36 + run * 0.5) * Math.sin(a.stride + shift);
    });
    const howls = a.state === 'look' && nightLife(f.daylight) > 0 && (a.species.body === 'wolf' || a.species.body === 'northernWolf');
    const want = a.state === 'graze' ? how.eat + (f.calm ? 0 : 0.08 * Math.sin(f.t * 2.4 + a.x)) : a.state === 'run' ? -0.3 : (howls ? HOWL : 0) + 0.03 * Math.sin(f.t + a.x);
    m.pose += (want - m.pose) * Math.min(1, f.dt * 2.6);
    m.neck.rotation.z = m.pose;
    m.neck.rotation.y = a.state === 'look' && !howls ? Math.sin(f.t * 0.5 + a.z) * 0.4 : 0;
  }

  /** The heap of earth stays where the animal lives. */
  private dig(a: Animal, burrow: THREE.Object3D, f: Frame): void {
    burrow.position.set(a.homeX - f.origin.x, this.sim.land.ground(a.homeX, a.homeZ) - 0.05, a.homeZ - f.origin.z);
    burrow.rotation.y = a.homeX;
    this.crowd.add(burrow);
  }

  /** Feeds and scurries on all fours, sits up to look about, and sinks into the ground at its burrow. */
  private poseSquirrel(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0.4), sits = a.state === 'look' && a.speed < 0.3, hop = Math.min(1, a.speed / 3) * Math.abs(Math.sin(a.stride));
    m.shows!.visible = sits;
    m.body.visible = !sits;
    m.root.position.y = on.y + mix(a.pup, a.up, f.alpha) + POSE[a.species.body].bound * hop;
    m.body.rotation.z = clamp(on.slope, -0.5, 0.5) + 0.15 * Math.sin(a.stride) * Math.min(1, a.speed / 3);
    m.shows!.rotation.y = f.calm ? 0 : 0.5 * Math.round(Math.sin(f.t * 0.6 + a.homeX) * 1.4);
  }

  /** Lies with its head low, watches the balloon as it comes, or flies: it beats its wings to climb, glides otherwise, and leans into its turns. */
  private poseGriffin(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), up = mix(a.pup, a.up, f.alpha), flies = up > 0.05, k = 1 - Math.exp(-f.gameDt * 1.8);
    m.leap!.visible = flies;
    m.body.visible = !flies;
    m.root.position.y = on.y + (flies ? up + 1.4 * Math.min(1, up / 3) : 0);
    if (flies) {
      const turning = (turn(a.pdir, a.dir, 1) - a.pdir) / CFG.step, climb = clamp((a.up - a.pup) / CFG.step / 8, -0.35, 0.5);
      m.pose += (clamp(-turning * 1.1, -0.65, 0.65) - m.pose) * k;
      m.rest += ((a.state === 'run' && climb > 0.03 ? 1 : 0.12) - m.rest) * k;
      m.leap!.rotation.set(m.pose, 0, climb * 0.7);
      beat(m.wings!, 0.06 + 0.62 * m.rest * Math.sin(a.stride));
      return;
    }
    const awake = a.state === 'look', b = this.sim.balloon;
    m.neck.rotation.z += ((awake ? 0.03 * Math.sin(f.t) : POSE.griffin.eat + (f.calm ? 0 : 0.03 * Math.sin(f.t * 0.6))) - m.neck.rotation.z) * k;
    const to = Math.atan2(a.z - b.z, b.x - a.x) - a.dir, side = awake ? clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1, 1) : 0;
    m.neck.rotation.y += (side - m.neck.rotation.y) * k;
  }

  /** Lies coiled in the sun, or crawls: waves run down its body as fast as it moves on, so that it seems to push itself along. */
  private poseViper(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 1.2), crawls = a.speed > 0.12, n = m.waves!.length;
    m.pose += (a.speed * f.gameDt) / VIPER_WAVE;
    const now = Math.floor(m.pose * n) % n;
    m.body.visible = !crawls;
    m.waves!.forEach((w, i) => {
      w.visible = crawls && i === now;
      w.rotation.z = on.slope;
    });
    m.body.rotation.z = on.slope;
  }

  /** Walks and pecks, raises its tail while it looks about, or flies with beating wings. */
  private poseGrouse(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), up = mix(a.pup, a.up, f.alpha), flies = up > 0, shows = !!m.shows && !flies && a.state === 'look', t = f.calm ? 0 : f.t + a.x;
    m.leap!.visible = flies;
    if (m.shows) {
      m.shows.visible = shows;
      m.shows.rotation.y = shows ? 0.3 * Math.sin(t * 0.8) : 0;
    }
    m.body.visible = !flies && !shows;
    if (a.species.swims) m.root.position.y = on.y + up - DRAFT * a.size + (flies || f.calm ? 0 : 0.03 * Math.sin(t * 1.9));
    else m.root.position.y = flies ? Math.max(0, on.y) + 0.6 + up : on.y - 0.05 + 0.05 * Math.abs(Math.sin(a.stride)) * Math.min(1, a.speed);
    m.body.rotation.z = a.state === 'graze' ? POSE[a.species.body].eat * smooth(0.2, 0.7, Math.sin(t * (a.species.swims ? 0.7 : 1.7))) : 0; // ducks turn tail up
    if (!flies) return;
    m.leap!.rotation.z = a.up > a.pup ? 0.45 : a.up < a.pup ? -0.2 : 0;
    beat(m.wings!, 0.1 + 0.7 * Math.sin(a.stride));
  }

  /** At rest only its light, its eyes and a mossy hump show. As the balloon comes near it rises and slowly opens its mouth. */
  private poseLanternMaw(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), t = f.calm ? 0 : f.t;
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / 2.2));
    m.root.position.y = on.y - AFLOAT - SINKS * m.rest + 0.12 * Math.sin(t * 0.7);
    m.neck.rotation.z = mix(0.04 + 0.06 * Math.sin(t * 0.45), SHUTS, m.rest);
  }

  /** At rest it looks like any old tree. Then its eyes open, the roots come out as legs and its boughs sink down as arms. */
  private poseTree(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), walk = Math.min(1, a.speed * 1.5), wave = Math.sin(a.stride);
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / 1.6));
    const sleeps = m.rest > 0.8, up = smooth(0, 0.8, m.rest);
    m.root.position.y = on.y - 0.1 + 0.15 * Math.abs(wave) * walk;
    m.asleep!.visible = sleeps;
    m.body.visible = !sleeps;
    // both figures hold their boughs up at the moment they change places
    m.body.rotation.set(0.035 * wave * walk, 0, f.calm ? 0 : 0.012 * Math.sin(f.t * 0.7));
    m.legs.forEach((l, i) => { l.rotation.z = 0.32 * walk * (i ? -wave : wave); });
    m.arms!.forEach((arm, i) => { arm.rotation.set((i ? 1 : -1) * 1.9 * up, 0, (i ? 1 : -1) * 0.22 * wave * walk * (1 - up)); });
  }

  /** At rest it is a low hill with a tree; then it stands up, puts out its head and legs, and goes. */
  private poseTortoise(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 4);
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / 2.5));
    const up = 1 - m.rest, breath = f.calm ? 0 : 0.05 * Math.sin(f.t * 0.8);
    m.root.position.y = on.y - 0.1;
    m.body.position.y = -LIES * m.rest + breath + 0.1 * Math.abs(Math.sin(a.stride)) * up;
    m.body.rotation.z = clamp(on.slope, -0.3, 0.3);
    m.body.rotation.x = 0.03 * Math.sin(a.stride) * up;
    m.legs.forEach((l, i) => {
      l.rotation.z = 0.3 * Math.min(1, a.speed * 2.5) * Math.sin(a.stride + (i === 0 || i === 3 ? 0 : Math.PI));
      l.position.y = 2.3 + (LIES - 0.35) * m.rest;
      l.scale.setScalar(1 - 0.35 * m.rest);
    });
    m.pose = POSE.tortoise.eat * m.rest;
    m.neck.position.x = 5.2 - 3.4 * m.rest;
    m.neck.scale.setScalar(1 - 0.35 * m.rest);
    m.neck.rotation.z = m.pose + breath;
    m.neck.rotation.y = up * (f.calm ? 0 : 0.35 * Math.sin(f.t * 0.3 + a.left * 0.05));
  }
}
