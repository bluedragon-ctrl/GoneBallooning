import * as THREE from 'three';
import { NIGHT_SKY, type SightId } from '../../data/nightSky';
import { mix, smooth, TAU } from '../../sim/math';
import type { Rng } from '../../sim/random';
import { around, blend, cloud, Facets, noise, Patch, RAD, ramp, rgb, sprinkle, Stars, tint, type RGB } from './paint';

/** How each sight of the night sky is painted. More of it shows in the looking glass. */
type Painter = (f: Facets, s: Stars, random: Rng, p: Patch) => void;

/** The river of stars, a band around the whole sky. pole = straight across from it; kind = a number that changes its shape. */
export function river(facets: Facets, stars: Stars, random: Rng, pole: THREE.Vector3, kind: number): void {
  const ahead = new THREE.Vector3(0, 1, 0).cross(pole).normalize(), side = pole.clone().cross(ahead), warmest = random() * TAU;
  const inRiver = (along: number, off: number) => ahead.clone().multiplyScalar(Math.cos(along) * Math.cos(off)).addScaledVector(side, Math.sin(along) * Math.cos(off)).addScaledVector(pole, Math.sin(off));
  const cell = 1.15 * RAD, half = 17 * RAD, n = Math.round(TAU / cell), m = Math.round((2 * half) / cell / 0.87), cold = ramp('#1c3a8c', '#2f62c8', '#5a86ec', '#9db4ff', '#e0e4ff'), warm = ramp('#3a2c98', '#6d48c8', '#b45cc8', '#f07cae', '#ffc0a8');
  /** least: weaker places need not be worked out, which saves most of the time. */
  const strength = (a: number, o: number, least = 0) => {
    const wide = mix(0.45, 1, 0.5 + 0.5 * Math.cos(a - warmest)) * (0.75 + 0.5 * noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, kind + 3)) * 11 * RAD, mid = (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, kind + 8) - 0.5) * 9 * RAD, u = (o - mid) / wide;
    const body = Math.exp(-u * u * 1.6);
    if (body * 1.35 < least) return { light: 0, heat: 0 };
    const x = Math.cos(a) * 9 + 20, y = Math.sin(a) * 9 + 20 + o * 9, dark = smooth(0.42, 0.66, cloud(x * 1.1, y * 1.1 + u, kind + 21)) * Math.exp(-((u - 0.12) ** 2) * 5);
    return { light: body * (0.45 + 0.9 * cloud(x * 1.6, y * 1.6, kind + 11)) * (1 - 0.82 * dark) * smooth(half, half * 0.75, Math.abs(o)), heat: 0.5 + 0.5 * Math.cos(a - warmest) };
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
  for (let i = 0; i < NIGHT_SKY.stars.river; i++) {
    const a = random() * TAU, o = (random() + random() + random() - 1.5) * half * 1.1, need = random() ** 0.6 * 7.5, chance = random() / 1.1;
    if (chance < strength(a, o, chance).light) stars.add(inRiver(a, o), 1.7 + random() * 1.3, blend(tint(random), [1, 1, 1], 0.2), need < 2.8 ? 0 : need, need < 2.8 ? 0.35 + random() * 0.5 : 0.85);
  }
}

const rose: Painter = (f, s, random, p) => {
  const hue = ramp('#fff0b8', '#ffb070', '#ff6f91', '#d04fb4', '#6a45c8', '#2f3f9c');
  f.field(p, 13, 13, 0.36, random, (x, y) => {
    const r = Math.hypot(x, y) / 5.4, a = Math.atan2(y, x), petal = Math.abs(Math.sin(a * 2.5 + r * 3.2)), inner = Math.abs(Math.sin(a * 2.5 + 1.3 - r * 4));
    const edge = 0.62 + 0.38 * petal, l = smooth(edge, edge * 0.55, r) * (0.35 + 0.65 * Math.max(petal, inner * smooth(0.75, 0.3, r))) * (0.6 + 0.8 * cloud(x * 0.9 + 9, y * 0.9 + 9, 31));
    return [hue(r * 1.05 + (0.5 - petal) * 0.16), l * mix(0.95, 0.5, r)];
  });
  sprinkle(s, p, 90, random, around(random, 5), () => rgb(random() < 0.5 ? '#fff4d0' : '#ffd0e4'));
  sprinkle(s, p, 7, random, around(random, 0.8), () => rgb('#fffbe8'), [0, 0], [5, 9]);
};

/** Half the width of the black hole itself, degrees. No star shows within (view.ts). */
export const HOLE = 1.3;
/** A round darkness in a glowing disc seen almost from its edge. The light of the disc's far side is bent over and under the hole. */
const hole: Painter = (f, s, random, p) => {
  const heat = ramp('#fff4cc', '#ffd27a', '#ff9c3c', '#f0603c', '#a8367c', '#4a2a90');
  /** Part of a ring of facets. at = place at an angle and a share of the way out; light = strength there. */
  const ring = (from: number, to: number, n: number, m: number, at: (a: number, k: number) => [number, number], light: (a: number, k: number) => number, warm: (k: number) => number) => {
    const pts = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => {
      const a = mix(from, to, (i + (i && i < n ? (random() - 0.5) * 0.5 : 0)) / n), k = (j + (j && j < m ? (random() - 0.5) * 0.4 : 0)) / m;
      return { p: p.to(...at(a, k)), l: light(a, k), k, w: 40 - a * 3 + k * 7 }; // the shimmer runs around with the disc
    }));
    const put = (...v: (typeof pts)[0]) => {
      const c = heat(warm((v[0].k + v[1].k + v[2].k) / 3) + (random() - 0.5) * 0.1), e = 0.86 + random() * 0.28;
      f.tri(v.map((q) => q.p), [c, c, c], v.map((q) => Math.min(1, q.l * e)), 0.85, v.map((q) => q.w));
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i], d = pts[j + 1][i + 1]; put(a, b, d); put(a, d, c); }
  };
  const nearer = (a: number) => 1 - 0.38 * Math.cos(a); // the side that turns towards us is brighter
  const disc = (from: number, to: number, strong: number) => ring(from, to, 34, 9, (a, k) => { const r = mix(1.5, 6.6, k ** 1.25); return [Math.cos(a) * r, Math.sin(a) * r * 0.17]; },
    (a, k) => strong * nearer(a) * (1 - k) ** 1.1 * smooth(0, 0.07, k) * (0.72 + 0.28 * Math.sin(k * 21 + 1)), (k) => k * 1.05);
  f.field(p, 15, 9, 0.7, random, (x, y) => [heat(0.62 + Math.hypot(x, y) / 16), 0.2 * smooth(1, 0.1, Math.hypot(x / 7, y / 4))]);
  disc(0, Math.PI, 1.15); // its far side
  const bent = (a: number, k: number): [number, number] => { const r = HOLE * 1.08 + k * (Math.sin(a) > 0 ? 1.15 : 0.55); return [Math.cos(a) * r, Math.sin(a) * r]; };
  ring(0, Math.PI, 26, 4, bent, (a, k) => 0.85 * nearer(a) * (1 - k) ** 0.9, (k) => 0.12 + k * 0.6);
  ring(Math.PI, TAU, 26, 3, bent, (a, k) => 0.6 * nearer(a) * (1 - k), (k) => 0.2 + k * 0.6);
  const n = 40, night: RGB = [0.004, 0.004, 0.012];
  for (let i = 0; i < n; i++) { const q = (j: number) => p.to(Math.cos((j / n) * TAU) * HOLE * 1.06, Math.sin((j / n) * TAU) * HOLE * 1.06); f.tri([p.to(0, 0), q(i), q(i + 1)], [night, night, night], [1, 1, 1], 1); }
  ring(0, TAU, 44, 1, (a, k) => [Math.cos(a) * HOLE * (1.02 + 0.09 * k), Math.sin(a) * HOLE * (1.02 + 0.09 * k)], (a) => 0.8 * nearer(a), () => 0.04); // light that circles it
  disc(Math.PI, TAU, 1.6); // its near side, in front of the hole
  sprinkle(s, p, 60, random, () => { const a = random() * TAU, r = mix(2.8, 7, random()); return [Math.cos(a) * r, Math.sin(a) * r * 0.7]; }, () => rgb(random() < 0.6 ? '#ffe2b8' : '#d8c4ff'), [1.5, 6.5]);
};

const eye: Painter = (f, s, random, p) => {
  const iris = ramp('#10264f', '#2fb8c4', '#8ff0c0', '#ffd070', '#ff7a4a', '#a03468', '#2a2060');
  f.field(p, 8, 7, 0.17, random, (x, y) => {
    const a = Math.atan2(y * 1.35, x), r = Math.hypot(x, y * 1.35) / 2.5, rays = 0.75 + 0.5 * noise(a * 7 + 50, r * 1.2, 61), ring = Math.exp(-(((r - 0.62) / 0.24) ** 2)), core = 0.22 * smooth(0.6, 0, r), veil = 0.2 * smooth(1.45, 0.8, r + 0.35 * noise(a * 4 + 50, 2, 65));
    return [iris((r - 0.12) * 0.95), (ring * rays + core + veil) * 0.8];
  });
  s.add(p.to(0, 0), 7, rgb('#eaf6ff'), 2);
  sprinkle(s, p, 26, random, around(random, 3.4), () => rgb('#c8f4ff'), [3, 7.5]);
};

/** Galaxies hide this much of the blue behind them, which would turn their gold to white. */
const GOLD = 0.8;
function spiral(f: Facets, s: Stars, random: Rng, p: Patch, size: number, flat: number, spin: number, cool: string, cell: number, knots = 560): void {
  const hue = ramp('#fff3cc', '#ffd49a', '#e79ac8', cool, '#3347a8'), arms = (x: number, y: number) => { const r = Math.hypot(x, y / flat) / size, a = Math.atan2(y / flat, x); return { r, arm: 0.5 + 0.5 * Math.cos(2 * (a - spin * Math.log(r + 0.09) * 2.3)) }; };
  f.field(p, size * 2.5, size * 2.5 * flat, cell, random, (x, y) => {
    const { r, arm } = arms(x, y), dust = 0.75 + 0.5 * cloud(x * 4 / size + 20, y * 4 / size + 20, 71);
    return [hue(r * 1.05), (0.95 * Math.exp(-r * r * 26) + (0.1 + 0.62 * arm ** 1.6) * smooth(1.1, 0.35, r) * dust * smooth(0, 0.2, r) * 0.95) * 0.85];
  }, 0.14, GOLD);
  for (let i = 0; i < knots; i++) {
    const [x, y] = around(random, size, size * flat)(), { r, arm } = arms(x, y);
    if (random() < arm ** 3 * smooth(1, 0.5, r)) s.add(p.to(x, y), 1.8 + random() * 1.6, rgb(random() < 0.25 ? '#ff9ccc' : r < 0.35 ? '#ffe6b8' : '#c6d8ff'), 2.5 + random() * 5);
  }
  s.add(p.to(0, 0), 5, rgb('#fff6dc'));
}

const spindle: Painter = (f, s, random, p) => {
  const hue = ramp('#fff2c8', '#ffc890', '#c98ad0', '#4c5cc0');
  f.field(p, 9, 3.6, 0.15, random, (x, y) => {
    const u = Math.abs(x) / 3.9, disc = Math.exp(-((y / (0.3 * (1 - u * 0.7) + 0.05)) ** 2)) * smooth(1, 0.15, u), bulge = Math.exp(-(x * x) / 0.7 - (y * y) / 0.36), lane = Math.exp(-(((y + 0.07 + 0.05 * Math.sin(x * 3)) / 0.09) ** 2)) * smooth(1, 0.5, u);
    return [hue(u * 1.1 + Math.abs(y) * 0.3), Math.max(0, disc * 0.8 + bulge * 0.95) * (1 - 0.88 * lane)];
  }, 0.13, GOLD);
  sprinkle(s, p, 60, random, () => [(random() + random() - 1) * 3.8, (random() - 0.5) * 0.5], () => rgb('#dfe4ff'), [3, 7.5], [1.8, 2.6]);
};

const dancers: Painter = (f, s, random, p) => {
  spiral(f, s, random, new Patch(p.to(-1.1, 0.5), p.turn + 0.5), 1.25, 0.72, 1, '#58b8e8', 0.12, 200);
  spiral(f, s, random, new Patch(p.to(1.3, -0.7), p.turn - 0.6), 0.85, 0.6, -1, '#e070b0', 0.1, 135);
  const hue = ramp('#8fb8ff', '#e8a0d8');
  f.field(p, 7, 5, 0.15, random, (x, y) => { // the veil that joins them, and a long trail
    const k = (x + 3.2) / 6.4, line = 0.35 + 1.0 * Math.sin(k * 5.2 + 0.5) * (0.4 + Math.abs(k - 0.5)), d = Math.abs(y - line) / 0.22;
    return [hue(k), 0.3 * Math.exp(-d * d) * smooth(0, 0.25, k) * smooth(1, 0.7, k)];
  });
};

/** Colours of the gas and of the glow around the head. */
const GASES = [
  [['#e0fbff', '#7fd4ff', '#4a86f0', '#3a48b8'], ['#7fe8e0', '#3f9ad0']],
  [['#e8ffe8', '#8ff0b0', '#3fb898', '#2f5fa8'], ['#a0f0a8', '#3fb088']],
  [['#fff0fa', '#f0a8e8', '#a878f0', '#4a48c0'], ['#f0b0e0', '#9068d0']],
];
/** Head and two tails: a straight one of gas, and a broad bent one of golden dust. */
export function comet(f: Facets, s: Stars, random: Rng, p: Patch, { size, hue }: { size: number; hue: number }): void {
  const long = 21, [gas, coat] = GASES[Math.floor(hue * GASES.length)];
  const tail = (length: number, wide: number, bend: number, hue: (v: number) => RGB, strips: number, power: number, cover = 0) => {
    for (let i = 0; i < strips; i++) {
      const u0 = (i / strips) * 2 - 1, u1 = ((i + 1) / strips) * 2 - 1, reach = length * mix(0.62, 1, random()) * (1 - 0.35 * Math.abs(u0)), bright = power * mix(0.72, 1, random()) * (1 - 0.55 * Math.abs(u0)), steps = 16;
      const point = (u: number, k: number) => p.to((u * (0.32 + wide * ((k * reach) / length) ** 0.85) + bend * ((k * reach) / length) ** 2 * (length / long)) * size, (k * reach - 0.1) * size);
      const light = (k: number) => bright * (1 - k) ** 1.15 * smooth(-0.02, 0.03, k), flow = (k: number) => k * 26 + i * 0.5;
      for (let j = 0; j < steps; j++) {
        const a = (j / steps) ** 1.4, b = ((j + 1) / steps) ** 1.4, ca = hue(a), cb = hue(b), pa = [point(u0, a), point(u1, a)], pb = [point(u0, b), point(u1, b)];
        f.tri([pa[0], pa[1], pb[0]], [ca, ca, cb], [light(a), light(a), light(b)], cover, [flow(a), flow(a), flow(b)]);
        f.tri([pa[1], pb[1], pb[0]], [ca, cb, cb], [light(a), light(b), light(b)], cover, [flow(a), flow(b), flow(b)]);
      }
    }
  };
  tail(21, 4.2, 6.5, ramp('#ffe9b0', '#ffc060', '#ff8a48', '#d0508c'), 17, 0.85, 0.7); // it hides the blue behind it, which would turn gold to grey
  tail(26, 1.1, -0.8, ramp(...gas), 7, 0.62);
  const ring = (r0: number, r1: number, c: RGB, l0: number, l1: number, n = 14) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, v = 0.85 + random() * 0.3, q = (r: number, t: number) => p.to(Math.cos(t) * r, Math.sin(t) * r * 1.1); f.tri([q(r0, a), q(r1, a), q(r1, b)], [c, c, c], [l0 * v, l1 * v, l1 * v]); if (r0) f.tri([q(r0, a), q(r1, b), q(r0, b)], [c, c, c], [l0 * v, l1 * v, l0 * v]); } };
  ring(0, 0.34, rgb('#dffcff'), 0.9, 0.5); ring(0.34, 0.75, rgb(coat[0]), 0.45, 0.14); ring(0.75, 1.5, rgb(coat[1]), 0.14, 0);
  ring(0, 0.13, [1, 1, 1], 1, 1, 7);
  for (let i = 0; i < 130; i++) { const k = random() ** 1.4, u = (random() - 0.5) * 1.6; s.add(p.to((u * (0.3 + 2.6 * k) + 5.2 * k * k * 0.81) * size, k * 15 * size), 1.8 + random() * 1.8, rgb(random() < 0.6 ? '#ffe9bd' : '#bfeaff'), 1.6 + random() * 5, 1 - k * 0.6); }
}

/** Figures of the game's own world. All stars of one share a size and a tint, and no other bright star stands near (NIGHT_SKY.quiet). */
const figure = (size: number, color: string, stars: [number, number][]): Painter => (_, s, __, p) => { for (const [x, y] of stars) s.add(p.to(x * size, y * size), 14, rgb(color)); };

export const PAINTERS: Record<SightId, Painter> = {
  rose, hole, eye, spindle, dancers,
  pinwheel: (f, s, random, p) => spiral(f, s, random, p, 3.1, 0.62, 1, '#5f8df0', 0.17),
  balloon: figure(1.45, '#ffa040', [[0, 4.6], [-2.1, 3.9], [2.1, 3.9], [-3, 1.9], [3, 1.9], [-2.4, -0.1], [2.4, -0.1], [-1.1, -1.9], [1.1, -1.9], [-0.7, -4], [0.7, -4]]),
  stag: figure(1.4, '#86a8ff', [[-3.6, 0.2], [-1.2, 0.3], [1.2, 0.5], [-3.3, -4.2], [-2.7, -1.8], [1.5, -4.3], [0.9, -1.9], [2.5, 2.6], [3.9, 2.2], [1.3, 4.2], [0.4, 6], [3.8, 4.5], [5.1, 6]]),
  fish: figure(1.4, '#4df0c0', [[4.6, 0.2], [2.4, 1.6], [-0.6, 1.7], [-3, 0.2], [-5.2, 1.9], [-5, -1.7], [-0.4, -1.4], [2.6, -1.2]]),
};
