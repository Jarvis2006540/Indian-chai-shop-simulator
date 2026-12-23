import * as THREE from 'three';
import { CitySpatialIndex } from '../core/cityMapLayout';
import type { DistrictId, WeatherState } from '../core/cityWorld';
import type { AabbCollider } from '../core/playerController';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import type { RealAssetLibrary } from './assetLoader';
import { CityBuildingsVisuals } from './cityBuildingsBuilder';
import { OpenWorldCityVisuals } from './openWorldCityBuilder';
import type { ProceduralTextureSet } from './textures';
import { CanalWaterSystem } from './waterSystem';

export { CitySpatialIndex };

const DEFAULT_WEATHER: WeatherState = {
  condition: 'clear_sun',
  label: 'Warm Kovai Sun',
  rainIntensity: 0,
  fogDensityBonus: 0,
  hotChaiDemandMultiplier: 1.0,
  temperatureC: 31,
  forecastNote: '',
};

const DEFAULT_SUN_DIR = new THREE.Vector3(0.4, 0.8, 0.3);

/**
 * Unified parametric Kovai Nagar open-world city, animated canal water, dual arch bridges,
 * multi-story structured blocks, and enterable civic venues with instant Frame-0 readiness.
 */
export class CityMapLayer {
  public readonly group = new THREE.Group();
  public readonly spatialIndex = new CitySpatialIndex();
  public readonly colliders: AabbCollider[] = [];
  public readonly streetLampPositions: { x: number; y: number; z: number }[] = [];
  public readonly branchInteractProxies: THREE.Mesh[] = [];
  public readonly busStopProxies: THREE.Mesh[] = [];
  public readonly landmarkDoorProxies: THREE.Mesh[] = [];
  public readonly liftProxies: THREE.Mesh[] = [];

  private readonly openWorldCity: OpenWorldCityVisuals;
  private readonly canalWater: CanalWaterSystem;
  private readonly cityBuildings: CityBuildingsVisuals;

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    isLowPower = false,
    onLoaded?: (colliders: AabbCollider[]) => void,
  ) {
    this.group.name = 'OpenWorldCityMap';
    parent.add(this.group);

    this.openWorldCity = new OpenWorldCityVisuals(this.group, textures, assets, isLowPower);
    this.canalWater = new CanalWaterSystem(this.group);
    this.cityBuildings = new CityBuildingsVisuals(this.group, textures, assets, isLowPower);

    for (const b of this.spatialIndex.getSolidBlockColliders()) {
      this.colliders.push({
        minX: b.minX - 0.16,
        maxX: b.maxX + 0.16,
        minZ: b.minZ - 0.16,
        maxZ: b.maxZ + 0.16,
        minY: b.minY,
        maxY: b.maxY,
      });
    }
    // Keep enterable civic interiors, hospitals, police station, colleges, IT towers, RTO & theatre exact (no 0.16m door/corridor bloat)
    this.colliders.push(...this.spatialIndex.getEnterableColliders());
    this.colliders.push(
      ...this.openWorldCity.colliders,
      ...this.cityBuildings.colliders,
    );
    this.streetLampPositions.push(...this.openWorldCity.streetLampPositions);
    this.branchInteractProxies.push(...this.cityBuildings.branchInteractProxies);
    this.busStopProxies.push(...this.cityBuildings.busStopProxies);
    this.landmarkDoorProxies.push(...this.cityBuildings.landmarkDoorProxies);
    this.liftProxies.push(...this.cityBuildings.liftProxies);

    if (onLoaded) {
      queueMicrotask(() => onLoaded(this.colliders));
    }
  }

  public appendClosedLandmarkDoorColliders(out: AabbCollider[]): void {
    this.cityBuildings.appendClosedLandmarkDoorColliders(out);
  }

  public getLandmarkDoor(doorKey: string) {
    return this.cityBuildings.landmarkDoors.get(doorKey) ?? null;
  }

  public toggleLandmarkDoor(doorKey: string) {
    return this.cityBuildings.toggleLandmarkDoor(doorKey);
  }

  public syncBranchStaffCounts(counts: Partial<Record<DistrictId, number>>): void {
    this.cityBuildings.syncBranchStaffCounts(counts);
  }

  public appendClosedVenueDoorColliders(out: AabbCollider[]): void {
    this.cityBuildings.appendClosedVenueDoorColliders(out);
  }

  public appendActiveKioskColliders(
    unlockedDistricts: readonly DistrictId[],
    out: AabbCollider[],
  ): void {
    this.cityBuildings.appendActiveKioskColliders(unlockedDistricts, out);
  }

  public getStreamingStats() {
    return this.cityBuildings.getStreamingStats();
  }

  public update(
    tSec: number,
    sunElevation = 0.5,
    skyColorHex = 0x88b4dc,
    fogColorHex = 0xd8c3a5,
    fogDensity = 0.0022,
    weather: WeatherState = DEFAULT_WEATHER,
    qualityTier: ResolvedQualityTier = 'potato',
    playerX = 0,
    playerZ = 6.75,
    unlockedDistricts: readonly DistrictId[] = ['central_market'],
    sunDir: THREE.Vector3 = DEFAULT_SUN_DIR,
    minuteOfDay = 480,
  ): void {
    this.openWorldCity.update(tSec, sunElevation, weather.rainIntensity, qualityTier);
    this.canalWater.update(tSec, sunDir, skyColorHex, fogColorHex, fogDensity, weather, qualityTier);
    this.cityBuildings.update(playerX, playerZ, sunElevation, qualityTier, unlockedDistricts, tSec, minuteOfDay);
  }

  public dispose(): void {
    this.openWorldCity.dispose();
    this.canalWater.dispose();
    this.cityBuildings.dispose();
  }
}
