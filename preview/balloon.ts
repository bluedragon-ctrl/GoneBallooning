import { LIGHT } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { ENVELOPE, PROFILE } from '../src/data/balloon';
import { balloonParts } from '../src/render/balloonView';
import { leaves, loft, merge, part, type Part, type Triple } from '../src/render/geometry';
import { clamp, smooth, TAU } from '../src/sim/math';
import { mulberry } from '../src/sim/random';
import { Sheet } from './sheet';

/*
 * Drafts of how weather and knocks could show on the balloon. The model is that of the game; its cloth is cut into tiny
 * facets here, which a look colours one by one, or leaves out where the cloth is torn. In the game a shader would do that.
 */
const SIDES = 16, CLOTH = (PROFILE.length - 1) * SIDES, TALL = PROFILE[PROFILE.length - 1][1], CUTS = 34;
const WHITE = new THREE.Color('#f7fbff'), ICE = new THREE.Color('#d3e8f6');

/** A place on the cloth: angle, height 0 to 1, how far across its panel 0 to 1, height in metres above the basket's bottom. */
interface Spot { w: number; h: number; across: number; x: number; y: number; z: number; chance: number }
/** Changes the colour of a facet; false leaves it out. */
type Dye = (c: THREE.Color, s: Spot) => boolean | void;
export interface Look { cloth?: Dye; /** Basket, ropes and burner; facets that face up are snowed on. */ rest?: (c: THREE.Color, up: number, y: number, chance: number) => void; more?: () => Part[]; without?: readonly number[]; shine?: number }

/** The point of the drawn cloth at an angle and a height, moved outwards. */
function on(w: number, h: number, out = 0): Triple {
  const y = clamp(h, 0, 0.999) * TALL, i = PROFILE.findIndex((_, k) => PROFILE[k + 1][1] > y), [r0, y0] = PROFILE[i], [r1, y1] = PROFILE[i + 1];
  const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0), a = TAU / SIDES, j = Math.floor(w / a), k = w / a - j;
  const x = (1 - k) * Math.cos(j * a) + k * Math.cos((j + 1) * a), z = (1 - k) * Math.sin(j * a) + k * Math.sin((j + 1) * a), slope = (r0 - r1) / Math.hypot(r1 - r0, y1 - y0), flat = Math.sqrt(1 - slope * slope);
  return [x * r + Math.cos(w) * flat * out, y + ENVELOPE.low + slope * out, z * r + Math.sin(w) * flat * out];
}
const patchwork = (corners: readonly Triple[]) => {
  const g = new THREE.BufferGeometry(), p: number[] = [];
  for (let i = 1; i < corners.length - 1; i++) p.push(...corners[0], ...corners[i], ...corners[i + 1]);
  return g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
};

export function balloon(look: Look = {}): THREE.Mesh {
  const random = mulberry(5), pos: number[] = [], col: number[] = [], c = new THREE.Color();
  balloonParts().forEach((q, n) => {
    if (look.without?.includes(n - CLOTH)) return;
    for (let t = 0; t < q.pos.length; t += 9) {
      const v = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(q.pos, t + k)), shade = 1 + (random() - 0.5) * q.vary, cuts = n < CLOTH ? CUTS : 1;
      const at = (a: number, b: number) => v[0].clone().multiplyScalar(1 - (a + b) / cuts).addScaledVector(v[1], a / cuts).addScaledVector(v[2], b / cuts);
      const up = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize().y;
      const add = (...e: THREE.Vector3[]) => {
        const m = e[0].clone().add(e[1]).add(e[2]).divideScalar(3), w = (Math.atan2(m.z, m.x) + TAU) % TAU, chance = random();
        c.set(q.color).multiplyScalar(shade);
        if (n >= CLOTH) look.rest?.(c, up, m.y, chance);
        else if (look.cloth?.(c, { w, h: (m.y - ENVELOPE.low) / TALL, across: (w / TAU) * SIDES % 1, x: m.x, y: m.y, z: m.z, chance }) === false) return;
        for (const p of e) { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
      };
      for (let a = 0; a < cuts; a++) for (let b = 0; a + b < cuts; b++) {
        add(at(a, b), at(a + 1, b), at(a, b + 1));
        if (a + b < cuts - 1) add(at(a + 1, b), at(a + 1, b + 1), at(a, b + 1));
      }
    }
  });
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 28, specular: new THREE.Color('#dfeeff').multiplyScalar((look.shine ?? 0) / LIGHT) });
  const more = look.more && merge(look.more()), g = new THREE.BufferGeometry();
  const joined = (own: number[], name: string) => { const b = more?.attributes[name].array ?? [], all = new Float32Array(own.length + b.length); all.set(own); all.set(b, own.length); return new THREE.BufferAttribute(all, 3); };
  g.setAttribute('position', joined(pos, 'position')).setAttribute('color', joined(col, 'color')).computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Soft noise around the cloth, 0 to 1, for flakes and stains. */
const hash = (x: number, y: number, z: number) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return q - Math.floor(q); };
function noise(s: Spot, size: number): number {
  const p = [s.x / size + 50, s.y / size, s.z / size + 50], i = p.map(Math.floor), f = p.map((v, k) => smooth(0, 1, v - i[k]));
  let sum = 0;
  for (let k = 0; k < 8; k++) sum += hash(i[0] + (k & 1), i[1] + ((k >> 1) & 1), i[2] + (k >> 2)) * (k & 1 ? f[0] : 1 - f[0]) * ((k >> 1) & 1 ? f[1] : 1 - f[1]) * (k >> 2 ? f[2] : 1 - f[2]);
  return sum;
}
const wave = (w: number) => 0.5 * Math.sin(w * 3 + 1) + 0.3 * Math.sin(w * 7 + 2) + 0.2 * Math.sin(w * 16);
const soak = (c: THREE.Color, k: number) => { c.r *= k * 0.96; c.g *= k; c.b *= k * 1.06; };

// ---- wet
const evenly: Look = { cloth: (c) => soak(c, 0.68), rest: (c) => soak(c, 0.68) };
/** Water runs down beside the seams. */
const run = (s: Spot) => {
  const at = (s.w / TAU) * SIDES * 2, k = Math.floor(at), end = 0.1 + 0.55 * hash(k, 1, 2), off = Math.abs(at - k - 0.5 + 0.1 * Math.sin(s.y * 1.7 + k)), above = (s.h - end) * TALL;
  return above > 0 && off < Math.min(0.17, 0.09 + 0.3 * Math.exp(-above * 1.5)) * Math.min(1, above * 5);
};
const runs: Look = { cloth: (c, s) => soak(c, (s.h > 0.6 + 0.1 * wave(s.w) ? 0.62 : 0.8) * (run(s) ? 0.76 : 1)), rest: (c) => soak(c, 0.72) };
const drops = (): Part[] => { const random = mulberry(3); return Array.from({ length: 34 }, (_, i) => { const w = random() * TAU, r = i % 3 ? 0.9 : 0.75, y = i % 3 ? -random() * 2.4 : 2.9 - random() * 1.5; return part(new THREE.OctahedronGeometry(0.045), '#cfe6f2', { at: [Math.cos(w) * r, y, Math.sin(w) * r], vary: 0 }); }); };
const shiny: Look = { cloth: runs.cloth, rest: runs.rest, more: drops, shine: 0.75 };

// ---- snow
const lies = (from: number): Look['rest'] => (c, up, y, chance) => { if (up > from && y > 0.7 && y < 2.8 && chance < 0.97) c.copy(WHITE); };
const dusted: Look = { cloth: (c, s) => { if (noise(s, 0.42) < 0.15 + 0.75 * smooth(0.5, 1, s.h) - 0.25 * smooth(0.7, 0.4, s.h)) c.lerp(WHITE, 0.95); }, rest: lies(0.5) };
const edge = (w: number) => 0.75 + 0.05 * wave(w);
const capped: Look = { cloth: (c, s) => { if (s.h > edge(s.w)) c.copy(WHITE); else { soak(c, 0.85); if (noise(s, 0.42) < 0.42 * smooth(0.45, 0.8, s.h)) c.lerp(WHITE, 0.95); } }, rest: lies(0.5) };
function cap(): Part[] {
  const out: Part[] = [], n = 48, rows = 7, low = (j: number) => 0.7 + 0.055 * wave((j / n) * TAU), p = (i: number, j: number) => on((j / n) * TAU, low(j) + (0.999 - low(j)) * (i / rows), i ? 0.3 + 0.08 * Math.sin(i * 5 + j * 2.4) : 0.02);
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) out.push(part(patchwork([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]), i ? '#f7fbff' : '#dbe8f4', { vary: 0.04 }));
  return [...out, ...rimSnow()];
}
const rimSnow = (): Part[] => Array.from({ length: 8 }, (_, i) => { const w = ((i + 0.5) / 8) * TAU; return part(new THREE.IcosahedronGeometry(1, 1), '#f7fbff', { at: [Math.cos(w) * 0.8, 1.29, Math.sin(w) * 0.8], scale: [0.27, 0.13 + 0.05 * Math.sin(i * 3), 0.27], vary: 0.05 }); });
const heavySnow: Look = { cloth: (c) => soak(c, 0.85), rest: lies(0.5), more: cap };

// ---- frost
const rime: Look['rest'] = (c, up, y) => { c.lerp(ICE, y > 1.1 && y < 3 ? 0.78 : up > 0.4 ? 0.7 : 0.18); };
const bloom: Look = { cloth: (c, s) => void c.lerp(ICE, 0.88 * smooth(0.35, 0.95, s.h + 0.04 * wave(s.w))), rest: rime };
/** Ice grows from the seams into the panels, in feathers, and reaches farther the higher up. */
const feather = (s: Spot, more = 1) => { const side = Math.min(s.across, 1 - s.across), comb = Math.abs(((s.y * 2.6 - side * 3) % 1 + 1) % 1 - 0.5) * 2; return side < 0.05 + more * smooth(0.3, 1, s.h) * (0.12 + 0.42 * comb) && s.h > 0.25 + 0.05 * wave(s.w); };
const feathers: Look = { cloth: (c, s) => void c.lerp(feather(s) ? WHITE : ICE, feather(s) ? 0.88 : 0.3 * smooth(0.4, 1, s.h)), rest: rime };
const icicles = (): Part[] => {
  const random = mulberry(8), out: Part[] = [], hang = (x: number, y: number, z: number, size: number) => out.push(part(new THREE.ConeGeometry(0.055, size, 4).rotateX(Math.PI), '#e3f3fc', { at: [x, y - size / 2, z], vary: 0.15 }));
  for (let i = 0; i < 20; i++) { const w = (i / 20) * TAU; hang(Math.cos(w) * 0.76, 2.95, Math.sin(w) * 0.76, 0.2 + 0.45 * random()); hang(Math.cos(w) * 0.93, 1.14, Math.sin(w) * 0.93, 0.12 + 0.3 * random()); }
  for (let i = 0; i < 48; i++) { const w = ((i + 0.5) / 48) * TAU, [x, y, z] = on(w, 0.46, 0.05); hang(x, y, z, 0.2 + 0.5 * random() * random()); }
  return out;
};
const iced: Look = { cloth: (c, s) => { bloom.cloth!(c, s); if (feather(s, 0.6)) c.lerp(WHITE, 0.75); }, rest: rime, more: icicles, shine: 0.35 };

// ---- damage. Seen from +z, where the angle is a quarter turn.
interface Mark { w: number; h: number; wide: number; tall: number; tilt: number }
/** How deep a place lies within a mark: 0 at its edge, 1 in the middle. Pointed at both ends. */
const within = (m: Mark, s: Spot) => {
  const r = Math.hypot(s.x, s.z), u = (((s.w - m.w + 3 * Math.PI) % TAU) - Math.PI) * r, v = (s.h - m.h) * TALL, a = u * Math.cos(m.tilt) + v * Math.sin(m.tilt), b = v * Math.cos(m.tilt) - u * Math.sin(m.tilt);
  return 1 - Math.abs(a) / m.wide - Math.abs(b) / m.tall;
};
const mark = (w: number, h: number, wide: number, tall: number, tilt = 0): Mark => ({ w, h, wide, tall, tilt });
const SCRAPES = [mark(1.2, 0.34, 1.9, 0.16, 0.5), mark(1.3, 0.3, 1.5, 0.12, 0.5), mark(1.95, 0.55, 1.7, 0.15, -0.35), mark(1.9, 0.5, 1.2, 0.11, -0.35), mark(0.95, 0.62, 1.3, 0.13, 0.2), mark(2.3, 0.3, 1, 0.12, 0.7)];
const SMUDGES = [mark(1.5, 0.22, 1.5, 1.1), mark(2.2, 0.42, 1.2, 0.9, 0.4), mark(0.8, 0.45, 1, 1.2)];
const TEARS = [mark(1.28, 0.44, 0.34, 1.3, 0.25), mark(1.95, 0.6, 0.3, 0.95, -0.35)], MORE = [...TEARS, mark(1.68, 0.3, 0.62, 1.5, -0.12), mark(0.8, 0.62, 0.6, 1.25, 0.3), mark(2.35, 0.36, 0.42, 1.2, 0.4)];
const worn = (c: THREE.Color, s: Spot) => {
  if (SMUDGES.some((m) => within(m, s) > 0.9 * noise(s, 0.5) - 0.1)) c.lerp(new THREE.Color('#5b4a38'), 0.3);
  if (SCRAPES.some((m) => within(m, s) > 0.1 + 0.5 * noise(s, 0.25))) c.lerp(new THREE.Color('#4d3b30'), 0.6);
};
const torn = (tears: Mark[]): Dye => (c, s) => {
  const deep = Math.max(...tears.map((m) => within(m, s)));
  if (deep > 0.12) return false;
  worn(c, s);
  if (deep > -0.25) c.multiplyScalar(0.55);
};
/** Cloth that hangs out of a tear. */
const flaps = (tears: Mark[], color: string[]) => tears.map((m, i) => { const a = m.wide / (4.2 * 1.05), t = (m.tall / TALL) * 0.55; return part(patchwork([on(m.w - a, m.h - t * 0.2, 0.03), on(m.w + a, m.h - t * 0.3, 0.03), on(m.w + a * 0.7, m.h - t * 1.5, 0.45), on(m.w - a * 0.2, m.h - t * 2, 0.3)]), color[i % color.length], { vary: 0.1 }); });
const caught = (n: number): Part[] => { const random = mulberry(12); return Array.from({ length: n }, (_, i) => { const w = 0.5 + random() * 2.2, [x, y, z] = i % 3 ? on(w, 0.08 + random() * 0.5, 0.05) : [Math.cos(w) * 0.92, 0.5 + random() * 0.8, Math.sin(w) * 0.92]; return leaves([x, y, z], 0.13, 0.09, ['#6f9148', '#4a8156', '#a9b348'][i % 3], 0); }); };
const twig = (from: Triple, to: Triple): Part[] => [part(loft([[from[0], from[1], 0.045, from[2]], [to[0], to[1], 0.02, to[2]]], 4), '#5a4230'), leaves(to, 0.2, 0.14, '#5f8a48', 0), leaves([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.08, (from[2] + to[2]) / 2], 0.16, 0.1, '#7d9a4a', 0)];
const twigs = () => [...twig([0.5, 1.1, 0.7], [1.1, 1.7, 1.2]), ...twig([-0.4, 0.5, 0.75], [-0.9, 0.35, 1.4]), ...twig([-0.55, 1.2, 0.6], [-1.2, 1.55, 0.9])];
/** Dark gaps in the wicker, and rods that stick out. */
const broken = (): Part[] => [[-0.25, 0.75, 0.3], [0.32, 0.45, 0.22]].flatMap(([x, y, size]) => [part(new THREE.IcosahedronGeometry(size, 0), '#33241b', { at: [x, y, 0.76], jitter: 0.05 }), ...[0, 1, 2, 3].map((i) => { const a = i * 1.6 + x; return part(loft([[x + Math.cos(a) * size, y + Math.sin(a) * size, 0.035, 0.85], [x + Math.cos(a + 0.6) * size * 0.5, y + Math.sin(a + 0.6) * size * 0.5, 0.02, 1.25]], 4), '#c99a63'); })]);
/** Parts after the cloth: basket, rim, burner, then rope and sandbag four times. */
const BAG = 6, ROPE = 5;
const loose = (): Part[] => [part(loft([[-0.3, 1.25, 0.035, 0.78], [-0.55, 0.9, 0.035, 1.02], [-0.5, 0.1, 0.03, 1.02], [-0.62, -0.5, 0.02, 0.95]], 4), '#6b4334'), part(loft([[-0.27, 2.95, 0.035, 0.73], [-0.35, 2.4, 0.03, 0.78], [-0.3, 2.05, 0.02, 0.85]], 4), '#6b4334')];
const scuffed: Look = { cloth: worn, more: () => caught(16) };
const ripped: Look = { cloth: torn(TEARS), without: [BAG], more: () => [...flaps(TEARS, ['#e04a33', '#fff0d2']), ...caught(20), ...twigs()] };
const tattered: Look = { cloth: torn(MORE), without: [BAG, ROPE], more: () => [...flaps(MORE, ['#e04a33', '#fff0d2']), ...caught(30), ...twigs(), ...broken(), ...loose()] };
/** Sewn on where the tears were. */
const PATCHES = ['#e8b23c', '#5d86b5', '#7fa05a', '#c98a5c', '#8d6aa6'];
const patches = (): Part[] => MORE.flatMap((m, i) => {
  const a = Math.max(0.5, m.wide * 1.1) / 4.2, t = (m.tall * 0.72) / TALL, turn = (x: number, y: number, out: number) => on(m.w + a * (x * Math.cos(m.tilt * 0.5) - y * 0.5 * Math.sin(m.tilt * 0.5)), m.h + t * (y + x * 0.3 * Math.sin(m.tilt * 0.5)), out), out: Part[] = [], n = 6;
  for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) { const at = (k: number, l: number) => turn((k / n) * 2 - 1, (l / n) * 2 - 1, 0.06); out.push(part(patchwork([at(p, q), at(p, q + 1), at(p + 1, q + 1), at(p + 1, q)]), PATCHES[i], { vary: 0.03 })); }
  for (let k = 0; k < 7; k++) for (const [x, y] of [[-0.98, k / 3 - 1], [0.98, k / 3 - 1], [k / 3 - 1, -0.98], [k / 3 - 1, 0.98]]) out.push(part(new THREE.BoxGeometry(0.12, 0.12, 0.05), '#fff6e0', { at: turn(x, y, 0.08), vary: 0 }));
  return out;
});
const mended: Look = { more: () => [...patches(), part(new THREE.TorusGeometry(0.09, 0.05, 4, 6), '#e9d3a0', { at: [-0.31, 2.1, 0.75], rot: [Math.PI / 2, 0, 0] }), part(new THREE.BoxGeometry(0.5, 0.4, 0.04), '#5d86b5', { at: [0.12, 0.62, 0.79], rot: [0.12, 0, 0] })] };

function row(title: string, looks: [string, Look][], sky: string) {
  const s = new Sheet(title).shadows(45);
  s.scene.background = new THREE.Color(sky); (s.scene.fog as THREE.Fog).color.set(sky);
  looks.forEach(([name, look], i) => s.add(balloon(look), (i - 1.5) * 12.2, 0, 0, name, 2.5, -0.9));
  return s.look([0, 17, 50], [0, 8.6, 0]);
}
function baskets(title: string, looks: [string, Look][]) {
  const s = new Sheet(title).shadows(12);
  looks.forEach(([name, look], i) => s.add(balloon(look), (i - 2) * 3.7, 0, 0, name, 0.8, 0.35));
  s.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; }); // the envelopes would shade it all
  return s.look([0, 4.6, 15.8], [0, 2.75, 0], 34);
}
const NOW: [string, Look] = ['As it is now', {}];
export const BALLOON_SHEETS: Record<string, () => Sheet> = {
  'balloon-wet': () => row('Draft: Wet balloon', [NOW, ['A  Darker all over', evenly], ['B  Water runs down', runs], ['C  Runs, shine and drops', shiny]], '#aebcc4'),
  'balloon-snow': () => row('Draft: Balloon in snow', [NOW, ['A  Dusted', dusted], ['B  White cap', capped], ['C  Thick cap', heavySnow]], '#bccad4'),
  'balloon-frost': () => row('Draft: Frost high up', [NOW, ['A  Pale bloom', bloom], ['B  Feathers from the seams', feathers], ['C  Bloom, feathers, icicles', iced]], '#a9d0ea'),
  'balloon-damage': () => row('Draft: Damaged balloon', [['1  Scuffed', scuffed], ['2  Torn', ripped], ['3  Tattered', tattered], ['Mended after landing', mended]], '#bfe0ee'),
  'balloon-baskets': () => baskets('Draft: Baskets', [['Wet C', shiny], ['Snow C', heavySnow], ['Frost C', iced], ['Tattered', tattered], ['Mended', mended]]),
};
