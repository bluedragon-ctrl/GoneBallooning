import * as THREE from 'three';
import { CFG } from '../config';
import { ENVELOPE } from '../data/balloon';
import { smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { skyPath } from '../sim/sun';
import type { Frame } from './frame';
import type { GroundMist } from './groundMist';
import { mistAt } from './haze';
import type { Sky } from './sky';

/** Metres from the balloon to its shadow: nearer or farther there is none. */
const NEAR = 45, FAR = 800;
/** The picture is drawn this part of the way to the mist, at the same size to the eye, so that the ground does not cut it off. */
const PART = 0.5;
/** The shadow is this many times as large as a real one, which would be hard to make out. */
const LARGE = 1.7;
/** Half its width, in degrees as seen from the balloon. The rings lie inside. */
const WIDE = 13;

/** The balloon's shadow on mist below it, inside small rings of colour, as seen in mountains with a low sun behind you. */
export class MistShadow {
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly look = { power: { value: 0 }, away: { value: 100 }, tint: { value: new THREE.Color() } };
  private readonly mist = { x: 0, y: 0 };
  private power = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation, private readonly ground: GroundMist) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.look, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: `varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
      // metres on the mist, with the basket in the middle; the farther it falls, the softer the shadow
      fragmentShader: `varying vec2 at; uniform float power, away; uniform vec3 tint;
        void main() {
          vec2 p = at * away * tan( radians( ${WIDE.toFixed(1)} ) ) / ${LARGE.toFixed(1)};
          float soft = .5 + away * .004, up = p.y - ${(ENVELOPE.middle - 0.6).toFixed(2)};
          float bag = length( vec2( p.x / ${ENVELOPE.wide.toFixed(2)}, up / ( up > 0. ? ${(ENVELOPE.crown - ENVELOPE.middle).toFixed(2)} : ${(ENVELOPE.middle - ENVELOPE.low).toFixed(2)} ) ) );
          float basket = length( ( p - vec2( 0., .1 ) ) / vec2( 1.1, 1. ) );
          float shadow = max( 1. - smoothstep( 1. - soft / 6., 1. + soft / 6., bag ), 1. - smoothstep( 1. - soft, 1. + soft, basket ) );
          float away1 = length( at ) * ${WIDE.toFixed(1)};
          vec3 ring = exp( - pow( ( away1 - vec3( 6.6, 5.7, 4.8 ) ) / vec3( 1., .8, .8 ), vec3( 2. ) ) ) + .4 * exp( - pow( ( away1 - vec3( 10.4, 9.6, 8.8 ) ) / vec3( .9, .8, .8 ), vec3( 2. ) ) );
          float shine = .35 * exp( - away1 * away1 / 9. ), most = max( ring.r, max( ring.g, ring.b ) );
          float dark = max( .55 * shadow, .24 * most ); // the rings take the place of the pale mist, or they would drown in it
          gl_FragColor = vec4( tint * ( .24 * ring + .6 * shine * ( 1. - shadow ) ) * power, dark * power );
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 3; // over the mist and what stands in it
    scene.add(this.mesh);
  }

  update(f: Frame, sky: Sky): void {
    const { mesh, look } = this, { sunDir: s } = sky, away = this.fallsAt(f, s);
    this.power += ((away ? this.strength(sky) * smooth(NEAR, 2 * NEAR, away) * (1 - smooth(0.6 * FAR, FAR, away)) : 0) - this.power) * (1 - Math.exp(-1.5 * f.dt));
    mesh.visible = this.power > 0.01;
    look.power.value = this.power;
    if (!mesh.visible || !away) return;
    const d = away * PART;
    look.away.value = away;
    look.tint.value.copy(sky.tone.light);
    mesh.scale.setScalar(d * Math.tan((WIDE * Math.PI) / 180));
    mesh.position.set(f.x - s.x * d - f.origin.x, f.y - s.y * d, f.z - s.z * d - f.origin.z);
    mesh.lookAt(f.x - f.origin.x, f.y, f.z - f.origin.z);
  }

  /** How far the shadow falls until it meets the mist. 0 = it never does, or a mountain is in the way. */
  private fallsAt(f: Frame, s: THREE.Vector3): number {
    const { sim, mist } = this;
    if (!skyPath(sim.hour).up || s.y < 0.05 || !mistAt(sim.hour, sim.weather.wind)) return 0;
    for (let d = 20; d < FAR; d += 20) {
      const x = f.x - s.x * d, y = f.y - s.y * d, z = f.z - s.z * d;
      if (y < sim.relief.ground(x, z)) return 0;
      this.ground.at(x, z, mist);
      if (y < mist.x + 0.4 * CFG.mist.depth) return d;
    }
    return 0;
  }

  /** It takes thick mist, sun and an open sky. */
  private strength(sky: Sky): number {
    const { hour, weather } = this.sim;
    return smooth(1.7, 2.8, this.mist.y * mistAt(hour, weather.wind)) * smooth(0.05, 0.14, sky.sunDir.y) * Math.max(0, 1 - 1.5 * weather.dark);
  }
}
