import * as THREE from 'three';
import type { PlantKind } from '../data/biomes';
import type { Plant } from '../sim/plants';

/** All plants of one kind in a chunk: a matrix and a tint each, in chunk coordinates. */
export interface Planting {
  kind: PlantKind;
  matrices: Float32Array;
  tints: Float32Array;
}

const dummy = new THREE.Object3D(), tint = new THREE.Color();

export function plantings(list: readonly Plant[]): Planting[] {
  const byKind = new Map<PlantKind, Plant[]>();
  for (const p of list) {
    const same = byKind.get(p.kind);
    if (same) same.push(p);
    else byKind.set(p.kind, [p]);
  }
  return Array.from(byKind, ([kind, all]) => {
    const matrices = new Float32Array(all.length * 16), tints = new Float32Array(all.length * 3);
    all.forEach((p, i) => {
      dummy.position.set(p.lx, kind === 'lily' ? 0.04 : p.y - (kind === 'rock' ? 0 : 0.15), p.lz);
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      dummy.matrix.toArray(matrices, i * 16);
      tint.set(p.tint).toArray(tints, i * 3);
    });
    return { kind, matrices, tints };
  });
}

/** One mesh that draws all these plants. bounds lets each shadow zone skip it when it lies outside. */
export function plantMesh({ kind, matrices, tints }: Planting, geometry: THREE.BufferGeometry, look: THREE.Material, bounds: THREE.Sphere): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geometry, look, 0);
  m.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
  m.instanceColor = new THREE.InstancedBufferAttribute(tints, 3);
  m.count = matrices.length / 16;
  m.boundingSphere = bounds;
  m.receiveShadow = true;
  m.castShadow = kind !== 'bloom' && kind !== 'lily';
  return m;
}
