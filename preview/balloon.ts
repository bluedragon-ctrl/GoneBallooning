import { LIGHT } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { ENVELOPE, PROFILE } from '../src/data/balloon';
import { onCloth as on } from '../src/render/balloonCoat';
import { balloonParts } from '../src/render/balloonView';
import { leaves, loft, merge, part, type Part, type Triple } from '../src/render/geometry';
import { smooth, TAU } from '../src/sim/math';
import { mulberry } from '../src/sim/random';
import { Sheet } from './sheet';

/*
 * Drafts of how knocks could show on the balloon. The model is that of the game; its cloth is cut into tiny
 * facets here, which a look colours one by one, or leaves out where the cloth is torn. In the game a shader would do that.
 */
const SIDES = 16, CLOTH = (PROFILE.length - 1) * SIDES, TALL = PROFILE[PROFILE.length - 1][1], CUTS = 34;

/** A place on the cloth: angle, height 0 to 1, how far across its panel 0 to 1, height in metres above the basket's bottom. */
interface Spot { w: number; h: number; across: number; x: number; y: number; z: number; chance: number }
/** Changes the colour of a facet; false leaves it out. */
type Dye = (c: THREE.Color, s: Spot) => boolean | void;
export interface Look { cloth?: Dye; /** Basket, ropes and burner; facets that face up are snowed on. */ rest?: (c: THREE.Color, up: number, y: number, chance: number) => void; more?: () => Part[]; without?: readonly number[]; shine?: number }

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
function row(title: string, looks: [string, Look][], sky: string) {
  const s = new Sheet(title).shadows(45);
  s.scene.background = new THREE.Color(sky); (s.scene.fog as THREE.Fog).color.set(sky);
  looks.forEach(([name, look], i) => s.add(balloon(look), (i - 1.5) * 12.2, 0, 0, name, 2.5, -0.9));
  return s.look([0, 17, 50], [0, 8.6, 0]);
}
function baskets(title: string, looks: [string, Look][]) {
  const s = new Sheet(title).shadows(12);
  looks.forEach(([name, look], i) => s.add(balloon(look), (i - 1.5) * 4, 0, 0, name, 0.8, 0.35));
  s.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; }); // the envelopes would shade it all
  return s.look([0, 4.6, 15.8], [0, 2.75, 0], 34);
}
const STAGES: [string, Look][] = [['As it is now', {}], ['1  Scuffed', scuffed], ['2  Torn', ripped], ['3  Tattered, last 10 points', tattered]];
export const BALLOON_SHEETS: Record<string, () => Sheet> = {
  'balloon-damage': () => row('Draft: Damaged balloon', STAGES, '#bfe0ee'),
  'balloon-baskets': () => baskets('Draft: Damaged baskets', STAGES),
};
