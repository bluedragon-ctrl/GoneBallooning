import { holds, outOf, type Plan, type Plot, type Spot } from './villagePlan';

/** Paths closer to each other than this are joined, and this many ways lead from any place to the nearest paths. */
const JOIN = 6, NEAR = 6;
const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** How people get from place to place in one village: along its paths, and straight where nothing stands in the way. Metres from its middle. */
export class Ways {
  private readonly nodes: Spot[] = [];
  private readonly links: [to: number, cost: number][][] = [];
  private readonly walls: readonly Plot[];

  constructor(private readonly plan: Plan) {
    this.walls = [...plan.houses, ...plan.orchards, ...plan.pens, ...plan.small.filter((s) => s.id !== 'garden')];
    const ends: number[] = [];
    for (const { points } of plan.paths) for (let i = 0; i < points.length; i++) {
      const n = this.nodes.push(points[i]) - 1;
      this.links.push([]);
      if (i && this.clear(points[i - 1], points[i])) this.link(n - 1, n);
      if (!i || i === points.length - 1) ends.push(n);
    }
    for (const e of ends) this.near(this.nodes[e], JOIN, 4).forEach((n) => { if (n !== e) this.link(e, n); });
  }

  private link(a: number, b: number): void {
    const d = far(this.nodes[a], this.nodes[b]);
    this.links[a].push([b, d]);
    this.links[b].push([a, d]);
  }

  /** Whether something stands here: a building, a fence or a stall. */
  blocked([x, z]: Spot, room = 0.45): boolean {
    return this.walls.some((w) => holds(w, x, z, room));
  }

  clear(a: Spot, b: Spot): boolean {
    const n = Math.ceil(far(a, b) / 0.8);
    for (let i = 0; i <= n; i++) if (this.blocked([a[0] + ((b[0] - a[0]) * i) / n || a[0], a[1] + ((b[1] - a[1]) * i) / n || a[1]])) return false;
    return true;
  }

  /** The nearest nodes that can be reached straight. */
  private near(p: Spot, reach: number, most: number): number[] {
    const out: number[] = [], all = this.nodes.map((q, n) => ({ n, d: far(p, q) })).filter(({ d }) => d < reach).sort((a, b) => a.d - b.d);
    for (const { n } of all) {
      if (out.length === most) break;
      if (this.clear(p, this.nodes[n])) out.push(n);
    }
    return out;
  }

  /** The places to walk through, the last one included, or null if there is no way. Fields are crossed only at their end. */
  route(from: Spot, to: Spot): Spot[] | null {
    const direct = far(from, to), open = (n: number) => !this.plan.fields.some((f) => holds(f, ...this.nodes[n]));
    if (direct < 25 && this.clear(from, to)) return [to];
    const goals = new Map(this.near(to, 60, NEAR).filter(open).map((n) => [n, far(this.nodes[n], to) * 1.3]));
    const cost = new Map(this.near(from, 60, NEAR).map((n) => [n, far(this.nodes[n], from) * 1.3])), back = new Map<number, number>(), done = new Set<number>();
    let best = Infinity, last = -1;
    for (;;) {
      let n = -1, c = best;
      for (const [k, v] of cost) if (v < c && !done.has(k)) [n, c] = [k, v];
      if (n < 0) break;
      done.add(n);
      const rest = goals.get(n);
      if (rest !== undefined && c + rest < best) [best, last] = [c + rest, n];
      for (const [m, d] of this.links[n]) if (c + d < (cost.get(m) ?? Infinity)) {
        cost.set(m, c + d);
        back.set(m, n);
      }
    }
    if (last < 0) return null;
    const out: Spot[] = [to];
    for (let n: number | undefined = last; n !== undefined; n = back.get(n)) out.push(this.nodes[n]);
    return out.reverse();
  }
}

/** Just outside the door of a house, and the place before the whole house from where one goes there. */
export const doorstep = (h: Plan['houses'][number]): Spot => outOf(h, ...h.model.door);
export const porch = (h: Plan['houses'][number], out = 0.9): Spot => outOf(h, h.model.door[0], h.half[1] + out);
