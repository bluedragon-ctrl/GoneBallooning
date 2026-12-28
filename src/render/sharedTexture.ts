import * as THREE from 'three';

/** Materials copy textures among their uniforms. This one stays shared, so an update reaches them all. */
export class SharedTexture extends THREE.DataTexture {
  override clone(): this {
    return this;
  }
}
