import * as THREE from 'three';
import {
  ATM_KIOSKS,
  getPoliceCellGateCollider,
  INDIAN_HOSPITALS,
  INDIAN_PETROL_BUNK,
  INDIAN_POLICE_STATION,
  POLICE_PARKING_PAD,
  type AtmKioskSpec,
  type IndianHospitalSpec,
} from '../core/civicFacilities';
import { INDIAN_RTO_OFFICE, RTO_CONE_POSITIONS } from '../core/rtoLicensing';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import type { AabbCollider } from '../core/playerController';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  createIndianPoliceOfficerRig,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import type { ProceduralTextureSet } from './textures';

interface FacilityDoorHandle {
  key: string;
  title: string;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  isOpen: boolean;
  angle: number;
  collider: AabbCollider;
  centerX: number;
  centerZ: number;
}

export class CivicFacilitiesVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];
  public readonly doors = new Map<string, FacilityDoorHandle>();

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;

  private readonly fans: THREE.Group[] = [];
  private readonly flagMesh: THREE.Mesh | null = null;
  private readonly policeRedLight: THREE.MeshStandardMaterial;
  private readonly policeBlueLight: THREE.MeshStandardMaterial;
  private readonly cellGateGroup: THREE.Group;
  private cellGateOpenProgress = 1;
  private readonly cellGateCollider: AabbCollider;
  private readonly interiorGroups: { group: THREE.Group; x: number; z: number }[] = [];
  private readonly facilityNpcs: { rig: ArticulatedHumanInstance; seated: boolean; talking: boolean; seed: number; x: number; z: number }[] = [];
  private rtoCheckpointRing: THREE.Mesh | null = null;
  private rtoCheckpointBeam: THREE.Mesh | null = null;

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, isLowPower = false) {
    this.isLowPower = isLowPower;
    this.group.name = 'IndianPoliceAndHospitalsLayer';
    parent.add(this.group);

    this.policeRedLight = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xff2828,
        emissive: 0xff1e1e,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
    );
    this.policeBlueLight = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x2478ff,
        emissive: 0x1a68ff,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }),
    );

    const { cellGate, flag } = this.buildPoliceStation(textures);
    this.cellGateGroup = cellGate;
    this.flagMesh = flag;
    this.cellGateCollider = getPoliceCellGateCollider();

    for (const hosp of INDIAN_HOSPITALS) {
      this.buildHospital(hosp, textures);
    }
    this.buildPetrolBunk();
    for (const atm of ATM_KIOSKS) {
      this.buildAtmBooth(atm);
    }
    this.buildRtoOfficeAndTestTrack(textures);
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private paintBoard(
    title: string,
    tamil: string,
    subtitle: string,
    bgHex: string,
    borderHex: string,
    titleHex: string,
    subHex: string,
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 176;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 768, 176);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 756, 164);

    ctx.fillStyle = subHex;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tamil, 384, 42);

    ctx.fillStyle = titleHex;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(title, 384, 96);

    ctx.fillStyle = '#e5ece8';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(subtitle, 384, 140);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    return tex;
  }

  private addCeilingFan(parent: THREE.Group, x: number, y: number, z: number): void {
    const metalMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2c3338, roughness: 0.5, metalness: 0.5 }));
    const bladeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.6 }));
    const piv = new THREE.Group();
    piv.position.set(x, y, z);
    const rod = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6)), metalMat);
    rod.position.y = 0.2;
    const hub = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10)), metalMat);
    piv.add(rod, hub);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.65, 0.018, 0.12)), bladeMat);
      blade.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      blade.rotation.y = -a;
      piv.add(blade);
    }
    parent.add(piv);
    this.fans.push(piv);
  }

  private addDoubleDoors(
    parent: THREE.Group,
    key: string,
    title: string,
    cx: number,
    cz: number,
    facingYaw: number,
    hd: number,
    doorHalf: number,
    frameMat: THREE.Material,
    glassMat: THREE.Material,
    initiallyOpen = true,
  ): void {
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-doorHalf, 0, hd - 0.12);
    const rightPivot = new THREE.Group();
    rightPivot.position.set(doorHalf, 0, hd - 0.12);

    const leafW = doorHalf - 0.04;
    for (const [piv, sign] of [
      [leftPivot, 1],
      [rightPivot, -1],
    ] as const) {
      const frame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(leafW, 2.55, 0.07)), frameMat);
      frame.position.set(sign * leafW * 0.5, 1.32, 0);
      const pane = new THREE.Mesh(this.tg(new THREE.BoxGeometry(leafW * 0.72, 1.85, 0.09)), glassMat);
      pane.position.set(sign * leafW * 0.5, 1.42, 0);
      piv.add(frame, pane);
      parent.add(piv);
    }

    const angle = initiallyOpen ? 1.46 : 0;
    leftPivot.rotation.y = angle;
    rightPivot.rotation.y = -angle;

    const proxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(doorHalf * 2.2, 2.7, 1.35)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.set(0, 1.3, hd - 0.05);
    proxy.userData.interactKey = `civicdoor:${key}`;
    parent.add(proxy);
    this.interactProxies.push(proxy);

    const cosY = Math.cos(facingYaw);
    const sinY = Math.sin(facingYaw);
    const wx = cx + (hd - 0.12) * sinY;
    const wz = cz + (hd - 0.12) * cosY;
    const rCos = Math.abs(cosY);
    const rSin = Math.abs(sinY);
    const rw = doorHalf * rCos + 0.25 * rSin;
    const rd = doorHalf * rSin + 0.25 * rCos;

    this.doors.set(key, {
      key,
      title,
      leftPivot,
      rightPivot,
      isOpen: initiallyOpen,
      angle,
      collider: { minX: wx - rw, maxX: wx + rw, minZ: wz - rd, maxZ: wz + rd },
      centerX: wx,
      centerZ: wz,
    });
  }

  private buildPoliceStation(textures: ProceduralTextureSet): {
    cellGate: THREE.Group;
    flag: THREE.Mesh;
  } {
    const ps = INDIAN_POLICE_STATION;
    const root = new THREE.Group();
    const baseY = sampleCityGroundElevation(ps.centerX, ps.centerZ);
    root.position.set(ps.centerX, baseY, ps.centerZ);
    root.rotation.y = ps.facingYaw;
    this.group.add(root);

    const w = ps.width;
    const d = ps.depth;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const h = 4.35;
    const doorHalf = 1.6;

    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf4ebd9,
        bumpMap: this.isLowPower ? undefined : textures.plasterBump,
        bumpScale: 0.015,
        roughness: 0.88,
      }),
    );
    const khakiBandMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x9b7948, roughness: 0.78 }));
    const navyTrimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e3568, roughness: 0.65 }));
    const crimsonTrimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x9e2a2b, roughness: 0.68 }));
    const floorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xdad2c4,
        map: textures.floorColor,
        roughness: 0.82,
      }),
    );
    const teakMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x6e4425, map: textures.teakColor, roughness: 0.68 }),
    );
    const steelMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x454e56, roughness: 0.42, metalness: 0.72 }),
    );
    const glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xaad0e2,
        roughness: 0.16,
        metalness: 0.12,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );

    // Floor, Plinth, Veranda Steps & Roof (non-coplanar so interior tiles never z-fight)
    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = -1;
    floorMat.polygonOffsetUnits = -1;
    const floor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w - 0.16, 0.08, d - 0.16)), floorMat);
    floor.position.y = -0.025;
    floor.receiveShadow = true;

    const plinth = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(w + 0.5, 0.14, d + 0.5)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x5d564e, roughness: 0.9 })),
    );
    plinth.position.set(0, -0.1, 0);

    const veranda = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(w + 0.8, 0.12, 1.9)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x7b7268, roughness: 0.88 })),
    );
    veranda.position.set(0, -0.06, hd + 0.95);
    veranda.receiveShadow = true;

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.5, 0.34, d + 0.5)), wallMat);
    roof.position.set(0, h + 0.17, 0);
    roof.castShadow = !this.isLowPower;

    const parapetTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.65, 0.3, d + 0.65)), navyTrimMat);
    parapetTop.position.set(0, h + 0.495, 0);
    const parapetCrimson = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.68, 0.14, d + 0.68)), crimsonTrimMat);
    parapetCrimson.position.set(0, h + 0.72, 0);

    // Perimeter Walls + Front Windows (side walls trimmed to avoid corner z-fighting)
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.26)), wallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.13);
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, h, d - 0.54)), wallMat);
    leftWall.position.set(-hw + 0.13, h * 0.5, 0);
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, h, d - 0.54)), wallMat);
    rightWall.position.set(hw - 0.13, h * 0.5, 0);

    // Khaki lower dado stripe around exterior walls (offset outward slightly so never coplanar)
    const backBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.04, 1.08, 0.04)), khakiBandMat);
    backBand.position.set(0, 0.54, -hd - 0.02);
    const leftBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.04, 1.08, d + 0.02)), khakiBandMat);
    leftBand.position.set(-hw - 0.02, 0.54, 0);
    const rightBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.04, 1.08, d + 0.02)), khakiBandMat);
    rightBand.position.set(hw + 0.02, 0.54, 0);

    const sideW = hw - doorHalf;
    for (const side of [-1, 1]) {
      const cx = side * (doorHalf + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.05, 0.26)), khakiBandMat);
      low.position.set(cx, 0.525, hd - 0.13);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.45, 0.26)), wallMat);
      top.position.set(cx, h - 0.725, hd - 0.13);
      const glass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.5, 1.85, 0.06)), glassMat);
      glass.position.set(cx, 1.98, hd - 0.13);
      // Porch columns
      const col = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.32, 3.3, 0.32)), wallMat);
      col.position.set(side * (doorHalf + 0.65), 1.65, hd + 1.48);
      root.add(low, top, glass, col);
    }
    const doorHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, 1.5, 0.26)), wallMat);
    doorHeader.position.set(0, h - 0.75, hd - 0.13);

    // Entrance Porch Canopy + Rotating Red & Blue Police Beacons
    const canopy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.2, 0.18, 1.95)), navyTrimMat);
    canopy.position.set(0, 3.25, hd + 0.85);
    const beaconRed = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10)), this.policeRedLight);
    beaconRed.position.set(-1.35, 3.45, hd + 1.6);
    const beaconBlue = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10)), this.policeBlueLight);
    beaconBlue.position.set(1.35, 3.45, hd + 1.6);

    // Bilingual Tamil Nadu Police Station Board
    const boardTex = this.paintBoard(
      ps.name,
      ps.tamilTitle,
      ps.subtitle,
      '#1a2c54',
      '#e3b145',
      '#ffffff',
      '#ffd166',
    );
    const signMesh = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(8.6, 1.55)),
      this.tm(new THREE.MeshBasicMaterial({ map: boardTex })),
    );
    signMesh.position.set(0, 4.1, hd + 0.24);

    // Indian Tricolor Flag on Courtyard Mast (front-right corner)
    const pole = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.05, 0.07, 5.2, 8)), steelMat);
    pole.position.set(hw - 1.1, 2.6, hd + 1.25);
    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 192;
    flagCanvas.height = 128;
    const fctx = flagCanvas.getContext('2d')!;
    fctx.fillStyle = '#ff9933';
    fctx.fillRect(0, 0, 192, 42);
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 42, 192, 44);
    fctx.fillStyle = '#138808';
    fctx.fillRect(0, 86, 192, 42);
    fctx.strokeStyle = '#000080';
    fctx.lineWidth = 3;
    fctx.beginPath();
    fctx.arc(96, 64, 14, 0, Math.PI * 2);
    fctx.stroke();
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(flagTex);
    const flag = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(1.15, 0.76)),
      this.tm(new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.75 })),
    );
    flag.position.set(hw - 0.5, 4.78, hd + 1.25);

    this.addDoubleDoors(
      root,
      'police_main',
      'Police Station Entrance',
      ps.centerX,
      ps.centerZ,
      ps.facingYaw,
      hd,
      doorHalf,
      teakMat,
      glassMat,
      true,
    );

    root.add(
      floor,
      plinth,
      veranda,
      roof,
      parapetTop,
      parapetCrimson,
      backWall,
      leftWall,
      rightWall,
      backBand,
      leftBand,
      rightBand,
      doorHeader,
      canopy,
      beaconRed,
      beaconBlue,
      signMesh,
      pole,
      flag,
    );

    // === DEDICATED SIDE PARKING BAY SOUTH OF POLICE STATION (clean parallel patrol bay, clear of front doors!) ===
    const parkGroup = new THREE.Group();
    parkGroup.position.set(POLICE_PARKING_PAD.centerX, 0.02, POLICE_PARKING_PAD.centerZ);
    this.group.add(parkGroup);

    const parkAsphaltMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.9 }));
    const stripeMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const whiteStripeMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const parkSlab = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(POLICE_PARKING_PAD.width + 2.2, 0.05, POLICE_PARKING_PAD.depth)),
      parkAsphaltMat,
    );
    parkSlab.position.set(-0.9, -0.015, 0);
    parkSlab.receiveShadow = true;
    parkGroup.add(parkSlab);

    for (const sz of [-2.45, 2.45]) {
      const sideLine = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(7.2, 0.14)), stripeMat);
      sideLine.rotation.x = -Math.PI / 2;
      sideLine.position.set(0.2, 0.018, sz);
      parkGroup.add(sideLine);
    }
    const backBar = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(0.16, 5.04)), stripeMat);
    backBar.rotation.x = -Math.PI / 2;
    backBar.position.set(3.75, 0.018, 0);
    const stopper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.24, 0.14, 2.3)), whiteStripeMat);
    stopper.position.set(3.2, 0.07, 0);
    const pSignTex = this.paintBoard(
      'TN-38 POLICE PATROL PARKING',
      'B-2 STATION SIDE BAY',
      'KEEP CLEAR · PATROL JEEP',
      '#1e3568',
      '#facc15',
      '#ffffff',
      '#fde047',
    );
    const pSign = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(2.6, 0.68)),
      this.tm(new THREE.MeshBasicMaterial({ map: pSignTex })),
    );
    pSign.position.set(4.15, 2.0, 0);
    pSign.rotation.y = -Math.PI / 2;
    const pPost = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8)), steelMat);
    pPost.position.set(4.2, 1.1, 0);
    parkGroup.add(backBar, stopper, pSign, pPost);

    // === FULL INTERIOR ===
    const interior = new THREE.Group();
    root.add(interior);
    this.interiorGroups.push({ group: interior, x: ps.centerX, z: ps.centerZ });

    // 1. Reception / Duty Inspector Counter (lx: -5.6..-1.6, lz: 0.05..0.85)
    const desk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 0.96, 0.75)), teakMat);
    desk.position.set(-3.6, 0.48, 0.45);
    const deskTop = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(3.92, 0.06, 0.85)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.45 })),
    );
    deskTop.position.set(-3.6, 0.99, 0.45);
    // FIR Register, Computer Monitor & Landline Phone on Duty Desk
    const firBook = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.38, 0.06, 0.28)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.7 })),
    );
    firBook.position.set(-2.5, 1.05, 0.45);
    const monitor = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.48, 0.34, 0.05)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x16222c, emissive: 0x265578, emissiveIntensity: 0.6 })),
    );
    monitor.position.set(-4.3, 1.24, 0.42);
    const deskProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(3.8, 1.4, 1.2)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    deskProxy.position.set(-3.6, 1.0, 0.45);
    deskProxy.userData.interactKey = 'police_desk';
    interior.add(desk, deskTop, firBook, monitor, deskProxy);
    this.interactProxies.push(deskProxy);

    // 2. Constable Briefing Desk, Wireless Radio Console, Notice Board & Steel Evidence Almirah (rear-left)
    const rearDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 0.78, 0.85)), teakMat);
    rearDesk.position.set(-4.4, 0.39, -4.05);
    const almirah = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.4, 2.2, 0.55)), steelMat);
    almirah.position.set(-6.0, 1.1, -4.5);
    const bench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.46, 0.52)), teakMat);
    bench.position.set(-4.6, 0.23, 3.6);
    const bench2 = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.4, 0.46, 0.52)), teakMat);
    bench2.position.set(4.6, 0.23, 3.6);
    const wirelessBox = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.45, 0.22, 0.32)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })),
    );
    wirelessBox.position.set(-1.95, 1.1, 0.45);
    const rosterBoardTex = this.paintBoard(
      'B-2 POLICE DUTY ROSTER & DIAL 100',
      '108 EMERGENCY · LAW & ORDER · PATROL UNITS',
      'TN-38 P 0100 · P 0102 · P 0104 · P 0106 ACTIVE',
      '#1e293b',
      '#38bdf8',
      '#fde047',
      '#cbd5e1',
    );
    const rosterBoard = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(2.8, 1.1)),
      this.tm(new THREE.MeshBasicMaterial({ map: rosterBoardTex })),
    );
    rosterBoard.position.set(-4.2, 2.25, -hd + 0.32);
    interior.add(rearDesk, almirah, bench, bench2, wirelessBox, rosterBoard);

    // 3. Twin Iron-Barred Lockup Cells (rear-right lx: 1.5..6.8, lz: -5.2..-1.1)
    const cellDivider = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, h - 0.1, 4.1)), wallMat);
    cellDivider.position.set(4.25, (h - 0.1) * 0.5, -3.15);
    const cellLeftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, h - 0.1, 4.1)), wallMat);
    cellLeftWall.position.set(1.62, (h - 0.1) * 0.5, -3.15);
    const cellHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(5.2, 1.35, 0.22)), wallMat);
    cellHeader.position.set(4.25, h - 0.68, -1.18);
    interior.add(cellDivider, cellLeftWall, cellHeader);

    // Fixed Vertical Iron Jail Bars flanking the Cell A Gate
    const barGeo = this.tg(new THREE.CylinderGeometry(0.025, 0.025, 2.85, 8));
    const addBarRow = (startX: number, endX: number, parentObj: THREE.Group, zPos: number) => {
      const count = Math.max(2, Math.round((endX - startX) / 0.16));
      for (let i = 0; i <= count; i++) {
        const bx = startX + (i / count) * (endX - startX);
        const bar = new THREE.Mesh(barGeo, steelMat);
        bar.position.set(bx, 1.44, zPos);
        parentObj.add(bar);
      }
      const rail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(endX - startX + 0.08, 0.06, 0.06)), steelMat);
      rail.position.set((startX + endX) * 0.5, 1.45, zPos);
      parentObj.add(rail);
    };
    addBarRow(1.65, 2.35, interior, -1.18);
    addBarRow(3.55, 6.75, interior, -1.18);

    // Sliding Iron Bar Gate for Cell A (lx: 2.35..3.55)
    const cellGate = new THREE.Group();
    cellGate.position.set(2.35, 0, -1.18);
    addBarRow(0.05, 1.15, cellGate, 0);
    cellGate.position.x = 2.35 + 1.15; // starts open
    interior.add(cellGate);

    // Concrete sleeping bunks inside Cell A & Cell B
    const bunkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x8f8b84, roughness: 0.92 }));
    const bunkA = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 0.42, 0.88)), bunkMat);
    bunkA.position.set(2.9, 0.21, -4.45);
    const bunkB = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 0.42, 0.88)), bunkMat);
    bunkB.position.set(5.5, 0.21, -4.45);
    interior.add(bunkA, bunkB);

    // Interior Tube Lights & Ceiling Fans
    const tubeMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6f2ff, emissiveIntensity: 1.4 }),
    );
    for (const [lx, lz] of [
      [-3.5, 2.0],
      [-3.5, -2.2],
      [3.5, 2.0],
      [4.2, -3.0],
    ] as const) {
      const tube = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.3, 0.06, 0.1)), tubeMat);
      tube.position.set(lx, h - 0.12, lz);
      interior.add(tube);
    }
    this.addCeilingFan(interior, -3.5, h - 0.4, 2.2);
    this.addCeilingFan(interior, 3.2, h - 0.4, 1.8);

    return { cellGate, flag };
  }

  private buildHospital(spec: IndianHospitalSpec, textures: ProceduralTextureSet): void {
    const root = new THREE.Group();
    const baseY = sampleCityGroundElevation(spec.centerX, spec.centerZ);
    root.position.set(spec.centerX, baseY, spec.centerZ);
    root.rotation.y = spec.facingYaw;
    this.group.add(root);

    const w = spec.width;
    const d = spec.depth;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const h = 4.6;
    const doorHalf = 1.75;

    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf6faf9,
        bumpMap: this.isLowPower ? undefined : textures.plasterBump,
        bumpScale: 0.012,
        roughness: 0.84,
      }),
    );
    const tealMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1d7874, roughness: 0.62 }));
    const redCrossMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd92b2b,
        emissive: 0xc82020,
        emissiveIntensity: 0.9,
        roughness: 0.35,
      }),
    );
    const floorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xe6eff0,
        map: textures.floorColor,
        roughness: 0.72,
      }),
    );
    const whiteMetalMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xeaf0f2, roughness: 0.45, metalness: 0.3 }));
    const sheetMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.88 }));
    const blanketMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x3b8696, roughness: 0.86 }));
    const curtainMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x9ad1c8, roughness: 0.85, side: THREE.DoubleSide }),
    );
    const teakMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x73492a, map: textures.teakColor, roughness: 0.68 }));
    const glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xbde0ee,
        roughness: 0.14,
        metalness: 0.1,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );

    // Floor, Plinth, Ambulance Portico & Roof (non-coplanar to eliminate indoor flicker)
    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = -1;
    floorMat.polygonOffsetUnits = -1;
    const floor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w - 0.16, 0.08, d - 0.16)), floorMat);
    floor.position.y = -0.025;
    floor.receiveShadow = true;

    const plinth = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(w + 0.6, 0.14, d + 0.6)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x6c7578, roughness: 0.88 })),
    );
    plinth.position.set(0, -0.1, 0);

    const apron = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(w + 0.9, 0.1, 2.2)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x869092, roughness: 0.85 })),
    );
    apron.position.set(0, -0.06, hd + 1.1);
    apron.receiveShadow = true;

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.5, 0.34, d + 0.5)), wallMat);
    roof.position.set(0, h + 0.17, 0);
    roof.castShadow = !this.isLowPower;
    const roofBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.65, 0.32, d + 0.65)), tealMat);
    roofBand.position.set(0, h + 0.505, 0);

    // Perimeter Walls + Front Windows + Ambulance Portico Canopy (trimmed corners)
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.26)), wallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.13);
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, h, d - 0.54)), wallMat);
    leftWall.position.set(-hw + 0.13, h * 0.5, 0);
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, h, d - 0.54)), wallMat);
    rightWall.position.set(hw - 0.13, h * 0.5, 0);

    const sideW = hw - doorHalf;
    for (const side of [-1, 1]) {
      const cx = side * (doorHalf + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.05, 0.26)), tealMat);
      low.position.set(cx, 0.525, hd - 0.13);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.5, 0.26)), wallMat);
      top.position.set(cx, h - 0.75, hd - 0.13);
      const glass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.5, 2.05, 0.06)), glassMat);
      glass.position.set(cx, 2.08, hd - 0.13);
      const col = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.36, 3.4, 0.36)), wallMat);
      col.position.set(side * (doorHalf + 1.25), 1.7, hd + 1.9);
      root.add(low, top, glass, col);
    }
    const doorHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, 1.7, 0.26)), wallMat);
    doorHeader.position.set(0, h - 0.85, hd - 0.13);

    const portico = new THREE.Mesh(this.tg(new THREE.BoxGeometry(7.6, 0.22, 2.3)), tealMat);
    portico.position.set(0, 3.4, hd + 1.08);

    // Glowing Red Medical Crosses on Portico & Upper Facade
    for (const [cx, cy, cz] of [
      [0, 3.95, hd + 2.25],
      [-hw + 1.6, 3.3, hd + 0.16],
      [hw - 1.6, 3.3, hd + 0.16],
    ] as const) {
      const cv = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.24, 0.76, 0.12)), redCrossMat);
      cv.position.set(cx, cy, cz);
      const ch = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.76, 0.24, 0.12)), redCrossMat);
      ch.position.set(cx, cy, cz);
      root.add(cv, ch);
    }

    const signTex = this.paintBoard(
      spec.name,
      spec.tamilTitle,
      spec.subtitle,
      '#103d3a',
      '#e63946',
      '#ffffff',
      '#84e4d6',
    );
    const signMesh = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(w - 3.6, 1.45)),
      this.tm(new THREE.MeshBasicMaterial({ map: signTex })),
    );
    signMesh.position.set(0, 4.35, hd + 0.24);

    this.addDoubleDoors(
      root,
      spec.id,
      `${spec.name} Entrance`,
      spec.centerX,
      spec.centerZ,
      spec.facingYaw,
      hd,
      doorHalf,
      whiteMetalMat,
      glassMat,
      true,
    );

    root.add(floor, plinth, apron, roof, roofBand, backWall, leftWall, rightWall, doorHeader, portico, signMesh);

    // === FULL HOSPITAL INTERIOR ===
    const interior = new THREE.Group();
    root.add(interior);
    this.interiorGroups.push({ group: interior, x: spec.centerX, z: spec.centerZ });

    // 1. Reception & Triage Counter
    const recCounter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 1.02, 0.75)), whiteMetalMat);
    recCounter.position.set(-4.2, 0.51, 3.0);
    const recTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.5, 0.06, 0.85)), tealMat);
    recTop.position.set(-4.2, 1.05, 3.0);
    const recProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(3.5, 1.5, 1.4)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    recProxy.position.set(-4.2, 1.0, 3.0);
    recProxy.userData.interactKey = `hospital_reception:${spec.id}`;
    interior.add(recCounter, recTop, recProxy);
    this.interactProxies.push(recProxy);

    // 2. Doctor Consultation Room (left-rear)
    const partA = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 3.2, hd - 2.1)), wallMat);
    partA.position.set(-2.08, 1.6, -hd + (hd - 2.1) * 0.5);
    const partB = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 3.2, 0.8)), wallMat);
    partB.position.set(-2.08, 1.6, -0.1);
    const partFront = new THREE.Mesh(this.tg(new THREE.BoxGeometry(hw - 2.2, 3.2, 0.18)), wallMat);
    partFront.position.set((-hw - 2.2) * 0.5, 1.6, 0.22);
    const docDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.2, 0.76, 0.85)), teakMat);
    docDesk.position.set(-5.6, 0.38, -3.8);
    // Glowing X-Ray Lightbox
    const xray = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.06, 0.72, 0.96)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0xdaf2ff, emissive: 0x80d4ff, emissiveIntensity: 1.2 })),
    );
    xray.position.set(-2.22, 1.75, -3.8);
    interior.add(partA, partB, partFront, docDesk, xray);

    // 3. Inpatient Ward Beds + IV Stands + Vital Monitors + Privacy Curtains
    const ecgMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x162426, emissive: 0x20e088, emissiveIntensity: 0.9 }),
    );
    const salineMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.8, roughness: 0.1 }),
    );

    for (const bed of spec.beds) {
      const bGrp = new THREE.Group();
      bGrp.position.set(bed.localX, 0.03, bed.localZ);
      bGrp.rotation.y = bed.localYaw;

      const frame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.96, 0.34, 1.98)), whiteMetalMat);
      frame.position.y = 0.28;
      const headBoard = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.98, 0.64, 0.07)), tealMat);
      headBoard.position.set(0, 0.58, -0.96);
      const mattress = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.88, 0.14, 1.88)), sheetMat);
      mattress.position.set(0, 0.51, 0);
      const blanket = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.9, 0.15, 1.1)), blanketMat);
      blanket.position.set(0, 0.52, 0.35);
      const pillow = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.58, 0.1, 0.34)), sheetMat);
      pillow.position.set(0, 0.61, -0.68);

      // IV Drip Stand + Saline Bag
      const ivPole = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.018, 0.025, 1.75, 6)), whiteMetalMat);
      ivPole.position.set(0.62, 0.88, -0.78);
      const salineBag = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.11, 0.2, 0.06)), salineMat);
      salineBag.position.set(0.54, 1.62, -0.78);

      // Bedside ECG Monitor
      const ecgBox = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, 0.24, 0.2)), ecgMat);
      ecgBox.position.set(-0.66, 0.96, -0.78);
      const ecgStand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.32, 0.82, 0.32)), whiteMetalMat);
      ecgStand.position.set(-0.66, 0.41, -0.78);

      // Privacy Curtain Divider
      const curtain = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(1.75, 1.95)), curtainMat);
      curtain.position.set(-0.82, 1.4, 0);
      curtain.rotation.y = Math.PI / 2;

      const bedProxy = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(1.15, 1.0, 2.1)),
        this.tm(new THREE.MeshBasicMaterial({ visible: false })),
      );
      bedProxy.position.set(0, 0.65, 0);
      bedProxy.userData.interactKey = `hospital_bed:${bed.bedId}`;
      this.interactProxies.push(bedProxy);

      bGrp.add(frame, headBoard, mattress, blanket, pillow, ivPole, salineBag, ecgBox, ecgStand, curtain, bedProxy);
      interior.add(bGrp);
    }

    // Ceiling Fans & Bright Clinical Lights
    const tubeMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xecfbff, emissiveIntensity: 1.5 }),
    );
    for (const [lx, lz] of [
      [-4.2, 2.5],
      [-4.6, -3.2],
      [4.5, -2.5],
      [4.5, 1.5],
    ] as const) {
      const tube = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.4, 0.06, 0.12)), tubeMat);
      tube.position.set(lx, h - 0.12, lz);
      interior.add(tube);
    }
    this.addCeilingFan(interior, -4.0, h - 0.4, 2.0);
    this.addCeilingFan(interior, 4.5, h - 0.4, 0.0);
  }

  private buildPetrolBunk(): void {
    const spec = INDIAN_PETROL_BUNK;
    const root = new THREE.Group();
    root.position.set(spec.centerX, sampleCityGroundElevation(spec.centerX, spec.centerZ), spec.centerZ);
    root.rotation.y = spec.facingYaw;
    this.group.add(root);

    const concreteMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.9 }));
    const orangeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe85d1a, roughness: 0.42 }));
    const navyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x16325b, roughness: 0.48 }));
    const whiteMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.45 }));
    const chromeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xb7c2cc, roughness: 0.25, metalness: 0.72 }));

    // Forecourt apron & canopy roof
    const apron = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width, 0.08, spec.depth)), concreteMat);
    apron.position.y = 0.02;
    const canopyTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width, 0.36, spec.depth)), whiteMat);
    canopyTop.position.set(0, 4.35, 0);
    const fascia = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width + 0.16, 0.46, spec.depth + 0.16)), orangeMat);
    fascia.position.set(0, 4.68, 0);
    const stripe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width + 0.2, 0.14, spec.depth + 0.2)), navyMat);
    stripe.position.set(0, 4.44, 0);
    root.add(apron, canopyTop, fascia, stripe);

    // 4 Canopy columns
    for (const px of [-4.2, 4.2]) {
      for (const pz of [-2.4, 2.4]) {
        const col = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.16, 0.18, 4.25, 10)), navyMat);
        col.position.set(px, 2.12, pz);
        root.add(col);
      }
    }

    // Back attendant office cabin
    const booth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.8, 2.6, 1.2)), whiteMat);
    booth.position.set(0, 1.32, -spec.depth * 0.5 + 0.75);
    const boothRoof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.0, 0.16, 1.4)), navyMat);
    boothRoof.position.set(0, 2.68, -spec.depth * 0.5 + 0.75);
    root.add(booth, boothRoof);

    // Two Indian fuel dispenser islands
    const screenMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x0f2418, emissive: 0x20e070, emissiveIntensity: 0.7 }),
    );
    for (const dx of [-2.1, 2.1]) {
      const curb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.16, 1.3)), concreteMat);
      curb.position.set(dx, 0.08, 0);
      const pump = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.56, 1.52, 0.42)), orangeMat);
      pump.position.set(dx, 0.92, 0);
      const pumpTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.6, 0.24, 0.46)), navyMat);
      pumpTop.position.set(dx, 1.76, 0);
      const screen = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.38, 0.28, 0.44)), screenMat);
      screen.position.set(dx, 1.32, 0);
      const nozzle = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.08, 0.36, 0.08)), chromeMat);
      nozzle.position.set(dx + 0.32, 1.15, 0);
      root.add(curb, pump, pumpTop, screen, nozzle);
    }

    // Main Kovai Fuels signage + Price Totem
    const signTex = this.paintBoard(
      'KOVAI FUELS · PETROL BUNK',
      'கோவை பெட்ரோல் பங்க்',
      `Petrol ₹${spec.petrolPrice}/L · Diesel ₹${spec.dieselPrice}/L · Service`,
      '#16325b',
      '#e85d1a',
      '#ffffff',
      '#ffd166',
    );
    const signMesh = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(7.2, 0.95)),
      this.tm(new THREE.MeshBasicMaterial({ map: signTex })),
    );
    signMesh.position.set(0, 4.72, spec.depth * 0.5 + 0.12);
    const signBack = signMesh.clone();
    signBack.position.z = -spec.depth * 0.5 - 0.12;
    signBack.rotation.y = Math.PI;
    root.add(signMesh, signBack);

    const proxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(spec.width + 1.2, 2.4, spec.depth + 1.2)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.set(0, 1.2, 0);
    proxy.userData.interactKey = 'petrol_pump:kovai_fuels';
    root.add(proxy);
    this.interactProxies.push(proxy);
  }

  private buildAtmBooth(spec: AtmKioskSpec): void {
    const root = new THREE.Group();
    root.position.set(spec.x, sampleCityGroundElevation(spec.x, spec.z), spec.z);
    root.rotation.y = spec.yaw;
    this.group.add(root);

    const boothMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4f7f5, roughness: 0.45 }));
    const emeraldMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x0b6b43, roughness: 0.42 }));
    const darkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1a2229, roughness: 0.35, metalness: 0.4 }));
    const screenMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x143a4d, emissive: 0x38bdf8, emissiveIntensity: 0.9 }),
    );

    const base = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.24, 2.28, 1.2)), boothMat);
    base.position.y = 1.14;
    const crown = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.32, 0.38, 1.28)), emeraldMat);
    crown.position.y = 2.38;
    const machine = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.72, 1.4, 0.24)), darkMat);
    machine.position.set(0, 1.0, 0.56);
    const screen = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(0.46, 0.34)), screenMat);
    screen.position.set(0, 1.32, 0.69);

    const signTex = this.paintBoard(
      '24x7 ATM · BANK',
      spec.bankName,
      spec.label,
      '#0b6b43',
      '#f5c451',
      '#ffffff',
      '#d1fae5',
    );
    const sign = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(1.2, 0.32)),
      this.tm(new THREE.MeshBasicMaterial({ map: signTex })),
    );
    sign.position.set(0, 2.38, 0.66);

    const proxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(2.1, 2.4, 2.1)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.set(0, 1.2, 0.35);
    proxy.userData.interactKey = `atm_booth:${spec.id}`;
    root.add(base, crown, machine, screen, sign, proxy);
    this.interactProxies.push(proxy);
  }

  private buildRtoOfficeAndTestTrack(textures: ProceduralTextureSet): void {
    const rto = INDIAN_RTO_OFFICE;
    const hw = rto.width * 0.5;
    const hd = rto.depth * 0.5;
    const h = 4.1;
    const doorHalf = 1.65;

    const root = new THREE.Group();
    root.position.set(rto.centerX, sampleCityGroundElevation(rto.centerX, rto.centerZ), rto.centerZ);
    root.rotation.y = rto.facingYaw;
    this.group.add(root);

    const wallMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4eee3, roughness: 0.85 }));
    const govtBlueMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x16426e, roughness: 0.55 }));
    const saffronMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }));
    const floorMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xdad5cc, map: textures.floorColor, roughness: 0.8 }));
    const teakMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x6f4324, map: textures.teakColor, roughness: 0.68 }));
    const glassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xaad4eb, transparent: true, opacity: 0.4, depthWrite: false }));
    const darkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.55 }));
    const screenMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.85 }));

    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = -1;
    floorMat.polygonOffsetUnits = -1;
    const floor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(rto.width - 0.12, 0.1, rto.depth - 0.12)), floorMat);
    floor.position.y = -0.035;
    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(rto.width + 0.4, 0.28, rto.depth + 0.4)), wallMat);
    roof.position.y = h + 0.14;
    const roofBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(rto.width + 0.5, 0.32, rto.depth + 0.5)), govtBlueMat);
    roofBand.position.y = h + 0.445;

    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(rto.width, h, 0.28)), wallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.14);
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, h, rto.depth - 0.58)), wallMat);
    leftWall.position.set(-hw + 0.14, h * 0.5, 0);
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, h, rto.depth - 0.58)), wallMat);
    rightWall.position.set(hw - 0.14, h * 0.5, 0);

    const sideW = hw - doorHalf;
    for (const s of [-1, 1]) {
      const fx = s * (doorHalf + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.0, 0.28)), wallMat);
      low.position.set(fx, 0.5, hd - 0.14);
      const win = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.4, 2.2, 0.08)), glassMat);
      win.position.set(fx, 2.1, hd - 0.14);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 0.9, 0.28)), wallMat);
      top.position.set(fx, 3.65, hd - 0.14);
      root.add(low, win, top);
    }
    const transom = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, 1.4, 0.28)), govtBlueMat);
    transom.position.set(0, h - 0.7, hd - 0.14);

    const signTex = this.paintBoard(
      rto.name,
      rto.tamilTitle,
      rto.subtitle,
      '#16426e',
      '#f59e0b',
      '#ffffff',
      '#fde68a',
    );
    const signMesh = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(10.8, 1.45)),
      this.tm(new THREE.MeshBasicMaterial({ map: signTex })),
    );
    signMesh.position.set(0, 3.9, hd + 0.08);
    root.add(floor, roof, roofBand, backWall, leftWall, rightWall, transom, signMesh);

    this.addDoubleDoors(
      root,
      'rto_front',
      'TN-38 RTO Office Entrance',
      rto.centerX,
      rto.centerZ,
      rto.facingYaw,
      hd,
      doorHalf,
      govtBlueMat,
      glassMat,
      true,
    );

    // Interior: Parivahan LLR Computer Kiosk + Biometric Camera + Seated Clerks & TN-38 RTO Inspector Officer
    const deskTopMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd6b07a, emissive: 0x3b2a14, emissiveIntensity: 0.22, roughness: 0.52 }),
    );
    const tubeMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfff7ed, emissiveIntensity: 0.95 }),
    );
    const llrCounter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.8, 0.96, 0.85)), teakMat);
    llrCounter.position.set(-3.2, 0.48, -hd + 1.6);
    const llrCounterTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.9, 0.08, 0.92)), deskTopMat);
    llrCounterTop.position.set(-3.2, 1.0, -hd + 1.6);
    const kioskPc = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.65, 0.42, 0.05)), screenMat);
    kioskPc.position.set(-3.2, 1.25, -hd + 1.55);
    const inspDesk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 0.76, 0.9)), govtBlueMat);
    inspDesk.position.set(3.6, 0.38, -hd + 1.6);
    const inspDeskTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.9, 0.08, 0.95)), deskTopMat);
    inspDeskTop.position.set(3.6, 0.8, -hd + 1.6);
    const inspPc = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.6, 0.4, 0.05)), screenMat);
    inspPc.position.set(3.4, 1.05, -hd + 1.55);
    const tubeL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.06, 0.14)), tubeMat);
    tubeL.position.set(-3.2, h - 0.12, -1.2);
    const tubeR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.06, 0.14)), tubeMat);
    tubeR.position.set(3.2, h - 0.12, -1.2);
    root.add(llrCounterTop, inspDeskTop, tubeL, tubeR);
    const camTripod = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.03, 0.04, 1.35, 8)), darkMat);
    camTripod.position.set(0.35, 0.68, -hd + 2.35);
    const camLens = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.14, 0.16)), darkMat);
    camLens.position.set(0.35, 1.38, -hd + 2.35);
    const docTray = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.45, 0.14, 0.34)), saffronMat);
    docTray.position.set(4.5, 0.87, -hd + 1.65);
    const waitBenchL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.46, 0.52)), teakMat);
    waitBenchL.position.set(-4.8, 0.23, 2.2);
    const waitBenchR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.6, 0.46, 0.52)), teakMat);
    waitBenchR.position.set(4.8, 0.23, 2.2);

    const signWallTex = this.paintBoard(
      'INDIAN ROAD SIGNS & MV ACT',
      'STOP · NO ENTRY · L-BOARD · 108 YIELD',
      'LLR Quiz (4/5) -> Practical 8-Track -> Smart Card DL',
      '#1e293b',
      '#38bdf8',
      '#facc15',
      '#e2e8f0',
    );
    const signChart = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(4.4, 1.35)),
      this.tm(new THREE.MeshBasicMaterial({ map: signWallTex })),
    );
    signChart.position.set(-2.5, 2.2, -hd + 0.34);

    // Helper for crisp role badge sprites above RTO Staff
    const addRtoStaff = (
      lx: number,
      lz: number,
      badge: string,
      shirtColor: number,
      seated: boolean,
      isOfficer: boolean,
      seed: number,
    ) => {
      const rig = isOfficer
        ? createIndianPoliceOfficerRig(seed)
        : createArticulatedHuman({
            targetHeight: 1.66,
            shirtColor,
            pantsColor: 0x1e293b,
            skinColor: seed % 2 === 0 ? 0xb47852 : 0x9c6444,
            seed,
          });
      rig.root.position.set(lx, 0.04, lz);
      rig.root.rotation.y = 0; // faces +Z counter front!
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 56;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = isOfficer ? 'rgba(22, 66, 110, 0.94)' : 'rgba(20, 32, 46, 0.9)';
      ctx.fillRect(4, 4, 248, 48);
      ctx.strokeStyle = isOfficer ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, 248, 48);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, 128, 29);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.disposableTexs.push(tex);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      this.disposableMats.push(mat);
      const sp = new THREE.Sprite(mat);
      sp.scale.set(1.45, 0.32, 1);
      sp.position.set(0, seated ? 1.62 : 1.98, 0);
      rig.root.add(sp);
      root.add(rig.root);
      this.facilityNpcs.push({
        rig,
        seated,
        talking: true,
        seed,
        x: rto.centerX,
        z: rto.centerZ,
      });
    };

    // 1. Seated RTO Inspector Officer behind Inspector Desk
    addRtoStaff(3.6, -hd + 0.95, 'TN-38 RTO OFFICER', 0xb89668, true, true, 801);
    // 2. Seated Parivahan LLR Form-2 Clerk behind LLR Computer Kiosk
    addRtoStaff(-3.2, -hd + 0.95, 'LLR FORM-2 CLERK', 0x0284c7, true, false, 802);
    // 3. Biometric & Document Verification Employee standing beside camera tripod
    addRtoStaff(-0.35, -hd + 2.15, 'BIOMETRIC VERIFIER', 0x059669, false, false, 803);

    const rtoProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(8.6, 2.2, 3.6)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    rtoProxy.position.set(0.2, 1.1, -hd + 2.2);
    rtoProxy.userData.interactKey = 'rto_counter:tn38';
    root.add(llrCounter, kioskPc, inspDesk, inspPc, camTripod, camLens, docTray, waitBenchL, waitBenchR, signChart, rtoProxy);
    this.interactProxies.push(rtoProxy);
    this.addCeilingFan(root, 0, h - 0.35, 0);

    // Outdoor TN-38 Practical Driving Test Track (Figure-8 & H-Bay at center -72.0, -8.5)
    const tt = rto.testTrack;
    const trackGroup = new THREE.Group();
    trackGroup.position.set(tt.centerX, 0.02, tt.centerZ);
    this.group.add(trackGroup);

    const asphaltMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.9 }));
    const yellowLineMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const whiteLineMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const pad = new THREE.Mesh(this.tg(new THREE.BoxGeometry(tt.width, 0.05, tt.depth)), asphaltMat);
    pad.position.y = -0.02;
    trackGroup.add(pad);

    // Twin Figure-8 Test Loops (center offsets x = -6 & +6)
    const ringGeo = this.tg(new THREE.RingGeometry(2.8, 3.15, 28));
    for (const rx of [-6.0, 6.0]) {
      const ring = new THREE.Mesh(ringGeo, yellowLineMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(rx, 0.02, 0);
      trackGroup.add(ring);
    }
    // H-Track Parking & Start/Stop Markings
    const startBar = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(3.8, 0.28)), whiteLineMat);
    startBar.rotation.x = -Math.PI / 2;
    startBar.position.set(0, 0.02, -4.9);
    const revBox = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(4.4, 0.22)), yellowLineMat);
    revBox.rotation.x = -Math.PI / 2;
    revBox.position.set(0, 0.02, 4.1);
    trackGroup.add(startBar, revBox);

    // 11 Orange Traffic Cones along Figure-8 & H-Bay synced exactly to RTO_CONE_POSITIONS
    const coneMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
    const coneGeo = this.tg(new THREE.ConeGeometry(0.18, 0.52, 8));
    for (const cPos of RTO_CONE_POSITIONS) {
      const cx = cPos.x - tt.centerX;
      const cz = cPos.z - tt.centerZ;
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cx, 0.26, cz);
      const base = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.38, 0.04, 0.38)), darkMat);
      base.position.set(cx, 0.02, cz);
      const band = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 8)), whiteLineMat);
      band.position.set(cx, 0.32, cz);
      trackGroup.add(cone, base, band);
    }

    // Active Test Checkpoint Glowing Ring + Beacon
    const cpMat = this.tm(
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    this.rtoCheckpointRing = new THREE.Mesh(this.tg(new THREE.RingGeometry(2.3, 2.8, 28)), cpMat);
    this.rtoCheckpointRing.rotation.x = -Math.PI / 2;
    this.rtoCheckpointRing.visible = false;
    this.rtoCheckpointBeam = new THREE.Mesh(
      this.tg(new THREE.CylinderGeometry(0.45, 1.1, 14, 14, 1, true)),
      this.tm(new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })),
    );
    this.rtoCheckpointBeam.position.y = 7;
    this.rtoCheckpointBeam.visible = false;
    this.group.add(this.rtoCheckpointRing, this.rtoCheckpointBeam);

    // Trackside Signpost (allows starting test right by the track too)
    const trackSignTex = this.paintBoard(
      'TN-38 DRIVING TEST TRACK',
      'Figure-8 (MCWG) · H-Bay (LMV)',
      'Visit RTO Counter inside Building to Start Test',
      '#1e293b',
      '#f97316',
      '#ffffff',
      '#fed7aa',
    );
    const trackSign = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(4.4, 1.1)),
      this.tm(new THREE.MeshBasicMaterial({ map: trackSignTex })),
    );
    trackSign.position.set(-8.8, 2.0, -7.8);
    trackGroup.add(trackSign);
    const postL = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8)), saffronMat);
    postL.position.set(-10.8, 1.25, -7.8);
    const postR = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8)), saffronMat);
    postR.position.set(-6.8, 1.25, -7.8);
    trackGroup.add(postL, postR);
  }

  public updateRtoTrackMarker(active: boolean, targetX = 0, targetZ = 0, tSec = 0): void {
    if (!this.rtoCheckpointRing || !this.rtoCheckpointBeam) return;
    this.rtoCheckpointRing.visible = active;
    this.rtoCheckpointBeam.visible = active;
    if (active) {
      this.rtoCheckpointRing.position.set(targetX, 0.07, targetZ);
      this.rtoCheckpointRing.rotation.z = tSec * 1.8;
      this.rtoCheckpointBeam.position.set(targetX, 7.0, targetZ);
    }
  }

  public toggleDoor(doorKey: string): { isOpen: boolean; title: string } | null {
    const clean = doorKey.replace(/^civicdoor:/, '');
    const d = this.doors.get(clean);
    if (!d) return null;
    d.isOpen = !d.isOpen;
    return { isOpen: d.isOpen, title: d.title };
  }

  public getDoor(doorKey: string): FacilityDoorHandle | null {
    return this.doors.get(doorKey.replace(/^civicdoor:/, '')) ?? null;
  }

  public appendDynamicColliders(isJailed: boolean, out: AabbCollider[]): void {
    for (const d of this.doors.values()) {
      if (!d.isOpen && d.angle < 0.7) {
        out.push(d.collider);
      }
    }
    if (isJailed || this.cellGateOpenProgress < 0.55) {
      out.push(this.cellGateCollider);
    }
  }

  public update(
    tSec: number,
    dt: number,
    playerX: number,
    playerZ: number,
    isJailed: boolean,
    qualityTier: ResolvedQualityTier,
  ): void {
    // Police porch red/blue alternating flash
    const flash = Math.sin(tSec * 7.5) > 0;
    this.policeRedLight.emissiveIntensity = flash ? 2.2 : 0.3;
    this.policeBlueLight.emissiveIntensity = flash ? 0.3 : 2.2;

    // Gentle Indian Tricolor flag flutter
    if (this.flagMesh) {
      this.flagMesh.rotation.y = Math.sin(tSec * 3.1) * 0.18;
    }

    // Spin ceiling fans
    for (let i = 0; i < this.fans.length; i++) {
      this.fans[i].rotation.y += dt * 7.2;
    }

    // Animate Lockup Cell Gate (closed when jailed, open otherwise)
    const targetGate = isJailed ? 0 : 1;
    this.cellGateOpenProgress += (targetGate - this.cellGateOpenProgress) * Math.min(1, 6 * dt);
    this.cellGateGroup.position.x = 2.35 + this.cellGateOpenProgress * 1.15;

    // Animate double doors swinging cleanly inward
    for (const d of this.doors.values()) {
      const targetAngle = d.isOpen ? 1.46 : 0;
      d.angle += (targetAngle - d.angle) * Math.min(1, 7 * dt);
      d.leftPivot.rotation.y = d.angle;
      d.rightPivot.rotation.y = -d.angle;
    }

    // Distance-cull interior props beyond view distance for silky FPS
    const maxInteriorDist = qualityTier === 'potato' ? 42 : 70;
    for (const item of this.interiorGroups) {
      item.group.visible =
        Math.hypot(item.x - playerX, item.z - playerZ) <= maxInteriorDist;
    }

    // Animate seated/standing RTO Officer & Clerks cleanly when nearby
    for (let i = 0; i < this.facilityNpcs.length; i++) {
      const fn = this.facilityNpcs[i];
      const visible = Math.hypot(fn.x - playerX, fn.z - playerZ) <= maxInteriorDist;
      fn.rig.root.visible = visible;
      if (visible) {
        animateArticulatedHuman(fn.rig, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          seated: fn.seated,
          talking: fn.talking,
          seed: fn.seed,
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
