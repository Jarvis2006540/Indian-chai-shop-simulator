import type { AabbCollider } from './playerController';

export const CAMPUS_FLOOR_HEIGHT = 3.6;
export const CAMPUS_BASE_FLOOR_Y = 0.08;

export function getCampusFloorY(floorIndexZeroBased: number): number {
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
  kind: 'college' | 'it_office' | 'shopping_mall',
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

export interface LandmarkFootprintLike {
  id: string;
  kind: 'college' | 'it_office' | 'shopping_mall';
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  facingYaw: number;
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
 * Multi-floor elevation sampler for 4-Floor Colleges, 5-Floor IT Offices, wheelchair ramps,
 * central switchback staircases (Flights A & B), and rooftop terraces.
 */
export function sampleLandmarkElevation(
  lm: LandmarkFootprintLike,
  x: number,
  z: number,
  currentGroundY: number,
): number | null {
  const hw = lm.width * 0.5;
  const hd = lm.depth * 0.5;
  const { lx, lz } = worldToLandmarkLocal(lm, x, z);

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

    // Central stairwell guardrail divider between Flight A & Flight B + side rail protecting open floor drops
    if (f > 0) {
      cols.push(toWorldBox(0.35, 0.5, -1.95, 1.95, fMinY, fMaxY));
      cols.push(toWorldBox(3.52, 3.68, -1.95, 1.95, fMinY, fMaxY));
    }

    if (lm.kind === 'college') {
      if (f === 0) {
        // Floor 1: Reception desk (left-front), Medical Room (front-right), Admin/Exam partitions (back)
        cols.push(toWorldBox(-5.8, -2.5, 2.8, 3.6, fMinY, fMaxY)); // Reception counter
        cols.push(toWorldBox(4.2, hw - 0.4, 2.2, 2.38, fMinY, fMaxY)); // First-aid / Canteen front divider (door at x=3.6..4.2? keep open x=2.6..4.2)
        // Rear Admin & Exam cell corridor wall with open doorways at [-7.5..-6.2], [-3.8..-2.6], [+5.4..+6.8]
        addCorridorWallWithDoors(
          -2.2,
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
        // Floor 2: Lab 201, Lab 202, NOC Server (back row) + Hardware Maker Lab & Placement Cell (front row)
        addCorridorWallWithDoors(
          -2.2,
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
          2.25,
          [
            [-hw + 0.3, -6.8],
            [-5.0, 0.0],
            [1.6, 5.8],
            [7.6, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        // Lab computer desk islands (low waist-height colliders keeping walkways clear)
        cols.push(toWorldBox(-8.5, -4.0, -4.8, -3.9, fMinY, fMinY + 1.5));
        cols.push(toWorldBox(-2.0, 2.5, -4.8, -3.9, fMinY, fMinY + 1.5));
      } else if (f === 2) {
        // Floor 3: 10 Separate UG/PG Degree Classrooms + HoD & Student Club Room
        // Back Row: B.COM, B.COM.CA, B.SC.CS, BCA, BBA, MCA (6 rooms across -hw..+hw)
        const stepX = (lm.width - 0.6) / 6;
        const northWallSegments: [number, number][] = [];
        for (let r = 0; r < 6; r++) {
          const rx1 = -hw + 0.3 + r * stepX;
          const rx2 = rx1 + stepX;
          const mid = (rx1 + rx2) * 0.5;
          northWallSegments.push([rx1, mid - 0.65], [mid + 0.65, rx2]);
          if (r > 0) {
            cols.push(toWorldBox(rx1 - 0.08, rx1 + 0.08, -hd + 0.3, -2.2, fMinY, fMaxY));
          }
        }
        addCorridorWallWithDoors(-2.2, northWallSegments, fMinY, fMaxY);

        // Front Row: M.COM, MBA Smart, M.SC.CS, M.SC.IT, HoD Cabins (5 rooms cleanly avoiding staircase entrance!)
        addCorridorWallWithDoors(
          2.3,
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
        cols.push(toWorldBox(-hw + 1.8, -hw + 2.4, -hd + 1.4, -2.6, fMinY, fMinY + 2.1)); // Library shelf 1
        cols.push(toWorldBox(-hw + 4.4, -hw + 5.0, -hd + 1.4, -2.6, fMinY, fMinY + 2.1)); // Library shelf 2
        cols.push(toWorldBox(4.5, hw - 1.2, -hd + 0.4, -hd + 1.7, fMinY, fMinY + 1.4)); // Seminar stage
      }
    } else {
      // 5-Floor IT Office Interiors
      if (f === 0) {
        // Floor 1: Reception counter (front-left), Client Meeting Suites (back-left), HR/Accounts (back-right), Pantry (front-right)
        cols.push(toWorldBox(-5.8, -2.6, 2.7, 3.6, fMinY, fMaxY));
        addCorridorWallWithDoors(
          -2.2,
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
          -2.2,
          [
            [-hw + 0.3, -5.8],
            [-4.1, 4.2],
            [5.9, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        cols.push(toWorldBox(-8.2, -4.4, 3.2, 4.1, fMinY, fMinY + 1.4)); // Eng dual-monitor island
        cols.push(toWorldBox(4.5, 8.2, 3.2, 4.1, fMinY, fMinY + 1.4)); // QA test rig bench
      } else if (f === 2) {
        // Floor 3: Art Bay + Narrative Corner + Dark Screening Theatre + Audio Foley Booth + Mocap
        addCorridorWallWithDoors(
          -2.2,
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
          -2.2,
          [
            [-hw + 0.3, -6.2],
            [-4.6, 0.4],
            [2.0, 5.8],
            [7.4, hw - 0.3],
          ],
          fMinY,
          fMaxY,
        );
        cols.push(toWorldBox(-7.4, -5.4, 3.4, 4.6, fMinY, fMinY + 1.2)); // Table tennis table
      } else {
        // Floor 5: Creator Streaming Studio + Analytics Cluster + Rooftop Terrace Divider
        addCorridorWallWithDoors(
          -2.2,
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
