import * as THREE from 'three';
import { landmarkKind } from '../data/landmarks';
import { BUTTERFLIES } from '../data/smallLife';
import { dayLife } from '../sim/daylight';
import type { Landmark } from '../sim/landmarks';
import { fade, nearest } from '../sim/math';
import { fixedChance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { closerIn, Refresh, type Frame } from './frame';

const { most: MOST, far: SEEN, spread: SPREAD } = BUTTERFLIES, COLORS = BUTTERFLIES.colors.map((c) => new THREE.Color(c));

/** One wing, spread along +z. Larger than life, so that it shows from the balloon. */
const wing = new THREE.BufferGeometry();
wing.setAttribute('position', new THREE.Float32BufferAttribute([0.1, 0, 0, -0.05, 0, 0.75, 0.55, 0, 0.9, 0, 0, 0, -0.45, 0, 0.5, -0.05, 0, 0.75, 0.1, 0, 0, 0, 0, 0, -0.05, 0, 0.75], 3));
wing.computeVertexNormals();

/** What sets each butterfly apart: its place, its paths and how fast it bobs and flaps. */
const WAYS = Array.from({ length: MOST }, (_, i) => {
  const c = (k: number) => fixedChance(i, k);
  return { a: c(1) * 6.28, turn: 0.12 * (c(2) - 0.5), r: SPREAD * Math.sqrt(c(3)), fx: 0.4 + c(4) * 0.5, px: c(5) * 6, fz: 0.4 + c(6) * 0.5, pz: c(7) * 6, high: 1.6 + c(8) ** 1.6 * 12, bob: 1.5 + c(9), flap: 9 + 4 * c(10) };
});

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
    if (this.look.due(f)) this.place = nearest(sim.landmarks.around(f.x, f.z, Math.min(f.reach, SEEN * closerIn(f))).filter((l) => landmarkKind(l.kind).butterflies), f, 1)[0] ?? null;
    const l = this.place, size = l ? BUTTERFLIES.size * fade(far(l), SEEN * closerIn(f), 0.75) * dayLife(f.daylight, sim.weather.wet) : 0;
    mesh.visible = size > 0.01;
    if (!l || !mesh.visible) return;
    const n = Math.min(MOST, landmarkKind(l.kind).butterflies ?? 0), t = f.calm ? 0 : f.t;
    for (let i = 0; i < n; i++) {
      const q = WAYS[i], a = q.a + t * q.turn;
      const at = (s: number) => [Math.cos(a) * q.r + 2.4 * Math.sin(s * q.fx + q.px), Math.sin(a) * q.r + 2.4 * Math.sin(s * q.fz + q.pz)];
      const [x, z] = at(t), [nx, nz] = at(t + 0.1);
      root.position.set(l.x + x - f.origin.x, l.y + q.high + 0.5 * Math.sin(t * q.bob + i), l.z + z - f.origin.z);
      root.rotation.set(0, f.calm ? q.a : Math.atan2(z - nz, nx - x), 0.25);
      root.scale.setScalar(size);
      for (const s of [0, 1]) {
        side.scale.z = s ? -1 : 1;
        side.rotation.x = (s ? 1 : -1) * (0.55 + (f.calm ? 0 : 0.75 * Math.sin(t * q.flap + i)));
        root.updateMatrixWorld();
        mesh.setMatrixAt(i * 2 + s, side.matrixWorld);
      }
    }
    mesh.count = n * 2;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
