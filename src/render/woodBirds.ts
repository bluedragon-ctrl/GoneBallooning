import * as THREE from 'three';
import { CFG } from '../config';
import { PLANTS, type PlantKind } from '../data/plants';
import { landmarkKind } from '../data/landmarks';
import { JAYS, OWLS, RAVENS, TREETOPS, type TreeBirds } from '../data/smallLife';
import type { Animal } from '../sim/animals';
import { dayLife, nightLife } from '../sim/daylight';
import { toWorld, type Landmark } from '../sim/landmarks';
import { cellsWithin, clamp, fade, mix, mod, nearest, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Bird as Singer } from '../sound/callers';
import { jay, jayWing, owl, owlWing, raven, ravenWing, WING } from './animals/birds';
import { beat, wingPair } from './animals/parts';
import { aside } from '../sim/sight';
import { circle } from './aside';
import { Crowd } from './crowd';
import { closerIn, Refresh, type Frame } from './frame';
import { merge, type Part } from './geometry';
import { crowdMaterial, crowdShine } from './stage';

const { far: FAR, gone: GONE } = TREETOPS, TREES: ReadonlySet<PlantKind> = new Set(TREETOPS.trees), RAVENS_FAR = RAVENS.far;

interface Spot { x: number; y: number; z: number }
interface Bird { from: Spot; to: Spot; /** Seconds since it left; below 0 it still waits. */ t: number; lasts: number; dir: number; own: number }
interface Party { birds: Bird[]; left: number }

/** A bird put together from a sitting figure, a flying one, and wings that beat. */
class Model {
  readonly sits = new THREE.Group();
  readonly flies = new THREE.Group();
  readonly heads: THREE.Mesh[] = [];
  readonly wings: THREE.Mesh[];

  constructor(sitting: Part[], flying: Part[], wing: Part[], at: readonly [number, number, number]) {
    this.sits.add(new THREE.Mesh(merge(sitting)));
    this.flies.add(new THREE.Mesh(merge(flying)));
    this.wings = wingPair(wing, at);
    this.flies.add(...this.wings);
    this.flies.rotation.order = this.sits.rotation.order = 'YXZ';
  }
}

/** Jays by day and owls by night in the treetops of the Wild wood, and ravens at old walls. Only decoration. */
export class WoodBirds {
  /** Jays and owls that sit, and ravens at their walls, which may call. */
  readonly singers: Singer[] = [];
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
    this.crowd = new Crowd(scene, crowdMaterial, true);
    this.eyes = new Crowd(scene, crowdShine, false);
  }

  update(f: Frame): void {
    const day = dayLife(f.daylight, this.sim.weather.wet), night = nightLife(f.daylight);
    if (this.look.due(f)) {
      this.places = this.sim.landmarks.around(f.x, f.z, Math.min(f.reach, RAVENS_FAR * closerIn(f))).filter((l) => landmarkKind(l.kind).ravens);
      this.settle(this.jays, JAYS, day > 0.05, f);
      this.settle(this.owls, OWLS, night > 0.05, f);
    }
    this.crowd.start();
    this.singers.length = 0;
    this.eyes.start();
    if (day > 0.01) {
      this.wake(f);
      this.move(this.jays, JAYS, this.jay, day, f);
      for (const l of this.places) this.ravens(l, day, f);
    }
    if (night > 0.01) this.move(this.owls, OWLS, this.owl, night, f);
    if (night > 0.5) for (const p of this.owls) {
      const [{ to, t, lasts, own }] = p.birds;
      if (t > lasts) this.singers.push({ of: p, kind: own < 4.5 ? 'eagleOwl' : 'tawnyOwl', ...to });
    }
    if (day > 0.5) for (const p of this.jays) if (p.birds[0].t > p.birds[0].lasts) this.singers.push({ of: p, kind: 'jay', ...p.birds[0].to });
    this.crowd.finish();
    this.eyes.finish();
  }

  /** Forgets parties left behind and finds treetops for new ones. */
  private settle(all: Party[], habit: TreeBirds, out: boolean, f: Frame): void {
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
      .filter((q) => TREES.has(q.kind) && Math.hypot(q.x - x, q.z - z) < reach).map((q) => ({ x: q.x, y: q.y + PLANTS[q.kind].shape!.top * q.size - 0.4, z: q.z }));
  }

  /** Off to other treetops, away from the balloon. */
  private leave(p: Party, habit: TreeBirds, f: Frame): void {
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

  private move(all: readonly Party[], habit: TreeBirds, model: Model, out: number, f: Frame): void {
    for (const p of all) {
      const { to } = p.birds[0], rests = p.birds.every((b) => b.t > b.lasts);
      if (rests && ((p.left -= f.gameDt) < 0 || (Math.hypot(to.x - f.x, to.z - f.z) < habit.shy && f.y < to.y + 45))) this.leave(p, habit, f);
      for (const b of p.birds) {
        b.t += f.gameDt;
        const k = clamp(b.t / b.lasts, 0, 1), size = habit.size * out * fade(Math.hypot(b.to.x - f.x, b.to.z - f.z), GONE);
        if (size < 0.02) continue;
        if (k > 0 && k < 1) this.inFlight(b, k, habit, model, size, f);
        else this.perched(b, k ? b.to : b.from, habit, model, size, f);
      }
    }
  }

  private inFlight(b: Bird, k: number, habit: TreeBirds, model: Model, size: number, f: Frame): void {
    const e = k * k * (3 - 2 * k), y = mix(b.from.y, b.to.y, e) + habit.feet + habit.arc * Math.sin(k * Math.PI), sideways = Math.sin(k * Math.PI) * 5 * Math.sin(b.own);
    b.dir = Math.atan2(b.from.z - b.to.z, b.to.x - b.from.x);
    const [x, z] = aside(mix(b.from.x, b.to.x, e) + Math.sin(b.dir) * sideways, y, mix(b.from.z, b.to.z, e) + Math.cos(b.dir) * sideways, f), { flies } = model;
    flies.position.set(x - f.origin.x, y, z - f.origin.z);
    flies.rotation.set(0.3 * Math.cos(k * Math.PI) * Math.sin(b.own), b.dir, 0.35 * Math.cos(k * Math.PI));
    flies.scale.setScalar(size);
    beat(model.wings, habit.glides && k > 0.25 && k < 0.85 ? 0.12 : 0.15 + 0.6 * Math.sin(f.t * habit.flaps + b.own));
    if (model.heads[1]) model.heads[1].rotation.y = 0;
    this.draw(flies, 1, model);
  }

  private perched(b: Bird, at: Spot, habit: TreeBirds, model: Model, size: number, f: Frame): void {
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
    const { sim, raven: { sits, flies, wings } } = this, [px, py, pz] = landmarkKind(l.kind).ravens!, [x0, z0] = toWorld(l, px, pz), top = l.y + py;
    const size = RAVENS.size * out * fade(Math.hypot(l.x - f.x, l.z - f.z), RAVENS_FAR * closerIn(f)), t = f.calm ? 0 : f.t + l.x;
    if (size < 0.02) return;
    sits.position.set(x0 - f.origin.x, top + 0.55 * size, z0 - f.origin.z);
    sits.rotation.set(0, l.turn + 0.8 * Math.round(Math.sin(t * 0.3) * 1.5), 0);
    sits.scale.setScalar(size);
    this.crowd.add(sits);
    if (out > 0.5) this.singers.push({ of: l, kind: 'raven', x: x0, y: top, z: z0 });
    const r = 24 + 8 * Math.sin(sim.time * 0.06 + l.z), a = (sim.time * 9) / 24 + l.x, tumble = smooth(0.96, 1, Math.sin(sim.time * 0.33 + l.x));
    circle(flies, x0, z0, r, a, 0.35 + Math.PI * tumble, (x, z) => Math.max(top + 7 + 5 * Math.sin(sim.time * 0.11 + l.x), sim.land.surface(x, z) + 26) - 3 * tumble, f);
    flies.scale.setScalar(size);
    beat(wings, Math.sin(sim.time * 0.8 + l.z) > 0.3 ? 0.1 + 0.5 * Math.sin(f.t * 9) : 0.12);
    this.crowd.add(flies);
  }
}
