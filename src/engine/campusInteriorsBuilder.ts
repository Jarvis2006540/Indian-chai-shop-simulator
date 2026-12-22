import * as THREE from 'three';
import {
  CAMPUS_BASE_FLOOR_Y,
  COLLEGE_DEGREE_COURSES,
  getCampusFloorY,
  getLandmarkScheduleStatus,
  LIFT_LOCAL_POS,
  STAIR_A_MAX_X,
  STAIR_A_MIN_X,
  STAIR_B_MAX_X,
  STAIR_B_MIN_X,
  STAIR_MAX_Z,
  STAIR_MIN_Z,
} from '../core/campusInteriorsSpec';
import type { CampusLandmarkSpec } from '../core/cityMapLayout';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';

interface InteriorOccupantNpc {
  rig: ArticulatedHumanInstance;
  root: THREE.Group;
  badgeSprite?: THREE.Sprite;
  floorIdx: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  yaw: number;
  patrolAxis: 'x' | 'z' | 'none';
  patrolSpan: number;
  seated: boolean;
  talking: boolean;
  workingAction?: 'brew' | 'sweep' | 'serve' | 'idle';
  seed: number;
  isNightSecurity?: boolean;
}

export interface LandmarkInteriorRuntime {
  landmarkId: string;
  spec: CampusLandmarkSpec;
  interiorGroup: THREE.Group;
  npcsGroup: THREE.Group;
  npcs: InteriorOccupantNpc[];
  screenMats: THREE.MeshStandardMaterial[];
  lightMats: THREE.MeshStandardMaterial[];
  statusSignTex: THREE.CanvasTexture | null;
  statusSignCanvas: HTMLCanvasElement | null;
  lastScheduleOpen: boolean | null;
}

/**
 * Shared geometry/material builder for real walkable 4-Floor Indian Colleges (10 UG/PG degrees,
 * labs, library, seminar hall, admin/medical/canteen) and 5-Floor IT Offices (Engineering/QA/NOC,
 * Art/Audio/Screening, Leadership/Rec, Marketing/Streaming/Rooftop).
 */
export class CampusInteriorsManager {
  public readonly liftProxies: THREE.Mesh[] = [];
  private readonly runtimes: LandmarkInteriorRuntime[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;

  constructor(isLowPower = false) {
    this.isLowPower = isLowPower;
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private createPlaqueTexture(
    title: string,
    sub: string,
    bg = '#152232',
    border = '#e2b144',
    titleColor = '#ffffff',
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 104);
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title.slice(0, 30), 256, 48);
    ctx.fillStyle = border;
    ctx.font = '600 18px sans-serif';
    ctx.fillText(sub.slice(0, 44), 256, 84);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    return tex;
  }

  private createRoleBadgeSprite(role: string, badgeBg = '#0f2537', accent = '#fde68a'): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 56;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = badgeBg;
    ctx.fillRect(4, 4, 248, 48);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(role.slice(0, 22), 128, 29);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    this.disposableMats.push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.25, 0.28, 1);
    return sprite;
  }

  private addPlaque(
    parent: THREE.Object3D,
    title: string,
    sub: string,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    w = 1.6,
    h = 0.36,
    bg = '#152232',
    border = '#e2b144',
  ): void {
    const tex = this.createPlaqueTexture(title, sub, bg, border);
    const m = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(w, h)),
      this.tm(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })),
    );
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.userData.noMerge = true;
    parent.add(m);
  }

  public buildMultiFloorLandmark(
    lm: CampusLandmarkSpec,
    lg: THREE.Group,
    facadeMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial,
    wallMat: THREE.MeshStandardMaterial,
    glassMat: THREE.MeshStandardMaterial,
    tileMat: THREE.MeshStandardMaterial,
    woodMat: THREE.MeshStandardMaterial,
    darkMat: THREE.MeshStandardMaterial,
    steelMat: THREE.MeshStandardMaterial,
    doorHalf: number,
    wallT: number,
  ): void {
    const hw = lm.width * 0.5;
    const hd = lm.depth * 0.5;
    const floorH = lm.floorHeight;
    const floors = lm.floors;
    const totalH = floors * floorH + 0.3;

    const ceilingLightMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xfff8e6,
        emissive: 0xffe0a3,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
    );
    const screenMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      }),
    );
    const rgbMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xc026d3,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    );
    const boardGreenMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x164e38, roughness: 0.8 }));
    const sofaMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2a4865, roughness: 0.78 }));
    const redMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xc82828, roughness: 0.5 }));
    const medMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    const glassPartitionMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xaad8ec,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const greenScreenMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x064e1e, emissiveIntensity: 0.25, roughness: 0.9 }),
    );
    const goldMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.7, roughness: 0.25 }));

    const interiorGroup = new THREE.Group();
    interiorGroup.name = `Interior_${lm.id}`;
    lg.add(interiorGroup);

    const npcsGroup = new THREE.Group();
    npcsGroup.name = `InteriorNpcs_${lm.id}`;
    lg.add(npcsGroup);

    const npcs: InteriorOccupantNpc[] = [];
    const shellGroup = new THREE.Group();
    lg.add(shellGroup);

    // 1. Exterior Hollow Multi-Floor Shell with Wide Glass Windows on All Floors
    const buildSideWallSegments = (sideX: number) => {
      const spandrelH = 1.05;
      const winH = floorH - 1.35;
      for (let f = 0; f < floors; f++) {
        const fy = CAMPUS_BASE_FLOOR_Y + f * floorH;
        const lower = new THREE.Mesh(this.tg(new THREE.BoxGeometry(wallT, spandrelH, lm.depth)), facadeMat);
        lower.position.set(sideX, fy + spandrelH * 0.5, 0);
        const topBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(wallT, 0.35, lm.depth)), accentMat);
        topBand.position.set(sideX, fy + floorH - 0.15, 0);
        const glass = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(0.08, winH, lm.depth - 0.8)),
          glassMat,
        );
        glass.position.set(sideX, fy + spandrelH + winH * 0.5, 0);
        glass.userData.noMerge = true;
        shellGroup.add(lower, topBand, glass);
      }
    };
    buildSideWallSegments(-hw + wallT * 0.5);
    buildSideWallSegments(hw - wallT * 0.5);

    // Back wall across all floors
    for (let f = 0; f < floors; f++) {
      const fy = CAMPUS_BASE_FLOOR_Y + f * floorH;
      const backSolid = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(lm.width - wallT * 2, floorH - 0.3, wallT)),
        facadeMat,
      );
      backSolid.position.set(0, fy + (floorH - 0.3) * 0.5, -hd + wallT * 0.5);
      const band = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width, 0.3, wallT)), accentMat);
      band.position.set(0, fy + floorH - 0.15, -hd + wallT * 0.5);
      shellGroup.add(backSolid, band);
    }

    // Front wall: F1 has open doorway (-1.6..+1.6), F2..F4/5 have architectural glass ribbon
    const sideDoorW = hw - wallT - doorHalf;
    for (const side of [-1, 1]) {
      const fx = side * (doorHalf + sideDoorW * 0.5);
      const lowFront = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideDoorW, 0.9, wallT)), facadeMat);
      lowFront.position.set(fx, CAMPUS_BASE_FLOOR_Y + 0.45, hd - wallT * 0.5);
      const glassFront = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(sideDoorW - 0.3, floorH - 1.25, 0.08)),
        glassMat,
      );
      glassFront.position.set(fx, CAMPUS_BASE_FLOOR_Y + 0.9 + (floorH - 1.25) * 0.5, hd - wallT * 0.5);
      glassFront.userData.noMerge = true;
      const lintel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideDoorW, 0.35, wallT)), accentMat);
      lintel.position.set(fx, CAMPUS_BASE_FLOOR_Y + floorH - 0.15, hd - wallT * 0.5);
      shellGroup.add(lowFront, glassFront, lintel);
    }
    const doorTransom = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, 0.72, wallT)), accentMat);
    doorTransom.position.set(0, CAMPUS_BASE_FLOOR_Y + floorH - 0.34, hd - wallT * 0.5);
    shellGroup.add(doorTransom);

    for (let f = 1; f < floors; f++) {
      const fy = CAMPUS_BASE_FLOOR_Y + f * floorH;
      const isTopRoofOpen = f === floors - 1;
      const spandrel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width, 1.05, wallT)), facadeMat);
      spandrel.position.set(0, fy + 0.52, hd - wallT * 0.5);
      const winBand = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(lm.width - 1.2, floorH - 1.35, 0.08)),
        glassMat,
      );
      winBand.position.set(0, fy + 1.05 + (floorH - 1.35) * 0.5, hd - wallT * 0.5);
      winBand.userData.noMerge = true;
      const cap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width + 0.25, 0.32, wallT + 0.05)), accentMat);
      cap.position.set(0, fy + floorH - 0.15, hd - wallT * 0.5);
      shellGroup.add(spandrel, winBand, cap);
      if (isTopRoofOpen) {
        // Decorative cornice
        const topTrim = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(lm.width + 0.5, 0.35, lm.depth + 0.5)),
          accentMat,
        );
        topTrim.position.set(0, totalH + 0.2, 0);
        shellGroup.add(topTrim);
      }
    }

    // Roof cap above top floor (leaving partial sunlit rooftop patio skylight trim)
    const roofSlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width + 0.2, 0.22, lm.depth + 0.2)), facadeMat);
    roofSlab.position.set(0, CAMPUS_BASE_FLOOR_Y + floors * floorH + 0.02, 0);
    shellGroup.add(roofSlab);

    // Entrance apron, College pillars / Wheelchair Ramp / Pediment Clock
    const entryApron = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.8, 0.08, 1.5)), steelMat);
    entryApron.position.set(0, 0.03, hd + 0.72);
    shellGroup.add(entryApron);

    if (lm.kind === 'college') {
      const rampGeo = this.tg(new THREE.BoxGeometry(3.0, 0.1, 1.55));
      const ramp = new THREE.Mesh(rampGeo, wallMat);
      ramp.position.set(-4.1, 0.03, hd + 0.75);
      ramp.rotation.x = 0.065;
      shellGroup.add(ramp);

      const pillarGeo = this.tg(new THREE.CylinderGeometry(0.22, 0.26, 3.8, 10));
      for (const px of [-3.4, -2.0, 2.0, 3.4]) {
        const pil = new THREE.Mesh(pillarGeo, wallMat);
        pil.position.set(px, 1.98, hd + 0.65);
        shellGroup.add(pil);
      }
      const porchRoof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(8.6, 0.34, 1.75)), accentMat);
      porchRoof.position.set(0, 3.88, hd + 0.68);
      const clockTower = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.4, 2.2, 1.6)), facadeMat);
      clockTower.position.set(0, totalH + 1.15, hd - 0.9);
      const clockFace = new THREE.Mesh(
        this.tg(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16)),
        this.tm(new THREE.MeshBasicMaterial({ color: 0xfff8e2 })),
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, totalH + 1.25, hd - 0.06);
      shellGroup.add(porchRoof, clockTower, clockFace);
    } else if (lm.id === 'office_google') {
      const gColors = [0x4285f4, 0xea4335, 0xfbbc05, 0x34a853];
      for (let g = 0; g < 4; g++) {
        const bar = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(lm.width * 0.21, 0.3, lm.depth + 0.3)),
          this.tm(new THREE.MeshBasicMaterial({ color: gColors[g] })),
        );
        bar.position.set(-lm.width * 0.33 + g * (lm.width * 0.22), totalH + 0.2, 0);
        shellGroup.add(bar);
      }
    }

    // 2. Floor Slabs (F1 full, F2..F5 with exact Stairwell Opening cutout around x: 0.45..3.6, z: -2.0..2.0)
    const groundSlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width - 0.1, 0.14, lm.depth - 0.1)), tileMat);
    groundSlab.position.set(0, 0.01, 0);
    groundSlab.receiveShadow = true;
    interiorGroup.add(groundSlab);

    for (let f = 1; f < floors; f++) {
      const slabY = getCampusFloorY(f) - 0.09;
      // Left segment (-hw..0.45)
      const leftW = hw + 0.45 - 0.1;
      const sLeft = new THREE.Mesh(this.tg(new THREE.BoxGeometry(leftW, 0.18, lm.depth - 0.2)), tileMat);
      sLeft.position.set(-hw + 0.05 + leftW * 0.5, slabY, 0);
      // Right segment (3.6..+hw)
      const rightW = hw - 3.6 - 0.1;
      const sRight = new THREE.Mesh(this.tg(new THREE.BoxGeometry(rightW, 0.18, lm.depth - 0.2)), tileMat);
      sRight.position.set(3.6 + rightW * 0.5, slabY, 0);
      // Front-center segment (0.45..3.6, z: 2.0..+hd)
      const frontD = hd - 2.0 - 0.1;
      const sFront = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.15, 0.18, frontD)), tileMat);
      sFront.position.set(2.025, slabY, 2.0 + frontD * 0.5);
      // Back-center segment (0.45..3.6, z: -hd..-2.0)
      const backD = hd - 2.0 - 0.1;
      const sBack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.15, 0.18, backD)), tileMat);
      sBack.position.set(2.025, slabY, -2.0 - backD * 0.5);
      interiorGroup.add(sLeft, sRight, sFront, sBack);
    }

    // 3. Central Switchback Staircases (Flights A & B) + Aligned Angled Handrails + Guardrails
    const numTreads = 14;
    const runLen = STAIR_MAX_Z - STAIR_MIN_Z;
    const railLen = Math.hypot(floorH, runLen);
    const railPitch = Math.atan2(floorH, runLen);
    for (let f = 0; f < floors - 1; f++) {
      const fy0 = getCampusFloorY(f);
      const isFlightA = f % 2 === 0;
      const stairCenterX = isFlightA ? (STAIR_A_MIN_X + STAIR_A_MAX_X) * 0.5 : (STAIR_B_MIN_X + STAIR_B_MAX_X) * 0.5;
      const stepW = 1.32;
      const treadD = runLen / numTreads;
      for (let t = 0; t < numTreads; t++) {
        const frac = (t + 0.5) / numTreads;
        const tz = isFlightA
          ? STAIR_MAX_Z - frac * runLen
          : STAIR_MIN_Z + frac * runLen;
        const stepH = (t + 1) * (floorH / numTreads);
        const tread = new THREE.Mesh(this.tg(new THREE.BoxGeometry(stepW, 0.14, treadD + 0.04)), wallMat);
        tread.position.set(stairCenterX, fy0 + stepH - 0.07, tz);
        interiorGroup.add(tread);
      }
      // Clean aligned sloped handrails + vertical end stanchions flanking the flight
      const outerRailX = isFlightA ? STAIR_A_MIN_X - 0.05 : STAIR_B_MAX_X + 0.05;
      const innerRailX = isFlightA ? STAIR_A_MAX_X + 0.05 : STAIR_B_MIN_X - 0.05;
      for (const rx of [outerRailX, innerRailX]) {
        const handrail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.06, 0.07, railLen)), steelMat);
        handrail.position.set(rx, fy0 + floorH * 0.5 + 0.85, 0);
        handrail.rotation.x = isFlightA ? railPitch : -railPitch;
        const postStart = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.06, 0.88, 0.06)), steelMat);
        postStart.position.set(rx, fy0 + 0.44, isFlightA ? STAIR_MAX_Z : STAIR_MIN_Z);
        const postEnd = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.06, 0.88, 0.06)), steelMat);
        postEnd.position.set(rx, fy0 + floorH + 0.44, isFlightA ? STAIR_MIN_Z : STAIR_MAX_Z);
        interiorGroup.add(handrail, postStart, postEnd);
      }
    }

    // Elevator Shaft & Interactive Lift Doors on Every Floor (`lift:<lm.id>:<floorNumber>`)
    for (let f = 0; f < floors; f++) {
      const fy = getCampusFloorY(f);
      const liftBox = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.65, 2.35, 1.35)), darkMat);
      liftBox.position.set(LIFT_LOCAL_POS.x, fy + 1.18, LIFT_LOCAL_POS.z);
      const liftDoor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.15, 2.1, 0.08)), steelMat);
      liftDoor.position.set(LIFT_LOCAL_POS.x, fy + 1.05, LIFT_LOCAL_POS.z + 0.69);
      const callBtn = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.14, 0.24, 0.08)), goldMat);
      callBtn.position.set(LIFT_LOCAL_POS.x + 0.72, fy + 1.25, LIFT_LOCAL_POS.z + 0.69);
      interiorGroup.add(liftBox, liftDoor, callBtn);

      this.addPlaque(
        interiorGroup,
        `LIFT · FLOOR F${f + 1}`,
        'Press [E] for Any Floor',
        LIFT_LOCAL_POS.x,
        fy + 2.32,
        LIFT_LOCAL_POS.z + 0.71,
        0,
        1.45,
        0.32,
        '#142230',
        '#38bdf8',
      );

      // Compute world position for lift proxy mesh (placed outside lift door)
      const liftProxy = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(1.75, 2.3, 1.5)),
        this.tm(new THREE.MeshBasicMaterial({ visible: false })),
      );
      liftProxy.position.set(LIFT_LOCAL_POS.x, fy + 1.15, LIFT_LOCAL_POS.z + 0.85);
      liftProxy.userData.interactKey = `lift:${lm.id}:${f + 1}`;
      liftProxy.userData.noMerge = true;
      interiorGroup.add(liftProxy);
      this.liftProxies.push(liftProxy);

      // Corridor Essentials per floor: Floor Plaque, Water Dispenser, Fire Extinguisher, CCTV, Lights
      this.addPlaque(
        interiorGroup,
        `FLOOR F${f + 1}`,
        lm.kind === 'college' ? `Academic Wing F${f + 1}` : `Tech Workspace F${f + 1}`,
        0.0,
        fy + 2.85,
        0.45,
        0,
        1.35,
        0.3,
      );
      // Fire extinguisher on left stairwell wall
      const extBody = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.085, 0.085, 0.48, 8)), redMat);
      extBody.position.set(-hw + 0.45, fy + 1.1, 0.4);
      // Water Dispenser near stairwell
      const waterBody = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.38, 0.96, 0.38)), medMat);
      waterBody.position.set(hw - 0.55, fy + 0.48, 0.9);
      const waterJug = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 10)), screenMat);
      waterJug.position.set(hw - 0.55, fy + 1.14, 0.9);
      // Hallway CCTV Camera
      const cctv = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.14, 0.1, 0.24)), darkMat);
      cctv.position.set(-hw + 0.5, fy + 3.1, 1.75);
      interiorGroup.add(extBody, waterBody, waterJug, cctv);

      for (const lx of [-hw * 0.55, -2.5, 5.8, hw * 0.65]) {
        const panel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.4, 0.06, 0.55)), ceilingLightMat);
        panel.position.set(lx, fy + floorH - 0.14, 0);
        interiorGroup.add(panel);
      }
    }

    // Helper to place interior partition walls, room signage, desks & NPCs cleanly
    const addPartitionWall = (x1: number, x2: number, z: number, fy: number, doorCenterX?: number, doorW = 1.45) => {
      if (doorCenterX === undefined) {
        const wall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(x2 - x1, floorH - 0.25, 0.14)), wallMat);
        wall.position.set((x1 + x2) * 0.5, fy + (floorH - 0.25) * 0.5, z);
        interiorGroup.add(wall);
        return;
      }
      const d1 = doorCenterX - doorW * 0.5;
      const d2 = doorCenterX + doorW * 0.5;
      if (d1 > x1) {
        const wL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(d1 - x1, floorH - 0.25, 0.14)), wallMat);
        wL.position.set((x1 + d1) * 0.5, fy + (floorH - 0.25) * 0.5, z);
        interiorGroup.add(wL);
      }
      if (x2 > d2) {
        const wR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(x2 - d2, floorH - 0.25, 0.14)), wallMat);
        wR.position.set((d2 + x2) * 0.5, fy + (floorH - 0.25) * 0.5, z);
        interiorGroup.add(wR);
      }
      const transom = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorW, 0.72, 0.14)), accentMat);
      transom.position.set(doorCenterX, fy + floorH - 0.62, z);
      interiorGroup.add(transom);
    };

    const addNpc = (
      floorIdx: number,
      x: number,
      z: number,
      yaw: number,
      shirtColor: number,
      opts?: {
        roleLabel?: string;
        badgeBg?: string;
        seated?: boolean;
        talking?: boolean;
        workingAction?: 'brew' | 'sweep' | 'serve' | 'idle';
        patrolAxis?: 'x' | 'z' | 'none';
        patrolSpan?: number;
        seed?: number;
        isNightSecurity?: boolean;
      },
    ) => {
      const fy = getCampusFloorY(floorIdx);
      const rig = createArticulatedHuman({
        targetHeight: 1.66 + ((npcs.length % 4) - 1) * 0.03,
        shirtColor,
        pantsColor: opts?.isNightSecurity ? 0x1e293b : 0x283244,
        skinColor: npcs.length % 2 === 0 ? 0xa9724e : 0xc98d66,
        accessory: lm.kind === 'college' && !opts?.talking && !opts?.isNightSecurity && !opts?.roleLabel?.includes('Prof') && !opts?.roleLabel?.includes('Principal') ? 'bag' : 'none',
        seed: opts?.seed ?? npcs.length + 11,
      });
      rig.root.position.set(x, fy, z);
      rig.root.rotation.y = yaw;
      let badgeSprite: THREE.Sprite | undefined;
      if (opts?.roleLabel) {
        badgeSprite = this.createRoleBadgeSprite(
          opts.roleLabel,
          opts.badgeBg ?? (lm.kind === 'college' ? '#1e293b' : '#0f2537'),
          '#fde68a',
        );
        badgeSprite.position.set(0, opts.seated ? 1.58 : 1.98, 0);
        rig.root.add(badgeSprite);
      }
      npcsGroup.add(rig.root);
      npcs.push({
        rig,
        root: rig.root,
        badgeSprite,
        floorIdx,
        baseX: x,
        baseY: fy,
        baseZ: z,
        yaw,
        patrolAxis: opts?.patrolAxis ?? 'none',
        patrolSpan: opts?.patrolSpan ?? 0,
        seated: opts?.seated ?? false,
        talking: opts?.talking ?? false,
        workingAction: opts?.workingAction,
        seed: opts?.seed ?? npcs.length * 7,
        isNightSecurity: opts?.isNightSecurity,
      });
    };

    // 4. Build Complete Floor-by-Floor Real Room Interiors!
    let statusSignTex: THREE.CanvasTexture | null = null;
    let statusSignCanvas: HTMLCanvasElement | null = null;

    if (lm.kind === 'college') {
      // --- FLOOR 1 (Ground): Reception, Crest/Trophies, Digital Schedule, Principal/Admin/Exam, Medical, Canteen & Xerox ---
      const fy0 = getCampusFloorY(0);
      // Digital Schedule Display Screen & Trophy Case in Reception Foyer
      const schedCanvas = document.createElement('canvas');
      schedCanvas.width = 512;
      schedCanvas.height = 192;
      statusSignCanvas = schedCanvas;
      statusSignTex = new THREE.CanvasTexture(schedCanvas);
      statusSignTex.colorSpace = THREE.SRGBColorSpace;
      this.disposableTexs.push(statusSignTex);
      const schedMesh = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(2.4, 0.92)),
        this.tm(new THREE.MeshBasicMaterial({ map: statusSignTex })),
      );
      schedMesh.position.set(-4.2, fy0 + 2.15, 3.0);
      schedMesh.userData.noMerge = true;
      interiorGroup.add(schedMesh);

      const recCounter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.1, 1.02, 0.72)), woodMat);
      recCounter.position.set(-4.1, fy0 + 0.51, 3.55);
      const trophyShelf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.8, 1.85, 0.42)), woodMat);
      trophyShelf.position.set(-7.6, fy0 + 0.95, 5.8);
      for (const tx of [-8.0, -7.6, -7.2]) {
        const cup = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.11, 0.06, 0.28, 10)), goldMat);
        cup.position.set(tx, fy0 + 1.55, 5.8);
        interiorGroup.add(cup);
      }
      interiorGroup.add(recCounter, trophyShelf);

      // Rear Partition at z = -3.1: Principal, Vice Principal, Accounts, Exam Cell
      addPartitionWall(-hw + 0.3, -4.0, -3.1, fy0, -6.9);
      addPartitionWall(-4.0, 2.2, -3.1, fy0, -3.1);
      addPartitionWall(2.2, hw - 0.3, -3.1, fy0, 6.1);

      const pDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.0, 0.78, 0.9)), woodMat);
      pDesk.position.set(-7.2, fy0 + 0.39, -5.0);
      const examRack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 2.1, 0.55)), steelMat);
      examRack.position.set(7.4, fy0 + 1.05, -5.8);
      interiorGroup.add(pDesk, examRack);

      this.addPlaque(interiorGroup, 'PRINCIPAL & ADMIN', 'Registrar · Accounts · Admissions', -6.8, fy0 + 2.6, -2.98, 0);
      this.addPlaque(interiorGroup, 'EXAM CELL & RECORDS', 'Restricted · Question Papers & Vault', 6.1, fy0 + 2.6, -2.98, 0, 1.75, 0.36, '#4c1d1d', '#f87171');

      // Right Front at z = +3.0: First-Aid / Medical Room & Canteen / Xerox
      addPartitionWall(4.2, hw - 0.3, 3.0, fy0, 5.2);
      const medBed = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.55, 1.9)), medMat);
      medBed.position.set(hw - 1.6, fy0 + 0.28, 4.6);
      const redCross = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.45, 0.45, 0.08)), redMat);
      redCross.position.set(hw - 0.4, fy0 + 1.9, 4.6);
      const xeroxMachine = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.9, 0.98, 0.75)), medMat);
      xeroxMachine.position.set(hw - 3.6, fy0 + 0.49, 5.4);
      interiorGroup.add(medBed, redCross, xeroxMachine);
      this.addPlaque(interiorGroup, 'FIRST-AID & XEROX', 'Nurse Desk · Stationery & ID Print', 5.4, fy0 + 2.6, 2.9, Math.PI, 1.75, 0.36, '#134e4a', '#5eead4');

      // Ground Floor NPCs: Principal, Vice Principal, Receptionist, Nurse, Night Guard & Students
      addNpc(0, -7.2, -5.7, 0, 0x7c2d12, { roleLabel: 'PRINCIPAL', badgeBg: '#78350f', seated: true, talking: true, seed: 100 });
      addNpc(0, -2.8, -5.2, 0, 0x334155, { roleLabel: 'VICE PRINCIPAL', seated: true, seed: 105 });
      addNpc(0, -4.1, 2.8, 0, 0x0f766e, { roleLabel: 'RECEPTIONIST', talking: true, seed: 101 });
      addNpc(0, hw - 2.6, 4.6, -1.2, 0xf8fafc, { roleLabel: 'CAMPUS NURSE', talking: true, seed: 102 });
      addNpc(0, -1.8, 4.5, 0.3, 0x1e3a8a, { roleLabel: 'SECURITY GUARD', patrolAxis: 'x', patrolSpan: 1.6, isNightSecurity: true, seed: 103 });
      addNpc(0, -0.6, 1.4, 2.8, 0x2563eb, { roleLabel: 'STUDENT (B.COM)', patrolAxis: 'z', patrolSpan: 1.1, seed: 104 });
      addNpc(0, -5.2, 5.4, Math.PI, 0xd97706, { roleLabel: 'STUDENT (BCA)', talking: true, seed: 106 });

      // --- FLOOR 2: Computer Labs 201 & 202, NOC Server Room, Hardware/Maker Lab, Placement Cell & Technician ---
      const fy1 = getCampusFloorY(1);
      addPartitionWall(-hw + 0.3, -1.0, -3.1, fy1, -5.9);
      addPartitionWall(-1.0, 5.2, -3.1, fy1, 1.1);
      addPartitionWall(5.2, hw - 0.3, -3.1, fy1, 7.0);
      addPartitionWall(-hw + 0.3, 0.5, 3.0, fy1, -5.9);
      addPartitionWall(0.5, hw - 0.3, 3.0, fy1, 6.7);

      // Lab 201 & Lab 202 rows of desktop PCs facing projector smartboards
      for (const labCx of [-6.2, 0.4]) {
        const smartBoard = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 1.2, 0.08)), screenMat);
        smartBoard.position.set(labCx, fy1 + 1.85, -hd + 0.38);
        const deskRow = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.1, 0.74, 0.7)), woodMat);
        deskRow.position.set(labCx, fy1 + 0.37, -4.65);
        interiorGroup.add(smartBoard, deskRow);
        for (const px of [-1.4, -0.45, 0.5, 1.4]) {
          const pc = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.45, 0.3, 0.05)), screenMat);
          pc.position.set(labCx + px, fy1 + 0.92, -4.8);
          interiorGroup.add(pc);
        }
      }
      // Server NOC racks (back-right)
      for (const sx of [6.4, 7.5, 8.6]) {
        const rack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 2.3, 0.8)), darkMat);
        rack.position.set(sx, fy1 + 1.15, -5.0);
        const led = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.62, 0.14, 0.84)), screenMat);
        led.position.set(sx, fy1 + 1.8, -5.0);
        interiorGroup.add(rack, led);
      }
      // Hardware Lab workbench + Placement desk (front row)
      const makerBench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.2, 0.82, 0.85)), steelMat);
      makerBench.position.set(-5.8, fy1 + 0.41, 4.8);
      const placeTable = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.8, 0.76, 1.1)), woodMat);
      placeTable.position.set(6.8, fy1 + 0.38, 4.8);
      interiorGroup.add(makerBench, placeTable);

      this.addPlaque(interiorGroup, 'LAB 201 · UG CS', '40 Desktop PCs · LAN & AC', -5.9, fy1 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'LAB 202 · PG MCA/IT', 'Projector Smartboard · LAN', 1.1, fy1 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'NETWORK & SERVER NOC', 'Campus Firewall · UPS · Tech Room', 7.0, fy1 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'HARDWARE & MAKER LAB', 'Soldering · Microcontrollers', -5.9, fy1 + 2.6, 2.9, Math.PI);
      this.addPlaque(interiorGroup, 'PLACEMENT & TECH CELL', 'Recruiter Interviews · Spares', 6.7, fy1 + 2.6, 2.9, Math.PI);

      addNpc(1, -6.2, -5.6, 0, 0x0f766e, { roleLabel: 'LAB LECTURER', talking: true, seed: 200 });
      addNpc(1, -6.2, -3.9, Math.PI, 0x3b82f6, { roleLabel: 'STUDENT (B.SC.CS)', seated: true, seed: 201 });
      addNpc(1, -4.8, -3.9, Math.PI, 0xec4899, { roleLabel: 'STUDENT (BCA)', seated: true, seed: 204 });
      addNpc(1, 0.2, -3.9, Math.PI, 0x10b981, { roleLabel: 'STUDENT (MCA)', seated: true, seed: 202 });
      addNpc(1, 1.5, -3.9, Math.PI, 0x8b5cf6, { roleLabel: 'STUDENT (M.SC.IT)', seated: true, seed: 205 });
      addNpc(1, -5.8, 4.1, 0, 0xf59e0b, { roleLabel: 'LAB TECHNICIAN', workingAction: 'brew', seed: 203 });
      addNpc(1, 6.8, 5.4, Math.PI, 0x1e40af, { roleLabel: 'PLACEMENT HEAD', seated: true, talking: true, seed: 206 });

      // --- FLOOR 3: 10 Separate UG & PG Degree Classrooms + Smart Classroom + Staff/HoD + Student Club ---
      const fy2 = getCampusFloorY(2);
      const stepX = (lm.width - 0.6) / 6;
      // North Row (6 UG/PG rooms): B.COM, B.COM.CA, B.SC.CS, BCA, BBA, MCA
      for (let r = 0; r < 6; r++) {
        const rx1 = -hw + 0.3 + r * stepX;
        const rx2 = rx1 + stepX;
        const cx = (rx1 + rx2) * 0.5;
        addPartitionWall(rx1, rx2, -3.1, fy2, cx, 1.3);
        if (r > 0) {
          const div = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.12, floorH - 0.25, hd - 3.2)), wallMat);
          div.position.set(rx1, fy2 + (floorH - 0.25) * 0.5, (-hd + 0.3 - 3.1) * 0.5);
          interiorGroup.add(div);
        }
        const course = COLLEGE_DEGREE_COURSES[r];
        this.addPlaque(
          interiorGroup,
          course.code,
          `${course.level} · Room ${301 + r}`,
          cx,
          fy2 + 2.62,
          -2.98,
          0,
          Math.min(2.6, stepX - 0.35),
          0.36,
          '#1e293b',
          r < 5 ? '#f59e0b' : '#38bdf8',
        );
        const gb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(stepX * 0.65, 1.05, 0.06)), boardGreenMat);
        gb.position.set(cx, fy2 + 1.85, -hd + 0.38);
        const bench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(stepX * 0.66, 0.72, 0.55)), woodMat);
        bench.position.set(cx, fy2 + 0.36, -4.6);
        interiorGroup.add(gb, bench);
        // Teacher + Student inside degree classrooms
        if (r % 2 === 0) {
          addNpc(2, cx + 0.35, -5.6, 0, 0x0d9488, { roleLabel: `PROF · ${course.code}`, talking: true, seed: 330 + r });
        }
        addNpc(2, cx - 0.2, -3.95, Math.PI, r % 2 === 0 ? 0x2563eb : 0x7c3aed, {
          roleLabel: `${course.code} STUDENT`,
          seated: true,
          seed: 300 + r,
        });
      }

      // South Row at z = +3.0 (Remaining 4 PG rooms: M.COM, MBA Smart, M.SC.CS, M.SC.IT + HoD & Dept Staff Room)
      const southRooms: { x1: number; x2: number; title: string; sub: string; smart?: boolean }[] = [
        { x1: -hw + 0.3, x2: -6.0, title: 'M.COM (PG)', sub: 'Room 307 · Commerce' },
        { x1: -6.0, x2: -1.6, title: 'MBA · SMART ROOM', sub: 'Room 308 · Hybrid Flat Panel', smart: true },
        { x1: -1.6, x2: 2.2, title: 'M.SC.CS (PG)', sub: 'Room 309 · CS Wing' },
        { x1: 2.2, x2: 6.2, title: 'M.SC.IT (PG)', sub: 'Room 310 · IT Wing' },
        { x1: 6.2, x2: hw - 0.3, title: 'HOD & STAFF ROOM', sub: 'Faculty · Student Club' },
      ];
      for (let i = 0; i < southRooms.length; i++) {
        const sr = southRooms[i];
        const cx = (sr.x1 + sr.x2) * 0.5;
        addPartitionWall(sr.x1, sr.x2, 3.0, fy2, cx, 1.3);
        if (i > 0) {
          const div = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.12, floorH - 0.25, hd - 3.1)), wallMat);
          div.position.set(sr.x1, fy2 + (floorH - 0.25) * 0.5, (hd - 0.2 + 3.0) * 0.5);
          interiorGroup.add(div);
        }
        this.addPlaque(
          interiorGroup,
          sr.title,
          sr.sub,
          cx,
          fy2 + 2.62,
          2.9,
          Math.PI,
          Math.min(2.8, sr.x2 - sr.x1 - 0.3),
          0.36,
          sr.smart ? '#1e1b4b' : '#1e293b',
          sr.smart ? '#a78bfa' : '#38bdf8',
        );
        const board = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry((sr.x2 - sr.x1) * 0.65, 1.08, 0.06)),
          sr.smart ? screenMat : boardGreenMat,
        );
        board.position.set(cx, fy2 + 1.85, hd - 0.38);
        const dsk = new THREE.Mesh(this.tg(new THREE.BoxGeometry((sr.x2 - sr.x1) * 0.65, 0.72, 0.55)), woodMat);
        dsk.position.set(cx, fy2 + 0.36, 4.6);
        interiorGroup.add(board, dsk);
      }
      addNpc(2, -3.8, 3.9, 0, 0x0d9488, { roleLabel: 'MBA PROFESSOR', talking: true, seed: 311 });
      addNpc(2, -3.8, 5.1, Math.PI, 0xec4899, { roleLabel: 'MBA STUDENT', seated: true, seed: 313 });
      addNpc(2, 4.2, 5.1, Math.PI, 0x3b82f6, { roleLabel: 'M.SC.IT STUDENT', seated: true, seed: 314 });
      addNpc(2, 7.6, 4.1, Math.PI, 0x475569, { roleLabel: 'HOD · DEPT HEAD', talking: true, seed: 312 });
      addNpc(2, -2.5, 0.8, 1.5, 0x16a34a, { roleLabel: 'STUDENT (B.COM.CA)', patrolAxis: 'x', patrolSpan: 2.2, seed: 315 });

      // --- FLOOR 4 (Top): Central Library, Seminar Hall / Mini Auditorium, Conference Board Room, Terrace ---
      const fy3 = getCampusFloorY(3);
      // Left: Central Library Shelves + Study Tables + OPAC PCs
      for (const sx of [-hw + 2.1, -hw + 4.7]) {
        const shelf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.55, 2.05, 3.4)), woodMat);
        shelf.position.set(sx, fy3 + 1.02, -4.6);
        interiorGroup.add(shelf);
      }
      const libDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 0.75, 1.1)), woodMat);
      libDesk.position.set(-6.0, fy3 + 0.38, 4.4);
      for (const px of [-7.0, -6.0, -5.0]) {
        const opac = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.42, 0.3, 0.04)), screenMat);
        opac.position.set(px, fy3 + 0.92, 4.4);
        interiorGroup.add(opac);
      }
      // Right: Seminar Hall / Auditorium Stage, Podium, Giant Screen, Tiered Seating + Board Room
      const stage = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.4, 0.36, 1.8)), woodMat);
      stage.position.set(6.8, fy3 + 0.18, -hd + 1.2);
      const podium = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 1.05, 0.55)), accentMat);
      podium.position.set(6.8, fy3 + 0.88, -hd + 1.5);
      const semiScreen = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.6, 2.0, 0.08)), screenMat);
      semiScreen.position.set(6.8, fy3 + 2.05, -hd + 0.38);
      for (const sz of [-3.6, -2.5]) {
        const seatRow = new THREE.Mesh(this.tg(new THREE.BoxGeometry(5.6, 0.45, 0.55)), sofaMat);
        seatRow.position.set(6.8, fy3 + 0.25, sz);
        interiorGroup.add(seatRow);
      }
      const boardTable = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 0.76, 1.4)), woodMat);
      boardTable.position.set(6.2, fy3 + 0.38, 4.4);
      interiorGroup.add(libDesk, stage, podium, semiScreen, boardTable);

      this.addPlaque(interiorGroup, 'CENTRAL LIBRARY', 'Books · Quiet Study · OPAC PCs', -6.2, fy3 + 2.85, -0.5, 0);
      this.addPlaque(interiorGroup, 'SEMINAR HALL & BOARD ROOM', 'Mini Auditorium · Rooftop Breakout', 6.4, fy3 + 2.85, -0.5, 0);
      addNpc(3, -8.0, 3.6, 0, 0x0f766e, { roleLabel: 'LIBRARIAN', talking: true, seed: 400 });
      addNpc(3, -6.0, 3.5, 0, 0x7c2d12, { roleLabel: 'STUDENT (READING)', seated: true, seed: 401 });
      addNpc(3, -5.0, 3.5, 0, 0x2563eb, { roleLabel: 'STUDENT (PG)', seated: true, seed: 403 });
      addNpc(3, 6.8, -hd + 2.2, 0, 0x1d4ed8, { roleLabel: 'SEMINAR SPEAKER', talking: true, seed: 402 });
      addNpc(3, 5.5, -2.5, Math.PI, 0xd97706, { roleLabel: 'STUDENT AUDIENCE', seated: true, seed: 404 });
      addNpc(3, 7.8, -2.5, Math.PI, 0x7c3aed, { roleLabel: 'STUDENT AUDIENCE', seated: true, seed: 405 });
    } else if (lm.kind === 'it_office') {
      // --- FLOOR 1: Reception & Trailer LED Wall, Client Meeting Suites, HR/Finance, Interview Pods, Pantry Café ---
      const fy0 = getCampusFloorY(0);
      const trailerCanvas = document.createElement('canvas');
      trailerCanvas.width = 512;
      trailerCanvas.height = 192;
      statusSignCanvas = trailerCanvas;
      statusSignTex = new THREE.CanvasTexture(trailerCanvas);
      statusSignTex.colorSpace = THREE.SRGBColorSpace;
      this.disposableTexs.push(statusSignTex);
      const trailerWall = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(2.6, 1.05)),
        this.tm(new THREE.MeshBasicMaterial({ map: statusSignTex })),
      );
      trailerWall.position.set(-4.3, fy0 + 2.1, 3.35);
      trailerWall.userData.noMerge = true;
      const recDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.0, 1.02, 0.8)), accentMat);
      recDesk.position.set(-4.3, fy0 + 0.51, 3.55);
      interiorGroup.add(trailerWall, recDesk);

      addPartitionWall(-hw + 0.3, -1.0, -3.1, fy0, -5.6);
      addPartitionWall(-1.0, hw - 0.3, -3.1, fy0, 4.6);
      const clientTable = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.2, 0.76, 1.2)), woodMat);
      clientTable.position.set(-5.6, fy0 + 0.38, -4.8);
      const vcTv = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.8, 1.0, 0.06)), screenMat);
      vcTv.position.set(-5.6, fy0 + 1.85, -hd + 0.4);
      const pantryBar = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 1.0, 0.75)), woodMat);
      pantryBar.position.set(6.5, fy0 + 0.5, 4.8);
      interiorGroup.add(clientTable, vcTv, pantryBar);

      this.addPlaque(interiorGroup, 'CLIENT MEETING SUITES', 'Soundproof VC · NDA Lounge', -5.6, fy0 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'HR · FINANCE · PODS', 'Onboarding & Legal Contracts', 4.6, fy0 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'PANTRY & CAFÉ LOUNGE', 'Ground Break Dining Zone', 6.5, fy0 + 2.6, 2.9, Math.PI);

      addNpc(0, -4.3, 2.8, 0, 0x0284c7, { roleLabel: 'FRONT DESK · OPS', talking: true, seed: 501 });
      addNpc(0, 4.6, -4.6, 0, 0xbe185d, { roleLabel: 'HR MANAGER', seated: true, talking: true, seed: 504 });
      addNpc(0, 6.4, -4.6, Math.PI, 0x7c3aed, { roleLabel: 'HR RECRUITER', talking: true, seed: 505 });
      addNpc(0, -5.6, -5.6, 0, 0x1e40af, { roleLabel: 'CLIENT LEAD', seated: true, seed: 506 });
      addNpc(0, -1.9, 4.6, 0.2, 0x0f172a, { roleLabel: 'SECURITY GUARD', isNightSecurity: true, seed: 502 });
      addNpc(0, 6.2, 4.0, Math.PI, 0x059669, { roleLabel: 'PANTRY BARISTA', workingAction: 'serve', seed: 503 });

      // --- FLOOR 2: Engineering Dual-Monitor Bays, QA Lab, Server/NOC, IT Helpdesk & Sprint Huddle ---
      const fy1 = getCampusFloorY(1);
      addPartitionWall(-hw + 0.3, 4.6, -3.1, fy1, -2.4);
      addPartitionWall(4.6, hw - 0.3, -3.1, fy1, 6.8);
      // Dev Bays (front-left)
      const devDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.0, 0.76, 0.9)), woodMat);
      devDesk.position.set(-6.2, fy1 + 0.38, 3.85);
      for (const mx of [-7.4, -6.2, -5.0]) {
        const mon = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.65, 0.38, 0.04)), screenMat);
        mon.position.set(mx, fy1 + 1.0, 3.8);
        interiorGroup.add(mon);
      }
      // QA Lab + Console VR Mat (front-right)
      const qaDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.6, 0.76, 0.9)), steelMat);
      qaDesk.position.set(6.2, fy1 + 0.38, 3.85);
      // NOC Server Racks (back-right)
      for (const sx of [6.0, 7.2, 8.4]) {
        const rack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 2.35, 0.85)), darkMat);
        rack.position.set(sx, fy1 + 1.18, -4.8);
        const led = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.6, 0.16, 0.88)), screenMat);
        led.position.set(sx, fy1 + 1.85, -4.8);
        interiorGroup.add(rack, led);
      }
      interiorGroup.add(devDesk, qaDesk);
      this.addPlaque(interiorGroup, 'GAME ENG & BACKEND', 'Dual-Monitor Bays · UPS · Huddle', -5.8, fy1 + 2.6, 2.9, Math.PI);
      this.addPlaque(interiorGroup, 'QA & CONSOLE TEST LAB', 'PS5/Xbox/Switch Kits · Mobile & VR', 6.2, fy1 + 2.6, 2.9, Math.PI);
      this.addPlaque(interiorGroup, 'SERVER & NOC ROOM', 'Build Racks · NAS · IT Helpdesk', 6.8, fy1 + 2.6, -2.98, 0, 1.85, 0.36, '#0f172a', '#22d3ee');

      addNpc(1, -7.4, 4.6, Math.PI, 0x2563eb, { roleLabel: 'SR. DEVELOPER', seated: true, seed: 511 });
      addNpc(1, -6.1, 4.6, Math.PI, 0x0284c7, { roleLabel: 'BACKEND DEV', seated: true, seed: 514 });
      addNpc(1, -4.9, 4.6, Math.PI, 0x4f46e5, { roleLabel: 'ENGINE DEV', seated: true, seed: 515 });
      addNpc(1, -2.2, 1.0, 1.5, 0x0f766e, { roleLabel: 'TECH LEAD', patrolAxis: 'x', patrolSpan: 2.2, talking: true, seed: 516 });
      addNpc(1, 5.4, 4.6, Math.PI, 0x16a34a, { roleLabel: 'QA ENGINEER', seated: true, seed: 512 });
      addNpc(1, 6.9, 4.6, Math.PI, 0x15803d, { roleLabel: 'QA TESTER', seated: true, seed: 517 });
      addNpc(1, 7.2, -3.9, 0, 0x475569, { roleLabel: 'NOC SYSADMIN', isNightSecurity: true, seed: 513 });

      // --- FLOOR 3: 2D/3D Art Bay (Pen Displays), Narrative Corner, Daily Dailies Theatre, Foley Audio Booth, Mocap ---
      const fy2 = getCampusFloorY(2);
      addPartitionWall(-hw + 0.3, 4.6, -3.1, fy2, -2.8);
      addPartitionWall(4.6, hw - 0.3, -3.1, fy2, 6.6);
      // Pen Display Art Bay + Storyboards
      const artDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 0.78, 0.9)), darkMat);
      artDesk.position.set(-6.0, fy2 + 0.39, -4.6);
      const dailiesScreen = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 1.75, 0.08)), screenMat);
      dailiesScreen.position.set(1.5, fy2 + 1.8, -hd + 0.38);
      // Soundproof Foley Mic + Acoustic Wall (back-right)
      const foleyGlass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.1, 2.2, 3.2)), glassPartitionMat);
      foleyGlass.position.set(4.6, fy2 + 1.1, -4.6);
      foleyGlass.userData.noMerge = true;
      // Mocap Green-Screen Corner (front-right)
      const mocapWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.2, 2.8, 0.12)), greenScreenMat);
      mocapWall.position.set(6.6, fy2 + 1.4, hd - 0.42);
      const mocapFloor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.2, 0.05, 3.2)), greenScreenMat);
      mocapFloor.position.set(6.6, fy2 + 0.03, hd - 2.0);
      interiorGroup.add(artDesk, dailiesScreen, foleyGlass, mocapWall, mocapFloor);

      this.addPlaque(interiorGroup, 'ART · VFX & REVIEW THEATRE', 'Pen Displays · 4K Daily Dailies', -2.8, fy2 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'AUDIO & FOLEY BOOTH', 'Acoustic Mix · VO Mic Studio', 6.6, fy2 + 2.6, -2.98, 0, 1.75, 0.36, '#3b0764', '#e879f9');
      this.addPlaque(interiorGroup, 'MOCAP & DESIGN CORNER', 'Green-Screen · Storyboards', 6.6, fy2 + 2.6, 2.9, Math.PI);
      addNpc(2, -6.5, -3.9, Math.PI, 0x9333ea, { roleLabel: '3D / VFX ARTIST', seated: true, seed: 521 });
      addNpc(2, -5.0, -3.9, Math.PI, 0x7e22ce, { roleLabel: 'UI/UX DESIGNER', seated: true, seed: 523 });
      addNpc(2, 6.6, -4.6, 0, 0xec4899, { roleLabel: 'AUDIO ENGINEER', talking: true, seed: 522 });

      // --- FLOOR 4: Leadership Cabins, All-Hands Town Hall, Playtest Mirror Room, Recreation Zone ---
      const fy3 = getCampusFloorY(3);
      addPartitionWall(-hw + 0.3, -1.0, -3.1, fy3, -5.6);
      addPartitionWall(-1.0, hw - 0.3, -3.1, fy3, 4.4);
      const townLed = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.6, 2.1, 0.08)), screenMat);
      townLed.position.set(6.2, fy3 + 1.85, -hd + 0.38);
      const ttTable = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.2, 0.78, 1.3)), this.tm(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })));
      ttTable.position.set(-6.4, fy3 + 0.39, 4.2);
      const beanbag = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.55, 10, 8)), sofaMat);
      beanbag.scale.y = 0.55;
      beanbag.position.set(6.4, fy3 + 0.28, 4.5);
      interiorGroup.add(townLed, ttTable, beanbag);

      this.addPlaque(interiorGroup, 'STUDIO LEADERSHIP', 'Director · Exec Producer Cabins', -5.6, fy3 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'ALL-HANDS & PLAYTEST', 'Town Hall LED · One-Way Mirror', 4.4, fy3 + 2.6, -2.98);
      this.addPlaque(interiorGroup, 'RECREATION & LOUNGE', 'Table Tennis · Console · Nap Pods', -6.2, fy3 + 2.6, 2.9, Math.PI);
      addNpc(3, -5.6, -4.6, 0, 0x0f172a, { roleLabel: 'ENG MANAGER', talking: true, seed: 531 });
      addNpc(3, -7.8, -4.6, 0, 0x312e81, { roleLabel: 'STUDIO DIRECTOR', seated: true, talking: true, seed: 533 });
      addNpc(3, -7.8, 4.2, Math.PI / 2, 0x10b981, { roleLabel: 'DEV (BREAK TIME)', workingAction: 'idle', seed: 532 });

      // --- FLOOR 5 (Top): Creator RGB Streaming Studio, Data Analytics, Flex Bays & Rooftop Terrace ---
      const fy4 = getCampusFloorY(4);
      addPartitionWall(-hw + 0.3, hw - 0.3, -3.1, fy4, -4.6);
      const streamDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.78, 0.85)), darkMat);
      streamDesk.position.set(-5.6, fy4 + 0.39, -4.7);
      const ringLight = new THREE.Mesh(this.tg(new THREE.TorusGeometry(0.28, 0.035, 8, 18)), rgbMat);
      ringLight.position.set(-5.6, fy4 + 1.48, -5.1);
      const cafeTable = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.85, 0.85, 0.76, 12)), woodMat);
      cafeTable.position.set(6.2, fy4 + 0.38, 4.4);
      interiorGroup.add(streamDesk, ringLight, cafeTable);

      this.addPlaque(interiorGroup, 'CREATOR STREAM & ANALYTICS', 'RGB Esports Studio · LiveOps', -4.6, fy4 + 2.6, -2.98, 0, 1.9, 0.36, '#3b0764', '#f472b6');
      this.addPlaque(interiorGroup, 'ROOFTOP TERRACE & FLEX', 'Launch Parties · Contractor Bays', 5.8, fy4 + 2.6, 2.9, Math.PI);
      addNpc(4, -5.6, -3.9, Math.PI, 0xe11d48, { roleLabel: 'CREATOR · LIVEOPS', seated: true, seed: 541 });
      addNpc(4, 5.2, 4.4, Math.PI / 2, 0x38bdf8, { roleLabel: 'MARKETING LEAD', talking: true, seed: 542 });
    }

    // Batch static shell & interior geometry cleanly
    const sBatch = mergeStaticMeshesWithVertexColors(shellGroup, this.disposableMats, 0, this.isLowPower);
    const iBatch = mergeStaticMeshesWithVertexColors(interiorGroup, this.disposableMats, 0, this.isLowPower);
    this.disposableGeos.push(...sBatch.createdGeos, ...iBatch.createdGeos);

    this.runtimes.push({
      landmarkId: lm.id,
      spec: lm,
      interiorGroup,
      npcsGroup,
      npcs,
      screenMats: [screenMat],
      lightMats: [ceilingLightMat, rgbMat],
      statusSignTex,
      statusSignCanvas,
      lastScheduleOpen: null,
    });
  }

  private drawDynamicScheduleBoard(
    canvas: HTMLCanvasElement,
    tex: THREE.CanvasTexture,
    spec: CampusLandmarkSpec,
    isOpen: boolean,
    windowText: string,
  ): void {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = isOpen ? '#0b2239' : '#18141c';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = isOpen ? '#22c55e' : '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.title.slice(0, 28), 256, 46);
    ctx.fillStyle = isOpen ? '#4ade80' : '#fbbf24';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(isOpen ? `ACTIVE NOW (${windowText})` : `CLOSED (${windowText})`, 256, 94);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 16px sans-serif';
    ctx.fillText(
      spec.kind === 'college'
        ? '10 UG/PG Courses (F3) · Labs (F2) · Library/Seminar (F4)'
        : '5 Floors · Eng/QA (F2) · Art/Audio (F3) · Exec/Rec (F4) · Terrace (F5)',
      256,
      142,
    );
    tex.needsUpdate = true;
  }

  public update(
    playerX: number,
    playerZ: number,
    minuteOfDay: number,
    tSec: number,
    qualityTier: ResolvedQualityTier,
  ): void {
    const activeRange = qualityTier === 'potato' ? 38 : 62;
    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const dist = Math.hypot(rt.spec.centerX - playerX, rt.spec.centerZ - playerZ);
      const near = dist <= activeRange;
      rt.interiorGroup.visible = near;
      rt.npcsGroup.visible = near;
      if (!near) continue;

      const sched = getLandmarkScheduleStatus(rt.spec.kind, minuteOfDay);
      if (sched.isOpen !== rt.lastScheduleOpen) {
        rt.lastScheduleOpen = sched.isOpen;
        for (const lm of rt.lightMats) {
          lm.emissiveIntensity = sched.isOpen ? 0.92 : 0.14;
        }
        for (const sm of rt.screenMats) {
          sm.emissiveIntensity = sched.isOpen ? 0.8 : 0.12;
        }
        if (rt.statusSignCanvas && rt.statusSignTex) {
          this.drawDynamicScheduleBoard(rt.statusSignCanvas, rt.statusSignTex, rt.spec, sched.isOpen, sched.windowText);
        }
      }

      for (let j = 0; j < rt.npcs.length; j++) {
        const npc = rt.npcs[j];
        // Active day workforce/students stay 9AM-4PM (college) / 9AM-6PM (IT); security remains after hours
        const npcActive = sched.isOpen ? !npc.isNightSecurity || npc.floorIdx === 0 : Boolean(npc.isNightSecurity);
        npc.root.visible = npcActive;
        if (!npcActive) continue;

        if (npc.badgeSprite) {
          npc.badgeSprite.visible = dist <= 16;
        }

        let isMoving = false;
        let walkCycle = 0;
        if (npc.patrolAxis !== 'none' && npc.patrolSpan > 0) {
          const offset = Math.sin(tSec * 0.75 + npc.seed) * npc.patrolSpan;
          const dir = Math.cos(tSec * 0.75 + npc.seed);
          isMoving = true;
          walkCycle = tSec * 3.1 + npc.seed;
          if (npc.patrolAxis === 'x') {
            npc.root.position.set(npc.baseX + offset, npc.baseY, npc.baseZ);
            npc.root.rotation.y = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            npc.root.position.set(npc.baseX, npc.baseY, npc.baseZ + offset);
            npc.root.rotation.y = dir >= 0 ? 0 : Math.PI;
          }
        }
        animateArticulatedHuman(npc.rig, {
          isMoving,
          walkCycle,
          tSec,
          seated: npc.seated,
          talking: npc.talking,
          workingAction: npc.workingAction,
          seed: npc.seed,
        });
      }
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
