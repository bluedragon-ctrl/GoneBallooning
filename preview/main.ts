import '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { merge, part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import * as A from './animals';
import { person, Sheet, solid } from './sheet';
import { TAME, tame, villager, VILLAGERS } from './villagers';
import type { Structure } from '../src/data/countryside';
import { PLASTER, SHINGLES, STRAW, TILES, type Building, type Look } from '../src/data/timber';
import { BUILDINGS as V } from '../src/data/villages';
import { buildingGeometry } from '../src/render/villageView';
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
/** What the villages of the game are built from. */
const LOOK = [STRAW[0], STRAW[1], SHINGLES[0], TILES[0]].map((roof, i): Look => ({ wall: PLASTER[i], roof }));
const built = (b: Building) => solid(buildingGeometry(b));
const folk = (id: string) => { const v = VILLAGERS[id], m = solid(merge(villager(v))); m.scale.setScalar(v.size ?? 1); return m; };
/** A fence of posts and two rails around a pen, open on no side. */
const pen = (w: number, d: number) => {
  const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const m = solid(merge([part(new THREE.BoxGeometry(sx, sy, sz), '#8a6a48')])); m.position.set(x, y, z); return m; };
  const g = new THREE.Group();
  for (const s of [-1, 1]) for (const y of [0.55, 1.1]) g.add(b(0, y, (s * d) / 2, w, 0.14, 0.08), b((s * w) / 2, y, 0, 0.08, 0.14, d));
  for (const s of [-1, 1]) { for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 4) g.add(b(x, 0.6, (s * d) / 2, 0.2, 1.5, 0.2)); for (let z = -d / 2 + d / 3; z < d / 2 - 0.01; z += d / 3) g.add(b((s * w) / 2, 0.6, z, 0.2, 1.5, 0.2)); }
  return g;
};
const yard = (title: string) => {
  const s = new Sheet(title).shadows(40).plants('tuft', 1300, 60, GRASS, 20), at = (id: string, x: number, z: number, turn = 0) => s.add(tame(id), x, z, turn), who = (id: string, x: number, z: number, turn = 0) => s.add(folk(id), x, z, turn);
  s.add(built(V.longhouse(LOOK[1])), -14, -10, 0.2); s.add(built(V.cottage(LOOK[0])), 9, -13, -0.25); s.add(built(V.smithy()), 27, -8, -0.5); s.add(built(V.barn()), -34, -14, 0.5);
  s.add(built(V.well()), 0, 0, 0.4); s.add(solid(PLANT_GEOMETRY.apple.near), -26, 4); s.add(solid(PLANT_GEOMETRY.oak.near), 15, 9); s.add(built(V.bench()), 15, 9);
  s.add(pen(12, 8), -15, 7, 0.1); at('sheep', -17, 7, 0.6); at('sheep', -13.5, 8.6, 2.4); at('darkSheep', -15.4, 5.2, -0.4); at('lamb', -12, 6, 1.2); at('goat', -18.5, 9.2, -0.8);
  at('cow', -27, 12, 0.4); at('paleCow', -31, 7, 2.6); at('pig', -4, -4.5, 2.8); at('pigYoung', -5.5, -3.2, 2.2); at('pigYoung', -4.6, -6, 3.4);
  at('hen', 5, -5, 0.4); at('whiteHen', 6.4, -4.2, 2.6); at('hen', 4.4, -3.3, -1); at('cock', 7.4, -5.8, 3.6); at('dog', 3.6, 6.4, 0.5);
  for (const [x, z, t] of [[-3, 11, 0], [-4.6, 12, 0.1], [-6.1, 13.2, 0]]) at('whiteGoose', x, z, t); at('workHorse', 21, 0, 1.2);
  who('water', 2.4, 1.8, 2.8); who('woman', -7, -1, -0.5); who('farmer', -21.5, 13, 0.3); who('smith', 24.5, -1.5, -1.6); who('old', 15, 11.9, -1.57); who('boy', 6, 8, 0.4); who('girl', 8.6, 6.4, 2.8); who('shepherd', -9, 11.4, 2.6);
  return s;
};
const sheets: Record<string, () => Sheet> = {
  'folk-animals': () => {
    const s = new Sheet('Draft: village animals, made from models of the game').shadows(24).plants('tuft', 900, 30, GRASS, 9);
    const row = (z: number, up: number, ...list: [string, number, string, number][]) => list.forEach(([id, x, label, h]) => s.add(tame(id), x, z, -0.45, label, 0, h * up));
    row(-5, 1, ['workHorse', -10, 'Work horse', 3.5], ['cow', -5, 'Cow', 3], ['paleCow', 0, 'Pale cow', 3], ['goat', 4.6, 'Goat', 2.4], ['kid', 6.6, 'Kid', 1.5], ['sheep', 10, 'Sheep (as it is)', 2.2]);
    row(1.6, 1, ['pig', -7, 'Pig', 1.7], ['pigYoung', -4.8, 'Piglet', 0.95], ['dog', -1.8, 'Dog', 1.6], ['sheepdog', 1.2, 'Sheepdog', 1.6]);
    row(6.6, 1, ['whiteGoose', -4.6, 'Goose', 1.25], ['hen', -2, 'Hens', 1.1], ['whiteHen', -0.6, '', 1], ['cock', 1.4, 'Cock', 1.2]);
    s.add(folk('farmer'), 5.6, 3, -1.2, 'Person', 0, 2.75);
    return s.look([0, 8, 23], [0, 0.6, 0.6]);
  },
  'folk-people': () => {
    const s = new Sheet('Draft: villagers').shadows(16).plants('tuft', 900, 30, GRASS, 8);
    ([['farmer', -7.2, 'Farmer'], ['woman', -5, 'Woman with a basket'], ['water', -2.7, 'Fetching water'], ['smith', -0.5, 'Smith'], ['shepherd', 1.8, 'Shepherd'], ['old', 4, 'Old man on the bench'], ['boy', 5.9, 'Children'], ['girl', 7.1, '']] as const).forEach(([id, x, l], i) => s.add(folk(id), x, 0, -1.05, l, 0, (i % 2 ? 3.05 : 2.75) * (id === 'boy' ? 0.75 : id === 'old' ? 0.9 : 1)));
    return s.look([0, 2.3, 15.5], [-0.05, 1.3, 0], 31);
  },
  'folk-ground': () => yard('Draft: a village yard, seen while landing').look([4, 9, 38], [-2, 1.2, 0], 40),
  'folk-air': () => yard('Draft: the same from 45 m up').look([20, 45, 62], [-2, 0, 0], 44),
  'village-houses': () => {
    const s = new Sheet('Village houses').shadows(60).plants('tuft', 2500, 80, GRASS).plants('bloom', 200, 80, FLOWERS);
    s.add(built(V.cottage(LOOK[0])), -31, 0, 0.35, 'Cottage', 0, 14); s.add(built(V.longhouse(LOOK[1])), -10.5, -2, 0.3, 'Longhouse', 0, 14.5);
    s.add(built(V.corner(LOOK[2])), 12, -2, -0.35, 'Corner house', 0, 15.5); s.add(built(V.townHouse(LOOK[3])), 30, 0, -0.4, 'Town house', 0, 17.5);
    s.add(person(), -21, 9, 0, 'Person', 0, 3.6); s.add(person(), 22, 9, 0, 'Person', 0, 3.6); s.add(solid(PLANT_GEOMETRY.birch.near), 1, -16);
    return s.look([0, 17, 74], [0, 6.5, 0]);
  },
  'village-extras': () => {
    const s = new Sheet('Buildings some villages have').shadows(60).plants('tuft', 2500, 80, GRASS);
    s.add(built(V.barn()), -31, 0, 0.35, 'Barn', 0, 15); s.add(built(V.smithy()), -9, 2, 0.1, 'Smithy', 0, 13.5);
    s.add(built(V.bellTower()), 11, -4, -0.4, 'Bell tower', 0, 34); s.add(built(V.bakehouse(LOOK[1])), 30, 2, -0.3, 'Bakehouse', 0, 13);
    s.add(person(), -18, 10, 0, 'Person', 0, 3.6); s.add(person(), 18, 9, 0, 'Person', 0, 3.6);
    return s.look([0, 20, 88], [0, 15, 0]);
  },
  'village-small': () => {
    const s = new Sheet('Small things').shadows(36).plants('tuft', 1500, 40, GRASS);
    s.add(built(V.well()), -13, 2, 0.4, 'Well', 0, 6); s.add(built(V.stall({ wall: '#9c4a3a', roof: '' })), -6.4, 3, 0.3, 'Market stalls', 0, 5); s.add(built(V.stall({ wall: '#566f8c', roof: '' })), -1, 1, 0.1);
    s.add(built(V.haystack()), 5, 1, 0, 'Haystack', 0, 6); s.add(built(V.woodpile()), 10.6, 3, -0.3, 'Woodpile', 0, 3.7); s.add(built(V.washing()), 16, 0, -0.35, 'Washing', 0, 4.2);
    s.add(solid(PLANT_GEOMETRY.oak.near), -21, -13); s.add(built(V.bench()), -21, -13, 0, 'Old oak with a bench', 0, 19);
    s.add(person(), -9.6, 5, 0, 'Person', 0, 3); s.add(person(), 13, 6, 0, '');
    return s.look([-1, 9, 47], [-1, 6.4, 0]);
  },
  'village-plants': () => {
    const s = new Sheet('Fruit trees and crops').shadows(36).plants('tuft', 1200, 40, GRASS);
    s.add(solid(PLANT_GEOMETRY.apple.near), -13, -4, 0, 'Apple', 0, 7.6); s.add(solid(PLANT_GEOMETRY.plum.near), -6, -5, 1, 'Plum', 0, 7.6); s.add(solid(PLANT_GEOMETRY.pine.near), 4, -14, 0, 'Pine (in the game)', 0, 8.4);
    const w = PLANT_GEOMETRY.wheat.near, k = PLANT_GEOMETRY.cabbage.near;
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
const standing = (id: LandmarkId, draft?: Structure, name = '') => () => {
  const kind = landmarkKind(id), g = draft ? blocksGeometry(draft.blocks, [], draft.logs) : kind.turns ? blocksGeometry([...kind.blocks, ...kind.turns.blocks], [], kind.turns.logs) : LANDMARK_GEOMETRY[id], wet = ['water', 'across', 'shore', 'marsh'].includes(kind.place);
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

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
const facets = (o: THREE.Object3D) => { let n = 0; o.traverseVisible((m) => { if (m instanceof THREE.Mesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };
Object.assign(window, { pictures, facets: { ...Object.fromEntries(Object.keys(VILLAGERS).map((k) => [k, facets(folk(k))])), ...Object.fromEntries(Object.keys(TAME).map((k) => [k, facets(tame(k))])) } });
