import * as THREE from 'three';
import { mix, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { snowShare } from '../sim/snow';
import type { Frame } from './frame';

const COUNT = 320, LIFE = 3.5, PER_SECOND = 90;
/** Metres around the balloon where they fly, and above the ground. */
const FAR = 110, HIGH = [1, 32] as const;
const COLORS = ['#d9c95e', '#b99a48', '#9dbb5c', '#dba556'].map((c) => new THREE.Color(c));

/** Leaves and blades that a gust front carries low over the land. Over water and snow there are none. */
export class FrontLeaves {
  private readonly mesh: THREE.InstancedMesh;
  private readonly leaves = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, left: 0, spin: Math.random() * TAU }));
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };
  private next = 0;
  private owed = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.55, 4).scale(1, 0.6, 1), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }), COUNT);
    this.leaves.forEach((_, i) => this.mesh.setColorAt(i, COLORS[i % COLORS.length]));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { sim, mesh, leaves, dummy } = this;
    if (!mesh.visible && !sim.gustFront.on) return;
    this.owed = f.calm || !sim.gustFront.on ? 0 : Math.min(20, this.owed + PER_SECOND * f.gameDt);
    for (; this.owed >= 1; this.owed--) this.begin(f);
    let any = false;
    leaves.forEach((l, i) => {
      if (l.left > 0) {
        any = true;
        l.left -= f.gameDt;
        l.x += l.vx * f.gameDt;
        l.y += (l.vy + 1.6 * Math.sin(2.6 * l.left + l.spin)) * f.gameDt;
        l.z += l.vz * f.gameDt;
      }
      dummy.position.set(l.x - f.origin.x, l.y, l.z - f.origin.z);
      dummy.rotation.set(l.spin + l.left * 5, l.spin * 2 + l.left * 3, 0);
      dummy.scale.setScalar(Math.max(0, Math.min(1, l.left * 2, (LIFE - l.left) * 3)));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.visible = any;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** One more, if the front blows at a random place around the balloon. */
  private begin(f: Frame): void {
    const { sim, w } = this, a = Math.random() * TAU, r = FAR * Math.sqrt(Math.random()), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, above = mix(HIGH[0], HIGH[1], Math.random());
    if (sim.gustFront.share(x, z, above) < 0.3 || sim.land.footing(x, z) <= 0 || snowShare(sim.land, x, z) > 0.5) return;
    const y = sim.land.surface(x, z) + above;
    sim.windAt(x, z, y + 2, w);
    Object.assign(this.leaves[this.next++ % COUNT], { x, y, z, vx: w.x, vy: w.y + 0.4, vz: w.z, left: LIFE });
  }
}
