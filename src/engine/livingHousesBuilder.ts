import * as THREE from 'three';
import {
  buildLivingHouseColliders,
  HOUSE_FLOOR1_Y,
  HOUSE_FLOOR2_Y,
  HOUSE_STAIR_END_Z,
  HOUSE_STAIR_MAX_X,
  HOUSE_STAIR_MIN_X,
  HOUSE_STAIR_START_Z,
  HOUSE_STAIR_STEPS,
  LIVING_HOUSES,
  type LivingHouseSpec,
} from '../core/livingHouses';
import { isInProximityRange } from '../core/cityMapLayout';
import type { AabbCollider } from '../core/playerController';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import { WorldChunkStreamer } from '../core/worldStreaming';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ProceduralTextureSet } from './textures';

export interface HouseDoorHandle {
  doorKey: string;
  houseId: string;
  houseName: string;
  doorLabel: string;
  pivot: THREE.Group;
  proxyMesh: THREE.Mesh;
  isOpen: boolean;
  currentAngleY: number;
  openAngleY: number;
  collider: AabbCollider;
}

export interface HouseBedHandle {
  bedKey: string;
  houseId: string;
  houseName: string;
  isPlayerHome: boolean;
  residents: readonly string[];
  proxyMesh: THREE.Mesh;
}

interface HouseRuntimeVisual {
  spec: LivingHouseSpec;
  root: THREE.Group;
  interiorGroup: THREE.Group;
  fan1Pivot: THREE.Group;
  fan2Pivot: THREE.Group;
  bulbMats: THREE.MeshStandardMaterial[];
  windowMats: THREE.MeshStandardMaterial[];
  beaconGroup: THREE.Group | null;
}

export class LivingHousesVisuals {
  public readonly group = new THREE.Group();
  public readonly staticColliders: AabbCollider[] = [];
  public readonly doors = new Map<string, HouseDoorHandle>();
  public readonly beds = new Map<string, HouseBedHandle>();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly houses: HouseRuntimeVisual[] = [];
  private readonly streamer = new WorldChunkStreamer(56);
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;
  private lastUpdateTSec = -1;

  // Shared materials for performance & batching
  private readonly teakMat: THREE.MeshStandardMaterial;
  private readonly darkTeakMat: THREE.MeshStandardMaterial;
  private readonly graniteMat: THREE.MeshStandardMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshStandardMaterial;
  private readonly mattressMat: THREE.MeshStandardMaterial;
  private readonly pillowMat: THREE.MeshStandardMaterial;
  private readonly proxyMat: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, isLowPower = false) {
    this.isLowPower = isLowPower;
    this.group.name = 'CoimbatoreLivingHousesLayer';
    parent.add(this.group);

    this.teakMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xe6d3bc,
        map: textures.teakColor,
        roughness: 0.7,
      }),
    );
    this.darkTeakMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.72 }));
    this.graniteMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x6f6860, roughness: 0.86 }));
    this.brassMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.34, metalness: 0.65 }),
    );
    this.steelMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xc8cfd4, roughness: 0.36, metalness: 0.68 }),
    );
    this.glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xb4d6e6,
        roughness: 0.16,
        metalness: 0.12,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    this.mattressMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.9 }));
    this.pillowMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.88 }));
    this.proxyMat = this.tm(new THREE.MeshBasicMaterial({ visible: false }));

    for (const spec of LIVING_HOUSES) {
      this.buildLivingHouse(spec, textures);
    }
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private paintHousePlate(spec: LivingHouseSpec): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = spec.isPlayerHome ? '#19352e' : '#1d1510';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = spec.isPlayerHome ? '#f4c062' : '#c98842';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 118);

    ctx.fillStyle = '#fbf0dc';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${spec.houseNumber} ${spec.name}`.slice(0, 32), 256, 44, 480);

    ctx.fillStyle = spec.isPlayerHome ? '#8fe0c9' : '#e2be84';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(spec.residents.join(' · ').slice(0, 48), 256, 90, 480);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    return tex;
  }

  private buildCeilingFan(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    trimMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const rod = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)), this.brassMat);
    rod.position.set(x, y - 0.17, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, y - 0.34, z);
    pivot.userData.noMerge = true;
    const hub = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 10)), trimMat);
    pivot.add(hub);
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.56, 0.014, 0.1)), this.darkTeakMat);
      blade.position.set(Math.cos(ang) * 0.32, 0, Math.sin(ang) * 0.32);
      blade.rotation.y = -ang;
      pivot.add(blade);
    }
    parent.add(rod, pivot);
    return pivot;
  }

  private buildLivingHouse(spec: LivingHouseSpec, textures: ProceduralTextureSet): void {
    const g = new THREE.Group();
    g.position.set(spec.x, 0, spec.z);
    g.userData.noMerge = true;
    this.group.add(g);

    const w = spec.width; // 8.4
    const d = spec.depth; // 7.4
    const hw = w * 0.5; // 4.2
    const hd = d * 0.5; // 3.7
    const f1Y = HOUSE_FLOOR1_Y; // 0.08
    const f2Y = HOUSE_FLOOR2_Y; // 3.38
    const roofY = 6.45;
    const wallH1 = f2Y - f1Y; // 3.30
    const wallH2 = roofY - f2Y; // 3.07

    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: spec.facadeHex,
        map: this.isLowPower ? undefined : textures.plasterColor,
        roughness: 0.9,
      }),
    );
    const trimMat = this.tm(new THREE.MeshStandardMaterial({ color: spec.trimHex, roughness: 0.72 }));
    const accentMat = this.tm(new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.68 }));
    const floor1Mat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xe2d3bd,
        map: textures.floorColor,
        roughness: 0.84,
      }),
    );
    const floor2Mat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd9c2a6,
        map: textures.teakColor,
        roughness: 0.78,
      }),
    );
    const quiltMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: spec.isPlayerHome ? 0x2d7868 : spec.trimHex,
        roughness: 0.86,
      }),
    );
    const sofaMat = this.tm(new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.82 }));
    const windowMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x9ac6da,
        emissive: 0xffc778,
        emissiveIntensity: 0.08,
        roughness: 0.18,
        transparent: true,
        opacity: 0.55,
      }),
    );

    // 1. Foundation Plinth, Front Porch & Granite Entrance Steps (z = 4.9..5.55)
    const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.3, 0.14, d + 0.3)), this.graniteMat);
    plinth.position.set(0, 0.01, 0);
    plinth.receiveShadow = true;

    const porch = new THREE.Mesh(this.tg(new THREE.BoxGeometry(7.9, 0.14, 1.3)), this.graniteMat);
    porch.position.set(0, 0.01, hd + 0.62);
    porch.receiveShadow = true;

    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(2.4, 0.05, 0.22)),
        this.graniteMat,
      );
      step.position.set(0, 0.015 + (2 - s) * 0.025, hd + 1.28 + s * 0.22);
      g.add(step);
    }

    const floor1Mesh = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(w - 0.16, d - 0.16)), floor1Mat);
    floor1Mesh.rotation.x = -Math.PI / 2;
    floor1Mesh.position.set(0, f1Y, 0);
    floor1Mesh.receiveShadow = true;

    // 2. Exterior Perimeter Walls (Ground + 2nd Floor)
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, roofY, 0.22)), wallMat);
    backWall.position.set(0, roofY * 0.5, -hd + 0.11);
    backWall.castShadow = !this.isLowPower;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, roofY, d)), wallMat);
    leftWall.position.set(-hw + 0.11, roofY * 0.5, 0);
    leftWall.castShadow = !this.isLowPower;
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, roofY, d)), wallMat);
    rightWall.position.set(hw - 0.11, roofY * 0.5, 0);
    rightWall.castShadow = !this.isLowPower;
    rightWall.receiveShadow = true;

    // Front Wall — 1st Floor with center Main Doorway (-0.65..+0.65) + 2 framed windows
    const doorHalf = 0.65;
    const frontSideW = hw - doorHalf;
    for (const side of [-1, 1]) {
      const fx = side * (doorHalf + frontSideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(frontSideW, 0.96, 0.22)), wallMat);
      low.position.set(fx, f1Y + 0.48, hd - 0.11);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(frontSideW, wallH1 - 2.38, 0.22)), wallMat);
      top.position.set(fx, f1Y + 2.38 + (wallH1 - 2.38) * 0.5, hd - 0.11);
      const pillarL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.7, 1.42, 0.22)), wallMat);
      pillarL.position.set(side * (doorHalf + 0.35), f1Y + 1.67, hd - 0.11);
      const pillarR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 1.42, 0.22)), wallMat);
      pillarR.position.set(side * (hw - 0.38), f1Y + 1.67, hd - 0.11);
      const win = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.4, 1.28, 0.06)), windowMat);
      win.position.set(side * 2.4, f1Y + 1.66, hd - 0.11);
      win.userData.noMerge = true;
      const sill = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.56, 0.09, 0.32)), trimMat);
      sill.position.set(side * 2.4, f1Y + 0.98, hd - 0.05);
      g.add(low, top, pillarL, pillarR, win, sill);

      // Porch columns supporting 2nd-floor balcony
      const pCol = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.24, wallH1, 0.24)), wallMat);
      pCol.position.set(side * 3.6, f1Y + wallH1 * 0.5, hd + 1.02);
      const pBase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.32, 0.28, 0.32)), trimMat);
      pBase.position.set(side * 3.6, f1Y + 0.14, hd + 1.02);
      g.add(pCol, pBase);
    }
    const frontHeader1 = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, wallH1 - 2.38, 0.22)), wallMat);
    frontHeader1.position.set(0, f1Y + 2.38 + (wallH1 - 2.38) * 0.5, hd - 0.11);

    // Front Wall — 2nd Floor with open balcony doorway (-1.65..-0.35) & large window
    const f2LeftW = hw - 1.65; // 2.55
    const f2Left = new THREE.Mesh(this.tg(new THREE.BoxGeometry(f2LeftW, wallH2, 0.22)), wallMat);
    f2Left.position.set(-hw + f2LeftW * 0.5, f2Y + wallH2 * 0.5, hd - 0.11);
    const f2DoorHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.3, wallH2 - 2.25, 0.22)), wallMat);
    f2DoorHeader.position.set(-1.0, f2Y + 2.25 + (wallH2 - 2.25) * 0.5, hd - 0.11);
    const f2RightLow = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.55, 0.96, 0.22)), wallMat);
    f2RightLow.position.set(1.925, f2Y + 0.48, hd - 0.11);
    const f2RightTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.55, wallH2 - 2.25, 0.22)), wallMat);
    f2RightTop.position.set(1.925, f2Y + 2.25 + (wallH2 - 2.25) * 0.5, hd - 0.11);
    const f2PierL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 1.3, 0.22)), wallMat);
    f2PierL.position.set(0.12, f2Y + 1.6, hd - 0.11);
    const f2PierR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.2, 1.3, 0.22)), wallMat);
    f2PierR.position.set(3.6, f2Y + 1.6, hd - 0.11);
    const f2Win = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.35, 1.26, 0.06)), windowMat);
    f2Win.position.set(1.82, f2Y + 1.6, hd - 0.11);
    f2Win.userData.noMerge = true;

    // 3. 2nd-Floor Structural Slab with Exact Stairwell Cutout + Street Balcony
    // Main West/Center 2nd-floor slab (x: -4.1..2.35, z: -3.6..3.65)
    const slabThickness = 0.2;
    const slabMain = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.45, slabThickness, 7.25)), trimMat);
    slabMain.position.set(-0.875, f2Y - slabThickness * 0.5, 0.02);
    slabMain.receiveShadow = true;
    const floor2Overlay = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(6.42, 7.2)), floor2Mat);
    floor2Overlay.rotation.x = -Math.PI / 2;
    floor2Overlay.position.set(-0.875, f2Y + 0.004, 0.02);
    floor2Overlay.receiveShadow = true;

    // Rear 2nd-floor Landing at top of stairs (x: 2.35..4.1, z: -3.6..-2.4)
    const landingSlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.75, slabThickness, 1.22)), trimMat);
    landingSlab.position.set(3.225, f2Y - slabThickness * 0.5, -2.99);
    const landingOverlay = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(1.72, 1.2)), floor2Mat);
    landingOverlay.rotation.x = -Math.PI / 2;
    landingOverlay.position.set(3.225, f2Y + 0.004, -2.99);

    // Front 2nd-floor Balcony Terrace (x: -4.05..2.35, z: 3.65..4.75) + Railing
    const balconySlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.4, slabThickness, 1.15)), trimMat);
    balconySlab.position.set(-0.85, f2Y - slabThickness * 0.5, hd + 0.56);
    const balconyTop = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(6.35, 1.12)), floor1Mat);
    balconyTop.rotation.x = -Math.PI / 2;
    balconyTop.position.set(-0.85, f2Y + 0.004, hd + 0.56);
    const frontRail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.4, 0.1, 0.1)), this.darkTeakMat);
    frontRail.position.set(-0.85, f2Y + 0.92, hd + 1.08);
    const frontRailWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.4, 0.42, 0.08)), wallMat);
    frontRailWall.position.set(-0.85, f2Y + 0.21, hd + 1.08);
    for (let rx = -3.9; rx <= 2.2; rx += 0.68) {
      const baluster = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.024, 0.024, 0.5, 6)), this.brassMat);
      baluster.position.set(rx, f2Y + 0.64, hd + 1.08);
      g.add(baluster);
    }
    for (const sx of [-3.98, 2.28]) {
      const sideRail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.1, 0.92, 1.12)), this.darkTeakMat);
      sideRail.position.set(sx, f2Y + 0.46, hd + 0.56);
      g.add(sideRail);
    }

    // 4. Properly Engineered 15-Step 2nd-Floor Staircase (x: 2.38..3.98, z: +2.6 -> -2.4)
    const stairRun = HOUSE_STAIR_START_Z - HOUSE_STAIR_END_Z; // 5.0
    const stairRise = f2Y - f1Y; // 3.30
    const stepDepth = stairRun / HOUSE_STAIR_STEPS;
    const stepRise = stairRise / HOUSE_STAIR_STEPS;
    const stairCenterX = (HOUSE_STAIR_MIN_X + HOUSE_STAIR_MAX_X) * 0.5;
    const stairWidth = HOUSE_STAIR_MAX_X - HOUSE_STAIR_MIN_X - 0.06;

    for (let s = 0; s < HOUSE_STAIR_STEPS; s++) {
      const stepTopY = f1Y + (s + 1) * stepRise;
      const stepZ = HOUSE_STAIR_START_Z - (s + 0.5) * stepDepth;
      const riser = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(stairWidth, stepTopY - f1Y, stepDepth + 0.02)),
        wallMat,
      );
      riser.position.set(stairCenterX, f1Y + (stepTopY - f1Y) * 0.5, stepZ);
      const tread = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(stairWidth + 0.03, 0.04, stepDepth + 0.04)),
        this.teakMat,
      );
      tread.position.set(stairCenterX, stepTopY - 0.015, stepZ);
      g.add(riser, tread);
    }
    // Sloped Handrail along inner edge of staircase (x = 2.38)
    const railSlopeLen = Math.hypot(stairRun, stairRise);
    const stairHandrail = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.07, 0.07, railSlopeLen)),
      this.darkTeakMat,
    );
    stairHandrail.position.set(HOUSE_STAIR_MIN_X, (f1Y + f2Y) * 0.5 + 0.85, (HOUSE_STAIR_START_Z + HOUSE_STAIR_END_Z) * 0.5);
    stairHandrail.rotation.x = Math.atan2(stairRise, stairRun);
    // 2nd-floor stairwell guardrails (prevent falling off stairwell on floor 2)
    const wellRailSide = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.1, 0.9, 5.05)), this.darkTeakMat);
    wellRailSide.position.set(2.3, f2Y + 0.45, 0.12);
    const wellRailEnd = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.72, 0.9, 0.1)), this.darkTeakMat);
    wellRailEnd.position.set(3.18, f2Y + 0.45, 2.62);

    // 5. Roof Crown (Terracotta pitched eaves or flat parapet with Syntex water tank)
    const roofSlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.5, 0.24, d + 0.5)), trimMat);
    roofSlab.position.set(0, roofY + 0.12, 0);
    roofSlab.castShadow = !this.isLowPower;
    const roofParapet = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.2, 0.36, d + 0.2)), wallMat);
    roofParapet.position.set(0, roofY + 0.42, 0);
    if (spec.style === 'heritage_terracotta' || spec.style === 'pastel_peach') {
      const pitchRoof = new THREE.Mesh(this.tg(new THREE.ConeGeometry(6.3, 1.45, 4)), trimMat);
      pitchRoof.rotation.y = Math.PI / 4;
      pitchRoof.position.set(0, roofY + 0.95, 0);
      g.add(pitchRoof);
    }
    const tank = new THREE.Mesh(
      this.tg(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 10)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.6 })),
    );
    tank.position.set(-2.9, roofY + 0.82, -2.5);

    // House Nameplate Signboard above front porch
    const plateTex = this.paintHousePlate(spec);
    const plate = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(4.4, 0.95)),
      this.tm(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45 })),
    );
    plate.position.set(0, f2Y + 0.28, hd + 1.16);
    plate.userData.noMerge = true;

    // Beacon marker for Player's Home when night falls
    let beaconGroup: THREE.Group | null = null;
    if (spec.isPlayerHome) {
      beaconGroup = new THREE.Group();
      const ring = new THREE.Mesh(
        this.tg(new THREE.TorusGeometry(0.65, 0.06, 8, 20)),
        this.tm(new THREE.MeshBasicMaterial({ color: 0xf4c062, transparent: true, opacity: 0.85 })),
      );
      ring.rotation.x = Math.PI / 2;
      beaconGroup.add(ring);
      beaconGroup.position.set(0, f1Y + 2.95, hd + 1.3);
      beaconGroup.visible = false;
      beaconGroup.userData.noMerge = true;
      g.add(beaconGroup);
    }

    // 6. Opening Hinged Doors (Main Entrance Door + 2nd-Floor Master Bedroom Door)
    const createDoor = (
      doorKind: string,
      doorLabel: string,
      hingeX: number,
      baseY: number,
      zPos: number,
      doorW: number,
      doorH: number,
      minY: number,
      maxY: number,
      openAngle: number,
    ) => {
      const pivot = new THREE.Group();
      pivot.position.set(hingeX, baseY, zPos);
      pivot.userData.noMerge = true;

      const leaf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorW, doorH, 0.07)), this.darkTeakMat);
      leaf.position.set(doorW * 0.5, doorH * 0.5, 0);
      const panel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorW * 0.72, doorH * 0.36, 0.09)), this.teakMat);
      panel.position.set(doorW * 0.5, doorH * 0.68, 0);
      const handle = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.04, 8, 8)), this.brassMat);
      handle.position.set(doorW - 0.12, doorH * 0.44, 0.055);
      const backHandle = handle.clone();
      backHandle.position.z = -0.055;

      const proxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorW + 0.12, doorH + 0.1, 0.34)), this.proxyMat);
      proxy.position.set(doorW * 0.5, doorH * 0.5, 0);
      const doorKey = `housedoor:${spec.id}:${doorKind}`;
      proxy.userData.interactKey = doorKey;
      proxy.userData.houseDoorKey = doorKey;
      proxy.userData.noMerge = true;

      pivot.add(leaf, panel, handle, backHandle, proxy);
      g.add(pivot);
      this.interactProxies.push(proxy);

      const collider: AabbCollider = {
        minX: spec.x + hingeX,
        maxX: spec.x + hingeX + doorW,
        minZ: spec.z + zPos - 0.14,
        maxZ: spec.z + zPos + 0.14,
        minY,
        maxY,
      };
      this.doors.set(doorKey, {
        doorKey,
        houseId: spec.id,
        houseName: `${spec.houseNumber} ${spec.name}`,
        doorLabel,
        pivot,
        proxyMesh: proxy,
        isOpen: false,
        currentAngleY: 0,
        openAngleY: openAngle,
        collider,
      });
    };

    createDoor('main', 'Main House Door', -doorHalf, f1Y, hd - 0.11, doorHalf * 2, 2.36, 0, 2.0, -1.48);
    createDoor('bedroom', 'Bedroom Door', -0.55, f2Y, 0.9, 1.1, 2.22, 2.1, 7.0, -1.48);

    // 7. Real Living Interiors (Ground Floor Living Room & Kitchen + 2nd Floor Bedroom)
    const interiorGroup = new THREE.Group();
    interiorGroup.userData.noMerge = true;

    // 1st Floor Living Room (Sofa, Coffee Table, Rug, TV Console)
    const rug1 = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.8, 0.018, 2.2)), quiltMat);
    rug1.position.set(-1.6, f1Y + 0.01, 1.6);
    const sofaBase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.86, 0.42, 1.9)), this.darkTeakMat);
    sofaBase.position.set(-3.42, f1Y + 0.21, 1.65);
    const sofaCushion = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.76, 0.16, 1.8)), sofaMat);
    sofaCushion.position.set(-3.38, f1Y + 0.48, 1.65);
    const sofaBack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.52, 1.9)), sofaMat);
    sofaBack.position.set(-3.76, f1Y + 0.68, 1.65);
    const coffeeTbl = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.44, 0.9)), this.teakMat);
    coffeeTbl.position.set(-1.45, f1Y + 0.22, 1.65);
    const teaPot = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 10)), this.brassMat);
    teaPot.position.set(-1.45, f1Y + 0.53, 1.65);

    // 1st Floor Kitchen Counter & Dining Table (Rear)
    const kitCounter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(5.6, 0.86, 0.72)), this.graniteMat);
    kitCounter.position.set(-1.05, f1Y + 0.43, -3.12);
    const kitStove = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.66, 0.08, 0.44)), this.steelMat);
    kitStove.position.set(-2.3, f1Y + 0.9, -3.1);
    const kitPot = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.12, 0.1, 0.14, 12)), this.brassMat);
    kitPot.position.set(-2.3, f1Y + 1.0, -3.1);
    const diningTbl = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.65, 0.76, 0.95)), this.teakMat);
    diningTbl.position.set(-0.55, f1Y + 0.38, -1.6);
    for (const dx of [-0.95, -0.15]) {
      const chair = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.42, 0.46, 0.42)), this.darkTeakMat);
      chair.position.set(dx, f1Y + 0.23, -0.95);
      interiorGroup.add(chair);
    }

    // 2nd Floor Partition Wall (z = +0.9, doorway -0.55..+0.55)
    const partL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.45, wallH2, 0.18)), wallMat);
    partL.position.set(-2.275, f2Y + wallH2 * 0.5, 0.9);
    const partR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.75, wallH2, 0.18)), wallMat);
    partR.position.set(1.425, f2Y + wallH2 * 0.5, 0.9);
    const partHdr = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.1, wallH2 - 2.22, 0.18)), wallMat);
    partHdr.position.set(0, f2Y + 2.22 + (wallH2 - 2.22) * 0.5, 0.9);

    // 2nd Floor Master Bedroom: Teak Bed, Pillows, Quilt, Wardrobe, Study Lamp
    const bedFrame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 0.36, 1.8)), this.darkTeakMat);
    bedFrame.position.set(-2.45, f2Y + 0.18, -2.4);
    const headboard = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.14, 0.92, 1.86)), this.darkTeakMat);
    headboard.position.set(-3.45, f2Y + 0.46, -2.4);
    const mattress = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.94, 0.18, 1.66)), this.mattressMat);
    mattress.position.set(-2.4, f2Y + 0.45, -2.4);
    const blanket = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.32, 0.2, 1.68)), quiltMat);
    blanket.position.set(-2.08, f2Y + 0.46, -2.4);
    for (const pz of [-2.82, -1.98]) {
      const pillow = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.38, 0.12, 0.56)), this.pillowMat);
      pillow.position.set(-3.16, f2Y + 0.58, pz);
      interiorGroup.add(pillow);
    }

    const wardrobe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 2.05, 0.72)), this.darkTeakMat);
    wardrobe.position.set(1.5, f2Y + 1.025, -3.0);

    // Interactive Bed Proxy (allows player to sleep in bed at Home to complete the day!)
    const bedKey = `housebed:${spec.id}`;
    const bedProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.2, 0.9, 1.9)), this.proxyMat);
    bedProxy.position.set(-2.45, f2Y + 0.45, -2.4);
    bedProxy.userData.interactKey = bedKey;
    bedProxy.userData.houseBedKey = bedKey;
    bedProxy.userData.noMerge = true;
    interiorGroup.add(bedProxy);
    this.interactProxies.push(bedProxy);
    this.beds.set(bedKey, {
      bedKey,
      houseId: spec.id,
      houseName: `${spec.houseNumber} ${spec.name}`,
      isPlayerHome: Boolean(spec.isPlayerHome),
      residents: spec.residents,
      proxyMesh: bedProxy,
    });

    // Warm Ceiling Fans & Pendant Lights (1st & 2nd floor)
    const fan1Pivot = this.buildCeilingFan(interiorGroup, -1.2, f2Y - 0.22, 1.0, trimMat);
    const fan2Pivot = this.buildCeilingFan(interiorGroup, -1.2, roofY, -1.5, trimMat);
    const bulbMats: THREE.MeshStandardMaterial[] = [];
    for (const [bx, by, bz] of [
      [-1.2, f2Y - 0.65, -1.6],
      [-2.2, roofY - 0.45, -2.4],
    ] as const) {
      const bm = this.tm(
        new THREE.MeshStandardMaterial({
          color: 0xffe6b0,
          emissive: 0xffbf60,
          emissiveIntensity: 1.1,
          roughness: 0.25,
        }),
      );
      bulbMats.push(bm);
      const bulb = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.075, 8, 6)), bm);
      bulb.position.set(bx, by, bz);
      interiorGroup.add(bulb);
    }

    interiorGroup.add(
      rug1,
      sofaBase,
      sofaCushion,
      sofaBack,
      coffeeTbl,
      teaPot,
      kitCounter,
      kitStove,
      kitPot,
      diningTbl,
      partL,
      partR,
      partHdr,
      bedFrame,
      headboard,
      mattress,
      blanket,
      wardrobe,
    );

    g.add(
      plinth,
      porch,
      floor1Mesh,
      backWall,
      leftWall,
      rightWall,
      frontHeader1,
      f2Left,
      f2DoorHeader,
      f2RightLow,
      f2RightTop,
      f2PierL,
      f2PierR,
      f2Win,
      slabMain,
      floor2Overlay,
      landingSlab,
      landingOverlay,
      balconySlab,
      balconyTop,
      frontRail,
      frontRailWall,
      stairHandrail,
      wellRailSide,
      wellRailEnd,
      roofSlab,
      roofParapet,
      tank,
      plate,
      interiorGroup,
    );

    const batched = mergeStaticMeshesWithVertexColors(g, this.disposableMats, 0, this.isLowPower);
    this.disposableGeos.push(...batched.createdGeos);

    this.staticColliders.push(...buildLivingHouseColliders(spec));
    this.houses.push({
      spec,
      root: g,
      interiorGroup,
      fan1Pivot,
      fan2Pivot,
      bulbMats,
      windowMats: [windowMat],
      beaconGroup,
    });
    this.streamer.register({
      x: spec.x,
      z: spec.z,
      radiusBias: spec.isPlayerHome ? 36 : 0,
      setVisible: (vis) => {
        g.visible = vis;
      },
    });
  }

  public toggleDoor(doorKey: string): { ok: boolean; isOpen: boolean; message: string } {
    const door = this.doors.get(doorKey);
    if (!door) {
      return { ok: false, isOpen: false, message: 'Door not found.' };
    }
    door.isOpen = !door.isOpen;
    return {
      ok: true,
      isOpen: door.isOpen,
      message: `${door.isOpen ? 'Opened' : 'Closed'} ${door.doorLabel} (${door.houseName})`,
    };
  }

  public appendClosedDoorColliders(out: AabbCollider[]): void {
    for (const door of this.doors.values()) {
      if (!door.isOpen) {
        out.push(door.collider);
      }
    }
  }

  public update(
    playerX: number,
    playerZ: number,
    sunElevation: number,
    qualityTier: ResolvedQualityTier,
    tSec: number,
    shopClosedForNight = false,
  ): void {
    const dt = this.lastUpdateTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastUpdateTSec));
    this.lastUpdateTSec = tSec;

    const isNight = sunElevation < 0.22;
    const doorAlpha = 1 - Math.exp(-9.0 * dt);
    for (const door of this.doors.values()) {
      const target = door.isOpen ? door.openAngleY : 0;
      door.currentAngleY = THREE.MathUtils.lerp(door.currentAngleY, target, doorAlpha);
      door.pivot.rotation.y = door.currentAngleY;
    }

    this.streamer.update(playerX, playerZ, qualityTier);
    const fanRange = qualityTier === 'potato' ? 28 : 48;
    for (const h of this.houses) {
      if (!h.root.visible) continue;
      const near = isInProximityRange(playerX, playerZ, h.spec.x, h.spec.z, fanRange);
      if (near) {
        h.fan1Pivot.rotation.y += dt * 4.2;
        h.fan2Pivot.rotation.y += dt * 4.2;
      }
      const winEmissive = isNight ? 0.65 : 0.06;
      for (const wm of h.windowMats) {
        wm.emissiveIntensity = winEmissive;
      }
      const bulbEmissive = isNight ? 1.75 : 0.85;
      for (const bm of h.bulbMats) {
        bm.emissiveIntensity = bulbEmissive;
      }
      if (h.beaconGroup) {
        h.beaconGroup.visible = shopClosedForNight;
        if (shopClosedForNight) {
          h.beaconGroup.position.y = HOUSE_FLOOR1_Y + 2.95 + Math.sin(tSec * 3.0) * 0.12;
        }
      }
    }
  }

  public dispose(): void {
    this.streamer.clear();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
