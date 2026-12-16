import * as THREE from 'three';
import type { CityDistrictDefinition, WeatherState } from '../core/cityWorld';
import type {
  ConstructionSystem,
  EquipmentBlueprintId,
  ShopBrandingConfig,
} from '../core/construction';
import type { DeliveryRiderAgent } from '../core/onlineDelivery';
import {
  EMPLOYEE_CHARACTER_MODELS,
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type ModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
  type SeatedVehicleKind,
} from './assetLoader';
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

  private readonly placedMeshes = new Map<string, { group: THREE.Group; brokenBeacon: THREE.Mesh }>();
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
  private lastDistrictId = '';

  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainData: Float32Array; // x, y, z, speed per drop
  private readonly rainCount = 140;

  private readonly textures: ProceduralTextureSet;
  private readonly assets: RealAssetLibrary | null;
  private readonly assetListeners: (() => void)[] = [];
  private roadMat!: THREE.MeshStandardMaterial;
  private readonly duskWindowMats: THREE.MeshStandardMaterial[] = [];
  private readonly cloudSprites: { sprite: THREE.Sprite; speed: number }[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, assets?: RealAssetLibrary) {
    this.textures = textures;
    this.assets = assets ?? null;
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

    // 2. Unified Dynamic Custom Shop Signboard mounted proudly on the front veranda fascia
    this.signboardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.18 }),
    );
    const signFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.5, 0.86, 0.14)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.55, metalness: 0.25 })),
    );
    signFrame.position.set(0, 3.46, 6.18);
    const signFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.32, 0.72)), this.signboardMat);
    signFace.position.set(0, 3.46, 6.26);
    this.root.add(signFrame, signFace);

    // 3. Compact KOVAI NAGAR Street Environment (additive outside z > 5.8)
    this.competitorSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 }),
    );
    this.busStopSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 }),
    );
    this.buildCompactKovaiNagarStreet();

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
    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.asphaltColor,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.028,
        roughness: 0.88,
        metalness: 0.05,
      }),
    );
    const curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.paverColor,
        bumpMap: this.textures.paverBump,
        bumpScale: 0.02,
        roughness: 0.84,
        metalness: 0.03,
      }),
    );
    const stripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xebd085, roughness: 0.78, metalness: 0.02 }),
    );
    const zebraMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.82, metalness: 0.02 }),
    );

    // Unified Photorealistic Asphalt Roadway + Far Paved Sidewalk (connecting directly into city_map.glb avenue & bridge)
    const road = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(88, 0.08, 6.5)), this.roadMat);
    road.position.set(0, -0.055, 9.9);
    road.receiveShadow = true;
    this.cityGroup.add(road);

    const farSidewalk = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(58, 0.18, 3.2)), curbMat);
    farSidewalk.position.set(0, -0.05, 14.75);
    farSidewalk.receiveShadow = true;
    this.cityGroup.add(farSidewalk);

    // Road dashed centerline & subtle crosswalk near bus stop
    const dashGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 0.015, 0.14));
    for (let x = -38; x <= 38; x += 3.2) {
      const dash = new THREE.Mesh(dashGeo, stripeMat);
      dash.position.set(x, -0.008, 9.9);
      this.cityGroup.add(dash);
    }
    const zebraGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.014, 1.35));
    for (let zx = -5.6; zx <= -3.6; zx += 0.65) {
      for (const zz of [8.2, 11.6]) {
        const bar = new THREE.Mesh(zebraGeo, zebraMat);
        bar.position.set(zx, -0.008, zz);
        this.cityGroup.add(bar);
      }
    }

    // Distant flanking Stone Atelier commercial landmarks framing the avenue (real 3D building)
    this.whenModelReady('stone_atelier', () => {
      for (const [sx, sz, ry] of [
        [-27.5, 20.5, Math.PI],
        [25.5, 20.5, Math.PI],
      ] as [number, number, number][]) {
        const atelier = this.assets!.instantiateStaticModel('stone_atelier', {
          targetHeight: 8.8,
          rotationY: ry,
          castShadow: true,
          receiveShadow: true,
        });
        if (atelier) {
          atelier.position.set(sx, -0.04, sz);
          this.cityGroup.add(atelier);
        }
      }
    });

    // Kovai Municipal Bus Stop Shelter (x = -19.5, z = 14.1 — clear of across-the-street real open shops!)
    const busGroup = new THREE.Group();
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x265249, roughness: 0.45, metalness: 0.55 }),
    );
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.12, 1.45)), steelMat);
    roof.position.set(0, 2.48, 0);
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8));
    for (const px of [-1.7, 1.7]) {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(px, 1.22, 0.52);
      busGroup.add(pole);
    }
    const bench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.48)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75 })),
    );
    bench.position.set(0, 0.52, 0.25);
    const busSign = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.2, 0.48)), this.busStopSignMat);
    busSign.position.set(0, 2.55, -0.74);
    busSign.rotation.y = Math.PI;
    busGroup.add(roof, bench, busSign);
    busGroup.position.set(-19.5, 0.04, 14.1);
    this.cityGroup.add(busGroup);
    this.streetColliders.push({ minX: -21.35, maxX: -17.65, minZ: 14.1, maxZ: 14.75 });

    // Emissive Streetlights along Kovai Nagar road (0 extra PointLights — low-end PC friendly!)
    const poleDarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x33383e, roughness: 0.55, metalness: 0.6 }),
    );
    const lampXs = [-24, -14, -3.5, 8.5, 19.5];
    for (const lx of lampXs) {
      const lamp = new THREE.Group();
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8)), poleDarkMat);
      post.position.y = 2.3;
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 1.1)), poleDarkMat);
      arm.position.set(0, 4.55, -0.5);
      const bulbMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfff0c4,
          emissive: 0xffb84d,
          emissiveIntensity: 0.15,
          roughness: 0.25,
        }),
      );
      this.streetLampBulbs.push(bulbMat);
      const housing = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.42)), bulbMat);
      housing.position.set(0, 4.48, -0.95);
      lamp.add(post, arm, housing);
      lamp.position.set(lx, 0, 13.35);
      this.cityGroup.add(lamp);
      this.streetColliders.push({ minX: lx - 0.16, maxX: lx + 0.16, minZ: 13.19, maxZ: 13.51 });
    }

    // Authentic Coimbatore overhead utility power cables draped in soft catenary curves between streetlight poles
    const cableMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x1b1e22 }));
    for (let i = 0; i < lampXs.length - 1; i++) {
      const x1 = lampXs[i];
      const x2 = lampXs[i + 1];
      for (const yOff of [4.38, 4.12]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x1, yOff, 13.32),
          new THREE.Vector3((x1 + x2) / 2, yOff - 0.42, 13.32),
          new THREE.Vector3(x2, yOff, 13.32),
        );
        const wire = new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(curve, 12, 0.014, 4, false)), cableMat);
        this.cityGroup.add(wire);
      }
    }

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
      mesh.position.set(100, 0, -100);
      this.cityGroup.add(mesh);
    };
    buildMountainRing(540, 28, 42, 0.8, 0x5c736d);
    buildMountainRing(620, 42, 65, 2.3, 0x738a94);

    // Soft Sunlit Drifting Tropical Sky Clouds high above the city skyline
    const cloudMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.textures.cloudSprite,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        fog: true,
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
    charKey: CharacterModelKey,
    shirtHex: number,
    onReady?: (inst: RealCharacterInstance) => void,
  ): void {
    const driverMount = new THREE.Group();
    const fallback = this.createSeatedDriverFallback(kind, shirtHex);
    driverMount.add(fallback);
    vehicleGroup.add(driverMount);

    const seatSpec =
      kind === 'auto'
        ? { height: 1.64, y: -0.27, z: 0.14 }
        : kind === 'cycle'
          ? { height: 1.64, y: 0.08, z: -0.35 }
          : { height: 1.66, y: -0.07, z: -0.26 };

    this.whenModelReady(charKey, () => {
      const driverChar = this.assets!.instantiateCharacter(charKey, seatSpec.height, false);
      if (driverChar) {
        driverChar.root.position.set(0, seatSpec.y, seatSpec.z);
        poseSeatedDriverCharacter(driverChar, kind);
        fallback.visible = false;
        driverMount.add(driverChar.root);
        onReady?.(driverChar);
      }
    });
  }

  private createSeatedDriverFallback(kind: SeatedVehicleKind, shirtHex: number): THREE.Group {
    const g = new THREE.Group();
    const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.75 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9b6440, roughness: 0.72 }));
    const pantMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 }));

    const seatPos =
      kind === 'auto' ? [0.54, 0.2] : kind === 'cycle' ? [0.94, -0.35] : [0.8, -0.26];
    const [sy, sz] = seatPos;

    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2)), shirtMat);
    torso.position.set(0, sy + 0.28, sz);
    torso.rotation.x = kind === 'cycle' ? 0.24 : 0.08;

    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), skinMat);
    head.position.set(0, sy + 0.62, sz + (kind === 'cycle' ? 0.08 : 0.03));

    const thighGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.34));
    for (const sx of [-0.12, 0.12]) {
      const thigh = new THREE.Mesh(thighGeo, pantMat);
      thigh.position.set(sx, sy - 0.04, sz + 0.18);
      thigh.rotation.x = kind === 'auto' ? 0.05 : 0.42;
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

  private createEquipmentMesh(bpId: EquipmentBlueprintId, accentHex: string): {
    group: THREE.Group;
    brokenBeacon: THREE.Mesh;
  } {
    const g = new THREE.Group();
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb9c2c9, roughness: 0.32, metalness: 0.72 }),
    );
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.72, metalness: 0.05 }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38, metalness: 0.42 }),
    );
    const darkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262321, roughness: 0.65, metalness: 0.3 }),
    );

    if (bpId === 'eq_seating_table') {
      const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.0, 0.08, 0.72)), woodMat);
      top.position.y = 0.76;
      const legGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.74, 0.08));
      for (const [lx, lz] of [
        [-0.42, -0.28],
        [0.42, -0.28],
        [-0.42, 0.28],
        [0.42, 0.28],
      ]) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 0.37, lz);
        g.add(leg);
      }
      const benchGeo = this.trackGeo(new THREE.BoxGeometry(0.86, 0.08, 0.24));
      for (const bz of [-0.52, 0.52]) {
        const b = new THREE.Mesh(benchGeo, woodMat);
        b.position.set(0, 0.44, bz);
        g.add(b);
      }
      g.add(top);
      this.whenModelReady('pluta_table', () => {
        const realTable = this.assets!.instantiateStaticModel('pluta_table', { targetHeight: 0.76 });
        if (realTable) {
          for (const child of [...g.children]) child.visible = false;
          g.add(realTable);
        }
      });
    } else if (bpId === 'eq_tea_boiler' || bpId === 'eq_milk_boiler') {
      const stand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.72, 0.62)), steelMat);
      stand.position.y = 0.36;
      const drum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.62, 16)), accentMat);
      drum.position.y = 1.03;
      const dome = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.22, 14, 10)), accentMat);
      dome.scale.set(1, 0.6, 1);
      dome.position.y = 1.34;
      const tap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8)), darkMat);
      tap.rotation.x = Math.PI / 2;
      tap.position.set(0, 0.86, 0.27);
      g.add(stand, drum, dome, tap);
      this.whenModelReady('tea_boiler', () => {
        const realBoiler = this.assets!.instantiateStaticModel('tea_boiler', { targetHeight: 0.9 });
        if (realBoiler) {
          drum.visible = false;
          dome.visible = false;
          tap.visible = false;
          realBoiler.position.y = 0.72;
          g.add(realBoiler);
        }
      });
    } else if (bpId === 'eq_refrigerator') {
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.84, 1.72, 0.68)), steelMat);
      body.position.y = 0.86;
      const glass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.7, 1.25, 0.04)), accentMat);
      glass.position.set(0, 0.96, 0.35);
      const handle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.42, 0.06)), darkMat);
      handle.position.set(0.32, 0.96, 0.39);
      g.add(body, glass, handle);
      this.whenModelReady('fridge', () => {
        const realFridge = this.assets!.instantiateStaticModel('fridge', { targetHeight: 1.85 });
        if (realFridge) {
          body.visible = false;
          glass.visible = false;
          handle.visible = false;
          g.add(realFridge);
        }
      });
    } else if (bpId === 'eq_brass_lamp') {
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14)), accentMat);
      base.position.y = 0.04;
      const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 10)), accentMat);
      stem.position.y = 0.78;
      const glow = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.16, 12, 12)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: 0.9 })),
      );
      glow.position.y = 1.56;
      g.add(base, stem, glow);
    } else if (bpId === 'eq_wall_decor') {
      const pot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 14)), accentMat);
      pot.position.y = 0.19;
      const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2e7d53, roughness: 0.75 }));
      const fronds = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.32, 0.72, 8)), foliageMat);
      fronds.position.y = 0.68;
      g.add(pot, fronds);
    } else {
      // Gas stove, dishwasher, water filter, storage rack, prep counter, cash register
      const h = bpId === 'eq_storage_rack' ? 1.55 : bpId === 'eq_water_filter' ? 1.25 : 0.88;
      const w = bpId === 'eq_prep_counter' ? 1.15 : bpId === 'eq_storage_rack' ? 1.05 : 0.78;
      const d = bpId === 'eq_storage_rack' ? 0.5 : 0.62;
      const cabinet = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, d)), steelMat);
      cabinet.position.y = h / 2;
      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04)), accentMat);
      trim.position.y = h + 0.04;
      const panel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.76, 0.22, 0.05)), darkMat);
      panel.position.set(0, h * 0.72, d / 2 + 0.02);
      g.add(cabinet, trim, panel);
    }

    const brokenBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.14)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe64937 })),
    );
    brokenBeacon.position.set(0, 1.85, 0);
    brokenBeacon.visible = false;
    g.add(brokenBeacon);

    return { group: g, brokenBeacon };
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

  public syncBranding(branding: ShopBrandingConfig): void {
    const key = `${branding.shopName}|${branding.tagline}|${branding.signboardTheme}`;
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
    this.signboardTex = this.paintCanvasBanner(branding.shopName, branding.tagline, bg, border, tc, sc);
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

    for (const inst of placed) {
      seen.add(inst.instanceId);
      let entry = this.placedMeshes.get(inst.instanceId);
      if (!entry) {
        const bp = construction.getBlueprint(inst.blueprintId);
        entry = this.createEquipmentMesh(inst.blueprintId, bp.accentColor);
        this.placedMeshes.set(inst.instanceId, entry);
        this.placedGroup.add(entry.group);
      }
      entry.group.position.set(inst.x, 0, inst.z);
      entry.group.rotation.y = (inst.rotationDeg * Math.PI) / 180;
      entry.brokenBeacon.visible = inst.isBroken;
      if (inst.isBroken) {
        entry.brokenBeacon.rotation.y = tSec * 3.2;
        entry.brokenBeacon.position.y = 1.85 + Math.sin(tSec * 5) * 0.08;
      }
    }

    for (const [id, entry] of this.placedMeshes.entries()) {
      if (!seen.has(id)) {
        this.placedGroup.remove(entry.group);
        this.placedMeshes.delete(id);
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
  ): void {
    this.ghostGroup.visible = visible;
    if (!visible) return;
    this.ghostGroup.position.set(x, 0, z);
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
        this.whenModelReady('scooter_vespa', () => {
          const realScooter = this.assets!.instantiateStaticModel('scooter_vespa', {
            targetHeight: 1.08,
            rotationY: VEHICLE_MODEL_FORWARD_YAW.scooter_vespa,
          });
          if (realScooter) {
            const fallbackBody = mesh!.getObjectByName('scooterFallbackBody');
            if (fallbackBody) fallbackBody.visible = false;
            mesh!.add(realScooter);
          }
        });
        this.mountSeatedDriver(
          mesh,
          'scooter',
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
    const lampGlow = sunElevation < 0.35 ? 1.85 : 0.1;
    for (const mat of this.streetLampBulbs) {
      mat.emissiveIntensity = lampGlow;
    }
    const winGlow = sunElevation < 0.38 ? 0.85 : 0.06;
    for (const mat of this.duskWindowMats) {
      mat.emissiveIntensity = winGlow;
    }

    // Drift tropical clouds slowly across the Coimbatore sky
    for (const c of this.cloudSprites) {
      c.sprite.position.x += c.speed * dt;
      if (c.sprite.position.x > 340) c.sprite.position.x = -140;
    }

    // Wet reflective tarmac sheen during monsoon rain
    const raining = weather.rainIntensity > 0.2;
    this.roadMat.roughness = raining ? 0.34 : 0.88;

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
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
