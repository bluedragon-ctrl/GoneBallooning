import { CFG } from '../config';
import type { AirBird } from '../sim/airBirds';
import type { Animal } from '../sim/animals';
import { daylightAt } from '../sim/daylight';
import { clamp, mix, mod, TAU } from '../sim/math';
import type { Hold } from '../sim/nightSky';
import { toFirst, toLand, type Point } from '../sim/sight';
import type { Simulation } from '../sim/simulation';
import type { Frame, GlassSight } from './frame';

const G = CFG.glass;
/** The field of view of the camera, degrees from the top of the picture to its bottom, and half of it as a slope. */
export const FIELD = 50;
export const HALF = Math.tan((FIELD * Math.PI) / 360);
/** Highest and lowest pitch of every view, radians; down is above 0. Up to almost straight above, for the night sky. */
export const PITCH = [-1.5, 1.35] as const;

/** The field of view that shows things so many times larger. */
export const fieldAt = (zoom: number) => (Math.atan(HALF / zoom) * 360) / Math.PI;

/** Where the head is in the basket, metres above its floor. */
export const HEAD_HEIGHT = 1.95;
/** The glass is held out over the rim, so that ropes and basket are not in the way. */
export const LEAN = 1.1;
/** The picture of the camera is so many times wider than that of the glass. */
const WIDER = (CFG.camera.frame.tall * CFG.camera.width) / CFG.camera.height;
/** Aimed at the sky, the land below is made finer around this many metres away. */
const SKY = 800;

/**
 * The looking glass: magnifies what is seen from the basket. When the player lets go, it stays on that
 * place while the balloon drifts, or follows an animal near the middle, or at night the moon, a planet, a comet or the stars. It never
 * moves them to the middle by itself (decided by the user). The camera is aimed in the same way. In world coordinates; reads the simulation only.
 */
export class Glass {
  /** Used by the camera, which zooms out farther and has a wider picture. */
  photo = false;
  /** What the player chose; the picture follows softly. */
  zoom: number = G.zoom.start;
  yaw = 0;
  pitch = 0;
  readonly eye: Point = { x: 0, y: 0, z: 0 };
  /** The way it looks, 1 long. */
  readonly dir: Point = { x: 0, y: 0, z: -1 };
  /** What the picture shows now: how many times larger. */
  shown: number = G.zoom.start;
  /** The animal it follows. */
  animal: Animal | AirBird | null = null;
  /** The place it is held on; null while it is aimed at the sky. */
  held: Point | null = null;
  /** What it stays on in the night sky, and how far beside it the glass is aimed. */
  private star: Hold | null = null;
  private besideYaw = 0;
  private besidePitch = 0;
  /** From the animal to the place in the middle of the picture; in the sky only used for a moment. */
  private readonly off: Point = { x: 0, y: 0, z: 0 };
  private turnYaw = 0;
  private turnPitch = 0;
  private check = 0;
  private fresh = true;
  private follows = true;

  constructor(private readonly sim: Simulation) {}

  /** Looks this way and takes hold of what is there. */
  aim(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.fresh = true;
  }

  /** Whether it stays on what it is aimed at. If not, it keeps its direction. Only the debug panel turns this off. */
  follow(on: boolean): void {
    this.follows = on;
    this.fresh = true;
  }

  /** Slower the more it magnifies. */
  turn(yaw: number, pitch: number): void {
    this.turnYaw += yaw / this.shown;
    this.turnPitch += pitch / this.shown;
  }

  zoomBy(factor: number): void {
    const { least, most } = (this.photo ? CFG.camera : G).zoom;
    this.zoom = clamp(this.zoom * factor, least, most);
  }

  update(f: Frame): void {
    this.shown = this.fresh ? this.zoom : mix(this.shown, this.zoom, 1 - Math.exp(-f.dt * 10));
    this.stand(f);
    const turned = this.turnYaw !== 0 || this.turnPitch !== 0;
    let search = this.fresh || turned;
    if (!this.fresh) search = (this.follows ? this.keep(f) : this.due(f.dt)) || search;
    this.yaw += this.turnYaw;
    this.pitch = clamp(this.pitch + this.turnPitch, PITCH[0], PITCH[1]);
    this.turnYaw = this.turnPitch = 0;
    this.stand(f);
    if (search) this.find(f);
    this.fresh = false;
  }

  /** For everything that is drawn finer in the glass. */
  get sight(): GlassSight {
    const { eye, dir, held, shown } = this, at = held ?? { x: eye.x + dir.x * SKY, z: eye.z + dir.z * SKY };
    return { closer: shown, x: at.x, z: at.z, half: ((this.photo ? WIDER : 1) * HALF) / shown / Math.max(0.3, Math.hypot(dir.x, dir.z)) };
  }

  /** Where the eye is while the glass is held at this yaw, and the way it looks. */
  private stand(f: Frame): void {
    const { eye, dir } = this, c = Math.cos(this.pitch), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    Object.assign(eye, { x: f.x - sx * LEAN, y: f.y + HEAD_HEIGHT, z: f.z - sz * LEAN });
    Object.assign(dir, { x: -sx * c, y: -Math.sin(this.pitch), z: -sz * c });
  }

  /** True four times a second. */
  private due(dt: number): boolean {
    if ((this.check -= dt) > 0) return false;
    this.check = 0.25;
    return true;
  }

  /** Turns to the place or animal it is held on. True if it slipped off, and something else has to be found. */
  private keep(f: Frame): boolean {
    const { held, off, eye: from, sim } = this;
    if (!held) return this.followStar(f);
    if (this.animal && !this.here(this.animal)) this.animal = null; // gone, so the glass stays where it was
    if (this.animal) {
      const a = this.middle(this.animal, f);
      Object.assign(held, { x: a.x + off.x, y: a.y + off.y, z: a.z + off.z });
    }
    const x = held.x - from.x, y = held.y - from.y, z = held.z - from.z, d = Math.hypot(x, y, z), pitch = Math.asin(clamp(-y / d, -1, 1));
    if (pitch > PITCH[1] || pitch < PITCH[0]) return true; // it passes below the basket
    this.yaw = Math.atan2(-x, -z);
    this.pitch = pitch;
    if (!this.due(f.dt)) return false;
    const land = toLand(sim, from, { x: x / d, y: y / d, z: z / d }, d);
    return land !== null && land < d - Math.max(8, d * 0.06); // a hill came between
  }

  /** Turns with the night sky. True once what it was held on has set, or land is in the way, or the day has come. */
  private followStar(f: Frame): boolean {
    if (!this.star) return false;
    const { time, hour } = this.sim;
    if (this.star.there?.(time) === false) {
      this.star = null;
      return true;
    }
    const { yaw, pitch, y } = this.aimAt(this.star);
    if (y < 0 || daylightAt(hour) > 0.5 || (this.due(f.dt) && toLand(this.sim, this.eye, this.dir, f.reach) !== null)) {
      this.star = null;
      return true;
    }
    this.yaw = yaw + this.besideYaw;
    this.pitch = pitch + this.besidePitch;
    return false;
  }

  private aimAt(star: Hold): { yaw: number; pitch: number; y: number } {
    const { x, y, z } = star.way(this.sim.time, this.off);
    return { yaw: Math.atan2(-x, -z), pitch: -Math.asin(clamp(y, -1, 1)), y };
  }

  /** Takes hold of the animal closest to the middle of the picture, or of the first thing there. */
  private find(f: Frame): void {
    const { eye: from, dir, sim } = this, first = toFirst(sim, from, dir, f.reach);
    let along = first, best = 1;
    this.animal = null;
    for (const h of sim.wildlife.herds) for (const a of h.all) {
      if (a.up <= -1) continue;
      const m = this.middle(a, f), x = m.x - from.x, y = m.y - from.y, z = m.z - from.z, d = x * dir.x + y * dir.y + z * dir.z;
      if (d < 3 || d > (first ?? f.reach) + 15) continue;
      const wide = (G.takes * HALF * d) / this.zoom + 0.4 * (a.species.top ?? 1), off = Math.hypot(x - dir.x * d, y - dir.y * d, z - dir.z * d) / wide;
      if (off >= best) continue;
      best = off;
      along = d;
      this.animal = a;
    }
    for (const { birds } of sim.airBirds.groups) for (const a of birds) {
      const m = this.middle(a, f), x = m.x - from.x, y = m.y - from.y, z = m.z - from.z, d = x * dir.x + y * dir.y + z * dir.z;
      if (a.size < 0.4 || d < 3 || d > (first ?? f.reach) + 15) continue;
      const off = Math.hypot(x - dir.x * d, y - dir.y * d, z - dir.z * d) / ((G.takes * HALF * d) / this.zoom + a.size);
      if (off >= best) continue;
      best = off;
      along = d;
      this.animal = a;
    }
    this.held = along === null || along < 1 ? null : { x: from.x + dir.x * along, y: from.y + dir.y * along, z: from.z + dir.z * along };
    this.star = this.held ? null : sim.nightSky.hold(dir, sim.time, (G.takes * HALF) / this.zoom);
    if (this.star) {
      const { yaw, pitch } = this.aimAt(this.star);
      this.besideYaw = mod(this.yaw - yaw + Math.PI, TAU) - Math.PI;
      this.besidePitch = this.pitch - pitch;
    }
    if (!this.animal || !this.held) return;
    const m = this.middle(this.animal, f);
    Object.assign(this.off, { x: this.held.x - m.x, y: this.held.y - m.y, z: this.held.z - m.z });
  }

  /** Also while it is in its burrow or under water: the glass waits for it. */
  private here(a: Animal | AirBird): boolean {
    if (!('species' in a)) return a.size > 0.1 && this.sim.airBirds.groups.some((g) => g.birds.includes(a));
    for (const h of this.sim.wildlife.herds) if (h.all.includes(a)) return true;
    return false;
  }

  /** The middle of its body, as drawn. */
  private middle(a: Animal | AirBird, { alpha }: Frame): Point {
    if (!('species' in a)) return { x: mix(a.px, a.x, alpha), y: mix(a.py, a.y, alpha), z: mix(a.pz, a.z, alpha) };
    const { species: s, size, px, x, pz, z, pup, up } = a;
    const { land } = this.sim, at = { x: mix(px, x, alpha), y: 0, z: mix(pz, z, alpha) }, floor = s.swims || s.deep ? land.surface(at.x, at.z) : land.ground(at.x, at.z);
    at.y = floor + Math.max(0, mix(pup, up, alpha)) + (s.deep ? 0 : (s.top ?? 1.8 * size) / 2);
    return at;
  }
}
