import * as THREE from 'three';
import { clamp } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { FIELD, fieldAt, Glass, HEAD_HEIGHT, PITCH } from './glass';

export type View = 'balloon' | 'basket' | 'glass';
const NEXT: Record<View, View> = { balloon: 'basket', basket: 'glass', glass: 'balloon' };

/** Nothing closer than this is drawn, metres. The larger, the better far heights are told apart, so high up and outside the basket it is larger. */
const CLOSEST = 0.3, CLOSEST_HIGH = 1;

/** Where the player looks from. Works in world coordinates and moves the camera near the drawing origin. */
export class CameraRig {
  view: View = 'balloon';
  yaw: number;
  pitch = 0.1;
  zoom = 1;
  readonly eye = new THREE.Vector3();
  readonly glass: Glass;
  private readonly look = new THREE.Vector3();
  private readonly wantEye = new THREE.Vector3();
  private readonly wantLook = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  /** The view the looking glass was opened from. */
  private before: { view: View; pitch: number } = { view: 'basket', pitch: 0 };
  /** Jump instead of gliding to the next position. */
  private jump = true;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly sim: Simulation) {
    this.yaw = sim.startYaw;
    this.glass = new Glass(sim);
  }

  setView(v: View): void {
    if (v === 'glass') this.glass.aim(this.yaw, this.pitch); // the way the player looked
    else this.pitch = v === 'balloon' ? 0.1 : 0;
    this.view = v;
    this.jump = true;
  }

  /** Opens the looking glass from any view, and goes back to that view. */
  toggleGlass(): void {
    if (this.view !== 'glass') {
      this.before = { view: this.view, pitch: this.pitch };
      return this.setView('glass');
    }
    const { view, pitch } = this.before, looked = this.pitch;
    this.setView(view);
    this.pitch = view === 'basket' ? Math.max(looked, PITCH[0]) : pitch; // the glass can look up higher
  }

  nextView(): void {
    this.setView(NEXT[this.view]);
  }

  cut(): void {
    this.jump = true;
    if (this.view === 'glass') this.glass.aim(this.yaw, this.pitch);
  }

  drag(dx: number, dy: number): void {
    this.turn(-dx * 0.006, dy * 0.004);
  }

  /** Radians; a pitch above 0 is down. */
  turn(yaw: number, pitch = 0): void {
    if (this.view === 'glass') return this.glass.turn(yaw, pitch);
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, PITCH[0], PITCH[1]);
  }

  /** Below 1 is closer. */
  zoomBy(factor: number): void {
    if (this.view === 'glass') return this.glass.zoomBy(factor ** -2);
    this.zoom = clamp(this.zoom * factor, 0.5, 4);
  }

  /** Two fingers moved apart by this factor: what is seen grows with them. */
  pinch(apart: number): void {
    if (this.view === 'glass') this.glass.zoomBy(apart);
    else this.zoomBy(1 / apart);
  }

  update(f: Frame): void {
    const { eye, look, wantEye, wantLook, camera, sim } = this, { land } = sim;
    const { glass } = this, close = this.view === 'glass';
    const tall = Math.max(1, 1.15 / camera.aspect), c = Math.cos(this.pitch), s = Math.sin(this.pitch), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    if (close) {
      glass.update(f);
      this.yaw = glass.yaw;
      this.pitch = glass.pitch;
      wantEye.copy(glass.eye);
      wantLook.copy(wantEye).addScaledVector(this.way.copy(glass.dir), 10);
      this.jump = true; // it moves softly by itself
    } else if (this.view === 'basket') {
      wantEye.set(f.x + sx * 0.15, f.y + HEAD_HEIGHT, f.z + sz * 0.15);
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
    eye.x += f.dx; // move along with the balloon, then ease
    eye.z += f.dz;
    look.x += f.dx;
    look.z += f.dz;
    const k = this.jump ? 1 : 1 - Math.exp(-f.dt * 7);
    this.jump = false;
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    const near = this.view !== 'basket' && eye.y > land.surface(eye.x, eye.z) + 40 ? CLOSEST_HIGH : CLOSEST;
    const field = close ? fieldAt(glass.shown) : FIELD;
    if (camera.near !== near || camera.fov !== field) {
      camera.fov = field;
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.position.set(eye.x - f.origin.x, eye.y, eye.z - f.origin.z);
    camera.lookAt(look.x - f.origin.x, look.y, look.z - f.origin.z);
  }
}
