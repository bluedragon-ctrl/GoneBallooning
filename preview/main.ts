import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import * as A from './animals';
import * as THREE from 'three';
import { blocksGeometry, LANDMARK_GEOMETRY } from '../src/render/landmarkModels';
import type { PlantKind } from '../src/data/biomes';
import * as M from './mountland';
import { balloon, flat, type Height, person, Sheet, solid } from './sheet';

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
/* ---------- Landmarks of the Mountains ---------- */
const MEADOW = ['#8fa544', '#7f9c42', '#98ab4b'], SCREE = ['#a29a8c', '#958e82', '#aea596', '#8f9a5a'];
const flame = () => { const g = new THREE.Group(); for (const [r, h, c] of [[1.6, 4.2, '#ff8a2c'], [1, 3, '#ffd25a']] as const) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), new THREE.MeshBasicMaterial({ color: c })); m.position.y = h / 2; g.add(m); } return g; };
const mountain = (title: string, p: M.Place, night = false, ground = MEADOW, height: Height = flat, size = 700, r = 60, light = '#ffb84a') => {
  const s = new Sheet(title, night, height, size, 110, ground).shadows(r); s.scene.add(solid(blocksGeometry(p.blocks)));
  if (p.glow.length) { s.shine(blocksGeometry(p.glow), p.lights, light); s.scene.children[s.scene.children.length - 1 - (night ? p.lights.length : 0)].position.y = 0; }
  for (const q of p.smoke) s.smoke(q); for (const f of p.fires) { const m = flame(); m.position.set(f.x, f.y, f.z); s.scene.add(m); }
  return s;
};
const woods = (s: Sheet, inner: number, r = 110, kinds: PlantKind[] = ['pine', 'larch'] as PlantKind[], n = 26) => { kinds.forEach((k) => s.trees(k, n, r, 7, (x, z) => Math.hypot(x, z) > inner && z < 40, 1, k === 'larch' ? ['#d9a03a', '#8fa04a', '#c9b04a'] : ['#ffffff'])); return s; };
/** Land that rises behind a landmark. */
const slope = (from: number, up: number): Height => (x, z) => flat(x, z) + (z < from ? Math.min(120, (from - z) * up) : 0);

/** Lines of flags in a wind from the left, which lifts them. */
const flagSheet = (title: string) => {
  const p = M.prayerFlags(), s = mountain(title, p, false, SCREE, (x, z) => flat(x, z) * 0.5 - Math.max(0, Math.hypot(x, z) - 18) * 0.4, 700, 30), tri: Record<string, number[]> = {}, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const quad = (c: string, a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3) => (tri[c] ??= []).push(...[a, b, d, d, b, e].flatMap((v) => v.toArray()));
  p.lines.forEach((l, k) => {
    const A = V(...l.from), B = V(...l.to), n = Math.round(A.distanceTo(B) / 1.42), at = (t: number) => A.clone().lerp(B, t).add(V(0.5 * 4 * t * (1 - t), -l.sag * 4 * t * (1 - t), 0));
    for (let i = 0; i < n * 2; i++) { const a = at(i / n / 2), b = at((i + 1) / n / 2); quad('#5a4a40', a.clone().add(V(0, 0.045, 0)), a.clone().add(V(0, -0.045, 0)), b.clone().add(V(0, 0.045, 0)), b.clone().add(V(0, -0.045, 0))); }
    for (let i = 0; i < n; i++) {
      const a = at((i + 0.12) / n), b = at((i + 0.88) / n), w = 0.75 + 0.35 * Math.sin(i * 2.3 + k * 1.7), mid = V(Math.sin(w) * 0.6, -Math.cos(w) * 0.6, 0.12 * Math.sin(i + k)), end = V(Math.sin(w + 0.35) * 0.6, -Math.cos(w + 0.35) * 0.6, 0.1 * Math.cos(i * 2 + k)).add(mid), c = M.FLAGS[i % 5];
      quad(c, a, a.clone().add(mid), b, b.clone().add(mid)); quad(c, a.clone().add(mid), a.clone().add(end), b.clone().add(mid), b.clone().add(end));
    }
  });
  for (const [c, v] of Object.entries(tri)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, flatShading: true })); m.castShadow = true; s.scene.add(m); }
  return s;
};

const sheets: Record<string, () => Sheet> = {
  'mt-flags': () => { const s = flagSheet('Draft: Prayer flags (common)'); s.add(person(), 5, 6.5, 0.4, 'Person', 0, 2.9); return s.look([12, 7.5, 40], [0, 6.2, 0]); },
  'mt-flags-far': () => { const s = flagSheet('Draft: Prayer flags from the balloon, 110 m away'); s.add(person(), 5, 6.5); return s.look([-50, 42, 88], [0, 3, 0], 30); },
  'mt-wizard': () => { const s = woods(mountain('Draft: Wizard tower (rare)', M.wizardTower(), false, MEADOW, flat, 700, 80), 26); s.add(person(), 14, 22, 0, 'Person', 0, 3.2); s.add(balloon(), 34, 6, 0.4, '', 42); return s.look([42, 36, 146], [6, 39, 0]); },
  'mt-wizard-top': () => { const s = mountain('Draft: Wizard tower, balcony with telescope', M.wizardTower(), false, MEADOW, flat, 700, 80); const q = person(); s.scene.add(q); q.position.set(3, 52, 6.4); return s.look([24, 64, 40], [0.5, 61, 0]); },
  'mt-wizard-night': () => { const s = woods(mountain('Draft: Wizard tower at night', M.wizardTower('#c79bf5'), true, MEADOW, flat, 700, 80, '#9a6ae0'), 26); return s.look([42, 36, 146], [6, 39, 0]); },
  'mt-castle': () => { const s = woods(mountain('Draft: Castle ruin, redone (rare)', M.castleRuin(), false, MEADOW, (x, z) => flat(x, z) - 3 - Math.max(0, Math.hypot(x, z) - 34) * 0.32, 700, 70), 48); s.add(person(), 3.5, 29, 0, 'Person', 3.4, 6.6); return s.look([44, 40, 104], [0, 15, 0]); },
  'mt-castle-old': () => { const s = new Sheet('In the game today: Castle ruin', false, (x, z) => flat(x, z) - 3 - Math.max(0, Math.hypot(x, z) - 34) * 0.32, 700, 110, MEADOW).shadows(70); s.scene.add(solid(LANDMARK_GEOMETRY.castle)); return s.look([44, 40, 104], [0, 15, 0]); },
  'mt-monastery': () => { const s = woods(mountain('Draft: Cliff monastery (rare)', M.monastery(), false, MEADOW, slope(-8, 0.7), 700, 80), 44); s.add(person(), -11, 9, 0, 'Person', 0, 3.2); return s.look([-34, 25, 118], [0, 31, 0]); },
  'mt-monastery-near': () => { const s = mountain('Draft: Cliff monastery, near', M.monastery(), false, MEADOW, slope(-8, 0.7), 700, 80); const q = person(); s.scene.add(q); q.position.set(-10.5, 21, -1); return s.look([-24, 42, 52], [-1, 32, 0]); },
  'mt-gate': () => { const s = woods(mountain('Draft: Dwarf gate (legendary)', M.dwarfGate(), false, MEADOW, slope(-12, 0.8), 700, 90), 52); s.add(person(), 4, 22, 0, 'Person', 0, 3.4); s.add(balloon(), -46, 24, 0.4, '', 34); return s.look([30, 24, 138], [0, 29, 0]); },
  'mt-gate-night': () => { const s = woods(mountain('Draft: Dwarf gate at night', M.dwarfGate(), true, MEADOW, slope(-12, 0.8), 700, 90), 52); return s.look([-22, 20, 112], [0, 26, 0]); },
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
