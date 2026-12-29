import { LIGHTNING } from '../data/light';
import { mix } from '../sim/math';
import type { Flash } from '../sim/showers';
import type { Simulation } from '../sim/simulation';

/** While the clock runs faster than this many times real time, there is no lightning: flashes would follow each other much too fast. */
const HURRY = 2.5;

/** The lightning that is drawn. Flashes can harm some people, so there is one setting for all of it. */
export class Lightning {
  on = true;
  /** As it is drawn now, by day weaker. */
  readonly now: Flash = { angle: 0, power: 0 };
  private last = NaN;
  /** Seconds since the clock last ran fast. */
  private steady = 0;

  constructor(private readonly sim: Simulation) {}

  update(dt: number, daylight: number): Flash {
    const { sim, now } = this, passed = sim.time - this.last;
    this.last = sim.time;
    this.steady = passed >= 0 && passed <= HURRY * Math.max(dt, 1 / 60) + 1 / 30 ? this.steady + dt : 0;
    now.power = 0;
    if (!this.on || this.steady < 2) return now; // also so that none is met halfway
    sim.showers.flash(sim.spell, sim.weatherId === 'storm', sim.time, now).power *= mix(1, LIGHTNING.day, daylight);
    return now;
  }
}
