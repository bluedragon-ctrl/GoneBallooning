import * as THREE from 'three';
import { BIOMES } from '../data/biomes';
import { mix, smooth, TAU } from '../sim/math';
import { patchAt } from '../sim/patches';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

const SNOW = BIOMES.findIndex((b) => b.name === 'Snowfield');
const COUNT = 420, KNOTS = 13;
/** Heights above the ground, and how far around the balloon it drifts: more from higher up. */
const LOW = [0.4, 2.2] as const, NEAR = 60, FAR = 330;
/** How long a streak is, in knots of its path. */
const LONG = 6;
/** The wind in which snow begins to drift, and in which all of it does, m/s. */
const WIND = [0.6, 2.2] as const;
/** From these heights on it fades: from high up it is only a shimmer. */
const FADES = [160, 340] as const;

/** Over fresh snow it is a shade darker, or it would not show; over snow packed by the wind, and over stones, it is white. */
const SHADE = [0.66, 0.78, 0.87] as const, WHITE = [1, 1, 1] as const, FRESH = 1;

interface Drift { tone: readonly [number, number, number]; age: number; life: number; strength: number; half: number; path: Float32Array }

/** Snow that the wind blows low over the ground of the Snowfield. Each streak runs along a path worked out once, from the wind at the ground. Only a sight. */
export class SnowDrift {
  /** Four corners by two triangles for each of the LONG pieces of a streak. */
  private readonly pos = new Float32Array(COUNT * LONG * 18);
  private readonly color = new Float32Array(COUNT * LONG * 24);
  private readonly all: Drift[] = Array.from({ length: COUNT }, (_, i) => ({ tone: WHITE, age: 0, life: (i / COUNT) * 2, strength: 0, half: 1, path: new Float32Array(KNOTS * 3) }));
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly knots = new Float32Array((LONG + 1) * 6);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.color, 4));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { sim, mesh, pos, color, knots } = this, up = f.y - Math.max(0, sim.land.ground(f.x, f.z)), seen = 1 - smooth(FADES[0], FADES[1], up);
    mesh.visible = false;
    if (f.calm || seen === 0) return;
    pos.fill(0);
    this.all.forEach((s, i) => {
      if ((s.age += f.gameDt) > s.life) this.begin(s, f, up);
      if (!s.strength) return;
      mesh.visible = true;
      // the head runs along the path, the tail follows some knots behind
      const head = (s.age / s.life) * (KNOTS - 1), alpha = s.strength * Math.sin((s.age / s.life) * Math.PI), { path } = s;
      for (let k = 0; k <= LONG; k++) {
        const at = Math.min(KNOTS - 1.001, Math.max(0, head - LONG + k)), j = Math.floor(at), q = at - j, a = j * 3;
        const dx = path[a + 3] - path[a], dz = path[a + 5] - path[a + 2], l = Math.hypot(dx, dz) || 1, half = s.half * (k === LONG ? 0.05 : k / LONG);
        const x = mix(path[a], path[a + 3], q) - f.origin.x, y = mix(path[a + 1], path[a + 4], q), z = mix(path[a + 2], path[a + 5], q) - f.origin.z;
        knots.set([x - (dz / l) * half, y, z + (dx / l) * half, x + (dz / l) * half, y, z - (dx / l) * half], k * 6);
      }
      for (let k = 0; k < LONG; k++) {
        const o = (i * LONG + k) * 18, c = (i * LONG + k) * 24, b = k * 6;
        [0, 3, 6, 6, 3, 9].forEach((from, v) => {
          for (let n = 0; n < 3; n++) pos[o + v * 3 + n] = knots[b + from + n];
          color.set([...s.tone, alpha * Math.sqrt((from < 6 ? k : k + 1) / LONG)], c + v * 4);
        });
      }
    });
    if (!mesh.visible) return;
    mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.color.needsUpdate = true;
    mesh.material.color.set('#ffffff').multiplyScalar(mix(0.4, 1, f.daylight));
    mesh.material.opacity = 0.95 * seen;
  }

  /** A new streak at a random place, if there is snow and enough wind. */
  private begin(s: Drift, f: Frame, up: number): void {
    const { sim, w } = this, r = mix(NEAR, FAR, smooth(10, 150, up)) * Math.sqrt(Math.random()), a = Math.random() * TAU;
    let x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
    s.age = 0;
    s.life = 10 + Math.random() * 5;
    s.strength = 0;
    const l = sim.land.at(x, z);
    if (l.biome[SNOW] < 0.5 || l.h < 0.5) return;
    s.tone = patchAt(sim.land.noise, BIOMES[SNOW].patches!, x, z) <= FRESH ? SHADE : WHITE;
    const step = s.life / (KNOTS - 1), above = mix(LOW[0], LOW[1], Math.random());
    for (let k = 0; k < KNOTS; k++) {
      const h = sim.land.surface(x, z);
      s.path.set([x, h + above, z], k * 3);
      sim.windAt(x, z, h + above, w);
      if (!k) s.strength = smooth(WIND[0], WIND[1], Math.hypot(w.x, w.z));
      x += w.x * step;
      z += w.z * step;
    }
    s.half = (0.3 + Math.random() * 0.6) * mix(1, 2.2, smooth(30, 200, up));
  }
}
