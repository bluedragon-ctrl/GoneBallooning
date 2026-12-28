import * as THREE from 'three';
import { CFG } from '../config';
import { clamp } from '../sim/math';
import { toFirst } from '../sim/sight';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { FIELD, fieldAt, Glass, HEAD_HEIGHT, LEAN, PITCH } from './glass';
import { screenField } from './photo';

export type View = 'balloon' | 'basket' | 'glass' | 'camera';
const NEXT = { balloon: 'basket', basket: 'glass', glass: 'balloon' } as const;
/** Views held out over the rim, both aimed by the glass. The balloon is not seen in them. */
export const isHeld = (v: View) => v === 'glass' || v === 'camera';

/** Nothing closer than this is drawn, metres. The larger, the better far heights are told apart, so high up and outside the basket it is larger. */
const CLOSEST = 0.3, CLOSEST_HIGH = 1;
/** From outside, the picture turns around this point of the balloon, metres above its floor. */
const MIDDLE = 5.5;
/** The eye stays this far above the ground. */
const LOWEST = 1.4;
/** In the basket the eye is a little behind the middle. */
const BACK = 0.15;
/** What is closer than this is not kept in the middle when the view changes, metres. */
const BESIDE = 6;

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
  /** The views that the looking glass and the camera were opened from. */
  private readonly before: { glass: View; camera: View } = { glass: 'basket', camera: 'basket' };
  /** The zoom of the glass, while the camera uses it. */
  private glassZoom: number = CFG.glass.zoom.start;
  /** Jump instead of gliding to the next position. */
  private jump = true;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly sim: Simulation) {
    this.yaw = sim.start.yaw;
    this.glass = new Glass(sim);
  }

  /** What was in the middle of the picture stays there (decided by the user). */
  setView(v: View): void {
    const { view: from, glass } = this;
    if (v !== from) this.pitch = this.pitchTo(v);
    this.view = v;
    if (from !== 'camera') this.glassZoom = glass.zoom;
    glass.photo = v === 'camera';
    if (isHeld(from) && isHeld(v)) return glass.zoomBy(1); // the same picture in another frame, still held on the same thing
    if (glass.photo) glass.zoom = CFG.camera.zoom.least;
    else if (from === 'camera') glass.zoom = this.glassZoom;
    this.cut();
  }

  /** Shows the balloon from outside, looking this way. */
  showBalloon(yaw = this.yaw, pitch = 0.1): void {
    this.setView('balloon');
    this.yaw = yaw;
    this.pitch = pitch;
    this.cut();
  }

  /** The pitch that keeps the same thing in the middle in another view. All of them look out from the line through the middle of the balloon, only from different heights. */
  private pitchTo(v: View): number {
    const { sim, glass, yaw, pitch, view } = this, b = sim.balloon;
    const ahead = { balloon: 0, basket: -BACK, glass: LEAN, camera: LEAN }, high = (of: View, p: number) => b.y + (of === 'balloon' ? MIDDLE + this.lift(b, p) : HEAD_HEIGHT);
    const c = Math.cos(pitch), sx = Math.sin(yaw), sz = Math.cos(yaw), y = high(view, pitch), from = { x: b.x - sx * ahead[view], y, z: b.z - sz * ahead[view] }, { held } = glass;
    const d = isHeld(view) && held ? Math.hypot(held.x - from.x, held.y - y, held.z - from.z) : toFirst(sim, from, { x: -sx * c, y: -Math.sin(pitch), z: -sz * c }, CFG.world.view);
    if (d === null || d < BESIDE) return pitch; // the sky, which is the same from everywhere, or a branch at the basket
    const out = ahead[view] + d * c - ahead[v], down = d * Math.sin(pitch) - y;
    let to = pitch;
    for (let i = 0; i < 4; i++) to = clamp(Math.atan2(high(v, to) + down, Math.max(0.1, out)), PITCH[0], PITCH[1]); // the lift depends on the pitch
    return to;
  }

  /** How far the view from outside is raised so that the eye stays above the ground while it looks up. */
  private lift({ x, y, z }: { x: number; y: number; z: number }, pitch: number): number {
    const r = this.away(), c = Math.cos(pitch), ex = x + Math.sin(this.yaw) * c * r, ez = z + Math.cos(this.yaw) * c * r;
    return Math.max(0, this.sim.land.surface(ex, ez) + LOWEST - (y + MIDDLE + Math.sin(pitch) * r));
  }

  /** Metres from the balloon to the eye outside. */
  private away(): number {
    return 34 * this.zoom * Math.min(1.45, Math.max(1, 1.15 / this.camera.aspect));
  }

  /** Opens the looking glass from any view, and goes back to that view. */
  toggleGlass(): void {
    const { before, view } = this;
    if (view === 'glass') return this.setView(before.glass);
    if (view !== 'camera') before.glass = view;
    else if (before.camera !== 'glass') before.glass = before.camera; // so that the two never lead back to each other for ever
    this.setView('glass');
  }

  /** Takes out the camera in any view, and puts it away again. */
  toggleCamera(): void {
    if (this.view === 'camera') return this.setView(this.before.camera);
    this.before.camera = this.view;
    this.setView('camera');
  }

  /** With touch controls the camera has no button of its own and comes after the looking glass (decided by the user). */
  nextView(withCamera = false): void {
    if (withCamera && this.view === 'glass') this.toggleCamera();
    else if (withCamera && this.view === 'camera') this.setView('balloon');
    else if (this.view === 'camera') this.toggleCamera();
    else this.setView(NEXT[this.view]);
  }

  cut(): void {
    this.jump = true;
    if (isHeld(this.view)) this.glass.aim(this.yaw, this.pitch);
  }

  drag(dx: number, dy: number): void {
    this.turn(-dx * 0.006, dy * 0.004);
  }

  /** Radians; a pitch above 0 is down. */
  turn(yaw: number, pitch = 0): void {
    if (isHeld(this.view)) return this.glass.turn(yaw, pitch);
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, PITCH[0], PITCH[1]);
  }

  /** Below 1 is closer. */
  zoomBy(factor: number): void {
    if (isHeld(this.view)) return this.glass.zoomBy(factor ** -2);
    this.zoom = clamp(this.zoom * factor, 0.5, 4);
  }

  /** Two fingers moved apart by this factor: what is seen grows with them. */
  pinch(apart: number): void {
    if (isHeld(this.view)) this.glass.zoomBy(apart);
    else this.zoomBy(1 / apart);
  }

  update(f: Frame): void {
    const { eye, look, wantEye, wantLook, camera, sim } = this, { land } = sim;
    const { glass } = this, close = isHeld(this.view);
    const c = Math.cos(this.pitch), s = Math.sin(this.pitch), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    if (close) {
      glass.update(f);
      this.yaw = glass.yaw;
      this.pitch = glass.pitch;
      wantEye.copy(glass.eye);
      wantLook.copy(wantEye).addScaledVector(this.way.copy(glass.dir), 10);
      this.jump = true; // it moves softly by itself
    } else if (this.view === 'basket') {
      wantEye.set(f.x + sx * BACK, f.y + HEAD_HEIGHT, f.z + sz * BACK);
      wantLook.set(wantEye.x - sx * c * 10, wantEye.y - s * 10, wantEye.z - sz * c * 10);
      this.jump = true;
    } else {
      wantLook.set(f.x, f.y + MIDDLE + this.lift(f, this.pitch), f.z); // raised together with the eye, so that it still looks the same way
      for (let r = this.away(); r > 6; r *= 0.85) { // closer while a landmark is in the way of the eye
        wantEye.set(f.x + sx * c * r, wantLook.y + s * r, f.z + sz * c * r);
        if (!sim.landmarks.inside(wantEye.x, wantEye.y, wantEye.z, 1)) break;
      }
    }
    wantEye.y = Math.max(wantEye.y, land.surface(wantEye.x, wantEye.z) + LOWEST);
    eye.x += f.dx; // move along with the balloon, then ease
    eye.z += f.dz;
    look.x += f.dx;
    look.z += f.dz;
    const k = this.jump ? 1 : 1 - Math.exp(-f.dt * 7);
    this.jump = false;
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    const near = this.view !== 'basket' && eye.y > land.surface(eye.x, eye.z) + 40 ? CLOSEST_HIGH : CLOSEST;
    const field = this.view === 'camera' ? screenField(glass.shown, camera.aspect) : close ? fieldAt(glass.shown) : FIELD;
    if (camera.near !== near || camera.fov !== field) {
      camera.fov = field;
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.position.set(eye.x - f.origin.x, eye.y, eye.z - f.origin.z);
    camera.lookAt(look.x - f.origin.x, look.y, look.z - f.origin.z);
  }
}
