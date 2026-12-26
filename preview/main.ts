import '../src/render/stage'; // first: it sets how colours work
import { merge, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import { SPECIES } from '../src/data/animals';
import { buildAnimal } from '../src/render/animals/models';
import { blocksGeometry } from '../src/render/landmarkModels';
import * as THREE from 'three';
import * as A from './animals';
import * as M from './marsh';
import { balloon, person, random, Sheet, solid } from './sheet';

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
/** Shallow water with muddy islands and reeds; deep = metres around the middle without either. */
const marsh = (title: string, deep: number, night = false) => {
  const s = new Sheet(title, night, (x, z) => { const h = 0.9 * Math.sin(x * 0.09 + 1) * Math.cos(z * 0.075) + 0.45 * Math.sin(x * 0.23 + z * 0.17) - 0.35, d = Math.hypot(x, z); return d < deep ? Math.min(h, -1.6) : d < deep * 1.5 ? h - 1.6 * (1.5 - d / deep) * 2 : h; }, 420, 140, ['#6d7443', '#7b7c48', '#626b3f']).shadows(50);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4c8d92', transparent: true, opacity: 0.86 })); water.receiveShadow = true; s.scene.add(water);
  const spots: [number, number][] = [];
  for (let i = 0; i < 60000 && spots.length < 6500; i++) { const x = (random() * 2 - 1) * 130, z = (random() * 2 - 1) * 130, h = s.height(x, z); if (h > -0.65 && h < 0.35 && Math.sin(x * 0.13) + Math.cos(z * 0.16 + x * 0.05) > 0.1) spots.push([x, z]); }
  const reeds = new THREE.InstancedMesh(PLANT_GEOMETRY.reed.near, solid(PLANT_GEOMETRY.reed.near).material, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z], i) => { o.position.set(x, s.height(x, z), z); o.rotation.y = i; o.scale.setScalar(1 + random() * 0.6); o.updateMatrix(); reeds.setMatrixAt(i, o.matrix); reeds.setColorAt(i, c.set(['#9aa04e', '#b59b55', '#c2a75c'][i % 3])); });
  reeds.frustumCulled = false; s.scene.add(reeds);
  return s;
};
/** Puts something at the height of the water, whatever the ground. */
const afloat = (s: Sheet, o: THREE.Object3D, x: number, z: number, turn = 0, label = '', at = 0) => { s.add(o, x, z, turn, label, -s.height(x, z), 0); if (label) s.labels[s.labels.length - 1][1].y = at; return s; };
const boatman = (s: Sheet, x: number, z: number, label = 'Person') => { afloat(s, solid(merge([{ ...M.boat() }])), x, z, 0.3); const p = person(); s.scene.add(p); p.position.set(x, 0.25, z); s.labels.push([label, new THREE.Vector3(x, 3.4, z)]); return s; };
const monster = (title: string, m: { body: Part[]; eyes: Part[]; lamp?: readonly [number, number, number] }, turn: number, night: boolean, from: [number, number, number], to: [number, number, number]) => {
  const s = marsh(title, 17, night), eyes = new THREE.Mesh(merge(m.eyes), new THREE.MeshBasicMaterial({ vertexColors: true }));
  afloat(s, solid(merge(m.body)), 0, 0, turn); afloat(s, eyes, 0, 0, turn); boatman(s, 13, 9);
  if (m.lamp) {
    const [x, y, z] = m.lamp, X = x * Math.cos(turn) + z * Math.sin(turn), Z = -x * Math.sin(turn) + z * Math.cos(turn), g = new THREE.IcosahedronGeometry(0.75, 1).toNonIndexed();
    const bulb = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#b9ffd0' })); bulb.position.set(X, y, Z); s.scene.add(bulb);
    if (night) { const q = new THREE.PointLight('#8dffc0', 130, 60, 2); q.position.set(X, y, Z); s.scene.add(q); s.shine(merge([]), [{ x: X, y, z: Z, r: 9 }], '#7dffb8', 0.03); }
  }
  return s.look(from, to);
};
const hut = (title: string, d: M.Draft, night: boolean, from: [number, number, number], to: [number, number, number]) => {
  const s = marsh(title, 14, night); afloat(s, solid(blocksGeometry(d.blocks)), 0, 0); s.shine(blocksGeometry(d.glow), night ? d.lights : [], M.HAG_GLOW).smoke(d.smoke);
  s.scene.children.filter((q) => q instanceof THREE.Mesh && (q.material as THREE.Material).type === 'MeshBasicMaterial' && q.position.y < 0).forEach((q) => (q.position.y = 0));
  boatman(s, 11, 17); return s.look(from, to);
};
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
  'marsh-monster-a': () => monster('A: Bog hulk', M.bogHulk(), -1.05, false, [6, 9, 52], [1, 6.5, 0]),
  'marsh-monster-b': () => monster('B: Lantern beast', M.lanternMaw(), -0.75, false, [6, 9, 50], [1, 4, 0]),
  'marsh-monster-b-night': () => monster('B: Lantern beast at night', M.lanternMaw(), -0.75, true, [6, 9, 50], [1, 4, 0]),
  'marsh-monster-c': () => monster('C: Marsh hydra', M.hydra(), -0.7, false, [6, 9, 52], [1, 6, 0]),
  'marsh-hag-a': () => hut("A: Hag's hut in a dead tree", M.hagTree(), false, [32, 20, 96], [0, 17.5, 0]),
  'marsh-hag-a-night': () => hut("A: Hag's hut at night", M.hagTree(), true, [26, 14, 80], [0, 17, 0]),
  'marsh-hag-b': () => hut("B: Hag's hut on bird legs", M.hagLegs(), false, [30, 17, 84], [0, 15, 0]),
  'marsh-fallen': () => { const s = marsh('Fallen trees', 5); afloat(s, solid(blocksGeometry(M.fallenTrees())), 0, 0, 0.3); boatman(s, 6, 14); const b = balloon(); b.position.set(-24, 9, -26); s.scene.add(b); s.labels.push(['Your balloon', new THREE.Vector3(-24, 25, -26)]); return s.look([8, 13, 52], [0, 4.5, 0]); },
  'marsh-plants': () => {
    const s = marsh('Rare plants', 9), lily = M.moonLily();
    afloat(s, solid(merge([...lily.plant, ...lily.flower])), -6, 0, 0, 'A: Giant water lily', 4); s.add(solid(merge(M.giantSundew())), 7, 0, 0, '', -s.height(7, 0) + 0.1); s.labels.push(['B: Giant sundew', new THREE.Vector3(7, 7, 0)]); const mud = solid(merge([{ ...M.mound() }])); mud.position.set(7, 0, 0); s.scene.add(mud);
    boatman(s, 0.6, 3); return s.look([2, 7, 25], [0.6, 2.2, 0]);
  },
  'marsh-ducks': () => {
    const s = marsh('Draft: Ducks', 13), put = (c: M.Duck, pose: 'swim' | 'up' | 'down', x: number, z: number, y: number, turn: number, label = '') => { afloat(s, solid(merge(M.duck(c, pose))), x, z, turn, label, y + 1.05).scene.children.at(-1)!.position.y = y; };
    put(M.DRAKE, 'swim', -2.2, 1, 0, -0.4, 'Drake'); put(M.HEN, 'swim', -0.2, 1.4, 0, -0.5, 'Hen'); put(M.HEN, 'swim', -3.7, -0.8, 0, 0.5); put(M.DRAKE, 'up', 1.4, -1, 2, 0.35, 'Bursting up'); put(M.HEN, 'down', 3.1, -1.8, 2.7, 0.3); put(M.DRAKE, 'down', -0.6, -2.4, 2.5, 0.5);
    boatman(s, 3.9, 0.6); return s.look([0.3, 3, 12.5], [0.2, 1.5, 0]);
  },
  'marsh-willow': () => {
    const s = marsh('Draft: Old willow', 0.1), at = (g: THREE.BufferGeometry, x: number, z: number, turn = 0, size = 1) => { const m = solid(g); m.scale.setScalar(size); s.add(m, x, z, turn); }, w = merge(M.willow());
    console.info('willow facets', w.attributes.position.count / 3);
    at(w, 0, 4); at(w, -20, -36, 2, 1.1); at(PLANT_GEOMETRY.dead.near, -10, 3, 0, 1.4); at(PLANT_GEOMETRY.birch.near, 11, 0); s.labels.push(['Birch', new THREE.Vector3(11, 11.2, 0)], ['Dead tree', new THREE.Vector3(-10, 8, 3)]);
    s.add(person(), 4.6, 8, 0, 'Person', 0, 3.2); return s.look([3, 7, 38], [0.5, 4.6, 0]);
  },
  'marsh-birds': () => {
    const s = marsh('Common and very rare, from models we have', 0.1), look = (id: string, x: number, colors: Record<string, string>, body: 'crane' | 'stork', label: string, size = 1) => { const m = buildAnimal(id + label, { ...SPECIES[body], colors, size: size * SPECIES[body].size }); m.root.traverse((q) => { q.castShadow = true; }); m.root.position.set(x, s.height(x, 6), 6); m.root.rotation.y = -0.35; s.scene.add(m.root); s.labels.push([label, new THREE.Vector3(x, s.height(x, 6) + 3.3, 6)]); };
    look('a', -4.5, {}, 'crane', 'Crane (today)'); look('b', -1.2, M.HERON, 'stork', 'Grey heron'); look('c', 2.2, M.WHITE, 'crane', 'White crane', 1.1); const p = person(); p.position.set(5.2, s.height(5.2, 6), 6); s.scene.add(p); s.labels.push(['Person', new THREE.Vector3(5.2, s.height(5.2, 6) + 3.3, 6)]);
    return s.look([0.5, 4.2, 23], [0.4, 1.9, 6]);
  },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
