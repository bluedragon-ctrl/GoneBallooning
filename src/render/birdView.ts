import * as THREE from 'three';
import { landmarkKind } from '../data/landmarks';
import { SKYLARKS, STORKS } from '../data/smallLife';
import { dayLife } from '../sim/daylight';
import type { FlowerField } from '../sim/flowers';
import type { Landmark } from '../sim/landmarks';
import { fade, mix, nearest, smooth, TAU } from '../sim/math';
import { fixedChance } from '../sim/random';
import type { Bird } from '../sound/callers';
import type { Simulation } from '../sim/simulation';
import { skylark, skylarkWing, storkGliding, storkSitting, WING } from './animals/birds';
import { beat, wingPair } from './animals/parts';
import { aside } from '../sim/sight';
import { circle } from './aside';
import { Crowd } from './crowd';
import { closerIn, Refresh, type Frame } from './frame';
import { merge } from './geometry';
import { crowdMaterial } from './stage';

const { far: NEST_FAR } = STORKS, { far: LARK_FAR, every: FLIGHT, up: UP, down: DOWN, landed: LANDED } = SKYLARKS;

/** Storks at their nests, and skylarks that rise from the flower fields and hover against the wind. Only decoration. */
export class BirdView {
  /** Skylarks that hover and sing right now, and storks at their nests. */
  readonly singers: Bird[] = [];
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
    const s = storkSitting();
    this.neck = new THREE.Mesh(merge(s.neck));
    this.neck.position.set(...s.neckAt);
    this.sitting.add(new THREE.Mesh(merge(s.body)), this.neck);
    this.wings = wingPair(skylarkWing(), WING.skylark);
    this.lark.add(new THREE.Mesh(merge(skylark())), ...this.wings);
    this.gliding.rotation.order = this.lark.rotation.order = 'YXZ';
    this.crowd = new Crowd(scene, crowdMaterial, true);
  }

  update(f: Frame): void {
    if (this.look.due(f)) this.search(f);
    const out = dayLife(f.daylight, this.sim.weather.wet);
    this.crowd.start();
    this.singers.length = 0;
    for (const l of this.nests) this.storks(l, f, out);
    if (out > 0.01) for (const q of this.fields) for (let i = 0; i < SKYLARKS.birds; i++) this.skylark(q, i, f, out);
    this.crowd.finish();
  }

  private search(f: Frame): void {
    const { land, landmarks } = this.sim, far = (p: { x: number; z: number }) => Math.hypot(p.x - f.x, p.z - f.z);
    this.nests = nearest(landmarks.around(f.x, f.z, Math.min(f.reach, NEST_FAR * closerIn(f))).filter((l) => landmarkKind(l.kind).nest), f, STORKS.nests);
    this.fields = nearest(land.flowers.around(f.x, f.z).filter((q) => far(q) < LARK_FAR + q.r), f, SKYLARKS.fields);
  }

  private storks(l: Landmark, f: Frame, out: number): void {
    const { sim, sitting, neck, gliding } = this, far = Math.hypot(l.x - f.x, l.z - f.z), size = STORKS.size * fade(far, NEST_FAR * closerIn(f), 0.85), t = f.calm ? 0 : f.t + l.x;
    if (size < 0.02) return;
    sitting.position.set(l.x - f.origin.x, l.y + landmarkKind(l.kind).nest!, l.z - f.origin.z);
    sitting.rotation.y = l.turn;
    sitting.scale.setScalar(size);
    // looks about, and now and then throws its head back as storks do
    neck.rotation.set(0, 0.5 * Math.sin(t * 0.35) * Math.sin(t * 0.13), 0.9 * smooth(0.93, 1, Math.sin(t * 0.21)));
    this.crowd.add(sitting);
    if (out > 0.5) this.singers.push({ of: l, kind: 'stork', x: l.x, y: l.y + landmarkKind(l.kind).nest!, z: l.z });

    if (out < 0.02) return;
    const r = 46 + 10 * Math.sin(sim.time * 0.05 + l.z), a = (sim.time * 8) / 46 + l.x;
    circle(gliding, l.x, l.z, r, a, 0.32, (x, z) => Math.max(l.y + 24 + 9 * Math.sin(sim.time * 0.07 + l.x), sim.land.surface(x, z) + 14), f);
    gliding.scale.setScalar(size * out);
    this.crowd.add(gliding);
  }

  private skylark(q: FlowerField, i: number, f: Frame, out: number): void {
    const { sim, lark, w } = this, id = Math.round(q.x) * 7 + i, now = sim.time / FLIGHT + fixedChance(id, 1), turn = Math.floor(now), t = (now - turn) * FLIGHT;
    if (t > LANDED) return;
    const c = (k: number) => fixedChance(id + turn * 31, k), a = c(2) * TAU, r = q.r * 0.6 * Math.sqrt(c(3)), top = mix(SKYLARKS.high[0], SKYLARKS.high[1], c(4));
    let x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
    const ground = sim.land.surface(x, z), up = smooth(0, UP, t) * (1 - smooth(DOWN, LANDED, t)), sings = t > UP && t < DOWN;
    const y = ground + 0.5 + top * up + (sings && !f.calm ? 0.8 * Math.sin(f.t * 0.9 + i) : 0);
    // climbs in a spiral
    x += Math.cos(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
    z += Math.sin(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
    [x, z] = aside(x, y, z, f);
    const size = SKYLARKS.size * out * smooth(0, 1.5, t) * (1 - smooth(LANDED - 1, LANDED, t)) * fade(Math.hypot(x - f.x, z - f.z), LARK_FAR);
    if (size < 0.02) return;
    if (sings && out > 0.5) this.singers.push({ of: q, kind: 'skylark', x, y, z });
    sim.windAt(x, z, y, w);
    lark.position.set(x - f.origin.x, y, z - f.origin.z);
    lark.rotation.set(0, Math.atan2(w.z, -w.x), t < UP ? 0.45 : t > DOWN ? -0.9 : 0.2); // always against the wind
    lark.scale.setScalar(size);
    const flap = t > DOWN ? 0.9 : f.calm ? 0.2 : 0.15 + 0.75 * Math.sin(f.t * 24 + i * 2);
    beat(this.wings, flap);
    this.crowd.add(lark);
  }
}
