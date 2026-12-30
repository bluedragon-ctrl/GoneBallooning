import { CFG } from '../config';
import type { Shadows } from '../data/shadows';
import { clamp } from '../sim/math';
import { $ } from './dom';
import type { SaveStore } from './saves';

/** The player's choices. They hold in every world. */
export interface Settings {
  sound: boolean;
  /** Loudness on the slider, 0 to 1. */
  burner: number;
  wind: number;
  /** Calls of animals, frogs, and the bells of villages. */
  animals: number;
  windPanel: boolean;
  /** The same with touch controls, where it covers more of the view. */
  windTouch: boolean;
  debug: boolean;
  /** How far the land is drawn, metres. */
  view: number;
  shadows: Shadows;
  /** Flashes of lightning. They can harm some people. */
  lightning: boolean;
}

export type Changed = <K extends keyof Settings>(name: K, value: Settings[K]) => void;

export const defaults = (): Settings => ({ sound: true, burner: 1, wind: 1, animals: 1, windPanel: true, windTouch: false, debug: false, view: CFG.world.view, shadows: 'medium', lightning: true });

const LIMITS = { burner: [0, 1], wind: [0, 1], animals: [0, 1], view: [CFG.world.viewLeast, CFG.world.view] } as const;

/** What is missing or damaged in the browser's storage keeps its default. */
export function loadSettings(store: SaveStore, base = defaults()): Settings {
  const flag = (name: string, or: boolean) => {
    const v = store.setting(name);
    return v === 'on' || (v !== 'off' && or);
  };
  const number = (name: keyof typeof LIMITS) => {
    const text = store.setting(name), v = text ? Number(text) : NaN, [least, most] = LIMITS[name];
    return Number.isFinite(v) ? clamp(v, least, most) : base[name];
  };
  const shadows = store.setting('shadows') ?? '';
  return {
    sound: flag('sound', base.sound), burner: number('burner'), wind: number('wind'), animals: number('animals'),
    windPanel: flag('windPanel', base.windPanel), windTouch: flag('windTouch', base.windTouch), debug: flag('debug', base.debug), view: number('view'),
    shadows: Object.hasOwn(CFG.shadows, shadows) ? (shadows as Shadows) : base.shadows,
    lightning: flag('lightning', base.lightning),
  };
}

const km = (metres: number) => (metres / 1000).toFixed(1) + ' km';
const percent = (v: number) => Math.round(v * 100) + '%';

/** Connects the settings window. Returns the way to change a setting from elsewhere, for example by key. */
export function setUpSettings(settings: Settings, store: SaveStore, changed: Changed, onOpen: () => void): Changed {
  const set: Changed = (name, value) => {
    if (settings[name] === value) return;
    settings[name] = value;
    store.keepSetting(name, typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value));
    changed(name, value);
  };
  const dialog = $<HTMLDialogElement>('settings'), button = $('settings-button');
  const checks = (['sound', 'windPanel', 'lightning', 'debug'] as const).map((name) => {
    const box = $<HTMLInputElement>('set-' + name);
    box.onchange = () => set(name, box.checked);
    return () => { box.checked = settings[name]; };
  });
  const slider = (name: keyof typeof LIMITS, show: (v: number) => string, step: number, live: boolean) => {
    const input = $<HTMLInputElement>('set-' + name), out = $('show-' + name), [least, most] = LIMITS[name];
    Object.assign(input, { min: String(least), max: String(most), step: String(step) });
    const label = () => { input.ariaValueText = out.textContent = show(+input.value); };
    input.oninput = () => {
      label();
      if (live) set(name, +input.value);
    };
    input.onchange = () => set(name, +input.value);
    return () => {
      input.value = String(settings[name]);
      label();
    };
  };
  // land is dropped and built again when the distance changes, so that waits until the slider is let go
  const sliders = [slider('burner', percent, 0.05, true), slider('wind', percent, 0.05, true), slider('animals', percent, 0.05, true), slider('view', km, 100, false)];
  const shadows = $<HTMLSelectElement>('set-shadows');
  shadows.onchange = () => set('shadows', shadows.value as Shadows);
  button.onclick = () => {
    onOpen();
    button.blur();
    for (const refresh of [...checks, ...sliders]) refresh();
    shadows.value = settings.shadows;
    dialog.showModal();
  };
  return set;
}
