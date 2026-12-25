import * as THREE from 'three';
import type { BodyKind, Species } from '../data/animals';
import { boar, grovewalker, hare, horse, moonHare, sheep, stork, type Shape } from './animalShapes';
import { loft, merge, part, type Part } from './geometry';
import { material } from './stage';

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
}

/** Geometry is made once per species and shared by all its animals. */
const cache = new Map<string, THREE.BufferGeometry>();
function mesh(key: string, parts: () => Part[]): THREE.Mesh {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = merge(parts())));
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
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
/** Puts an animal of animalShapes.ts together. */
function assemble(id: string, make: () => Shape): AnimalModel {
  let shape = shapes.get(id);
  if (!shape) shapes.set(id, (shape = make()));
  const { body, neck, neckAt = [0, 0, 0], legs = [], leg, glow } = shape, s = skeleton(neckAt);
  s.body.add(mesh(id + ' body', () => body));
  if (neck) s.neck.add(mesh(id + ' neck', () => neck));
  const all = legs.map(({ at, back }) => {
    const l = mesh(id + (back ? ' back leg' : ' front leg'), () => leg!(back));
    l.position.set(...at);
    s.body.add(l);
    return l;
  });
  return { ...s, legs: all, glow: glow && mesh(id + ' glow', () => glow) };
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

const MAKERS: Record<BodyKind, (id: string, s: Species) => AnimalModel> = {
  deer, crane, hare: hareModel,
  horse: (id, { coat = '', dark = '', marked }) => assemble(id, () => horse({ coat, mane: dark, marked })),
  sheep: (id, { coat = '', dark = '' }) => assemble(id, () => sheep(coat, dark)),
  boar: (id, { coat = '', marked = false }) => assemble(id, () => boar(coat, marked)),
  tortoise: (id) => assemble(id, grovewalker),
  stork: (id) => assemble(id, stork),
};

function crane(id: string): AnimalModel {
  const s = skeleton([0.42, 1.5, 0]), white = '#e9eaee', dark = '#4b4a57';
  s.body.add(mesh(id + ' body', () => [
    part(loft([[-0.75, 1.3, 0.05], [-0.4, 1.42, 0.2], [0.1, 1.45, 0.26], [0.5, 1.5, 0.1]], 6), white),
    part(loft([[-0.95, 1.2, 0.04], [-0.55, 1.42, 0.17]], 5), dark),
  ]));
  s.neck.add(mesh(id + ' neck', () => [
    part(loft([[0, 0, 0.1], [0.2, 0.35, 0.06], [0.12, 0.8, 0.05], [0.2, 1.05, 0.08], [0.36, 1.05, 0.05]], 5), white),
    part(loft([[0.34, 1.05, 0.04], [0.8, 0.98, 0.008]], 4), '#c9873e'),
    part(new THREE.IcosahedronGeometry(0.075, 0), '#d8432f', { at: [0.2, 1.13, 0] }),
  ]));
  const legs = [-0.1, 0.1].map((z) => {
    const l = new THREE.Group();
    l.position.set(-0.05, 1.3, z);
    l.add(mesh(id + ' leg', () => [part(loft([[0, 0, 0.04], [-0.05, -0.65, 0.025], [0, -1.3, 0.025]], 4), dark)]));
    s.body.add(l);
    return l;
  });
  return { ...s, legs };
}

function deer(id: string, species: Species): AnimalModel {
  const s = skeleton([0.72, 1.48, 0]), coat = species.coat ?? '#a9643a', hoof = '#5b3527', pale = '#f7e2c3';
  s.neck.scale.set(1, 0.9, 1);
  s.body.add(mesh(id + ' body', () => {
    const p = [
      part(loft([[-0.98, 1.4, 0.1], [-0.84, 1.42, 0.33], [-0.4, 1.4, 0.37], [0.15, 1.36, 0.36], [0.6, 1.42, 0.4], [0.92, 1.5, 0.2]], 7), coat, { scale: [1, 1, 0.82] }),
      part(loft([[-0.6, 1.12, 0.1], [-0.1, 1.06, 0.16], [0.45, 1.09, 0.14]], 5), pale),
      part(new THREE.ConeGeometry(0.13, 0.42, 4), pale, { at: [-1.05, 1.36, 0], rot: [0, 0, 2.6] }),
      part(new THREE.IcosahedronGeometry(0.25, 0), pale, { at: [-0.86, 1.3, 0], scale: [1, 1, 0.85] }),
    ];
    if (species.marked) for (let i = 0; i < 10; i++)
      p.push(part(new THREE.OctahedronGeometry(0.055), '#fff1d6', { at: [-0.65 + (i >> 1) * 0.27, 1.56 + (i % 4 > 1 ? 0.05 : 0), i % 2 ? 0.23 : -0.23] }));
    return p;
  }));
  s.neck.add(mesh(id + ' neck', () => {
    const p = [
      part(loft([[-0.12, -0.12, 0.3], [0.17, 0.3, 0.21], [0.36, 0.8, 0.15], [0.4, 0.95, 0.1]], 6), coat, { scale: [1, 1, 0.8] }),
      part(loft([[0.1, -0.1, 0.13], [0.27, 0.3, 0.09], [0.4, 0.66, 0.06]], 5), pale),
      part(loft([[0.24, 0.92, 0.1], [0.4, 0.95, 0.17], [0.66, 0.88, 0.135], [0.95, 0.76, 0.075]], 6), coat, { scale: [1, 1, 0.85] }),
      part(new THREE.IcosahedronGeometry(0.07, 0), '#2d1b1b', { at: [0.98, 0.77, 0] }),
    ];
    for (const z of [-1, 1]) {
      p.push(
        part(new THREE.ConeGeometry(0.09, 0.36, 4), coat, { at: [0.26, 1.09, z * 0.26], rot: [z * 1.05, 0, 0.3] }),
        part(new THREE.IcosahedronGeometry(0.036, 0), '#20110f', { at: [0.56, 0.97, z * 0.125] }),
      );
      if (species.antlers) p.push(
        part(loft([[0.36, 1.06, 0.045, z * 0.08], [0.2, 1.4, 0.042, z * 0.3], [0.26, 1.76, 0.034, z * 0.5], [0.5, 2.0, 0.015, z * 0.46]], 4), pale),
        part(loft([[0.2, 1.38, 0.034, z * 0.29], [0.46, 1.62, 0.012, z * 0.33]], 4), pale),
        part(loft([[0.24, 1.7, 0.03, z * 0.47], [0.02, 1.98, 0.012, z * 0.6]], 4), pale),
      );
    }
    return p;
  }));
  const legs = ([[0.58, 0.17, false], [0.58, -0.17, false], [-0.66, 0.17, true], [-0.66, -0.17, true]] as const).map(([x, z, back]) => {
    const l = new THREE.Group();
    l.position.set(x, 1.24, z);
    l.add(mesh(id + (back ? ' back leg' : ' front leg'), () => [
      part(loft(back ? [[-0.02, 0.12, 0.2], [0.06, -0.3, 0.12], [-0.13, -0.66, 0.06], [-0.04, -1.12, 0.05]] : [[0, 0.08, 0.15], [0.03, -0.34, 0.085], [0, -0.62, 0.06], [0, -1.12, 0.048]], 5), coat),
      part(new THREE.CylinderGeometry(0.055, 0.08, 0.13, 5), hoof, { at: [back ? -0.02 : 0.02, -1.17, 0] }),
    ]));
    s.body.add(l);
    return l;
  });
  return { ...s, legs };
}
