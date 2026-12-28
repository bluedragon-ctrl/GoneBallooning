import { WEATHER } from '../data/windAndWeather';
import { familyOf, rarityOf, subjectName, type Subject } from '../data/photos';
import { mod, TAU } from '../sim/math';
import type { Simulation } from '../sim/simulation';

const HEADINGS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
const two = (n: number) => String(n).padStart(2, '0');

/** The direction of the compass this way points. x is east, z is south. */
export const heading = (x: number, z: number) => HEADINGS[Math.round((mod(Math.atan2(z, x), TAU) / TAU) * 8) % 8];

/** The hour in steps of ten minutes, and the weather. */
export function skyWords(sim: Simulation): string {
  const { hour } = sim, kind = WEATHER[sim.weatherId], name = sim.snow > 0.5 ? kind.coldName ?? kind.name : kind.name;
  return `${two(Math.floor(hour))}:${two(Math.floor(((hour * 60) % 60) / 10) * 10)}, ${name}`;
}

/** What a photo is called: its most striking subject with its stars, and up to two others of another family. Null if nothing in it was recognised. */
export function subjectWords(subjects: readonly Subject[] = []): { name: string; stars: number; others: string; first: Subject } | null {
  const known = subjects.filter((s) => subjectName(s)), [first] = known;
  if (!first) return null;
  const families = new Set([familyOf(first)]), others = known.filter((s) => !families.has(familyOf(s)) && families.add(familyOf(s))).slice(0, 2).map((s) => subjectName(s));
  return { name: subjectName(first)!, stars: first.stars ?? 0, others: others.length ? `with ${others.join(' and ')}` : '', first };
}

/** Three stars, of which so many are earned. Nothing for what is not rated. */
export function starRow(stars: number): HTMLElement | string {
  if (!stars) return '';
  const row = document.createElement('span'), left = document.createElement('i');
  row.className = 'stars';
  row.role = 'img';
  row.ariaLabel = `${stars} of 3 stars`;
  left.textContent = '★'.repeat(3 - stars);
  row.append('★'.repeat(stars), left);
  return row;
}

/** How rare something is, in its colour. Nothing for what is common. */
export function rareWord(subject: Pick<Subject, 'kind' | 'id'> | undefined): HTMLElement | string {
  const rarity = subject ? rarityOf(subject) : 'common';
  if (rarity === 'common') return '';
  const word = document.createElement('b');
  word.className = rarity;
  word.textContent = rarity === 'rare' ? 'Rare' : 'Legendary';
  return word;
}
