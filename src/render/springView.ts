import * as THREE from 'three';
import { CFG } from '../config';
import { SITES } from '../data/biomes';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import type { Water } from './water';

const MOST = 8;
/** Half of a side, as a part of the radius of the small biome. Its shore is well inside, so the ground hides the edges. */
const HALF = 0.8;

/** The water of hot springs in the highland, which lies far above that of lakes and rivers. */
export class SpringView {
  private readonly mesh: THREE.InstancedMesh;
  private readonly look = new Refresh(2, 200);
  private readonly place = new THREE.Matrix4();
  private springs: { x: number; z: number; r: number; level: number }[] = [];

  constructor(scene: THREE.Scene, private readonly sim: Simulation, water: Water) {
    this.mesh = water.mesh(Array.from({ length: MOST }, () => [0, 0]));
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    if (this.look.due(f)) {
      const far = (p: { x: number; z: number }) => Math.hypot(p.x - f.x, p.z - f.z);
      this.springs = this.sim.land.sitesWithin(f.x, f.z, f.reach).filter((p) => p.level > 0 && SITES[p.type].floor < 0).sort((a, b) => far(a) - far(b)).slice(0, MOST);
    }
    this.mesh.count = this.springs.length;
    this.springs.forEach(({ x, z, r, level }, i) => {
      const half = HALF * r, side = (2 * half) / CFG.world.chunk;
      this.mesh.setMatrixAt(i, this.place.makeScale(side, 1, side).setPosition(x - half - f.origin.x, level, z - half - f.origin.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
