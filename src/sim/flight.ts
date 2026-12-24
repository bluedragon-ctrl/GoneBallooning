import { CFG } from '../config';
import { clamp } from './math';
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
  landed: boolean;
  /** Where the burner lever stands, 0 to 1. It stays where it is set. */
  lever: number;
  /** What the burner gives right now, 0 to 1. */
  power: number;
  venting: boolean;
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
  x, y, z, vx: 0, vy: 0, vz: 0, heat: CFG.flight.startHeat, distance: 0, landed: false, lever: 0.5, power: 0, venting: false, hovering: true,
});

/** Heat that keeps the balloon level. Thinner air higher up needs a hotter balloon. */
export const neutralHeat = (y: number) => 0.5 + y * 0.0007;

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

/** The lever position that keeps the balloon level at height y, in air that rises this fast. */
export function levelLever(y: number, rise = 0): number {
  const p = clamp(powerFor(levelHeat(y, rise)), 0, 1);
  return 0.5 + (p < MIDDLE ? -unspread(1 - p / MIDDLE) : unspread((p - MIDDLE) / (1 - MIDDLE))) / 2;
}

const REST = 0.1; // the basket stands this far above the ground

export function stepFlight(b: Balloon, input: FlightInput, wind: Air, surface: (x: number, z: number) => number, dt: number): void {
  const F = CFG.flight;
  if (input.burn || input.vent || input.lever) b.hovering = false;
  b.lever = clamp(b.lever + input.lever * F.leverSpeed * dt, 0, 1);
  b.power = input.burn ? 1 : leverPower(b.lever);
  b.venting = input.vent;
  b.heat = clamp(
    b.heat + (b.power * F.heatUp - (input.vent ? F.ventOut : 0) - (b.heat - F.minHeat) * F.cool) * dt,
    F.minHeat, F.maxHeat,
  );
  if (b.hovering) b.heat += (levelHeat(b.y, wind.y) - b.heat) * Math.min(1, dt);
  b.vy += ((b.heat - neutralHeat(b.y)) * F.lift - (b.vy - wind.y) * F.climbDrag) * dt;

  b.landed = b.y <= surface(b.x, b.z) + REST + 0.15 && b.vy <= 0.3;
  if (b.landed) {
    const f = Math.exp(-dt * F.groundFriction);
    b.vx *= f;
    b.vz *= f;
  } else {
    const k = 1 - Math.exp(-dt * F.windGrip);
    b.vx += (wind.x - b.vx) * k;
    b.vz += (wind.z - b.vz) * k;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.distance += Math.hypot(b.vx, b.vz) * dt;

  const rest = surface(b.x, b.z) + REST;
  if (b.y < rest) {
    b.y = rest;
    b.vy = b.vy < -2 ? -b.vy * 0.2 : Math.max(0, b.vy);
  }
  if (b.y > F.ceiling) {
    b.y = F.ceiling;
    b.vy = Math.min(0, b.vy);
  }
}
