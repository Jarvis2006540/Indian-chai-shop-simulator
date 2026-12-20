import * as THREE from 'three';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import type { DrivableVehicleState, DrivableVehicleSystem, VehicleKind } from '../core/vehicles';
import {
  createArticulatedHuman,
  poseArticulatedDriver,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type ModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ProceduralTextureSet } from './textures';

interface VehicleVisualUnit {
  id: string;
  kind: VehicleKind;
  isTraffic: boolean;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  fallbackBody: THREE.Group;
  realVehicleLoaded: boolean;
  wheels: THREE.Mesh[];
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
  private lowPowerHeroAutoAssigned = false;
  private lowPowerTwoWheelerCount = 0;
  private lowPowerMiniTruckCount = 0;

  private readonly wheelTireMat: THREE.MeshStandardMaterial;
  private readonly wheelRimMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshStandardMaterial;
  private readonly darkTrimMat: THREE.MeshStandardMaterial;
  private readonly chromeMat: THREE.MeshStandardMaterial;
  private readonly cargoTarpMat: THREE.MeshStandardMaterial;
  private readonly headlightActiveMat: THREE.MeshStandardMaterial;
  private readonly headlightIdleMat: THREE.MeshStandardMaterial;
  private readonly taillightBrakeMat: THREE.MeshStandardMaterial;
  private readonly taillightIdleMat: THREE.MeshStandardMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly wheelGeo: THREE.CylinderGeometry;
  private readonly busWheelGeo: THREE.CylinderGeometry;

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, assets: RealAssetLibrary) {
    this.textures = textures;
    this.assets = assets;
    this.group.name = 'DrivableVehiclesLayer';
    parent.add(this.group);

    this.wheelTireMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.88 }));
    this.wheelRimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.32, metalness: 0.72 }));
    this.glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xaad2e6,
        roughness: 0.14,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
      }),
    );
    this.darkTrimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.78 }));
    this.chromeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd6dde3, roughness: 0.24, metalness: 0.82 }));
    this.cargoTarpMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9c28c, roughness: 0.9 }));
    this.headlightActiveMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xfff3d4,
        emissive: 0xffe4a8,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    );
    this.headlightIdleMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf4ead2,
        emissive: 0xffe4a8,
        emissiveIntensity: 0.22,
        roughness: 0.25,
      }),
    );
    this.taillightBrakeMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xff3b28,
        emissive: 0xff2818,
        emissiveIntensity: 2.1,
        roughness: 0.25,
      }),
    );
    this.taillightIdleMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x7c1614,
        emissive: 0xaa1a14,
        emissiveIntensity: 0.14,
        roughness: 0.3,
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

    this.wheelGeo = this.tg(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12));
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.busWheelGeo = this.tg(new THREE.CylinderGeometry(0.44, 0.44, 0.28, 12));
    this.busWheelGeo.rotateZ(Math.PI / 2);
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

  private buildMiniTruckBody(
    colorHex: number,
    headlights: THREE.Mesh[],
    taillights: THREE.Mesh[],
    wheels: THREE.Mesh[],
    castShadow = true,
  ): THREE.Group {
    const g = new THREE.Group();
    const cabMat = this.tm(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.24 }));
    const bedMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x3b4c5e, roughness: 0.72, metalness: 0.22 }));

    const chassis = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.52, 0.16, 3.65)), this.darkTrimMat);
    chassis.position.set(0, 0.36, 0);
    chassis.castShadow = castShadow;

    const cabLower = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.62, 0.85, 1.38)), cabMat);
    cabLower.position.set(0, 0.86, 1.06);
    cabLower.castShadow = castShadow;
    const cabUpper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.54, 0.68, 1.12)), cabMat);
    cabUpper.position.set(0, 1.62, 0.96);
    cabUpper.castShadow = castShadow;
    const windshield = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.38, 0.52, 0.05)), this.glassMat);
    windshield.position.set(0, 1.6, 1.52);

    const bedFloor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.68, 0.12, 2.25)), bedMat);
    bedFloor.position.set(0, 0.52, -0.78);
    const bedSideL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.08, 0.55, 2.25)), bedMat);
    bedSideL.position.set(-0.8, 0.85, -0.78);
    const bedSideR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.08, 0.55, 2.25)), bedMat);
    bedSideR.position.set(0.8, 0.85, -0.78);
    const tailGate = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.66, 0.55, 0.08)), bedMat);
    tailGate.position.set(0, 0.85, -1.87);
    const cargoPack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.42, 0.72, 1.9)), this.cargoTarpMat);
    cargoPack.position.set(0, 1.02, -0.78);
    cargoPack.castShadow = castShadow;

    const bumper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.64, 0.16, 0.14)), this.chromeMat);
    bumper.position.set(0, 0.44, 1.78);
    const headGeo = this.tg(new THREE.BoxGeometry(0.24, 0.14, 0.06));
    const tailGeo = this.tg(new THREE.BoxGeometry(0.22, 0.12, 0.06));
    this.addMergedLampPair(
      g,
      headGeo,
      this.headlightIdleMat,
      [[-0.56, 0.68, 1.76], [0.56, 0.68, 1.76]],
      headlights,
    );
    this.addMergedLampPair(
      g,
      tailGeo,
      this.taillightIdleMat,
      [[-0.56, 0.5, -1.91], [0.56, 0.5, -1.91]],
      taillights,
    );

    for (const [wx, wz] of [[-0.82, 1.15], [0.82, 1.15], [-0.82, -1.15], [0.82, -1.15]]) {
      const wMesh = new THREE.Mesh(this.wheelGeo, this.wheelTireMat);
      wMesh.position.set(wx, 0.32, wz);
      wMesh.userData.noMerge = true;
      wheels.push(wMesh);
      g.add(wMesh);
    }

    g.add(chassis, cabLower, cabUpper, windshield, bedFloor, bedSideL, bedSideR, tailGate, cargoPack, bumper);
    const batchedTruck = mergeStaticMeshesWithVertexColors(g, this.disposableMats);
    this.disposableGeos.push(...batchedTruck.createdGeos);
    return g;
  }

  private buildCityBusBody(
    colorHex: number,
    headlights: THREE.Mesh[],
    taillights: THREE.Mesh[],
    wheels: THREE.Mesh[],
    castShadow = true,
  ): THREE.Group {
    const g = new THREE.Group();
    const paintMat = this.tm(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.2 }));
    const stripeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.45 }));
    const roofMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe8ecee, roughness: 0.55 }));

    const lowerBody = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.38, 1.12, 7.1)), paintMat);
    lowerBody.position.set(0, 0.96, 0);
    lowerBody.castShadow = castShadow;
    lowerBody.receiveShadow = true;

    const beltStripe = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.41, 0.16, 7.12)), stripeMat);
    beltStripe.position.set(0, 1.38, 0);

    const upperFrame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.32, 1.1, 7.0)), paintMat);
    upperFrame.position.set(0, 2.04, 0);

    const windowBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.35, 0.84, 6.72)), this.glassMat);
    windowBand.position.set(0, 2.05, 0);

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.26, 0.14, 6.9)), roofMat);
    roof.position.set(0, 2.66, 0);
    roof.castShadow = castShadow;

    const destBoard = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(1.4, 0.24, 0.08)),
      this.tm(
        new THREE.MeshStandardMaterial({
          color: 0xffb32c,
          emissive: 0xff9a14,
          emissiveIntensity: 0.85,
          roughness: 0.35,
        }),
      ),
    );
    destBoard.position.set(0, 2.48, 3.53);

    const frontBumper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.38, 0.22, 0.18)), this.darkTrimMat);
    frontBumper.position.set(0, 0.44, 3.58);

    const headGeo = this.tg(new THREE.BoxGeometry(0.32, 0.16, 0.06));
    const tailGeo = this.tg(new THREE.BoxGeometry(0.28, 0.18, 0.06));
    this.addMergedLampPair(
      g,
      headGeo,
      this.headlightIdleMat,
      [[-0.82, 0.72, 3.56], [0.82, 0.72, 3.56]],
      headlights,
    );
    this.addMergedLampPair(
      g,
      tailGeo,
      this.taillightIdleMat,
      [[-0.82, 0.72, -3.56], [0.82, 0.72, -3.56]],
      taillights,
    );

    for (const [wx, wz] of [[-1.12, 2.15], [1.12, 2.15], [-1.12, -2.05], [1.12, -2.05]]) {
      const wMesh = new THREE.Mesh(this.busWheelGeo, this.wheelTireMat);
      wMesh.position.set(wx, 0.44, wz);
      wMesh.userData.noMerge = true;
      wheels.push(wMesh);
      g.add(wMesh);
    }

    g.add(lowerBody, beltStripe, upperFrame, windowBand, roof, destBoard, frontBumper);
    const batchedBus = mergeStaticMeshesWithVertexColors(g, this.disposableMats);
    this.disposableGeos.push(...batchedBus.createdGeos);
    return g;
  }

  private addMergedLampPair(
    parent: THREE.Group,
    geo: THREE.BoxGeometry,
    mat: THREE.Material,
    positions: readonly [number, number, number][],
    list: THREE.Mesh[],
  ): void {
    const grp = new THREE.Group();
    for (const [lx, ly, lz] of positions) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(lx, ly, lz);
      grp.add(mesh);
    }
    const merged = mergeStaticMeshesWithVertexColors(grp, this.disposableMats);
    this.disposableGeos.push(...merged.createdGeos);
    for (const c of grp.children) {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.noMerge = true;
        list.push(c as THREE.Mesh);
      }
    }
    parent.add(grp);
  }

  private createFallbackBody(
    kind: VehicleKind,
    colorHex: number,
    headlights: THREE.Mesh[],
    taillights: THREE.Mesh[],
    wheels: THREE.Mesh[],
    castShadow = true,
  ): THREE.Group {
    if (kind === 'mini_truck') {
      return this.buildMiniTruckBody(colorHex, headlights, taillights, wheels, castShadow);
    }
    if (kind === 'city_bus') {
      return this.buildCityBusBody(colorHex, headlights, taillights, wheels, castShadow);
    }

    const g = new THREE.Group();
    const paintMat = this.tm(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.2 }));

    if (kind === 'auto') {
      const base = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.18, 0.52, 2.02)), paintMat);
      base.position.set(0, 0.5, -0.02);
      const cowl = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.98, 0.46, 0.52)), paintMat);
      cowl.position.set(0, 0.72, 0.76);
      const windscreen = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.96, 0.5, 0.06)), this.glassMat);
      windscreen.position.set(0, 1.15, 0.65);
      windscreen.rotation.x = -0.22;
      const rearCab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.16, 0.72, 1.1)), this.darkTrimMat);
      rearCab.position.set(0, 1.12, -0.45);
      const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.18, 0.14, 1.65)), this.darkTrimMat);
      roof.position.set(0, 1.5, -0.14);
      const pillarGeo = this.tg(new THREE.BoxGeometry(0.06, 0.68, 0.06));
      for (const px of [-0.48, 0.48]) {
        const frontPillar = new THREE.Mesh(pillarGeo, this.darkTrimMat);
        frontPillar.position.set(px, 1.16, 0.6);
        frontPillar.rotation.x = -0.18;
        g.add(frontPillar);
      }
      g.add(base, cowl, windscreen, rearCab, roof);
      const autoBatch = mergeStaticMeshesWithVertexColors(g, this.disposableMats);
      this.disposableGeos.push(...autoBatch.createdGeos);
    } else {
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.4, 0.5, 1.45)), paintMat);
      body.position.y = 0.5;
      g.add(body);
    }
    return g;
  }

  private attachVehicleLightFixtures(
    kind: VehicleKind,
    tiltGroup: THREE.Group,
    headlights: THREE.Mesh[],
    taillights: THREE.Mesh[],
  ): void {
    // Mini-truck and city bus already include exact integrated bumper lamps
    if (kind === 'mini_truck' || kind === 'city_bus') return;

    const headGeo = this.tg(new THREE.BoxGeometry(0.14, 0.1, 0.05));
    const tailGeo = this.tg(new THREE.BoxGeometry(0.12, 0.08, 0.05));
    if (kind === 'auto') {
      const hl = new THREE.Mesh(headGeo, this.headlightIdleMat);
      hl.position.set(0, 0.66, 1.15);
      headlights.push(hl);
      tiltGroup.add(hl);
      for (const sx of [-0.46, 0.46]) {
        const tl = new THREE.Mesh(tailGeo, this.taillightIdleMat);
        tl.position.set(sx, 0.58, -1.04);
        taillights.push(tl);
        tiltGroup.add(tl);
      }
    } else if (kind === 'scooter') {
      const hl = new THREE.Mesh(headGeo, this.headlightIdleMat);
      hl.position.set(0, 0.88, 0.66);
      const tl = new THREE.Mesh(tailGeo, this.taillightIdleMat);
      tl.position.set(0, 0.64, -0.82);
      headlights.push(hl);
      taillights.push(tl);
      tiltGroup.add(hl, tl);
    } else {
      const hl = new THREE.Mesh(headGeo, this.headlightIdleMat);
      hl.position.set(0, 0.78, 0.56);
      const tl = new THREE.Mesh(tailGeo, this.taillightIdleMat);
      tl.position.set(0, 0.56, -0.78);
      headlights.push(hl);
      taillights.push(tl);
      tiltGroup.add(hl, tl);
    }
  }

  private createVehicleUnit(v: DrivableVehicleState, isLowPower = false): VehicleVisualUnit {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const shadowSize =
      v.kind === 'city_bus' ? 3.5 : v.kind === 'mini_truck' ? 2.1 : v.kind === 'auto' ? 1.15 : 0.75;
    const shadow = new THREE.Mesh(
      this.tg(new THREE.CircleGeometry(shadowSize, 16)),
      this.shadowMat,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    root.add(shadow);

    const wheels: THREE.Mesh[] = [];
    const headlights: THREE.Mesh[] = [];
    const taillights: THREE.Mesh[] = [];
    const fallbackBody = this.createFallbackBody(v.kind, v.bodyColorHex, headlights, taillights, wheels, !isLowPower);
    tiltGroup.add(fallbackBody);
    this.attachVehicleLightFixtures(v.kind, tiltGroup, headlights, taillights);

    const driverMount = new THREE.Group();
    const articulatedDriver = createArticulatedHuman({
      targetHeight: 1.66,
      shirtColor: v.kind === 'city_bus' ? 0x3b6182 : 0x3b7a68,
      accessory: v.kind === 'city_bus' || v.kind === 'mini_truck' ? 'cap' : 'none',
      seed: v.bodyColorHex,
    });
    const seatSpec = this.getDriverSeatSpec(v.kind);
    articulatedDriver.root.position.set(seatSpec.x, seatSpec.y, seatSpec.z);
    poseArticulatedDriver(articulatedDriver, v.kind, 0);
    driverMount.add(articulatedDriver.root);
    tiltGroup.add(driverMount);

    const proxyDims: [number, number, number] =
      v.kind === 'city_bus'
        ? [2.5, 2.75, 7.2]
        : v.kind === 'mini_truck'
          ? [1.85, 2.05, 3.85]
          : v.kind === 'auto'
            ? [1.45, 1.75, 2.55]
            : [0.85, 1.25, 1.95];
    const proxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(proxyDims[0], proxyDims[1], proxyDims[2])),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.y = proxyDims[1] * 0.5;
    proxy.userData.interactKey = `vehicle:${v.id}`;
    proxy.userData.vehicleId = v.id;
    tiltGroup.add(proxy);
    this.interactProxies.push(proxy);

    const ringInner =
      v.kind === 'city_bus' ? 3.55 : v.kind === 'mini_truck' ? 2.15 : v.kind === 'auto' ? 1.22 : 0.85;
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

    const isCustomVehicle = v.kind === 'city_bus';
    const unit: VehicleVisualUnit = {
      id: v.id,
      kind: v.kind,
      isTraffic: v.isTraffic,
      root,
      tiltGroup,
      fallbackBody,
      realVehicleLoaded: isCustomVehicle,
      wheels,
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

    if (!isCustomVehicle) {
      const modelKey: ModelKey =
        v.kind === 'auto'
          ? 'autorikshaw'
          : v.kind === 'cycle'
            ? 'cycle_bike'
            : v.kind === 'mini_truck'
              ? 'coimbatore_tea_truck'
              : 'scooter_vespa';
      const targetHeight =
        v.kind === 'auto'
          ? 1.74
          : v.kind === 'cycle'
            ? 1.08
            : v.kind === 'mini_truck'
              ? 2.25
              : 1.1;
      const allowGlb =
        !isLowPower ||
        (v.kind === 'auto'
          ? !this.lowPowerHeroAutoAssigned
          : v.kind === 'mini_truck'
            ? this.lowPowerMiniTruckCount < 2
            : this.lowPowerTwoWheelerCount < 2);

      if (allowGlb) {
        if (isLowPower) {
          if (v.kind === 'auto') this.lowPowerHeroAutoAssigned = true;
          else if (v.kind === 'mini_truck') this.lowPowerMiniTruckCount++;
          else this.lowPowerTwoWheelerCount++;
        }
        this.whenReady(modelKey, () => {
          const realVeh = this.assets.instantiateStaticModel(modelKey, {
            targetHeight,
            rotationY: VEHICLE_MODEL_FORWARD_YAW[modelKey],
            castShadow: !isLowPower,
            receiveShadow: true,
          });
          if (realVeh) {
            fallbackBody.visible = false;
            tiltGroup.add(realVeh);
            unit.realVehicleLoaded = true;
          }
        });
      }
    }

    return unit;
  }

  private getDriverSeatSpec(kind: VehicleKind): {
    height: number;
    x: number;
    y: number;
    realY?: number;
    z: number;
  } {
    if (kind === 'city_bus') return { height: 1.66, x: -0.68, y: 0.84, z: 2.38 };
    if (kind === 'mini_truck') return { height: 1.66, x: -0.4, y: 0.42, realY: 0.08, z: 1.12 };
    if (kind === 'auto') return { height: 1.64, x: 0, y: -0.27, z: 0.14 };
    if (kind === 'cycle') return { height: 1.64, x: 0, y: 0.08, z: -0.35 };
    return { height: 1.66, x: 0, y: -0.07, z: -0.26 };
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
    const vehicles = sys.getAllVehicles();
    const sorted = vehicles.slice().sort(
      (a, b) => Math.hypot(a.x - playerX, a.z - playerZ) - Math.hypot(b.x - playerX, b.z - playerZ),
    );
    const isNightOrDusk = sunElevationDeg < 10;
    const isPotato = qualityProfile.tier === 'potato';
    const maxTraffic = isPotato ? Math.min(2, qualityProfile.maxTrafficVehicles) : qualityProfile.maxTrafficVehicles;
    const maxParked = isPotato ? 1 : Number.POSITIVE_INFINITY;
    let visibleTrafficCount = 0;
    let visibleParkedCount = 0;

    for (const v of sorted) {
      let unit = this.units.get(v.id);
      if (!unit) {
        unit = this.createVehicleUnit(v, isPotato);
        this.units.set(v.id, unit);
      }

      const dist = Math.hypot(v.x - playerX, v.z - playerZ);
      const parkedCap = isPotato ? 14 : qualityProfile.propDrawDistance;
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

      unit.shadowMesh.visible = dist < 42 || v.occupiedByPlayer;
      unit.tiltGroup.rotation.z = v.leanAngle;

      const vib = Math.abs(v.speed) > 0.2 ? Math.sin(tSec * 28) * 0.006 : 0;
      unit.tiltGroup.position.y = vib;

      for (const w of unit.wheels) {
        w.rotation.x = v.wheelSpin;
      }

      const headActive = (v.occupiedByPlayer || v.isTraffic) && isNightOrDusk;
      const targetHeadMat = headActive ? this.headlightActiveMat : this.headlightIdleMat;
      for (const hl of unit.headlights) {
        if (hl.material !== targetHeadMat) hl.material = targetHeadMat;
      }
      const targetTailMat = v.brakeLightOn ? this.taillightBrakeMat : this.taillightIdleMat;
      for (const tl of unit.taillights) {
        if (tl.material !== targetTailMat) tl.material = targetTailMat;
      }

      const showDriver =
        (v.hasNpcDriver || (v.occupiedByPlayer && !isFirstPersonDriving)) &&
        (qualityProfile.tier !== 'potato' || dist <= 34 || v.occupiedByPlayer);
      unit.driverMount.visible = showDriver;
      unit.proxyMesh.visible = !v.occupiedByPlayer;
      unit.articulatedDriver.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      if (showDriver) {
        const seatSpec = this.getDriverSeatSpec(v.kind);
        if (qualityProfile.useMixamoCharacterGlbs && dist < 48 && !unit.driverChar && !unit.driverCharRequested) {
          unit.driverCharRequested = true;
          const charKey: CharacterModelKey = (v.occupiedByPlayer
            ? 'man_kurta'
            : v.npcDriverModel) as CharacterModelKey;
          this.whenReady(charKey, () => {
            const inst = this.assets.instantiateCharacter(charKey, seatSpec.height, qualityProfile.shadowsEnabled);
            if (inst) {
              inst.root.position.set(seatSpec.x, seatSpec.realY ?? seatSpec.y, seatSpec.z);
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

        if (useRealDriver && unit.driverChar) {
          if (v.kind === 'cycle') {
            poseSeatedDriverCharacter(unit.driverChar, 'cycle', { pedalPhase: v.pedalPhase, tSec });
          }
        } else {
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
