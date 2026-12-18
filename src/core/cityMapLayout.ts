import type { DistrictId } from './cityWorld';
import type { AabbCollider, WorldWalkBounds } from './playerController';

/**
 * Playable world bounds inside `public/models/environment/coimbatore-full-map.glb`
 * (Terrain spans -54..+54 in X & Z).
 */
export const CITY_WORLD_BOUNDS: WorldWalkBounds = {
  minX: -52,
  maxX: 52,
  minZ: -51,
  maxZ: 51,
};

/**
 * Ukkadam Lake & Stream water basin + passable stone causeway pier in `coimbatore-full-map.glb`.
 */
export const UKKADAM_LAKE_BOUNDS = {
  minX: -29.0,
  maxX: 49.0,
  minZ: 27.2,
  maxZ: 53.5,
  waterY: -0.85,
  causewayMinX: -16.6,
  causewayMaxX: -11.4,
  causewayMaxZ: 43.3,
} as const;

// Legacy compatibility export for downstream code referencing CANAL_BOUNDS
export const CANAL_BOUNDS = {
  minX: UKKADAM_LAKE_BOUNDS.minX,
  maxX: UKKADAM_LAKE_BOUNDS.maxX,
  minZ: UKKADAM_LAKE_BOUNDS.minZ,
  maxZ: UKKADAM_LAKE_BOUNDS.maxZ,
  waterY: UKKADAM_LAKE_BOUNDS.waterY,
  bedY: -1.4,
} as const;

export const BRIDGE_BOUNDS = {
  minX: UKKADAM_LAKE_BOUNDS.causewayMinX,
  maxX: UKKADAM_LAKE_BOUNDS.causewayMaxX,
  minZ: 27.0,
  maxZ: UKKADAM_LAKE_BOUNDS.causewayMaxZ,
  peakHeight: 0.48,
} as const;

export const FLAGSHIP_STAIR_BOUNDS = {
  minX: -8.35,
  maxX: -6.15,
  startZ: 2.2,
  endZ: -3.4,
  landingMinZ: -4.8,
  upperY: 4.1,
} as const;

export const FLAGSHIP_UPPER_DECK = {
  minX: -9.2,
  maxX: 9.2,
  minZ: -8.0,
  maxZ: 3.7,
  y: 4.1,
} as const;

export interface CityRoadSegment {
  id: string;
  axis: 'x' | 'z';
  centerCoord: number;
  start: number;
  end: number;
  width: number;
  sidewalkWidth: number;
}

/**
 * Exact RoadNetwork coordinates extracted from `coimbatore-full-map.glb`:
 * - E-W Grand Coimbatore Rd: z = 9.0..15.0 (centerZ = 12)
 * - E-W North Heritage Ave: z = -17.8..-12.2 (centerZ = -15)
 * - E-W South Ukkadam Lake Ave: z = 21.2..26.8 (centerZ = 24)
 * - N-S West Temple Ave: x = -16.9..-11.1 (centerX = -14)
 * - N-S East Stadium Ave: x = 11.1..16.9 (centerX = 14)
 */
export const CITY_ROADS: readonly CityRoadSegment[] = [
  { id: 'grand_ave', axis: 'x', centerCoord: 12.0, start: -35.4, end: 39.4, width: 6.0, sidewalkWidth: 2.2 },
  { id: 'north_ave', axis: 'x', centerCoord: -15.0, start: -27.4, end: 39.4, width: 5.6, sidewalkWidth: 1.8 },
  { id: 'lake_ave', axis: 'x', centerCoord: 24.0, start: -35.4, end: 39.4, width: 5.6, sidewalkWidth: 1.8 },
  { id: 'west_ave', axis: 'z', centerCoord: -14.0, start: -36.4, end: 28.4, width: 5.8, sidewalkWidth: 1.8 },
  { id: 'east_ave', axis: 'z', centerCoord: 14.0, start: -36.4, end: 28.4, width: 5.8, sidewalkWidth: 1.8 },
  { id: 'lake_causeway', axis: 'z', centerCoord: -14.0, start: 28.4, end: 43.3, width: 5.2, sidewalkWidth: 1.0 },
];

export interface CityIntersectionNode {
  id: string;
  x: number;
  z: number;
  hasSignal: boolean;
}

export const CITY_INTERSECTIONS: readonly CityIntersectionNode[] = [
  { id: 'int_west_grand', x: -14.0, z: 12.0, hasSignal: true },
  { id: 'int_east_grand', x: 14.0, z: 12.0, hasSignal: true },
  { id: 'int_west_north', x: -14.0, z: -15.0, hasSignal: true },
  { id: 'int_east_north', x: 14.0, z: -15.0, hasSignal: true },
  { id: 'int_west_lake', x: -14.0, z: 24.0, hasSignal: false },
  { id: 'int_east_lake', x: 14.0, z: 24.0, hasSignal: false },
];

export type SignalLightState = 'green' | 'amber' | 'red';

export function getTrafficSignalPhase(tSec: number): { ew: SignalLightState; ns: SignalLightState } {
  const cycle = ((tSec % 24) + 24) % 24;
  if (cycle < 9) return { ew: 'green', ns: 'red' };
  if (cycle < 12) return { ew: 'amber', ns: 'red' };
  if (cycle < 21) return { ew: 'red', ns: 'green' };
  return { ew: 'red', ns: 'amber' };
}

export function isInProximityRange(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  maxDistance: number,
): boolean {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz <= maxDistance * maxDistance;
}

/**
 * Baseline static colliders derived directly from `coimbatore-full-map.glb` landmarks
 * (VOC Stadium, Temple Gopuram, North Heritage Block, West Bazaar, Ukkadam Market Stalls, Railway Station),
 * excluding the central Chai Empire plot `[-11.5..10.5, -9.0..8.6]` and road corridors.
 */
export const COIMBATORE_MAP_STATIC_COLLIDERS: readonly AabbCollider[] = [
  // North Heritage Arcade & Dual Clocktowers (#745)
  { minX: -11.7, maxX: 13.7, minZ: -27.4, maxZ: -17.9 },
  // West Bazaar booths & shops (#819)
  { minX: -32.2, maxX: -21.2, minZ: 15.8, maxZ: 20.0 },
  { minX: -44.7, maxX: -37.3, minZ: 13.3, maxZ: 25.7 },
  { minX: -37.7, maxX: -30.3, minZ: 2.3, maxZ: 9.7 },
  // Temple Gopuram (#819)
  { minX: -23.5, maxX: -19.5, minZ: 1.7, maxZ: 7.3 },
  // VOC Stadium East (#1088)
  { minX: 20.5, maxX: 40.9, minZ: -5.8, maxZ: 9.2 },
  // South Ukkadam Market Stalls & Tea Cafe (#1104) — leave curb walkway open z <= 25.8
  { minX: -7.8, maxX: 16.5, minZ: 26.2, maxZ: 28.0 },
  { minX: 19.6, maxX: 24.4, minZ: 25.8, maxZ: 29.6 },
  // Coimbatore Junction Railway Station house (#85 > #276) & Northern Railway embankment
  { minX: 12.0, maxX: 36.0, minZ: -41.4, maxZ: -26.1 },
  { minX: -53.0, maxX: 53.0, minZ: -41.2, maxZ: -33.2 },
  // Roadside Lamp Posts along Chai Empire Front Curb (#54..#59 at z = 9.11)
  { minX: -10.2, maxX: -9.8, minZ: 8.95, maxZ: 9.35 },
  { minX: -2.2, maxX: -1.8, minZ: 8.95, maxZ: 9.35 },
  { minX: 5.8, maxX: 6.2, minZ: 8.95, maxZ: 9.35 },
];

export interface DistrictKioskSpot {
  districtId: DistrictId;
  x: number;
  z: number;
  yaw: number;
}

export const DISTRICT_KIOSK_SPOTS: readonly DistrictKioskSpot[] = [
  { districtId: 'college_district', x: -18.5, z: 25.2, yaw: Math.PI },
  { districtId: 'residential_district', x: 8.5, z: -29.0, yaw: 0 },
  { districtId: 'premium_commercial', x: 25.0, z: 16.2, yaw: Math.PI },
  { districtId: 'transport_hub', x: 8.5, z: -30.5, yaw: Math.PI },
  { districtId: 'industrial_district', x: -34.5, z: -6.5, yaw: 0 },
];

export function getDistrictAtPosition(x: number, z: number): DistrictId {
  if (x >= 18) {
    return z >= 15 ? 'transport_hub' : 'premium_commercial';
  }
  if (x <= -20) {
    return z >= 16 ? 'college_district' : 'industrial_district';
  }
  if (z >= 20) return 'college_district';
  if (z <= -20) return 'residential_district';
  return 'central_market';
}

function isOnRoadSurface(x: number, z: number): boolean {
  for (const r of CITY_ROADS) {
    const hw = r.width / 2;
    if (r.axis === 'x') {
      if (x >= r.start && x <= r.end && Math.abs(z - r.centerCoord) <= hw) return true;
    } else {
      if (z >= r.start && z <= r.end && Math.abs(x - r.centerCoord) <= hw) return true;
    }
  }
  return false;
}

function isOnSidewalkSurface(x: number, z: number): boolean {
  for (const r of CITY_ROADS) {
    const outer = r.width / 2 + r.sidewalkWidth;
    if (r.axis === 'x') {
      if (x >= r.start && x <= r.end && Math.abs(z - r.centerCoord) <= outer) return true;
    } else {
      if (z >= r.start && z <= r.end && Math.abs(x - r.centerCoord) <= outer) return true;
    }
  }
  return false;
}

export function sampleBridgeHeight(x: number, z: number): number | null {
  if (
    x >= BRIDGE_BOUNDS.minX &&
    x <= BRIDGE_BOUNDS.maxX &&
    z >= BRIDGE_BOUNDS.minZ &&
    z <= BRIDGE_BOUNDS.maxZ
  ) {
    const t = (z - BRIDGE_BOUNDS.minZ) / (BRIDGE_BOUNDS.maxZ - BRIDGE_BOUNDS.minZ);
    return Math.sin(t * Math.PI) * BRIDGE_BOUNDS.peakHeight;
  }
  return null;
}

export function sampleCityGroundElevation(
  x: number,
  z: number,
  currentGroundY = 0,
): number {
  // 1. Flagship West Patio Staircase (z: +2.2 -> -3.4 climbs 0 -> 4.1m)
  if (
    x >= FLAGSHIP_STAIR_BOUNDS.minX &&
    x <= FLAGSHIP_STAIR_BOUNDS.maxX &&
    z >= FLAGSHIP_STAIR_BOUNDS.endZ &&
    z <= FLAGSHIP_STAIR_BOUNDS.startZ
  ) {
    const t = Math.max(
      0,
      Math.min(
        1,
        (FLAGSHIP_STAIR_BOUNDS.startZ - z) /
          (FLAGSHIP_STAIR_BOUNDS.startZ - FLAGSHIP_STAIR_BOUNDS.endZ),
      ),
    );
    return t * FLAGSHIP_STAIR_BOUNDS.upperY;
  }

  // Stair upper landing (always 4.1m)
  if (
    x >= FLAGSHIP_STAIR_BOUNDS.minX &&
    x <= FLAGSHIP_STAIR_BOUNDS.maxX &&
    z >= FLAGSHIP_STAIR_BOUNDS.landingMinZ &&
    z < FLAGSHIP_STAIR_BOUNDS.endZ
  ) {
    return FLAGSHIP_STAIR_BOUNDS.upperY;
  }

  // 2. Flagship 2nd Floor Lounge & Rooftop Terrace (when upstairs)
  if (
    currentGroundY >= 2.1 &&
    x >= FLAGSHIP_UPPER_DECK.minX &&
    x <= FLAGSHIP_UPPER_DECK.maxX &&
    z >= FLAGSHIP_UPPER_DECK.minZ &&
    z <= FLAGSHIP_UPPER_DECK.maxZ
  ) {
    return FLAGSHIP_UPPER_DECK.y;
  }

  // 3. Flagship 1st Floor (core + East Dining + West Patio + Rear Pantry)
  if (x >= -9.4 && x <= 9.4 && z >= -8.2 && z <= 3.72) {
    return 0.0;
  }

  // 4. Flagship front veranda & footpath apron
  if (x >= -10.5 && x <= 10.5 && z > 3.72 && z <= 6.65) {
    return -0.015;
  }

  // 5. Ukkadam Lake Causeway ramp
  const bridgeY = sampleBridgeHeight(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // 6. Coimbatore RoadNetwork & Flanking Sidewalks (flat Y=0.05..0.08 in GLB)
  if (isOnRoadSurface(x, z)) {
    return 0.02;
  }
  if (isOnSidewalkSurface(x, z)) {
    return 0.04;
  }

  // 7. Flat Coimbatore Urban Ground (-0.01) or external GLB terrain sample
  return 0.0;
}

export interface TerrainHeightGrid {
  minX: number;
  minZ: number;
  step: number;
  cols: number;
  rows: number;
  data: Float32Array;
}

export class CitySpatialIndex {
  public readonly ready = true;
  private buildingColliders: AabbCollider[] = [...COIMBATORE_MAP_STATIC_COLLIDERS];
  private terrainGrid: TerrainHeightGrid | null = null;

  public setDynamicColliders(colliders: readonly AabbCollider[]): void {
    this.buildingColliders = colliders.length > 0 ? [...colliders] : [...COIMBATORE_MAP_STATIC_COLLIDERS];
  }

  public setTerrainHeightGrid(grid: TerrainHeightGrid | null): void {
    this.terrainGrid = grid;
  }

  public getBuildingColliders(): readonly AabbCollider[] {
    return this.buildingColliders;
  }

  public isBlockedCircle(x: number, z: number, radius: number): boolean {
    // 1. Ukkadam Lake open water (south z > 27.2, x: -29..49) excluding the lakeside causeway
    if (
      x + radius > UKKADAM_LAKE_BOUNDS.minX &&
      x - radius < UKKADAM_LAKE_BOUNDS.maxX &&
      z + radius > UKKADAM_LAKE_BOUNDS.minZ &&
      z - radius < UKKADAM_LAKE_BOUNDS.maxZ
    ) {
      const onCauseway =
        x - radius >= UKKADAM_LAKE_BOUNDS.causewayMinX &&
        x + radius <= UKKADAM_LAKE_BOUNDS.causewayMaxX &&
        z <= UKKADAM_LAKE_BOUNDS.causewayMaxZ;
      if (!onCauseway) {
        return true;
      }
    }

    // 2. Extracted `coimbatore-full-map.glb` static buildings, pillars & embankments
    for (let i = 0; i < this.buildingColliders.length; i++) {
      const b = this.buildingColliders[i];
      if (
        x + radius > b.minX &&
        x - radius < b.maxX &&
        z + radius > b.minZ &&
        z - radius < b.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  public sampleTerrainSurfaceY(x: number, z: number): number | null {
    const g = this.terrainGrid;
    if (!g) return null;
    const fx = (x - g.minX) / g.step;
    const fz = (z - g.minZ) / g.step;
    if (fx < 0 || fz < 0 || fx >= g.cols - 1 || fz >= g.rows - 1) return null;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const i00 = iz * g.cols + ix;
    const h00 = g.data[i00];
    const h10 = g.data[i00 + 1];
    const h01 = g.data[i00 + g.cols];
    const h11 = g.data[i00 + g.cols + 1];
    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz;
  }

  public sampleGroundY(x: number, z: number, currentGroundY = 0): number {
    const base = sampleCityGroundElevation(x, z, currentGroundY);
    if (
      currentGroundY >= 2.1 ||
      (x >= -9.5 && x <= 9.5 && z >= -8.3 && z <= 6.7)
    ) {
      return base;
    }
    const surf = this.sampleTerrainSurfaceY(x, z);
    if (surf !== null && Number.isFinite(surf) && surf > 0.15) {
      return surf;
    }
    return base;
  }
}
