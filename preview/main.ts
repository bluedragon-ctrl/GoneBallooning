import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import * as A from './animals';
import * as M from './mountainAnimals';
import * as THREE from 'three';
import { part } from '../src/render/geometry';
import { SPECIES } from '../src/data/animals';
import { burrow } from '../src/render/animals/beasts';
import { buildAnimal } from '../src/render/animals/models';
import type { Shape } from '../src/render/animals/parts';
import { balloon, flat, person, Sheet, solid } from './sheet';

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
  if (s.neck) add(s.neck, [...(s.neckAt ?? [0, 0, 0])]).rotation.z = -nod;
  s.legs?.forEach(({ at, back }, i) => { add(s.leg!(back), [...at]).rotation.z = step * (i % 3 ? -1 : 1); });
  g.scale.setScalar(size); return g;
};
const ALP = ['#8fa04c', '#9aa857', '#84954a'], ALPINE = ['#e58fae', '#f6f1e4', '#6f7fd6', '#f4c64a'];
const alp = (title: string, r = 26) => new Sheet(title, false, flat, 400, 100, ALP).shadows(r).plants('tuft', 1500, r * 1.6, ['#8f9f4c', '#a8b25c']).plants('bloom', 200, r * 1.6, ALPINE);
/** Rock with a level top at this height. */
const crag = (w: number, h: number, d: number) => solid(merge([[0, 0, 1, 1], [-0.75, 0.3, 0.5, 0.8], [0.7, -0.35, 0.55, 0.62], [0.35, 0.6, 0.45, 0.42], [-0.35, 0.75, 0.4, 0.3]].map(([x, z, s, t], i) => part(new THREE.CylinderGeometry(0.82, 1, 1, 8, 3), ['#8d8a80', '#7f7d76', '#969187', '#85827a', '#a09b8e'][i], { scale: [w * s, h * t, d * s], jitter: 0.07, id: i, vary: 0.22, at: [x * w, (h * t) / 2 - 0.1, z * d] }))));
const sheets: Record<string, () => Sheet> = {
  'mt-hoofed': () => {
    const s = alp('Draft: Chamois and ibex', 18);
    s.add(still(M.chamois(), 1, 0, 0.12), -5.8, 0, 0.3, 'Chamois', 0, 3.1); s.add(still(M.chamois(), 0.95, 1.2), -3.6, -2.6, -0.4); s.add(still(M.chamois(true), 0.6), -3.7, 1.6, 0.5);
    s.add(crag(2.1, 1.3, 1.8), 1.7, -1.6); s.add(still(M.ibex('buck')), 1.7, -1.6, 0.25, 'Ibex', 1.15, 4.6); s.add(still(M.ibex('buck'), 0.94, 0.3), 4.7, 0.3, -0.35); s.add(still(M.ibex('doe'), 0.82, 0, 0.1), 0.2, 2, 0.2); s.add(still(M.ibex('kid'), 0.48), 2.6, 2.7, 0.7);
    s.add(person(), 7.3, 1, 0, 'Person', 0, 2.9); s.add(buildAnimal('antelope', SPECIES.antelope).root, -0.9, -6);
    return s.look([1.2, 3.6, 16], [0.8, 1.5, 0]);
  },
  'mt-marmot': () => {
    const s = new Sheet('Draft: Marmots', false, flat, 400, 100, ALP).shadows(12).plants('tuft', 90, 9, ['#8f9f4c', '#a8b25c'], 0, 0.6).plants('bloom', 70, 11, ALPINE, 4.5, 0.7); s.add(solid(merge(burrow())), -1.6, -0.8, 0.2); s.add(crag(0.9, 0.55, 0.8), 1.3, -0.9);
    s.add(solid(merge(M.marmot('look'))), -0.4, 0.2, 0.1, 'On guard', 0, 1.45); s.add(solid(merge(M.marmot('look'))), 1.3, -0.9, -0.5, '', 0.45); s.add(solid(merge(M.marmot('feed'))), 1.7, 1, 0.3, 'Feeding', 0, 0.95); s.add(solid(merge(M.marmot('feed'))), -2.2, 1.2, 2.7);
    s.add(buildAnimal('squirrel', SPECIES.squirrel).root, 3.3, 0.6, 0.4, 'Ground squirrel (today)', 0, 0.7);
    s.add(person(), 4.4, -0.6, 0, 'Person', 0, 2.75); return s.look([0.8, 1.9, 9], [0.9, 0.95, 0]);
  },
  'mt-griffin-rest': () => {
    const s = alp('Draft: Griffin, resting on its ledge', 30); s.add(crag(8.5, 6, 6), 0, 0); s.add(solid(merge(M.griffin('rest'))), -0.2, 0.3, -0.35, '', 5.75);
    s.add(person(), 5.4, 0.8, 0, 'Person', 5.8, 8.7); s.add(solid(PLANT_GEOMETRY.pine.near), -17, -12); s.add(solid(PLANT_GEOMETRY.pine.near), 17, -15); return s.look([5, 12, 25], [0, 7.4, 0]);
  },
  'mt-griffin-fly': () => {
    const s = alp('Draft: Griffin in the air, with the balloon', 40); s.add(solid(merge(M.griffin('fly'))), -5, 0, 0.55, '', 15).rotation.x = 0.35; s.add(balloon(), 14, -12, 0, '', 8);
    s.add(solid(PLANT_GEOMETRY.pine.near), -17, -22); return s.look([2, 21, 40], [2, 14, 0]);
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
