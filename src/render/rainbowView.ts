import * as THREE from 'three';
import { SKY_BOW } from '../data/light';
import { clamp, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { nightAt } from '../sim/aurora';
import { skyPath } from '../sim/sun';
import { dayAt } from '../sim/time';
import type { Frame } from './frame';
import type { Sky } from './sky';

/** The ring is drawn this many metres away, so that the balloon and what is close hide it. */
const AWAY = 120;
const SEGMENTS = 72, DEGREE = Math.PI / 180, [INNER, OUTER] = SKY_BOW.edge;
/** The sky inside a bow is a little brighter, from here on, degrees. The bow in mist is wider. */
const INSIDE = 27, MARGIN = 1;
const WHITE = new THREE.Color('#ffffff');
const vec3 = (color: string) => `vec3(${new THREE.Color(color).toArray().map((v) => v.toFixed(3)).join()})`;

/** A flat ring around the point opposite the sun, seen from its middle axis. x, y = place on it, z = degrees from that point. */
function ring(): THREE.BufferGeometry {
  const radii = [INSIDE, INNER - MARGIN, OUTER + MARGIN], position: number[] = [], degrees: number[] = [], index: number[] = [];
  for (const d of radii) for (let i = 0; i <= SEGMENTS; i++) {
    const a = (i / SEGMENTS) * TAU, r = Math.tan(d * DEGREE);
    position.push(r * Math.cos(a), r * Math.sin(a), 0);
    degrees.push(d);
  }
  for (let k = 0; k + 1 < radii.length; k++) for (let i = 0; i < SEGMENTS; i++) {
    const a = k * (SEGMENTS + 1) + i, b = a + SEGMENTS + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('degrees', new THREE.Float32BufferAttribute(degrees, 1));
  g.setIndex(index);
  return g;
}

/** The bow in the sky after rain, its pale sister by moonlight, and the white bow in mist. One mesh for all, because no two stand at once. When rain has gone is in sim/showers.ts. Photos do not recognise it (decided by the user). */
export class RainbowView {
  private readonly u = { power: { value: 0 }, colours: { value: 1 }, wide: { value: 0 }, above: { value: 0 }, tint: { value: new THREE.Color() } };
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private shown = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const { bands, room } = SKY_BOW;
    this.mesh = new THREE.Mesh(ring(), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute float degrees; varying float at; varying vec3 way;
        void main() { at = degrees; vec4 p = modelMatrix * vec4( position, 1. ); way = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }`,
      // above = metres from the eye down to the ground: below the horizon drops need room before it
      fragmentShader: `uniform float power, colours, wide, above; uniform vec3 tint; varying float at; varying vec3 way;
        void main() {
          float v = ( at - ${INNER.toFixed(2)} ) / ${(OUTER - INNER).toFixed(2)}, n = clamp( v, 0., .999 ) * ${bands.length.toFixed(1)};
          float step1 = floor( n ) + smoothstep( .7, 1., fract( n ) ); // clear bands with narrow soft borders
          vec3 c = ${vec3(bands[0])};
          ${bands.slice(1).map((b, i) => `c = mix( c, ${vec3(b)}, clamp( step1 - ${i.toFixed(1)}, 0., 1. ) );`).join('\n          ')}
          float body = smoothstep( -.12, .12, v ) * ( 1. - smoothstep( .9, 1.14, v ) );
          float inside = .1 * smoothstep( ${INSIDE.toFixed(1)}, ${INNER.toFixed(1)}, at ) * ( 1. - smoothstep( -.1, .15, v ) );
          float white = smoothstep( ${(INNER - 2.5).toFixed(1)}, ${(INNER + 0.6).toFixed(1)}, at ) * ( 1. - smoothstep( ${(INNER + 0.9).toFixed(1)}, ${(OUTER + MARGIN).toFixed(1)}, at ) );
          float down = - normalize( way ).y, space = down > .001 ? above / down : 1e4;
          white *= smoothstep( .02, .16, down ); // the mist lies below
          float a = mix( body + inside, white, wide ) * power * smoothstep( ${room[0].toFixed(1)}, ${room[1].toFixed(1)}, space );
          gl_FragColor = vec4( mix( tint, c * tint, colours * smoothstep( -.12, .05, v ) ), a );
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 2.5; // before clouds and sunbeams
    scene.add(this.mesh);
  }

  /** mist = how strongly the shadow on the mist shows, 0 to 1. */
  update(f: Frame, camera: THREE.Camera, sky: Sky, mist: number): void {
    const { sim, u, mesh } = this, { sunDir: s } = sky, { up } = skyPath(sim.hour);
    const gone = sim.showers.clearing(sim.spell, sim.time), rain = gone && gone * (1 - sim.snow); // the snow share is only asked for when it counts
    const lit = up ? 1 : smooth(SKY_BOW.moonLit[0], SKY_BOW.moonLit[1], sim.nightSky.moonLit(nightAt(sim.time)));
    const bow = (up ? SKY_BOW.sun : SKY_BOW.moon * lit) * rain * clamp((up ? sky.sunlight : sky.moonlight) / 0.7, 0, 1);
    const white = up && !rain && mist && sim.showers.fogbow(dayAt(sim.time)) ? SKY_BOW.mist * mist : 0;
    this.shown += (Math.max(bow, white) - this.shown) * (1 - Math.exp(-1.5 * f.dt));
    mesh.visible = this.shown > 0.005;
    if (!mesh.visible) return;
    u.power.value = this.shown;
    if (bow || white) {
      u.wide.value = white > bow ? 1 : 0;
      u.colours.value = white > bow ? 0 : up ? 1 : 0.3;
    }
    if (up) u.tint.value.copy(sky.tone.light).lerp(WHITE, 0.6);
    else u.tint.value.set(SKY_BOW.pale);
    const { x, y, z } = camera.position;
    u.above.value = Math.max(1, y - sim.land.surface(x + f.origin.x, z + f.origin.z));
    mesh.position.set(x - s.x * AWAY, y - s.y * AWAY, z - s.z * AWAY);
    mesh.scale.setScalar(AWAY);
    mesh.lookAt(x, y, z);
  }
}
