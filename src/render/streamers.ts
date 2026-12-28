import * as THREE from 'three';

const look = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** The wind that cloth follows: its speed, m/s, how far it lifts the cloth from hanging down, 0, to straight out, 1, and which way it blows, 1 long. */
export interface Blow { speed: number; out: number; dx: number; dz: number }

/** Cloth tied to a landmark. It streams with the wind there and hangs down when it is calm. */
export abstract class Streamers {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), look);
  protected readonly at: THREE.BufferAttribute;
  /** The wind they follow, a little late. */
  private wx = 0;
  private wz = 0;
  private fresh = true;

  /** colorOf gives the colour of each corner. lifts: in wind of this speed (m/s) they hang halfway between down and straight out. low, high: heights they lie between; radius: that of a ball around all of them, metres. */
  constructor(corners: number, colorOf: (corner: number) => string, private readonly lifts: number, low: number, high: number, radius: number) {
    const g = this.mesh.geometry, colors = new Float32Array(corners * 3), c = new THREE.Color();
    for (let i = 0; i < corners; i++) c.set(colorOf(i)).toArray(colors, i * 3);
    this.at = new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (low + high) / 2, 0), radius);
    this.mesh.castShadow = true;
  }

  /** wx and wz are the wind as the landmark sees it, t the time in seconds, dt the time since the last picture. */
  update(wx: number, wz: number, t: number, dt: number, calm = false): void {
    const k = this.fresh ? 1 : 1 - Math.exp(-dt / 1.5);
    this.fresh = false;
    this.wx += (wx - this.wx) * k;
    this.wz += (wz - this.wz) * k;
    const speed = Math.hypot(this.wx, this.wz), blows = speed > 0.01;
    this.pose({ speed, out: speed / Math.hypot(speed, this.lifts), dx: blows ? this.wx / speed : 1, dz: blows ? this.wz / speed : 0 }, t, calm);
    this.at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  /** Puts all corners into `at`. */
  protected abstract pose(wind: Blow, t: number, calm: boolean): void;

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
