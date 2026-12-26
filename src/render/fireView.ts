import * as THREE from 'three';
import { FIRE, fireLook, type FireKind } from '../data/fires';
import { landmarkKind } from '../data/landmarks';
import { toWorld } from '../sim/landmarks';
import { mix, nearest } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { Refresh, type Frame } from './frame';
import { glowShells, merge, part } from './geometry';
import { airLight } from './stage';

interface Fire { x: number; y: number; z: number; kind: FireKind }

/** A flame 1 m high and 1 m around its middle, with its foot at 0. */
const flameParts = () => [
  part(new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), FIRE.outer, { vary: 0.2 }),
  part(new THREE.ConeGeometry(0.6, 0.62, 5).translate(0.45, 0.31, 0.37), FIRE.inner, { vary: 0.2 }),
];

/** All open fires, and the light around them at night. Flames bend with the wind at their place. Drawn in two calls, however many there are. */
export class FireView {
  private readonly flames = new THREE.InstancedMesh(merge(flameParts()), new THREE.MeshBasicMaterial({ vertexColors: true }), FIRE.count);
  /** Each has the strength of its light in its colour. */
  private readonly lights = new THREE.InstancedMesh(glowShells(14), airLight('#ffffff'), FIRE.count);
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly across = new THREE.Vector3();
  private readonly w = { x: 0, y: 0, z: 0 };
  private readonly look = new Refresh(3, 150);
  private fires: Fire[] = [];

  constructor(scene: THREE.Scene, private readonly sim: Simulation) {
    this.lights.setColorAt(0, this.color); // or the first frame would be drawn without colours of their own
    for (const m of [this.flames, this.lights]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  get count(): number {
    return this.fires.length;
  }

  update(f: Frame): void {
    if (this.look.due(f)) this.fires = nearest(this.sim.landmarks.around(f.x, f.z, f.reach).flatMap((l) => (landmarkKind(l.kind).fires ?? []).map(({ x, y, z, kind }): Fire => {
      const [wx, wz] = toWorld(l, x, z);
      return { x: wx, y: l.y + y, z: wz, kind };
    })), f, FIRE.count);
    const { sim, w, dummy, flames, lights } = this, night = 1 - f.daylight, dark = night > 0.05;
    this.fires.forEach((q, i) => {
      const look = fireLook(q.kind), t = f.calm ? 0 : f.t + q.x, waves = f.calm ? 0 : Math.sin(t * 9) * Math.sin(f.t * 6.1 + q.z);
      const flicker = 1 - FIRE.flicker + FIRE.flicker * waves, rain = look.sheltered ? 1 : 1 - FIRE.rain * sim.weather.wet;
      const tall = look.tall * mix(look.day, 1, night) * rain;
      dummy.position.set(q.x - f.origin.x, q.y, q.z - f.origin.z);
      dummy.rotation.set(0, 0, 0);
      if (!look.sheltered) {
        sim.windAt(q.x, q.z, q.y + tall / 2, w);
        const speed = Math.hypot(w.x, w.z), bend = Math.min(FIRE.most, Math.atan(speed / FIRE.bends) * (1 + 0.25 * waves));
        // around the level axis across the wind, so that the tip points where the wind blows
        if (speed > 0.01) dummy.quaternion.setFromAxisAngle(this.across.set(w.z / speed, 0, -w.x / speed), bend);
      }
      dummy.scale.set(tall * look.wide, tall * flicker, tall * look.wide);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
      if (!dark) return;
      dummy.position.y += tall * 0.45;
      dummy.quaternion.identity();
      dummy.scale.setScalar(look.light * flicker);
      dummy.updateMatrix();
      lights.setMatrixAt(i, dummy.matrix);
      lights.setColorAt(i, this.color.set(FIRE.light).multiplyScalar(look.power * rain));
    });
    flames.count = this.fires.length;
    lights.count = dark ? this.fires.length : 0;
    lights.material.opacity = night;
    flames.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = lights.instanceColor!.needsUpdate = true;
  }
}
