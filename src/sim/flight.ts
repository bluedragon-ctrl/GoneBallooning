import { CFG } from '../config';
import { clamp } from './math';
import type { Vec2 } from './wind';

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
  burning: boolean;
  venting: boolean;
  /** Holds its height until the player first burns or vents. */
  hovering: boolean;
}

/** Everything the player can do to the balloon. There is no steering, by design. */
export interface FlightInput {
  burn: boolean;
  vent: boolean;
}

export const newBalloon = (x: number, y: number, z: number): Balloon => ({
  x, y, z, vx: 0, vy: 0, vz: 0, heat: CFG.flight.startHeat, distance: 0, landed: false, burning: false, venting: false, hovering: true,
});

/** Heat that keeps the balloon level. Thinner air higher up needs a hotter balloon. */
export const neutralHeat = (y: number) => 0.5 + y * 0.0007;

const REST = 0.1; // the basket stands this far above the ground

export function stepFlight(b: Balloon, input: FlightInput, wind: Vec2, surface: (x: number, z: number) => number, dt: number): void {
  const F = CFG.flight;
  if (input.burn || input.vent) b.hovering = false;
  b.burning = input.burn;
  b.venting = input.vent;
  b.heat = clamp(
    b.heat + ((input.burn ? F.heatUp : 0) - (input.vent ? F.ventOut : 0) - (b.heat - F.minHeat) * F.cool) * dt,
    F.minHeat, F.maxHeat,
  );
  if (b.hovering) b.heat += (neutralHeat(b.y) - b.heat) * Math.min(1, dt);
  b.vy += ((b.heat - neutralHeat(b.y)) * F.lift - b.vy * F.climbDrag) * dt;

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
