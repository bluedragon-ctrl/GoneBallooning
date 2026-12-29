import * as THREE from 'three';
import { ENVELOPE } from '../data/balloon';
import { SUN_FLARE } from '../data/light';
import { smooth, TAU } from '../sim/math';
import { toFirst } from '../sim/sight';
import type { Simulation } from '../sim/simulation';
import { isHeld, type CameraRig } from './cameraRig';
import { dither, DITHERED } from './dither';
import { closerIn, type Frame } from './frame';
import { SUN_WIDE, type Sky } from './sky';
import type { WeatherView } from './weatherView';

/** Spots have as many sides as the sun. */
const SIDES = 9;
/** The middle of the sun and points near its rim, as shares of its radius to the right and up. One is looked at per frame. */
const POINTS = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]] as const;
const UP = new THREE.Vector3(0, 1, 0);

/** Soft glare around a sun in view, and faint spots on the line from it through the middle of the picture. Gone while something hides the sun. */
export class SunFlare {
  private readonly u = { sun: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, power: { value: 0 }, ditherBy: { value: dither } };
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly free = POINTS.map(() => 0);
  private next = 0;
  private open = 0;
  private readonly way = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly over = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.Mesh(spots(), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      // The place of the sun is worked out for the camera that draws, so photos get it right too. look: how far along the line (0 = at the sun, 1 = the middle), size in half heights, strength
      vertexShader: `attribute vec2 corner; attribute vec3 look, hue; uniform vec3 sun; varying vec2 at; varying vec4 c;
        void main() {
          vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * sun, 0. );
          if ( p.w < .01 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
          vec2 s = p.xy / p.w; float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
          float seen = 1. - smoothstep( .8, 1.3, max( abs( s.x ), abs( s.y ) ) );
          if ( look.x > 0. ) seen *= smoothstep( .1, .6, length( s ) ); // or they would lie in a heap
          at = corner; c = vec4( hue, look.z * seen );
          gl_Position = vec4( s * ( 1. - look.x ) + corner * look.y * min( 1., aspect ) / vec2( aspect, 1. ), look.x > 0. ? .5 : 0., 1. );
        }`,
      fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 at; varying vec4 c; ${DITHERED}
        void main() {
          float d = min( length( at ), 1. ), glare = pow( 1. - d, 2.5 );
          gl_FragColor = vec4( dithered( tint * c.rgb * ( c.a < 0. ? - c.a : c.a * glare ) * power ), 1. );
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 99; // over all but the frost
    scene.add(this.mesh);
  }

  update(f: Frame, rig: CameraRig, camera: THREE.Camera, sky: Sky, weather: WeatherView, on: boolean): void {
    const { u, mesh, free, way } = this, { sunDir } = sky;
    const wanted = on && sky.sunlight > 0.01 && camera.getWorldDirection(this.ahead).dot(sunDir) > 0;
    if (wanted) {
      const i = this.next++ % POINTS.length, [a, b] = POINTS[i];
      this.right.crossVectors(UP, sunDir).normalize();
      this.over.crossVectors(sunDir, this.right);
      way.copy(sunDir).addScaledVector(this.right, a * SUN_WIDE).addScaledVector(this.over, b * SUN_WIDE).normalize();
      free[i] = !isHeld(rig.view) && hitsEnvelope(f, rig.eye, way) || toFirst(this.sim, rig.eye, way, f.reach) !== null ? 0 : weather.lightThrough(rig.eye, way);
    } else free.fill(0);
    const open = free.reduce((sum, v) => sum + v, 0) / free.length;
    this.open += (open - this.open) * (1 - Math.exp(-f.dt / SUN_FLARE.seconds));
    u.power.value = this.open * sky.sunlight * (1 - SUN_FLARE.highTakes * smooth(0.25, 0.8, sunDir.y)) / closerIn(f);
    mesh.visible = on && u.power.value > 0.01;
    u.sun.value.copy(sunDir);
    u.tint.value.copy(sky.tone.light);
  }
}

/** Whether the envelope of the balloon is in the way, taken as an ellipsoid. */
export function hitsEnvelope(balloon: { x: number; y: number; z: number }, eye: THREE.Vector3, way: THREE.Vector3): boolean {
  const { low, crown, wide } = ENVELOPE, half = (crown - low) / 2;
  return passes(eye, way, balloon.x, balloon.y + low + half, balloon.z, wide, half) < 1;
}

/** How close a ray from the eye passes to the middle of an ellipsoid; below 1 it goes through. Infinity if that lies behind. */
export function passes(eye: THREE.Vector3, way: THREE.Vector3, x: number, y: number, z: number, wide: number, high: number): number {
  const ox = (x - eye.x) / wide, oy = (y - eye.y) / high, oz = (z - eye.z) / wide, dx = way.x / wide, dy = way.y / high, dz = way.z / wide;
  const t = (ox * dx + oy * dy + oz * dz) / (dx * dx + dy * dy + dz * dz);
  return t < 0 ? Infinity : Math.hypot(ox - dx * t, oy - dy * t, oz - dz * t);
}

/** The glare, and flat spots with straight sides. A strength below 0 tells the shader that a shape is flat. */
function spots(): THREE.BufferGeometry {
  const corner: number[] = [], look: number[] = [], hue: number[] = [], c = new THREE.Color();
  const shape = (along: number, size: number, power: number, color: string) => {
    c.set(color);
    for (let i = 0; i < SIDES; i++) for (const p of [null, i, i + 1]) {
      corner.push(...(p === null ? [0, 0] : [Math.sin((p / SIDES) * TAU), Math.cos((p / SIDES) * TAU)]));
      look.push(along, size, power);
      hue.push(c.r, c.g, c.b);
    }
  };
  const { size, power } = SUN_FLARE.glare;
  shape(0, size / Math.cos(Math.PI / SIDES), power, '#ffffff'); // its light ends inside the straight sides
  for (const s of SUN_FLARE.spots) shape(s.along, s.size, -s.power, s.color);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((corner.length / 2) * 3), 3)); // three.js counts the points by it
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 3));
  g.setAttribute('hue', new THREE.Float32BufferAttribute(hue, 3));
  return g;
}
