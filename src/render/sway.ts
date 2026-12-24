import * as THREE from 'three';
import { CFG } from '../config';
import { mod } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

const { layer: LAYER, layers: LAYERS } = CFG.wind;
/** The pattern of gusts repeats after this many metres. */
const REPEAT = 600;
const vectors = () => Array.from({ length: LAYERS }, () => new THREE.Vector2());

/** Shared by all plants. Wind of each height layer, and how far its gusts have travelled. */
const uniforms = {
  swayWind: { value: vectors() },
  swayGust: { value: vectors() },
  swayTime: { value: 0 },
  swayPlay: { value: 1 },
};

const HEAD = `
uniform vec2 swayWind[${LAYERS}], swayGust[${LAYERS}];
uniform float swayTime, swayPlay, swayFlex;
float gustAt(vec2 p) { // whole numbers of waves, so the pattern repeats without a seam
  p *= ${((Math.PI * 2) / REPEAT).toFixed(8)};
  return 0.5 * sin(5. * p.x + 3. * p.y + 1.3 * sin(2. * p.y - p.x)) + 0.5 * sin(7. * p.y - 4. * p.x + sin(3. * p.x));
}
`;
const BEND = `
#ifdef USE_INSTANCING
{
  vec3 foot = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;
  float size = length(instanceMatrix[0].xyz), level = clamp((foot.y + 4.) / ${LAYER.toFixed(1)}, 0., ${(LAYERS - 1.001).toFixed(3)});
  int i = int(level);
  float k = smoothstep(.15, .85, fract(level)), h = max(0., position.y * size);
  vec2 wind = mix(swayWind[i], swayWind[i + 1], k);
  float gust = swayPlay * mix(gustAt(foot.xz + swayGust[i]), gustAt(foot.xz + swayGust[i + 1]), k);
  float speed = length(wind);
  wind *= min(1., 16. / max(speed, .01));
  float own = swayPlay * .14 * sin(swayTime * 2.3 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z);
  vec2 push = wind * swayFlex * h * (.7 + .6 * gust + own);
  transformed += transpose(mat3(instanceMatrix)) * vec3(push.x, 0., push.y) / (size * size);
  LIGHTEN
}
#endif
`;

function bend<M extends THREE.Material>(material: M, flex: number, lighten: boolean): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { swayFlex: { value: flex } });
    shader.vertexShader = HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>'
      + BEND.replace('LIGHTEN', lighten ? 'vColor.rgb *= 1. + .2 * gust * min(1., speed / 7.);' : ''));
  };
  return material;
}

export interface SwayMaterial {
  look: THREE.Material;
  shadow: THREE.Material;
}

/** Plants of this material lean with the wind at their own height, and gusts run over them as lighter waves. */
export const swaying = (flex: number): SwayMaterial => ({
  look: bend(new THREE.MeshLambertMaterial({ vertexColors: true }), flex, true),
  shadow: bend(new THREE.MeshDepthMaterial(), flex, false),
});

/** Moves the gusts along. Reads the wind around the balloon, because swaying is only seen close by. */
export class Sway {
  private readonly drift = vectors();
  private readonly w = { x: 0, z: 0 };

  constructor(private readonly sim: Simulation) {}

  update(f: Frame): void {
    uniforms.swayPlay.value = f.calm ? 0 : 1;
    uniforms.swayTime.value = f.t;
    this.drift.forEach((d, i) => {
      const w = this.sim.windLayer(i, f.x, f.z, this.w);
      d.set(mod(d.x + w.x * f.gameDt, REPEAT), mod(d.y + w.z * f.gameDt, REPEAT));
      uniforms.swayWind.value[i].set(w.x, w.z);
      uniforms.swayGust.value[i].set(mod(f.origin.x - d.x, REPEAT), mod(f.origin.z - d.y, REPEAT));
    });
  }
}
