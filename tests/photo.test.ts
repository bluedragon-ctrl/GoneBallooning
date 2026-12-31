import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { CameraRig } from '../src/render/cameraRig';
import type { Frame } from '../src/render/frame';
import { fieldAt } from '../src/render/glass';
import { frameShare, photoCamera, screenField } from '../src/render/photo';
import { Simulation } from '../src/sim/simulation';
import { fileName } from '../src/ui/dom';
import { PhotoStore, tooMany } from '../src/ui/photos';

const sim = new Simulation('glass'), b = sim.balloon;
sim.teleport(b.x, b.z, 90);
const frame = (): Frame => ({ dt: 1 / 60, t: 0, gameDt: 1 / 60, alpha: 1, x: b.x, y: b.y, z: b.z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight: 1, reach: 2500, calm: false });
const open = (aspect = 1.6) => {
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.3, 4000), rig = new CameraRig(camera, sim);
  rig.setView('basket');
  rig.pitch = 0.4;
  return { camera, rig };
};

describe('the camera', () => {
  test('the photo is just what lies in the frame, on every shape of screen', () => {
    for (const aspect of [0.46, 0.75, 1.33, 1.78, 3.5]) {
      const { camera, rig } = open(aspect);
      rig.toggleCamera();
      rig.update(frame());
      camera.updateMatrixWorld();
      const photo = photoCamera(camera, rig.glass.shown), tall = frameShare(aspect), wide = (tall * 1.5) / aspect;
      expect(wide).toBeLessThanOrEqual(CFG.camera.frame.wide + 1e-9);
      photo.updateMatrixWorld();
      for (const [x, y] of [[1, 1], [-1, 1], [0.3, -1]]) {
        const p = new THREE.Vector3(x, y, 0.5).unproject(photo).project(camera);
        expect(p.x).toBeCloseTo(x * wide, 5);
        expect(p.y).toBeCloseTo(y * tall, 5);
      }
    }
  });

  test('zoom means the same as in the looking glass on a wide screen', () => {
    for (const zoom of [1, 3, CFG.camera.zoom.most]) expect(screenField(zoom, 1.78)).toBeCloseTo(fieldAt(zoom), 6);
  });

  test('zooms out farther than the glass, and leaves the zoom of the glass alone', () => {
    const { rig } = open();
    rig.toggleCamera();
    expect(rig.glass.zoom).toBe(CFG.camera.zoom.least);
    for (let i = 0; i < 9; i++) rig.zoomBy(0.7);
    expect(rig.glass.zoom).toBe(CFG.camera.zoom.most);
    rig.toggleCamera();
    expect(rig.view).toBe('basket');
    rig.toggleGlass();
    expect(rig.glass.zoom).toBe(CFG.glass.zoom.start);
  });

  test('from the glass it shows the same thing at the same zoom, and goes back to it', () => {
    const { rig } = open();
    rig.toggleGlass();
    rig.glass.zoomBy(1.5);
    rig.update(frame());
    const { zoom, held, yaw, pitch } = rig.glass;
    rig.toggleCamera();
    rig.update(frame());
    expect(rig.view).toBe('camera');
    expect(rig.glass).toMatchObject({ zoom, pitch: expect.closeTo(pitch, 6) });
    expect(Math.cos(rig.glass.yaw - yaw)).toBeCloseTo(1, 10); // a full turn more or less is the same direction
    expect(rig.glass.held).toBe(held);
    rig.toggleCamera();
    expect(rig.view).toBe('glass');
    rig.toggleGlass();
    expect(rig.view).toBe('basket');
  });

  test('camera and glass opened from each other still lead back to the basket', () => {
    const { rig } = open();
    rig.toggleGlass();
    rig.toggleCamera();
    rig.toggleGlass();
    rig.toggleGlass();
    expect(rig.view).toBe('basket');
    rig.toggleCamera();
    rig.toggleGlass();
    expect(rig.glass.zoom).toBe(CFG.glass.zoom.least);
    rig.toggleGlass();
    expect(rig.view).toBe('basket');
  });
});

describe('the album', () => {
  test('lets the oldest photos go, never a favourite', () => {
    const all = [1, 2, 3, 4, 5].map((id) => ({ id, favourite: id === 1 }));
    expect(tooMany(all, 2)).toEqual([3, 2]);
    expect(tooMany(all, 4)).toEqual([]);
  });

  test('never throws when the browser refuses', async () => {
    const refusing = { open: () => { throw new Error('blocked'); } } as unknown as IDBFactory;
    for (const store of [new PhotoStore(null), new PhotoStore(refusing)]) {
      expect(await store.add({} as never, new Blob())).toBeNull();
      expect(await store.list()).toEqual([]);
      expect(await store.picture(1)).toBeNull();
      expect(await store.favour(1, true)).toBe(false);
      expect(await store.remove(1)).toBe(false);
    }
  });

  test('files get names that every system takes', () => {
    expect(fileName('Heath, day 3, 14:20, clear', 'jpg')).toBe('gone-ballooning-Heath-day-3-14-20-clear.jpg');
  });
});
