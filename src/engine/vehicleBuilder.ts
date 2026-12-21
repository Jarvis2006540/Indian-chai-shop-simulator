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
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type InstantiatedVehicleRig,
  type ModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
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
  shadowMesh: THREE.Mesh;
  driverMount: THREE.Group;
  articulatedDriver: ArticulatedHumanInstance;
  driverChar: RealCharacterInstance | null;
  driverCharRequested: boolean;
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
      driverChar: null,
      driverCharRequested: false,
      proxyMesh: proxy,
      highlightRing: ring,
    };

    const spec = VEHICLE_SPECS[v.kind];
    unit.rigRequested = true;
    this.whenReady(v.kind, () => {
      const rig = this.assets.instantiateVehicleRig(
        v.kind,
        spec.wheels,
        spec.maxSteerRad,
        {
          rotationY: VEHICLE_MODEL_FORWARD_YAW[v.kind],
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
    const maxTraffic = isPotato ? Math.min(2, qualityProfile.maxTrafficVehicles) : qualityProfile.maxTrafficVehicles;
    const maxParked = isPotato ? 2 : Number.POSITIVE_INFINITY;
    let visibleTrafficCount = 0;
    let visibleParkedCount = 0;

    for (const v of sorted) {
      let unit = this.units.get(v.id);
      if (!unit) {
        unit = this.createVehicleUnit(v, isPotato);
        this.units.set(v.id, unit);
      }

      const dist = Math.hypot(v.x - playerX, v.z - playerZ);
      const parkedCap = isPotato ? 16 : qualityProfile.propDrawDistance;
      const trafficCap = isPotato ? 36 : qualityProfile.viewDistance + 18;
      const maxDist = v.isTraffic ? trafficCap : parkedCap;
      let visible = dist <= maxDist || v.occupiedByPlayer;
      if (v.isTraffic && !v.occupiedByPlayer) {
        if (visibleTrafficCount >= maxTraffic) {
          visible = false;
        } else if (visible) {
          visibleTrafficCount++;
        }
      } else if (!v.isTraffic && !v.occupiedByPlayer) {
        if (visibleParkedCount >= maxParked) {
          visible = false;
        } else if (visible) {
          visibleParkedCount++;
        }
      }

      unit.root.position.set(v.x, v.y, v.z);
      unit.root.rotation.y = v.yaw;
      unit.root.visible = visible;
      unit.proxyMesh.visible = visible && !v.occupiedByPlayer;
      unit.highlightRing.visible = false;
      if (!visible) continue;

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

      const showDriver =
        (v.hasNpcDriver || (v.occupiedByPlayer && !isFirstPersonDriving)) &&
        (qualityProfile.tier !== 'potato' || dist <= 34 || v.occupiedByPlayer);
      unit.driverMount.visible = showDriver;
      unit.proxyMesh.visible = !v.occupiedByPlayer;
      unit.articulatedDriver.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      if (showDriver) {
        const seatSpec = DRIVER_SEAT_SPECS[v.kind];
        if (qualityProfile.useMixamoCharacterGlbs && dist < 48 && !unit.driverChar && !unit.driverCharRequested) {
          unit.driverCharRequested = true;
          const charKey: CharacterModelKey = (v.occupiedByPlayer
            ? 'man_kurta'
            : v.npcDriverModel) as CharacterModelKey;
          this.whenReady(charKey, () => {
            const inst = this.assets.instantiateCharacter(charKey, seatSpec.height, qualityProfile.shadowsEnabled);
            if (inst) {
              inst.root.position.set(seatSpec.x, seatSpec.realY, seatSpec.z);
              poseSeatedDriverCharacter(inst, v.kind);
              unit!.driverMount.add(inst.root);
              unit!.driverChar = inst;
            }
          });
        }

        const useRealDriver = qualityProfile.useMixamoCharacterGlbs && unit.driverChar !== null && dist < 48;
        if (unit.driverChar) {
          unit.driverChar.root.visible = useRealDriver;
        }
        unit.articulatedDriver.root.visible = !useRealDriver;

        if (!useRealDriver) {
          poseArticulatedDriver(unit.articulatedDriver, v.kind, v.steerInput);
        }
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
