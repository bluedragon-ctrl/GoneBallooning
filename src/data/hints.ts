/**
 * Every hint the game gives. All of them can be read again on the Hints page of the journal.
 * Wording about wind comes from docs/wind-bible.md, about weather from docs/weather.md.
 */
import type { View } from '../render/cameraRig';
import type { Balloon } from '../sim/flight';
import { isWet } from '../sim/effects';
import { burnerStrength } from '../sim/flight';

/** In all wording a key to press on a computer stands in brackets. Touch wording names none. */
export interface Hint {
  /** Remembered in the browser once told, so never reuse one for another hint. */
  id: string;
  text: string;
  /** With touch controls, where the wording differs. */
  touch?: string;
  /** May appear from now on. Once it has, it stays its time, whatever the player does. */
  when(now: { balloon: Balloon; view: View }): boolean;
  /** How long it stays, seconds. */
  seconds: number;
  /** Takes the place of one that is not urgent, which has the rest of its time afterwards. */
  urgent?: boolean;
  /** Told again at every visit, not once in this browser. */
  everyVisit?: boolean;
}

/** Shown at the bottom of the screen, one at a time, in this order; the journal lists them so too. An urgent one goes first. */
export const HINTS: readonly Hint[] = [
  {
    id: 'burner',
    text: 'Hold [W] to turn the burner up, [S] to turn it down, or drag the slider. The blue mark keeps you level.',
    touch: 'Slide the burner up or down. The blue mark keeps you level.',
    when: () => true,
    seconds: 12,
  },
  {
    id: 'height',
    text: 'You steer by height: every height has its own wind. Climb [W] or sink [Shift] until it blows your way.',
    touch: 'You steer by height: every height has its own wind. The wind button shows them all.',
    when: () => true,
    seconds: 14,
  },
  {
    id: 'land',
    text: 'To land, sink slowly to a clear spot. [Shift] lets out heat, [E] drops the anchor. All hints are in the journal [J].',
    touch: 'To land, sink slowly to a clear spot. The arrow down lets out heat. All hints are in the journal.',
    when: () => true,
    seconds: 14,
  },
  {
    id: 'camera',
    text: '[X] takes a photo, the wheel zooms. [P] or [Esc] puts the camera away.',
    touch: 'The round button takes a photo, two fingers zoom. The eye puts the camera away.',
    when: ({ view }) => view === 'camera',
    urgent: true,
    seconds: 7,
  },
  {
    id: 'ground',
    text: 'You are on the ground. [Shift] lets out heat and settles the balloon, [E] drops the anchor and shows what is around.',
    touch: 'You are on the ground. The arrow down lets out heat and settles the balloon, the anchor holds it and shows what is around.',
    when: ({ balloon }) => balloon.landed && !balloon.anchored,
    urgent: true,
    seconds: 8,
    everyVisit: true,
  },
  {
    id: 'wet',
    text: 'Rain and snow make the balloon wet. It needs more heat [W] until it is dry again.',
    touch: 'Rain and snow make the balloon wet. It needs more heat until it is dry again.',
    when: ({ balloon }) => isWet(balloon),
    urgent: true,
    seconds: 8,
  },
  {
    id: 'thinAir',
    text: 'The air is cold and thin up here. The higher you climb, the weaker the burner.',
    when: ({ balloon }) => burnerStrength(balloon.y) <= 0.9,
    urgent: true,
    seconds: 8,
  },
];

/** More about flying. Nothing brings these up: they are read in the journal and the settings. */
export const FLYING_HINTS: readonly (string | readonly [text: string, touch: string])[] = [
  'Every height has its own wind. Choose a height to choose a direction.',
  ['The winds turn slowly through the day. If none blows your way, land [Shift] and rest a while [L].', 'The winds turn slowly through the day. If none blows your way, land and rest a while.'],
  'The top of the compass is where you look. Its arrow shows where the balloon drifts.',
  'The blue mark on the burner keeps you level.',
  'Smoke, clouds and birds show the wind at their own height. The shadows of clouds carry it down to the land.',
  'Low down, the wind follows the valley. Narrow passes are fast.',
  'On clear nights the air flows down the valleys, by day it blows up them. Morning and evening it turns round.',
  'By day the wind blows from large lakes onto the land, at night back out.',
  'By day the low wind is lively. At night it is slower, and faster higher up.',
  'Air rises where wind meets a slope and sinks behind it.',
  'Sunny slopes lift you, most in the early afternoon. Large birds circle there.',
  'Forests slow the wind low above them. Over open heath and on mountain tops it blows harder.',
  'Long pale ribbons show where the land bends the wind. Where they climb, the air lifts you.',
  'Bundles of long ribbons high up are wind rivers, narrow and fast. Match their height to ride along.',
  'High up the air is cold and thin, and the burner gets weaker. The winds there are wide and usually fast.',
  ['Rain and snow make the balloon wet, and it needs more heat to stay up. Turn the burner up [W] a little until it is dry again.', 'Rain and snow make the balloon wet, and it needs more heat to stay up. Turn the burner up a little until it is dry again.'],
  'Far above tall mountains the air rises in strong wind, higher than the burner can take you. A smooth cloud cap marks such a place.',
  'When a dark line runs over the water, or the trees turn pale in a line, a storm is a minute behind. That gust blows hard low down; climb above it or ride it.',
  'Storms lift you in wide updrafts, and the air sinks gently between them, also low down. In storms, behind mountain tops and in narrow passes the air is rough. Low down there are no bumps.',
  'Behind steep slopes the air can suddenly drop for a few seconds. Cross them with height to spare.',
  ['Close to the ground the wind is weak. Sink slowly [Shift] to a clear spot to land.', 'Close to the ground the wind is weak. Sink slowly to a clear spot to land.'],
];
