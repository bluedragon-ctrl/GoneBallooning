import * as THREE from 'three';
import { CFG } from '../config';
import { landEffect } from '../sim/effects';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';
import { pathAt, traceWind, veilMesh, type PathPoint } from './windPath';

/** Points of a path, and how many of its pieces the ribbon covers at once. */
const KNOTS = 33, LONG = 14;
/** Corners of one piece: a lit and a shaded half, two triangles each. */
const CORNERS = 12;
/** The shaded half keeps ribbons visible over snow and bright rock. */
export const LIT = [1, 1, 1] as const, SHADED = [0.6, 0.7, 0.78] as const;
/** For each corner of a piece: whether it is at its far end, and where its place stands in `edge`, counted from the near end. */
const NEXT = Array.from({ length: CORNERS }, (_, c) => ([2, 3, 5].includes(c % 6) ? 1 : 0));
const FROM = NEXT.map((next, c) => next * 9 + (Math.floor(c / 6) + ([1, 4, 5].includes(c % 6) ? 1 : 0)) * 3);
/** How wide a ribbon is at each of its points, from tail to head. */
const WIDTH = Array.from({ length: LONG + 1 }, (_, k) => Math.sin(Math.PI * (k / LONG) ** 1.6) ** 0.7);
/** The land counts as shaping the wind from this strength on. */
const FELT = 0.15;
/** Waves show to a balloon at most this many metres below them. */
const WAVE_SHOWS = 220;
/** Ribbons this close to the eye are hidden, metres: they would cross the whole picture. */
const CLOSE = [18, 65] as const;

/** free: a short ribbon of the free wind. Otherwise a long one, where the land shapes the wind. */
interface Ribbon { free: boolean; age: number; life: number; strength: number; path: Float32Array }

/**
 * Pale ribbons along the way the air takes. Short ones show the free wind above and below the balloon. Long ones show, from farther
 * away, where the land shapes the wind: they climb slopes, dip behind them, rise over sunny ground and turn into valleys.
 * Each runs along a path worked out once.
 */
export class AirPaths {
  private readonly all: Ribbon[];
  private readonly pos: Float32Array;
  private readonly color: Float32Array;
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly p: PathPoint = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };
  /** Per point of the ribbon: left edge, middle, right edge. */
  private readonly edge = new Float32Array((LONG + 1) * 9);
  private readonly alpha = new Float32Array(LONG + 1);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const { long, short, again } = CFG.airPaths, count = long.count + short.count;
    this.all = Array.from({ length: count }, (_, i) => ({ free: i >= long.count, age: 0, life: Math.random() * again, strength: 0, path: new Float32Array(KNOTS * 3) }));
    this.pos = new Float32Array(count * LONG * CORNERS * 3);
    this.color = new Float32Array(count * LONG * CORNERS * 4);
    for (let v = 0; v < this.color.length / 4; v++) this.color.set(v % CORNERS < 6 ? LIT : SHADED, v * 4); // only the opacity changes later
    this.mesh = veilMesh(scene, this.pos, this.color);
  }

  update(f: Frame, eye: THREE.Vector3): void {
    const { mesh, all, pos } = this;
    mesh.visible = false;
    pos.fill(0);
    all.forEach((r, i) => {
      if (f.calm && i % 2) return;
      if ((r.age += f.gameDt) > r.life) this.begin(r, f);
      if (!r.strength) return;
      mesh.visible = true;
      this.draw(r, i, f, eye);
    });
    if (!mesh.visible) return;
    mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.color.needsUpdate = true;
    mesh.material.color.set('#ffffff').multiplyScalar(mix(0.6, 1, f.daylight));
    mesh.material.opacity = mix(0.45, 0.88, f.daylight);
  }

  /** Runs for every ribbon in every frame, so it makes no arrays and no objects. */
  private draw({ free, age, life, strength, path }: Ribbon, i: number, f: Frame, eye: THREE.Vector3): void {
    const { pos, color, edge, alpha, p } = this, { far, wide } = free ? CFG.airPaths.short : CFG.airPaths.long, head = (age / life) * (KNOTS - 1 + LONG);
    for (let k = 0; k <= LONG; k++) {
      // the head runs along the path and waits at its end until the tail has come in
      pathAt(path, head - LONG + k, p);
      const ex = p.x - eye.x, ey = p.y - eye.y, ez = p.z - eye.z, away = Math.sqrt(ex * ex + ey * ey + ez * ez);
      // across the wind and the line of sight, so the ribbon always shows its width
      const nx = p.ty * ez - p.tz * ey, ny = p.tz * ex - p.tx * ez, nz = p.tx * ey - p.ty * ex;
      const half = (wide * Math.max(0.1, away * 0.0011) * WIDTH[k]) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), up = ny < 0 ? -half : half; // the lit half is the upper one
      const ox = p.x - f.origin.x, oz = p.z - f.origin.z, dx = p.x - f.x, dz = p.z - f.z, o = k * 9;
      edge[o] = ox + nx * up;
      edge[o + 1] = p.y + ny * up;
      edge[o + 2] = oz + nz * up;
      edge[o + 3] = ox;
      edge[o + 4] = p.y;
      edge[o + 5] = oz;
      edge[o + 6] = ox - nx * up;
      edge[o + 7] = p.y - ny * up;
      edge[o + 8] = oz - nz * up;
      alpha[k] = strength * Math.min(1, (k / LONG) * 1.6) * smooth(CLOSE[0], CLOSE[1], away) * (1 - smooth(0.8 * far, far, Math.sqrt(dx * dx + dz * dz)));
    }
    let to = i * LONG * CORNERS;
    for (let k = 0; k < LONG; k++) for (let c = 0; c < CORNERS; c++, to++) {
      const from = k * 9 + FROM[c];
      pos[to * 3] = edge[from];
      pos[to * 3 + 1] = edge[from + 1];
      pos[to * 3 + 2] = edge[from + 2];
      color[to * 4 + 3] = alpha[k + NEXT[c]];
    }
  }

  /** A new ribbon at a random place, if the wind there is of its kind. If not, it looks again a little later. */
  private begin(r: Ribbon, f: Frame): void {
    const { sim } = this, { again, long, short } = CFG.airPaths, a = Math.random() * TAU;
    const away = r.free ? mix(short.from, 0.9 * short.far, Math.random()) : 0.9 * long.far * Math.random() ** 0.7;
    const x = f.x + Math.cos(a) * away, z = f.z + Math.sin(a) * away;
    const ground = sim.land.surface(x, z), around = f.y + 5 + (Math.random() - 0.5) * (r.free ? short.high : 50);
    // the land does most near the ground; some long ribbons are around the height of the balloon
    let y = r.free ? Math.max(ground + 3, around) : ground + mix(long.high[0], long.high[1], Math.random());
    if (!r.free && Math.random() < 0.4) y = Math.max(y, around);
    // storm updrafts begin well above the ground
    if (!r.free && Math.random() < sim.roughAir.storm(sim.weather.wind)) y = Math.max(y, around);
    // mountain waves are far above the ground; ribbons there show them also to a balloon below
    const wave = r.free || Math.random() < 0.5 ? undefined : sim.waves.from(x, z);
    if (wave !== undefined && wave - f.y < WAVE_SHOWS) y = Math.max(wave, around) + 60 * Math.random();
    const effect = landEffect(sim, x, z, y);
    r.age = 0;
    r.life = again * (0.5 + Math.random());
    r.strength = r.free ? (effect < FELT ? 1 : 0) : effect < FELT ? 0 : effect;
    if (!r.strength) return;
    const step = (r.free ? short : long).seconds / (KNOTS - 1);
    r.life = step * (KNOTS - 1 + LONG);
    traceWind(sim, r.path, x, y, z, step, (px, pz, py) => Math.max(py, sim.land.surface(px, pz) + 1.5));
  }
}
