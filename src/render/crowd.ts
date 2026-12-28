import * as THREE from 'three';

/** Adds meshes to which copies are written anew each frame, wherever they are: none at first, and never left out of the picture. */
export function addEmpty(scene: THREE.Scene, ...meshes: THREE.InstancedMesh[]): void {
  for (const m of meshes) {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
}

/**
 * Draws many moving models that share their parts, each kind of part in one go. The models are ordinary groups of
 * meshes that are posed as usual but never added to the scene. Call start(), add() each model, then finish().
 */
export class Crowd {
  private readonly parts = new Map<THREE.BufferGeometry, THREE.InstancedMesh>();

  /** look must not be shared with things that are not instanced, or the shader is looked up again at every change. */
  constructor(private readonly scene: THREE.Scene, private readonly look: THREE.Material, private readonly shadows: boolean) {}

  start(): void {
    for (const m of this.parts.values()) m.count = 0;
  }

  add(model: THREE.Object3D): void {
    model.updateMatrixWorld();
    model.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      let m = this.parts.get(o.geometry);
      if (!m || m.count === m.instanceMatrix.count) m = this.grow(o.geometry, m);
      m.setMatrixAt(m.count++, o.matrixWorld);
    });
  }

  finish(): void {
    for (const m of this.parts.values()) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.computeBoundingSphere(); // the view and each shadow zone skip what lies outside them
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private grow(geometry: THREE.BufferGeometry, old?: THREE.InstancedMesh): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(geometry, this.look, old ? old.count * 2 : 16);
    m.count = 0;
    m.castShadow = m.receiveShadow = this.shadows;
    if (old) {
      m.instanceMatrix.array.set(old.instanceMatrix.array);
      m.count = old.count;
      this.scene.remove(old);
      old.dispose();
    }
    this.scene.add(m);
    this.parts.set(geometry, m);
    return m;
  }
}
