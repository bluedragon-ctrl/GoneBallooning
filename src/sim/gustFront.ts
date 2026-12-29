import { CFG } from '../config';
import { smooth, TAU } from './math';
import type { CellRandom } from './random';
import type { Air } from './relief';

/**
 * A band of strong wind that crosses the land shortly before a storm, as a warning. Weather has no place on the map, so the band is laid
 * out around the balloon when the time comes: it is on its way from one side and arrives at a set time. From then on it runs over
 * the land in a straight line and no longer cares where the balloon goes. It is never saved: a journey loaded in
 * the middle of it lays it out again, for the same time.
 */
export class GustFront {
  /** Where the band blows to. */
  private dx = 0;
  private dz = 0;
  /** Which storm it announces, by when that begins, and where its front edge is, metres along the way it blows. NaN and unused while there is none. */
  private storm = NaN;
  private edge = 0;
  private last = NaN;
  private strength = 0;

  constructor(private readonly random: CellRandom) {}

  /** Whether a band crosses the land now. */
  get on(): boolean {
    return this.strength > 0;
  }

  /** The compass angle that the band of a storm blows to. storm = when it begins. */
  angleOf(storm: number): number {
    return this.random.cell(Math.round(storm), 0) * TAU;
  }

  /** Moves it on. storm = when the next storm begins, or undefined if the next weather is none. */
  update(time: number, storm: number | undefined, b: { x: number; z: number; vx: number; vz: number }): void {
    const { before, seen, speed, fades } = CFG.gustFront, left = storm === undefined ? Infinity : storm - time;
    if (storm === undefined || left > before + seen || left <= 0) {
      this.storm = NaN;
      this.strength = 0;
      return;
    }
    // laid out at the beginning, and again after a jump in time
    if (storm !== this.storm || !(Math.abs(time - this.last) < 1)) {
      const a = this.angleOf(storm);
      this.dx = Math.cos(a);
      this.dz = Math.sin(a);
      this.storm = storm;
      this.edge = b.x * this.dx + b.z * this.dz + (speed - b.vx * this.dx - b.vz * this.dz) * (before - left);
    } else this.edge += speed * (time - this.last);
    this.last = time;
    this.strength = smooth(0, fades, left);
  }

  /** The balloon has jumped to another place: lay it out again there. */
  forget(): void {
    this.storm = NaN;
    this.strength = 0;
  }

  /** For the shaders: where it blows to, and how far along that way its front edge is from a place. */
  from(x: number, z: number): [dx: number, dz: number, edge: number, strength: number] {
    return [this.dx, this.dz, this.edge - x * this.dx - z * this.dz, this.strength];
  }

  /** How far the band takes the place of the wind so many metres above the ground, 0 to 1. */
  share(x: number, z: number, above: number): number {
    const { long, reaches } = CFG.gustFront;
    if (!this.strength || above >= reaches[1]) return 0;
    const behind = this.edge - x * this.dx - z * this.dz;
    if (behind <= 0 || behind >= long[2]) return 0;
    return this.strength * smooth(0, long[0], behind) * (1 - smooth(long[1], long[2], behind)) * (1 - smooth(reaches[0], reaches[1], above));
  }

  /** Lets it take the place of the level wind. Rising and sinking air stays. */
  add(wind: Air, x: number, z: number, above: number): Air {
    const k = this.share(x, z, above), { wind: v } = CFG.gustFront;
    if (!k) return wind;
    wind.x += (v * this.dx - wind.x) * k;
    wind.z += (v * this.dz - wind.z) * k;
    return wind;
  }
}
