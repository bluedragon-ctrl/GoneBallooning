import * as THREE from 'three';
import { COATS } from '../data/coats';
import { FLOCKS } from '../data/smallLife';
import type { AirBird } from '../sim/airBirds';
import { mix, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Bird } from '../sound/callers';
import { buzzard, craneFlying, craneWing, eagle, goose, gooseWing, WING } from './animals/birds';
import { beat, wingPair } from './animals/parts';
import { Crowd } from './crowd';
import type { Frame } from './frame';
import { merge, type Part } from './geometry';
import { crowdMaterial } from './stage';

/** One that circles leans into its turn, radians. */
const LEANS = 0.45;

/** Draws the birds that show the wind and rising air, see src/sim/airBirds.ts. */
export class AirBirdView {
  /** Golden eagles, which may call. */
  readonly singers: Bird[] = [];
  private readonly crowd: Crowd;
  private readonly models: Record<AirBird['id'], { root: THREE.Group; wings: THREE.Mesh[] }> = {
    goose: model(goose(COATS.goose, 'fly'), wingPair(gooseWing(COATS.goose), WING.goose)),
    crane: model(craneFlying(), wingPair(craneWing(), WING.crane)),
    buzzard: model(buzzard()), goldenEagle: model(eagle()),
  };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.crowd = new Crowd(scene, crowdMaterial, false);
  }

  update(f: Frame): void {
    const { crowd, singers } = this;
    crowd.start();
    singers.length = 0;
    for (const g of this.sim.airBirds.groups) {
      const [first] = g.birds;
      if (first.id === 'goldenEagle' && first.size > 0.5) singers.push({ of: g, kind: 'goldenEagle', x: first.x, y: first.y, z: first.z });
      g.birds.forEach((a, i) => {
        if (a.size < 0.02) return;
        const { root, wings } = this.models[a.id];
        root.position.set(mix(a.px, a.x, f.alpha) - f.origin.x, mix(a.py, a.y, f.alpha), mix(a.pz, a.z, f.alpha) - f.origin.z);
        root.rotation.set(g.circles ? LEANS : 0, turn(a.pdir, a.dir, f.alpha), 0);
        root.scale.setScalar(a.size);
        if (!g.circles) beat(wings, 0.1 + 0.55 * Math.sin(f.t * FLOCKS.beats[a.id as 'goose' | 'crane'] + 1.7 * i));
        crowd.add(root);
      });
    }
    crowd.finish();
  }
}

function model(body: Part[], wings: THREE.Mesh[] = []): { root: THREE.Group; wings: THREE.Mesh[] } {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(new THREE.Mesh(merge(body)), ...wings);
  return { root, wings };
}
