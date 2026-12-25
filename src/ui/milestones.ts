import type { Simulation } from '../sim/simulation';
import type { Messages } from './messages';

const FIRST = [1, 5, 10, 25, 50], THEN_EVERY = 50;

/** The next distance worth a message, km. */
export const nextMilestone = (km: number) => FIRST.find((m) => m > km) ?? (Math.floor(km / THEN_EVERY) + 1) * THEN_EVERY;

/** Tells when the journey passes a milestone. Call every frame. */
export function milestones({ balloon }: Simulation, messages: Pick<Messages, 'flash' | 'flashing'>): () => void {
  let next = nextMilestone(balloon.distance / 1000);
  return () => {
    const km = balloon.distance / 1000;
    if (km < next || messages.flashing) return; // it waits for another notice to end
    messages.flash(`${next} km flown`, 5);
    next = nextMilestone(km);
  };
}
