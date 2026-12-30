import '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import * as A from './animals';
import { person, Sheet, solid } from './sheet';
import * as L from './landmarks';
import type { Draft } from './landmarks';
import * as V from './village';
import { blocksGeometry, LANDMARK_GEOMETRY, sailGeometry, wheelGeometry } from '../src/render/landmarkModels';
import { landmarkKind, LANDMARKS, type LandmarkId } from '../src/data/landmarks';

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
/** Villages. Whole ones in the game itself: villageScene.ts. */
const LOOK = [V.STRAW[0], V.STRAW[1], V.SHINGLES[0], V.TILES[0]].map((roof, i): V.Look => ({ wall: V.PLASTER[i], roof }));
const built = (b: V.Building) => solid(blocksGeometry([...b.blocks, ...b.windows]));
const sheets: Record<string, () => Sheet> = {
  'village-houses': () => {
    const s = new Sheet('Draft: Village houses').shadows(60).plants('tuft', 2500, 80, GRASS).plants('bloom', 200, 80, FLOWERS);
    s.add(built(V.cottage(LOOK[0])), -31, 0, 0.35, 'Cottage', 0, 14); s.add(built(V.longhouse(LOOK[1])), -10.5, -2, 0.3, 'Longhouse', 0, 14.5);
    s.add(built(V.corner(LOOK[2])), 12, -2, -0.35, 'Corner house', 0, 15.5); s.add(built(V.townHouse(LOOK[3])), 30, 0, -0.4, 'Town house', 0, 17.5);
    s.add(person(), -21, 9, 0, 'Person', 0, 3.6); s.add(person(), 22, 9, 0, 'Person', 0, 3.6); s.add(solid(PLANT_GEOMETRY.birch.near), 1, -16);
    return s.look([0, 17, 74], [0, 6.5, 0]);
  },
  'village-extras': () => {
    const s = new Sheet('Draft: Buildings some villages have').shadows(60).plants('tuft', 2500, 80, GRASS);
    s.add(built(V.barn()), -31, 0, 0.35, 'Barn', 0, 15); s.add(built(V.smithy()), -9, 2, 0.1, 'Smithy', 0, 13.5);
    s.add(built(V.bellTower()), 11, -4, -0.4, 'Bell tower', 0, 34); s.add(built(V.bakehouse(LOOK[1])), 30, 2, -0.3, 'Bakehouse', 0, 13);
    s.add(person(), -18, 10, 0, 'Person', 0, 3.6); s.add(person(), 18, 9, 0, 'Person', 0, 3.6);
    return s.look([0, 20, 88], [0, 15, 0]);
  },
  'village-small': () => {
    const s = new Sheet('Draft: Small things').shadows(36).plants('tuft', 1500, 40, GRASS);
    s.add(built(V.well()), -13, 2, 0.4, 'Well', 0, 6); s.add(built(V.stall()), -6.4, 3, 0.3, 'Market stalls', 0, 5); s.add(built(V.stall('#566f8c')), -1, 1, 0.1);
    s.add(built(V.haystack()), 5, 1, 0, 'Haystack', 0, 6); s.add(built(V.woodpile()), 10.6, 3, -0.3, 'Woodpile', 0, 3.7); s.add(built(V.washing()), 16, 0, -0.35, 'Washing', 0, 4.2);
    s.add(solid(PLANT_GEOMETRY.oak.near), -21, -13); s.add(built(V.bench()), -21, -13, 0, 'Old oak with a bench', 0, 19);
    s.add(person(), -9.6, 5, 0, 'Person', 0, 3); s.add(person(), 13, 6, 0, '');
    return s.look([-1, 9, 47], [-1, 6.4, 0]);
  },
  'village-plants': () => {
    const s = new Sheet('Draft: Fruit trees and crops').shadows(36).plants('tuft', 1200, 40, GRASS);
    s.add(solid(merge(V.fruitTree(...V.APPLE))), -13, -4, 0, 'Apple', 0, 7.6); s.add(solid(merge(V.fruitTree(...V.PLUM))), -6, -5, 1, 'Plum', 0, 7.6); s.add(solid(PLANT_GEOMETRY.pine.near), 4, -14, 0, 'Pine (in the game)', 0, 8.4);
    const w = merge(V.wheat()), k = merge(V.cabbage());
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { s.add(solid(w), i * 1.2 + 0.2 * (j % 2), j * 1.2 - 1, i * 7 + j, i === 3 && !j ? 'Wheat' : '', 0, 2.6); if (j < 5) s.add(solid(k), 10 + i * 1.4, j * 1.4 - 1, i + j * 3, i === 3 && !j ? 'Cabbages' : '', 0, 2.2); }
    s.add(person(), -9.6, 2, 0, 'Person', 0, 3);
    return s.look([2, 7, 34], [2, 3.4, 0]);
  },
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
};

/** Every landmark of the game beside a cottage of the villages and a person: `?only=landmark-` for all, `?only=landmark-windmill` for one. */
const standing = (id: LandmarkId, draft?: Draft, name = '') => () => {
  const kind = landmarkKind(id), g = draft ? blocksGeometry([...draft.blocks, ...(draft.turns ?? [])], [], [...(draft.logs ?? []), ...(draft.turnLogs ?? [])]) : LANDMARK_GEOMETRY[id], wet = ['water', 'across', 'shore', 'marsh'].includes(kind.place);
  g.computeBoundingBox();
  const box = g.boundingBox!, wide = kind.blocks.length ? Math.max(-box.min.x, box.max.x) : 30, front = kind.blocks.length ? box.max.z : 20, tall = Math.max(9, box.max.y), side = wide + 11;
  const land = (x: number, z: number) => (wet ? (Math.abs(x) > wide * 0.97 && kind.place !== 'marsh' ? 2.5 : -4) : 0) + 0.1 * Math.sin(x * 0.2) * Math.cos(z * 0.17);
  const far = Math.max(tall * 2.1, (wide + side) * 1.3) + front, s = new Sheet(name || `${kind.name} (${kind.rarity}, ${kind.home.join(', ')})`, false, land, Math.max(500, far * 5), 120).shadows(Math.max(40, side + 20));
  if (wet) s.water();
  const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); s.scene.add(o); };
  at(solid(g), 0, 0, 0);
  if (kind.glow?.blocks.length) at(solid(blocksGeometry(kind.glow.blocks)), 0, 0, 0);
  if (kind.magic?.blocks.length) at(solid(blocksGeometry(kind.magic.blocks)), 0, 0, 0);
  if (kind.sails) at(solid(sailGeometry(kind.sails.length)), 0, kind.sails.y, kind.sails.out);
  if (kind.wheel) at(solid(wheelGeometry(kind.wheel.radius)), kind.wheel.x, kind.wheel.y, kind.wheel.z);
  s.add(built(V.cottage(LOOK[0])), side, 0, -0.35); s.add(person(), side - 7, 8);
  return s.look([far * 0.42, tall * 0.55 + far * 0.2, far], [side * 0.3, tall * 0.42, 0]);
};
for (const id of Object.keys(LANDMARKS) as LandmarkId[]) sheets['landmark-' + id] = standing(id);
sheets['draft-bridge'] = standing('bridge', L.bridge(), 'Draft: Stone bridge');
sheets['draft-bridge-gate'] = standing('bridge', L.bridge(true), 'Draft: Stone bridge with a gate tower');
sheets['draft-windmill'] = standing('windmill', L.postMill(), 'Draft: Post mill');
sheets['draft-viaduct'] = standing('viaduct', L.aqueduct(), 'Draft: Aqueduct');
sheets['draft-waterMill'] = standing('waterMill', L.waterMill(), 'Draft: Water mill');

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
