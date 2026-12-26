import * as THREE from 'three';
import { expect, test } from 'vitest';
import '../src/render/stage';
import { landmarkKind } from '../src/data/landmarks';
import type { Frame } from '../src/render/frame';
import { FireView } from '../src/render/fireView';
import { toWorld } from '../src/sim/landmarks';
import { Simulation } from '../src/sim/simulation';

test('flames stand where the landmark has its fire, bend with the wind, and light up the air only at night', () => {
  const s = new Simulation('1');
  const l = [6000, 15000].flatMap((r) => s.landmarks.around(0, 0, r)).find((v) => v.kind === 'woodcutters')!;
  const [fire] = landmarkKind(l.kind).fires!, [x, z] = toWorld(l, fire.x, fire.z);
  const frame = (daylight: number) => ({ dt: 9, t: 1, gameDt: 0.1, calm: true, daylight, reach: 2500, x: l.x, y: 60, z: l.z, dx: 0, dz: 0, alpha: 1, origin: { x: 0, z: 0 } }) as Frame;
  const scene = new THREE.Scene(), view = new FireView(scene, s), [flames, lights] = scene.children as THREE.InstancedMesh[];
  view.update(frame(0));
  const m = new THREE.Matrix4(), w = { x: 0, y: 0, z: 0 };
  flames.getMatrixAt(0, m);
  const foot = new THREE.Vector3().applyMatrix4(m), tip = new THREE.Vector3(0, 1, 0).applyMatrix4(m).sub(foot);
  expect(Math.hypot(foot.x - x, foot.z - z)).toBeLessThan(0.01);
  s.windAt(x, z, l.y + 1, w);
  expect(tip.y).toBeGreaterThan(0.3);
  expect((tip.x * w.x + tip.z * w.z) / Math.hypot(tip.x, tip.z) / Math.hypot(w.x, w.z)).toBeGreaterThan(0.98);
  expect(lights.count).toBe(view.count);
  view.update(frame(1));
  expect([flames.count, lights.count]).toEqual([view.count, 0]);
});
