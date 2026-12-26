import * as THREE from 'three';
import { CFG } from '../config';
import { PLANTS, type PlantKind } from '../data/plants';
import type { Origin } from './frame';
import { PLANT_GEOMETRY } from './plants/models';
import { plantMeshes, putLand, type Planting } from './planting';
import { material, plantMaterial } from './stage';
import { terrainGeometry, type Terrain } from './terrain';
import type { Water } from './water';

/** A block is this many chunks wide. Larger means fewer draws, but more to put together again when one chunk changes. */
const WIDE = 4;
const S = CFG.world.chunk, SIDE = WIDE * S, RADIUS = SIDE * 0.72 + 45;
/** Beyond this from the camera no shadow can be seen: the reach of shadows, and how long that of a tree gets under a low sun. */
const CASTS = Math.max(...Object.values(CFG.shadows).map((s) => s.reach)) + 150;
/** Shadows end where a plant is about 8 pixels large on a screen 1080 high: this many metres away for each metre of its size. */
const PER_METRE = 145;
/** How far away a kind of plant still casts a shadow. Below CFG.world.near it casts none here. */
const castsTo = (kind: PlantKind) => { const { shape } = PLANTS[kind]; return shape ? Math.min(CASTS, PER_METRE * Math.max(shape.top, 2 * shape.wide)) : CASTS; };
/** Holds a whole block, in block coordinates. */
const BOUNDS = new THREE.Sphere(new THREE.Vector3(SIDE / 2, 50, SIDE / 2), RADIUS);

export interface FarChunk {
  cx: number;
  cz: number;
  terrain: Terrain;
  plants: readonly Planting[];
  /** Far enough for the plainest version of all trees. Closer ones are drawn as for the middle distance, if they have such a version. */
  plain: boolean;
  wet: boolean;
}

interface Block {
  i: number;
  j: number;
  chunks: Map<string, FarChunk>;
  group: THREE.Group;
  /** The meshes in it that only cast shadows, and how far from the camera each does. */
  casters: { mesh: THREE.InstancedMesh; to: number }[];
  /** Frees what is on the graphics card for this block only. */
  free: () => void;
}

/**
 * Land beyond CFG.world.near, at any detail but the finest. Each chunk drawn by itself costs one draw for its ground,
 * its water and every kind of plant, so chunks are put together into blocks that are drawn as one.
 * The price: a block that only touches a shadow zone is drawn into it whole. The tight bounds from plantMeshes keep that rare.
 */
export class FarLand {
  private readonly blocks = new Map<string, Block>();
  private readonly stale = new Set<Block>();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), RADIUS);

  constructor(private readonly scene: THREE.Scene, private readonly origin: Origin, private readonly water: Water) {}

  put(ch: FarChunk): void {
    const i = Math.floor(ch.cx / WIDE), j = Math.floor(ch.cz / WIDE), key = i + ',' + j;
    let b = this.blocks.get(key);
    if (!b) this.blocks.set(key, (b = { i, j, chunks: new Map(), group: new THREE.Group(), casters: [], free: () => {} }));
    b.chunks.set(ch.cx + ',' + ch.cz, ch);
    this.stale.add(b);
  }

  remove(cx: number, cz: number): void {
    const b = this.blocks.get(Math.floor(cx / WIDE) + ',' + Math.floor(cz / WIDE));
    if (b?.chunks.delete(cx + ',' + cz)) this.stale.add(b);
  }

  /** Puts changed blocks together again. Call after put() and remove(), before drawing. */
  refresh(): void {
    for (const b of this.stale) {
      b.free();
      this.scene.remove(b.group);
      if (b.chunks.size) this.assemble(b);
      else this.blocks.delete(b.i + ',' + b.j);
    }
    this.stale.clear();
  }

  place(): void {
    for (const b of this.blocks.values()) this.locate(b);
  }

  /** closer = how many times closer the looking glass shows things. */
  cull(camera: THREE.Camera, frustum: THREE.Frustum, closer: number): void {
    for (const { group, casters } of this.blocks.values()) {
      this.sphere.center.copy(group.position).add(BOUNDS.center);
      const d = this.sphere.center.distanceTo(camera.position);
      group.visible = d < RADIUS + 155 || frustum.intersectsSphere(this.sphere);
      for (const { mesh, to } of casters) mesh.visible = d < RADIUS + to * closer;
    }
  }

  private locate({ i, j, group }: Block): void {
    putLand(group, i * SIDE - this.origin.x, j * SIDE - this.origin.z);
  }

  private assemble(b: Block): void {
    const chunks = [...b.chunks.values()], size = chunks.reduce((n, c) => n + c.terrain.position.length, 0);
    const position = new Float32Array(size), normal = new Float32Array(size), color = new Float32Array(size);
    const models = new Map<THREE.BufferGeometry, { of: Planting; x: number; z: number }[]>(), wet: [number, number][] = [];
    let at = 0;
    for (const { cx, cz, terrain: t, plants, plain, wet: hasWater } of chunks) {
      const x = (cx - b.i * WIDE) * S, z = (cz - b.j * WIDE) * S;
      copyMoved(t.position, position, at, 3, 0, x, z);
      normal.set(t.normal, at);
      color.set(t.color, at);
      at += t.position.length;
      if (hasWater) wet.push([x, z]);
      for (const of of plants) {
        const { near, mid, far } = PLANT_GEOMETRY[of.kind], drawn = plain || mid === near ? far : mid, same = models.get(drawn);
        if (same) same.push({ of, x, z });
        else models.set(drawn, [{ of, x, z }]);
      }
    }
    const geometry = terrainGeometry({ position, normal, color }), ground = new THREE.Mesh(geometry, material), made: THREE.InstancedMesh[] = [];
    b.casters = [];
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    if (wet.length) made.push(this.water.mesh(wet));
    for (const [model, all] of models) {
      const { kind } = all[0].of, n = all.reduce((sum, { of }) => sum + of.tints.length / 3, 0), matrices = new Float32Array(n * 16), tints = new Float32Array(n * 3);
      let k = 0;
      for (const { of, x, z } of all) {
        copyMoved(of.matrices, matrices, k * 16, 16, 12, x, z);
        tints.set(of.tints, k * 3);
        k += of.tints.length / 3;
      }
      const { farShadow } = PLANT_GEOMETRY[kind], to = castsTo(kind), [drawn, caster] = plantMeshes({ kind, matrices, tints }, model, to > CFG.world.near ? farShadow : null, plantMaterial);
      made.push(drawn);
      if (!caster) continue;
      made.push(caster);
      b.casters.push({ mesh: caster, to });
    }
    b.group = new THREE.Group();
    b.group.add(ground, ...made);
    b.free = () => {
      geometry.dispose();
      for (const m of made) m.dispose();
    };
    this.locate(b);
    this.scene.add(b.group);
  }
}

/** Copies numbers and moves the place in each group of them: x stands at offset, z two after it. */
function copyMoved(from: Float32Array, to: Float32Array, at: number, group: number, offset: number, x: number, z: number): void {
  to.set(from, at);
  for (let i = at + offset; i < at + from.length; i += group) {
    to[i] += x;
    to[i + 2] += z;
  }
}
