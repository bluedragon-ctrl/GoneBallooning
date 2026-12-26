import * as THREE from 'three';
import { isRock, type PlantKind } from '../data/biomes';
import type { Plant } from '../sim/plants';

/** All plants of one kind in a chunk: a matrix and a tint each, in chunk coordinates. */
export interface Planting {
  kind: PlantKind;
  matrices: Float32Array;
  tints: Float32Array;
}

/** Metres that wind can push a treetop beyond where the tree stands. */
const LEAN = 4;
/** Too low or too many for shadows of their own: the small plants. */
const FLAT: ReadonlySet<PlantKind> = new Set<PlantKind>(['bloom', 'lily', 'heather', 'oldHeather', 'tuft', 'fern', 'blueberry', 'reed', 'reedBed', 'foxglove', 'cotton', 'featherGrass', 'wormwood', 'crack', 'alpenrose']);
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
      dummy.position.set(p.lx, kind === 'lily' ? 0.04 : kind === 'crack' ? p.y + 0.05 : p.y - (isRock(kind) ? 0 : 0.15), p.lz);
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      dummy.matrix.toArray(matrices, i * 16);
      tint.set(p.tint).toArray(tints, i * 3);
    });
    return { kind, matrices, tints };
  });
}

/** A ball around these plants, as small as is easy to find. It lets the view and each shadow zone skip them. */
function ball(matrices: Float32Array, geometry: THREE.BufferGeometry): THREE.Sphere {
  const { min, max } = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox!), wide = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
  const low = new THREE.Vector3(Infinity, Infinity, Infinity), high = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < matrices.length; i += 16) { // plants stand upright, so the second axis holds their size
    const x = matrices[i + 12], y = matrices[i + 13], z = matrices[i + 14], size = matrices[i + 5], r = wide * size;
    low.set(Math.min(low.x, x - r), Math.min(low.y, y + min.y * size), Math.min(low.z, z - r));
    high.set(Math.max(high.x, x + r), Math.max(high.y, y + max.y * size), Math.max(high.z, z + r));
  }
  const center = low.add(high).multiplyScalar(0.5);
  return new THREE.Sphere(center, center.distanceTo(high) + LEAN);
}

/** One mesh that draws all these plants. */
export function plantMesh({ kind, matrices, tints }: Planting, geometry: THREE.BufferGeometry, look: THREE.Material): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geometry, look, 0);
  m.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
  m.instanceColor = new THREE.InstancedBufferAttribute(tints, 3);
  m.count = matrices.length / 16;
  m.boundingSphere = ball(matrices, geometry);
  m.receiveShadow = true;
  m.castShadow = !FLAT.has(kind);
  return m;
}
