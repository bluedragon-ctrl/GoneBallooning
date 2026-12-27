import * as THREE from 'three';
import { LIT_THROUGH, RAINBOW } from '../data/light';
import { cliffHalf, shoreOf, type Cascade, type Fall, type Tarn } from '../sim/falls';
import { clamp, fade, mix, smooth, TAU } from '../sim/math';
import { fixedChance as chance } from '../sim/random';
import type { Air } from '../sim/relief';
import type { Simulation } from '../sim/simulation';
import { skyPath } from '../sim/sun';
import { Refresh, type Frame } from './frame';
import { Puffs } from './puffs';
import type { Sky } from './sky';
import { airLight, material } from './stage';

const C = (c: string) => new THREE.Color(c);
const DEEP = C('#2f7f86'), SHORE = C('#62b0ab'), BROOK = C('#5fa8ad'), WHITE = C('#eef7f7'), STONE = ['#8b8985', '#a09c94', '#77777b', '#94918b', '#83807d'].map(C);

/** Triangles of one mesh, each with a colour of its own, relative to a middle. */
class Facets {
  readonly position: number[] = [];
  readonly color: number[] = [];
  /** Metres along the falling water, and which strand of it. */
  readonly run: number[] = [];

  tri(points: readonly (readonly number[])[], color: THREE.Color, runs?: readonly (readonly [number, number])[]): void {
    points.forEach((p, i) => {
      this.position.push(p[0], p[1], p[2]);
      this.color.push(color.r, color.g, color.b);
      if (runs) this.run.push(...runs[i]);
    });
  }

  quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], color: THREE.Color, runs?: readonly (readonly [number, number])[]): void {
    this.tri([a, b, c], color, runs && [runs[0], runs[1], runs[2]]);
    this.tri([a, c, d], color, runs && [runs[0], runs[2], runs[3]]);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    if (this.run.length) g.setAttribute('run', new THREE.Float32BufferAttribute(this.run, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

const tone = new THREE.Color();
const shade = (c: THREE.Color, luck: number, by = 0.1) => tone.copy(c).multiplyScalar(1 - by + 2 * by * luck);

function lake(out: Facets, t: Tarn, x0: number, z0: number): void {
  // each ring out to the shore has more corners than the one inside, so the facets are of about one size
  const rings = [[0.16, 6], [0.38, 12], [0.64, 24], [0.88, 48], [1, 48]];
  const at = (k: number, i: number) => {
    const [part, n] = rings[k], j = i % n, inner = k < 4, a = ((j + (inner ? 0.5 * (chance(j, k) - 0.5) : 0)) / n) * TAU, d = part * (shoreOf(t, a) + 2.5) * (inner ? 0.9 + 0.2 * chance(j, k + 20) : 1);
    return [t.x + Math.cos(a) * d - x0, t.y, t.z + Math.sin(a) * d - z0];
  };
  const color = (k: number, i: number) => shade(tone.copy(DEEP).lerp(SHORE, [0, 0.08, 0.3, 0.75][k]).clone(), chance(i, k + 9), 0.03).clone();
  for (let i = 1; i < 5; i++) out.tri([at(0, 0), at(0, i + 1), at(0, i)], color(0, i));
  for (let k = 0; k < 4; k++) for (let i = 0; i < rings[k][1]; i++) {
    if (rings[k + 1][1] === rings[k][1]) out.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), color(k, i));
    else {
      out.tri([at(k, i), at(k + 1, 2 * i + 1), at(k + 1, 2 * i)], color(k, i));
      out.tri([at(k, i), at(k, i + 1), at(k + 1, 2 * i + 1)], color(k, i + 50));
      out.tri([at(k, i + 1), at(k + 1, 2 * i + 2), at(k + 1, 2 * i + 1)], color(k, i + 100));
    }
  }
}

/** The water between the falls. The ground beside it hides its edges. */
function stream(out: Facets, c: Cascade): void {
  const { steps } = c, sides = [-1, -0.35, 0.35, 1], falls = new Set(c.falls.map((f) => f.step));
  const across = (i: number) => {
    const a = steps[Math.max(0, i - 1)], b = steps[Math.min(steps.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, s = steps[i];
    return sides.map((k) => [s.x - ((b.z - a.z) / l) * k * (s.half + 1.5) - c.x, s.y - 0.05, s.z + ((b.x - a.x) / l) * k * (s.half + 1.5) - c.z]);
  };
  for (let i = 0; i < steps.length - 1; i++) {
    const a = steps[i], b = steps[i + 1];
    if (falls.has(i) || (a.y < 0.2 && b.y < 0.2)) continue; // that is the river's water
    const p = across(i), q = across(i + 1), steep = smooth(0.1, 0.5, (a.y - b.y) / Math.hypot(b.x - a.x, b.z - a.z)), foam = Math.max(steep, falls.has(i - 1) ? 0.9 : falls.has(i - 2) ? 0.35 : 0);
    for (let k = 0; k < 3; k++) for (const half of [0, 1]) {
      const color = shade(tone.copy(BROOK).lerp(WHITE, foam * (0.15 + 0.6 * chance(i * 7 + k, half + 3))).clone(), chance(i * 5 + k, half), 0.05).clone();
      out.tri(half ? [p[k], q[k + 1], q[k]] : [p[k], p[k + 1], q[k + 1]], color);
    }
  }
}

/** The cliff a fall runs over: columns of rock, in steps that stand out farther below. It hides where the ground drops. */
function cliff(out: Facets, f: Fall, x0: number, z0: number, seed: number, ground: (x: number, z: number) => number): void {
  const wide = cliffHalf(f), n = Math.max(5, Math.round((2 * wide) / 2.7)), tall = f.top - f.foot, tiers = clamp(Math.round(tall / 9), 2, 7);
  const at = (u: number, y: number, v: number) => [f.x + f.dx * u - f.dz * v - x0, y, f.z + f.dz * u + f.dx * v - z0];
  const mid = (i: number) => -wide + ((i + (i > 0 && i < n ? (chance(seed + i, 1) - 0.5) * 0.6 : 0)) / n) * 2 * wide;
  /** Height of the ground behind the cliff. */
  const beside = (v: number) => Math.min(...[-9, -5, -2].map((u) => ground(f.x + f.dx * u - f.dz * v, f.z + f.dz * u + f.dx * v)));
  for (let i = 0; i < n; i++) {
    const v0 = mid(i), v1 = mid(i + 1), wet = Math.min(Math.abs(v0), Math.abs(v1)) < f.half + 0.5 || v0 * v1 < 0, edge = Math.max(Math.abs(v0), Math.abs(v1)) / wide;
    const top = wet ? f.top - 0.5 : Math.max(f.foot + tall * (1.25 - edge) * (0.75 + 0.25 * chance(seed + i, 3)), Math.min(f.top + 3, 0.7 + 1.2 * chance(seed + i, 2) + beside((v0 + v1) / 2))), back = -9;
    const front = (k: number) => (wet ? -1.1 + 0.9 * chance(seed + i, 20 + k) : 1.6 * chance(seed + i, 20 + k) - 2.2 * smooth(0.6, 1, edge)) + (k / tiers) * (wet ? 0.7 : 1.6);
    const level = (k: number) => (k === 0 ? top : k === tiers ? f.foot - 2.5 : mix(top, f.foot, (k + (chance(seed + i, 40 + k) - 0.5) * 0.5) / tiers));
    for (let k = 0; k < tiers; k++) {
      const u = front(k), y1 = level(k), y0 = level(k + 1), under = k ? front(k - 1) : back, c = shade(STONE[Math.floor(chance(seed + i, 60 + k) * STONE.length)], chance(seed + i, 80 + k)).clone();
      if (wet) c.multiplyScalar(0.82);
      const lean = 0.5 * (chance(seed + i, 90 + k) - 0.5);
      out.quad(at(u, y1, v0), at(u, y1, v1), at(u + 0.5 + lean, y0, v1), at(u + 0.5 - lean, y0, v0), c); // the face
      out.quad(at(under, y1, v0), at(under, y1, v1), at(u, y1, v1), at(u, y1, v0), k ? shade(c.clone(), 1).clone() : c); // its top
      for (const [v, w] of [[v0, 1], [v1, -1]] as const) { // both sides
        const a = at(back, y1, v), b = at(u, y1, v), d = at(u + 0.5 - w * lean, y0, v), e = at(back, y0, v);
        if (w > 0) out.quad(a, b, d, e, shade(c.clone(), 0.2).clone()); else out.quad(b, a, e, d, shade(c.clone(), 0.2).clone());
      }
    }
  }
  // boulders that broke off, at both sides of the pool
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1, v = side * (f.half * (0.75 + 0.3 * chance(seed + i, 5)) + 1), u = 2 + (f.half + 2) * chance(seed + i, 6), r = 1 + 1.7 * chance(seed + i, 7), y = f.foot - 0.4;
    const tip = at(u + 0.3 * r, y + r * 1.1, v), N = 5, rim = Array.from({ length: N }, (_, k) => at(u + Math.cos((k / N) * TAU) * r, y + r * 0.35 * chance(seed + i, k + 8), v + Math.sin((k / N) * TAU) * r));
    for (let k = 0; k < N; k++) {
      const p = rim[k], q = rim[(k + 1) % N], c = shade(STONE[i % 5], chance(i, k)).clone();
      out.tri([p, tip, q], c);
      out.quad([p[0], y - 2, p[2]], p, q, [q[0], y - 2, q[2]], c);
    }
  }
}

/** The falling water: strands side by side that lean out from the cliff. */
function curtain(out: Facets, f: Fall, x0: number, z0: number, seed: number): void {
  const strands = clamp(Math.round(f.half * 1.4), 5, 9), tall = f.top - f.foot, rows = clamp(Math.round(tall / 6), 3, 12), wide = f.half + 0.6 + 0.02 * tall;
  const at = (i: number, k: number): [number[], [number, number]] => {
    const t = k / rows, y = f.top - tall * t, inner = i > 0 && i < strands, spread = mix(0.86, 1.02, t);
    const v = ((i + (inner ? (chance(seed + i, 1) - 0.5) * 0.5 : 0)) / strands * 2 - 1) * wide * spread, u = k < 0 ? -1.2 : 0.6 + 1.9 * Math.sqrt(t) + (inner && k ? 0.9 * (chance(seed + i, k) - 0.3) : 0);
    return [[f.x + f.dx * u - f.dz * v - x0, k < 0 ? f.top : y, f.z + f.dz * u + f.dx * v - z0], [Math.max(0, tall * t), 0]];
  };
  for (let i = 0; i < strands; i++) for (let k = -1; k < rows; k++) {
    const [a, ra] = at(i, k), [b, rb] = at(i + 1, k), [c, rc] = at(i + 1, k + 1), [d, rd] = at(i, k + 1), lane = seed % 100 + i, far = lane + 0.8;
    out.quad(a, b, c, d, shade(WHITE, chance(i, k + 5), 0.04).clone(), [[ra[0], lane], [rb[0], far], [rc[0], far], [rd[0], lane]]);
  }
}

/** Waves on the lakes, drawn by the graphics card. Far away the water lies still, or its shores would flicker. */
const WAVES = `#include <begin_vertex>
vec3 on = (modelMatrix * vec4(transformed, 1.)).xyz;
transformed.y += (.07 * sin(clock * 1.2 + on.x * .21 + on.z * .1) + .05 * sin(clock * 1.7 + on.z * .28 - on.x * .07)) * (1. - smoothstep(80., 300., distance(on, cameraPosition)));`;
/** White water and bluish gaps that rush down each strand, with pointed ends. */
const RUSH = `#include <color_fragment>
float lane = floor(strand.y + .1), start = fract(sin(lane * 127.1) * 43758.5), speed = 11. + 4. * start, down = (strand.x - clock * speed) / 4.6 + start * 9. + abs(strand.y - lane - .4) * 1.1;
float luck = fract(sin(floor(down) * 311.7 + lane * 74.7) * 43758.5);
diffuseColor.rgb *= mix(vec3(.7, .87, .91), vec3(1.), max(luck, smoothstep(6., 0., strand.x) * .6));`;

interface Drawn {
  cascade: Cascade;
  group: THREE.Group;
  free: () => void;
}

/** Drops of spray over a fall, how long each flies, and how many falls have them. */
const DROPS = 18, FLIGHT = 5, SPRAYED = 10, SPRAY_FAR = 1300;

/** Mountain lakes, mountain streams and their falls, with the spray that drifts with the wind and, under a low sun, a rainbow in it. */
export class FallsView {
  private readonly clock = { value: 0 };
  private readonly water = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#a8896a', shininess: 30, flatShading: true, transparent: true, opacity: 0.92 });
  private readonly falling = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  private readonly drawn = new Map<Cascade, Drawn>();
  private readonly look = new Refresh(3, 120);
  private readonly mist = new THREE.MeshLambertMaterial({ color: '#f6fbfb', transparent: true, opacity: 0.32, flatShading: true, depthWrite: false });
  private readonly puffs: Puffs;
  private near: { fall: Fall; x: number; y: number; z: number }[] = [];
  private frames = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly pale = new THREE.Color('#ffffff');
  private readonly bow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly toSun = { value: new THREE.Vector3(0, 1, 0) };

  constructor(private readonly scene: THREE.Scene, private readonly sim: Simulation) {
    this.water.onBeforeCompile = (s) => {
      s.uniforms.clock = this.clock;
      s.vertexShader = 'uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', WAVES);
    };
    this.falling.onBeforeCompile = (s) => {
      s.uniforms.clock = this.clock;
      s.vertexShader = 'attribute vec2 run;\nvarying vec2 strand;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstrand = run;');
      s.fragmentShader = 'uniform float clock;\nvarying vec2 strand;\n' + s.fragmentShader.replace('#include <color_fragment>', RUSH);
    };
    this.puffs = new Puffs(scene, this.mist, new THREE.IcosahedronGeometry(1, 1), new THREE.IcosahedronGeometry(1, 0), SPRAYED * DROPS);
    const light = airLight('#ffffff');
    light.onBeforeCompile = (s) => {
      s.uniforms.toSun = this.toSun;
      s.vertexShader = 'varying vec3 bowWay;\nvarying vec2 bowAt;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nbowWay = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition;\nbowAt = position.xy;');
      // a rainbow stands about 42 degrees around the point opposite the sun, red outside and violet inside
      s.fragmentShader = 'uniform vec3 toSun;\nvarying vec3 bowWay;\nvarying vec2 bowAt;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float hue = (degrees(acos(clamp(dot(normalize(bowWay), -toSun), -1., 1.))) - 39.) / 4.;
vec3 band = clamp(vec3(1.6 - abs(hue - 1.) * 3.2, 1.5 - abs(hue - .55) * 3.6, 1.5 - abs(hue - .15) * 3.6), 0., 1.);
diffuseColor.rgb *= band * (1. - smoothstep(.45, 1., length(bowAt)));`);
    };
    this.bow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), light);
    this.bow.visible = false;
    scene.add(this.bow);
  }

  private build(c: Cascade): Drawn {
    const water = new Facets(), rock = new Facets(), falling = new Facets(), group = new THREE.Group();
    if (c.tarn) lake(water, c.tarn, c.x, c.z);
    stream(water, c);
    c.falls.forEach((f, i) => {
      const seed = Math.abs(Math.round(f.x * 3 + f.z)) % 5000 + i;
      cliff(rock, f, c.x, c.z, seed, (x, z) => this.sim.land.ground(x, z));
      curtain(falling, f, c.x, c.z, seed);
    });
    const made = ([[water, this.water], [rock, material], [falling, this.falling]] as const).filter(([f]) => f.position.length).map(([f, look]) => new THREE.Mesh(f.geometry(), look));
    for (const m of made) {
      m.receiveShadow = m.material !== this.water;
      m.castShadow = m.material === material;
      if (m.material === this.water) m.renderOrder = -1;
      group.add(m);
    }
    this.scene.add(group);
    return { cascade: c, group, free: () => { this.scene.remove(group); for (const m of made) m.geometry.dispose(); } };
  }

  update(f: Frame, sky: Sky): void {
    const { sim, drawn } = this;
    if (!f.calm) this.clock.value = (this.clock.value + f.gameDt) % 3600;
    if (this.look.due(f)) {
      const all = new Set(sim.land.falls.within(f.x, f.z, f.reach));
      for (const [c, d] of drawn) if (!all.has(c)) {
        d.free();
        drawn.delete(c);
      }
      for (const c of all) if (!drawn.has(c)) drawn.set(c, this.build(c));
      const far = (p: Fall) => Math.hypot(p.x - f.x, p.z - f.z);
      this.near = [...all].flatMap((c) => c.falls).filter((p) => far(p) < SPRAY_FAR).sort((a, b) => far(a) - far(b)).slice(0, SPRAYED)
        .map((fall) => this.near.find((n) => n.fall === fall) ?? { fall, ...this.windOn(fall, { x: 0, y: 0, z: 0 }) });
    }
    for (const { cascade: c, group } of drawn.values()) group.position.set(c.x - f.origin.x, 0, c.z - f.origin.z);
    this.falling.emissive.set('#a9c4cc').multiplyScalar(0.05 + 0.1 * f.daylight); // white water is bright even in the shade
    this.spray(f, sky);
    this.rainbow(f, sky);
  }

  /** The wind that carries the spray of a fall. */
  private windOn({ x, z, dx, dz, foot, top }: Fall, out: Air): Air {
    return this.sim.windAt(x + 5 * dx, z + 5 * dz, foot + 0.4 * (top - foot), out);
  }

  private spray(f: Frame, sky: Sky): void {
    const { sim, puffs, dummy, near } = this;
    this.mist.emissive.copy(sky.tone.horizon).multiplyScalar(LIT_THROUGH.spray);
    this.frames++;
    puffs.start();
    near.forEach((n, i) => {
      const { fall } = n, tall = fall.top - fall.foot, away = Math.hypot(fall.x - f.x, fall.z - f.z);
      if ((this.frames + i) % 12 === 0) {
        const { x, y, z } = n;
        this.windOn(fall, n);
        for (const [k, was] of [['x', x], ['y', y], ['z', z]] as const) n[k] = mix(was, n[k], 0.15);
      }
      const born = sim.time / FLIGHT * DROPS, first = Math.floor(born), shown = fade(away, SPRAY_FAR, 0.7), swell = 1.2 + 0.075 * tall;
      for (let k = 0; k < DROPS; k++) {
        const id = first - k, age = (born - id) / DROPS;
        if (age >= 1) continue;
        const v = (chance(id, 1) * 2 - 1) * fall.half * 0.9, u = 2.5 + 2.5 * chance(id, 2) + age * (2 + 0.06 * tall), t = age * FLIGHT * Math.min(1, 0.35 + age);
        const size = swell * (0.5 + 1.6 * age) * smooth(0, 0.12, age) * (1 - smooth(0.55, 1, age)) * shown * (0.7 + 0.6 * chance(id, 3));
        if (size < 0.05) continue;
        dummy.position.set(
          fall.x + fall.dx * u - fall.dz * v + n.x * t - f.origin.x,
          fall.foot + 0.3 * swell + (0.12 + 0.3 * chance(id, 4)) * tall * Math.sqrt(age) * 0.8 + n.y * t,
          fall.z + fall.dz * u + fall.dx * v + n.z * t - f.origin.z,
        );
        dummy.rotation.set(id, id * 2.4, 0);
        dummy.scale.set(size, size * 0.8, size);
        dummy.updateMatrix();
        puffs.add(dummy.matrix, this.pale, away > 350);
      }
    });
    puffs.finish();
  }

  /** In the spray of the nearest high fall. Like a real one it only shows with the sun behind you. */
  private rainbow(f: Frame, sky: Sky): void {
    const { bow, sim } = this, n = this.near.find(({ fall }) => fall.top - fall.foot > 12), high = sky.sunDir.y;
    const away = n ? Math.hypot(n.fall.x - f.x, n.fall.z - f.z) : Infinity;
    const power = skyPath(sim.hour).up ? smooth(RAINBOW.sun[0], RAINBOW.sun[1], high) * (1 - smooth(RAINBOW.sun[2], RAINBOW.sun[3], high)) * (1 - sim.weather.dark) * fade(away, RAINBOW.far, 0.6) : 0;
    bow.visible = power > 0.01;
    if (!n || !bow.visible) return;
    const { fall } = n, tall = fall.top - fall.foot, r = 16 + 0.75 * tall;
    this.toSun.value.copy(sky.sunDir);
    bow.material.opacity = RAINBOW.power * power;
    bow.scale.setScalar(r);
    bow.position.set(fall.x + fall.dx * 9 + n.x * 1.5 - f.origin.x, fall.foot + 0.45 * tall, fall.z + fall.dz * 9 + n.z * 1.5 - f.origin.z);
    bow.lookAt(f.x - f.origin.x, f.y + 4, f.z - f.origin.z);
  }
}
