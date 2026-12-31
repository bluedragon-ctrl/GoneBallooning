import * as THREE from 'three';
import { CFG } from '../config';
import type { Shed } from '../data/windAndWeather';
import { BIOMES } from '../data/biomes';
import type { FlowerField } from '../sim/flowers';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { snowShare } from '../sim/snow';
import type { Frame } from './frame';

const { front: FRONT, petals: PETALS, lands: LANDS, far: FAR, below: BELOW, wind: WIND, wet: WET, again: AGAIN } = CFG.blown;
/** Enough for a gust front, and for a usual wind over any land. Drawn with one call. */
const COUNT = 800;
/** Radius of the leaf that is scaled for all kinds, metres. */
const LEAF = 0.55;
/** What each large biome sheds, in the order of BIOMES. */
const SHEDS = BIOMES.map((b) => LANDS[b.name]);
const color = new THREE.Color();

interface Blown { x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; life: number; size: number; /** How far up and down it sways, m/s. */ bobs: number; /** How fast it sinks, m/s. A leaf of a gust front has none: it keeps the wind it began in. */ sinks?: number; /** Seconds until it feels the wind anew. */ feel: number; /** Lowest height it may have. */ floor: number; spin: number }

/** Leaves, petals and seeds that the wind carries low over the land, and the many leaves of a gust front. Over water and snow, in rain and in a calm there are none. Only a sight. */
export class BlownLeaves {
  private readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly leaves: Blown[] = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, left: 0, life: 1, size: 1, bobs: 0, feel: 0, floor: -Infinity, spin: Math.random() * TAU }));
  private readonly dummy = new THREE.Object3D();
  private readonly w = { x: 0, y: 0, z: 0 };
  private next = 0;
  private owed = 0;
  private owedFront = 0;
  private owedPetals = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(LEAF, 4).scale(1, 0.6, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), COUNT);
    for (let i = 0; i < COUNT; i++) this.mesh.setColorAt(i, color.set('#ffffff'));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(f: Frame): void {
    const { sim, mesh, leaves, dummy } = this;
    this.owedFront = f.calm || !sim.gustFront.on ? 0 : Math.min(20, this.owedFront + FRONT.perSecond * f.gameDt);
    for (; this.owedFront >= 1; this.owedFront--) this.beginFront(f);
    const up = f.y - Math.max(0, sim.land.ground(f.x, f.z)), many = f.calm || sim.weather.wet > WET ? 0 : 1 - smooth(BELOW[0], BELOW[1], up);
    this.owed = Math.min(10, this.owed + CFG.blown.perSecond * many * f.gameDt);
    for (; this.owed >= 1; this.owed--) this.beginLand(f);
    this.owedPetals = Math.min(10, this.owedPetals + PETALS.perSecond * many * f.gameDt);
    for (; this.owedPetals >= 1; this.owedPetals--) this.beginPetal(f);
    let any = false;
    leaves.forEach((l, i) => {
      if (l.left > 0) {
        any = true;
        l.left -= f.gameDt;
        if (l.sinks !== undefined && (l.feel -= f.gameDt) < 0) this.feel(l);
        l.x += l.vx * f.gameDt;
        l.y = Math.max(l.floor, l.y + (l.vy + l.bobs * Math.sin(2.6 * l.left + l.spin)) * f.gameDt);
        l.z += l.vz * f.gameDt;
      }
      dummy.position.set(l.x - f.origin.x, l.y, l.z - f.origin.z);
      dummy.rotation.set(l.spin + l.left * 5, l.spin * 2 + l.left * 3, 0);
      dummy.scale.setScalar(l.size * Math.max(0, Math.min(1, l.left * 2, (l.life - l.left) * 3)));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.visible = any;
    // lit alike from all sides: from below they would be dark specks
    mesh.material.color.set('#ffffff').multiplyScalar(mix(0.3, 1, f.daylight) * (1 - 0.4 * sim.weather.dark));
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** A leaf with its colour, in the place of one that has ended. Nothing begins while all of them fly. */
  private start(colors: readonly string[], leaf: Partial<Blown> & { life: number }): void {
    for (let n = 0; n < COUNT; n++) {
      const i = this.next++ % COUNT, l = this.leaves[i];
      if (l.left > 0) continue;
      Object.assign(l, { size: 1, sinks: undefined, floor: -Infinity }, leaf, { left: leaf.life });
      this.mesh.setColorAt(i, color.set(colors[Math.floor(Math.random() * colors.length)]));
      this.mesh.instanceColor!.needsUpdate = true;
      return;
    }
  }

  /** Reads the wind where it is now, and how high the ground lies there. */
  private feel(l: Blown): void {
    const { sim, w } = this;
    sim.windAt(l.x, l.z, l.y, w);
    Object.assign(l, { vx: w.x, vy: w.y - l.sinks!, vz: w.z, floor: sim.land.surface(l.x, l.z) + 0.15, feel: AGAIN * (0.8 + 0.4 * Math.random()) });
  }

  /** One more leaf of the gust front, if it blows at a random place around the balloon. */
  private beginFront(f: Frame): void {
    const { sim, w } = this, a = Math.random() * TAU, r = FRONT.far * Math.sqrt(Math.random()), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, above = mix(FRONT.high[0], FRONT.high[1], Math.random());
    if (sim.gustFront.share(x, z, above) < 0.3 || sim.land.footing(x, z) <= 0 || snowShare(sim.land, x, z) > 0.5) return;
    const y = sim.land.surface(x, z) + above;
    sim.windAt(x, z, y + 2, w);
    this.start(FRONT.colors, { x, y, z, vx: w.x, vy: w.y + 0.4, vz: w.z, life: FRONT.life, bobs: 1.6 });
  }

  /** What the land at a random place around the balloon sheds. */
  private beginLand(f: Frame): void {
    const a = Math.random() * TAU, r = FAR * Math.sqrt(Math.random()), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, { biome } = this.sim.land.at(x, z);
    const n = SHEDS.findIndex((s, i) => s && biome[i] > 0.5);
    if (n >= 0 && Math.random() < SHEDS[n]!.share) this.carry(SHEDS[n]!, SHEDS[n]!.colors, x, z);
  }

  /** A petal from a field of flowers close by, in its colour. */
  private beginPetal(f: Frame): void {
    const { flowers } = this.sim.land, near = flowers.around(f.x, f.z).filter((q) => Math.hypot(q.x - f.x, q.z - f.z) < FAR + q.r);
    if (!near.length) return;
    const q: FlowerField = near[Math.floor(Math.random() * near.length)], a = Math.random() * TAU, r = q.r * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
    if (Math.hypot(x - f.x, z - f.z) < FAR && flowers.strength(q, x, z) > 0.3) this.carry(PETALS, q.colors, x, z);
  }

  private carry({ high, size, sinks, life }: Pick<Shed, 'high' | 'size' | 'sinks' | 'life'>, colors: readonly string[], x: number, z: number): void {
    const { sim, w } = this;
    if (sim.land.footing(x, z) <= 0) return;
    const y = sim.land.surface(x, z) + mix(high[0], high[1], Math.random());
    sim.windAt(x, z, y, w);
    if (Math.random() > smooth(WIND[0], WIND[1], Math.hypot(w.x, w.z))) return;
    this.start(colors, { x, y, z, life: mix(life[0], life[1], Math.random()), size: (mix(size[0], size[1], Math.random()) / LEAF), bobs: 0.7, sinks, feel: 0 });
  }
}
