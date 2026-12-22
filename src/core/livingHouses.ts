import type { AabbCollider } from './playerController';

export type HouseStyleId =
  | 'heritage_terracotta'
  | 'pastel_peach'
  | 'narrow_townhouse'
  | 'corner_villa';

export interface LivingHouseSpec {
  id: string;
  houseNumber: string;
  name: string;
  districtLabel: string;
  style: HouseStyleId;
  x: number;
  z: number;
  width: number; // 8.4m
  depth: number; // 7.4m
  floors: 2;
  residents: readonly string[];
  isPlayerHome?: boolean;
  facadeHex: number;
  trimHex: number;
  accentHex: number;
}

export const HOUSE_FLOOR1_Y = 0.08;
export const HOUSE_FLOOR2_Y = 3.38;
export const HOUSE_STAIR_STEPS = 15;
export const HOUSE_STAIR_START_Z = 2.6;
export const HOUSE_STAIR_END_Z = -2.4;
export const HOUSE_STAIR_MIN_X = 2.35;
export const HOUSE_STAIR_MAX_X = 4.0;

export const LIVING_HOUSES: readonly LivingHouseSpec[] = [
  // --- Central Market North Courtyard Row (Right behind Chai Adda) ---
  {
    id: 'house_cm_n1',
    houseNumber: '#08',
    name: 'Marudham Illam',
    districtLabel: 'Central Market',
    style: 'heritage_terracotta',
    x: -6.5,
    z: -22.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Karthik (Coimbatore)', 'Lakshmi Narayanan', 'Murugan Annan'],
    facadeHex: 0xead8be,
    trimHex: 0x9b482d,
    accentHex: 0x3b6e5c,
  },
  {
    id: 'home_player',
    houseNumber: '#10',
    name: 'Kovai Chai House (Your Home)',
    districtLabel: 'Owner Residence',
    style: 'pastel_peach',
    x: 3.5,
    z: -22.2,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Chai Master (You)'],
    isPlayerHome: true,
    facadeHex: 0xf4dec6,
    trimHex: 0xd49235,
    accentHex: 0x265e52,
  },
  {
    id: 'house_cm_n2',
    houseNumber: '#12',
    name: 'Nilgiri Nivas',
    districtLabel: 'Central Market',
    style: 'corner_villa',
    x: 15.5,
    z: -22.2,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Kavitha Akka', 'Meenakshi Amma', 'Arjun (Tea Master)'],
    facadeHex: 0xe2e6da,
    trimHex: 0x35695b,
    accentHex: 0xc8803c,
  },

  // --- Central Market South Mid-Block (Facing South College Rd) ---
  {
    id: 'house_cm_s1',
    houseNumber: '#21',
    name: 'Town Hall Terrace',
    districtLabel: 'Central Market',
    style: 'narrow_townhouse',
    x: -31.5,
    z: 34.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Meera Sister', 'Senthil (Mill Rd)', 'Suresh (Coimbatore)'],
    facadeHex: 0xe6d6c0,
    trimHex: 0x7c482c,
    accentHex: 0x3f6e86,
  },
  {
    id: 'house_cm_s2',
    houseNumber: '#23',
    name: 'Cauvery Cottage',
    districtLabel: 'Central Market',
    style: 'heritage_terracotta',
    x: -21.5,
    z: 35.0,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Priya (PSG Tech)', 'Nithya (Peelamedu)', 'Ramesh Uncle'],
    facadeHex: 0xeddcc4,
    trimHex: 0xa64e32,
    accentHex: 0x4b775a,
  },
  {
    id: 'house_cm_s3',
    houseNumber: '#25',
    name: 'Noyyal Residency',
    districtLabel: 'Central Market',
    style: 'corner_villa',
    x: -8.5,
    z: 34.8,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Anand Chef', 'Aravind (Town Hall)', 'Deepa (Floor Server)'],
    facadeHex: 0xdce4e6,
    trimHex: 0x3a6478,
    accentHex: 0xc98842,
  },
  {
    id: 'house_cm_s4',
    houseNumber: '#27',
    name: 'Samovar Villa',
    districtLabel: 'Central Market',
    style: 'pastel_peach',
    x: 4.0,
    z: 35.2,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Selvam Master', 'Bala (Gandhipuram)', 'Keerthana'],
    facadeHex: 0xf1d6be,
    trimHex: 0xb6603b,
    accentHex: 0x2f685a,
  },
  {
    id: 'house_cm_s5',
    houseNumber: '#29',
    name: 'Medical Lane House',
    districtLabel: 'Central Market',
    style: 'narrow_townhouse',
    x: 15.8,
    z: 34.8,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Dr. Sundar', 'Divya Krishnan', 'Deepa Madam'],
    facadeHex: 0xe3eae4,
    trimHex: 0x2f755a,
    accentHex: 0xd4963a,
  },

  // --- Saibaba Colony Residential District (Row 1) ---
  {
    id: 'house_res_1',
    houseNumber: '#31',
    name: 'Saibaba Heritage',
    districtLabel: 'Saibaba Colony',
    style: 'heritage_terracotta',
    x: -29.5,
    z: -57.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Prakash (Peelamedu)', 'Mohan (Town Hall)'],
    facadeHex: 0xe8d7bf,
    trimHex: 0x994a2e,
    accentHex: 0x527a58,
  },
  {
    id: 'house_res_2',
    houseNumber: '#33',
    name: 'Jasmine Courtyard',
    districtLabel: 'Saibaba Colony',
    style: 'pastel_peach',
    x: -18.5,
    z: -57.8,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Revathi Sundaram', 'Lakshmi (Cleaner)'],
    facadeHex: 0xf3dcc5,
    trimHex: 0xbc6742,
    accentHex: 0x3b7a68,
  },
  {
    id: 'house_res_3',
    houseNumber: '#35',
    name: 'Palakkad Breeze',
    districtLabel: 'Saibaba Colony',
    style: 'narrow_townhouse',
    x: -7.5,
    z: -57.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Vignesh (Saibaba Colony)', 'Karthik (Cashier)'],
    facadeHex: 0xdfe4dc,
    trimHex: 0x456b5e,
    accentHex: 0xc5883c,
  },
  {
    id: 'house_res_4',
    houseNumber: '#37',
    name: 'Kovil Enclave',
    districtLabel: 'Saibaba Colony',
    style: 'corner_villa',
    x: 4.5,
    z: -57.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Anitha Moorthy', 'Sundar (Delivery Rider)'],
    facadeHex: 0xe6dfd2,
    trimHex: 0x6f5542,
    accentHex: 0x417464,
  },
  {
    id: 'house_res_5',
    houseNumber: '#39',
    name: 'Teakwood Manor',
    districtLabel: 'Saibaba Colony',
    style: 'pastel_peach',
    x: 16.5,
    z: -57.5,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Muthu (Assistant)', 'Rajan (Store Manager)'],
    facadeHex: 0xf0d8c2,
    trimHex: 0x8f4e32,
    accentHex: 0x2f6356,
  },

  // --- Saibaba Colony Residential District (Row 2) ---
  {
    id: 'house_res_6',
    houseNumber: '#41',
    name: 'Parkside North',
    districtLabel: 'Saibaba Colony',
    style: 'corner_villa',
    x: -24.0,
    z: -82.0,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Saravanan (Server)', 'Kalaivani (Tea Master)'],
    facadeHex: 0xe2e6de,
    trimHex: 0x4a7060,
    accentHex: 0xc8883c,
  },
  {
    id: 'house_res_7',
    houseNumber: '#43',
    name: 'Mango Grove',
    districtLabel: 'Saibaba Colony',
    style: 'narrow_townhouse',
    x: -10.5,
    z: -82.0,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Senthil Nathan', 'Vasanthi Amma'],
    facadeHex: 0xe8dac4,
    trimHex: 0x875438,
    accentHex: 0x487668,
  },
  {
    id: 'house_res_8',
    houseNumber: '#45',
    name: 'Sunbeam Villa',
    districtLabel: 'Saibaba Colony',
    style: 'heritage_terracotta',
    x: 1.5,
    z: -82.0,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Gokul Krishnan', 'Nandhini Devi'],
    facadeHex: 0xecdec8,
    trimHex: 0xa45034,
    accentHex: 0x3b6e5e,
  },
  {
    id: 'house_res_9',
    houseNumber: '#47',
    name: 'Western Ghats View',
    districtLabel: 'Saibaba Colony',
    style: 'pastel_peach',
    x: 13.5,
    z: -82.0,
    width: 8.4,
    depth: 7.4,
    floors: 2,
    residents: ['Balaji Subramanian', 'Radha Krishnan'],
    facadeHex: 0xf2dbc4,
    trimHex: 0x9b5a3c,
    accentHex: 0x2f685a,
  },
];

export function getPlayerHomeSpec(): LivingHouseSpec {
  return LIVING_HOUSES.find((h) => h.isPlayerHome) ?? LIVING_HOUSES[1];
}

/**
 * Resolves the assigned LivingHouseSpec for any named NPC (customer, employee, shop owner, or citizen).
 */
export function getAssignedHouseForNpc(npcName: string): LivingHouseSpec {
  const exact = LIVING_HOUSES.find((h) => h.residents.includes(npcName));
  if (exact) return exact;
  const npcHouses = LIVING_HOUSES.filter((h) => !h.isPlayerHome);
  let hash = 0;
  for (let i = 0; i < npcName.length; i++) {
    hash = (hash * 31 + npcName.charCodeAt(i)) >>> 0;
  }
  return npcHouses[hash % npcHouses.length];
}

/**
 * Returns the exact floor, veranda step, 2nd-floor staircase tread, or 2nd-floor/balcony height
 * when (x, z) lies inside or on the porch of any LivingHouse. Returns null if outside all houses.
 */
export function sampleLivingHouseElevation(
  x: number,
  z: number,
  currentGroundY = 0,
): number | null {
  for (let i = 0; i < LIVING_HOUSES.length; i++) {
    const h = LIVING_HOUSES[i];
    const lx = x - h.x;
    const lz = z - h.z;
    const hw = h.width * 0.5;
    const hd = h.depth * 0.5;

    // Quick bounding check (includes porch/balcony/steps out to +5.6m in Z)
    if (lx < -hw - 0.35 || lx > hw + 0.35 || lz < -hd - 0.25 || lz > hd + 1.95) {
      continue;
    }

    // 1. Front Granite Steps (z = 4.9..5.55) ramping smoothly up to porch/floor1 (0.08m)
    if (lx >= -3.8 && lx <= 3.8 && lz > 4.9 && lz <= 5.55) {
      const t = Math.max(0, Math.min(1, (5.55 - lz) / 0.65));
      return -0.04 + t * (HOUSE_FLOOR1_Y + 0.04);
    }

    // 2. Front Veranda Porch (z = 3.7..4.9) — on 2nd floor if player is upstairs on the balcony!
    if (lx >= -3.95 && lx <= 3.95 && lz > hd && lz <= 4.9) {
      if (currentGroundY >= 1.55 && lx <= 2.35) {
        return HOUSE_FLOOR2_Y;
      }
      return HOUSE_FLOOR1_Y;
    }

    // 3. Inside House Footprint (lx in [-4.2..4.2], lz in [-3.7..3.7])
    if (lx >= -hw && lx <= hw && lz >= -hd && lz <= hd) {
      // Dedicated 2nd-Floor Staircase Zone (east gallery x in [2.35..4.05], z in [-2.4..2.6])
      if (
        lx >= HOUSE_STAIR_MIN_X - 0.05 &&
        lx <= HOUSE_STAIR_MAX_X + 0.1 &&
        lz >= HOUSE_STAIR_END_Z &&
        lz <= HOUSE_STAIR_START_Z
      ) {
        const t = Math.max(
          0,
          Math.min(1, (HOUSE_STAIR_START_Z - lz) / (HOUSE_STAIR_START_Z - HOUSE_STAIR_END_Z)),
        );
        const stepIdx = Math.min(
          HOUSE_STAIR_STEPS,
          Math.round(t * HOUSE_STAIR_STEPS * 2) / 2,
        );
        return HOUSE_FLOOR1_Y + (stepIdx / HOUSE_STAIR_STEPS) * (HOUSE_FLOOR2_Y - HOUSE_FLOOR1_Y);
      }

      // Rear 2nd-floor landing at top of stairs (z < -2.4, x >= 2.35)
      if (lx >= HOUSE_STAIR_MIN_X - 0.15 && lz < HOUSE_STAIR_END_Z + 0.05 && currentGroundY >= 1.55) {
        return HOUSE_FLOOR2_Y;
      }

      // 2nd Floor rooms (x <= 2.35, when upstairs)
      if (currentGroundY >= 1.55 && lx <= HOUSE_STAIR_MIN_X + 0.1) {
        return HOUSE_FLOOR2_Y;
      }

      return HOUSE_FLOOR1_Y;
    }
  }
  return null;
}

/**
 * Generates elevation-aware static colliders for a LivingHouse (exterior shell, 1st-floor
 * furniture & stair divider, and 2nd-floor stairwell guardrails, balcony & bedroom furniture).
 * Hinged door colliders are managed separately so opening a door opens passage.
 */
export function buildLivingHouseColliders(h: LivingHouseSpec): AabbCollider[] {
  const cx = h.x;
  const cz = h.z;
  const hw = h.width * 0.5; // 4.2
  const hd = h.depth * 0.5; // 3.7
  const doorHalf = 0.65;

  const cols: AabbCollider[] = [
    // Exterior Perimeter Walls (both floors: 0..7.0m)
    { minX: cx - hw - 0.12, maxX: cx - hw + 0.24, minZ: cz - hd, maxZ: cz + hd, minY: 0, maxY: 7.0 },
    { minX: cx + hw - 0.24, maxX: cx + hw + 0.12, minZ: cz - hd, maxZ: cz + hd, minY: 0, maxY: 7.0 },
    { minX: cx - hw, maxX: cx + hw, minZ: cz - hd - 0.12, maxZ: cz - hd + 0.24, minY: 0, maxY: 7.0 },
    // Front wall left & right of main entrance door (-0.65..+0.65) on 1st floor
    { minX: cx - hw, maxX: cx - doorHalf, minZ: cz + hd - 0.24, maxZ: cz + hd + 0.12, minY: 0, maxY: 2.0 },
    { minX: cx + doorHalf, maxX: cx + hw, minZ: cz + hd - 0.24, maxZ: cz + hd + 0.12, minY: 0, maxY: 2.0 },
    // Front wall on 2nd floor leaving balcony doorway (-1.65..-0.35) open
    { minX: cx - hw, maxX: cx - 1.65, minZ: cz + hd - 0.24, maxZ: cz + hd + 0.12, minY: 1.55, maxY: 7.0 },
    { minX: cx - 0.35, maxX: cx + hw, minZ: cz + hd - 0.24, maxZ: cz + hd + 0.12, minY: 1.55, maxY: 7.0 },

    // Ground Floor (minY: 0, maxY: 1.5) — Stair divider wall + living & kitchen furniture
    { minX: cx + 2.18, maxX: cx + 2.38, minZ: cz - hd + 0.24, maxZ: cz + 2.45, minY: 0, maxY: 1.5 },
    // Living room sofa (west wall) & coffee table
    { minX: cx - 3.9, maxX: cx - 2.95, minZ: cz + 0.65, maxZ: cz + 2.65, minY: 0, maxY: 1.5 },
    { minX: cx - 2.0, maxX: cx - 0.9, minZ: cz + 1.15, maxZ: cz + 2.15, minY: 0, maxY: 1.5 },
    // Kitchen counter (back wall) & dining table
    { minX: cx - 3.9, maxX: cx + 1.8, minZ: cz - 3.5, maxZ: cz - 2.72, minY: 0, maxY: 1.5 },
    { minX: cx - 1.45, maxX: cx + 0.35, minZ: cz - 2.15, maxZ: cz - 1.05, minY: 0, maxY: 1.5 },

    // 2nd Floor (minY: 1.55, maxY: 7.0) — Stairwell guardrails (wide 1.35m top landing opening!), bedroom partition, bed, wardrobe & balcony rail
    { minX: cx + 2.2, maxX: cx + 2.38, minZ: cz - 2.15, maxZ: cz + 2.7, minY: 1.55, maxY: 7.0 },
    { minX: cx + 2.3, maxX: cx + 4.1, minZ: cz + 2.55, maxZ: cz + 3.6, minY: 1.55, maxY: 7.0 },
    // Bedroom partition wall at z = +0.9 with doorway (-0.55..+0.55)
    { minX: cx - hw, maxX: cx - 0.55, minZ: cz + 0.8, maxZ: cz + 1.02, minY: 1.55, maxY: 7.0 },
    { minX: cx + 0.55, maxX: cx + 2.3, minZ: cz + 0.8, maxZ: cz + 1.02, minY: 1.55, maxY: 7.0 },
    // Master Double Bed (x: -3.55..-1.35, z: -3.35..-1.45) & Wardrobe tucked clear of stair exit (x: -0.55..+0.45)
    { minX: cx - 3.55, maxX: cx - 1.35, minZ: cz - 3.35, maxZ: cz - 1.45, minY: 1.55, maxY: 7.0 },
    { minX: cx - 0.55, maxX: cx + 0.45, minZ: cz - 3.46, maxZ: cz - 2.74, minY: 1.55, maxY: 7.0 },
    // 2nd Floor Balcony Perimeter Railing (z = +4.6..4.85, sides x = -4.05, +2.35)
    { minX: cx - 4.05, maxX: cx + 2.35, minZ: cz + 4.58, maxZ: cz + 4.88, minY: 1.55, maxY: 7.0 },
    { minX: cx - 4.08, maxX: cx - 3.85, minZ: cz + hd, maxZ: cz + 4.8, minY: 1.55, maxY: 7.0 },
    { minX: cx + 2.18, maxX: cx + 2.42, minZ: cz + hd, maxZ: cz + 4.8, minY: 1.55, maxY: 7.0 },
  ];

  return cols;
}
