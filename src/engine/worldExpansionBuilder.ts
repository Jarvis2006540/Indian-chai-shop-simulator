import * as THREE from 'three';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import type { CityDistrictDefinition, WeatherState } from '../core/cityWorld';
import type {
  ConstructionSystem,
  EquipmentBlueprintId,
  ShopBrandingConfig,
} from '../core/construction';
import type { DeliveryRiderAgent } from '../core/onlineDelivery';
import { createArticulatedHuman, poseArticulatedDriver } from './articulatedHumanRig';
import {
  EMPLOYEE_CHARACTER_MODELS,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type ModelKey,
  type RealAssetLibrary,
  type SeatedVehicleKind,
} from './assetLoader';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ProceduralTextureSet } from './textures';

const _rainMatrix = new THREE.Matrix4();
const _rainPos = new THREE.Vector3();
const _rainQuat = new THREE.Quaternion();
const _rainScale = new THREE.Vector3(1, 1, 1);

export class WorldExpansionVisuals {
  private readonly root = new THREE.Group();
  private readonly placedGroup = new THREE.Group();
  private readonly riderGroup = new THREE.Group();
  private readonly cityGroup = new THREE.Group();

  private readonly placedMeshes = new Map<
    string,
    { group: THREE.Group; brokenBeacon: THREE.Mesh; proxyMesh: THREE.Mesh; lampMat?: THREE.MeshStandardMaterial }
  >();
  public readonly placedInteractProxies: THREE.Mesh[] = [];
  private readonly riderMeshes = new Map<string, THREE.Group>();
  private readonly seenPlacedScratch = new Set<string>();
  private readonly seenRidersScratch = new Set<string>();
  private readonly streetColliders: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  private readonly streetLampBulbs: THREE.MeshStandardMaterial[] = [];
  private readonly districtFacadeMats: THREE.MeshStandardMaterial[] = [];

  private readonly ghostGroup = new THREE.Group();
  private readonly ghostBox: THREE.Mesh;
  private readonly ghostMat: THREE.MeshBasicMaterial;
  private readonly ghostRing: THREE.Mesh;
  private readonly ghostRingMat: THREE.MeshBasicMaterial;

  private readonly signboardMat: THREE.MeshStandardMaterial;
  private signboardTex: THREE.CanvasTexture | null = null;
  private lastBrandingKey = '';

  private readonly competitorSignMat: THREE.MeshStandardMaterial;
  private competitorSignTex: THREE.CanvasTexture | null = null;
  private readonly busStopSignMat: THREE.MeshStandardMaterial;
  private busStopSignTex: THREE.CanvasTexture | null = null;
  private busStopRouteTex: THREE.CanvasTexture | null = null;
  private lastDistrictId = '';

  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainData: Float32Array; // x, y, z, speed per drop
  private readonly rainCount = 140;

  private readonly textures: ProceduralTextureSet;
  private readonly assets: RealAssetLibrary | null;
  private readonly isLowPower: boolean;
  private readonly assetListeners: (() => void)[] = [];
  private readonly duskWindowMats: THREE.MeshStandardMaterial[] = [];
  private readonly cloudSprites: { sprite: THREE.Sprite; speed: number }[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets?: RealAssetLibrary,
    isLowPower = false,
  ) {
    this.textures = textures;
    this.assets = assets ?? null;
    this.isLowPower = isLowPower;
    this.root.name = 'ChaiEmpireExpansionLayer';
    this.root.add(this.placedGroup, this.riderGroup, this.cityGroup);

    // 1. Construction Mode Placement Ghost
    this.ghostMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x35d49f,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.ghostBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1, 0.9, 1)), this.ghostMat);
    this.ghostBox.position.y = 0.45;
    this.ghostRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x5ef0bc,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    this.ghostRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.45, 0.56, 24)), this.ghostRingMat);
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.ghostRing.position.y = 0.03;
    this.ghostGroup.add(this.ghostBox, this.ghostRing);
    this.ghostGroup.visible = false;
    this.root.add(this.ghostGroup);

    // 2. Unified Dynamic Custom Shop Signboard mounted neatly on Chai Adda left front fascia (-6.6..-0.63, y=3.08, z=2.96)
    this.signboardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.18 }),
    );
    const signFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.4, 0.72, 0.12)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.55, metalness: 0.25 })),
    );
    signFrame.position.set(-3.6, 3.06, 2.98);
    const signFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.24, 0.58)), this.signboardMat);
    signFace.position.set(-3.6, 3.06, 3.05);
    signFace.userData.noMerge = true;
    this.root.add(signFrame, signFace);

    // 3. Compact KOVAI NAGAR Street Environment (additive outside z > 5.8)
    this.competitorSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 }),
    );
    this.busStopSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 }),
    );
    this.buildCompactKovaiNagarStreet();
    this.placedGroup.userData.noMerge = true;
    this.riderGroup.userData.noMerge = true;
    this.ghostGroup.userData.noMerge = true;
    const batchedStreet = mergeStaticMeshesWithVertexColors(this.cityGroup, this.disposableMats);
    this.disposableGeos.push(...batchedStreet.createdGeos);

    // 4. Pooled Monsoon Rain InstancedMesh (visible during rain/mist)
    const rainGeo = this.trackGeo(new THREE.BoxGeometry(0.015, 0.48, 0.015));
    const rainMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xcfe4f7, transparent: true, opacity: 0.45 }),
    );
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainData = new Float32Array(this.rainCount * 4);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainData[i * 4 + 0] = (Math.random() - 0.5) * 26;
      this.rainData[i * 4 + 1] = Math.random() * 8.5 + 0.5;
      this.rainData[i * 4 + 2] = 4.6 + Math.random() * 14;
      this.rainData[i * 4 + 3] = 7.5 + Math.random() * 3.5;
    }
    this.root.add(this.rainMesh);

    parent.add(this.root);
  }

  private whenModelReady(key: ModelKey, cb: () => void): void {
    if (!this.assets) return;
    if (this.assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = this.assets.onModelReady((loadedKey) => {
      if (loadedKey === key) {
        cb();
        unsub();
      }
    });
    this.assetListeners.push(unsub);
    this.assets.loadModel(key);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildCompactKovaiNagarStreet(): void {
    // Roads, sidewalks, crosswalks, streetlights & utility poles are rendered by OpenWorldCityVisuals.
    // Kovai Municipal Bus Stop Shelter & Bay beside parked Coimbatore Town Bus (-58.5, 14.75)
    const busGroup = new THREE.Group();
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d5849, roughness: 0.42, metalness: 0.55 }),
    );
    const creamTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf2e4cc, roughness: 0.65 }),
    );
    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb7afa3, roughness: 0.9 }),
    );
    const yellowPaintMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xefb422, roughness: 0.65 }),
    );
    const woodBenchMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75 }),
    );

    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.4, 0.1, 2.2)), concreteMat);
    plinth.position.set(0, 0.05, 0.15);
    plinth.receiveShadow = true;

    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.6, 0.14, 2.15)), steelMat);
    roof.position.set(0, 2.75, 0.12);
    roof.rotation.x = 0.06;
    const roofTrim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.68, 0.08, 2.22)), creamTrimMat);
    roofTrim.position.set(0, 2.84, 0.12);
    roofTrim.rotation.x = 0.06;

    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.0, 2.25, 0.12)), steelMat);
    backWall.position.set(0, 1.25, 0.95);
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 2.72, 8));
    for (const px of [-2.45, 0, 2.45]) {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(px, 1.38, 0.92);
      busGroup.add(pole);
    }
    for (const px of [-2.45, 2.45]) {
      const frontPole = new THREE.Mesh(poleGeo, steelMat);
      frontPole.position.set(px, 1.38, -0.78);
      busGroup.add(frontPole);
    }

    const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.1, 0.12, 0.52)), woodBenchMat);
    bench.position.set(0, 0.54, 0.58);
    for (const bx of [-1.6, 0, 1.6]) {
      const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.42)), steelMat);
      leg.position.set(bx, 0.27, 0.58);
      busGroup.add(leg);
    }

    // Timetable & Coimbatore Route Map board on inner back wall
    this.busStopRouteTex = this.paintCanvasBanner(
      'ROUTE 1C · 11 · 70 · S1',
      'GANDHIPURAM  ↔  RS PURAM  ↔  UKKADAM',
      '#102a24',
      '#e5b449',
      '#fff4d8',
      '#9ad6c6',
    );
    const routeBoard = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.4, 0.72)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: this.busStopRouteTex, roughness: 0.45 })),
    );
    routeBoard.position.set(0, 1.56, 0.88);
    routeBoard.rotation.y = Math.PI;
    routeBoard.userData.noMerge = true;

    const busSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.8, 0.58)), this.busStopSignMat);
    busSign.position.set(0, 2.86, -0.98);
    busSign.rotation.y = Math.PI;
    busSign.userData.noMerge = true;

    // Roadside yellow Bus Stop emblem post & bus-bay road curb stripe
    const signPost = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8)), steelMat);
    signPost.position.set(3.25, 1.3, -1.25);
    const roundel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16)), yellowPaintMat);
    roundel.rotation.x = Math.PI / 2;
    roundel.position.set(3.25, 2.45, -1.25);
    const bayStripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.6, 0.03, 0.22)), yellowPaintMat);
    bayStripe.position.set(-1.6, 0.015, -3.4);

    busGroup.add(plinth, roof, roofTrim, backWall, bench, routeBoard, busSign, signPost, roundel, bayStripe);
    busGroup.position.set(-56.5, 0.04, 16.85);
    this.cityGroup.add(busGroup);
    this.streetColliders.push(
      { minX: -59.2, maxX: -53.8, minZ: 16.3, maxZ: 18.0 },
      { minX: -53.45, maxX: -53.05, minZ: 15.4, maxZ: 15.8 },
    );

    // Distant Western Ghats / Nilgiri Foothill Horizon Ridge far outside city_map.glb (radius 520..620m)
    const buildMountainRing = (
      radius: number,
      baseHeight: number,
      amp: number,
      seed: number,
      colorHex: number,
      segments = 96,
    ) => {
      const geo = new THREE.CylinderGeometry(radius, radius, baseHeight, segments, 1, true);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > 0) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const theta = Math.atan2(z, x);
          const ridge =
            Math.sin(theta * 3 + seed) * 0.42 +
            Math.sin(theta * 7 - seed * 1.4) * 0.28 +
            Math.cos(theta * 13 + seed * 0.7) * 0.16 +
            Math.sin(theta * 21 + seed * 2.1) * 0.08;
          const normalized = (ridge + 0.94) / 1.88;
          pos.setY(i, baseHeight * 0.35 + normalized * amp);
        } else {
          pos.setY(i, -6.0);
        }
      }
      geo.computeVertexNormals();
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.98,
          metalness: 0.0,
          side: THREE.BackSide,
          fog: true,
        }),
      );
      const mesh = new THREE.Mesh(this.trackGeo(geo), mat);
      mesh.position.set(0, 0, 0);
      this.cityGroup.add(mesh);
    };
    buildMountainRing(740, 38, 58, 0.8, 0x5c736d, 128);
    buildMountainRing(860, 56, 84, 2.3, 0x738a94, 128);

    // Soft Sunlit Drifting Tropical Sky Clouds high above the city skyline
    const cloudMat = this.trackMat(
      new THREE.SpriteMaterial({
        color: 0xffffff,
        map: this.textures.cloudSprite,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    const cloudSeeds: [number, number, number, number, number][] = [
      [-60, 82, 80, 62, 0.65],
      [40, 92, 110, 74, 0.52],
      [160, 86, 60, 68, 0.72],
      [-40, 88, -140, 70, 0.58],
      [140, 95, -220, 82, 0.62],
      [280, 88, -120, 72, 0.54],
      [220, 90, 40, 66, 0.6],
    ];
    for (const [cx, cy, cz, scale, speed] of cloudSeeds) {
      const sprite = new THREE.Sprite(cloudMat);
      sprite.position.set(cx, cy, cz);
      sprite.scale.set(scale, scale * 0.46, 1);
      this.cityGroup.add(sprite);
      this.cloudSprites.push({ sprite, speed });
    }
  }

  private createAutoRickshawMesh(): THREE.Group {
    const g = new THREE.Group();
    const yellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xefb422, roughness: 0.36, metalness: 0.25 }),
    );
    const canvasBlackMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.82, metalness: 0.08 }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4dbe0, roughness: 0.24, metalness: 0.82 }),
    );
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263844, roughness: 0.14, metalness: 0.45 }),
    );
    const headMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff2c2, emissive: 0xffd17a, emissiveIntensity: 0.55 }),
    );
    const tailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc92c24, emissive: 0xaa1e18, emissiveIntensity: 0.35 }),
    );

    // Lower yellow body & tapered nose cowling
    const chassis = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.18, 0.58, 1.98)), yellowMat);
    chassis.position.set(0, 0.54, -0.05);
    const nose = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.68, 10)), yellowMat);
    nose.position.set(0, 0.62, 0.94);
    nose.scale.set(1.08, 1.0, 0.52);
    // Curved canvas canopy roof
    const canopyRoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.58, 0.6, 1.62, 10, 1, false, 0, Math.PI)), canvasBlackMat);
    canopyRoof.rotation.z = Math.PI / 2;
    canopyRoof.rotation.y = Math.PI / 2;
    canopyRoof.position.set(0, 1.24, -0.14);
    const canopyRear = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.16, 0.56, 0.92)), canvasBlackMat);
    canopyRear.position.set(0, 1.1, -0.52);
    // Windshield frame + tinted glass pane
    const windshieldFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.06, 0.54, 0.1)), yellowMat);
    windshieldFrame.position.set(0, 1.12, 0.72);
    windshieldFrame.rotation.x = -0.16;
    const windshieldGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.88, 0.38, 0.12)), glassMat);
    windshieldGlass.position.set(0, 1.14, 0.73);
    windshieldGlass.rotation.x = -0.16;
    // Front fender, chrome headlight bezel & rear tail lights
    const frontBumper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.02, 0.08, 0.12)), chromeMat);
    frontBumper.position.set(0, 0.36, 1.18);
    const headlightBezel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12)), chromeMat);
    headlightBezel.rotation.x = Math.PI / 2;
    headlightBezel.position.set(0, 0.68, 1.18);
    const headlight = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 12)), headMat);
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.68, 1.19);
    for (const tx of [-0.42, 0.42]) {
      const tail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.06)), tailMat);
      tail.position.set(tx, 0.54, -1.04);
      g.add(tail);
    }

    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12));
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10));
    hubGeo.rotateZ(Math.PI / 2);
    const wPositions: [number, number, number][] = [
      [0, 0.24, 0.88],
      [-0.58, 0.24, -0.68],
      [0.58, 0.24, -0.68],
    ];
    for (const [wx, wy, wz] of wPositions) {
      const w = new THREE.Mesh(wheelGeo, canvasBlackMat);
      w.position.set(wx, wy, wz);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.set(wx, wy, wz);
      g.add(w, hub);
    }

    g.add(chassis, nose, canopyRoof, canopyRear, windshieldFrame, windshieldGlass, frontBumper, headlightBezel, headlight);
    return g;
  }

  private mountSeatedDriver(
    vehicleGroup: THREE.Group,
    kind: SeatedVehicleKind,
    _charKey: CharacterModelKey,
    shirtHex: number,
  ): void {
    const driverMount = new THREE.Group();
    const fallback = this.createSeatedDriverFallback(kind, shirtHex);
    driverMount.add(fallback);
    vehicleGroup.add(driverMount);

    const seatSpec =
      kind === 'auto_rickshaw' || kind === 'cargo_auto'
        ? { height: 1.64, y: -0.27, z: kind === 'cargo_auto' ? 0.56 : 0.24 }
        : { height: 1.66, y: -0.07, z: -0.26 };

    const artDriver = createArticulatedHuman({
      targetHeight: seatSpec.height,
      shirtColor: shirtHex,
      accessory: 'cap',
      seed: shirtHex,
    });
    artDriver.root.position.set(0, seatSpec.y, seatSpec.z);
    poseArticulatedDriver(artDriver, kind, 0);
    fallback.visible = false;
    driverMount.add(artDriver.root);
  }

  private createSeatedDriverFallback(kind: SeatedVehicleKind, shirtHex: number): THREE.Group {
    const g = new THREE.Group();
    const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.75 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9b6440, roughness: 0.72 }));
    const pantMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 }));

    const seatPos =
      kind === 'auto_rickshaw' || kind === 'cargo_auto' ? [0.54, 0.2] : [0.8, -0.26];
    const [sy, sz] = seatPos;

    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2)), shirtMat);
    torso.position.set(0, sy + 0.28, sz);
    torso.rotation.x = 0.08;

    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), skinMat);
    head.position.set(0, sy + 0.62, sz + 0.03);

    const thighGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.34));
    for (const sx of [-0.12, 0.12]) {
      const thigh = new THREE.Mesh(thighGeo, pantMat);
      thigh.position.set(sx, sy - 0.04, sz + 0.18);
      thigh.rotation.x = kind === 'auto_rickshaw' || kind === 'cargo_auto' ? 0.05 : 0.42;
      g.add(thigh);
    }

    g.add(torso, head);
    return g;
  }

  private createScooterMesh(bodyHex: number, withDeliveryBox = false): THREE.Group {
    const g = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'scooterFallbackBody';
    g.add(bodyGroup);

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.32, metalness: 0.42 }),
    );
    const darkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.78, metalness: 0.15 }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.22, metalness: 0.85 }),
    );
    const lampMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff2c2, emissive: 0xffd17a, emissiveIntensity: 0.45 }),
    );

    const floorboard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.65)), darkMat);
    floorboard.position.set(0, 0.3, 0.12);
    const rearBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.44, 0.36, 0.78)), bodyMat);
    rearBody.position.set(0, 0.46, -0.26);
    const frontApron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.64, 0.18)), bodyMat);
    frontApron.position.set(0, 0.66, 0.48);
    frontApron.rotation.x = -0.18;
    const handlebar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8)), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.0, 0.42);
    const headlight = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10)), lampMat);
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.96, 0.54);
    const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.12, 0.62)), darkMat);
    seat.position.set(0, 0.68, -0.18);
    const exhaust = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.46, 8)), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.24, 0.32, -0.42);

    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12));
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8));
    hubGeo.rotateZ(Math.PI / 2);
    for (const wz of [0.54, -0.52]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(0, 0.2, wz);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.set(0, 0.2, wz);
      bodyGroup.add(w, hub);
    }
    bodyGroup.add(floorboard, rearBody, frontApron, handlebar, headlight, seat, exhaust);

    if (withDeliveryBox) {
      const boxMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe06024, roughness: 0.45, metalness: 0.12 }),
      );
      const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.44, 0.4, 0.44)), boxMat);
      box.position.set(0, 0.88, -0.64);
      g.add(box);
    }

    return g;
  }

  private createEquipmentMesh(
    bpId: EquipmentBlueprintId,
    accentHex: string,
    instanceId: string,
  ): {
    group: THREE.Group;
    brokenBeacon: THREE.Mesh;
    proxyMesh: THREE.Mesh;
    lampMat?: THREE.MeshStandardMaterial;
  } {
    const g = new THREE.Group();
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbec7ce, roughness: 0.3, metalness: 0.74 }),
    );
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.72, metalness: 0.06 }),
    );
    const graniteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.32, metalness: 0.18 }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.36, metalness: 0.44 }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.28, metalness: 0.78 }),
    );
    const darkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x201e1c, roughness: 0.65, metalness: 0.3 }),
    );
    let lampMat: THREE.MeshStandardMaterial | undefined;

    if (bpId === 'eq_seating_table') {
      const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.04, 0.08, 0.74)), woodMat);
      top.position.y = 0.76;
      const coaster = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.015, 0.22)), brassMat);
      coaster.position.y = 0.805;
      const legGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.74, 0.08));
      for (const [lx, lz] of [
        [-0.44, -0.28],
        [0.44, -0.28],
        [-0.44, 0.28],
        [0.44, 0.28],
      ]) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 0.37, lz);
        g.add(leg);
      }
      const benchGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.08, 0.26));
      const bLegGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.2));
      for (const bz of [-0.52, 0.52]) {
        const b = new THREE.Mesh(benchGeo, woodMat);
        b.position.set(0, 0.44, bz);
        for (const blx of [-0.36, 0.36]) {
          const bl = new THREE.Mesh(bLegGeo, darkMat);
          bl.position.set(blx, 0.21, bz);
          g.add(bl);
        }
        g.add(b);
      }
      g.add(top, coaster);
    } else if (bpId === 'eq_gas_stove') {
      const frame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.86, 0.78, 0.6)), steelMat);
      frame.position.y = 0.39;
      const backGuard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.86, 0.28, 0.05)), steelMat);
      backGuard.position.set(0, 0.9, -0.27);
      const grateGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 12));
      const flameMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x5cc9ff, emissive: 0x2299ff, emissiveIntensity: 0.9 }),
      );
      const flameGeo = this.trackGeo(new THREE.TorusGeometry(0.08, 0.014, 6, 14));
      flameGeo.rotateX(Math.PI / 2);
      const knobGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8));
      knobGeo.rotateX(Math.PI / 2);
      for (const bx of [-0.21, 0.21]) {
        const grate = new THREE.Mesh(grateGeo, darkMat);
        grate.position.set(bx, 0.805, 0.02);
        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.set(bx, 0.81, 0.02);
        const knob = new THREE.Mesh(knobGeo, brassMat);
        knob.position.set(bx, 0.68, 0.31);
        g.add(grate, flame, knob);
      }
      g.add(frame, backGuard);
    } else if (bpId === 'eq_tea_boiler') {
      const stand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.72, 0.62)), steelMat);
      stand.position.y = 0.36;
      const drum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.62, 16)), brassMat);
      drum.position.y = 1.03;
      const dome = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.22, 14, 10)), brassMat);
      dome.scale.set(1, 0.6, 1);
      dome.position.y = 1.34;
      const tap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8)), darkMat);
      tap.rotation.x = Math.PI / 2;
      tap.position.set(0, 0.86, 0.27);
      const dial = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12)), steelMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0.14, 1.15, 0.24);
      g.add(stand, drum, dome, tap, dial);
      this.whenModelReady('tea_boiler', () => {
        const realBoiler = this.assets!.instantiateStaticModel('tea_boiler', { targetHeight: 0.9 });
        if (realBoiler) {
          drum.visible = false;
          dome.visible = false;
          tap.visible = false;
          dial.visible = false;
          realBoiler.position.y = 0.72;
          g.add(realBoiler);
        }
      });
    } else if (bpId === 'eq_milk_boiler') {
      const stand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 0.7, 0.6)), graniteMat);
      stand.position.y = 0.35;
      const outerDrum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 16)), steelMat);
      outerDrum.position.y = 0.98;
      const copperBand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.245, 0.245, 0.1, 16)), brassMat);
      copperBand.position.y = 1.08;
      const milkPool = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.22 })),
      );
      milkPool.position.y = 1.25;
      const valve = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.15, 8)), brassMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.set(0, 0.85, 0.26);
      g.add(stand, outerDrum, copperBand, milkPool, valve);
    } else if (bpId === 'eq_refrigerator') {
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.86, 1.74, 0.7)), steelMat);
      body.position.y = 0.87;
      const glass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.7, 1.24, 0.04)),
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xa7e3f5,
            emissive: 0x5fb8d9,
            emissiveIntensity: 0.22,
            roughness: 0.15,
            metalness: 0.2,
          }),
        ),
      );
      glass.position.set(0, 0.98, 0.36);
      const header = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.78, 0.18, 0.05)), accentMat);
      header.position.set(0, 1.66, 0.36);
      const handle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.42, 0.06)), darkMat);
      handle.position.set(0.32, 0.98, 0.4);
      g.add(body, glass, header, handle);
      this.whenModelReady('fridge', () => {
        const realFridge = this.assets!.instantiateStaticModel('fridge', { targetHeight: 1.85 });
        if (realFridge) {
          body.visible = false;
          glass.visible = false;
          header.visible = false;
          handle.visible = false;
          g.add(realFridge);
        }
      });
    } else if (bpId === 'eq_dishwasher') {
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.8, 0.92, 0.66)), steelMat);
      body.position.y = 0.46;
      const door = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.56, 0.05)), graniteMat);
      door.position.set(0, 0.52, 0.33);
      const glassWin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.48, 0.26, 0.06)), accentMat);
      glassWin.position.set(0, 0.58, 0.34);
      const ledBar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.04)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0x4df2ba })),
      );
      ledBar.position.set(0, 0.86, 0.34);
      const rackTray = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.64, 0.06, 0.56)), darkMat);
      rackTray.position.y = 0.95;
      g.add(body, door, glassWin, ledBar, rackTray);
    } else if (bpId === 'eq_water_filter') {
      const tower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.48, 1.32, 0.4)), steelMat);
      tower.position.y = 0.66;
      const tankMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b8ec2, roughness: 0.24, metalness: 0.3 }));
      for (const cx of [-0.11, 0.11]) {
        const cyl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.66, 12)), tankMat);
        cyl.position.set(cx, 0.96, 0.18);
        g.add(cyl);
      }
      const uvStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.3, 0.04, 0.05)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0x45c8ff })),
      );
      uvStrip.position.set(0, 1.26, 0.21);
      const spigot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8)), steelMat);
      spigot.rotation.x = Math.PI / 2;
      spigot.position.set(0, 0.55, 0.25);
      g.add(tower, uvStrip, spigot);
    } else if (bpId === 'eq_storage_rack') {
      const postGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 1.62, 0.05));
      for (const [px, pz] of [
        [-0.48, -0.22],
        [0.48, -0.22],
        [-0.48, 0.22],
        [0.48, 0.22],
      ]) {
        const post = new THREE.Mesh(postGeo, darkMat);
        post.position.set(px, 0.81, pz);
        g.add(post);
      }
      const shelfGeo = this.trackGeo(new THREE.BoxGeometry(1.0, 0.04, 0.48));
      const sackGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.2, 0.34));
      for (let sy = 0; sy < 4; sy++) {
        const y = 0.2 + sy * 0.42;
        const shelf = new THREE.Mesh(shelfGeo, woodMat);
        shelf.position.y = y;
        g.add(shelf);
        if (sy < 3) {
          const sack = new THREE.Mesh(sackGeo, sy % 2 === 0 ? accentMat : brassMat);
          sack.position.set(-0.22 + sy * 0.2, y + 0.12, 0);
          g.add(sack);
        }
      }
    } else if (bpId === 'eq_prep_counter') {
      const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.12, 0.82, 0.62)), steelMat);
      base.position.y = 0.41;
      const slab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.18, 0.06, 0.68)), graniteMat);
      slab.position.y = 0.85;
      const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.32)), woodMat);
      board.position.set(-0.22, 0.9, 0.02);
      const bowl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.1, 12)), brassMat);
      bowl.position.set(0.28, 0.93, -0.02);
      g.add(base, slab, board, bowl);
    } else if (bpId === 'eq_cash_register') {
      const pedestal = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.86, 0.48)), woodMat);
      pedestal.position.y = 0.43;
      const drawer = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.38)), darkMat);
      drawer.position.set(0, 0.92, 0);
      const screen = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.03)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x164a3e, emissive: 0x35d49f, emissiveIntensity: 0.45 })),
      );
      screen.position.set(-0.06, 1.12, -0.04);
      screen.rotation.x = -0.35;
      const qrStand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.18, 0.02)), brassMat);
      qrStand.position.set(0.18, 1.06, 0.12);
      g.add(pedestal, drawer, screen, qrStand);
    } else if (bpId === 'eq_brass_lamp') {
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14)), brassMat);
      base.position.y = 0.04;
      const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.038, 0.048, 1.48, 10)), brassMat);
      stem.position.y = 0.78;
      const shade = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.24, 0.2, 14, 1, true)), brassMat);
      shade.position.y = 1.56;
      lampMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: 0.72 }),
      );
      const glow = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.12, 12, 12)), lampMat);
      glow.position.y = 1.48;
      g.add(base, stem, shade, glow);
    } else {
      // eq_wall_decor — Chettinad hammered brass urli & palm planter
      const pot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.26, 0.17, 0.36, 14)), brassMat);
      pot.position.y = 0.18;
      const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.26, 0.025, 8, 16)), brassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.36;
      const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2e7d53, roughness: 0.72 }));
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 0.62, 6)), foliageMat);
        const angle = (f / 5) * Math.PI * 2;
        frond.position.set(Math.cos(angle) * 0.1, 0.62, Math.sin(angle) * 0.1);
        frond.rotation.z = -Math.cos(angle) * 0.35;
        frond.rotation.x = Math.sin(angle) * 0.35;
        g.add(frond);
      }
      g.add(pot, rim);
    }

    const brokenBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.14)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe64937 })),
    );
    brokenBeacon.position.set(0, 1.88, 0);
    brokenBeacon.visible = false;
    g.add(brokenBeacon);

    const proxyMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.95, 1.45, 0.85)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxyMesh.position.set(0, 0.75, 0);
    proxyMesh.userData.interactKey = `placedeq:${instanceId}`;
    proxyMesh.userData.placedEqId = instanceId;
    g.add(proxyMesh);

    return { group: g, brokenBeacon, proxyMesh, lampMat };
  }

  private paintCanvasBanner(
    title: string,
    subtitle: string,
    bg: string,
    border: string,
    titleColor: string,
    subColor: string,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 112);
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 502, 102);

      ctx.fillStyle = titleColor;
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title.toUpperCase().slice(0, 26), 256, 44);

      ctx.fillStyle = subColor;
      ctx.font = '600 18px sans-serif';
      ctx.fillText(subtitle.slice(0, 44), 256, 82);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  public syncBranding(branding: ShopBrandingConfig, tierIndex = 0): void {
    const key = `${branding.shopName}|${branding.tagline}|${branding.signboardTheme}|${tierIndex}`;
    if (key === this.lastBrandingKey) return;
    this.lastBrandingKey = key;

    const palettes: Record<
      ShopBrandingConfig['signboardTheme'],
      [string, string, string, string]
    > = {
      kovai_brass: ['#1e140d', '#d9a441', '#f8ecd4', '#d4b483'],
      emerald_heritage: ['#112b26', '#69c9b4', '#e8fbf6', '#9cd8cb'],
      terracotta_modern: ['#3b1b12', '#e88b55', '#fff0e6', '#e6b89c'],
      royal_gold: ['#231707', '#f5cb5c', '#fff6d6', '#e6c575'],
    };
    const [bg, border, tc, sc] = palettes[branding.signboardTheme] ?? palettes.kovai_brass;
    this.signboardTex?.dispose();
    const tierSuffix = tierIndex > 0 ? ` · T${tierIndex + 1}` : '';
    this.signboardTex = this.paintCanvasBanner(
      `${branding.shopName}${tierSuffix}`,
      branding.tagline,
      bg,
      border,
      tc,
      sc,
    );
    this.signboardMat.map = this.signboardTex;
    this.signboardMat.needsUpdate = true;
  }

  public syncDistrict(district: CityDistrictDefinition): void {
    if (district.id === this.lastDistrictId) return;
    this.lastDistrictId = district.id;

    // Tint distant Kovai Nagar street facades to match active district palette
    for (const mat of this.districtFacadeMats) {
      mat.color.set(district.facadeColorHex);
    }

    this.competitorSignTex?.dispose();
    this.competitorSignTex = this.paintCanvasBanner(
      district.competitor.name,
      `${district.competitor.specialty} · ${district.competitor.starRating}★`,
      '#241a15',
      '#c87f42',
      '#f8e4c4',
      '#c8a782',
    );
    this.competitorSignMat.map = this.competitorSignTex;
    this.competitorSignMat.needsUpdate = true;

    this.busStopSignTex?.dispose();
    this.busStopSignTex = this.paintCanvasBanner(
      district.busStopName,
      `KOVAI NAGAR · ${district.name}`,
      '#15352f',
      '#7bc4b2',
      '#eefaf7',
      '#a8dbd0',
    );
    this.busStopSignMat.map = this.busStopSignTex;
    this.busStopSignMat.needsUpdate = true;
  }

  public getStreetColliders(): readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] {
    return this.streetColliders;
  }

  public syncPlacedEquipment(construction: ConstructionSystem, tSec: number): void {
    const placed = construction.getPlacedEquipment();
    const seen = this.seenPlacedScratch;
    seen.clear();
    let proxiesDirty = false;

    for (const inst of placed) {
      seen.add(inst.instanceId);
      let entry = this.placedMeshes.get(inst.instanceId);
      if (!entry) {
        const bp = construction.getBlueprint(inst.blueprintId);
        entry = this.createEquipmentMesh(inst.blueprintId, bp.accentColor, inst.instanceId);
        this.placedMeshes.set(inst.instanceId, entry);
        this.placedGroup.add(entry.group);
        proxiesDirty = true;
      }
      const groundY = Math.max(0, sampleCityGroundElevation(inst.x, inst.z));
      entry.group.position.set(inst.x, groundY, inst.z);
      entry.group.rotation.y = (inst.rotationDeg * Math.PI) / 180;
      const scaleBoost = 1 + (inst.level - 1) * 0.045;
      entry.group.scale.setScalar(scaleBoost);
      if (entry.lampMat) {
        const lighting = construction.getBranding().lightingPreset;
        entry.lampMat.emissive.setHex(
          lighting === 'festival_glow'
            ? 0xffcf54
            : lighting === 'cafe_amber'
              ? 0xffa642
              : lighting === 'daylight_crisp'
                ? 0xfff4dd
                : 0xffb347,
        );
      }
      entry.brokenBeacon.visible = inst.isBroken;
      if (inst.isBroken) {
        entry.brokenBeacon.rotation.y = tSec * 3.2;
        entry.brokenBeacon.position.y = 1.88 + Math.sin(tSec * 5) * 0.08;
      }
    }

    for (const [id, entry] of this.placedMeshes.entries()) {
      if (!seen.has(id)) {
        this.placedGroup.remove(entry.group);
        this.placedMeshes.delete(id);
        proxiesDirty = true;
      }
    }

    if (proxiesDirty) {
      this.placedInteractProxies.length = 0;
      for (const entry of this.placedMeshes.values()) {
        this.placedInteractProxies.push(entry.proxyMesh);
      }
    }
  }

  public updateBuildGhost(
    visible: boolean,
    x: number,
    z: number,
    w: number,
    d: number,
    rotationDeg: number,
    valid: boolean,
    y = 0,
  ): void {
    this.ghostGroup.visible = visible;
    if (!visible) return;
    this.ghostGroup.position.set(x, y, z);
    this.ghostGroup.rotation.y = (rotationDeg * Math.PI) / 180;
    this.ghostBox.scale.set(w, 1, d);
    this.ghostMat.color.setHex(valid ? 0x35d49f : 0xe64838);
    this.ghostRingMat.color.setHex(valid ? 0x5ef0bc : 0xff7566);
  }

  public syncRiders(riders: readonly DeliveryRiderAgent[]): void {
    const seen = this.seenRidersScratch;
    seen.clear();
    for (const r of riders) {
      seen.add(r.id);
      let mesh = this.riderMeshes.get(r.id);
      if (!mesh) {
        mesh = this.createScooterMesh(0xd96626, true);
        this.riderMeshes.set(r.id, mesh);
        this.riderGroup.add(mesh);
        this.whenModelReady('tvs_xl100', () => {
          const realScooter = this.assets!.instantiateStaticModel('tvs_xl100', {
            targetHeight: 1.15,
            rotationY: VEHICLE_MODEL_FORWARD_YAW.tvs_xl100,
          });
          if (realScooter) {
            const fallbackBody = mesh!.getObjectByName('scooterFallbackBody');
            if (fallbackBody) fallbackBody.visible = false;
            mesh!.add(realScooter);
          }
        });
        this.mountSeatedDriver(
          mesh,
          'tvs_xl100',
          EMPLOYEE_CHARACTER_MODELS.DeliveryRider,
          0x1e4c44,
        );
      }
      mesh.position.set(r.worldX, 0, r.worldZ);
      mesh.rotation.y = r.facingYaw;
    }
    for (const [id, mesh] of this.riderMeshes.entries()) {
      if (!seen.has(id)) {
        this.riderGroup.remove(mesh);
        this.riderMeshes.delete(id);
      }
    }
  }

  public updateAmbient(dt: number, sunElevation: number, weather: WeatherState): void {
    // Emissive street lamps & opposite warm shop windows glow softly at dusk/night
    const lampGlow = sunElevation < 0.35 ? 1.25 : 0.04;
    for (const mat of this.streetLampBulbs) {
      mat.emissiveIntensity = lampGlow;
    }
    const winGlow = sunElevation < 0.38 ? 0.65 : 0.02;
    for (const mat of this.duskWindowMats) {
      mat.emissiveIntensity = winGlow;
    }

    // Drift tropical clouds slowly across the Coimbatore sky
    for (const c of this.cloudSprites) {
      c.sprite.position.x += c.speed * dt;
      if (c.sprite.position.x > 340) c.sprite.position.x = -140;
    }

    // Wet reflective sheen & monsoon rain handled by OpenWorldCityVisuals + rain instanced mesh
    const raining = weather.rainIntensity > 0.2;

    // Monsoon rain instanced streaks
    this.rainMesh.visible = raining;
    if (raining) {
      for (let i = 0; i < this.rainCount; i++) {
        let y = this.rainData[i * 4 + 1] - this.rainData[i * 4 + 3] * dt;
        if (y < 0.1) y = 8.5 + Math.random() * 2;
        this.rainData[i * 4 + 1] = y;
        _rainPos.set(this.rainData[i * 4 + 0], y, this.rainData[i * 4 + 2]);
        _rainMatrix.compose(_rainPos, _rainQuat, _rainScale);
        this.rainMesh.setMatrixAt(i, _rainMatrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const unsub of this.assetListeners) unsub();
    this.signboardTex?.dispose();
    this.competitorSignTex?.dispose();
    this.busStopSignTex?.dispose();
    this.busStopRouteTex?.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
