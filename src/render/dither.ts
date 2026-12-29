import { DITHER } from '../data/light';

/**
 * Noise too fine to see, which hides the steps between two shades where a colour changes slowly: in haze, in mist and in soft light.
 * A plain object, because three.js would give each material its own copy of a number. x = the strength, 0 is off.
 */
export const dither = { x: 0, y: 0 };

export const setDither = (on: boolean): void => { dither.x = on ? DITHER : 0; };

/** For a fragment shader, which then calls dithered() on its colour last. Its material needs the uniform `ditherBy`. */
export const DITHERED = `uniform vec2 ditherBy;
vec3 dithered(vec3 c) { return c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * ditherBy.x; }
`;
