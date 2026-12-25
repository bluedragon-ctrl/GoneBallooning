import * as THREE from 'three';

/**
 * Draws many puffs of one shape, each with a colour of its own, such as clouds and smoke: a finer model for near ones
 * and a simpler one for far ones. Call start(), add() each puff, then finish().
 */
export class Puffs {
  private readonly near: THREE.InstancedMesh;
  private readonly far: THREE.InstancedMesh;

  constructor(scene: THREE.Scene, look: THREE.Material, near: THREE.BufferGeometry, far: THREE.BufferGeometry, most: number) {
    [this.near, this.far] = [near, far].map((shape) => {
      const m = new THREE.InstancedMesh(shape, look, most);
      m.frustumCulled = m.visible = false;
      m.count = 0;
      scene.add(m);
      return m;
    });
  }

  start(): void {
    this.near.count = this.far.count = 0;
  }

  add(place: THREE.Matrix4, color: THREE.Color, simple: boolean): void {
    const m = simple ? this.far : this.near;
    m.setColorAt(m.count, color);
    m.setMatrixAt(m.count++, place);
  }

  finish(): void {
    for (const m of [this.near, this.far]) {
      m.visible = m.count > 0;
      for (const a of [m.instanceMatrix, m.instanceColor]) {
        if (!a || !m.count) continue;
        a.clearUpdateRanges(); // sends only the puffs there are, not the room for all
        a.addUpdateRange(0, m.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}
