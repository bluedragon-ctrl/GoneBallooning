import * as THREE from 'three';

/**
 * Soft sun shadows for the high setting: sharp where a shadow touches what casts it, softer the farther it falls.
 * three.js does not have them, so its shader is extended here. It is used with THREE.BasicShadowMap, the only kind
 * that lets a shader read how far away the things that cast shadows are; the other settings keep the shader of three.js.
 */

/** Metres of blur to each side per metre between a thing and its shadow. The real sun has 0.005; more looks better on simple shapes. */
const SPREAD = 0.025;
/** Most blur to each side, metres. */
const MOST = 2.5;
const LOOKS = 16, SAMPLES = 24;

const SOFT = `
#if NUM_SUN_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_BASIC )
  vec2 softDisc( int i, float turn ) {
    float a = float( i ) * 2.399963 + turn;
    return vec2( cos( a ), sin( a ) );
  }
  float softSunShadow( sampler2D map, float bias, mat4 toMap, vec4 place, int cascade ) {
    vec3 at = ( toMap * place ).xyz;
    at.z += bias;
    if ( at.z > 1. ) return 1.;
    vec2 texel = 1. / vec2( textureSize( map, 0 ) );
    // each zone has its own part of the map, side by side
    vec2 low = vec2( float( cascade ) / float( SUN_LIGHT_CASCADES ), 0. ) + 1.5 * texel, high = vec2( float( cascade + 1 ) / float( SUN_LIGHT_CASCADES ), 1. ) - 1.5 * texel;
    if ( any( lessThan( at.xy, low ) ) || any( greaterThan( at.xy, high ) ) ) return 1.;
    mat3 rows = transpose( mat3( toMap ) );
    vec3 perMetre = vec3( length( rows[0] ), length( rows[1] ), length( rows[2] ) );
    // the lit face itself tilts through the light; following it keeps a wide blur from finding the face as its own shadow
    vec3 n = vSunShadowWorldNormal * rows / perMetre;
    vec2 tilt = clamp( - n.xy / min( n.z, - .1 ), - 3., 3. );
    float turn = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    float sharp = 1.2 * texel.y / perMetre.y, sum = 0., found = 0.;
    for ( int i = 0; i < ${LOOKS}; i ++ ) { // most looks close by, where thin things are easily missed
      float t = ( float( i ) + .5 ) / ${LOOKS}., r = max( ${MOST.toFixed(2)}, sharp ) * t * t;
      vec2 o = softDisc( i, turn ) * r;
      float d = ( at.z - textureLod( map, clamp( at.xy + o * perMetre.xy, low, high ), 0. ).r ) / perMetre.z + dot( o, tilt );
      if ( d > 0. && r <= max( d * ${SPREAD}, sharp ) ) {
        sum += d;
        found += 1.;
      }
    }
    if ( found == 0. ) return 1.;
    float wide = clamp( sum / found * ${SPREAD}, sharp, max( ${MOST.toFixed(2)}, sharp ) ), lit = 0.;
    for ( int i = 0; i < ${SAMPLES}; i ++ ) {
      vec2 o = softDisc( i, turn ) * wide * sqrt( ( float( i ) + .5 ) / ${SAMPLES}. );
      lit += step( at.z + dot( o, tilt ) * perMetre.z, textureLod( map, clamp( at.xy + o * perMetre.xy, low, high ), 0. ).r );
    }
    return lit / ${SAMPLES}.;
  }
#endif
`;

/** Returns three.js' shadow shader with the soft shadows added. Throws when an update of three.js moved the places it needs. */
export function withSoftShadows(chunk: string): string {
  const start = /#if NUM_SUN_LIGHT_SHADOWS > 0\s+float getSunShadow\(/, call = /float cascadeShadow = getShadow\([\s\S]*?\n\s*\);/;
  if (!start.test(chunk) || !call.test(chunk)) throw new Error('The shadow shader of three.js has changed, see softShadows.ts');
  return chunk.replace(start, (found) => SOFT + found).replace(call, (found) => `
#if defined( SHADOWMAP_TYPE_BASIC )
  float cascadeShadow = mix( 1., softSunShadow( shadowMap, sunLightShadow.shadowBias, sunShadowMatrix[ cascadeOffset + i ], shadowWorldPosition, i ), sunLightShadow.shadowIntensity );
#else
  ${found}
#endif
`);
}

/** Must run before the first frame is drawn. */
export function installSoftShadows(): void {
  THREE.ShaderChunk.shadowmap_pars_fragment = withSoftShadows(THREE.ShaderChunk.shadowmap_pars_fragment);
}
