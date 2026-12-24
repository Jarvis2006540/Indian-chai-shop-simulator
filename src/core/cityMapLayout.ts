import {
  getAtmBoothColliders,
  getHospitalColliders,
  getPetrolBunkColliders,
  getPoliceStationColliders,
  HOSPITAL_REPLACED_BLOCK_IDS,
  INDIAN_HOSPITALS,
  INDIAN_PETROL_BUNK,
  INDIAN_POLICE_STATION,
  POLICE_PARKING_PAD,
  samplePetrolBunkElevation,
  samplePoliceStationElevation,
} from './civicFacilities';
import type { BuildingGlbKey } from './buildingGlbSpecs';
import {
  buildMultiFloorLandmarkColliders,
  sampleLandmarkElevation,
} from './campusInteriorsSpec';
import { getRtoOfficeColliders, INDIAN_RTO_OFFICE } from './rtoLicensing';
import {
  getTheatreColliders,
  sampleTheatreElevation,
  KAVERI_THEATRE_SPEC,
} from './theatreSystem';
import type { DistrictId } from './cityWorld';
import { sampleLivingHouseElevation } from './livingHouses';
import type { AabbCollider, WorldWalkBounds } from './playerController';

export const CITY_WORLD_BOUNDS: WorldWalkBounds = {
  minX: -265,
  maxX: 265,
  minZ: -220,
  maxZ: 230,
};

export const CANAL_BOUNDS = {
  minX: 42,
  maxX: 82,
  minZ: -220,
  maxZ: 230,
  waterY: -1.35,
  bedY: -2.8,
} as const;

export const BRIDGE_BOUNDS = {
  minX: 40,
  maxX: 84,
  minZ: 4.3,
  maxZ: 15.7,
  peakHeight: 1.1,
} as const;

export const SOUTH_BRIDGE_BOUNDS = {
  minX: 40,
  maxX: 84,
  minZ: 47.6,
  maxZ: 60.4,
  peakHeight: 0.95,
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
  { id: 'bypass_north_w', axis: 'x', centerCoord: -198, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'bypass_north_e', axis: 'x', centerCoord: -198, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'perimeter_north_w', axis: 'x', centerCoord: -156, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'perimeter_north_e', axis: 'x', centerCoord: -156, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'outer_north_west', axis: 'x', centerCoord: -102, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'outer_north_east', axis: 'x', centerCoord: -102, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'north_ring_west', axis: 'x', centerCoord: -38, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'north_ring_east', axis: 'x', centerCoord: -38, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'grand_ave', axis: 'x', centerCoord: 10, start: -255, end: 255, width: 8.8, sidewalkWidth: 2.4 },
  { id: 'south_college_rd', axis: 'x', centerCoord: 54, start: -255, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'outer_south_west', axis: 'x', centerCoord: 114, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'outer_south_east', axis: 'x', centerCoord: 114, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'perimeter_south_w', axis: 'x', centerCoord: 166, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'perimeter_south_e', axis: 'x', centerCoord: 166, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'bypass_south_w', axis: 'x', centerCoord: 208, start: -255, end: 36, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'bypass_south_e', axis: 'x', centerCoord: 208, start: 88, end: 255, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'west_highway_ave', axis: 'z', centerCoord: -230, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'far_west_ave', axis: 'z', centerCoord: -164, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'west_circle_ave', axis: 'z', centerCoord: -96, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'rs_puram_west_ave', axis: 'z', centerCoord: -46, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'canal_promenade_w', axis: 'z', centerCoord: 31, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'downtown_plaza_ave', axis: 'z', centerCoord: 94, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'transport_east_ave', axis: 'z', centerCoord: 128, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'far_east_ave', axis: 'z', centerCoord: 174, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
  { id: 'east_highway_ave', axis: 'z', centerCoord: 230, start: -206, end: 216, width: 10.0, sidewalkWidth: 2.4 },
];

export interface CityIntersectionNode {
  id: string;
  x: number;
  z: number;
  hasSignal: boolean;
}

export const CITY_INTERSECTIONS: readonly CityIntersectionNode[] = [
  { id: 'int_whwy_grand', x: -230, z: 10, hasSignal: true },
  { id: 'int_farwest_grand', x: -164, z: 10, hasSignal: true },
  { id: 'int_west_grand', x: -96, z: 10, hasSignal: true },
  { id: 'int_rspuram_grand', x: -46, z: 10, hasSignal: true },
  { id: 'int_canal_grand', x: 31, z: 10, hasSignal: true },
  { id: 'int_downtown_grand', x: 94, z: 10, hasSignal: true },
  { id: 'int_east_grand', x: 128, z: 10, hasSignal: false },
  { id: 'int_fareast_grand', x: 174, z: 10, hasSignal: true },
  { id: 'int_ehwy_grand', x: 230, z: 10, hasSignal: true },
  { id: 'int_whwy_north', x: -230, z: -38, hasSignal: false },
  { id: 'int_farwest_north', x: -164, z: -38, hasSignal: false },
  { id: 'int_west_north', x: -96, z: -38, hasSignal: false },
  { id: 'int_rspuram_north', x: -46, z: -38, hasSignal: true },
  { id: 'int_canal_north', x: 31, z: -38, hasSignal: false },
  { id: 'int_downtown_north', x: 94, z: -38, hasSignal: false },
  { id: 'int_east_north', x: 128, z: -38, hasSignal: false },
  { id: 'int_fareast_north', x: 174, z: -38, hasSignal: false },
  { id: 'int_ehwy_north', x: 230, z: -38, hasSignal: false },
  { id: 'int_whwy_south', x: -230, z: 54, hasSignal: false },
  { id: 'int_farwest_south', x: -164, z: 54, hasSignal: false },
  { id: 'int_west_south', x: -96, z: 54, hasSignal: false },
  { id: 'int_rspuram_south', x: -46, z: 54, hasSignal: true },
  { id: 'int_canal_south', x: 31, z: 54, hasSignal: true },
  { id: 'int_downtown_south', x: 94, z: 54, hasSignal: true },
  { id: 'int_east_south', x: 128, z: 54, hasSignal: false },
  { id: 'int_fareast_south', x: 174, z: 54, hasSignal: false },
  { id: 'int_ehwy_south', x: 230, z: 54, hasSignal: false },
  { id: 'int_west_outern', x: -96, z: -102, hasSignal: false },
  { id: 'int_rspuram_outern', x: -46, z: -102, hasSignal: false },
  { id: 'int_downtown_outern', x: 94, z: -102, hasSignal: false },
  { id: 'int_west_outers', x: -96, z: 114, hasSignal: false },
  { id: 'int_rspuram_outers', x: -46, z: 114, hasSignal: false },
  { id: 'int_downtown_outers', x: 94, z: 114, hasSignal: false },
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
  /** True when visually & physically replaced by an authentic Coimbatore GLB model */
  replacedByGlb?: boolean;
}

export const CITY_BUILDING_BLOCKS: readonly CityBuildingBlockSpec[] = [
  // Central Market Rear & Mid Blocks (replaced by Chai Adda flagship & Coimbatore houses)
  { id: 'blk_cm_n1', district: 'central_market', centerX: -29, centerZ: -21, width: 13, depth: 10, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xdec7a6, trimHex: 0xa65332, style: 'heritage', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_cm_n2', district: 'central_market', centerX: -12, centerZ: -21, width: 13, depth: 10, floors: 2, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xd6c3ab, trimHex: 0x2d5e52, style: 'heritage', hasAwning: true, replacedByGlb: true },
  { id: 'blk_cm_n3', district: 'central_market', centerX: 9, centerZ: -21, width: 14, depth: 10, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xe3cfb5, trimHex: 0xb87638, style: 'heritage', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_cm_s1', district: 'central_market', centerX: -29, centerZ: 34, width: 13, depth: 11, floors: 2, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd8c6b2, trimHex: 0x8c5132, style: 'heritage', hasAwning: true, replacedByGlb: true },
  { id: 'blk_cm_s2', district: 'central_market', centerX: -8, centerZ: 34, width: 14, depth: 11, floors: 3, floorHeight: 3.3, facingYaw: Math.PI, facadeHex: 0xdfcfb9, trimHex: 0x466d62, style: 'heritage', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_cm_s3', district: 'central_market', centerX: 14, centerZ: 34, width: 13, depth: 11, floors: 2, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd7c1a3, trimHex: 0xa86432, style: 'heritage', hasAwning: true, replacedByGlb: true },

  // Residential District (North, z < -44 — GLB houses in core + structured blocks across outer rings)
  { id: 'blk_res_1', district: 'residential_district', centerX: -28, centerZ: -58, width: 12, depth: 10, floors: 2, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe5d8c3, trimHex: 0x678c5a, style: 'residential', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_res_2', district: 'residential_district', centerX: -6, centerZ: -58, width: 13, depth: 10, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xdcd3c1, trimHex: 0x7c5a44, style: 'residential', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_res_3', district: 'residential_district', centerX: 14, centerZ: -58, width: 12, depth: 10, floors: 2, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe2d4ba, trimHex: 0x4d7362, style: 'residential', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_res_4', district: 'residential_district', centerX: -16, centerZ: -84, width: 18, depth: 12, floors: 4, floorHeight: 3.1, facingYaw: 0, facadeHex: 0xd5c9b8, trimHex: 0x6f5542, style: 'residential', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_res_5', district: 'residential_district', centerX: 12, centerZ: -84, width: 16, depth: 12, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xded2c0, trimHex: 0x587a5e, style: 'residential', hasBalconies: true, replacedByGlb: true },
  { id: 'blk_res_n1', district: 'residential_district', centerX: -26, centerZ: -129, width: 20, depth: 14, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe3d6c1, trimHex: 0x5a7f63, style: 'residential', hasBalconies: true },
  { id: 'blk_res_n2', district: 'residential_district', centerX: -2, centerZ: -129, width: 18, depth: 14, floors: 4, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xdacbb8, trimHex: 0x8c563a, style: 'residential', hasBalconies: true },
  { id: 'blk_res_n3', district: 'residential_district', centerX: 17, centerZ: -129, width: 12, depth: 14, floors: 3, floorHeight: 3.2, facingYaw: -Math.PI / 2, facadeHex: 0xe6dac5, trimHex: 0x3b6c63, style: 'residential', hasBalconies: true },
  { id: 'blk_res_w1', district: 'residential_district', centerX: -71, centerZ: -129, width: 24, depth: 14, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xdfd1bd, trimHex: 0x627c5e, style: 'residential', hasBalconies: true },
  { id: 'blk_res_w2', district: 'residential_district', centerX: -71, centerZ: -86, width: 22, depth: 12, floors: 3, floorHeight: 3.2, facingYaw: 0, facadeHex: 0xe4d7c4, trimHex: 0x8a5b3e, style: 'residential', hasBalconies: true },

  // College District (South, z > 60 — full campus & hostel grid across West/Center/South)
  { id: 'blk_col_1', district: 'college_district', centerX: -20, centerZ: 74, width: 22, depth: 14, floors: 3, floorHeight: 3.6, facingYaw: Math.PI, facadeHex: 0xd6dfd8, trimHex: 0x3b7a6b, style: 'campus', hasAwning: true },
  { id: 'blk_col_2', district: 'college_district', centerX: 10, centerZ: 76, width: 16, depth: 12, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd9dfd2, trimHex: 0x8f5534, style: 'campus' },
  { id: 'blk_col_3', district: 'college_district', centerX: -68, centerZ: 76, width: 18, depth: 14, floors: 4, floorHeight: 3.3, facingYaw: Math.PI, facadeHex: 0xd2d9de, trimHex: 0x436a7a, style: 'campus', hasBalconies: true },
  { id: 'blk_col_4', district: 'college_district', centerX: -10, centerZ: 100, width: 26, depth: 12, floors: 3, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xdfd4bf, trimHex: 0x467868, style: 'campus' },
  { id: 'blk_col_5', district: 'college_district', centerX: 15, centerZ: 98, width: 14, depth: 12, floors: 3, floorHeight: 3.4, facingYaw: -Math.PI / 2, facadeHex: 0xd7ded6, trimHex: 0x527a66, style: 'campus', hasAwning: true },
  { id: 'blk_col_6', district: 'college_district', centerX: -72, centerZ: 98, width: 22, depth: 12, floors: 3, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xd9dfd9, trimHex: 0x4b6e7d, style: 'campus' },
  { id: 'blk_col_s1', district: 'college_district', centerX: -26, centerZ: 138, width: 20, depth: 16, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd8dfd5, trimHex: 0x3b7a6b, style: 'campus', hasAwning: true },
  { id: 'blk_col_s2', district: 'college_district', centerX: 6, centerZ: 138, width: 24, depth: 16, floors: 4, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xe0d8c8, trimHex: 0x8f5534, style: 'campus', hasBalconies: true },
  { id: 'blk_col_s3', district: 'college_district', centerX: -71, centerZ: 138, width: 24, depth: 16, floors: 3, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd4dce0, trimHex: 0x3f687a, style: 'campus' },
  { id: 'blk_col_sw1', district: 'college_district', centerX: -130, centerZ: 76, width: 26, depth: 16, floors: 3, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd7ddd8, trimHex: 0x4f7868, style: 'campus', hasBalconies: true },
  { id: 'blk_col_sw2', district: 'college_district', centerX: -130, centerZ: 98, width: 24, depth: 12, floors: 3, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xdcd7ca, trimHex: 0x7d5841, style: 'campus' },
  { id: 'blk_col_sw3', district: 'college_district', centerX: -130, centerZ: 138, width: 26, depth: 16, floors: 4, floorHeight: 3.3, facingYaw: Math.PI, facadeHex: 0xd3dbe0, trimHex: 0x3c6478, style: 'campus', hasBalconies: true },

  // Premium Commercial / IT Plaza (East of canal, x > 100, z < 48)
  { id: 'blk_com_1', district: 'premium_commercial', centerX: 111, centerZ: -12, width: 15, depth: 14, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd7dfe6, trimHex: 0x2c4b66, style: 'commercial' },
  { id: 'blk_com_2', district: 'premium_commercial', centerX: 111, centerZ: 36, width: 14, depth: 12, floors: 4, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xe3dcd0, trimHex: 0xb6813e, style: 'commercial', hasAwning: true },
  { id: 'blk_com_3', district: 'premium_commercial', centerX: 111, centerZ: -58, width: 16, depth: 14, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xcfd9e3, trimHex: 0x355c72, style: 'commercial' },
  { id: 'blk_com_4', district: 'premium_commercial', centerX: 111, centerZ: -84, width: 16, depth: 12, floors: 4, floorHeight: 3.5, facingYaw: -Math.PI / 2, facadeHex: 0xdce2e8, trimHex: 0x325a70, style: 'commercial' },
  { id: 'blk_com_5', district: 'premium_commercial', centerX: 111, centerZ: -129, width: 16, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xd2dce4, trimHex: 0x2a4e6b, style: 'commercial' },
  { id: 'blk_com_e1', district: 'premium_commercial', centerX: 151, centerZ: -129, width: 22, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xd6e0e8, trimHex: 0x2f5370, style: 'commercial' },
  { id: 'blk_com_e2', district: 'premium_commercial', centerX: 151, centerZ: -78, width: 22, depth: 14, floors: 4, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xe2dbd0, trimHex: 0x9b6e3c, style: 'commercial', hasBalconies: true },
  { id: 'blk_com_e3', district: 'premium_commercial', centerX: 151, centerZ: -54, width: 20, depth: 12, floors: 5, floorHeight: 3.6, facingYaw: Math.PI / 2, facadeHex: 0xcfd8e2, trimHex: 0x335a72, style: 'commercial' },
  { id: 'blk_com_e4', district: 'premium_commercial', centerX: 151, centerZ: -14, width: 22, depth: 16, floors: 6, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xd5dfe6, trimHex: 0x2c4b66, style: 'commercial' },
  { id: 'blk_com_e5', district: 'premium_commercial', centerX: 151, centerZ: 32, width: 22, depth: 14, floors: 4, floorHeight: 3.6, facingYaw: Math.PI, facadeHex: 0xe4ddd2, trimHex: 0xa8763e, style: 'commercial', hasAwning: true },
  { id: 'blk_com_fe1', district: 'premium_commercial', centerX: 193, centerZ: -129, width: 20, depth: 18, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd2dce4, trimHex: 0x2f526b, style: 'commercial' },
  { id: 'blk_com_fe2', district: 'premium_commercial', centerX: 193, centerZ: -70, width: 20, depth: 20, floors: 6, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd9e1e8, trimHex: 0x3b5c74, style: 'commercial' },
  { id: 'blk_com_fe3', district: 'premium_commercial', centerX: 202, centerZ: -13.5, width: 28, depth: 25, floors: 2, floorHeight: 3.8, facingYaw: 0, facadeHex: 0xe0d9ce, trimHex: 0x0b6b43, style: 'commercial' },
  { id: 'blk_com_fe4', district: 'premium_commercial', centerX: 193, centerZ: 32, width: 20, depth: 16, floors: 4, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd5dee6, trimHex: 0x2e4e68, style: 'commercial' },
  { id: 'blk_com_ex1', district: 'premium_commercial', centerX: 248, centerZ: -129, width: 14, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd2dce4, trimHex: 0x2f526b, style: 'commercial' },
  { id: 'blk_com_ex2', district: 'premium_commercial', centerX: 248, centerZ: -70, width: 14, depth: 18, floors: 6, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd9e1e8, trimHex: 0x3b5c74, style: 'commercial' },
  { id: 'blk_com_ex3', district: 'premium_commercial', centerX: 248, centerZ: -14, width: 14, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xd5dfe6, trimHex: 0x2c4b66, style: 'commercial' },
  { id: 'blk_com_ex4', district: 'premium_commercial', centerX: 248, centerZ: 32, width: 14, depth: 16, floors: 4, floorHeight: 3.6, facingYaw: -Math.PI / 2, facadeHex: 0xe4ddd2, trimHex: 0xa8763e, style: 'commercial', hasAwning: true },
  { id: 'blk_n_bypass1', district: 'gandhipuram_central', centerX: -197, centerZ: -177, width: 24, depth: 16, floors: 3, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xdfd1bd, trimHex: 0x627c5e, style: 'residential', hasBalconies: true },
  { id: 'blk_n_bypass2', district: 'gandhipuram_central', centerX: -130, centerZ: -177, width: 24, depth: 16, floors: 3, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xe3d6c1, trimHex: 0x5a7f63, style: 'residential', hasBalconies: true },
  { id: 'blk_n_bypass3', district: 'gandhipuram_central', centerX: -71, centerZ: -177, width: 22, depth: 16, floors: 4, floorHeight: 3.3, facingYaw: 0, facadeHex: 0xdacbb8, trimHex: 0x8c563a, style: 'residential', hasBalconies: true },
  { id: 'blk_n_bypass4', district: 'gandhipuram_central', centerX: -8, centerZ: -177, width: 24, depth: 16, floors: 3, floorHeight: 3.4, facingYaw: 0, facadeHex: 0xe4d7c4, trimHex: 0x3b6c63, style: 'residential', hasBalconies: true },
  { id: 'blk_n_bypass5', district: 'it_corridor', centerX: 151, centerZ: -177, width: 22, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xd6e0e8, trimHex: 0x2f5370, style: 'commercial' },
  { id: 'blk_n_bypass6', district: 'it_corridor', centerX: 202, centerZ: -177, width: 22, depth: 16, floors: 5, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xcfd8e2, trimHex: 0x335a72, style: 'commercial' },

  // Transport Hub (South-East, x > 100, z > 60)
  { id: 'blk_trn_1', district: 'transport_hub', centerX: 111, centerZ: 74, width: 16, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: Math.PI, facadeHex: 0xd8c6b2, trimHex: 0xc05e3a, style: 'terminus', hasAwning: true },
  { id: 'blk_trn_2', district: 'transport_hub', centerX: 111, centerZ: 98, width: 18, depth: 12, floors: 2, floorHeight: 3.8, facingYaw: Math.PI, facadeHex: 0xcfd5da, trimHex: 0x4b6a7a, style: 'terminus' },
  { id: 'blk_trn_3', district: 'transport_hub', centerX: 111, centerZ: 138, width: 16, depth: 16, floors: 3, floorHeight: 3.8, facingYaw: Math.PI, facadeHex: 0xd5ccc0, trimHex: 0xb05a38, style: 'terminus', hasAwning: true },
  { id: 'blk_trn_e1', district: 'transport_hub', centerX: 151, centerZ: 76, width: 22, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI, facadeHex: 0xd5c9ba, trimHex: 0xbd5d39, style: 'terminus', hasAwning: true },
  { id: 'blk_trn_e2', district: 'transport_hub', centerX: 151, centerZ: 98, width: 20, depth: 12, floors: 3, floorHeight: 3.8, facingYaw: 0, facadeHex: 0xcbd2d8, trimHex: 0x436274, style: 'terminus' },
  { id: 'blk_trn_e3', district: 'transport_hub', centerX: 151, centerZ: 138, width: 22, depth: 18, floors: 2, floorHeight: 4.1, facingYaw: Math.PI, facadeHex: 0xd8cfc2, trimHex: 0x995335, style: 'terminus' },
  { id: 'blk_trn_fe1', district: 'transport_hub', centerX: 193, centerZ: 84, width: 20, depth: 20, floors: 3, floorHeight: 3.9, facingYaw: -Math.PI / 2, facadeHex: 0xd0d6dc, trimHex: 0x476578, style: 'terminus' },
  { id: 'blk_trn_fe2', district: 'transport_hub', centerX: 193, centerZ: 138, width: 20, depth: 18, floors: 2, floorHeight: 4.1, facingYaw: -Math.PI / 2, facadeHex: 0xd9cbb8, trimHex: 0xb55c3a, style: 'terminus', hasAwning: true },

  // Industrial District (West, x < -52 — complete western & far-western mill/warehouse blocks)
  { id: 'blk_ind_1', district: 'industrial_district', centerX: -72, centerZ: -14, width: 20, depth: 14, floors: 2, floorHeight: 4.3, facingYaw: 0, facadeHex: 0xc8cdd2, trimHex: 0x5c7284, style: 'industrial' },
  { id: 'blk_ind_2', district: 'industrial_district', centerX: -72, centerZ: 32, width: 18, depth: 12, floors: 2, floorHeight: 4.1, facingYaw: Math.PI, facadeHex: 0xc5c9cd, trimHex: 0x8f5634, style: 'industrial' },
  { id: 'blk_ind_3', district: 'industrial_district', centerX: -116, centerZ: -14, width: 18, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xbec5cb, trimHex: 0x4e6478, style: 'industrial' },
  { id: 'blk_ind_4', district: 'industrial_district', centerX: -72, centerZ: -64, width: 20, depth: 14, floors: 2, floorHeight: 4.2, facingYaw: 0, facadeHex: 0xcbd0d4, trimHex: 0x627382, style: 'industrial' },
  { id: 'blk_ind_w1', district: 'industrial_district', centerX: -130, centerZ: -129, width: 26, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: 0, facadeHex: 0xc9cfd4, trimHex: 0x546a7d, style: 'industrial' },
  { id: 'blk_ind_w2', district: 'industrial_district', centerX: -130, centerZ: -78, width: 26, depth: 16, floors: 2, floorHeight: 4.3, facingYaw: Math.PI / 2, facadeHex: 0xc2c8ce, trimHex: 0x8c5534, style: 'industrial' },
  { id: 'blk_ind_w3', district: 'industrial_district', centerX: -130, centerZ: -54, width: 24, depth: 12, floors: 3, floorHeight: 3.6, facingYaw: 0, facadeHex: 0xd1d4d7, trimHex: 0x496175, style: 'industrial' },
  { id: 'blk_ind_w4', district: 'industrial_district', centerX: -142, centerZ: -14, width: 16, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xc6ccd2, trimHex: 0x5a7082, style: 'industrial' },
  { id: 'blk_ind_w5', district: 'industrial_district', centerX: -130, centerZ: 32, width: 26, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI, facadeHex: 0xc0c6cc, trimHex: 0x875232, style: 'industrial' },
  { id: 'blk_ind_fw1', district: 'industrial_district', centerX: -187, centerZ: -129, width: 22, depth: 18, floors: 2, floorHeight: 4.3, facingYaw: Math.PI / 2, facadeHex: 0xc5cbd0, trimHex: 0x51687c, style: 'industrial' },
  { id: 'blk_ind_fw2', district: 'industrial_district', centerX: -187, centerZ: -70, width: 22, depth: 20, floors: 2, floorHeight: 4.4, facingYaw: Math.PI / 2, facadeHex: 0xbfc6cc, trimHex: 0x8a5435, style: 'industrial' },
  { id: 'blk_ind_fw3', district: 'industrial_district', centerX: -197, centerZ: -13.7, width: 34, depth: 30, floors: 2, floorHeight: 4.0, facingYaw: 0, facadeHex: 0xd8dee4, trimHex: 0x1d4ed8, style: 'commercial' },
  { id: 'blk_ind_fw5', district: 'industrial_district', centerX: -187, centerZ: 84, width: 22, depth: 20, floors: 3, floorHeight: 3.6, facingYaw: Math.PI / 2, facadeHex: 0xd0d6db, trimHex: 0x3e6577, style: 'campus' },
  { id: 'blk_ind_fw6', district: 'industrial_district', centerX: -187, centerZ: 138, width: 22, depth: 18, floors: 3, floorHeight: 3.6, facingYaw: Math.PI / 2, facadeHex: 0xd7ddd8, trimHex: 0x447566, style: 'campus' },
  { id: 'blk_ind_ex1', district: 'industrial_district', centerX: -248, centerZ: -129, width: 14, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xc5cbd0, trimHex: 0x51687c, style: 'industrial' },
  { id: 'blk_ind_ex2', district: 'industrial_district', centerX: -248, centerZ: -70, width: 14, depth: 18, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xbfc6cc, trimHex: 0x8a5435, style: 'industrial' },
  { id: 'blk_ind_ex3', district: 'industrial_district', centerX: -248, centerZ: -14, width: 14, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xc8cdd2, trimHex: 0x4f6478, style: 'industrial' },
  { id: 'blk_ind_ex4', district: 'industrial_district', centerX: -248, centerZ: 32, width: 14, depth: 16, floors: 2, floorHeight: 4.2, facingYaw: Math.PI / 2, facadeHex: 0xc2c8ce, trimHex: 0x627585, style: 'industrial' },
  { id: 'blk_s_bypass1', district: 'kuniyamuthur_tech', centerX: -197, centerZ: 187, width: 24, depth: 16, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd7ddd8, trimHex: 0x447566, style: 'campus' },
  { id: 'blk_s_bypass2', district: 'kuniyamuthur_tech', centerX: -130, centerZ: 187, width: 24, depth: 16, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd3dbe0, trimHex: 0x3c6478, style: 'campus', hasBalconies: true },
  { id: 'blk_s_bypass3', district: 'university_town', centerX: -71, centerZ: 187, width: 22, depth: 16, floors: 4, floorHeight: 3.4, facingYaw: Math.PI, facadeHex: 0xd4dce0, trimHex: 0x3f687a, style: 'campus' },
  { id: 'blk_s_bypass4', district: 'university_town', centerX: -8, centerZ: 187, width: 24, depth: 16, floors: 3, floorHeight: 3.5, facingYaw: Math.PI, facadeHex: 0xd8dfd5, trimHex: 0x3b7a6b, style: 'campus', hasAwning: true },
  { id: 'blk_s_bypass5', district: 'transport_hub', centerX: 151, centerZ: 187, width: 22, depth: 16, floors: 2, floorHeight: 4.1, facingYaw: Math.PI, facadeHex: 0xd8cfc2, trimHex: 0x995335, style: 'terminus' },
  { id: 'blk_s_bypass6', district: 'transport_hub', centerX: 202, centerZ: 187, width: 22, depth: 16, floors: 3, floorHeight: 3.9, facingYaw: Math.PI, facadeHex: 0xd0d6dc, trimHex: 0x476578, style: 'terminus' },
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
  openMinute: number;
  closeMinute: number;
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
    openMinute: 8 * 60 + 30, // 8:30 AM
    closeMinute: 21 * 60, // 9:00 PM
  },
  {
    id: 'shop_medical',
    shopName: 'Coimbatore Medicals & Mart',
    subtitle: 'Pharmacy & Daily Needs (7 AM – 11 PM)',
    clerkName: 'Dr. Sundar',
    clerkModel: 'man_shaven',
    centerX: 15.5,
    centerZ: 19.6,
    facingYaw: Math.PI,
    width: 7.6,
    depth: 7.2,
    accentHex: 0x2f8f66,
    openMinute: 7 * 60, // 7:00 AM
    closeMinute: 23 * 60, // 11:00 PM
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
  { districtId: 'it_corridor', x: 135.5, z: 2.2, yaw: 0 },
  { districtId: 'university_town', x: -30, z: 120.5, yaw: Math.PI },
  { districtId: 'gandhipuram_central', x: -16, z: -108.5, yaw: 0 },
  { districtId: 'kuniyamuthur_tech', x: -116, z: 60.2, yaw: Math.PI },
];

export type CampusLandmarkKind = 'college' | 'it_office' | 'shopping_mall' | 'bank' | 'showroom';

export interface CampusLandmarkSpec {
  id: string;
  blockId: string;
  kind: CampusLandmarkKind;
  glbKey?: Exclude<BuildingGlbKey, 'police_station' | 'indianoil_pump'>;
  compoundScale?: { x: number; z: number };
  district: DistrictId;
  title: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  facingYaw: number;
  primaryHex: number;
  accentHex: number;
}

export const CAMPUS_AND_OFFICE_LANDMARKS: readonly CampusLandmarkSpec[] = [
  {
    id: 'campus_psg',
    blockId: 'blk_col_1',
    kind: 'college',
    glbKey: 'govt_college',
    compoundScale: { x: 0.88, z: 0.98 },
    district: 'college_district',
    title: 'PSG COLLEGE OF ARTS & SCIENCE',
    subtitle: 'Coimbatore · Arts, Science & Research Campus',
    centerX: -20,
    centerZ: 76,
    width: 30,
    depth: 18,
    floors: 4,
    floorHeight: 3.7,
    facingYaw: Math.PI,
    primaryHex: 0xd9e1d8,
    accentHex: 0x1e6b58,
  },
  {
    id: 'campus_hindustan',
    blockId: 'blk_col_s2',
    kind: 'college',
    glbKey: 'private_uni',
    compoundScale: { x: 0.8, z: 1.0 },
    district: 'university_town',
    title: 'HINDUSTAN COLLEGE OF ARTS & SCIENCE',
    subtitle: 'Avinashi Rd · School of Sciences & Commerce',
    centerX: 4,
    centerZ: 140,
    width: 34,
    depth: 22,
    floors: 4,
    floorHeight: 3.8,
    facingYaw: Math.PI,
    primaryHex: 0xe3dac8,
    accentHex: 0x9b4528,
  },
  {
    id: 'campus_ramakrishna',
    blockId: 'blk_col_s3',
    kind: 'college',
    glbKey: 'govt_college',
    compoundScale: { x: 0.85, z: 1.0 },
    district: 'university_town',
    title: 'SRI RAMAKRISHNA COLLEGE OF ARTS & SCIENCE',
    subtitle: 'Nava India Campus · Main Academic Quad',
    centerX: -71,
    centerZ: 140,
    width: 30,
    depth: 18,
    floors: 4,
    floorHeight: 3.7,
    facingYaw: Math.PI,
    primaryHex: 0xd8e0e6,
    accentHex: 0x2f5a78,
  },
  {
    id: 'campus_kuniyamuthur',
    blockId: 'blk_col_sw3',
    kind: 'college',
    glbKey: 'private_uni',
    compoundScale: { x: 1.0, z: 1.0 },
    district: 'kuniyamuthur_tech',
    title: 'KOVAI INSTITUTE OF ARTS & TECH',
    subtitle: 'Kuniyamuthur Educational Complex',
    centerX: -130,
    centerZ: 140,
    width: 34,
    depth: 22,
    floors: 4,
    floorHeight: 3.8,
    facingYaw: Math.PI,
    primaryHex: 0xd6dee2,
    accentHex: 0x3b6878,
  },
  {
    id: 'office_tcs',
    blockId: 'blk_com_e4',
    kind: 'it_office',
    glbKey: 'techpark',
    compoundScale: { x: 0.8, z: 1.0 },
    district: 'it_corridor',
    title: 'TCS · TATA CONSULTANCY SERVICES',
    subtitle: 'Coimbatore Global Delivery IT Towers',
    centerX: 151,
    centerZ: -14,
    width: 28,
    depth: 20,
    floors: 5,
    floorHeight: 3.6,
    facingYaw: 0,
    primaryHex: 0xc8d9ea,
    accentHex: 0x1e4d8c,
  },
  {
    id: 'office_infosys',
    blockId: 'blk_com_e2',
    kind: 'it_office',
    glbKey: 'techpark',
    compoundScale: { x: 0.82, z: 1.0 },
    district: 'it_corridor',
    title: 'INFOSYS LIMITED',
    subtitle: 'Kovai SEZ Digital Innovation Campus',
    centerX: 151,
    centerZ: -79,
    width: 28,
    depth: 20,
    floors: 5,
    floorHeight: 3.6,
    facingYaw: -Math.PI / 2,
    primaryHex: 0xe6edf4,
    accentHex: 0x007cc3,
  },
  {
    id: 'office_google',
    blockId: 'blk_com_e1',
    kind: 'it_office',
    glbKey: 'techpark',
    compoundScale: { x: 0.8, z: 1.0 },
    district: 'it_corridor',
    title: 'GOOGLE · KOVAI ENGINEERING HUB',
    subtitle: 'AI, Cloud & Android Campus',
    centerX: 151,
    centerZ: -129,
    width: 28,
    depth: 20,
    floors: 5,
    floorHeight: 3.6,
    facingYaw: 0,
    primaryHex: 0xeaf0f6,
    accentHex: 0x4285f4,
  },
  {
    id: 'office_cognizant',
    blockId: 'blk_com_fe2',
    kind: 'it_office',
    glbKey: 'techpark',
    compoundScale: { x: 1.0, z: 0.86 },
    district: 'it_corridor',
    title: 'COGNIZANT & TECH PARK TOWERS',
    subtitle: 'IT Corridor North Enterprise Wing',
    centerX: 195,
    centerZ: -70,
    width: 28,
    depth: 20,
    floors: 5,
    floorHeight: 3.6,
    facingYaw: -Math.PI / 2,
    primaryHex: 0xd8e3ec,
    accentHex: 0x265c7a,
  },
  {
    id: 'mall_crosscut',
    blockId: 'blk_res_n1',
    kind: 'shopping_mall',
    district: 'gandhipuram_central',
    title: 'CROSS-CUT SILKS & JEWELLERY ARCADE',
    subtitle: 'Gandhipuram Retail Shopping Complex',
    centerX: -26,
    centerZ: -129,
    width: 20,
    depth: 14,
    floors: 3,
    floorHeight: 3.4,
    facingYaw: 0,
    primaryHex: 0xe8d6bf,
    accentHex: 0xa64928,
  },
  {
    id: 'mall_brookefields',
    blockId: 'blk_res_w1',
    kind: 'shopping_mall',
    district: 'gandhipuram_central',
    title: 'BROOKEFIELDS GALLERIA & SHOPS',
    subtitle: 'Fashion, Electronics & Food Court',
    centerX: -71,
    centerZ: -129,
    width: 24,
    depth: 14,
    floors: 3,
    floorHeight: 3.5,
    facingYaw: 0,
    primaryHex: 0xe4d4be,
    accentHex: 0x356c5e,
  },
  {
    id: 'bank_kvb',
    blockId: 'blk_com_fe3',
    kind: 'bank',
    glbKey: 'kvb_bank',
    compoundScale: { x: 1.0, z: 1.0 },
    district: 'it_corridor',
    title: 'KARUR VYSYA BANK (KVB)',
    subtitle: 'Kovai Main Branch · 24x7 ATM & Banking',
    centerX: 202,
    centerZ: -13.5,
    width: 28,
    depth: 25,
    floors: 2,
    floorHeight: 3.8,
    facingYaw: 0,
    primaryHex: 0xf4f7f5,
    accentHex: 0x0b6b43,
  },
  {
    id: 'showroom_maruti',
    blockId: 'blk_ind_fw3',
    kind: 'showroom',
    glbKey: 'maruti_showroom',
    compoundScale: { x: 1.0, z: 1.0 },
    district: 'industrial_district',
    title: 'MARUTI SUZUKI ARENA SHOWROOM',
    subtitle: 'Sales, Service Bay & Genuine Accessories',
    centerX: -197,
    centerZ: -13.7,
    width: 34,
    depth: 30,
    floors: 2,
    floorHeight: 4.0,
    facingYaw: 0,
    primaryHex: 0xe8edf2,
    accentHex: 0x1d4ed8,
  },
];

export const LANDMARK_REPLACED_BLOCK_IDS = new Set<string>([
  ...CAMPUS_AND_OFFICE_LANDMARKS.map((l) => l.blockId),
  ...HOSPITAL_REPLACED_BLOCK_IDS,
  INDIAN_RTO_OFFICE.replacesBlockId,
  KAVERI_THEATRE_SPEC.replacesBlockId,
]);

export interface DistrictBusStopSpec {
  id: string;
  label: string;
  district: DistrictId;
  x: number;
  z: number;
  yaw: number;
}

export const DISTRICT_BUS_STOPS: readonly DistrictBusStopSpec[] = [
  { id: 'stop_psg', label: 'PSG College Bus Bay', district: 'college_district', x: -20, z: 60.6, yaw: Math.PI },
  { id: 'stop_hindustan', label: 'Hindustan & Ramakrishna Bus Stop', district: 'university_town', x: -16, z: 120.6, yaw: Math.PI },
  { id: 'stop_it_park', label: 'TCS · Infosys · Google IT Shuttle Bay', district: 'it_corridor', x: 134.6, z: -14, yaw: -Math.PI / 2 },
  { id: 'stop_gandhipuram', label: 'Gandhipuram Town Bus Stand', district: 'gandhipuram_central', x: -26, z: -108.6, yaw: 0 },
  { id: 'stop_transport', label: 'Kovai Terminus Platform Stop', district: 'transport_hub', x: 110, z: 60.6, yaw: Math.PI },
];

export function getDistrictAtPosition(x: number, z: number): DistrictId {
  if (x >= 133 && z < 52) {
    return 'it_corridor';
  }
  if (x >= 84) {
    return z >= 52 ? 'transport_hub' : 'premium_commercial';
  }
  if (x <= -104 && z >= 52) {
    return 'kuniyamuthur_tech';
  }
  if (z >= 112 && x > -104 && x < 84) {
    return 'university_town';
  }
  if (z <= -100 && x < 84) {
    return 'gandhipuram_central';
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
    const walkwayBump = Math.abs(z - 10) > 4.4 ? 0.04 : 0;
    return Math.sin(t * Math.PI) * BRIDGE_BOUNDS.peakHeight + walkwayBump;
  }
  if (
    x >= SOUTH_BRIDGE_BOUNDS.minX &&
    x <= SOUTH_BRIDGE_BOUNDS.maxX &&
    z >= SOUTH_BRIDGE_BOUNDS.minZ &&
    z <= SOUTH_BRIDGE_BOUNDS.maxZ
  ) {
    const t = (x - SOUTH_BRIDGE_BOUNDS.minX) / (SOUTH_BRIDGE_BOUNDS.maxX - SOUTH_BRIDGE_BOUNDS.minX);
    const walkwayBump = Math.abs(z - 54) > 5.0 ? 0.04 : 0;
    return Math.sin(t * Math.PI) * SOUTH_BRIDGE_BOUNDS.peakHeight + walkwayBump;
  }
  return null;
}

export function sampleCityGroundElevation(
  x: number,
  z: number,
  _currentGroundY = 0,
): number {
  // 1. Single-story Chai Adda Main Shop interior tiled floor (mounted at y=-0.02, z=-0.65)
  if (x >= -7.05 && x <= 7.55 && z >= -5.45 && z <= 3.35) {
    return 0.34;
  }

  // 2. Smooth front entrance steps ramping between veranda (0.20m) and shop floor (0.34m)
  if (x >= -7.05 && x <= 7.55 && z > 3.35 && z <= 3.95) {
    const t = Math.max(0, Math.min(1, (3.95 - z) / 0.6));
    return 0.2 + t * 0.14;
  }

  // 3. Chai Adda raised stone veranda deck
  if (x >= -9.65 && x <= 10.15 && z >= -7.25 && z <= 5.45) {
    return 0.2;
  }

  // 4. Outer stone plinth & front footpath apron
  if (x >= -10.5 && x <= 10.55 && z >= -7.65 && z <= 5.6) {
    return z > 5.45 ? 0.04 : 0.12;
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

  // 5b. IndianOil Kovai Fuels Petrol Bunk Forecourt & Station Complex
  {
    const pumpElev = samplePetrolBunkElevation(x, z, _currentGroundY);
    if (pumpElev !== null) {
      return pumpElev;
    }
  }

  // 5c. TN-38 RTO Office Interior Floor (0.08m) & Outdoor Driving Test Pad (0.02m)
  {
    const rto = INDIAN_RTO_OFFICE;
    if (
      Math.abs(x - rto.centerX) <= rto.width * 0.5 &&
      Math.abs(z - rto.centerZ) <= rto.depth * 0.5
    ) {
      return 0.08;
    }
    const tt = rto.testTrack;
    if (
      Math.abs(x - tt.centerX) <= tt.width * 0.5 &&
      Math.abs(z - tt.centerZ) <= tt.depth * 0.5
    ) {
      return 0.02;
    }
  }

  // 5d. Kaveri Cinemas 4K 2-Level Theatre (Orchestra, Stairs, VIP Balcony & Lobby)
  const theatreElev = sampleTheatreElevation(x, z, _currentGroundY);
  if (theatreElev !== null) {
    return theatreElev;
  }

  // 6. Arched Canal Bridges
  const bridgeY = sampleBridgeHeight(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // 7. Enterable Living Houses, Police Station, Hospitals & Campus/IT Landmarks (ground slab 0.08m)
  const houseY = sampleLivingHouseElevation(x, z, _currentGroundY);
  if (houseY !== null) {
    return houseY;
  }
  {
    const psElev = samplePoliceStationElevation(x, z, _currentGroundY);
    if (psElev !== null) {
      return psElev;
    }
  }
  if (
    Math.abs(x - POLICE_PARKING_PAD.centerX) <= POLICE_PARKING_PAD.width * 0.5 + 1.5 &&
    Math.abs(z - POLICE_PARKING_PAD.centerZ) <= POLICE_PARKING_PAD.depth * 0.5
  ) {
    return 0.02;
  }
  for (let i = 0; i < INDIAN_HOSPITALS.length; i++) {
    const h = INDIAN_HOSPITALS[i];
    const cosY = Math.cos(h.facingYaw);
    const sinY = Math.sin(h.facingYaw);
    const dx = x - h.centerX;
    const dz = z - h.centerZ;
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;
    if (Math.abs(lx) <= h.width * 0.5 && Math.abs(lz) <= h.depth * 0.5) {
      return 0.08;
    }
  }
  for (let i = 0; i < CAMPUS_AND_OFFICE_LANDMARKS.length; i++) {
    const lm = CAMPUS_AND_OFFICE_LANDMARKS[i];
    const lmElev = sampleLandmarkElevation(lm, x, z, _currentGroundY);
    if (lmElev !== null) {
      return lmElev;
    }
  }

  // 8. Continuous Roads & Sidewalks across Kovai Nagar
  if (isOnRoadSurface(x, z)) {
    return -0.02;
  }
  if (isOnSidewalkSurface(x, z)) {
    return 0.04;
  }

  return -0.04;
}

export function getLandmarkColliders(lm: CampusLandmarkSpec): AabbCollider[] {
  return buildMultiFloorLandmarkColliders(lm);
}

export class CitySpatialIndex {
  public readonly ready = true;
  private readonly buildingColliders: AabbCollider[] = [];
  private readonly solidBlockColliders: AabbCollider[] = [];
  private readonly enterableColliders: AabbCollider[] = [];

  constructor() {
    for (const b of CITY_BUILDING_BLOCKS) {
      if (b.replacedByGlb || LANDMARK_REPLACED_BLOCK_IDS.has(b.id)) continue;
      const hw = b.width / 2;
      const hd = b.depth / 2;
      const box = {
        minX: b.centerX - hw,
        maxX: b.centerX + hw,
        minZ: b.centerZ - hd,
        maxZ: b.centerZ + hd,
      };
      this.solidBlockColliders.push(box);
      this.buildingColliders.push(box);
    }
    for (const lm of CAMPUS_AND_OFFICE_LANDMARKS) {
      this.enterableColliders.push(...getLandmarkColliders(lm));
    }
    this.enterableColliders.push(...getPoliceStationColliders());
    for (const h of INDIAN_HOSPITALS) {
      this.enterableColliders.push(...getHospitalColliders(h));
    }
    this.enterableColliders.push(
      ...getPetrolBunkColliders(),
      ...getAtmBoothColliders(),
      ...getRtoOfficeColliders(),
      ...getTheatreColliders(),
    );
    this.buildingColliders.push(...this.enterableColliders);
  }

  public getBuildingColliders(): readonly AabbCollider[] {
    return this.buildingColliders;
  }

  public getSolidBlockColliders(): readonly AabbCollider[] {
    return this.solidBlockColliders;
  }

  public getEnterableColliders(): readonly AabbCollider[] {
    return this.enterableColliders;
  }

  public isBlockedCircle(x: number, z: number, radius: number, playerY = 0): boolean {
    // 1. Kovai Canal open water (except over the Grand Ave & South Bridges)
    if (x + radius > CANAL_BOUNDS.minX && x - radius < CANAL_BOUNDS.maxX) {
      const onMainBridge =
        z - radius >= BRIDGE_BOUNDS.minZ + 0.15 && z + radius <= BRIDGE_BOUNDS.maxZ - 0.15;
      const onSouthBridge =
        z - radius >= SOUTH_BRIDGE_BOUNDS.minZ + 0.15 && z + radius <= SOUTH_BRIDGE_BOUNDS.maxZ - 0.15;
      if (!onMainBridge && !onSouthBridge) {
        return true;
      }
    }

    // 2. Decorative multi-story city blocks & height-filtered landmark walls
    for (let i = 0; i < this.buildingColliders.length; i++) {
      const b = this.buildingColliders[i];
      if (b.minY !== undefined && playerY < b.minY) continue;
      if (b.maxY !== undefined && playerY > b.maxY) continue;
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
