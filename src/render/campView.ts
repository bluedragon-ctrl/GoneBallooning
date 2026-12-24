import * as THREE from 'three';
import { CFG } from '../config';
import type { Camp } from '../sim/camps';
import { mix, smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { merge, part } from './geometry';
import type { Sky } from './sky';
import { material } from './stage';

const MAX = 24, REACH = CFG.world.view;
const { smokeRise: RISE, smokeTop: TOP } = CFG.camps;
/** Seconds between two puffs, and how many are in the air at once. */
const GAP = 0.36, PUFFS = Math.floor(TOP / RISE / GAP);
/** The path of the smoke is worked out at this many heights. */
const KNOTS = 24;

const campParts = () => [
  part(new THREE.ConeGeometry(2.1, 2.5, 4), '#e8d3a4', { at: [3.4, 1.2, 0], rot: [0, Math.PI / 4, 0], vary: 0.2 }),
  part(new THREE.ConeGeometry(0.55, 1.5, 3), '#7a4630', { at: [2.15, 0.72, 0], rot: [0, -Math.PI / 6, 0.25] }),
  ...Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2;
    return part(new THREE.IcosahedronGeometry(0.2, 0), '#94837f', { at: [Math.cos(a) * 0.75, 0.08, Math.sin(a) * 0.75] });
  }),
  ...[0, 1.05, 2.1].map((a) => part(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 5), '#6b4334', { rot: [Math.PI / 2, a, 0], at: [0, 0.16, 0] })),
  part(new THREE.CylinderGeometry(0.24, 0.24, 1.9, 6), '#8a6248', { rot: [Math.PI / 2, 0, 0], at: [-1.9, 0.2, 0] }),
];

/** Camps on the ground. Their smoke bends with each wind layer it rises through. */
export class CampView {
  private camps: Camp[] = [];
  private readonly tents = new THREE.InstancedMesh(merge(campParts()), material, MAX);
  private readonly fires = new THREE.InstancedMesh(new THREE.ConeGeometry(0.38, 1.2, 5).translate(0, 0.6, 0), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), MAX);
  private readonly smokeMaterial = new THREE.MeshLambertMaterial({ color: '#f4efe9', transparent: true, opacity: 0.55, flatShading: true });
  private readonly smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), this.smokeMaterial, MAX * PUFFS);
  private readonly dummy = new THREE.Object3D();
  private readonly pathX = new Float32Array(KNOTS + 1);
  private readonly pathY = new Float32Array(KNOTS + 1);
  private readonly pathZ = new Float32Array(KNOTS + 1);
  private readonly w = { x: 0, y: 0, z: 0 };
  /** Follows the weather's wind factor slowly, or the whole plume would swing when the weather turns. */
  private strength: number;
  private wait = 0;
  private atX = NaN;
  private atZ = NaN;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.strength = sim.weather.wind;
    this.tents.castShadow = this.tents.receiveShadow = true;
    for (const m of [this.tents, this.fires, this.smoke]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  update(f: Frame, sky: Sky): void {
    const { sim, tents, fires, smoke, dummy } = this;
    this.strength += (sim.weather.wind - this.strength) * (1 - Math.exp(-f.gameDt / 25));
    if ((this.wait -= f.dt) < 0 || !(Math.hypot(f.x - this.atX, f.z - this.atZ) < 200)) {
      this.camps = sim.camps.around(f.x, f.z, REACH).slice(0, MAX);
      this.wait = 2;
      this.atX = f.x;
      this.atZ = f.z;
    }
    this.smokeMaterial.emissive.copy(sky.tone.horizon).multiplyScalar(0.5);
    const flicker = f.calm ? 1 : 0.85 + 0.15 * Math.sin(f.t * 11) * Math.sin(f.t * 7.3);
    tents.count = fires.count = smoke.count = 0;
    for (const c of this.camps) {
      dummy.position.set(c.x - f.origin.x, c.y, c.z - f.origin.z);
      dummy.rotation.set(0, c.turn, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      tents.setMatrixAt(tents.count++, dummy.matrix);
      dummy.scale.set(1, flicker, 1);
      dummy.updateMatrix();
      fires.setMatrixAt(fires.count++, dummy.matrix);
      this.plume(c, f);
    }
    for (const m of [tents, fires, smoke]) m.instanceMatrix.needsUpdate = true;
  }

  /** Where the wind of each height carries smoke that rises evenly through the air: also the way a balloon would take, climbing as fast. */
  private plume(c: Camp, f: Frame): void {
    const { sim, w, pathX, pathY, pathZ, smoke, dummy } = this, time = TOP / RISE / KNOTS;
    pathX[0] = c.x;
    pathY[0] = c.y + 1.2;
    pathZ[0] = c.z;
    for (let k = 0; k < KNOTS; k++) {
      sim.windAt(pathX[k], pathZ[k], pathY[k] + 0.5 * RISE * time, w, this.strength);
      pathX[k + 1] = pathX[k] + w.x * time;
      pathY[k + 1] = pathY[k] + (RISE + w.y) * time;
      pathZ[k + 1] = pathZ[k] + w.z * time;
    }
    const born = Math.floor(sim.time / GAP), part = sim.time / GAP - born;
    const thick = (1 - 0.45 * sim.weather.wet) * (1 - smooth(0.85 * REACH, REACH, Math.hypot(c.x - f.x, c.z - f.z)));
    for (let i = 0; i < PUFFS; i++) {
      const age = (i + part) / PUFFS, k = Math.min(KNOTS - 1, Math.floor(age * KNOTS)), q = age * KNOTS - k;
      const id = born - i, a = id * 2.4, size = mix(0.45, 7.5, Math.sqrt(age)) * (0.8 + 0.2 * Math.sin(id * 5.1)) * (1 - smooth(0.6, 1, age)) * thick;
      if (size < 0.05) continue;
      const loose = size * 0.45;
      dummy.position.set(
        mix(pathX[k], pathX[k + 1], q) + Math.cos(a) * loose - f.origin.x,
        mix(pathY[k], pathY[k + 1], q),
        mix(pathZ[k], pathZ[k + 1], q) + Math.sin(a) * loose - f.origin.z,
      );
      dummy.rotation.set(a, id, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      smoke.setMatrixAt(smoke.count++, dummy.matrix);
    }
  }
}
