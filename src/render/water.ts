import * as THREE from 'three';
import { CFG } from '../config';
import { SITES } from '../data/biomes';
import type { Land, PlacedSite } from '../sim/land';
import { TAU } from '../sim/math';
import { Refresh, type Frame } from './frame';

const S = CFG.world.chunk;
/** At most this many dark pools are drawn dark, and bright ones bright, the nearest ones, up to this distance. */
const POOLS = 12, POOLS_FAR = 1500, DARK = 'vec3(.5, .5, .5)', BRIGHT = 'vec3(.62, 1.06, 1.03)';

/**
 * Waves lift and lower the shoreline. From far away that makes flat shores, above all marshes, flicker. So with
 * distance the surface is drawn where still water would be, while its facets keep the light of the waves.
 */
const STILL = `#include <project_vertex>
vec3 still = vec3(transformed.x, transformed.y * (1. - smoothstep(80., 300., -mvPosition.z)), transformed.z);
gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(still, 1.);
poolAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xz;`;
const DARKEN = `#include <color_fragment>
for (int i = 0; i < ${POOLS}; i++) diffuseColor.rgb *= mix(mix(${DARK}, ${BRIGHT}, pools[i].w), vec3(1.), pools[i].z > 0. ? smoothstep(.9, 1.1, distance(poolAt, pools[i].xy) / pools[i].z) : 1.);`;

/** The surface of all lakes and rivers: one square that is repeated in every chunk with water. */
export class Water {
  readonly material = new THREE.MeshPhongMaterial({ color: '#4fa3a8', specular: '#a8896a', shininess: 30, flatShading: true, transparent: true, opacity: 0.88 });
  private readonly geometry: THREE.BufferGeometry;
  private readonly place = new THREE.Matrix4();
  /** Where dark pools lie, near the drawing origin, their radius, and 1 for bright ones. */
  private readonly pools = { value: Array.from({ length: POOLS }, () => new THREE.Vector4()) };
  private readonly look = new Refresh(3, 150);
  private near: PlacedSite[] = [];

  constructor() {
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.pools = this.pools;
      shader.vertexShader = 'varying vec2 poolAt;\n' + shader.vertexShader.replace('#include <project_vertex>', STILL);
      shader.fragmentShader = `varying vec2 poolAt;\nuniform vec4 pools[${POOLS}];\n` + shader.fragmentShader.replace('#include <color_fragment>', DARKEN);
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

  ripple(f: Frame): void {
    if (f.calm) return;
    const p = this.geometry.attributes.position as THREE.BufferAttribute, k = TAU / S;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.14 * Math.sin(f.t * 1.2 + (x * 6 + z * 3) * k) + 0.1 * Math.sin(f.t * 1.7 + (z * 8 - x * 2) * k));
    }
    p.needsUpdate = true;
  }
}
