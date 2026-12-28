import { RECORDS } from '../data/records';
import { addRecords, noRecords, type Records } from '../sim/records';
import type { SaveData } from '../sim/save';
import { landOf, type Simulation } from '../sim/simulation';
import { findStart } from '../sim/start';
import type { SaveStore } from './saves';

/** Numbers and their units stay on one line. */
const km = (metres: number) => `${(metres / 1000).toFixed(1)}\u00a0km`;
export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60), hours = Math.floor(minutes / 60);
  return hours ? `${hours}\u00a0h ${minutes % 60}\u00a0min` : `${minutes}\u00a0min`;
}

export interface RecordLine { what: string; best: string; about: string }

/** The page of the journal. Only what there is: nothing hints at what is missing. */
export function recordLines({ flown, farthest, flight, ride, speed, height, landing }: Records): RecordLine[] {
  const { least } = RECORDS, out: RecordLine[] = [], worlds = [...flown.values()].filter((m) => m >= least.metres), all = worlds.reduce((sum, m) => sum + m, 0);
  if (all) out.push({ what: 'Distance flown', best: km(all), about: worlds.length > 1 ? `in ${worlds.length} worlds` : 'in one world' });
  if (farthest && farthest.metres >= least.metres) out.push({ what: 'Farthest from the start', best: km(farthest.metres), about: `world ${farthest.seed}` });
  if (flight && flight.seconds >= least.seconds) out.push({ what: 'Longest flight', best: duration(flight.seconds), about: `${km(flight.metres)}, world ${flight.seed}` });
  if (ride && ride.metres >= least.metres) out.push({ what: 'Longest ride on a wind river', best: km(ride.metres), about: `world ${ride.seed}` });
  if (speed) out.push({ what: 'Top speed', best: `${Math.round(speed.speed * 3.6)}\u00a0km/h`, about: `world ${speed.seed}` });
  if (height) out.push({ what: 'Greatest height', best: `${Math.round(height.height)}\u00a0m`, about: `above water level, world ${height.seed}` });
  if (landing) out.push({ what: 'Highest landing', best: `${Math.round(landing.height)}\u00a0m`, about: `${landing.place}, world ${landing.seed}` });
  return out;
}

/** Keeps the records of all worlds up to date. Nothing is said during the flight (decided by the user): the journal shows them, and the landing screen tells new ones. */
export class RecordBook {
  readonly best: Records = noRecords();
  private anchored: boolean;
  /** Height of the landing that is the new highest one, while the anchor holds. */
  private high = 0;

  constructor(private readonly sim: Simulation, private readonly store: SaveStore) {
    this.anchored = sim.balloon.anchored;
    addRecords(this.best, store.records());
  }

  /** Counts journeys from before there were records: all they flew, and how far from the start each balloon is now. In pieces, because finding a start takes a moment. */
  *older(): Generator<void> {
    this.update();
    const { best, sim } = this, others = this.store.list().map((j) => j.save).filter((s) => s.seed !== sim.seed && !best.flown.has(s.seed));
    for (const save of others.sort((a, b) => b.balloon.distance - a.balloon.distance)) {
      const { seed, balloon: { distance } } = save;
      best.flown.set(seed, distance);
      if (distance <= (best.farthest?.metres ?? 0)) continue; // it cannot be farther away than it flew
      this.reached(save, findStart(landOf(seed)));
      yield;
    }
    this.keep();
  }

  /** Call every frame. */
  update(): void {
    const { sim, best } = this, { trip, balloon: b, seed } = sim;
    if (b.hovering) return; // the journey has not begun
    if (trip.flying && trip.oldFlight < 0) {
      trip.oldFlight = best.flight?.seconds ?? 0;
      trip.oldRide = best.ride?.metres ?? 0;
    }
    if (b.distance > (best.flown.get(seed) ?? 0)) best.flown.set(seed, b.distance);
    this.reached(sim, sim.start);
    if (trip.seconds > (best.flight?.seconds ?? 0)) best.flight = { seconds: trip.seconds, metres: trip.metres, seed };
    if (trip.bestRide > (best.ride?.metres ?? 0)) best.ride = { metres: trip.bestRide, seed };
    if (trip.flying) { // not in the first moments, so that the debug panel can set the balloon down anywhere
      const speed = Math.hypot(b.vx, b.vz);
      if (speed > (best.speed?.speed ?? 0)) best.speed = { speed, seed };
      if (b.y > (best.height?.height ?? 0)) best.height = { height: b.y, seed };
    }
    if (b.anchored !== this.anchored) {
      this.anchored = b.anchored;
      this.high = 0;
      if (b.anchored) this.land();
    }
  }

  /** What the last flight and this landing did better than all before. Not told of a first one, nor of small ones. */
  news(): string[] {
    const { tell } = RECORDS, { trip } = this.sim, out: string[] = [];
    if (!trip.flying && trip.oldFlight > 0 && trip.seconds > trip.oldFlight && trip.seconds >= tell.flight) out.push(`Your longest flight so far: ${duration(trip.seconds)}`);
    if (!trip.flying && trip.oldRide > 0 && trip.bestRide > trip.oldRide && trip.bestRide >= tell.ride) out.push(`Your longest ride on a wind river so far: ${km(trip.bestRide)}`);
    if (this.high >= tell.height) out.push(`Your highest landing so far: ${Math.round(this.high)}\u00a0m`);
    return out;
  }

  /** Records from a file. */
  add(more: Records): void {
    addRecords(this.best, more);
    this.keep();
  }

  keep(): void {
    this.store.keepRecords(this.best);
  }

  private land(): void {
    const { sim: { land, balloon: { x, z }, seed }, best } = this, height = land.surface(x, z), old = best.landing;
    if (height <= (old?.height ?? 0)) return;
    if (old) this.high = height;
    best.landing = { height, place: land.nameAt(x, z), seed };
  }

  private reached({ seed, trip, balloon: { x, z, distance } }: Pick<SaveData, 'seed' | 'trip'> & { balloon: { x: number; z: number; distance: number } }, start: { x: number; z: number }): void {
    const metres = Math.hypot(x - start.x, z - start.z);
    // farther than it flew: the debug panel moved it before that was noted, or the world begins elsewhere now
    if (!trip.moved && metres <= distance + 1 && metres > (this.best.farthest?.metres ?? 0)) this.best.farthest = { metres, seed };
  }
}
