import '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { COATS } from '../src/data/coats';
import { SPECIES } from '../src/data/animals';
import { buildAnimal } from '../src/render/animals/models';
import { beat, wingPair } from '../src/render/animals/parts';
import { craneFlying, craneWing, WING } from '../src/render/animals/birds';
import { merge, type Part, type Triple } from '../src/render/geometry';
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
/** One that flies, its wings lifted by an angle. */
const flier = (body: Part[], wings: Part[], at: Triple, up: number, size: number) => {
  const g = new THREE.Group(), w = wingPair(wings, at); beat(w, up); g.add(solid(merge(body)), ...w.map((m) => { const q = solid(m.geometry); q.position.copy(m.position); q.scale.copy(m.scale); q.rotation.copy(m.rotation); return q; })); g.scale.setScalar(size); return g;
};
const standing = (id: keyof typeof SPECIES) => { const m = buildAnimal(id, SPECIES[id]); m.root.traverse((o) => { o.castShadow = true; }); m.root.updateMatrixWorld(true); return m.root; };
const flight = (title: string, id: keyof typeof SPECIES, make: (up: number) => THREE.Object3D, ground: string) => {
  const s = new Sheet(title).shadows(16).plants('tuft', 2200, 26, GRASS).plants('bloom', 200, 26, FLOWERS);
  s.add(standing(id), -4.6, 3, 0.5, ground, 0, 3.1);
  const a = make(0.12); s.add(a, 0.6, 1, 0.55, 'Gliding', 2.2, 3.4);
  const b = make(0.75); s.add(b, 3.6, -3, 0.25, 'Wings up', 4.2, 6.4); const c = make(-0.45); s.add(c, -3.6, -3, -0.35, 'Wings down', 4.6, 5.7);
  const d = make(0.1); d.rotation.order = 'YXZ'; d.rotation.x = 1.15; s.add(d, 0.3, -5, 0, 'From below', 6.6, 8.6);
  s.add(person(), 5.6, 2.6, 0, 'Person', 0, 2.9);
  return s.look([0.4, 3.2, 17], [0.4, 3.7, 0]);
};
const heron = { ...COATS.stork, ...SPECIES.heron.colors } as typeof COATS.stork, white = { ...COATS.crane, ...SPECIES.whiteCrane.colors } as typeof COATS.crane;
const FLY = {
  stork: (up: number) => flier(A.storkFlying(), A.storkWing(), A.SHOULDER.stork, up, SPECIES.stork.size), heron: (up: number) => flier(A.heronFlying(heron), A.heronWing(heron), A.SHOULDER.heron, up, SPECIES.heron.size),
  swan: (up: number) => flier(A.swanFlying(), A.swanWing(), A.SHOULDER.swan, up, SPECIES.swan.size), white: (up: number) => flier(craneFlying(white), craneWing(white), [...WING.crane], up, SPECIES.whiteCrane.size),
};
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'fly-stork': () => flight('Draft: Stork flying', 'stork', FLY.stork, 'Today'),
  'fly-heron': () => {
    const s = flight('Draft: Grey heron flying', 'heron', FLY.heron, 'Today'), g = solid(merge(A.heronStanding(heron)));
    g.scale.setScalar(SPECIES.heron.size); s.add(g, 3, 4, 0.5, 'New on the ground', 0, 2.75); return s;
  },
  'fly-swan': () => flight('Draft: Swan flying', 'swan', FLY.swan, 'Today'),
  'fly-white-crane': () => flight('White crane flying', 'whiteCrane', FLY.white, 'Today'),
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
