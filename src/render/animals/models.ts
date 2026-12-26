import * as THREE from 'three';
import type { BodyKind, Species } from '../../data/animals';
import { COATS, type Palette } from '../../data/coats';
import { merge, type Part } from '../geometry';
import { crowdMaterial } from '../stage';
import { bear, burrow, fox, groundSquirrel, hare, marmot, wolf } from './beasts';
import { blackGrouse, blackGrouseWing, bustard, bustardWing, capercaillie, capercaillieWing, crane, duck, duckWing, snowGrouse, stork } from './birds';
import { centaur } from './centaurs';
import { antlered, grovewalker, livingTree, moonHare, mossback, northernWolf } from './giants';
import { flyingGriffin, griffin, GRIFFIN_SHOULDER, griffinWing } from './griffin';
import { boar, cattle, chamois, deer, horse, ibex, mammoth, moose, muskOx, pony, pooka, sheep, windHorse } from './hoofed';
import { LAMP_AT, lanternMaw } from './lanternMaw';
import { wingPair, type Shape } from './parts';
import { earthSerpent, viper } from './snakes';

export interface AnimalModel {
  root: THREE.Group;
  body: THREE.Group;
  neck: THREE.Group;
  /** Front pair first. */
  legs: THREE.Object3D[];
  /** Another figure for when it moves, shown instead of the body: hares sit or leap. */
  leap?: THREE.Group;
  /** Parts that shine at night, to be drawn with a look of their own. */
  glow?: THREE.Object3D;
  /** The same for parts that move with the head. */
  headGlow?: THREE.Object3D;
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
  const { body, neck, neckAt = [0, 0, 0], tall = 1, legs = [], leg, glow, headGlow } = shape, s = skeleton(neckAt);
  s.neck.scale.y = tall;
  s.body.add(mesh(id + ' body', () => body));
  if (neck) s.neck.add(mesh(id + ' neck', () => neck));
  const all = legs.map(({ at, back }) => {
    const l = mesh(id + (back ? ' back leg' : ' front leg'), () => leg!(back));
    l.position.set(...at);
    s.body.add(l);
    return l;
  });
  return { ...s, legs: all, glow: glow && mesh(id + ' glow', () => glow), headGlow: headGlow && mesh(id + ' head glow', () => headGlow) };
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

function grouseModel(id: string, _: Species, c: Palette<'grouse'>): AnimalModel {
  const m = assemble(id, () => ({ body: capercaillie(c, 'walk') })), leap = new THREE.Group(), shows = mesh(id + ' showing', () => capercaillie(c, 'show'));
  const wing = mesh(id + ' wing', () => capercaillieWing(c)).geometry, wings = wingPair(wing, [0, 0.1, 0.2]);
  leap.add(mesh(id + ' flying', () => capercaillie(c, 'fly')), ...wings);
  m.root.add(leap, shows);
  leap.visible = shows.visible = false;
  return { ...m, leap, shows, wings };
}

function blackGrouseModel(id: string, { marked: hen = false }: Species, c: Palette<'blackGrouse'>): AnimalModel {
  const m = assemble(id, () => ({ body: blackGrouse(c, 'walk', hen) })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', () => blackGrouseWing(c)).geometry, [0, 0.08, 0.14]);
  leap.add(mesh(id + ' flying', () => blackGrouse(c, 'fly', hen)), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

function snowGrouseModel(id: string, _: Species, c: Palette<'snowGrouse'>): AnimalModel {
  const m = assemble(id, () => ({ body: snowGrouse(c, 'walk') })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', () => blackGrouseWing(c)).geometry, [0, 0.08, 0.14]);
  leap.add(mesh(id + ' flying', () => snowGrouse(c, 'fly')), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

function duckModel(id: string, _: Species, c: Palette<'duck'>): AnimalModel {
  const m = assemble(id, () => ({ body: duck(c, 'swim') })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', () => duckWing(c)).geometry, [0, 0.39, 0.1]);
  leap.add(mesh(id + ' flying', () => duck(c, 'fly')), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

function bustardModel(id: string, _: Species, c: Palette<'bustard'>): AnimalModel {
  const m = assemble(id, () => ({ body: bustard(c, 'walk') })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', () => bustardWing(c)).geometry, [0, 0.12, 0.2]);
  leap.add(mesh(id + ' flying', () => bustard(c, 'fly')), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

const WAVES = 8;
function viperModel(id: string, _: Species, c: Palette<'viper'>): AnimalModel {
  const m = assemble(id, () => ({ body: viper(c, 'coil') })), waves = Array.from({ length: WAVES }, (_, i) => mesh(id + ' crawling ' + i, () => viper(c, 'crawl', (i / WAVES) * 2 * Math.PI)));
  for (const w of waves) w.visible = false;
  m.root.add(...waves);
  return { ...m, waves };
}

function squirrelModel(id: string, _: Species, c: Palette<'squirrel'>): AnimalModel {
  const m = assemble(id, () => ({ body: groundSquirrel(c, 'feed') })), shows = mesh(id + ' looking', () => groundSquirrel(c, 'look'));
  m.root.add(shows);
  shows.visible = false;
  return { ...m, shows, burrow: mesh(id + ' burrow', burrow) };
}

function marmotModel(id: string, _: Species, c: Palette<'marmot'>): AnimalModel {
  const m = assemble(id, () => ({ body: marmot(c, 'feed') })), shows = mesh(id + ' looking', () => marmot(c, 'look'));
  m.root.add(shows);
  shows.visible = false;
  return { ...m, shows, burrow: mesh(id + ' burrow', burrow) };
}

function griffinModel(id: string): AnimalModel {
  const m = assemble(id, griffin), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', griffinWing).geometry, GRIFFIN_SHOULDER);
  leap.add(mesh(id + ' flying', flyingGriffin), ...wings);
  leap.rotation.order = 'ZXY';
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

/** Gets a name for its shapes, the species, and all colours of its kind of model. */
type Maker<K extends BodyKind> = (id: string, s: Species, c: Palette<K>) => AnimalModel;
const MAKERS: { [K in BodyKind]: Maker<K> } = {
  deer: (id, s, c) => assemble(id, () => deer(c, s)),
  crane: (id, _, c) => assemble(id, () => crane(c)),
  hare: hareModel,
  horse: (id, s, c) => assemble(id, () => horse(c, s)),
  sheep: (id, _, c) => assemble(id, () => sheep(c)),
  boar: (id, s, c) => assemble(id, () => boar(c, s)),
  fox: (id, _, c) => assemble(id, () => fox(c)),
  bear: (id, _, c) => assemble(id, () => bear(c)),
  moose: (id, s, c) => assemble(id, () => moose(c, s)),
  wolf: (id, _, c) => assemble(id, () => wolf(c)),
  grouse: grouseModel,
  blackGrouse: blackGrouseModel,
  squirrel: squirrelModel,
  chamois: (id, s, c) => assemble(id, () => chamois(c, s)),
  ibex: (id, s, c) => assemble(id, () => ibex(c, s)),
  marmot: marmotModel,
  griffin: griffinModel,
  pony: (id, _, c) => assemble(id, () => pony(c)),
  cattle: (id, s, c) => assemble(id, () => cattle(c, s)),
  muskOx: (id, s, c) => assemble(id, () => muskOx(c, s)),
  mammoth: (id, s, c) => assemble(id, () => mammoth(c, s)),
  snowGrouse: snowGrouseModel,
  pooka: (id) => assemble(id, pooka),
  mossback: (id) => assemble(id, mossback),
  northernWolf: (id) => assemble(id, northernWolf),
  tree: treeModel,
  antlered: (id, _, c) => assemble(id, () => antlered(c)),
  tortoise: (id) => assemble(id, grovewalker),
  bustard: bustardModel,
  duck: duckModel,
  lanternMaw: (id) => {
    const m = assemble(id, lanternMaw);
    (m.headGlow as THREE.Mesh).geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...LAMP_AT), 1); // the light in the air is put here: around the lamp, not between it and the eyes
    return m;
  },
  viper: viperModel,
  windHorse: (id) => assemble(id, windHorse),
  centaur: (id, s, c) => assemble(id, () => centaur(c, s)),
  serpent: (id) => assemble(id, () => ({ body: earthSerpent() })), // only for its size: serpentView draws it
  stork: (id, _, c) => assemble(id, () => stork(c)),
};
