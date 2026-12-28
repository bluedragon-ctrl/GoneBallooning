import * as THREE from 'three';
import { NIGHT_SKY, PLANET_SHOWS, PLANETS, SIGHTS } from '../../data/nightSky';
import { nightAt } from '../../sim/aurora';
import { clamp, mix, smooth, TAU } from '../../sim/math';
import { PHASE_TURN, type Star } from '../../sim/nightSky';
import { mulberry } from '../../sim/random';
import type { Simulation } from '../../sim/simulation';
import { closerIn, type Frame } from '../frame';
import type { Sky } from '../sky';
import { SKY_RADIUS } from '../stage';
import { Globe, makeMoon, makePlanet } from './globes';
import { Facets, Patch, RAD, rgb, Stars, tint } from './paint';
import { comet, HOLE, PAINTERS, river } from './sights';

const N = NIGHT_SKY, SHOWS = PLANET_SHOWS, GLOBES = SKY_RADIUS * 0.95;
const starWay = ({ away, along }: Star, out = new THREE.Vector3()) => out.set(Math.sin(away) * Math.sin(along), Math.cos(away), -Math.sin(away) * Math.cos(along));

type Uniforms = Record<'power' | 'dark' | 'time' | 'closer' | 'pixels', { value: number }>;

/** Colours are light that is added; the fourth number says how much of the sky behind is hidden. */
const overSky = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

const facetMaterial = (uniforms: Uniforms) => new THREE.ShaderMaterial({
  uniforms, side: THREE.DoubleSide, ...overSky,
  // look: phase of a shimmer; -1 is steady, and -2 shines fainter to the bare eye
  vertexShader: `attribute vec4 color; attribute float look; uniform float power, dark, time, closer; varying vec4 c;
    void main() {
      float flow = look < -1.5 ? mix(.6, 1., smoothstep(1., 2.6, closer)) : look < 0. ? 1. : .82 + .3 * sin(look - time * 1.3);
      c = color * power * pow(dark, ${N.waits.clouds.toFixed(2)}) * flow * smoothstep(0., .12, normalize(mat3(modelMatrix) * position).y);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position * ${(SKY_RADIUS * 0.97).toFixed(1)}, 1.);
    }`,
  fragmentShader: 'varying vec4 c; void main() { gl_FragColor = c; }',
});

const starMaterial = (uniforms: Uniforms) => new THREE.ShaderMaterial({
  uniforms, ...overSky, // a star covers the blue behind it, which would wash out its colour
  // look: size, how many times closer it must be seen to show (below 0 it is a planet, a steady point until the glass shows a disc), phase of the twinkling
  vertexShader: `attribute vec3 color, look; uniform float power, dark, time, closer, pixels; varying vec3 c; varying float big, round, cover;
    void main() {
      float on = look.y > 0. ? smoothstep(look.y * .6, look.y, closer) : look.y < 0. ? 1. - smoothstep(${SHOWS.disc[0].toFixed(2)}, ${SHOWS.disc[1].toFixed(2)}, closer) : 1.;
      float low = normalize(mat3(modelMatrix) * position).y;
      round = look.y < 0. ? 1. : 0.;
      float twinkle = look.y < 0. ? 1. : 1. - (.12 + .3 * smoothstep(.5, .05, low)) * (.5 + .5 * sin(time * (1.5 + look.z * .5) + look.z * 9.));
      cover = power * (look.x > 6. ? 1. : pow(dark, ${N.waits.small.toFixed(2)})) * on * twinkle * smoothstep(0., .1, low);
      c = color * cover;
      big = look.x;
      gl_PointSize = look.x * pixels * (1. + .28 * log2(closer)) * (look.x > 6. ? .85 + .15 * twinkle : 1.) * 1.25;
      gl_Position = on < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(position * ${(SKY_RADIUS * 0.965).toFixed(1)}, 1.);
    }`,
  // small ones are cut like gems, bright ones have four rays
  fragmentShader: `varying vec3 c; varying float big, round, cover;
    void main() {
      vec2 p = abs(gl_PointCoord - .5) * 2.; float d = p.x + p.y;
      if (round > .5) { float l = length(p), disc = step(l, .55); gl_FragColor = vec4(c * (disc + .3 * max(0., 1. - l)), cover * disc); return; }
      if (big < 6.) { if (d > 1.) discard; gl_FragColor = vec4(c, max(max(c.r, c.g), c.b)); return; }
      float ray = sqrt(p.x) + sqrt(p.y), l = max(step(ray, .98) * (1. - .55 * d), step(d, .42)), halo = .16 * max(0., 1. - length(p));
      gl_FragColor = vec4(mix(c, vec3(dot(c, vec3(.15))) + c * .8, step(d, .3)) * l + c * halo, cover * l);
    }`,
});

function geometry(parts: Record<string, [number[] | Float32Array, number]>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [name, [list, size]] of Object.entries(parts)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return g;
}
const behind = <T extends THREE.Object3D>(o: T, order: number): T => {
  o.renderOrder = order; // the dome is at -9, northern lights at -7.5, planets and the moon at -7
  o.frustumCulled = false;
  return o;
};
const facetMesh = (f: Facets, m: THREE.Material) => behind(new THREE.Mesh(geometry({ position: [f.position, 3], color: [f.color, 4], look: [f.look, 1] }), m), -8);
const starPoints = (s: Stars, m: THREE.Material) => behind(new THREE.Points(geometry({ position: [s.position, 3], color: [s.color, 3], look: [s.look, 3] }), m), -7.9);

/** Stars, the river of stars, nebulas, galaxies, figures, planets, the moon, comets and shooting stars. What stands where is in sim/nightSky.ts. */
export class NightSkyView {
  /** Turns with the stars. */
  private readonly stars = new THREE.Group();
  /** Around the camera, with the axes of the world. */
  private readonly around = new THREE.Group();
  private readonly uniforms: Uniforms = { power: { value: 0 }, dark: { value: 1 }, time: { value: 0 }, closer: { value: 1 }, pixels: { value: 1 } };
  private readonly points: THREE.Points;
  private readonly planets: Globe[];
  private readonly moon: Globe;
  private readonly comet = new THREE.Group();
  private readonly cometPower = { value: 0 };
  private readonly cometLook: [THREE.Material, THREE.Material];
  private cometNight = -1;
  private readonly streak: THREE.Mesh;
  private readonly dir = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const { nightSky: sky } = sim, { uniforms } = this, facetLook = facetMaterial(uniforms), starLook = starMaterial(uniforms), facets = new Facets(), stars = new Stars();
    const hole = sky.sights.find((s) => s.id === 'hole');
    if (hole) stars.empty = { mid: starWay(hole), edge: Math.cos(HOLE * 1.05 * RAD) };
    river(facets, stars, sky.rng(0), starWay(sky.river), Math.floor(sky.rng(1)() * 500));
    const random = sky.rng(2), quiet = sky.sights.filter((s) => SIGHTS[s.id].kind === 'figure').map((s) => starWay(s)), { bare, faint } = N.stars;
    for (let i = 0; i < bare + faint; i++) { // evenly over the sky, few bright ones
      const y = random() * 2 - 1, a = random() * TAU, r = Math.sqrt(1 - y * y), need = i < bare ? 0 : 1.4 + random() * 6, dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), rare = quiet.some((q) => q.angleTo(dir) < N.quiet * RAD) ? 1 : random();
      stars.add(dir, need ? 1.8 + random() : rare < 0.014 ? 15 + random() * 9 : rare < 0.075 ? 7.5 + random() * 4 : rare < 0.3 ? 3.4 + random() * 1.4 : 1.9 + random() * 1.3, tint(random), need, need ? 0.9 : rare < 0.3 ? 1 : 0.35 + 0.6 * random());
    }
    for (const s of sky.sights) PAINTERS[s.id](facets, stars, mulberry(77), new Patch(starWay(s), s.lean)); // painted the same in every world, as the user approved them
    const points = new Stars();
    for (const p of sky.planets) points.add(starWay(sky.planetAt(p, 0)), 11, rgb(PLANETS[p.id].color), -1);
    this.points = starPoints(points, starLook);
    this.stars.add(facetMesh(facets, facetLook), starPoints(stars, starLook), this.points);
    this.stars.rotation.x = -N.tilt * RAD;

    this.planets = sky.planets.map((p) => {
      const g = makePlanet(p.id, mulberry(78));
      g.axis.rotation.z += p.lean;
      return g;
    });
    this.moon = makeMoon(mulberry(79));
    const own: Uniforms = { ...uniforms, power: this.cometPower, dark: { value: 1 } }; // it shows as early as bright stars
    this.cometLook = [facetMaterial(own), starMaterial(own)];
    // one long facet, bright at its head
    this.streak = behind(new THREE.Mesh(geometry({ position: [new Float32Array(9), 3], color: [[1, 1, 0.95, 0, 1, 1, 0.95, 0, 0.1, 0.15, 0.3, 0], 4], look: [[-1, -1, -1], 1] }), facetLook), -7.8);
    this.around.add(this.comet, this.streak, this.moon.holder, ...this.planets.map((p) => p.holder));
    scene.add(this.stars, this.around);
  }

  /** After the camera and the sky. tall = height of the picture in pixels; opening = width of what the glass or camera shows as a share of that on a wide screen: in the glass, tall screens have a narrower one. */
  update(f: Frame, camera: THREE.PerspectiveCamera, sky: Sky, tall: number, opening: number): void {
    const { sim: { nightSky, time }, uniforms, stars, around } = this, closer = closerIn(f), power = sky.starlight;
    stars.visible = power > 0.004;
    around.visible = stars.visible || sky.moonlight > 0;
    if (!around.visible) return;
    stars.position.copy(camera.position);
    around.position.copy(camera.position);
    stars.rotation.y = -nightSky.turnAt(time);
    uniforms.power.value = power;
    uniforms.dark.value = 1 - sky.daylight;
    uniforms.closer.value = closer;
    this.tall(tall);
    if (!f.calm) uniforms.time.value = f.t;
    this.showMoon(sky);
    this.showPlanets(sky, closer, opening);
    this.showComet(power);
    this.showStreak();
  }

  /** Stars are points, whose size goes with the height of the picture in pixels. */
  tall(pixels: number): void {
    this.uniforms.pixels.value = pixels / 900;
  }

  private showMoon(sky: Sky): void {
    const { moon: { holder, uniforms, light }, moon, sim } = this, { sunDir } = sky;
    holder.visible = sky.moonlight > 0;
    if (!holder.visible) return;
    const lit = sim.nightSky.phaseOf(nightAt(sim.time)) * PHASE_TURN; // how far round its light comes from
    light.set(-Math.sin(lit), 0.22, Math.cos(lit)).normalize();
    moon.place(sunDir, GLOBES * 0.995, Math.tan((N.moon.wide / 2) * RAD) * GLOBES, sim.time);
    uniforms.power.value = sky.moonlight;
    uniforms.hides.value = sky.starlight;
    sky.colourAt(sunDir.y, true, uniforms.back.value);
  }

  private showPlanets(sky: Sky, closer: number, opening: number): void {
    const { sim: { nightSky, time }, points, dir } = this, at = points.geometry.attributes.position, { grows, surface, parts, small } = SHOWS;
    const size = opening * mix(small, 1, clamp((closer - grows[0]) / (grows[1] - grows[0]), 0, 1)); // evenly, so that nothing leaps at the eye
    nightSky.planets.forEach((p, i) => {
      const star = nightSky.planetAt(p, time), { holder, uniforms, parts: more } = this.planets[i];
      starWay(star, dir);
      at.setXYZ(i, dir.x, dir.y, dir.z);
      nightSky.wayTo(star, time, dir);
      holder.visible = closer > SHOWS.disc[0] && dir.y > 0 && sky.starlight > 0.004;
      if (!holder.visible) return;
      this.planets[i].place(dir, GLOBES, Math.tan((PLANETS[p.id].wide / 2) * RAD) * GLOBES * size, time);
      uniforms.power.value = sky.starlight * smooth(0, 0.1, dir.y);
      uniforms.detail.value = smooth(surface[0], surface[1], closer);
      sky.colourAt(dir.y, false, uniforms.back.value);
      const shown = smooth(parts[0], parts[1], closer);
      for (const m of more) {
        m.visible = shown > 0;
        m.scale.setScalar(Math.max(0.01, shown));
      }
    });
    at.needsUpdate = true;
  }

  /** Painted anew for each night, because its tail grows and shrinks. */
  private showComet(power: number): void {
    const { sim: { nightSky, time }, comet: group } = this, night = nightAt(time), c = nightSky.cometOf(night);
    if (night !== this.cometNight) {
      this.cometNight = night;
      for (const o of group.children) (o as THREE.Mesh).geometry.dispose();
      group.clear();
      if (c) {
        const f = new Facets(), s = new Stars(), y = Math.sin(c.height), size = mix(0.45, 1, c.strength) * (c.great ? N.comet.great.larger : 1);
        comet(f, s, mulberry(c.n), new Patch(new THREE.Vector3(0, y, -Math.sqrt(1 - y * y)), c.lean), { size, hue: c.hue });
        group.add(facetMesh(f, this.cometLook[0]), starPoints(s, this.cometLook[1]));
      }
    }
    group.visible = c !== null && power > 0.004;
    if (!c) return;
    group.rotation.y = -nightSky.cometCompass(c, time);
    this.cometPower.value = power * mix(0.35, 1, c.strength);
  }

  private showStreak(): void {
    const { streak, sim, dir, from, to } = this, s = sim.nightSky.shootingAt(sim.time);
    streak.visible = s !== null;
    if (!s) return;
    from.copy(s.from as THREE.Vector3);
    to.copy(s.to as THREE.Vector3);
    const at = streak.geometry.attributes.position, head = dir.lerpVectors(from, to, s.done).normalize(), wide = 0.0016 * Math.sin(Math.PI * Math.min(1, s.done * 0.9 + 0.1)), tail = Math.max(0, s.done - 0.45);
    const side = new THREE.Vector3().crossVectors(from, to).normalize().multiplyScalar(wide), end = from.clone().lerp(to, tail).normalize();
    at.setXYZ(0, head.x + side.x, head.y + side.y, head.z + side.z);
    at.setXYZ(1, head.x - side.x, head.y - side.y, head.z - side.z);
    at.setXYZ(2, end.x, end.y, end.z);
    at.needsUpdate = true;
  }
}
