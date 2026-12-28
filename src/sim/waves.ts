import { CFG } from '../config';
import { cellKey, clamp, mix, smooth } from './math';
import type { Peak, Peaks } from './peaks';
import { Recent } from './recent';
import type { Vec2, Wind } from './wind';

/** A top that can make a wave, or only rough air behind it, and the free wind at its height the last time somebody asked. */
interface Top extends Vec2 { peak: Peak; speed: number; time: number; strength: number }

/** 1 in the middle, falling softly to 0 at 1 and at -1. */
const hump = (t: number) => (Math.abs(t) < 1 ? (1 - t * t) ** 2 : 0);

/**
 * Mountain waves: strong wind across a high top makes the air rise in a standing wave far above it, and sink more gently behind.
 * The wave stands still while the wind blows through it. It follows from the land and the free wind, so it needs no randomness of its own.
 */
export class Waves {
  private readonly cells = new Recent<number, readonly Top[]>(1000);

  constructor(private readonly peaks: Peaks, private readonly wind: Wind) {}

  /** How fast the air rises or sinks at a place because of waves, m/s. strength = the weather's wind factor. */
  rise(x: number, z: number, y: number, time: number, strength: number): number {
    const W = CFG.waves, [full, none] = W.ends;
    if (y <= W.least + W.above[0] || y >= none) return 0;
    let up = 0, down = 0;
    // over a chain of tops the strongest counts, so that many of them do not add up
    for (const t of this.around(x, z)) {
      const high = t.peak.h < W.least ? 0 : smooth(W.above[0], W.above[1], y - t.peak.h);
      if (!high) continue;
      const v = this.blow(t, time, strength), dx = x - t.peak.x, dz = z - t.peak.z;
      const along = (dx * t.x + dz * t.z) / v, much = high * smooth(W.wind[0], W.wind[1], v) * hump((dz * t.x - dx * t.z) / v / W.wide);
      up = Math.max(up, much * hump((along - W.lift.at) / W.lift.long));
      down = Math.max(down, much * hump((along - W.sink.at) / W.sink.long));
    }
    return (W.most * up - W.sink.most * down * (1 - clamp(2 * up, 0, 1))) * (1 - smooth(full, none, y));
  }

  /** How rough the air behind mountain tops is, below their waves, 0 to 1. */
  lee(x: number, z: number, y: number, time: number, strength: number): number {
    const W = CFG.waves, { least, low, wind, at, long, wide, high: [none, full, fading, over] } = CFG.roughAir.lee;
    if (y <= least + none) return 0;
    let much = 0;
    for (const t of this.around(x, z)) {
      const above = y - t.peak.h;
      if (above <= none || above >= over) continue;
      const v = this.blow(t, time, strength), dx = x - t.peak.x, dz = z - t.peak.z;
      much = Math.max(much, mix(low, 1, smooth(least, W.least, t.peak.h)) * smooth(none, full, above) * (1 - smooth(fading, over, above)) * smooth(wind[0], wind[1], v) * hump((dz * t.x - dx * t.z) / v / wide) * hump(((dx * t.x + dz * t.z) / v - at) / long));
    }
    return much;
  }

  /** The height from which waves over this place are at their full strength, or undefined where no high top is near. */
  from(x: number, z: number): number | undefined {
    const tops = this.around(x, z).filter((t) => t.peak.h >= CFG.waves.least);
    return tops.length ? Math.max(...tops.map((t) => t.peak.h)) + CFG.waves.above[1] : undefined;
  }

  /** Reads the wind at a top into it, once for each moment. Returns its speed. */
  private blow(t: Top, time: number, strength: number): number {
    if (t.time !== time || t.strength !== strength) {
      this.wind.at(t.peak.x, t.peak.z, t.peak.h, time, strength, t);
      t.speed = Math.hypot(t.x, t.z) || 1;
      t.time = time;
      t.strength = strength;
    }
    return t.speed;
  }

  /** All tops whose waves and rough air can reach the map cell of this place. */
  private around(x: number, z: number): readonly Top[] {
    const { cell } = CFG.peaks, i = Math.floor(x / cell), j = Math.floor(z / cell);
    return this.cells.of(cellKey(i, j), () => {
      const { wide, lift, sink } = CFG.waves, { least } = CFG.roughAir.lee, reach = Math.hypot(wide, Math.max(lift.long - lift.at, sink.at + sink.long)), n = Math.ceil(reach / cell), out: Top[] = [];
      for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) {
        const peak = this.peaks.in(a, b);
        if (!peak || peak.h < least) continue;
        const dx = peak.x - clamp(peak.x, i * cell, (i + 1) * cell), dz = peak.z - clamp(peak.z, j * cell, (j + 1) * cell);
        if (Math.hypot(dx, dz) < reach) out.push({ peak, x: 0, z: 0, speed: 1, time: NaN, strength: 0 });
      }
      return out;
    });
  }
}
