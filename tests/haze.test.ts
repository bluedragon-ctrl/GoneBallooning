import * as THREE from 'three';
import { expect, test } from 'vitest';
import { WEATHER } from '../src/data/weather';
import { mistAt, withHaze } from '../src/render/haze';

test('haze still fits the fog shader of three.js', () => {
  const chunks = withHaze(THREE.ShaderChunk);
  expect(chunks.fog_vertex).toContain('vFogWay =');
  expect(chunks.fog_fragment).toContain('glowAround(');
  expect(() => withHaze({ ...THREE.ShaderChunk, fog_fragment: 'something else' })).toThrow();
});

test('low mist gathers at night, is thickest at dawn and gone from late morning to evening', () => {
  const calm = WEATHER.clear.wind, at = (h: number) => mistAt(h, calm);
  expect(at(5)).toBe(1);
  expect(at(23)).toBeGreaterThan(0);
  expect(at(23)).toBeLessThan(at(2));
  expect(at(23.99)).toBeCloseTo(at(0), 2); // no jump at midnight
  expect(at(8.5)).toBeLessThan(at(7));
  for (const h of [10, 13, 17, 19.9]) expect(at(h)).toBe(0);
});

test('wind keeps low mist away', () => {
  expect(mistAt(5, WEATHER.rain.wind)).toBeLessThan(mistAt(5, WEATHER.cloudy.wind));
  expect(mistAt(5, WEATHER.storm.wind)).toBe(0);
});
