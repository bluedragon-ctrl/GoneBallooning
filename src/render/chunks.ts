import * as THREE from 'three';
import { CFG } from '../config';
import { PLANT_KINDS, PLANTS, type PlantKind } from '../data/plants';
import type { Land } from '../sim/land';
import { finish, type Pieces } from '../sim/pieces';
import type { Plants } from '../sim/plants';
import type { CellRandom } from '../sim/random';
import { FarLand } from './farLand';
import type { GlassSight, Origin } from './frame';
import { plantings, plantMeshes, putLand, type Planting } from './planting';
import { PLANT_GEOMETRY } from './plants/models';
import { material, plantMaterial } from './stage';
import { swaying, type SwayMaterial } from './sway';
import { shaping, terrainGeometry } from './terrain';
import { Water } from './water';

interface Chunk {
  cx: number;
  cz: number;
  lod: number;
  /** Trees and rocks, the same at every detail. */
  big: readonly Planting[];
  /** Only at the finest detail. All other land is drawn by FarLand. */
  near?: Near;
}

interface Near {
  group: THREE.Group;
  geometry: THREE.BufferGeometry;
  many: THREE.InstancedMesh[];
  /** Those of many that have a version for the middle distance, with the mesh that casts their shadows, and whether each is drawn plainer now. */
  trees: { mesh: THREE.InstancedMesh; caster?: THREE.InstancedMesh; kind: PlantKind; plain: boolean; plainShadow: boolean }[];
}

const S = CFG.world.chunk;
const SWAY = Object.fromEntries(PLANT_KINDS.filter((kind) => PLANTS[kind].flex || !PLANTS[kind].shadow).map((kind) => [kind, swaying(PLANTS[kind].flex, !PLANTS[kind].shadow)])) as Partial<Record<PlantKind, SwayMaterial>>;
const lodAt = (d: number) => (d < CFG.world.near ? 0 : d < CFG.world.mid ? 1 : 2);

/** So many chunks may stay at the finest detail while the looking glass is used, so that looking back and forth builds nothing twice. */
const KEPT = 110;

/** The land that is drawn: built ahead of the balloon and forgotten behind it. */
export class Chunks {
  readonly water = new Water();
  /** All land up to this distance is built. */
  ready = 0;
  private readonly far: FarLand;
  private readonly chunks = new Map<string, Chunk>();
  /** The chunk being built. It takes the place of the old one only when all of it is done. */
  private work: { key: string; lod: number; pieces: Pieces<Chunk> } | null = null;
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
    this.far = new FarLand(scene, origin, this.water);
  }

  get count(): number {
    return this.chunks.size;
  }

  /** Whether a chunk is only partly built. */
  get busy(): boolean {
    return this.work !== null;
  }

  /**
   * Builds the nearest missing land first, as far as view, until the time budget is used up. A chunk that is not done by then goes on in the next call. What the looking glass shows
   * gets the detail it would have if the balloon were so many times closer, the place it is aimed at first.
   * With show off, far land is not drawn until a later call: worth it for many calls between two pictures.
   */
  grow(x: number, z: number, budgetMs: number, view: number, glass?: GlassSight, show = true): void {
    const t0 = performance.now(), R = Math.ceil(view / S), c0 = Math.floor(x / S), c1 = Math.floor(z / S);
    const far = (i: number, j: number) => Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z);
    const aim = glass ? Math.hypot(glass.x - x, glass.z - z) || 1 : 1, ax = glass ? (glass.x - x) / aim : 0, az = glass ? (glass.z - z) / aim : 0;
    const looks = (i: number, j: number, d: number) => {
      if (!glass) return d;
      const dx = (i + 0.5) * S - x, dz = (j + 0.5) * S - z, along = dx * ax + dz * az;
      return along > 0 && Math.abs(dx * az - dz * ax) < along * glass.half + S * 0.71 ? d / glass.closer : d;
    };
    for (const [key, ch] of this.chunks) if (far(ch.cx, ch.cz) > view + S) {
      this.drop(ch);
      this.chunks.delete(key);
    }
    let fine = 0;
    if (glass) for (const ch of this.chunks.values()) if (ch.near) fine++;
    const todo: { order: number; i: number; j: number; lod: number }[] = [];
    for (let i = c0 - R; i <= c0 + R; i++) for (let j = c1 - R; j <= c1 + R; j++) {
      const d = far(i, j);
      if (d > view) continue;
      const have = this.chunks.get(i + ',' + j), near = looks(i, j, d), lod = lodAt(near);
      if (!have) todo.push({ order: d - 1e6, i, j, lod }); // holes before better detail
      else if (have.lod !== lod) {
        const plainer = lod > have.lod, past = lodAt(near + (plainer ? -1 : 1) * CFG.world.slack); // the detail once it is well past the limit
        if (past === have.lod) continue;
        if (glass && plainer && fine <= KEPT) continue;
        todo.push({ order: glass ? (plainer ? 1e5 - near : Math.abs(d - aim)) : d, i, j, lod: past });
      }
    }
    todo.sort((a, b) => a.order - b.order);
    const begun = todo.findIndex(({ i, j, lod }) => this.work?.key === i + ',' + j && this.work.lod === lod);
    if (begun < 0) this.work = null; // no longer wanted
    else todo.unshift(...todo.splice(begun, 1));
    let done = 0;
    for (const { i, j, lod } of todo) {
      const key = i + ',' + j, { pieces } = (this.work ??= { key, lod, pieces: this.build(i, j, lod, this.chunks.get(key)?.big) });
      let ch: Chunk | null = null;
      if (budgetMs === Infinity) ch = finish(pieces);
      else do { // at least one piece, or a slow computer would never get on
        const { done, value } = pieces.next();
        if (done) ch = value;
      } while (!ch && performance.now() - t0 < budgetMs);
      if (!ch) break;
      this.work = null;
      const old = this.chunks.get(key);
      if (old && (old.near || ch.near)) this.drop(old); // within FarLand the new one has already taken its place
      this.chunks.set(key, ch);
      done++;
      if (performance.now() - t0 > budgetMs) break;
    }
    const hole = Math.min(...todo.slice(done).map(({ order }) => order));
    this.ready = hole < 0 ? hole + 1e6 : view;
    if (show) this.far.refresh();
  }

  isGround(m: THREE.Mesh): boolean {
    return m.material === material && !m.frustumCulled;
  }

  /** Call after the drawing origin moved. */
  place(): void {
    for (const { near, cx, cz } of this.chunks.values()) if (near) putLand(near.group, cx * S - this.origin.x, cz * S - this.origin.z);
    this.far.place();
  }

  /** Hides chunks outside the view. Close ones stay, because their shadows may reach into it. */
  cull(camera: THREE.Camera, closer: number): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { near } of this.chunks.values()) {
      if (!near) continue;
      const p = near.group.position;
      this.sphere.center.set(p.x + S / 2, 50, p.z + S / 2);
      if (near.trees.length) this.simplify(near, Math.hypot(this.sphere.center.x - camera.position.x, this.sphere.center.z - camera.position.z) / closer);
      near.group.visible = this.sphere.center.distanceTo(camera.position) < 330 || this.frustum.intersectsSphere(this.sphere);
    }
    this.far.cull(camera, this.frustum, closer);
  }

  /** Plants some way off are drawn with fewer facets. */
  private simplify(near: Near, d: number): void {
    for (const t of near.trees) {
      const g = PLANT_GEOMETRY[t.kind], past = (limit: number, now: boolean) => d > limit + (now ? -10 : 10); // so that nothing flickers at the limit
      t.plain = past(t.caster ? CFG.world.plain.trees : CFG.world.plain.small, t.plain);
      t.mesh.geometry = t.plain ? g.mid : g.near;
      if (!t.caster) continue;
      t.plainShadow = past(CFG.world.plain.shadows, t.plainShadow);
      t.caster.geometry = t.plainShadow ? g.farShadow : g.nearShadow;
    }
  }

  /** Lets every material pick its shader again, also those of plants that are not in sight now. */
  renewMaterials(): void {
    for (const m of [material, plantMaterial, this.water.material, ...Object.values(SWAY).map((s) => s.look)]) m.needsUpdate = true;
  }

  /** known: the big plants of the same chunk at another detail, which are slow to work out again. */
  private *build(cx: number, cz: number, lod: number, known?: readonly Planting[]): Pieces<Chunk> {
    const big = known ?? plantings(yield* this.plants.listing(cx, cz, 'big'));
    // mountain streams are too narrow for coarse ground: it would cover them
    const wild = this.land.falls.within((cx + 0.5) * S, (cz + 0.5) * S, S * 0.71).length > 0, ground = yield* shaping(this.land, this.cells, cx, cz, wild ? Math.max(0, lod - 1) : lod), wet = ground.low < 0.3;
    if (lod) {
      this.far.put({ cx, cz, terrain: ground, plants: big, plain: lod > 1, wet });
      return { cx, cz, lod, big };
    }
    const small = plantings(yield* this.plants.listing(cx, cz, 'small'));
    yield;
    const group = new THREE.Group(), geometry = terrainGeometry(ground), mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const many: THREE.InstancedMesh[] = [], trees: Near['trees'] = [];
    for (const p of [...big, ...small]) {
      const sway = SWAY[p.kind], { near, mid, nearShadow } = PLANT_GEOMETRY[p.kind], meshes = plantMeshes(p, near, nearShadow, sway?.look ?? plantMaterial, sway?.shadow);
      many.push(...meshes);
      if (mid !== near) trees.push({ mesh: meshes[0], caster: meshes[1], kind: p.kind, plain: false, plainShadow: false });
    }
    if (wet) many.push(this.water.mesh([[0, 0]]));
    group.add(mesh, ...many);
    putLand(group, cx * S - this.origin.x, cz * S - this.origin.z);
    this.scene.add(group);
    return { cx, cz, lod, big, near: { group, geometry, many, trees } };
  }

  /** Frees only what belongs to this chunk; plant and water geometry is shared. */
  private drop({ cx, cz, near }: Chunk): void {
    if (!near) return this.far.remove(cx, cz);
    this.scene.remove(near.group);
    near.geometry.dispose();
    for (const m of near.many) m.dispose();
  }
}
