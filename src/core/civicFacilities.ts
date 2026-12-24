import { BUILDING_GLB_SPECS } from './buildingGlbSpecs';
import {
  buildGlbBuildingColliders,
  sampleGlbBuildingElevation,
} from './campusInteriorsSpec';
import type { DistrictId } from './cityWorld';
import type { AabbCollider } from './playerController';

export interface PoliceStationSpec {
  id: string;
  name: string;
  tamilTitle: string;
  subtitle: string;
  district: DistrictId;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  facingYaw: number;
  /** World-space position inside Lockup Cell A where jailed player is placed */
  jailCellPos: { x: number; z: number; yaw: number };
  /** World-space position in the lobby right outside the cell */
  releasePos: { x: number; z: number; yaw: number };
  /** World-space position of the Duty Inspector behind reception */
  dutyDeskPos: { x: number; z: number; yaw: number };
  /** World-space patrol jeep parking spot outside station */
  jeepSpot: { x: number; z: number; yaw: number };
}

export interface HospitalBedSpec {
  bedId: string;
  hospitalId: string;
  label: string;
  worldX: number;
  worldZ: number;
  bedYaw: number;
  /** Local coordinates inside hospital group */
  localX: number;
  localZ: number;
  localYaw: number;
}

export interface IndianHospitalSpec {
  id: string;
  name: string;
  tamilTitle: string;
  subtitle: string;
  district: DistrictId;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  facingYaw: number;
  /** Replaced generic building block ID in CITY_BUILDING_BLOCKS */
  replacesBlockId?: string;
  receptionPos: { x: number; z: number; yaw: number };
  doctorPos: { x: number; z: number; yaw: number };
  ambulanceBayPos: { x: number; z: number; yaw: number };
  beds: readonly HospitalBedSpec[];
}

export function localToWorldPoint(
  centerX: number,
  centerZ: number,
  facingYaw: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const cosY = Math.cos(facingYaw);
  const sinY = Math.sin(facingYaw);
  return {
    x: centerX + lx * cosY + lz * sinY,
    z: centerZ - lx * sinY + lz * cosY,
  };
}

export function localToWorldBox(
  centerX: number,
  centerZ: number,
  facingYaw: number,
  lx1: number,
  lx2: number,
  lz1: number,
  lz2: number,
  extra?: { minY?: number; maxY?: number },
): AabbCollider {
  const cosY = Math.cos(facingYaw);
  const sinY = Math.sin(facingYaw);
  const cx = (lx1 + lx2) * 0.5;
  const cz = (lz1 + lz2) * 0.5;
  const wx = centerX + cx * cosY + cz * sinY;
  const wz = centerZ - cx * sinY + cz * cosY;
  const wHalf = Math.abs(lx2 - lx1) * 0.5;
  const dHalf = Math.abs(lz2 - lz1) * 0.5;
  const rCos = Math.abs(cosY);
  const rSin = Math.abs(sinY);
  const rw = wHalf * rCos + dHalf * rSin;
  const rd = wHalf * rSin + dHalf * rCos;
  return {
    minX: wx - rw,
    maxX: wx + rw,
    minZ: wz - rd,
    maxZ: wz + rd,
    ...(extra?.minY !== undefined ? { minY: extra.minY } : {}),
    ...(extra?.maxY !== undefined ? { maxY: extra.maxY } : {}),
  };
}

const PS_CX = -24.5;
const PS_CZ = -17.4;
const PS_YAW = -Math.PI / 2;

export const POLICE_COMPOUND_SCALE = { x: 0.78, z: 0.96 } as const;
export const POLICE_STATION_FLOOR_Y = BUILDING_GLB_SPECS.police_station.floorYs[0];

export const POLICE_PARKING_PAD = {
  centerX: -33.6,
  centerZ: -10.8,
  width: 5.8,
  depth: 4.4,
};

export const INDIAN_POLICE_STATION: PoliceStationSpec = {
  id: 'police_station_b2',
  name: 'KOVAI CITY POLICE STATION (B-2)',
  tamilTitle: 'தமிழ்நாடு காவல்துறை · B-2 RS புரம்',
  subtitle: 'Law & Order · Traffic Patrol · Dial 100',
  district: 'central_market',
  centerX: PS_CX,
  centerZ: PS_CZ,
  width: 22.0,
  depth: 16.0,
  facingYaw: PS_YAW,
  jailCellPos: {
    ...localToWorldPoint(PS_CX, PS_CZ, PS_YAW, 6.5, -6.5),
    yaw: PS_YAW,
  },
  releasePos: {
    ...localToWorldPoint(PS_CX, PS_CZ, PS_YAW, 0.0, 2.0),
    yaw: PS_YAW,
  },
  dutyDeskPos: {
    ...localToWorldPoint(PS_CX, PS_CZ, PS_YAW, -7.0, -1.35),
    yaw: PS_YAW,
  },
  jeepSpot: {
    x: -33.6,
    z: -10.8,
    yaw: -Math.PI / 2,
  },
};

function makeHospitalBeds(
  hospitalId: string,
  cx: number,
  cz: number,
  yaw: number,
  hw: number,
): HospitalBedSpec[] {
  const localSpecs: { id: string; label: string; lx: number; lz: number; lyaw: number }[] = [
    { id: `${hospitalId}_bed_1`, label: 'Ward Bed 1', lx: hw - 2.1, lz: -3.7, lyaw: -Math.PI / 2 },
    { id: `${hospitalId}_bed_2`, label: 'Ward Bed 2', lx: hw - 2.1, lz: -0.9, lyaw: -Math.PI / 2 },
    { id: `${hospitalId}_bed_3`, label: 'Ward Bed 3', lx: hw - 2.1, lz: 1.9, lyaw: -Math.PI / 2 },
    { id: `${hospitalId}_bed_4`, label: 'ICU Bed 4', lx: 2.3, lz: -3.7, lyaw: 0 },
  ];
  return localSpecs.map((b) => {
    const wp = localToWorldPoint(cx, cz, yaw, b.lx, b.lz);
    return {
      bedId: b.id,
      hospitalId,
      label: b.label,
      worldX: wp.x,
      worldZ: wp.z,
      bedYaw: yaw + b.lyaw,
      localX: b.lx,
      localZ: b.lz,
      localYaw: b.lyaw,
    };
  });
}

export const INDIAN_HOSPITALS: readonly IndianHospitalSpec[] = [
  {
    id: 'hosp_kovai_general',
    name: 'KOVAI GOVERNMENT GENERAL HOSPITAL',
    tamilTitle: 'அரசு பொது மருத்துவமனை · 108 அவசர சிகிச்சை',
    subtitle: '24x7 Casualty · Emergency Ward · Pharmacy',
    district: 'premium_commercial',
    centerX: 111.0,
    centerZ: -4.5,
    width: 18.0,
    depth: 12.0,
    facingYaw: 0,
    replacesBlockId: 'blk_com_1',
    receptionPos: {
      ...localToWorldPoint(111.0, -4.5, 0, -4.4, 2.2),
      yaw: 0,
    },
    doctorPos: {
      ...localToWorldPoint(111.0, -4.5, 0, -5.8, -3.2),
      yaw: 0,
    },
    ambulanceBayPos: {
      x: 103.5,
      z: 4.5,
      yaw: Math.PI / 2,
    },
    beds: makeHospitalBeds('hosp_kovai_general', 111.0, -4.5, 0, 9.0),
  },
  {
    id: 'hosp_kovai_medical',
    name: 'SRI KOVAI MEDICAL & TRAUMA HOSPITAL',
    tamilTitle: 'ஸ்ரீ கோவை மருத்துவமனை · 108 Trauma Care',
    subtitle: 'Multi-Specialty Ward · ICU · 24x7 Ambulance',
    district: 'college_district',
    centerX: -68.0,
    centerZ: 74.5,
    width: 16.0,
    depth: 12.0,
    facingYaw: Math.PI,
    replacesBlockId: 'blk_col_3',
    receptionPos: {
      ...localToWorldPoint(-68.0, 74.5, Math.PI, -3.8, 2.2),
      yaw: Math.PI,
    },
    doctorPos: {
      ...localToWorldPoint(-68.0, 74.5, Math.PI, -5.0, -3.2),
      yaw: Math.PI,
    },
    ambulanceBayPos: {
      x: -60.5,
      z: 64.0,
      yaw: -Math.PI / 2,
    },
    beds: makeHospitalBeds('hosp_kovai_medical', -68.0, 74.5, Math.PI, 8.0),
  },
];

export const HOSPITAL_REPLACED_BLOCK_IDS = new Set<string>(
  INDIAN_HOSPITALS.map((h) => h.replacesBlockId).filter((id): id is string => Boolean(id)),
);

export function samplePoliceStationElevation(
  x: number,
  z: number,
  currentGroundY = 0,
): number | null {
  const ps = INDIAN_POLICE_STATION;
  const cosY = Math.cos(ps.facingYaw);
  const sinY = Math.sin(ps.facingYaw);
  const dx = x - ps.centerX;
  const dz = z - ps.centerZ;
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;
  return sampleGlbBuildingElevation(
    BUILDING_GLB_SPECS.police_station,
    lx,
    lz,
    currentGroundY,
    POLICE_COMPOUND_SCALE.x,
    POLICE_COMPOUND_SCALE.z,
  );
}

export function getPoliceStationColliders(): AabbCollider[] {
  const ps = INDIAN_POLICE_STATION;
  return buildGlbBuildingColliders(
    BUILDING_GLB_SPECS.police_station,
    ps.centerX,
    ps.centerZ,
    ps.facingYaw,
    POLICE_COMPOUND_SCALE.x,
    POLICE_COMPOUND_SCALE.z,
  );
}

export function getPoliceCellGateCollider(): AabbCollider {
  const ps = INDIAN_POLICE_STATION;
  return localToWorldBox(ps.centerX, ps.centerZ, ps.facingYaw, 2.3, 2.5, -8.5, -7.1, {
    minY: 0,
    maxY: 3.6,
  });
}

export function getHospitalColliders(h: IndianHospitalSpec): AabbCollider[] {
  const hw = h.width * 0.5;
  const hd = h.depth * 0.5;
  const doorHalf = 1.75;
  const box = (x1: number, x2: number, z1: number, z2: number) =>
    localToWorldBox(h.centerX, h.centerZ, h.facingYaw, x1, x2, z1, z2);

  const cols: AabbCollider[] = [
    // Outer perimeter walls leaving 3.5m wide casualty double doorway open
    box(-hw, hw, -hd, -hd + 0.3),
    box(-hw, -hw + 0.3, -hd, hd),
    box(hw - 0.3, hw, -hd, hd),
    box(-hw, -doorHalf, hd - 0.3, hd),
    box(doorHalf, hw, hd - 0.3, hd),
    // Reception triage counter
    box(-6.0, -2.4, 2.6, 3.45),
    // Consultation room partition walls with 1.4m doorway at lz: -2.0..-0.6
    box(-2.2, -1.95, -hd, -2.1),
    box(-2.2, -1.95, -0.5, 0.3),
    box(-hw, -2.2, 0.1, 0.35),
    // Doctor desk inside consultation room
    box(-6.8, -4.4, -4.3, -3.35),
  ];

  // Physical hospital bed colliders
  for (const b of h.beds) {
    cols.push(box(b.localX - 1.05, b.localX + 1.05, b.localZ - 0.55, b.localZ + 0.55));
  }
  return cols;
}

export function isInsideCivicFacility(x: number, z: number): 'police' | string | null {
  const ps = INDIAN_POLICE_STATION;
  const cosP = Math.cos(ps.facingYaw);
  const sinP = Math.sin(ps.facingYaw);
  const dxP = x - ps.centerX;
  const dzP = z - ps.centerZ;
  const psLx = dxP * cosP - dzP * sinP;
  const psLz = dxP * sinP + dzP * cosP;
  const psB = BUILDING_GLB_SPECS.police_station.buildingBounds;
  if (psLx >= psB.minX && psLx <= psB.maxX && psLz >= psB.minZ && psLz <= psB.maxZ) {
    return ps.id;
  }
  for (const h of INDIAN_HOSPITALS) {
    const cosH = Math.cos(h.facingYaw);
    const sinH = Math.sin(h.facingYaw);
    const dxH = x - h.centerX;
    const dzH = z - h.centerZ;
    if (
      Math.abs(dxH * cosH - dzH * sinH) <= h.width * 0.5 &&
      Math.abs(dxH * sinH + dzH * cosH) <= h.depth * 0.5
    ) {
      return h.id;
    }
  }
  return null;
}

export interface PetrolBunkSpec {
  id: string;
  name: string;
  tamilTitle: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  facingYaw: number;
  petrolPrice: number;
  dieselPrice: number;
}

export const INDIAN_PETROL_BUNK: PetrolBunkSpec = {
  id: 'petrol_kovai_fuels',
  name: 'IndianOil · Kovai Fuels Station',
  tamilTitle: 'இந்தியன் ஆயில் · கோவை பெட்ரோல் பங்க் Complex',
  centerX: -197.0,
  centerZ: 31.7,
  width: 34.0,
  depth: 28.0,
  facingYaw: Math.PI,
  petrolPrice: 102.6,
  dieselPrice: 94.2,
};

export function samplePetrolBunkElevation(
  x: number,
  z: number,
  currentGroundY = 0,
): number | null {
  const b = INDIAN_PETROL_BUNK;
  const cosY = Math.cos(b.facingYaw);
  const sinY = Math.sin(b.facingYaw);
  const dx = x - b.centerX;
  const dz = z - b.centerZ;
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;
  return sampleGlbBuildingElevation(
    BUILDING_GLB_SPECS.indianoil_pump,
    lx,
    lz,
    currentGroundY,
    1,
    1,
  );
}

export interface AtmKioskSpec {
  id: string;
  bankName: string;
  label: string;
  x: number;
  z: number;
  yaw: number;
}

export const ATM_KIOSKS: readonly AtmKioskSpec[] = [
  {
    id: 'atm_central_market',
    bankName: 'Kovai Co-op Bank ATM',
    label: 'Town Hall Clock Arch ATM',
    x: -52.4,
    z: 3.6,
    yaw: 0,
  },
  {
    id: 'atm_it_corridor',
    bankName: 'Kovai Co-op Bank ATM',
    label: 'Downtown IT Plaza ATM',
    x: 100.8,
    z: 16.8,
    yaw: Math.PI,
  },
];

export function getPetrolBunkColliders(): AabbCollider[] {
  const b = INDIAN_PETROL_BUNK;
  return buildGlbBuildingColliders(
    BUILDING_GLB_SPECS.indianoil_pump,
    b.centerX,
    b.centerZ,
    b.facingYaw,
    1,
    1,
  );
}

export function getAtmBoothColliders(): AabbCollider[] {
  return ATM_KIOSKS.map((a) => ({
    minX: a.x - 0.65,
    maxX: a.x + 0.65,
    minZ: a.z - 0.65,
    maxZ: a.z + 0.65,
  }));
}
