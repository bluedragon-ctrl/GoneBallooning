import { SPECIES } from '../data/animals';
import { HERD_NAMES, LANDING, RARE_ANIMALS } from '../data/landing';
import { landmarkKind } from '../data/landmarks';
import { subjectName, VILLAGE_ID } from '../data/photos';
import type { Animal } from '../sim/animals';
import type { Simulation } from '../sim/simulation';
import { heading } from './words';

const IDS = new Map(Object.entries(SPECIES).map(([id, species]) => [species, id]));

/** Something near the landed balloon. Without `where` it is only a hint. */
export interface Sight { what: string; where?: string }

/** What is around the balloon, the nearest first: landmarks, the nearest village, then animals. Rare ones are hinted at, and a rare animal without any direction, because there are no trails that lead to them. */
export function surroundings(sim: Simulation): Sight[] {
  const { balloon: b } = sim, { reach, plain } = LANDING, out: Sight[] = [];
  const far = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z), way = (p: { x: number; z: number }) => heading(p.x - b.x, p.z - b.z);
  const where = (p: { x: number; z: number }) => (far(p) < 50 ? 'right here' : `${Math.round(far(p) / 50) * 50} m ${way(p)}`);

  const marks = sim.landmarks.around(b.x, b.z, reach).map((l) => ({ l, kind: landmarkKind(l.kind) })).sort((p, q) => far(p.l) - far(q.l));
  const known = marks.filter(({ l, kind }) => kind.rarity === 'common' || far(l) < plain), secret = marks.find((m) => !known.includes(m));
  for (const { l, kind } of known.slice(0, LANDING.landmarks)) out.push({ what: kind.name, where: where(l) });
  if (secret) out.push({ what: `Something unusual to the ${way(secret.l)}` });

  const [v] = sim.villages.around(b.x, b.z, reach).sort((p, q) => far(p) - far(q));
  if (v) out.push(v.kind.clearing && far(v) > plain ? { what: `${LANDING.smoke} ${way(v)}` } : { what: subjectName({ kind: 'landmark', id: VILLAGE_ID })!, where: far(v) < LANDING.inVillage ? 'right here' : where(v) });

  const herds = [...sim.wildlife.herds].map((h) => ({ rare: h.all.find((a) => h.giant || RARE_ANIMALS.includes(IDS.get(a.species)!)), one: h.all[0] }));
  const named = new Map<string, Animal>();
  for (const { rare, one } of herds) {
    const a = rare ?? one, name = rare ? rare.species.name : HERD_NAMES.get(IDS.get(one.species)!);
    if (!name || far(a) > (rare ? plain : reach) || (named.has(name) && far(named.get(name)!) <= far(a))) continue;
    named.set(name, a);
  }
  for (const [what, a] of [...named].sort((p, q) => far(p[1]) - far(q[1])).slice(0, LANDING.animals)) out.push({ what, where: where(a) });
  if (herds.some(({ rare }) => rare && far(rare) > plain && far(rare) <= reach)) out.push({ what: 'Something rare lives around here' });
  return out;
}
