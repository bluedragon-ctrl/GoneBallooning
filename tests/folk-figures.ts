import { VILLAGERS, type Role } from '../src/data/villagers';
import { figure, HIP, legOf } from '../src/render/villagers';

/** Size of every villager as drawn, with both legs. */
export function FOLK_FIGURES(): Record<string, { facets: number; low: number; high: number }> {
  return Object.fromEntries((Object.keys(VILLAGERS) as Role[]).map((role) => {
    const g = figure(role, 'stands'), l = legOf(role);
    g.computeBoundingBox();
    l?.computeBoundingBox();
    return [role, { facets: (g.attributes.position.count + 2 * (l?.attributes.position.count ?? 0)) / 3, low: l ? HIP + l.boundingBox!.min.y : g.boundingBox!.min.y, high: g.boundingBox!.max.y }];
  }));
}
