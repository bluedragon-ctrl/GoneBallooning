import { CFG } from '../config';
import { DAMAGE } from '../data/balloon';
import { hitCost, hurt, scratch } from './damage';
import { clamp } from './math';
import type { Obstacles } from './obstacles';
import type { Air } from './relief';

export interface Balloon {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Envelope heat, 0.2 (cold) to 0.96. */
  heat: number;
  /** Metres travelled over the ground. */
  distance: number;
  /** The basket touches the ground (or a rock), maybe still skidding. */
  landed: boolean;
  /** The basket floats on water. This never counts as landed. */
  floating: boolean;
  /** Holds the landed balloon in any wind, and holds it down. */
  anchored: boolean;
  /** Drag of the branches around the balloon, per second. */
  branches: number;
  /** Speed of the last hit against ground, trunk or rock, m/s. Fades within a moment. */
  jolt: number;
  /** What knocks have left of the balloon, 100 to 0. Only a look, without effect on the flight. */
  points: number;
  /** How ground, water, branches and trunks change the speed right now, m/s per second. */
  pullX: number;
  pullZ: number;
  /** Where the burner lever stands, 0 to 1. It stays where it is set. */
  lever: number;
  /** How far the burner is open right now, 0 to 1. Thin air makes less heat of it. */
  power: number;
  venting: boolean;
  /** Share of the burner's strength that rain or snow on the balloon takes right now. */
  load: number;
  /** Holds its height until the player first touches the burner or the vent. */
  hovering: boolean;
}

/** Everything the player can do to the balloon. There is no steering, by design. */
export interface FlightInput {
  /** Full burner, whatever the lever says. */
  burn: boolean;
  vent: boolean;
  /** Moves the lever: 1 up, -1 down, 0 leaves it. */
  lever: number;
}

export const newBalloon = (x: number, y: number, z: number): Balloon => ({
  x, y, z, vx: 0, vy: 0, vz: 0, heat: CFG.flight.startHeat, distance: 0, landed: false, floating: false, anchored: false, branches: 0, jolt: 0, points: DAMAGE.points, pullX: 0, pullZ: 0,
  lever: 0.5, power: 0, venting: false, load: 0, hovering: true,
});

/** Heat that keeps the balloon level. Thinner air higher up needs a hotter balloon. */
export const neutralHeat = (y: number) => 0.5 + y * 0.0007;

/** Share of the burner's strength left at this height, where the air gets cold and thin, with this load of rain or snow. */
export function burnerStrength(y: number, load = 0): number {
  const { from, high, left } = CFG.flight.thinAir;
  return clamp(1 - ((1 - left) * (y - from)) / (high - from), 0.1, 1) * (1 - load);
}

/** The lever moves finely around its middle and coarsely towards its ends. */
const FINE = 0.3;
const spread = (v: number) => v * (FINE + (1 - FINE) * v);
const unspread = (s: number) => (Math.sqrt(FINE * FINE + 4 * (1 - FINE) * s) - FINE) / (2 * (1 - FINE));

/** Burner power that keeps the envelope at this heat. */
const powerFor = (heat: number) => ((heat - CFG.flight.minHeat) * CFG.flight.cool) / CFG.flight.heatUp;
const MIDDLE = powerFor(neutralHeat(CFG.flight.leverHeight));

/** Burner power, 0 to 1, for a lever position. */
export function leverPower(lever: number): number {
  const v = lever * 2 - 1;
  return v < 0 ? MIDDLE * (1 - spread(-v)) : MIDDLE + (1 - MIDDLE) * spread(v);
}

/** Heat that keeps the balloon level in air that rises this fast. */
const levelHeat = (y: number, rise: number) => neutralHeat(y) - (rise * CFG.flight.climbDrag) / CFG.flight.lift;

/** The lever position that keeps the balloon level at height y, in air that rises this fast, with this load. Full where even that is too little. */
export function levelLever(y: number, rise = 0, load = 0): number {
  const p = clamp(powerFor(levelHeat(y, rise)) / burnerStrength(y, load), 0, 1);
  return 0.5 + (p < MIDDLE ? -unspread(1 - p / MIDDLE) : unspread((p - MIDDLE) / (1 - MIDDLE))) / 2;
}

/** A step this high within one simulation step is a wall: the basket bumps into it, and is not lifted onto it. */
const WALL = 1;

/** What the balloon can touch. */
export interface Ground {
  /** Height of the land. Below 0 it lies under water. */
  height(x: number, z: number): number;
  /** Height of the water, where there is any. 0 without this. */
  water?(x: number, z: number): number;
  /** Keeps the balloon out of cliffs. Returns how fast it hit one, m/s. */
  cliffs?(b: Balloon): number;
  obstacles?: Obstacles;
}

const REST = 0.1; // the basket stands this far above the ground
const AFLOAT = -0.05; // and floats this far above the water
const WADE = -0.2; // shallower water still counts as ground
/** Nothing that grows reaches higher than this above the land around it. */
const CLEAR = 48;

export function stepFlight(b: Balloon, input: FlightInput, wind: Air, ground: Ground, dt: number): void {
  const F = CFG.flight, L = CFG.landing;
  if (input.burn || input.vent || input.lever) b.hovering = false;
  b.lever = clamp(b.lever + input.lever * F.leverSpeed * dt, 0, 1);
  b.power = input.burn ? 1 : leverPower(b.lever);
  b.venting = input.vent;
  b.heat = clamp(
    b.heat + (b.power * F.heatUp * burnerStrength(b.y, b.load) - (input.vent ? F.ventOut : 0) - (b.heat - F.minHeat) * F.cool) * dt,
    F.minHeat, F.maxHeat,
  );
  if (b.hovering) b.heat += (levelHeat(b.y, wind.y) - b.heat) * Math.min(1, dt);
  b.vy += ((b.heat - neutralHeat(b.y)) * F.lift - (b.vy - wind.y) * F.climbDrag) * dt;

  const height = ground.height(b.x, b.z), water = ground.water?.(b.x, b.z) ?? 0, things = b.y < Math.max(water, height) + CLEAR || ground.obstacles?.tall(b) ? ground.obstacles : undefined;
  const touching = b.vy <= 0.3 && b.y <= floorAt(b, height, water, things) + 0.15 || b.anchored;
  b.floating = touching && !b.anchored && height < water + WADE && b.y < water + 1;
  b.landed = touching && !b.floating;

  if (!b.anchored) {
    const k = 1 - Math.exp(-dt * F.windGrip);
    b.vx += (wind.x - b.vx) * k;
    b.vz += (wind.z - b.vz) * k;
  }
  const { vx, vz } = b;
  b.branches = things ? things.branches(b) : 0;
  let drag = b.branches, grip = 0;
  if (b.floating) drag += L.waterDrag;
  if (b.landed) {
    drag += L.scrape;
    grip = b.anchored ? L.anchorGrip : L.friction * Math.max(0, (neutralHeat(b.y) - b.heat) * F.lift - wind.y * F.climbDrag);
  }
  const speed = Math.hypot(vx, vz);
  if (speed > 0) {
    const keep = Math.max(0, speed * Math.exp(-dt * drag) - grip * dt) / speed;
    b.vx *= keep;
    b.vz *= keep;
  }
  b.vy *= Math.exp(-dt * b.branches);
  if (b.anchored) b.vy = Math.min(0, b.vy);

  const { x, z } = b;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.jolt = b.jolt < 0.01 ? 0 : b.jolt * Math.exp(-dt * 4);
  const struck = (speed: number, most: number = DAMAGE.most) => {
    b.jolt = Math.max(b.jolt, speed);
    hurt(b, Math.min(most, hitCost(speed)));
  };
  if (things) {
    const hit = things.stop(b);
    struck(hit, things.trunk ? DAMAGE.trunk : undefined);
  }
  if (ground.cliffs) struck(ground.cliffs(b));
  if (ground.height(b.x, b.z) > Math.max(b.y, height) + WALL) {
    struck(Math.hypot(b.vx, b.vz));
    Object.assign(b, { x, z, vx: -0.2 * b.vx, vz: -0.2 * b.vz });
  }
  b.pullX = (b.vx - vx) / dt;
  b.pullZ = (b.vz - vz) / dt;
  const way = Math.hypot(b.vx, b.vz) * dt;
  b.distance += way;
  scratch(b, way);

  const land = ground.height(b.x, b.z), level = ground.water?.(b.x, b.z) ?? 0, floor = floorAt(b, land, level, things);
  if (b.y < floor) {
    const hit = -b.vy;
    b.y = floor;
    b.vy = Math.max(0, b.vy);
    if (hit > L.soft) {
      const water = land < level + WADE;
      b.jolt = Math.max(b.jolt, hit);
      hurt(b, hitCost(hit) * (water ? DAMAGE.water : 1));
      if (!b.anchored) b.vy = hit * (water ? L.waterBounce : L.bounce);
    }
  }
  if (b.y > F.ceiling) {
    b.y = F.ceiling;
    b.vy = Math.min(0, b.vy);
  }
}

/** Where the bottom of the basket comes to rest: ground, water, or the top of a rock or landmark. */
function floorAt(b: Balloon, height: number, water: number, things: Obstacles | undefined): number {
  return Math.max(height < water + WADE ? water + AFLOAT : Math.max(water, height) + REST, things ? things.rockUnder(b) : -Infinity);
}
