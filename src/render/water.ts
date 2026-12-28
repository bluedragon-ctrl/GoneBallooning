import * as THREE from 'three';
import { CFG } from '../config';
import { SITES } from '../data/biomes';
import type { Land, PlacedSite } from '../sim/land';
import { mod, TAU } from '../sim/math';
import { Refresh, type Frame } from './frame';
import { HEAD, SPAN, uniforms as wind } from './sway';

const S = CFG.world.chunk, { rough: ROUGH, crests: CRESTS, waves: WAVES } = CFG.waterWind;
/** At most this many dark pools are drawn dark, and bright ones bright, the nearest ones, up to this distance. */
const POOLS = 12, POOLS_FAR = 1500, DARK = 'vec3(.5, .5, .5)', BRIGHT = 'vec3(.62, 1.06, 1.03)';

/**
 * Waves lift and lower the shoreline. From far away that makes flat shores, above all marshes, flicker. So with
 * distance the surface is drawn where still water would be, while its facets keep the light of the waves.
 */
const STILL = `#include <project_vertex>
poolAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xz;
float blow = length(texture2D(swayMap, (poolAt + swayOrigin) / ${SPAN.toFixed(1)}).rg);
vec3 still = vec3(transformed.x, transformed.y * (${WAVES.still.toFixed(2)} + ${WAVES.each.toFixed(2)} * min(blow, ${WAVES.most.toFixed(1)})) * (1. - smoothstep(80., 300., -mvPosition.z)), transformed.z);
gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(still, 1.);`;
/**
 * Wind on the water. Where gusts touch it, it is rough and dark; where the air is still, it mirrors the sky and is pale.
 * Strong wind brings white crests. The gusts are those that run through the plants, see sway.ts.
 */
const DARKEN = `#include <color_fragment>
for (int i = 0; i < ${POOLS}; i++) diffuseColor.rgb *= mix(mix(${DARK}, ${BRIGHT}, pools[i].w), vec3(1.), pools[i].z > 0. ? smoothstep(.9, 1.1, distance(poolAt, pools[i].xy) / pools[i].z) : 1.);
float murk = 0.; // one cannot see into dark pools
for (int i = 0; i < ${POOLS}; i++) if (pools[i].z > 0. && pools[i].w < .5) murk = max(murk, smoothstep(1.1, .9, distance(poolAt, pools[i].xy) / pools[i].z));
vec3 eyeWay = normalize(vViewPosition);
float slant = 1. - abs(dot(eyeWay, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz))), far = length(vViewPosition);
vec2 wind = texture2D(swayMap, (poolAt + swayOrigin) / ${SPAN.toFixed(1)}).rg;
float speed = length(wind);
vec2 along = wind / max(speed, .1), here = poolAt + waterDrift;
float gust = 0.; // drawn out along the wind
for (int i = -2; i <= 2; i++) gust += (.6 * patches(here + along * float(i) * 34., 64.) + .4 * patches(here + along * float(i) * 17. + 300., 26.6667)) / 5.;
float rough = smoothstep(.36, .7, gust + .022 * (speed - 4.)) * smoothstep(${ROUGH[0].toFixed(1)}, ${ROUGH[1].toFixed(1)}, speed);
float front = frontAt(poolAt); // a dark line that runs over the water before a storm
rough = max(rough, .9 * front);
diffuseColor.rgb = mix(mix(diffuseColor.rgb, skyTone, .24 * (1. - murk)), diffuseColor.rgb * vec3(.74, .84, .9), rough);
diffuseColor.rgb *= 1. - .42 * front;
diffuseColor.a = max(mix(.42, .94, pow(slant, 2.2)), .88 * murk);
vec2 lane = vec2(dot(here, along) / 5., dot(here, vec2(-along.y, along.x)) / 11.);
float crest = step(1. - .1 * smoothstep(${CRESTS[0].toFixed(1)}, ${CRESTS[1].toFixed(1)}, speed) * rough, spot(floor(lane))) * smoothstep(.5, .15, abs(fract(lane.x) - .5)) * step(abs(fract(lane.y) - .5), .4);
crest *= .5 + .5 * sin(swayTime * 1.3 + 40. * spot(floor(lane) + 7.));
crest *= 1. - smoothstep(500., 1100., far);
diffuseColor = mix(diffuseColor, vec4(.93, .96, .97, 1.), .8 * crest);`;
/** The sun and the moon do not whiten the water: they lay a soft shine on it, with glints that come and go. */
const GLITTER = `#include <lights_fragment_end>
{
  float power = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b)), shine = 1. - exp(-2.2 * power);
  vec2 cell = poolAt / (far < 90. ? .7 : far < 220. ? 1.5 : 3.);
  float own = spot(floor(cell)), glint = smoothstep(.72, 1., sin(swayTime * (1.2 + own) + own * 40.)) * smoothstep(.42, .3, abs(fract(cell.x) - .5) + abs(fract(cell.y) - .5));
  glint = mix(glint, .1, smoothstep(700., 1300., far));
  reflectedLight.directSpecular = reflectedLight.directSpecular / max(power, .001) * shine * (.24 + .4 * slant * slant + .9 * glint * (.4 + .6 * rough));
}`;

/** The surface of all lakes and rivers: one square that is repeated in every chunk with water. */
export class Water {
  readonly material = new THREE.MeshPhongMaterial({ color: '#4fa3a8', specular: '#a8896a', shininess: 30, flatShading: true, transparent: true, opacity: 1 });
  /** How far the wind has carried the patches, near the drawing origin. */
  private readonly drift = { value: new THREE.Vector2() };
  private readonly blown = new THREE.Vector2();
  private readonly sky = { value: new THREE.Color() };
  private readonly geometry: THREE.BufferGeometry;
  private readonly place = new THREE.Matrix4();
  /** Where dark pools lie, near the drawing origin, their radius, and 1 for bright ones. */
  private readonly pools = { value: Array.from({ length: POOLS }, () => new THREE.Vector4()) };
  private readonly look = new Refresh(3, 150);
  private near: PlacedSite[] = [];

  constructor() {
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, wind, { pools: this.pools, skyTone: this.sky, waterDrift: this.drift });
      shader.vertexShader = `varying vec2 poolAt;\nuniform sampler2D swayMap;\nuniform vec2 swayOrigin;\n` + shader.vertexShader.replace('#include <project_vertex>', STILL);
      shader.fragmentShader = `varying vec2 poolAt;\nuniform vec4 pools[${POOLS}];\nuniform vec3 skyTone;\nuniform vec2 waterDrift;\n${HEAD}\nfloat spot(vec2 p) { return fract(sin(dot(mod(p, 512.), vec2(12.9898, 78.233))) * 43758.5453); }
float patches(vec2 p, float size) { // repeats with the map of the wind
  float n = ${SPAN.toFixed(1)} / size;
  p /= size;
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(spot(mod(i, n)), spot(mod(i + vec2(1., 0.), n)), f.x), mix(spot(mod(i + vec2(0., 1.), n)), spot(mod(i + 1., n)), f.x), f.y);
}
`
        + shader.fragmentShader.replace('#include <color_fragment>', DARKEN).replace('#include <lights_fragment_end>', GLITTER);
    };
    this.geometry = new THREE.PlaneGeometry(S, S, 12, 12).toNonIndexed();
    this.geometry.rotateX(-Math.PI / 2);
    this.geometry.translate(S / 2, 0, S / 2);
  }

  /** Water squares with their corners at these places. Dispose the mesh when it goes, never its geometry. */
  mesh(corners: readonly (readonly [x: number, z: number])[]): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geometry, this.material, corners.length);
    corners.forEach(([x, z], i) => m.setMatrixAt(i, this.place.makeTranslation(x, 0, z)));
    m.frustumCulled = false;
    m.renderOrder = -1; // other see-through things are all above it
    return m;
  }

  /** Pools in the woods are darker than lakes and rivers, hot springs brighter. */
  shade(f: Frame, land: Land): void {
    const far = (p: PlacedSite) => Math.hypot(p.x - f.x, p.z - f.z);
    if (this.look.due(f)) {
      this.near = land.sitesWithin(f.x, f.z, POOLS_FAR).filter((p) => SITES[p.type].dark || SITES[p.type].bright).sort((a, b) => far(a) - far(b)).slice(0, POOLS);
    }
    this.pools.value.forEach((v, i) => { const p = this.near[i]; if (p) v.set(p.x - f.origin.x, p.z - f.origin.z, p.r, SITES[p.type].bright ? 1 : 0); else v.set(0, 0, 0, 0); });
  }

  ripple(f: Frame, sky: THREE.Color, wind: { x: number; z: number }): void {
    this.blown.set(mod(this.blown.x + wind.x * f.gameDt, SPAN), mod(this.blown.y + wind.z * f.gameDt, SPAN));
    this.drift.value.set(mod(f.origin.x - this.blown.x, SPAN), mod(f.origin.z - this.blown.y, SPAN));
    this.sky.value.copy(sky);
    if (f.calm) return;
    const p = this.geometry.attributes.position as THREE.BufferAttribute, k = TAU / S;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.14 * Math.sin(f.t * 1.2 + (x * 6 + z * 3) * k) + 0.1 * Math.sin(f.t * 1.7 + (z * 8 - x * 2) * k));
    }
    p.needsUpdate = true;
  }
}
