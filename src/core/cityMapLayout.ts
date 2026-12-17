import type { DistrictId } from './cityWorld';
import type { AabbCollider, WorldWalkBounds } from './playerController';

export const CITY_WORLD_BOUNDS: WorldWalkBounds = {
  minX: -145,
  maxX: 145,
  minZ: -115,
  maxZ: 125,
};

export const CANAL_BOUNDS = {
  minX: 42,
  maxX: 82,
  minZ: -115,
  maxZ: 125,
  waterY: -1.35,
  bedY: -2.8,
} as const;

export const BRIDGE_BOUNDS = {
  minX: 40,
  maxX: 84,
  minZ: 6.2,
  maxZ: 13.8,
  peakHeight: 1.1,
} as const;

export const SOUTH_BRIDGE_BOUNDS = {
  minX: 40,
  maxX: 84,
  minZ: 50.2,
  maxZ: 57.8,
  peakHeight: 0.95,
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
  centerCoord: number; // z for axis='x', x for axis='z'
  start: number;
  end: number;
  width: number;
  sidewalkWidth: number;
}

export const CITY_ROADS: readonly CityRoadSegment[] = [
  { id: 'grand_ave', axis: 'x', centerCoord: 10, start: -140, end: 140, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'north_ring_west', axis: 'x', centerCoord: -38, start: -136, end: 34, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'north_ring_east', axis: 'x', centerCoord: -38, start: 90, end: 136, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'south_college_rd', axis: 'x', centerCoord: 54, start: -140, end: 140, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'west_circle_ave', axis: 'z', centerCoord: -96, start: -95, end: 105, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'rs_puram_west_ave', axis: 'z', centerCoord: -46, start: -95, end: 105, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'canal_promenade_w', axis: 'z', centerCoord: 31, start: -95, end: 105, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'downtown_plaza_ave', axis: 'z', centerCoord: 94, start: -95, end: 105, width: 6.8, sidewalkWidth: 2.4 },
  { id: 'transport_east_ave', axis: 'z', centerCoord: 128, start: -95, end: 105, width: 6.8, sidewalkWidth: 2.4 },
];

export interface CityIntersectionNode {
  id: string;
  x: number;
  z: number;
  hasSignal: boolean;
}

export const CITY_INTERSECTIONS: readonly CityIntersectionNode[] = [
  { id: 'int_west_grand', x: -96, z: 10, hasSignal: true },
  { id: 'int_rspuram_grand', x: -46, z: 10, hasSignal: true },
  { id: 'int_canal_grand', x: 31, z: 10, hasSignal: true },
  { id: 'int_downtown_grand', x: 94, z: 10, hasSignal: true },
  { id: 'int_east_grand', x: 128, z: 10, hasSignal: false },
  { id: 'int_west_north', x: -96, z: -38, hasSignal: false },
  { id: 'int_rspuram_north', x: -46, z: -38, hasSignal: true },
  { id: 'int_canal_north', x: 31, z: -38, hasSignal: false },
  { id: 'int_downtown_north', x: 94, z: -38, hasSignal: false },
  { id: 'int_east_north', x: 128, z: -38, hasSignal: false },
  { id: 'int_west_south', x: -96, z: 54, hasSignal: false },
  { id: 'int_rspuram_south', x: -46, z: 54, hasSignal: true },
  { id: 'int_canal_south', x: 31, z: 54, hasSignal: true },
  { id: 'int_downtown_south', x: 94, z: 54, hasSignal: true },
  { id: 'int_east_south', x: 128, z: 54, hasSignal: false },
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

export interface CityBuildingBlockSpec {
  id: string;
  district: DistrictId;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  facingYaw: number;
  facadeHex: number;
  trimHex: number;
  style: 'heritage' | 'commercial' | 'residential' | 'campus' | 'industrial' | 'terminus';
  hasBalconies?: boolean;
  hasAwning?: boolean;
}

export const CITY_BUILDING_BLOCKS: readonly CityBuildingBlockSpec[] = [
  // Central Market Rear & Mid Blocks
  { id: 'blk_cm_n1', district: 'central_market', centerX: -29, centerZ: -21, width: 13, depth: 10, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xdec7a6, trimHex: 0xa65332, style: 'heritage', hasBalconies: true },
  { id: 'blk_cm_n2', district: 'central_market', centerX: -12, centerZ: -21, width: 13, depth: 10, floors: 2, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xd6c3ab, trimHex: 0x2d5e52, style: 'heritage', hasAwning: true },
  { id: 'blk_cm_n3', district: 'central_market', centerX: 9, centerZ: -21, width: 14, depth: 10, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xe3cfb5, trimHex: 0xb87638, style: 'heritage', hasBalconies: true },
  { id: 'blk_cm_s1', district: 'central_market', centerX: -29, centerZ: 34, width: 13, depth: 11, floors: 2, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd8c6b2, trimHex: 0x8c5132, style: 'heritage', hasAwning: true },
  { id: 'blk_cm_s2', district: 'central_market', centerX: -8, centerZ: 34, width: 14, depth: 11, floors: 3, floorHeight: 3.3, facingYaw: Math.PI, facadeHex: 0xdfcfb9, trimHex: 0x466d62, style: 'heritage', hasBalconies: true },
  { id: 'blk_cm_s3', district: 'central_market', centerX: 14, centerZ: 34, width: 13, depth: 11, floors: 2, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd7c1a3, trimHex: 0xa86432, style: 'heritage', hasAwning: true },

  // Residential District (North, z < -44)
  { id: 'blk_res_1', district: 'residential_district', centerX: -28, centerZ: -58, width: 12, depth: 10, floors: 2, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe5d8c3, trimHex: 0x678c5a, style: 'residential', hasBalconies: true },
  { id: 'blk_res_2', district: 'residential_district', centerX: -6, centerZ: -58, width: 13, depth: 10, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xdcd3c1, trimHex: 0x7c5a44, style: 'residential', hasBalconies: true },
  { id: 'blk_res_3', district: 'residential_district', centerX: 14, centerZ: -58, width: 12, depth: 10, floors: 2, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe2d4ba, trimHex: 0x4d7362, style: 'residential', hasBalconies: true },
  { id: 'blk_res_4', district: 'residential_district', centerX: -16, centerZ: -84, width: 18, depth: 12, floors: 4, floorHeight: 3.1, facingYaw: 0, facadeHex: 0xd5c9b8, trimHex: 0x6f5542, style: 'residential', hasBalconies: true },
  { id: 'blk_res_5', district: 'residential_district', centerX: 12, centerZ: -84, width: 16, depth: 12, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xded2c0, trimHex: 0x587a5e, style: 'residential', hasBalconies: true },

  // College District (South, z > 60)
  { id: 'blk_col_1', district: 'college_district', centerX: -20, centerZ: 74, width: 22, depth: 14, floors: 3, floorHeight: 3.6, facingYaw: Math.PI, facadeHex: 0xd6dfd8, trimHex: 0x3b7a6b, style: 'campus', hasAwning: true },
  { id: 'blk_col_2', district: 'college_district', centerX: 10, centerZ: 76, width: 16, depth: 12, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd9dfd2, trimHex: 0x8f5534, style: 'campus' },
  { id: 'blk_col_3', district: 'college_district', centerX: -68, centerZ: 76, width: 18, depth: 14, floors: 4, floorHeight: 3.3, facingYaw: Math.PI, facadeHex: 0xd2d9de, trimHex: 0x436a7a, style: 'campus', hasBalconies: true },
  { id: 'blk_col_4', district: 'college_district', centerX: -10, centerZ: 102, width: 26, depth: 12, floors: 3, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xdfd4bf, trimHex: 0x467868, style: 'campus' },

  // Premium Commercial / IT Plaza (East of canal, x > 100, z: -32..48)
  { id: 'blk_com_1', district: 'premium_commercial', centerX: 111, centerZ: -12, width: 15, depth: 14, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd7dfe6, trimHex: 0x2c4b66, style: 'commercial' },
  { id: 'blk_com_2', district: 'premium_commercial', centerX: 111, centerZ: 36, width: 14, depth: 12, floors: 4, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xe3dcd0, trimHex: 0xb6813e, style: 'commercial', hasAwning: true },
  { id: 'blk_com_3', district: 'premium_commercial', centerX: 111, centerZ: -58, width: 16, depth: 14, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xcfd9e3, trimHex: 0x355c72, style: 'commercial' },

  // Transport Hub (South-East, x > 100, z > 60)
  { id: 'blk_trn_1', district: 'transport_hub', centerX: 111, centerZ: 74, width: 16, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: Math.PI, facadeHex: 0xd8c6b2, trimHex: 0xc05e3a, style: 'terminus', hasAwning: true },
  { id: 'blk_trn_2', district: 'transport_hub', centerX: 111, centerZ: 98, width: 18, depth: 12, floors: 2, floorHeight: 3.8, facingYaw: Math.PI, facadeHex: 0xcfd5da, trimHex: 0x4b6a7a, style: 'terminus' },

  // Industrial District (West, x < -52)
  { id: 'blk_ind_1', district: 'industrial_district', centerX: -72, centerZ: -14, width: 20, depth: 14, floors: 2, floorHeight: 4.3, facingYaw: 0, facadeHex: 0xc8cdd2, trimHex: 0x5c7284, style: 'industrial' },
  { id: 'blk_ind_2', district: 'industrial_district', centerX: -72, centerZ: 32, width: 18, depth: 12, floors: 2, floorHeight: 4.1, facingYaw: Math.PI, facadeHex: 0xc5c9cd, trimHex: 0x8f5634, style: 'industrial' },
  { id: 'blk_ind_3', district: 'industrial_district', centerX: -116, centerZ: -14, width: 18, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xbec5cb, trimHex: 0x4e6478, style: 'industrial' },
  { id: 'blk_ind_4', district: 'industrial_district', centerX: -72, centerZ: -64, width: 20, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: 0, facadeHex: 0xcbd0d4, trimHex: 0x627382, style: 'industrial' },
];

export interface EnterableCivicVenueSpec {
  id: 'shop_books' | 'shop_medical';
  shopName: string;
  subtitle: string;
  clerkName: string;
  clerkModel: 'office_woman' | 'man_shaven';
  centerX: number;
  centerZ: number;
  facingYaw: number;
  width: number;
  depth: number;
  accentHex: number;
}

export const ENTERABLE_CIVIC_VENUES: readonly EnterableCivicVenueSpec[] = [
  {
    id: 'shop_books',
    shopName: 'Kovai Books & Stationery',
    subtitle: 'Academic Press & Periodicals',
    clerkName: 'Meera Sister',
    clerkModel: 'office_woman',
    centerX: -27.5,
    centerZ: -0.4,
    facingYaw: 0,
    width: 7.4,
    depth: 7.6,
    accentHex: 0x3b6e8c,
  },
  {
    id: 'shop_medical',
    shopName: 'RS Puram Medicals & Mart',
    subtitle: '24h Pharmacy & Daily Needs',
    clerkName: 'Dr. Sundar',
    clerkModel: 'man_shaven',
    centerX: 15.5,
    centerZ: 19.6,
    facingYaw: Math.PI,
    width: 7.6,
    depth: 7.2,
    accentHex: 0x2f8f66,
  },
];

export interface DistrictKioskSpot {
  districtId: DistrictId;
  x: number;
  z: number;
  yaw: number;
}

export const DISTRICT_KIOSK_SPOTS: readonly DistrictKioskSpot[] = [
  { districtId: 'college_district', x: -24, z: 60.2, yaw: Math.PI },
  { districtId: 'residential_district', x: -14, z: -44.2, yaw: 0 },
  { districtId: 'premium_commercial', x: 103, z: 3.4, yaw: 0 },
  { districtId: 'transport_hub', x: 102, z: 60.2, yaw: Math.PI },
  { districtId: 'industrial_district', x: -68, z: 3.4, yaw: 0 },
];

export function getDistrictAtPosition(x: number, z: number): DistrictId {
  if (x >= 84) {
    return z >= 52 ? 'transport_hub' : 'premium_commercial';
  }
  if (x <= -44) {
    return z >= 52 ? 'college_district' : 'industrial_district';
  }
  if (z >= 52) return 'college_district';
  if (z <= -36) return 'residential_district';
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
    const t = (x - BRIDGE_BOUNDS.minX) / (BRIDGE_BOUNDS.maxX - BRIDGE_BOUNDS.minX);
    return Math.sin(t * Math.PI) * BRIDGE_BOUNDS.peakHeight;
  }
  if (
    x >= SOUTH_BRIDGE_BOUNDS.minX &&
    x <= SOUTH_BRIDGE_BOUNDS.maxX &&
    z >= SOUTH_BRIDGE_BOUNDS.minZ &&
    z <= SOUTH_BRIDGE_BOUNDS.maxZ
  ) {
    const t = (x - SOUTH_BRIDGE_BOUNDS.minX) / (SOUTH_BRIDGE_BOUNDS.maxX - SOUTH_BRIDGE_BOUNDS.minX);
    return Math.sin(t * Math.PI) * SOUTH_BRIDGE_BOUNDS.peakHeight;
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

  // Stair upper landing (solid alcove underneath, always 4.1m)
  if (
    x >= FLAGSHIP_STAIR_BOUNDS.minX &&
    x <= FLAGSHIP_STAIR_BOUNDS.maxX &&
    z >= FLAGSHIP_STAIR_BOUNDS.landingMinZ &&
    z < FLAGSHIP_STAIR_BOUNDS.endZ
  ) {
    return FLAGSHIP_STAIR_BOUNDS.upperY;
  }

  // 2. Flagship 2nd Floor Lounge & Rooftop Terrace (when already upstairs)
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

  // 5. Enterable Neighbor Shops & Civic Venues (North & South of Grand Ave + Downtown Depot)
  if (
    z >= -4.8 &&
    z <= 3.72 &&
    ((x >= -31.5 && x <= -23.5) || (x >= -20.5 && x <= -12.5) || (x >= 12.5 && x <= 20.5))
  ) {
    return 0.0;
  }
  if (
    z >= 15.6 &&
    z <= 23.6 &&
    ((x >= -15.8 && x <= -7.2) || (x >= -2.5 && x <= 6.5) || (x >= 11.4 && x <= 19.6))
  ) {
    return 0.04;
  }
  if (x >= 101.2 && x <= 110.8 && z >= 15.8 && z <= 23.8) {
    return 0.04;
  }

  // 6. Arched Canal Bridges
  const bridgeY = sampleBridgeHeight(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // 7. Continuous Roads & Sidewalks across Kovai Nagar
  if (isOnRoadSurface(x, z)) {
    return -0.02;
  }
  if (isOnSidewalkSurface(x, z)) {
    return 0.04;
  }

  return -0.04;
}

export class CitySpatialIndex {
  public readonly ready = true;
  private readonly buildingColliders: AabbCollider[] = [];

  constructor() {
    for (const b of CITY_BUILDING_BLOCKS) {
      const hw = b.width / 2;
      const hd = b.depth / 2;
      this.buildingColliders.push({
        minX: b.centerX - hw,
        maxX: b.centerX + hw,
        minZ: b.centerZ - hd,
        maxZ: b.centerZ + hd,
      });
    }
  }

  public getBuildingColliders(): readonly AabbCollider[] {
    return this.buildingColliders;
  }

  public isBlockedCircle(x: number, z: number, radius: number): boolean {
    // 1. Kovai Canal open water (except over the Grand Ave & South Bridges)
    if (x + radius > CANAL_BOUNDS.minX && x - radius < CANAL_BOUNDS.maxX) {
      const onMainBridge = z >= BRIDGE_BOUNDS.minZ + 0.3 && z <= BRIDGE_BOUNDS.maxZ - 0.3;
      const onSouthBridge = z >= SOUTH_BRIDGE_BOUNDS.minZ + 0.3 && z <= SOUTH_BRIDGE_BOUNDS.maxZ - 0.3;
      if (!onMainBridge && !onSouthBridge) {
        return true;
      }
    }

    // 2. Decorative multi-story city blocks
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

  public sampleGroundY(x: number, z: number, currentGroundY = 0): number {
    return sampleCityGroundElevation(x, z, currentGroundY);
  }
}
