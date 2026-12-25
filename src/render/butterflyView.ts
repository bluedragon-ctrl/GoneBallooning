import * as THREE from 'three';
import { landmarkKind } from '../data/landmarks';
import type { Landmark } from '../sim/landmarks';
import { smooth } from '../sim/math';
import { fixedChance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';

const MOST = 120, SEEN = 420, SPREAD = 19;
const COLORS = ['#f08a3c', '#f6d352', '#6fa8ec', '#fbf7ee', '#e26a9a'].map((c) => new THREE.Color(c));

/** One wing, spread along +z. Larger than life, so that it shows from the balloon. */
const wing = new THREE.BufferGeometry();
wing.setAttribute('position', new THREE.Float32BufferAttribute([0.1, 0, 0, -0.05, 0, 0.75, 0.55, 0, 0.9, 0, 0, 0, -0.45, 0, 0.5, -0.05, 0, 0.75, 0.1, 0, 0, 0, 0, 0, -0.05, 0, 0.75], 3));
wing.computeVertexNormals();

/** Clouds of butterflies over some landmarks, by day and in dry weather. Only decoration; draws those of the nearest place. */
export class ButterflyView {
  private readonly mesh = new THREE.InstancedMesh(wing, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), MOST * 2);
  private readonly root = new THREE.Object3D();
  private readonly side = new THREE.Object3D();
  private readonly look = new Refresh(2, 60);
  private place: Landmark | null = null;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    for (let i = 0; i < MOST * 2; i++) this.mesh.setColorAt(i, COLORS[(i >> 1) % COLORS.length]);
    this.mesh.frustumCulled = false;
    this.root.add(this.side);
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { sim, mesh, root, side } = this, far = (l: Landmark) => Math.hypot(l.x - f.x, l.z - f.z);
    if (this.look.due(f)) this.place = sim.landmarks.around(f.x, f.z, SEEN).filter((l) => landmarkKind(l.kind).butterflies).sort((a, b) => far(a) - far(b))[0] ?? null;
    const l = this.place, size = l ? 0.75 * (1 - smooth(0.75 * SEEN, SEEN, far(l))) * smooth(0.3, 0.6, f.daylight) * (1 - smooth(0.05, 0.4, sim.weather.wet)) : 0;
    mesh.visible = size > 0.01;
    if (!l || !mesh.visible) return;
    const n = Math.min(MOST, landmarkKind(l.kind).butterflies ?? 0), t = f.calm ? 0 : f.t;
    for (let i = 0; i < n; i++) {
      const c = (k: number) => fixedChance(i, k), a = c(1) * 6.28 + t * 0.12 * (c(2) - 0.5), r = SPREAD * Math.sqrt(c(3));
      const at = (s: number) => [Math.cos(a) * r + 2.4 * Math.sin(s * (0.4 + c(4) * 0.5) + c(5) * 6), Math.sin(a) * r + 2.4 * Math.sin(s * (0.4 + c(6) * 0.5) + c(7) * 6)];
      const [x, z] = at(t), [nx, nz] = at(t + 0.1);
      root.position.set(l.x + x - f.origin.x, l.y + 1.6 + c(8) ** 1.6 * 12 + 0.5 * Math.sin(t * (1.5 + c(9)) + i), l.z + z - f.origin.z);
      root.rotation.set(0, f.calm ? c(1) * 6.28 : Math.atan2(z - nz, nx - x), 0.25);
      root.scale.setScalar(size);
      for (const s of [0, 1]) {
        side.scale.z = s ? -1 : 1;
        side.rotation.x = (s ? 1 : -1) * (0.55 + (f.calm ? 0 : 0.75 * Math.sin(t * (9 + 4 * c(10)) + i)));
        root.updateMatrixWorld();
        mesh.setMatrixAt(i * 2 + s, side.matrixWorld);
      }
    }
    mesh.count = n * 2;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
