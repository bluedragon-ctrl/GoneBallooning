import * as THREE from 'three';
import { CFG } from '../config';
import { landEffect } from '../sim/effects';
import { mix, smooth, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import type { Frame } from './frame';

/** Points of a path, and how many of its pieces the ribbon covers at once. */
const KNOTS = 33, LONG = 14;
/** Corners of one piece: a lit and a shaded half, two triangles each. */
const CORNERS = 12;
/** The shaded half keeps ribbons visible over snow and bright rock. */
const LIT = [1, 1, 1] as const, SHADED = [0.6, 0.7, 0.78] as const;
/** The land counts as shaping the wind from this strength on. */
const FELT = 0.15;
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
  private readonly w = { x: 0, y: 0, z: 0 };
  /** Per point of the ribbon: left edge, middle, right edge. */
  private readonly edge = new Float32Array((LONG + 1) * 9);
  private readonly alpha = new Float32Array(LONG + 1);

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const { long, short, again } = CFG.airPaths, count = long.count + short.count;
    this.all = Array.from({ length: count }, (_, i) => ({ free: i >= long.count, age: 0, life: Math.random() * again, strength: 0, path: new Float32Array(KNOTS * 3) }));
    this.pos = new Float32Array(count * LONG * CORNERS * 3);
    this.color = new Float32Array(count * LONG * CORNERS * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.color, 4));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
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

  private draw({ free, age, life, strength, path }: Ribbon, i: number, f: Frame, eye: THREE.Vector3): void {
    const { pos, color, edge, alpha } = this, { far, wide } = free ? CFG.airPaths.short : CFG.airPaths.long, part = age / life, head = part * (KNOTS - 1 + LONG);
    for (let k = 0; k <= LONG; k++) {
      // the head runs along the path and waits at its end until the tail has come in
      const at = Math.min(KNOTS - 1.001, Math.max(0, head - LONG + k)), j = Math.floor(at), q = at - j, a = j * 3;
      const tx = path[a + 3] - path[a], ty = path[a + 4] - path[a + 1], tz = path[a + 5] - path[a + 2];
      const x = mix(path[a], path[a + 3], q), y = mix(path[a + 1], path[a + 4], q), z = mix(path[a + 2], path[a + 5], q);
      const ex = x - eye.x, ey = y - eye.y, ez = z - eye.z, away = Math.hypot(ex, ey, ez), u = k / LONG;
      // across the wind and the line of sight, so the ribbon always shows its width
      const nx = ty * ez - tz * ey, ny = tz * ex - tx * ez, nz = tx * ey - ty * ex;
      const half = (wide * Math.max(0.1, away * 0.0011) * Math.sin(Math.PI * u ** 1.6) ** 0.7) / (Math.hypot(nx, ny, nz) || 1), up = ny < 0 ? -half : half; // the lit half is the upper one
      const ox = x - f.origin.x, oz = z - f.origin.z;
      edge.set([ox + nx * up, y + ny * up, oz + nz * up, ox, y, oz, ox - nx * up, y - ny * up, oz - nz * up], k * 9);
      alpha[k] = strength * Math.min(1, u * 1.6) * smooth(CLOSE[0], CLOSE[1], away) * (1 - smooth(0.8 * far, far, Math.hypot(x - f.x, z - f.z)));
    }
    for (let k = 0; k < LONG; k++) for (let side = 0; side < 2; side++) {
      const tone = side ? SHADED : LIT;
      for (let v = 0; v < 6; v++) {
        const next = v === 2 || v === 3 || v === 5 ? 1 : 0, across = v === 1 || v > 3 ? 1 : 0;
        const from = (k + next) * 9 + (side + across) * 3, to = (i * LONG + k) * CORNERS + side * 6 + v;
        for (let n = 0; n < 3; n++) {
          pos[to * 3 + n] = edge[from + n];
          color[to * 4 + n] = tone[n];
        }
        color[to * 4 + 3] = alpha[k + next];
      }
    }
  }

  /** A new ribbon at a random place, if the wind there is of its kind. If not, it looks again a little later. */
  private begin(r: Ribbon, f: Frame): void {
    const { sim, w } = this, { again, long, short } = CFG.airPaths, a = Math.random() * TAU;
    const away = r.free ? mix(short.from, 0.9 * short.far, Math.random()) : 0.9 * long.far * Math.random() ** 0.7;
    let x = f.x + Math.cos(a) * away, z = f.z + Math.sin(a) * away;
    const ground = sim.land.surface(x, z), around = f.y + 5 + (Math.random() - 0.5) * (r.free ? short.high : 50);
    // the land does most near the ground; some long ribbons are around the height of the balloon
    let y = r.free ? Math.max(ground + 3, around) : ground + mix(long.high[0], long.high[1], Math.random());
    if (!r.free && Math.random() < 0.4) y = Math.max(y, around);
    const effect = landEffect(sim, x, z, y);
    r.age = 0;
    r.life = again * (0.5 + Math.random());
    r.strength = r.free ? (effect < FELT ? 1 : 0) : effect < FELT ? 0 : effect;
    if (!r.strength) return;
    const step = (r.free ? short : long).seconds / (KNOTS - 1);
    r.life = step * (KNOTS - 1 + LONG);
    for (let k = 0; k < KNOTS; k++) {
      r.path.set([x, y, z], k * 3);
      sim.windAt(x, z, y, w);
      x += w.x * step;
      z += w.z * step;
      y = Math.max(y + w.y * step, sim.land.surface(x, z) + 1.5);
    }
  }
}
