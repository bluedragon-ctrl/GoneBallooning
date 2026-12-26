import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import * as A from './animals';
import { COATS } from '../src/data/coats';
import { SPECIES } from '../src/data/animals';
import { wolf } from '../src/render/animals/beasts';
import { blackGrouse, blackGrouseWing } from '../src/render/animals/birds';
import { buildAnimal } from '../src/render/animals/models';
import { ball, beat, tube, wingPair, type Shape } from '../src/render/animals/parts';
import * as THREE from 'three';
import { flat, person, Sheet, solid } from './sheet';

/*
 * Pictures of drafts for the user to judge before anything goes into the game. Add a sheet with a person for scale to
 * `sheets`. Drafts that were approved move to src/ and leave this folder. `?only=petal` draws those whose name begins so.
 */
const FLOWERS = ['#e2574c', '#f4c64a', '#f6f1e4', '#7d86d8'], GRASS = ['#7f9a48', '#a3b255', '#91a64c'];
const birds = (kind: A.SmallBird, title: string) => {
  const s = new Sheet(title).shadows(16).plants('tuft', 2200, 26, GRASS).plants('bloom', 260, 26, FLOWERS), bird = (pose: 'stand' | 'up' | 'down') => solid(merge(A.smallBird(kind, pose)));
  s.add(bird('stand'), -2.6, 2.6, 0.3, 'On the ground', 0, 1.3); s.add(bird('stand'), -0.9, 3.4, 2.6);
  s.add(bird('up'), 0.6, 0.5, 0.5, 'Flying', 2.6, 3.7); s.add(bird('down'), 2.6, -1, -0.5, '', 3.6); s.add(bird('up'), -1.9, -3, 0.9, '', 4.2);
  s.add(person(), 4.4, 1, 0, 'Person', 0, 2.9);
  return s.look([1, 2.6, 14], [0.8, 2.2, 0]);
};
/** An animal standing still. nod: how far its head is lowered. step: how far its legs swing. */
const still = (s: Shape, size = 1, nod = 0, step = 0) => {
  const g = new THREE.Group(), add = (parts: Shape['body'], at = [0, 0, 0]) => { const m = solid(merge(parts)); m.position.set(at[0], at[1], at[2]); g.add(m); return m; };
  add(s.body);
  if (s.neck) { const n = add(s.neck, [...(s.neckAt ?? [0, 0, 0])]); n.scale.y = s.tall ?? 1; n.rotation.z = -nod; }
  s.legs?.forEach(({ at, back }, i) => { add(s.leg!(back), [...at]).rotation.z = step * (i % 3 ? -1 : 1); });
  g.scale.setScalar(size); return g;
};
const SNOW = ['#eef1f2', '#e6ecf0', '#dfe8ee'];
const snowSheet = (title: string) => {
  const s = new Sheet(title, false, flat, 700, 120, SNOW);
  s.scene.traverse((o) => { if (o instanceof THREE.HemisphereLight) o.groundColor.set('#c3ccd6'); }); return s;
};
const mammothHerd = (s: Sheet, x: number, z: number, turn = 0) => {
  const at = (o: THREE.Object3D, u: number, v: number, a: number) => s.add(o, x + u, z + v, turn + a);
  at(still(A.mammoth('bull'), 1, 0, 0.16), 6, -2, 0.1); at(still(A.mammoth('cow', { coat: '#82532f', light: '#a56f45' }), 0.84, 0.12, -0.14), -4, 1.5, 0.05);
  at(still(A.mammoth('calf', { coat: '#935f3a', dark: '#6f4429', light: '#b07a4d' }), 0.42, -0.1, 0.2), 0.6, 4.5, 0.2); at(still(A.mammoth('cow'), 0.8, 0.2, 0.12), -11, -2.5, -0.1);
};
const WOLF = { coat: '#e4e3df', back: '#c3c6ca', belly: '#f7f5f0' }, PTARMIGAN = { coat: '#f4f3ef', breast: '#ffffff', wings: '#e3e6e8', white: '#ffffff', legs: '#e9e6df', feet: '#d8d3c9' };
const grouse = (pose: 'walk' | 'fly', lift = 0) => {
  const c = { ...COATS.blackGrouse, ...PTARMIGAN }, g = new THREE.Group(); const y = pose === 'fly' ? 0 : 0.56;
  g.add(solid(merge([...blackGrouse(c, pose, true), ...[-1, 1].flatMap((s) => [ball(0.05, '#d9473a', [0.57, y + 0.46, s * 0.085], [1.5, 0.8, 0.9]), tube([[-0.45, y, 0.05, s * 0.1], [-0.86, y - 0.05, 0.065, s * 0.13]], '#33343c', 4), ...(pose === 'fly' ? [] : [tube([[0, 0.42, 0.1, s * 0.11], [0, 0.03, 0.07, s * 0.11]], '#eceae4', 5)])])])));
  if (pose === 'fly') { const w = wingPair(blackGrouseWing(c), [0, 0.08, 0.14]).map((m) => { const q = solid(m.geometry); q.position.copy(m.position); q.scale.copy(m.scale); return q; }); beat(w, lift); g.add(...w); }
  return g;
};
const sheets: Record<string, () => Sheet> = {
  'snow-mammoths': () => {
    const s = snowSheet('Draft: Mammoth herd').shadows(26); mammothHerd(s, 0, 0);
    s.add(person(), 8.6, 5.5, 0, 'Person', 0, 2.9); s.add(buildAnimal('reindeer', SPECIES.reindeer).root, 12, 3.5, 2.6, 'Reindeer', 0, 3.6);
    return s.look([9, 6, 28], [0.3, 2.3, 0]);
  },
  'snow-far': () => {
    const s = snowSheet('Draft: Mammoth herd from the balloon, 150 m away').shadows(60); mammothHerd(s, 0, 0, 0.3);
    s.add(person(), 14, 8); return s.look([-30, 55, 135], [0, 0, 0], 26);
  },
  'snow-animals': () => {
    const s = snowSheet('Draft: Musk oxen, white wolves, snow grouse').shadows(16);
    s.add(still(A.muskOx()), -5.6, -1.5, 0.25, 'Musk oxen', 0, 3.1); s.add(still(A.muskOx(), 0.94, 0.25), -2.4, -4.2, -0.5); s.add(still(A.muskOx(true, { ...COATS.cattle, coat: '#64483a', dark: '#483429', light: '#8b6d54', nose: '#5b4a42', hooves: '#2a2220' } as never), 0.55), -2.6, 0.6, 0.3);
    const w = wolf({ ...COATS.wolf, ...WOLF }); s.add(still(w, 1, 0, 0.2), 1.6, 0.4, 0.2, 'White wolves', 0, 2.4); s.add(still(w, 0.95, 0.3), 3.2, -2.6, -0.6);
    s.add(grouse('walk'), 4.2, 2.6, 0.4, 'Snow grouse', 0, 1.5); s.add(grouse('walk'), 5.4, 3.1, 2.4); s.add(grouse('fly', 0.55), 5.6, 0.5, 0.4, '', 2.6); s.add(grouse('fly', -0.2), 7.3, -0.6, 0.5, '', 3.4);
    s.add(person(), 7.4, 1.4, 0, 'Person', 0, 2.9); return s.look([1.5, 3.8, 15.5], [0.8, 1.35, 0]);
  },
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
