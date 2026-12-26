import * as THREE from 'three';
import { CFG } from '../config';
import { BIOMES } from '../data/biomes';
import { SOARERS } from '../data/smallLife';
import { dryness } from '../sim/daylight';
import { strongest } from '../sim/land';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { eagle } from './animals/birds';
import { merge, part } from './geometry';
import { crowdMaterial } from './stage';

const { groups: GROUPS, birds: BIRDS, far: FAR, good: GOOD, weak: WEAK } = SOARERS, NEAR = 120;
/** Places looked at per frame while a group has no lift to circle in. The best of TRIES is taken. */
const LOOKS = 4, TRIES = 60;
/** Height above the ground where a climb begins, and where lift is judged. */
const LOW = 30;
/** Speed of the glide back down. */
const GLIDE = 2.5;

/** A bird of prey with broad, still wings, flying towards x. */
const birdParts = () => {
  const wing = (side: number) => {
    const g = new THREE.BufferGeometry(), s = side;
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      0.7, 0, 0, -0.5, 0, 0, 0.5, 0.45, 2.2 * s,
      -0.5, 0, 0, -0.45, 0.45, 2.1 * s, 0.5, 0.45, 2.2 * s,
      0.5, 0.45, 2.2 * s, -0.45, 0.45, 2.1 * s, -0.3, 0.75, 3.4 * s,
    ], 3));
    return part(g, '#4a342c', { vary: 0.3 });
  };
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.6, 0, 0, -1.7, 0, -0.55, -1.7, 0, 0.55], 3));
  return [wing(1), wing(-1), part(tail, '#6b4a38'), part(new THREE.ConeGeometry(0.28, 2.1, 5), '#3a2a26', { rot: [0, 0, -Math.PI / 2] })];
};

/** Large birds that circle upwards on still wings where the sun makes the air rise. Seen from afar, they mark the lift. */
export class Soarers {
  private readonly groups = Array.from({ length: GROUPS }, () => ({ x: 0, y: 0, z: 0, seen: 0, down: false, there: false, tries: 0, best: 0, bx: 0, bz: 0, eagles: false, birds: BIRDS }));
  private readonly mesh = new THREE.InstancedMesh(merge(birdParts()), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), GROUPS * BIRDS);
  private readonly eagles = new THREE.InstancedMesh(merge(eagle()), crowdMaterial, GROUPS * BIRDS);
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.dummy.rotation.order = 'YXZ';
    for (const m of [this.mesh, this.eagles]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  update(f: Frame): void {
    const { sim, w, dummy } = this, { land } = sim;
    this.mesh.count = this.eagles.count = 0;
    this.groups.forEach((g, n) => {
      if (!g.there) return this.seek(g, f);
      const ground = land.surface(g.x, g.z), rise = sim.sunLift(g.x, g.z, ground + LOW), away = Math.hypot(g.x - f.x, g.z - f.z);
      const stay = rise > WEAK && dryness(sim.weather.wet) > 0 && away < FAR;
      g.seen += ((stay ? 1 : 0) - g.seen) * (1 - Math.exp(-f.gameDt * 0.8));
      if (away > FAR * 1.1 || (!stay && g.seen < 0.02)) {
        g.there = false;
        g.seen = 0;
        return;
      }
      // they climb as fast as the air does, and glide back down once it no longer carries them
      sim.windAt(g.x, g.z, g.y, w);
      if (w.y < 0.3) g.down = true;
      if (g.y < ground + LOW) g.down = false;
      g.y = Math.max(ground + LOW - 1, g.y + (g.down ? -GLIDE : w.y) * f.gameDt);
      const mesh = g.eagles ? this.eagles : this.mesh;
      for (let i = 0; i < g.birds; i++) {
        const r = 15 + i * 6, a = (sim.time * 9) / r + (i * TAU) / BIRDS + n;
        dummy.position.set(g.x + Math.cos(a) * r - f.origin.x, g.y + i * 5, g.z + Math.sin(a) * r - f.origin.z);
        dummy.rotation.set(0.45, -a - Math.PI / 2, 0); // leaning into the turn
        dummy.scale.setScalar(SOARERS.size * g.seen * (1 - smooth(0.8 * FAR, FAR, away)));
        dummy.updateMatrix();
        mesh.setMatrixAt(mesh.count++, dummy.matrix);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = this.eagles.instanceMatrix.needsUpdate = true;
  }

  private seek(g: (typeof this.groups)[0], f: Frame): void {
    const { sim } = this;
    if (sim.sun.power <= 0 || !dryness(sim.weather.wet)) return;
    for (let i = 0; i < LOOKS; i++, g.tries++) {
      const a = Math.random() * TAU, r = mix(NEAR, 0.8 * FAR, Math.random()), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
      if (this.groups.some((o) => o.there && Math.hypot(o.x - x, o.z - z) < 250)) continue;
      const rise = sim.sunLift(x, z, sim.land.surface(x, z) + LOW);
      if (rise > g.best) Object.assign(g, { best: rise, bx: x, bz: z });
    }
    if (g.tries < TRIES) return;
    if (g.best > GOOD) {
      const share = SOARERS.eagles[BIOMES[strongest(sim.land.at(g.bx, g.bz).biome)].name] ?? 0;
      g.eagles = Math.random() < share;
      g.birds = g.eagles && share < 1 ? 1 : BIRDS; // where they are rare they are alone
      Object.assign(g, { there: true, down: false, x: g.bx, z: g.bz, y: sim.land.surface(g.bx, g.bz) + mix(LOW, CFG.sunLift.low, Math.random()) });
    }
    g.tries = g.best = 0;
  }
}
