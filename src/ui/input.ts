import type { CameraRig } from '../render/cameraRig';
import type { FlightInput } from '../sim/flight';

const FLY = ['Space', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight'];

/** Keyboard and mouse. The keys only heat, vent and look around: the wind does the steering. */
export class Input {
  readonly flight: FlightInput = { burn: false, vent: false, lever: 0 };
  private readonly held = new Set<string>();

  /** press: single key presses by key code. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly press: Record<string, () => void>, onFirstUse: () => void) {
    let used = false;
    addEventListener('keydown', (e) => {
      const el = document.activeElement;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return;
      if (!e.repeat) this.press[e.code]?.();
      if (!FLY.includes(e.code) || (e.code === 'Space' && el instanceof HTMLButtonElement)) return;
      e.preventDefault();
      this.held.add(e.code);
      this.refresh();
      if (!used) {
        used = true;
        onFirstUse();
      }
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      this.refresh();
    });
    addEventListener('blur', () => this.release());
  }

  attach(rig: CameraRig): void {
    const { canvas } = this;
    let last: [number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      last = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!last) return;
      rig.drag(e.clientX - last[0], e.clientY - last[1]);
      last = [e.clientX, e.clientY];
    });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => (last = null));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      rig.zoomBy(Math.exp(e.deltaY * 0.001));
    }, { passive: false });
  }

  /** Turns the view while an arrow key is held. */
  look(rig: CameraRig, dt: number): void {
    rig.yaw += ((this.held.has('ArrowLeft') ? 1 : 0) - (this.held.has('ArrowRight') ? 1 : 0)) * dt * 1.2;
  }

  release(): void {
    this.held.clear();
    this.refresh();
  }

  private refresh(): void {
    this.flight.burn = this.held.has('Space');
    this.flight.vent = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    this.flight.lever = (this.held.has('KeyW') ? 1 : 0) - (this.held.has('KeyS') ? 1 : 0);
  }
}
