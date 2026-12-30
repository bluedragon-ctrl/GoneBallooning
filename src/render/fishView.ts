import * as THREE from 'three';
import { FISH, LEAPS, type SchoolKind } from '../data/fish';
import { FISH_LOOKS } from '../data/fishLooks';
import { CFG } from '../config';
import type { Animal } from '../sim/animals';
import { dayLife, dryness } from '../sim/daylight';
import { along, inAir, leaps, swimmer, type School, type Swimmer } from '../sim/fish';
import { fishing, type Fisher, type Flight } from '../sim/shores';
import { clamp, fade, mix, smooth, TAU, turn } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { fish, giantKoi, oldCatfish } from './animals/fish';
import { ball } from './animals/parts';
import { addEmpty } from './crowd';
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
    addEmpty(this.scene, m);
    return m;
  }
}

const MODELS: Readonly<Record<string, () => Part[]>> = { oldCatfish, giantKoi };
/** Fish of large shoals are drawn with fewer facets. */
const isSmall = (k: SchoolKind) => k.many[1] > 100;

/**
 * Fish under the water: schools that swim round their loops and from place to place, make way for a low balloon, jump, and leave rings where they take
 * a fly; and the giant ones, which live in the simulation like all giants. The water is drawn over them and hides them at a
 * flat angle, so one sees them best from above.
 */
export class FishView {
  private readonly bunches = new Map<string, Bunch>();
  private readonly rings: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly fish: Swimmer = { x: 0, y: 0, z: 0, dir: 0, long: 0, hurry: 0 };
  private readonly look = new Refresh(3, 25);
  private readonly middle = { x: 0, z: 0, dir: 0 };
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
    addEmpty(scene, this.rings, this.drops);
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
    const { sim, fish: one, dummy } = this, { kind: k } = s, time = sim.time, far = FISH.far[k.long > 1.8 ? 1 : 0], at = along(s, time, 0, this.middle);
    const see = fade(Math.hypot(at.x - f.x, at.z - f.z, f.y - s.water), far + s.a, 0.7);
    if (see < 0.03) return;
    this.leaps(s, f, see);
    const b = this.school(k), t = f.calm ? 0 : time;
    for (let i = 0; i < s.many; i++) {
      const own = s.own + i * 1.618, { x, y, z, dir, long, hurry } = swimmer(s, i, time, t, f, one);
      // now and then one turns on its side, and its silver flank catches the light; more do as they make way
      const flash = k.silver ? smooth(0.93 - 0.5 * hurry, 1, Math.sin(t * mix(0.5, 1.1, chance(own, 3)) + own * 7)) : 0;
      dummy.position.set(x - f.origin.x, y, z - f.origin.z);
      dummy.rotation.set(1.1 * flash, dir, 0);
      dummy.scale.setScalar(long * see);
      dummy.updateMatrix();
      b.add(dummy.matrix, mix(k.back, 1.1, flash), t * mix(5, 7, chance(own, 6)) * Math.min(1.3, 1.6 / k.long + 0.3) + own * 9, 0.42 + 0.3 * hurry, 0);
    }
  }

  private school(k: SchoolKind): Bunch {
    return this.bunch(k.fish, () => fish(FISH_LOOKS[k.fish], isSmall(k) ? 4 : 8, isSmall(k)), isSmall(k) ? 512 : 64);
  }

  /** Jumps and rings. */
  private leaps(s: School, f: Frame, see: number): void {
    const { sim, dummy } = this, { last, wide } = LEAPS, { kind: k } = s;
    if (f.calm) return;
    for (const leap of leaps(s, sim.time, sim.hour, dryness(sim.weather.wet))) {
      const { x, z, dir, age, own, luck, jump } = leap;
      if (!jump) {
        this.ring(x, s.water, z, age, last, wide * mix(0.5, 0.8, luck), see, f);
        continue;
      }
      this.ring(x, s.water, z, age, last, wide * 0.7, see, f);
      this.splash(x, s.water, z, age, k.long, own, see, f);
      const up = inAir(leap, s.water);
      if (!up) {
        const go = jump.on * jump.lasts, down = x + Math.cos(dir) * go, by = z - Math.sin(dir) * go, fell = age - jump.lasts;
        this.ring(down, s.water, by, fell, last, wide, see, f);
        this.splash(down, s.water, by, fell, 1.4 * k.long, own + 0.5, see, f);
        continue;
      }
      dummy.position.set(up.x - f.origin.x, up.y, up.z - f.origin.z);
      dummy.rotation.set(0, dir, up.tilt);
      dummy.scale.setScalar(k.long * see);
      dummy.updateMatrix();
      this.school(k).add(dummy.matrix, 1, age * 22, 0.7, 0);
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
      const { x, z } = a.ring ?? a, { h: ground, water } = sim.land.at(x, z), age = a.dived ?? Infinity;
      if (age > last || water - ground < 0.4 || Math.hypot(x - f.x, z - f.z) > SPLASHES) continue;
      this.ring(x, water, z, age, last, 1.4 * wide * a.size, 1, f);
      if (a.state === 'run') this.splash(x, water, z, age, 1.2, a.homeX, 1, f);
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
