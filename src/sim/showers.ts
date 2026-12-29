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

/** One stroke of lightning. */
export interface Strike extends Flash {
  /** When it begins, in seconds since the world began. */
  at: number;
  /** How far away it is, metres: thunder takes its time and is softer from afar. */
  away: number;
  /** Whether a weaker second flash follows. */
  again: boolean;
  /** For its sound, 0 to 1. */
  own: number;
}

/** A flash with all that follows is over after so many seconds. */
const LASTS = 2;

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

  /**
   * The lightning of the present slot of time, which may be yet to come or over. It is the same all through its slot.
   * storm = whether one is overhead, also when the debug panel made it.
   */
  strike(spell: Spell | undefined, storm: boolean, time: number): Strike | undefined {
    const { slot, odds, around, far, thundery, shower, away } = CFG.lightning, n = Math.floor(time / slot), chance = (k: number) => this.random.cell(n, 5, k);
    const at = n * slot + chance(0) * (slot - LASTS), spread = chance(1) - 0.5, again = chance(4) < CFG.lightning.again.odds; // it ends within its slot
    if (spell && (at < spell.start || at + LASTS > spell.end)) return; // it would begin or end with a jump
    const found = (share: number, angle: number, power: number, away: number): Strike | undefined => (chance(3) < share ? { at, angle, power, away, again, own: chance(6) } : undefined);
    if (storm) return found(odds.storm, chance(1) * TAU, mix(0.6, 1, chance(2)), mix(away.storm[1], away.storm[0], chance(2)));
    if (spell?.id === 'rain') { // on its way, or going away on the other side
      const left = spell.next === 'storm' ? spell.end - at : Infinity, since = spell.before?.id === 'storm' ? at - spell.start : Infinity, coming = left < since, k = Math.min(left, since) / around;
      if (k >= 1) return;
      return found(odds.near, this.awayOf(coming ? spell.end : spell.before!.start) + (coming ? Math.PI : 0) + 0.8 * spread, far * mix(1, 0.4, k) * mix(0.7, 1, chance(2)), mix(...away.near, k));
    }
    if (spell?.id !== 'cloudy' || this.random.cell(spell.index, 1, 7) >= thundery) return;
    const s = this.passing(spell, at);
    return s && found(odds.shower, s.angle + s.wide * 0.5 * spread, shower * s.power, away.shower);
  }

  /** The light of lightning at this moment. */
  flash(spell: Spell | undefined, storm: boolean, time: number, out: Flash): Flash {
    const s = this.strike(spell, storm, time);
    out.power = s ? s.power * shape(time - s.at, s.again) : 0;
    if (s) out.angle = s.angle;
    return out;
  }
}
