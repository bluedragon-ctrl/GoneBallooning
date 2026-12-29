import '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { COATS } from '../src/data/coats';
import { birdOfPrey, eagle, flockBird, goose, gooseWing, WING } from '../src/render/animals/birds';
import { beat, wingPair } from '../src/render/animals/parts';
import { merge, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import * as A from './animals';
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
/** A bird in the air, its wings at this beat. */
const flier = (body: Part[], wing: Part[], at: readonly [number, number, number], flap: number) => { const g = new THREE.Group(), wings = wingPair(wing, at); beat(wings, flap); for (const w of wings) w.material = solid(w.geometry).material; g.add(solid(merge(body)), ...wings); return g; };
const goosed = (flap: number) => flier(goose(COATS.goose, 'fly'), gooseWing(COATS.goose), WING.goose, flap);
const craned = (flap: number) => flier(A.craneFlying(), A.craneWing(), [0, 0.08, 0.14], flap);
const today = (flap: number) => { const { wing, body } = flockBird(), dark = new THREE.MeshBasicMaterial({ color: '#4a3b46', side: THREE.DoubleSide }), g = new THREE.Group(), l = new THREE.Mesh(wing, dark), r = new THREE.Mesh(wing, dark); r.scale.z = -1; l.rotation.x = -flap; r.rotation.x = flap; g.add(l, r, new THREE.Mesh(body, dark)); return g; };
const KINDS = [['Today', today], ['Grey geese', goosed], ['Cranes', craned]] as const;
const sheets: Record<string, () => Sheet> = {
  'wind-near': () => {
    const s = new Sheet('Draft: birds of the wind flocks, close by').shadows(16).plants('tuft', 2200, 26, GRASS);
    KINDS.forEach(([name, make], i) => { const x = (i - 1) * 4.5 - 0.8; s.add(make(0.35), x, 0, 0.5, name, 4.7, 6.3); s.add(make(-0.25), x, 0, 2.2, '', 2.6); });
    s.add(person(), 6.4, 0, 0, 'Person', 0, 2.9);
    return s.look([0, 5, 16], [0, 3.5, 0]);
  },
  'wind-far': () => {
    const s = new Sheet('Draft: flocks 110 m away, as seen from the balloon', false, undefined, 1200);
    KINDS.forEach(([name, make], i) => { for (let n = 0; n < 9; n++) { const row = Math.ceil(n / 2), side = n % 2 ? 1 : -1, b = make(Math.sin(n * 1.7) * 0.5); b.scale.setScalar(1.25); s.add(b, (i - 1) * 34 + 7 - row * 3.2, row * side * 2.8, 0, n ? '' : name, 30, 37); } });
    return s.look([0, 22, 110], [0, 31, 0], 40);
  },
  'buzzard': () => {
    const s = new Sheet('Draft: Common buzzard, beside the birds that circle today').shadows(20).plants('tuft', 1600, 30, GRASS), all = [['Today', () => birdOfPrey()], ['Common buzzard', () => A.buzzard()], ['Golden eagle, stays as it is', () => eagle()]] as const;
    all.forEach(([name, make], i) => { for (const [lean, up] of [[-0.95, 9.2], [0.75, 4]] as const) { const o = new THREE.Group(), m = solid(merge(make())); m.rotation.x = lean; m.rotation.order = 'YXZ'; m.rotation.y = 0.35; o.add(m); s.add(o, (i - 1) * 8.6, 0, 0, up > 5 ? name : '', up, 13); } });
    s.add(person(), 13.4, 0, 0, 'Person', 0, 2.9);
    return s.look([0, 6.4, 38], [0.6, 6.3, 0]);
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
