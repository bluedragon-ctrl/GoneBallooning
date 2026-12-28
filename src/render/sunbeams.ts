import * as THREE from 'three';
import { SUNBEAMS } from '../data/light';
import type { WeatherState } from '../data/windAndWeather';
import { clamp, mix, smooth } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { dither, DITHERED } from './dither';
import type { Frame } from './frame';
import type { Sky } from './sky';
import type { WeatherView } from './weatherView';

const { every: EVERY, most: MOST, far: FAR, long: LONG } = SUNBEAMS;

/** How strong sunbeams are, 0 to 1: they need clouds with gaps between them, a sun that is up, and air that is a little dim. */
export function beamsAt({ cover, dark }: Pick<WeatherState, 'cover' | 'dark'>, sunHeight: number): number {
  const { cover: c, dark: d, sun } = SUNBEAMS;
  return smooth(c[0], c[1], cover) * (1 - smooth(c[2], c[3], cover)) * smooth(d[0], d[1], dark) * (1 - smooth(d[2], d[3], dark)) * smooth(sun[0], sun[1], sunHeight) * (1 - SUNBEAMS.highTakes * smooth(sun[2], sun[3], sunHeight));
}

/** Shafts of sunlight that fall through gaps beside clouds and drift with them. One flat strip each, turned to the eye around its own length. */
export class Sunbeams {
  private readonly tops = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly looks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly u = { sun: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, power: { value: 0 }, far: { value: FAR as number }, ditherBy: { value: dither } };
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.InstancedBufferGeometry(), strip = new THREE.PlaneGeometry(2, 1, 1, 10).translate(0, 0.5, 0);
    g.setIndex(strip.index);
    g.setAttribute('position', strip.getAttribute('position'));
    g.setAttribute('top', this.tops);
    g.setAttribute('look', this.looks);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      // top: where it begins and half its width. look: strength, length, and a number of its own
      vertexShader: `attribute vec4 top; attribute vec3 look; uniform vec3 sun; uniform float far; varying vec2 at; varying float light, own;
        void main() {
          at = position.xy; own = look.z;
          float wide = top.w * ( .75 + .5 * at.y );
          vec3 p = top.xyz - sun * look.y * at.y, to = p - cameraPosition; float away = length( to );
          vec3 across = cross( sun, to / away ); float slant = length( across );
          light = look.x * smoothstep( .12, .45, slant ) // from its end it would be a wall of light
            * smoothstep( wide * 1.2, wide * 4., away * slant ) // the balloon can fly through one
            * ( 1. - smoothstep( far * .45, far, away ) )
            * mix( ${SUNBEAMS.behind.toFixed(2)}, 1., pow( max( dot( to / away, sun ) * .5 + .5, 0. ), 2. ) ); // brighter towards the sun
          gl_Position = projectionMatrix * viewMatrix * vec4( p + across / max( slant, .001 ) * at.x * wide, 1. );
        }`,
      fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 at; varying float light, own; ${DITHERED}
        void main() {
          float body = 1. - at.x * at.x; body *= body * ( .8 + .2 * sin( at.x * 7. + own * 40. ) );
          float along = smoothstep( 0., .12, at.y ) * ( 1. - smoothstep( .65, 1., at.y ) );
          gl_FragColor = vec4( dithered( tint * body * along * light * power ), 1. );
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  /** After the clouds have moved. */
  update(f: Frame, sky: Sky, weather: WeatherView, seen: number, on: boolean): void {
    const { sim, u, mesh, tops, looks } = this, { sunDir } = sky, power = on ? beamsAt(sim.weather, sunDir.y) * sky.sunlight : 0;
    mesh.visible = power > 0.01;
    if (!mesh.visible) return;
    const t = tops.array, l = looks.array, far = Math.min(FAR, seen);
    let n = 0;
    for (let i = 0; i < weather.clouds.length && n < MOST; i += EVERY) {
      const c = weather.clouds[i], x = c.x - f.x, z = c.z - f.z;
      if (c.drawn < 0.05 || Math.hypot(x, z) > far + LONG) continue;
      const own = (i * 0.618) % 1, side = i % (2 * EVERY) ? 1 : -1, v = Math.hypot(c.wx, c.wz) || 1, off = side * c.size * SUNBEAMS.beside;
      const open = f.calm ? 0.6 : 0.5 + 0.5 * Math.sin(sim.time * SUNBEAMS.pace * (0.7 + 0.6 * own) + own * 40); // gaps open and close
      t.set([f.x + x - (c.wz / v) * off - f.origin.x, c.y, f.z + z + (c.wx / v) * off - f.origin.z, c.size * mix(SUNBEAMS.wide[0], SUNBEAMS.wide[1], own)], n * 4);
      l.set([open * clamp(c.drawn / c.size, 0, 1), Math.min(LONG, c.y / Math.max(0.05, sunDir.y)), own], n++ * 3);
    }
    mesh.geometry.instanceCount = n;
    tops.needsUpdate = looks.needsUpdate = true;
    u.sun.value.copy(sunDir);
    u.tint.value.copy(sky.tone.light);
    u.power.value = power * SUNBEAMS.power;
    u.far.value = far;
  }
}
