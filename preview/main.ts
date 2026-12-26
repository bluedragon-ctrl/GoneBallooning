import '../src/render/stage'; // first: it sets how colours work
import { merge } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import * as A from './animals';
import * as W from './water';
import { balloon, person, Sheet, solid, type Height } from './sheet';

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
const SAND = ['#d9c08a', '#e0c994', '#d2b880'], BED = ['#8fa37c', '#7f9874', '#97a884'];
/** A shore: water in front, land behind and to the left. */
const shore = (deep = 2.5): Height => (x, z) => { const k = z + 3 + Math.sin(x * 0.25) * 1.2 + x * 0.25; return Math.max(-deep, Math.min(1.6, -k * 0.16)); };
const M = (p: Parameters<typeof merge>[0]) => solid(merge(p));
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
  'w1-swans': () => {
    const s = new Sheet('Swans, geese and ducks', false, shore(), 400, 200, SAND).water().shadows(20);
    s.add(M(W.swan(false, true)), -0.8, 5.4, 2.8, 'Swans, with grey young', -s.height(-0.8, 5.4) - 0.1, 3.4); s.add(M(W.swan()), 1.4, 4.2, 2.95, '', -s.height(1.4, 4.2) - 0.1);
    for (const [x, z] of [[2.9, 5.9], [3.8, 5.3], [3.3, 6.7]]) { const y = M(W.swan(true)); y.scale.setScalar(0.42); s.add(y, x, z, 2.9, '', -s.height(x, z) - 0.03); }
    for (const [x, z, a, p] of [[-6, -1.6, 0.4, 'stand'], [-4.4, -2.7, 2.6, 'graze'], [-7.4, -3.2, -0.6, 'graze'], [-2.6, -3.7, 0.1, 'stand'], [-5.6, -5, 2.9, 'stand']] as const) s.add(M(W.goose(p)), x, z, a, x === -6 ? 'Grey geese' : '', 0, 2.5);
    for (const [x, y, z, p] of [[5.4, 3.6, -2, 'up'], [7.2, 4.4, -4, 'down'], [3.8, 4.5, -5, 'up'], [8.6, 5.2, -6, 'up'], [2.4, 5.2, -8, 'down']] as const) s.add(M(W.goose(p)), x, z, 0.35, '', y - s.height(x, z));
    s.add(person(), 1.6, -5, -1.2, 'Person', 0, 3); return s.look([1, 4.2, 19], [0.4, 1.6, 0]);
  },
  'w2-otters': () => {
    const s = new Sheet('Otters and beaver', false, shore(), 400, 200, SAND).water().shadows(16);
    s.add(M(W.otter('up')), -2.3, -0.9, -0.7, 'Otters', 0, 1.9); s.add(M(W.otter('run')), -4.2, -0.2, -0.5); s.add(M(W.otter('run')), -0.6, -1.9, 2.7); s.add(M(W.otter('float')), -1.4, 4.1, 2.6, 'On its back, with a fish', -s.height(-1.4, 4.1), 1.9);
    s.add(M(W.lodge()), 6.4, -2.2, 0.4, 'Beaver lodge', -s.height(6.4, -2.2) - 0.2, 3.2); s.add(M(W.beaver()), 2.6, -1.6, -0.9, 'Beaver', 0, 1.4); s.add(M(W.beaver()), 4.6, 2.6, 2.4, '', -s.height(4.6, 2.6) - 0.3);
    s.add(person(), -5.6, -3.6, 0.3, 'Person', 0, 3); return s.look([0.6, 3.6, 14], [0.6, 0.9, 0]);
  },
  'w3-fish': () => {
    const s = new Sheet('Fish of rivers and lakes', false, () => -30, 400, 10, ['#5b9196']); s.scene.background = null; s.scene.background = s.scene.fog!.color.set('#6fa9ad');
    const row = (y: number, list: [keyof typeof W.FISH, number, number, string][]) => list.forEach(([k, l, x, n]) => s.add(M(W.bent(W.scaled(W.fish(W.FISH[k]), l), 0.05, l)), x, 0, 0.32, n, 30 + y, 30 + y - 0.28 * l * 0.5 - 0.62));
    row(3.2, [['bleak', 0.7, -5.6, 'Bleak 0.7 m'], ['roach', 0.9, -3.3, 'Roach 0.9 m'], ['perch', 1.2, -0.7, 'Perch 1.2 m'], ['trout', 1.4, 2.3, 'Trout 1.4 m'], ['carp', 2, 5.5, 'Carp 2 m']]);
    row(0.7, [['salmon', 1.9, -4.7, 'Salmon 1.9 m'], ['pike', 2.8, -0.9, 'Pike 2.8 m'], ['catfish', 3.6, 3.9, 'Catfish 3.6 m']]); row(-1.7, [['sturgeon', 4.4, -2.6, 'Sturgeon 4.4 m']]);
    s.add(person(), 3.8, 0, 0, 'Person', 27.0, 26.8); return s.look([0, 1.6, 17], [0, 0.7, 0]);
  },
  'w4-jump': () => {
    const s = new Sheet('Jumping fish', false, () => -2.2, 400, 60, BED).water().shadows(14);
    for (const [k, l, x, z, y, a] of [['salmon', 1.9, -2.8, 0, 1.25, 0.55], ['trout', 1.4, 2, 1.4, 0.95, -0.35], ['carp', 2, 5.6, -4, 0.75, 0.9]] as const) { s.add(M(W.tilted(W.bent(W.scaled(W.fish(W.FISH[k]), l), 0.16, l), a)), x, z, 0.15, k[0].toUpperCase() + k.slice(1), y + 2.2, y + 3.5); s.add(M(W.splash(0.8 * l * 0.7)), x - 0.7 * l * 0.6, z, 0, '', 2.2); }
    return s.look([0.6, 2.6, 12], [0.8, 0.8, 0]);
  },
  'w5-eagle': () => {
    const s = new Sheet('Fishing eagle', false, () => -3, 400, 80, BED).water().shadows(20);
    s.add(M(W.tilted(W.fishingEagle(true), 0.12)), -1.8, 0, 0.5, 'With its catch', 6, 3.2 + 1.2); s.add(M(W.fishingEagle(false)), 5.2, -7, 2.3, 'Circling', 9, 7.4); s.add(M(W.splash(1.2)), -5.2, 2, 0, '', 3);
    return s.look([0, 5.6, 16], [0.8, 3.2, 0]);
  },
  'w6-pelicans': () => {
    const s = new Sheet('Pelicans of the Dry steppe', false, shore(), 400, 200, ['#d8cba6', '#e2d8ba', '#cfc09a']).water('#6fb3b4').shadows(20);
    for (const [x, z, a] of [[-3, 4.6, 2.7], [-0.6, 5.6, 2.9], [0.9, 3.4, 2.5], [3.2, 4.6, 3.1], [-1.4, 2.6, 2.7]]) s.add(M(W.pelican('swim')), x, z, a, '', -s.height(x, z) - 0.06);
    s.add(M(W.pelican('glide')), 5, -1, 0.4, '', 4.4 - s.height(5, -1)); s.add(M(W.pelican('glide')), 1.4, -4, 0.35, '', 5.6 - s.height(1.4, -4)); s.add(person(), -5.6, -3, 0, 'Person', 0, 3); return s.look([0.4, 4, 18], [0.2, 1.7, 0]);
  },
  'w7-seals': () => {
    const s = new Sheet('Seals of the Snowfield', false, shore(), 400, 200, ['#dfe6ea', '#cfd9df', '#eef2f4']).water('#4f8b9c').shadows(16);
    for (const [x, z, a, p] of [[-3.2, -1.2, -0.5, false], [-0.4, -2.3, 3.5, false], [-1.6, -0.6, 0.2, true], [3.4, -4.4, -0.8, false], [-5.4, -3.4, 0.3, false]] as const) { const m = M(W.seal(p)); if (p) m.scale.setScalar(0.5); s.add(m, x, z, a, x === -1.6 ? 'Pup' : '', 0, 1.2); }
    s.add(M(W.tilted(W.seal(), 0.5)), 2.4, 3.6, 2.6, '', -s.height(2.4, 3.6) - 0.75); s.add(person(), 5.8, -4.6, 0, 'Person', 0, 3); return s.look([0, 3.6, 13.5], [0, 0.7, 0]);
  },
  'm1-longneck': () => { const s = new Sheet('Lake monster A: the long neck', false, () => -12, 600, 60, ['#3f7078', '#3a6a72']).water('#4a8a90').shadows(50); s.add(M(W.longNeck()), -2, 0, 0.35, '', 12); s.add(balloon(), 19, -10, 0, 'Your balloon', 14, 13.2); return s.look([2, 13, 52], [2, 5, 0]); },
  'm2-serpent': () => { const s = new Sheet('Lake monster B: the lake serpent', false, () => -12, 600, 60, ['#3f7078', '#3a6a72']).water('#4a8a90').shadows(50); s.add(M(W.lakeSerpent()), 2, 0, 0.35, '', 12); s.add(balloon(), 21, -10, 0, 'Your balloon', 14, 13.2); return s.look([2, 13, 52], [2, 5, 0]); },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
