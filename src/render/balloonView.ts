import * as THREE from 'three';
import { BASKET, ENVELOPE, PROFILE } from '../data/balloon';
import { BURNER_LIGHT } from '../data/light';
import { clamp, mix, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { loft, merge, part, type Part } from './geometry';
import { LIGHT, material, SHADOW_LAYER } from './stage';
import { AnchorView } from './anchorView';
import { CoatView } from './balloonCoat';
import { DamageView } from './damageView';
import { LeafView } from './leafView';
import { VentView } from './ventView';

const SIDES = 16;
const RED = '#e04a33', CREAM = '#fff0d2', TEAL = '#2d7f86';

/** One rope and one sandbag come last, because damage can take them. */
function balloonParts(): Part[] {
  const parts: Part[] = [];
  const at = (i: number, j: number) => {
    const w = (j / SIDES) * TAU;
    return [Math.cos(w) * PROFILE[i][0], PROFILE[i][1] + ENVELOPE.low, Math.sin(w) * PROFILE[i][0]];
  };
  for (let i = 0; i < PROFILE.length - 1; i++) for (let j = 0; j < SIDES; j++) {
    const q = new THREE.BufferGeometry(), a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1);
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...c, ...b, ...b, ...c, ...d]), 3));
    const belt = i === 3, crown = i === 7;
    parts.push(part(q, belt ? (j % 2 ? TEAL : CREAM) : crown ? TEAL : j % 2 ? CREAM : RED, { vary: 0.05 }));
  }
  parts.push(
    part(new THREE.CylinderGeometry(BASKET.radius, 0.68, 1.15, 8), '#b57a44', { at: [0, 0.58, 0], vary: 0.2 }),
    part(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 8), '#7a4630', { at: [0, 1.2, 0] }),
    part(new THREE.CylinderGeometry(0.2, 0.26, 0.35, 6), '#5a5560', { at: [0, 2.85, 0] }),
  );
  for (const i of [0, 2, 3, 1]) {
    const w = (i / 4) * TAU + 0.4, c = Math.cos(w), z = Math.sin(w);
    parts.push(
      part(loft([[c * 0.82, 1.2, 0.035, z * 0.82], [c * 0.78, 2.95, 0.035, z * 0.78]], 4), '#6b4334'),
      part(new THREE.IcosahedronGeometry(0.17, 0), '#e9c07a', { at: [c * 0.98, 0.75, z * 0.98], scale: [1, 1.4, 1] }),
    );
  }
  return parts;
}

export class BalloonView {
  readonly pilot: THREE.Mesh;
  private readonly group = new THREE.Group();
  private readonly body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly flame: THREE.Mesh;
  private readonly light = new THREE.PointLight(BURNER_LIGHT.color, 0, BURNER_LIGHT.reach, 1);
  private readonly vent: VentView;
  private readonly crown = new THREE.Vector3();
  private readonly anchor: AnchorView;
  private readonly leaves: LeafView;
  private readonly coat: CoatView;
  private readonly damage: DamageView;
  private glow = 0;
  /** Drawn lean and slow turn; both follow softly. */
  private leanX = 0;
  private leanZ = 0;
  private turning = 1;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.pilot = new THREE.Mesh(merge([
      part(new THREE.CylinderGeometry(0.2, 0.27, 0.75, 6), '#2d5f86', { at: [0.2, 1.45, 0] }),
      part(new THREE.IcosahedronGeometry(0.23, 1), '#f0bd92', { at: [0.2, 2, 0] }),
      part(new THREE.ConeGeometry(0.27, 0.34, 6), RED, { at: [0.2, 2.26, 0] }),
    ]), material);
    const own = material.clone();
    own.side = THREE.DoubleSide;
    const parts = balloonParts(), [rope, bag] = parts.slice(-2).map((p) => p.pos.length / 3);
    this.body = new THREE.Mesh(merge(parts), own);
    this.body.castShadow = this.body.receiveShadow = true;
    const fire = (r: number, h: number, n: number, color: string) => new THREE.Mesh(new THREE.ConeGeometry(r, h, n), new THREE.MeshBasicMaterial({ color, fog: false }));
    this.flame = fire(0.3, 1.9, 6, '#ffb52e');
    const core = fire(0.15, 1.1, 5, '#fff6cf');
    core.position.y = -0.35;
    this.flame.add(core);
    this.light.position.y = 4.5;
    this.group.add(this.body, this.pilot, this.flame, this.light);
    scene.add(this.group);
    this.vent = new VentView(scene, sim);
    this.anchor = new AnchorView(scene, sim);
    this.leaves = new LeafView(scene, sim);
    this.coat = new CoatView(this.body, sim);
    this.damage = new DamageView(this.body, this.coat.uniform, { rope, bag }, sim.balloon.points);
  }

  /** After update. The looking glass sees nothing of the balloon but its shadow, so that the whole sky is free (decided by the user). */
  show(on: boolean, pilot: boolean): void {
    this.pilot.visible = pilot;
    this.body.layers.set(on ? 0 : SHADOW_LAYER);
    this.flame.visible &&= on;
    this.coat.show(on);
    this.damage.show(on);
    if (on) return;
    this.vent.hide();
    this.anchor.hide();
  }

  update(f: Frame): void {
    const { balloon: b, windHere: w } = this.sim, { group, body, flame } = this;
    group.position.set(f.x - f.origin.x, f.y, f.z - f.origin.z);
    // the wind leans it, more so when the ground holds the basket; when the basket is braked, the envelope swings on
    const held = b.landed ? 0.03 : 0.012, soft = Math.min(1, f.dt * 5), wobble = f.calm ? 0 : b.jolt * 0.012 * Math.sin(f.t * 11);
    this.leanX += (clamp((w.z - b.vz) * held - b.pullZ * 0.025, -0.25, 0.25) - this.leanX) * soft;
    this.leanZ += (clamp((b.vx - w.x) * held + b.pullX * 0.025, -0.25, 0.25) - this.leanZ) * soft;
    group.rotation.set(this.leanX, 0, this.leanZ + wobble);
    this.anchor.update(f);
    this.leaves.update(f);
    this.coat.update(f);
    this.damage.update(b.points);
    this.crown.set(0, ENVELOPE.crown, 0).applyEuler(group.rotation);
    this.vent.update(f, this.crown.set(this.crown.x + f.x, this.crown.y + f.y, this.crown.z + f.z));
    this.turning += ((b.landed || f.calm ? 0 : 1) - this.turning) * Math.min(1, f.dt * 2);
    body.rotation.y += this.turning * f.dt * 0.03;
    const flicker = f.calm ? 1 : 0.85 + 0.15 * Math.sin(f.t * 43) * Math.sin(f.t * 29);
    flame.visible = b.power > 0.02;
    const size = mix(0.3, 1, b.power);
    flame.scale.set(mix(0.5, 1, b.power), size * flicker, mix(0.5, 1, b.power));
    flame.position.y = 2.45 + 0.95 * size; // the foot of the flame stays on the burner
    this.glow += (BURNER_LIGHT.power * b.power * flicker - this.glow) * Math.min(1, f.dt * 12);
    // light fades with the distance from the source; the factor lets it reach the ground under the basket
    this.light.intensity = this.glow * LIGHT * 8;
    body.material.emissive.set(BURNER_LIGHT.envelope).multiplyScalar(this.glow * mix(BURNER_LIGHT.night, BURNER_LIGHT.day, f.daylight));
  }
}
