import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import type { Landmark } from '../sim/landmarks';
import { turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { LANDMARK_GEOMETRY, sailGeometry } from './landmarkModels';
import { material } from './stage';

const REACH = CFG.world.view + CFG.world.chunk;
/** Seconds the light of a lighthouse takes for one round, and how far its beams reach. */
const ROUND = 9, BEAM = 260;

interface Shown {
  landmark: Landmark;
  group: THREE.Group;
  sails?: THREE.Mesh;
  /** Turns with the wind around the tower. */
  cap?: THREE.Group;
  beams?: THREE.Group;
}

/** Draws landmarks as far as the land is drawn. Sails show the wind at their height. */
export class LandmarkView {
  private readonly shown = new Map<string, Shown>();
  private readonly sails = new Map<number, THREE.BufferGeometry>();
  private readonly lampGeometry = new THREE.CylinderGeometry(2.1, 2.1, 4.4, 8);
  private readonly lampMaterial = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  private readonly beamGeometry = new THREE.CylinderGeometry(0.8, 13, BEAM, 8, 1, true).translate(0, -BEAM / 2, 0).rotateZ(Math.PI / 2);
  private readonly beamMaterial = new THREE.MeshBasicMaterial({ color: '#ffe6a0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  private readonly dark = new THREE.Color('#8f8a78');
  private readonly bright = new THREE.Color('#ffe08a');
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
    this.lampMaterial.color.copy(this.dark).lerp(this.bright, night);
    this.beamMaterial.opacity = night * 0.13;
    for (const { landmark: l, group, sails, cap, beams } of this.shown.values()) {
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
      if (beams) {
        beams.visible = night > 0.05;
        beams.rotation.y = f.calm ? 0 : ((sim.time % ROUND) / ROUND) * Math.PI * 2;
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
    if (kind.lamp) {
      const lamp = new THREE.Mesh(this.lampGeometry, this.lampMaterial);
      out.beams = new THREE.Group();
      lamp.position.y = out.beams.position.y = kind.lamp;
      for (const a of [0, Math.PI]) {
        const beam = new THREE.Mesh(this.beamGeometry, this.beamMaterial);
        beam.rotation.y = a;
        out.beams.add(beam);
      }
      group.add(lamp, out.beams);
    }
    this.scene.add(group);
    return out;
  }
}
