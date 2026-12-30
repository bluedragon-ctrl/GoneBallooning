import type * as THREE from 'three';
import { PLANTS, type PlantKind } from '../../data/plants';
import { merge } from '../geometry';
import { unseen } from '../unseen';
import { COMMON } from './common';
import { HEATHLAND } from './heathland';
import { MARSHES } from './marshes';
import { MOUNTAINS } from './mountains';
import { shadowShape, type PlantModel } from './parts';
import { PINEWOOD } from './pinewood';
import { SNOWLAND } from './snowland';
import { STEPPE } from './steppe';
import { VILLAGE } from './village';
import { WILDWOOD } from './wildwood';

const MODELS: Record<PlantKind, PlantModel> = { ...COMMON, ...WILDWOOD, ...MARSHES, ...PINEWOOD, ...HEATHLAND, ...STEPPE, ...SNOWLAND, ...MOUNTAINS, ...VILLAGE };

type Version = 'near' | 'mid' | 'far';
/** nearShadow and farShadow cast the shadows of near and far; where they are the same geometry, the plant casts its own. */
export type PlantGeometry = Record<Version | `${Exclude<Version, 'mid'>}Shadow`, THREE.BufferGeometry>;

/** Up to three geometries per plant, from detailed to plain, and simpler ones for shadows. Shared by all chunks: never dispose these when a chunk unloads. */
export const PLANT_GEOMETRY = Object.fromEntries(Object.entries(MODELS).map(([kind, m]) => {
  const near = merge(m.near, unseen(m.near)), mid = m.mid ? merge(m.mid, unseen(m.mid)) : near, far = m.far ? merge(m.far) : near, { shape } = PLANTS[kind as PlantKind];
  return [kind, { near, mid, far, nearShadow: mid, farShadow: m.far && shape ? merge([shadowShape(shape)]) : far }];
})) as Record<PlantKind, PlantGeometry>;
