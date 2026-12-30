import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DIRT, FURROWS, PAVED, VILLAGE, WASHING, WICKER } from '../data/villages';
import type { Building } from '../data/timber';
import type { Block } from '../data/blocks';
import { finish, type Pieces } from '../sim/pieces';
import type { Simulation } from '../sim/simulation';
import { smooth } from '../sim/math';
import { outOf, type Built, type Plan, type Plot, type Spot } from '../sim/villagePlan';
import type { Village } from '../sim/villages';
import { closerIn, Refresh, type Frame } from './frame';
import { merge, part, type Part } from './geometry';
import { blocksGeometry } from './landmarkModels';
import { material } from './stage';
import { lampsOf, VillageLights, type Lamps } from './villageLights';
import { Washing } from './washing';

type Ground = (x: number, z: number) => number;
interface Shown { village: Village; group: THREE.Group; floor: THREE.Mesh; washing?: Washing; lamps: Lamps }

/** Milliseconds per frame for building a village ahead, and the distance from which on it has to be there at once, metres. */
const BUILD_MS = 2, SOON = 900;
/** Washing shows up to this far, metres. Beyond, it is as small as a point on the screen. */
const CLOTH = 1000;
/** Fields and paths lie this high above the ground, metres, so that they never flicker. */
const LIFT = { field: 0.16, square: 0.2, path: 0.23 };

const { cos, sin, hypot } = Math;

/** Marks the facets of a building that nobody can see: inside its other blocks, or deep in the ground. */
function hidden(blocks: readonly Block[], pos: ArrayLike<number>): boolean[] {
  const solid = blocks.filter((b) => !b.thin && !b.rough), E = 0.02, out: boolean[] = [];
  const inside = (b: Block, x: number, y: number, z: number) => {
    if (y < b.y - E || y > b.top + E) return false;
    const k = (y - b.y) / (b.top - b.y), u = Math.abs(x - b.x - (b.lean?.[0] ?? 0) * k), v = Math.abs(z - b.z - (b.lean?.[1] ?? 0) * k), hx = b.half[0] * (1 + ((b.taper?.[0] ?? 1) - 1) * k), hz = b.half[1] * (1 + ((b.taper?.[1] ?? 1) - 1) * k);
    return b.sides ? hypot(u, v) < hx * 0.9 : !b.turn && u < hx - 0.001 && v < hz - 0.001;
  };
  for (let i = 0; i < pos.length; i += 9) {
    const c = [0, 3, 6].map((j) => [pos[i + j], pos[i + j + 1], pos[i + j + 2]] as const);
    out.push(c.every((p) => p[1] < -4) || solid.some((b) => c.every((p) => inside(b, ...p))));
  }
  return out;
}

/** A building with its windows, without the facets nobody can see. */
export function buildingGeometry({ blocks, windows }: Building): THREE.BufferGeometry {
  const g = blocksGeometry(blocks), gone = hidden(blocks, g.attributes.position.array), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) out.setAttribute(name, new THREE.BufferAttribute((g.attributes[name].array as Float32Array).filter((_, i) => !gone[Math.floor(i / 9)]), 3));
  g.dispose();
  return windows.length ? mergeGeometries([out, blocksGeometry(windows)]) : out;
}

/** Pieces that follow the ground: fields in furrows, gardens, the paved square, and paths. */
function* floorParts(plan: Plan, ground: Ground): Pieces<Part[]> {
  const tones = new Map<string, number[]>();
  const quad = (c: string, a: Spot, b: Spot, d: Spot, e: Spot, up: number) => {
    const at = (p: Spot) => [p[0], ground(...p) + up, p[1]], list = tones.get(c) ?? tones.set(c, []).get(c)!, facing = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]) > 0; // always up
    list.push(...(facing ? [a, b, d, a, d, e] : [a, d, b, a, e, d]).flatMap(at));
  };
  function* rows(p: Plot, n: number, along: number, colors: readonly string[], up: number, wavy = 0): Pieces<void> {
    const [hx, hz] = p.half, at = (i: number, j: number) => outOf(p, -hx + (2 * hx * i) / n, -hz + (2 * hz * j) / along + (j === 0 || j === along ? wavy * sin(i * 2.7 + p.x) : 0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < along; j++) quad(colors[i % colors.length], at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), up);
      yield;
    }
  }
  for (const f of plan.fields) yield* rows(f, Math.round(f.half[0] * 2 / 1.9), Math.round(f.half[1] * 2 / 4), FURROWS[f.crop], LIFT.field, 0.7);
  for (const s of plan.small) if (s.id === 'garden') yield* rows(s, 6, 3, FURROWS.cabbage, LIFT.field);
  if (plan.paved) yield* rows(plan.open, 9, 8, PAVED, LIFT.square, 0.6);
  // the ends of wide paths run out in the grass
  const ends = plan.paths.flatMap((l) => (l.wide > 1 ? [l.points[0], l.points[l.points.length - 1]] : [])).filter((p) => hypot(...p) > 70), wide = (p: Spot) => Math.min(1, 0.08 + Math.min(...ends.map((e) => hypot(p[0] - e[0], p[1] - e[1]))) / 26);
  for (const [n, { points: q, wide: half }] of plan.paths.entries()) {
    const side = (i: number, s: number): Spot => {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1, w = half * (1 + 0.14 * sin(i * 2.1 + s)) * wide(q[i]);
      return [q[i][0] - ((b[1] - a[1]) / d) * w * s, q[i][1] + ((b[0] - a[0]) / d) * w * s];
    };
    for (let i = 0; i < q.length - 1; i++) quad(DIRT, side(i, -1), side(i, 1), side(i + 1, 1), side(i + 1, -1), LIFT.path + 0.002 * (n % 12));
    yield;
  }
  return [...tones].map(([color, pos]) => ({ pos: new Float32Array(pos), color, vary: 0.09 }));
}

/** Fences of woven willow that follow the ground. */
function fenceParts(lines: readonly Spot[][], ground: Ground): Part[] {
  const parts: Part[] = [];
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], long = hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 4.4)), turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const [p, q] = [k, k + 1].map((m): Spot => [a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n]), y0 = ground(...p), y1 = ground(...q), tilt = Math.atan2(y1 - y0, long / n);
      parts.push(part(new THREE.CylinderGeometry(0.1, 0.12, 1.9, 4, 1, true), WICKER[0], { at: [p[0], y0 + 0.4, p[1]] }));
      parts.push(part(new THREE.BoxGeometry(long / n / cos(tilt), 1, 0.12).rotateZ(tilt).rotateY(turn), WICKER[1], { at: [(p[0] + q[0]) / 2, (y0 + y1) / 2 + 0.6, (p[1] + q[1]) / 2], vary: 0.2 }));
    }
  }
  return parts;
}

/**
 * Draws villages as far as the land is drawn: one mesh for all that stands and one for fields and paths. Trees and crops
 * are plants and come with the land (chunks.ts), washing and lit windows are drawn apart. A village is built in pieces while it is still far away.
 */
export class VillageView {
  private readonly shown = new Map<string, Shown>();
  private readonly models = new Map<string, THREE.BufferGeometry>();
  private work: { village: Village; pieces: Pieces<Shown> } | null = null;
  private wanted: Village[] = [];
  private readonly look = new Refresh(3, 150);
  /** Fields win against the ground they lie on, also far away. */
  private readonly floor = Object.assign(material.clone(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

  private readonly lights: VillageLights;
  private readonly w = { x: 0, y: 0, z: 0 };

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {
    this.lights = new VillageLights(scene);
  }

  update(f: Frame): void {
    const far = (v: Village) => hypot(v.x - f.x, v.z - f.z);
    if (this.look.due(f)) {
      this.wanted = this.sim.villages.around(f.x, f.z, f.reach + VILLAGE.reach).sort((a, b) => far(a) - far(b));
      for (const [id, s] of this.shown) if (!this.wanted.includes(s.village)) {
        this.scene.remove(s.group);
        for (const o of s.group.children) (o as THREE.Mesh).geometry.dispose(); // the washing too
        this.shown.delete(id);
      }
    }
    const next = this.wanted.find((v) => !this.shown.has(v.id));
    if (this.work?.village !== next) this.work = next ? { village: next, pieces: this.build(next) } : null;
    if (next && this.work) {
      let done: Shown | null = null;
      if (far(next) < SOON) done = finish(this.work.pieces);
      else for (const t0 = performance.now(); !done && performance.now() - t0 < BUILD_MS;) {
        const { done: ready, value } = this.work.pieces.next();
        if (ready) done = value;
      }
      if (done) {
        this.shown.set(next.id, done);
        this.scene.add(done.group);
        this.work = null;
      }
    }
    this.lights.start();
    for (const { village: v, group, floor, washing, lamps } of this.shown.values()) {
      group.position.set(v.x - f.origin.x, 0, v.z - f.origin.z);
      floor.position.y = 3 * smooth(250, 900, far(v) / closerIn(f)); // far land is drawn with larger facets that may stand above the real ground
      if (washing) {
        washing.mesh.visible = far(v) < CLOTH * closerIn(f);
        if (washing.mesh.visible) {
          this.sim.windAt(v.x, v.z, v.y + WASHING.y, this.w);
          washing.update(this.w.x, this.w.z, f.t, f.gameDt, f.calm);
        }
      }
      this.lights.add(lamps, group.position, this.sim.hour, f);
    }
    this.lights.finish();
  }

  private *build(village: Village): Pieces<Shown> {
    const { x, z, plan } = village, ground: Ground = (u, v) => this.sim.land.ground(x + u, z + v), all: THREE.BufferGeometry[] = [], group = new THREE.Group();
    for (const h of [...plan.houses, ...plan.small]) {
      if (!h.model.blocks.length) continue;
      all.push(this.model(h).clone().applyMatrix4(new THREE.Matrix4().makeRotationY(h.turn).setPosition(h.x, h.y, h.z)));
      yield;
    }
    if (plan.fences.length) all.push(merge(fenceParts(plan.fences, ground)));
    yield;
    const floor = new THREE.Mesh(merge(yield* floorParts(plan, ground)), this.floor);
    yield;
    const body = new THREE.Mesh(mergeGeometries(all), material);
    body.castShadow = body.receiveShadow = floor.receiveShadow = true;
    group.add(body, floor);
    const lines = plan.small.filter((h) => h.id === 'washing'), washing = lines.length ? new Washing(lines) : undefined;
    if (washing) group.add(washing.mesh);
    return { village, group, floor, washing, lamps: lampsOf(village) };
  }

  /** Buildings of one kind and one look share a model. */
  private model({ id, look, model }: Built): THREE.BufferGeometry {
    const key = [id, look.wall, look.roof].join(' ');
    let g = this.models.get(key);
    if (!g) this.models.set(key, (g = buildingGeometry(model)));
    return g;
  }
}
