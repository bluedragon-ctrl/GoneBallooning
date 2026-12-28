import * as THREE from 'three';
import { CFG } from '../config';
import { FIELD } from './glass';
import { installCloudShadows } from './cloudShadows';
import { installHaze } from './haze';
import { installSoftShadows } from './softShadows';

/*
 * The POC was tuned on three.js r128: colours were used as they are, without colour management,
 * and lights were a factor of pi brighter. Both are kept here, so its palette still applies.
 * Must run before any THREE.Color is made, which is why main.ts imports this file first.
 */
THREE.ColorManagement.enabled = false;
export const LIGHT = Math.PI;
/** Things on this layer are not drawn themselves, only their shadows are. */
export const SHADOW_LAYER = 1;

/** Sky dome, stars, sun and moon lie behind the farthest land, which stays until one chunk past the view. */
export const SKY_RADIUS = CFG.world.view + 3 * CFG.world.chunk;

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  fog: THREE.Fog;
}

const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true });
/**
 * These look the same. Things drawn one by one, plants, and other things drawn many at once each need a shader of their
 * own, and with one material for all, three.js would look the shader up again whenever they take turns.
 */
export const material = lambert(), plantMaterial = lambert(), crowdMaterial = lambert();
/** For parts of crowds that shine. */
export const crowdShine = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Light in the air. Each kind gets one of its own, because its strength changes. */
export const airLight = (color: string) => Object.assign(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), { defines: { LIGHT_IN_AIR: '' } });

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  installSoftShadows();
  installHaze();
  installCloudShadows();
  const scene = new THREE.Scene(), fog = new THREE.Fog('#ffd9a6', 200, 1000);
  scene.fog = fog;
  scene.matrixAutoUpdate = false; // it never moves, and would have the place of everything in it worked out again every frame
  const camera = new THREE.PerspectiveCamera(FIELD, 1, 0.3, SKY_RADIUS * 1.1);
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  return { renderer, scene, camera, fog };
}
