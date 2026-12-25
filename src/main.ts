import { createStage, type Stage } from './render/stage'; // first: it sets how colours are read
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import './ui/style.css';
import { CFG } from './config';
import { WorldView } from './render/worldView';
import { Simulation } from './sim/simulation';
import { Sound } from './sound/sound';
import type { createDebug, DebugState } from './ui/debug';
import { $, Hud } from './ui/hud';
import { Input } from './ui/input';
import { Messages } from './ui/messages';
import { Autosave, browserStorage, SaveStore, type Opening, type SaveResult } from './ui/saves';
import { defaults, loadSettings, setUpSettings, type Changed } from './ui/settings';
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
  const view = new WorldView(stage, sim, matchMedia('(prefers-reduced-motion:reduce)').matches, settings.view);
  const hud = new Hud(sim, view.rig);
  const sound = new Sound(sim, view.rig, settings);
  hud.showWind(settings.windPanel);
  const press: Record<string, () => void> = {
    KeyM: () => {
      change('sound', !settings.sound);
      messages.flash(settings.sound ? 'Sound on' : 'Sound off');
    },
    KeyC: () => view.rig.nextView(),
    KeyH: () => change('windPanel', !settings.windPanel),
    KeyE: () => {
      const { balloon } = sim;
      if (!sim.toggleAnchor()) messages.flash(balloon.floating ? 'The anchor does not hold in water. Drift ashore, or burn to rise.' : 'The anchor only holds on the ground. Land first.');
      else messages.flash(balloon.anchored ? 'Anchored. Press E to let go.' : 'Anchor up. Burn to rise.');
    },
  };
  const input = new Input(canvas, press, () => setTimeout(() => messages.dismiss(), 14000));
  input.attach(view.rig);
  const autosave = new Autosave(sim, store, !!opening.save, (problem) => {
    if (problem !== 'saved') messages.flash(SAVE_PROBLEM[problem], 12);
  });
  setUpWorlds(sim, store, autosave, () => input.release());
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
  const change: Changed = setUpSettings(settings, store, (name) => {
    if (name === 'sound') sound.switched();
    else if (name === 'windPanel') hud.showWind(settings.windPanel);
    else if (name === 'view') view.setReach(settings.view);
    else if (name === 'debug') void showDebug();
  }, () => input.release());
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
  $('cam').onclick = () => {
    view.rig.nextView();
    $('cam').blur();
  };

  if (import.meta.env.DEV || settings.debug) await showDebug();
  if (import.meta.env.DEV || askedDebug) Object.assign(window, { game: tools });
  messages.keep(greeting(opening));

  // The simulation always moves in equal steps; drawing blends between the last two.
  const before = { x: sim.balloon.x, y: sim.balloon.y, z: sim.balloon.z };
  let last = performance.now(), owed = 0, toldAnchor = sim.balloon.anchored;
  stage.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    owed += dt;
    let gameDt = 0;
    while (owed >= CFG.step) {
      owed -= CFG.step;
      before.x = sim.balloon.x;
      before.y = sim.balloon.y;
      before.z = sim.balloon.z;
      sim.wildlife.mark();
      for (let i = 0; i < state.speed; i++) {
        sim.step(input.flight);
        gameDt += CFG.step;
      }
    }
    if (!toldAnchor && sim.balloon.landed) {
      toldAnchor = true;
      messages.flash('You are on the ground. Shift lets out heat and settles the balloon, E drops the anchor.', 8);
    }
    input.look(view.rig, dt);
    view.draw(dt, gameDt, owed / CFG.step, before);
    sound.update(dt);
    hud.update(dt);
    autosave.update(dt);
    tools?.update(dt, performance.now() - now);
  });
}

void start();
