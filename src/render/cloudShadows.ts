import * as THREE from 'three';
import { CLOUD_SHADOW } from '../data/light';
import { smooth } from '../sim/math';
import type { Vec2 } from '../sim/wind';
import type { Frame } from './frame';
import { SharedTexture } from './sharedTexture';

/**
 * Shadows of the clouds that are drawn, crossing the land with the wind up there. They are painted into a map as seen from the
 * sun, and the shader of the sunlight reads it. So land, water, plants and all else get them, at any distance and at the cost of one look.
 * A place is found on the map by sliding it along the sunlight down to height 0, and so is each cloud.
 */

/** The map has CELLS by CELLS points. Its points are about as wide as the edges of the shadows are soft. */
const CELLS = 256;
/** Seen farther to each side than the land, metres, because places high above the water lie elsewhere on the map. */
const MARGIN = 300;

/** One ball of a cloud: its radius, and its place along the cloud and across it. */
export interface Ball { r: number; along: number; across: number }

const map = new SharedTexture(new Uint8Array(CELLS * CELLS), CELLS, CELLS, THREE.RedFormat, THREE.UnsignedByteType);
map.magFilter = map.minFilter = THREE.LinearFilter;

/** What the shader reads. Plain objects, because three.js would give each material its own copy of anything else. */
const uniforms = {
  cloudShadowMap: { value: map },
  /** Corner of the map as drawn, one over its width, and how much of the sunlight a shadow takes. */
  cloudShadowAt: { value: { x: 0, y: 0, z: 1, w: 0 } },
  /** How far a shadow moves along the ground for each metre of height. */
  cloudShadowSlant: { value: { x: 0, y: 0 } },
};

const number = (n: number) => n.toFixed(1);
const PARS = `
#if defined( USE_FOG ) && ! defined( NO_CLOUD_SHADOW )
uniform sampler2D cloudShadowMap;
uniform vec4 cloudShadowAt;
uniform vec2 cloudShadowSlant;
float underClouds() {
  if ( cloudShadowAt.w <= 0. ) return 1.;
  vec3 place = cameraPosition + vFogWay;
  vec2 at = ( place.xz + cloudShadowSlant * place.y - cloudShadowAt.xy ) * cloudShadowAt.z;
  return 1. - cloudShadowAt.w * texture2D( cloudShadowMap, at ).r * ( 1. - smoothstep( ${number(CLOUD_SHADOW.above[0])}, ${number(CLOUD_SHADOW.above[1])}, place.y ) );
}
#endif
`;
const LIGHT = 'getSunLightInfo( sunLight, directLight );';

/** Returns the two shader parts with the shadows of clouds added; the fog has to be extended by haze.ts before. Throws when an update of three.js moved the places they need. */
export function withCloudShadows(fog: string, lights: string): [fog: string, lights: string] {
  if (!fog.includes('varying vec3 vFogWay;') || lights.split(LIGHT).length !== 2) throw new Error('The light shader of three.js has changed, see cloudShadows.ts');
  return [fog + PARS, lights.replace(LIGHT, `${LIGHT}
#if defined( USE_FOG ) && ! defined( NO_CLOUD_SHADOW )
directLight.color *= underClouds();
#endif`)];
}

/** Must run before the first frame is drawn, after installHaze(). */
export function installCloudShadows(): void {
  const { ShaderChunk: chunk } = THREE;
  [chunk.fog_pars_fragment, chunk.lights_fragment_begin] = withCloudShadows(chunk.fog_pars_fragment, chunk.lights_fragment_begin);
  for (const shader of Object.values(THREE.ShaderLib)) if ('fogColor' in shader.uniforms) Object.assign(shader.uniforms, uniforms);
}

/** Paints the map. Call start() each frame; if it says so, add() every cloud, then finish(). */
export class CloudShadows {
  private readonly dark = map.image.data as Uint8Array;
  /** Corner of the map in the world, and the size of a point. */
  private readonly corner: Vec2 = { x: 0, z: 0 };
  private cell = 1;
  private frames = 0;
  private readonly slant = uniforms.cloudShadowSlant.value;

  /** sun = towards the light that falls on the land. Clouds move far less than a point of the map per frame, so only some frames paint. */
  start(f: Frame, sun: { x: number; y: number; z: number }): boolean {
    const { corner, slant } = this, at = uniforms.cloudShadowAt.value, { takes, low, every } = CLOUD_SHADOW, power = takes * smooth(low[0], low[1], sun.y);
    const paint = power > 0 && (at.w === 0 || this.frames++ % every === 0 || Math.hypot(f.dx, f.dz) > MARGIN / 4 || f.gameDt > 0.2);
    at.w = power;
    if (paint) {
      const span = 2 * (f.reach + MARGIN);
      this.cell = span / CELLS;
      // whole steps, or edges would shimmer as the balloon moves
      corner.x = Math.round((f.x - span / 2) / this.cell) * this.cell;
      corner.z = Math.round((f.z - span / 2) / this.cell) * this.cell;
      at.z = 1 / span;
      slant.x = -sun.x / sun.y;
      slant.y = -sun.z / sun.y;
      this.dark.fill(0);
    }
    at.x = corner.x - f.origin.x;
    at.y = corner.z - f.origin.z;
    return paint;
  }

  /** A cloud of this size, 1 = as it is modelled, at a place in the world. It lies along the wind, or any other way, given 1 long. */
  add(x: number, y: number, z: number, size: number, along: Vec2, balls: readonly Ball[]): void {
    const { corner, cell, slant, dark } = this, { soft, wider } = CLOUD_SHADOW, wide = size * wider;
    const u = (x + slant.x * y - corner.x) / cell - 0.5, v = (z + slant.y * y - corner.z) / cell - 0.5;
    for (const b of balls) {
      const r = b.r * wide, a = b.along * wide, c = b.across * wide, reach = (r + soft) / cell, inner = Math.max(0, r - soft) / cell;
      const mu = u + (a * along.x - c * along.z) / cell, mv = v + (a * along.z + c * along.x) / cell;
      // the outermost points stay lit, because the light beyond the map is as there
      const i1 = Math.min(CELLS - 2, Math.floor(mu + reach)), j1 = Math.min(CELLS - 2, Math.floor(mv + reach)), full = 255 * Math.min(1, size);
      const most = reach * reach, edge = 1 / (most - inner * inner), i0 = Math.max(1, Math.ceil(mu - reach));
      for (let j = Math.max(1, Math.ceil(mv - reach)); j <= j1; j++) for (let i = i0, left = most - (j - mv) ** 2; i <= i1; i++) {
        const t = (left - (i - mu) * (i - mu)) * edge; // like smooth(), written out because this runs a hundred thousand times
        if (t <= 0) continue;
        const d = t >= 1 ? full : full * t * t * (3 - 2 * t), n = j * CELLS + i;
        if (d > dark[n]) dark[n] = d;
      }
    }
  }

  finish(): void {
    map.needsUpdate = true;
  }

  /** Share of the sunlight that the painted clouds take at a place, as the shader reads it. For tests. */
  at(x: number, y: number, z: number): number {
    const { corner, cell, slant, dark } = this, i = Math.round((x + slant.x * y - corner.x) / cell - 0.5), j = Math.round((z + slant.y * y - corner.z) / cell - 0.5);
    return i < 0 || j < 0 || i >= CELLS || j >= CELLS ? 0 : (uniforms.cloudShadowAt.value.w * dark[j * CELLS + i]) / 255;
  }
}
