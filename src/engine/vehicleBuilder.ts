import * as THREE from 'three';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import {
  VEHICLE_HALF_EXTENTS,
  VEHICLE_SPECS,
  type DrivableVehicleState,
  type DrivableVehicleSystem,
  type VehicleKind,
} from '../core/vehicles';
import {
  createArticulatedHuman,
  poseArticulatedDriver,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  VEHICLE_MODEL_FORWARD_YAW,
  type InstantiatedVehicleRig,
  type ModelKey,
  type RealAssetLibrary,
  type VehicleModelKey,
} from './assetLoader';
import type { ProceduralTextureSet } from './textures';

interface VehicleVisualUnit {
  id: string;
  kind: VehicleKind;
  isTraffic: boolean;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  rig: InstantiatedVehicleRig | null;
  rigRequested: boolean;
  doorsOpen: boolean;
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  driverMount: THREE.Group;
  articulatedDriver: ArticulatedHumanInstance;
  proxyMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
}

interface DriverSeatSpec {
  height: number;
  x: number;
  artY: number;
  realY: number;
  z: number;
}

const DRIVER_SEAT_SPECS: Record<VehicleKind, DriverSeatSpec> = {
  tvs_xl100: { height: 1.66, x: 0, artY: 0.24, realY: -0.07, z: -0.26 },
  auto_rickshaw: { height: 1.64, x: 0, artY: 0.10, realY: -0.27, z: 0.24 },
  cargo_auto: { height: 1.64, x: 0, artY: 0.10, realY: -0.27, z: 0.56 },
  omni_van: { height: 1.66, x: 0.32, artY: 0.16, realY: -0.18, z: 0.86 },
  tata_ace: { height: 1.66, x: 0.32, artY: 0.20, realY: -0.14, z: 0.88 },
  bolero_pikup: { height: 1.66, x: 0.36, artY: 0.28, realY: -0.06, z: 0.50 },
  ashok_leyland_lorry: { height: 1.66, x: 0.52, artY: 0.84, realY: 0.50, z: 2.10 },
  town_bus: { height: 1.66, x: 0.62, artY: 0.90, realY: 0.56, z: 3.15 },
  ambulance: { height: 1.66, x: 0.34, artY: 0.24, realY: -0.08, z: 0.95 },
  police_jeep: { height: 1.66, x: 0.36, artY: 0.28, realY: -0.04, z: 0.52 },
};

const VEHICLE_HEIGHT_METERS: Record<VehicleKind, number> = {
  tvs_xl100: 1.15,
  auto_rickshaw: 1.76,
  cargo_auto: 1.74,
  omni_van: 1.76,
  tata_ace: 1.90,
  bolero_pikup: 1.94,
  ashok_leyland_lorry: 3.12,
  town_bus: 3.22,
  ambulance: 2.18,
  police_jeep: 1.98,
};

const LAMP_SPECS: Record<
  VehicleKind,
  {
    head: readonly [number, number, number][];
    tail: readonly [number, number, number][];
    headSize: [number, number, number];
    tailSize: [number, number, number];
  }
> = {
  tvs_xl100: {
    head: [[0, 0.80, 0.72]],
    tail: [[0, 0.62, -0.88]],
    headSize: [0.15, 0.12, 0.04],
    tailSize: [0.10, 0.08, 0.04],
  },
  auto_rickshaw: {
    head: [[0, 0.52, 1.24]],
    tail: [[-0.48, 0.46, -1.31], [0.48, 0.46, -1.31]],
    headSize: [0.16, 0.12, 0.04],
    tailSize: [0.14, 0.09, 0.04],
  },
  cargo_auto: {
    head: [[0, 0.72, 1.38]],
    tail: [[-0.56, 0.46, -1.56], [0.56, 0.46, -1.56]],
    headSize: [0.16, 0.12, 0.04],
    tailSize: [0.16, 0.09, 0.04],
  },
  omni_van: {
    head: [[-0.52, 0.76, 1.78], [0.52, 0.76, 1.78]],
    tail: [[-0.56, 0.74, -1.72], [0.56, 0.74, -1.72]],
    headSize: [0.24, 0.14, 0.04],
    tailSize: [0.18, 0.16, 0.04],
  },
  tata_ace: {
    head: [[-0.56, 0.78, 1.81], [0.56, 0.78, 1.81]],
    tail: [[-0.58, 0.50, -1.77], [0.58, 0.50, -1.77]],
    headSize: [0.24, 0.14, 0.04],
    tailSize: [0.20, 0.10, 0.04],
  },
  bolero_pikup: {
    head: [[-0.64, 0.94, 2.34], [0.64, 0.94, 2.34]],
    tail: [[-0.68, 0.62, -2.39], [0.68, 0.62, -2.39]],
    headSize: [0.26, 0.16, 0.04],
    tailSize: [0.18, 0.18, 0.04],
  },
  ashok_leyland_lorry: {
    head: [[-0.88, 1.06, 3.31], [0.88, 1.06, 3.31]],
    tail: [[-0.88, 0.78, -3.35], [0.88, 0.78, -3.35]],
    headSize: [0.30, 0.16, 0.05],
    tailSize: [0.24, 0.14, 0.05],
  },
  town_bus: {
    head: [[-0.92, 1.04, 4.21], [0.92, 1.04, 4.21]],
    tail: [[-0.92, 1.02, -4.13], [0.92, 1.02, -4.13]],
    headSize: [0.32, 0.16, 0.05],
    tailSize: [0.26, 0.18, 0.05],
  },
  ambulance: {
    head: [[-0.64, 0.78, 2.16], [0.64, 0.78, 2.16]],
    tail: [[-0.68, 0.76, -2.16], [0.68, 0.76, -2.16]],
    headSize: [0.26, 0.14, 0.04],
    tailSize: [0.20, 0.16, 0.04],
  },
  police_jeep: {
    head: [[-0.62, 0.92, 2.24], [0.62, 0.92, 2.24]],
    tail: [[-0.68, 0.74, -2.24], [0.68, 0.74, -2.24]],
    headSize: [0.24, 0.15, 0.04],
    tailSize: [0.18, 0.16, 0.04],
  },
};

export class DrivableVehicleVisuals {
  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', {
    isSoftwareGl: false,
  });

  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly units = new Map<string, VehicleVisualUnit>();
  private readonly assets: RealAssetLibrary;
  private readonly textures: ProceduralTextureSet;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly assetUnsubs: (() => void)[] = [];
  private lastSyncTSec = -1;

  private readonly headlightActiveMat: THREE.MeshBasicMaterial;
  private readonly taillightBrakeMat: THREE.MeshBasicMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, assets: RealAssetLibrary) {
    this.textures = textures;
    this.assets = assets;
    this.group.name = 'DrivableVehiclesLayer';
    parent.add(this.group);

    this.headlightActiveMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xfff2c6,
      }),
    );
    this.taillightBrakeMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xff3624,
      }),
    );
    this.shadowMat = this.tm(
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadowAlpha,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private whenReady(key: ModelKey, cb: () => void): void {
    if (this.assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = this.assets.onModelReady((k) => {
      if (k === key) {
        cb();
        unsub();
      }
    });
    this.assetUnsubs.push(unsub);
    this.assets.loadModel(key);
  }

  private attachVehicleLightFixtures(
    kind: VehicleKind,
    tiltGroup: THREE.Group,
    headlights: THREE.Mesh[],
    taillights: THREE.Mesh[],
  ): void {
    const spec = LAMP_SPECS[kind];
    const headGeo = this.tg(new THREE.BoxGeometry(...spec.headSize));
    const tailGeo = this.tg(new THREE.BoxGeometry(...spec.tailSize));

    for (const [lx, ly, lz] of spec.head) {
      const hl = new THREE.Mesh(headGeo, this.headlightActiveMat);
      hl.position.set(lx, ly, lz);
      hl.visible = false;
      headlights.push(hl);
      tiltGroup.add(hl);
    }
    for (const [lx, ly, lz] of spec.tail) {
      const tl = new THREE.Mesh(tailGeo, this.taillightBrakeMat);
      tl.position.set(lx, ly, lz);
      tl.visible = false;
      taillights.push(tl);
      tiltGroup.add(tl);
    }
  }

  private buildCustomEmergencyRig(
    kind: 'ambulance' | 'police_jeep',
    isLowPower: boolean,
  ): { rig: InstantiatedVehicleRig; sirenRed: THREE.Mesh; sirenBlue: THREE.Mesh } {
    const root = new THREE.Group();
    const isAmb = kind === 'ambulance';

    const whiteMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.36, metalness: 0.12 }));
    const redMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: 0.42 }));
    const yellowMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf2b424, roughness: 0.42 }));
    const navyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e3568, roughness: 0.44 }));
    const darkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.72 }));
    const rimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xc8cfd6, roughness: 0.35, metalness: 0.65 }));
    const glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x7cb0c8,
        roughness: 0.15,
        metalness: 0.2,
        transparent: true,
        opacity: 0.52,
      }),
    );
    const sirenRedMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xff2828,
        emissive: 0xff1818,
        emissiveIntensity: 0.3,
        roughness: 0.2,
      }),
    );
    const sirenBlueMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x2678ff,
        emissive: 0x1a68ff,
        emissiveIntensity: 0.3,
        roughness: 0.2,
      }),
    );

    if (isAmb) {
      // Lower chassis & van cabin + patient compartment
      const chassis = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.78, 0.28, 4.2)), darkMat);
      chassis.position.set(0, 0.36, 0);
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.80, 1.46, 3.65)), whiteMat);
      body.position.set(0, 1.18, -0.2);
      body.castShadow = !isLowPower;
      const hood = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.76, 0.88, 0.9)), whiteMat);
      hood.position.set(0, 0.88, 1.68);
      hood.castShadow = !isLowPower;
      const windshield = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.62, 0.54, 0.08)), glassMat);
      windshield.position.set(0, 1.44, 1.56);
      windshield.rotation.x = -0.35;

      // Iconic Indian 108 Red & Yellow side emergency stripes
      const redStripe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.83, 0.18, 3.68)), redMat);
      redStripe.position.set(0, 0.94, -0.2);
      const yelStripe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.83, 0.1, 3.68)), yellowMat);
      yelStripe.position.set(0, 0.78, -0.2);

      // Red Crosses on both sides + roof + front
      for (const sx of [-0.915, 0.915]) {
        const cv = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.02, 0.44, 0.14)), redMat);
        cv.position.set(sx, 1.42, -0.35);
        const ch = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.02, 0.14, 0.44)), redMat);
        ch.position.set(sx, 1.42, -0.35);
        root.add(cv, ch);
      }
      const roofCrossV = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, 0.03, 0.68)), redMat);
      roofCrossV.position.set(0, 1.92, -0.35);
      const roofCrossH = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.68, 0.03, 0.22)), redMat);
      roofCrossH.position.set(0, 1.92, -0.35);

      // 108 Emergency Livery Plate
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#d92b2b';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('108 AMBULANCE', 256, 62);
      ctx.fillStyle = '#1d3557';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('GOVT. OF TAMIL NADU · EMERGENCY', 256, 104);
      const liveryTex = new THREE.CanvasTexture(c);
      liveryTex.colorSpace = THREE.SRGBColorSpace;
      const liveryMat = this.tm(new THREE.MeshBasicMaterial({ map: liveryTex }));
      for (const sx of [-0.915, 0.915]) {
        const sign = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(1.75, 0.42)), liveryMat);
        sign.position.set(sx, 1.42, 0.72);
        sign.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(sign);
      }

      // Interior Stretcher visible when rear doors open
      const stretcherFrame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.76, 0.14, 1.85)), rimMat);
      stretcherFrame.position.set(0, 0.68, -0.65);
      const stretcherPad = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(0.72, 0.12, 1.8)),
        this.tm(new THREE.MeshStandardMaterial({ color: 0x3b8696, roughness: 0.75 })),
      );
      stretcherPad.position.set(0, 0.78, -0.65);

      root.add(
        chassis,
        body,
        hood,
        windshield,
        redStripe,
        yelStripe,
        roofCrossV,
        roofCrossH,
        stretcherFrame,
        stretcherPad,
      );
    } else {
      // Tamil Nadu Police Mahindra Bolero Patrol Jeep
      const chassis = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.82, 0.3, 4.35)), darkMat);
      chassis.position.set(0, 0.42, 0);
      const cabin = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.82, 1.24, 3.05)), whiteMat);
      cabin.position.set(0, 1.18, -0.45);
      cabin.castShadow = !isLowPower;
      const hood = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.76, 0.68, 1.25)), whiteMat);
      hood.position.set(0, 0.9, 1.52);
      hood.castShadow = !isLowPower;
      const windshield = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.62, 0.52, 0.08)), glassMat);
      windshield.position.set(0, 1.48, 0.96);
      windshield.rotation.x = -0.22;

      const navyStripe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.85, 0.24, 3.12)), navyMat);
      navyStripe.position.set(0, 0.84, -0.45);
      const redTrim = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.85, 0.08, 3.12)), redMat);
      redTrim.position.set(0, 1.0, -0.45);

      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#1e3568';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TAMIL NADU POLICE', 256, 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('KOVAI CITY PATROL · DIAL 100', 256, 102);
      const pTex = new THREE.CanvasTexture(c);
      pTex.colorSpace = THREE.SRGBColorSpace;
      const pMat = this.tm(new THREE.MeshBasicMaterial({ map: pTex }));
      for (const sx of [-0.925, 0.925]) {
        const sign = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(1.9, 0.44)), pMat);
        sign.position.set(sx, 1.38, -0.3);
        sign.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(sign);
      }
      root.add(chassis, cabin, hood, windshield, navyStripe, redTrim);
    }

    // Rear openable double doors (ambulance & jeep)
    const doorPivots: { pivot: THREE.Group; sign: number }[] = [];
    const doorY = isAmb ? 1.18 : 1.08;
    const doorZ = isAmb ? -2.04 : -1.98;
    const doorH = isAmb ? 1.25 : 0.95;
    for (const sign of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(sign * 0.86, doorY, doorZ);
      const leaf = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(0.84, doorH, 0.08)),
        isAmb ? whiteMat : navyMat,
      );
      leaf.position.set(-sign * 0.42, 0, 0);
      piv.add(leaf);
      root.add(piv);
      doorPivots.push({ pivot: piv, sign });
    }

    // Flashing Red & Blue Emergency Roof Lightbar
    const barY = isAmb ? 1.98 : 1.88;
    const barZ = isAmb ? 1.05 : 0.25;
    const barBase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.16, 0.08, 0.26)), darkMat);
    barBase.position.set(0, barY, barZ);
    const sirenRed = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.46, 0.14, 0.22)), sirenRedMat);
    sirenRed.position.set(-0.32, barY + 0.08, barZ);
    const sirenBlue = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.46, 0.14, 0.22)), sirenBlueMat);
    sirenBlue.position.set(0.32, barY + 0.08, barZ);
    root.add(barBase, sirenRed, sirenBlue);

    // 4 Spinning Wheels (front wheels steer)
    const wheelR = isAmb ? 0.30 : 0.35;
    const wheelGeo = this.tg(new THREE.CylinderGeometry(wheelR, wheelR, 0.22, 14));
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = this.tg(new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, 0.23, 10));
    rimGeo.rotateZ(Math.PI / 2);
    const wheelSpecs = [
      { x: -0.82, z: 1.38, steer: true },
      { x: 0.82, z: 1.38, steer: true },
      { x: -0.82, z: -1.32, steer: false },
      { x: 0.82, z: -1.32, steer: false },
    ];
    const spinNodes: THREE.Object3D[] = [];
    const steerNodes: THREE.Object3D[] = [];
    for (const ws of wheelSpecs) {
      const steerPiv = new THREE.Group();
      steerPiv.position.set(ws.x, wheelR, ws.z);
      const spinPiv = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, darkMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      spinPiv.add(tire, rim);
      steerPiv.add(spinPiv);
      root.add(steerPiv);
      spinNodes.push(spinPiv);
      if (ws.steer) steerNodes.push(steerPiv);
    }

    let doorTarget = 0;
    let doorCurrent = 0;
    const rig: InstantiatedVehicleRig = {
      root,
      mixer: new THREE.AnimationMixer(root),
      doorClip: null,
      doorAction: null,
      wheelBindings: [],
      maxSteerRad: 0.54,
      setDoorsOpen(open: boolean) {
        doorTarget = open ? 1 : 0;
      },
      update(dt: number, speedMps: number, steerRad: number) {
        for (const sn of steerNodes) {
          sn.rotation.y = steerRad;
        }
        const dSpin = (speedMps * dt) / wheelR;
        for (const sp of spinNodes) {
          sp.rotation.x += dSpin;
        }
        doorCurrent += (doorTarget - doorCurrent) * Math.min(1, 8 * dt);
        for (const dp of doorPivots) {
          dp.pivot.rotation.y = dp.sign * doorCurrent * 1.65;
        }
      },
    };

    return { rig, sirenRed, sirenBlue };
  }

  private createVehicleUnit(v: DrivableVehicleState, isLowPower = false): VehicleVisualUnit {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const ext = VEHICLE_HALF_EXTENTS[v.kind];
    const shadowRadius = Math.max(ext.hw, ext.hl) * 0.92;
    const shadow = new THREE.Mesh(
      this.tg(new THREE.CircleGeometry(shadowRadius, 16)),
      this.shadowMat,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(ext.hw / shadowRadius, ext.hl / shadowRadius, 1);
    shadow.position.y = 0.014;
    root.add(shadow);

    const headlights: THREE.Mesh[] = [];
    const taillights: THREE.Mesh[] = [];
    this.attachVehicleLightFixtures(v.kind, tiltGroup, headlights, taillights);

    const driverMount = new THREE.Group();
    const seatSpec = DRIVER_SEAT_SPECS[v.kind];
    const articulatedDriver = createArticulatedHuman({
      targetHeight: seatSpec.height,
      shirtColor:
        v.kind === 'town_bus'
          ? 0x3b6182
          : v.kind === 'ashok_leyland_lorry'
            ? 0x7c5338
            : 0x3b7a68,
      accessory:
        v.kind === 'town_bus' ||
        v.kind === 'ashok_leyland_lorry' ||
        v.kind === 'bolero_pikup' ||
        v.kind === 'tata_ace'
          ? 'cap'
          : 'none',
      seed: v.bodyColorHex,
    });
    articulatedDriver.root.position.set(seatSpec.x, seatSpec.artY, seatSpec.z);
    poseArticulatedDriver(articulatedDriver, v.kind, 0);
    driverMount.add(articulatedDriver.root);
    tiltGroup.add(driverMount);

    const vehicleHeight = VEHICLE_HEIGHT_METERS[v.kind];
    const proxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(ext.hw * 2.08, vehicleHeight + 0.15, ext.hl * 2.04)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.y = vehicleHeight * 0.5;
    proxy.userData.interactKey = `vehicle:${v.id}`;
    proxy.userData.vehicleId = v.id;
    tiltGroup.add(proxy);
    this.interactProxies.push(proxy);

    const ringInner = Math.max(ext.hw, ext.hl) + 0.25;
    const ring = new THREE.Mesh(
      this.tg(new THREE.RingGeometry(ringInner, ringInner + 0.24, 24)),
      this.tm(
        new THREE.MeshBasicMaterial({
          color: 0xf4b956,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    ring.visible = false;
    root.add(ring);

    this.group.add(root);

    const unit: VehicleVisualUnit = {
      id: v.id,
      kind: v.kind,
      isTraffic: v.isTraffic,
      root,
      tiltGroup,
      rig: null,
      rigRequested: false,
      doorsOpen: v.doorsOpen,
      headlights,
      taillights,
      shadowMesh: shadow,
      driverMount,
      articulatedDriver,
      proxyMesh: proxy,
      highlightRing: ring,
    };

    const spec = VEHICLE_SPECS[v.kind];
    if (v.kind === 'ambulance' || v.kind === 'police_jeep') {
      const custom = this.buildCustomEmergencyRig(v.kind, isLowPower);
      tiltGroup.add(custom.rig.root);
      unit.rig = custom.rig;
      unit.sirenRed = custom.sirenRed;
      unit.sirenBlue = custom.sirenBlue;
      custom.rig.setDoorsOpen(unit.doorsOpen);
    } else {
      const modelKey = v.kind as VehicleModelKey;
      unit.rigRequested = true;
      this.whenReady(modelKey, () => {
        const rig = this.assets.instantiateVehicleRig(
          modelKey,
          spec.wheels,
          spec.maxSteerRad,
          {
            rotationY: VEHICLE_MODEL_FORWARD_YAW[modelKey],
            castShadow: !isLowPower,
            receiveShadow: true,
          },
        );
        if (rig) {
          tiltGroup.add(rig.root);
          unit.rig = rig;
          rig.setDoorsOpen(unit.doorsOpen);
        }
      });
    }

    return unit;
  }

  public sync(
    sys: DrivableVehicleSystem,
    focusedVehicleId: string | null,
    isFirstPersonDriving: boolean,
    tSec: number,
    qualityProfile: QualityProfile = DrivableVehicleVisuals.FALLBACK_QUALITY,
    playerX = 0,
    playerZ = 0,
    sunElevationDeg = 45,
  ): void {
    const dt =
      this.lastSyncTSec < 0 ? 0.016 : Math.max(0, Math.min(0.1, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;

    const vehicles = sys.getAllVehicles();
    const sorted = vehicles.slice().sort(
      (a, b) => Math.hypot(a.x - playerX, a.z - playerZ) - Math.hypot(b.x - playerX, b.z - playerZ),
    );
    const isNightOrDusk = sunElevationDeg < 10;
    const isPotato = qualityProfile.tier === 'potato';
    const maxTraffic = qualityProfile.maxTrafficVehicles;
    let visibleTrafficCount = 0;

    for (const v of sorted) {
      let unit = this.units.get(v.id);
      if (!unit) {
        unit = this.createVehicleUnit(v, isPotato);
        this.units.set(v.id, unit);
      }

      const dist = Math.hypot(v.x - playerX, v.z - playerZ);
      const parkedCap = Math.max(110, qualityProfile.propDrawDistance);
      const trafficCap = Math.max(125, qualityProfile.viewDistance + 18);
      const maxDist = v.isTraffic ? trafficCap : parkedCap;
      let visible = dist <= maxDist || v.occupiedByPlayer;
      if (v.isTraffic && !v.occupiedByPlayer) {
        if (visibleTrafficCount >= maxTraffic) {
          visible = false;
        } else if (visible) {
          visibleTrafficCount++;
        }
      }

      // Never render a floating driver without the loaded vehicle chassis (prevents ghost-vehicle pop-in)
      const rigReady = unit.rig !== null;
      const shouldShow = visible && rigReady;

      unit.root.position.set(v.x, v.y, v.z);
      unit.root.rotation.y = v.yaw;
      unit.root.visible = shouldShow;
      unit.proxyMesh.visible = shouldShow && !v.occupiedByPlayer;
      unit.highlightRing.visible = false;
      if (!shouldShow) continue;

      unit.shadowMesh.visible = dist < 44 || v.occupiedByPlayer;
      unit.tiltGroup.rotation.z = v.leanAngle;

      const vib = Math.abs(v.speed) > 0.2 ? Math.sin(tSec * 28) * 0.005 : 0;
      unit.tiltGroup.position.y = vib;

      if (unit.rig) {
        if (unit.doorsOpen !== v.doorsOpen) {
          unit.doorsOpen = v.doorsOpen;
          unit.rig.setDoorsOpen(v.doorsOpen);
        }
        const steerRad = -v.steerInput * unit.rig.maxSteerRad;
        unit.rig.update(dt, v.speed, steerRad);
      }

      const headActive = (v.occupiedByPlayer || v.isTraffic) && isNightOrDusk;
      for (const hl of unit.headlights) {
        hl.visible = headActive;
      }
      for (const tl of unit.taillights) {
        tl.visible = v.brakeLightOn;
      }

      if (unit.sirenRed && unit.sirenBlue) {
        const redMat = unit.sirenRed.material as THREE.MeshStandardMaterial;
        const blueMat = unit.sirenBlue.material as THREE.MeshStandardMaterial;
        const active = Boolean(v.sirenActive || v.occupiedByPlayer);
        if (active) {
          const flash = Math.sin(tSec * 14) > 0;
          redMat.emissiveIntensity = flash ? 2.4 : 0.2;
          blueMat.emissiveIntensity = flash ? 0.2 : 2.4;
        } else {
          redMat.emissiveIntensity = 0.25;
          blueMat.emissiveIntensity = 0.25;
        }
      }

      const showDriver =
        (v.hasNpcDriver || (v.occupiedByPlayer && !isFirstPersonDriving)) &&
        (qualityProfile.tier !== 'potato' || dist <= 34 || v.occupiedByPlayer);
      unit.driverMount.visible = showDriver;
      unit.proxyMesh.visible = shouldShow && !v.occupiedByPlayer;
      unit.articulatedDriver.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      if (showDriver) {
        unit.articulatedDriver.root.visible = true;
        poseArticulatedDriver(unit.articulatedDriver, v.kind, v.steerInput);
      }

      const isFocused = focusedVehicleId === v.id && !v.occupiedByPlayer;
      unit.highlightRing.visible = isFocused;
      (unit.highlightRing.material as THREE.MeshBasicMaterial).opacity = isFocused ? 0.78 : 0;
    }
  }

  public dispose(): void {
    for (const u of this.assetUnsubs) u();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
