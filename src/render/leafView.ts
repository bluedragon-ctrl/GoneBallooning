import * as THREE from 'three';
import { PLANTS } from '../data/plants';
import { TAU } from '../sim/math';
import type { Solid } from '../sim/plants';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { PLANT_GEOMETRY } from './plants/models';

const COUNT = 48, LIFE = 2.2, PER_SECOND = 26;
/** Leaves of the crowns of landmarks. */
const GREENS = ['#6f9148', '#4a8156', '#a9b348'].map((c) => new THREE.Color(c));
const color = new THREE.Color(), tint = new THREE.Color();

/** The colour of a facet of this plant anywhere in its branches: a leaf, a flower, sometimes a twig. */
function torn({ kind, tint: t }: Solid): THREE.Color {
  const { position, color: c } = PLANT_GEOMETRY[kind].near.attributes, from = PLANTS[kind].shape?.from ?? 0;
  let i = 0;
  for (let tries = 0; tries < 12; tries++) if (position.getY((i = Math.floor(Math.random() * position.count))) > from) break;
  return color.fromBufferAttribute(c as THREE.BufferAttribute, i).multiply(tint.set(t ?? '#ffffff'));
}

/** Leaves and twigs that fly off while the balloon brushes through branches. */
export class LeafView {
  private readonly mesh: THREE.InstancedMesh;
  private readonly leaves = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, left: 0, spin: 0 }));
  private readonly dummy = new THREE.Object3D();
  private next = 0;
  private owed = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 4), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }), COUNT);
    this.leaves.forEach((_, i) => this.mesh.setColorAt(i, GREENS[i % GREENS.length]));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { balloon: b } = this.sim, { dummy, mesh, leaves } = this, speed = Math.hypot(b.vx, b.vy, b.vz);
    this.owed += f.calm ? 0 : Math.min(1, b.branches) * Math.min(1, speed / 2) * PER_SECOND * f.gameDt;
    for (; this.owed >= 1; this.owed--) {
      const a = Math.random() * TAU, r = 0.8 + Math.random() * 2, i = this.next++ % COUNT, l = leaves[i], plant = this.sim.ground.obstacles?.brushed;
      mesh.setColorAt(i, plant ? torn(plant) : GREENS[i % GREENS.length]);
      mesh.instanceColor!.needsUpdate = true;
      Object.assign(l, {
        x: f.x + Math.cos(a) * r, y: f.y + Math.random() * 5, z: f.z + Math.sin(a) * r,
        vx: b.vx * 0.6 + Math.cos(a), vy: 1 + Math.random(), vz: b.vz * 0.6 + Math.sin(a), left: LIFE, spin: Math.random() * 6,
      });
    }
    let any = false;
    leaves.forEach((l, i) => {
      if (l.left > 0) {
        any = true;
        l.left -= f.gameDt;
        l.vy = Math.max(-1.4, l.vy - 3 * f.gameDt); // leaves sail down
        l.x += l.vx * f.gameDt;
        l.y += l.vy * f.gameDt;
        l.z += l.vz * f.gameDt;
      }
      dummy.position.set(l.x - f.origin.x, l.y, l.z - f.origin.z);
      dummy.rotation.set(l.spin + f.t * 3, l.spin * 2 + f.t * 2, 0);
      dummy.scale.setScalar(Math.max(0, Math.min(1, l.left * 2)));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.visible = any;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
