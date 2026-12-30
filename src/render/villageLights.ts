import * as THREE from 'three';
import { NIGHT_LIGHTS } from '../data/light';
import { lampAt, lamps, type Lamp } from '../sim/villageLife';
import type { Village } from '../sim/villages';
import { addEmpty } from './crowd';
import type { Frame } from './frame';
import { glowShells } from './geometry';
import { airLight } from './stage';

const { village: LOOK, lamp: LAMP } = NIGHT_LIGHTS;
/** At most so many lit windows and houses with light around them. */
const PANES = 400, HOUSES = 60;
/** A lit pane lies this much before the dark one, metres. */
const BEFORE = 0.03;

/** What can shine in a village. Places are metres from its middle. */
export interface Lamps { panes: { lamp: Lamp; house: number; place: THREE.Matrix4 }[]; houses: { x: number; y: number; z: number; r: number }[] }

export function lampsOf(v: Village): Lamps {
  const out: Lamps = { panes: [], houses: v.plan.houses.map((h) => ({ x: h.x, y: h.y + 2.2, z: h.z, r: Math.max(...h.half) + 1.5 })) };
  v.plan.houses.forEach((h, house) => {
    const at = new THREE.Matrix4().makeRotationY(h.turn).setPosition(h.x, h.y, h.z);
    for (const lamp of lamps(v, house)) {
      const { x, y, z, top, half: [a, b] } = lamp.block, wide = a > b;
      const own = new THREE.Matrix4().makeScale(a + (wide ? 0 : BEFORE), (top - y) / 2 + (lamp.forge ? BEFORE : 0), b + (wide ? BEFORE : 0)).setPosition(x, (y + top) / 2, z);
      out.panes.push({ lamp, house, place: at.clone().multiply(own) });
    }
  });
  return out;
}

/** Lit windows of all villages in one mesh, and the light around their houses in another. Call start(), add() each village, then finish(). */
export class VillageLights {
  /** Drawn in front of the dark panes, also far away. */
  private readonly panes = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), PANES);
  private readonly lights = new THREE.InstancedMesh(glowShells(18), airLight(LOOK.color), HOUSES);
  private readonly place = new THREE.Matrix4();
  private readonly tone = new THREE.Color();
  private readonly pane = new THREE.Color(LOOK.pane);
  private readonly forge = new THREE.Color(LOOK.forge);

  constructor(scene: THREE.Scene) {
    addEmpty(scene, this.panes, this.lights);
    this.finish();
  }

  start(): void {
    this.panes.count = this.lights.count = 0;
  }

  add({ panes, houses }: Lamps, { x, y, z }: THREE.Vector3, hour: number, f: Frame): void {
    const { place, tone } = this, night = 1 - f.daylight, shine = houses.map(() => 0);
    for (const p of panes) {
      const lit = lampAt(p.lamp, hour);
      if (lit <= 0 || this.panes.count >= PANES) continue;
      shine[p.house] = Math.max(shine[p.house], lit);
      place.copy(p.place);
      place.elements[12] += x;
      place.elements[13] += y;
      place.elements[14] += z;
      this.panes.setMatrixAt(this.panes.count, place);
      this.panes.setColorAt(this.panes.count++, tone.set(LOOK.unlit).lerp(p.lamp.forge ? this.forge : this.pane, lit));
    }
    if (night < 0.05) return;
    houses.forEach((h, n) => {
      if (!shine[n] || this.lights.count >= HOUSES) return;
      this.lights.setMatrixAt(this.lights.count, place.makeScale(h.r, h.r * 0.6, h.r).setPosition(x + h.x, y + h.y, z + h.z));
      this.lights.setColorAt(this.lights.count++, tone.setScalar(shine[n] * (1 + (f.calm ? 0 : (LAMP.breathe / LAMP.power) * Math.sin(f.t * 0.7 + h.x)))));
    });
    (this.lights.material as THREE.MeshBasicMaterial).opacity = night * LOOK.power;
  }

  finish(): void {
    for (const m of [this.panes, this.lights]) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
