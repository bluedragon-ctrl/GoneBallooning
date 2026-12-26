import type * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { merge } from '../geometry';
import { unseen } from '../unseen';
import { COMMON } from './common';
import { HEATHLAND } from './heathland';
import { MARSHES } from './marshes';
import { MOUNTAINS } from './mountains';
import type { PlantModel } from './parts';
import { PINEWOOD } from './pinewood';
import { SNOWLAND } from './snowland';
import { STEPPE } from './steppe';
import { WILDWOOD } from './wildwood';

const MODELS: Record<PlantKind, PlantModel> = { ...COMMON, ...WILDWOOD, ...MARSHES, ...PINEWOOD, ...HEATHLAND, ...STEPPE, ...SNOWLAND, ...MOUNTAINS };

/** Up to three geometries per plant, from detailed to plain, shared by all chunks. Never dispose these when a chunk unloads. */
export const PLANT_GEOMETRY = Object.fromEntries(Object.entries(MODELS).map(([kind, m]) => {
  const near = merge(m.near, unseen(m.near));
  return [kind, { near, mid: m.mid ? merge(m.mid, unseen(m.mid)) : near, far: m.far ? merge(m.far) : near }];
})) as Record<PlantKind, Record<'near' | 'mid' | 'far', THREE.BufferGeometry>>;
