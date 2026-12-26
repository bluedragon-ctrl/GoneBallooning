import * as THREE from 'three';
import { MARSH } from '../data/biomes';
import { NIGHT_LIGHTS } from '../data/light';
import { FIREFLIES, GIANT_LILIES } from '../data/smallLife';
import { dryness, nightLife } from '../sim/daylight';
import type { GiantLily } from '../sim/lilies';
import { cellsWithin, mix, smooth, TAU } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { ball } from './animals/parts';
import { Refresh, type Frame } from './frame';
import { glowShells, merge, part, type Part } from './geometry';
import { airLight, crowdMaterial } from './stage';

/** Leaves wide enough to stand on, with a raised rim. The flower stands on the first one. Water at 0. */
const lilyLeaves = (): Part[] => ([[0, 0, 2.7], [4.6, 1.6, 2.1], [-3.6, 3.2, 1.8], [-3.2, -3.4, 2.2], [2.4, -4, 1.6]] as const).flatMap(([x, z, r], i) => [
  part(new THREE.CylinderGeometry(r, r * 0.96, 0.08, 14), i % 2 ? '#5d9150' : '#6da05a', { at: [x, 0.16, z] }), part(new THREE.CylinderGeometry(r * 1.07, r, 0.38, 14, 1, true), '#8a5a5a', { at: [x, 0.33, z] }), part(new THREE.CylinderGeometry(r, r * 1.07, -0.38, 14, 1, true), '#7fae62', { at: [x, 0.33, z] }),
]);
const lilyFlower = (): Part[] => [
  ...([[9, 1.15, 1.9, '#f49ac0'], [8, 0.8, 1.9, '#fbc4da'], [6, 0.42, 1.7, '#fff4f8']] as const).flatMap(([n, tilt, long, c], k) => Array.from({ length: n }, (_, i) => {
    const a = ((i + k * 0.5) / n) * TAU, out = Math.sin(tilt) * long * 0.5;
    return part(new THREE.OctahedronGeometry(1, 0), c, { scale: [0.36, long / 2, 0.12], rot: [tilt, a, 0], at: [Math.sin(a) * out, 0.38 + Math.cos(tilt) * long * 0.5, Math.cos(a) * out] });
  })), ball(0.32, '#ffd75e', [0, 0.68, 0], undefined, 1),
];

const { cell: CELL, each: EACH, far: FAR, high: HIGH, roams: ROAMS, lit: LIT, blink: BLINK, drift: DRIFT, dark: DARK } = FIREFLIES;
const LILIES = 24, SWARMS = Math.ceil((Math.PI * (FAR + CELL) ** 2) / CELL ** 2), FLY = NIGHT_LIGHTS.firefly, BLOOM = NIGHT_LIGHTS.lily;

/** What the Marshes show besides plants and herds: fireflies on clear nights, and giant water lilies whose flowers glow at night. Only decoration. */
export class MarshView {
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly bodies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: FLY.core }), SWARMS * EACH);
  private readonly halos = new THREE.InstancedMesh(glowShells(3), airLight(FLY.color), SWARMS * EACH);
  private readonly look = new Refresh(4, 25);
  private swarms: { x: number; y: number; z: number; own: number }[] = [];

  private readonly petals = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: BLOOM.flower, emissiveIntensity: 0 });
  private readonly leaves = new THREE.InstancedMesh(merge(lilyLeaves()), crowdMaterial, LILIES);
  private readonly flowers = new THREE.InstancedMesh(merge(lilyFlower()), this.petals, LILIES);
  private readonly shine = new THREE.InstancedMesh(glowShells(14), airLight(BLOOM.color), LILIES);
  private readonly search = new Refresh(5, 60);
  private lilies: GiantLily[] = [];

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    for (const m of [this.bodies, this.halos, this.leaves, this.flowers, this.shine]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    this.leaves.receiveShadow = this.flowers.castShadow = true;
  }

  update(f: Frame): void {
    this.drawLilies(f);
    this.drawFireflies(f);
  }

  private drawLilies(f: Frame): void {
    const { leaves, flowers, shine, dummy, sim } = this, night = nightLife(f.daylight);
    if (this.search.due(f)) this.lilies = sim.lilies.within(f.x, f.z, GIANT_LILIES.far).slice(0, LILIES);
    leaves.count = flowers.count = shine.count = this.lilies.length;
    if (!this.lilies.length) return;
    this.petals.emissiveIntensity = night;
    (shine.material as THREE.MeshBasicMaterial).opacity = BLOOM.power * night;
    shine.visible = night > 0.02;
    this.lilies.forEach((l, i) => {
      dummy.position.set(l.x - f.origin.x, f.calm ? 0 : 0.04 * Math.sin(f.t * 0.9 + l.turn), l.z - f.origin.z);
      dummy.rotation.y = l.turn;
      dummy.scale.setScalar(l.size);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      flowers.setMatrixAt(i, dummy.matrix);
      dummy.position.y += 1;
      dummy.scale.set(6 * l.size, 4 * l.size, 6 * l.size);
      dummy.updateMatrix();
      shine.setMatrixAt(i, dummy.matrix);
    });
    for (const m of [leaves, flowers, shine]) m.instanceMatrix.needsUpdate = true;
  }

  private drawFireflies(f: Frame): void {
    const { sim, bodies, halos, dummy, w } = this, { land, weather } = sim, night = nightLife(f.daylight) * (1 - smooth(DARK[0], DARK[1], weather.dark)) * dryness(weather.wet);
    bodies.count = halos.count = 0;
    if (night < 0.02) return;
    if (this.look.due(f)) this.swarms = cellsWithin(f.x, f.z, FAR, CELL).slice(0, SWARMS).flatMap(([i, j]) => {
      const own = i * 0.618 + j * 7.13, x = (i + chance(own, 1)) * CELL, z = (j + chance(own, 2)) * CELL;
      return land.at(x, z).site[MARSH] > 0.5 ? [{ x, y: land.surface(x, z), z, own }] : [];
    });
    if (!this.swarms.length) return;
    (halos.material as THREE.MeshBasicMaterial).opacity = FLY.power;
    sim.windAt(f.x, f.z, 2, w);
    const t = f.calm ? 0 : sim.time;
    dummy.rotation.y = 0;
    for (const s of this.swarms) {
      const edge = 1 - smooth(0.8 * FAR, FAR, Math.hypot(s.x - f.x, s.z - f.z));
      if (edge > 0) for (let i = 0; i < EACH; i++) {
        const own = s.own + i * 3.7, every = mix(BLINK[0], BLINK[1], chance(own, 3)), now = (sim.time / every + chance(own, 4)) % 1;
        const size = night * edge * smooth(0, 0.08, now) * (1 - smooth(LIT * 0.4, LIT, now));
        if (size < 0.03) continue;
        const a = TAU * chance(own, 5), r = ROAMS * Math.sqrt(chance(own, 6)), q = TAU * chance(own, 7);
        dummy.position.set(
          s.x + r * Math.cos(a) + 2.2 * Math.sin(t * 0.37 + q) + w.x * DRIFT * Math.sin(t * 0.21 + q) ** 2 - f.origin.x,
          s.y + mix(HIGH[0], HIGH[1], chance(own, 8)) + 0.6 * Math.sin(t * 0.53 + q * 2),
          s.z + r * Math.sin(a) + 2.2 * Math.cos(t * 0.31 + q) + w.z * DRIFT * Math.sin(t * 0.21 + q) ** 2 - f.origin.z,
        );
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        bodies.setMatrixAt(bodies.count++, dummy.matrix);
        dummy.scale.setScalar(0.75 * size);
        dummy.updateMatrix();
        halos.setMatrixAt(halos.count++, dummy.matrix);
      }
    }
    bodies.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = true;
  }
}
