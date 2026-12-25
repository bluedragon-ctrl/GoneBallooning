import * as THREE from 'three';
import { CFG } from '../config';
import type { WeatherState } from '../data/weather';
import { mod, smooth } from '../sim/math';

/**
 * Haze that shines towards the sun, and mist that lies on low land. The fog shader of three.js is extended here,
 * so land, plants, water and everything else get both at once, without a pass over the whole picture.
 */

/** What the shaders read. Plain objects, because three.js would give each material its own copy of its vectors and colours. */
const air = {
  /** Towards the sun, or at night the moon. */
  sun: { x: 0, y: 1, z: 0 },
  glow: { r: 0, g: 0, b: 0 },
  /** Colour of the mist, and last how dense it is at water level, per metre. Plain numbers would be copied too. */
  mist: { x: 0, y: 0, z: 0, w: 0 },
};

/** Light around the sun, the same in the sky and in the haze, so that far land melts into the sky behind it. */
export const GLOW = 'vec3 glowAround(vec3 to, vec3 sun, vec3 glow) { float d = max(dot(to, sun), 0.); return glow * (pow(d, 5.) * .35 + pow(d, 40.) * .4); }';

const number = (n: number) => n.toFixed(4);

const replaceOnce = (chunk: string, from: string, to: string) => {
  if (chunk.split(from).length !== 2) throw new Error('The fog shader of three.js has changed, see haze.ts');
  return chunk.replace(from, () => to);
};

/** Returns the fog shaders of three.js with glow and mist added. Throws when an update of three.js moved the places they need. */
export function withHaze({ fog_pars_vertex, fog_vertex, fog_pars_fragment, fog_fragment }: Record<'fog_pars_vertex' | 'fog_vertex' | 'fog_pars_fragment' | 'fog_fragment', string>) {
  return {
    fog_pars_vertex: replaceOnce(fog_pars_vertex, 'varying float vFogDepth;', 'varying float vFogDepth;\nvarying vec3 vFogWay;'),
    // from the camera, along the axes of the world
    fog_vertex: replaceOnce(fog_vertex, 'vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\nvFogWay = mvPosition.xyz * mat3( viewMatrix );'),
    fog_pars_fragment: replaceOnce(fog_pars_fragment, 'varying float vFogDepth;', `varying float vFogDepth;
varying vec3 vFogWay;
uniform vec3 hazeSun, hazeGlow;
uniform vec4 hazeMist;
${GLOW}
// All the mist between the camera and here. It gets thinner with height, so a look down from above passes little of it.
float mistOnTheWay() {
  float from = max( cameraPosition.y, 0. ) / ${number(CFG.mist.depth)}, to = max( cameraPosition.y + vFogWay.y, 0. ) / ${number(CFG.mist.depth)}, rise = to - from;
  float mean = abs( rise ) < .01 ? exp( - from ) : ( exp( - from ) - exp( - to ) ) / rise;
  return ${number(CFG.mist.most)} * ( 1. - exp( - hazeMist.w * length( vFogWay ) * mean ) );
}`),
    fog_fragment: replaceOnce(fog_fragment, 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `float mist = hazeMist.w > 0. ? mistOnTheWay() : 0.;
#ifdef LIGHT_IN_AIR
  gl_FragColor.rgb *= ( 1. - mist ) * ( 1. - fogFactor ); // light is added to the picture, so haze can only take from it
#else
  vec3 haze = glowAround( normalize( vFogWay ), hazeSun, hazeGlow );
  gl_FragColor.rgb = mix( mix( gl_FragColor.rgb, hazeMist.rgb + haze, mist ), fogColor + haze, fogFactor );
#endif`),
  };
}

/** Must run before the first frame is drawn. */
export function installHaze(): void {
  Object.assign(THREE.ShaderChunk, withHaze(THREE.ShaderChunk));
  for (const shader of Object.values(THREE.ShaderLib)) {
    if ('fogColor' in shader.uniforms) Object.assign(shader.uniforms, { hazeSun: { value: air.sun }, hazeGlow: { value: air.glow }, hazeMist: { value: air.mist } });
  }
}

/** 0 = none, 1 = the thickest low mist. It gathers through the night, is gone before noon, and wind blows it away. */
export function mistAt(hour: number, wind: number): number {
  const { from, full, thinning, over, calm, windy } = CFG.mist, since = (h: number) => mod(h - from, 24), h = since(hour);
  return smooth(0, since(full), h) * (1 - smooth(since(thinning), since(over), h)) * (1 - smooth(calm, windy, wind));
}

/** mist = its colour. */
export function setHaze(sun: THREE.Vector3, glow: THREE.Color, mist: THREE.Color, hour: number, weather: WeatherState): void {
  const { x, y, z } = sun, { r, g, b } = glow;
  Object.assign(air.sun, { x, y, z });
  Object.assign(air.glow, { r, g, b });
  Object.assign(air.mist, { x: mist.r, y: mist.g, z: mist.b, w: CFG.mist.density * mistAt(hour, weather.wind) });
}
