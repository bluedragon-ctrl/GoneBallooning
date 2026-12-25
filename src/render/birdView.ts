import * as THREE from 'three';
import { landmarkKind } from '../data/landmarks';
import type { FlowerField } from '../sim/flowers';
import type { Landmark } from '../sim/landmarks';
import { mix, smooth, TAU } from '../sim/math';
import { fixedChance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { skylark, skylarkWing, storkGliding, storkSitting } from './animalShapes';
import { Crowd } from './crowd';
import { Refresh, type Frame } from './frame';
import { merge } from './geometry';

const NESTS = 3, NEST_FAR = 800, STORK = 0.85;
/** Flower fields with skylarks at once, and how many over each. */
const FIELDS = 4, LARKS = 2, LARK_FAR = 380, LARK = 1.15;
/** One song flight, seconds: up, hovering, down; the rest it sits hidden in the grass. */
const FLIGHT = 75, UP = 16, DOWN = 60, LANDED = 66;
/** Birds keep this far from the middle of the balloon, metres. */
const SHY = 13;

/** Storks at their nests, and skylarks that rise from the flower fields and hover against the wind. Only decoration. */
export class BirdView {
  private readonly crowd: Crowd;
  private readonly sitting = new THREE.Group();
  private readonly neck: THREE.Mesh;
  private readonly gliding = new THREE.Mesh(merge(storkGliding()));
  private readonly lark = new THREE.Group();
  private readonly wings: THREE.Mesh[];
  private readonly look = new Refresh(3, 60);
  private nests: Landmark[] = [];
  private fields: FlowerField[] = [];
  private readonly w = { x: 0, y: 0, z: 0 };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const s = storkSitting(), wing = merge(skylarkWing());
    this.neck = new THREE.Mesh(merge(s.neck));
    this.neck.position.set(...s.neckAt);
    this.sitting.add(new THREE.Mesh(merge(s.body)), this.neck);
    this.wings = [1, -1].map((side) => {
      const m = new THREE.Mesh(wing);
      m.position.set(0, 0.07, side * 0.08);
      m.scale.z = side;
      return m;
    });
    this.lark.add(new THREE.Mesh(merge(skylark())), ...this.wings);
    this.gliding.rotation.order = this.lark.rotation.order = 'YXZ';
    this.crowd = new Crowd(scene, new THREE.MeshLambertMaterial({ vertexColors: true }), true);
  }

  update(f: Frame): void {
    if (this.look.due(f)) this.search(f);
    const dry = 1 - smooth(0.1, 0.4, this.sim.weather.wet);
    this.crowd.start();
    for (const l of this.nests) this.storks(l, f, dry);
    const out = smooth(0.35, 0.6, f.daylight) * dry;
    if (out > 0.01) for (const q of this.fields) for (let i = 0; i < LARKS; i++) this.skylark(q, i, f, out);
    this.crowd.finish();
  }

  private search(f: Frame): void {
    const { land, landmarks } = this.sim, far = (p: { x: number; z: number }) => Math.hypot(p.x - f.x, p.z - f.z), nearest = (a: { x: number; z: number }, b: { x: number; z: number }) => far(a) - far(b);
    this.nests = landmarks.around(f.x, f.z, NEST_FAR).filter((l) => landmarkKind(l.kind).nest).sort(nearest).slice(0, NESTS);
    this.fields = land.flowers.around(f.x, f.z).filter((q) => far(q) < LARK_FAR + q.r).sort(nearest).slice(0, FIELDS);
  }

  private storks(l: Landmark, f: Frame, dry: number): void {
    const { sim, sitting, neck, gliding } = this, far = Math.hypot(l.x - f.x, l.z - f.z), size = STORK * (1 - smooth(0.85 * NEST_FAR, NEST_FAR, far)), t = f.calm ? 0 : f.t + l.x;
    if (size < 0.02) return;
    sitting.position.set(l.x - f.origin.x, l.y + landmarkKind(l.kind).nest!, l.z - f.origin.z);
    sitting.rotation.y = l.turn;
    sitting.scale.setScalar(size);
    // looks about, and now and then throws its head back as storks do
    neck.rotation.set(0, 0.5 * Math.sin(t * 0.35) * Math.sin(t * 0.13), 0.9 * smooth(0.93, 1, Math.sin(t * 0.21)));
    this.crowd.add(sitting);

    const out = smooth(0.4, 0.7, f.daylight) * dry;
    if (out < 0.02) return;
    const r = 46 + 10 * Math.sin(sim.time * 0.05 + l.z), a = (sim.time * 8) / 46 + l.x;
    let x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r;
    const y = Math.max(l.y + 24 + 9 * Math.sin(sim.time * 0.07 + l.x), sim.land.surface(x, z) + 14);
    [x, z] = this.aside(x, y, z, f);
    gliding.position.set(x - f.origin.x, y, z - f.origin.z);
    gliding.rotation.set(0.32, -a - Math.PI / 2, 0);
    gliding.scale.setScalar(size * out);
    this.crowd.add(gliding);
  }

  private skylark(q: FlowerField, i: number, f: Frame, out: number): void {
    const { sim, lark, w } = this, id = Math.round(q.x) * 7 + i, now = sim.time / FLIGHT + fixedChance(id, 1), turn = Math.floor(now), t = (now - turn) * FLIGHT;
    if (t > LANDED) return;
    const c = (k: number) => fixedChance(id + turn * 31, k), a = c(2) * TAU, r = q.r * 0.6 * Math.sqrt(c(3)), top = mix(28, 60, c(4));
    let x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
    const ground = sim.land.surface(x, z), up = smooth(0, UP, t) * (1 - smooth(DOWN, LANDED, t)), sings = t > UP && t < DOWN;
    const y = ground + 0.5 + top * up + (sings && !f.calm ? 0.8 * Math.sin(f.t * 0.9 + i) : 0);
    // climbs in a spiral
    x += Math.cos(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
    z += Math.sin(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
    [x, z] = this.aside(x, y, z, f);
    const size = LARK * out * smooth(0, 1.5, t) * (1 - smooth(LANDED - 1, LANDED, t)) * (1 - smooth(0.8 * LARK_FAR, LARK_FAR, Math.hypot(x - f.x, z - f.z)));
    if (size < 0.02) return;
    sim.windAt(x, z, y, w);
    lark.position.set(x - f.origin.x, y, z - f.origin.z);
    lark.rotation.set(0, Math.atan2(w.z, -w.x), t < UP ? 0.45 : t > DOWN ? -0.9 : 0.2); // always against the wind
    lark.scale.setScalar(size);
    const flap = t > DOWN ? 0.9 : f.calm ? 0.2 : 0.15 + 0.75 * Math.sin(f.t * 24 + i * 2);
    this.wings.forEach((m, k) => { m.rotation.x = k ? flap : -flap; });
    this.crowd.add(lark);
  }

  /** Flies around the balloon, not through it. */
  private aside(x: number, y: number, z: number, f: Frame): [number, number] {
    const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz) || 1, room = SHY * (1 - smooth(14, 22, Math.abs(y - f.y - 7)));
    return d >= room ? [x, z] : [f.x + (dx / d) * room, f.z + (dz / d) * room];
  }
}
