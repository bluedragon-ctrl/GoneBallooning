import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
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
  'marsh-hag-b': () => hut("B: Hag's hut on bird legs", M.hagLegs(), false, [30, 17, 84], [0, 15, 0]),
  'marsh-fallen': () => { const s = marsh('Fallen trees', 5); afloat(s, solid(blocksGeometry(M.fallenTrees())), 0, 0, 0.3); boatman(s, 6, 14); const b = balloon(); b.position.set(-24, 9, -26); s.scene.add(b); s.labels.push(['Your balloon', new THREE.Vector3(-24, 25, -26)]); return s.look([8, 13, 52], [0, 4.5, 0]); },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
