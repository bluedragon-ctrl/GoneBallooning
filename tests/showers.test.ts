import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import type { Flash } from '../src/sim/showers';
import { Simulation } from '../src/sim/simulation';
import type { Spell } from '../src/sim/weather';
import { SteadyClock } from '../src/sim/time';
import { thunderOf } from '../src/sound/levels';
import { thunderRolls } from '../src/sound/voices';

const sim = new Simulation(11);

/** The first spells of the world, without flying through them. */
function spells(n: number): Spell[] {
  const out: Spell[] = [];
  for (sim.time = 0; out.length < n; sim.time = out.at(-1)!.end) out.push(sim.spell!);
  return out;
}
const all = spells(1500), first = (id: string, before: string) => all.find((s) => s.id === id && s.before?.id === before)!;
const flash = (s: Spell | undefined, storm: boolean, t: number, out: Flash = { angle: 0, power: 0 }) => sim.showers.flash(s, storm, t, out);

test('each spell knows its neighbours', () => {
  all.slice(1).forEach((s, i) => {
    expect(s.before).toEqual({ id: all[i].id, start: all[i].start });
    expect(all[i].next).toBe(s.id);
    expect(s.start).toBe(all[i].end);
  });
});

test('a rainbow stands only while rain gives way to sun, with the rain behind it', () => {
  for (const s of all) for (let t = s.start; t < s.end; t += 9) if (sim.showers.clearing(s, t)) {
    expect([s.id, s.before!.id]).toEqual(['cloudy', 'rain']);
    if (sim.showers.clearing(s, t) > 0.2) expect(sim.showers.at(s, t, 1.5).some((r) => r.angle === 1.5 && r.wide === CFG.showers.leaving.wide && r.power > 0)).toBe(true);
  }
  const s = first('cloudy', 'rain');
  expect(sim.showers.clearing(s, s.start)).toBe(0);
  expect(sim.showers.clearing(s, s.start + 40)).toBe(1);
  expect(sim.showers.clearing(s, s.start + 120)).toBe(0);
});

test('rain far away comes and goes softly, and closes in from where it was seen', () => {
  let last = new Map<number, number>(); // kept from one spell to the next
  for (const s of all.slice(0, 200)) {
    for (let t = s.start; t < s.end; t += 0.5) {
      const now = new Map(sim.showers.at(s, t, 0).map((r) => [r.own, r.power]));
      for (const own of new Set([...now.keys(), ...last.keys()])) expect(Math.abs((now.get(own) ?? 0) - (last.get(own) ?? 0))).toBeLessThan(0.15);
      last = now;
    }
  }
  const s = all.find((q) => q.id === 'cloudy' && q.next === 'rain')!, rain = all[s.index + 1], before = sim.showers.at(s, s.end - 0.01, 0).at(-1)!, after = sim.showers.at(rain, rain.start + 0.01, 0)[0];
  for (const k of ['angle', 'wide', 'high', 'power', 'own'] as const) expect(after[k]).toBeCloseTo(before[k], 2);
});

test('lightning is rare and soft, never more than two flashes in a second', () => {
  const step = 1 / 60, tops: number[] = [];
  let last = 0, rising = false;
  for (let t = 0; t < 3000; t += step) {
    const { power } = flash(undefined, true, t);
    expect(power).toBeLessThanOrEqual(1);
    expect(Math.abs(power - last)).toBeLessThan(0.35);
    if (power < last && rising) tops.push(t);
    if (power !== last) rising = power > last;
    last = power;
  }
  expect(tops.length).toBeGreaterThan(150);
  expect(tops.length).toBeLessThan(450);
  tops.slice(2).forEach((t, i) => expect(t - tops[i]).toBeGreaterThan(1));
});

test('lightning announces a storm from the side that its gust front comes from', () => {
  const rain = all.filter((s) => s.id === 'rain' && s.next === 'storm').slice(0, 40);
  let seen = 0;
  for (const s of rain) for (let t = Math.max(s.start, s.end - 60); t < s.end; t += 0.1) {
    const f = flash(s, false, t);
    if (!f.power) continue;
    seen++;
    expect(Math.cos(f.angle - sim.gustFront.angleOf(s.end))).toBeLessThan(-0.9);
  }
  expect(seen).toBeGreaterThan(100);
  for (const s of all.filter((q) => q.id === 'clear' || q.id === 'mist')) for (let t = s.start; t < s.end; t += 5) expect(flash(s, false, t).power).toBe(0);
});

test('each lightning has a thunder that follows at the speed of sound, softer from afar', () => {
  const close = thunderOf(CFG.lightning.away.storm[0]), far = thunderOf(CFG.lightning.away.near[1]);
  expect(close.delay).toBeLessThan(2);
  expect(far.delay).toBeGreaterThan(10);
  expect(far.loud).toBeLessThan(0.4 * close.loud);
  let strikes = 0;
  for (let t = 0; t < 900; t += CFG.lightning.slot) {
    const s = sim.showers.strike(undefined, true, t);
    if (!s) continue;
    strikes++;
    expect(sim.showers.strike(undefined, true, t + CFG.lightning.slot - 0.01)).toEqual(s);
    expect(flash(undefined, true, s.at + 0.1).power).toBeGreaterThan(0);
    expect(s.away).toBeLessThanOrEqual(CFG.lightning.away.storm[1]);
  }
  expect(strikes).toBeGreaterThan(40);
  for (const k of [0, 0.5, 1]) for (const own of [0.1, 0.7]) {
    const rolls = thunderRolls(k, own, 8);
    expect(rolls[0]).toBe(0);
    expect(rolls.at(-1)).toBeCloseTo(0, 5);
    expect(Math.max(...rolls)).toBeLessThanOrEqual(1);
  }
});

test('neither lightning nor thunder while the clock is skipped', () => {
  const clock = new SteadyClock(), dt = 1 / 60;
  let t = 0;
  for (let i = 0; i < 200; i++) clock.update(t += dt, dt);
  expect(clock.update(t += dt, dt)).toBe(true);
  expect(clock.update(t += 5, dt)).toBe(false);
  expect(clock.update(t += dt, dt)).toBe(false);
});
