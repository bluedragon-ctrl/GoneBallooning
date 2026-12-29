import * as THREE from 'three';
import { COAT, DAMAGE, ENVELOPE, PROFILE } from '../data/balloon';
import { CFG } from '../config';
import { clamp, mix, smooth, TAU } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { Frost } from './frostView';
import { merge, part, type Part, type Triple } from './geometry';
import { SHADOW_LAYER } from './stage';

/*
 * Rain, snow and frost on the balloon. Its own shader paints them on cloth, basket and ropes: water darkens and runs down,
 * flakes close to a white cap, frost blooms from the top and then grows in feathers from the seams. What sticks out,
 * the thick cap, snow on the rim and icicles, are models that grow. Looks only; rules in docs/weather.md, numbers in COAT.
 */
const SIDES = 16, TALL = PROFILE[PROFILE.length - 1][1];

/** What lies on the balloon now, each 0 to 1. Follows from the simulation; only the turn between snow and water, and frost, take time of their own. */
export class Coat {
  wet = 0;
  snow = 0;
  frost = 0;
  /** Share of what lies on the balloon that is snow. */
  private white: number;
  private readonly ice: Frost;
  private time: number;

  constructor(private readonly sim: Simulation) {
    this.white = sim.snow;
    this.ice = new Frost(sim.balloon.y, this.cold());
    this.time = sim.time;
    this.update(0);
  }

  /** gameDt = seconds flown. While time is skipped on the landing screen much more passes. */
  update(gameDt: number): void {
    const { sim, ice } = this, { balloon: b } = sim, dt = Math.max(gameDt, sim.time - this.time), most = dt / COAT.turns;
    this.time = sim.time;
    this.white += clamp(sim.snow - this.white, -most, most);
    const lies = b.load / CFG.flight.wetBalloon.takes;
    this.snow = lies * this.white;
    this.wet = lies - this.snow;
    ice.update(b.y, b.power, dt, this.cold());
    this.frost = ice.amount;
  }

  private cold(): number {
    const { land, storm } = CFG.frost.cold;
    return this.sim.snow * mix(land, storm, this.sim.weather.wet);
  }
}

/** Lower edge of the snow cap at an angle, share of the envelope's height. The same in the shader. */
const edgeAt = (w: number) => COAT.snow.edge + 0.027 * Math.sin(3 * w + 1) + 0.016 * Math.sin(7 * w + 2) + 0.011 * Math.sin(16 * w);

/** The point of the drawn cloth at an angle and a height, moved outwards. */
export function onCloth(w: number, h: number, out = 0): Triple {
  const y = clamp(h, 0, 0.9999) * TALL, i = PROFILE.findIndex((_, k) => PROFILE[k + 1][1] > y), [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1];
  const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0), a = TAU / SIDES, j = Math.floor(w / a), k = w / a - j, slope = (r0 - r1) / Math.hypot(r1 - r0, y1 - y0), flat = Math.sqrt(1 - slope * slope);
  const x = mix(Math.cos(j * a), Math.cos((j + 1) * a), k), z = mix(Math.sin(j * a), Math.sin((j + 1) * a), k);
  return [x * r + Math.cos(w) * flat * out, y + ENVELOPE.low + slope * out, z * r + Math.sin(w) * flat * out];
}

const n1 = (v: number) => v.toFixed(3), step = (range: readonly [number, number], of: string) => `smoothstep(${n1(range[0])}, ${n1(range[1])}, ${of})`;
const HEAD = `
uniform vec4 coat; // wet, snow, frost, seconds
varying vec3 vCoatAt;
varying float vCoatUp;`;
const PARS = `${HEAD}
float coatHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float coatNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec4 low = vec4(coatHash(i), coatHash(i + vec3(1, 0, 0)), coatHash(i + vec3(0, 1, 0)), coatHash(i + vec3(1, 1, 0)));
  i.z += 1.;
  vec4 v = mix(low, vec4(coatHash(i), coatHash(i + vec3(1, 0, 0)), coatHash(i + vec3(0, 1, 0)), coatHash(i + vec3(1, 1, 0))), f.z);
  vec2 q = mix(v.xz, v.yw, f.x);
  return mix(q.x, q.y, f.y);
}
/** Paints what lies on this place. Returns how much of it shines with water. */
float coated(inout vec3 c, bool outside) {
  float wet = coat.x, snow = coat.y, frost = coat.z, y = vCoatAt.y, shine = wet;
  float pixel = max(max(length(dFdx(vCoatAt)), length(dFdy(vCoatAt))), .001); // metres; for edges that are sharp but do not flicker
  if (y > ${n1(ENVELOPE.low)}) {
    float w = atan(vCoatAt.z, vCoatAt.x), h = (y - ${n1(ENVELOPE.low)}) / ${n1(TALL)}, wave = .027 * sin(3. * w + 1.) + .016 * sin(7. * w + 2.) + .011 * sin(16. * w);
    // the wet edge comes down from the top
    float damp = smoothstep(0., .35, wet) * smoothstep(-.06, .06, h + wave - 1. + 1.15 * smoothstep(0., .8, wet));
    float dark = mix(1., ${n1(COAT.wet.dark)}, max(damp, .6 * snow));
    if (outside && wet > 0.) {
      float lanes = w * ${n1((SIDES * 2) / TAU)}, lane = floor(lanes), end = 1. - (.35 + .5 * coatHash(vec3(lane, 1., 2.))) * smoothstep(.15, 1., wet);
      float off = abs(lanes - lane - .5 + .1 * sin(y * 1.7 + lane)), above = (h - end) * ${n1(TALL)}, wide = min(.17, .09 + .3 * exp(-1.5 * above)) * clamp(above * 5., 0., 1.);
      float metres = length(vCoatAt.xz) * ${n1(TAU / (SIDES * 2))}; // width of a lane
      float runs = above > 0. ? clamp((wide - off) * metres / pixel + .5, 0., 1.) : 0.;
      dark *= mix(1., ${n1(COAT.wet.runs)} + .06 * sin(y * 2.4 + coat.w * 1.6 + lane * 2.), runs * damp);
    }
    c *= dark * mix(vec3(1.), vec3(.97, 1., 1.05), damp);
    shine = damp;
    if (outside && frost > 0.) {
      float bloom = .88 * ${step(COAT.frost.bloom, 'frost')} * smoothstep(mix(.8, .33, frost), mix(1.1, .92, frost), h + wave);
      c = mix(c, vec3(.83, .91, .965), bloom);
      float across = fract(w * ${n1(SIDES / TAU)}), side = min(across, 1. - across), comb = abs(fract(y * 2.6 - side * 3.) - .5) * 2., grown = ${step(COAT.frost.feathers, 'frost')};
      float reach = grown * (.04 + .6 * smoothstep(.3, 1., h) * (.12 + .42 * comb)), metres = length(vCoatAt.xz) * ${n1(TAU / SIDES)};
      c = mix(c, vec3(.97, .985, 1.), .72 * min(1., grown * 3.) * smoothstep(.25, .32, h + wave) * clamp((reach - side) * metres / (2. * pixel) + .5, 0., 1.));
    }
    if (outside && snow > 0.) {
      float close = ${step(COAT.snow.dust, 'snow')}, flakes = coatNoise(vCoatAt * 2.4 + 50.);
      float cap = (h - mix(1.05, ${n1(COAT.snow.edge)} + wave, close)) * ${n1(TALL)}, spots = (.85 * close * smoothstep(.45, .9, h) - flakes) * 1.1; // both about metres inside the edge
      float lies = clamp(max(cap, spots) / pixel + .5, 0., 1.);
      c = mix(c, vec3(.97, .985, 1.), lies);
      shine *= 1. - lies;
    }
  } else {
    float up = smoothstep(.4, .5, vCoatUp);
    c *= mix(1., .74, max(wet, .4 * snow));
    c = mix(c, vec3(.83, .91, .965), ${step(COAT.frost.bloom, 'frost')} * (y > 1.1 ? .78 : mix(.18, .7, up)));
    c = mix(c, vec3(.97, .985, 1.), up * step(.7, y) * step(y, 2.75) * clamp((${step(COAT.snow.dust, 'snow')} * 1.1 - coatNoise(vCoatAt * 6. + 50.)) * 6., 0., 1.));
    shine *= .5;
  }
  return shine;
}
`;

/** The coat as the shaders read it: wet, snow, frost, seconds. */
export type Coated = { value: THREE.Vector4 };

/** Makes a material show the coat, and the wear of the cloth below it. */
export function paint(material: THREE.MeshLambertMaterial, coat: Coated, worn?: { code: string; points: { value: number } }): void {
  material.customProgramCacheKey = () => (worn ? 'coat and wear' : 'coat');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.coat = coat;
    if (worn) shader.uniforms.points = worn.points;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoatAt = position; vCoatUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${PARS}${worn?.code ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${worn ? `\nif (points < ${n1(DAMAGE.scuffed)}) wear(diffuseColor.rgb);` : ''}\nfloat shine = coat.x + coat.y + coat.z > 0. ? coated(diffuseColor.rgb, gl_FrontFacing) : 0.;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
if (shine > 0. && gl_FrontFacing) {
  vec3 toEye = normalize(vViewPosition), above = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
  float flatly = pow(1. - max(dot(normal, toEye), 0.), 3.), gleam = pow(max(dot(normal, normalize(toEye + above)), 0.), 14.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, shine * (${n1(COAT.wet.sheen)} * flatly + ${n1(COAT.wet.gleam)} * gleam));
}`);
  };
}

const quad = (a: Triple, b: Triple, c: Triple, d: Triple) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));

/** The thick cap and snow on the rim; grown 0 is flat on the cloth and the rim. */
function snowParts(grown: number): Part[] {
  const out: Part[] = [], round = 32, rows = 6, { depth } = COAT.snow;
  const p = (i: number, j: number) => {
    const w = ((j % round) / round) * TAU, low = edgeAt(w), t = i / rows, bump = 0.12 * Math.sin(i * 2.1 + j * 2.4) * Math.sin(Math.PI * t);
    return onCloth(w, low + (1 - low) * t, 0.01 + grown * (i ? depth * (1 + 0.15 * Math.cos(Math.PI * t)) + bump : 0));
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) out.push(part(quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)), i ? '#f7fbff' : '#dfeaf5', { vary: 0.04 }));
  for (let i = 0; i < 8; i++) {
    const w = ((i + 0.5) / 8) * TAU;
    out.push(part(new THREE.IcosahedronGeometry(1, 1), '#f7fbff', { at: [Math.cos(w) * 0.84, 1.27, Math.sin(w) * 0.84], scale: [0.21, 0.005 + grown * (0.07 + 0.02 * Math.sin(i * 3)), 0.21], vary: 0.05 }));
  }
  return out;
}

/** Icicles below the belt, the mouth of the envelope and the rim. */
function icicles(grown: number): Part[] {
  const random = mulberry(8), out: Part[] = [];
  /** Those in front of the eye in the basket are thin, so that they leave the view free. */
  const hang = ([x, y, z]: Triple, long: number, thick = 0.022) => {
    const size = Math.max(0.001, long * grown);
    out.push(part(new THREE.ConeGeometry(thick * Math.min(1, 0.01 + 2 * grown), size, 4).rotateX(Math.PI), '#e3f3fc', { at: [x, y - size / 2, z], vary: 0.15 }));
  };
  const ring = (n: number, i: number, r: number, y: number): Triple => [Math.cos((i / n) * TAU) * r, y, Math.sin((i / n) * TAU) * r];
  for (let i = 0; i < 20; i++) {
    hang(ring(20, i, 0.76, 2.95), 0.1 + 0.2 * random());
    hang(ring(20, i, 0.93, 1.14), 0.12 + 0.3 * random(), 0.04);
  }
  for (let i = 0; i < 48; i++) hang(onCloth(((i + 0.5) / 48) * TAU, 0.46, 0.05), 0.2 + 0.5 * random() * random(), 0.055);
  return out;
}

/** A model that grows from nothing, without new geometry for each size. */
class Growing {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;

  constructor(parts: (grown: number) => Part[], on: THREE.Object3D) {
    const g = merge(parts(0));
    g.morphAttributes.position = [merge(parts(1)).attributes.position];
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    on.add(this.mesh);
  }

  set size(grown: number) {
    this.mesh.visible = grown > 0.01;
    this.mesh.morphTargetInfluences![0] = grown;
  }
}

/** Draws the coat on the balloon's body. */
export class CoatView {
  private readonly coat: Coat;
  readonly uniform: Coated = { value: new THREE.Vector4() };
  private readonly cap: Growing;
  private readonly ice: Growing;
  private readonly drops: THREE.InstancedMesh;
  /** Place on the edge that each drop leaves, and how long it has fallen; it begins again where age passes 1. */
  private readonly falling = Array.from({ length: COAT.wet.drops.count }, () => ({ x: 0, y: 0, z: 0, age: 2 }));
  private readonly dummy = new THREE.Object3D();

  constructor(body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, sim: Simulation) {
    this.coat = new Coat(sim);
    this.cap = new Growing(snowParts, body);
    this.ice = new Growing(icicles, body);
    this.drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.022), new THREE.MeshLambertMaterial({ color: '#cfe6f2', flatShading: true }), this.falling.length);
    this.drops.frustumCulled = false;
    body.add(this.drops);
  }

  /** After update. Out of the picture in the looking glass, where only the shadow stays. */
  show(on: boolean): void {
    for (const { mesh } of [this.cap, this.ice]) mesh.layers.set(on ? 0 : SHADOW_LAYER);
    this.drops.visible &&= on;
  }

  update(f: Frame): void {
    const { coat, uniform } = this;
    coat.update(f.gameDt);
    uniform.value.set(coat.wet, coat.snow, coat.frost, f.calm ? 0 : f.t % 1000);
    this.cap.size = smooth(COAT.snow.thick[0], COAT.snow.thick[1], coat.snow);
    this.ice.size = smooth(COAT.frost.icicles[0], COAT.frost.icicles[1], coat.frost);
    this.drip(f);
  }

  /** Drops fall from the mouth of the envelope and from the basket. */
  private drip(f: Frame): void {
    const { drops, dummy, falling } = this, { from, speed } = COAT.wet.drops, many = f.calm ? 0 : falling.length * smooth(from, 1, this.coat.wet);
    let any = false;
    falling.forEach((d, i) => {
      d.age += f.gameDt * speed;
      if (d.age > 1 && i < many) {
        const w = Math.random() * TAU, basket = i % 3 > 0;
        Object.assign(d, { x: Math.cos(w) * (basket ? 0.72 : 0.76), y: basket ? 0 : 2.9, z: Math.sin(w) * (basket ? 0.72 : 0.76), age: d.age > 2 ? Math.random() : 0 });
      }
      const shown = d.age < 1;
      any ||= shown;
      dummy.position.set(d.x, d.y - 4.5 * d.age * d.age, d.z);
      dummy.scale.setScalar(shown ? Math.min(1, 8 * d.age, 5 * (1 - d.age)) : 0);
      dummy.scale.y *= 1.8;
      dummy.updateMatrix();
      drops.setMatrixAt(i, dummy.matrix);
    });
    drops.visible = any;
    drops.instanceMatrix.needsUpdate = true;
  }
}
