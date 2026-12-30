import { BELLS } from '../data/villages';
import { mix } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { dayAt, DAY_SECONDS, hourAt } from '../sim/time';
import { own } from '../sim/villageLife';
import { outOf } from '../sim/villagePlan';
import type { Village } from '../sim/villages';
import type { Called, Place } from './callers';

/** Seconds between two looks for villages. */
const LOOK = 2;
const { kinds, strikes, evening, pair, pitch, reach } = BELLS;

export interface Belfry extends Place { village: Village; kind: (typeof kinds)[number]; /** Times the pitch of its kind. */ pitch: number }

/** The bell of a village, if it has a tower. It is always the same one. */
export function belfry(village: Village): Belfry | null {
  const tower = village.plan.houses.find((h) => h.id === 'bellTower');
  if (!tower) return null;
  const [x, z] = outOf(tower, 0, 0);
  return { village, x: village.x + x, y: tower.y + BELLS.height, z: village.z + z, kind: kinds[Math.floor(own(village, 0, 60) * kinds.length)], pitch: mix(pitch[0], pitch[1], own(village, 0, 61)) };
}

/** What a bell begins to play in the last dt seconds before a time. */
export function rings({ village, kind }: Belfry, time: number, dt: number): Called['call'][] {
  const hour = hourAt(time), out: Called['call'][] = [], since = (h: number) => (((hour - h + 24) % 24) * DAY_SECONDS) / 24;
  for (const h of strikes) {
    const s = since(h), n = Math.floor(s / kind.every);
    if (n < ((h - 1) % 12) + 1 && s - n * kind.every < dt) out.push(kind.stroke);
  }
  if (since(evening) < dt) out.push(kind.ring);
  if (since(pair.hour) < dt && (dayAt(time) + Math.floor(own(village, 0, 62) * pair.days)) % pair.days === 0) out.push('bellPair');
  return out;
}

/** Rings the bells of the villages in earshot, by the clock of the world. Changes nothing in the simulation. */
export class Bells {
  private time = NaN;
  private looked = -Infinity;
  private near: Belfry[] = [];

  constructor(private readonly sim: Simulation) {}

  /** steady = the clock runs at its normal pace; otherwise the bells are silent. */
  update(steady: boolean, ear: Place): Called[] {
    const { time } = this.sim, dt = time - this.time;
    this.time = time;
    if (!steady || !(dt > 0)) return [];
    if (Math.abs(time - this.looked) > LOOK) {
      this.looked = time;
      this.near = this.sim.villages.around(ear.x, ear.z, reach).flatMap((v) => belfry(v) ?? []);
    }
    return this.near.flatMap((b) => rings(b, time, dt).map((call) => ({ call, from: () => b, pitch: b.pitch })));
  }
}
