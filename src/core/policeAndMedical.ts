import {
  INDIAN_HOSPITALS,
  INDIAN_POLICE_STATION,
  localToWorldPoint,
} from './civicFacilities';
import type { CitySpatialIndex } from './cityMapLayout';
import type { GameManager } from './Services';
import {
  resolveCircleVsVehicleObb,
  type DrivableVehicleSystem,
  type VehicleAccidentEvent,
} from './vehicles';

export type PoliceOfficerState =
  | 'patrol'
  | 'pursuing'
  | 'apprehending'
  | 'station_duty';

export type NpcAnimAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fight_idle'
  | 'punch_left'
  | 'punch_right'
  | 'kick'
  | 'hit_react'
  | 'knockdown'
  | 'admitted_bed'
  | 'police_patrol'
  | 'police_halt';

export interface PoliceOfficerSnapshot {
  id: string;
  name: string;
  rank: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  state: PoliceOfficerState;
  anim: NpcAnimAction;
  alertActive: boolean;
}

export interface RadarBlipSnapshot {
  kind: 'police' | 'ambulance' | 'combat' | 'rowdy';
  x: number;
  z: number;
  alert?: boolean;
}

export interface CombatantNpcState {
  id: string;
  name: string;
  source: 'ambient' | 'citizen';
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'hit_react' | 'fighting' | 'injured' | 'loaded_in_ambulance';
  anim: NpcAnimAction;
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  walkCycle: number;
  speed: number;
  shirtColor: number;
  skinTone: number;
  seed: number;
  ambulanceDispatched: boolean;
  isRowdy?: boolean;
}

export interface AdmittedPatientRecord {
  bedId: string;
  hospitalId: string;
  bedLabel: string;
  patientId: string;
  patientName: string;
  diagnosis: string;
  worldX: number;
  worldZ: number;
  bedYaw: number;
  recoveryRemainingSec: number;
  totalRecoverySec: number;
  shirtColor: number;
  skinTone: number;
}

export interface HospitalStaffNpc {
  id: string;
  hospitalId: string;
  name: string;
  role: 'doctor' | 'nurse';
  x: number;
  z: number;
  yaw: number;
}

export type IncidentKind = 'fighting' | 'accident' | 'assault_police';

export interface PoliceEncounterSnapshot {
  incidentKind: IncidentKind;
  reason: string;
  fineAmount: number;
  jailSeconds: number;
  officerName: string;
  officerRank: string;
  canAffordFine: boolean;
}

export type JailCustodyPhase = 'arrest_pickup' | 'jeep_transit' | 'in_cell';

export interface JailStatusSnapshot {
  isJailed: boolean;
  phase?: JailCustodyPhase;
  remainingSeconds: number;
  totalSeconds: number;
  reason: string;
}

export interface PoliceAndMedicalEvents {
  playerDamagedAmount: number;
  playerHospitalized: boolean;
  encounterOpened: PoliceEncounterSnapshot | null;
  ambulanceDispatched: { patientName: string; hospitalName: string } | null;
  patientAdmitted: { patientName: string; hospitalName: string; bedLabel: string } | null;
  jailReleased: boolean;
  policeWhistleTriggered: boolean;
  rowdySpawned?: { name: string } | null;
  rowdySubdued?: { rewardRs: number; name: string } | null;
}

interface InternalOfficer {
  id: string;
  name: string;
  rank: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  state: PoliceOfficerState;
  anim: NpcAnimAction;
  route: readonly { x: number; z: number }[];
  wpIdx: number;
  isStationDuty: boolean;
}

const OFFICER_PATROL_CONFIGS: readonly {
  id: string;
  name: string;
  rank: string;
  isStationDuty?: boolean;
  route: readonly { x: number; z: number }[];
}[] = [
  {
    id: 'officer_duty_b2',
    name: 'Inspector Karthikeyan',
    rank: 'Station House Officer',
    isStationDuty: true,
    route: [INDIAN_POLICE_STATION.dutyDeskPos],
  },
  {
    id: 'officer_writer_b2',
    name: 'SI Muthukumar',
    rank: 'FIR & Desk Officer',
    isStationDuty: true,
    route: [
      localToWorldPoint(
        INDIAN_POLICE_STATION.centerX,
        INDIAN_POLICE_STATION.centerZ,
        INDIAN_POLICE_STATION.facingYaw,
        -4.4,
        -3.1,
      ),
    ],
  },
  {
    id: 'officer_lockup_b2',
    name: 'HC Selvam',
    rank: 'Lockup Cell Guard',
    isStationDuty: true,
    route: [
      localToWorldPoint(
        INDIAN_POLICE_STATION.centerX,
        INDIAN_POLICE_STATION.centerZ,
        INDIAN_POLICE_STATION.facingYaw,
        2.9,
        -0.35,
      ),
    ],
  },
  {
    id: 'officer_grand_west',
    name: 'SI Murugan',
    rank: 'Sub-Inspector',
    route: [
      { x: -34.0, z: 15.95 },
      { x: -8.0, z: 15.95 },
      { x: 24.0, z: 15.95 },
      { x: 24.0, z: 4.65 },
      { x: -12.0, z: 4.65 },
      { x: -38.0, z: 4.65 },
    ],
  },
  {
    id: 'officer_canal_east',
    name: 'Constable Selvi',
    rank: 'Beat Constable',
    route: [
      { x: 32.0, z: 4.65 },
      { x: 86.0, z: 4.95 },
      { x: 118.0, z: 4.65 },
      { x: 118.0, z: 15.95 },
      { x: 86.0, z: 15.05 },
      { x: 32.0, z: 15.95 },
    ],
  },
  {
    id: 'officer_college_rd',
    name: 'Traffic SI Rajan',
    rank: 'Traffic Police',
    route: [
      { x: -58.0, z: 60.4 },
      { x: -20.0, z: 60.4 },
      { x: 24.0, z: 60.4 },
      { x: 24.0, z: 48.0 },
      { x: -20.0, z: 48.0 },
      { x: -58.0, z: 48.0 },
    ],
  },
  {
    id: 'officer_rs_puram',
    name: 'Head Constable Devi',
    rank: 'Head Constable',
    route: [
      { x: -39.8, z: 48.0 },
      { x: -39.8, z: 16.0 },
      { x: -39.8, z: -28.0 },
      { x: -52.2, z: -28.0 },
      { x: -52.2, z: 16.0 },
      { x: -52.2, z: 48.0 },
    ],
  },
  {
    id: 'officer_north_ring',
    name: 'Constable Prakash',
    rank: 'Patrol Officer',
    route: [
      { x: -36.0, z: -31.8 },
      { x: 22.0, z: -31.8 },
      { x: 22.0, z: -44.2 },
      { x: -36.0, z: -44.2 },
    ],
  },
  {
    id: 'officer_it_corridor',
    name: 'Traffic SI Karthik',
    rank: 'IT Park Beat Officer',
    route: [
      { x: 134.6, z: -90.0 },
      { x: 134.6, z: -14.0 },
      { x: 134.6, z: 42.0 },
    ],
  },
  {
    id: 'officer_industrial_rto',
    name: 'Constable Mani',
    rank: 'RTO & Mill Beat',
    route: [
      { x: -55.0, z: -20.5 },
      { x: -92.0, z: -20.5 },
      { x: -92.0, z: 4.65 },
      { x: -55.0, z: 4.65 },
    ],
  },
];

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, Math.max(0, t));
}

export class PoliceAndMedicalSystem {
  private readonly gm: GameManager;
  private spatialIndex: CitySpatialIndex | null = null;
  private readonly officers: InternalOfficer[] = [];
  private readonly combatants = new Map<string, CombatantNpcState>();
  private readonly admittedBeds = new Map<string, AdmittedPatientRecord>();
  private readonly hospitalStaff: HospitalStaffNpc[] = [];

  private playerHp = 100;
  private activeIncident: {
    kind: IncidentKind;
    reason: string;
    fineAmount: number;
    jailSeconds: number;
    timerSec: number;
  } | null = null;
  private pendingEncounter: PoliceEncounterSnapshot | null = null;
  private jailState: JailStatusSnapshot = {
    isJailed: false,
    remainingSeconds: 0,
    totalSeconds: 15,
    reason: '',
  };
  private encounterCooldownSec = 0;
  private playerBlocking = false;
  private playerPunchCombo = 0;
  private comboResetTimer = 0;
  private rowdySpawnCooldown = 55;
  private pendingRowdySpawnEvent: { name: string } | null = null;
  private pendingRowdySubduedEvent: { rewardRs: number; name: string } | null = null;

  constructor(gm: GameManager) {
    this.gm = gm;
    this.reset();
  }

  public setSpatialIndex(idx: CitySpatialIndex): void {
    this.spatialIndex = idx;
  }

  public reset(): void {
    this.officers.length = 0;
    this.combatants.clear();
    this.admittedBeds.clear();
    this.hospitalStaff.length = 0;
    this.playerHp = 100;
    this.activeIncident = null;
    this.pendingEncounter = null;
    this.encounterCooldownSec = 0;
    this.playerBlocking = false;
    this.playerPunchCombo = 0;
    this.comboResetTimer = 0;
    this.rowdySpawnCooldown = 55;
    this.pendingRowdySpawnEvent = null;
    this.pendingRowdySubduedEvent = null;
    this.jailState = {
      isJailed: false,
      phase: 'in_cell',
      remainingSeconds: 0,
      totalSeconds: 15,
      reason: '',
    };

    for (const cfg of OFFICER_PATROL_CONFIGS) {
      const start = cfg.route[0];
      const next = cfg.route[1 % cfg.route.length];
      const yaw =
        cfg.isStationDuty
          ? INDIAN_POLICE_STATION.dutyDeskPos.yaw
          : Math.atan2(next.x - start.x, next.z - start.z);
      this.officers.push({
        id: cfg.id,
        name: cfg.name,
        rank: cfg.rank,
        x: start.x,
        z: start.z,
        yaw,
        speed: 0,
        walkCycle: Math.random() * 6,
        state: cfg.isStationDuty ? 'station_duty' : 'patrol',
        anim: cfg.isStationDuty ? 'idle' : 'police_patrol',
        route: cfg.route,
        wpIdx: 1 % cfg.route.length,
        isStationDuty: Boolean(cfg.isStationDuty),
      });
    }

    // Populate Doctors & Nurses in both Indian Hospitals
    for (const h of INDIAN_HOSPITALS) {
      this.hospitalStaff.push(
        {
          id: `${h.id}_nurse`,
          hospitalId: h.id,
          name: h.id === 'hosp_kovai_general' ? 'Nurse Kavya' : 'Nurse Priya',
          role: 'nurse',
          x: h.receptionPos.x,
          z: h.receptionPos.z,
          yaw: h.receptionPos.yaw,
        },
        {
          id: `${h.id}_doctor`,
          hospitalId: h.id,
          name: h.id === 'hosp_kovai_general' ? 'Dr. Aravind MD' : 'Dr. Meenakshi MS',
          role: 'doctor',
          x: h.doctorPos.x,
          z: h.doctorPos.z,
          yaw: h.doctorPos.yaw,
        },
      );
    }

    // Seed initial admitted patients inside the hospital wards so wards look alive
    const seedAdmissions = [
      {
        hospIdx: 0,
        bedIdx: 0,
        patientId: 'seed_patient_1',
        patientName: 'Subramanian (62)',
        diagnosis: 'Dengue Fever IV Care',
        shirtColor: 0x8db4c4,
        skinTone: 0x9c623d,
        recoverySec: 85,
      },
      {
        hospIdx: 0,
        bedIdx: 2,
        patientId: 'seed_patient_2',
        patientName: 'Valli Amma',
        diagnosis: 'Post-Op Recovery',
        shirtColor: 0xc2d8cf,
        skinTone: 0xb3764d,
        recoverySec: 110,
      },
      {
        hospIdx: 1,
        bedIdx: 1,
        patientId: 'seed_patient_3',
        patientName: 'Siva Kumar (PSG)',
        diagnosis: 'Sprained Ankle & Observation',
        shirtColor: 0xa4c4d8,
        skinTone: 0x8d5533,
        recoverySec: 95,
      },
    ];
    for (const s of seedAdmissions) {
      const hosp = INDIAN_HOSPITALS[s.hospIdx];
      const bed = hosp?.beds[s.bedIdx];
      if (!hosp || !bed) continue;
      this.admittedBeds.set(bed.bedId, {
        bedId: bed.bedId,
        hospitalId: hosp.id,
        bedLabel: bed.label,
        patientId: s.patientId,
        patientName: s.patientName,
        diagnosis: s.diagnosis,
        worldX: bed.worldX,
        worldZ: bed.worldZ,
        bedYaw: bed.bedYaw,
        recoveryRemainingSec: s.recoverySec,
        totalRecoverySec: s.recoverySec,
        shirtColor: s.shirtColor,
        skinTone: s.skinTone,
      });
    }
  }

  public getPlayerHp(): number {
    return Math.round(this.playerHp);
  }

  public healPlayerFull(): void {
    this.playerHp = 100;
  }

  public getOfficers(): PoliceOfficerSnapshot[] {
    return this.officers.map((o) => ({
      id: o.id,
      name: o.name,
      rank: o.rank,
      x: o.x,
      z: o.z,
      yaw: o.yaw,
      speed: o.speed,
      walkCycle: o.walkCycle,
      state: o.state,
      anim: o.anim,
      alertActive: o.state === 'pursuing' || o.state === 'apprehending',
    }));
  }

  public getOfficerRef(id: string): InternalOfficer | undefined {
    return this.officers.find((o) => o.id === id);
  }

  public setOfficerPosition(id: string, x: number, z: number): void {
    const o = this.officers.find((x0) => x0.id === id);
    if (o) {
      o.x = x;
      o.z = z;
    }
  }

  public getHospitalStaff(): readonly HospitalStaffNpc[] {
    return this.hospitalStaff;
  }

  public getCombatant(id: string): CombatantNpcState | undefined {
    return this.combatants.get(id);
  }

  public getAllCombatants(): CombatantNpcState[] {
    return Array.from(this.combatants.values());
  }

  public setCombatantPosition(id: string, x: number, z: number): void {
    const c = this.combatants.get(id);
    if (c) {
      c.x = x;
      c.z = z;
    }
  }

  public getAdmittedPatients(hospitalId?: string): AdmittedPatientRecord[] {
    const out: AdmittedPatientRecord[] = [];
    for (const p of this.admittedBeds.values()) {
      if (!hospitalId || p.hospitalId === hospitalId) {
        out.push({ ...p });
      }
    }
    return out;
  }

  public getPendingEncounter(): PoliceEncounterSnapshot | null {
    return this.pendingEncounter ? { ...this.pendingEncounter } : null;
  }

  public getJailStatus(): JailStatusSnapshot {
    return { ...this.jailState };
  }

  public isWanted(): boolean {
    return this.activeIncident !== null;
  }

  public setPlayerBlocking(active: boolean): void {
    this.playerBlocking = active;
  }

  public isPlayerBlocking(): boolean {
    return this.playerBlocking;
  }

  public getActiveRowdy(): CombatantNpcState | null {
    for (const c of this.combatants.values()) {
      if (c.isRowdy && (c.state === 'fighting' || c.state === 'hit_react')) {
        return { ...c };
      }
    }
    return null;
  }

  public spawnRowdyNearShop(): { ok: boolean; name: string } {
    if (this.getActiveRowdy()) {
      return { ok: false, name: '' };
    }
    const id = `rowdy_${Date.now()}`;
    const names = ['Local Rowdy Sekar', 'Drunkard Velu', 'Street Bully Mani'];
    const name = names[Math.floor(Math.random() * names.length)];
    this.combatants.set(id, {
      id,
      name,
      source: 'ambient',
      x: 2.8,
      z: -2.0,
      yaw: Math.PI,
      hp: 95,
      maxHp: 95,
      state: 'fighting',
      anim: 'fight_idle',
      stateTimer: 0.4,
      attackCooldown: 1.5,
      hitFlashTimer: 0,
      walkCycle: 0,
      speed: 0,
      shirtColor: 0x8b1e24,
      skinTone: 0x996545,
      seed: 91,
      ambulanceDispatched: false,
      isRowdy: true,
    });
    this.pendingRowdySpawnEvent = { name };
    return { ok: true, name };
  }

  public callDial100(px: number, pz: number): { ok: boolean; message: string } {
    const rowdy = this.getActiveRowdy();
    if (!rowdy) {
      return { ok: false, message: 'No active rowdy disturbance at Chai Adda to report.' };
    }
    this.combatants.delete(rowdy.id);
    const nearest = this.officers
      .filter((o) => !o.isStationDuty)
      .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0];
    if (nearest) {
      nearest.x = px + 3.2;
      nearest.z = pz + 2.4;
      nearest.yaw = Math.atan2(rowdy.x - nearest.x, rowdy.z - nearest.z);
    }
    this.gm.progression.adjustReputation(3);
    this.gm.progression.addXp(14, 'Called 100 Police Control Room');
    return {
      ok: true,
      message: `Dial 100: ${nearest?.name ?? 'Kovai Police'} arrived and detained ${rowdy.name}! (+3 Rep)`,
    };
  }

  public getRadarBlips(vehicles?: DrivableVehicleSystem): RadarBlipSnapshot[] {
    const blips: RadarBlipSnapshot[] = [];
    for (const o of this.officers) {
      if (o.isStationDuty) continue;
      blips.push({
        kind: 'police',
        x: o.x,
        z: o.z,
        alert: o.state === 'pursuing' || o.state === 'apprehending',
      });
    }
    if (vehicles) {
      for (const v of vehicles.getAllVehicles()) {
        if (v.kind === 'ambulance') {
          blips.push({
            kind: 'ambulance',
            x: v.x,
            z: v.z,
            alert: Boolean(v.ambulanceDispatch) || v.sirenActive,
          });
        }
      }
    }
    for (const c of this.combatants.values()) {
      if (c.state === 'fighting' || c.state === 'hit_react') {
        blips.push({
          kind: c.isRowdy ? 'rowdy' : 'combat',
          x: c.x,
          z: c.z,
          alert: true,
        });
      }
    }
    return blips;
  }

  public findNearestHospital(x: number, z: number) {
    let best = INDIAN_HOSPITALS[0];
    let bestDist = Infinity;
    for (const h of INDIAN_HOSPITALS) {
      const d = Math.hypot(h.centerX - x, h.centerZ - z);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  public findFreeBedInHospital(hospitalId: string) {
    const hosp = INDIAN_HOSPITALS.find((h) => h.id === hospitalId) ?? INDIAN_HOSPITALS[0];
    return hosp.beds.find((b) => !this.admittedBeds.has(b.bedId)) ?? null;
  }

  public admitPatientRecord(
    patientId: string,
    patientName: string,
    diagnosis: string,
    preferredHospitalId?: string,
    appearance?: { shirtColor?: number; skinTone?: number },
  ): { ok: boolean; hospitalName: string; bedLabel: string } {
    const hospOrder = preferredHospitalId
      ? [
          ...INDIAN_HOSPITALS.filter((h) => h.id === preferredHospitalId),
          ...INDIAN_HOSPITALS.filter((h) => h.id !== preferredHospitalId),
        ]
      : INDIAN_HOSPITALS;

    for (const hosp of hospOrder) {
      const freeBed = hosp.beds.find((b) => !this.admittedBeds.has(b.bedId));
      if (freeBed) {
        this.admittedBeds.set(freeBed.bedId, {
          bedId: freeBed.bedId,
          hospitalId: hosp.id,
          bedLabel: freeBed.label,
          patientId,
          patientName,
          diagnosis,
          worldX: freeBed.worldX,
          worldZ: freeBed.worldZ,
          bedYaw: freeBed.bedYaw,
          recoveryRemainingSec: 75,
          totalRecoverySec: 75,
          shirtColor: appearance?.shirtColor ?? 0x7ba8be,
          skinTone: appearance?.skinTone ?? 0xa8714e,
        });
        return { ok: true, hospitalName: hosp.name, bedLabel: freeBed.label };
      }
    }
    return { ok: false, hospitalName: INDIAN_HOSPITALS[0].name, bedLabel: 'Emergency Triage' };
  }

  public registerPlayerPunch(params: {
    targetId: string;
    targetName: string;
    source: 'ambient' | 'citizen';
    targetX: number;
    targetZ: number;
    playerX: number;
    playerZ: number;
    shirtColor?: number;
    skinTone?: number;
    seed?: number;
    damage?: number;
    vehicles?: DrivableVehicleSystem;
  }): {
    knockedDown: boolean;
    startedFight: boolean;
    policeAlerted: boolean;
    isHeavy: boolean;
    comboStep: number;
    rewardRs: number;
  } {
    if (params.damage === undefined) {
      this.playerPunchCombo = this.comboResetTimer > 0 ? (this.playerPunchCombo % 3) + 1 : 1;
      this.comboResetTimer = 1.6;
    }
    const comboStep = this.playerPunchCombo || 1;
    const isHeavy = params.damage === undefined && comboStep === 3;
    const dmg = params.damage ?? (isHeavy ? 42 : 25);
    let c = this.combatants.get(params.targetId);
    const wasNew = !c;
    if (!c) {
      c = {
        id: params.targetId,
        name: params.targetName,
        source: params.source,
        x: params.targetX,
        z: params.targetZ,
        yaw: Math.atan2(params.playerX - params.targetX, params.playerZ - params.targetZ),
        hp: 100,
        maxHp: 100,
        state: 'hit_react',
        anim: 'hit_react',
        stateTimer: 0.36,
        attackCooldown: 0.9,
        hitFlashTimer: 0.25,
        walkCycle: 0,
        speed: 0,
        shirtColor: params.shirtColor ?? 0x4a7ba8,
        skinTone: params.skinTone ?? 0xa8714e,
        seed: params.seed ?? 7,
        ambulanceDispatched: false,
      };
      this.combatants.set(params.targetId, c);
    }

    if (c.state === 'injured' || c.state === 'loaded_in_ambulance') {
      return {
        knockedDown: false,
        startedFight: false,
        policeAlerted: false,
        isHeavy,
        comboStep,
        rewardRs: 0,
      };
    }

    // Knockback away from player (heavy 3rd combo punch sends target further back)
    const kbDist = isHeavy ? 0.85 : 0.42;
    const dx = c.x - params.playerX;
    const dz = c.z - params.playerZ;
    const dist = Math.hypot(dx, dz) || 1;
    const kbX = c.x + (dx / dist) * kbDist;
    const kbZ = c.z + (dz / dist) * kbDist;
    if (!this.spatialIndex || !this.spatialIndex.isBlockedCircle(kbX, kbZ, 0.34)) {
      c.x = kbX;
      c.z = kbZ;
    }

    c.hp = Math.max(0, c.hp - dmg);
    c.hitFlashTimer = 0.28;
    c.yaw = Math.atan2(params.playerX - c.x, params.playerZ - c.z);

    let knockedDown = false;
    if (c.hp <= 0) {
      c.state = 'injured';
      c.anim = 'knockdown';
      c.speed = 0;
      c.stateTimer = 30;
      knockedDown = true;
      if (params.vehicles && !c.ambulanceDispatched) {
        const hosp = this.findNearestHospital(c.x, c.z);
        const disp = params.vehicles.dispatchAmbulanceTo(
          c.id,
          c.name,
          c.x,
          c.z,
          hosp.id,
          hosp.ambulanceBayPos.x,
          hosp.ambulanceBayPos.z,
        );
        if (disp) {
          c.ambulanceDispatched = true;
        }
      }
    } else {
      c.state = 'hit_react';
      c.anim = 'hit_react';
      c.stateTimer = 0.34;
      c.attackCooldown = Math.max(c.attackCooldown, 0.65);
    }

    let rewardRs = 0;
    let policeAlerted = false;
    if (c.isRowdy) {
      if (knockedDown) {
        rewardRs = 150;
        const clock = this.gm.time.getSnapshot();
        this.gm.economy.credit(
          rewardRs,
          `Protected Chai Adda from ${c.name}`,
          clock.day,
          clock.formattedTime,
          'Other',
        );
        this.gm.progression.adjustReputation(4);
        this.gm.progression.addXp(18, `Subdued ${c.name}`);
        this.pendingRowdySubduedEvent = { rewardRs, name: c.name };
      }
    } else {
      policeAlerted = this.raiseIncident(
        'fighting',
        `Public street fighting with ${params.targetName}`,
        400,
        15,
        params.playerX,
        params.playerZ,
      );
    }

    return { knockedDown, startedFight: wasNew, policeAlerted, isHeavy, comboStep, rewardRs };
  }

  public registerAccident(
    ev: VehicleAccidentEvent,
    playerX: number,
    playerZ: number,
    hitPedInfo?: {
      name: string;
      source: 'ambient' | 'citizen';
      shirtColor?: number;
      skinTone?: number;
      seed?: number;
    },
    vehicles?: DrivableVehicleSystem,
    licenceCheck?: { extraFineRs: number; statusLabel: string },
  ): { policeAlerted: boolean; ambulanceDispatched: boolean } {
    let ambulanceDispatched = false;
    if (ev.hitPedestrianId && hitPedInfo) {
      const pid = ev.hitPedestrianId;
      const hosp = this.findNearestHospital(ev.x, ev.z);
      this.combatants.set(pid, {
        id: pid,
        name: hitPedInfo.name,
        source: hitPedInfo.source,
        x: ev.x,
        z: ev.z,
        yaw: 0,
        hp: 0,
        maxHp: 100,
        state: 'injured',
        anim: 'knockdown',
        stateTimer: 35,
        attackCooldown: 0,
        hitFlashTimer: 0.4,
        walkCycle: 0,
        speed: 0,
        shirtColor: hitPedInfo.shirtColor ?? 0x4a7ba8,
        skinTone: hitPedInfo.skinTone ?? 0xa8714e,
        seed: hitPedInfo.seed ?? 11,
        ambulanceDispatched: true,
      });
      if (vehicles) {
        const disp = vehicles.dispatchAmbulanceTo(
          pid,
          hitPedInfo.name,
          ev.x,
          ev.z,
          hosp.id,
          hosp.ambulanceBayPos.x,
          hosp.ambulanceBayPos.z,
        );
        ambulanceDispatched = Boolean(disp);
      }
    }

    const extraFine = licenceCheck?.extraFineRs ?? 0;
    const fine = (ev.hitPedestrianId ? 500 : 250) + extraFine;
    const baseReason = ev.hitPedestrianId
      ? `Road accident involving pedestrian (${hitPedInfo?.name ?? 'Citizen'})`
      : 'Reckless vehicle collision on Kovai Nagar road';
    const reason =
      extraFine > 0 && licenceCheck
        ? `${baseReason} + ${licenceCheck.statusLabel}`
        : baseReason;
    const policeAlerted = this.raiseIncident('accident', reason, fine, 15, playerX, playerZ);
    return { policeAlerted, ambulanceDispatched };
  }

  private raiseIncident(
    kind: IncidentKind,
    reason: string,
    fineAmount: number,
    jailSeconds: number,
    px: number,
    pz: number,
  ): boolean {
    if (this.jailState.isJailed) return false;
    if (!this.activeIncident || fineAmount > this.activeIncident.fineAmount) {
      this.activeIncident = {
        kind,
        reason,
        fineAmount,
        jailSeconds,
        timerSec: 45,
      };
    } else {
      this.activeIncident.timerSec = 45;
    }

    // Dispatch nearest 2 patrolling officers to pursue player
    const sorted = this.officers
      .filter((o) => !o.isStationDuty)
      .sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));

    let alerted = false;
    for (let i = 0; i < Math.min(2, sorted.length); i++) {
      const off = sorted[i];
      const dist = Math.hypot(off.x - px, off.z - pz);
      if (dist <= 95 || i === 0) {
        off.state = 'pursuing';
        alerted = true;
      }
    }
    return alerted;
  }

  public payFine(): { ok: boolean; message: string } {
    const enc = this.pendingEncounter;
    if (!enc) return { ok: false, message: 'No active police challan.' };

    const clock = this.gm.time.getSnapshot();
    const cash = this.gm.economy.getBalance();
    const bank = this.gm.economy.getBankBalance();

    if (cash >= enc.fineAmount) {
      this.gm.economy.debit(
        enc.fineAmount,
        `Police Fine: ${enc.reason}`,
        clock.day,
        clock.formattedTime,
        'Other',
      );
    } else if (cash + bank >= enc.fineAmount) {
      const fromBank = enc.fineAmount - cash;
      if (cash > 0) {
        this.gm.economy.debit(cash, `Police Fine (Cash): ${enc.reason}`, clock.day, clock.formattedTime, 'Other');
      }
      this.gm.economy.withdrawFromBank(fromBank, clock.day, clock.formattedTime);
      this.gm.economy.debit(fromBank, `Police Fine (Bank): ${enc.reason}`, clock.day, clock.formattedTime, 'Other');
    } else {
      return {
        ok: false,
        message: `Insufficient funds (need ₹${enc.fineAmount}). Choose Go to Jail instead.`,
      };
    }

    this.clearWantedState();
    this.encounterCooldownSec = 4.0;
    return {
      ok: true,
      message: `Paid ₹${enc.fineAmount} fine to ${enc.officerName}. Keep peace on Kovai Nagar roads!`,
    };
  }

  public beginPoliceJeepArrest(): {
    ok: boolean;
    stationSpot: { x: number; z: number; yaw: number };
    sentenceSec: number;
    reason: string;
    message: string;
  } {
    const enc = this.pendingEncounter;
    const totalSeconds = enc?.jailSeconds ?? 15;
    const reason = enc?.reason ?? 'Disorderly conduct';

    this.pendingEncounter = null;
    this.activeIncident = null;
    this.combatants.clear();
    this.gm.progression.adjustReputation(-3);
    this.jailState = {
      isJailed: true,
      phase: 'arrest_pickup',
      remainingSeconds: totalSeconds,
      totalSeconds,
      reason,
    };
    this.returnOfficersToPatrol();

    return {
      ok: true,
      stationSpot: { ...INDIAN_POLICE_STATION.jeepSpot },
      sentenceSec: totalSeconds,
      reason,
      message: 'Arrested! TN-38 Police Patrol Jeep arriving to transport you to B-2 Lockup.',
    };
  }

  public advancePoliceCustodyPhase(phase: JailCustodyPhase): void {
    if (!this.jailState.isJailed) return;
    this.jailState.phase = phase;
  }

  public goToJail(): {
    ok: boolean;
    jailPos: { x: number; z: number; yaw: number };
    sentenceSec: number;
    message: string;
  } {
    const enc = this.pendingEncounter;
    const totalSeconds = enc?.jailSeconds ?? 15;
    const reason = enc?.reason ?? 'Disorderly conduct';

    this.pendingEncounter = null;
    this.activeIncident = null;
    this.gm.progression.adjustReputation(-3);
    this.jailState = {
      isJailed: true,
      phase: 'in_cell',
      remainingSeconds: totalSeconds,
      totalSeconds,
      reason,
    };
    this.returnOfficersToPatrol();

    return {
      ok: true,
      jailPos: { ...INDIAN_POLICE_STATION.jailCellPos },
      sentenceSec: totalSeconds,
      message: `Locked in B-2 Police Station Cell (${totalSeconds}s sentence).`,
    };
  }

  public serveJailSentenceFast(): { released: boolean; releasePos: { x: number; z: number; yaw: number } } {
    if (!this.jailState.isJailed) {
      return { released: false, releasePos: INDIAN_POLICE_STATION.releasePos };
    }
    this.jailState.isJailed = false;
    this.jailState.phase = 'in_cell';
    this.jailState.remainingSeconds = 0;
    this.gm.time.skipMinutes(120);
    this.encounterCooldownSec = 4.0;
    return { released: true, releasePos: { ...INDIAN_POLICE_STATION.releasePos } };
  }

  private clearWantedState(): void {
    this.pendingEncounter = null;
    this.activeIncident = null;
    this.returnOfficersToPatrol();
  }

  private returnOfficersToPatrol(): void {
    for (const o of this.officers) {
      o.state = o.isStationDuty ? 'station_duty' : 'patrol';
      o.anim = o.isStationDuty ? 'idle' : 'police_patrol';
    }
  }

  public treatPlayerAtHospital(hospitalId: string): { ok: boolean; cost: number; message: string } {
    const hosp = INDIAN_HOSPITALS.find((h) => h.id === hospitalId) ?? INDIAN_HOSPITALS[0];
    const isGov = hosp.id === 'hosp_kovai_general';
    const cost = isGov ? 0 : 50;
    if (cost > 0 && !this.gm.economy.canAfford(cost)) {
      return { ok: false, cost, message: `Need ₹${cost} for OPD treatment at ${hosp.name}.` };
    }
    if (cost > 0) {
      const clock = this.gm.time.getSnapshot();
      this.gm.economy.debit(cost, `Medical Treatment at ${hosp.name}`, clock.day, clock.formattedTime, 'Other');
    }
    this.playerHp = 100;
    return {
      ok: true,
      cost,
      message: `${hosp.name}: Treated & healed to 100% HP (${cost === 0 ? 'Free Gov Care' : `₹${cost}`}).`,
    };
  }

  private isBlockedForOfficer(x: number, z: number, vehicles?: DrivableVehicleSystem): boolean {
    if (this.spatialIndex?.isBlockedCircle(x, z, 0.36)) return true;
    if (vehicles) {
      for (const v of vehicles.getAllVehicles()) {
        if (resolveCircleVsVehicleObb(x, z, 0.42, v).collided) return true;
      }
    }
    return false;
  }

  private steerOfficerClear(
    o: InternalOfficer,
    desiredYaw: number,
    vehicles?: DrivableVehicleSystem,
  ): number {
    const clearAt = (yaw: number): boolean => {
      const sx = Math.sin(yaw);
      const sz = Math.cos(yaw);
      return (
        !this.isBlockedForOfficer(o.x + sx * 0.9, o.z + sz * 0.9, vehicles) &&
        !this.isBlockedForOfficer(o.x + sx * 1.75, o.z + sz * 1.75, vehicles)
      );
    };
    if (clearAt(desiredYaw)) return desiredYaw;
    for (const off of [0.5, -0.5, 0.95, -0.95, 1.38, -1.38]) {
      if (clearAt(desiredYaw + off)) return desiredYaw + off;
    }
    return desiredYaw;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    isDriving: boolean,
    vehicles?: DrivableVehicleSystem,
  ): PoliceAndMedicalEvents {
    const events: PoliceAndMedicalEvents = {
      playerDamagedAmount: 0,
      playerHospitalized: false,
      encounterOpened: null,
      ambulanceDispatched: null,
      patientAdmitted: null,
      jailReleased: false,
      policeWhistleTriggered: false,
      rowdySpawned: this.pendingRowdySpawnEvent,
      rowdySubdued: this.pendingRowdySubduedEvent,
    };
    this.pendingRowdySpawnEvent = null;
    this.pendingRowdySubduedEvent = null;

    const stepDt = Math.max(0, Math.min(dt, 0.1));
    this.encounterCooldownSec = Math.max(0, this.encounterCooldownSec - stepDt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - stepDt);
    if (this.comboResetTimer === 0) {
      this.playerPunchCombo = 0;
    }

    // Periodic Rowdy Troublemaker event near Chai Adda when shop is open
    const shopOpen = this.gm.time.getSnapshot().isShopOpen;
    if (shopOpen && !this.jailState.isJailed && !isDriving && !this.getActiveRowdy()) {
      this.rowdySpawnCooldown -= stepDt;
      if (this.rowdySpawnCooldown <= 0) {
        this.rowdySpawnCooldown = 110;
        const spawned = this.spawnRowdyNearShop();
        if (spawned.ok) {
          events.rowdySpawned = { name: spawned.name };
        }
      }
    }

    // 1. Update Jail Countdown once inside the lockup cell (never count down while riding in the jeep!)
    if (this.jailState.isJailed && (this.jailState.phase ?? 'in_cell') === 'in_cell') {
      this.jailState.remainingSeconds = Math.max(0, this.jailState.remainingSeconds - stepDt);
      if (this.jailState.remainingSeconds <= 0) {
        this.jailState.isJailed = false;
        this.encounterCooldownSec = 4.0;
        events.jailReleased = true;
      }
    }

    // 2. Process Ambulance Hospital Admissions
    if (vehicles) {
      const admissions = vehicles.consumeAmbulanceAdmissions();
      for (const adm of admissions) {
        const comp = this.combatants.get(adm.patientId);
        const hosp = INDIAN_HOSPITALS.find((h) => h.id === adm.hospitalId) ?? INDIAN_HOSPITALS[0];
        const res = this.admitPatientRecord(
          adm.patientId,
          adm.patientName,
          'Emergency Ambulance Trauma Care',
          hosp.id,
          comp ? { shirtColor: comp.shirtColor, skinTone: comp.skinTone } : undefined,
        );
        if (comp) {
          this.combatants.delete(adm.patientId);
        }
        if (res.ok) {
          events.patientAdmitted = {
            patientName: adm.patientName,
            hospitalName: res.hospitalName,
            bedLabel: res.bedLabel,
          };
        }
      }
    }

    // 3. Tick admitted hospital patients recovery -> discharge
    for (const [bedId, rec] of this.admittedBeds.entries()) {
      rec.recoveryRemainingSec -= stepDt;
      if (rec.recoveryRemainingSec <= 0) {
        this.admittedBeds.delete(bedId);
      }
    }

    // 4. Update Fighting / Injured Combatant NPCs
    for (const [id, c] of this.combatants.entries()) {
      c.hitFlashTimer = Math.max(0, c.hitFlashTimer - stepDt);

      if (c.state === 'injured') {
        c.speed = 0;
        c.anim = 'knockdown';
        c.stateTimer -= stepDt;
        // If ambulance is currently loading this patient, mark loaded
        if (vehicles) {
          for (const v of vehicles.getAllVehicles()) {
            if (v.ambulanceDispatch?.patientId === id && v.ambulanceDispatch.phase === 'loading') {
              c.state = 'loaded_in_ambulance';
              break;
            }
          }
        }
        if (c.stateTimer <= 0 && !c.ambulanceDispatched) {
          this.combatants.delete(id);
        }
        continue;
      }

      if (c.state === 'loaded_in_ambulance') {
        c.speed = 0;
        continue;
      }

      if (c.state === 'hit_react') {
        c.stateTimer -= stepDt;
        c.speed = 0;
        c.anim = 'hit_react';
        if (c.stateTimer <= 0) {
          c.state = 'fighting';
          c.anim = 'fight_idle';
        }
        continue;
      }

      // Fighting back against player!
      const dx = playerX - c.x;
      const dz = playerZ - c.z;
      const dist = Math.hypot(dx, dz);
      c.yaw = lerpAngle(c.yaw, Math.atan2(dx, dz), 10 * stepDt);
      c.attackCooldown = Math.max(0, c.attackCooldown - stepDt);

      if (dist > 28 || this.jailState.isJailed) {
        // Player ran far away or got jailed -> disengage fight
        this.combatants.delete(id);
        continue;
      }

      if (dist > 1.48) {
        const chaseSpeed = 3.15;
        c.speed = chaseSpeed;
        c.walkCycle += chaseSpeed * stepDt * 3.0;
        c.anim = 'run';
        const nx = c.x + Math.sin(c.yaw) * chaseSpeed * stepDt;
        const nz = c.z + Math.cos(c.yaw) * chaseSpeed * stepDt;
        if (!this.spatialIndex || !this.spatialIndex.isBlockedCircle(nx, nz, 0.34)) {
          c.x = nx;
          c.z = nz;
        }
      } else {
        c.speed = 0;
        if (c.attackCooldown <= 0 && !isDriving) {
          c.attackCooldown = 1.05;
          const roll = Math.random();
          c.anim = roll < 0.42 ? 'punch_left' : roll < 0.84 ? 'punch_right' : 'kick';
          c.stateTimer = 0.42;
          const dmg = this.playerBlocking ? 2 : 9;
          this.playerHp = Math.max(0, this.playerHp - dmg);
          events.playerDamagedAmount += dmg;
          if (this.playerHp <= 0) {
            this.playerHp = 100;
            this.combatants.clear();
            this.clearWantedState();
            events.playerHospitalized = true;
            break;
          }
        } else if (c.stateTimer > 0) {
          c.stateTimer -= stepDt;
        } else {
          c.anim = 'fight_idle';
        }
      }
    }

    // 5. Update Active Incident & Patrolling Indian Police Officers
    if (this.activeIncident) {
      this.activeIncident.timerSec -= stepDt;
      if (this.activeIncident.timerSec <= 0 && !this.pendingEncounter) {
        this.clearWantedState();
      }
    }

    for (const o of this.officers) {
      if (o.isStationDuty) {
        o.speed = 0;
        o.anim = 'idle';
        continue;
      }

      if (o.state === 'pursuing' && this.activeIncident && !this.pendingEncounter && !this.jailState.isJailed) {
        const dx = playerX - o.x;
        const dz = playerZ - o.z;
        const dist = Math.hypot(dx, dz);
        o.yaw = lerpAngle(o.yaw, Math.atan2(dx, dz), 9 * stepDt);

        if (dist <= 2.3 && this.encounterCooldownSec <= 0) {
          o.speed = 0;
          o.state = 'apprehending';
          o.anim = 'police_halt';
          const totalFunds = this.gm.economy.getBalance() + this.gm.economy.getBankBalance();
          const snap: PoliceEncounterSnapshot = {
            incidentKind: this.activeIncident.kind,
            reason: this.activeIncident.reason,
            fineAmount: this.activeIncident.fineAmount,
            jailSeconds: this.activeIncident.jailSeconds,
            officerName: o.name,
            officerRank: o.rank,
            canAffordFine: totalFunds >= this.activeIncident.fineAmount,
          };
          this.pendingEncounter = snap;
          events.encounterOpened = snap;
          events.policeWhistleTriggered = true;
        } else if (dist > 2.3) {
          const runSpeed = 4.65;
          o.speed = runSpeed;
          o.walkCycle += runSpeed * stepDt * 2.8;
          o.anim = 'run';
          const steeredYaw = this.steerOfficerClear(o, Math.atan2(dx, dz), vehicles);
          o.yaw = lerpAngle(o.yaw, steeredYaw, 10 * stepDt);
          const nx = o.x + Math.sin(o.yaw) * runSpeed * stepDt;
          const nz = o.z + Math.cos(o.yaw) * runSpeed * stepDt;
          if (!this.isBlockedForOfficer(nx, nz, vehicles)) {
            o.x = nx;
            o.z = nz;
          } else if (!this.isBlockedForOfficer(nx, o.z, vehicles)) {
            o.x = nx;
          } else if (!this.isBlockedForOfficer(o.x, nz, vehicles)) {
            o.z = nz;
          }
        }
      } else if (o.state === 'apprehending' && this.pendingEncounter) {
        o.speed = 0;
        o.anim = 'police_halt';
        o.yaw = lerpAngle(o.yaw, Math.atan2(playerX - o.x, playerZ - o.z), 8 * stepDt);
      } else {
        // Real-time road & sidewalk patrol with smooth vehicle/obstacle avoidance steering
        o.state = 'patrol';
        o.anim = 'police_patrol';
        const wp = o.route[o.wpIdx % o.route.length];
        const dx = wp.x - o.x;
        const dz = wp.z - o.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.75) {
          o.wpIdx = (o.wpIdx + 1) % o.route.length;
        } else {
          const patrolSpeed = 1.45;
          o.speed = patrolSpeed;
          o.walkCycle += patrolSpeed * stepDt * 2.7;
          const steeredYaw = this.steerOfficerClear(o, Math.atan2(dx, dz), vehicles);
          o.yaw = lerpAngle(o.yaw, steeredYaw, 8.5 * stepDt);
          const nx = o.x + Math.sin(o.yaw) * patrolSpeed * stepDt;
          const nz = o.z + Math.cos(o.yaw) * patrolSpeed * stepDt;
          if (!this.isBlockedForOfficer(nx, nz, vehicles)) {
            o.x = nx;
            o.z = nz;
          } else if (!this.isBlockedForOfficer(nx, o.z, vehicles)) {
            o.x = nx;
          } else if (!this.isBlockedForOfficer(o.x, nz, vehicles)) {
            o.z = nz;
          } else {
            o.wpIdx = (o.wpIdx + 1) % o.route.length;
          }
        }
      }
    }

    return events;
  }
}
