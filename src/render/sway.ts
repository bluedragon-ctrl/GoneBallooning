import * as THREE from 'three';
import { CFG } from '../config';
import { clamp, mod, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { closerIn, type Frame } from './frame';

const { heights: HEIGHTS } = CFG.wind, LAYERS = HEIGHTS.length;
/** The same as layerAt() of the simulation, for the shader. */
const LAYER_AT = HEIGHTS.slice(1).map((h, i) => `clamp((y - ${HEIGHTS[i].toFixed(1)}) / ${(h - HEIGHTS[i]).toFixed(1)}, 0., 1.)`).join(' + ');
/** The pattern of gusts repeats after this many metres. */
const REPEAT = 600;
/** Wind near the ground around the balloon, as a map of CELLS by CELLS points that wraps around. */
const CELLS = 32, CELL = 40;
export const SPAN = CELLS * CELL;
/** Map points worked out again per frame. */
const FRESH = 64;
const map = new THREE.DataTexture(new Uint16Array(CELLS * CELLS * 2), CELLS, CELLS, THREE.RGFormat, THREE.HalfFloatType);
map.wrapS = map.wrapT = THREE.RepeatWrapping;
map.magFilter = map.minFilter = THREE.LinearFilter;
const vectors = () => Array.from({ length: LAYERS }, () => new THREE.Vector2());

/**
 * Beyond CFG.world.near plants stand still and small ones are not drawn at all. So that neither jumps, both fade before that,
 * over the last FADE metres from the balloon. Land changes chunk by chunk, so the corner of a chunk may have to be sooner.
 */
const FADE = 100, last = () => uniforms.swayGone.value - CFG.world.slack;
/** How many times closer the looking glass shows things. */
let closer = 1;
/** Whether a small plant is too small to see, by its own distance and that of the middle of its chunk. */
export const goneBeyond = (away: number, chunk: number) => (1 - smooth(uniforms.swayGone.value - FADE, uniforms.swayGone.value, away)) * (1 - smooth(last() - 50, last(), chunk)) < 0.1;
/** Shared by all plants. Wind at the ground, and how far the gusts of each height layer have travelled. */
export const uniforms = {
  swayMap: { value: map },
  /** Turns drawn positions into places on the map. */
  swayOrigin: { value: new THREE.Vector2() },
  swayGust: { value: vectors() },
  /** Drawn position of the balloon. */
  swayFrom: { value: new THREE.Vector2() },
  /** CFG.world.near, which the debug panel can change. */
  swayEnd: { get value() { return CFG.world.near; } },
  /** Where plants really stand still and small ones are gone: farther in the looking glass. Beyond swayEnd the wind is that at the place it is aimed at. */
  swayGone: { get value() { return CFG.world.near * closer; } },
  swayThere: { value: new THREE.Vector2() },
  swayTime: { value: 0 },
  /** The gust front before a storm: where it blows to, how far its front edge is from the drawing origin along that way, and its strength. */
  frontLine: { value: new THREE.Vector4() },
  swayPlay: { value: 1 },
};

export const HEAD = `
uniform sampler2D swayMap;
uniform vec2 swayOrigin, swayFrom, swayThere, swayGust[${LAYERS}];
uniform vec4 frontLine;
uniform float swayTime, swayPlay, swayFlex, swayEnd, swayGone;
float layerAt(float y) { return ${LAYER_AT}; }
float frontAt(vec2 p) { // 0 to 1, with a sharp front edge
  float behind = frontLine.z - dot(p, frontLine.xy) + 14. * sin(dot(p, vec2(-frontLine.y, frontLine.x)) / 37.);
  return frontLine.w * smoothstep(0., 25., behind) * (1. - smoothstep(${CFG.gustFront.long[1].toFixed(1)}, ${CFG.gustFront.long[2].toFixed(1)}, behind));
}
float gustAt(vec2 p) { // whole numbers of waves, so the pattern repeats without a seam
  p *= ${(TAU / REPEAT).toFixed(8)};
  return 0.5 * sin(5. * p.x + 3. * p.y + 1.3 * sin(2. * p.y - p.x)) + 0.5 * sin(7. * p.y - 4. * p.x + sin(3. * p.x));
}
`;
const BEND = `
#ifdef USE_INSTANCING
{
  vec3 foot = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
  float block = distance(modelMatrix[3].xz + ${(CFG.world.chunk / 2).toFixed(1)}, swayFrom), away = distance(foot.xz, swayFrom);
#ifdef SHRINKS
  away += 50. * fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453) - 25.; // not all along one line
#endif
  float near = (1. - smoothstep(swayGone - ${CFG.world.slack + 50}., swayGone - ${CFG.world.slack}., block)) * (1. - smoothstep(swayGone - ${FADE}., swayGone, away));
  float size = length(instanceMatrix[0].xyz), level = min(layerAt(foot.y + 4.), ${(LAYERS - 1.001).toFixed(3)});
  int i = int(level);
  float k = smoothstep(.15, .85, fract(level)), h = max(0., position.y * size);
  vec2 wind = texture2D(swayMap, (foot.xz + swayOrigin) / ${SPAN.toFixed(1)}).rg;
  if (swayGone > swayEnd) wind = mix(wind, swayThere, smoothstep(swayEnd - ${FADE}., swayEnd, away));
  float gust = swayPlay * mix(gustAt(foot.xz + swayGust[i]), gustAt(foot.xz + swayGust[i + 1]), k);
  float speed = length(wind);
  wind *= min(1., 16. / max(speed, .01));
  float own = swayPlay * .14 * sin(swayTime * 2.3 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z);
  vec2 push = wind * swayFlex * h * (.7 + .6 * gust + own);
  transformed += transpose(mat3(instanceMatrix)) * vec3(push.x, 0., push.y) * near / (size * size);
#ifdef SHRINKS
  transformed *= near;
#endif
  LIGHTEN
}
#endif
`;

function bend<M extends THREE.Material>(material: M, flex: number, lighten: boolean): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { swayFlex: { value: flex } });
    shader.vertexShader = HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>'
      + BEND.replace('LIGHTEN', lighten ? 'vColor.rgb *= 1. + .2 * near * gust * min(1., speed / 7.) + .45 * near * frontAt(foot.xz);' : ''));
  };
  return material;
}

export interface SwayMaterial {
  look: THREE.Material;
  shadow: THREE.Material;
}

/** Plants of this material lean with the wind at their own height, and gusts run over them as lighter waves, and a gust front as a pale line, because leaves show their undersides. Those that shrink are gone some way off. */
export const swaying = (flex: number, shrinks: boolean): SwayMaterial => ({
  look: bend(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), shrinks ? { defines: { SHRINKS: '' } } : {}), flex, true),
  shadow: bend(new THREE.MeshDepthMaterial(), flex, false),
});

/** Moves the gusts along. Reads the wind around the balloon, because swaying is only seen close by. */
export class Sway {
  private readonly drift = vectors();
  private next = 0;
  private readonly w = { x: 0, y: 0, z: 0 };

  constructor(private readonly sim: Simulation) {}

  update(f: Frame): void {
    uniforms.swayPlay.value = f.calm ? 0 : 1;
    uniforms.swayTime.value = f.t;
    uniforms.swayOrigin.value.set(mod(f.origin.x, SPAN), mod(f.origin.z, SPAN));
    uniforms.swayFrom.value.set(f.x - f.origin.x, f.z - f.origin.z);
    uniforms.frontLine.value.set(...this.sim.gustFront.from(f.origin.x, f.origin.z));
    this.refresh(f);
    closer = closerIn(f);
    if (f.glass) {
      const { x, z } = f.glass, w = this.sim.treetopWind(x, z, this.w);
      uniforms.swayThere.value.set(w.x, w.z);
    }
    const { sim } = this, low = sim.land.surface(f.x, f.z) + CFG.treetop; // gusts run as fast as the wind that bends the plants
    this.drift.forEach((d, i) => {
      const w = sim.windAt(f.x, f.z, Math.max(low, HEIGHTS[i]), this.w);
      d.set(mod(d.x + w.x * f.gameDt, REPEAT), mod(d.y + w.z * f.gameDt, REPEAT));
      uniforms.swayGust.value[i].set(mod(f.origin.x - d.x, REPEAT), mod(f.origin.z - d.y, REPEAT));
    });
  }

  /** Each map point stands for the place nearest to the balloon among all that share it. */
  private refresh(f: Frame): void {
    const { sim, w } = this, data = map.image.data as Uint16Array, half = THREE.DataUtils.toHalfFloat;
    for (let n = 0; n < FRESH; n++, this.next = (this.next + 1) % (CELLS * CELLS)) {
      const near = (at: number, i: number) => at + mod((i + 0.5) * CELL - at + SPAN / 2, SPAN) - SPAN / 2;
      const x = near(f.x, this.next % CELLS), z = near(f.z, Math.floor(this.next / CELLS));
      sim.treetopWind(x, z, w);
      data[this.next * 2] = half(clamp(w.x, -60, 60));
      data[this.next * 2 + 1] = half(clamp(w.z, -60, 60));
    }
    map.needsUpdate = true;
  }
}
