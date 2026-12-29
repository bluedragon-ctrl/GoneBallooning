import * as THREE from 'three';
import { AIR_COATS, COATS } from '../src/data/coats';
import { SPECIES } from '../src/data/animals';
import { merge, moved, type Part } from '../src/render/geometry';
import { wingPair, type Shape } from '../src/render/animals/parts';
import * as now from '../src/render/animals/birds';
import * as draft from './birds';
import { solid } from './sheet';

/* Every bird as it is in the game beside its lighter draft from birds.ts, with the number of facets. */

type Birds = typeof now;
type Make = (b: Birds) => THREE.Group;
const colors = (id: string) => ({ ...COATS[SPECIES[id].body], ...SPECIES[id].colors }) as never;
const group = (...parts: Part[][]) => { const g = new THREE.Group(); g.add(solid(merge(parts.flat()))); return g; };
const stands = (s: Shape) => {
  const g = group(s.body, s.neck ? moved(s.neck, ...(s.neckAt ?? [0, 0, 0])) : []);
  for (const { at, back } of s.legs ?? []) { const l = solid(merge(s.leg!(back))); l.position.set(...at); g.add(l); }
  return g;
};
const flies = (body: Part[], wing: Part[], at: readonly [number, number, number]) => {
  const g = group(body), wings = wingPair(merge(wing), at);
  wings.forEach((m, i) => { m.material = (g.children[0] as THREE.Mesh).material; m.rotation.x = i ? 0.25 : -0.25; });
  g.add(...wings);
  return g;
};
const owl = (b: Birds, sit: boolean) => { const o = b.owl(sit), head = moved([...o.head, ...o.eyes], ...o.headAt); return sit ? group(o.body, head) : flies([...o.body, ...head], b.owlWing(), b.WING.owl); };

const PAGES: Record<string, [string, Record<string, Make>]> = {
  'birds-water': ['Water birds', {
    'Duck': (b) => group(b.duck(colors('duck'), 'rest')), 'Drake': (b) => group(b.duck(colors('drake'), 'rest')), 'Goose': (b) => group(b.goose(COATS.goose, 'rest')), 'Goose, looking': (b) => group(b.goose(COATS.goose, 'look')),
    'Pelican': (b) => group(b.pelican(COATS.pelican, 'rest')), 'Swan': (b) => stands(b.swan(COATS.swan, false)), 'Swan, wings up': (b) => stands(b.swan(COATS.swan, true)),
  }],
  'birds-tall': ['Tall birds', {
    'Crane': (b) => stands(b.crane(COATS.crane)), 'White crane': (b) => stands(b.crane(colors('whiteCrane'))), 'Stork': (b) => stands(b.stork(COATS.stork)), 'Heron': (b) => stands(b.heron(COATS.heron)), 'Bustard': (b) => group(b.bustard(COATS.bustard, 'rest')),
    'Stork on nest': (b) => { const s = b.storkSitting(); return group(s.body, moved(s.neck, ...s.neckAt)); },
  }],
  'birds-wood': ['Birds of woods and heath', {
    'Jay': (b) => group(moved(b.jay(true), 0, 0.45, 0)), 'Raven': (b) => group(moved(b.raven(true), 0, 0.62, 0)), 'Owl': (b) => owl(b, true), 'Capercaillie': (b) => group(b.capercaillie(COATS.grouse, 'rest')), 'Capercaillie, showing': (b) => group(b.capercaillie(COATS.grouse, 'show')),
    'Black cock': (b) => group(b.blackGrouse(COATS.blackGrouse, 'rest', false)), 'Hen': (b) => group(b.blackGrouse(colors('greyhen'), 'rest', true)), 'Snow grouse': (b) => group(b.snowGrouse(COATS.snowGrouse, 'rest')),
  }],
  'birds-fly-water': ['Water birds and tall birds, flying', {
    'Duck': (b) => flies(b.duck(colors('duck'), 'fly'), b.duckWing(colors('duck')), b.WING.duck), 'Goose': (b) => flies(b.goose(COATS.goose, 'fly'), b.gooseWing(COATS.goose), b.WING.goose), 'Pelican': (b) => flies(b.pelican(COATS.pelican, 'fly'), b.pelicanWing(COATS.pelican), b.WING.pelican),
    'Swan': (b) => flies(b.swanFlying(COATS.swan), b.swanWing(COATS.swan), b.WING.swan), 'Crane': (b) => flies(b.craneFlying(), b.craneWing(), b.WING.crane), 'Stork': (b) => flies(b.storkFlying(COATS.stork), b.storkWing(COATS.stork), b.WING.stork), 'Heron': (b) => flies(b.heronFlying(COATS.heron), b.heronWing(COATS.heron), b.WING.heron),
  }],
  'birds-fly-wood': ['Birds of woods and heath, flying', {
    'Jay': (b) => flies(b.jay(false), b.jayWing(), b.WING.jay), 'Raven': (b) => flies(b.raven(false), b.ravenWing(), b.WING.raven), 'Owl': (b) => owl(b, false), 'Capercaillie': (b) => flies(b.capercaillie(COATS.grouse, 'fly'), b.capercaillieWing(COATS.grouse), b.WING.capercaillie),
    'Black cock': (b) => flies(b.blackGrouse(COATS.blackGrouse, 'fly', false), b.blackGrouseWing(COATS.blackGrouse), b.WING.blackGrouse), 'Snow grouse': (b) => flies(b.snowGrouse(COATS.snowGrouse, 'fly'), b.blackGrouseWing(colors('snowGrouse')), b.WING.blackGrouse), 'Bustard': (b) => flies(b.bustard(COATS.bustard, 'fly'), b.bustardWing(COATS.bustard), b.WING.bustard), 'Skylark': (b) => flies(b.skylark(), b.skylarkWing(), b.WING.skylark),
  }],
  'birds-soar': ['Birds that circle', {
    'Golden eagle': (b) => group(b.eagle()), 'Buzzard': (b) => group(b.buzzard(AIR_COATS.buzzard)), 'Stork, gliding': (b) => group(b.storkGliding()), 'Fishing eagle': (b) => group(b.fishingEagle()), 'With its catch': (b) => group(b.fishingEagle(), b.eagleCatch()),
  }],
};
export const facets = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if (m instanceof THREE.Mesh) n += m.geometry.attributes.position.count / 3; }); return n; };

const W = 300, H = 330, TOP = 54;
let renderer: THREE.WebGLRenderer | undefined;
/** Each bird in a picture of its own, now above and the draft below, both from the same place. */
function compare(title: string, birds: Record<string, Make>, up: boolean): HTMLCanvasElement {
  const all = Object.entries(birds), c = document.createElement('canvas'), g = c.getContext('2d')!, r = (renderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setSize(W * 2, H * 2, false);
  c.width = Math.max(1200, W * all.length); c.height = TOP + H * 2;
  const text = (s: string, x: number, y: number, size: number) => { g.font = `600 ${size}px system-ui`; g.fillStyle = '#fff'; g.fillText(s, x, y); };
  g.fillStyle = '#1c2630'; g.fillRect(0, 0, c.width, c.height);
  text(title + ': now above, draft below, with facets', 16, 37, 26);
  all.forEach(([name, make], i) => {
    let eye: THREE.PerspectiveCamera | undefined;
    [now, draft as unknown as Birds].forEach((b, row) => {
      const scene = new THREE.Scene(), o = make(b), sun = new THREE.DirectionalLight('#fff0cf', Math.PI * 0.68);
      scene.background = new THREE.Color('#a9cfdd');
      sun.position.set(3, 6, 5);
      scene.add(new THREE.HemisphereLight('#dcecff', '#a3a56a', Math.PI * 0.6), sun, o);
      if (!eye) {
        const box = new THREE.Box3().setFromObject(o), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length() / 2;
        eye = new THREE.PerspectiveCamera(24, W / H, 0.1, 100);
        eye.position.copy(mid).add(new THREE.Vector3(0.8, up ? 1.1 : 0.35, 1).normalize().multiplyScalar(size * (up ? 4.9 : 5)));
        eye.lookAt(mid);
      }
      r.render(scene, eye);
      g.drawImage(r.domElement, i * W, TOP + row * H, W - 2, H - 2);
      g.fillStyle = 'rgba(20,28,34,.72)'; g.fillRect(i * W, TOP + (row + 1) * H - 34, W - 2, 32);
      text(name + ' ' + facets(o), i * W + 10, TOP + (row + 1) * H - 11, 19);
    });
  });
  return c;
}

export const compareBirds: Record<string, () => { draw(): string }> = Object.fromEntries(Object.entries(PAGES).map(([id, [title, birds]]) => [id, () => ({ draw: () => compare(title, birds, /fly|soar/.test(id)).toDataURL() })]));
