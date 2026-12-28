import * as THREE from 'three';
import { expect, test } from 'vitest';
import { WEATHER } from '../src/data/windAndWeather';
import { dither, setDither } from '../src/render/dither';
import { beamsAt } from '../src/render/sunbeams';
import { hitsEnvelope, passes } from '../src/render/sunFlare';

test('sunbeams need broken clouds and a sun that is up', () => {
  expect(beamsAt(WEATHER.cloudy, 0.4)).toBeGreaterThan(0.9);
  for (const id of ['clear', 'rain', 'storm', 'mist'] as const) expect(beamsAt(WEATHER[id], 0.4), id).toBeLessThan(0.05);
  expect(beamsAt(WEATHER.cloudy, 0.05)).toBe(0);
  expect(beamsAt(WEATHER.cloudy, 0.9)).toBeLessThan(beamsAt(WEATHER.cloudy, 0.4));
});

test('the envelope hides the sun only where it is in the way', () => {
  const balloon = { x: 100, y: 50, z: -30 }, way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize(), outside = new THREE.Vector3(100, 58, 4);
  expect(hitsEnvelope(balloon, outside, way(0, 0, -1))).toBe(true);
  expect(hitsEnvelope(balloon, outside, way(0, 0, 1))).toBe(false); // behind the eye
  expect(hitsEnvelope(balloon, outside, way(0.4, 0, -1))).toBe(false);
  const basket = new THREE.Vector3(100, 51.7, -30);
  expect(hitsEnvelope(balloon, basket, way(0, 1, 0.1))).toBe(true);
  expect(hitsEnvelope(balloon, basket, way(0, 0.15, 1))).toBe(false);
  expect(passes(outside, way(0, 0, -1), 100, 58, -30, 4, 4)).toBeCloseTo(0);
});

test('dithering can be switched off', () => {
  setDither(true);
  expect(dither.x).toBeGreaterThan(0);
  setDither(false);
  expect(dither.x).toBe(0);
});
