import * as THREE from 'three';
import { SITES } from '../data/biomes';
import { smooth, TAU } from '../sim/math';
import type { PlacedSite } from '../sim/land';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import { glowShells } from './geometry';
import { airLight } from './stage';

const DELL = SITES.findIndex((s) => s.name === 'Birch dell');
const EACH = 8, DELLS = 4, FAR = 900;
/** They stay this close to the middle of the pool, metres, and go with this part of the wind there. */
const REACH = 16, DRIFT = 0.3;

/** Pale lights over the pools of birch dells on clear nights. They drift with the wind at their place. Only decoration. */
export class Wisps {
  private readonly cores = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: '#eefcff' }), EACH * DELLS);
  private readonly halos = new THREE.InstancedMesh(glowShells(14), airLight('#7fc8ff'), EACH * DELLS);
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };
  /** Place of each light from the middle of its pool. */
  private readonly at = Array.from({ length: EACH * DELLS }, (_, i) => ({ x: REACH * Math.sqrt(((i % EACH) + 0.5) / EACH) * Math.cos(i * 2.4), z: REACH * Math.sqrt(((i % EACH) + 0.5) / EACH) * Math.sin(i * 2.4) }));
  private readonly look = new Refresh(3, 80);
  private dells: readonly PlacedSite[] = [];

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    for (const m of [this.cores, this.halos]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  update(f: Frame): void {
    const { sim, cores, halos, dummy, w } = this, night = (1 - smooth(0.12, 0.35, f.daylight)) * (1 - smooth(0.2, 0.4, sim.weather.dark));
    cores.count = halos.count = 0;
    if (night < 0.02) return;
    if (this.look.due(f)) this.dells = sim.land.sitesAround(f.x, f.z).filter((s) => s.type === DELL && Math.hypot(s.x - f.x, s.z - f.z) < FAR).slice(0, DELLS);
    (halos.material as THREE.MeshBasicMaterial).opacity = 0.022 * night;
    this.dells.forEach((d, n) => {
      sim.windAt(d.x, d.z, 2, w);
      for (let i = 0; i < EACH; i++) {
        const p = this.at[n * EACH + i], own = i * 1.7 + d.x, t = f.calm ? 0 : sim.time;
        p.x += (w.x * DRIFT + 0.25 * Math.sin(t * 0.31 + own)) * f.gameDt;
        p.z += (w.z * DRIFT + 0.25 * Math.cos(t * 0.27 + own)) * f.gameDt;
        const r = Math.hypot(p.x, p.z);
        if (r > REACH) { // gone out; lights up again on the side the wind comes from
          const a = Math.atan2(-w.z, -w.x) + Math.sin(own + t) * TAU * 0.2;
          p.x = 0.98 * REACH * Math.cos(a);
          p.z = 0.98 * REACH * Math.sin(a);
        }
        const size = night * (1 - smooth(0.7 * REACH, REACH, r)) * (0.8 + 0.2 * Math.sin(t * 1.3 + own));
        if (size < 0.02) continue;
        dummy.position.set(d.x + p.x - f.origin.x, 1.9 + (i % 4) * 0.7 + 0.5 * Math.sin(t * 0.5 + own), d.z + p.z - f.origin.z);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        cores.setMatrixAt(cores.count++, dummy.matrix);
        dummy.scale.setScalar(1.8 * size);
        dummy.updateMatrix();
        halos.setMatrixAt(halos.count++, dummy.matrix);
      }
    });
    cores.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = true;
  }
}
