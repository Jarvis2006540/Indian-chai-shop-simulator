import { INDIAN_HOSPITALS } from './civicFacilities';
import type { PoliceAndMedicalSystem } from './policeAndMedical';
import type { GameManager } from './Services';
import type { VehicleKind } from './vehicles';

export type EmergencyDutyKind = 'ambulance' | 'police';

export type EmergencyCalloutPhase = 'to_patient' | 'loading' | 'to_hospital' | 'to_suspect';

export interface EmergencyCalloutState {
  id: string;
  kind: EmergencyDutyKind;
  phase: EmergencyCalloutPhase;
  patientName: string;
  incidentTitle: string;
  targetX: number;
  targetZ: number;
  hospitalId?: string;
  hospitalName?: string;
  phaseTimerSec: number;
  rewardRs: number;
  xpReward: number;
}

export interface EmergencyMissionHudState {
  dutyActive: boolean;
  dutyKind: EmergencyDutyKind | null;
  phase: EmergencyCalloutPhase | null;
  title: string;
  subtitle: string;
  targetX: number;
  targetZ: number;
  distanceM: number;
  rewardRs: number;
  missionsCompleted: number;
}

const AMBULANCE_INCIDENTS = [
  { name: 'Ramasamy', title: 'Sunstroke near Town Hall', x: -55.0, z: 12.0, reward: 400 },
  { name: 'Deepika', title: 'Sports Sprain at PSG Tech', x: 52.0, z: -26.0, reward: 360 },
  { name: 'Muthuvel', title: 'Chest Pain at Gandhipuram', x: 10.0, z: -96.0, reward: 480 },
  { name: 'Lakshmi', title: 'Fainted Commuter at Bus Stand', x: -8.0, z: -94.0, reward: 380 },
  { name: 'Santhosh', title: 'Fall Injury at IT Corridor', x: 96.0, z: 22.0, reward: 460 },
] as const;

const POLICE_CALLOUTS = [
  { name: 'Brawl Gang', title: 'Market Street Brawl', x: -58.0, z: -8.0, reward: 320 },
  { name: 'Speeding Bike', title: 'Reckless Driving near Bridge', x: 32.0, z: -18.0, reward: 350 },
  { name: 'Trespasser', title: 'Disturbance at Bus Hub', x: -24.0, z: -92.0, reward: 300 },
  { name: 'Blackmarketer', title: 'Touting near Shanthi Theatre', x: -135.0, z: 15.0, reward: 390 },
  { name: 'Street Fight', title: 'Late Brawl in IT Park', x: 92.0, z: -14.0, reward: 420 },
] as const;

export interface EmergencyTickEvents {
  completedMessage: string | null;
  phaseAnnouncement: string | null;
}

/**
 * Manages interactive 108 Ambulance rescue missions and Kovai Police Patrol intercepts
 * while the player drives an emergency vehicle (`ambulance` or `police_jeep`).
 */
export class EmergencyMissionSystem {
  private readonly gm: GameManager;
  private dutyKind: EmergencyDutyKind | null = null;
  private activeCallout: EmergencyCalloutState | null = null;
  private calloutSeq = 0;
  private missionsCompleted = 0;
  private nextCalloutCooldown = 0;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public reset(): void {
    this.dutyKind = null;
    this.activeCallout = null;
    this.calloutSeq = 0;
    this.missionsCompleted = 0;
    this.nextCalloutCooldown = 0;
  }

  public isDutyActive(): boolean {
    return this.dutyKind !== null;
  }

  public getDutyKind(): EmergencyDutyKind | null {
    return this.dutyKind;
  }

  public getActiveCallout(): EmergencyCalloutState | null {
    return this.activeCallout ? { ...this.activeCallout } : null;
  }

  public toggleDuty(
    vehicleKind: VehicleKind | null,
    playerX: number,
    playerZ: number,
  ): { ok: boolean; active: boolean; message: string } {
    if (this.dutyKind !== null) {
      const prev = this.dutyKind;
      this.dutyKind = null;
      this.activeCallout = null;
      return {
        ok: true,
        active: false,
        message: `${prev === 'ambulance' ? '108 Ambulance' : 'Police Patrol'} duty ended.`,
      };
    }

    if (vehicleKind !== 'ambulance' && vehicleKind !== 'police_jeep') {
      return {
        ok: false,
        active: false,
        message: 'Board a 108 Ambulance or TN Police Jeep first to go On-Duty [T].',
      };
    }

    this.dutyKind = vehicleKind === 'ambulance' ? 'ambulance' : 'police';
    this.spawnNextCallout(playerX, playerZ);
    return {
      ok: true,
      active: true,
      message:
        this.dutyKind === 'ambulance'
          ? `108 Duty Active: ${this.activeCallout?.incidentTitle}!`
          : `Police Patrol Duty Active: ${this.activeCallout?.incidentTitle}!`,
    };
  }

  public spawnNextCallout(playerX = 0, playerZ = 0): EmergencyCalloutState | null {
    if (!this.dutyKind) return null;
    this.calloutSeq += 1;

    if (this.dutyKind === 'ambulance') {
      const pick = AMBULANCE_INCIDENTS[(this.calloutSeq - 1) % AMBULANCE_INCIDENTS.length];
      // Pick destination if somehow already right on top of pick
      const alt =
        Math.hypot(pick.x - playerX, pick.z - playerZ) < 15
          ? AMBULANCE_INCIDENTS[this.calloutSeq % AMBULANCE_INCIDENTS.length]
          : pick;
      this.activeCallout = {
        id: `amb_call_${this.calloutSeq}`,
        kind: 'ambulance',
        phase: 'to_patient',
        patientName: alt.name,
        incidentTitle: alt.title,
        targetX: alt.x,
        targetZ: alt.z,
        phaseTimerSec: 0,
        rewardRs: alt.reward,
        xpReward: 28,
      };
      return this.getActiveCallout();
    }

    const pick = POLICE_CALLOUTS[(this.calloutSeq - 1) % POLICE_CALLOUTS.length];
    const alt =
      Math.hypot(pick.x - playerX, pick.z - playerZ) < 15
        ? POLICE_CALLOUTS[this.calloutSeq % POLICE_CALLOUTS.length]
        : pick;
    this.activeCallout = {
      id: `pol_call_${this.calloutSeq}`,
      kind: 'police',
      phase: 'to_suspect',
      patientName: alt.name,
      incidentTitle: alt.title,
      targetX: alt.x,
      targetZ: alt.z,
      phaseTimerSec: 0,
      rewardRs: alt.reward,
      xpReward: 24,
    };
    return this.getActiveCallout();
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    vehicleSpeed: number,
    drivenKind: VehicleKind | null,
    pmSystem?: PoliceAndMedicalSystem,
  ): EmergencyTickEvents {
    const out: EmergencyTickEvents = { completedMessage: null, phaseAnnouncement: null };
    if (!this.dutyKind) return out;

    // Exit duty gracefully if player switched out of emergency vehicles completely (Wait: stepping out briefly to check patient or staying out?)
    // Keep duty active briefly while player steps out or drives emergency vehicle, only cancel if driving a non-emergency vehicle
    if (drivenKind !== null && drivenKind !== 'ambulance' && drivenKind !== 'police_jeep') {
      this.dutyKind = null;
      this.activeCallout = null;
      out.phaseAnnouncement = 'Emergency duty cancelled (non-emergency vehicle).';
      return out;
    }

    const stepDt = Math.max(0, Math.min(dt, 0.1));
    if (!this.activeCallout) {
      this.nextCalloutCooldown -= stepDt;
      if (this.nextCalloutCooldown <= 0) {
        const spawned = this.spawnNextCallout(playerX, playerZ);
        if (spawned) {
          out.phaseAnnouncement = `New Dispatch: ${spawned.incidentTitle}`;
        }
      }
      return out;
    }

    const c = this.activeCallout;
    const dist = Math.hypot(c.targetX - playerX, c.targetZ - playerZ);

    if (c.kind === 'ambulance') {
      if (c.phase === 'to_patient') {
        if (dist <= 6.8 && Math.abs(vehicleSpeed) <= 5.5) {
          c.phase = 'loading';
          c.phaseTimerSec = 2.0;
          out.phaseAnnouncement = `Loading ${c.patientName} onto 108 stretcher...`;
        }
      } else if (c.phase === 'loading') {
        c.phaseTimerSec -= stepDt;
        if (c.phaseTimerSec <= 0) {
          const nearestHosp =
            [...INDIAN_HOSPITALS].sort(
              (a, b) =>
                Math.hypot(a.ambulanceBayPos.x - playerX, a.ambulanceBayPos.z - playerZ) -
                Math.hypot(b.ambulanceBayPos.x - playerX, b.ambulanceBayPos.z - playerZ),
            )[0] ?? INDIAN_HOSPITALS[0];
          c.phase = 'to_hospital';
          c.hospitalId = nearestHosp.id;
          c.hospitalName = nearestHosp.name;
          c.targetX = nearestHosp.ambulanceBayPos.x;
          c.targetZ = nearestHosp.ambulanceBayPos.z;
          out.phaseAnnouncement = `Rush ${c.patientName} to ${nearestHosp.name} ER Bay!`;
        }
      } else if (c.phase === 'to_hospital') {
        if (dist <= 7.2 && Math.abs(vehicleSpeed) <= 6.0) {
          const hospId = c.hospitalId ?? INDIAN_HOSPITALS[0].id;
          const hospName = c.hospitalName ?? INDIAN_HOSPITALS[0].name;
          let bedText = 'Emergency Ward';
          if (pmSystem) {
            const adm = pmSystem.admitPatientRecord(c.id, c.patientName, c.incidentTitle, hospId);
            if (adm.ok) {
              bedText = adm.bedLabel;
            }
          }
          const clock = this.gm.time.getSnapshot();
          this.gm.economy.credit(
            c.rewardRs,
            `108 Rescue Duty: ${c.patientName} -> ${hospName}`,
            clock.day,
            clock.formattedTime,
            'Other',
          );
          this.gm.progression.addXp(c.xpReward, `108 Ambulance Duty (${c.patientName})`);
          this.gm.progression.adjustReputation(3);
          this.missionsCompleted += 1;
          out.completedMessage = `Patient ${c.patientName} admitted to ${hospName} (${bedText})! +₹${c.rewardRs} & +3 Rep`;
          this.activeCallout = null;
          this.nextCalloutCooldown = 4.0;
        }
      }
      return out;
    }

    // Police Patrol Callout
    if (c.phase === 'to_suspect' && dist <= 7.5 && Math.abs(vehicleSpeed) <= 7.5) {
      const clock = this.gm.time.getSnapshot();
      this.gm.economy.credit(
        c.rewardRs,
        `Kovai Police Duty: ${c.incidentTitle}`,
        clock.day,
        clock.formattedTime,
        'Other',
      );
      this.gm.progression.addXp(c.xpReward, `Police Patrol Intercept (${c.incidentTitle})`);
      this.gm.progression.adjustReputation(3);
      this.missionsCompleted += 1;
      out.completedMessage = `Resolved: ${c.incidentTitle} (${c.patientName} detained)! +₹${c.rewardRs} & +3 Rep`;
      this.activeCallout = null;
      this.nextCalloutCooldown = 4.0;
    }

    return out;
  }

  public getHudState(playerX: number, playerZ: number): EmergencyMissionHudState {
    if (!this.dutyKind) {
      return {
        dutyActive: false,
        dutyKind: null,
        phase: null,
        title: '',
        subtitle: '',
        targetX: 0,
        targetZ: 0,
        distanceM: 0,
        rewardRs: 0,
        missionsCompleted: this.missionsCompleted,
      };
    }

    if (!this.activeCallout) {
      return {
        dutyActive: true,
        dutyKind: this.dutyKind,
        phase: null,
        title: this.dutyKind === 'ambulance' ? '108 Dispatch Standing By' : 'Police Control Standing By',
        subtitle: 'Awaiting next Kovai Nagar callout...',
        targetX: playerX,
        targetZ: playerZ,
        distanceM: 0,
        rewardRs: 0,
        missionsCompleted: this.missionsCompleted,
      };
    }

    const c = this.activeCallout;
    const distanceM = Math.round(Math.hypot(c.targetX - playerX, c.targetZ - playerZ));
    let title = c.incidentTitle;
    let subtitle = '';
    if (c.kind === 'ambulance') {
      if (c.phase === 'to_patient') {
        title = `108 Callout: ${c.patientName}`;
        subtitle = `${c.incidentTitle} · ${distanceM}m away`;
      } else if (c.phase === 'loading') {
        title = `Loading ${c.patientName}...`;
        subtitle = `Securing stretcher (${c.phaseTimerSec.toFixed(1)}s)`;
      } else {
        title = `Transport to ${c.hospitalName ?? 'Hospital'}`;
        subtitle = `Drive into Red ER Bay · ${distanceM}m away`;
      }
    } else {
      title = `Patrol Alert: ${c.incidentTitle}`;
      subtitle = `Intercept ${c.patientName} · ${distanceM}m away`;
    }

    return {
      dutyActive: true,
      dutyKind: this.dutyKind,
      phase: c.phase,
      title,
      subtitle,
      targetX: c.targetX,
      targetZ: c.targetZ,
      distanceM,
      rewardRs: c.rewardRs,
      missionsCompleted: this.missionsCompleted,
    };
  }
}
