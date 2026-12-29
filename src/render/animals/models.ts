import * as THREE from 'three';
import type { Species } from '../../data/animals';
import { COATS, type BodyKind, type Palette } from '../../data/coats';
import { merge, moved, type Part, type Triple } from '../geometry';
import { crowdMaterial } from '../stage';
import { bear, burrow, fox, groundSquirrel, hare, marmot, wolf } from './beasts';
import { blackGrouse, blackGrouseWing, bustard, bustardWing, capercaillie, capercaillieWing, crane, craneFlying, craneWing, DRAFT, duck, duckWing, goose, gooseWing, heron, heronFlying, heronWing, pelican, pelicanWing, snowGrouse, stork, storkFlying, storkWing, swan, swanFlying, swanWing, WING } from './birds';
import { centaur } from './centaurs';
import { antlered, grovewalker, livingTree, moonHare, mossback, northernWolf } from './giants';
import { flyingGriffin, griffin, GRIFFIN_SHOULDER, griffinWing } from './griffin';
import { boar, cattle, chamois, deer, horse, ibex, mammoth, moose, muskOx, pony, pooka, sheep, windHorse } from './hoofed';
import { giantKoi, oldCatfish } from './fish';
import { lanternMaw } from './lanternMaw';
import { longNeck } from './longNeck';
import { wingPair, type Moves, type Shape } from './parts';
import { beaver, otter, seal } from './shore';
import { earthSerpent, viper } from './snakes';

export interface AnimalModel {
  root: THREE.Group;
  body: THREE.Group;
  neck: THREE.Group;
  moves: Moves;
  /** Where the neck turns. */
  neckAt: Triple;
  /** Front pair first. */
  legs: THREE.Object3D[];
  /** How high the legs turn. */
  legsAt: number;
  /** Another figure for when it moves, shown instead of the body: hares sit or leap. */
  leap?: THREE.Group;
  /** Parts that shine at night, to be drawn with a look of their own. */
  glow?: THREE.Object3D;
  /** The same for parts that move with the head. */
  headGlow?: THREE.Mesh;
  /** Where the light in the air around the head sits, from the neck. */
  lightAt?: THREE.Vector3;
  /** Living trees: arms, left one first, and the figure shown while it rests. */
  arms?: THREE.Object3D[];
  asleep?: THREE.Object3D;
  /** The figure shown while it looks about: capercaillies raise their tails, ground squirrels sit up. */
  shows?: THREE.Object3D;
  /** Heap of earth where a ground squirrel lives. Stays where it is. */
  burrow?: THREE.Object3D;
  /** Snakes: the same figure at moments that follow each other, shown in turn while it crawls. */
  waves?: THREE.Object3D[];
  /** Beat on the flying figure, which is leap. */
  wings?: THREE.Mesh[];
}

/** Geometry is made once per look of a species and shared by all animals that have it. */
const cache = new Map<string, THREE.BufferGeometry>();
function mesh(key: string, parts: () => Part[]): THREE.Mesh {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = merge(parts())));
  return new THREE.Mesh(g, crowdMaterial);
}

/** look: which of the coats of its species. */
export const buildAnimal = (id: string, s: Species, look = 0, size = s.size): AnimalModel => {
  const colors = { ...COATS[s.body], ...s.colors, ...s.coats?.[look][1] } as Palette<BodyKind>;
  const m = (MAKERS[s.body] as Maker<BodyKind>)(look ? id + ' look ' + look : id, s, colors);
  m.root.scale.setScalar(size);
  return m;
};

function skeleton(neckAt: readonly [number, number, number]) {
  const root = new THREE.Group(), body = new THREE.Group(), neck = new THREE.Group();
  root.add(body);
  body.add(neck);
  neck.position.set(...neckAt);
  return { root, body, neck };
}

const shapes = new Map<string, Shape>();
/** Puts the parts of an animal together. */
function assemble(id: string, make: () => Shape): AnimalModel {
  let shape = shapes.get(id);
  if (!shape) shapes.set(id, (shape = make()));
  const { body, neck, neckAt = [0, 0, 0] as Triple, tall = 1, legs = [], leg, glow, headGlow, lightAt, moves = {} } = shape, s = skeleton(neckAt);
  s.neck.scale.y = tall;
  s.body.add(mesh(id + ' body', () => body));
  if (neck) s.neck.add(mesh(id + ' neck', () => neck));
  const all = legs.map(({ at, back }) => {
    const l = mesh(id + (back ? ' back leg' : ' front leg'), () => leg!(back));
    l.position.set(...at);
    s.body.add(l);
    return l;
  });
  const head = headGlow && mesh(id + ' head glow', () => headGlow);
  if (head && !head.geometry.boundingSphere) head.geometry.computeBoundingSphere();
  return { ...s, moves, neckAt, legs: all, legsAt: legs[0]?.at[1] ?? 0, glow: glow && mesh(id + ' glow', () => glow), headGlow: head, lightAt: lightAt ? new THREE.Vector3(...lightAt) : head?.geometry.boundingSphere!.center };
}

function hareModel(id: string, { glows }: Species, c: Palette<'hare'>): AnimalModel {
  const make = glows ? moonHare : hare, sits = assemble(id, () => make(c, true)), leaps = assemble(id + ' leaping', () => make(c, false));
  const glow = sits.glow && new THREE.Group();
  if (glow) {
    glow.add(sits.glow!);
    leaps.glow!.visible = false;
    glow.add(leaps.glow!);
  }
  sits.root.add(leaps.body);
  leaps.body.visible = false;
  return { ...sits, leap: leaps.body, glow };
}

let tree: ReturnType<typeof livingTree> | undefined;
function treeModel(id: string): AnimalModel {
  const shape = (tree ??= livingTree()), m = assemble(id, () => shape), asleep = mesh(id + ' asleep', () => shape.asleep);
  const arms = shape.arms.map(({ at, parts }, i) => {
    const a = mesh(id + ' arm ' + i, () => parts);
    a.position.set(...at);
    m.body.add(a);
    return a;
  });
  m.root.add(asleep);
  asleep.visible = false;
  return { ...m, arms, asleep };
}

/** Adds the flying figure, hidden until it flies. */
function flying(m: AnimalModel, id: string, body: () => Part[], wing: () => Part[], shoulder: Triple): AnimalModel {
  const leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', wing).geometry, shoulder);
  leap.add(mesh(id + ' flying', body), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

/** Adds the figure that looks about, hidden until it does. */
function showing(m: AnimalModel, id: string, parts: () => Part[]): AnimalModel {
  const shows = mesh(id + ' showing', parts);
  m.root.add(shows);
  shows.visible = false;
  return { ...m, shows };
}

/** Lifts an animal whose water line is at y = 0 so that it stands on its lowest point, and remembers how deep that lies. */
function afloat(s: Shape): Shape {
  let low = 0;
  for (const { pos } of s.body) for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]);
  const [x, y, z] = s.neckAt ?? [0, 0, 0];
  return { ...s, body: moved(s.body, 0, -low, 0), neckAt: [x, y - low, z], moves: { ...s.moves, draft: -low } };
}

/** A bird that walks or swims, and flees through the air. eat: how far it tips over to feed. draft: how deep it swims. */
const bird = <K extends BodyKind>(body: (c: Palette<K>, pose: 'rest' | 'fly', hen: boolean) => Part[], wing: (c: Palette<K>) => Part[], shoulder: Triple, eat = -0.3, draft = 0): Maker<K> => (id, { marked: hen = false }, c) =>
  flying(assemble(id, () => ({ body: body(c, 'rest', hen), moves: { eat, draft } })), id, () => body(c, 'fly', hen), () => wing(c), shoulder);

/** A bird with a neck and legs that move, or with a neck and afloat. stands: how high its body is while it stands or swims, so that it does not drop as it takes off. */
const tall = (id: string, m: AnimalModel, body: () => Part[], wing: () => Part[], shoulder: Triple, stands: number): AnimalModel => {
  const f = flying(m, id, body, wing, shoulder);
  f.leap!.position.y = stands;
  return f;
};

/** An animal with a burrow, which sits up to look about. */
const digger = <K extends BodyKind>(body: (c: Palette<K>, pose: 'look' | 'feed') => Part[], bound: number): Maker<K> => (id, _, c) =>
  ({ ...showing(assemble(id, () => ({ body: body(c, 'feed'), moves: { bound } })), id, () => body(c, 'look')), burrow: mesh('burrow', burrow) });

const WAVES = 8;
function viperModel(id: string, _: Species, c: Palette<'viper'>): AnimalModel {
  const m = assemble(id, () => ({ body: viper(c, 'coil') })), waves = Array.from({ length: WAVES }, (_, i) => mesh(id + ' crawling ' + i, () => viper(c, 'crawl', (i / WAVES) * 2 * Math.PI)));
  for (const w of waves) w.visible = false;
  m.root.add(...waves);
  return { ...m, waves };
}

function griffinModel(id: string): AnimalModel {
  const m = flying(assemble(id, griffin), id, flyingGriffin, griffinWing, GRIFFIN_SHOULDER);
  m.leap!.rotation.order = 'ZXY';
  return m;
}

/** Gets a name for its shapes, the species, and all colours of its kind of model. */
type Maker<K extends BodyKind> = (id: string, s: Species, c: Palette<K>) => AnimalModel;
const MAKERS: { [K in BodyKind]: Maker<K> } = {
  deer: (id, s, c) => assemble(id, () => deer(c, s)),
  crane: (id, _, c) => tall(id, assemble(id, () => crane(c)), () => craneFlying(c), () => craneWing(c), WING.crane, 1.43),
  hare: hareModel,
  horse: (id, s, c) => assemble(id, () => horse(c, s)),
  sheep: (id, _, c) => assemble(id, () => sheep(c)),
  boar: (id, s, c) => assemble(id, () => boar(c, s)),
  fox: (id, _, c) => assemble(id, () => fox(c)),
  bear: (id, _, c) => assemble(id, () => bear(c)),
  moose: (id, s, c) => assemble(id, () => moose(c, s)),
  wolf: (id, _, c) => assemble(id, () => wolf(c)),
  grouse: (id, s, c) => showing(bird<'grouse'>(capercaillie, capercaillieWing, WING.capercaillie)(id, s, c), id, () => capercaillie(c, 'show')),
  blackGrouse: bird(blackGrouse, blackGrouseWing, WING.blackGrouse),
  squirrel: digger(groundSquirrel, 0.12),
  chamois: (id, s, c) => assemble(id, () => chamois(c, s)),
  ibex: (id, s, c) => assemble(id, () => ibex(c, s)),
  marmot: digger(marmot, 0.1),
  griffin: griffinModel,
  pony: (id, _, c) => assemble(id, () => pony(c)),
  cattle: (id, s, c) => assemble(id, () => cattle(c, s)),
  muskOx: (id, s, c) => assemble(id, () => muskOx(c, s)),
  mammoth: (id, s, c) => assemble(id, () => mammoth(c, s)),
  snowGrouse: bird(snowGrouse, blackGrouseWing, WING.blackGrouse),
  pooka: (id) => assemble(id, pooka),
  mossback: (id) => assemble(id, mossback),
  northernWolf: (id) => assemble(id, northernWolf),
  tree: treeModel,
  antlered: (id, _, c) => assemble(id, () => antlered(c)),
  tortoise: (id) => assemble(id, grovewalker),
  bustard: bird(bustard, bustardWing, WING.bustard),
  duck: bird(duck, duckWing, WING.duck, -1.15, DRAFT),
  swan: (id, s, c) => { const m = assemble(id, () => afloat(swan(c, !!s.marked))); return s.flies ? tall(id, m, () => swanFlying(c), () => swanWing(c), WING.swan, m.moves.draft! + 0.2) : m; },
  goose: (id, s, c) => showing(bird<'goose'>(goose, gooseWing, WING.goose, 0)(id, s, c), id, () => goose(c, 'look')),
  pelican: bird<'pelican'>((c, pose) => moved(pelican(c, pose), 0, 0.15, 0), pelicanWing, WING.pelican, -0.25, 0.25),
  otter: (id, s, c) => s.swims ? assemble(id, () => afloat({ body: otter(c, 'float') }))
    : showing(assemble(id, () => ({ body: otter(c, 'run'), moves: { bound: 0.14, draft: 0.36, lifts: 0.08 } })), id, () => otter(c, 'up')),
  beaver: (id, _, c) => assemble(id, () => ({ body: beaver(c), moves: { bound: 0.05, draft: 0.34, lifts: 0.08 } })),
  seal: (id, s, c) => assemble(id, () => ({ body: moved(seal(c, !!s.marked), 0, 0.07, 0), moves: { bound: 0.16, draft: 0.82, lifts: 0.5 } })),
  lanternMaw: (id) => assemble(id, lanternMaw),
  longNeck: (id) => assemble(id, longNeck),
  giantFish: (id) => assemble(id, () => ({ body: id === 'giantKoi' ? giantKoi() : oldCatfish() })), // only for its size: fishView draws it
  viper: viperModel,
  windHorse: (id) => assemble(id, windHorse),
  centaur: (id, s, c) => assemble(id, () => centaur(c, s)),
  serpent: (id) => assemble(id, () => ({ body: earthSerpent() })), // only for its size: serpentView draws it
  stork: (id, _, c) => tall(id, assemble(id, () => stork(c)), () => storkFlying(c), () => storkWing(c), WING.stork, 1.43),
  heron: (id, _, c) => tall(id, assemble(id, () => heron(c)), () => heronFlying(c), () => heronWing(c), WING.heron, 1.43),
};
