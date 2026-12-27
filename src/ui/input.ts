import { CFG } from '../config';
import type { CameraRig } from '../render/cameraRig';
import { clamp } from '../sim/math';
import type { FlightInput } from '../sim/flight';

const FLY = ['Space', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight'];

/** How to move the lever in the next step, -1 to 1, so that it comes to rest at the target. As fast as with the keys. */
export const towards = (target: number, lever: number): number => clamp((target - lever) / (CFG.flight.leverSpeed * CFG.step), -1, 1);

/** Keyboard, mouse and touch. The controls only heat, vent and look around: the wind does the steering. */
export class Input {
  readonly flight: FlightInput = { burn: false, vent: false, lever: 0 };
  private readonly held = new Set<string>();
  /** Where the slider wants the lever, until it is there. */
  private target: number | null = null;

  /** press: single key presses by key code. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly press: Record<string, () => void>) {
    addEventListener('keydown', (e) => {
      const el = document.activeElement;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return;
      if (!e.repeat) this.press[e.code]?.();
      if (!FLY.includes(e.code) || (e.code === 'Space' && el instanceof HTMLButtonElement)) return;
      e.preventDefault();
      this.held.add(e.code);
      this.refresh();
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      this.refresh();
    });
    addEventListener('blur', () => this.release());
  }

  attach(rig: CameraRig): void {
    const { canvas } = this;
    const down = new Map<number, [number, number]>(); // mouse or fingers on the view, and where
    const apart = () => {
      const [[ax, ay], [bx, by]] = down.values();
      return Math.max(20, Math.hypot(ax - bx, ay - by));
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      down.set(e.pointerId, [e.clientX, e.clientY]);
    });
    canvas.addEventListener('pointermove', (e) => {
      const last = down.get(e.pointerId), before = down.size > 1 ? apart() : 0;
      if (!last) return;
      down.set(e.pointerId, [e.clientX, e.clientY]);
      if (before) rig.pinch(apart() / before);
      else rig.drag(e.clientX - last[0], e.clientY - last[1]);
    });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => down.delete((e as PointerEvent).pointerId));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      rig.zoomBy(Math.exp(e.deltaY * 0.001));
    }, { passive: false });
  }

  /** Turns the view while an arrow key is held. */
  look(rig: CameraRig, dt: number): void {
    const way = (this.held.has('ArrowLeft') ? 1 : 0) - (this.held.has('ArrowRight') ? 1 : 0);
    if (way) rig.turn(way * dt * 1.2);
  }

  /** A button on the screen that works like a held key. */
  hold(button: HTMLElement, code: 'Space' | 'ShiftLeft'): void {
    button.addEventListener('pointerdown', (e) => {
      button.setPointerCapture(e.pointerId);
      this.held.add(code);
      this.refresh();
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(n, () => {
        this.held.delete(code);
        this.refresh();
      });
    }
  }

  /** Sends the lever to a place, 0 to 1. It moves there as gradually as with the keys. */
  aim(target: number): void {
    this.target = clamp(target, 0, 1);
  }

  /** Where the slider sent the lever, while it is still on its way. */
  get wanted(): number | null {
    return this.target;
  }

  /** Call before every step of the simulation with where the lever stands now. */
  follow(lever: number): void {
    if (this.target === null) return;
    const left = this.target - lever;
    this.flight.lever = Math.abs(left) < 1e-6 ? 0 : towards(this.target, lever);
    if (!this.flight.lever) this.target = null;
  }

  release(): void {
    this.target = null;
    this.held.clear();
    this.refresh();
  }

  private refresh(): void {
    this.flight.burn = this.held.has('Space');
    this.flight.vent = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    const lever = (this.held.has('KeyW') ? 1 : 0) - (this.held.has('KeyS') ? 1 : 0);
    if (lever) this.target = null; // the keys win over the slider
    this.flight.lever = lever;
  }
}
