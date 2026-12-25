import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import type { Landmark } from '../sim/landmarks';
import { mix, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { merge, part } from './geometry';
import { LANDMARK_GEOMETRY, sailGeometry } from './landmarkModels';
import { material } from './stage';

const REACH = CFG.world.view + CFG.world.chunk;
interface Shown {
  landmark: Landmark;
  group: THREE.Group;
  sails?: THREE.Mesh;
  /** Turns with the wind around the tower. */
  cap?: THREE.Group;
  flame?: THREE.Mesh;
  glow?: THREE.Mesh;
}

/** Draws landmarks as far as the land is drawn. Sails show the wind at their height. */
export class LandmarkView {
  private readonly shown = new Map<string, Shown>();
  private readonly sails = new Map<number, THREE.BufferGeometry>();
  private readonly flameGeometry = merge([part(new THREE.ConeGeometry(1.35, 4.2, 6).translate(0, 2.1, 0), '#ff9d2e', { vary: 0.2 }), part(new THREE.ConeGeometry(0.8, 2.6, 5).translate(0.6, 1.3, 0.5), '#ffd95e', { vary: 0.2 })]);
  private readonly flameMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  /** Shells one inside another, so that the light fades outwards. */
  private readonly glowGeometry = merge([0.22, 0.4, 0.6, 0.8, 1].map((r) => part(new THREE.IcosahedronGeometry(r, 2), '#ffffff', { vary: 0 })));
  private readonly glowMaterial = new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly w = { x: 0, y: 0, z: 0 };
  private wait = 0;
  private atX = NaN;
  private atZ = NaN;

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {}

  get count(): number {
    return this.shown.size;
  }

  update(f: Frame): void {
    if ((this.wait -= f.dt) < 0 || !(Math.hypot(f.x - this.atX, f.z - this.atZ) < 150)) this.refresh(f);
    const { sim, w } = this, night = 1 - f.daylight;
    this.glowMaterial.opacity = night * 0.07;
    for (const { landmark: l, group, sails, cap, flame, glow } of this.shown.values()) {
      const kind = landmarkKind(l.kind);
      group.position.set(l.x - f.origin.x, l.y, l.z - f.origin.z);
      if (kind.afloat && !f.calm) {
        group.position.y += 0.12 * Math.sin(f.t * 1.3 + l.x);
        group.rotation.x = 0.03 * Math.sin(f.t * 1.1 + l.z);
      }
      if (sails && cap && kind.sails) {
        sim.windAt(l.x, l.z, l.y + kind.sails.y, w);
        const facing = Math.atan2(-w.x, -w.z) - l.turn; // the sails look into the wind
        cap.rotation.y = turn(cap.rotation.y, facing, 1 - Math.exp(-f.gameDt / 8));
        sails.rotation.z -= Math.hypot(w.x, w.z) * 0.13 * f.gameDt;
      }
      if (flame && glow) {
        const flicker = f.calm ? 1 : 0.88 + 0.12 * Math.sin(f.t * 9 + l.x) * Math.sin(f.t * 6.1), size = mix(0.6, 1.15, night);
        flame.scale.set(size, size * flicker, size);
        glow.visible = night > 0.05;
        glow.scale.setScalar(12 * flicker);
      }
    }
  }

  private refresh(f: Frame): void {
    this.wait = 3;
    this.atX = f.x;
    this.atZ = f.z;
    const now = new Map(this.sim.landmarks.around(f.x, f.z, REACH).map((l) => [l.id, l]));
    for (const [id, s] of this.shown) if (!now.has(id)) {
      this.scene.remove(s.group);
      this.shown.delete(id);
    }
    for (const [id, l] of now) if (!this.shown.has(id)) this.shown.set(id, this.build(l));
  }

  private build(landmark: Landmark): Shown {
    const kind = landmarkKind(landmark.kind), group = new THREE.Group(), body = new THREE.Mesh(LANDMARK_GEOMETRY[landmark.kind], material), out: Shown = { landmark, group };
    body.castShadow = body.receiveShadow = true;
    group.add(body);
    group.rotation.order = 'YXZ';
    group.rotation.y = landmark.turn;
    group.scale.x = landmark.stretch;
    if (kind.sails) {
      const { y, out: ahead, length } = kind.sails;
      let g = this.sails.get(length);
      if (!g) this.sails.set(length, g = sailGeometry(length));
      out.cap = new THREE.Group();
      out.sails = new THREE.Mesh(g, material);
      out.sails.castShadow = true;
      out.sails.position.set(0, y, ahead);
      out.cap.add(out.sails);
      this.sim.windAt(landmark.x, landmark.z, landmark.y + y, this.w);
      out.cap.rotation.y = Math.atan2(-this.w.x, -this.w.z) - landmark.turn;
      group.add(out.cap);
    }
    if (kind.fire) {
      out.flame = new THREE.Mesh(this.flameGeometry, this.flameMaterial);
      out.glow = new THREE.Mesh(this.glowGeometry, this.glowMaterial);
      out.flame.position.y = kind.fire;
      out.glow.position.y = kind.fire + 2;
      group.add(out.flame, out.glow);
    }
    this.scene.add(group);
    return out;
  }
}
