import * as THREE from 'three';
import { DAMAGE, ENVELOPE, PROFILE } from '../data/balloon';
import { mix, TAU } from '../sim/math';
import { mulberry } from '../sim/random';
import { onCloth, paint, type Coated } from './balloonCoat';
import { leaves, loft, merge, part, type Part, type Triple } from './geometry';

/*
 * How knocks show on the balloon. Scrapes, stains and tears are painted on the cloth by the shader of the balloon, which
 * leaves out the cloth inside a tear; both halves of the envelope show the same marks, mirrored. What sticks out are
 * models: leaves, twigs, loose cloth, broken wicker. Each has the points below which it is there, spread over its stage,
 * so that they come one by one and go in turn while the balloon is repaired. Only the last stage comes as a whole, so that
 * the last points always show the worst (decided by the user). Numbers of points are in DAMAGE.
 */
const TALL = PROFILE[PROFILE.length - 1][1];
/** Points over which a mark grows to its full size. */
const GROWS = 2;

/** A mark on the cloth, pointed at both ends: angle, height as a share of the envelope, half width and height in metres, tilt. */
interface Mark { w: number; h: number; wide: number; tall: number; tilt: number; below: number }
/** Marks of one stage, the first at once and the last when half of the stage is over. */
const marks = (from: number, to: number, list: readonly (readonly [number, number, number, number, number])[]): Mark[] =>
  list.map(([w, h, wide, tall, tilt], i) => ({ w, h, wide, tall, tilt, below: mix(from, to, (0.6 * i) / list.length) }));

const { scuffed, torn, tattered } = DAMAGE;
const SCRAPES = marks(scuffed, torn, [[1.2, 0.34, 1.9, 0.16, 0.5], [1.95, 0.55, 1.7, 0.15, -0.35], [0.95, 0.62, 1.3, 0.13, 0.2], [1.3, 0.3, 1.5, 0.12, 0.5], [2.3, 0.3, 1, 0.12, 0.7], [1.9, 0.5, 1.2, 0.11, -0.35]]);
const STAINS = marks(scuffed, torn, [[1.5, 0.22, 1.5, 1.1, 0], [2.2, 0.42, 1.2, 0.9, 0.4], [0.8, 0.45, 1, 1.2, 0]]);
const TEARS = [
  ...marks(torn, tattered, [[1.28, 0.44, 0.34, 1.3, 0.25], [1.95, 0.6, 0.3, 0.95, -0.35]]),
  ...marks(tattered + GROWS, tattered + GROWS, [[1.68, 0.3, 0.62, 1.5, -0.12], [0.8, 0.62, 0.6, 1.25, 0.3], [2.35, 0.36, 0.42, 1.2, 0.4]]),
];

const n = (v: number) => v.toFixed(4);
const table = (name: string, all: readonly Mark[]) => `
const vec4 ${name}[${all.length}] = vec4[](${all.map((m) => `vec4(${n(m.w)}, ${n(m.h)}, ${n(1 / m.wide)}, ${n(1 / m.tall)})`).join(', ')});
const vec3 ${name}_TURN[${all.length}] = vec3[](${all.map((m) => `vec3(${n(Math.cos(m.tilt))}, ${n(Math.sin(m.tilt))}, ${n(m.below)})`).join(', ')});`;
const deepest = (name: string, count: number) => `for (int i = 0; i < ${count}; i++) deep = max(deep, inMark(${name}[i], ${name}_TURN[i], w, r, h));`;

/** For the shader of the balloon: colours worn cloth, and leaves out what is torn. Needs coatNoise(). */
export const WORN = `
uniform float points;${table('SCRAPES', SCRAPES)}${table('STAINS', STAINS)}${table('TEARS', TEARS)}
/** How deep a place lies within a mark: 0 at its edge, 1 in the middle, far below 0 while the mark is not there. */
float inMark(vec4 m, vec3 turn, float w, float r, float h) {
  float u = (w - m.x) * r, v = (h - m.y) * ${n(TALL)};
  return 1. - abs(u * turn.x + v * turn.y) * m.z - abs(v * turn.x - u * turn.y) * m.w - 1.3 * smoothstep(turn.z - ${n(GROWS)}, turn.z, points);
}
void wear(inout vec3 c) {
  if (vCoatAt.y < ${n(ENVELOPE.low)}) return;
  float w = abs(atan(vCoatAt.z, vCoatAt.x)), r = length(vCoatAt.xz), h = (vCoatAt.y - ${n(ENVELOPE.low)}) / ${n(TALL)}, deep = -9.;
  ${deepest('TEARS', TEARS.length)}
  if (deep > .12) discard;
  float rim = deep;
  deep = -9.;
  ${deepest('STAINS', STAINS.length)}
  if (deep > .9 * coatNoise(vCoatAt * 2. + 50.) - .1) c = mix(c, vec3(.357, .29, .22), .3);
  deep = -9.;
  ${deepest('SCRAPES', SCRAPES.length)}
  if (deep > .1 + .5 * coatNoise(vCoatAt * 4. + 50.)) c = mix(c, vec3(.302, .231, .188), .6);
  if (rim > -.25) c *= .55;
}
`;

/** A model on the balloon, there while fewer points than below are left. */
interface Bit { below: number; parts: Part[] }

/** Cloth that hangs out of a tear. side -1 is the mirrored half. */
function flap(m: Mark, color: string, side: number): Part {
  const a = m.wide / 4.4, t = (m.tall / TALL) * 0.55, on = (w: number, h: number, out: number) => onCloth(side > 0 ? w : TAU - w, h, out);
  const p = [on(m.w - a, m.h - t * 0.2, 0.03), on(m.w + a, m.h - t * 0.3, 0.03), on(m.w + a * 0.7, m.h - t * 1.5, 0.45), on(m.w - a * 0.2, m.h - t * 2, 0.3)];
  return part(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([p[0], p[1], p[2], p[0], p[2], p[3]].flat()), 3)), color);
}

const GREENS = ['#6f9148', '#4a8156', '#a9b348'];
/** Leaves caught in cloth and wicker. They stay below the rim and off the ropes, where they would block the view. */
function caught(count: number, from: number, to: number, seed: number): Bit[] {
  const random = mulberry(seed);
  return Array.from({ length: count }, (_, i) => {
    const w = random() * TAU, at: Triple = i % 3 ? onCloth(w, 0.08 + random() * 0.5, 0.05) : [Math.cos(w) * 0.92, 0.4 + random() * 0.7, Math.sin(w) * 0.92];
    return { below: mix(from, to, (0.6 * i) / count), parts: [leaves(at, 0.13, 0.09, GREENS[i % 3], 0)] };
  });
}

const twig = (from: Triple, to: Triple): Part[] => [
  part(loft([[from[0], from[1], 0.045, from[2]], [to[0], to[1], 0.02, to[2]]], 4), '#5a4230'),
  leaves(to, 0.2, 0.14, '#5f8a48', 0),
  leaves([mix(from[0], to[0], 0.5), mix(from[1], to[1], 0.5) + 0.08, mix(from[2], to[2], 0.5)], 0.16, 0.1, '#7d9a4a', 0),
];
/** A gap in the wicker, and rods that stick out. side -1 is the far wall. */
const broken = (x: number, y: number, size: number, side: number): Part[] => [
  part(new THREE.IcosahedronGeometry(size, 0), '#33241b', { at: [x, y, 0.76 * side], jitter: 0.05 }),
  ...[0, 1, 2, 3].map((i) => {
    const a = i * 1.6 + x;
    return part(loft([[x + Math.cos(a) * size, y + Math.sin(a) * size, 0.035, 0.85 * side], [x + Math.cos(a + 0.6) * size * 0.5, y + Math.sin(a + 0.6) * size * 0.5, 0.02, 1.25 * side]], 4), '#c99a63');
  }),
];
const ROPE = '#6b4334';
/** Both ends of the rope that snapped. */
const ends = (): Part[] => [
  part(loft([[-0.3, 1.25, 0.035, 0.78], [-0.55, 0.9, 0.035, 1.02], [-0.5, 0.1, 0.03, 1.02], [-0.62, -0.5, 0.02, 0.95]], 4), ROPE),
  part(loft([[-0.27, 2.95, 0.035, 0.73], [-0.35, 2.4, 0.03, 0.78], [-0.3, 2.05, 0.02, 0.85]], 4), ROPE),
];

/** Points below which the balloon loses a sandbag, and a rope snaps. */
const BAG = torn - 6, SNAP = tattered;

/** What sticks out, in the order in which it comes. */
export const bits = (): Bit[] => [
  ...caught(24, scuffed, torn, 12), ...caught(12, torn, tattered, 13), ...caught(12, tattered, tattered, 14),
  ...TEARS.flatMap((m, i) => [1, -1].map((side) => ({ below: m.below - GROWS / 2, parts: [flap(m, i % 2 ? '#fff0d2' : '#e04a33', side)] }))),
  { below: torn - 2, parts: twig([0.5, 1.1, 0.7], [1.1, 1.5, 1.25]) },
  { below: torn - 9, parts: twig([-0.4, 0.5, -0.75], [-0.9, 0.35, -1.4]) },
  { below: torn - 14, parts: twig([-0.55, 1.05, 0.6], [-1.2, 1.3, 0.95]) },
  { below: tattered, parts: broken(-0.25, 0.75, 0.3, 1) },
  { below: tattered, parts: broken(0.32, 0.55, 0.24, -1) },
  { below: tattered, parts: broken(0.32, 0.45, 0.22, 1) },
  { below: SNAP, parts: ends() },
].sort((a, b) => b.below - a.below);

export class DamageView {
  private readonly uniform: { value: number };
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** How much of the model is there below so many points, in vertices. All bits are one model, drawn up to the last that shows. */
  private readonly until: { below: number; count: number }[] = [];
  private readonly whole: number;

  /** last: vertices of the rope that snaps and of the sandbag that is lost, which end the body's model in this order. */
  constructor(private readonly body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, coated: Coated, private readonly last: { rope: number; bag: number }, points: number) {
    this.uniform = { value: points };
    this.whole = body.geometry.attributes.position.count;
    paint(body.material, coated, { code: WORN, points: this.uniform });
    const all = bits(), material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    material.emissive = body.material.emissive; // the burner lights them like the cloth
    paint(material, coated);
    let count = 0;
    for (const { below, parts } of all) this.until.push({ below, count: count += parts.reduce((a, p) => a + p.pos.length / 3, 0) });
    this.mesh = new THREE.Mesh(merge(all.flatMap((b) => b.parts)), material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    body.add(this.mesh);
  }

  /** After update. Not in the looking glass. */
  show(on: boolean): void {
    this.mesh.visible &&= on;
  }

  update(points: number): void {
    const { uniform, mesh, body, last, whole } = this;
    uniform.value = points;
    let count = 0;
    for (const u of this.until) if (points <= u.below) count = u.count;
    mesh.visible = count > 0;
    mesh.geometry.setDrawRange(0, count);
    body.geometry.setDrawRange(0, whole - (points <= BAG ? last.bag : 0) - (points <= SNAP ? last.rope : 0));
  }
}
