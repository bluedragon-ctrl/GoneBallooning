import * as THREE from 'three';
import { CFG } from '../config';
import { PLANT_SHAPES, type PlantKind } from '../data/biomes';
import { landmarkKind } from '../data/landmarks';
import type { Animal } from '../sim/animals';
import { toWorld, type Landmark } from '../sim/landmarks';
import { cellsWithin, clamp, mix, mod, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { jay, jayWing, owl, owlWing, raven, ravenWing, WING } from './animals/birds';
import { aside } from './aside';
import { Crowd } from './crowd';
import { Refresh, type Frame } from './frame';
import { merge, type Part } from './geometry';

/** Birds that sit on treetops: how many parties and birds in each, how fast they fly, how close the balloon may come, and seconds they stay at most. */
interface Habit { parties: number; birds: readonly [number, number]; speed: number; shy: number; stay: readonly [number, number]; arc: number; feet: number; flaps: number; size: number }
const JAYS: Habit = { parties: 3, birds: [3, 5], speed: 13, shy: 50, stay: [40, 100], arc: 9, feet: 0.4, flaps: 17, size: 1.25 };
const OWLS: Habit = { parties: 2, birds: [1, 1], speed: 9, shy: 26, stay: [14, 34], arc: 2.5, feet: 0, flaps: 3.2, size: 1.15 };
/** They live on these trees, up to FAR from the balloon, and are forgotten beyond GONE. */
const TREES: ReadonlySet<PlantKind> = new Set<PlantKind>(['beech', 'copper', 'lime']), FAR = 170, GONE = 250;
const RAVENS_FAR = 700, RAVEN = 1.3;

interface Spot { x: number; y: number; z: number }
interface Bird { from: Spot; to: Spot; /** Seconds since it left; below 0 it still waits. */ t: number; lasts: number; dir: number; own: number }
interface Party { birds: Bird[]; left: number }

/** A bird put together from a sitting figure, a flying one, and wings that beat. */
class Model {
  readonly sits = new THREE.Group();
  readonly flies = new THREE.Group();
  readonly heads: THREE.Mesh[] = [];
  private readonly wings: THREE.Mesh[];

  constructor(sitting: Part[], flying: Part[], wing: Part[], at: readonly [number, number, number]) {
    this.sits.add(new THREE.Mesh(merge(sitting)));
    this.flies.add(new THREE.Mesh(merge(flying)));
    const g = merge(wing);
    this.wings = [1, -1].map((side) => {
      const m = new THREE.Mesh(g);
      m.position.set(at[0], at[1], side * at[2]);
      m.scale.z = side;
      return m;
    });
    this.flies.add(...this.wings);
    this.flies.rotation.order = this.sits.rotation.order = 'YXZ';
  }

  /** Wings up by this angle. */
  beat(up: number): void {
    this.wings.forEach((m, i) => { m.rotation.x = i ? up : -up; });
  }
}

/** Jays by day and owls by night in the treetops of the Wild wood, and ravens at old walls. Only decoration. */
export class WoodBirds {
  private readonly crowd: Crowd;
  private readonly eyes: Crowd;
  private readonly jay = new Model(jay(true), jay(false), jayWing(), WING.jay);
  private readonly raven = new Model(raven(true), raven(false), ravenWing(), WING.raven);
  private readonly owl: Model;
  /** Eyes of an owl that sits and one that flies. */
  private readonly shine: THREE.Mesh[];
  private readonly jays: Party[] = [];
  private readonly owls: Party[] = [];
  private readonly look = new Refresh(1, 40);
  private places: Landmark[] = [];
  /** Living trees that were seen asleep. */
  private readonly asleep = new WeakSet<Animal>();

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const a = owl(true), b = owl(false);
    this.owl = new Model(a.body, b.body, owlWing(), WING.owl);
    this.shine = [a, b].map((o, i) => {
      const head = new THREE.Mesh(merge(o.head));
      head.position.set(...o.headAt);
      (i ? this.owl.flies : this.owl.sits).add(head);
      this.owl.heads.push(head);
      return new THREE.Mesh(merge(o.eyes));
    });
    this.crowd = new Crowd(scene, new THREE.MeshLambertMaterial({ vertexColors: true }), true);
    this.eyes = new Crowd(scene, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  }

  update(f: Frame): void {
    const dry = 1 - smooth(0.2, 0.6, this.sim.weather.wet), day = smooth(0.35, 0.6, f.daylight) * dry, night = 1 - smooth(0.12, 0.35, f.daylight);
    if (this.look.due(f)) {
      this.places = this.sim.landmarks.around(f.x, f.z, RAVENS_FAR).filter((l) => landmarkKind(l.kind).ravens);
      this.settle(this.jays, JAYS, day > 0.05, f);
      this.settle(this.owls, OWLS, night > 0.05, f);
    }
    this.crowd.start();
    this.eyes.start();
    if (day > 0.01) {
      this.wake(f);
      this.move(this.jays, JAYS, this.jay, day, f);
      for (const l of this.places) this.ravens(l, day, f);
    }
    if (night > 0.01) this.move(this.owls, OWLS, this.owl, night, f);
    this.crowd.finish();
    this.eyes.finish();
  }

  /** Forgets parties left behind and finds treetops for new ones. */
  private settle(all: Party[], habit: Habit, out: boolean, f: Frame): void {
    for (let i = all.length - 1; i >= 0; i--) if (!out || Math.hypot(all[i].birds[0].to.x - f.x, all[i].birds[0].to.z - f.z) > GONE) all.splice(i, 1);
    if (!out || all.length >= habit.parties) return;
    const tops = this.treetops(f.x, f.z, FAR).filter((q) => Math.hypot(q.x - f.x, q.z - f.z) > 60);
    while (tops.length > 20 && all.length < habit.parties) {
      const first = tops[Math.floor(Math.random() * tops.length)], n = Math.round(mix(habit.birds[0], habit.birds[1], Math.random()));
      const birds = nearest(tops, first, n).map((to): Bird => ({ from: to, to, t: Infinity, lasts: 1, dir: Math.random() * TAU, own: Math.random() * 9 }));
      all.push({ birds, left: mix(habit.stay[0], habit.stay[1], Math.random()) });
    }
  }

  /** As a living tree wakes, the birds in its crown fly up and away. */
  private wake(f: Frame): void {
    for (const { all: [a] } of this.sim.wildlife.herds) {
      if (a?.species.body !== 'tree') continue;
      if (a.state === 'graze') { this.asleep.add(a); continue; }
      if (!this.asleep.delete(a)) continue;
      const y = this.sim.land.ground(a.x, a.z), crown = (i: number): Spot => ({ x: a.x + 3.5 * Math.cos(i * 2.4), y: y + 17 + (i % 3), z: a.z + 3.5 * Math.sin(i * 2.4) });
      const p: Party = { left: 0, birds: Array.from({ length: 9 }, (_, i) => ({ from: crown(i), to: crown(i), t: Infinity, lasts: 1, dir: 0, own: i })) };
      this.leave(p, JAYS, f);
      if (p.birds[0].t < 1) this.jays.push(p);
    }
  }

  private treetops(x: number, z: number, reach: number): Spot[] {
    return cellsWithin(x, z, reach, CFG.world.chunk).flatMap(([i, j]) => this.sim.plants.solidsOf(i, j))
      .filter((q) => TREES.has(q.kind) && Math.hypot(q.x - x, q.z - z) < reach).map((q) => ({ x: q.x, y: q.y + PLANT_SHAPES[q.kind]!.top * q.size - 0.4, z: q.z }));
  }

  /** Off to other treetops, away from the balloon. */
  private leave(p: Party, habit: Habit, f: Frame): void {
    const { to } = p.birds[0], dx = to.x - f.x, dz = to.z - f.z, d = Math.hypot(dx, dz) || 1, far = mix(55, 95, Math.random()), turn = (Math.random() - 0.5) * 1.6;
    const ax = (dx * Math.cos(turn) - dz * Math.sin(turn)) / d, az = (dx * Math.sin(turn) + dz * Math.cos(turn)) / d;
    const tops = nearest(this.treetops(to.x + ax * far, to.z + az * far, 45), { x: to.x + ax * far, z: to.z + az * far }, p.birds.length);
    p.left = tops.length ? mix(habit.stay[0], habit.stay[1], Math.random()) : 5;
    if (tops.length < p.birds.length) return;
    p.birds.forEach((b, i) => {
      b.from = b.to;
      b.to = tops[i];
      b.t = -Math.random() * (p.birds.length > 1 ? 0.9 : 0);
      b.lasts = Math.max(2, Math.hypot(b.to.x - b.from.x, b.to.z - b.from.z) / habit.speed);
    });
  }

  private move(all: readonly Party[], habit: Habit, model: Model, out: number, f: Frame): void {
    for (const p of all) {
      const { to } = p.birds[0], rests = p.birds.every((b) => b.t > b.lasts);
      if (rests && ((p.left -= f.gameDt) < 0 || (Math.hypot(to.x - f.x, to.z - f.z) < habit.shy && f.y < to.y + 45))) this.leave(p, habit, f);
      for (const b of p.birds) {
        b.t += f.gameDt;
        const k = clamp(b.t / b.lasts, 0, 1), size = habit.size * out * (1 - smooth(0.8 * GONE, GONE, Math.hypot(b.to.x - f.x, b.to.z - f.z)));
        if (size < 0.02) continue;
        if (k > 0 && k < 1) this.inFlight(b, k, habit, model, size, f);
        else this.perched(b, k ? b.to : b.from, habit, model, size, f);
      }
    }
  }

  private inFlight(b: Bird, k: number, habit: Habit, model: Model, size: number, f: Frame): void {
    const e = k * k * (3 - 2 * k), y = mix(b.from.y, b.to.y, e) + habit.feet + habit.arc * Math.sin(k * Math.PI), sideways = Math.sin(k * Math.PI) * 5 * Math.sin(b.own);
    b.dir = Math.atan2(b.from.z - b.to.z, b.to.x - b.from.x);
    const [x, z] = aside(mix(b.from.x, b.to.x, e) + Math.sin(b.dir) * sideways, y, mix(b.from.z, b.to.z, e) + Math.cos(b.dir) * sideways, f), { flies } = model;
    flies.position.set(x - f.origin.x, y, z - f.origin.z);
    flies.rotation.set(0.3 * Math.cos(k * Math.PI) * Math.sin(b.own), b.dir, 0.35 * Math.cos(k * Math.PI));
    flies.scale.setScalar(size);
    // owls glide most of the way
    model.beat(habit === OWLS && k > 0.25 && k < 0.85 ? 0.12 : 0.15 + 0.6 * Math.sin(f.t * habit.flaps + b.own));
    if (model.heads[1]) model.heads[1].rotation.y = 0;
    this.draw(flies, 1, model);
  }

  private perched(b: Bird, at: Spot, habit: Habit, model: Model, size: number, f: Frame): void {
    const { sits, heads: [head] } = model, t = f.calm ? 0 : f.t + b.own;
    sits.position.set(at.x - f.origin.x, at.y + habit.feet * size, at.z - f.origin.z);
    sits.rotation.set(0, b.dir + (head ? 0 : 0.5 * Math.round(Math.sin(t * 0.7) * 1.4)), 0);
    sits.scale.setScalar(size);
    // an owl keeps its eyes on the balloon, as far as its neck turns
    if (head) head.rotation.y = clamp(mod(Math.atan2(at.z - f.z, f.x - at.x) - b.dir + Math.PI, TAU) - Math.PI, -2.4, 2.4);
    this.draw(sits, 0, model);
  }

  private draw(o: THREE.Object3D, flying: 0 | 1, model: Model): void {
    this.crowd.add(o);
    const head = model.heads[flying];
    if (!head) return;
    const eyes = this.shine[flying];
    head.matrixWorld.decompose(eyes.position, eyes.quaternion, eyes.scale);
    this.eyes.add(eyes);
  }

  /** One sits on top, the other circles and now and then tumbles in the air. */
  private ravens(l: Landmark, out: number, f: Frame): void {
    const { sim, raven: { sits, flies } } = this, [px, py, pz] = landmarkKind(l.kind).ravens!, [x0, z0] = toWorld(l, px, pz), top = l.y + py;
    const size = RAVEN * out * (1 - smooth(0.8 * RAVENS_FAR, RAVENS_FAR, Math.hypot(l.x - f.x, l.z - f.z))), t = f.calm ? 0 : f.t + l.x;
    if (size < 0.02) return;
    sits.position.set(x0 - f.origin.x, top + 0.55 * size, z0 - f.origin.z);
    sits.rotation.set(0, l.turn + 0.8 * Math.round(Math.sin(t * 0.3) * 1.5), 0);
    sits.scale.setScalar(size);
    this.crowd.add(sits);
    const r = 24 + 8 * Math.sin(sim.time * 0.06 + l.z), a = (sim.time * 9) / 24 + l.x, tumble = smooth(0.96, 1, Math.sin(sim.time * 0.33 + l.x));
    const y = Math.max(top + 7 + 5 * Math.sin(sim.time * 0.11 + l.x), sim.land.surface(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r) + 26) - 3 * tumble, [x, z] = aside(x0 + Math.cos(a) * r, y, z0 + Math.sin(a) * r, f);
    flies.position.set(x - f.origin.x, y, z - f.origin.z);
    flies.rotation.set(0.35 + Math.PI * tumble, -a - Math.PI / 2, 0);
    flies.scale.setScalar(size);
    this.raven.beat(Math.sin(sim.time * 0.8 + l.z) > 0.3 ? 0.1 + 0.5 * Math.sin(f.t * 9) : 0.12);
    this.crowd.add(flies);
  }
}

const nearest = <T extends { x: number; z: number }>(all: readonly T[], to: { x: number; z: number }, n: number): T[] =>
  [...all].sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z)).slice(0, n);
