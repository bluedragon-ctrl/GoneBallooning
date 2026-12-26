import { CFG } from '../config';
import { nightAt } from './aurora';
import { smooth } from './math';
import type { Peak } from './peaks';
import type { CellRandom } from './random';
import { DAY_SECONDS } from './time';

/** What the air of the mountains shows, and when. Only sights: none of it moves the balloon. */
export class MountainAir {
  constructor(private readonly random: CellRandom) {}

  /** 1 in nights whose mist fills the valleys, 0 in others. It changes at noon, when there is no mist. */
  sea(time: number): number {
    return this.random.cell(nightAt(time), 0) < CFG.mountainAir.sea.odds ? 1 : 0;
  }

  /** How much of a cloud cap a top wears, 0 to 1. speed = of the wind there. */
  cap(peak: Peak, time: number, speed: number, cover: number, dark: number): number {
    const { least, odds, hours, wind, cover: moist } = CFG.mountainAir.caps;
    if (peak.h < least || this.random.cell(Math.floor((time / DAY_SECONDS) * (24 / hours)), Math.floor(peak.luck * 1e6), 1) >= odds) return 0;
    return smooth(wind[0], wind[1], speed) * smooth(moist[0], moist[1], cover) * (1 - smooth(0.3, 0.6, dark));
  }
}

/** How much snow the wind blows off a top, 0 to 1. */
export function plumeOf(peak: Peak, speed: number): number {
  const { white, wind } = CFG.mountainAir.plumes;
  return smooth(white, white + 15, peak.white) * smooth(wind[0], wind[1], speed);
}

/** Strength of the light on high tops around sunrise and sunset, 0 to 1. Clouds take it away. */
export function peakGlow(hour: number, dark: number): number {
  const { morning, evening } = CFG.mountainAir.glow, [from, full, fading, over] = hour < 12 ? morning : evening;
  return smooth(from, full, hour) * (1 - smooth(fading, over, hour)) * Math.max(0, 1 - 1.8 * dark);
}
