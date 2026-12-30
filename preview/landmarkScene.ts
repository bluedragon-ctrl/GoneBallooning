import type { LandmarkId } from '../src/data/landmarks';
import { blocksGeometry, LANDMARK_GEOMETRY } from '../src/render/landmarkModels';
import type { Structure } from '../src/data/countryside';

/*
 * Puts a draft in the place of a landmark of the running game, only in this page. In the console of the game:
 * `const { swap } = await import('/preview/landmarkScene.ts'); swap('bridge', (await import('/preview/landmarks.ts')).trestle())`.
 */
export function swap(id: LandmarkId, draft: Structure): number {
  const g = blocksGeometry(draft.blocks, [], draft.logs);
  LANDMARK_GEOMETRY[id].copy(g);
  return g.attributes.position.count / 3;
}
