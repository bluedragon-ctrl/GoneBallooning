import { material } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import type { PlantKind } from '../src/data/plants';
import { glowShells, loft, merge, part, type Part } from '../src/render/geometry';
import { PLANT_GEOMETRY } from '../src/render/plants/models';

/** One picture: a piece of ground with light, labels and a title. */
const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;

export type Height = (x: number, z: number) => number;
export const flat: Height = (x, z) => Math.sin(x * 0.11) * 0.12 + Math.cos(z * 0.13) * 0.12;
export const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

export class Sheet {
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
  plants(kind: PlantKind, n: number, r: number, colors: string[], inner = 0, size = 1, cx = 0, cz = 0) {
    const m = new THREE.InstancedMesh(PLANT_GEOMETRY[kind].near, material.clone(), n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = random() * 6.283, q = Math.sqrt(inner * inner + random() * (r * r - inner * inner)), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q;
      o.position.set(x, this.height(x, z), z); o.rotation.y = a * 5; o.scale.setScalar(size * (0.7 + random() * 0.6)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[Math.floor(random() * colors.length)]));
    }
    m.frustumCulled = false; m.receiveShadow = true; this.scene.add(m); return this;
  }
  /** Trees that keep their distance from each other; free says where they may stand. */
  trees(kind: PlantKind, n: number, r: number, apart: number, free: (x: number, z: number) => boolean, size = 1) {
    const spots: [number, number][] = [], o = new THREE.Object3D();
    for (let i = 0; i < n * 12 && spots.length < n; i++) { const x = (random() * 2 - 1) * r, z = (random() * 2 - 1) * r; if (free(x, z) && this.taken.every(([a, b]) => Math.hypot(a - x, b - z) > apart)) { spots.push([x, z]); this.taken.push([x, z]); } }
    const m = new THREE.InstancedMesh(PLANT_GEOMETRY[kind].near, material.clone(), spots.length);
    spots.forEach(([x, z], i) => { o.position.set(x, this.height(x, z), z); o.rotation.y = i * 2.4; o.scale.setScalar(size * (0.8 + random() * 0.4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.scene.add(m); return this;
  }
  private taken: [number, number][] = [];
  /** Shining parts, and at night the light around them, as render/landmarkView.ts draws them. */
  shine(g: THREE.BufferGeometry, lights: readonly { x: number; y: number; z: number; r: number }[], color: string, strength = 0.022) {
    const parts = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); if (!this.night) (parts.material as THREE.MeshBasicMaterial).color.setScalar(0.82); parts.position.y = this.height(0, 0); this.scene.add(parts);
    if (this.night) for (const l of lights) { const m = new THREE.Mesh(glowShells(16), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(l.x, l.y, l.z); m.scale.set(l.r, l.r * 0.7, l.r); this.scene.add(m); }
    return this;
  }
/** A still picture of the smoke that render/smokeView.ts moves. */
  smoke(q: { x: number; y: number; z: number; color: string }) {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), new THREE.MeshLambertMaterial({ color: q.color, transparent: true, opacity: 0.55, flatShading: true }), 60), o = new THREE.Object3D();
    for (let i = 0; i < 60; i++) { const k = i / 60, size = 0.5 + 4 * Math.sqrt(k); o.position.set(q.x + 34 * k * k + Math.cos(i * 2.4) * size * 0.4, q.y + 75 * k, q.z - 10 * k * k + Math.sin(i * 2.4) * size * 0.4); o.rotation.set(i, i * 2, 0); o.scale.setScalar(size * (1 - 0.5 * k)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.frustumCulled = false; this.scene.add(m); return this;
  }
  /** Water at height 0, seen through from above and mirroring at a flat angle, as render/water.ts draws it. */
  water(color = '#5fa6a8', sky = '#cfe6ee') {
    const m = new THREE.MeshLambertMaterial({ color, transparent: true, flatShading: true }), g = new THREE.PlaneGeometry(400, 400, 160, 160).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.05 * Math.sin(p.getX(i) * 0.9 + p.getZ(i) * 0.5) + 0.04 * Math.sin(p.getZ(i) * 1.3 - p.getX(i) * 0.3));
    m.onBeforeCompile = (h) => { h.uniforms.skyTone = { value: new THREE.Color(sky) }; h.fragmentShader = 'uniform vec3 skyTone;\n' + h.fragmentShader.replace('#include <color_fragment>', `float slant = 1. - abs(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)));
diffuseColor.rgb = mix(diffuseColor.rgb, skyTone, .3 * slant); diffuseColor.a = mix(.35, .9, pow(slant, 2.2));`); };
    const w = new THREE.Mesh(g, m); this.scene.add(w); return this;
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

export const solid = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; };
/** The size of the player's balloon, 14.3 m high and 9 m wide. */
export const balloon = () => solid(merge([part(loft([[0, 2.9, 0.9], [0, 5, 2.3], [0, 7.5, 3.9], [0, 10, 4.5], [0, 12.4, 3.7], [0, 13.8, 2], [0, 14.3, 0.4]], 14), '#d9573f'), part(loft([[0, 8.6, 4.36], [0, 10, 4.62], [0, 11, 4.42]], 14), '#f4e3b8'), part(new THREE.BoxGeometry(1.6, 1.2, 1.6), '#8a5a3a', { at: [0, 0.6, 0] }), ...[-0.7, 0.7].flatMap((x) => [-0.7, 0.7].map((z) => part(new THREE.BoxGeometry(0.06, 2, 0.06), '#5f4231', { at: [x, 2.1, z] })))]));
export const person = () => solid(merge([
  part(loft([[0, 1.0, 0.24], [0, 1.45, 0.3], [0, 1.8, 0.14]], 6), '#3f6d8c'), part(new THREE.IcosahedronGeometry(0.23, 1), '#e8b48c', { at: [0, 2.05, 0] }), part(new THREE.CylinderGeometry(0.2, 0.32, 0.12, 7), '#8a5a3a', { at: [0, 2.24, 0] }),
  ...[-0.13, 0.13].map((z) => part(loft([[0, 1.05, 0.13, z], [0, 0, 0.1, z]], 5), '#5a4638')), ...[-0.34, 0.34].map((z) => part(loft([[0, 1.7, 0.09, z * 0.8], [0.06, 1.0, 0.07, z]], 5), '#3f6d8c')),
] as Part[]));
