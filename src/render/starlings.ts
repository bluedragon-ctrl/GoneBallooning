import * as THREE from 'three';
import { AIR_COATS } from '../data/coats';
import { STARLINGS } from '../data/smallLife';
import type { Simulation } from '../sim/simulation';
import { starling } from './animals/birds';
import { addEmpty } from './crowd';
import type { Frame } from './frame';

const { birds: BIRDS } = STARLINGS;

/** Draws the cloud of starlings, see src/sim/smallBirds.ts. */
export class Starlings {
  private readonly mesh: THREE.InstancedMesh;
  /** Where each bird was, to know where it is heading. */
  private readonly last = new Float32Array(BIRDS * 3);
  private readonly dummy = new THREE.Object3D();
  private readonly at = { x: 0, y: 0, z: 0 };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.InstancedMesh(starling(), new THREE.MeshBasicMaterial({ color: AIR_COATS.starling.coat, side: THREE.DoubleSide }), BIRDS);
    this.dummy.rotation.order = 'YXZ';
    addEmpty(scene, this.mesh);
  }

  update(f: Frame): void {
    const { last, dummy, mesh, sim: { starlings, time: t } } = this, size = starlings.size;
    mesh.count = starlings.count(f.calm);
    for (let i = 0; i < mesh.count; i++) {
      const { x, y, z } = starlings.bird(i, this.at), dx = x - last[i * 3], dy = y - last[i * 3 + 1], dz = z - last[i * 3 + 2];
      dummy.position.set(x - f.origin.x, y, z - f.origin.z);
      if (dx * dx + dz * dz > 1e-6) dummy.rotation.set(0.35 * Math.sin(t * 9 + i), Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)) * 0.6);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      last[i * 3] = x;
      last[i * 3 + 1] = y;
      last[i * 3 + 2] = z;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
