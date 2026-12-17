import * as THREE from 'three';
import { CitySpatialIndex } from '../core/cityMapLayout';
import type { RealAssetLibrary } from './assetLoader';
import type { ProceduralTextureSet } from './textures';

export { CitySpatialIndex };

/**
 * Lightweight parametric city spatial index wrapper.
 * Zero external city_map.glb dependency; resolves ground elevation and collisions in < 1ms.
 */
export class CityMapLayer {
  public readonly group = new THREE.Group();
  public readonly spatialIndex = new CitySpatialIndex();

  constructor(
    parent: THREE.Group,
    _textures: ProceduralTextureSet,
    _assets: RealAssetLibrary,
    onLoaded?: () => void,
  ) {
    this.group.name = 'OpenWorldCityMap';
    parent.add(this.group);
    if (onLoaded) {
      queueMicrotask(onLoaded);
    }
  }

  public dispose(): void {
    // Parametric city geometry is managed by OpenWorldCityVisuals
  }
}
