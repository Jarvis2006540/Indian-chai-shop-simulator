import * as THREE from 'three';
import { BUILDING_GLB_SPECS } from '../core/buildingGlbSpecs';
import {
  ATM_KIOSKS,
  getPoliceCellGateCollider,
  INDIAN_HOSPITALS,
  INDIAN_PETROL_BUNK,
  INDIAN_POLICE_STATION,
  POLICE_COMPOUND_SCALE,
  POLICE_PARKING_PAD,
  type AtmKioskSpec,
  type IndianHospitalSpec,
} from '../core/civicFacilities';
import type { ModelKey, RealAssetLibrary } from './assetLoader';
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
import { getIndoorRoleNpcsForCivicBuilding, getIndoorRoleNpcsForHospital } from '../core/buildingInteriorNpcs';
import {
  RoleBadgeCache,
  spawnIndoorRoleNpcCluster,
  updateIndoorRoleNpcActors,
  type IndoorRoleNpcActor,
} from './indoorNpcVisuals';
import type { ProceduralTextureSet } from './textures';

interface FacilityDoorHandle {
  key: string;
  title: string;
  leftPivot: THREE.Object3D;
  rightPivot: THREE.Object3D;
  isOpen: boolean;
  isGlbDoor?: boolean;
  angle: number;
  collider: AabbCollider;
  centerX: number;
  centerZ: number;
}

export class CivicFacilitiesVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];
  public readonly doors = new Map<string, FacilityDoorHandle>();

  private readonly assets: RealAssetLibrary;
  private readonly assetUnsubs: (() => void)[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;
  private disposed = false;

  private readonly fans: THREE.Group[] = [];
  private readonly flagMesh: THREE.Mesh | null = null;
  private readonly policeRedLight: THREE.MeshStandardMaterial;
  private readonly policeBlueLight: THREE.MeshStandardMaterial;
  private cellGateGroup: THREE.Object3D;
  private cellGateOpenProgress = 1;
  private readonly cellGateCollider: AabbCollider;
  private readonly interiorGroups: { group: THREE.Group; x: number; z: number }[] = [];
  private readonly facilityNpcs: { rig: ArticulatedHumanInstance; seated: boolean; talking: boolean; seed: number; x: number; z: number }[] = [];
  private readonly civicRoleActors: IndoorRoleNpcActor[] = [];
  private readonly roleBadges = new RoleBadgeCache();
  private lastFacilityTSec = -1;
  private rtoCheckpointRing: THREE.Mesh | null = null;
  private rtoCheckpointBeam: THREE.Mesh | null = null;

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    isLowPower = false,
  ) {
    this.assets = assets;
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

    const { cellGate, flag } = this.buildPoliceStation();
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

  private whenModelReady(key: ModelKey, cb: () => void): void {
    if (this.assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = this.assets.onModelReady((loadedKey) => {
      if (loadedKey === key) {
        unsub();
        cb();
      }
    });
    this.assetUnsubs.push(unsub);
    this.assets.loadModel(key);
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

  private buildPoliceStation(): {
    cellGate: THREE.Object3D;
    flag: THREE.Mesh | null;
  } {
    const ps = INDIAN_POLICE_STATION;
    const spec = BUILDING_GLB_SPECS.police_station;
    const root = new THREE.Group();
    root.name = 'PoliceStationGlbRoot';
    root.position.set(ps.centerX, 0, ps.centerZ);
    root.rotation.y = ps.facingYaw;
    this.group.add(root);

    const steelMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x454e56, roughness: 0.42, metalness: 0.72 }),
    );
    const proxyMat = this.tm(new THREE.MeshBasicMaterial({ visible: false }));

    // Portico Bilingual Tamil Nadu Police Station Board + Alternating Red/Blue Police Beacons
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
      this.tg(new THREE.PlaneGeometry(5.5, 1.05)),
      this.tm(new THREE.MeshBasicMaterial({ map: boardTex })),
    );
    signMesh.position.set(0, 4.7, 8.48);

    const beaconRed = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10)), this.policeRedLight);
    beaconRed.position.set(-2.2, 4.28, 8.25);
    const beaconBlue = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10)), this.policeBlueLight);
    beaconBlue.position.set(2.2, 4.28, 8.25);
    root.add(signMesh, beaconRed, beaconBlue);

    // Front double glass entrance door interact proxy & handle (wired to GLB pivots on load)
    const doorProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(spec.frontDoor.halfX * 2.2, 2.7, 1.35)),
      proxyMat,
    );
    doorProxy.position.set(0, spec.floorYs[0] + 1.3, spec.frontDoor.z);
    doorProxy.userData.interactKey = 'civicdoor:police_main';
    root.add(doorProxy);
    this.interactProxies.push(doorProxy);

    const cosY = Math.cos(ps.facingYaw);
    const sinY = Math.sin(ps.facingYaw);
    const dWx = ps.centerX + spec.frontDoor.z * sinY;
    const dWz = ps.centerZ + spec.frontDoor.z * cosY;
    const rCos = Math.abs(cosY);
    const rSin = Math.abs(sinY);
    const doorHandle: FacilityDoorHandle = {
      key: 'police_main',
      title: 'Police Station Entrance',
      leftPivot: new THREE.Group(),
      rightPivot: new THREE.Group(),
      isOpen: true,
      isGlbDoor: true,
      angle: 1,
      collider: {
        minX: dWx - (spec.frontDoor.halfX * rCos + 0.25 * rSin),
        maxX: dWx + (spec.frontDoor.halfX * rCos + 0.25 * rSin),
        minZ: dWz - (spec.frontDoor.halfX * rSin + 0.25 * rCos),
        maxZ: dWz + (spec.frontDoor.halfX * rSin + 0.25 * rCos),
      },
      centerX: dWx,
      centerZ: dWz,
    };
    this.doors.set('police_main', doorHandle);

    // Duty Inspector Reception Desk interact proxy aligned to GLB Reception_Desk (-7.0, 0.14)
    const deskProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 1.6, 1.8)), proxyMat);
    deskProxy.position.set(-7.0, spec.floorYs[0] + 0.85, 0.15);
    deskProxy.userData.interactKey = 'police_desk';
    root.add(deskProxy);
    this.interactProxies.push(deskProxy);

    for (const [px, py, pz, labTitle] of [
      [6.8, spec.floorYs[0] + 0.95, 1.4, 'F1 Station Duty PC'],
      [-8.8, spec.floorYs[1] + 0.95, -2.6, 'F2 Cyber Forensics PC'],
      [-5.2, spec.floorYs[1] + 0.95, 1.4, 'F2 CCTNS Records PC'],
      [6.8, spec.floorYs[1] + 0.95, 1.2, 'F2 Inspector Workstation'],
    ] as const) {
      const pcProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.8, 1.5, 1.6)), proxyMat);
      pcProxy.position.set(px, py, pz);
      pcProxy.userData.interactKey = `win10pc:police_station:B-2 Kovai Police Station:${labTitle}:police`;
      root.add(pcProxy);
      this.interactProxies.push(pcProxy);
    }
    spawnIndoorRoleNpcCluster(
      root,
      ps.centerX,
      ps.centerZ,
      ps.facingYaw,
      getIndoorRoleNpcsForCivicBuilding('police_station'),
      this.roleBadges,
      this.civicRoleActors,
    );

    // === DEDICATED SIDE PARKING BAY INSIDE SOUTH-FRONT POLICE COURTYARD ===
    const parkGroup = new THREE.Group();
    parkGroup.position.set(POLICE_PARKING_PAD.centerX, 0.02, POLICE_PARKING_PAD.centerZ);
    this.group.add(parkGroup);

    const parkAsphaltMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.9 }));
    const stripeMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const whiteStripeMat = this.tm(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const parkSlab = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(POLICE_PARKING_PAD.width, 0.04, POLICE_PARKING_PAD.depth)),
      parkAsphaltMat,
    );
    parkSlab.position.set(0, -0.01, 0);
    parkSlab.receiveShadow = true;
    parkGroup.add(parkSlab);

    for (const sz of [-POLICE_PARKING_PAD.depth * 0.44, POLICE_PARKING_PAD.depth * 0.44]) {
      const sideLine = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(POLICE_PARKING_PAD.width * 0.92, 0.12)),
        stripeMat,
      );
      sideLine.rotation.x = -Math.PI / 2;
      sideLine.position.set(0, 0.018, sz);
      parkGroup.add(sideLine);
    }
    const backBar = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(0.14, POLICE_PARKING_PAD.depth * 0.9)),
      stripeMat,
    );
    backBar.rotation.x = -Math.PI / 2;
    backBar.position.set(POLICE_PARKING_PAD.width * 0.44, 0.018, 0);
    const stopper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, 0.12, 2.0)), whiteStripeMat);
    stopper.position.set(POLICE_PARKING_PAD.width * 0.36, 0.06, 0);
    const pSignTex = this.paintBoard(
      'TN-38 POLICE PATROL PARKING',
      'B-2 STATION PATROL BAY',
      'KEEP CLEAR · PATROL JEEP',
      '#1e3568',
      '#facc15',
      '#ffffff',
      '#fde047',
    );
    const pSign = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(2.2, 0.58)),
      this.tm(new THREE.MeshBasicMaterial({ map: pSignTex })),
    );
    pSign.position.set(POLICE_PARKING_PAD.width * 0.48, 1.9, 0);
    pSign.rotation.y = -Math.PI / 2;
    const pPost = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 8)), steelMat);
    pPost.position.set(POLICE_PARKING_PAD.width * 0.49, 1.05, 0);
    parkGroup.add(backBar, stopper, pSign, pPost);

    const cellGatePlaceholder = new THREE.Group();

    this.whenModelReady('police_station', () => {
      if (this.disposed) return;
      const built = this.assets.instantiateWalkableBuildingModel('police_station', {
        compoundScaleX: POLICE_COMPOUND_SCALE.x,
        compoundScaleZ: POLICE_COMPOUND_SCALE.z,
        buildingHalfX: spec.buildingBounds.maxX,
        buildingFrontZ: spec.buildingBounds.maxZ,
        compoundHalfX: spec.compoundBounds.maxX,
        compoundHalfZ: spec.compoundBounds.maxZ,
        castShadow: !this.isLowPower,
        receiveShadow: true,
      });
      if (!built) return;
      root.add(built);

      let frontL: THREE.Object3D | null = null;
      let frontR: THREE.Object3D | null = null;
      let cellDoor: THREE.Object3D | null = null;
      built.traverse((obj) => {
        if (!obj.name) return;
        if (obj.name === 'Door_Pivot_PS_Front_F1_Door_8_L') frontL = obj;
        if (obj.name === 'Door_Pivot_PS_Front_F1_Door_8_R') frontR = obj;
        if (obj.name === 'Door_Pivot_GF_East_Corridor_Wall_Door_2') cellDoor = obj;
      });
      if (frontL) doorHandle.leftPivot = frontL;
      if (frontR) doorHandle.rightPivot = frontR;
      if (cellDoor) this.cellGateGroup = cellDoor;
    });

    return { cellGate: cellGatePlaceholder, flag: null };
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

    spawnIndoorRoleNpcCluster(
      interior,
      spec.centerX,
      spec.centerZ,
      spec.facingYaw,
      getIndoorRoleNpcsForHospital(),
      this.roleBadges,
      this.civicRoleActors,
    );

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
    root.position.set(spec.centerX, 0, spec.centerZ);
    root.rotation.y = spec.facingYaw;
    this.group.add(root);

    const proxyMat = this.tm(new THREE.MeshBasicMaterial({ visible: false }));
    for (const laneX of [-4.6, 4.6]) {
      const proxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(5.6, 2.6, 9.6)), proxyMat);
      proxy.position.set(laneX, 1.3, 4.7);
      proxy.userData.interactKey = 'petrol_pump:kovai_fuels';
      root.add(proxy);
      this.interactProxies.push(proxy);
    }

    const totSignTex = this.paintBoard(
      'IndianOil · KOVAI FUELS',
      'இந்தியன் ஆயில் · PETROL & DIESEL',
      `Petrol ₹${spec.petrolPrice}/L · Diesel ₹${spec.dieselPrice}/L · Air & Auto Care`,
      '#0b2a5b',
      '#e85d1a',
      '#ffffff',
      '#ffd166',
    );
    const canopyBoard = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(8.6, 1.05)),
      this.tm(new THREE.MeshBasicMaterial({ map: totSignTex })),
    );
    canopyBoard.position.set(0, 4.55, 8.05);
    const canopyBack = canopyBoard.clone();
    canopyBack.position.set(0, 4.55, 1.35);
    canopyBack.rotation.y = Math.PI;
    root.add(canopyBoard, canopyBack);
    spawnIndoorRoleNpcCluster(
      root,
      spec.centerX,
      spec.centerZ,
      spec.facingYaw,
      getIndoorRoleNpcsForCivicBuilding('indianoil_pump'),
      this.roleBadges,
      this.civicRoleActors,
    );

    this.whenModelReady('indianoil_pump', () => {
      if (this.disposed) return;
      const built = this.assets.instantiateWalkableBuildingModel('indianoil_pump', {
        compoundScaleX: 1,
        compoundScaleZ: 1,
        buildingHalfX: 10.0,
        buildingFrontZ: -2.8,
        compoundHalfX: 17.0,
        compoundHalfZ: 14.0,
        castShadow: !this.isLowPower,
        receiveShadow: true,
      });
      if (!built) return;
      root.add(built);
    });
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

    // Animate Lockup Cell Door (swings closed when jailed, open otherwise)
    const targetGate = isJailed ? 0 : 1;
    this.cellGateOpenProgress += (targetGate - this.cellGateOpenProgress) * Math.min(1, 6 * dt);
    const cellOpenY =
      typeof this.cellGateGroup.userData.openRotY === 'number'
        ? this.cellGateGroup.userData.openRotY
        : 1.42;
    this.cellGateGroup.rotation.y = cellOpenY * this.cellGateOpenProgress;

    // Animate double doors cleanly using authored openRotY (GLB) or procedural swing (procedural)
    for (const d of this.doors.values()) {
      if (d.isGlbDoor) {
        const targetFactor = d.isOpen ? 1 : 0;
        d.angle += (targetFactor - d.angle) * Math.min(1, 7 * dt);
        const lOpen =
          typeof d.leftPivot.userData.openRotY === 'number'
            ? d.leftPivot.userData.openRotY
            : 1.42;
        const rOpen =
          typeof d.rightPivot.userData.openRotY === 'number'
            ? d.rightPivot.userData.openRotY
            : -1.42;
        d.leftPivot.rotation.y = lOpen * d.angle;
        d.rightPivot.rotation.y = rOpen * d.angle;
      } else {
        const targetAngle = d.isOpen ? 1.46 : 0;
        d.angle += (targetAngle - d.angle) * Math.min(1, 7 * dt);
        d.leftPivot.rotation.y = d.angle;
        d.rightPivot.rotation.y = -d.angle;
      }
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
    updateIndoorRoleNpcActors(
      this.civicRoleActors,
      this.lastFacilityTSec < 0 ? dt : Math.min(0.05, Math.max(0, tSec - this.lastFacilityTSec)),
      tSec,
      playerX,
      playerZ,
      maxInteriorDist,
    );
    this.lastFacilityTSec = tSec;
  }

  public dispose(): void {
    this.disposed = true;
    this.roleBadges.dispose();
    for (const unsub of this.assetUnsubs) unsub();
    this.assetUnsubs.length = 0;
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
