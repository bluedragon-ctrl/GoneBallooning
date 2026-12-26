import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import { SPECIES } from '../src/data/animals';
import { landmarkKind } from '../src/data/landmarks';
import { buildAnimal } from '../src/render/animals/models';
import { blocksGeometry } from '../src/render/landmarkModels';
import { Ribbons } from '../src/render/ribbons';
import * as THREE from 'three';
import * as A from './animals';
import { balloon, flat, person, Sheet, solid } from './sheet';
import * as N from './snowland';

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
const SNOW = ['#d3d9dd', '#c9d3d9', '#dbe1e4'];
const snowSheet = (title: string, night = false, r = 40) => {
  const s = new Sheet(title, night, flat, 700, 120, SNOW).shadows(r);
  s.scene.traverse((o) => { if (o instanceof THREE.HemisphereLight && !night) o.groundColor.set('#c3ccd6'); });
  return s;
};
const animal = (id: keyof typeof SPECIES & string) => buildAnimal(SPECIES[id].body, SPECIES[id]).root;
const place = (s: Sheet, p: N.Place, x = 0, z = 0) => {
  s.add(solid(blocksGeometry(p.blocks)), x, z); if (!x && !z && p.glow.length) s.shine(blocksGeometry(p.glow), p.lights, '#ffb45a');
  p.smoke.forEach((q) => s.smoke(q)); return s;
};
const snowGroup = (s: Sheet) => {
  const g = N.snowmen(), r = new Ribbons(g.scarves), c = r.mesh.geometry.attributes.color, q = new THREE.Color();
  for (let i = 0; i < c.count; i++) q.set(g.scarves[Math.floor((i / c.count) * g.scarves.length)].color).toArray(c.array, i * 3);
  r.update(3.4, -0.8, 1, 1); s.add(solid(blocksGeometry(g.blocks)), 0, 0); s.scene.add(r.mesh); return s;
};
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
  'cabin-day': () => { const s = place(snowSheet('Draft: Hunter\'s cabin'), N.cabin()); s.add(person(), 1.6, 8.6, 0, 'Person', 0, 2.9); s.add(animal('reindeer'), 15, 8, 2.4, 'Reindeer', 0, 3.6); return s.look([9, 11, 40], [-1.5, 4.3, 0]); },
  'cabin-night': () => { const s = place(snowSheet('Draft: Hunter\'s cabin at night', true), N.cabin()); s.add(person(), 1.6, 8.6, 0); return s.look([-12, 9, 38], [-2, 4.6, 0]); },
  'cabin-back': () => place(snowSheet('Draft: Hunter\'s cabin from the balloon'), N.cabin()).look([38, 34, -44], [-1, 2, 0], 28),
  'igloo-day': () => { const s = place(snowSheet('Draft: Igloos'), N.igloos()); s.add(person(), -1.8, 12, 0, 'Person', 0, 2.9); s.add(animal('polarBear'), -13.5, -5, 0.4, 'Polar bear', 0, 3.1); return s.look([5, 8.5, 38], [0.4, 2.4, 0]); },
  'igloo-night': () => { const s = place(snowSheet('Draft: Igloos at night', true), N.igloos()); s.add(person(), -1.8, 12, 0); return s.look([8, 9, 36], [2, 2.4, 0]); },
  'snowmen-day': () => { const s = snowGroup(snowSheet('Draft: Snowmen', false, 24)); s.add(person(), 9.4, 6.4, 0, 'Person', 0, 2.9); return s.look([2.5, 5.6, 26], [0.6, 2.5, 0]); },
  'snowmen-above': () => { const s = snowGroup(snowSheet('Draft: Snowmen, as seen from the balloon', false, 24)); return s.look([3, 25, 28], [0, 1.4, 0], 32); },
  'spires-night': () => { const s = snowSheet('Draft: Ice spires at night', true, 60); s.add(solid(blocksGeometry(N.spires())), 0, 0); s.add(balloon(), -26, 20, 0, '', 14); return s.look([-10, 20, 105], [0, 21, 0], 34); },
  'spires-both': () => { const s = snowSheet('Ice spires: today on the left, new draft on the right', false, 90); s.add(solid(blocksGeometry(landmarkKind('spires').blocks)), -38, 0, 0, 'Today', 0, 53); s.add(solid(blocksGeometry(N.spires())), 38, 0, 0, 'New draft', 0, 55); s.add(balloon(), 2, 22, 0, 'Balloon', 4, 20); return s.look([0, 26, 150], [0, 22, 0], 34); },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
