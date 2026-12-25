import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import type { Landmark } from '../sim/landmarks';
import { mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import { glowShells, merge, part } from './geometry';
import { blocksGeometry, chalkGeometry, LANDMARK_GEOMETRY, lightGeometry, sailGeometry, wheelGeometry } from './landmarkModels';
import { Ribbons } from './ribbons';
import { airLight, material } from './stage';

interface Shown {
  landmark: Landmark;
  group: THREE.Group;
  sails?: THREE.Mesh;
  /** Turns with the wind around the tower. */
  cap?: THREE.Group;
  flame?: THREE.Mesh;
  glow?: THREE.Mesh;
  wheel?: THREE.Mesh;
  /** The light around shining parts. */
  light?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** How bright that light is, compared with the usual. */
  strength?: number;
  chalk?: THREE.Mesh;
  ribbons?: Ribbons;
}

/** A mill wheel turns this fast, radians per second. */
const WHEEL = 0.45;

/** Ribbons show up to this far, metres. Beyond, they are thinner than a point on the screen. */
const RIBBONS = 1100;

/** Draws landmarks as far as the land is drawn. Sails show the wind at their height. */
export class LandmarkView {
  private readonly shown = new Map<string, Shown>();
  /** Wheels and shining parts, made once for each kind. */
  private readonly extras = new Map<string, THREE.BufferGeometry>();
  private readonly shineMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly sails = new Map<number, THREE.BufferGeometry>();
  private readonly flameGeometry = merge([part(new THREE.ConeGeometry(1.35, 4.2, 6).translate(0, 2.1, 0), '#ff9d2e', { vary: 0.2 }), part(new THREE.ConeGeometry(0.8, 2.6, 5).translate(0.6, 1.3, 0.5), '#ffd95e', { vary: 0.2 })]);
  private readonly flameMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly glowGeometry = glowShells();
  private readonly glowMaterial = airLight('#ff9a3c');
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly look = new Refresh(3, 150);

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {}

  get count(): number {
    return this.shown.size;
  }

  update(f: Frame): void {
    if (this.look.due(f)) this.refresh(f);
    const { sim, w } = this, night = 1 - f.daylight;
    this.glowMaterial.opacity = night * 0.07;
    this.shineMaterial.color.setScalar(mix(1, 0.82, f.daylight));
    for (const { landmark: l, group, sails, cap, flame, glow, wheel, light, strength = 1, chalk, ribbons } of this.shown.values()) {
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
      if (ribbons) {
        ribbons.mesh.visible = Math.hypot(l.x - f.x, l.z - f.z) < RIBBONS;
        if (ribbons.mesh.visible) {
          sim.windAt(l.x, l.z, l.y + kind.ribbons![0].y, w);
          const c = Math.cos(l.turn), s = Math.sin(l.turn);
          ribbons.update(w.x * c - w.z * s, w.x * s + w.z * c, f.t, f.gameDt, f.calm);
        }
      }
      if (wheel) wheel.rotation.z -= WHEEL * f.gameDt;
      if (light) {
        light.visible = night > 0.05;
        light.material.opacity = night * strength * (f.calm ? 0.022 : 0.022 + 0.004 * Math.sin(f.t * 0.7 + l.x));
      }
      // far land is drawn with larger facets that may stand above the real ground
      if (chalk) chalk.position.y = mix(0.3, 3.2, smooth(300, 900, Math.hypot(l.x - f.x, l.z - f.z)));
      if (flame && glow) {
        const flicker = f.calm ? 1 : 0.88 + 0.12 * Math.sin(f.t * 9 + l.x) * Math.sin(f.t * 6.1), size = mix(0.6, 1.15, night);
        flame.scale.set(size, size * flicker, size);
        glow.visible = night > 0.05;
        glow.scale.setScalar(12 * flicker);
      }
    }
  }

  private refresh(f: Frame): void {
    const now = new Map(this.sim.landmarks.around(f.x, f.z, f.reach + CFG.world.chunk).map((l) => [l.id, l]));
    for (const [id, s] of this.shown) if (!now.has(id)) {
      this.scene.remove(s.group);
      s.chalk?.geometry.dispose();
      s.ribbons?.dispose();
      s.light?.material.dispose();
      this.shown.delete(id);
    }
    for (const [id, l] of now) if (!this.shown.has(id)) this.shown.set(id, this.build(l));
  }

  private build(landmark: Landmark): Shown {
    const kind = landmarkKind(landmark.kind), group = new THREE.Group(), body = new THREE.Mesh(LANDMARK_GEOMETRY[landmark.kind], material), out: Shown = { landmark, group };
    body.castShadow = body.receiveShadow = true;
    if (kind.blocks.length) group.add(body);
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
    if (kind.wheel) {
      const { x, y, z, radius } = kind.wheel;
      out.wheel = new THREE.Mesh(this.extra('wheel ' + radius, () => wheelGeometry(radius)), material);
      out.wheel.castShadow = out.wheel.receiveShadow = true;
      out.wheel.position.set(x, y, z);
      group.add(out.wheel);
    }
    if (kind.glow) {
      const { blocks, color, lights, strength } = kind.glow;
      if (blocks.length) group.add(new THREE.Mesh(this.extra('glow ' + landmark.kind, () => blocksGeometry(blocks)), this.shineMaterial));
      out.light = new THREE.Mesh(this.extra('light ' + landmark.kind, () => lightGeometry(lights)), airLight(color));
      out.strength = strength;
      group.add(out.light);
    }
    if (kind.ribbons) group.add((out.ribbons = new Ribbons(kind.ribbons)).mesh);
    if (kind.chalk) {
      const { land } = this.sim, c = Math.cos(landmark.turn), s = Math.sin(landmark.turn);
      out.chalk = new THREE.Mesh(chalkGeometry(kind.chalk, (x, z) => land.ground(landmark.x + x * c + z * s, landmark.z - x * s + z * c) - landmark.y), material);
      out.chalk.receiveShadow = true;
      group.add(out.chalk);
    }
    this.scene.add(group);
    return out;
  }

  private extra(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.extras.get(key);
    if (!g) this.extras.set(key, (g = make()));
    return g;
  }
}
