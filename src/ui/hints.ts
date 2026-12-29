import { isWet } from '../sim/effects';
import { burnerStrength } from '../sim/flight';
import type { Simulation } from '../sim/simulation';
import { layerAt } from '../sim/wind';
import type { Messages } from './messages';
import type { SaveStore } from './saves';
import type { TouchLayout } from './touch';

/** Remembered in the browser, so that a new world does not teach the same again. */
const TOLD = 'hintsTold', THIN_TOLD = 'thinAirTold', WET_TOLD = 'wetBalloonTold';

interface Hint {
  text: string;
  /** With touch controls. */
  touch: string;
  /** Shown at least this long, seconds, and then until done, but never longer than most. */
  least: number;
  most: number;
  done(): boolean;
}

/** Teaches the first flight, one short hint at a time. Call every frame with the seconds since the last one. */
export function firstFlightHints({ balloon }: Simulation, messages: Pick<Messages, 'keep' | 'dismiss' | 'flashing'>, store: Pick<SaveStore, 'setting' | 'keepSetting'>, layout: Pick<TouchLayout, 'on'>): (dt: number) => void {
  if (store.setting(TOLD) === 'on') return () => {};
  const { lever } = balloon;
  let { y } = balloon, used = false, shown = 0, current = -1;
  const hints: Hint[] = [
    { text: 'Hold W to turn the burner up, S to turn it down, or drag the slider. The blue mark keeps you level.', touch: 'Slide the burner up or down. The blue mark keeps you level.', least: 5, most: Infinity, done: () => used },
    { text: 'You steer by height: every height has its own wind. Climb or sink until it blows your way.', touch: 'You steer by height: every height has its own wind. The wind button shows them all.', least: 10, most: 60, done: () => Math.abs(layerAt(balloon.y) - layerAt(y)) > 1 },
    { text: 'To land, sink slowly to a clear spot. Shift lets out heat, E drops the anchor. More hints are in the settings.', touch: 'To land, sink slowly to a clear spot. The arrow down lets out heat. More hints are in the settings.', least: 14, most: 14, done: () => true },
  ];
  return (dt) => {
    if (current >= hints.length) return;
    used ||= balloon.power === 1 || balloon.venting || Math.abs(balloon.lever - lever) > 0.02;
    if (messages.flashing) return; // nobody can read the hint now
    shown += dt;
    const hint = hints[current];
    if (hint && (shown < hint.least || (!hint.done() && shown < hint.most))) return;
    current++;
    shown = 0;
    y = balloon.y;
    if (current < hints.length) return messages.keep(layout.on ? hints[current].touch : hints[current].text);
    messages.dismiss();
    store.keepSetting(TOLD, 'on');
  };
}

/** Explains, the first time the burner gets clearly weaker, why the balloon climbs less high up. Call every frame. */
export function thinAirHint({ balloon }: Simulation, messages: Pick<Messages, 'flash' | 'flashing'>, store: Pick<SaveStore, 'setting' | 'keepSetting'>): () => void {
  let told = store.setting(THIN_TOLD) === 'on';
  return () => {
    if (told || messages.flashing || burnerStrength(balloon.y) > 0.9) return;
    told = true;
    messages.flash('The air is cold and thin up here. The higher you climb, the weaker the burner.', 8);
    store.keepSetting(THIN_TOLD, 'on');
  };
}

/** Explains, the first time rain or snow on the balloon is felt, why it sinks. Call every frame. */
export function wetHint({ balloon }: Simulation, messages: Pick<Messages, 'flash' | 'flashing'>, store: Pick<SaveStore, 'setting' | 'keepSetting'>): () => void {
  let told = store.setting(WET_TOLD) === 'on';
  return () => {
    if (told || messages.flashing || !isWet(balloon)) return;
    told = true;
    messages.flash('Rain and snow make the balloon wet. It needs more heat until it is dry again.', 8);
    store.keepSetting(WET_TOLD, 'on');
  };
}
