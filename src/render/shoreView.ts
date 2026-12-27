import * as THREE from 'three';
import { FISHERS, LODGES } from '../data/shores';
import { dayLife } from '../sim/daylight';
import { fade, nearest } from '../sim/math';
import { fishing, type Fisher, type Flight, type Lodge } from '../sim/shores';
import type { Simulation } from '../sim/simulation';
import { eagleCatch, fishingEagle } from './animals/birds';
import { lodge } from './animals/shore';
import type { Bird } from '../sound/callers';
import { aside } from './aside';
import { Crowd } from './crowd';
import { Refresh, type Frame } from './frame';
import { merge } from './geometry';
import { crowdMaterial } from './stage';

/** Beaver lodges, and fishing eagles that circle, stoop and carry off a fish. The splash is drawn by fishView. */
export class ShoreView {
  /** Fishing eagles, which may call. */
  readonly singers: Bird[] = [];
  private readonly crowd: Crowd;
  private readonly lodge = new THREE.Mesh(merge(lodge()));
  private readonly eagle = new THREE.Group();
  private readonly prey = new THREE.Mesh(merge(eagleCatch()));
  private readonly look = new Refresh(3, 60);
  private lodges: Lodge[] = [];
  private eagles: Fisher[] = [];
  private readonly at: Flight = { x: 0, z: 0, up: 0, low: 0, fish: 0, since: 0 };
  private readonly next: Flight = { ...this.at };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.eagle.add(new THREE.Mesh(merge(fishingEagle())), this.prey);
    this.eagle.rotation.order = 'YZX';
    this.crowd = new Crowd(scene, crowdMaterial, true);
  }

  update(f: Frame): void {
    const { sim: { shores, weather }, crowd } = this;
    if (this.look.due(f)) {
      this.lodges = shores.lodges(f.x, f.z, LODGES.far);
      this.eagles = nearest(shores.eagles(f.x, f.z, FISHERS.far), f, FISHERS.most);
    }
    crowd.start();
    this.singers.length = 0;
    for (const l of this.lodges) {
      this.lodge.position.set(l.x - f.origin.x, l.y - 0.2, l.z - f.origin.z);
      this.lodge.rotation.y = l.turn;
      this.lodge.scale.setScalar(fade(Math.hypot(l.x - f.x, l.z - f.z), LODGES.far, 0.9));
      crowd.add(this.lodge);
    }
    const out = dayLife(f.daylight, weather.wet);
    if (out > 0.02) for (const e of this.eagles) this.fisher(e, f, out);
    crowd.finish();
  }

  private fisher(e: Fisher, f: Frame, out: number): void {
    const { sim, eagle, prey, at, next } = this;
    fishing(e, sim.time, at);
    fishing(e, sim.time + 0.2, next);
    // over trees on the shore, not through them
    const y = Math.max(e.y + at.up, sim.land.surface(at.x, at.z) + 15 * (1 - at.low)), [x, z] = aside(at.x, y, at.z, f), dx = next.x - at.x, dz = next.z - at.z;
    eagle.position.set(x - f.origin.x, y, z - f.origin.z);
    eagle.rotation.set(0.4 * e.way * (1 - at.low), Math.atan2(-dz, dx), Math.atan2(next.up - at.up, Math.hypot(dx, dz)));
    eagle.scale.setScalar(FISHERS.size * out * fade(Math.hypot(x - f.x, z - f.z), FISHERS.far));
    prey.scale.setScalar(Math.max(0.02, at.fish));
    prey.visible = at.fish > 0.02;
    this.crowd.add(eagle);
    if (out > 0.5) this.singers.push({ of: e, kind: 'fishingEagle', x, y, z });
  }
}
