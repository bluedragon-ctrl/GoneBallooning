import * as THREE from 'three';
import { CFG } from '../config';
import { TAU } from '../sim/math';
import type { Frame } from './frame';

const S = CFG.world.chunk;

/** The surface of all lakes and rivers: one square that is repeated in every chunk with water. */
export class Water {
  readonly material = new THREE.MeshPhongMaterial({ color: '#4fa3a8', specular: '#a8896a', shininess: 30, flatShading: true, transparent: true, opacity: 0.88 });
  private readonly geometry: THREE.BufferGeometry;
  private readonly place = new THREE.Matrix4();

  constructor() {
    this.geometry = new THREE.PlaneGeometry(S, S, 12, 12).toNonIndexed();
    this.geometry.rotateX(-Math.PI / 2);
    this.geometry.translate(S / 2, 0, S / 2);
  }

  /** Water squares with their corners at these places. Dispose the mesh when it goes, never its geometry. */
  mesh(corners: readonly (readonly [x: number, z: number])[]): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geometry, this.material, corners.length);
    corners.forEach(([x, z], i) => m.setMatrixAt(i, this.place.makeTranslation(x, 0, z)));
    m.frustumCulled = false;
    m.renderOrder = -1; // other see-through things are all above it
    return m;
  }

  ripple(f: Frame): void {
    if (f.calm) return;
    const p = this.geometry.attributes.position as THREE.BufferAttribute, k = TAU / S;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.14 * Math.sin(f.t * 1.2 + (x * 6 + z * 3) * k) + 0.1 * Math.sin(f.t * 1.7 + (z * 8 - x * 2) * k));
    }
    p.needsUpdate = true;
  }
}
