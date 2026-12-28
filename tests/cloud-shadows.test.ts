import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CLOUD_SHADOW } from '../src/data/light';
import { CloudShadows, withCloudShadows } from '../src/render/cloudShadows';
import type { Frame } from '../src/render/frame';
import { withHaze } from '../src/render/haze';

const frame = (x: number, z: number) => ({ x, z, dx: 0, dz: 0, gameDt: 0.01, reach: 2500, origin: { x: 0, z: 0 } }) as Frame;
const ball = [{ r: 8, along: 0, across: 0 }], east = { x: 1, z: 0 };

test('cloud shadows still fit the light shader of three.js', () => {
  const haze = withHaze(THREE.ShaderChunk).fog_pars_fragment, light = THREE.ShaderChunk.lights_fragment_begin;
  const [fog, lights] = withCloudShadows(haze, light);
  expect(fog).toContain('float underClouds()');
  expect(lights).toContain('directLight.color *= underClouds();');
  expect(() => withCloudShadows(haze, 'something else')).toThrow();
  expect(() => withCloudShadows('something else', light)).toThrow();
});

test('a shadow lies where the sunlight through the cloud meets the ground, also on a hill', () => {
  const s = new CloudShadows(), sun = { x: 0.48, y: 0.8, z: 0.36 }, x = 5300, y = 260, z = -800;
  expect(s.start(frame(5000, -1000), sun)).toBe(true);
  s.add(x, y, z, 3, east, ball);
  s.finish();
  for (const ground of [0, 60, 120]) {
    const t = (y - ground) / sun.y, gx = x - sun.x * t, gz = z - sun.z * t;
    expect(s.at(gx, ground, gz)).toBeCloseTo(CLOUD_SHADOW.takes, 1);
    expect(s.at(gx + 250, ground, gz)).toBe(0);
    expect(s.at(gx, ground, gz - 250)).toBe(0);
  }
});

test('low light throws none, and clouds far away do no harm', () => {
  const s = new CloudShadows(), high = { x: 0, y: 1, z: 0 };
  expect(s.start(frame(0, 0), { x: 0.98, y: 0.2, z: 0 })).toBe(false);
  expect(s.start(frame(0, 0), high)).toBe(true);
  for (const x of [2790, -2790, 9000, -9000]) s.add(x, 250, 0, 4, east, ball);
  s.finish();
  for (const x of [2799, -2799]) expect(s.at(x, 0, 0)).toBe(0); // the edge of the map stays lit, or the shadow would go on for ever
  expect(s.at(0, 0, 0)).toBe(0);
});
