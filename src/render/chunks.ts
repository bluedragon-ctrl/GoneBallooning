import * as THREE from 'three';
import { CFG } from '../config';
import type { PlantKind } from '../data/biomes';
import type { Land } from '../sim/land';
import { TAU } from '../sim/math';
import type { Plant, Plants } from '../sim/plants';
import type { CellRandom } from '../sim/random';
import type { Frame, Origin } from './frame';
import { FLEX, PLANT_GEOMETRY } from './plantModels';
import { material } from './stage';
import { swaying, type SwayMaterial } from './sway';
import { terrain } from './terrain';

interface Chunk {
  cx: number;
  cz: number;
  lod: number;
  group: THREE.Group;
  geometry: THREE.BufferGeometry;
  plants: THREE.InstancedMesh[];
}

const S = CFG.world.chunk;
/** Holds all plants of a chunk, in chunk coordinates. Lets each shadow zone skip chunks outside it. */
const PLANT_BOUNDS = new THREE.Sphere(new THREE.Vector3(S / 2, 50, S / 2), S * 0.72 + 45);
const SWAY = Object.fromEntries(Object.entries(FLEX).map(([kind, flex]) => [kind, swaying(flex)])) as Partial<Record<PlantKind, SwayMaterial>>;
const lodAt = (d: number) => (d < CFG.world.near ? 0 : d < CFG.world.mid ? 1 : 2);

/** The land that is drawn: built ahead of the balloon and forgotten behind it. */
export class Chunks {
  readonly waterMaterial = new THREE.MeshPhongMaterial({ color: '#4fa3a8', specular: '#a8896a', shininess: 30, flatShading: true, transparent: true, opacity: 0.88 });
  /** All land up to this distance is built. */
  ready = 0;
  private readonly waterGeometry: THREE.BufferGeometry;
  private readonly chunks = new Map<string, Chunk>();
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), S * 0.72 + 45);

  constructor(
    private readonly scene: THREE.Scene,
    private readonly land: Land,
    private readonly plants: Plants,
    private readonly cells: CellRandom,
    private readonly origin: Origin,
  ) {
    this.waterGeometry = new THREE.PlaneGeometry(S, S, 12, 12).toNonIndexed();
    this.waterGeometry.rotateX(-Math.PI / 2);
    this.waterGeometry.translate(S / 2, 0, S / 2);
  }

  get count(): number {
    return this.chunks.size;
  }

  /** Builds the nearest missing land first, as far as view, until the time budget is used up. */
  grow(x: number, z: number, budgetMs: number, view: number): void {
    const t0 = performance.now(), R = Math.ceil(view / S), c0 = Math.floor(x / S), c1 = Math.floor(z / S);
    const far = (i: number, j: number) => Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z);
    for (const [key, ch] of this.chunks) if (far(ch.cx, ch.cz) > view + S) {
      this.drop(ch);
      this.chunks.delete(key);
    }
    const todo: { order: number; i: number; j: number; lod: number }[] = [];
    for (let i = c0 - R; i <= c0 + R; i++) for (let j = c1 - R; j <= c1 + R; j++) {
      const d = far(i, j);
      if (d > view) continue;
      const have = this.chunks.get(i + ',' + j), lod = lodAt(d);
      if (!have) todo.push({ order: d - 1e6, i, j, lod }); // holes before better detail
      else if (have.lod !== lod && lodAt(d + (lod < have.lod ? 25 : -25)) === lod) todo.push({ order: d, i, j, lod });
    }
    todo.sort((a, b) => a.order - b.order);
    this.ready = view;
    let built = 0;
    for (const { order, i, j, lod } of todo) {
      if (built++ && performance.now() - t0 > budgetMs) { // at least one, or a slow computer would never get on
        if (order < 0) this.ready = order + 1e6;
        break;
      }
      const key = i + ',' + j, old = this.chunks.get(key), ch = this.build(i, j, lod);
      if (old) this.drop(old);
      this.chunks.set(key, ch);
      this.scene.add(ch.group);
    }
  }

  /** Call after the drawing origin moved. */
  place(): void {
    for (const ch of this.chunks.values()) ch.group.position.set(ch.cx * S - this.origin.x, 0, ch.cz * S - this.origin.z);
  }

  /** Hides chunks outside the view. Close ones stay, because their shadows may reach into it. */
  cull(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const ch of this.chunks.values()) {
      const p = ch.group.position;
      this.sphere.center.set(p.x + S / 2, 50, p.z + S / 2);
      ch.group.visible = this.sphere.center.distanceTo(camera.position) < 330 || this.frustum.intersectsSphere(this.sphere);
    }
  }

  ripple(f: Frame): void {
    if (f.calm) return;
    const p = this.waterGeometry.attributes.position as THREE.BufferAttribute, k = TAU / S;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.14 * Math.sin(f.t * 1.2 + (x * 6 + z * 3) * k) + 0.1 * Math.sin(f.t * 1.7 + (z * 8 - x * 2) * k));
    }
    p.needsUpdate = true;
  }

  private build(cx: number, cz: number, lod: number): Chunk {
    const group = new THREE.Group(), { geometry, low } = terrain(this.land, this.cells, cx, cz, lod), mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    if (low < 0.3) {
      const water = new THREE.Mesh(this.waterGeometry, this.waterMaterial);
      water.frustumCulled = false;
      group.add(water);
    }
    const byKind = new Map<PlantKind, Plant[]>(), list = this.plants.list(cx, cz, 'big');
    if (lod === 0) list.push(...this.plants.list(cx, cz, 'small'));
    for (const p of list) {
      const same = byKind.get(p.kind);
      if (same) same.push(p);
      else byKind.set(p.kind, [p]);
    }
    const plants: THREE.InstancedMesh[] = [], { dummy, tint } = this;
    for (const [kind, all] of byKind) {
      const sway = lod ? undefined : SWAY[kind], m = new THREE.InstancedMesh(PLANT_GEOMETRY[kind][lod ? 'far' : 'near'], sway?.look ?? material, all.length);
      if (sway) m.customDepthMaterial = sway.shadow;
      m.boundingSphere = PLANT_BOUNDS;
      m.receiveShadow = true;
      m.castShadow = kind !== 'bloom';
      all.forEach((p, i) => {
        dummy.position.set(p.lx, p.y - (kind === 'rock' ? 0 : 0.15), p.lz);
        dummy.rotation.set(0, p.turn, 0);
        dummy.scale.setScalar(p.size);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, tint.set(p.tint));
      });
      group.add(m);
      plants.push(m);
    }
    group.position.set(cx * S - this.origin.x, 0, cz * S - this.origin.z);
    return { cx, cz, lod, group, geometry, plants };
  }

  /** Frees only what belongs to this chunk; plant and water geometry is shared. */
  private drop(ch: Chunk): void {
    this.scene.remove(ch.group);
    ch.geometry.dispose();
    for (const m of ch.plants) m.dispose();
  }
}
