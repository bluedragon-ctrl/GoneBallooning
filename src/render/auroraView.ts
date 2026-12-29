import * as THREE from 'three';
import { CFG } from '../config';
import { AURORA_LIGHT } from '../data/light';
import { northOf } from '../sim/aurora';
import { mix, smooth, TAU } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { dither, DITHERED } from './dither';
import type { Frame } from './frame';
import type { Sky } from './sky';
import { SKY_RADIUS } from './stage';

/** Curtains hang north of the player, from east to west. One unit is the height of their lower edge above the ground, so they lean together overhead like real ones. */
const CURTAINS = [
  { from: [-15, -11], to: [11, -9], sway: 1.3, tall: 2.6, light: 0.7 },
  { from: [-6.5, -2.4], to: [3.5, -8], sway: 0.9, tall: 2.1, light: 1 },
  { from: [0.8, -6], to: [8, -2.6], sway: 0.8, tall: 1.9, light: 0.8 },
];
const ROWS = [0, 0.06, 0.2, 0.42, 0.7, 1], STRIPS = 6;
/** Slow movements, radians per second: two of the folds, one along the curtain, one of the brightness. */
const PACE = [0.11, 0.17, 0.07, 0.35];
const SHINE = new THREE.Color(AURORA_LIGHT.color);

function curtains(): THREE.BufferGeometry {
  const random = mulberry(5), position: number[] = [], look: number[] = [];
  CURTAINS.forEach(({ from, to, sway, tall, light }, n) => {
    const spots: { x: number; z: number; top: number; end: number }[] = [], length = Math.hypot(to[0] - from[0], to[1] - from[1]), folds = Math.round(length * 1.1 / sway);
    const turns = Array.from({ length: folds + 1 }, (_, i) => ({ at: (i + (random() - 0.5) * 0.7) / folds, side: (i % 2 ? 1 : -1) * mix(0.25, 1, random()) }));
    for (let i = 0; i < folds; i++) for (let j = 0; j < STRIPS; j++) { // straight between two folds
      const a = turns[i], b = turns[i + 1], k = j / STRIPS, u = mix(a.at, b.at, k);
      spots.push({
        x: mix(from[0], to[0], u), z: mix(from[1], to[1], u) + mix(a.side, b.side, k) * sway * 0.7 + Math.sin(u * 5 + n) * sway,
        top: tall * mix(0.55, 1.1, random()), end: smooth(0, 0.18, u) * (1 - smooth(0.8, 0.98, u)),
      });
    }
    for (let i = 0; i + 1 < spots.length; i++) {
      const a = spots[i], b = spots[i + 1], strip = light * mix(0.35, 1, random()) * mix(0.45, 1, Math.sin(i * 0.23 + n * 2) * 0.5 + 0.5), phase = random() * TAU;
      const put = (s: typeof a, v: number) => {
        position.push(s.x, v, s.z);
        look.push(s.top, strip * s.end, phase, n);
      };
      for (let r = 0; r + 1 < ROWS.length; r++) {
        const v = ROWS[r], w = ROWS[r + 1];
        put(a, v); put(b, v); put(b, w); put(a, v); put(b, w); put(a, w);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); // y runs from 0 at the lower edge to 1 at the top
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 4)); // height, brightness, phase, curtain
  return g;
}

/** Northern lights in the night sky, and their light on the land. When and where they show is in sim/aurora.ts. */
export class AuroraView {
  private readonly uniforms = { moved: { value: new THREE.Vector4() }, power: { value: 0 }, away: { value: 1 }, ditherBy: { value: dither } };
  private readonly mesh: THREE.Mesh;
  /** Strength shown now. It follows the land below slowly. */
  private shown = NaN;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.Mesh(curtains(), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 look; uniform vec4 moved; uniform float away; varying float v, light;
        void main() {
          vec3 p = position; v = p.y;
          p.z += .22 * sin(p.x * .9 + moved.x + look.w) + .1 * sin(p.x * 2.3 - moved.y);
          p.x += .15 * sin(p.z + moved.z + look.w * 2.);
          p.xz *= away;
          p.y = 1. + v * look.x;
          vec3 to = normalize(p);
          light = look.y * (.8 + .2 * sin(moved.w + look.z)) * smoothstep(.02, .13, to.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(to * ${(SKY_RADIUS * 0.96).toFixed(1)}, 1.);
        }`,
      fragmentShader: `uniform float power; varying float v, light; ${DITHERED}
        void main() {
          vec3 c = mix(vec3(.25, 1., .55), vec3(.2, .75, .75), smoothstep(.1, .45, v));
          c = mix(c, vec3(.62, .32, .9), smoothstep(.35, .8, v));
          float shine = smoothstep(0., .07, v) * mix(exp(-v * 3.2), 1. - v, .3) * (1. - smoothstep(.75, 1., v));
          gl_FragColor = vec4(dithered(c * shine * light * power), 1.);
        }`,
    }));
    this.mesh.renderOrder = -7.5; // in front of the stars, behind the moon
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** How strong they are drawn now. */
  get strength(): number {
    return this.mesh.visible ? this.uniforms.power.value : 0;
  }

  /** After the sky, which it lights up. */
  update(f: Frame, camera: THREE.Camera, sky: Sky): void {
    const { sim, mesh, uniforms } = this, north = northOf(sim.land.at(f.x, f.z).biome), want = sim.aurora.at(sim.time, north);
    if (Number.isNaN(this.shown)) this.shown = want;
    this.shown += (want - this.shown) * (1 - Math.exp(-f.gameDt / CFG.aurora.followSeconds));
    const power = this.shown * sky.starlight * (1 - smooth(0.2, 0.55, sim.weather.dark)); // stars still twinkle through rain, these do not
    mesh.visible = power > 0.01;
    if (!mesh.visible) return;
    mesh.position.copy(camera.position);
    uniforms.power.value = power;
    uniforms.away.value = mix(1.7, 1, north); // from warmer land they are seen lower
    if (!f.calm) uniforms.moved.value.fromArray(PACE.map((p) => (sim.time * p) % TAU));
    sky.shineOnLand(SHINE, AURORA_LIGHT.share * power);
  }
}
