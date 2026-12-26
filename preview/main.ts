import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import * as A from './animals';
import { blocksGeometry } from '../src/render/landmarkModels';
import * as L from './lakeland';
import { balloon, person, random, Sheet, solid, type Height } from './sheet';
import * as THREE from 'three';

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
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
};

/* ---------- Landmarks of lakes and rivers ---------- */
type Spot = readonly [number, number, number];
const near = (x: number, z: number) => Math.sin(x * 0.09 + 1) * 1.1 + Math.cos(z * 0.11) * 0.9;
/** The bed of a lake, with a shore behind it from z = back. */
const lake = (bed: number, back: number): Height => (x, z) => { const d = back + near(x * 0.8, x * 0.3) * 4 - z; return d < 0 ? Math.max(bed, d * 0.22) : Math.min(5, d * 0.13) + near(x, z) * 0.3 * Math.min(1, d / 20); };
const river = (half: number): Height => (x, z) => { const d = Math.abs(x + near(z * 0.7, 0) * 1.2) - half; return d < 0 ? Math.max(-4, d * 0.4) : Math.min(1.5, d * 0.45) + Math.min(9, Math.max(0, d - 25) * 0.1) + near(x, z) * 0.12 * Math.min(1, d / 8); };
const draft = (d: L.Draft) => solid(blocksGeometry(d.blocks, [], d.logs));
const lakeSheet = (title: string, d: L.Draft, h: Height, look: { from: Spot; to: Spot; people?: readonly Spot[]; balloon?: Spot; r?: number; size?: number; ground?: string[] }, night = false) => {
  const s = new Sheet(title, night, h, look.size ?? 500, 190, look.ground).shadows(look.r ?? 60), put = (o: THREE.Object3D, [x, y, z]: Spot, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; s.scene.add(o); return o; };
  s.water(night ? '#24405e' : '#5fa6a8', night ? '#33466e' : '#cfe6ee'); put(draft(d), [0, 0, 0]); for (const p of look.people ?? []) put(person(), p); if (look.balloon) put(balloon(), look.balloon);
  if (d.glow?.length) { s.shine(blocksGeometry(night ? d.glow : d.color === '#ffb45a' ? d.glow : []), [], '#fff'); s.scene.children[s.scene.children.length - 1].position.y = 0; if (night) s.shine(new THREE.BufferGeometry(), d.lights ?? [], d.color ?? '#ffb04a', 0.02); }
  const dry = (x: number, z: number) => h(x, z) > 0.8 && Math.abs(x) + Math.abs(z) > 18;
  return Object.assign(s, { put, dry }).look([...look.from], [...look.to]) as Sheet & { put: typeof put; dry: typeof dry };
};
const wreckIsland: Height = (x, z) => { const d = Math.hypot((x - 2) / 1.9, z - 3) + near(x * 1.5, z) * 1.3; return Math.max(-6, 1.1 - d * d * 0.006); };
const rocky: Height = (x, z) => Math.max(lake(-9, -120)(x, z), -Math.max(0, Math.hypot(x, z) - 16) * 0.5 - 0.2);
const sail = () => { const pts = L.wreckSail().flatMap(([a, b, c, d]) => [a, b, c, a, c, d, a, c, b, a, d, c]).flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#e4d9bd', side: THREE.DoubleSide, flatShading: true })); };
const wood = (s: Sheet & { dry: (x: number, z: number) => boolean }, r = 190) => s.trees('birch', 40, r, 9, s.dry).trees('oak', 45, r, 11, s.dry);
const ruin = (night = false) => { const s = lakeSheet('3. Island ruin', L.islandRuin(), rocky, { from: [62, 24, 78], to: [1, 13, 0], people: [[14, 5.2, 14.5], [3, 6.4, 6]], balloon: [-38, 9, 4], r: 60 }, night); for (const [x, z, k] of [[3, 2, 0.8], [-13, 6, 0.65], [10, -4, 0.7]]) { const t = s.put(solid(PLANT_GEOMETRY.birch.near), [x, 6, z], x); t.scale.setScalar(k); } return wood(s); };
const village = (night = false) => wood(lakeSheet('4. Sunken village' + (night ? ', at night' : ''), L.sunkenVillage(), lake(L.BED, -75), { from: [52, 36, 78], to: [-1, 5, 0], balloon: [38, 12, 24], r: 70 }, night));
const guard = (night = false) => wood(lakeSheet('6. River guardians' + (night ? ', at night' : ''), L.guardians(), river(34), { from: [16, 22, 150], to: [2, 29, 0], people: [[-33.5, 7.6, 0], [50, 0.6, 14]], balloon: [3, 20, 6], r: 95, size: 600 }, night), 230);
const castle = (night = false) => wood(lakeSheet('7. Lake palace' + (night ? ', at night' : ''), L.palace(), lake(-9, -110), { from: [64, 34, 150], to: [7, 28, 0], people: [[1.5, 1.6, 25], [26, 8.6, 4]], balloon: [-46, 16, 22], r: 80, size: 560 }, night), 230);
Object.assign(sheets, {
  'lk1': () => wood(lakeSheet('1. Fishing hut', L.fishingHut(), lake(-4, -17), { from: [25, 12, 34], to: [2.5, 4.6, -2], people: [[3.4, 3, 3.6]], r: 40, size: 380 }), 150),
  'lk2': () => wood(lakeSheet('2. Ferry raft', L.ferry(), river(L.FERRY), { from: [8, 17, 56], to: [-7, 3, -3], people: [[3.4, 0.6, 1], [-31, 1.4, 2.6]], r: 55, size: 420 }), 170),
  'lk3': () => ruin(),
  'lk4': () => village(), 'lk4n': () => village(true),
  'lk5': () => { const s = lakeSheet('5. Shipwreck', L.shipwreck(), wreckIsland, { from: [30, 15, 46], to: [1, 5.5, 2], people: [[10, 0.6, 9]], balloon: [-34, 6, -8], r: 45, ground: ['#dcc995', '#d3bf8b', '#e2d1a1'] }); s.put(sail(), [0, 0, 0]); return s; },
  'lk6': () => guard(), 'lk6n': () => guard(true), 'lk7': () => castle(), 'lk7n': () => castle(true),
  'lk8': () => { const s = new Sheet('All seven at the same scale, with the balloon', false, () => 0, 2600, 60, ['#6fb0b2', '#69aaad', '#75b5b6']).shadows(330); const all: [L.Draft, number][] = [[L.fishingHut(), -212], [L.ferry(), -152], [L.islandRuin(), -88], [L.sunkenVillage(), -22], [L.shipwreck(), 38], [L.palace(), 104], [L.guardians(), 208]]; for (const [d, x] of all) { const o = draft(d); o.position.x = x; s.scene.add(o); } const b = balloon(); b.position.set(-232, 14, 0); s.scene.add(b); void random; return s.look([0, 60, 760], [8, 26, 0], 23); },
});

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
