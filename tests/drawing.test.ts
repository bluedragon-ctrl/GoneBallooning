import { landmarkKind, LANDMARKS, type LandmarkId } from '../src/data/landmarks';
import { blocksGeometry } from '../src/render/landmarkModels';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { SPECIES } from '../src/data/animals';
import { AnimalView } from '../src/render/animalView';
import * as small from '../src/render/animals/birds';
import { buildAnimal } from '../src/render/animals/models';
import { Chunks } from '../src/render/chunks';
import { Crowd } from '../src/render/crowd';
import type { Frame } from '../src/render/frame';
import { part, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import { withSoftShadows } from '../src/render/softShadows';
import { unseen } from '../src/render/unseen';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const instanced = (scene: THREE.Object3D) => {
  const out: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) out.push(o); });
  return out;
};

test('blocks of far land hold every plant exactly once, where it grows', () => {
  const sim = new Simulation('blocks'), scene = new THREE.Scene(), origin = { x: 0, z: 0 }, { x, z } = sim.balloon;
  const chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), origin), S = 180, view = 1500;
  chunks.grow(x, z, Infinity, view);
  const drawnFar = () => {
    scene.updateMatrixWorld();
    const all: [number, number][] = [], m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (const mesh of instanced(scene)) if (mesh.instanceColor) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      p.setFromMatrixPosition(m.premultiply(mesh.matrixWorld));
      const d = Math.hypot((Math.floor(p.x / S) + 0.5) * S - x, (Math.floor(p.z / S) + 0.5) * S - z);
      if (d < 800 || d > view) continue; // land stays a little past the view
      all.push([p.x, p.z]);
    }
    return all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  const all = drawnFar(), expected: [number, number][] = [];
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    const cx = Math.floor(x / S) + i, cz = Math.floor(z / S) + j, d = Math.hypot((cx + 0.5) * S - x, (cz + 0.5) * S - z);
    if (d < 800 || d > view) continue;
    for (const q of sim.plants.list(cx, cz, 'big')) expected.push([cx * S + q.lx, cz * S + q.lz]);
  }
  expect(expected.length).toBeGreaterThan(500);
  expect(all.length).toBe(expected.length);
  const missing = expected.filter(([px, pz]) => !all.some((q) => Math.abs(q[0] - px) < 0.05 && Math.abs(q[1] - pz) < 0.05));
  expect(missing).toEqual([]);

  // flying away and back leaves the same land, and far fewer things to draw than chunks have kinds of plants
  for (const d of [400, 900, 300, 0]) chunks.grow(x + d, z, Infinity, view);
  expect(drawnFar()).toEqual(all);
  expect(scene.children.length).toBeLessThan(chunks.count / 2);
});

test('a crowd draws every part of every model, also when it grows', () => {
  const scene = new THREE.Scene(), crowd = new Crowd(scene, new THREE.MeshBasicMaterial(), true);
  for (const herd of [40, 3]) {
    crowd.start();
    for (let i = 0; i < herd; i++) {
      const { root } = buildAnimal('doe', SPECIES.doe);
      root.position.set(i, 0, 0);
      crowd.add(root);
    }
    crowd.finish();
    const parts = instanced(scene);
    expect(parts.length).toBe(4); // body, neck, front and back leg
    expect(parts.reduce((n, m) => n + m.count, 0)).toBe(herd * 6);
    const m = new THREE.Matrix4();
    parts.find((p) => p.count === herd)!.getMatrixAt(herd - 1, m);
    expect(Math.abs(m.elements[12] - (herd - 1))).toBeLessThan(1);
  }
});

test('the bounds of a crowd hold all its models, so that none is skipped while it is in view', () => {
  const scene = new THREE.Scene(), crowd = new Crowd(scene, new THREE.MeshBasicMaterial(), true);
  for (const places of [[0, 5], [300, -200]]) { // they move on, and the bounds follow
    crowd.start();
    for (const x of places) {
      const { root } = buildAnimal('doe', SPECIES.doe);
      root.position.x = x;
      crowd.add(root);
    }
    crowd.finish();
    for (const m of instanced(scene)) {
      expect(m.frustumCulled).toBe(true);
      for (const x of places) expect(m.boundingSphere!.distanceToPoint(new THREE.Vector3(x, 1, 0))).toBeLessThan(1);
    }
  }
});

const watch = (daylight: number, ...ids: string[]) => {
  const sim = new Simulation('watched animals'), scene = new THREE.Scene(), { x, y, z } = sim.balloon, view = new AnimalView(scene, sim);
  sim.wildlife.herds.clear();
  const all = ids.map((id, i) => sim.wildlife.add(x + 20 + i * 12, z, [id], () => 0.5).all[0]);
  const f: Frame = { dt: 1 / 60, t: 0, gameDt: 1 / 60, alpha: 1, x, y, z, dx: 0, dz: 0, origin: { x, z }, daylight, reach: 2500, calm: false };
  return { sim, scene, view, all, f };
};

test('each animal that shines has a light of its own', () => {
  for (const [daylight, lights] of [[0, 2], [1, 0]]) {
    const { scene, view, f } = watch(daylight, 'pooka', 'moonHare');
    view.update(f);
    const halos = instanced(scene).find((m) => m.instanceColor)!, colors = [0, 1].map((i) => { const c = new THREE.Color(); halos.getColorAt(i, c); return c.r > c.b; });
    expect(halos.count).toBe(lights);
    if (lights) expect(colors).toEqual([true, false]); // golden, then blue
  }
});

test('far animals grow as they appear and shrink before they vanish, near ones are simply there', () => {
  const { sim, scene, view, all: [buck], f } = watch(1, 'buck'), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const size = (a = buck) => { const [body] = instanced(scene).filter((q) => q.count); return body ? (body.getMatrixAt(0, m), v.setFromMatrixScale(m).x / a.size) : 0; };
  view.update(f);
  expect(size()).toBeCloseTo(1);
  buck.x = buck.px = f.x + 416;
  view.update(f);
  expect(size()).toBeLessThan(0.1);

  const [other] = (sim.wildlife.herds.clear(), sim.wildlife.add(f.x + 40, f.z, ['buck'], () => 0.5).all);
  other.x = other.px = f.x + 250;
  view.update(f);
  expect(size(other)).toBeLessThan(0.1);
  for (let i = 0; i < 120; i++) view.update(f);
  expect(size(other)).toBeCloseTo(1);
});

test('legs do not jump when an animal begins to run', () => {
  const { scene, view, all: [buck], f } = watch(1, 'buck'), m = new THREE.Matrix4(), e = new THREE.Euler();
  const legs = () => instanced(scene).filter((q) => q.count === 2).flatMap((q) => [0, 1].map((i) => { q.getMatrixAt(i, m); return e.setFromRotationMatrix(m, 'YZX').z; }));
  for (let stride = 0; stride < 6; stride += 0.5) {
    Object.assign(buck, { state: 'run', stride, speed: 5.4 });
    for (let i = 0; i < 60; i++) view.update(f);
    const before = legs();
    buck.speed = 5.6;
    view.update(f);
    legs().forEach((a, i) => expect(Math.abs(a - before[i])).toBeLessThan(0.3));
  }
});

test('soft shadows still fit the shader of three.js', () => {
  const chunk = withSoftShadows(THREE.ShaderChunk.shadowmap_pars_fragment);
  expect(chunk.match(/softSunShadow\(/g)).toHaveLength(2);
  expect(() => withSoftShadows('something else')).toThrow();
});

test('only facets that lie completely inside a closed part are left out', () => {
  const cube = (size: number, x = 0) => part(new THREE.BoxGeometry(size, size, size), '#ffffff', { at: [x, 0, 0] }), hidden = (...parts: Parameters<typeof unseen>[0]) => unseen(parts).filter(Boolean).length;
  expect(hidden(cube(3), cube(1))).toBe(12);
  expect(hidden(cube(3), cube(1, 5))).toBe(0);
  expect(hidden(cube(3), cube(1, 1.5))).toBe(2); // the four sides between stick out halfway
  expect(hidden(part(new THREE.CylinderGeometry(3, 3, 3, 8, 1, true), '#ffffff'), cube(1))).toBe(0);
});

test('plants keep their outline when they are drawn with fewer facets', () => {
  const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute), facets = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
  for (const [kind, { near, mid, far }] of Object.entries(PLANT_GEOMETRY)) {
    expect(facets(near), kind).toBeLessThanOrEqual(500);
    expect(facets(far), kind).toBeLessThanOrEqual(108);
    if (mid === near) continue;
    expect(facets(mid), kind).toBeLessThan(facets(near) / 2);
    const a = box(near), b = box(mid);
    expect(Math.abs(a.max.y - b.max.y), kind + ' top').toBeLessThan(0.5);
    expect(Math.abs((a.max.x - a.min.x - b.max.x + b.min.x) / 2), kind + ' width').toBeLessThan(0.8);
  }
});

test('trees are drawn in the version for their distance, give or take a chunk', () => {
  const sim = new Simulation('versions'), scene = new THREE.Scene(), { x, z } = sim.balloon, { near: NEAR, mid: MID, slack, chunk } = CFG.world, off = slack + chunk * 0.71;
  let i = 1, wx = x, wz = z;
  while (sim.land.nameAt(wx, wz) !== 'Wild wood' && i < 20000) [wx, wz] = [x + Math.cos(i * 2.4) * 60 * Math.sqrt(i), z + Math.sin(i++ * 2.4) * 60 * Math.sqrt(i)];
  new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 }).grow(wx, wz, Infinity, 1100);
  scene.updateMatrixWorld(true);
  const at = new THREE.Matrix4(), seen = { mid: 0, far: 0 };
  for (const m of instanced(scene).filter((q) => q.instanceColor)) for (const g of Object.values(PLANT_GEOMETRY)) for (const v of ['mid', 'far'] as const) {
    if (g.mid === g.near || g.far === g.near || m.geometry !== g[v]) continue;
    for (let k = 0; k < m.count; k++) {
      m.getMatrixAt(k, at);
      const d = Math.hypot(at.elements[12] + m.matrixWorld.elements[12] - wx, at.elements[14] + m.matrixWorld.elements[14] - wz);
      if (d < (v === 'mid' ? NEAR : MID) - off || d > (v === 'mid' ? MID + off : Infinity)) throw new Error(`${v} at ${d}`);
      seen[v]++;
    }
  }
  expect(seen.mid).toBeGreaterThan(50);
  expect(seen.far).toBeGreaterThan(50);
});

test('no tree casts a square shadow from afar, under a high sun', () => {
  for (const [kind, { far, farShadow }] of Object.entries(PLANT_GEOMETRY)) {
    if (farShadow === far) continue;
    const p = farShadow.attributes.position, xs = Array.from({ length: p.count }, (_, i) => p.getX(i)), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const corners = new Set(xs.flatMap((x, i) => (Math.hypot(x - mid, p.getZ(i)) > 0.1 ? [Math.round(Math.atan2(p.getZ(i), x - mid) * 5)] : [])));
    expect(corners.size, kind).toBeGreaterThanOrEqual(5);
    expect(p.count / 3, kind).toBeLessThanOrEqual(16);
  }
});

test('plants whose shadow has a geometry of its own cast it once, with fewer facets than they are drawn with', () => {
  const sim = new Simulation('shade'), scene = new THREE.Scene(), { x, z } = sim.balloon;
  new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 }).grow(x, z, Infinity, 1000);
  const facets = (m: THREE.InstancedMesh) => m.geometry.attributes.position.count / 3, all = instanced(scene), seen = new THREE.Layers();
  const drawn = all.filter((m) => m.instanceColor), casters = all.filter((m) => !m.layers.test(seen));
  expect(casters.length).toBeGreaterThan(20);
  for (const c of casters) {
    const of = drawn.filter((m) => m.instanceMatrix === c.instanceMatrix);
    expect(of.length).toBe(1);
    expect([c.castShadow, of[0].castShadow]).toEqual([true, false]);
    expect(facets(c)).toBeLessThan(facets(of[0]));
  }
});

test('every plant lies within the bounds of its mesh, wherever the land lies', () => {
  const sim = new Simulation('bounds'), scene = new THREE.Scene(), { x, z } = sim.balloon, p = new THREE.Vector3(), m = new THREE.Matrix4();
  new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 }).grow(x, z, Infinity, 1200);
  for (const mesh of instanced(scene)) if (mesh.instanceColor) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    const { min, max } = mesh.geometry.boundingBox!;
    for (const h of [min.y, max.y]) expect(mesh.boundingSphere!.containsPoint(p.set(0, h, 0).applyMatrix4(m))).toBe(true);
  }
});

test('land built in pieces over many frames is the same as land built at once', () => {
  const build = (budget: number) => {
    const sim = new Simulation('pieces'), scene = new THREE.Scene(), { x, z } = sim.balloon, chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 });
    let calls = 0;
    const grow = (dx: number) => {
      do {
        chunks.grow(x + dx, z, budget, 700);
        sim.land.at(x + 3000 - calls, z); // the simulation uses the land in between
        if (chunks.busy) expect(chunks.ready).toBeLessThanOrEqual(700);
      } while (++calls < 1e5 && (chunks.busy || chunks.ready < 700));
    };
    for (const dx of [0, 500]) grow(dx);
    for (let i = 0; i < 5000; i++) chunks.grow(x + 500, z, budget, 700); // also what only changes its detail
    scene.updateMatrixWorld(true);
    const all: string[] = [];
    scene.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      const a = (m instanceof THREE.InstancedMesh ? m.instanceMatrix : m.geometry.attributes.position).array;
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum += a[i] * ((i % 97) + 1);
      all.push([m.matrixWorld.elements[12], m.matrixWorld.elements[14], a.length, Math.round(sum)].join(' '));
    });
    return { calls, count: chunks.count, all: all.sort() };
  };
  const once = build(Infinity), pieces = build(0);
  expect(pieces.calls).toBeGreaterThan(20 * once.calls);
  expect(pieces.count).toBe(once.count);
  expect(pieces.all).toEqual(once.all);
});

test('land built behind the starting screen is drawn once it leaves, and is the same as land built at once', () => {
  const build = (start: boolean) => {
    const sim = new Simulation('opening'), scene = new THREE.Scene(), { x, z } = sim.balloon, chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 });
    let hidden = 0;
    if (start) {
      do chunks.grow(x, z, 0, 700, undefined, false);
      while (chunks.ready < 700);
      hidden = scene.children.length;
    }
    chunks.grow(x, z, Infinity, 1000);
    let points = 0;
    scene.traverse((m) => { if (m instanceof THREE.Mesh) points += m.geometry.attributes.position.count * (m instanceof THREE.InstancedMesh ? m.count : 1); });
    return { hidden, shown: scene.children.length, count: chunks.count, points };
  };
  const once = build(false), after = build(true);
  expect(after.hidden).toBeLessThan(after.shown);
  expect(after).toEqual({ ...once, hidden: after.hidden });
});

/** Common landmarks that may have more than 1000 facets, and what for. */
const LANDMARK_LIMITS: Readonly<Record<string, readonly [number, string]>> = {
  bridge: [2450, 'five round arches, pointed piers and a humped road'],
  abbey: [2050, 'pointed window arch, broken edges and ivy'],
  runeStone: [2150, 'carved runes and a ship, each stroke a piece that glows'],
  woodcutters: [1900, 'a whole camp: cabin, stacks of round timber, trestle and fire'],
  cabin: [1600, 'log walls, loaded roof, sledge and lantern'],
  spires: [1300, 'seventeen crystals, each with cut points'],
};
test('common landmarks stay cheap, as they are the most often drawn', () => {
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const k = landmarkKind(id);
    if (k.rarity !== 'common') continue;
    const n = [blocksGeometry(k.blocks, k.crowns, k.logs), ...(k.glow?.blocks.length ? [blocksGeometry(k.glow.blocks)] : [])].reduce((sum, g) => sum + g.getAttribute('position').count / 3, 0);
    expect(n, id).toBeLessThanOrEqual(LANDMARK_LIMITS[id]?.[0] ?? 1000);
  }
});

/** Birds that may have more than 300 facets, and what for. */
const BIRDS: Readonly<Record<string, readonly [number, string]>> = {
  cock: [340, 'a tail and comb of its own, and one in a village'],
  capercaillie: [350, 'raised fan'], blackcock: [335, 'tail like a lyre'], cob: [315, 'raised wings'], bustard: [315, 'bars and whiskers'], owl: [345, 'face'],
};
test('no bird is much finer or plainer than the others', () => {
  const inside = (o?: THREE.Object3D) => { let n = 0; o?.traverse((m) => { if (m instanceof THREE.Mesh) n += m.geometry.attributes.position.count / 3; }); return n; };
  const count = (...parts: Part[][]) => parts.flat().reduce((n, p) => n + p.pos.length / 9, 0);
  const shown: [string, number][] = [];
  for (const [id, s] of Object.entries(SPECIES)) if (s.flies || s.body === 'swan') {
    const m = buildAnimal(id, s);
    for (const figure of [m.body, m.leap, m.shows]) if (figure) shown.push([id, inside(figure)]);
  }
  expect(shown.length).toBeGreaterThan(25);
  for (const sits of [true, false]) {
    const o = small.owl(sits), beats = (wing: Part[]) => (sits ? [] : [...wing, ...wing]);
    shown.push(['owl', count(o.body, o.head, o.eyes, beats(small.owlWing()))], ['jay', count(small.jay(sits), beats(small.jayWing()))], ['raven', count(small.raven(sits), beats(small.ravenWing()))]);
  }
  shown.push(['skylark', count(small.skylark(), small.skylarkWing(), small.skylarkWing())], ['eagle', count(small.eagle())], ['buzzard', count(small.buzzard())], ['stork', count(small.storkGliding())]);
  for (const [id, n] of shown) {
    expect(n, id).toBeLessThanOrEqual(BIRDS[id]?.[0] ?? 300);
    expect(n, id).toBeGreaterThanOrEqual(170);
  }
});
