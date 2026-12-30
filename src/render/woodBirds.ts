import * as THREE from 'three';
import { landmarkKind } from '../data/landmarks';
import { JAYS, OWLS, RAVENS, type TreeBirds } from '../data/smallLife';
import { dayLife, nightLife } from '../sim/daylight';
import type { Landmark } from '../sim/landmarks';
import { clamp, mod, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { ravens, treeBird, type Party, type Perch, type TreeBird } from '../sim/smallBirds';
import type { Bird as Singer } from '../sound/callers';
import { jay, jayWing, owl, owlWing, raven, ravenWing, WING } from './animals/birds';
import { beat, wingPair } from './animals/parts';
import { Crowd } from './crowd';
import { closerIn, Refresh, type Frame } from './frame';
import { merge, type Part } from './geometry';
import { crowdMaterial, crowdShine } from './stage';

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

/** Draws the jays and owls of the treetops and the ravens at old walls, see src/sim/smallBirds.ts. */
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
  private readonly look = new Refresh(1, 40);
  private places: Landmark[] = [];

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
    const { treeBirds } = this.sim, day = dayLife(f.daylight, this.sim.weather.wet), night = nightLife(f.daylight);
    if (this.look.due(f)) this.places = this.sim.landmarks.around(f.x, f.z, Math.min(f.reach, RAVENS.far * closerIn(f))).filter((l) => landmarkKind(l.kind).ravens);
    this.crowd.start();
    this.singers.length = 0;
    this.eyes.start();
    if (day > 0.01) {
      this.move(treeBirds.jays, JAYS, this.jay, day, f);
      for (const l of this.places) this.ravens(l, day, f);
    }
    if (night > 0.01) this.move(treeBirds.owls, OWLS, this.owl, night, f);
    if (night > 0.5) for (const p of treeBirds.owls) {
      const [{ to, t, lasts, own }] = p.birds;
      if (t > lasts) this.singers.push({ of: p, kind: own < 4.5 ? 'eagleOwl' : 'tawnyOwl', ...to });
    }
    if (day > 0.5) for (const p of treeBirds.jays) if (p.birds[0].t > p.birds[0].lasts) this.singers.push({ of: p, kind: 'jay', ...p.birds[0].to });
    this.crowd.finish();
    this.eyes.finish();
  }

  private move(all: readonly Party[], habit: TreeBirds, model: Model, out: number, f: Frame): void {
    for (const p of all) for (const b of p.birds) {
      const at = treeBird(b, habit, this.sim.balloon, out);
      if (at.size < 0.02) continue;
      if (at.k > 0 && at.k < 1) this.inFlight(b, at, habit, model, f);
      else this.perched(b, at, model, f);
    }
  }

  private inFlight(b: TreeBird, at: ReturnType<typeof treeBird>, habit: TreeBirds, model: Model, f: Frame): void {
    const { flies } = model, { k } = at;
    flies.position.set(at.x - f.origin.x, at.y, at.z - f.origin.z);
    flies.rotation.set(0.3 * Math.cos(k * Math.PI) * Math.sin(b.own), at.dir, 0.35 * Math.cos(k * Math.PI));
    flies.scale.setScalar(at.size);
    beat(model.wings, habit.glides && k > 0.25 && k < 0.85 ? 0.12 : 0.15 + 0.6 * Math.sin(f.t * habit.flaps + b.own));
    if (model.heads[1]) model.heads[1].rotation.y = 0;
    this.draw(flies, 1, model);
  }

  private perched(b: TreeBird, at: Perch, model: Model, f: Frame): void {
    const { sits, heads: [head] } = model, t = f.calm ? 0 : f.t + b.own;
    sits.position.set(at.x - f.origin.x, at.y, at.z - f.origin.z);
    sits.rotation.set(0, b.dir + (head ? 0 : 0.5 * Math.round(Math.sin(t * 0.7) * 1.4)), 0);
    sits.scale.setScalar(at.size);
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

  private ravens(l: Landmark, out: number, f: Frame): void {
    const { sim, raven: { sits: perch, flies: wing, wings } } = this, { sits, flies } = ravens(sim, l, RAVENS.far * closerIn(f), out), t = f.calm ? 0 : f.t + l.x;
    if (sits.size < 0.02) return;
    perch.position.set(sits.x - f.origin.x, sits.y + 0.55 * sits.size, sits.z - f.origin.z);
    perch.rotation.set(0, l.turn + 0.8 * Math.round(Math.sin(t * 0.3) * 1.5), 0);
    perch.scale.setScalar(sits.size);
    this.crowd.add(perch);
    if (out > 0.5) this.singers.push({ of: l, kind: 'raven', x: sits.x, y: sits.y, z: sits.z });
    wing.position.set(flies.x - f.origin.x, flies.y, flies.z - f.origin.z);
    wing.rotation.set(0.35 + Math.PI * flies.tumble, -flies.a - Math.PI / 2, 0);
    wing.scale.setScalar(flies.size);
    beat(wings, Math.sin(sim.time * 0.8 + l.z) > 0.3 ? 0.1 + 0.5 * Math.sin(f.t * 9) : 0.12);
    this.crowd.add(wing);
  }
}
