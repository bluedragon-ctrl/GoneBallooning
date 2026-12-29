import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { SaveStore } from '../src/ui/saves';
import { defaults, loadSettings } from '../src/ui/settings';

const storeWith = (all: Record<string, string>) => new SaveStore({ getItem: (k: string) => all[k.replace('gone-ballooning/setting/', '')] ?? null } as Storage);

test('without stored choices, everything is at its default, with the full view', () => {
  expect(loadSettings(storeWith({}))).toEqual(defaults());
  expect(loadSettings(new SaveStore(null))).toEqual(defaults());
  expect(defaults().view).toBe(CFG.world.view);
});

test('stored choices win over the defaults', () => {
  expect(loadSettings(storeWith({ sound: 'off', burner: '0', wind: '0.35', animals: '0.6', windPanel: 'off', windTouch: 'on', debug: 'on', view: '1200', shadows: 'high', lightning: 'off' })))
    .toEqual({ sound: false, burner: 0, wind: 0.35, animals: 0.6, windPanel: false, windTouch: true, debug: true, view: 1200, shadows: 'high', lightning: false });
  expect(loadSettings(storeWith({ debug: 'off' }), { ...defaults(), debug: true }).debug).toBe(false);
});

test('damaged choices are ignored, and numbers stay within their limits', () => {
  expect(loadSettings(storeWith({ sound: 'maybe', burner: 'loud', wind: '', view: 'NaN', shadows: 'toString' }))).toEqual(defaults());
  expect(loadSettings(storeWith({ burner: '-3', view: '99999' }))).toMatchObject({ burner: 0, view: CFG.world.view });
  expect(loadSettings(storeWith({ view: '5' })).view).toBe(CFG.world.viewLeast);
});
