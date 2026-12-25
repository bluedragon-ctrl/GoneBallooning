import { material } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { loft, merge, part, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plantModels';
import * as A from './animals';

/*
 * Pictures of drafts for the user to judge before anything goes into the game. Add a sheet with a person for scale to
 * `sheets`. Drafts that were approved move to src/ and leave this folder.
 */
const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;

type Height = (x: number, z: number) => number;
const flat: Height = (x, z) => Math.sin(x * 0.11) * 0.12 + Math.cos(z * 0.13) * 0.12;
const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

class Sheet {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, W / H, 0.3, 3000);
  labels: [string, THREE.Vector3][] = [];
  constructor(readonly title: string, readonly night = false, readonly height: Height = flat, size = 400, cells = 100, ground = ['#8fa544', '#7f9c42', '#98ab4b']) {
    const sky = night ? '#141d38' : '#bfe0ee';
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, size * 0.35, size * 0.95);
    this.scene.add(new THREE.HemisphereLight(night ? '#5a74b8' : '#dcecff', night ? '#22304a' : '#a3a56a', Math.PI * (night ? 0.42 : 0.6)));
    const sun = new THREE.DirectionalLight(night ? '#9fb6f0' : '#fff0cf', Math.PI * (night ? 0.22 : 0.68));
    sun.position.set(-90, 130, 100); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    this.scene.add(sun); this.sun = sun;
    const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    for (let i = 0; i < p.count; i += 3) { c.set(ground[Math.floor(random() * ground.length)]); for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; this.scene.add(m); this.ground = g;
  }
  ground: THREE.BufferGeometry;
  sun: THREE.DirectionalLight;
  shadows(r: number) { const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.far = 500; return this; }
  add(o: THREE.Object3D, x: number, z: number, turn = 0, label = '', up = 0, labelAt = 0) {
    o.position.set(x, this.height(x, z) + up, z); o.rotation.y = turn; this.scene.add(o);
    if (label) this.labels.push([label, new THREE.Vector3(x, this.height(x, z) + labelAt, z)]);
    return o;
  }
  look(from: [number, number, number], to: [number, number, number], fov = 32) { this.camera.fov = fov; this.camera.position.set(...from); this.camera.lookAt(...to); this.camera.updateProjectionMatrix(); return this; }
  plants(kind: 'bloom' | 'tuft', n: number, r: number, colors: string[], inner = 0, size = 1, cx = 0, cz = 0) {
    const m = new THREE.InstancedMesh(PLANT_GEOMETRY[kind].near, material.clone(), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283, q = Math.sqrt(inner * inner + random() * (r * r - inner * inner)), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q;
      o.position.set(x, this.height(x, z), z); o.rotation.y = a * 5; o.scale.setScalar(size * (0.7 + random() * 0.6)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[Math.floor(random() * colors.length)]));
    }
    m.frustumCulled = false; m.receiveShadow = true; this.scene.add(m); return this;
  }
  draw(): string {
    renderer.render(this.scene, this.camera);
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H;
    g.drawImage(renderer.domElement, 0, 0); g.textAlign = 'center';
    const text = (s: string, x: number, y: number, size: number) => { g.font = `600 ${size}px system-ui`; const w = g.measureText(s).width / 2 + 10; g.fillStyle = 'rgba(20,28,34,.72)'; g.fillRect(x - w, y - size, w * 2, size * 1.45); g.fillStyle = '#fff'; g.fillText(s, x, y + 1); };
    for (const [s, v] of this.labels) { const p = v.clone().project(this.camera); text(s, ((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H, 22); }
    g.textAlign = 'left'; g.font = '600 30px system-ui'; const w = g.measureText(this.title).width; g.fillStyle = 'rgba(20,28,34,.72)'; g.fillRect(0, 0, w + 48, 54); g.fillStyle = '#fff'; g.fillText(this.title, 24, 37);
    return c.toDataURL('image/png');
  }
}

const solid = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; };
const person = () => solid(merge([
  part(loft([[0, 1.0, 0.24], [0, 1.45, 0.3], [0, 1.8, 0.14]], 6), '#3f6d8c'), part(new THREE.IcosahedronGeometry(0.23, 1), '#e8b48c', { at: [0, 2.05, 0] }), part(new THREE.CylinderGeometry(0.2, 0.32, 0.12, 7), '#8a5a3a', { at: [0, 2.24, 0] }),
  ...[-0.13, 0.13].map((z) => part(loft([[0, 1.05, 0.13, z], [0, 0, 0.1, z]], 5), '#5a4638')), ...[-0.34, 0.34].map((z) => part(loft([[0, 1.7, 0.09, z * 0.8], [0.06, 1.0, 0.07, z]], 5), '#3f6d8c')),
] as Part[]));
const FLOWERS = ['#e2574c', '#f4c64a', '#f6f1e4', '#7d86d8'], GRASS = ['#7f9a48', '#a3b255', '#91a64c'];
const birds = (kind: A.SmallBird, title: string) => {
  const s = new Sheet(title).shadows(16).plants('tuft', 2200, 26, GRASS).plants('bloom', 260, 26, FLOWERS), bird = (pose: 'stand' | 'up' | 'down') => solid(merge(A.smallBird(kind, pose)));
  s.add(bird('stand'), -2.6, 2.6, 0.3, 'On the ground', 0, 1.3); s.add(bird('stand'), -0.9, 3.4, 2.6);
  s.add(bird('up'), 0.6, 0.5, 0.5, 'Flying', 2.6, 3.7); s.add(bird('down'), 2.6, -1, -0.5, '', 3.6); s.add(bird('up'), -1.9, -3, 0.9, '', 4.2);
  s.add(person(), 4.4, 1, 0, 'Person', 0, 2.9);
  return s.look([1, 2.6, 14], [0.8, 2.2, 0]);
};
const sheets: Record<string, () => Sheet> = {
  'lapwing': () => birds(A.LAPWING, 'Draft: Lapwing'),
  'petal-dragon': () => {
    const s = new Sheet('Draft: Petal dragon').shadows(34).plants('tuft', 3000, 70, GRASS).plants('bloom', 500, 70, FLOWERS);
    s.add(solid(merge(A.petalDragon())), 0, 0, 0.3, '', 1); s.add(person(), 6, 12, 0, 'Person', 0, 2.9); s.add(solid(PLANT_GEOMETRY.oak.near), -24, -22); s.add(solid(PLANT_GEOMETRY.birch.near), 22, -12);
    return s.look([6, 6.5, 46], [0.5, 8, 0]);
  },
};

const only = new URLSearchParams(location.search).get('only'), pictures: Record<string, string> = {};
for (const [name, make] of Object.entries(sheets)) if (!only || name.startsWith(only)) {
  const f = document.createElement('figure'), img = new Image(); img.src = pictures[name] = make().draw(); f.append(img); document.body.append(f);
}
Object.assign(window, { pictures });
