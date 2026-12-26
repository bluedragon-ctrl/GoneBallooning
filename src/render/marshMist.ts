import * as THREE from 'three';
import { CFG } from '../config';
import { MARSH } from '../data/biomes';
import { cellsWithin, mod, smooth } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import { greenHour } from '../sim/marshAir';
import type { Simulation } from '../sim/simulation';
import { DAY_SECONDS } from '../sim/time';
import { Refresh, type Frame } from './frame';
import { SPAN } from './groundMist';
import { air, mistAt } from './haze';
import type { Sky } from './sky';

const { drift: DRIFT, green: GREEN, hut: HUT } = CFG.marshMist, { cell: CELL, far: FAR, most: MOST, hours: HOURS, power: POWER, above: ABOVE } = CFG.marshMist.wisps;

/** Mist of the Marshes: its banks drift, thin wisps rise from the pools at dawn, and in some nights it is green. Where it lies and is green is in groundMist.ts, how it is drawn in haze.ts. Only a sight. */
export class MarshMist {
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly look = new Refresh(3, 30);
  private readonly search = new Refresh(3, 80);
  private hut: { x: number; y: number; z: number } | undefined;
  private readonly places = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly u = { tint: { value: new THREE.Color() }, power: { value: 0 }, t: { value: 0 }, lean: { value: new THREE.Vector2() }, origin: { value: new THREE.Vector2() } };
  private readonly at = new THREE.Vector2();
  private readonly wisps: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.InstancedBufferGeometry(), strip = new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
    g.setIndex(strip.index);
    g.setAttribute('position', strip.getAttribute('position'));
    g.setAttribute('place', this.places);
    this.wisps = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 place; uniform float t; uniform vec2 lean, origin; varying vec2 at; varying float life, own;
        void main() {
          own = place.w; at = vec2( position.x * 2., position.y );
          float age = fract( t / ( 13. + 7. * fract( own * 3.1 ) ) + own * 7.7 ), up = position.y;
          float high = ( 6. + 6. * fract( own * 5.3 ) ) * ( .45 + .55 * age ), wide = ( 5. + 6. * fract( own * 9.1 ) ) * ( .5 + .8 * up ) * ( .7 + .6 * age );
          vec3 p = vec3( place.x - origin.x, place.y + up * high + 2.5 * age, place.z - origin.y );
          p.xz += lean * ( up * up * high * .28 + age * 5. ) + vec2( sin( up * 4. + t * .5 + own * 40. ), cos( up * 3.3 + t * .4 + own * 60. ) ) * up * .9;
          vec2 side = normalize( vec2( - ( cameraPosition.z - p.z ), cameraPosition.x - p.x ) );
          p.xz += side * position.x * wide;
          float away = distance( cameraPosition, p );
          life = smoothstep( 0., .25, age ) * ( 1. - smoothstep( .55, 1., age ) ) * smoothstep( 6., 22., away ) * ( 1. - smoothstep( ${ABOVE[0].toFixed(1)}, ${ABOVE[1].toFixed(1)}, cameraPosition.y ) ) * ( 1. - smoothstep( ${(FAR * 0.65).toFixed(1)}, ${FAR.toFixed(1)}, away ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. );
        }`,
      fragmentShader: `uniform vec3 tint; uniform float power, t; varying vec2 at; varying float life, own;
        void main() {
          float up = at.y, x = at.x + .3 * sin( up * 5. - t * .3 + own * 50. );
          float body = .7 * exp( - 5. * x * x ) + .5 * exp( - 16. * pow( x - .35 * sin( up * 7. + own * 90. ), 2. ) );
          float a = body * ( 1. - at.x * at.x ) * smoothstep( 0., .3, up ) * ( 1. - smoothstep( .3, 1., up ) );
          gl_FragColor = vec4( tint, a * life * power );
        }`,
    }));
    this.wisps.frustumCulled = this.wisps.visible = false;
    this.wisps.renderOrder = 2;
    scene.add(this.wisps);
  }

  update(f: Frame, sky: Sky): void {
    const { sim, w, u } = this, { hour, weather } = sim, open = 1 - smooth(CFG.mist.calm, CFG.mist.windy, weather.wind), night = greenHour(hour) * open;
    sim.windAt(f.x, f.z, 6, w);
    air.drift.x = mod(air.drift.x + w.x * DRIFT * f.gameDt, SPAN);
    air.drift.y = mod(air.drift.y + w.z * DRIFT * f.gameDt, SPAN);
    air.green.w = GREEN.density * night * (1 - smooth(GREEN.dark[0], GREEN.dark[1], weather.dark));
    if (this.search.due(f)) this.hut = sim.landmarks.around(f.x, f.z, f.reach).find((l) => l.kind === 'hagHut');
    const { hut } = this;
    air.hut.w = hut ? HUT.density * night : 0;
    if (hut) Object.assign(air.hut, { x: hut.x - f.origin.x, y: 1, z: hut.z - f.origin.z });

    const dawn = mistAt(hour, weather.wind) * smooth(HOURS[0], HOURS[1], hour) * (1 - smooth(HOURS[2], HOURS[3], hour));
    this.wisps.visible = dawn > 0.02;
    if (!this.wisps.visible) return;
    if (this.look.due(f)) this.findPools(f);
    u.t.value = f.calm ? 0 : (sim.time + DAY_SECONDS / 2) % (3 * DAY_SECONDS); // starts again only in the evening, when none are out
    u.origin.value.set(f.origin.x, f.origin.z);
    u.lean.value.copy(this.at.set(w.x, w.z).multiplyScalar(1 / (2 + Math.hypot(w.x, w.z))));
    u.tint.value.setRGB(air.mist.x, air.mist.y, air.mist.z).lerp(sky.tone.light, 0.25);
    u.power.value = POWER * dawn;
  }

  private findPools(f: Frame): void {
    const { land } = this.sim, a = this.places.array;
    let n = 0;
    for (const [i, j] of cellsWithin(f.x, f.z, FAR, CELL)) {
      const own = chance(i * 0.618 + j * 7.13, 3), x = (i + chance(i * 0.618 + j * 7.13, 1)) * CELL, z = (j + chance(i * 0.618 + j * 7.13, 2)) * CELL;
      if (n >= MOST || land.at(x, z).site[MARSH] < 0.5 || land.ground(x, z) > -0.4) continue;
      a.set([x, 0, z, own], 4 * n++);
    }
    this.places.needsUpdate = true;
    this.wisps.geometry.instanceCount = n;
  }
}
