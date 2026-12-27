import * as THREE from 'three';
import { PLANETS, type PlanetId } from '../../data/nightSky';
import { mix, smooth, TAU } from '../../sim/math';
import type { Rng } from '../../sim/random';
import { blend, cloud, noise, ramp, rgb, type RGB } from './paint';

/** Bodies that turn: real globes, lit from the side by their sun. */
const globeMaterial = (uniforms: { [name: string]: THREE.IUniform }, soft: boolean) => new THREE.ShaderMaterial({
  uniforms, defines: soft ? { SOFT: '' } : {}, transparent: true, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 color, facet; attribute float shine; uniform vec3 sun, plain; uniform vec2 edge; uniform float detail; varying vec3 c; varying float lit;
    void main() {
      #ifdef SOFT
        lit = 1.; // rings
      #else
        lit = smoothstep(edge.x, edge.y, dot(normalize(mat3(modelMatrix) * facet), sun));
      #endif
      lit = mix(.85, max(lit, shine), detail); c = mix(plain, color, detail);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  // the side in the shade has the colour of the sky, and lets a sky that is not yet dark through
  fragmentShader: 'uniform float power, night, hides; uniform vec3 back; varying vec3 c; varying float lit; void main() { gl_FragColor = vec4(mix(back, vec3(0.), lit * .8) + c * mix(night * .5, 1., lit), power * mix(hides, 1., min(lit * 2., 1.))); }',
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
/** A globe moved to its place, its facets still lit rightly. */
function moved(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  g.applyMatrix4(m);
  g.attributes.facet.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m));
  return g;
}
const together = (all: THREE.BufferGeometry[]) => {
  const list = (name: string) => all.flatMap((g) => [...g.attributes[name].array]);
  return body(list('position'), list('color'), list('facet'), list('shine'));
};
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

/** A globe in the sky with all that belongs to it. holder: put it in its place, turned towards the player. */
export class Globe {
  readonly holder = new THREE.Group();
  /** Leans, and has its size. */
  readonly axis = new THREE.Group();
  /** Rings, moons and pieces, which show only close up. */
  readonly parts: THREE.Object3D[] = [];
  readonly uniforms = { sun: { value: new THREE.Vector3() }, power: { value: 1 }, back: { value: new THREE.Color() }, night: { value: 0.16 }, plain: { value: new THREE.Color() }, detail: { value: 1 }, hides: { value: 1 }, edge: { value: new THREE.Vector2(-0.12, 0.75) } };
  /** Where its light comes from, seen from the player: x to the right, y up, z towards the player. */
  readonly light = new THREE.Vector3();
  private readonly lit = globeMaterial(this.uniforms, false);
  private readonly turning: { what: THREE.Object3D; start: number; speed: number }[] = [];

  constructor(tilt: [number, number], sun: [number, number, number]) {
    this.axis.rotation.set(tilt[0], 0, tilt[1]);
    this.light.set(...sun).normalize();
    this.holder.add(this.axis);
  }

  add(g: THREE.BufferGeometry, parent: THREE.Object3D = this.axis, soft = false): THREE.Mesh {
    const m = new THREE.Mesh(g, soft ? globeMaterial(this.uniforms, true) : this.lit);
    m.renderOrder = -7;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  }

  /** speed in radians per second. */
  turn(what: THREE.Object3D, speed: number, start = 0): void {
    this.turning.push({ what, start, speed });
  }

  moon(r: number, size: number, color: string, start: number, speed: number, random: Rng): void {
    const orbit = new THREE.Group(), dark = blend(rgb(color), [0.2, 0.2, 0.3], 0.3), m = this.add(globe(2, (p) => ({ c: noise(p.x * 4 + 9, p.y * 4 + 9, 5) > 0.6 ? dark : rgb(color) }), random), orbit);
    m.position.x = r;
    m.scale.setScalar(size);
    this.axis.add(orbit);
    this.parts.push(orbit);
    this.turn(orbit, speed, start);
  }

  /** dir = the way to it, 1 long; radius in metres at the distance of the sky. */
  place(dir: THREE.Vector3, distance: number, radius: number, time: number): void {
    this.holder.position.copy(dir).multiplyScalar(distance);
    this.holder.quaternion.setFromRotationMatrix(MATRIX.lookAt(ZERO, dir, UP));
    this.axis.scale.setScalar(radius);
    this.uniforms.sun.value.copy(this.light).applyQuaternion(this.holder.quaternion);
    for (const { what, start, speed } of this.turning) what.rotation.y = start + ((time * speed) % TAU);
  }
}
const MATRIX = new THREE.Matrix4(), ZERO = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export const makeMoon = (random: Rng): Globe => {
  const m = new Globe([0, 0.2], [0, 0, 1]);
  m.uniforms.night.value = 0.1;
  m.uniforms.edge.value.set(-0.03, 0.3); // a hard edge, so that a thin crescent is bright
  m.add(globe(20, moonPaint, random));
  return m;
};

const MAKERS: Record<PlanetId, (random: Rng) => Globe> = {
  ringed: (random) => {
    const giant = new Globe([0.42, -0.35], [0.8, 0.45, 0.7]), gold = ramp('#c98a58', '#f3cf92', '#e2a468', '#fff0c4', '#d99060', '#f7dca4', '#b9785a');
    giant.turn(giant.add(globe(9, (p) => ({ c: gold(p.y * 0.5 + 0.5 + 0.02 * Math.sin(p.x * 9)) }), random)), 0.05);
    giant.parts.push(giant.add(rings([[1.35, 1.58, '#a98a86'], [1.62, 1.98, '#f0d9ac'], [2, 2.1, '#c79a86'], [2.2, 2.45, '#c9b8d0']], random), giant.axis, true));
    giant.moon(3.1, 0.12, '#d8e4ff', 0.7, 0.16, random); giant.moon(3.9, 0.17, '#ffb98a', 3.6, 0.09, random);
    return giant;
  },
  striped: (random) => {
    const striped = new Globe([0.2, 0.5], [-0.6, 0.35, 0.8]), blue = ramp('#2b5fc0', '#58b4ea', '#3a7cd4', '#a8ecf4', '#4a90e0', '#8a7ae8', '#3350b0');
    striped.turn(striped.add(globe(9, (p) => { const d = Math.hypot(p.x - 0.35, (p.y + 0.3) * 1.7, p.z - 0.85); return { c: d < 0.2 ? rgb('#fff4ff') : d < 0.33 ? rgb('#ff9fc8') : blue(p.y * 0.5 + 0.5 + 0.05 * Math.sin(Math.atan2(p.z, p.x) * 3 + p.y * 6)) }; }, random)), 0.12);
    striped.moon(1.9, 0.13, '#fff0c0', 2.6, 0.3, random); striped.moon(2.6, 0.1, '#e0c0ff', 0.4, 0.2, random); striped.moon(3.4, 0.2, '#b8f0d8', 5.6, 0.12, random);
    return striped;
  },
  red: (random) => {
    const red = new Globe([0.3, -0.3], [0.7, 0.3, 0.8]);
    red.turn(red.add(globe(8, (p) => { const n = cloud(p.x * 2.4 + 9, p.y * 2.4 + p.z * 2 + 9, 81), crack = Math.abs(p.y + 0.1 * Math.sin(p.x * 7 + p.z * 3) + 0.05) < 0.05 && p.z > -0.2; return Math.abs(p.y) > 0.86 + 0.08 * n ? { c: rgb('#fff6f2'), out: 0.02 } : crack ? { c: rgb('#6a2438'), out: -0.03 } : { c: ramp('#9a3a3a', '#d8603f', '#f09a5c')(smooth(0.3, 0.7, n)) }; }, random)), 0.1);
    red.moon(1.8, 0.09, '#d8b8a8', 0.8, 0.45, random);
    return red;
  },
  living: (random) => {
    const living = new Globe([0.25, 0.35], [-0.7, 0.3, 0.8]);
    living.turn(living.add(globe(9, (p) => { const n = cloud(p.x * 1.9 + 9 + p.z, p.y * 1.9 + 9, 91), w = cloud(p.x * 2.6 + 40, p.y * 4.6 + p.z * 2 + 40, 95); return w > 0.6 ? { c: rgb('#ffffff'), out: 0.03 } : Math.abs(p.y) > 0.9 ? { c: rgb('#eaf6ff') } : n > 0.52 ? { c: rgb(n > 0.62 ? '#c8d070' : '#4fb070'), out: 0.012 } : { c: rgb('#2f86c8') }; }, random)), 0.14);
    living.moon(1.9, 0.24, '#f0e8ff', 0.5, 0.18, random);
    return living;
  },
  broken: (random) => {
    const broken = new Globe([0.15, 0.1], [-0.55, 0.45, 0.8]), wound = new THREE.Vector3(0.72, 0.42, 0.62).normalize();
    broken.add(globe(13, (p) => { const d = p.distanceTo(wound) + 0.22 * (noise(p.x * 6 + 9, p.y * 6 + p.z * 3 + 9, 7) - 0.5), vein = Math.abs(noise(p.x * 2.2 + 20, p.y * 2.2 + p.z * 1.5 + 20, 9) - 0.5); return d < 0.62 ? { c: ramp('#fff4b0', '#ffb040', '#f0502c')(d / 0.62), out: -0.42 * smooth(0.66, 0.2, d), shine: 1 } : vein < 0.035 ? { c: rgb('#ff8a40'), shine: 1 } : { c: blend(rgb('#6a5a8c'), rgb('#a88cb4'), noise(p.x * 4 + 9, p.y * 4 + 9, 17)) }; }, random));
    broken.uniforms.night.value = 0.24;
    const pieces = Array.from({ length: 34 }, (_, i) => {
      const k = random(), a = 0.6 + (random() - 0.5) * 0.9 * (0.4 + k), size = mix(0.2, 0.04, k ** 0.6), color = rgb(['#8a78a8', '#6a5a8c', '#b89cc0'][i % 3]);
      const at = new THREE.Vector3(Math.cos(a) * (1.15 + k * 1.5), Math.sin(a) * (1 + k) * 0.75, 0.5 + (random() - 0.5) * 0.6), turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, 0));
      return moved(globe(0, () => ({ c: color }), random), new THREE.Matrix4().compose(at, turn, new THREE.Vector3(size, size * 0.7, size * 0.8)));
    });
    broken.parts.push(broken.add(together(pieces)));
    return broken;
  },
};

export function makePlanet(id: PlanetId, random: Rng): Globe {
  const g = MAKERS[id](random);
  g.uniforms.plain.value.set(PLANETS[id].color);
  return g;
}
