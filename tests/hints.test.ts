import { expect, test } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { firstFlightHints, thinAirHint, wetHint } from '../src/ui/hints';

function setUp(told: string | null = null, on = false) {
  const sim = new Simulation('hints'), kept: Record<string, string> = {};
  const messages = { flashing: false, text: '', keep(t: string) { this.text = t; }, dismiss() { this.text = ''; } };
  const tick = firstFlightHints(sim, messages, { setting: () => told, keepSetting: (k, v) => { kept[k] = v; } }, { on });
  const wait = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) tick(0.1); };
  return { sim, messages, kept, wait };
}

test('each hint waits until the player has tried it, and then they are never told again', () => {
  const { sim: { balloon }, messages, kept, wait } = setUp();
  wait(100);
  expect(messages.text).toContain('Hold W');
  balloon.lever += 0.1;
  wait(1);
  expect(messages.text).toContain('steer by height');
  wait(20);
  expect(messages.text).toContain('steer by height');
  balloon.y += 60;
  wait(1);
  expect(messages.text).toContain('To land');
  expect(kept).toEqual({});
  wait(15);
  expect(messages.text).toBe('');
  expect(kept).toEqual({ hintsTold: 'on' });
});

test('hints wait while a notice covers them', () => {
  const { sim: { balloon }, messages, wait } = setUp();
  messages.flashing = true;
  balloon.venting = true;
  wait(20);
  expect(messages.text).toBe('');
  messages.flashing = false;
  wait(1);
  expect(messages.text).toContain('Hold W');
});

test('with touch controls no hint names a key', () => {
  const { sim: { balloon }, messages, wait } = setUp(null, true), told: string[] = [];
  wait(1);
  told.push(messages.text);
  balloon.lever += 0.1;
  wait(6);
  told.push(messages.text);
  balloon.y += 60;
  wait(11);
  told.push(messages.text);
  expect(new Set(told).size).toBe(3);
  for (const text of told) expect(text).not.toMatch(/\b[A-Z]\b|Shift/);
});

test('a player who has seen the hints gets none', () => {
  const { messages, wait } = setUp('on');
  wait(5);
  expect(messages.text).toBe('');
});

test('thin air is explained once, when the burner is clearly weaker', () => {
  const { balloon } = new Simulation('high'), told: string[] = [], kept: Record<string, string> = {};
  const messages = { flashing: false, flash: (t: string) => { told.push(t); } };
  const store = { setting: (k: string) => kept[k] ?? null, keepSetting: (k: string, v: string) => { kept[k] = v; } };
  const sim = { balloon } as Simulation, tick = thinAirHint(sim, messages, store);
  balloon.y = 200;
  tick();
  expect(told).toEqual([]);
  balloon.y = 270;
  tick();
  tick();
  thinAirHint(sim, messages, store)();
  expect(told).toHaveLength(1);
});

test('a wet balloon is explained once', () => {
  const { balloon } = new Simulation('wet'), told: string[] = [], kept: Record<string, string> = {};
  const messages = { flashing: false, flash: (t: string) => { told.push(t); } };
  const store = { setting: (k: string) => kept[k] ?? null, keepSetting: (k: string, v: string) => { kept[k] = v; } };
  const sim = { balloon } as Simulation, tick = wetHint(sim, messages, store);
  tick();
  expect(told).toEqual([]);
  balloon.load = 0.1;
  tick();
  tick();
  wetHint(sim, messages, store)();
  expect(told).toHaveLength(1);
});
