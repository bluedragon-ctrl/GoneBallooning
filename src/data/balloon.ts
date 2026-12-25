import { SCALE } from './scale';

/** Size of the balloon, for drawing and for touching things. Heights count from the bottom of the basket, in metres. */
export const BASKET = { radius: 0.85, top: 1.3 } as const;

/** The envelope as the balloon's surroundings feel it: it begins at low, is widest at middle and ends at crown. */
export const ENVELOPE = { low: 2.9, middle: 10, wide: 4.5, crown: SCALE.balloon } as const;

/** Outline of the envelope as it is drawn: radius, and height above ENVELOPE.low. A test keeps it close to the one above. */
export const PROFILE = [[0.75, 0], [1.6, 1.2], [3, 3.1], [4.15, 5.3], [4.5, 7.2], [4.05, 9.1], [2.7, 10.6], [1.1, 11.35], [0, 11.5]] as const;
