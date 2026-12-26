import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import type { Landmark } from '../sim/landmarks';
import { mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import { glowShells, merge, part } from './geometry';
import { blocksGeometry, chalkGeometry, LANDMARK_GEOMETRY, lightGeometry, sailGeometry, wheelGeometry } from './landmarkModels';
import { PrayerFlags } from './prayerFlags';
import { Ribbons } from './ribbons';
import { airLight, material } from './stage';

interface Shown {
  landmark: Landmark;
  group: THREE.Group;
  sails?: THREE.Mesh;
  /** Turns with the wind around the tower. */
  cap?: THREE.Group;
  fires?: { flame: THREE.Mesh; glow: THREE.Mesh }[];
  /** Parts that change their colour, and the light around them. */
  magic?: { pane: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; light: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> };
  flags?: PrayerFlags;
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

/** Magic light by day, the colours it goes through at night, and how long it stays with each, seconds. */
const MAGIC = { day: new THREE.Color('#66c4b6'), night: ['#22b8a0', '#3f74f0', '#8a45e0', '#e0458c', '#e89a28', '#46b850'].map((c) => new THREE.Color(c)), each: 12 };

/** Ribbons and flags show up to this far, metres. Beyond, they are thinner than a point on the screen. */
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
  private readonly hue = new THREE.Color();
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
    for (const { landmark: l, group, sails, cap, fires, magic, wheel, light, strength = 1, chalk, ribbons, flags } of this.shown.values()) {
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
      for (const [cloth, y] of [[ribbons, kind.ribbons?.[0].y ?? 0], [flags, 8]] as const) if (cloth) {
        cloth.mesh.visible = Math.hypot(l.x - f.x, l.z - f.z) < RIBBONS;
        if (cloth.mesh.visible) {
          sim.windAt(l.x, l.z, l.y + y, w);
          const c = Math.cos(l.turn), s = Math.sin(l.turn);
          cloth.update(w.x * c - w.z * s, w.x * s + w.z * c, f.t, f.gameDt, f.calm);
        }
      }
      if (wheel) wheel.rotation.z -= WHEEL * f.gameDt;
      if (light) {
        light.visible = night > 0.05;
        light.material.opacity = night * strength * (f.calm ? 0.022 : 0.022 + 0.004 * Math.sin(f.t * 0.7 + l.x));
      }
      // far land is drawn with larger facets that may stand above the real ground
      if (chalk) chalk.position.y = mix(0.3, 3.2, smooth(300, 900, Math.hypot(l.x - f.x, l.z - f.z)));
      if (magic) {
        const { night: tones, each, day } = MAGIC, k = sim.time / each, i = Math.floor(k) % tones.length;
        this.hue.lerpColors(tones[i], tones[(i + 1) % tones.length], smooth(0.3, 1, k - Math.floor(k)));
        magic.light.visible = night > 0.05;
        magic.light.material.color.copy(this.hue);
        magic.light.material.opacity = night * 0.026;
        magic.pane.material.color.copy(this.hue).lerp(day, f.daylight);
      }
      for (const { flame, glow } of fires ?? []) {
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
      s.flags?.dispose();
      s.magic?.light.material.dispose();
      s.magic?.pane.material.dispose();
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
    out.fires = kind.fires?.map(({ x, y, z }) => {
      const flame = new THREE.Mesh(this.flameGeometry, this.flameMaterial), glow = new THREE.Mesh(this.glowGeometry, this.glowMaterial);
      flame.position.set(x, y, z);
      glow.position.set(x, y + 2, z);
      group.add(flame, glow);
      return { flame, glow };
    });
    if (kind.magic) {
      const { blocks, lights } = kind.magic;
      out.magic = { pane: new THREE.Mesh(this.extra('magic ' + landmark.kind, () => blocksGeometry(blocks)), new THREE.MeshBasicMaterial()), light: new THREE.Mesh(this.extra('magic light ' + landmark.kind, () => lightGeometry(lights)), airLight('#ffffff')) };
      group.add(out.magic.pane, out.magic.light);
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
      if (lights.length) group.add(out.light = new THREE.Mesh(this.extra('light ' + landmark.kind, () => lightGeometry(lights)), airLight(color)));
      out.strength = strength;
    }
    if (kind.ribbons) group.add((out.ribbons = new Ribbons(kind.ribbons)).mesh);
    /** Ground at a place as the landmark sees it, above its foot. */
    const c = Math.cos(landmark.turn), s = Math.sin(landmark.turn), ground = (x: number, z: number) => this.sim.land.ground(landmark.x + x * c + z * s, landmark.z - x * s + z * c) - landmark.y;
    if (kind.flags) {
      out.flags = new PrayerFlags(kind.flags, ground);
      const heaps = new THREE.Mesh(out.flags.heaps, material);
      heaps.castShadow = heaps.receiveShadow = true;
      group.add(out.flags.mesh, heaps);
    }
    if (kind.chalk) {
      out.chalk = new THREE.Mesh(chalkGeometry(kind.chalk, ground), material);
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
