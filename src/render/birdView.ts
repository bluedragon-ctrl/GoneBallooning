import * as THREE from 'three';
import { SKYLARKS, STORKS } from '../data/smallLife';
import { dayLife } from '../sim/daylight';
import type { FlowerField } from '../sim/flowers';
import type { Landmark } from '../sim/landmarks';
import { smooth } from '../sim/math';
import type { Bird } from '../sound/callers';
import type { Simulation } from '../sim/simulation';
import { skylark, skylarkFields, storkNests, storks } from '../sim/smallBirds';
import { skylark as larkBody, skylarkWing, storkGliding, storkSitting, WING } from './animals/birds';
import { beat, wingPair } from './animals/parts';
import { Crowd } from './crowd';
import { closerIn, Refresh, type Frame } from './frame';
import { merge } from './geometry';
import { crowdMaterial } from './stage';

const { far: NEST_FAR } = STORKS, { up: UP, down: DOWN } = SKYLARKS;

/** Draws the storks at their nests and the skylarks that rise from the flower fields and hover against the wind, see src/sim/smallBirds.ts. */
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
    this.lark.add(new THREE.Mesh(merge(larkBody())), ...this.wings);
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
    this.nests = storkNests(this.sim, f, Math.min(f.reach, NEST_FAR * closerIn(f)));
    this.fields = skylarkFields(this.sim, f);
  }

  private storks(l: Landmark, f: Frame, out: number): void {
    const { sim, sitting, neck, gliding } = this, { sits, glides } = storks(sim, l, NEST_FAR * closerIn(f), out), t = f.calm ? 0 : f.t + l.x;
    if (sits.size < 0.02) return;
    sitting.position.set(sits.x - f.origin.x, sits.y, sits.z - f.origin.z);
    sitting.rotation.y = l.turn;
    sitting.scale.setScalar(sits.size);
    // looks about, and now and then throws its head back as storks do
    neck.rotation.set(0, 0.5 * Math.sin(t * 0.35) * Math.sin(t * 0.13), 0.9 * smooth(0.93, 1, Math.sin(t * 0.21)));
    this.crowd.add(sitting);
    if (out > 0.5) this.singers.push({ of: l, kind: 'stork', x: sits.x, y: sits.y, z: sits.z });

    if (out < 0.02) return;
    gliding.position.set(glides.x - f.origin.x, glides.y, glides.z - f.origin.z);
    gliding.rotation.set(0.32, -glides.a - Math.PI / 2, 0);
    gliding.scale.setScalar(glides.size);
    this.crowd.add(gliding);
  }

  private skylark(q: FlowerField, i: number, f: Frame, out: number): void {
    const { sim, lark, w } = this, at = skylark(sim, q, i, out, f.calm);
    if (!at || at.size < 0.02) return;
    const { x, y, z, t, size, sings } = at;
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
