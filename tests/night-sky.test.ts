import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { NIGHT_SKY, SIGHTS } from '../src/data/nightSky';
import { CameraRig } from '../src/render/cameraRig';
import type { Frame } from '../src/render/frame';
import { nightAt } from '../src/sim/aurora';
import { apart, NightSky } from '../src/sim/nightSky';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { skyWay } from '../src/sim/sun';
import { DAY_SECONDS, nextTimeAt } from '../src/sim/time';

const RAD = Math.PI / 180, skies = Array.from({ length: 60 }, (_, i) => new NightSky(new Stream(`world ${i}`, 'night sky'))), at = () => ({ x: 0, y: 0, z: 0 });

describe('what a world has in its sky', () => {
  test('some of every kind, the same each time, and not all worlds alike', () => {
    for (const s of skies) for (const kind of ['nebula', 'galaxy', 'figure']) expect(s.sights.some((p) => SIGHTS[p.id].kind === kind)).toBe(true);
    expect(new NightSky(new Stream('world 3', 'night sky')).sights).toEqual(skies[3].sights);
    expect(new Set(skies.map((s) => s.sights.map((p) => p.id).join())).size).toBeGreaterThan(20);
    const broken = skies.filter((s) => s.planets.some((p) => p.id === 'broken')).length, holes = skies.filter((s) => s.sights.some((p) => p.id === 'hole')).length;
    for (const rare of [broken, holes]) {
      expect(rare).toBeGreaterThan(3);
      expect(rare).toBeLessThan(24);
    }
  });
  test('sights do not cover each other', () => {
    for (const { sights } of skies) sights.forEach((a, i) => sights.slice(i + 1).forEach((b) => expect(apart(a, b) / RAD).toBeGreaterThan(SIGHTS[a.id].wide + SIGHTS[b.id].wide)));
  });
  test('each stands where the glass can reach it on some nights', () => {
    for (const s of skies) for (const p of s.sights) {
      const heights = Array.from({ length: NIGHT_SKY.turnDays }, (_, d) => Math.asin(s.wayTo(p, d * DAY_SECONDS, at()).y) / RAD);
      expect(heights.filter((h) => h > 12 && h < 60).length).toBeGreaterThan(2);
    }
  });
});

describe('the sky over time', () => {
  test('a place among the stars is found again', () => {
    const [s] = skies, star = { away: 1.1, along: 0.7 }, back = s.starAt(s.wayTo(star, 5000, at()), 5000);
    expect(apart(star, back)).toBeCloseTo(0, 5);
  });
  test('comets come every 10 to 15 nights, grow, and fade', () => {
    for (const s of skies.slice(0, 12)) {
      const best = [...new Set(Array.from({ length: 400 }, (_, n) => s.cometOf(n)?.best).filter((b) => b !== undefined))];
      best.slice(1).forEach((b, i) => {
        expect(b - best[i]).toBeGreaterThanOrEqual(NIGHT_SKY.comet.every[0]);
        expect(b - best[i]).toBeLessThanOrEqual(NIGHT_SKY.comet.every[1]);
      });
      expect(s.cometOf(best[2])!.strength).toBe(1);
      expect(s.cometOf(best[2] - 1)!.strength).toBeLessThan(1);
      const nights = Array.from({ length: 400 }, (_, n) => s.cometOf(n)).filter(Boolean).length;
      expect(nights / best.length).toBeLessThan(4);
    }
  });
  test('the moon goes from crescent over full to crescent', () => {
    const phases = Array.from({ length: NIGHT_SKY.moon.cycle }, (_, n) => skies[0].phaseOf(n));
    expect(Math.min(...phases)).toBe(-1);
    expect(Math.max(...phases)).toBe(1);
    expect(skies[0].phaseOf(NIGHT_SKY.moon.cycle)).toBe(phases[0]);
    const lit = phases.map((_, n) => skies[0].moonLit(n));
    expect(Math.min(...lit)).toBeLessThan(0.2);
    expect(Math.max(...lit)).toBeGreaterThan(0.95);
  });
  test('one night in eight has many shooting stars, which fly away from one place high in the sky', () => {
    for (const s of skies.slice(0, 12)) {
      const nights = Array.from({ length: 80 }, (_, n) => n).filter((n) => s.showerOf(n));
      expect(nights.length).toBe(80 / NIGHT_SKY.shower.every);
      const from = nextTimeAt(0, 22) + nights[0] * DAY_SECONDS, middle = s.wayTo(s.showerOf(nights[0])!, from, at());
      expect(nightAt(from)).toBe(nights[0]);
      expect(Math.asin(middle.y) / RAD).toBeGreaterThan(25);
      let seen = 0, was = false;
      for (let t = from; t < from + 60; t += 0.05) {
        const star = s.shootingAt(t);
        if (star && !was) {
          seen++;
          expect(Math.hypot(star.from.x, star.from.y, star.from.z)).toBeCloseTo(1, 5);
          const away = (d: typeof star.to) => middle.x * d.x + middle.y * d.y + middle.z * d.z;
          expect(away(star.to)).toBeLessThan(away(star.from));
        }
        was = star !== null;
      }
      expect(seen).toBeGreaterThan(14);
    }
  });
  test('on other nights shooting stars are short, fall, and come every minute or two', () => {
    let seen = 0, was = false;
    for (let t = 0; t < 7000; t += 0.1) {
      if (skies[0].showerOf(nightAt(t))) continue;
      const s = skies[0].shootingAt(t);
      if (s) expect(s.to.y).toBeLessThan(s.from.y);
      if (s && !was) seen++;
      was = s !== null;
    }
    expect(seen).toBeGreaterThan(50);
    expect(seen).toBeLessThan(130);
  });
});

describe('the looking glass in the night sky', () => {
  const sim = new Simulation('glass'), b = sim.balloon;
  sim.teleport(b.x, b.z, 90);
  const frame: Frame = { dt: 1 / 60, t: 0, gameDt: 1 / 60, alpha: 1, x: b.x, y: b.y, z: b.z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight: 0, reach: 2500, calm: false };
  const aim = (dir: { x: number; y: number; z: number }, beside = 0) => {
    const rig = new CameraRig(new THREE.PerspectiveCamera(50, 1.6, 0.3, 4000), sim);
    rig.setView('glass');
    rig.glass.zoom = CFG.glass.zoom.most;
    rig.glass.aim(Math.atan2(-dir.x, -dir.z) + beside, -Math.asin(dir.y));
    rig.update(frame);
    return rig;
  };
  const off = (rig: CameraRig, d: { x: number; y: number; z: number }) => Math.acos(Math.min(1, rig.glass.dir.x * d.x + rig.glass.dir.y * d.y + rig.glass.dir.z * d.z)) / RAD;

  test('follows the moon, but does not bring it to the middle', () => {
    sim.time = nextTimeAt(0, 21.5);
    const rig = aim(skyWay(sim.hour, at()), 0.03), first = off(rig, skyWay(sim.hour, at()));
    expect(first).toBeGreaterThan(1);
    for (let i = 0; i < 1200; i++) { sim.time += 1 / 60; rig.update(frame); }
    expect(Math.abs(off(rig, skyWay(sim.hour, at())) - first)).toBeLessThan(0.1);
  });
  test('lets go of the moon at sunrise, and does not leap to the sun', () => {
    sim.time = nextTimeAt(0, 5.3);
    const rig = aim(skyWay(sim.hour, at()));
    let { yaw } = rig.glass;
    for (; sim.hour < 5.8; sim.time += 1 / 60) {
      rig.update(frame);
      expect(Math.abs(rig.glass.yaw - yaw)).toBeLessThan(0.01);
      ({ yaw } = rig.glass);
    }
  });
  test('stays on land once a hill hides what it followed', () => {
    sim.time = nextTimeAt(0, 23);
    const rig = aim({ x: 0.6, y: 0.5, z: -Math.sqrt(0.39) }), { land } = sim, surface = land.surface.bind(land);
    expect(rig.glass.held).toBeNull();
    land.surface = (x, z) => (Math.hypot(x - b.x, z - b.z) > 100 ? 800 : surface(x, z));
    for (let i = 0; i < 30; i++) rig.update(frame);
    land.surface = surface;
    expect(rig.glass.held).not.toBeNull();
  });
  test('stays on the stars, wherever it is aimed, and lets go by day', () => {
    sim.time = nextTimeAt(0, 23);
    const { nightSky } = sim, dir = { x: 0.6, y: 0.5, z: -Math.sqrt(0.39) }, star = nightSky.starAt(dir, sim.time), rig = aim(dir);
    for (let i = 0; i < 100; i++) { sim.time += 1; rig.update(frame); }
    const now = nightSky.wayTo(star, sim.time, at());
    expect(off(rig, dir)).toBeGreaterThan(0.5);
    expect(off(rig, now)).toBeLessThan(0.1);
    sim.time = nextTimeAt(sim.time, 12);
    for (let i = 0; i < 3; i++) rig.update(frame);
    const { yaw } = rig.glass;
    sim.time += 100;
    rig.update(frame);
    expect(rig.glass.yaw).toBe(yaw);
  });
});
