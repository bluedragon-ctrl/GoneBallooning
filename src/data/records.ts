/** The records: what counts, and from where on they are told. Kept by src/sim/trip.ts and src/sim/records.ts, shown by src/ui/recordBook.ts. */
export const RECORDS = {
  /** A flight begins once the balloon has been off the ground and the water for so many seconds. */
  takeOff: 3,
  /** It ends when the balloon has stood on the ground for so long, slower than still (m/s), or as soon as the anchor holds. */
  rest: 3,
  still: 0.3,
  /** Or when it has floated on water for so long. There it always drifts a little. */
  afloat: 10,
  /** Shorter ones are no records yet: metres, and seconds of flight. */
  least: { metres: 100, seconds: 60 },
  /** The landing screen tells a new record only from here on: seconds of flight, metres on a wind river, metres of height. */
  tell: { flight: 300, ride: 1000, height: 30 },
} as const;
