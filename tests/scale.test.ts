import * as THREE from 'three';
import { expect, test } from 'vitest';
import { SPECIES } from '../src/data/animals';
import { ENVELOPE, PROFILE } from '../src/data/balloon';
import { BIOMES, SITES } from '../src/data/biomes';
import { PLANT_KINDS, PLANTS, type PlantKind } from '../src/data/plants';
import { LANDMARKS, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { buildAnimal } from '../src/render/animals/models';
import { BalloonView } from '../src/render/balloonView';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import { heightOf } from '../src/sim/landmarks';
import { outlineAt } from '../src/sim/obstacles';
import { Simulation } from '../src/sim/simulation';

const top = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).max.y;

test('the reference sizes are those of the models', () => {
  const view = new BalloonView(new THREE.Scene(), new Simulation('scale'));
  expect(Math.abs(top(view.pilot) - 0.1 - SCALE.person)).toBeLessThan(0.15); // stands on the floor of the basket
  const plantTop = (kind: PlantKind) => { const g = PLANT_GEOMETRY[kind].near; g.computeBoundingBox(); return g.boundingBox!.max.y; };
  const grown = [...BIOMES, ...SITES.flatMap((s) => s.cover ?? [])].flatMap((c) => c.big);
  for (const group of ['trees', 'north', 'forest'] as const) {
    const all = grown.filter((p) => PLANTS[p.kind].tall === group);
    expect(Math.min(...all.map((p) => plantTop(p.kind) * p.size[0])), group).toBeGreaterThan(SCALE[group][0]);
    expect(Math.max(...all.map((p) => plantTop(p.kind) * p.size[1])), group).toBeLessThan(SCALE[group][1]);
  }
  expect(Math.abs(plantTop('elder') - SCALE.elder)).toBeLessThan(1);
  expect(Math.abs(plantTop('oak') - SCALE.oak)).toBeLessThan(0.5);
});

test('solid plants are felt where they are drawn', () => {
  for (const kind of PLANT_KINDS.filter((k) => PLANTS[k].shape)) {
    PLANT_GEOMETRY[kind].near.computeBoundingBox();
    const s = PLANTS[kind].shape!, box = PLANT_GEOMETRY[kind].near.boundingBox!;
    expect(Math.abs(box.max.y - s.top), kind).toBeLessThan(0.6);
    expect(Math.abs((box.max.x - box.min.x) / 2 - s.wide), kind).toBeLessThan(0.7);
    if (s.off) expect(Math.abs((box.max.x + box.min.x) / 2 - s.off), kind).toBeLessThan(0.35);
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
  const low: LandmarkId[] = ['circle', 'bridge', 'boats', 'shepherd', 'waterMill', 'fairyRing', 'storkNest', 'witchHut', 'charcoal', 'stairway', 'woodcutters', 'runeStone', 'peatCutter', 'shipGraves', 'longhouse', 'cairn', 'mound', 'cabin', 'igloo', 'snowmen', 'fallenTrees', 'prayerFlags', 'fishingHut', 'ferry', 'shipwreck']; // for a closer look
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    if (!landmarkKind(id).blocks.length) continue; // lies on the ground
    if (!low.includes(id)) expect(heightOf(id), id).toBeGreaterThan(2 * SCALE.trees[1]);
    else expect(heightOf(id), id).toBeGreaterThan(2 * SCALE.person);
    expect(landmarkKind(id).blocks.length, id).toBeGreaterThan(0);
  }
});
