import { CFG } from '../config';
import { WET, WIND_EFFECTS } from '../data/windAndWeather';
import type { CameraRig, View } from '../render/cameraRig';
import { FELT, isWet, windEffects } from '../sim/effects';
import { levelLever } from '../sim/flight';
import { TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { layerAt } from '../sim/wind';
import { $ } from './dom';
import { heading, skyWords } from './words';

const VIEW_BUTTON: Record<View, string> = { balloon: 'View from basket', basket: 'Looking glass', glass: 'Back to balloon', camera: 'Put the camera away' };
/** With touch controls the camera is one of the views. */
const VIEW_BUTTON_TOUCH: typeof VIEW_BUTTON = { ...VIEW_BUTTON, glass: 'Camera', camera: 'Back to balloon' };
/** The burner knob turns this far, degrees, half of it to each side of straight up. */
const TURN = 270;

/** The letters of the compass stand this far from its middle, and their middle this far above their baseline. */
const LETTERS = 31, LETTER_RISE = 7;

/** Instruments on the left; on the right the wind at the balloon and by height. */
export class Hud {
  private readonly rows: { layer: number; row: HTMLElement; arrow: HTMLElement; speed: HTMLElement }[] = [];
  private readonly w = { x: 0, y: 0, z: 0 };
  private wait = 0;
  private viewButton = VIEW_BUTTON;

  constructor(private readonly sim: Simulation, private readonly rig: CameraRig) {
    for (let layer = CFG.wind.heights.length - 1; layer >= 0; layer--) {
      const d = document.createElement('div');
      d.className = 'row';
      d.innerHTML = `<span>${CFG.wind.heights[layer]} m</span><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-10 7 1H2.5V10h-5V1H-7Z" fill="currentColor"/></svg><b></b>`;
      $('rows').append(d);
      this.rows.push({ layer, row: d, arrow: d.children[1] as HTMLElement, speed: d.children[2] as HTMLElement });
    }
  }

  /** Drawn every frame, so the knob turns smoothly. The mark on its rim shows where it holds the present height. */
  private burner(): void {
    const { balloon: b } = this.sim, turn = (v: number) => `rotate(${((v - 0.5) * TURN).toFixed(1)})`, full = b.power === 1;
    $('knob').setAttribute('transform', turn(b.lever));
    $('fire').setAttribute('stroke-dasharray', `${(full ? 1 : b.lever).toFixed(3)} 2`);
    $('fire').classList.toggle('full', full);
    $('level').setAttribute('transform', turn(levelLever(b.y, this.sim.windHere.y, b.load)));
  }

  /** Turns with the view like the wind arrows: up is where the player looks. The letters stay upright. */
  private compass(): void {
    const { rig, sim: { balloon: b } } = this;
    [...$('points').children].forEach((letter, i) => {
      const a = rig.yaw + (i * TAU) / 4;
      letter.setAttribute('transform', `translate(${(Math.sin(a) * LETTERS).toFixed(1)} ${(LETTER_RISE - Math.cos(a) * LETTERS).toFixed(1)})`);
    });
    $('drift').style.display = Math.hypot(b.vx, b.vz) < 0.5 ? 'none' : '';
    $('drift').style.transform = this.arrow(b.vx, b.vz);
  }

  /** Turns an arrow that points up so that it shows this direction of the world, relative to the direction of view. */
  private arrow(x: number, z: number): string {
    const c = Math.cos(this.rig.yaw), s = Math.sin(this.rig.yaw);
    return `rotate(${Math.atan2(x * c - z * s, -x * s - z * c)}rad)`;
  }

  showWind(on: boolean): void {
    $('wind').hidden = !on;
  }

  /** With touch controls the first card is small, and place and weather stand below the winds. */
  arrange(touch: boolean): void {
    this.viewButton = touch ? VIEW_BUTTON_TOUCH : VIEW_BUTTON;
    $(touch ? 'wind' : 'info').append($('place'), $('sky'));
  }

  update(dt: number): void {
    this.burner();
    this.compass();
    $('glass').hidden = this.rig.view !== 'glass';
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.15;
    const { sim, rig, w } = this, { land, balloon: b } = sim, speed = Math.hypot(b.vx, b.vz), ground = land.surface(b.x, b.z);
    text('alt', Math.max(0, Math.round(b.y - ground)) + ' m');
    const names: string[] = windEffects(sim, b.x, b.z, b.y).map((e) => WIND_EFFECTS[e]);
    if (isWet(b)) names.push(WET);
    text('effect', names.map((n, i) => (i ? n.toLowerCase() : n)).join(', '));
    const { windHere } = sim, rise = windHere.y, blow = Math.hypot(windHere.x, windHere.z);
    text('now-speed', `${Math.round(blow * 3.6)} km/h`);
    text('now-heading', blow < 0.5 ? 'calm' : `to ${heading(windHere.x, windHere.z)}`);
    text('air', Math.abs(rise) < FELT ? 'Air level' : `Air ${rise > 0 ? 'rising' : 'sinking'} ${Math.abs(rise).toFixed(1)} m/s`);
    const still = b.anchored ? 'Anchored' : b.floating ? 'Floating' : b.landed ? (speed < 0.5 ? 'Landed' : 'Skidding') : b.branches > 0.6 ? 'In the branches' : '';
    text('climb', still || (Math.abs(b.vy) < 0.25 ? 'Level' : `${b.vy > 0 ? 'Climbing' : 'Sinking'} ${Math.abs(b.vy).toFixed(1)} m/s`));
    text('speed', speed < 0.5 ? 'Not moving' : `${Math.round(speed * 3.6)} km/h ${heading(b.vx, b.vz)}`);
    text('dist', (b.distance / 1000).toFixed(1) + ' km flown');
    text('place', land.nameAt(b.x, b.z));
    text('sky', skyWords(sim));
    const cam = $('cam'), next = this.viewButton[rig.view];
    if (cam.ariaLabel !== next) {
      cam.ariaLabel = next;
      cam.title = next + ' (C)';
    }
    $('now-arrow').style.transform = this.arrow(windHere.x, windHere.z);
    const under = layerAt(ground) - 0.5;
    for (const r of this.rows) {
      r.row.classList.toggle('under', r.layer < under);
      sim.windAt(b.x, b.z, Math.max(CFG.wind.heights[r.layer], ground), w);
      r.arrow.style.transform = this.arrow(w.x, w.z);
      r.speed.textContent = String(Math.round(Math.hypot(w.x, w.z) * 3.6));
    }
    $('me').style.top = `calc(var(--row) * ${(this.rows.length - 0.5 - layerAt(b.y)).toFixed(3)})`;
  }
}

function text(id: string, s: string): void {
  const el = $(id);
  if (el.textContent !== s) el.textContent = s;
}
