import * as THREE from 'three';
import { expect, test } from 'vitest';
import { SPECIES } from '../src/data/animals';
import { ENVELOPE, PROFILE } from '../src/data/balloon';
import { BIOMES, PLANT_SHAPES, SITES, type PlantKind } from '../src/data/biomes';
import { LANDMARKS, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { buildAnimal } from '../src/render/animals/models';
import { BalloonView } from '../src/render/balloonView';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import { heightOf } from '../src/sim/landmarks';
import { outlineAt } from '../src/sim/obstacles';
import { Simulation } from '../src/sim/simulation';

const top = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).max.y;

test('the reference sizes are those of the models', () => {
  const view = new BalloonView(new THREE.Scene(), new Simulation('scale'));
  expect(Math.abs(top(view.pilot) - 0.1 - SCALE.person)).toBeLessThan(0.15); // stands on the floor of the basket
  const FOREST: PlantKind[] = ['beech', 'copper', 'lime', 'cherry'];
  const NORTH: PlantKind[] = ['spruce', 'scots', 'bogpine'];
  const all = [...BIOMES, ...SITES.flatMap((s) => s.cover ?? [])].flatMap((c) => c.big).filter((p) => !['rock', 'boulder', 'shrub', 'dead', 'oak', 'elder', 'fallen', 'gorse', 'dwarfPine', 'iceBlock', 'granite', 'graniteStack', 'saxaul', 'slab'].includes(p.kind));
  const trees = all.filter((p) => !FOREST.includes(p.kind) && !NORTH.includes(p.kind)), north = all.filter((p) => NORTH.includes(p.kind)), forest = all.filter((p) => FOREST.includes(p.kind));
  const tall = (p: (typeof trees)[0], i: 0 | 1) => { PLANT_GEOMETRY[p.kind].near.computeBoundingBox(); return PLANT_GEOMETRY[p.kind].near.boundingBox!.max.y * p.size[i]; };
  expect(Math.min(...trees.map((p) => tall(p, 0)))).toBeGreaterThan(SCALE.trees[0]);
  expect(Math.max(...trees.map((p) => tall(p, 1)))).toBeLessThan(SCALE.trees[1]);
  expect(Math.min(...forest.map((p) => tall(p, 0)))).toBeGreaterThan(SCALE.forest[0]);
  expect(Math.max(...forest.map((p) => tall(p, 1)))).toBeLessThan(SCALE.forest[1]);
  expect(Math.min(...north.map((p) => tall(p, 0)))).toBeGreaterThan(SCALE.north[0]);
  expect(Math.max(...north.map((p) => tall(p, 1)))).toBeLessThan(SCALE.north[1]);
  PLANT_GEOMETRY.elder.near.computeBoundingBox();
  expect(Math.abs(PLANT_GEOMETRY.elder.near.boundingBox!.max.y - SCALE.elder)).toBeLessThan(1);
  PLANT_GEOMETRY.oak.near.computeBoundingBox();
  expect(Math.abs(PLANT_GEOMETRY.oak.near.boundingBox!.max.y - SCALE.oak)).toBeLessThan(0.5);
});

test('people, trees and rocks aside, solid plants are felt where they are drawn', () => {
  for (const kind of ['oak', 'birch', 'leafy', 'beech', 'copper', 'lime', 'cherry', 'elder', 'spruce', 'scots', 'bogpine', 'windPine', 'rowan', 'gorse', 'larch', 'dwarfPine', 'iceBlock', 'granite', 'graniteStack', 'elm', 'saxaul', 'slab'] as const) {
    PLANT_GEOMETRY[kind].near.computeBoundingBox();
    const s = PLANT_SHAPES[kind]!, box = PLANT_GEOMETRY[kind].near.boundingBox!;
    expect(Math.abs(box.max.y - s.top), kind).toBeLessThan(0.6);
    expect(Math.abs((box.max.x - box.min.x) / 2 - s.wide), kind).toBeLessThan(0.7);
    if (s.off) expect(Math.abs((box.max.x + box.min.x) / 2 - s.off), kind).toBeLessThan(0.3);
  }
});

test('the balloon is felt where it is drawn', () => {
  for (const [radius, height] of PROFILE) expect(Math.abs(outlineAt(ENVELOPE.low + height) - radius), `at ${height} m`).toBeLessThan(0.5);
});

test('houses are higher than any animal, and doors fit people', () => {
  for (const [id, s] of Object.entries(SPECIES)) if (!s.room) expect(top(buildAnimal(id, s).root) * (s.sizes?.[1] ?? 1), id).toBeLessThan(SCALE.eaves);
  expect(SPECIES.buck.size * 1.75).toBeCloseTo(SCALE.deer, 1);
  expect(top(buildAnimal('buck', { ...SPECIES.buck, antlers: false }).root)).toBeLessThan(SCALE.person * 1.5);
  expect(SCALE.door).toBeGreaterThan(SCALE.person * 1.1);
  expect(SCALE.eaves).toBeGreaterThan(SCALE.door * 1.5);
});

test('landmarks to be seen from afar stand clearly above the trees', () => {
  const low: LandmarkId[] = ['circle', 'bridge', 'boats', 'shepherd', 'waterMill', 'fairyRing', 'storkNest', 'witchHut', 'charcoal', 'stairway', 'woodcutters', 'runeStone', 'peatCutter', 'shipGraves', 'longhouse', 'cairn', 'mound', 'cabin', 'igloo', 'snowmen', 'fallenTrees', 'prayerFlags']; // for a closer look
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    if (!landmarkKind(id).blocks.length) continue; // lies on the ground
    if (!low.includes(id)) expect(heightOf(id), id).toBeGreaterThan(2 * SCALE.trees[1]);
    else expect(heightOf(id), id).toBeGreaterThan(2 * SCALE.person);
    expect(landmarkKind(id).blocks.length, id).toBeGreaterThan(0);
  }
});
