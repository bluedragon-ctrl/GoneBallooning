import * as THREE from 'three';
import type { BodyKind } from '../data/animals';
import type { Animal } from '../sim/animals';
import { clamp, mix, smooth, turn } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { buildAnimal, type AnimalModel } from './animals/models';
import { Crowd } from './crowd';
import type { Frame } from './frame';
import { glowShells } from './geometry';
import { airLight, crowdMaterial, crowdShine } from './stage';

/** How far the head goes down to eat, how high it bounds when running, and whether it leans with the slope. */
const POSE: Record<BodyKind, { eat: number; bound: number; lean: boolean }> = {
  deer: { eat: -1.9, bound: 0.37, lean: true },
  crane: { eat: -1.9, bound: 0.37, lean: false },
  stork: { eat: -1.75, bound: 0.3, lean: false },
  horse: { eat: -1.38, bound: 0.3, lean: true },
  sheep: { eat: -1.05, bound: 0.15, lean: true },
  hare: { eat: -0.5, bound: 0.4, lean: true },
  boar: { eat: -0.45, bound: 0.16, lean: true },
  fox: { eat: -0.9, bound: 0.3, lean: true },
  bear: { eat: -0.8, bound: 0.2, lean: true },
  antlered: { eat: -0.55, bound: 0, lean: true },
  tortoise: { eat: -0.75, bound: 0, lean: true },
  tree: { eat: 0, bound: 0, lean: false },
};
/** A resting tortoise lies on the ground with its legs drawn in, metres. */
const LIES = 2.4;

/** The ground where an animal stands: its height, and its slope along the animal. */
interface Footing { x: number; z: number; dir: number; y: number; slope: number }
type Shown = AnimalModel & { pose: number; rest: number; on: Footing };

/** Draws the animals of the simulation. */
export class AnimalView {
  private readonly shown = new Map<Animal, Shown>();

  private readonly crowd: Crowd;
  /** Marks that shine, and the soft light around their animal. */
  private readonly lights: Crowd;
  private readonly halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.crowd = new Crowd(scene, crowdMaterial, true);
    this.lights = new Crowd(scene, crowdShine, false);
    this.halo = new THREE.Mesh(glowShells(16), airLight('#4fc3e8'));
    this.halo.visible = false;
    scene.add(this.halo);
  }

  update(f: Frame): void {
    const alive = new Set<Animal>(), { crowd, lights, halo } = this;
    crowd.start();
    lights.start();
    halo.visible = false;
    for (const h of this.sim.wildlife.herds) for (const a of h.all) {
      alive.add(a);
      let m = this.shown.get(a);
      if (!m) {
        m = { ...buildAnimal(a.id, a.species), pose: 0, rest: 1, on: { x: NaN, z: NaN, dir: 0, y: 0, slope: 0 } };
        this.shown.set(a, m);
      }
      this.pose(a, m, f);
      crowd.add(m.root);
      if (m.glow) {
        m.root.matrixWorld.decompose(m.glow.position, m.glow.quaternion, m.glow.scale);
        m.glow.position.y += m.body.position.y * a.species.size;
        m.glow.rotateZ(m.body.rotation.z);
        lights.add(m.glow);
      }
      if (m.headGlow) {
        m.neck.matrixWorld.decompose(m.headGlow.position, m.headGlow.quaternion, m.headGlow.scale);
        lights.add(m.headGlow);
      }
      if (!a.species.glows) continue;
      halo.material.color.set(a.species.glows);
      halo.visible = f.daylight < 0.95;
      halo.material.opacity = (1 - f.daylight) * 0.026 * (a.species.shine ?? 1);
      halo.position.copy(m.root.position).setY(m.root.position.y + (a.species.top ?? 3) * 0.65);
      halo.scale.setScalar(13);
    }
    crowd.finish();
    lights.finish();
    for (const a of this.shown.keys()) if (!alive.has(a)) this.shown.delete(a); // geometry is shared per species
  }

  /** Puts the animal where it is and turns it. half = half its length for the slope, 0 if it does not lean. Most animals stand still, so the ground is remembered. */
  private stand(a: Animal, m: Shown, f: Frame, half: number): Footing {
    const { land } = this.sim, { on } = m, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), dir = turn(a.pdir, a.dir, f.alpha);
    if (x !== on.x || z !== on.z || dir !== on.dir) {
      const c = Math.cos(dir) * half, s = Math.sin(dir) * half;
      Object.assign(on, { x, z, dir, y: land.ground(x, z), slope: half ? Math.atan2(land.ground(x + c, z - s) - land.ground(x - c, z + s), 2 * half) : 0 });
    }
    m.root.position.set(x - f.origin.x, on.y, z - f.origin.z);
    m.root.rotation.y = dir;
    return on;
  }

  private pose(a: Animal, m: Shown, f: Frame): void {
    if (a.species.body === 'tortoise') return this.poseTortoise(a, m, f);
    if (a.species.body === 'tree') return this.poseTree(a, m, f);
    const how = POSE[a.species.body];
    const on = this.stand(a, m, f, how.lean ? 1 : 0), run = smooth(3, 8, a.speed), w = Math.min(1, a.speed), wave = Math.sin(a.stride);
    const hop = m.leap ? smooth(0.4, 1.2, a.speed) * a.species.size : run;
    m.root.position.y = on.y - 0.05 + Math.abs(wave) * hop * how.bound;
    if (m.leap) {
      m.leap.visible = a.speed > 0.6;
      m.body.visible = !m.leap.visible;
      m.leap.rotation.z = 0.22 * Math.sin(2 * a.stride);
      m.glow?.children.forEach((g, i) => { g.visible = m.leap!.visible === (i === 1); });
    }
    m.body.rotation.z = clamp(on.slope, -0.5, 0.5) + (how.lean ? wave * run * 0.13 : 0);
    m.legs.forEach((l, i) => {
      const shift = run > 0.5 ? (i > 1 ? 2.6 : 0) + (i % 2) * 0.4 : i === 0 || i === 3 ? 0 : Math.PI;
      l.rotation.z = w * (0.36 + run * 0.5) * Math.sin(a.stride + shift);
    });
    const want = a.state === 'graze' ? how.eat + (f.calm ? 0 : 0.08 * Math.sin(f.t * 2.4 + a.x)) : a.state === 'run' ? -0.3 : 0.03 * Math.sin(f.t + a.x);
    m.pose += (want - m.pose) * Math.min(1, f.dt * 2.6);
    m.neck.rotation.z = m.pose;
    m.neck.rotation.y = a.state === 'look' ? Math.sin(f.t * 0.5 + a.z) * 0.4 : 0;
  }

  /** At rest it looks like any old tree. Then its eyes open, the roots come out as legs and its boughs sink down as arms. */
  private poseTree(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 0), walk = Math.min(1, a.speed * 1.5), wave = Math.sin(a.stride);
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / 1.6));
    const sleeps = m.rest > 0.8, up = smooth(0, 0.8, m.rest);
    m.root.position.y = on.y - 0.1 + 0.15 * Math.abs(wave) * walk;
    m.asleep!.visible = sleeps;
    m.body.visible = !sleeps;
    // both figures hold their boughs up at the moment they change places
    m.body.rotation.set(0.035 * wave * walk, 0, f.calm ? 0 : 0.012 * Math.sin(f.t * 0.7));
    m.legs.forEach((l, i) => { l.rotation.z = 0.32 * walk * (i ? -wave : wave); });
    m.arms!.forEach((arm, i) => { arm.rotation.set((i ? 1 : -1) * 1.9 * up, 0, (i ? 1 : -1) * 0.22 * wave * walk * (1 - up)); });
  }

  /** At rest it is a low hill with a tree; then it stands up, puts out its head and legs, and goes. */
  private poseTortoise(a: Animal, m: Shown, f: Frame): void {
    const on = this.stand(a, m, f, 4);
    m.rest += ((a.state === 'graze' ? 1 : 0) - m.rest) * (1 - Math.exp(-f.gameDt / 2.5));
    const up = 1 - m.rest, breath = f.calm ? 0 : 0.05 * Math.sin(f.t * 0.8);
    m.root.position.y = on.y - 0.1;
    m.body.position.y = -LIES * m.rest + breath + 0.1 * Math.abs(Math.sin(a.stride)) * up;
    m.body.rotation.z = clamp(on.slope, -0.3, 0.3);
    m.body.rotation.x = 0.03 * Math.sin(a.stride) * up;
    m.legs.forEach((l, i) => {
      l.rotation.z = 0.3 * Math.min(1, a.speed * 2.5) * Math.sin(a.stride + (i === 0 || i === 3 ? 0 : Math.PI));
      l.position.y = 2.3 + (LIES - 0.35) * m.rest;
      l.scale.setScalar(1 - 0.35 * m.rest);
    });
    m.pose = POSE.tortoise.eat * m.rest;
    m.neck.position.x = 5.2 - 3.4 * m.rest;
    m.neck.scale.setScalar(1 - 0.35 * m.rest);
    m.neck.rotation.z = m.pose + breath;
    m.neck.rotation.y = up * (f.calm ? 0 : 0.35 * Math.sin(f.t * 0.3 + a.left * 0.05));
  }
}
