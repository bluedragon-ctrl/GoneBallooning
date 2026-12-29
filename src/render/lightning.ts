import { LIGHTNING } from '../data/light';
import { mix } from '../sim/math';
import type { Flash } from '../sim/showers';
import type { Simulation } from '../sim/simulation';
import { SteadyClock } from '../sim/time';

/** The lightning that is drawn. Flashes can harm some people, so there is one setting for all of it. Its thunder is in src/sound/. */
export class Lightning {
  on = true;
  /** As it is drawn now, by day weaker. */
  readonly now: Flash = { angle: 0, power: 0 };
  private readonly clock = new SteadyClock();

  constructor(private readonly sim: Simulation) {}

  update(dt: number, daylight: number): Flash {
    const { sim, now } = this, steady = this.clock.update(sim.time, dt);
    now.power = 0;
    if (this.on && steady) sim.showers.flash(sim.spell, sim.weatherId === 'storm', sim.time, now).power *= mix(1, LIGHTNING.day, daylight);
    return now;
  }
}
