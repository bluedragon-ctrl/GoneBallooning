import * as THREE from 'three';
import { CFG } from '../config';
import { landmarkKind } from '../data/landmarks';
import { NIGHT_LIGHTS } from '../data/light';
import type { Landmark } from '../sim/landmarks';
import { mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { closerIn, Refresh, type Frame } from './frame';
import { blocksGeometry, chalkGeometry, LANDMARK_GEOMETRY, lightGeometry, sailGeometry, wheelGeometry } from './landmarkModels';
import { PrayerFlags } from './prayerFlags';
import { Ribbons } from './ribbons';
import { airLight, material } from './stage';

interface Shown {
  landmark: Landmark;
  group: THREE.Group;
  sails?: THREE.Mesh;
  /** Turns with the wind: the sails, and the mill house if it is on a post. */
  cap?: THREE.Group;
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

const { lamp: LAMP, magic: MAGIC } = NIGHT_LIGHTS, MAGIC_DAY = new THREE.Color(MAGIC.day), MAGIC_NIGHT = MAGIC.night.map((c) => new THREE.Color(c));

/** Ribbons and flags show up to this far, metres. Beyond, they are thinner than a point on the screen. */
const RIBBONS = 1100;

/** Draws landmarks as far as the land is drawn. Sails show the wind at their height. */
export class LandmarkView {
  private readonly shown = new Map<string, Shown>();
  /** Wheels and shining parts, made once for each kind. */
  private readonly extras = new Map<string, THREE.BufferGeometry>();
  private readonly shineMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly windowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly sails = new Map<number, THREE.BufferGeometry>();
  private readonly hue = new THREE.Color();
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly look = new Refresh(3, 150);

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {}

  update(f: Frame): void {
    if (this.look.due(f)) this.refresh(f);
    const { sim, w } = this, night = 1 - f.daylight;
    this.shineMaterial.color.setScalar(mix(1, 0.82, f.daylight));
    this.windowMaterial.color.setScalar(mix(1, 0.3, f.daylight));
    for (const { landmark: l, group, sails, cap, magic, wheel, light, strength = 1, chalk, ribbons, flags } of this.shown.values()) {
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
        cloth.mesh.visible = Math.hypot(l.x - f.x, l.z - f.z) < RIBBONS * closerIn(f);
        if (cloth.mesh.visible) {
          sim.windAt(l.x, l.z, l.y + y, w);
          const c = Math.cos(l.turn), s = Math.sin(l.turn);
          cloth.update(w.x * c - w.z * s, w.x * s + w.z * c, f.t, f.gameDt, f.calm);
        }
      }
      if (wheel) wheel.rotation.z -= WHEEL * f.gameDt;
      if (light) {
        light.visible = night > 0.05;
        light.material.opacity = night * strength * (LAMP.power + (f.calm ? 0 : LAMP.breathe * Math.sin(f.t * 0.7 + l.x)));
      }
      // far land is drawn with larger facets that may stand above the real ground
      if (chalk) chalk.position.y = mix(0.3, 3.2, smooth(300, 900, Math.hypot(l.x - f.x, l.z - f.z) / closerIn(f)));
      if (magic) {
        const tones = MAGIC_NIGHT, k = sim.time / MAGIC.seconds, i = Math.floor(k) % tones.length;
        this.hue.lerpColors(tones[i], tones[(i + 1) % tones.length], smooth(0.3, 1, k - Math.floor(k)));
        magic.light.visible = night > 0.05;
        magic.light.material.color.copy(this.hue);
        magic.light.material.opacity = night * MAGIC.power;
        magic.pane.material.color.copy(this.hue).lerp(MAGIC_DAY, f.daylight);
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
    const kind = landmarkKind(landmark.kind), group = new THREE.Group(), body = new THREE.Mesh(landmark.other && kind.other ? this.extra('other ' + landmark.kind, () => blocksGeometry(kind.other!.blocks, [], kind.other!.logs)) : LANDMARK_GEOMETRY[landmark.kind], material), out: Shown = { landmark, group };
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
      if (kind.turns) {
        const { blocks, logs } = kind.turns, house = new THREE.Mesh(this.extra('turns ' + landmark.kind, () => blocksGeometry(blocks, [], logs)), material);
        house.castShadow = house.receiveShadow = true;
        out.cap.add(house);
      }
      this.sim.windAt(landmark.x, landmark.z, landmark.y + y, this.w);
      out.cap.rotation.y = Math.atan2(-this.w.x, -this.w.z) - landmark.turn;
      group.add(out.cap);
    }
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
      const { blocks, color, lights, strength, windows } = kind.glow;
      if (blocks.length) group.add(new THREE.Mesh(this.extra('glow ' + landmark.kind, () => blocksGeometry(blocks)), windows ? this.windowMaterial : this.shineMaterial));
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
