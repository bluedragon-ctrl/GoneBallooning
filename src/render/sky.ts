import * as THREE from 'three';
import { CFG } from '../config';
import { SKY, SUNRISE, SUNSET } from '../data/sky';
import type { WeatherState } from '../data/weather';
import { mix, mod, smooth, TAU } from '../sim/math';
import { modelRandom } from './geometry';
import { LIGHT } from './stage';

const COLOURS = ['top', 'middle', 'horizon', 'light', 'above', 'below'] as const;
type ColourName = (typeof COLOURS)[number];
const KEYS = SKY.map((k) => ({ ...k, colour: Object.fromEntries(COLOURS.map((c) => [c, new THREE.Color(k[c])])) as Record<ColourName, THREE.Color> }));

/** Sky, sun, moon, stars, light and haze by hour and weather. */
export class Sky {
  /** Current colours; the horizon is also the colour of the haze. */
  readonly tone = Object.fromEntries(COLOURS.map((c) => [c, new THREE.Color()])) as Record<ColourName, THREE.Color>;
  daylight = 1;
  private readonly group = new THREE.Group();
  private readonly hemi = new THREE.HemisphereLight('#ffffff', '#7d7a63', 1);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 1);
  private readonly sunDir = new THREE.Vector3(0, 1, 0);
  private readonly lightDir = new THREE.Vector3(0, 1, 0);
  private readonly grey = new THREE.Color();
  private readonly glow = new THREE.Color();
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly sunDisc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly moonDisc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene, private readonly fog: THREE.Fog) {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.16;
    Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 1000 });
    scene.add(this.hemi, sun, sun.target, this.group);
    this.group.add(this.dome());

    const pos: number[] = [];
    for (let i = 0; i < 900; i++) {
      const y = modelRandom(), a = modelRandom() * TAU, r = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * r * 1900, y * 1900, Math.sin(a) * r * 1900);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff4d8', size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.renderOrder = -8;
    this.stars.frustumCulled = false;
    this.group.add(this.stars);
    this.sunDisc = this.disc(85, '#fff3cf');
    this.moonDisc = this.disc(52, '#e8ecff');
  }

  update(hour: number, weather: WeatherState): void {
    let i = 1;
    while (KEYS[i].hour < hour) i++;
    const a = KEYS[i - 1], b = KEYS[i], k = (hour - a.hour) / (b.hour - a.hour), { tone, grey, sun, hemi, sunDir, lightDir } = this, { dark } = weather;
    for (const c of COLOURS) {
      const v = tone[c].copy(a.colour[c]).lerp(b.colour[c], k);
      if (c === 'above' || c === 'below') continue;
      const l = v.r * 0.35 + v.g * 0.5 + v.b * 0.15;
      v.lerp(grey.setRGB(l * 0.82, l * 0.87, l * 0.92), dark * 0.85);
    }
    const day = SUNSET - SUNRISE, up = hour > SUNRISE && hour < SUNSET, p = up ? (hour - SUNRISE) / day : mod(hour - SUNSET, 24) / (24 - day);
    sunDir.set(Math.cos(p * Math.PI), Math.sin(p * Math.PI) * 0.85, 0.5).normalize();
    const fade = smooth(0, 0.16, Math.sin(p * Math.PI));
    lightDir.copy(sunDir);
    lightDir.y = Math.max(lightDir.y, 0.2);
    lightDir.normalize();
    this.daylight = smooth(5, 7, hour) * (1 - smooth(18.8, 20.6, hour));

    sun.color.copy(tone.light);
    sun.intensity = LIGHT * mix(a.lightPower, b.lightPower, k) * fade * (1 - dark * 0.85);
    hemi.color.copy(tone.above);
    hemi.groundColor.copy(tone.below);
    hemi.intensity = LIGHT * mix(a.softPower, b.softPower, k) * (1 - dark * 0.22);
    this.glow.copy(tone.light).multiplyScalar((1 - dark) * (up ? 0.9 : 0.16));
    this.sunDisc.visible = up;
    this.moonDisc.visible = !up;
    const d = up ? this.sunDisc : this.moonDisc;
    d.position.copy(sunDir).multiplyScalar(1850);
    d.lookAt(this.group.position);
    d.material.opacity = smooth(0, 0.1, sunDir.y) * (1 - dark);
    this.stars.material.opacity = (1 - this.daylight) * (1 - dark * 0.95);
    this.fog.color.copy(tone.horizon);
    this.fog.far = (CFG.world.view - 90) * weather.fog;
    this.fog.near = this.fog.far * mix(0.05, 0.2, weather.fog);
  }

  /** Keeps the sky around the camera, and the sharp shadows around the point of interest. */
  follow(camera: THREE.Camera, x: number, y: number, z: number): void {
    this.group.position.copy(camera.position);
    this.sun.target.position.set(x, y, z);
    this.sun.position.copy(this.lightDir).multiplyScalar(480).add(this.sun.target.position);
  }

  private disc(r: number, color: string) {
    const m = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.CircleGeometry(r, 9), new THREE.MeshBasicMaterial({ color, fog: false, transparent: true, depthWrite: false }));
    m.renderOrder = -7;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  private dome(): THREE.Mesh {
    const g = new THREE.IcosahedronGeometry(2000, 16), p = g.attributes.position, face = new Float32Array(p.count * 3), v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) { // one direction per facet keeps the sky low poly too
      v.set(0, 0, 0);
      for (let j = 0; j < 3; j++) v.add(q.fromBufferAttribute(p, i + j));
      v.normalize();
      for (let j = 0; j < 3; j++) v.toArray(face, (i + j) * 3);
    }
    g.setAttribute('face', new THREE.BufferAttribute(face, 3));
    const { top, middle, horizon } = this.tone;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { top: { value: top }, mid: { value: middle }, hor: { value: horizon }, sun: { value: this.sunDir }, glow: { value: this.glow } },
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'attribute vec3 face;varying vec3 f;void main(){f=face;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 f;uniform vec3 top,mid,hor,sun,glow;
        void main(){
          vec3 c=mix(hor,mid,smoothstep(.03,.24,f.y));
          c=mix(c,top,smoothstep(.2,.75,f.y));
          float d=max(dot(f,sun),0.);
          c+=glow*(pow(d,5.)*.35+pow(d,40.)*.4);
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    m.renderOrder = -9;
    m.frustumCulled = false;
    return m;
  }
}
