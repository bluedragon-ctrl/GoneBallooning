import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { CFG } from '../config';
import { CLOUDS_TAKE, LIGHTNING, MOONLIGHT, SKY, SKY_GLOW } from '../data/light';
import type { WeatherState } from '../data/windAndWeather';
import { daylightAt } from '../sim/daylight';
import { mix, smooth } from '../sim/math';
import type { Flash } from '../sim/showers';
import { skyPath, skyWay } from '../sim/sun';
import { dither, DITHERED } from './dither';
import { GLOW, setHaze } from './haze';
import { LIGHT, SHADOW_LAYER, SKY_RADIUS } from './stage';

const DISC = SKY_RADIUS * 0.95; // in front of the stars
/** Radius of the sun as seen from the land, as a slope. */
export const SUN_WIDE = 0.046;
const COLOURS = ['top', 'middle', 'horizon', 'light', 'above', 'below'] as const;
type ColourName = (typeof COLOURS)[number];
const KEYS = SKY.map((k) => ({ ...k, colour: Object.fromEntries(COLOURS.map((c) => [c, new THREE.Color(k[c])])) as Record<ColourName, THREE.Color> }));

const BOLT = new THREE.Color(LIGHTNING.color);

/** Sky, sun, light and haze by hour and weather. Moon and stars are drawn by nightSky/view.ts. */
export class Sky {
  /** Current colours; the horizon is also the colour of the haze. */
  readonly tone = Object.fromEntries(COLOURS.map((c) => [c, new THREE.Color()])) as Record<ColourName, THREE.Color>;
  daylight = 1;
  /** How clearly the stars show, 0 to 1. */
  starlight = 0;
  /** The same for the moon, 0 while the sun is up. */
  moonlight = 0;
  /** How clearly the sun shows, 0 at night. */
  sunlight = 0;
  private readonly group = new THREE.Group();
  private readonly hemi = new THREE.HemisphereLight('#ffffff', '#7d7a63', 1);
  private readonly sun = new SunLight('#ffffff', 1);
  /** Metres from the camera to where shadows end, without the looking glass. */
  private reach: number = CFG.shadows.medium.reach;
  /** Towards the sun, or at night the moon. */
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  /** Where the light on the land comes from: the same, but never quite as low. */
  readonly lightDir = new THREE.Vector3(0, 1, 0);
  private readonly grey = new THREE.Color();
  private readonly glow = new THREE.Color();
  private readonly halo = new THREE.Color();
  /** Low mist is paler than the haze. */
  private readonly mist = new THREE.Color();
  /** 0 = open sky, 1 = nothing but haze overhead. */
  private readonly closed = { value: 0 };
  /** Light of lightning in the sky, and where it comes from. */
  private readonly flash = { light: { value: new THREE.Color(0) }, from: { value: new THREE.Vector3(1, 0, 0) } };
  private readonly sunDisc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene, private readonly fog: THREE.Fog) {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.2;
    sun.shadow.camera.layers.enable(SHADOW_LAYER);
    scene.add(this.hemi, sun, this.group);
    this.group.add(this.dome());

    this.sunDisc = this.disc(DISC * SUN_WIDE, '#fff3cf');
  }

  setShadows(size: number, reach: number): void {
    const { shadow } = this.sun;
    this.reach = reach;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.depthTexture?.dispose();
    shadow.map?.dispose();
    shadow.map = null; // made again at the new size
  }

  /** seen = how far the land can be seen in clear air; moonLit = how much of the moon is lit, 0 to 1. */
  update(hour: number, weather: WeatherState, seen: number, moonLit: number): void {
    let i = 1;
    while (KEYS[i].hour < hour) i++;
    const a = KEYS[i - 1], b = KEYS[i], k = (hour - a.hour) / (b.hour - a.hour), { tone, grey, sun, hemi, sunDir, lightDir } = this, { dark } = weather;
    for (const c of COLOURS) {
      const v = tone[c].copy(a.colour[c]).lerp(b.colour[c], k);
      if (c === 'above' || c === 'below') continue;
      const l = v.r * 0.35 + v.g * 0.5 + v.b * 0.15;
      v.lerp(grey.setRGB(l * 0.82, l * 0.87, l * 0.92), dark * CLOUDS_TAKE.colour);
    }
    const { up, along: p } = skyPath(hour);
    skyWay(hour, sunDir);
    const { direct, soft } = MOONLIGHT, moon = up ? 1 : mix(direct[0], direct[1], moonLit); // sun and moon take turns while neither shines
    const fade = smooth(0, 0.16, Math.sin(p * Math.PI));
    lightDir.copy(sunDir);
    lightDir.y = Math.max(lightDir.y, 0.2);
    lightDir.normalize();
    sun.position.copy(lightDir); // only its direction counts
    const closed = this.closed.value = smooth(CFG.haze.overhead[0], CFG.haze.overhead[1], weather.fog); // full in mist, most of it in a storm, a hint in rain
    this.daylight = daylightAt(hour);

    sun.color.copy(tone.light);
    sun.intensity = LIGHT * mix(a.lightPower, b.lightPower, k) * moon * fade * (1 - dark * CLOUDS_TAKE.sun);
    hemi.color.copy(tone.above);
    hemi.groundColor.copy(tone.below);
    hemi.intensity = LIGHT * mix(a.softPower, b.softPower, k) * (1 - dark * CLOUDS_TAKE.soft) * mix(mix(soft[0], soft[1], moonLit), 1, this.daylight);
    this.glow.copy(tone.light).multiplyScalar((1 - dark) * (1 - closed) * (up ? SKY_GLOW.sun : SKY_GLOW.moon * moon) * smooth(0, 0.06, Math.sin(p * Math.PI))); // none while sun and moon take turns
    setHaze(sunDir, this.glow, this.mist.copy(tone.horizon).lerp(tone.above, CFG.mist.pale), hour, weather);
    this.sunDisc.visible = up;
    this.sunDisc.position.copy(sunDir).multiplyScalar(DISC);
    this.sunDisc.lookAt(this.group.position);
    const clear = smooth(0, 0.1, sunDir.y) * (1 - dark) * (1 - closed);
    this.sunDisc.material.opacity = clear;
    this.moonlight = up ? 0 : clear;
    this.sunlight = up ? clear : 0;
    this.starlight = (1 - this.daylight) * (1 - dark * CLOUDS_TAKE.stars) * (1 - closed);
    this.fog.color.copy(tone.horizon);
    this.fog.far = Math.min((CFG.world.view - 90) * weather.fog, seen - 90); // a shorter view does not thicken mist and rain
    this.fog.near = this.fog.far * mix(CFG.haze.near[0], CFG.haze.near[1], weather.fog);
  }

  /** The colour of the sky at this height, -1 to 1, as the dome shows it; with the glow around the sun or moon if that is there. */
  colourAt(y: number, glows: boolean, out: THREE.Color): THREE.Color {
    const { top, middle, horizon } = this.tone;
    out.copy(horizon).lerp(middle, smooth(0.03, 0.24, y)).lerp(top, smooth(0.2, 0.75, y)).lerp(horizon, this.closed.value);
    return glows ? out.add(this.halo.copy(this.glow).multiplyScalar(0.75)) : out;
  }

  /** Shadows reach so many times farther in the looking glass. They stay as sharp, because its picture is narrower. */
  shadowsReach(closer: number): void {
    this.sun.shadow.camera.far = this.reach * closer;
  }

  /** Colours the soft light from above by a share, until the next update. */
  shineOnLand(color: THREE.Color, share: number): void {
    this.hemi.color.lerp(color, share);
  }

  /** Lightning: the sky brightens, most on its side, and the soft light on the land with it. Until the next update. */
  lighten({ angle, power }: Flash): void {
    const { light, from } = this.flash, { tone, hemi } = this;
    light.value.copy(BOLT).multiplyScalar(LIGHTNING.side * power);
    if (!power) return;
    from.value.set(Math.cos(angle), 0.25, Math.sin(angle)).normalize();
    for (const c of [tone.top, tone.middle, tone.horizon]) c.add(this.halo.copy(BOLT).multiplyScalar(LIGHTNING.all * power));
    this.fog.color.copy(tone.horizon);
    hemi.color.lerp(BOLT, 0.3 * power);
    hemi.intensity *= 1 + LIGHTNING.land * power;
  }

  /** Keeps the sky around the camera. */
  follow(camera: THREE.Camera): void {
    this.group.position.copy(camera.position);
  }

  private disc(r: number, color: string) {
    const m = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.CircleGeometry(r, 9), new THREE.MeshBasicMaterial({ color, fog: false, transparent: true, depthWrite: false }));
    m.renderOrder = -7;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  private dome(): THREE.Mesh {
    const g = new THREE.IcosahedronGeometry(SKY_RADIUS, 16), p = g.attributes.position, face = new Float32Array(p.count * 3), v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) { // one direction per facet keeps the sky low poly too
      v.set(0, 0, 0);
      for (let j = 0; j < 3; j++) v.add(q.fromBufferAttribute(p, i + j));
      v.normalize();
      for (let j = 0; j < 3; j++) v.toArray(face, (i + j) * 3);
    }
    g.setAttribute('face', new THREE.BufferAttribute(face, 3));
    const { top, middle, horizon } = this.tone;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { top: { value: top }, mid: { value: middle }, hor: { value: horizon }, sun: { value: this.sunDir }, glow: { value: this.glow }, closed: this.closed, flash: this.flash.light, flashFrom: this.flash.from, ditherBy: { value: dither } },
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'attribute vec3 face;varying vec3 f;void main(){f=face;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 f;uniform vec3 top,mid,hor,sun,glow,flash,flashFrom;uniform float closed;
        ${DITHERED}${GLOW}
        void main(){
          vec3 c=mix(hor,mid,smoothstep(.03,.24,f.y));
          c=mix(c,top,smoothstep(.2,.75,f.y));
          c=mix(c,hor,closed);
          c+=glowAround(f,sun,glow);
          c+=flash*pow(max(dot(f,flashFrom),0.),5.)*smoothstep(.0,.14,f.y); // none at the horizon, where the sky must stay the colour of the haze
          gl_FragColor=vec4(dithered(c),1.);
        }`,
    }));
    m.renderOrder = -9;
    m.frustumCulled = false;
    return m;
  }
}
