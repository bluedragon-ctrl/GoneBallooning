import { createStage, type Stage } from './render/stage'; // first: it sets how colours are read
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import { CFG } from './config';
import type { CameraRig } from './render/cameraRig';
import { WorldView } from './render/worldView';
import { Simulation } from './sim/simulation';
import { Sound } from './sound/sound';
import { Album } from './ui/album';
import { CameraScreen } from './ui/camera';
import type { createDebug, DebugState } from './ui/debug';
import { $ } from './ui/dom';
import { firstFlightHints, thinAirHint, wetHint } from './ui/hints';
import { Hud } from './ui/hud';
import { Input } from './ui/input';
import { LandingScreen } from './ui/landing';
import { Messages } from './ui/messages';
import { milestones } from './ui/milestones';
import { breath, drawn, Opening as OpeningScreen } from './ui/opening';
import { browserDatabase, PhotoStore } from './ui/photos';
import { Autosave, browserStorage, SaveStore, type Opening, type SaveResult } from './ui/saves';
import { RecordBook } from './ui/recordBook';
import { defaults, loadSettings, setUpSettings, type Changed, type Settings } from './ui/settings';
import { FlightControls, TouchLayout } from './ui/touch';
import { openWorld, setUpWorlds } from './ui/worlds';

const SAVE_PROBLEM: Record<Exclude<SaveResult, 'saved'>, string> = {
  failed: 'This browser does not let the game save. To keep this journey, press the save button, then choose Save to file.',
  behind: 'You flew further in this world in another tab, so this tab has stopped saving by itself.',
};

/** Empty for a new journey: there the hints speak first. */
function greeting({ save, unreadable, landChanged }: Opening): string {
  if (unreadable) return 'Your saved journey in this world is damaged and could not be opened, so a new one begins.';
  if (!save) return '';
  const back = `Welcome back, ${(save.balloon.distance / 1000).toFixed(1)} km into your journey.`;
  return back + (landChanged ? ' The game now builds its worlds differently, so the land here may have changed since you last flew.' : '');
}

function openStage(canvas: HTMLCanvasElement): Stage | null {
  try {
    return createStage(canvas);
  } catch {
    return null;
  }
}

/** What single keys do, by key code. The debug panel adds its own. */
function keyActions(sim: Simulation, rig: CameraRig, messages: Messages, settings: Readonly<Settings>, change: Changed, layout: TouchLayout, landing: LandingScreen, camera: CameraScreen): Record<string, () => void> {
  return {
    KeyM: () => {
      change('sound', !settings.sound);
      messages.flash(settings.sound ? 'Sound on' : 'Sound off');
    },
    KeyC: () => camera.nextView(),
    KeyG: () => rig.toggleGlass(),
    KeyP: () => camera.toggle(),
    KeyX: () => camera.shoot(),
    KeyJ: () => camera.journal(),
    KeyL: () => landing.toggle(),
    KeyH: () => change('windPanel', !settings.windPanel),
    KeyE: () => {
      const { balloon } = sim;
      if (!sim.toggleAnchor()) messages.flash(balloon.floating ? 'The anchor does not hold in water. Drift ashore, or burn to rise.' : 'The anchor only holds on the ground. Land first.');
      else messages.flash(balloon.anchored ? (layout.on ? 'Anchored. Tap the anchor again to let go.' : 'Anchored. Press E to let go.') : 'Anchor up. Burn to rise.');
    },
  };
}

/** Saves by the button in the Journeys window, by Ctrl+S, and when the page is left or hidden. */
function setUpSaving(autosave: Autosave, messages: Messages): void {
  const saveNow = () => {
    if (autosave.now() === 'saved') messages.flash('Saved');
    else messages.flash(SAVE_PROBLEM.failed, 12);
  };
  $('save-now').onclick = () => {
    $<HTMLDialogElement>('worlds').close();
    saveNow();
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

/** Esc leads back to the view of the balloon, also out of the journal and the Journeys window, which the browser closes. Other windows only close. */
function setUpEscape(rig: CameraRig, album: Album): void {
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat) return;
    const open = document.querySelector('dialog[open]');
    if (!open || open.id === 'worlds' || album.inJournal) rig.setView('balloon');
  });
}

/** Tells about the anchor at the first landing. Call every frame. */
function anchorHint({ balloon }: Simulation, messages: Messages, layout: TouchLayout): () => void {
  let told = balloon.anchored;
  return () => {
    if (told || !balloon.landed) return;
    told = true;
    messages.flash(layout.on ? 'You are on the ground. The arrow down lets out heat and settles the balloon, the anchor holds it and shows what is around.' : 'You are on the ground. Shift lets out heat and settles the balloon, E drops the anchor and shows what is around.', 8);
  };
}

/**
 * The simulation always moves in equal steps; drawing blends between the last two.
 * each runs once per frame after drawing, with the seconds since the last frame and the moment this one began.
 */
function runLoop(stage: Stage, sim: Simulation, view: WorldView, input: Input, landing: LandingScreen, state: DebugState, each: (dt: number, began: number) => void): void {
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
      if (landing.skip.on && (input.flight.burn || input.flight.vent)) landing.skip.stop();
      for (let i = 0; i < state.speed; i++) {
        input.follow(balloon.lever);
        if (landing.skip.on) sim.rest(landing.skip.next(), landing.skip.mending);
        else sim.step(input.flight);
        gameDt += CFG.step;
      }
    }
    input.look(view.rig, dt);
    view.draw(dt, gameDt, owed / CFG.step, before);
    each(dt, now);
  });
}

/** Nothing of the game runs before the player can see it: until then there are no controls, and neither clock nor sound nor saving. */
async function start(screen: OpeningScreen): Promise<void> {
  const layout = new TouchLayout(); // first, so that the page is not seen in the wrong layout
  await drawn();
  const canvas = $<HTMLCanvasElement>('view'), stage = openStage(canvas);
  if (!stage) return screen.fail('This browser has WebGL turned off, so the 3D scene cannot be drawn.');
  const messages = new Messages($('msg')), store = new SaveStore(browserStorage()), opening = openWorld(store);
  const sim = new Simulation(opening.seed, opening.save);
  screen.grown(0.2);
  await breath();
  const askedDebug = new URLSearchParams(location.search).has('debug'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const settings = loadSettings(store, { ...defaults(), debug: import.meta.env.DEV, lightning: !calm });
  if (askedDebug) settings.debug = true;
  const records = new RecordBook(sim, store), landing = new LandingScreen(sim, records, calm);
  const view = new WorldView(stage, sim, calm, settings.view, settings.shadows), { rig } = view;
  view.lightning.on = settings.lightning;
  for (const work = view.opening((share) => screen.grown(0.35 + 0.55 * share)); !work.next().done;) await breath();
  await view.first();
  for (const work = records.older(); !work.next().done;) await breath();
  for (let i = 0; i < 2; i++) await drawn(3000); // the graphics card may need long for the first picture, and holds up the frame after it
  screen.grown(1);
  const hud = new Hud(sim, rig), sound = new Sound(sim, rig, settings, () => view.singers);
  const showWind = () => hud.showWind(layout.on ? settings.windTouch : settings.windPanel);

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
    else if (name === 'windPanel' || name === 'windTouch') showWind();
    else if (name === 'view') view.setReach(settings.view);
    else if (name === 'shadows') view.setShadows(settings.shadows);
    else if (name === 'lightning') view.lightning.on = settings.lightning;
    else if (name === 'debug') void showDebug();
  }, () => input.release());
  const photos = new PhotoStore(browserDatabase()), album = new Album(photos, records.best, () => input.release());
  const camera = new CameraScreen(sim, view, sound, messages, store, album, layout);
  const press = keyActions(sim, rig, messages, settings, change, layout, landing, camera);
  const input = new Input(canvas, press);
  input.attach(rig);
  const controls = new FlightControls(sim, input, layout, press.KeyE);
  $('wind-button').onclick = () => {
    change('windTouch', !settings.windTouch);
    $('wind-button').ariaPressed = String(settings.windTouch);
  };
  $('wind-button').ariaPressed = String(settings.windTouch);
  layout.onChange((on) => {
    input.release();
    hud.arrange(on);
    showWind();
  });

  const autosave = new Autosave(sim, store, !!opening.save, (problem) => {
    if (problem !== 'saved') messages.flash(SAVE_PROBLEM[problem], 12);
  }, () => records.keep());
  setUpWorlds(sim, store, photos, records, autosave, () => input.release());
  setUpSaving(autosave, messages);
  setUpEscape(rig, album);

  if (import.meta.env.DEV || settings.debug) await showDebug();
  if (import.meta.env.DEV || askedDebug) Object.assign(window, { game: tools });
  const hint = anchorHint(sim, messages, layout), lesson = firstFlightHints(sim, messages, store, layout), thinAir = thinAirHint(sim, messages, store), wet = wetHint(sim, messages, store), milestone = milestones(sim, messages), hello = greeting(opening);
  screen.leave();
  if (hello) messages.flash(hello, opening.unreadable || opening.landChanged ? 12 : 5);

  runLoop(stage, sim, view, input, landing, state, (dt, began) => {
    hint();
    thinAir();
    wet();
    milestone();
    lesson(dt);
    sound.update(dt);
    hud.update(dt);
    records.update();
    landing.update(dt);
    camera.update(dt);
    controls.update();
    autosave.update(dt);
    tools?.update(dt, performance.now() - began);
  });
}

const screen = new OpeningScreen();
start(screen).catch((problem: unknown) => {
  screen.fail('The game could not start. Loading the page again may help.');
  throw problem; // for the console
});
