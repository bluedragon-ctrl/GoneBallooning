import * as THREE from 'three';
import { mix, smooth, TAU } from '../src/sim/math';
import { mulberry, type Rng } from '../src/sim/random';
import { SKY_RADIUS } from '../src/render/stage';

/*
 * Draft of a richer night sky, for the user to judge. Places are given as degrees: azimuth (0 = north, 90 = east) and
 * height above the horizon. Every sight has something to show to the bare eye and more in the looking glass.
 */

export interface Sight { name: string; at: [number, number]; zoom: number }
/** What the page can turn to, and how much closer it is best seen. */
export const SIGHTS: Sight[] = [
  { name: 'Moon', at: [143.5, 52.1], zoom: 8 },
  { name: 'Ringed giant', at: [195, 28], zoom: 12 },
  { name: 'Striped planet', at: [166, 34], zoom: 14 },
  { name: 'Red planet', at: [216, 21], zoom: 16 },
  { name: 'Living planet', at: [100, 20], zoom: 16 },
  { name: 'Broken planet', at: [256, 32], zoom: 14 },
  { name: 'Comet', at: [47, 25], zoom: 3 },
  { name: 'Sky whale', at: [17, 40], zoom: 2.6 },
  { name: 'Rose nebula', at: [331, 43], zoom: 4 },
  { name: 'Dark pines', at: [284, 23], zoom: 4 },
  { name: 'The eye', at: [122, 36], zoom: 7 },
  { name: 'Pinwheel galaxy', at: [74, 43], zoom: 6 },
  { name: 'Spindle galaxy', at: [232, 45], zoom: 7 },
  { name: 'Two dancers', at: [148, 21], zoom: 7 },
  { name: 'The Balloon', at: [351, 19], zoom: 2.2 },
  { name: 'The Stag', at: [308, 24], zoom: 2.2 },
  { name: 'The Fish', at: [185, 48], zoom: 2.2 },
];
const at = (name: string) => SIGHTS.find((s) => s.name === name)!.at;
const RAD = Math.PI / 180;
const way = ([az, high]: [number, number]) => new THREE.Vector3(Math.sin(az * RAD) * Math.cos(high * RAD), Math.sin(high * RAD), -Math.cos(az * RAD) * Math.cos(high * RAD));

type RGB = [number, number, number];
const rgb = (hex: string): RGB => new THREE.Color(hex).toArray() as RGB;
const blend = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Colour by a number from 0 to 1. */
const ramp = (...hex: string[]) => { const c = hex.map(rgb); return (v: number): RGB => { const p = Math.min(0.9999, Math.max(0, v)) * (c.length - 1), i = Math.floor(p); return blend(c[i], c[i + 1], p - i); }; };

const spot = (x: number, y: number, n: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number, n: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return mix(mix(spot(i, j, n), spot(i + 1, j, n), u), mix(spot(i, j + 1, n), spot(i + 1, j + 1, n), u), v);
}
const cloud = (x: number, y: number, n: number) => noise(x, y, n) * 0.55 + noise(x * 2.1, y * 2.1, n + 1) * 0.3 + noise(x * 4.3, y * 4.3, n + 2) * 0.15;

/** A flat drawing on the sky around one place. x runs to the right and y up, in degrees. */
class Patch {
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  readonly mid: THREE.Vector3;
  constructor(place: [number, number], private readonly turn = 0) {
    this.mid = way(place);
    this.right.crossVectors(this.mid, new THREE.Vector3(0, 1, 0)).normalize();
    this.up.crossVectors(this.right, this.mid);
  }
  to(x: number, y: number): THREE.Vector3 {
    const c = Math.cos(this.turn), s = Math.sin(this.turn);
    return this.mid.clone().addScaledVector(this.right, (x * c - y * s) * RAD).addScaledVector(this.up, (x * s + y * c) * RAD).normalize();
  }
}

/** All stars in one draw call. */
class Stars {
  readonly position: number[] = [];
  readonly color: number[] = [];
  readonly look: number[] = [];
  /** size in pixels of a picture 900 high; need = how many times closer it must be seen to show. */
  add(dir: THREE.Vector3, size: number, [r, g, b]: RGB, need = 0, light = 1): void {
    this.position.push(dir.x, dir.y, dir.z);
    this.color.push(r * light, g * light, b * light);
    this.look.push(size, need, spot(dir.x * 91, dir.z * 57, dir.y * 33) * TAU);
  }
}

/** All facets of clouds, tails and figures in one draw call. They add light, or cover what is behind them, or both. */
class Facets {
  readonly position: number[] = [];
  readonly color: number[] = [];
  readonly look: number[] = [];
  /** cover: 0 only adds light, 1 hides what is behind. flow: phase of the shimmer. show: [from, to] times closer. */
  tri(p: THREE.Vector3[], c: RGB[], light: number[], cover = 0, flow = [-1, -1, -1], show: [number, number] = [0, 99]): void {
    for (let i = 0; i < 3; i++) {
      this.position.push(p[i].x, p[i].y, p[i].z);
      this.color.push(c[i][0] * light[i], c[i][1] * light[i], c[i][2] * light[i], cover * (cover ? light[i] : 0));
      this.look.push(flow[i], show[0], show[1]);
    }
  }
  /** Uneven triangles over a rectangle. paint gives colour and strength at a place; facets differ a little. */
  field(patch: Patch, wide: number, high: number, cell: number, random: Rng, paint: (x: number, y: number) => [RGB, number], uneven = 0.15, cover = 0): void {
    const nx = Math.ceil(wide / cell), ny = Math.ceil(high / cell / 0.87), pts: { p: THREE.Vector3; c: RGB; l: number }[][] = [];
    for (let j = 0; j <= ny; j++) pts.push(Array.from({ length: nx + 1 }, (_, i) => {
      const x = (i + (j % 2) / 2 - nx / 2 + (random() - 0.5) * 0.6) * cell, y = (j - ny / 2 + (random() - 0.5) * 0.6) * cell * 0.87, [c, l] = paint(x, y);
      return { p: patch.to(x, y), c, l };
    }));
    const put = (...v: { p: THREE.Vector3; c: RGB; l: number }[]) => {
      if (Math.max(...v.map((q) => q.l)) < 0.012) return;
      const f = 1 + (random() - 0.5) * 2 * uneven, c = blend(blend(v[0].c, v[1].c, 0.5), v[2].c, 0.33); // one colour per facet, soft only at its strength
      this.tri(v.map((q) => q.p), [c, c, c], v.map((q) => Math.max(0, mix(q.l, (v[0].l + v[1].l + v[2].l) / 3, 0.55) * f) * (q.l < 0.004 ? 0.25 : 1)), cover, [-2, -2, -2]);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i], d = pts[j + 1][i + 1];
      if (j % 2) { put(a, b, d); put(a, d, c); } else { put(a, b, c); put(b, d, c); }
    }
  }
}

const STAR_COLOURS = ['#a9c4ff', '#cfdcff', '#ffffff', '#fff1cf', '#ffd79a', '#ffb089', '#ffb7dc', '#a8ffe6'].map(rgb);
const tint = (r: Rng): RGB => STAR_COLOURS[Math.min(7, Math.floor(r() ** 1.25 * 8))];

/** Across the river of stars: its middle runs along a great circle, highest in the north-west. */
const RIVER = way([152, 38]); // its pole
const RIVER_X = new THREE.Vector3(0, 1, 0).cross(RIVER).normalize(), RIVER_Y = RIVER.clone().cross(RIVER_X);
const inRiver = (along: number, off: number) => RIVER_X.clone().multiplyScalar(Math.cos(along) * Math.cos(off)).addScaledVector(RIVER_Y, Math.sin(along) * Math.cos(off)).addScaledVector(RIVER, Math.sin(off));

function river(facets: Facets, stars: Stars, random: Rng): void {
  const cell = 1.15 * RAD, half = 17 * RAD, n = Math.round(TAU / cell), m = Math.round((2 * half) / cell / 0.87), cold = ramp('#1c3a8c', '#2f62c8', '#5a86ec', '#9db4ff', '#e0e4ff'), warm = ramp('#3a2c98', '#6d48c8', '#b45cc8', '#f07cae', '#ffc0a8');
  const strength = (a: number, o: number) => {
    const wide = mix(0.45, 1, 0.5 + 0.5 * Math.cos(a - 1.9)) * (0.75 + 0.5 * noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 3)) * 11 * RAD, mid = (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 8) - 0.5) * 9 * RAD, u = (o - mid) / wide;
    const body = Math.exp(-u * u * 1.6), x = Math.cos(a) * 9 + 20, y = Math.sin(a) * 9 + 20 + o * 9, dark = smooth(0.42, 0.66, cloud(x * 1.1, y * 1.1 + u, 21)) * Math.exp(-((u - 0.12) ** 2) * 5);
    return { light: body * (0.45 + 0.9 * cloud(x * 1.6, y * 1.6, 11)) * (1 - 0.82 * dark) * smooth(half, half * 0.75, Math.abs(o)), heat: 0.5 + 0.5 * Math.cos(a - 1.9) };
  };
  const pts = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i) => {
    const a = (i + (j % 2) / 2 + (random() - 0.5) * 0.6) * cell, o = -half + (j + (j && j < m ? (random() - 0.5) * 0.6 : 0)) * cell * 0.87, s = strength(a, o);
    return { p: inRiver(a, o), l: s.light, c: blend(cold(s.light), warm(s.light), s.heat) };
  }));
  const put = (...v: { p: THREE.Vector3; l: number; c: RGB }[]) => {
    const mean = (v[0].l + v[1].l + v[2].l) / 3, f = 0.4 * (0.93 + random() * 0.14), c = blend(blend(v[0].c, v[1].c, 0.5), v[2].c, 0.33);
    if (mean > 0.02) facets.tri(v.map((q) => q.p), [c, c, c], v.map((q) => mix(q.l, mean, 0.5) * f));
  };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = pts[j][i], b = pts[j][k], c = pts[j + 1][i], d = pts[j + 1][k];
    if (j % 2) { put(a, b, d); put(a, d, c); } else { put(a, b, c); put(b, d, c); }
  }
  for (let i = 0; i < 60000; i++) {
    const a = random() * TAU, o = (random() + random() + random() - 1.5) * half * 1.1, s = strength(a, o).light, need = random() ** 0.6 * 9;
    if (random() < s * 1.1) stars.add(inRiver(a, o), 1.7 + random() * 1.3, blend(tint(random), [1, 1, 1], 0.2), need < 2.8 ? 0 : need, need < 2.8 ? 0.35 + random() * 0.5 : 0.85);
  }
}

/** Young stars, some seen only in the glass. */
function sprinkle(stars: Stars, patch: Patch, n: number, random: Rng, where: () => [number, number], color: (r: Rng) => RGB, need: [number, number] = [2, 7], size: [number, number] = [2, 4]): void {
  for (let i = 0; i < n; i++) stars.add(patch.to(...where()), mix(size[0], size[1], random() ** 3), color(random), mix(need[0], need[1], random()));
}
const around = (random: Rng, wide: number, high = wide) => (): [number, number] => { const a = random() * TAU, r = Math.sqrt(random()); return [Math.cos(a) * r * wide, Math.sin(a) * r * high]; };

function rose(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch(at('Rose nebula')), hue = ramp('#fff0b8', '#ffb070', '#ff6f91', '#d04fb4', '#6a45c8', '#2f3f9c');
  f.field(p, 13, 13, 0.36, random, (x, y) => {
    const r = Math.hypot(x, y) / 5.4, a = Math.atan2(y, x), petal = Math.abs(Math.sin(a * 2.5 + r * 3.2)), inner = Math.abs(Math.sin(a * 2.5 + 1.3 - r * 4));
    const edge = 0.62 + 0.38 * petal, l = smooth(edge, edge * 0.55, r) * (0.35 + 0.65 * Math.max(petal, inner * smooth(0.75, 0.3, r))) * (0.6 + 0.8 * cloud(x * 0.9 + 9, y * 0.9 + 9, 31));
    return [hue(r * 1.05 + (0.5 - petal) * 0.16), l * mix(0.95, 0.5, r)];
  });
  sprinkle(s, p, 90, random, around(random, 5), () => rgb(random() < 0.5 ? '#fff4d0' : '#ffd0e4'));
  sprinkle(s, p, 7, random, around(random, 0.8), () => rgb('#fffbe8'), [0, 0], [5, 9]);
}

/** A whale of light that swims along the river of stars. */
function whale(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch(at('Sky whale'), 0.22), hue = ramp('#1b3f8f', '#2a7fc0', '#3fc4c8', '#9af0d8', '#f2ffe6');
  const half = (x: number) => (x > 5.5 ? 0 : x > 0 ? 2.5 * Math.sqrt(Math.max(0, 1 - (x / 5.6) ** 2.6)) : 2.5 * Math.max(0.09, 1 - (-x / 8.6)) ** 1.25); // head to the right
  const mid = (x: number) => (x < 0 ? 0.045 * x * x : -0.02 * x * x);
  const inside = (x: number, y: number) => {
    const h = half(x), body = h > 0 && x > -8 ? 1 - Math.abs(y - mid(x)) / h : -1; // tail flukes and fin after it
    const limb = (ax: number, ay: number, bx: number, by: number, w: number) => { const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return 1 - Math.hypot(x - ax - dx * t, y - ay - dy * t) / (w * (0.35 + Math.sin(Math.PI * (0.18 + 0.78 * t)))); };
    const fluke = Math.max(limb(-7.9, 2.8, -9.3, 5.4, 0.62), limb(-7.9, 2.8, -10.8, 2.7, 0.62)), fin = limb(1.9, -1.5, -0.9, -4, 0.72);
    return Math.max(body, fluke, fin);
  };
  f.field(p, 24, 13, 0.4, random, (x, y) => {
    const d = inside(x, y), belly = smooth(0.4, -1.6, y - mid(x)), grooves = belly > 0.3 && x > 0.5 && d > 0 ? 0.75 + 0.35 * Math.sin((y - mid(x)) * 7) : 1;
    const l = smooth(-0.12, 0.3, d) * (0.42 + 0.5 * belly + 0.35 * cloud(x * 0.7 + 30, y * 0.7 + 30, 41)) * grooves, mist = 0.16 * smooth(-1.6, 0.2, d) * cloud(x * 0.5 + 60, y * 0.5 + 60, 45);
    return [hue(0.12 + 0.62 * belly * smooth(0, 0.4, d) + 0.35 * (1 - smooth(0, 0.3, Math.abs(d - 0.12)))), l * 0.62 + mist];
  }, 0.16);
  sprinkle(s, p, 110, random, () => { for (;;) { const x = mix(-9, 5.6, random()), y = mix(-4, 4.5, random()); if (inside(x, y) > 0.05) return [x, y]; } }, () => rgb('#d8fff4'), [0, 7]);
  s.add(p.to(3.9, 0.15), 11, rgb('#fff6c8')); // its eye
  for (let i = 0; i < 60; i++) { const h = random(), side = (random() - 0.5) * 2; s.add(p.to(2.4 + side * (0.2 + h * h * 2.2), 2.3 + h * 2.7 - side * side * h), 2 + random() * 2.4, rgb('#bff6ff'), random() < 0.4 ? 0 : 1 + random() * 4); } // its breath
}

/** Trees of dark dust in front of a glowing cloud. */
function pines(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch(at('Dark pines')), hue = ramp('#5a1f5c', '#b03a5a', '#f0683c', '#ffb050', '#fff0b0');
  f.field(p, 17, 12, 0.42, random, (x, y) => {
    const u = x / 7.5, v = (y + 0.8) / 4.6, r = Math.hypot(u, v), l = smooth(1.05, 0.25, r + (cloud(x * 0.5 + 70, y * 0.5 + 70, 51) - 0.5) * 0.9);
    return [hue(l * 0.75 + 0.25 * cloud(x + 80, y + 80, 55) - 0.1), l * 0.72];
  });
  const dark = [rgb('#0c1030'), rgb('#141237'), rgb('#1d1840'), rgb('#2c1c46')];
  const cut = (pts: [number, number][], c: RGB, strong = 0.97) => f.tri(pts.map(([x, y]) => p.to(x, y)), [c, c, c], [strong, strong, strong], 1);
  for (const [x, high, base] of [[-3.6, 3.1, -3.4], [-1.9, 5.2, -3.7], [0.2, 3.7, -3.8], [1.5, 6.1, -3.8], [3.4, 3.9, -3.5], [4.6, 2.5, -3.2], [-5, 2, -3]] as const) {
    const tiers = 5, wide = high * 0.23;
    for (let i = 0; i < tiers; i++) {
      const y0 = base + high * (0.1 + 0.17 * i), top = Math.min(base + high, y0 + high * 0.36), w = wide * (1 - i * 0.17), lean = (random() - 0.5) * 0.12;
      cut([[x - w, y0 - 0.1 * w], [x + lean, y0 + 0.12 * w], [x, top]], dark[1 + (i % 2)]);
      cut([[x + lean, y0 + 0.12 * w], [x + w, y0 - 0.1 * w], [x, top]], dark[i % 2 ? 3 : 2]);
    }
    cut([[x - 0.1, base - 0.4], [x + 0.1, base - 0.4], [x, base + high * 0.3]], dark[0]);
  }
  let last: [number, number] = [-6.4, -3.6]; // the ground they stand on, which fades out below
  for (let i = 1; i <= 16; i++) {
    const next: [number, number] = [-6.4 + i * 0.8, -3.55 + (random() - 0.4) * 0.6 - Math.abs(i - 8) * 0.03], a = p.to(...last), b = p.to(...next), c = p.to(next[0], -5), d = p.to(last[0], -5), k = dark[i % 3], e = Math.min(1, i / 3, (17 - i) / 3), q = Math.min(1, (i - 1) / 3, (18 - i) / 3);
    f.tri([a, d, b], [k, k, k], [q * 0.97, 0, e * 0.97], 1); f.tri([b, d, c], [k, k, k], [e * 0.97, 0, 0], 1);
    last = next;
  }
  sprinkle(s, p, 60, random, () => [mix(-6, 6, random()), mix(0, 4, random())], () => rgb('#ffe9c0'), [1, 7]);
  s.add(p.to(-0.5, 2.6), 9, rgb('#fff6d8'));
}

function eye(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch(at('The eye'), 0.35), iris = ramp('#10264f', '#2fb8c4', '#8ff0c0', '#ffd070', '#ff7a4a', '#a03468', '#2a2060');
  f.field(p, 8, 7, 0.17, random, (x, y) => {
    const a = Math.atan2(y * 1.35, x), r = Math.hypot(x, y * 1.35) / 2.5, rays = 0.75 + 0.5 * noise(a * 7 + 50, r * 1.2, 61), ring = Math.exp(-(((r - 0.62) / 0.24) ** 2)), core = 0.22 * smooth(0.6, 0, r), veil = 0.2 * smooth(1.45, 0.8, r + 0.35 * noise(a * 4 + 50, 2, 65));
    return [iris((r - 0.12) * 0.95), (ring * rays + core + veil) * 0.8];
  });
  s.add(p.to(0, 0), 7, rgb('#eaf6ff'), 2);
  sprinkle(s, p, 26, random, around(random, 3.4), () => rgb('#c8f4ff'), [3, 9]);
}

function spiral(f: Facets, s: Stars, random: Rng, p: Patch, size: number, flat: number, spin: number, cool: string, cell: number, knots = 420): void {
  const hue = ramp('#fff3cc', '#ffd49a', '#e79ac8', cool, '#3347a8'), arms = (x: number, y: number) => { const r = Math.hypot(x, y / flat) / size, a = Math.atan2(y / flat, x); return { r, arm: 0.5 + 0.5 * Math.cos(2 * (a - spin * Math.log(r + 0.09) * 2.3)) }; };
  f.field(p, size * 2.5, size * 2.5 * flat, cell, random, (x, y) => {
    const { r, arm } = arms(x, y), dust = 0.75 + 0.5 * cloud(x * 4 / size + 20, y * 4 / size + 20, 71);
    return [hue(r * 1.05), (0.95 * Math.exp(-r * r * 26) + (0.1 + 0.62 * arm ** 1.6) * smooth(1.1, 0.35, r) * dust * smooth(0, 0.2, r) * 0.95) * 0.85];
  }, 0.14);
  for (let i = 0; i < knots; i++) {
    const [x, y] = around(random, size, size * flat)(), { r, arm } = arms(x, y);
    if (random() < arm ** 3) s.add(p.to(x, y), 1.8 + random() * 1.6, rgb(random() < 0.25 ? '#ff9ccc' : r < 0.35 ? '#ffe6b8' : '#c6d8ff'), 2.5 + random() * 7);
  }
  s.add(p.to(0, 0), 5, rgb('#fff6dc'));
}

function spindle(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch(at('Spindle galaxy'), 0.6), hue = ramp('#fff2c8', '#ffc890', '#c98ad0', '#4c5cc0');
  f.field(p, 9, 3.6, 0.15, random, (x, y) => {
    const u = Math.abs(x) / 3.9, disc = Math.exp(-((y / (0.3 * (1 - u * 0.7) + 0.05)) ** 2)) * smooth(1, 0.15, u), bulge = Math.exp(-(x * x) / 0.7 - (y * y) / 0.36), lane = Math.exp(-(((y + 0.07 + 0.05 * Math.sin(x * 3)) / 0.09) ** 2)) * smooth(1, 0.5, u);
    return [hue(u * 1.1 + Math.abs(y) * 0.3), Math.max(0, disc * 0.8 + bulge * 0.95) * (1 - 0.88 * lane)];
  }, 0.13);
  sprinkle(s, p, 60, random, () => [(random() + random() - 1) * 3.8, (random() - 0.5) * 0.5], () => rgb('#dfe4ff'), [4, 10], [1.8, 2.6]);
}

function dancers(f: Facets, s: Stars, random: Rng): void {
  const [az, high] = at('Two dancers');
  spiral(f, s, random, new Patch([az - 1.1, high + 0.5], 0.5), 1.25, 0.72, 1, '#58b8e8', 0.12, 150);
  spiral(f, s, random, new Patch([az + 1.3, high - 0.7], -0.6), 0.85, 0.6, -1, '#e070b0', 0.1, 100);
  const p = new Patch([az, high]), hue = ramp('#8fb8ff', '#e8a0d8');
  f.field(p, 7, 5, 0.15, random, (x, y) => { // the veil that joins them, and a long trail
    const k = (x + 3.2) / 6.4, line = 0.35 + 1.0 * Math.sin(k * 5.2 + 0.5) * (0.4 + Math.abs(k - 0.5)), d = Math.abs(y - line) / 0.22;
    return [hue(k), 0.3 * Math.exp(-d * d) * smooth(0, 0.25, k) * smooth(1, 0.7, k)];
  });
}

/** Head and two tails: a straight blue one of gas, and a broad bent one of golden dust. */
function comet(f: Facets, s: Stars, random: Rng): void {
  const p = new Patch([47, 20], 0.55), long = 21;
  const tail = (length: number, wide: number, bend: number, hue: (v: number) => RGB, strips: number, power: number) => {
    for (let i = 0; i < strips; i++) {
      const u0 = (i / strips) * 2 - 1, u1 = ((i + 1) / strips) * 2 - 1, reach = length * mix(0.62, 1, random()) * (1 - 0.35 * Math.abs(u0)), bright = power * mix(0.72, 1, random()) * (1 - 0.55 * Math.abs(u0)), steps = 16;
      const point = (u: number, k: number) => p.to(u * (0.32 + wide * (k * reach / length) ** 0.85) + bend * (k * reach / length) ** 2 * (length / long), k * reach - 0.1);
      const light = (k: number) => bright * (1 - k) ** 1.15 * smooth(-0.02, 0.03, k), flow = (k: number) => k * 26 + i * 0.5;
      for (let j = 0; j < steps; j++) {
        const a = (j / steps) ** 1.4, b = ((j + 1) / steps) ** 1.4, ca = hue(a), cb = hue(b), pa = [point(u0, a), point(u1, a)], pb = [point(u0, b), point(u1, b)];
        f.tri([pa[0], pa[1], pb[0]], [ca, ca, cb], [light(a), light(a), light(b)], 0, [flow(a), flow(a), flow(b)]);
        f.tri([pa[1], pb[1], pb[0]], [ca, cb, cb], [light(a), light(b), light(b)], 0, [flow(a), flow(b), flow(b)]);
      }
    }
  };
  tail(21, 4.2, 6.5, ramp('#fff3d0', '#ffd79a', '#f09a78', '#a05ab0'), 17, 0.62);
  tail(26, 1.1, -0.8, ramp('#e0fbff', '#7fd4ff', '#4a86f0', '#3a48b8'), 7, 0.62);
  const ring = (r0: number, r1: number, c: RGB, l0: number, l1: number, n = 14) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, v = 0.85 + random() * 0.3, q = (r: number, t: number) => p.to(Math.cos(t) * r, Math.sin(t) * r * 1.1); f.tri([q(r0, a), q(r1, a), q(r1, b)], [c, c, c], [l0 * v, l1 * v, l1 * v]); if (r0) f.tri([q(r0, a), q(r1, b), q(r0, b)], [c, c, c], [l0 * v, l1 * v, l0 * v]); } };
  ring(0, 0.34, rgb('#dffcff'), 0.9, 0.5); ring(0.34, 0.75, rgb('#7fe8e0'), 0.45, 0.14); ring(0.75, 1.5, rgb('#3f9ad0'), 0.14, 0);
  ring(0, 0.13, [1, 1, 1], 1, 1, 7);
  for (let i = 0; i < 130; i++) { const k = random() ** 1.4, u = (random() - 0.5) * 1.6; s.add(p.to(u * (0.3 + 2.6 * k) + 5.2 * k * k * 0.81, k * 15), 1.8 + random() * 1.8, rgb(random() < 0.6 ? '#ffe9bd' : '#bfeaff'), 1.6 + random() * 5, 1 - k * 0.6); }
}

/** Figures of the game's own world. Lines join them only in the glass, and not when it is close. */
function figures(f: Facets, s: Stars): void {
  const draw = (name: string, size: number, pts: [number, number, number][], lines: number[][], c: string) => {
    const p = new Patch(at(name)), color = rgb(c), line = rgb('#9fc0ff');
    for (const [x, y, m] of pts) s.add(p.to(x * size, y * size), m, m > 9 ? color : blend(color, [1, 1, 1], 0.5));
    for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
      const [ax, ay] = pts[l[i]], [bx, by] = pts[l[i + 1]], d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d, gap = 0.45 / size, w = 0.035 / size, q = (t: number, o: number) => p.to((ax + ux * t - uy * o) * size, (ay + uy * t + ux * o) * size);
      const a = q(gap, w), b = q(gap, -w), e = q(d - gap, w), g = q(d - gap, -w);
      f.tri([a, b, e], [line, line, line], [0.42, 0.42, 0.42], 0, undefined, [1.5, 5]); f.tri([b, g, e], [line, line, line], [0.42, 0.42, 0.42], 0, undefined, [1.5, 5]);
    }
  };
  draw('The Balloon', 1.45, [[0, 4.6, 11], [-2.4, 3.6, 7], [2.4, 3.6, 8], [-3, 1.2, 8], [3, 1.2, 7], [-1.1, -1.8, 7], [1.1, -1.8, 7], [-0.8, -3.6, 7], [0.8, -3.6, 7], [-0.7, -4.7, 6], [0.7, -4.7, 10]], [[0, 1, 3, 5, 7, 9, 10, 8, 6, 4, 2, 0], [5, 6], [7, 8]], '#ffc27a');
  draw('The Stag', 1.4, [[-3.6, 0.2, 7], [1.2, 0.5, 8], [-3.3, -4.2, 6], [-2.4, -1.4, 6], [1.5, -4.3, 7], [0.4, -1.6, 6], [2.5, 2.6, 7], [3.9, 2.2, 6], [2.6, 3.4, 11], [1.3, 4.6, 6], [0.4, 6, 7], [2.2, 6.2, 6], [3.8, 4.8, 6], [5.1, 6, 7], [3.6, 6.4, 6], [-4.4, 1, 6]], [[15, 0, 1, 6, 8, 7, 6], [0, 3, 2], [1, 5, 4], [3, 5], [8, 9, 10], [9, 11], [8, 12, 13], [12, 14]], '#dfe8ff');
  draw('The Fish', 1.4, [[4.6, 0.2, 11], [2.4, 1.8, 7], [-0.6, 1.9, 8], [-3, 0.3, 7], [-5.2, 2.1, 8], [-4.6, -1.8, 7], [-0.4, -1.4, 7], [2.6, -1.2, 6], [0.4, 3.5, 6]], [[0, 1, 2, 3, 4, 5, 3, 6, 7, 0], [1, 8, 2]], '#8ff0dc');
}

/** Bodies that turn: real globes, lit from the side by their sun. */
const globeMaterial = (sun: THREE.Vector3, power: { value: number }, back: { value: THREE.Color }, night = 0.16, soft = 0) => new THREE.ShaderMaterial({
  uniforms: { sun: { value: sun }, power, back, night: { value: night }, soft: { value: soft } }, transparent: true, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 color; attribute vec3 facet; attribute float shine; uniform vec3 sun; uniform float night, soft; varying vec3 c; varying float lit;
    void main() { float d = dot(normalize(mat3(modelMatrix) * facet), sun); lit = soft > 0. ? 1. : smoothstep(-.12, .75, d); lit = max(lit, shine); c = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: 'uniform float power, night; uniform vec3 back; varying vec3 c; varying float lit; void main() { gl_FragColor = vec4(mix(back, vec3(0.), lit * .8) + c * mix(night * .5, 1., lit), power); }',
});
type Paint = (p: THREE.Vector3, random: Rng) => { c: RGB; out?: number; shine?: number } | null;
function globe(detail: number, paint: Paint, random: Rng): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), q = g.attributes.position, position: number[] = [], color: number[] = [], facet: number[] = [], shine: number[] = [];
  const outs = new Map<string, number>(), key = (v: THREE.Vector3) => v.toArray().map((n) => n.toFixed(3)).join();
  for (let i = 0; i < q.count; i += 3) {
    const v = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(q, i + j)), mid = v[0].clone().add(v[1]).add(v[2]).normalize(), look = paint(mid, random);
    if (!look) continue;
    for (const p of v) { const k = key(p); if (!outs.has(k)) outs.set(k, 1 + (paint(p.clone(), random)?.out ?? 0)); p.multiplyScalar(outs.get(k)!); }
    const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(), f = 0.94 + random() * 0.12;
    for (const p of v) { position.push(...p.toArray()); color.push(...look.c.map((x) => x * f)); facet.push(...n.toArray()); shine.push(look.shine ?? 0); }
  }
  return body(position, color, facet, shine);
}
function body(position: number[], color: number[], facet: number[], shine: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('facet', new THREE.Float32BufferAttribute(facet, 3)); g.setAttribute('shine', new THREE.Float32BufferAttribute(shine, 1));
  return g;
}
function rings(bands: [number, number, string][], random: Rng): THREE.BufferGeometry {
  const position: number[] = [], color: number[] = [], facet: number[] = [], shine: number[] = [], n = 48;
  for (const [r0, r1, hex] of bands) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, v = (r: number, t: number) => [Math.cos(t) * r, 0, Math.sin(t) * r];
    for (const t of [[v(r0, a), v(r1, a), v(r1, b)], [v(r0, a), v(r1, b), v(r0, b)]]) { const f = 0.9 + random() * 0.2, c = rgb(hex); for (const p of t) { position.push(...p); color.push(...c.map((x) => x * f)); facet.push(0, 1, 0); shine.push(0); } }
  }
  return body(position, color, facet, shine);
}

/** A crater darkens its floor and lifts its rim. */
const craters = (list: [number, number, number, number][]) => list.map(([x, y, z, r]) => ({ at: new THREE.Vector3(x, y, z).normalize(), r }));
const MOON_SEAS = craters([[-0.4, 0.35, 1, 0.42], [0.2, 0.55, 1, 0.3], [0.45, 0.1, 1, 0.26], [-0.6, -0.15, 0.9, 0.3], [0.9, 0.3, 0.6, 0.3]]), MOON_HOLES = craters([[0.05, -0.62, 1, 0.17], [-0.35, -0.55, 1, 0.12], [0.5, -0.4, 1, 0.14], [0.75, 0.62, 0.8, 0.12], [-0.05, 0.02, 1, 0.1], [-0.75, 0.5, 0.7, 0.13], [0.2, -0.2, 1, 0.08], [-0.2, 0.85, 0.7, 0.11], [0.35, -0.8, 0.7, 0.1], [-0.7, -0.6, 0.6, 0.14]]);
const moonPaint: Paint = (p) => {
  let c = rgb('#d6d9ea'), out = 0;
  for (const s of MOON_SEAS) if (p.distanceTo(s.at) < s.r * (0.85 + 0.4 * noise(p.x * 5 + 9, p.y * 5 + 9, 3))) c = rgb('#9aa5cb');
  for (const h of MOON_HOLES) { const d = p.distanceTo(h.at) / h.r; if (d < 0.8) { c = rgb('#8d96bd'); out = -0.022; } else if (d < 1.3) { c = rgb('#eceefa'); out = 0.008; } }
  return { c, out };
};

export class NightSky {
  readonly group = new THREE.Group();
  /** Everything that is drawn is set by these. */
  private readonly power = { value: 1 };
  private readonly time = { value: 0 };
  private readonly closer = { value: 1 };
  private readonly pixels = { value: 1 };
  private readonly back = { value: new THREE.Color('#0b1533') };
  private readonly turning: { mesh: THREE.Object3D; speed: number }[] = [];

  constructor() {
    const random = mulberry(77), stars = new Stars(), facets = new Facets();
    river(facets, stars, random);
    for (let i = 0; i < 5200; i++) { // evenly over the sky, few bright ones
      const y = random() * 2 - 1, a = random() * TAU, r = Math.sqrt(1 - y * y), rare = random(), need = i < 1900 ? 0 : 1.4 + random() * 7;
      stars.add(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), need ? 1.8 + random() : rare < 0.014 ? 15 + random() * 9 : rare < 0.075 ? 7.5 + random() * 4 : rare < 0.3 ? 3.4 + random() * 1.4 : 1.9 + random() * 1.3, tint(random), need, need ? 0.9 : rare < 0.3 ? 1 : 0.35 + 0.6 * random());
    }
    for (const [az, high, n, wide, c] of [[262, 52, 46, 1.7, '#ffcf80'], [112, 50, 26, 1.5, '#a8c8ff'], [28, 24, 60, 0.9, '#ffe8c8']] as const) // clusters
      sprinkle(stars, new Patch([az, high]), n, random, () => { const [x, y] = around(random, wide)(), k = random(); return [x * k, y * k]; }, () => blend(rgb(c), [1, 1, 1], random() * 0.5), [0, 5], [2.4, 8]);
    rose(facets, stars, random); whale(facets, stars, random); pines(facets, stars, random); eye(facets, stars, random);
    spiral(facets, stars, random, new Patch(at('Pinwheel galaxy'), 0.45), 3.1, 0.62, 1, '#5f8df0', 0.17);
    spindle(facets, stars, random); dancers(facets, stars, random); comet(facets, stars, random); figures(facets, stars);
    this.group.add(this.facetMesh(facets), this.starPoints(stars));
    this.planets(random);
  }

  private facetMesh(f: Facets): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(f.color, 4)); g.setAttribute('look', new THREE.Float32BufferAttribute(f.look, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { power: this.power, time: this.time, closer: this.closer }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 color; attribute vec3 look; uniform float power, time, closer; varying vec4 c;
        void main() {
          float on = look.y > 0. ? smoothstep(look.y * .7, look.y, closer) * (1. - smoothstep(look.z * .75, look.z, closer)) : 1.;
          float flow = look.x < -1.5 ? mix(.6, 1., smoothstep(1., 2.6, closer)) : look.x < 0. ? 1. : .82 + .3 * sin(look.x - time * 1.3);
          c = color * power * on * flow * smoothstep(.0, .12, normalize(mat3(modelMatrix) * position).y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position * ${(SKY_RADIUS * 0.97).toFixed(1)}, 1.);
        }`,
      fragmentShader: 'varying vec4 c; void main() { gl_FragColor = c; }',
    }));
    m.renderOrder = -8; m.frustumCulled = false;
    return m;
  }

  private starPoints(s: Stars): THREE.Points {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.color, 3)); g.setAttribute('look', new THREE.Float32BufferAttribute(s.look, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { power: this.power, time: this.time, closer: this.closer, pixels: this.pixels }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 color, look; uniform float power, time, closer, pixels; varying vec3 c; varying float big;
        void main() {
          float on = look.y > 0. ? smoothstep(look.y * .6, look.y, closer) : 1., low = normalize(mat3(modelMatrix) * position).y;
          float twinkle = 1. - (.12 + .3 * smoothstep(.5, .05, low)) * (.5 + .5 * sin(time * (1.5 + look.z * .5) + look.z * 9.));
          c = color * power * on * twinkle * smoothstep(.0, .1, low);
          big = look.x;
          gl_PointSize = look.x * pixels * (1. + .28 * log2(closer)) * (look.x > 6. ? .85 + .15 * twinkle : 1.) * 1.25;
          gl_Position = on < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(position * ${(SKY_RADIUS * 0.965).toFixed(1)}, 1.);
        }`,
      // small ones are cut like gems, bright ones have four rays
      fragmentShader: `varying vec3 c; varying float big;
        void main() {
          vec2 p = abs(gl_PointCoord - .5) * 2.; float d = p.x + p.y;
          if (big < 6.) { if (d > 1.) discard; gl_FragColor = vec4(c, 1.); return; }
          float ray = sqrt(p.x) + sqrt(p.y), l = max(step(ray, .98) * (1. - .55 * d), step(d, .42)), halo = .16 * max(0., 1. - length(p));
          gl_FragColor = vec4(mix(c, vec3(dot(c, vec3(.4)) + c * .6), step(d, .3)) * l + c * halo, 1.);
        }`,
    }));
    m.renderOrder = -7.9; m.frustumCulled = false;
    return m;
  }

  private place(where: [number, number], wide: number, tilt: [number, number], sun: [number, number, number], night?: number) {
    const D = SKY_RADIUS * 0.95, holder = new THREE.Group(), dir = way(where);
    holder.position.copy(dir).multiplyScalar(D);
    holder.lookAt(0, 0, 0); // z towards the player
    const axis = new THREE.Group();
    axis.rotation.set(tilt[0], 0, tilt[1]);
    axis.scale.setScalar(Math.tan((wide / 2) * RAD) * D);
    holder.add(axis);
    this.group.add(holder);
    holder.updateMatrixWorld(true);
    const light = new THREE.Vector3(...sun).normalize().applyQuaternion(holder.quaternion), material = globeMaterial(light, this.power, this.back, night), flat = globeMaterial(light, this.power, this.back, night, 1);
    const add = (g: THREE.BufferGeometry, parent: THREE.Object3D = axis, m = material) => { const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -7; mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    return { axis, add, flat, turn: (mesh: THREE.Object3D, speed: number) => this.turning.push({ mesh, speed }) };
  }

  private planets(random: Rng): void {
    const moonOf = (color: string) => globe(2, (p) => ({ c: noise(p.x * 4 + 9, p.y * 4 + 9, 5) > 0.6 ? blend(rgb(color), [0.2, 0.2, 0.3], 0.3) : rgb(color) }), random);
    const orbit = (b: ReturnType<NightSky['place']>, r: number, size: number, color: string, start: number, speed: number) => { const o = new THREE.Group(), m = b.add(moonOf(color), o); m.position.x = r; m.scale.setScalar(size); o.rotation.y = start; b.axis.add(o); b.turn(o, speed); };

    this.place(at('Moon'), 3.4, [0, 0.2], [-0.75, 0.25, 0.75], 0.1).add(globe(20, moonPaint, random));

    const giant = this.place(at('Ringed giant'), 1.25, [0.42, -0.35], [0.8, 0.45, 0.7]), gold = ramp('#c98a58', '#f3cf92', '#e2a468', '#fff0c4', '#d99060', '#f7dca4', '#b9785a');
    giant.turn(giant.add(globe(9, (p) => ({ c: gold(p.y * 0.5 + 0.5 + 0.02 * Math.sin(p.x * 9)) }), random)), 0.05);
    giant.add(rings([[1.35, 1.58, '#a98a86'], [1.62, 1.98, '#f0d9ac'], [2, 2.1, '#c79a86'], [2.2, 2.45, '#c9b8d0']], random), giant.axis, giant.flat);
    orbit(giant, 3.1, 0.12, '#d8e4ff', 0.7, 0.16); orbit(giant, 3.9, 0.17, '#ffb98a', 3.6, 0.09);

    const striped = this.place(at('Striped planet'), 0.95, [0.2, 0.5], [-0.6, 0.35, 0.8]), blue = ramp('#2b5fc0', '#58b4ea', '#3a7cd4', '#a8ecf4', '#4a90e0', '#8a7ae8', '#3350b0');
    striped.turn(striped.add(globe(9, (p) => { const d = Math.hypot(p.x - 0.35, (p.y + 0.3) * 1.7, p.z - 0.85); return { c: d < 0.2 ? rgb('#fff4ff') : d < 0.33 ? rgb('#ff9fc8') : blue(p.y * 0.5 + 0.5 + 0.05 * Math.sin(Math.atan2(p.z, p.x) * 3 + p.y * 6)) }; }, random)), 0.12);
    orbit(striped, 1.9, 0.13, '#fff0c0', 2.6, 0.3); orbit(striped, 2.6, 0.1, '#e0c0ff', 0.4, 0.2); orbit(striped, 3.4, 0.2, '#b8f0d8', 5.6, 0.12);

    const red = this.place(at('Red planet'), 0.75, [0.3, -0.3], [0.7, 0.3, 0.8]);
    red.turn(red.add(globe(8, (p) => { const n = cloud(p.x * 2.4 + 9, p.y * 2.4 + p.z * 2 + 9, 81), crack = Math.abs(p.y + 0.1 * Math.sin(p.x * 7 + p.z * 3) + 0.05) < 0.05 && p.z > -0.2; return Math.abs(p.y) > 0.86 + 0.08 * n ? { c: rgb('#fff6f2'), out: 0.02 } : crack ? { c: rgb('#6a2438'), out: -0.03 } : { c: ramp('#9a3a3a', '#d8603f', '#f09a5c')(smooth(0.3, 0.7, n)) }; }, random)), 0.1);
    orbit(red, 1.8, 0.09, '#d8b8a8', 0.8, 0.45);

    const living = this.place(at('Living planet'), 0.8, [0.25, 0.35], [-0.7, 0.3, 0.8]);
    living.turn(living.add(globe(9, (p) => { const n = cloud(p.x * 1.9 + 9 + p.z, p.y * 1.9 + 9, 91), w = cloud(p.x * 2.6 + 40, p.y * 4.6 + p.z * 2 + 40, 95); return w > 0.6 ? { c: rgb('#ffffff'), out: 0.03 } : Math.abs(p.y) > 0.9 ? { c: rgb('#eaf6ff') } : n > 0.52 ? { c: rgb(n > 0.62 ? '#c8d070' : '#4fb070'), out: 0.012 } : { c: rgb('#2f86c8') }; }, random)), 0.14);
    orbit(living, 1.9, 0.24, '#f0e8ff', 0.5, 0.18);

    const broken = this.place(at('Broken planet'), 0.95, [0.15, 0.1], [-0.55, 0.45, 0.8], 0.24), wound = new THREE.Vector3(0.72, 0.42, 0.62).normalize();
    broken.add(globe(13, (p) => { const d = p.distanceTo(wound) + 0.22 * (noise(p.x * 6 + 9, p.y * 6 + p.z * 3 + 9, 7) - 0.5), vein = Math.abs(noise(p.x * 2.2 + 20, p.y * 2.2 + p.z * 1.5 + 20, 9) - 0.5); return d < 0.62 ? { c: ramp('#fff4b0', '#ffb040', '#f0502c')(d / 0.62), out: -0.42 * smooth(0.66, 0.2, d), shine: 1 } : vein < 0.035 ? { c: rgb('#ff8a40'), shine: 1 } : { c: blend(rgb('#6a5a8c'), rgb('#a88cb4'), noise(p.x * 4 + 9, p.y * 4 + 9, 17)) }; }, random));
    const belt = new THREE.Group();
    for (let i = 0; i < 34; i++) { const m = broken.add(globe(0, () => ({ c: rgb(['#8a78a8', '#6a5a8c', '#b89cc0'][i % 3]) }), random), belt), k = random(), a = 0.6 + (random() - 0.5) * 0.9 * (0.4 + k); m.position.set(Math.cos(a) * (1.15 + k * 1.5), Math.sin(a) * (1 + k) * 0.75, 0.5 + (random() - 0.5) * 0.6); m.scale.set(1, 0.7, 0.8).multiplyScalar(mix(0.2, 0.04, k ** 0.6)); m.rotation.set(random() * 6, random() * 6, 0); }
    broken.axis.add(belt);
  }

  /** closer = how many times closer the glass shows things; power = 0 by day or behind clouds, 1 in a clear night. */
  update(camera: THREE.Camera, t: number, closer: number, power: number, pixels: number, top: THREE.Color): void {
    this.group.position.copy(camera.position);
    Object.assign(this.time, { value: t }); this.closer.value = closer; this.power.value = power; this.pixels.value = pixels; this.back.value.copy(top);
    for (const { mesh, speed } of this.turning) mesh.rotation.y += speed / 60;
  }
}
