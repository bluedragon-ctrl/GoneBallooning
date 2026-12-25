import * as THREE from 'three';
import type { BodyKind, Species } from '../../data/animals';
import { merge, type Part } from '../geometry';
import { crowdMaterial } from '../stage';
import { bear, burrow, fox, groundSquirrel, hare, wolf } from './beasts';
import { blackGrouse, blackGrouseWing, bustard, bustardWing, capercaillie, capercaillieWing, crane, stork } from './birds';
import { centaur, CENTAURS } from './centaurs';
import { antlered, grovewalker, livingTree, moonHare, mossback, northernWolf } from './giants';
import { boar, cattle, deer, horse, moose, pony, pooka, sheep, windHorse } from './hoofed';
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

/** Geometry is made once per species and shared by all its animals. */
const cache = new Map<string, THREE.BufferGeometry>();
function mesh(key: string, parts: () => Part[]): THREE.Mesh {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = merge(parts())));
  return new THREE.Mesh(g, crowdMaterial);
}

export const buildAnimal = (id: string, s: Species): AnimalModel => {
  const m = MAKERS[s.body](id, s);
  m.root.scale.setScalar(s.size);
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

function hareModel(id: string, { coat = '', glows }: Species): AnimalModel {
  const make = glows ? moonHare : hare, sits = assemble(id, () => make(coat, true)), leaps = assemble(id + ' leaping', () => make(coat, false));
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

function grouseModel(id: string): AnimalModel {
  const m = assemble(id, () => ({ body: capercaillie('walk') })), leap = new THREE.Group(), shows = mesh(id + ' showing', () => capercaillie('show'));
  const wing = mesh(id + ' wing', capercaillieWing).geometry, wings = wingPair(wing, [0, 0.1, 0.2]);
  leap.add(mesh(id + ' flying', () => capercaillie('fly')), ...wings);
  m.root.add(leap, shows);
  leap.visible = shows.visible = false;
  return { ...m, leap, shows, wings };
}

function blackGrouseModel(id: string, { marked: hen = false }: Species): AnimalModel {
  const m = assemble(id, () => ({ body: blackGrouse('walk', hen) })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', () => blackGrouseWing(hen)).geometry, [0, 0.08, 0.14]);
  leap.add(mesh(id + ' flying', () => blackGrouse('fly', hen)), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

function bustardModel(id: string): AnimalModel {
  const m = assemble(id, () => ({ body: bustard('walk') })), leap = new THREE.Group(), wings = wingPair(mesh(id + ' wing', bustardWing).geometry, [0, 0.12, 0.2]);
  leap.add(mesh(id + ' flying', () => bustard('fly')), ...wings);
  m.root.add(leap);
  leap.visible = false;
  return { ...m, leap, wings };
}

const WAVES = 8;
function viperModel(id: string): AnimalModel {
  const m = assemble(id, () => ({ body: viper('coil') })), waves = Array.from({ length: WAVES }, (_, i) => mesh(id + ' crawling ' + i, () => viper('crawl', (i / WAVES) * 2 * Math.PI)));
  for (const w of waves) w.visible = false;
  m.root.add(...waves);
  return { ...m, waves };
}

function squirrelModel(id: string): AnimalModel {
  const m = assemble(id, () => ({ body: groundSquirrel('feed') })), shows = mesh(id + ' looking', () => groundSquirrel('look'));
  m.root.add(shows);
  shows.visible = false;
  return { ...m, shows, burrow: mesh(id + ' burrow', burrow) };
}

const MAKERS: Record<BodyKind, (id: string, s: Species) => AnimalModel> = {
  deer: (id, { coat = '#a9643a', antlers, marked }) => assemble(id, () => deer({ coat, antlers, marked })),
  crane: (id) => assemble(id, crane),
  hare: hareModel,
  horse: (id, { coat = '', dark = '', marked }) => assemble(id, () => horse({ coat, mane: dark, marked })),
  sheep: (id, { coat = '', dark = '' }) => assemble(id, () => sheep(coat, dark)),
  boar: (id, { coat = '', marked = false }) => assemble(id, () => boar(coat, marked)),
  fox: (id, { coat = '' }) => assemble(id, () => fox(coat)),
  bear: (id, { coat = '' }) => assemble(id, () => bear(coat)),
  moose: (id, { coat = '', dark = '', antlers, marked }) => assemble(id, () => moose({ coat, dark, antlers, calf: marked })),
  wolf: (id, { coat = '', dark = '', pale = '' }) => assemble(id, () => wolf({ coat, back: dark, pale, eye: '#f0b63e' })),
  grouse: grouseModel,
  blackGrouse: blackGrouseModel,
  squirrel: squirrelModel,
  pony: (id, { coat = '', dark = '', pale = '' }) => assemble(id, () => pony({ coat, mane: dark, light: pale })),
  cattle: (id, { coat = '', dark = '', pale = '', marked }) => assemble(id, () => cattle({ coat, dark, light: pale, calf: marked })),
  pooka: (id) => assemble(id, pooka),
  mossback: (id) => assemble(id, mossback),
  northernWolf: (id) => assemble(id, northernWolf),
  tree: treeModel,
  antlered: (id, { coat = '' }) => assemble(id, () => antlered(coat)),
  tortoise: (id) => assemble(id, grovewalker),
  bustard: bustardModel,
  viper: viperModel,
  windHorse: (id) => assemble(id, windHorse),
  centaur: (id) => assemble(id, () => centaur(CENTAURS[id])),
  serpent: (id) => assemble(id, () => ({ body: earthSerpent() })), // only for its size: serpentView draws it
  stork: (id) => assemble(id, stork),
};
