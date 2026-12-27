import { createStage } from '../src/render/stage'; // first: it sets how colours work
import type * as THREE from 'three';
import { CFG } from '../src/config';
import { weatherStateOf } from '../src/sim/weather';
import { PITCH } from '../src/render/glass';
import type { Sky } from '../src/render/sky';
import { WorldView } from '../src/render/worldView';
import { nextTimeAt } from '../src/sim/time';
import { Simulation } from '../src/sim/simulation';
import { NightSky, SIGHTS, type Sight } from './nightSky';

/*
 * The draft of the night sky over a real land, to look around in. Drag to look, wheel to zoom in the glass.
 * `?shot` hides the buttons, `?seed=` picks the land. The balloon hangs still and the hour does not pass.
 */
(CFG.glass.zoom as { most: number }).most = 16; // proposed for the sky
(PITCH as unknown as number[])[0] = -1.08; // up to where the envelope begins

const ask = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#view')!, stage = createStage(canvas);
document.body.classList.toggle('shot', ask.has('shot'));
const sim = new Simulation(ask.get('seed') ?? 'night');
sim.weatherOverride = 'clear';
Object.assign(sim.weather, weatherStateOf('clear'));
sim.time = nextTimeAt(sim.time, 23.6);
sim.teleport(sim.balloon.x, sim.balloon.z, 70);
const view = new WorldView(stage, sim, false, Math.min(1600, CFG.world.view), 'low'), { rig } = view;
const night = new NightSky(), old = view as unknown as { sky: { stars: THREE.Object3D; moonDisc: THREE.Mesh; starlight: number; tone: Sky['tone'] } };
stage.scene.add(night.group);
let draft = !ask.has('now');

const ring = document.querySelector<HTMLElement>('#ring')!, bar = document.querySelector<HTMLElement>('#bar')!;
const look = ([az, high]: Sight['at'], zoom: number) => {
  if ((rig.view === 'glass') !== zoom > 1) rig.setView(zoom > 1 ? 'glass' : 'basket');
  rig.yaw = (-az * Math.PI) / 180;
  rig.pitch = Math.max(PITCH[0], (-high * Math.PI) / 180);
  if (zoom > 1) { rig.glass.zoom = zoom; rig.glass.aim(rig.yaw, rig.pitch); }
};
const button = (text: string, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => act(b); bar.append(b); return b; };
button('Now in the game', (b) => { draft = !draft; b.setAttribute('aria-pressed', String(!draft)); }).setAttribute('aria-pressed', String(!draft));
button('Glass', () => rig.toggleGlass());
for (const s of SIGHTS) button(s.name, () => look(s.at, s.zoom));
look([345, 24], 1);

let hold: { x: number; y: number; id: number } | null = null;
canvas.onpointerdown = (e) => { hold = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => { if (!hold || hold.id !== e.pointerId) return; rig.turn(((e.clientX - hold.x) * 0.9) / innerHeight, (-(e.clientY - hold.y) * 0.9) / innerHeight); hold.x = e.clientX; hold.y = e.clientY; };
canvas.onpointerup = () => { hold = null; };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); rig.zoomBy(Math.exp(e.deltaY * 0.0006)); }, { passive: false });

let last = performance.now(), t = 0;
stage.renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), glass = rig.view === 'glass';
  last = now; t += dt;
  const { sky } = old;
  night.group.visible = draft; sky.stars.visible = !draft; sky.moonDisc.scale.setScalar(draft ? 0 : 1);
  night.update(stage.camera, t, glass ? rig.glass.shown : 1, sky.starlight || 1, stage.renderer.domElement.height / 900, sky.tone.top);
  ring.hidden = !glass;
  view.draw(dt, 0, 1, sim.balloon);
  document.querySelector('#wait')?.remove();
});
Object.assign(window, { sky: { look, sight: (name: string) => { const s = SIGHTS.find((q) => q.name === name)!; look(s.at, s.zoom); }, rig, stage, draft: (on: boolean) => { draft = on; } } });
