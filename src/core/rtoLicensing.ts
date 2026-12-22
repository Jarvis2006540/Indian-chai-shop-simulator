import { localToWorldBox, localToWorldPoint } from './civicFacilities';
import type { DistrictId } from './cityWorld';
import type { AabbCollider } from './playerController';
import type { GameManager } from './Services';

export interface RtoOfficeSpec {
  id: string;
  name: string;
  tamilTitle: string;
  subtitle: string;
  district: DistrictId;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  facingYaw: number; // 0 = faces +Z toward Grand Ave test track
  replacesBlockId: string;
  testTrack: {
    centerX: number;
    centerZ: number;
    width: number;
    depth: number;
  };
  counterPos: { x: number; z: number; yaw: number };
}

export const INDIAN_RTO_OFFICE: RtoOfficeSpec = {
  id: 'rto_kovai_tn38',
  name: 'TN-38 COIMBATORE SOUTH RTO OFFICE',
  tamilTitle: 'வட்டாரப் போக்குவரத்து அலுவலகம் · TN-38',
  subtitle: 'Parivahan LLR · Driving Licence Track · RC & PUC Desk',
  district: 'industrial_district',
  centerX: -72.0,
  centerZ: -25.5,
  width: 14.0,
  depth: 9.0,
  facingYaw: 0,
  replacesBlockId: 'blk_ind_1',
  testTrack: {
    centerX: -72.0,
    centerZ: -13.5,
    width: 24.0,
    depth: 11.5,
  },
  counterPos: {
    ...localToWorldPoint(-72.0, -25.5, 0, -2.5, -1.6),
    yaw: 0,
  },
};

export interface RtoQuizQuestion {
  id: string;
  question: string;
  options: readonly [string, string, string];
  correctIdx: 0 | 1 | 2;
  ruleRef: string;
}

export const RTO_QUIZ_QUESTIONS: readonly RtoQuizQuestion[] = [
  {
    id: 'q1',
    question: 'What shape is a mandatory STOP sign on Indian roads?',
    options: ['Octagonal (8-sided red)', 'Circular blue', 'Triangular yellow'],
    correctIdx: 0,
    ruleRef: 'IRC:67-2022 Mandatory Sign',
  },
  {
    id: 'q2',
    question: 'When a 108 Ambulance or Fire Engine approaches with siren flashing, you must:',
    options: [
      'Speed up to stay ahead of it',
      'Pull to the left side of the road cleanly and yield free passage',
      'Stop immediately in the center of the intersection',
    ],
    correctIdx: 1,
    ruleRef: 'MV Act Sec 194E Emergency Yield',
  },
  {
    id: 'q3',
    question: 'While driving a car/jeep or riding a two-wheeler with an "L" (Learner) board:',
    options: [
      'Anyone can carry commercial passengers',
      'Two-wheeler helmet / car seatbelt & L-plate visible; follow speed limits',
      'Signals do not apply to Learner holders',
    ],
    correctIdx: 1,
    ruleRef: 'Central Motor Vehicles Rules (CMVR)',
  },
  {
    id: 'q4',
    question: 'Before taking a right turn or changing lanes in Coimbatore city traffic, you should:',
    options: [
      'Check mirrors, indicate early, and wait if oncoming lane is busy',
      'Honk continuously and cut sharply across',
      'Reverse blindly from the center lane',
    ],
    correctIdx: 0,
    ruleRef: 'Road Regulations Rule 12',
  },
  {
    id: 'q5',
    question: 'Overtaking another vehicle is strictly prohibited:',
    options: [
      'On empty straight two-lane highways with dotted white line',
      'Near blind curves, intersections, bridges, or pedestrian zebra crossings',
      'Whenever driving below 40 km/h',
    ],
    correctIdx: 1,
    ruleRef: 'Road Regulations Rule 6',
  },
];

export interface RtoTrackCheckpoint {
  index: number;
  label: string;
  x: number;
  z: number;
  radius: number;
}

export const RTO_TRACK_CHECKPOINTS: readonly RtoTrackCheckpoint[] = [
  { index: 0, label: 'Figure-8 West Loop Entry', x: -78.0, z: -13.5, radius: 3.1 },
  { index: 1, label: 'Figure-8 Cross & East Loop', x: -66.0, z: -13.5, radius: 3.1 },
  { index: 2, label: 'H-Track Reverse / Parallel Zone', x: -72.0, z: -17.2, radius: 3.1 },
  { index: 3, label: 'STOP Line Finish Box', x: -72.0, z: -9.5, radius: 3.0 },
];

export const RTO_CONE_POSITIONS: readonly { x: number; z: number }[] = [
  { x: -81.5, z: -13.5 },
  { x: -78.0, z: -16.8 },
  { x: -78.0, z: -10.2 },
  { x: -72.0, z: -13.5 },
  { x: -66.0, z: -16.8 },
  { x: -66.0, z: -10.2 },
  { x: -62.5, z: -13.5 },
  { x: -76.5, z: -18.2 },
  { x: -67.5, z: -18.2 },
  { x: -75.0, z: -8.6 },
  { x: -69.0, z: -8.6 },
];

export function getRtoOfficeColliders(): AabbCollider[] {
  const r = INDIAN_RTO_OFFICE;
  const hw = r.width * 0.5;
  const hd = r.depth * 0.5;
  const doorHalf = 1.65;
  const box = (x1: number, x2: number, z1: number, z2: number) =>
    localToWorldBox(r.centerX, r.centerZ, r.facingYaw, x1, x2, z1, z2);

  return [
    // Outer shell leaving 3.3m front doorway (+Z) open
    box(-hw, hw, -hd, -hd + 0.3),
    box(-hw, -hw + 0.3, -hd, hd),
    box(hw - 0.3, hw, -hd, hd),
    box(-hw, -doorHalf, hd - 0.3, hd),
    box(doorHalf, hw, hd - 0.3, hd),
    // Parivahan LLR Computer Desk + RTO Inspector Desk
    box(-hw + 1.0, -0.8, -hd + 1.1, -hd + 2.1),
    box(1.4, hw - 1.0, -hd + 1.1, -hd + 2.1),
  ];
}

export interface RtoSnapshot {
  applicantName: string;
  hasLlr: boolean;
  llrNumber: string | null;
  hasPermanentDl: boolean;
  dlNumber: string | null;
  dlCategories: readonly string[];
  pucValid: boolean;
  violationsCount: number;
  activeTrackTest: {
    active: boolean;
    category: 'MCWG' | 'LMV';
    checkpointIdx: number;
    totalCheckpoints: number;
    checkpointLabel: string;
    targetX: number;
    targetZ: number;
    coneHits: number;
    elapsedSec: number;
  } | null;
}

export class RtoLicensingSystem {
  private readonly gm: GameManager;
  private applicantName = 'Kovai Citizen';
  private hasLlr = false;
  private llrNumber: string | null = null;
  private hasPermanentDl = false;
  private dlNumber: string | null = null;
  private pucValid = false;
  private violationsCount = 0;

  private activeTest: {
    category: 'MCWG' | 'LMV';
    checkpointIdx: number;
    coneHits: number;
    elapsedSec: number;
    hitConeIds: Set<number>;
  } | null = null;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public reset(): void {
    this.applicantName = 'Kovai Citizen';
    this.hasLlr = false;
    this.llrNumber = null;
    this.hasPermanentDl = false;
    this.dlNumber = null;
    this.pucValid = false;
    this.violationsCount = 0;
    this.activeTest = null;
  }

  public setApplicantName(name: string): string {
    const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 32);
    if (cleaned.length >= 2) {
      this.applicantName = cleaned;
    }
    return this.applicantName;
  }

  public getSnapshot(): RtoSnapshot {
    const cp = this.activeTest ? RTO_TRACK_CHECKPOINTS[this.activeTest.checkpointIdx] : null;
    return {
      applicantName: this.applicantName,
      hasLlr: this.hasLlr,
      llrNumber: this.llrNumber,
      hasPermanentDl: this.hasPermanentDl,
      dlNumber: this.dlNumber,
      dlCategories: this.hasPermanentDl ? ['MCWG (2-Wheeler)', 'LMV (4-Wheeler)'] : [],
      pucValid: this.pucValid,
      violationsCount: this.violationsCount,
      activeTrackTest:
        this.activeTest && cp
          ? {
              active: true,
              category: this.activeTest.category,
              checkpointIdx: this.activeTest.checkpointIdx,
              totalCheckpoints: RTO_TRACK_CHECKPOINTS.length,
              checkpointLabel: cp.label,
              targetX: cp.x,
              targetZ: cp.z,
              coneHits: this.activeTest.coneHits,
              elapsedSec: Math.round(this.activeTest.elapsedSec),
            }
          : null,
    };
  }

  public submitLlrQuiz(
    answers: readonly number[],
    applicantName?: string,
  ): {
    passed: boolean;
    score: number;
    message: string;
  } {
    if (applicantName !== undefined) {
      const trimmed = applicantName.trim();
      if (trimmed.length < 2) {
        return { passed: false, score: 0, message: 'Please enter your Full Name (at least 2 letters) at the RTO counter.' };
      }
      this.setApplicantName(trimmed);
    }
    if (this.hasLlr) {
      return { passed: true, score: 5, message: `Learner's Licence (${this.llrNumber}) active for ${this.applicantName}.` };
    }
    const fee = 200;
    if (!this.gm.economy.canAfford(fee)) {
      return { passed: false, score: 0, message: `Need ₹${fee} for Parivahan LLR Application (Form 2).` };
    }

    let score = 0;
    for (let i = 0; i < RTO_QUIZ_QUESTIONS.length; i++) {
      if (answers[i] === RTO_QUIZ_QUESTIONS[i].correctIdx) {
        score += 1;
      }
    }

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(fee, 'TN-38 RTO Learner Licence (LLR Form 2)', clock.day, clock.formattedTime, 'Other');

    if (score >= 4) {
      this.hasLlr = true;
      this.llrNumber = `TN38/LLR/${2026000 + clock.day * 17}`;
      this.gm.progression.addXp(25, 'Passed TN-38 RTO Traffic Signs & LLR Quiz');
      return {
        passed: true,
        score,
        message: `Passed (${score}/5)! Learner's Licence ${this.llrNumber} issued to ${this.applicantName}. Proceed to Practical Track Test!`,
      };
    }

    return {
      passed: false,
      score,
      message: `Scored ${score}/5 (need at least 4/5). Review Indian traffic rules and retry at Parivahan kiosk.`,
    };
  }

  public startTrackTest(category: 'MCWG' | 'LMV'): {
    ok: boolean;
    spawnX: number;
    spawnZ: number;
    spawnYaw: number;
    message: string;
  } {
    if (!this.hasLlr) {
      return {
        ok: false,
        spawnX: -72,
        spawnZ: -18.2,
        spawnYaw: 0,
        message: "Pass the Learner's Licence (LLR) Rules Quiz first (Form 2) before taking the Driving Test.",
      };
    }
    if (this.hasPermanentDl) {
      return {
        ok: false,
        spawnX: -72,
        spawnZ: -18.2,
        spawnYaw: 0,
        message: `You already hold Permanent Smart Card DL (${this.dlNumber})!`,
      };
    }

    const fee = 500;
    if (!this.gm.economy.canAfford(fee)) {
      return {
        ok: false,
        spawnX: -72,
        spawnZ: -18.2,
        spawnYaw: 0,
        message: `Need ₹${fee} for Permanent Driving Licence Test (Form 4).`,
      };
    }

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(fee, `TN-38 RTO DL Track Test (${category})`, clock.day, clock.formattedTime, 'Other');

    this.activeTest = {
      category,
      checkpointIdx: 0,
      coneHits: 0,
      elapsedSec: 0,
      hitConeIds: new Set(),
    };

    return {
      ok: true,
      spawnX: -72.0,
      spawnZ: -18.2,
      spawnYaw: 0,
      message: `TN-38 Practical Test Started (${this.applicantName})! Drive south onto the Figure-8 track cleanly!`,
    };
  }

  public cancelTrackTest(): void {
    this.activeTest = null;
  }

  public updateTrackTest(
    dt: number,
    vehX: number,
    vehZ: number,
  ): { completed: boolean; passed: boolean; message: string | null } {
    if (!this.activeTest) return { completed: false, passed: false, message: null };
    const t = this.activeTest;
    t.elapsedSec += dt;

    // Detect cone collisions (r = 0.9m)
    for (let i = 0; i < RTO_CONE_POSITIONS.length; i++) {
      if (t.hitConeIds.has(i)) continue;
      const cone = RTO_CONE_POSITIONS[i];
      if (Math.hypot(vehX - cone.x, vehZ - cone.z) < 0.95) {
        t.hitConeIds.add(i);
        t.coneHits += 1;
        if (t.coneHits >= 3) {
          this.activeTest = null;
          return {
            completed: true,
            passed: false,
            message: 'TN-38 Driving Test FAILED (hit 3 track cones). Return to RTO counter to retest.',
          };
        }
      }
    }

    // Timeout safety (180s)
    if (t.elapsedSec > 180) {
      this.activeTest = null;
      return {
        completed: true,
        passed: false,
        message: 'TN-38 Driving Test timed out. Return to RTO counter to retry.',
      };
    }

    const cp = RTO_TRACK_CHECKPOINTS[t.checkpointIdx];
    if (cp && Math.hypot(vehX - cp.x, vehZ - cp.z) <= cp.radius) {
      t.checkpointIdx += 1;
      if (t.checkpointIdx >= RTO_TRACK_CHECKPOINTS.length) {
        const clock = this.gm.time.getSnapshot();
        this.hasPermanentDl = true;
        this.dlNumber = `TN38 ${2026}00${410 + clock.day}`;
        this.pucValid = true;
        this.gm.progression.addXp(65, 'Earned TN-38 Permanent Driving Licence');
        this.gm.progression.adjustReputation(5);
        this.activeTest = null;
        return {
          completed: true,
          passed: true,
          message: `CONGRATULATIONS ${this.applicantName}! TN-38 Smart Card DL (${this.dlNumber}) issued for MCWG + LMV (+65 XP)!`,
        };
      }
      const nextCp = RTO_TRACK_CHECKPOINTS[t.checkpointIdx];
      return {
        completed: false,
        passed: false,
        message: `Checkpoint ${t.checkpointIdx}/${RTO_TRACK_CHECKPOINTS.length} cleared -> Next: ${nextCp.label}`,
      };
    }

    return { completed: false, passed: false, message: null };
  }

  public renewPuc(): { ok: boolean; message: string } {
    if (this.pucValid) {
      return { ok: true, message: 'Vehicle PUC Emission Certificate is already active.' };
    }
    const fee = 100;
    if (!this.gm.economy.canAfford(fee)) {
      return { ok: false, message: `Need ₹${fee} for PUC Emission Certificate.` };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(fee, 'TN-38 RTO PUC Certificate', clock.day, clock.formattedTime, 'Other');
    this.pucValid = true;
    return { ok: true, message: 'PUC Emission Certificate issued! Keep driving green in Kovai Nagar.' };
  }

  /**
   * Computes authentic Indian MV Act enforcement check when stopped by traffic police or after accident.
   */
  public evaluateComplianceOnStop(vehicleKind: string, hadAccident: boolean): {
    extraFineRs: number;
    statusLabel: string;
  } {
    if (!this.hasLlr && !this.hasPermanentDl) {
      this.violationsCount += 1;
      return {
        extraFineRs: 1000,
        statusLabel: 'Sec 3/181 MV Act Violation: Driving WITHOUT Licence (+₹1,000 challan)',
      };
    }
    if (this.hasLlr && !this.hasPermanentDl) {
      const heavyVehicle =
        vehicleKind === 'ashok_leyland_lorry' ||
        vehicleKind === 'town_bus' ||
        vehicleKind === 'ambulance' ||
        vehicleKind === 'police_jeep';
      if (heavyVehicle || hadAccident) {
        this.violationsCount += 1;
        return {
          extraFineRs: 350,
          statusLabel: 'Learner Licence Violation (L-Board restrictions) (+₹350 challan)',
        };
      }
      return {
        extraFineRs: 0,
        statusLabel: `LLR Active (${this.llrNumber}) — Get Permanent DL at RTO`,
      };
    }
    return {
      extraFineRs: 0,
      statusLabel: `Valid TN-38 DL (${this.dlNumber}) Verified`,
    };
  }
}
