import * as THREE from 'three';
import { TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { merge, part } from './geometry';
import { material } from './stage';

const LINES = 3, OUT = 3.4, RIM = 1.15, UP = new THREE.Vector3(0, 1, 0);

/** Ropes from the basket's rim to pegs in the ground while the balloon is anchored. */
export class AnchorView {
  private readonly ropes: THREE.Mesh[] = [];
  private readonly pegs: THREE.Mesh[] = [];
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const rope = merge([part(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), '#e9d3a4')]);
    const peg = merge([part(new THREE.CylinderGeometry(0.07, 0.03, 0.6, 5), '#6b4334')]);
    for (let i = 0; i < LINES; i++) {
      this.ropes.push(new THREE.Mesh(rope, material));
      this.pegs.push(new THREE.Mesh(peg, material));
    }
    scene.add(...this.ropes, ...this.pegs);
  }

  /** Until the next update. */
  hide(): void {
    for (const m of [...this.ropes, ...this.pegs]) m.visible = false;
  }

  update(f: Frame): void {
    const { sim, from, to } = this, shown = sim.balloon.anchored;
    for (let i = 0; i < LINES; i++) {
      const rope = this.ropes[i], peg = this.pegs[i];
      rope.visible = peg.visible = shown;
      if (!shown) continue;
      const a = (i / LINES) * TAU + 0.6, c = Math.cos(a), s = Math.sin(a), x = f.x + c * OUT, z = f.z + s * OUT;
      from.set(f.x + c * 0.9 - f.origin.x, f.y + RIM, f.z + s * 0.9 - f.origin.z);
      const ground = sim.land.surface(x, z);
      to.set(x - f.origin.x, (f.y - ground > 5 ? f.y : ground) + 0.2, z - f.origin.z);
      peg.position.copy(to);
      rope.position.addVectors(from, to).multiplyScalar(0.5);
      to.sub(from);
      rope.scale.set(1, to.length(), 1);
      rope.quaternion.setFromUnitVectors(UP, to.normalize());
    }
  }
}
