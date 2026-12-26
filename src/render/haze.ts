import * as THREE from 'three';
import { CFG } from '../config';
import { PEAK_GLOW } from '../data/light';
import type { WeatherState } from '../data/windAndWeather';
import { mod, smooth } from '../sim/math';
import { peakGlow } from '../sim/daylight';
import { SOUTH } from '../sim/sun';
import { groundMist, SPAN } from './groundMist';

/**
 * Haze that shines towards the sun, and mist that lies on low land. The fog shader of three.js is extended here,
 * so land, plants, water and everything else get both at once, without a pass over the whole picture.
 * In some biomes the mist lies on the ground instead of at water level, see groundMist.ts.
 */

/** What the shaders read. Plain objects, because three.js would give each material its own copy of its vectors and colours. */
const air = {
  /** Towards the sun, or at night the moon. */
  sun: { x: 0, y: 1, z: 0 },
  glow: { r: 0, g: 0, b: 0 },
  /** Colour of the mist, and last how dense it is where it lies, per metre. Plain numbers would be copied too. */
  mist: { x: 0, y: 0, z: 0, w: 0 },
  /** Towards the low sun, and the light it throws on the tops of the mountains. */
  peakSun: { x: 1, y: 0, z: 0 },
  peakGlow: { r: 0, g: 0, b: 0 },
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
    fog_pars_vertex: replaceOnce(fog_pars_vertex, 'varying float vFogDepth;', `varying float vFogDepth;
varying vec3 vFogWay;
varying vec2 vFogMist;
uniform vec4 hazeMist;
uniform sampler2D hazeGround;
uniform vec2 hazeOrigin;`),
    // from the camera, along the axes of the world
    fog_vertex: replaceOnce(fog_vertex, 'vFogDepth = - mvPosition.z;', `vFogDepth = - mvPosition.z;
vFogWay = mvPosition.xyz * mat3( viewMatrix );
vFogMist = hazeMist.w > 0. ? texture2D( hazeGround, ( cameraPosition.xz + vFogWay.xz + hazeOrigin ) / ${number(SPAN)} ).rg : vec2( 0., 1. );`),
    fog_pars_fragment: replaceOnce(fog_pars_fragment, 'varying float vFogDepth;', `varying float vFogDepth;
varying vec3 vFogWay;
varying vec2 vFogMist; // height where the mist lies here, and its strength
uniform vec2 hazeEye; // the same at the camera
uniform vec3 hazeSun, hazeGlow, hazePeakSun, hazePeakGlow;
uniform vec4 hazeMist;
${GLOW}
// All the mist between the camera and here. It gets thinner with height, so a look down from above passes little of it.
// The height where it lies is taken to change evenly along the way.
float mistOnTheWay() {
  float from = max( cameraPosition.y - hazeEye.x, 0. ) / ${number(CFG.mist.depth)}, to = max( cameraPosition.y + vFogWay.y - vFogMist.x, 0. ) / ${number(CFG.mist.depth)}, rise = to - from;
  float atEye = exp( - from ), here = exp( - to ), mean = abs( rise ) < .01 ? atEye : ( atEye - here ) / rise;
  float strength = ( hazeEye.y * atEye + vFogMist.y * here ) / max( atEye + here, 1e-6 ); // the thicker end counts more
  return mix( ${number(CFG.mist.most)}, ${number(CFG.mist.mostThick)}, smoothstep( ${number(CFG.mist.thick[0])}, ${number(CFG.mist.thick[1])}, strength ) ) * ( 1. - exp( - hazeMist.w * strength * length( vFogWay ) * mean ) );
}`),
    fog_fragment: replaceOnce(fog_fragment, 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `#ifdef LAMBERT
  if ( hazePeakGlow.r > 0. ) { // tops that the low sun still reaches
    vec3 face = normalize( cross( dFdx( vFogWay ), dFdy( vFogWay ) ) );
    gl_FragColor.rgb *= 1. + hazePeakGlow * ( .2 + .8 * smoothstep( -.1, .7, dot( face, hazePeakSun ) ) ) * smoothstep( ${number(PEAK_GLOW.heights[0])}, ${number(PEAK_GLOW.heights[1])}, cameraPosition.y + vFogWay.y );
  }
#endif
float mist = hazeMist.w > 0. ? mistOnTheWay() : 0.;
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
    if ('fogColor' in shader.uniforms) Object.assign(shader.uniforms, { hazeSun: { value: air.sun }, hazeGlow: { value: air.glow }, hazeMist: { value: air.mist }, hazePeakSun: { value: air.peakSun }, hazePeakGlow: { value: air.peakGlow }, hazeGround: { value: groundMist.map }, hazeOrigin: { value: groundMist.origin }, hazeEye: { value: groundMist.eye } });
  }
}

/** 0 = none, 1 = the thickest low mist. It gathers through the night, is gone before noon, and wind blows it away. */
export function mistAt(hour: number, wind: number): number {
  const { from, full, thinning, over, calm, windy } = CFG.mist, since = (h: number) => mod(h - from, 24), h = since(hour);
  return smooth(0, since(full), h) * (1 - smooth(since(thinning), since(over), h)) * (1 - smooth(calm, windy, wind));
}

/** It comes from the east in the morning and from the west in the evening. */
function setPeakGlow(hour: number, dark: number): void {
  const power = peakGlow(hour, dark), side = hour < 12 ? 1 : -1, [r, g, b] = PEAK_GLOW.color, l = Math.hypot(1, 0.25, SOUTH);
  Object.assign(air.peakSun, { x: side / l, y: 0.25 / l, z: SOUTH / l });
  Object.assign(air.peakGlow, { r: r * power, g: g * power, b: b * power });
}

/** mist = its colour. */
export function setHaze(sun: THREE.Vector3, glow: THREE.Color, mist: THREE.Color, hour: number, weather: WeatherState): void {
  const { x, y, z } = sun, { r, g, b } = glow;
  Object.assign(air.sun, { x, y, z });
  Object.assign(air.glow, { r, g, b });
  setPeakGlow(hour, weather.dark);
  Object.assign(air.mist, { x: mist.r, y: mist.g, z: mist.b, w: CFG.mist.density * mistAt(hour, weather.wind) });
}
