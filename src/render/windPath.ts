import * as THREE from 'three';
import { mix } from '../sim/math';
import type { Simulation } from '../sim/simulation';

const w = { x: 0, y: 0, z: 0 };

/** Fills a path, three numbers per knot, with the way the air takes from a place, step seconds from knot to knot. settle gives the height to use where the air would be at y. */
export function traceWind(sim: Simulation, path: Float32Array, x: number, y: number, z: number, step: number, settle: (x: number, z: number, y: number) => number): void {
  for (let k = 0; k < path.length; k += 3) {
    path[k] = x;
    path[k + 1] = y;
    path[k + 2] = z;
    sim.windAt(x, z, y, w);
    x += w.x * step;
    z += w.z * step;
    y = settle(x, z, y + w.y * step);
  }
}

/** A mesh whose triangles are written anew each frame, with a colour and an opacity at each corner. Hidden at first. */
export function veilMesh(scene: THREE.Scene, pos: Float32Array, color: Float32Array): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

/** A place on a path, and the way to the next knot. */
export interface PathPoint { x: number; y: number; z: number; tx: number; ty: number; tz: number }

/** The place on a path so many knots from its beginning. Before the beginning and after the end it stays there. */
export function pathAt(path: Float32Array, knots: number, out: PathPoint): PathPoint {
  const at = Math.min(path.length / 3 - 1.001, Math.max(0, knots)), j = Math.floor(at), q = at - j, a = j * 3;
  out.x = mix(path[a], path[a + 3], q);
  out.y = mix(path[a + 1], path[a + 4], q);
  out.z = mix(path[a + 2], path[a + 5], q);
  out.tx = path[a + 3] - path[a];
  out.ty = path[a + 4] - path[a + 1];
  out.tz = path[a + 5] - path[a + 2];
  return out;
}
