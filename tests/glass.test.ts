import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { AnimalView } from '../src/render/animalView';
import { CameraRig } from '../src/render/cameraRig';
import { Chunks } from '../src/render/chunks';
import type { Frame } from '../src/render/frame';
import { toFirst, toLand } from '../src/sim/sight';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const sim = new Simulation('glass'), b = sim.balloon;
sim.teleport(b.x, b.z, 90);
const frame = (x = b.x, z = b.z): Frame => ({ dt: 1 / 60, t: 0, gameDt: 1 / 60, alpha: 1, x, y: b.y, z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight: 1, reach: 2500, calm: false });
const open = (pitch = 0.4) => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.3, 4000), rig = new CameraRig(camera, sim);
  rig.setView('basket');
  rig.pitch = pitch;
  rig.toggleGlass();
  rig.update(frame());
  return { rig, camera, glass: rig.glass };
};
const gap = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const head = { x: b.x, y: b.y + 1.95, z: b.z };

describe('sight', () => {
  test('a ray down meets the land where it lies', () => {
    const down = toLand(sim, head, { x: 0, y: -1, z: 0 }, 2500);
    expect(down).toBeCloseTo(head.y - sim.land.surface(b.x, b.z), 0);
    expect(toFirst(sim, head, { x: 0, y: -1, z: 0 }, 2500)!).toBeLessThanOrEqual(down!);
  });
  test('a ray up meets nothing', () => {
    expect(toFirst(sim, head, { x: 0, y: 1, z: 0 }, 2500)).toBeNull();
  });
});

describe('looking glass', () => {
  test('magnifies from the basket, between its least and most, and the other views do not', () => {
    const { rig, glass, camera } = open(), larger = () => Math.tan((25 * Math.PI) / 180) / Math.tan((camera.fov * Math.PI) / 360);
    expect(larger()).toBeCloseTo(CFG.glass.zoom.start, 3);
    for (const [factor, limit] of [[0.8, CFG.glass.zoom.most], [1.25, CFG.glass.zoom.least]]) {
      for (let i = 0; i < 9; i++) rig.zoomBy(factor);
      expect(glass.zoom).toBe(limit);
      for (let i = 0; i < 120; i++) rig.update(frame());
      expect(larger()).toBeCloseTo(limit, 2);
      expect(gap(rig.eye, head)).toBeLessThan(1.5);
    }
    rig.nextView();
    rig.update(frame());
    expect(camera.fov).toBeCloseTo(50);
  });

  test('leads to the camera when that is one of the views, and from there outside', () => {
    const { rig } = open(), seen = Array.from({ length: 4 }, () => (rig.nextView(true), rig.view));
    expect(seen).toEqual(['camera', 'balloon', 'basket', 'glass']);
  });

  test('stays on a place while the balloon drifts', () => {
    const { rig, glass } = open(), at = { ...glass.held! };
    if (glass.animal) return expect.fail('choose a seed without an animal here');
    const yaw = rig.yaw;
    for (let i = 1; i <= 120; i++) rig.update(frame(b.x + i / 6, b.z));
    expect(gap(glass.held!, at)).toBeLessThan(4);
    const to = gap(glass.eye, at), off = gap({ x: glass.eye.x + glass.dir.x * to, y: glass.eye.y + glass.dir.y * to, z: glass.eye.z + glass.dir.z * to }, at);
    expect(off).toBeLessThan(4);
    expect(rig.yaw).not.toBeCloseTo(yaw, 2);
  });

  test('keeps its direction while following is turned off, and follows again after', () => {
    const { rig, glass } = open(), { yaw, pitch } = glass;
    glass.follow(false);
    for (let i = 1; i <= 120; i++) rig.update(frame(b.x + i / 6, b.z));
    expect([glass.yaw, glass.pitch]).toEqual([yaw, pitch]);
    const to = gap(glass.eye, glass.held!); // still knows what it shows, for the detail there
    expect(gap({ x: glass.eye.x + glass.dir.x * to, y: glass.eye.y + glass.dir.y * to, z: glass.eye.z + glass.dir.z * to }, glass.held!)).toBeLessThan(4);
    glass.follow(true);
    for (let i = 120; i <= 240; i++) rig.update(frame(b.x + i / 6, b.z));
    expect(glass.yaw).not.toBeCloseTo(yaw, 2);
  });

  test('takes hold of an animal near the middle and follows it', () => {
    const { rig, glass } = open(0.6), herd = [...sim.wildlife.herds][0] ?? null;
    expect(herd).not.toBeNull();
    const a = herd.all[0], place = { x: a.x, z: a.z, px: a.px, pz: a.pz }, at = { ...glass.held! };
    // put it where the glass looks
    Object.assign(a, { x: at.x, z: at.z, px: at.x, pz: at.z });
    rig.cut();
    rig.update(frame());
    expect(glass.animal).not.toBeNull();
    const held = glass.animal!, beside = { x: glass.held!.x - held.x, z: glass.held!.z - held.z };
    for (let i = 0; i < 300; i++) {
      held.px = held.x += 0.03;
      rig.update(frame());
    }
    expect(Math.hypot(glass.held!.x - held.x - beside.x, glass.held!.z - held.z - beside.z)).toBeLessThan(0.1); // stays where it was in the picture
    Object.assign(a, place);
  });

  test('G goes back to the view it came from', () => {
    const { rig } = open();
    rig.toggleGlass();
    expect(rig.view).toBe('basket');
    rig.setView('balloon');
    rig.toggleGlass();
    rig.toggleGlass();
    expect(rig.view).toBe('balloon');
  });

  test('changing the view keeps the same thing in the middle of the picture', () => {
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.3, 4000), rig = new CameraRig(camera, sim), dir = new THREE.Vector3();
    /** What is in the middle, seen past the balloon; null for the sky, or a branch at the basket. */
    const middle = () => {
      rig.update(frame());
      camera.getWorldDirection(dir);
      const eye = rig.eye.clone(), from = eye.clone();
      if (rig.view === 'balloon') from.addScaledVector(dir, Math.hypot(eye.x - b.x, eye.z - b.z) / Math.hypot(dir.x, dir.z));
      const d = toFirst(sim, from, dir, 2500);
      return { dir: dir.clone(), eye, at: d === null || d < 6 ? null : from.addScaledVector(dir, d) };
    };
    const above = b.y;
    for (const high of [above, sim.land.surface(b.x, b.z)]) for (const pitch of [-1.4, -0.9, -0.4, 0.3, 0.8]) {
      b.y = high;
      rig.showBalloon(0.7, pitch);
      let last = middle();
      for (const change of [() => rig.nextView(), () => rig.nextView(), () => rig.nextView(), () => rig.toggleGlass(), () => rig.toggleGlass()]) {
        change();
        const now = middle();
        expect(now.dir.angleTo(last.at ? last.at.clone().sub(now.eye) : last.dir), `${rig.view} at pitch ${pitch}, ${b.y} m high`).toBeLessThan(0.02);
        last = now;
      }
    }
    b.y = above;
  });

  test('aims all around without trouble', () => {
    const { rig } = open();
    for (let i = 0; i < 400; i++) {
      rig.turn(0.1, i % 40 < 20 ? 0.05 : -0.05);
      rig.update(frame());
      for (const v of [rig.eye.x, rig.eye.y, rig.eye.z, rig.yaw, rig.pitch]) expect(Number.isFinite(v)).toBe(true);
      expect(rig.eye.y).toBeGreaterThan(sim.land.surface(rig.eye.x, rig.eye.z) + 1);
    }
  });
});

test('land in the glass gets the detail of land so many times closer, and only there', () => {
  const scene = new THREE.Scene(), chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 });
  const S = CFG.world.chunk, { x, z } = b, view = 1500;
  const all = (chunks as unknown as { chunks: Map<string, { cx: number; cz: number; near?: unknown }> }).chunks;
  const fine = () => [...all.values()].filter((c) => c.near).map(({ cx, cz }) => ({ d: Math.hypot((cx + 0.5) * S - x, (cz + 0.5) * S - z), aside: Math.abs((cz + 0.5) * S - z) }));
  chunks.grow(x, z, Infinity, view);
  const before = fine();
  expect(Math.max(...before.map((c) => c.d))).toBeLessThan(CFG.world.near);
  chunks.grow(x, z, Infinity, view, { closer: 4, x: x + 1000, z, half: 0.12 });
  const added = fine().filter((c) => c.d >= CFG.world.near);
  expect(Math.max(...added.map((c) => c.d))).toBeGreaterThan(1200);
  expect(Math.max(...added.map((c) => c.aside))).toBeLessThan(1500 * 0.12 + S * 0.71 + 1);
  expect(added.length).toBeLessThan(40);
  // without the glass all is as before
  chunks.grow(x, z, Infinity, view);
  expect(Math.max(...fine().map((c) => c.d))).toBeLessThan(CFG.world.near + CFG.world.slack);
});

test('herds are met far away, but only drawn there in the glass, and at full size at once', () => {
  const { appear, vanish, shows } = CFG.animals, s = new Simulation('glass'), scene = new THREE.Scene(), view = new AnimalView(scene, s), at = s.balloon;
  s.teleport(at.x, at.z, 90);
  const far = [...s.wildlife.herds].map((h) => Math.hypot(h.all[0].x - at.x, h.all[0].z - at.z));
  expect(Math.max(...far)).toBeGreaterThan(shows);
  s.wildlife.herds.clear();
  const [a] = s.wildlife.add(at.x + appear - 40, at.z, ['buck'], () => 0.5).all.length ? [...s.wildlife.herds][0].all : [];
  expect(a).toBeDefined();
  const f: Frame = { ...frame(at.x, at.z), y: at.y }, size = () => {
    scene.updateMatrixWorld();
    let most = 0;
    const m = new THREE.Matrix4();
    scene.traverse((o) => {
      if (!(o instanceof THREE.InstancedMesh) || !o.castShadow) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        most = Math.max(most, m.getMaxScaleOnAxis());
      }
    });
    return most;
  };
  view.update(f);
  expect(size()).toBe(0);
  view.update({ ...f, glass: { closer: 2, x: a.x, z: a.z, half: 0.2 } });
  expect(size()).toBeGreaterThan(0.8);
  view.update(f);
  expect(size()).toBe(0);
  expect(vanish).toBeLessThanOrEqual(shows * CFG.glass.zoom.least);
});
