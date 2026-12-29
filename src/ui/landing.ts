import { CFG } from '../config';
import { LANDING, SKIP_TO } from '../data/landing';
import { repairSeconds } from '../sim/damage';
import { smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { DAY_SECONDS, dayAt, nextTimeAt } from '../sim/time';
import { $ } from './dom';
import type { RecordBook } from './recordBook';
import { surroundings } from './surroundings';
import { skyWords } from './words';

const HOUR = DAY_SECONDS / 24;

/** Moves the clock to a later hour within a few real seconds, slowly at first and at the end. */
export class Skip {
  private from = 0;
  private to = 0;
  private spent = 0;
  private long = 0;
  /** The time goes into repairs. Stays as it was once the skip has ended. */
  mending = false;

  get on(): boolean {
    return this.long > 0;
  }

  /** at once: for players who asked their system for less motion. */
  start(from: number, to: number, atOnce = false, mending = false): void {
    const { least, perHour } = LANDING.skip;
    Object.assign(this, { from, to, mending, spent: 0, long: atOnce ? CFG.step : least + (perHour * (to - from)) / HOUR });
  }

  stop(): void {
    this.long = 0;
  }

  /** The time of the world after one more step of the game. */
  next(): number {
    this.spent += CFG.step;
    const { from, to, spent, long } = this;
    if (spent < long - 1e-6) return from + (to - from) * smooth(0, 1, spent / long);
    this.stop();
    return to;
  }
}

/** Hours in words, for the repair button. */
export function lengthOf(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 12)) * 5} minutes`.replace('60 minutes', '1 hour');
  const h = Math.round(hours * 2) / 2;
  return h === 1 ? '1 hour' : `${h} hours`;
}

/** Opens when the anchor drops and closes when it comes up. While the balloon stands on the ground, a button opens it too. It tells what is around and lets the player skip time. */
export class LandingScreen {
  readonly skip = new Skip();
  private open = false;
  private anchored: boolean;
  private still = false;
  private wait = 0;

  constructor(private readonly sim: Simulation, private readonly records: Pick<RecordBook, 'news'>, calm: boolean) {
    this.anchored = sim.balloon.anchored; // a journey that goes on at anchor starts with a free view
    for (const { name, hour } of SKIP_TO) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.onclick = () => {
        this.skip.start(sim.time, nextTimeAt(sim.time, hour), calm);
        button.blur();
      };
      $('skips').append(button);
    }
    $('repair').onclick = () => {
      this.skip.start(sim.time, sim.time + repairSeconds(sim.balloon), calm, true);
      this.wait = 0;
      $('repair').blur();
    };
    $('take-off').onclick = () => {
      if (sim.balloon.anchored) sim.toggleAnchor();
      this.close();
    };
    $('landing-close').onclick = () => this.close();
    $('landing-button').onclick = () => {
      this.toggle();
      $('landing-button').blur();
    };
  }

  /** Only on the ground, and only once the balloon stands still. */
  toggle(): void {
    if (this.open) this.close();
    else this.open = this.still;
    this.show();
  }

  private close(): void {
    this.skip.stop();
    this.open = false;
    this.show();
  }

  private show(): void {
    this.wait = 0;
    $('landing').hidden = !this.open;
    $('landing-button').hidden = !this.still;
    $('landing-button').ariaPressed = String(this.open);
  }

  /** Call every frame. */
  update(dt: number): void {
    const { sim, still } = this, { balloon: b } = sim;
    this.still = b.anchored || (b.landed && Math.hypot(b.vx, b.vz) < 0.3);
    if (b.anchored !== this.anchored) {
      this.anchored = b.anchored;
      if (b.anchored) this.open = true;
      else this.close();
      this.show();
    } else if (this.open && (!b.landed || b.power === 1)) this.close();
    else if (still !== this.still) this.show();
    if (!this.open || (this.wait -= dt) > 0) return;
    this.wait = this.skip.on ? 0.15 : 1;
    this.write();
  }

  private write(): void {
    const { sim, skip } = this, { x, z } = sim.balloon, height = Math.round(sim.land.surface(x, z));
    $('landing-place').textContent = sim.land.nameAt(x, z);
    $('landing-sky').textContent = `Day ${dayAt(sim.time) + 1}, ${skyWords(sim)}, height ${height} m`;
    [...$('skips').children].forEach((button, i) => {
      const left = (nextTimeAt(sim.time, SKIP_TO[i].hour) - sim.time) / HOUR;
      (button as HTMLButtonElement).disabled = skip.on || left < LANDING.same || left > 24 - LANDING.same;
    });
    const repair = $<HTMLButtonElement>('repair'), work = repairSeconds(sim.balloon) / HOUR, mending = skip.on && skip.mending;
    repair.hidden = !mending && work < LANDING.leastRepair;
    repair.disabled = skip.on;
    repair.textContent = mending ? 'Repairing the balloon' : `Repair balloon, ${lengthOf(work)}`;
    const news = this.records.news().join('\n');
    $('landing-news').hidden = !news;
    $('landing-news').textContent = news;
    if (skip.on) return; // the animals are changing
    const sights = surroundings(sim).map(({ what, where }) => {
      const line = document.createElement('li'), name = document.createElement('span');
      name.textContent = what;
      line.append(name);
      if (where) line.append(Object.assign(document.createElement('span'), { textContent: where }));
      else line.className = 'hint';
      return line;
    });
    $('sights').replaceChildren(...(sights.length ? sights : [Object.assign(document.createElement('li'), { className: 'hint', textContent: 'Nothing but open land' })]));
  }
}
