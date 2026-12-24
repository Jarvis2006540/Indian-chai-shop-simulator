import * as THREE from 'three';
import type { IndoorRoleNpcSpec } from '../core/buildingInteriorNpcs';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';

export interface IndoorRoleNpcActor {
  spec: IndoorRoleNpcSpec;
  rig: ArticulatedHumanInstance;
  buildingX: number;
  buildingZ: number;
  facingYaw: number;
  lx: number;
  lz: number;
  yaw: number;
  walkCycle: number;
  toEnd: boolean;
  pauseTimer: number;
}

export class RoleBadgeCache {
  private readonly mats = new Map<string, THREE.SpriteMaterial>();
  private readonly texs: THREE.Texture[] = [];

  public getMaterial(label: string, colorHex: string): THREE.SpriteMaterial {
    const key = `${label}|${colorHex}`;
    const existing = this.mats.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 56;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(12, 18, 28, 0.88)';
    ctx.fillRect(6, 6, 244, 44);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 44);
    ctx.fillStyle = colorHex;
    ctx.fillRect(6, 6, 12, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), 134, 29);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.texs.push(tex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    this.mats.set(key, mat);
    return mat;
  }

  public dispose(): void {
    for (const m of this.mats.values()) m.dispose();
    this.mats.clear();
    for (const t of this.texs) t.dispose();
    this.texs.length = 0;
  }
}

export function spawnIndoorRoleNpcCluster(
  parent: THREE.Group,
  buildingX: number,
  buildingZ: number,
  facingYaw: number,
  specs: readonly IndoorRoleNpcSpec[],
  badges: RoleBadgeCache,
  outActors: IndoorRoleNpcActor[],
): void {
  for (const s of specs) {
    const rig = createArticulatedHuman({
      targetHeight: 1.66 + ((s.seed % 5) - 2) * 0.025,
      shirtColor: s.shirtColor,
      skinColor: s.skinColor,
      accessory: s.accessory,
      seed: s.seed,
    });
    const badge = new THREE.Sprite(badges.getMaterial(s.roleLabel, s.badgeColor));
    badge.scale.set(1.36, 0.3, 1);
    badge.position.set(0, 2.02, 0);
    badge.userData.noMerge = true;
    rig.root.add(badge);
    rig.root.position.set(s.x1, s.floorY, s.z1);
    const initYaw =
      s.x2 !== undefined && s.z2 !== undefined
        ? Math.atan2(s.x2 - s.x1, s.z2 - s.z1)
        : 0;
    rig.root.rotation.y = initYaw;
    rig.root.userData.noMerge = true;
    parent.add(rig.root);

    outActors.push({
      spec: s,
      rig,
      buildingX,
      buildingZ,
      facingYaw,
      lx: s.x1,
      lz: s.z1,
      yaw: initYaw,
      walkCycle: (s.seed % 10) * 0.6,
      toEnd: true,
      pauseTimer: (s.seed % 4) * 0.7,
    });
  }
}

export function updateIndoorRoleNpcActors(
  actors: readonly IndoorRoleNpcActor[],
  dt: number,
  tSec: number,
  playerX: number,
  playerZ: number,
  maxDist = 54,
): void {
  const maxDistSq = maxDist * maxDist;
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const bdx = a.buildingX - playerX;
    const bdz = a.buildingZ - playerZ;
    const nearBuilding = bdx * bdx + bdz * bdz <= maxDistSq;
    a.rig.root.visible = nearBuilding;
    if (!nearBuilding) continue;

    const s = a.spec;
    const hasPatrol = s.x2 !== undefined && s.z2 !== undefined;
    const cosY = Math.cos(a.facingYaw);
    const sinY = Math.sin(a.facingYaw);
    const wx = a.buildingX + a.lx * cosY + a.lz * sinY;
    const wz = a.buildingZ - a.lx * sinY + a.lz * cosY;
    const distPlayer = Math.hypot(playerX - wx, playerZ - wz);

    let isMoving = false;
    let targetYaw = a.yaw;

    if (distPlayer < 2.6) {
      const worldYaw = Math.atan2(playerX - wx, playerZ - wz);
      targetYaw = Math.atan2(Math.sin(worldYaw - a.facingYaw), Math.cos(worldYaw - a.facingYaw));
    } else if (hasPatrol) {
      if (a.pauseTimer > 0) {
        a.pauseTimer = Math.max(0, a.pauseTimer - dt);
      } else {
        const tx = a.toEnd ? s.x2! : s.x1;
        const tz = a.toEnd ? s.z2! : s.z1;
        const dx = tx - a.lx;
        const dz = tz - a.lz;
        const d = Math.hypot(dx, dz);
        if (d <= 0.12) {
          a.toEnd = !a.toEnd;
          a.pauseTimer = 1.8 + (s.seed % 3) * 0.9;
        } else {
          isMoving = true;
          const spd = (s.speed ?? 1.0) * dt;
          const step = Math.min(d, spd);
          a.lx += (dx / d) * step;
          a.lz += (dz / d) * step;
          a.walkCycle += step * 3.1;
          targetYaw = Math.atan2(dx, dz);
        }
      }
    } else {
      targetYaw = 0;
    }

    const yawDiff = Math.atan2(Math.sin(targetYaw - a.yaw), Math.cos(targetYaw - a.yaw));
    a.yaw += yawDiff * Math.min(1, 7 * dt);
    a.rig.root.position.set(a.lx, s.floorY, a.lz);
    a.rig.root.rotation.y = a.yaw;

    const workerAction: 'brew' | 'sweep' | 'serve' | 'idle' =
      s.workAction === 'desk_pc' || s.workAction === 'inspect_car' || s.workAction === 'fuel'
        ? 'brew'
        : s.workAction === 'counter' || s.workAction === 'lecture' || s.workAction === 'ticket' || s.talking
          ? 'serve'
          : 'idle';

    animateArticulatedHuman(a.rig, {
      isMoving,
      walkCycle: a.walkCycle,
      tSec,
      talking: !isMoving && (s.talking || distPlayer < 2.6 || s.workAction === 'lecture'),
      workingAction: workerAction,
      seed: a.spec.seed,
    });
  }
}
