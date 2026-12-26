import * as THREE from 'three';
import { expect, test } from 'vitest';
import { WEATHER } from '../src/data/windAndWeather';
import { BIOMES, MARSH } from '../src/data/biomes';
import type { Frame } from '../src/render/frame';
import { CELL, GroundMist, mistOn, SPAN } from '../src/render/groundMist';
import { mistAt, withHaze } from '../src/render/haze';
import { Simulation } from '../src/sim/simulation';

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

test('low mist lies on the ground in the woods and on the heath, and at water level elsewhere', () => {
  const { land } = new Simulation('mist'), seen = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const x = 150 * Math.sqrt(i) * Math.cos(i * 2.4), z = 150 * Math.sqrt(i) * Math.sin(i * 2.4), l = land.at(x, z), h = l.h, k = l.biome.findIndex((v) => v > 0.97);
    if (k < 0 || h < 5 || l.site[MARSH] > 0) continue; // marshes have more, see marshes.test.ts
    const { name, mist } = BIOMES[k], [level, strength] = mistOn(land, x, z);
    seen.add(name);
    expect(Math.abs(level - (mist ? h : 0)), name).toBeLessThan(0.05 * h);
    expect(strength, name).toBeCloseTo(mist ?? 1, 1);
  }
  for (const name of ['Wild wood', 'Pine forest', 'Heath', 'Meadow']) expect(seen).toContain(name);
});

test('the map of low mist keeps up with a long flight', () => {
  const { land } = new Simulation('mist'), flown = new GroundMist(land), fresh = new GroundMist(land);
  const f = { x: 0, z: 0, origin: { x: 0, z: 0 } } as Frame, a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
  flown.fill(0, 0);
  for (let i = 0; i < 6000; i++) { // 100 seconds at 40 m/s
    f.x -= 0.6;
    f.z += 0.3;
    flown.update(f, f);
  }
  fresh.fill(f.x, f.z);
  const near = SPAN / 2 - 5 * CELL; // points at the rim have neighbours from the other side of the map
  for (let i = 0; i < 400; i++) {
    const r = near * Math.sqrt(i / 400), x = f.x + r * Math.cos(i * 2.4), z = f.z + r * Math.sin(i * 2.4);
    flown.at(x, z, a);
    fresh.at(x, z, b);
    expect(a.x).toBeCloseTo(b.x, 3);
    expect(a.y).toBeCloseTo(b.y, 3);
  }
});
