import { CFG } from '../config';
import { clamp, mix, smooth, TAU } from './math';
import type { CellRandom } from './random';
import type { Spell } from './weather';

/** Rain far away, as seen from the balloon. */
export interface Shower {
  /** Compass angle of its middle: x = cos, z = sin. */
  angle: number;
  /** How wide it is and how high its cloud reaches, radians. */
  wide: number;
  high: number;
  /** How clearly it shows, 0 to 1. */
  power: number;
  /** For its looks, 0 to 1. */
  own: number;
}

export interface Flash {
  angle: number;
  /** 0 = none, 1 = the strongest in a storm. */
  power: number;
}

/** The strength of a flash so many seconds after it began. */
function shape(t: number, again: boolean): number {
  const { rise, fades, again: { after, power } } = CFG.lightning;
  const one = (s: number) => (s <= 0 ? 0 : smooth(0, rise, s) * (1 - smooth(rise, rise + fades, s)));
  return Math.max(one(t), again ? power * one(t - after) : 0);
}

/**
 * Rain and lightning far away, and when a rainbow stands. Weather has no place on the map, so all of these have only a direction.
 * They follow from the seed and the time alone, change nothing in flight and are never saved.
 * awayOf = the angle that the gust front of a storm blows to, so that lightning shows where the front comes from.
 */
export class Showers {
  constructor(private readonly random: CellRandom, private readonly awayOf: (storm: number) => number) {}

  /** The shower that may pass far off in a cloudy spell. */
  private passing({ index, id, start, end }: Spell, time: number): Shower | undefined {
    const { odds, seconds, wide, high, moves } = CFG.showers.passing, chance = (k: number) => this.random.cell(index, 1, k);
    if (id !== 'cloudy' || chance(0) >= odds) return;
    const t = (time - start - chance(1) * Math.max(0, end - start - seconds)) / seconds;
    if (t <= 0 || t >= 1) return;
    return { angle: chance(2) * TAU + (t - 0.5) * moves * (chance(3) < 0.5 ? -1 : 1), wide: mix(...wide, chance(4)), high: mix(...high, chance(5)), power: 0.8 * smooth(0, 0.2, t) * (1 - smooth(0.75, 1, t)), own: chance(6) };
  }

  /** All rain that is seen far away. bow = compass angle opposite the sun or moon, where rain that has passed goes, so that the rainbow stands before it. */
  at(spell: Spell | undefined, time: number, bow: number): Shower[] {
    const { coming, leaving } = CFG.showers, out: Shower[] = [];
    if (!spell) return out;
    const { index, id, start, end, before, next } = spell, since = time - start;
    if (id === 'cloudy') {
      const passing = this.passing(spell, time);
      if (passing) out.push(passing);
      if (next === 'rain') {
        const near = clamp(1 - (end - time) / coming.seconds, 0, 1);
        if (near) out.push({ angle: this.random.cell(index + 1, 0) * TAU, wide: mix(0.7, 1, near) * coming.wide, high: mix(...coming.high, near * near), power: smooth(0, 0.3, near), own: this.random.cell(index, 2) });
      }
      if (before?.id === 'rain' && since < leaving.seconds) {
        const gone = since / leaving.seconds;
        out.push({ angle: bow, wide: leaving.wide, high: mix(...leaving.high, gone), power: smooth(0, 0.08, gone) * (1 - smooth(0.7, 1, gone)), own: this.random.cell(index, 3) });
      }
    }
    // the rain has arrived and closes in on all sides
    if (id === 'rain' && before?.id === 'cloudy' && since < 6) out.push({ angle: this.random.cell(index, 0) * TAU, wide: coming.wide, high: coming.high[1], power: 1 - smooth(0, 6, since), own: this.random.cell(index - 1, 2) });
    return out;
  }

  /** How far the rain has given way to the sun: 0 most of the time, 1 while a rainbow can stand. Whether it does is up to sun, moon and snow. */
  clearing(spell: Spell | undefined, time: number): number {
    if (spell?.id !== 'cloudy' || spell.before?.id !== 'rain') return 0;
    const [begins, full, fading, over] = CFG.showers.bow, t = time - spell.start;
    return smooth(begins, full, t) * (1 - smooth(fading, over, t));
  }

  /** Whether the shadow on the mist has a white bow around it on this day. */
  fogbow(day: number): boolean {
    return this.random.cell(day, 4) < CFG.showers.fogbow;
  }

  /** The lightning of this moment. storm = whether one is overhead, also when the debug panel made it. */
  flash(spell: Spell | undefined, storm: boolean, time: number, out: Flash): Flash {
    const { slot, odds, around, far, thundery, shower } = CFG.lightning, n = Math.floor(time / slot), chance = (k: number) => this.random.cell(n, 5, k);
    out.power = 0;
    const t = time - n * slot - chance(0) * (slot - 2), spread = chance(1) - 0.5; // it ends within its slot
    if (t <= 0 || t > 2) return out;
    let power = 0, share = 0;
    if (storm) {
      out.angle = chance(1) * TAU;
      power = mix(0.6, 1, chance(2));
      share = odds.storm;
    } else if (spell?.id === 'rain') { // on its way, or going away on the other side
      const left = spell.next === 'storm' ? spell.end - time : Infinity, since = spell.before?.id === 'storm' ? time - spell.start : Infinity, coming = left < since;
      power = far * mix(1, 0.4, Math.min(left, since) / around) * mix(0.7, 1, chance(2));
      share = Math.min(left, since) < around ? odds.near : 0;
      if (share) out.angle = this.awayOf(coming ? spell.end : spell.before!.start) + (coming ? Math.PI : 0) + 0.8 * spread;
    } else if (spell?.id === 'cloudy' && this.random.cell(spell.index, 1, 7) < thundery) {
      const s = this.passing(spell, time);
      if (s) {
        out.angle = s.angle + s.wide * 0.5 * spread;
        power = shower * s.power;
        share = odds.shower;
      }
    }
    if (chance(3) < share) out.power = power * shape(t, chance(4) < CFG.lightning.again.odds);
    return out;
  }
}
