import * as THREE from 'three';
import { CFG } from '../config';
import { PLANT_GEOMETRY } from '../render/plants/models';
import type { Stage } from '../render/stage';
import { goneBeyond } from '../render/sway';
import type { WorldView } from '../render/worldView';
import type { Simulation } from '../sim/simulation';

/** Seconds between two looks at what is under the cursor. */
const LOOK_AGAIN = 0.2;

/** For testing: a label at the cursor that names what is there and says how far away it is. */
export class Pointer {
  private readonly label = document.createElement('pre');
  private readonly ray = new THREE.Raycaster();
  private readonly names = new Map<THREE.BufferGeometry, string>();
  private readonly at = new THREE.Vector2();
  private readonly sphere = new THREE.Sphere();
  private readonly matrix = new THREE.Matrix4();
  private mouse: { x: number; y: number } | null = null;
  private wait = 0;

  constructor(private readonly sim: Simulation, private readonly view: WorldView, private readonly stage: Stage) {
    this.label.id = 'pointed';
    this.label.hidden = true;
    document.body.append(this.label);
    // a model that serves for several distances is named after the nearest
    for (const [kind, g] of Object.entries(PLANT_GEOMETRY)) for (const v of ['far', 'mid', 'near'] as const) this.names.set(g[v], `${kind}, ${v} model`);
    const canvas = stage.renderer.domElement;
    canvas.addEventListener('pointermove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY };
      this.follow();
    });
    canvas.addEventListener('pointerleave', () => { this.mouse = null; });
  }

  update(dt: number, on: boolean): void {
    this.label.hidden = !on || !this.mouse;
    if (this.label.hidden || !this.mouse || (this.wait -= dt) > 0) return;
    this.wait = LOOK_AGAIN;
    const { renderer, camera } = this.stage, { clientWidth: w, clientHeight: h } = renderer.domElement, { balloon: b } = this.sim, { origin } = this.view;
    this.ray.setFromCamera(this.at.set((this.mouse.x / w) * 2 - 1, 1 - (this.mouse.y / h) * 2), camera);
    const hit = this.first();
    this.label.textContent = hit
      ? `${this.nameOf(hit.object as THREE.Mesh)}\n${Math.hypot(hit.point.x + origin.x - b.x, hit.point.z + origin.z - b.z).toFixed(0)} m from the balloon, level\n${hit.distance.toFixed(0)} m from the camera`
      : 'sky';
    this.follow();
  }

  /** Beside the cursor, and never outside the window. */
  private follow(): void {
    if (!this.mouse) return;
    const { offsetWidth: w, offsetHeight: h } = this.label;
    this.label.style.left = Math.min(this.mouse.x + 16, innerWidth - w - 4) + 'px';
    this.label.style.top = Math.min(this.mouse.y + 16, innerHeight - h - 4) + 'px';
  }

  private nameOf(m: THREE.Mesh): string {
    return this.names.get(m.geometry) ?? (m.material === this.view.chunks.water.material ? 'water' : this.view.chunks.isGround(m) ? 'ground' : 'other');
  }

  /** The nearest solid thing or water on the ray. Looks at the nearest meshes first and stops when no other can be nearer. */
  private first(): THREE.Intersection | null {
    const { ray, sphere } = this, { water } = this.view.chunks, meshes: { mesh: THREE.Mesh; from: number }[] = [];
    this.stage.scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.layers.test(ray.layers) || Array.isArray(m.material)) return;
      // the sky, lights, mist and clouds are no things to measure
      if (m.material !== water.material && (m.material.transparent || !m.material.depthWrite || !(m.material as THREE.MeshLambertMaterial).isMeshLambertMaterial)) return;
      const many = m as THREE.InstancedMesh, own = many.isInstancedMesh ? many.boundingSphere : null;
      if (many.isInstancedMesh && !own) many.computeBoundingSphere();
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      sphere.copy(many.isInstancedMesh ? many.boundingSphere! : m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
      if (many.isInstancedMesh) many.boundingSphere = own; // animals move, and an old one would hide them
      if (ray.ray.intersectsSphere(sphere)) meshes.push({ mesh: m, from: ray.ray.origin.distanceTo(sphere.center) - sphere.radius });
    });
    meshes.sort((a, b) => a.from - b.from);
    let best: THREE.Intersection | null = null;
    for (const { mesh, from } of meshes) {
      if (best && from > best.distance) break;
      const many = mesh as THREE.InstancedMesh, own = many.isInstancedMesh ? many.boundingSphere : null;
      const hit = ray.intersectObject(mesh, false).find((h) => !this.gone(mesh, h.instanceId));
      if (many.isInstancedMesh) many.boundingSphere = own;
      if (hit && (!best || hit.distance < best.distance)) best = hit;
    }
    return best;
  }

  /** Small plants that have shrunk away are still there for the ray. */
  private gone(m: THREE.Mesh, i: number | undefined): boolean {
    if (i === undefined || !('SHRINKS' in ((m.material as THREE.Material).defines ?? {}))) return false;
    (m as THREE.InstancedMesh).getMatrixAt(i, this.matrix);
    const { origin } = this.view, { x, z } = this.sim.balloon, { elements: p } = this.matrix, { elements: q } = m.matrixWorld, half = CFG.world.chunk / 2;
    const away = (px: number, pz: number) => Math.hypot(px + origin.x - x, pz + origin.z - z);
    return goneBeyond(away(p[12] + q[12], p[14] + q[14]), away(q[12] + half, q[14] + half));
  }
}
