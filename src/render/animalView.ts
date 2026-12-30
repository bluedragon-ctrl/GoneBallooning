import * as THREE from 'three';
import { CFG } from '../config';
import { NIGHT_LIGHTS } from '../data/light';
import type { Animal } from '../sim/animals';
import { nightLife } from '../sim/daylight';
import { clamp, fade, mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { buildAnimal, type AnimalModel } from './animals/models';
import { beat } from './animals/parts';
import { AFLOAT } from './animals/lanternMaw';
import { DEPTH } from './animals/longNeck';
import { VIPER_WAVE } from './animals/snakes';
import { addEmpty, Crowd } from './crowd';
import { closerIn, type Frame } from './frame';
import { glowShells } from './geometry';
import { SerpentView } from './serpentView';
import { airLight, crowdMaterial, crowdShine } from './stage';

/** Wolves raise their heads this far to howl, at night. */
const HOWL = 0.75;
/** A resting tortoise lies on the ground with its legs drawn in, metres. */
const LIES = 2.4;

const { grow: GROW } = CFG.animals;
/** Lights in the air around animals that shine, at most so many at once. */
const HALOS = 12;
/** A resting lantern beast sinks this far, so that only its eyes, its moss and its light stay above the water, and shuts its mouth, radians. */
const SINKS = 3, SHUTS = -0.24;

/** The long neck at rest: how far it sinks, metres, and how far its neck lies down, radians. */
const NECK = { sinks: 1.5, lies: -1.35 };

/** The ground where an animal stands: its height, and its slope along the animal. */
interface Footing { x: number; z: number; dir: number; y: number; slope: number; /** Depth of the water. */ deep: number }
/** gait: 0 walks, 1 gallops. grown: 0 as it appears, then 1. */
type Shown = AnimalModel & { pose: number; rest: number; gait: number; grown: number; on: Footing };

/** Draws the animals of the simulation. */
export class AnimalView {
  private readonly shown = new WeakMap<Animal, Shown>();
  /** Those that were already there while too far away to be drawn. They need not grow when they come into sight. */
  private readonly waiting = new WeakSet<Animal>();
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  private readonly serpents: SerpentView;
  private readonly crowd: Crowd;
  /** Marks that shine, and the soft light around their animal. */
  private readonly lights: Crowd;
  /** Each has the strength of its light in its colour. */
  private readonly halos = new THREE.InstancedMesh(glowShells(16), airLight('#ffffff'), HALOS);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.serpents = new SerpentView(scene);
    this.crowd = new Crowd(scene, crowdMaterial, true);
    this.lights = new Crowd(scene, crowdShine, false);
    this.halos.setColorAt(0, this.color); // or the first frame would be drawn without colours of their own
    addEmpty(scene, this.halos);
  }

  update(f: Frame): void {
    const { crowd, lights, halos } = this;
    crowd.start();
    lights.start();
    halos.count = 0;
    this.serpents.start();
    const { giants, vanish, shows } = CFG.animals, ends = Math.min(vanish, shows * closerIn(f));
    for (const herds of [this.sim.wildlife.herds, this.sim.folk.herds()]) for (const h of herds) {
      const [first] = h.all, near = fade(Math.hypot(first.x - f.x, first.z - f.z), h.giant ? giants.vanish : ends, GROW.shrinks);
      for (const a of h.all) {
        if (a.trail) this.serpents.draw(a, f);
        else if (a.species.deep) continue; // see fishView.ts
        else this.draw(a, near, f);
      }
    }
    crowd.finish();
    lights.finish();
    halos.material.opacity = 1 - f.daylight;
    halos.visible = halos.count > 0;
    halos.instanceMatrix.needsUpdate = halos.instanceColor!.needsUpdate = true;
  }

  /** near: 1, or less where its herd is about to vanish. */
  private draw(a: Animal, near: number, f: Frame): void {
    const { crowd, lights } = this;
    let m = this.shown.get(a);
    if (!m) {
      if (near < 0.02) {
        this.waiting.add(a);
        return;
      }
      m = { ...buildAnimal(a.id, a.species, a.look, a.size), pose: 0, rest: 1, gait: 0, grown: Math.hypot(a.x - f.x, a.z - f.z) > GROW.beyond && !this.waiting.has(a) ? 0 : 1, on: { x: NaN, z: NaN, dir: 0, y: 0, slope: 0, deep: 0 } };
      this.shown.set(a, m);
    }
    m.grown = Math.min(1, m.grown + f.dt / GROW.seconds);
    const share = smooth(0, 1, m.grown) * near;
    if (share < 0.02) return;
    m.root.scale.setScalar(a.size * share);
    this.pose(a, m, f);
    if (a.up > -1) crowd.add(m.root);
    if (m.burrow) this.dig(a, m.burrow, share, f);
    if (m.glow) {
      m.root.matrixWorld.decompose(m.glow.position, m.glow.quaternion, m.glow.scale);
      m.glow.position.y += m.body.position.y * a.size * share;
      m.glow.rotateZ(m.body.rotation.z);
      lights.add(m.glow);
    }
    if (m.headGlow) {
      m.neck.matrixWorld.decompose(m.headGlow.position, m.headGlow.quaternion, m.headGlow.scale);
      lights.add(m.headGlow);
    }
    if (a.species.glows) this.halo(a, m, a.species.glows, share, 1 - f.daylight);
  }

  /** The soft light around an animal that shines, or only around its eyes. */
  private halo(a: Animal, m: Shown, color: string, share: number, night: number): void {
    const { halos, dummy } = this, { eyeLight, shine = 1, top = 3 } = a.species;
    if (night <= 0.05 || halos.count === HALOS) return;
    if (eyeLight && m.lightAt) dummy.position.copy(m.lightAt).applyMatrix4(m.neck.matrixWorld);
    else dummy.position.copy(m.root.position).setY(m.root.position.y + top * 0.65);
    dummy.scale.setScalar(eyeLight ?? NIGHT_LIGHTS.animal.wide);
    dummy.updateMatrix();
    halos.setMatrixAt(halos.count, dummy.matrix);
    halos.setColorAt(halos.count++, this.color.set(color).multiplyScalar((eyeLight ? NIGHT_LIGHTS.eyes : NIGHT_LIGHTS.animal).power * shine * share));
  }

  /** Puts the animal where it is and turns it. half = half its length for the slope, 0 if it does not lean. Most animals stand still, so the ground is remembered. */
  private stand(a: Animal, m: Shown, f: Frame, half: number): Footing {
    const { land } = this.sim, { on } = m, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), dir = turn(a.pdir, a.dir, f.alpha);
    if (x !== on.x || z !== on.z || dir !== on.dir) {
      const c = Math.cos(dir) * half, s = Math.sin(dir) * half;
      const { h, water } = land.at(x, z), wet = a.species.swims || a.species.dives;
      Object.assign(on, { x, z, dir, y: wet ? Math.max(h, water) : h, deep: Math.max(0, water - h), slope: half ? Math.atan2(land.ground(x + c, z - s) - land.ground(x - c, z + s), 2 * half) : 0 });
    }
    m.root.position.set(x - f.origin.x, on.y, z - f.origin.z);
    m.root.rotation.y = dir;
    return on;
  }

  private pose(a: Animal, m: Shown, f: Frame): void {
    if (a.species.body === 'tortoise') return this.poseTortoise(a, m, f);
    if (a.species.body === 'lanternMaw') return this.poseLanternMaw(a, m, f);
    if (a.species.body === 'longNeck') return this.poseLongNeck(a, m, f);
    if (a.species.body === 'tree') return this.poseTree(a, m, f);
    if (a.species.soars) return this.poseGriffin(a, m, f);
    if (a.species.dives) return this.poseDiver(a, m, f);
    const strides = !!m.wings && (m.legs.length > 0 || m.neck.children.length > 0); // cranes, storks, herons, swans: on the ground they move like others with a neck
    if (strides) {
      const flies = mix(a.pup, a.up, f.alpha) > 0;
      if (flies !== m.leap!.visible) m.pose = m.rest = 0;
      m.leap!.visible = flies;
      m.body.visible = !flies;
      if (flies) return this.poseFlight(a, m, f, this.stand(a, m, f, 0));
    } else if (a.species.flies) return this.poseGrouse(a, m, f);
    if (a.species.digs) return this.poseSquirrel(a, m, f);
    if (m.waves) return this.poseViper(a, m, f);
    const { eat = 0, bound = 0, draft = 0, upright } = m.moves;
    const on = this.stand(a, m, f, upright ? 0 : 1), run = smooth(3, 8, a.speed), w = Math.min(1, a.speed), wave = Math.sin(a.stride);
    const hops = m.leap && !strides, hop = hops ? smooth(0.4, 1.2, a.speed) * a.size : run;
    m.root.position.y = on.y - 0.05 + Math.abs(wave) * hop * bound;
    if (a.species.swims) m.root.position.y = on.y - draft * a.size + (f.calm ? 0 : 0.03 * Math.sin(f.t * 1.4 + a.x));
    if (m.leap && hops) {
      m.leap.visible = a.speed > 0.6;
      m.body.visible = !m.leap.visible;
      m.leap.rotation.z = 0.22 * Math.sin(2 * a.stride);
      m.glow?.children.forEach((g, i) => { g.visible = m.leap!.visible === (i === 1); });
    }
    m.body.rotation.z = clamp(on.slope, -0.5, 0.5) + (upright ? 0 : wave * run * 0.13);
    m.gait += ((run > 0.5 ? 1 : 0) - m.gait) * (1 - Math.exp(-f.gameDt * 9)); // the legs change step over a moment, not at once
    m.legs.forEach((l, i) => {
      const walks = Math.sin(a.stride + (i === 0 || i === 3 ? 0 : Math.PI)), gallops = Math.sin(a.stride + (i > 1 ? 2.6 : 0) + (i % 2) * 0.4);
      l.rotation.z = w * (0.36 + run * 0.5) * mix(walks, gallops, m.gait);
    });
    const howls = a.state === 'look' && nightLife(f.daylight) > 0 && (a.species.body === 'wolf' || a.species.body === 'northernWolf');
    const want = a.state === 'graze' ? eat + (f.calm ? 0 : 0.08 * Math.sin(f.t * 2.4 + a.x)) : a.state === 'run' ? -0.3 : (howls ? HOWL : 0) + 0.03 * Math.sin(f.t + a.x);
    m.pose += (want - m.pose) * Math.min(1, f.dt * 2.6);
    m.neck.rotation.z = m.pose;
    m.neck.rotation.y = a.state === 'look' && !howls ? Math.sin(f.t * 0.5 + a.z) * 0.4 : 0;
  }

  /** The heap of earth stays where the animal lives. */
  private dig(a: Animal, burrow: THREE.Object3D, share: number, f: Frame): void {
    burrow.position.set(a.homeX - f.origin.x, this.sim.land.ground(a.homeX, a.homeZ) - 0.05, a.homeZ - f.origin.z);
    burrow.rotation.y = a.homeX;
    burrow.scale.setScalar(share);
    this.crowd.add(burrow);
  }

  /** Feeds and scurries on all fours, sits up to look about, and sinks into the ground at its burrow. */
  private poseSquirrel(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0.4), sits = a.state === 'look' && a.speed < 0.3, hop = Math.min(1, a.speed / 3) * Math.abs(Math.sin(a.stride));
    m.shows!.visible = sits;
    m.body.visible = !sits;
    m.root.position.y = on.y + mix(a.pup, a.up, f.alpha) + m.moves.bound! * hop;
    m.body.rotation.z = clamp(on.slope, -0.5, 0.5) + 0.15 * Math.sin(a.stride) * Math.min(1, a.speed / 3);
    m.shows!.rotation.y = f.calm ? 0 : 0.5 * Math.round(Math.sin(f.t * 0.6 + a.homeX) * 1.4);
  }

  /** Runs and sits up on the bank like others with a burrow, and lies in the water up to its back; `up` below 0 takes it under. */
  private poseDiver(a: Animal, m: Shown, f: Frame): void {
    const { bound = 0, draft = 0, lifts = 0 } = m.moves, on = this.stand(a, m, f, 0.6), lies = draft * a.size, wet = Math.min(1, on.deep / Math.max(0.1, lies)), go = Math.min(1, a.speed / 2), t = f.calm ? 0 : f.t + a.homeX;
    const up = mix(a.pup, a.up, f.alpha), sits = !!m.shows && !wet && a.state === 'look' && a.speed < 0.3;
    if (m.shows) m.shows.visible = sits;
    m.body.visible = !sits;
    m.root.position.y = on.y - Math.min(on.deep, lies) + 1.3 * up + (wet ? 0.03 * Math.sin(t * 1.3) : bound * go * Math.abs(Math.sin(a.stride)));
    m.body.rotation.z = wet ? lifts * wet + (up < 0 ? 1.1 * up : 0) : clamp(on.slope, -0.5, 0.5) + 0.12 * go * Math.sin(a.stride);
    if (sits) m.shows!.rotation.y = 0.5 * Math.round(Math.sin(t * 0.6) * 1.4);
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
    const awake = a.state === 'look';
    m.neck.rotation.z += ((awake ? 0.03 * Math.sin(f.t) : m.moves.eat! + (f.calm ? 0 : 0.03 * Math.sin(f.t * 0.6))) - m.neck.rotation.z) * k;
    m.neck.rotation.y += ((awake ? this.toBalloon(a, 1) : 0) - m.neck.rotation.y) * k;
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
    if (a.species.swims) m.root.position.y = on.y + up - m.moves.draft! * a.size + (flies || f.calm ? 0 : 0.03 * Math.sin(t * 1.9));
    else m.root.position.y = flies ? this.sim.land.surface(on.x, on.z) + 0.6 * Math.min(1, up) + up : on.y - 0.05 + 0.05 * Math.abs(Math.sin(a.stride)) * Math.min(1, a.speed);
    m.body.rotation.z = a.state === 'graze' ? m.moves.eat! * smooth(0.2, 0.7, Math.sin(t * (a.species.swims ? 0.7 : 1.7))) : 0; // ducks turn tail up
    if (!flies) m.pose = m.rest = 0;
    else this.poseWings(a, m, f);
  }

  /** The same for birds that stand high: their body stays at the height it had. */
  private poseFlight(a: Animal, m: Shown, f: Frame, on: Footing): void {
    m.root.position.y = this.sim.land.surface(on.x, on.z) + mix(a.pup, a.up, f.alpha) - (m.moves.draft ?? 0) * a.size;
    this.poseWings(a, m, f);
  }

  private poseWings(a: Animal, m: Shown, f: Frame): void {
    if (a.air) { // on its way: leans into its turns, and beats its wings less while it glides down
      const { climb } = a.air, k = 1 - Math.exp(-f.gameDt * 3), turning = (turn(a.pdir, a.dir, 1) - a.pdir) / CFG.step, { glides: still = 0 } = a.species.flights!;
      // storks and cranes hold their wings still for a while, then beat them again
      const rests = still && climb < 1 ? smooth(-0.25, 0.25, Math.sin(a.stride * 0.09 + a.homeX) - 1 + 2 * still) : 0, wide = climb < -1 && a.speed > 6 ? 0.25 : 0.7;
      m.pose += (clamp(-turning * 0.9, -0.5, 0.5) - m.pose) * k;
      m.rest += (clamp(climb / 11, -0.2, 0.45) - m.rest) * k;
      m.leap!.rotation.set(m.pose, 0, m.rest);
      beat(m.wings!, 0.1 + mix(wide, 0.02, rests) * Math.sin(a.stride));
      return;
    }
    m.leap!.rotation.set(0, 0, a.up > a.pup ? 0.45 : a.up < a.pup ? -0.2 : 0);
    beat(m.wings!, 0.1 + 0.7 * Math.sin(a.stride));
  }

  /** Lets rest follow over so many seconds: 1 while it lies still, 0 while it is awake. */
  private ease(a: Animal, m: Shown, f: Frame, seconds: number): void {
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / seconds));
  }

  /** Which way the balloon is from where it faces, radians, up to this far to each side. */
  private toBalloon(a: Animal, most: number): number {
    const { x, z } = this.sim.balloon, to = Math.atan2(a.z - z, x - a.x) - a.dir;
    return clamp(Math.atan2(Math.sin(to), Math.cos(to)), -most, most);
  }

  /** At rest only its light, its eyes and a mossy hump show. As the balloon comes near it rises and slowly opens its mouth. */
  private poseLanternMaw(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), t = f.calm ? 0 : f.t;
    this.ease(a, m, f, 2.2);
    m.root.position.y = on.y - AFLOAT - SINKS * m.rest + 0.12 * Math.sin(t * 0.7);
    m.neck.rotation.z = mix(0.04 + 0.06 * Math.sin(t * 0.45), SHUTS, m.rest);
  }

  /** At rest only its humps show. As the balloon comes near, it rises and lifts its long neck out of the water, and looks about. */
  private poseLongNeck(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), t = f.calm ? 0 : f.t, k = 1 - Math.exp(-f.gameDt / 1.8);
    this.ease(a, m, f, 3);
    m.root.position.y = on.y - DEPTH - NECK.sinks * m.rest + 0.16 * Math.sin(t * 0.6);
    m.body.rotation.z = 0.012 * Math.sin(t * 0.45);
    m.pose += ((a.state === 'look' ? this.toBalloon(a, 0.7) : 0) - m.pose) * k;
    m.neck.rotation.set(0, m.pose, mix(0.03 * Math.sin(t * 0.5) - (a.state === 'walk' ? 0.12 : 0), NECK.lies, m.rest));
  }

  /** At rest it looks like any old tree. Then its eyes open, the roots come out as legs and its boughs sink down as arms. */
  private poseTree(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), walk = Math.min(1, a.speed * 1.5), wave = Math.sin(a.stride);
    this.ease(a, m, f, 1.6);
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
    this.ease(a, m, f, 2.5);
    const up = 1 - m.rest, breath = f.calm ? 0 : 0.05 * Math.sin(f.t * 0.8);
    m.root.position.y = on.y - 0.1;
    m.body.position.y = -LIES * m.rest + breath + 0.1 * Math.abs(Math.sin(a.stride)) * up;
    m.body.rotation.z = clamp(on.slope, -0.3, 0.3);
    m.body.rotation.x = 0.03 * Math.sin(a.stride) * up;
    m.legs.forEach((l, i) => {
      l.rotation.z = 0.3 * Math.min(1, a.speed * 2.5) * Math.sin(a.stride + (i === 0 || i === 3 ? 0 : Math.PI));
      l.position.y = m.legsAt + (LIES - 0.35) * m.rest;
      l.scale.setScalar(1 - 0.35 * m.rest);
    });
    m.pose = m.moves.eat! * m.rest;
    m.neck.position.x = m.neckAt[0] - 3.4 * m.rest;
    m.neck.scale.setScalar(1 - 0.35 * m.rest);
    m.neck.rotation.z = m.pose + breath;
    m.neck.rotation.y = up * (f.calm ? 0 : 0.35 * Math.sin(f.t * 0.3 + a.left * 0.05));
  }
}
