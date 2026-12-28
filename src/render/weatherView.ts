import * as THREE from 'three';
import { CFG } from '../config';
import { LIT_THROUGH } from '../data/light';
import { CLOUD_COLORS } from '../data/windAndWeather';
import { fade, mix, mod, smooth } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Simulation } from '../sim/simulation';
import { CloudShadows, type Ball } from './cloudShadows';
import { airOpacity, type Frame } from './frame';
import { merge, part, type Triple } from './geometry';
import { Puffs } from './puffs';
import type { Sky } from './sky';
import { passes } from './sunFlare';

/** Clouds fill a square this far to each side, with 16 of them per square km. A shorter view keeps fewer, equally dense. */
const MOST = CFG.world.view, CLOUDS = Math.round((MOST / 500) ** 2 * 16), SHAPES = 5;
/** Clouds farther away than this have fewer facets. */
const SIMPLE = 1000;
const DROPS = 1700, BOX_W = 90, BOX_H = 60;
/** Metres per second, and metres. */
const RAIN = { speed: 48, length: 1.5 }, SNOW = { speed: 5, length: 0.16 };
/** The wind at a cloud is worked out again after this many frames, a few clouds at a time. */
const FRESH = 8;
/** The two ways along the ground, each with the one across. */
const AXES = [['x', 'z'], ['z', 'x']] as const;
const random = mulberry(13), between = (a: number, b: number) => a + random() * (b - a);

export interface Cloud {
  readonly puffs: Puffs;
  readonly balls: readonly Ball[];
  x: number;
  y: number;
  z: number;
  size: number;
  shown: number;
  /** Size as it was last drawn, 0 while it is not. */
  drawn: number;
  /** Appears once the cloud cover is above this. */
  at: number;
  /** How early it turns dark in bad weather, 0 to 1. */
  heavy: number;
  /** Wind at its place, and how much of it wind rivers leave. */
  wx: number;
  wz: number;
  whole: number;
  /** Just put somewhere else, so its wind is unknown. */
  moved: boolean;
}

/** Clouds, each drifting with the wind at its own height and trailing a tail, their shadows on the land, and rain or snow around the camera. */
export class WeatherView {
  private readonly cloudMaterial = Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }), { defines: { NO_CLOUD_SHADOW: '' } });
  private readonly shapes: Puffs[] = [];
  private readonly shadows = new CloudShadows();
  private readonly along = { x: 1, z: 0 };
  private readonly fair = new THREE.Color(CLOUD_COLORS.fair);
  private readonly storm = new THREE.Color(CLOUD_COLORS.storm);
  private readonly color = new THREE.Color();
  readonly clouds: Cloud[] = [];
  private readonly place = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly seeds = Float32Array.from({ length: DROPS * 3 }, Math.random);
  private readonly pos = new Float32Array(DROPS * 6);
  private readonly drops: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private reach = MOST;
  private frames = 0;
  private readonly fallen = { x: 0, z: 0, rain: 0, snow: 0 };
  private readonly w = { x: 0, y: 0, z: 0 };
  /** Share of flakes among the drops. It changes over a few seconds; NaN = nothing falls. */
  private snow = NaN;
  private readonly white = new THREE.Color('#ffffff');

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    const outlines: Ball[][] = [];
    for (let k = 0; k < SHAPES; k++) {
      const n = 4 + Math.floor(random() * 2); // the thick end leads
      const balls = Array.from({ length: n }, (_, j) => ({
        r: between(5.5, 8) * mix(0.35, 1, Math.min(1, j / (n - 2))), at: [(j - n / 2) * 5, between(-0.6, 1.2), between(-3.2, 3.2)] as Triple,
      }));
      outlines.push(balls.map(({ r, at }) => ({ r, along: at[0], across: at[2] })));
      const shape = (detail: number) => merge(balls.map(({ r, at }, j) =>
        part(new THREE.IcosahedronGeometry(r, detail), '#ffffff', { at, scale: [1, 0.6, 0.9], jitter: 0.5, id: j, vary: 0.05 })));
      this.shapes.push(new Puffs(scene, this.cloudMaterial, shape(1), shape(0), Math.ceil(CLOUDS / SHAPES)));
    }
    for (let i = 0; i < CLOUDS; i++) {
      const at = (i + 0.5) / CLOUDS;
      this.clouds.push({ puffs: this.shapes[i % SHAPES], balls: outlines[i % SHAPES], x: sim.balloon.x + between(-MOST, MOST), z: sim.balloon.z + between(-MOST, MOST), y: between(190, 330), size: between(1.5, 4.2), shown: at < sim.weather.cover ? 1 : 0, drawn: 0, at, heavy: random(), wx: 0, wz: 0, whole: 1, moved: true });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d5e6ef', transparent: true, opacity: 0.5, fog: false }));
    this.drops.frustumCulled = false;
    scene.add(this.drops);
  }

  update(f: Frame, eye: THREE.Vector3, camera: THREE.Camera, sky: Sky): void {
    const { sim, w, place, fair, storm, color, shadows, along } = this, { cover, dark } = sim.weather;
    this.cloudMaterial.opacity = mix(airOpacity(f.daylight), 0.62, smooth(0.2, 0.8, dark)); // heavy clouds let less light through
    this.cloudMaterial.emissive.copy(sky.tone.horizon).multiplyScalar(LIT_THROUGH.cloud * (1 - dark * 0.7));
    for (const p of this.shapes) p.start();
    this.frames++;
    const shade = shadows.start(f, sky.lightDir);
    const R = f.reach, share = (R / MOST) ** 2;
    if (R !== this.reach) {
      this.reach = R;
      for (const c of this.clouds) {
        c.drawn = 0;
        c.x = f.x + between(-R, R);
        c.z = f.z + between(-R, R);
        c.moved = true;
      }
    }
    for (let i = 0; i < CLOUDS; i++) {
      if (Math.floor(i * share) === Math.floor((i + 1) * share)) continue; // evenly among those of light and of full cover
      const c = this.clouds[i];
      c.drawn = 0;
      c.shown += ((c.at < cover ? 1 : 0) - c.shown) * Math.min(1, f.gameDt * 0.4);
      if (c.at >= cover && c.shown < 0.01) {
        c.moved = true; // a hidden cloud needs no wind until it shows again
        continue;
      }
      if (c.moved || (this.frames + i) % FRESH === 0) {
        sim.windAt(c.x, c.z, c.y, w, false);
        c.wx = w.x;
        c.wz = w.z;
        c.whole = 1 - smooth(0, 0.4, sim.rivers.at(c.x, c.z, c.y));
        c.moved = false;
      }
      c.x += c.wx * f.gameDt;
      c.z += c.wz * f.gameDt;
      // clouds that leave the square come back on the other side, at a new spot so they never bunch up
      for (const [a, b] of AXES) if (Math.abs(c[a] - f[a]) > R) {
        c[a] = f[a] + mod(c[a] - f[a] + R, 2 * R) - R;
        c[b] = f[b] + between(-R, R);
        c.moved = true;
      }
      const rx = c.x - f.x, rz = c.z - f.z;
      // wind rivers tear clouds apart, so the way along them stays clear
      const s = c.size * c.shown * c.whole * fade(Math.hypot(rx, rz), R, 0.82);
      if (s < 0.05) continue;
      c.drawn = s;
      place.makeRotationY(-Math.atan2(c.wz, c.wx)).scale(this.size.setScalar(s)).setPosition(f.x + rx - f.origin.x, c.y, f.z + rz - f.origin.z);
      if (shade) {
        const v = Math.hypot(c.wx, c.wz) || 1;
        along.x = c.wx / v;
        along.z = c.wz / v;
        shadows.add(c.x, c.y, c.z, s, along, c.balls);
      }
      c.puffs.add(place, color.lerpColors(fair, storm, smooth(0.5 * c.heavy, 0.5 * c.heavy + 0.45, dark)), Math.hypot(rx, rz) > SIMPLE);
    }
    for (const p of this.shapes) p.finish();
    if (shade) shadows.finish();
    this.fall(f, eye, camera, sky);
  }

  /** The share of light from far away that clouds leave on its way to the eye. */
  lightThrough(eye: THREE.Vector3, way: THREE.Vector3): number {
    let left = 1;
    for (const { x, y, z, drawn } of this.clouds) if (drawn) left *= mix(1 - this.cloudMaterial.opacity, 1, smooth(0.6, 1, passes(eye, way, x, y, z, 11 * drawn, 4.5 * drawn))); // they are longer than wide, which this leaves out
    return left ** 2; // light passes the front and the back of a cloud
  }

  private fall(f: Frame, eye: THREE.Vector3, camera: THREE.Camera, sky: Sky): void {
    const { sim, w, drops, pos, seeds, fallen } = this, { wet } = sim.weather;
    drops.visible = wet > 0.04;
    if (!drops.visible) {
      this.snow = NaN;
      return;
    }
    if (Number.isNaN(this.snow)) this.snow = sim.snow;
    const snow = this.snow += (sim.snow - this.snow) * (1 - Math.exp(-f.dt / 3)), n = Math.floor(DROPS * wet);
    sim.windAt(eye.x, eye.z, eye.y, w);
    fallen.x += w.x * f.gameDt;
    fallen.z += w.z * f.gameDt;
    fallen.rain += RAIN.speed * f.gameDt;
    fallen.snow += SNOW.speed * f.gameDt;
    for (let i = 0; i < n; i++) {
      const flake = (i * 0.618) % 1 < snow, { speed, length } = flake ? SNOW : RAIN, lean = (length * 0.8) / speed; // flakes and drops are spread evenly
      const x = mod(seeds[i * 3] * BOX_W + fallen.x - eye.x, BOX_W) - BOX_W / 2 + (flake ? Math.sin(f.t + i) * 0.5 : 0);
      const y = mod(seeds[i * 3 + 1] * BOX_H - (flake ? fallen.snow : fallen.rain) - eye.y, BOX_H) - BOX_H / 2;
      const z = mod(seeds[i * 3 + 2] * BOX_W + fallen.z - eye.z, BOX_W) - BOX_W / 2, o = i * 6;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pos[o + 3] = x - w.x * lean + (flake ? 0.1 : 0); pos[o + 4] = y + length; pos[o + 5] = z - w.z * lean;
    }
    drops.geometry.setDrawRange(0, n * 2);
    drops.geometry.attributes.position.needsUpdate = true;
    drops.position.copy(camera.position);
    drops.material.opacity = mix(0.42, 0.95, snow);
    drops.material.color.copy(sky.tone.horizon).lerp(this.white, mix(0.45, 0.8, snow));
  }
}
