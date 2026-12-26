import * as THREE from 'three';
import { FISH, LEAPS, type SchoolKind } from '../data/fish';
import { FISH_LOOKS } from '../data/fishLooks';
import { within } from '../data/animals';
import { CFG } from '../config';
import type { Animal } from '../sim/animals';
import { dayLife, dryness } from '../sim/daylight';
import { along, type School, type Spot } from '../sim/fish';
import { fishing, type Fisher, type Flight } from '../sim/shores';
import { clamp, fade, mix, smooth, TAU, turn } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { fish, giantKoi, oldCatfish } from './animals/fish';
import { ball } from './animals/parts';
import { Refresh, type Frame } from './frame';
import { merge, type Part } from './geometry';
import { airLight, crowdMaterial } from './stage';

/** Fish bend from side to side, most at the tail. swim: where in its stroke it is, how strong the stroke is, and how far it bends into a turn. */
const SWIM = `#include <begin_vertex>
float back = .5 - position.x;
transformed.z += back * back * (swim.y * sin(swim.x - back * 3.4) + swim.z);`;
const swimming = crowdMaterial.clone();
swimming.onBeforeCompile = (shader) => {
  shader.vertexShader = 'attribute vec3 swim;\n' + shader.vertexShader.replace('#include <begin_vertex>', SWIM);
};

const GRAVITY = 9.8, RINGS = 160, DROPS = 7;
/** Splashes of eagles and of animals that dive show from this far, metres. */
const SPLASHES = 400;

/** All fish of one look, drawn in one go. */
class Bunch {
  mesh: THREE.InstancedMesh;
  private swim!: THREE.InstancedBufferAttribute;

  constructor(private readonly scene: THREE.Scene, private readonly geometry: THREE.BufferGeometry, most: number) {
    this.mesh = this.make(most);
  }

  add(place: THREE.Matrix4, light: number, phase: number, stroke: number, bend: number): void {
    const old = this.mesh, n = old.count;
    if (n === old.instanceMatrix.count) {
      const swim = this.swim;
      this.mesh = this.make(2 * n);
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      this.mesh.instanceColor!.array.set(old.instanceColor!.array);
      this.swim.array.set(swim.array);
      this.scene.remove(old);
      old.dispose();
    }
    const m = this.mesh;
    m.setMatrixAt(n, place);
    m.instanceColor!.setXYZ(n, light, light, light);
    this.swim.setXYZ(n, phase, stroke, bend);
    m.count = n + 1;
  }

  finish(): void {
    const m = this.mesh;
    m.visible = m.count > 0;
    m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = this.swim.needsUpdate = true;
  }

  private make(most: number): THREE.InstancedMesh {
    const g = this.geometry.clone(), m = new THREE.InstancedMesh(g, swimming, most);
    this.swim = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    g.setAttribute('swim', this.swim);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    m.frustumCulled = false;
    m.count = 0;
    this.scene.add(m);
    return m;
  }
}

const MODELS: Readonly<Record<string, () => Part[]>> = { oldCatfish, giantKoi };
/** Fish of large shoals are drawn with fewer facets. */
const isSmall = (k: SchoolKind) => k.many[1] > 100;

/**
 * Fish under the water: schools that swim round their loops, make way for a low balloon, jump, and leave rings where they take
 * a fly; and the giant ones, which live in the simulation like all giants. The water is drawn over them and hides them at a
 * flat angle, so one sees them best from above.
 */
export class FishView {
  private readonly bunches = new Map<string, Bunch>();
  private readonly rings: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly spot: Spot = { x: 0, z: 0, dir: 0 };
  private readonly look = new Refresh(3, 25);
  private schools: School[] = [];
  private fishers: Fisher[] = [];
  private readonly strike: Flight = { x: 0, z: 0, up: 0, low: 0, fish: 0, since: 0 };
  /** How the giant ones bend into their turns. */
  private readonly bends = new WeakMap<object, number>();

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {
    this.dummy.rotation.order = 'YZX';
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 20).rotateX(-Math.PI / 2), airLight('#d6ecef'), RINGS);
    this.drops = new THREE.InstancedMesh(merge([ball(1, '#f2f9f9', [0, 0, 0])]), crowdMaterial, 200);
    (this.rings.material as THREE.MeshBasicMaterial).opacity = 0.5;
    this.rings.setColorAt(0, this.color); // or the first frame would be drawn without colours of their own
    for (const m of [this.rings, this.drops]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  update(f: Frame): void {
    const { sim, rings, drops } = this, [, far] = FISH.far;
    for (const b of this.bunches.values()) b.mesh.count = 0;
    rings.count = drops.count = 0;
    if (this.look.due(f)) {
      this.schools = f.y < far ? sim.fishes.within(f.x, f.z, far) : [];
      this.fishers = sim.shores.eagles(f.x, f.z, SPLASHES);
    }
    for (const s of this.schools) this.drawSchool(s, f);
    for (const h of sim.wildlife.herds) if (h.giant && h.all[0].species.swims) this.drawGiant(h.all[0], f);
    this.dives(f);
    for (const b of this.bunches.values()) b.finish();
    for (const m of [rings, drops]) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
    rings.instanceColor!.needsUpdate = true;
  }

  private bunch(look: string, make: () => Part[], most: number): Bunch {
    let b = this.bunches.get(look);
    if (!b) this.bunches.set(look, (b = new Bunch(this.scene, merge(make()), most)));
    return b;
  }

  private drawSchool(s: School, f: Frame): void {
    const { sim, spot, dummy } = this, { kind: k } = s, time = sim.time, far = FISH.far[k.long > 1.8 ? 1 : 0], high = f.y - s.water;
    const see = fade(Math.hypot(s.x - f.x, s.z - f.z, high), far + s.a, 0.7);
    if (see < 0.03) return;
    this.leaps(s, f, see);
    const b = this.bunch(k.fish, () => fish(FISH_LOOKS[k.fish], isSmall(k) ? 4 : 8, isSmall(k)), isSmall(k) ? 512 : 64);
    const { within: near, by, below } = FISH.shy, shy = smooth(below[0], below[1], high) * Math.min(1, s.b / 5), t = f.calm ? 0 : time, narrow = Math.min(1, s.b / (1.4 * k.spread[1] + 0.1));
    for (let i = 0; i < s.many; i++) {
      const own = s.own + i * 1.618, a = TAU * chance(own, 1), r = Math.sqrt(chance(own, 2)), ahead = r * Math.cos(a) * k.spread[0] * Math.min(1, s.a / (1.3 * k.spread[0] + 0.1)) + 0.6 * Math.sin(t * 0.23 + own);
      const side = (r * Math.sin(a) * k.spread[1] + 0.35 * k.long * Math.sin(t * 0.31 + own * 3)) * mix(0.4, 1, narrow);
      along(s, time, ahead, spot);
      let x = spot.x + side * Math.sin(spot.dir), z = spot.z + side * Math.cos(spot.dir), dir = spot.dir + 0.13 * Math.sin(t * 0.47 + own * 5), hurry = 0;
      const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz);
      if (shy > 0 && d < near) {
        hurry = shy * (1 - d / near);
        x += (dx / (d + 0.1)) * by * hurry;
        z += (dz / (d + 0.1)) * by * hurry;
        dir = turn(dir, Math.atan2(-dz, dx), 0.8 * hurry);
      }
      // now and then one turns on its side, and its silver flank catches the light; more do as they make way
      const flash = k.silver ? smooth(0.93 - 0.5 * hurry, 1, Math.sin(t * mix(0.5, 1.1, chance(own, 3)) + own * 7)) : 0;
      dummy.position.set(x - f.origin.x, s.water - Math.min(mix(k.under[0], k.under[1], chance(own, 4)), s.deep - 0.4), z - f.origin.z);
      dummy.rotation.set(1.1 * flash, dir, 0);
      dummy.scale.setScalar(k.long * mix(0.8, 1.2, chance(own, 5)) * see);
      dummy.updateMatrix();
      b.add(dummy.matrix, mix(k.back, 1.1, flash), t * mix(5, 7, chance(own, 6)) * Math.min(1.3, 1.6 / k.long + 0.3) + own * 9, 0.42 + 0.3 * hurry, 0);
    }
  }

  /** Jumps and rings. All follow from the time, so they need no memory. */
  private leaps(s: School, f: Frame, see: number): void {
    const { sim, spot, dummy } = this, { every, lanes, jump, ring, busy, hours, high, last, wide } = LEAPS, { kind: k } = s;
    const calm = dryness(sim.weather.wet), often = calm * (hours.some((h) => within(h, sim.hour)) ? busy : 1);
    if (often < 0.02 || f.calm) return;
    for (let lane = 0; lane < lanes; lane++) {
      const own = s.own + lane * 31.7, beat = sim.time / every + chance(own, 7), n = Math.floor(beat), luck = chance(own + n * 0.731, 8), jumps = !!k.jumps && luck < jump * often;
      if (!jumps && luck > (jump + ring) * Math.min(often, 2.5)) continue;
      const age = (beat - n) * every, start = sim.time - age;
      along(s, start, (chance(own + n, 9) - 0.5) * 1.6 * k.spread[0], spot);
      const { x, z, dir } = spot, c = Math.cos(dir), q = Math.sin(dir);
      if (!jumps) {
        this.ring(x, s.water, z, age, last, wide * mix(0.5, 0.8, luck / (jump + ring)), see, f);
        continue;
      }
      const up = high * k.long + 0.3, vy = Math.sqrt(2 * GRAVITY * up), lasts = (2 * vy) / GRAVITY, go = (1.7 * k.long) / lasts, fell = age - lasts;
      this.ring(x, s.water, z, age, last, wide * 0.7, see, f);
      this.splash(x, s.water, z, age, k.long, own + n, see, f);
      if (fell >= 0) {
        this.ring(x + c * go * lasts, s.water, z - q * go * lasts, fell, last, wide, see, f);
        this.splash(x + c * go * lasts, s.water, z - q * go * lasts, fell, 1.4 * k.long, own + n + 0.5, see, f);
        continue;
      }
      dummy.position.set(x + c * go * age - f.origin.x, s.water + vy * age - 0.5 * GRAVITY * age * age, z - q * go * age - f.origin.z);
      dummy.rotation.set(0, dir, Math.atan2(vy - GRAVITY * age, go * 1.6));
      dummy.scale.setScalar(k.long * see);
      dummy.updateMatrix();
      this.bunch(k.fish, () => fish(FISH_LOOKS[k.fish], isSmall(k) ? 4 : 8, isSmall(k)), isSmall(k) ? 512 : 64).add(dummy.matrix, 1, age * 22, 0.7, 0);
    }
  }

  /** Where an eagle has struck the water, and where otters, beavers and seals went under or came up. */
  private dives(f: Frame): void {
    const { sim, strike } = this, { last, wide } = LEAPS, out = dayLife(f.daylight, sim.weather.wet);
    for (const e of out > 0.02 ? this.fishers : []) {
      const { since } = fishing(e, sim.time, strike);
      if (since < 0 || since > 2 * last) continue;
      fishing(e, sim.time - since, strike);
      this.ring(strike.x, e.y, strike.z, since, 2 * last, 2.4 * wide, 1, f);
      this.splash(strike.x, e.y, strike.z, since, 2.6, e.own, 1, f);
    }
    for (const h of sim.wildlife.herds) if (h.all[0].species.dives) for (const a of h.all) {
      const { h: ground, water } = sim.land.at(a.x, a.z), age = a.dived ?? Infinity;
      if (age > last || water - ground < 0.4 || Math.hypot(a.x - f.x, a.z - f.z) > SPLASHES) continue;
      this.ring(a.x, water, a.z, age, last, 1.4 * wide * a.size, 1, f);
      if (a.state === 'run') this.splash(a.x, water, a.z, age, 1.2, a.homeX, 1, f);
    }
  }

  /** A pair of rings that widen and fade. */
  private ring(x: number, y: number, z: number, age: number, last: number, wide: number, see: number, f: Frame): void {
    const { rings, dummy, color } = this;
    for (const late of [0, 0.5]) {
      const k = (age - late) / last;
      if (k <= 0 || k >= 1 || rings.count === RINGS) continue;
      dummy.position.set(x - f.origin.x, y + 0.2, z - f.origin.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.2 + wide * Math.sqrt(k), 1, 0.2 + wide * Math.sqrt(k));
      dummy.updateMatrix();
      rings.setMatrixAt(rings.count, dummy.matrix);
      rings.setColorAt(rings.count++, color.setScalar((1 - k) * see * mix(0.25, 1, f.daylight)));
    }
  }

  private splash(x: number, y: number, z: number, age: number, size: number, own: number, see: number, f: Frame): void {
    const { drops, dummy } = this;
    for (let i = 0; i < DROPS && drops.count < 200; i++) {
      const a = TAU * chance(own + i, 1), out = mix(0.4, 1.3, chance(own + i, 2)) * size * 0.8, h = mix(1.8, 3.6, chance(own + i, 3)) * Math.sqrt(size) * age - 0.5 * GRAVITY * age * age;
      if (h < -0.05) continue;
      dummy.position.set(x + Math.cos(a) * out * age - f.origin.x, y + h, z + Math.sin(a) * out * age - f.origin.z);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(0.07 * see * Math.sqrt(size));
      dummy.updateMatrix();
      drops.setMatrixAt(drops.count++, dummy.matrix);
    }
  }

  /** A giant fish, or the rings around the long neck. */
  private drawGiant(a: Animal, f: Frame): void {
    const { dummy, sim } = this, { deep, room = 1 } = a.species, x = mix(a.px, a.x, f.alpha), z = mix(a.pz, a.z, f.alpha), t = f.calm ? 0 : sim.time;
    if (Math.hypot(x - f.x, z - f.z) > 500) return;
    if (!deep) {
      if (sim.land.nameAt(x, z) === 'Lake') for (const late of [0, 3]) this.ring(x, 0, z, (t + late) % 6, 6, room * 1.7, 0.3 * smooth(0.1, 0.8, a.speed), f);
      return;
    }
    const was = this.bends.get(a) ?? 0, bend = was + (clamp((turn(a.pdir, a.dir, 1) - a.pdir) / CFG.step, -0.3, 0.3) * 2.2 - was) * (1 - Math.exp(-f.gameDt * 0.8));
    this.bends.set(a, bend);
    dummy.position.set(x - f.origin.x, -deep + 0.4 * Math.sin(t * 0.21), z - f.origin.z);
    dummy.rotation.set(0.05 * Math.sin(t * 0.3), turn(a.pdir, a.dir, f.alpha), 0);
    dummy.scale.setScalar(a.size);
    dummy.updateMatrix();
    this.bunch(a.id, MODELS[a.id], 2).add(dummy.matrix, a.id === 'oldCatfish' ? 0.55 : 1, t * 0.9, 0.16 + 0.14 * Math.min(1, a.speed), bend);
  }
}
