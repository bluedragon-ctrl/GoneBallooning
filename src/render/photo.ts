import * as THREE from 'three';
import { CFG } from '../config';
import { HALF } from './glass';
import type { Stage } from './stage';

const { width: WIDTH, height: HEIGHT, frame: FRAME } = CFG.camera;
/** Of a screen on which the frame is as tall as it can be, this would be the height in the pixels of a photo. */
export const SCREEN_TALL = HEIGHT / FRAME.tall;

/** Height of the camera's frame as a share of the screen's height. On upright screens its width sets the limit. */
export const frameShare = (aspect: number) => Math.min(FRAME.tall, (FRAME.wide * aspect * HEIGHT) / WIDTH);

/** Half the field of view of a photo from top to bottom, as a slope. The same on every screen; on a wide one, zoom means the same as in the looking glass. */
export const slopeAt = (zoom: number) => (HALF * FRAME.tall) / zoom;
const degrees = (slope: number) => (Math.atan(slope) * 360) / Math.PI;

/** The field of view of the whole screen that puts just the photo into the frame. */
export const screenField = (zoom: number, aspect: number) => degrees(slopeAt(zoom) / frameShare(aspect));

/** Looks the same way as the camera of the screen, but sees only what is in the frame. */
export function photoCamera(screen: THREE.PerspectiveCamera, zoom: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(degrees(slopeAt(zoom)), WIDTH / HEIGHT, screen.near, screen.far);
  camera.position.copy(screen.position);
  camera.quaternion.copy(screen.quaternion);
  return camera;
}

/** Draws the scene once more at the size of a photo. The pixels are fetched without holding up the game. */
export async function picture({ renderer, scene }: Stage, camera: THREE.PerspectiveCamera): Promise<Uint8Array<ArrayBuffer>> {
  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { samples: 4 }), { shadowMap } = renderer, pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  try {
    shadowMap.autoUpdate = false; // those of the screen are still right
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(null);
    shadowMap.autoUpdate = true;
  }
  try {
    await renderer.readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT, pixels);
  } finally {
    target.dispose();
  }
  return pixels;
}
