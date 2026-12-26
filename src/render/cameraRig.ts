import * as THREE from 'three';
import type { Animal } from '../sim/animals';
import { clamp, mix } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

export type View = 'balloon' | 'basket' | 'animals';
const NEXT: Record<View, View> = { balloon: 'basket', basket: 'animals', animals: 'balloon' };

/** Nothing closer than this is drawn, metres. The larger, the better far heights are told apart, so high up and outside the basket it is larger. */
const CLOSEST = 0.3, CLOSEST_HIGH = 1;

/** Where the player looks from. Works in world coordinates and moves the camera near the drawing origin. */
export class CameraRig {
  view: View = 'balloon';
  yaw: number;
  pitch = 0.1;
  zoom = 1;
  readonly eye = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly wantEye = new THREE.Vector3();
  private readonly wantLook = new THREE.Vector3();
  /** Jump instead of gliding to the next position. */
  private jump = true;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly sim: Simulation) {
    this.yaw = sim.startYaw;
  }

  setView(v: View): void {
    this.view = v;
    this.pitch = v === 'balloon' ? 0.1 : 0;
    this.jump = true;
  }

  nextView(): void {
    this.setView(NEXT[this.view]);
  }

  cut(): void {
    this.jump = true;
  }

  drag(dx: number, dy: number): void {
    this.yaw -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.004, -0.9, 1.35);
  }

  zoomBy(factor: number): void {
    this.zoom = clamp(this.zoom * factor, 0.5, 4);
  }

  update(f: Frame): void {
    const { eye, look, wantEye, wantLook, camera, sim } = this, { land } = sim;
    const animal = this.view === 'animals' ? this.nearestAnimal(this.jump ? f : look) : null;
    if (this.view === 'animals' && !animal) this.setView('balloon');
    const tall = Math.max(1, 1.15 / camera.aspect), c = Math.cos(this.pitch), s = Math.sin(this.pitch), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    if (animal) {
      const x = mix(animal.px, animal.x, f.alpha), z = mix(animal.pz, animal.z, f.alpha), big = Math.max(1, (animal.species.top ?? 0) / 2.2), r = 7 * big * this.zoom * Math.min(1.5, tall);
      wantLook.set(x, (animal.species.swims ? land.surface(x, z) : land.ground(x, z)) + 1.55 * big, z);
      wantEye.set(x + sx * r, wantLook.y + 0.7 + s * 5.5 * big, z + sz * r);
    } else if (this.view === 'basket') {
      wantEye.set(f.x + sx * 0.15, f.y + 1.95, f.z + sz * 0.15);
      wantLook.set(wantEye.x - sx * c * 10, wantEye.y - s * 10, wantEye.z - sz * c * 10);
      this.jump = true;
    } else {
      const far = 34 * this.zoom * Math.min(1.45, tall);
      wantLook.set(f.x, f.y + 5.5, f.z);
      for (let r = far; r > 6; r *= 0.85) { // closer while a landmark is in the way of the eye
        wantEye.set(f.x + sx * c * r, wantLook.y + s * r, f.z + sz * c * r);
        if (!sim.landmarks.inside(wantEye.x, wantEye.y, wantEye.z, 1)) break;
      }
    }
    wantEye.y = Math.max(wantEye.y, land.surface(wantEye.x, wantEye.z) + 1.4);
    if (!animal) { // move along with the balloon, then ease
      eye.x += f.dx;
      eye.z += f.dz;
      look.x += f.dx;
      look.z += f.dz;
    }
    const k = this.jump ? 1 : 1 - Math.exp(-f.dt * 7);
    this.jump = false;
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    const near = this.view === 'balloon' && eye.y > land.surface(eye.x, eye.z) + 40 ? CLOSEST_HIGH : CLOSEST;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.position.set(eye.x - f.origin.x, eye.y, eye.z - f.origin.z);
    camera.lookAt(look.x - f.origin.x, look.y, look.z - f.origin.z);
  }

  private nearestAnimal(from: { x: number; z: number }): Animal | null {
    let best = Infinity, found: Animal | null = null;
    for (const h of this.sim.wildlife.herds) for (const a of h.all) {
      if (a.species.deep) continue; // seen best from above
      const d = (a.x - from.x) ** 2 + (a.z - from.z) ** 2;
      if (d < best) {
        best = d;
        found = a;
      }
    }
    return found;
  }
}
