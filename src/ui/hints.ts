import { FLYING_HINTS, HINTS, type Hint } from '../data/hints';
import type { CameraRig } from '../render/cameraRig';
import type { Simulation } from '../sim/simulation';
import type { Messages } from './messages';
import type { SaveStore } from './saves';
import type { TouchLayout } from './touch';

/** The ids of the hints already told, so that a new world does not tell the same again. */
const SEEN = 'hintsSeen';
/** What earlier versions remembered, and which hints that stands for. */
const BEFORE: Record<string, readonly string[]> = { hintsTold: ['burner', 'height', 'land'], thinAirTold: ['thinAir'], wetBalloonTold: ['wet'], cameraTold: ['camera'] };

/** Shows the hints of src/data/hints.ts, each for its time. Call every frame with the seconds since the last one. */
export function hintTeller({ balloon }: Simulation, rig: Pick<CameraRig, 'view'>, messages: Pick<Messages, 'keep' | 'flashing'>, store: Pick<SaveStore, 'setting' | 'keepSetting'>, layout: Pick<TouchLayout, 'on'>): (dt: number) => void {
  const seen = new Set(store.setting(SEEN)?.split(' '));
  for (const [key, ids] of Object.entries(BEFORE)) {
    if (store.setting(key) === 'on') for (const id of ids) seen.add(id);
  }
  const told = new Set(seen), shownFor = new Map<Hint, number>();
  let showing: Hint | undefined, text = '';
  return (dt) => {
    if (messages.flashing) return; // nobody can read a hint now
    if (showing) {
      const seconds = shownFor.get(showing)! + dt;
      shownFor.set(showing, seconds);
      if (seconds >= showing.seconds) {
        told.add(showing.id);
        if (!showing.everyVisit) store.keepSetting(SEEN, [...seen.add(showing.id)].join(' '));
      }
    }
    const now = { balloon, view: rig.view };
    const due = HINTS.filter((h) => !told.has(h.id) && (shownFor.has(h) || h.when(now)));
    showing = due.find((h) => h.urgent) ?? due[0];
    if (showing && !shownFor.has(showing)) shownFor.set(showing, 0);
    const next = showing ? (layout.on && showing.touch) || showing.text : '';
    if (next !== text) messages.keep(text = next);
  };
}

/** Lines of a list. Where touch controls have their own wording, both are there and the page shows the one that fits. */
function lines(hints: readonly (readonly [text: string, touch?: string])[]): HTMLLIElement[] {
  return hints.map(([text, touch]) => {
    const line = document.createElement('li');
    if (!touch) line.textContent = text;
    else line.append(...([['keys-only', text], ['touch-only', touch]] as const).map(([className, textContent]) => Object.assign(document.createElement('span'), { className, textContent })));
    return line;
  });
}

export const flyingHintLines = () => lines(FLYING_HINTS.map((hint) => (typeof hint === 'string' ? [hint] : hint)));
/** Every hint there is. */
export const allHintLines = () => [...lines(HINTS.map((h) => [h.text, h.touch])), ...flyingHintLines()];
