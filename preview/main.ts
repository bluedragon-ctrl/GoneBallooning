import '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { merge, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import * as A from './animals';
import { buzzard, eagle } from '../src/render/animals/birds';
import { person, Sheet, solid } from './sheet';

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
/** Turns a bird flat to the camera, head up: its back (from above) or its belly (from below). */
const plan = (o: THREE.Object3D, above: boolean) => o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, above ? 1 : -1), new THREE.Vector3(above ? 1 : -1, 0, 0)));
/** A bird on still wings seen from the ground, from above, and on its way, with a person for scale. */
const soarer = (title: string, make: () => Part[], snow = false) => () => {
  const s = snow ? new Sheet('Draft: ' + title, false, undefined, 400, 100, ['#eef3f7', '#e3ebf2', '#f7f9fb']).shadows(30) : new Sheet('Draft: ' + title).shadows(30).plants('tuft', 2600, 60, GRASS), bird = () => solid(merge(make()));
  const flat = (x: number, above: boolean, label: string) => plan(s.add(bird(), x, 0, 0, label, 13, 8.2), above);
  flat(-11.5, false, 'From below'); flat(0, true, 'From above');
  const side = s.add(bird(), 11.5, 0, -0.75, 'On the way', 13, 6.8); side.rotation.x = 0.2;
  s.add(bird(), 1, 2, 2.5, '', 4); s.add(person(), 8, 4, 0, 'Person', 0, 2.9);
  return s.look([0, 9, 46], [0, 8.5, 0], 36);
};
/** All three from below, beside the golden eagle and the buzzard that are in the game. */
const together = () => {
  const s = new Sheet('Drafts beside the birds in the game, all seen from below').shadows(30).plants('tuft', 2600, 60, GRASS);
  const put = (make: () => Part[], x: number, up: number, label: string) => plan(s.add(solid(merge(make())), x, 0, 0, label, up, up - 4.4), false);
  put(A.albatross, -14, 17, 'Albatross'); put(A.beardedVulture, -3, 17, 'Bearded vulture'); put(A.redKite, 6, 17, 'Red kite'); put(A.snowPetrel, 13.5, 17, 'Snow petrel');
  put(eagle, -6, 6.5, 'Golden eagle (in the game)'); put(buzzard, 6, 6.5, 'Buzzard (in the game)');
  return s.look([0, 10, 48], [0, 10.5, 0], 36);
};
const sheets: Record<string, () => Sheet> = {
  'soar-together': together,
  'soar-albatross': soarer('Wandering albatross', A.albatross),
  'soar-vulture': soarer('Bearded vulture', A.beardedVulture),
  'soar-kite': soarer('Red kite', A.redKite),
  'soar-petrel': soarer('Snow petrel', A.snowPetrel, true),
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
