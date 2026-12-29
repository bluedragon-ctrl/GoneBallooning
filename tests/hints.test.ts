import { expect, test } from 'vitest';
import { FLYING_HINTS, HINTS } from '../src/data/hints';
import type { View } from '../src/render/cameraRig';
import { Simulation } from '../src/sim/simulation';
import { hintTeller } from '../src/ui/hints';

function setUp(kept: Record<string, string> = {}, on = false) {
  const sim = new Simulation('hints'), rig = { view: 'balloon' as View };
  const messages = { flashing: false, text: '', keep(t: string) { this.text = t; } };
  const store = { setting: (k: string) => kept[k] ?? null, keepSetting: (k: string, v: string) => { kept[k] = v; } };
  const tick = hintTeller(sim, rig, messages, store, { on });
  const wait = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) tick(0.1); };
  return { sim, rig, messages, kept, store, wait };
}

const textOf = (id: string) => HINTS.find((h) => h.id === id)!.text;

test('each hint stays its time, whatever the player does, and then is never told again', () => {
  const { sim: { balloon }, messages, kept, wait } = setUp();
  wait(1);
  balloon.lever += 0.1;
  wait(10);
  expect(messages.text).toBe(textOf('burner'));
  wait(2);
  expect(messages.text).toBe(textOf('height'));
  wait(14);
  expect(messages.text).toBe(textOf('land'));
  wait(15);
  expect(messages.text).toBe('');
  expect(kept).toEqual({ hintsSeen: 'burner height land' });
  const again = setUp(kept);
  again.wait(5);
  expect(again.messages.text).toBe('');
});

test('hints wait while a notice covers them', () => {
  const { messages, wait } = setUp();
  messages.flashing = true;
  wait(20);
  expect(messages.text).toBe('');
  messages.flashing = false;
  wait(1);
  expect(messages.text).toBe(textOf('burner'));
});

test('an urgent hint takes the place of another, which then has the rest of its time', () => {
  const { rig, messages, wait } = setUp();
  wait(8);
  rig.view = 'camera';
  wait(1);
  rig.view = 'balloon';
  expect(messages.text).toBe(textOf('camera'));
  wait(7);
  expect(messages.text).toBe(textOf('burner'));
  wait(5);
  expect(messages.text).toBe(textOf('height'));
});

test('a hint comes when its condition holds', () => {
  const { sim: { balloon }, messages, wait } = setUp({ hintsTold: 'on' });
  wait(1);
  expect(messages.text).toBe('');
  balloon.y = 270;
  wait(1);
  expect(messages.text).toBe(textOf('thinAir'));
});

test('what earlier versions told is not told again', () => {
  const { sim: { balloon }, rig, messages, wait } = setUp({ hintsTold: 'on', thinAirTold: 'on', wetBalloonTold: 'on', cameraTold: 'on' });
  balloon.y = 270;
  balloon.load = 0.1;
  rig.view = 'camera';
  wait(5);
  expect(messages.text).toBe('');
});

test('with touch controls no hint names a key', () => {
  const touch = [...HINTS.map((h) => h.touch ?? h.text), ...FLYING_HINTS.map((h) => (typeof h === 'string' ? h : h[1]))];
  for (const text of touch) expect(text).not.toMatch(/\[|\b[B-Z]\b|Shift/);
});
