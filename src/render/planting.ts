import * as THREE from 'three';
import { PLANTS, type PlantKind } from '../data/plants';
import type { Plant } from '../sim/plants';
import { SHADOW_LAYER } from './stage';

/** All plants of one kind in a chunk: a matrix and a tint each, in chunk coordinates. */
export interface Planting {
  kind: PlantKind;
  matrices: Float32Array;
  tints: Float32Array;
}

/** Metres that wind can push a treetop beyond where the tree stands. */
const LEAN = 4;
const dummy = new THREE.Object3D(), tint = new THREE.Color();

export function plantings(list: readonly Plant[]): Planting[] {
  const byKind = new Map<PlantKind, Plant[]>();
  for (const p of list) {
    const same = byKind.get(p.kind);
    if (same) same.push(p);
    else byKind.set(p.kind, [p]);
  }
  return Array.from(byKind, ([kind, all]) => {
    const { sinks, floats } = PLANTS[kind], matrices = new Float32Array(all.length * 16), tints = new Float32Array(all.length * 3);
    all.forEach((p, i) => {
      dummy.position.set(p.lx, floats ?? p.y - sinks, p.lz);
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

/** Moves a group of land. three.js would work out the place of each of its many meshes again every frame, though they never move by themselves. */
export function putLand(group: THREE.Group, x: number, z: number): void {
  for (const o of [group, ...group.children]) o.matrixAutoUpdate = false;
  group.position.set(x, 0, z);
  group.updateMatrix();
}

/**
 * Draws all these plants. Most triangles would go into shadows, where nobody sees details, so plants with a simpler geometry
 * for them get a second mesh that only casts, after the one that is drawn. It takes the place of the first in the shadows: no more draws than without it. Without shadow they cast none.
 */
export function plantMeshes({ kind, matrices, tints }: Planting, geometry: THREE.BufferGeometry, shadow: THREE.BufferGeometry | null, look: THREE.Material, depth?: THREE.Material): THREE.InstancedMesh[] {
  const places = new THREE.InstancedBufferAttribute(matrices, 16);
  const mesh = (g: THREE.BufferGeometry) => {
    const m = new THREE.InstancedMesh(g, look, 0);
    m.instanceMatrix = places;
    m.count = matrices.length / 16;
    m.boundingSphere = ball(matrices, g);
    m.customDepthMaterial = depth;
    return m;
  };
  const drawn = mesh(geometry), casts = PLANTS[kind].shadow && shadow !== null;
  drawn.instanceColor = new THREE.InstancedBufferAttribute(tints, 3);
  drawn.receiveShadow = true;
  drawn.castShadow = casts && shadow === geometry;
  if (!casts || shadow === geometry) return [drawn];
  const caster = mesh(shadow);
  caster.layers.set(SHADOW_LAYER);
  caster.castShadow = true;
  return [drawn, caster];
}
