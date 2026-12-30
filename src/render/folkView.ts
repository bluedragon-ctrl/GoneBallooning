import * as THREE from 'three';
import { CFG } from '../config';
import { VILLAGERS } from '../data/villagers';
import { fade, mix, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Lived, Person } from '../sim/villageFolk';
import { Crowd } from './crowd';
import { closerIn, type Frame } from './frame';
import { crowdMaterial } from './stage';
import { armOf, figure, HIP, legOf, SHOULDER } from './villagers';

/** How far people lean back to look up at the balloon, radians, and how far an arm swings as it waves. */
const UP = 0.13, WAVE = 0.45;

interface Doll { root: THREE.Group; limbs: THREE.Group; stands: THREE.Mesh; sits: THREE.Mesh | null; waves: THREE.Mesh | null; arm: THREE.Mesh | null; legs: THREE.Mesh[] }

/** Draws the people of the villages. Their animals are drawn by animalView.ts, like the herds. */
export class FolkView {
  private readonly dolls = new WeakMap<Person, Doll>();
  private readonly crowd: Crowd;
  /** Legs and arms cast no shadow of their own: it could hardly be seen, and costs a draw for each kind. */
  private readonly limbs: Crowd;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.crowd = new Crowd(scene, crowdMaterial, true);
    this.limbs = new Crowd(scene, crowdMaterial, false);
  }

  update(f: Frame): void {
    const { vanish, shows, grow } = CFG.animals, ends = Math.min(vanish, shows * closerIn(f));
    this.crowd.start();
    this.limbs.start();
    for (const l of this.sim.folk.lived.values()) for (const p of l.people) if (p.shown > 0.02) {
      const near = fade(Math.hypot(p.x - f.x, p.z - f.z), ends, grow.shrinks);
      if (near > 0.02) this.draw(l, p, near, f);
    }
    this.crowd.finish();
    this.limbs.finish();
  }

  private draw(l: Lived, p: Person, near: number, f: Frame): void {
    let d = this.dolls.get(p);
    if (!d) this.dolls.set(p, (d = build(p)));
    const { root, limbs, stands, sits, waves, arm, legs } = d, x = mix(p.px, p.x, f.alpha), z = mix(p.pz, p.z, f.alpha), kind = VILLAGERS[p.role], size = ('size' in kind ? kind.size : 1) * (0.96 + 0.08 * p.own);
    const go = Math.min(1, p.speed), swing = Math.sin(p.stride), waving = !!waves && p.looks > 0.5;
    root.position.set(x - f.origin.x, this.sim.folk.footing(l, x, z) + (f.calm ? 0 : 0.035 * go * Math.abs(swing)), z - f.origin.z);
    root.rotation.set(0, turn(p.pdir, p.dir, f.alpha), p.sits ? 0 : UP * p.looks - 0.05 * go * Math.min(1, p.speed / 3));
    root.scale.setScalar(size * near * p.shown);
    stands.visible = !p.sits && !waving;
    if (sits) sits.visible = p.sits;
    if (waves && arm) {
      waves.visible = arm.visible = waving;
      arm.rotation.x = 0.25 + (f.calm ? 0 : WAVE * Math.sin(f.t * 7 + p.own * 6));
    }
    legs.forEach((m, i) => {
      m.visible = !p.sits;
      m.rotation.z = (i ? -1 : 1) * swing * go * (p.speed > 2.2 ? 0.75 : 0.42);
    });
    limbs.position.copy(root.position);
    limbs.rotation.copy(root.rotation);
    limbs.scale.copy(root.scale);
    this.crowd.add(root);
    this.limbs.add(limbs);
  }
}

function build({ role }: Person): Doll {
  const root = new THREE.Group(), limbs = new THREE.Group(), add = (to: THREE.Group, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(g, crowdMaterial);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  const leg = legOf(role), waves = 'waves' in VILLAGERS[role];
  return {
    root, limbs, stands: add(root, figure(role, 'stands')), sits: role === 'old' ? add(root, figure(role, 'sits')) : null, waves: waves ? add(root, figure(role, 'waves')) : null,
    arm: waves ? add(limbs, armOf(role), ...SHOULDER) : null, legs: leg ? [-1, 1].map((s) => add(limbs, leg, 0, HIP, s * 0.14)) : [],
  };
}
