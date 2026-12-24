import { createStage, type Stage } from './render/stage'; // first: it sets how colours are read
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import './ui/style.css';
import { CFG } from './config';
import { WorldView } from './render/worldView';
import { Simulation } from './sim/simulation';
import type { createDebug, DebugState } from './ui/debug';
import { $, Hud } from './ui/hud';
import { Input } from './ui/input';
import { seedFromAddress, setUpWorlds } from './ui/worlds';

const HELP = 'Space heats the balloon, Shift vents it. Climb or sink to a height where the wind blows your way. Drag to look around, C changes the view, H hides the wind panel.';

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
  const sim = new Simulation(seedFromAddress());
  const view = new WorldView(stage, sim, matchMedia('(prefers-reduced-motion:reduce)').matches);
  const hud = new Hud(sim, view.rig);
  const press: Record<string, () => void> = { KeyC: () => view.rig.nextView(), KeyH: () => hud.toggleWind() };
  const input = new Input(canvas, press, () => setTimeout(() => msg.classList.add('gone'), 14000));
  input.attach(view.rig);
  setUpWorlds(sim.seed, () => input.release());
  $('cam').onclick = () => {
    view.rig.nextView();
    $('cam').blur();
  };

  const state: DebugState = { speed: 1 };
  let debug: ReturnType<typeof createDebug> | null = null;
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
    debug = (await import('./ui/debug')).createDebug(sim, view, stage, state, press);
    Object.assign(window, { game: debug });
  }
  msg.textContent = HELP;

  // The simulation always moves in equal steps; drawing blends between the last two.
  const before = { x: sim.balloon.x, y: sim.balloon.y, z: sim.balloon.z };
  let last = performance.now(), owed = 0;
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
    input.look(view.rig, dt);
    view.draw(dt, gameDt, owed / CFG.step, before);
    hud.update(dt);
    debug?.update(dt, performance.now() - now);
  });
}

void start();
