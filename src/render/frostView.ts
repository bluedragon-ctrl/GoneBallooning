import * as THREE from 'three';
import { CFG } from '../config';
import { clamp, mix, smooth, TAU } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import type { CameraRig, View } from './cameraRig';
import type { Frame } from './frame';
import type { Sky } from './sky';

const CRYSTALS = 170;
/** Outside the basket the frost is thinner, and in the looking glass and the camera there is none. */
const STRENGTH: Record<View, number> = { basket: 1, balloon: 0.65, glass: 0, camera: 0 };

/** Frost that belongs to a height, 0 to 1. Full where even a full blast climbs no further. */
export function frostAt(y: number): number {
  const { from } = CFG.frost;
  return clamp((y - from) / (CFG.flight.thinAir.high - from), 0, 1);
}

/** Frost follows the height slowly. A blast of the burner melts some of it, but only for a moment, however long it burns. */
export class Frost {
  private grown: number;
  private warmth = 0;
  private used = 0;

  /** cold = frost that does not come from the height, 0 to 1. The stronger of both counts. */
  constructor(y: number, cold = 0) {
    this.grown = Math.max(frostAt(y), cold);
  }

  get amount(): number {
    return this.grown * (1 - CFG.frost.blastMelts * clamp(this.warmth - this.used, 0, 1));
  }

  update(y: number, power: number, dt: number, cold = 0): void {
    const { growSeconds, meltSeconds, blastSeconds } = CFG.frost;
    this.grown += clamp(Math.max(frostAt(y), cold) - this.grown, -dt / meltSeconds, dt / growSeconds);
    const blast = smooth(0.85, 1, power); // staying level up here takes most of the burner, so only more than that counts
    this.warmth += (blast - this.warmth) * (1 - Math.exp(-dt * 1.5));
    this.used += (blast - this.used) * (1 - Math.exp(-dt / blastSeconds));
  }
}

/** Ice crystals that grow from the edges of the picture high up, corners first. All one mesh, drawn over everything else. */
export class FrostView {
  private readonly frost: Frost;
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = { amount: { value: 0 }, strength: { value: 1 }, aspect: { value: 1 }, tint: { value: new THREE.Color() } };
  private readonly day = new THREE.Color('#f4fbff');
  private readonly ice = new THREE.Color();
  private readonly night = new THREE.Color('#5f82bd');

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.frost = new Frost(sim.balloon.y);
    this.mesh = new THREE.Mesh(crystals(), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      // edge: a point on the edge of the picture. root and out: from there, in half heights of the picture (half widths if it is upright)
      vertexShader: `attribute vec2 edge,root,out2;attribute vec3 look;uniform float amount,aspect;varying vec2 v;
        void main(){
          float s=smoothstep(look.x,look.x+${SPAN},amount);
          v=vec2(look.y,look.z*min(1.,s*4.));
          gl_Position=vec4(edge+(root+out2*s)*min(1.,aspect)/vec2(aspect,1.),0.,1.);
        }`,
      fragmentShader: 'uniform vec3 tint;uniform float strength;varying vec2 v;void main(){gl_FragColor=vec4(tint*v.x,v.y*strength);}',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
    scene.add(this.mesh);
  }

  update(f: Frame, rig: CameraRig, camera: THREE.PerspectiveCamera, sky: Sky): void {
    const { frost, uniforms: u } = this;
    frost.update(f.y, this.sim.balloon.power, f.gameDt);
    u.amount.value = frost.amount;
    u.strength.value = STRENGTH[rig.view];
    this.mesh.visible = u.amount.value > 0.005 && u.strength.value > 0;
    if (!this.mesh.visible) return;
    u.aspect.value = camera.aspect;
    u.tint.value.copy(sky.tone.horizon).lerp(this.ice.lerpColors(this.night, this.day, f.daylight), 0.75);
  }
}

/** Part of the frost's whole growth that one shard takes. */
const SPAN = 0.3;

/** Feathers of ice: a long shard with smaller ones to both sides, each of two facets. */
function crystals(): THREE.BufferGeometry {
  const random = mulberry(29), between = (a: number, b: number) => a + random() * (b - a);
  const edge: number[] = [], root: number[] = [], out: number[] = [], look: number[] = [];
  const shard = (ex: number, ey: number, rx: number, ry: number, angle: number, length: number, width: number, at: number, dense = 1) => {
    const c = Math.cos(angle), s = Math.sin(angle), belly = length * between(0.25, 0.45), clear = between(0.75, 1) * dense;
    for (const side of [-1, 1]) {
      const shade = side < 0 ? between(0.93, 1) : between(0.72, 0.84);
      for (const [along, across, alpha] of [[0, 0, 0.8], [belly, side * width, 0.5], [length, 0, 0.3]]) {
        edge.push(ex, ey);
        root.push(rx, ry);
        out.push(c * along - s * across, s * along + c * across);
        look.push(Math.min(at, 1 - SPAN), shade, alpha * clear);
      }
    }
  };
  for (let i = 0; i < CRYSTALS; i++) {
    const side = i % 4, k = between(-1, 1), t = Math.sign(k) * Math.abs(k) ** 0.7, corner = smooth(0.35, 1, Math.abs(t)); // crowded towards the corners
    const [ex, ey] = side === 0 ? [t, -1] : side === 1 ? [1, t] : side === 2 ? [t, 1] : [-1, t];
    const inward = [0.25, 0.5, 0.75, 0][side] * TAU, lean = side === 0 || side === 3 ? t : -t; // towards the middle of the picture
    const angle = inward + lean * between(0.1, 0.75) + between(-0.25, 0.25);
    const length = mix(0.14, 0.42, corner ** 2) * between(0.55, 1.15), at = (1 - corner) * 0.4 + between(0, 0.45);
    shard(ex, ey, 0, 0, angle + between(-0.3, 0.3), length * 0.8, length * between(0.3, 0.45), at, 0.35); // a thin sheet of ice behind the feather
    shard(ex, ey, 0, 0, angle, length, length * between(0.07, 0.12), at);
    const branches = Math.round(mix(2, 5, corner));
    for (let j = 0; j < branches; j++) {
      const way = (j + 0.7) / (branches + 0.7), l = length * 0.5 * (1 - way * 0.75) * between(0.7, 1.1);
      shard(ex, ey, Math.cos(angle) * length * way, Math.sin(angle) * length * way, angle + (j % 2 ? 1 : -1) * TAU / 6, l, l * 0.17, at + SPAN * way * 0.7);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((edge.length / 2) * 3), 3)); // three.js counts the points by it
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 2));
  g.setAttribute('root', new THREE.Float32BufferAttribute(root, 2));
  g.setAttribute('out2', new THREE.Float32BufferAttribute(out, 2));
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 3));
  return g;
}
