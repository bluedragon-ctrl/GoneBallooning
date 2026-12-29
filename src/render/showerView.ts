import * as THREE from 'three';
import { FAR_RAIN } from '../data/light';
import { mix } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Flash } from '../sim/showers';
import type { Simulation } from '../sim/simulation';
import { dither, DITHERED } from './dither';
import type { Frame } from './frame';
import type { Sky } from './sky';

const COLUMNS = 26, ROWS = 9, MOST = 4;
/** It hangs where the haze has hidden nearly all of the land, as a share of that distance. */
const PLACE = 0.9;

/** A sheet of facets, -1 to 1 across and 0 to 1 up, each with a shade of its own. */
function sheet(): THREE.BufferGeometry {
  const random = mulberry(29), position: number[] = [], shade: number[] = [];
  const spots = Array.from({ length: ROWS + 1 }, (_, j) => Array.from({ length: COLUMNS + 1 }, (_, i) => {
    const edge = i === 0 || i === COLUMNS || j === 0 || j === ROWS;
    return [(i + (edge ? 0 : (random() - 0.5) * 0.6)) / COLUMNS * 2 - 1, (j + (edge ? 0 : (random() - 0.5) * 0.6)) / ROWS];
  }));
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++) {
    const a = spots[j][i], b = spots[j][i + 1], c = spots[j + 1][i + 1], d = spots[j + 1][i];
    for (const face of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const own = random();
      for (const [x, y] of face) {
        position.push(x, y, 0);
        shade.push(own);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  return g;
}

/** Rain far away: a dark cloud with grey sheets of rain under it, which lean with the wind. All of them are one draw call. Where they stand is in sim/showers.ts. */
export class ShowerView {
  private readonly places = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly looks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2).setUsage(THREE.DynamicDrawUsage);
  private readonly u = { tint: { value: new THREE.Color() }, away: { value: 1 }, eye: { value: 0 }, time: { value: 0 }, flash: { value: new THREE.Vector4() }, ditherBy: { value: dither } };
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.InstancedBufferGeometry(), flat = sheet();
    g.setAttribute('position', flat.getAttribute('position'));
    g.setAttribute('shade', flat.getAttribute('shade'));
    g.setAttribute('place', this.places);
    g.setAttribute('look', this.looks);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      // place: angle, half its width, height, power. look: number of its own, lean
      vertexShader: `attribute float shade; attribute vec4 place; attribute vec2 look; uniform float away, eye; uniform vec4 flash; varying vec2 at; varying vec3 v; varying float lit;
        void main() {
          at = position.xy; v = vec3( shade, place.w, look.x );
          float a = place.x + ( at.x + look.y * ( 1. - at.y ) ) * place.y, high = tan( place.z ) * away;
          vec3 way = vec3( cos( a ), 0., sin( a ) );
          lit = flash.w * pow( max( dot( way, flash.xyz ), 0. ), 6. );
          gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition.x + way.x * away, mix( - 2., eye + high, at.y ), cameraPosition.z + way.z * away, 1. );
        }`,
      fragmentShader: `uniform vec3 tint; uniform float time; varying vec2 at; varying vec3 v; varying float lit; ${DITHERED}
        void main() {
          float x = at.x * 9. + v.z * 40., sides = 1. - smoothstep( .45, 1., abs( at.x + .1 * sin( at.y * 7. + v.z * 9. ) ) );
          float wave = .05 * sin( x * .9 ) + .035 * sin( x * 2.3 + 1. );
          float cloud = smoothstep( .44, .54, at.y + wave ) * ( 1. - smoothstep( .6, .92, at.y + wave ) );
          float streaks = .62 + .2 * sin( x * 1.7 + time ) + .18 * sin( x * 4.1 - time * 1.6 );
          float rain = streaks * smoothstep( 0., .22, at.y ) * ( 1. - smoothstep( .5, .6, at.y + wave ) );
          float a = max( cloud * ${FAR_RAIN.cloud.toFixed(2)}, rain * ${FAR_RAIN.rain.toFixed(2)} ) * sides * v.y * ( .84 + .32 * v.x );
          gl_FragColor = vec4( dithered( tint * ( .94 + .12 * v.x ) + vec3( .76, .8, 1. ) * lit * ( .35 + .65 * cloud ) ), min( a, 1. ) );
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = -0.5; // after land and water, before clouds
    scene.add(this.mesh);
  }

  /** After the sky. flash = the light of lightning that is drawn now. */
  update(f: Frame, camera: THREE.Camera, sky: Sky, seen: number, flash: Flash): void {
    const { sim, u, mesh, places, looks } = this, { sunDir } = sky;
    const all = sim.showers.at(sim.spell, sim.time, Math.atan2(-sunDir.z, -sunDir.x));
    mesh.visible = all.some((s) => s.power > 0.01);
    if (!mesh.visible) return;
    const n = mesh.geometry.instanceCount = Math.min(MOST, all.length);
    for (let i = 0; i < n; i++) {
      const s = all[i];
      places.setXYZW(i, s.angle, s.wide / 2, s.high, s.power);
      looks.setXY(i, s.own, (s.own - 0.5) * 0.3);
    }
    places.needsUpdate = looks.needsUpdate = true;
    const [r, g, b] = FAR_RAIN.tint.map((v, i) => mix(v, FAR_RAIN.snow[i], sim.snow)), h = sky.tone.horizon;
    u.tint.value.setRGB(h.r * r, h.g * g, h.b * b);
    u.away.value = PLACE * seen;
    u.eye.value = camera.position.y;
    u.time.value = f.calm ? 0 : (sim.time * 0.12) % (Math.PI * 200);
    u.flash.value.set(Math.cos(flash.angle), 0, Math.sin(flash.angle), flash.power);
  }
}
