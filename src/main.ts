import { createStage, type Stage } from './render/stage'; // first: it sets how colours are read
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import './ui/style.css';
import { CFG } from './config';
import type { CameraRig } from './render/cameraRig';
import { WorldView } from './render/worldView';
import { Simulation } from './sim/simulation';
import { Sound } from './sound/sound';
import type { createDebug, DebugState } from './ui/debug';
import { $ } from './ui/dom';
import { Hud } from './ui/hud';
import { Input } from './ui/input';
import { Messages } from './ui/messages';
import { Autosave, browserStorage, SaveStore, type Opening, type SaveResult } from './ui/saves';
import { defaults, loadSettings, setUpSettings, type Changed, type Settings } from './ui/settings';
import { openWorld, setUpWorlds } from './ui/worlds';

const HELP = 'W and S set the burner, Space gives a full blast, Shift vents. The line on the lever marks where you stay level. Climb or sink to a height where the wind blows your way: smoke, clouds and birds show it. Pale ribbons in the sky are wind rivers, fast and good for long trips. On clear days air rises over slopes that face the sun, most in the afternoon; large birds circle there. To land, sink slowly to a clear spot and press E to anchor. Drag to look around, C changes the view, H hides the wind panel, M turns the sound off.';

const SAVE_PROBLEM: Record<Exclude<SaveResult, 'saved'>, string> = {
  failed: 'This browser does not let the game save. To keep this journey, open Worlds (the globe), then choose Save to file.',
  behind: 'You flew further in this world in another tab, so this tab has stopped saving by itself.',
};

function greeting({ save, unreadable, landChanged }: Opening): string {
  if (unreadable) return 'Your saved journey in this world is damaged and could not be opened, so a new one begins. ' + HELP;
  if (!save) return HELP;
  const back = `Welcome back, ${(save.balloon.distance / 1000).toFixed(1)} km into your journey. `;
  return back + (landChanged ? 'The game now builds its worlds differently, so the land here may have changed since you last flew.' : HELP);
}

function openStage(canvas: HTMLCanvasElement): Stage | null {
  try {
    return createStage(canvas);
  } catch {
    return null;
  }
}

/** What single keys do, by key code. The debug panel adds its own. */
function keyActions(sim: Simulation, rig: CameraRig, messages: Messages, settings: Readonly<Settings>, change: Changed): Record<string, () => void> {
  return {
    KeyM: () => {
      change('sound', !settings.sound);
      messages.flash(settings.sound ? 'Sound on' : 'Sound off');
    },
    KeyC: () => rig.nextView(),
    KeyH: () => change('windPanel', !settings.windPanel),
    KeyE: () => {
      const { balloon } = sim;
      if (!sim.toggleAnchor()) messages.flash(balloon.floating ? 'The anchor does not hold in water. Drift ashore, or burn to rise.' : 'The anchor only holds on the ground. Land first.');
      else messages.flash(balloon.anchored ? 'Anchored. Press E to let go.' : 'Anchor up. Burn to rise.');
    },
  };
}

/** Saves by button, by Ctrl+S, and when the page is left or hidden. */
function setUpSaving(autosave: Autosave, messages: Messages): void {
  const saveNow = () => {
    if (autosave.now() === 'saved') messages.flash('Saved');
    else messages.flash(SAVE_PROBLEM.failed, 12);
  };
  $('save').onclick = () => {
    saveNow();
    $('save').blur();
  };
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's') return;
    e.preventDefault(); // the browser would save the page
    if (!e.repeat) saveNow();
  });
  addEventListener('pagehide', () => autosave.auto());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) autosave.auto();
  });
}

/** Tells about the anchor at the first landing. Call every frame. */
function anchorHint({ balloon }: Simulation, messages: Messages): () => void {
  let told = balloon.anchored;
  return () => {
    if (told || !balloon.landed) return;
    told = true;
    messages.flash('You are on the ground. Shift lets out heat and settles the balloon, E drops the anchor.', 8);
  };
}

/**
 * The simulation always moves in equal steps; drawing blends between the last two.
 * each runs once per frame after drawing, with the seconds since the last frame and the moment this one began.
 */
function runLoop(stage: Stage, sim: Simulation, view: WorldView, input: Input, state: DebugState, each: (dt: number, began: number) => void): void {
  const { balloon } = sim, before = { x: balloon.x, y: balloon.y, z: balloon.z };
  let last = performance.now(), owed = 0;
  stage.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    owed += dt;
    let gameDt = 0;
    while (owed >= CFG.step) {
      owed -= CFG.step;
      before.x = balloon.x;
      before.y = balloon.y;
      before.z = balloon.z;
      sim.wildlife.mark();
      for (let i = 0; i < state.speed; i++) {
        sim.step(input.flight);
        gameDt += CFG.step;
      }
    }
    input.look(view.rig, dt);
    view.draw(dt, gameDt, owed / CFG.step, before);
    each(dt, now);
  });
}

async function start(): Promise<void> {
  const msg = $('msg'), canvas = $<HTMLCanvasElement>('view'), stage = openStage(canvas);
  if (!stage) {
    msg.textContent = 'This browser has WebGL turned off, so the 3D scene cannot be drawn.';
    return;
  }
  const messages = new Messages(msg), store = new SaveStore(browserStorage()), opening = openWorld(store);
  const sim = new Simulation(opening.seed, opening.save);
  const askedDebug = new URLSearchParams(location.search).has('debug'), settings = loadSettings(store, { ...defaults(), debug: import.meta.env.DEV });
  if (askedDebug) settings.debug = true;
  const view = new WorldView(stage, sim, matchMedia('(prefers-reduced-motion:reduce)').matches, settings.view, settings.shadows), { rig } = view;
  const hud = new Hud(sim, rig), sound = new Sound(sim, rig, settings);
  hud.showWind(settings.windPanel);

  const state: DebugState = { speed: 1 };
  let debug: Promise<ReturnType<typeof createDebug>> | null = null, tools: ReturnType<typeof createDebug> | null = null;
  /** The debug panel is only fetched when it is needed. */
  const showDebug = async () => {
    try {
      debug ??= import('./ui/debug').then((m) => m.createDebug(sim, view, stage, state, press));
      tools = await debug;
      tools.show(settings.debug);
    } catch {
      debug = null;
      messages.flash('The debug panel could not be loaded.');
    }
  };
  const change = setUpSettings(settings, store, (name) => {
    if (name === 'sound') sound.switched();
    else if (name === 'windPanel') hud.showWind(settings.windPanel);
    else if (name === 'view') view.setReach(settings.view);
    else if (name === 'shadows') view.setShadows(settings.shadows);
    else if (name === 'debug') void showDebug();
  }, () => input.release());
  const press = keyActions(sim, rig, messages, settings, change);
  const input = new Input(canvas, press, () => setTimeout(() => messages.dismiss(), 14000));
  input.attach(rig);
  $('cam').onclick = () => {
    rig.nextView();
    $('cam').blur();
  };

  const autosave = new Autosave(sim, store, !!opening.save, (problem) => {
    if (problem !== 'saved') messages.flash(SAVE_PROBLEM[problem], 12);
  });
  setUpWorlds(sim, store, autosave, () => input.release());
  setUpSaving(autosave, messages);

  if (import.meta.env.DEV || settings.debug) await showDebug();
  if (import.meta.env.DEV || askedDebug) Object.assign(window, { game: tools });
  messages.keep(greeting(opening));

  const hint = anchorHint(sim, messages);
  runLoop(stage, sim, view, input, state, (dt, began) => {
    hint();
    sound.update(dt);
    hud.update(dt);
    autosave.update(dt);
    tools?.update(dt, performance.now() - began);
  });
}

void start();
