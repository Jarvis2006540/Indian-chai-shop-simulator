import {
  BUILDING_GLB_SPECS,
  type BuildingGlbKey,
  type GlbBuildingSpec,
} from './buildingGlbSpecs';
import type { AabbCollider } from './playerController';

export const CAMPUS_FLOOR_HEIGHT = 3.6;
export const CAMPUS_BASE_FLOOR_Y = 0.08;

export function getCampusFloorY(
  floorIndexZeroBased: number,
  lm?: LandmarkFootprintLike,
): number {
  if (lm?.glbKey) {
    const floorYs = BUILDING_GLB_SPECS[lm.glbKey].floorYs;
    const idx = Math.max(0, Math.min(floorYs.length - 1, floorIndexZeroBased));
    return floorYs[idx];
  }
  return Math.round((CAMPUS_BASE_FLOOR_Y + floorIndexZeroBased * CAMPUS_FLOOR_HEIGHT) * 100) / 100;
}

export interface DegreeCourseRoomSpec {
  code: string;
  level: 'UG' | 'PG';
  title: string;
  roomLabel: string;
  floor: 3;
}

export const COLLEGE_DEGREE_COURSES: readonly DegreeCourseRoomSpec[] = [
  // 5 UG Degree Courses
  { code: 'B.COM', level: 'UG', title: 'Bachelor of Commerce', roomLabel: 'ROOM 301 · B.COM (UG)', floor: 3 },
  { code: 'B.COM.CA', level: 'UG', title: 'B.Com Computer Applications', roomLabel: 'ROOM 302 · B.COM.CA (UG)', floor: 3 },
  { code: 'B.SC.CS', level: 'UG', title: 'B.Sc Computer Science', roomLabel: 'ROOM 303 · B.SC.CS (UG)', floor: 3 },
  { code: 'BCA', level: 'UG', title: 'Bachelor of Computer Applications', roomLabel: 'ROOM 304 · BCA (UG)', floor: 3 },
  { code: 'BBA', level: 'UG', title: 'Bachelor of Business Administration', roomLabel: 'ROOM 305 · BBA (UG)', floor: 3 },
  // 5 PG Degree Courses
  { code: 'MCA', level: 'PG', title: 'Master of Computer Applications', roomLabel: 'ROOM 306 · MCA (PG)', floor: 3 },
  { code: 'M.COM', level: 'PG', title: 'Master of Commerce', roomLabel: 'ROOM 307 · M.COM (PG)', floor: 3 },
  { code: 'MBA', level: 'PG', title: 'Master of Business Administration (Smart Room)', roomLabel: 'ROOM 308 · MBA SMART (PG)', floor: 3 },
  { code: 'M.SC.CS', level: 'PG', title: 'M.Sc Computer Science', roomLabel: 'ROOM 309 · M.SC.CS (PG)', floor: 3 },
  { code: 'M.SC.IT', level: 'PG', title: 'M.Sc Information Technology', roomLabel: 'ROOM 310 · M.SC.IT (PG)', floor: 3 },
];

export interface FloorDirectoryEntry {
  floorNumber: number; // 1-indexed
  code: string;
  title: string;
  rooms: readonly string[];
}

export const COLLEGE_FLOOR_DIRECTORY: readonly FloorDirectoryEntry[] = [
  {
    floorNumber: 1,
    code: 'F1',
    title: 'Administration, Reception & Student Services',
    rooms: [
      'Reception & Enquiry Desk (Crest, Trophies & Digital Schedule)',
      'Principal, Vice Principal, Registrar, Accounts & Admissions',
      'Exam Cell & Records Room (Locked Transcripts Vault)',
      'First-Aid / Medical Room · Canteen, Stationery & Xerox Shop · Restrooms',
    ],
  },
  {
    floorNumber: 2,
    code: 'F2',
    title: 'Computer Labs, IT Infrastructure & Workshops',
    rooms: [
      'LAB 201 & LAB 202 (Dual Desktop Rows, Projectors, AC & Cable Channels)',
      'Networking & Server Room (Glass-Front Firewalls, Switches & UPS)',
      'Hardware / Electronics / Maker Lab (Soldering & Microcontrollers)',
      'Placement & Career Cell + Lab Assistant / Technician Room',
    ],
  },
  {
    floorNumber: 3,
    code: 'F3',
    title: '10 UG/PG Degree Classrooms & Department Hubs',
    rooms: [
      '5 UG Rooms: B.COM (301), B.COM.CA (302), B.SC.CS (303), BCA (304), BBA (305)',
      '5 PG Rooms: MCA (306), M.COM (307), MBA Smart Digital (308), M.SC.CS (309), M.SC.IT (310)',
      'Dept Staff Room & HoD Cabins (CS / Commerce) + Student Activity & NSS Club Room',
    ],
  },
  {
    floorNumber: 4,
    code: 'F4',
    title: 'Central Library, Seminar Hall & Quiet Study',
    rooms: [
      'Central Library & Digital OPAC Reading Zone',
      'Seminar Hall / Mini Auditorium (Stage, Podium, PA & Tiered Seating)',
      'Conference / Academic Board Room',
      'Shaded Rooftop Breakout Terrace Balcony',
    ],
  },
];

export const IT_OFFICE_FLOOR_DIRECTORY: readonly FloorDirectoryEntry[] = [
  {
    floorNumber: 1,
    code: 'F1',
    title: 'Reception, Community & Operations (NDA Security)',
    rooms: [
      'Reception & Waiting Lounge (Trailer Wall & Awards Showcase)',
      'Client & Publisher Meeting Suites (Soundproof VC Rooms)',
      'HR, Finance, Legal (IP/Contracts) & Onboarding / Interview Pods',
      'Ground Pantry, Café & Break Dining Zone',
    ],
  },
  {
    floorNumber: 2,
    code: 'F2',
    title: 'Engineering, IT Infrastructure & QA (Core Build Floor)',
    rooms: [
      'Game Engineering & Backend Dev Bays (Dual/Triple Monitors & UPS)',
      'QA & Testing Lab (PC Tiers, Consoles, Mobile Racks & VR Area)',
      'Server & Network Room NOC (Build Servers, NAS & Precision AC)',
      'IT Helpdesk & Hardware Store + Daily Sprint Huddle Boards',
    ],
  },
  {
    floorNumber: 3,
    code: 'F3',
    title: 'Art, Animation, Design & Audio Production',
    rooms: [
      '2D/3D Art, VFX & UI/UX Bay (Blackout Blinds & Pen Displays)',
      'Game Design & Narrative Corner (Level Flowcharts & Storyboards)',
      'Daily Dailies Review Screening Mini-Theatre (4K Projector)',
      'Soundproof Audio / Foley Booth + Motion Capture Green-Screen Corner',
    ],
  },
  {
    floorNumber: 4,
    code: 'F4',
    title: 'Leadership, Production & Recreation',
    rooms: [
      'Leadership Cabins (Studio Head, Game Directors, Exec Producer, LiveOps)',
      'All-Hands / Town Hall Space with Large LED Wall',
      'Playtest / Focus Group Observation Room (One-Way Mirror)',
      'Recreation Zone (Console Lounge, Table Tennis, Foosball & Nap Pods)',
    ],
  },
  {
    floorNumber: 5,
    code: 'F5',
    title: 'Marketing, LiveOps, Rooftop & Expansion',
    rooms: [
      'Marketing, Community & Esports RGB Streaming Creator Studio',
      'Data Analytics, Telemetry & Monetization Cluster',
      'Flex / Future Expansion Wired Contractor Bays',
      'Cafeteria & Open-Air Rooftop Terrace Lounge',
    ],
  },
];

export interface LandmarkScheduleStatus {
  isOpen: boolean;
  label: string;
  windowText: string;
}

/**
 * Returns live operational schedule status for Colleges (9:00 AM - 4:00 PM),
 * IT Offices (9:00 AM - 6:00 PM), and Malls (10:00 AM - 10:00 PM).
 */
export function getLandmarkScheduleStatus(
  kind: 'college' | 'it_office' | 'shopping_mall' | 'bank' | 'showroom',
  minuteOfDay: number,
): LandmarkScheduleStatus {
  const m = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  if (kind === 'college') {
    const isOpen = m >= 9 * 60 && m < 16 * 60;
    return {
      isOpen,
      label: isOpen ? 'Classes in Session (9 AM – 4 PM)' : 'After Hours · Campus Security',
      windowText: '09:00 AM – 04:00 PM',
    };
  }
  if (kind === 'it_office') {
    const isOpen = m >= 9 * 60 && m < 18 * 60;
    return {
      isOpen,
      label: isOpen ? 'Office Active · IN 9 AM – OUT 6 PM' : 'After Hours · Night NOC Duty',
      windowText: 'IN 09:00 AM – OUT 06:00 PM',
    };
  }
  if (kind === 'bank') {
    const isOpen = m >= 9 * 60 + 30 && m < 16 * 60 + 30;
    return {
      isOpen,
      label: isOpen ? 'Branch Open · 24x7 ATM & Tellers' : 'Branch Closed · 24x7 ATM Open',
      windowText: '09:30 AM – 04:30 PM (24x7 ATM)',
    };
  }
  if (kind === 'showroom') {
    const isOpen = m >= 9 * 60 + 30 && m < 20 * 60 + 30;
    return {
      isOpen,
      label: isOpen ? 'Showroom & Service Bay Open' : 'Showroom Closed',
      windowText: '09:30 AM – 08:30 PM',
    };
  }
  const isOpen = m >= 10 * 60 && m < 22 * 60;
  return {
    isOpen,
    label: isOpen ? 'Mall Open (10 AM – 10 PM)' : 'Mall Closed',
    windowText: '10:00 AM – 10:00 PM',
  };
}

/**
 * Shared stairwell geometry inside every multi-floor College & IT Office landmark:
 * - Flight A (lx: +0.5 .. +1.9): F1<->F2 (0->1) & F3<->F4 (2->3), rising as lz goes +1.9 -> -1.9
 * - Flight B (lx: +2.1 .. +3.5): F2<->F3 (1->2) & F4<->F5 (3->4), rising as lz goes -1.9 -> +1.9
 * - Lift Lobby (lx: -2.0 .. -0.3, lz: -1.8 .. -0.2)
 */
export const STAIR_A_MIN_X = 0.5;
export const STAIR_A_MAX_X = 1.9;
export const STAIR_B_MIN_X = 2.1;
export const STAIR_B_MAX_X = 3.5;
export const STAIR_MIN_Z = -1.9;
export const STAIR_MAX_Z = 1.9;
export const LIFT_LOCAL_POS = { x: -1.15, z: -1.0 };

export type LandmarkKindLike = 'college' | 'it_office' | 'shopping_mall' | 'bank' | 'showroom';

export interface LandmarkFootprintLike {
  id: string;
  kind: LandmarkKindLike;
  glbKey?: Exclude<BuildingGlbKey, 'police_station' | 'indianoil_pump'>;
  compoundScale?: { x: number; z: number };
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  facingYaw: number;
}

export function getLandmarkLiftPos(lm: LandmarkFootprintLike): { x: number; z: number } {
  if (lm.glbKey) {
    return BUILDING_GLB_SPECS[lm.glbKey].liftPos;
  }
  return LIFT_LOCAL_POS;
}

export function worldToLandmarkLocal(
  lm: LandmarkFootprintLike,
  wx: number,
  wz: number,
): { lx: number; lz: number } {
  const cosY = Math.cos(lm.facingYaw);
  const sinY = Math.sin(lm.facingYaw);
  const dx = wx - lm.centerX;
  const dz = wz - lm.centerZ;
  return {
    lx: dx * cosY - dz * sinY,
    lz: dx * sinY + dz * cosY,
  };
}

/**
 * Shared local-coordinate elevation sampler for all 1:1 walkable multi-floor GLB buildings
 * (Colleges, IT Offices, and Police Station): entrance steps/ramps, courtyard paving,
 * switchback U-turn staircases, and multi-floor slabs.
 */
export function sampleGlbBuildingElevation(
  spec: GlbBuildingSpec,
  lx: number,
  lz: number,
  currentGroundY: number,
  compoundScaleX = 1,
  compoundScaleZ = 1,
): number | null {
  const b = spec.buildingBounds;
  const steps = spec.entranceSteps;

  // 1. TechPark accessible wheelchair ramp (front-left portico)
  if (
    spec.key === 'techpark' &&
    lx >= -5.0 &&
    lx <= -3.4 &&
    lz >= 9.8 &&
    lz <= 13.0
  ) {
    const t = Math.max(0, Math.min(1, (13.0 - lz) / 3.2));
    return Math.round(t * steps.topY * 100) / 100;
  }

  // 1b. IndianOil Fuel Pump Island curbs
  if (
    spec.key === 'indianoil_pump' &&
    ((lx >= -5.65 && lx <= -3.55) || (lx >= 3.55 && lx <= 5.65)) &&
    lz >= 1.08 &&
    lz <= 8.32
  ) {
    return 0.16;
  }

  // 2. Front portico platform & smooth entrance ramp descending from F1 slab height to courtyard (0.0m)
  if (
    lx >= steps.minX &&
    lx <= steps.maxX &&
    lz > b.maxZ &&
    lz <= steps.bottomZ + 0.1
  ) {
    if (lz <= steps.topZ) {
      return steps.topY;
    }
    const span = Math.max(0.1, steps.bottomZ - steps.topZ);
    const t = Math.max(0, Math.min(1, (steps.bottomZ - lz) / span));
    return steps.bottomY + t * (steps.topY - steps.bottomY);
  }

  // 3. Inside main building footprint
  if (lx >= b.minX && lx <= b.maxX && lz >= b.minZ && lz <= b.maxZ) {
    const floorYs = spec.floorYs;
    const maxFloors = floorYs.length;
    const floorH = spec.floorHeight;
    const st = spec.stairs;

    if (
      lz >= st.landingBackZ - 0.08 &&
      lz <= st.frontZ + 0.16 &&
      lx >= st.westMinX - 0.08 &&
      lx <= st.eastMaxX + 0.08 &&
      maxFloors >= 2
    ) {
      const dividerMid = (st.dividerMinX + st.dividerMaxX) * 0.5;
      const spanZ = Math.max(0.1, st.frontZ - st.landingFrontZ);

      // Mid-landing (between landingBackZ and landingFrontZ)
      if (lz <= st.landingFrontZ) {
        const band =
          lx <= dividerMid
            ? Math.max(0, Math.min(maxFloors - 2, Math.floor((currentGroundY - floorYs[0] + 0.12) / floorH)))
            : Math.max(0, Math.min(maxFloors - 2, Math.floor((currentGroundY - floorYs[0] - 0.05) / floorH)));
        const landingY = Math.round((floorYs[band] + floorH * 0.5) * 1000) / 1000;
        if (Math.abs(landingY - currentGroundY) <= floorH * 0.55 + 0.45) {
          return landingY;
        }
      }

      // West flight: ascends smoothly from floorYs[band] (at frontZ) to mid-landing (at landingFrontZ)
      if (lx <= dividerMid) {
        const band = Math.max(
          0,
          Math.min(maxFloors - 2, Math.floor((currentGroundY - floorYs[0] + 0.45) / floorH)),
        );
        const t = Math.max(0, Math.min(1, (st.frontZ - lz) / spanZ));
        const rampY = Math.round((floorYs[band] + t * floorH * 0.5) * 1000) / 1000;
        if (Math.abs(rampY - currentGroundY) <= floorH * 0.62) {
          return rampY;
        }
      } else {
        // East flight: ascends smoothly from mid-landing (at landingFrontZ) to floorYs[band+1] (at frontZ)
        const band = Math.max(
          0,
          Math.min(maxFloors - 2, Math.floor((currentGroundY - floorYs[0] - 0.15) / floorH)),
        );
        const t = Math.max(0, Math.min(1, (lz - st.landingFrontZ) / spanZ));
        const rampY = Math.round((floorYs[band] + (0.5 + t * 0.5) * floorH) * 1000) / 1000;
        if (Math.abs(rampY - currentGroundY) <= floorH * 0.62) {
          return rampY;
        }
      }
    }

    // Nearest active floor slab matching player's vertical level
    if (
      spec.key === 'maruti_showroom' &&
      currentGroundY >= floorYs[1] - 0.5 &&
      lx > -11.35 &&
      lx < 6.35 &&
      lz > -0.55 &&
      lz < 2.75
    ) {
      // Open double-height showroom atrium cutout above Floor 1 display hall
      return floorYs[0];
    }
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < maxFloors; i++) {
      const diff = Math.abs(currentGroundY - floorYs[i]);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return floorYs[bestIdx];
  }

  // 4. Exterior courtyard paving / open forecourt apron inside lot bounds
  const cHx = spec.compoundBounds.maxX * compoundScaleX;
  const cHz = spec.compoundBounds.maxZ * compoundScaleZ;
  if (Math.abs(lx) <= cHx && Math.abs(lz) <= cHz) {
    return spec.openForecourt ? 0.04 : 0.0;
  }

  return null;
}

/**
 * Shared local-to-world AABB collider generator for 1:1 walkable GLB buildings:
 * exterior walls (with F1 doorway open), stairwell dividers/guardrails, extracted interior wall
 * piers, major interior furniture, and trimmed compound perimeter walls (with front gate open).
 */
export function buildGlbBuildingColliders(
  spec: GlbBuildingSpec,
  centerX: number,
  centerZ: number,
  facingYaw: number,
  compoundScaleX = 1,
  compoundScaleZ = 1,
): AabbCollider[] {
  const cosY = Math.cos(facingYaw);
  const sinY = Math.sin(facingYaw);
  const toWorldBox = (
    lx1: number,
    lx2: number,
    lz1: number,
    lz2: number,
    minY = 0,
    maxY = 30,
  ): AabbCollider => {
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
    return { minX: wx - rw, maxX: wx + rw, minZ: wz - rd, maxZ: wz + rd, minY, maxY };
  };

  const b = spec.buildingBounds;
  const wallT = 0.28;
  const totalH = spec.floorYs[spec.floorYs.length - 1] + spec.floorHeight + 1.0;
  const f1Top = spec.floorYs.length > 1 ? spec.floorYs[1] - 0.1 : totalH;
  const cols: AabbCollider[] = [
    // Continuous exterior shell (back, left, right, front leaving F1 doorway(s) open)
    toWorldBox(b.minX, b.maxX, b.minZ, b.minZ + wallT, 0, totalH),
    toWorldBox(b.minX, b.minX + wallT, b.minZ, b.maxZ, 0, totalH),
    toWorldBox(b.maxX - wallT, b.maxX, b.minZ, b.maxZ, 0, totalH),
  ];

  // Front wall piers leaving 1 or multiple front doorways open on Floor 1
  if (spec.frontDoors && spec.frontDoors.length > 0) {
    const doors = [...spec.frontDoors].sort((a, bDoor) => a.minX - bDoor.minX);
    let cursor = b.minX;
    for (const d of doors) {
      if (d.minX - cursor > 0.08) {
        cols.push(toWorldBox(cursor, d.minX, b.maxZ - wallT, b.maxZ, 0, f1Top));
      }
      cursor = Math.max(cursor, d.maxX);
    }
    if (b.maxX - cursor > 0.08) {
      cols.push(toWorldBox(cursor, b.maxX, b.maxZ - wallT, b.maxZ, 0, f1Top));
    }
  } else {
    cols.push(
      toWorldBox(b.minX, -spec.frontDoor.halfX, b.maxZ - wallT, b.maxZ, 0, f1Top),
      toWorldBox(spec.frontDoor.halfX, b.maxX, b.maxZ - wallT, b.maxZ, 0, f1Top),
    );
  }
  cols.push(toWorldBox(b.minX, b.maxX, b.maxZ - wallT, b.maxZ, f1Top, totalH));

  // Stairwell center divider, under-stair soffit blockers & upper-floor opening guardrails
  const st = spec.stairs;
  if (spec.floorYs.length >= 2 && st.westMinX > -900) {
    const laneW = Math.min(st.westMaxX - st.westMinX, st.eastMaxX - st.eastMinX);
    const railInset = laneW < 1.35 ? 0.06 : 0;
    for (let f = 0; f < spec.floorYs.length; f++) {
      const fy = spec.floorYs[f];
      if (f < spec.floorYs.length - 1) {
        cols.push(
          toWorldBox(
            st.dividerMinX + railInset,
            st.dividerMaxX - railInset,
            st.landingFrontZ,
            st.frontZ - 0.14,
            fy + 0.1,
            fy + spec.floorHeight - 0.3,
          ),
          // Prevent walking into low under-stair soffit cavity from floor f
          toWorldBox(st.westMinX, st.eastMaxX, st.landingBackZ, st.landingFrontZ + 1.15, fy, fy + 1.35),
          toWorldBox(st.eastMinX + railInset, st.eastMaxX, st.landingFrontZ + 0.9, st.frontZ - 0.45, fy, fy + 1.35),
        );
      }
      if (f > 0) {
        cols.push(
          toWorldBox(st.westMinX - 0.18 - railInset, st.westMinX - railInset, st.landingBackZ, st.frontZ, fy, fy + 1.4),
          toWorldBox(st.eastMaxX + railInset, st.eastMaxX + 0.18 + railInset, st.landingBackZ, st.frontZ, fy, fy + 1.4),
          toWorldBox(st.westMinX - 0.18, st.eastMaxX + 0.18, st.landingBackZ - 0.18, st.landingBackZ, fy, fy + 1.4),
        );
      }
      if (f === spec.floorYs.length - 1) {
        // Guardrail on top floor preventing falling down the open West stairwell drop
        cols.push(
          toWorldBox(st.westMinX, st.dividerMaxX, st.frontZ - 0.16, st.frontZ + 0.04, fy, fy + 1.4),
        );
      }
    }
  }

  // Exact interior wall piers from GLB
  for (const p of spec.interiorPiers) {
    cols.push(toWorldBox(p.minX, p.maxX, p.minZ, p.maxZ, p.minY, p.maxY));
  }

  // Major solid furniture items from GLB
  for (const fb of spec.furnitureBoxes) {
    cols.push(toWorldBox(fb.minX, fb.maxX, fb.minZ, fb.maxZ, fb.minY, fb.maxY));
  }

  // Trimmed compound perimeter walls (skipped on open drive-in forecourts like IndianOil Pump)
  if (!spec.openForecourt) {
    const cHx = spec.compoundBounds.maxX * compoundScaleX;
    const cHz = spec.compoundBounds.maxZ * compoundScaleZ;
    const gHx = spec.compoundBounds.gateHalfX * compoundScaleX;
    const wh = spec.compoundBounds.wallHeight;
    cols.push(
      toWorldBox(-cHx, cHx, -cHz, -cHz + 0.32, 0, wh),
      toWorldBox(-cHx, -cHx + 0.32, -cHz, cHz, 0, wh),
      toWorldBox(cHx - 0.32, cHx, -cHz, cHz, 0, wh),
      toWorldBox(-cHx, -gHx, cHz - 0.32, cHz, 0, wh),
      toWorldBox(gHx, cHx, cHz - 0.32, cHz, 0, wh),
    );
  }

  return cols;
}

/**
 * Multi-floor elevation sampler for 4-Floor Colleges, 5-Floor IT Offices, wheelchair ramps,
 * central switchback staircases (Flights A & B), and rooftop terraces.
 */
export function sampleLandmarkElevation(
  lm: LandmarkFootprintLike,
  x: number,
  z: number,
  currentGroundY: number,
): number | null {
  const { lx, lz } = worldToLandmarkLocal(lm, x, z);

  if (lm.glbKey) {
    return sampleGlbBuildingElevation(
      BUILDING_GLB_SPECS[lm.glbKey],
      lx,
      lz,
      currentGroundY,
      lm.compoundScale?.x ?? 1,
      lm.compoundScale?.z ?? 1,
    );
  }

  const hw = lm.width * 0.5;
  const hd = lm.depth * 0.5;

  // Exterior accessible wheelchair entrance ramp on Colleges (front-left apron)
  if (
    lm.kind === 'college' &&
    lx >= -5.6 &&
    lx <= -2.6 &&
    lz > hd &&
    lz <= hd + 1.5
  ) {
    const t = Math.max(0, Math.min(1, (hd + 1.5 - lz) / 1.5));
    return -0.02 + t * (CAMPUS_BASE_FLOOR_Y + 0.02);
  }

  if (Math.abs(lx) > hw || Math.abs(lz) > hd) {
    return null;
  }

  if (lm.kind === 'shopping_mall') {
    return CAMPUS_BASE_FLOOR_Y;
  }

  const maxFloors = lm.floors;
  const stepH = lm.floorHeight;

  // 1. Flight A (lx: 0.5..1.9): F1<->F2 (0->1) & F3<->F4 (2->3), climbing as lz moves +1.9 -> -1.9
  if (lx >= STAIR_A_MIN_X - 0.05 && lx <= STAIR_A_MAX_X + 0.05 && lz >= STAIR_MIN_Z - 0.05 && lz <= STAIR_MAX_Z + 0.05) {
    const t = Math.max(0, Math.min(1, (STAIR_MAX_Z - lz) / (STAIR_MAX_Z - STAIR_MIN_Z)));
    const stepped = Math.round(t * 28) / 28;
    const bandBaseFloor = currentGroundY >= CAMPUS_BASE_FLOOR_Y + 1.5 * stepH && maxFloors >= 4 ? 2 : 0;
    if (bandBaseFloor + 1 < maxFloors) {
      return getCampusFloorY(bandBaseFloor) + stepped * stepH;
    }
  }

  // 2. Flight B (lx: 2.1..3.5): F2<->F3 (1->2) & F4<->F5 (3->4), climbing as lz moves -1.9 -> +1.9
  if (lx >= STAIR_B_MIN_X - 0.05 && lx <= STAIR_B_MAX_X + 0.05 && lz >= STAIR_MIN_Z - 0.05 && lz <= STAIR_MAX_Z + 0.05) {
    const t = Math.max(0, Math.min(1, (lz - STAIR_MIN_Z) / (STAIR_MAX_Z - STAIR_MIN_Z)));
    const stepped = Math.round(t * 28) / 28;
    const inBand3 = maxFloors >= 5 && currentGroundY >= CAMPUS_BASE_FLOOR_Y + 2.5 * stepH;
    const inBand1 = maxFloors >= 3 && currentGroundY >= CAMPUS_BASE_FLOOR_Y + 0.5 * stepH && !inBand3;
    if (inBand3) {
      return getCampusFloorY(3) + stepped * stepH;
    }
    if (inBand1) {
      return getCampusFloorY(1) + stepped * stepH;
    }
  }

  // 3. Nearest active floor slab matching player's vertical level
  const approxFloor = Math.round((currentGroundY - CAMPUS_BASE_FLOOR_Y) / stepH);
  const clampedFloor = Math.max(0, Math.min(maxFloors - 1, approxFloor));
  return getCampusFloorY(clampedFloor);
}

/**
 * Generates height-filtered (`minY`..`maxY`) colliders for every floor of Colleges & IT Offices,
 * leaving doorways, central/cross corridors, elevator lobbies, staircases, and open roof terraces walkable.
 */
export function buildMultiFloorLandmarkColliders(lm: LandmarkFootprintLike): AabbCollider[] {
  if (lm.glbKey) {
    return buildGlbBuildingColliders(
      BUILDING_GLB_SPECS[lm.glbKey],
      lm.centerX,
      lm.centerZ,
      lm.facingYaw,
      lm.compoundScale?.x ?? 1,
      lm.compoundScale?.z ?? 1,
    );
  }
  const hw = lm.width * 0.5;
  const hd = lm.depth * 0.5;
  const doorHalf = 1.6;
  const wallT = 0.28;
  const cosY = Math.cos(lm.facingYaw);
  const sinY = Math.sin(lm.facingYaw);
  const floorH = lm.floorHeight;

  const toWorldBox = (
    lx1: number,
    lx2: number,
    lz1: number,
    lz2: number,
    minY = 0,
    maxY = 30,
  ): AabbCollider => {
    const cx = (lx1 + lx2) * 0.5;
    const cz = (lz1 + lz2) * 0.5;
    const wx = lm.centerX + cx * cosY + cz * sinY;
    const wz = lm.centerZ - cx * sinY + cz * cosY;
    const wHalf = Math.abs(lx2 - lx1) * 0.5;
    const dHalf = Math.abs(lz2 - lz1) * 0.5;
    const rCos = Math.abs(cosY);
    const rSin = Math.abs(sinY);
    const rw = wHalf * rCos + dHalf * rSin;
    const rd = wHalf * rSin + dHalf * rCos;
    return { minX: wx - rw, maxX: wx + rw, minZ: wz - rd, maxZ: wz + rd, minY, maxY };
  };

  if (lm.kind === 'shopping_mall') {
    const cols: AabbCollider[] = [
      toWorldBox(-hw, hw, -hd, -hd + 0.35),
      toWorldBox(-hw, -hw + 0.35, -hd, hd),
      toWorldBox(hw - 0.35, hw, -hd, hd),
      toWorldBox(-hw, -doorHalf, hd - 0.35, hd),
      toWorldBox(doorHalf, hw, hd - 0.35, hd),
      toWorldBox(-hw, hw, -hd, hd, 3.6, 30),
      toWorldBox(-hw + 1.2, -3.2, -2.5, 2.5, 0, 3.2),
      toWorldBox(3.2, hw - 1.2, -2.5, 2.5, 0, 3.2),
    ];
    return cols;
  }

  const totalH = lm.floors * floorH + 1.5;
  const cols: AabbCollider[] = [
    // Continuous Exterior Shell across all floors (back, left, right, front wall above ground door)
    toWorldBox(-hw, hw, -hd, -hd + wallT, 0, totalH),
    toWorldBox(-hw, -hw + wallT, -hd, hd, 0, totalH),
    toWorldBox(hw - wallT, hw, -hd, hd, 0, totalH),
    // Front entrance open ONLY on Floor 1 (-1.6..+1.6); upper front windows are sealed solid perimeter
    toWorldBox(-hw, -doorHalf, hd - wallT, hd, 0, 3.4),
    toWorldBox(doorHalf, hw, hd - wallT, hd, 0, 3.4),
    toWorldBox(-hw, hw, hd - wallT, hd, 3.45, totalH),
  ];

  // Helper to partition a wing row with interior doorways left completely open!
  const addCorridorWallWithDoors = (
    zWall: number,
    segments: readonly [number, number][],
    minY: number,
    maxY: number,
  ) => {
    for (const [x1, x2] of segments) {
      if (x2 - x1 > 0.1) {
        cols.push(toWorldBox(x1, x2, zWall - 0.08, zWall + 0.08, minY, maxY));
      }
    }
  };

  for (let f = 0; f < lm.floors; f++) {
    const fMinY = f * floorH;
    const fMaxY = (f + 1) * floorH - 0.45;

    // Central stairwell guardrail dividers (keeping z = -3.1..-1.9 and +1.9..+3.0 switchback landings completely open!)
    if (f > 0) {
      cols.push(toWorldBox(0.35, 0.5, -1.9, 1.9, fMinY, fMaxY));
      cols.push(toWorldBox(3.52, 3.68, -1.9, 1.9, fMinY, fMaxY));
    }
    if (f < lm.floors - 1) {
      cols.push(toWorldBox(1.94, 2.06, -1.8, 1.8, fMinY + 0.15, fMaxY));
    }

    if (lm.kind === 'college') {
      if (f === 0) {
        // Floor 1: Reception desk (left-front), Medical Room (front-right), Admin/Exam partitions (back at z = -3.1)
        cols.push(toWorldBox(-5.8, -2.5, 3.2, 3.9, fMinY, fMaxY)); // Reception counter
        cols.push(toWorldBox(4.2, hw - 0.4, 2.95, 3.12, fMinY, fMaxY)); // First-aid / Canteen front divider
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -7.8],
            [-6.0, -4.0],
            [-2.2, 5.2],
            [7.0, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
      } else if (f === 1) {
        // Floor 2: Lab 201, Lab 202, NOC Server (back row z=-3.1) + Hardware Maker Lab & Placement Cell (front row z=+3.0)
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -6.8],
            [-5.0, 0.2],
            [2.0, 6.2],
            [7.8, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        addCorridorWallWithDoors(
          3.0,
          [
            [-hw + 0.3, -6.8],
            [-5.0, 0.0],
            [1.6, 5.8],
            [7.6, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        // Lab computer desk islands (clear of doorways and walkways)
        cols.push(toWorldBox(-8.5, -4.0, -5.1, -4.2, fMinY, fMinY + 1.5));
        cols.push(toWorldBox(-2.0, 2.5, -5.1, -4.2, fMinY, fMinY + 1.5));
      } else if (f === 2) {
        // Floor 3: 10 Separate UG/PG Degree Classrooms + HoD & Student Club Room
        // Back Row at z = -3.1: B.COM, B.COM.CA, B.SC.CS, BCA, BBA, MCA (6 rooms across -hw..+hw)
        const stepX = (lm.width - 0.6) / 6;
        const northWallSegments: [number, number][] = [];
        for (let r = 0; r < 6; r++) {
          const rx1 = -hw + 0.3 + r * stepX;
          const rx2 = rx1 + stepX;
          const mid = (rx1 + rx2) * 0.5;
          northWallSegments.push([rx1, mid - 0.65], [mid + 0.65, rx2]);
          if (r > 0) {
            cols.push(toWorldBox(rx1 - 0.08, rx1 + 0.08, -hd + 0.3, -3.1, fMinY, fMaxY));
          }
        }
        addCorridorWallWithDoors(-3.1, northWallSegments, fMinY, fMaxY);

        // Front Row at z = +3.0: M.COM, MBA Smart, M.SC.CS, M.SC.IT, HoD Cabins (stairwell landing completely clear!)
        addCorridorWallWithDoors(
          3.0,
          [
            [-hw + 0.3, -8.2],
            [-6.7, -4.6],
            [-3.1, -0.8],
            [0.8, 5.4],
            [6.9, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
      } else {
        // Floor 4: Central Library stacks, Seminar Hall stage & Board Room
        cols.push(toWorldBox(-hw + 1.8, -hw + 2.4, -hd + 1.4, -3.3, fMinY, fMinY + 2.1)); // Library shelf 1
        cols.push(toWorldBox(-hw + 4.4, -hw + 5.0, -hd + 1.4, -3.3, fMinY, fMinY + 2.1)); // Library shelf 2
        cols.push(toWorldBox(4.5, hw - 1.2, -hd + 0.4, -hd + 1.7, fMinY, fMinY + 1.4)); // Seminar stage
      }
    } else {
      // 5-Floor IT Office Interiors (generous 1.2m+ stair landings on every floor)
      if (f === 0) {
        // Floor 1: Reception counter (front-left), Client Meeting Suites & HR (back z = -3.1)
        cols.push(toWorldBox(-5.8, -2.6, 3.2, 4.0, fMinY, fMaxY));
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -6.5],
            [-4.8, 0.2],
            [1.9, 6.2],
            [7.9, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
      } else if (f === 1) {
        // Floor 2: Engineering Bays + QA Lab + NOC Server Room + IT Helpdesk
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -5.8],
            [-4.1, 4.2],
            [5.9, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        cols.push(toWorldBox(-8.2, -4.4, 3.4, 4.3, fMinY, fMinY + 1.4)); // Eng dual-monitor island
        cols.push(toWorldBox(4.5, 8.2, 3.4, 4.3, fMinY, fMinY + 1.4)); // QA test rig bench
      } else if (f === 2) {
        // Floor 3: Art Bay + Narrative Corner + Dark Screening Theatre + Audio Foley Booth + Mocap
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -4.2],
            [-2.5, 4.6],
            [6.3, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
      } else if (f === 3) {
        // Floor 4: Leadership Cabins + All-Hands Town Hall + Playtest Mirror Room + Recreation Lounge
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -6.2],
            [-4.6, 0.4],
            [2.0, 5.8],
            [7.4, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        cols.push(toWorldBox(-7.4, -5.4, 3.5, 4.7, fMinY, fMinY + 1.2)); // Table tennis table
      } else {
        // Floor 5: Creator Streaming Studio + Analytics Cluster + Rooftop Terrace Divider
        addCorridorWallWithDoors(
          -3.1,
          [
            [-hw + 0.3, -5.5],
            [-3.9, 5.2],
            [6.9, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
      }
    }
  }

  return cols;
}
