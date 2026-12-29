import { levelLever } from '../sim/flight';
import { clamp } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { $ } from './dom';
import type { Input } from './input';

/** Whether the page shows touch controls: from the start on phones and tablets, elsewhere what was last used on the screen, finger or mouse. */
export class TouchLayout {
  on = matchMedia('(pointer:coarse)').matches;
  private changed: (on: boolean) => void = () => {};

  constructor() {
    this.apply();
    addEventListener('pointerdown', (e) => this.set(e.pointerType !== 'mouse'), true);
    // a long press must not open a menu, and two fingers on a panel must not zoom the page (iPhones)
    addEventListener('contextmenu', (e) => {
      if (this.on && !(e.target instanceof HTMLInputElement)) e.preventDefault();
    });
    addEventListener('gesturestart', (e) => e.preventDefault());
  }

  /** Called now and at every change. */
  onChange(changed: (on: boolean) => void): void {
    this.changed = changed;
    changed(this.on);
  }

  private set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.apply();
    this.changed(on);
  }

  private apply(): void {
    document.documentElement.classList.toggle('touch', this.on);
  }
}

/** Height of the slider's thumb, px, as in style.css. */
const THUMB = 32;

/** The burner slider, for finger and mouse, and with touch controls the button to let out heat and the anchor. They do what the keys do. */
export class FlightControls {
  /** Where finger or mouse holds the thumb, 0 to 1. */
  private finger: number | null = null;
  private readonly awake = new Awake();

  constructor(private readonly sim: Simulation, private readonly input: Input, private readonly layout: TouchLayout, anchor: () => void) {
    input.hold($('vent'), 'ShiftLeft');
    $('anchor').onclick = anchor;
    this.slider($('lever'));
  }

  private slider(lever: HTMLElement): void {
    let id = -1, grip = 0;
    const at = (e: PointerEvent) => {
      const { bottom, height } = lever.getBoundingClientRect();
      return (bottom - THUMB / 2 - e.clientY) / (height - THUMB);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      this.finger = clamp(at(e) - grip, 0, 1);
      this.input.aim(this.finger);
    };
    lever.addEventListener('pointerdown', (e) => {
      if (id >= 0 || e.button) return;
      id = e.pointerId;
      lever.setPointerCapture(id);
      const off = at(e) - this.sim.balloon.lever;
      grip = Math.abs(off) * (lever.clientHeight - THUMB) < THUMB * 0.75 ? off : 0; // a thumb that is grabbed does not jump
      move(e);
    });
    lever.addEventListener('pointermove', move);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      lever.addEventListener(n, (e) => {
        if (e.pointerId !== id) return;
        id = -1;
        this.finger = null;
      });
    }
  }

  /** Call every frame. */
  update(): void {
    const { sim: { balloon: b, windHere }, layout } = this;
    this.awake.want(layout.on && !b.landed && !b.anchored);
    const full = b.power === 1, place = (v: number) => `calc(var(--way) * ${v.toFixed(4)})`, middle = (v: number) => `calc(var(--way) * ${v.toFixed(4)} + ${THUMB / 2}px)`;
    $('lever-thumb').style.bottom = place(this.finger ?? this.input.wanted ?? b.lever);
    $('lever-fire').style.height = full ? '100%' : middle(b.lever);
    $('lever-fire').classList.toggle('full', full);
    $('lever-level').style.bottom = middle(levelLever(b.y, windHere.y, b.load));
    $('lever').ariaValueNow = String(Math.round(b.lever * 100));
    if (!layout.on) return;
    const anchor = $('anchor');
    anchor.hidden = !b.landed && !b.anchored;
    anchor.ariaPressed = String(b.anchored);
    anchor.ariaLabel = b.anchored ? 'Raise the anchor' : 'Drop the anchor';
  }
}

/** Keeps the screen of a phone from going dark. Browsers end this whenever the page is hidden, and may refuse it. */
class Awake {
  private wanted = false;
  private lock: WakeLockSentinel | null = null;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.wanted) void this.ask();
    });
  }

  want(on: boolean): void {
    if (on === this.wanted) return;
    this.wanted = on;
    if (on) void this.ask();
    else void this.lock?.release().catch(() => {});
  }

  private async ask(): Promise<void> {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!this.wanted) return void (await lock.release());
      this.lock = lock;
    } catch {
      // the screen then goes dark as usual
    }
  }
}
