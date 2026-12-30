import { material } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import type { LandmarkId } from '../src/data/landmarks';
import { blocksGeometry, LANDMARK_GEOMETRY } from '../src/render/landmarkModels';
import type { Draft } from './landmarks';

/*
 * Puts a draft in the place of a landmark of the running game, only in this page. In the console of the game:
 * `const { swap } = await import('/preview/landmarkScene.ts'); swap(game, 'bridge', (await import('/preview/landmarks.ts')).bridge())`.
 * Call it again after new landmarks came into view, for what turns with the wind.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function swap(game: any, id: LandmarkId, draft: Draft): number {
  const g = blocksGeometry(draft.blocks, [], draft.logs);
  LANDMARK_GEOMETRY[id].copy(g);
  if (draft.turns) {
    const top = blocksGeometry(draft.turns, [], draft.turnLogs);
    for (const s of game.view.landmarks.shown.values()) if (s.landmark.kind === id && s.cap && !s.cap.userData.draft) {
      const m = new THREE.Mesh(top, material);
      m.castShadow = m.receiveShadow = true;
      s.cap.userData.draft = true;
      s.cap.add(m);
    }
    return (g.attributes.position.count + top.attributes.position.count) / 3;
  }
  return g.attributes.position.count / 3;
}
