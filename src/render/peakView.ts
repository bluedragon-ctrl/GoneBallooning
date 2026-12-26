import * as THREE from 'three';
import { CFG } from '../config';
import { LIT_THROUGH } from '../data/light';
import { mix, smooth } from '../sim/math';
import { plumeOf } from '../sim/mountainAir';
import type { Peak } from '../sim/peaks';
import { fixedChance as chance } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import { merge, part } from './geometry';
import type { Sky } from './sky';

/** Most tops with a plume or a cap at once, the veils in a plume, and the parts of each. */
const PLUMES = 16, VEILS = 9, PARTS = 12, CAPS = 8, OPACITY = 1.25;
/** Two triangles for each part of a veil: which end, and which edge. */
const CORNERS = [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const;
/** Soft ups and downs from 0 to 1 along a line. */
const run = (id: number, at: number) => { const i = Math.floor(at); return mix(chance(id, i % 9973), chance(id, (i + 1) % 9973), smooth(0, 1, at - i)); };
/** The wind at a top is worked out again after this many frames, and followed this slowly, per second. */
const FRESH = 12, FOLLOW = 0.25;
/** Cells of the world searched for a top per frame. */
const SEARCH = 2;

interface Top {
  peak: Peak;
  /** The wind there, and what it is turning to. */
  x: number;
  y: number;
  z: number;
  to: { x: number; y: number; z: number };
  cap: number;
}

/** Snow that strong wind blows off white mountain tops, and the smooth clouds that some high ones wear. */
export class PeakView {
  private readonly pos = new Float32Array(PLUMES * VEILS * PARTS * 18);
  private readonly color = new Float32Array(PLUMES * VEILS * PARTS * 24);
  /** Of one veil: both edges and how thick it is there. */
  private readonly knots = new Float32Array((PARTS + 1) * 7);
  private readonly veils: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly tone = new THREE.Color();
  private readonly cloud = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false });
  private readonly caps: THREE.InstancedMesh;
  private readonly tops = new Map<Peak, Top>();
  private readonly look = new Refresh(2, 150);
  private readonly white = new THREE.Color('#ffffff');
  private readonly dummy = new THREE.Object3D();
  private wanted: [number, number][] = [];
  private frames = 0;

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.color, 4));
    this.veils = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.veils.frustumCulled = false;
    scene.add(this.veils);
    // smooth plates on top of each other, 2 m wide in all
    const plate = (y: number, r: number, thick: number, id: number) => part(new THREE.IcosahedronGeometry(1, 2), '#ffffff', { at: [0.04 * id, y, 0], scale: [r, thick, r], id, vary: 0.02 });
    this.caps = new THREE.InstancedMesh(merge([plate(0, 1, 0.09, 0), plate(0.1, 0.78, 0.08, 1), plate(0.185, 0.5, 0.065, 2)]), this.cloud, CAPS);
    this.caps.frustumCulled = false;
    this.caps.count = 0;
    scene.add(this.caps);
  }

  /** Finds all tops in view at once. */
  settle(f: Frame): void {
    this.tops.clear();
    this.plan(f);
    while (this.wanted.length) this.search();
    for (const t of this.tops.values()) t.cap = this.capOf(t);
  }

  private plan(f: Frame): void {
    const { cell } = CFG.peaks, away = (x: number, z: number) => Math.hypot(x - f.x, z - f.z), i0 = Math.floor(f.x / cell), j0 = Math.floor(f.z / cell), n = Math.ceil(f.reach / cell);
    for (const p of this.tops.keys()) if (away(p.x, p.z) > f.reach + 2 * cell) this.tops.delete(p);
    this.wanted = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) this.wanted.push([i0 + i, j0 + j]);
    const far = ([i, j]: [number, number]) => away((i + 0.5) * cell, (j + 0.5) * cell);
    this.wanted = this.wanted.filter((c) => far(c) < f.reach + cell).sort((a, b) => far(b) - far(a)); // the nearest come last, and are taken first
  }

  private search(): void {
    const c = this.wanted.pop(), peak = c && this.sim.peaks.in(...c);
    if (!peak || this.tops.has(peak)) return;
    const { x, y, z } = this.windAt(peak, { x: 0, y: 0, z: 0 });
    this.tops.set(peak, { peak, x, y, z, to: { x, y, z }, cap: 0 });
  }

  private windAt = (p: Peak, out: { x: number; y: number; z: number }) => this.sim.windAt(p.x, p.z, p.h + 14, out);

  private capOf({ peak, x, z }: Top): number {
    const { time, weather, mountainAir } = this.sim;
    return mountainAir.cap(peak, time, Math.hypot(x, z), weather.cover, weather.dark);
  }

  update(f: Frame, sky: Sky): void {
    const { sim, tops, cloud } = this;
    if (this.look.due(f)) this.plan(f);
    for (let i = 0; i < SEARCH; i++) this.search();
    this.frames++;
    const follow = 1 - Math.exp(-FOLLOW * f.gameDt);
    let i = 0;
    for (const t of tops.values()) {
      if ((this.frames + i++) % FRESH === 0) this.windAt(t.peak, t.to);
      for (const k of ['x', 'y', 'z'] as const) t[k] += (t.to[k] - t[k]) * follow;
      t.cap += (this.capOf(t) - t.cap) * follow * 0.4;
    }
    cloud.emissive.copy(sky.tone.horizon).multiplyScalar(LIT_THROUGH.cloud * (1 - sim.weather.dark * 0.7));
    const near = [...tops.values()].sort((a, b) => Math.hypot(a.peak.x - f.x, a.peak.z - f.z) - Math.hypot(b.peak.x - f.x, b.peak.z - f.z));
    this.plumes(f, near, sky);
    this.wear(f, near);
  }

  /** Each plume is a sheaf of veils that widen along the wind. Thicker and thinner parts run along them as fast as it blows. */
  private plumes(f: Frame, near: Top[], sky: Sky): void {
    const { sim: { time }, pos, color, veils } = this, tone = this.tone.copy(this.white).lerp(sky.tone.light, 0.35).multiplyScalar(mix(0.3, 1, f.daylight));
    let left = PLUMES, n = 0;
    for (const { peak, x, y, z } of near) {
      const speed = Math.hypot(x, z), away = Math.hypot(peak.x - f.x, peak.z - f.z), power = plumeOf(peak, speed) * (1 - smooth(0.85 * f.reach, f.reach, away)), thin = mix(0.2, 1, smooth(70, 260, away)); // from close by, veils would show their edges
      if (power < 0.03) continue;
      const wx = x / speed, wz = z / speed, long = mix(60, 190, power) * (0.8 + 0.4 * peak.luck);
      for (let v = 0; v < VEILS; v++) {
        const id = peak.luck * 90 + v * 7, luck = (k: number) => chance(id, k), start = (v / (VEILS - 1) - 0.5) * 34, lean = (0.15 + 0.7 * ((v * 0.62) % 1)) * Math.PI, reach = long * (0.6 + 0.4 * luck(1)), wide = 6 + 16 * luck(2), rise = 3 + 16 * luck(3);
        for (let k = 0; k <= PARTS; k++) {
          const s = k / PARTS, u = s * reach - 5, half = wide * (0.12 + 0.88 * Math.sqrt(s)), wave = 5 * s * Math.sin(u / 21 - (time * speed) / 26 + id), sway = 6 * s * Math.sin(u / 33 - (time * speed) / 37 + id * 2);
          const cx = peak.x + wx * u - wz * (start * (1 + 0.5 * s) + sway) - f.origin.x, cy = peak.h - 1 - 0.004 * start * start + rise * Math.sqrt(s) + half * 0.5 + wave * 0.5 + Math.min(0, y) * s * 4, cz = peak.z + wz * u + wx * (start * (1 + 0.5 * s) + sway) - f.origin.z;
          const up = half * Math.sin(lean), side = half * Math.cos(lean), o = k * 7;
          this.knots.set([cx - wz * side, cy + up, cz + wx * side, cx + wz * side, cy - up, cz - wx * side, power * thin * OPACITY * smooth(0, 0.1, s) * (1 - s) ** 0.8 * (0.25 + 0.75 * run(id, (u - time * speed) / 24))], o);
        }
        for (let k = 0; k < PARTS; k++) for (const [at, side] of CORNERS) {
          const o = (k + at) * 7;
          for (let c = 0; c < 3; c++) pos[n * 3 + c] = this.knots[o + side * 3 + c];
          color.set([tone.r, tone.g, tone.b, Math.min(0.75, this.knots[o + 6]) * (side ? 1 : 0.15)], n * 4); // the upper edge melts into the air
          n++;
        }
      }
      if (!--left) break;
    }
    veils.visible = n > 0;
    veils.geometry.setDrawRange(0, n);
    for (const a of [veils.geometry.attributes.position, veils.geometry.attributes.color] as THREE.BufferAttribute[]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = n > 0;
    }
  }

  private wear(f: Frame, near: Top[]): void {
    const { caps, dummy } = this;
    let n = 0;
    for (const { peak, x, z, cap } of near) {
      const k = cap * (1 - smooth(0.85 * f.reach, f.reach, Math.hypot(peak.x - f.x, peak.z - f.z)));
      if (k < 0.03 || n === CAPS) continue;
      const wide = (75 + 35 * peak.luck) * mix(0.4, 1, k);
      dummy.position.set(peak.x - f.origin.x, peak.h + 13, peak.z - f.origin.z);
      dummy.rotation.set(0, -Math.atan2(z, x), 0);
      dummy.scale.set(wide * 0.72, 75 * smooth(0, 0.8, k), wide); // it stands across the wind
      dummy.updateMatrix();
      caps.setMatrixAt(n++, dummy.matrix);
    }
    caps.count = n;
    caps.visible = n > 0;
    caps.instanceMatrix.needsUpdate = true;
  }
}
