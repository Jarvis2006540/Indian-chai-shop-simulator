import * as THREE from 'three';
import type { InteractableTargetRef } from '../core/interaction';
import {
  createArticulatedHuman,
  poseArticulatedDriver,
} from './articulatedHumanRig';
import {
  type ModelKey,
  type PropFitOptions,
  type RealAssetLibrary,
} from './assetLoader';
import { buildFlagshipExpansion } from './flagshipExpansionBuilder';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ProceduralTextureSet } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SceneInteractableHandle {
  key: string;
  ref: InteractableTargetRef;
  proxyMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  highlightMeshes: THREE.Mesh[];
  focusPoint: THREE.Vector3;
}

export interface HoldablePropVisual {
  itemId: string;
  group: THREE.Group;
  proxyMesh: THREE.Mesh;
  liquidMesh?: THREE.Mesh;
  holdLocalOffset: THREE.Vector3;
  holdLocalEuler: THREE.Euler;
}

export interface PlacementSlotVisual {
  slotId: string;
  anchorPosition: THREE.Vector3;
  proxyMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
}

export interface HingedDoorVisual {
  doorId: string;
  pivot: THREE.Group;
  closedAngleY: number;
  openAngleY: number;
  currentAngleY: number;
}

export interface ShelfStockVisual {
  ingredientId: string;
  mesh: THREE.Object3D;
  baseY: number;
  halfHeight: number;
}

export interface DeliveryVehicleVisual {
  group: THREE.Group;
  wheels: THREE.Mesh[];
}

export interface ShopShutterVisual {
  curtainPivot: THREE.Group;
  bottomBar: THREE.Group;
  proxyMesh: THREE.Mesh;
  openProgress: number; // 0 = fully closed, 1 = rolled all the way up
}

export interface BuiltShopScene {
  root: THREE.Group;
  colliders: ColliderBox[];
  dynamicDoors: { doorId: string; collider: ColliderBox }[];
  interactables: SceneInteractableHandle[];
  holdableProps: Map<string, HoldablePropVisual>;
  placementSlots: Map<string, PlacementSlotVisual>;
  hingedDoors: Map<string, HingedDoorVisual>;
  shopShutter: ShopShutterVisual;
  shelfStockVisuals: ShelfStockVisual[];
  deliveryVehicle: DeliveryVehicleVisual;
  stoveFlameGroup: THREE.Group;
  stoveFlameLight: THREE.PointLight;
  stoveKnobMesh: THREE.Mesh;
  patilaLiquidBodyMesh: THREE.Mesh;
  patilaFrothMesh: THREE.Mesh;
  patilaBubblesMesh: THREE.InstancedMesh;
  patilaIngredientsMesh: THREE.InstancedMesh;
  mortarPestleStick: THREE.Object3D;
  mortarFillMesh: THREE.Mesh;
  patilaVaporMesh: THREE.InstancedMesh;
  patilaVaporMat: THREE.MeshBasicMaterial;
  pendantBulbs: THREE.MeshStandardMaterial[];
  interiorLights: THREE.PointLight[];
  clockHourHand: THREE.Object3D;
  clockMinuteHand: THREE.Object3D;
  steamMesh: THREE.InstancedMesh;
  steamOrigin: THREE.Vector3;
  palmCrowns: THREE.Object3D[];
  vilakkuFlame: THREE.Mesh;
  ceilingFanPivot: THREE.Object3D;
  dispose: () => void;
}

// Chai Adda interior surface heights (with chai-adda-shop.glb mounted at y=-0.02, z=-0.65)
const FLOOR_Y = 0.34;
const COUNTER_Y = 1.42;
const BENCH_Y = 1.34;

export function buildChaiShopWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
  assets?: RealAssetLibrary,
): BuiltShopScene {
  const root = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const interactables: SceneInteractableHandle[] = [];
  const holdableProps = new Map<string, HoldablePropVisual>();
  const placementSlots = new Map<string, PlacementSlotVisual>();
  const hingedDoors = new Map<string, HingedDoorVisual>();
  const shelfStockVisuals: ShelfStockVisual[] = [];
  const pendantBulbs: THREE.MeshStandardMaterial[] = [];
  const interiorLights: THREE.PointLight[] = [];
  const palmCrowns: THREE.Object3D[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const assetListeners: (() => void)[] = [];
  let disposed = false;

  const staticGlbMount = new THREE.Group();
  staticGlbMount.name = 'ShopStaticPropsLayer';
  root.add(staticGlbMount);
  let staticRebatchReady = false;
  let rebatchTimer: ReturnType<typeof setTimeout> | null = null;
  let pantryGroupRef: THREE.Group | null = null;
  let fridgeGroupRef: THREE.Group | null = null;

  const scheduleRebatchStatic = () => {
    if (disposed || !staticRebatchReady || rebatchTimer !== null) return;
    rebatchTimer = setTimeout(() => {
      rebatchTimer = null;
      if (disposed) return;
      const sr = mergeStaticMeshesWithVertexColors(staticGlbMount, disposableMats, 0, isSoftwareGl);
      disposableGeos.push(...sr.createdGeos);
      if (fridgeGroupRef) {
        const fr = mergeStaticMeshesWithVertexColors(fridgeGroupRef, disposableMats, 0, isSoftwareGl);
        disposableGeos.push(...fr.createdGeos);
      }
      if (pantryGroupRef) {
        const prevNoMerge = pantryGroupRef.userData.noMerge;
        pantryGroupRef.userData.noMerge = false;
        const pr = mergeStaticMeshesWithVertexColors(pantryGroupRef, disposableMats, 0, isSoftwareGl);
        pantryGroupRef.userData.noMerge = prevNoMerge;
        disposableGeos.push(...pr.createdGeos);
      }
    }, 90);
  };

  const whenModelReady = (key: ModelKey, cb: () => void) => {
    if (!assets) return;
    if (
      isSoftwareGl &&
      (key === 'fridge' ||
        key === 'wafers' ||
        key === 'man_kurta_2' ||
        key === 'man_shaven')
    ) {
      return;
    }
    if (assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = assets.onModelReady((loadedKey) => {
      if (loadedKey === key) {
        cb();
        unsub();
      }
    });
    assetListeners.push(unsub);
    assets.loadModel(key);
  };

  const mountReplacementGlb = (
    key: ModelKey,
    parentGroup: THREE.Object3D,
    opts: PropFitOptions,
    hideFallbacks: THREE.Object3D[] = [],
    highlightMeshes?: THREE.Mesh[],
    pos?: [number, number, number],
    rotY = 0,
    onMounted?: (inst: THREE.Group) => void,
  ) => {
    for (const fb of hideFallbacks) {
      fb.userData.noMerge = true;
    }
    whenModelReady(key, () => {
      if (disposed) return;
      const inst = assets!.instantiateStaticModel(key, {
        castShadow: false,
        receiveShadow: true,
        cloneMaterialsForHighlight: Boolean(highlightMeshes),
        ...opts,
      });
      if (!inst) return;
      if (pos) inst.position.set(pos[0], pos[1], pos[2]);
      if (rotY !== 0) inst.rotation.y = rotY;
      for (const fb of hideFallbacks) fb.visible = false;
      if (highlightMeshes) {
        inst.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.material && !(m.material as THREE.Material).transparent) {
            highlightMeshes.push(m);
          }
        });
      }
      parentGroup.add(inst);
      onMounted?.(inst);
      if (!highlightMeshes) {
        scheduleRebatchStatic();
      }
    });
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Shared PBR Materials calibrated for anti-glare interior lighting
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8cab8,
      map: textures.floorColor,
      bumpMap: textures.floorBump,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const teakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2e6d6,
      map: textures.teakColor,
      bumpMap: textures.teakBump,
      bumpScale: 0.015,
      roughness: 0.7,
      metalness: 0.02,
    }),
  );

  const darkTeakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3822,
      bumpMap: textures.teakBump,
      bumpScale: 0.012,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  const marbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2b6a4,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const brassMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xd9a23b,
          bumpMap: textures.brassBump,
          bumpScale: 0.018,
          roughness: 0.34,
          metalness: 0.55,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xd9a23b,
          bumpMap: textures.brassBump,
          bumpScale: 0.018,
          roughness: 0.32,
          metalness: 0.56,
          clearcoat: 0.15,
          clearcoatRoughness: 0.32,
          anisotropy: 0.35,
        }),
  );

  const copperMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xc26539,
          bumpMap: textures.brassBump,
          bumpScale: 0.015,
          roughness: 0.36,
          metalness: 0.52,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xc26539,
          bumpMap: textures.brassBump,
          bumpScale: 0.015,
          roughness: 0.34,
          metalness: 0.54,
          clearcoat: 0.12,
          clearcoatRoughness: 0.35,
          anisotropy: 0.35,
        }),
  );

  const steelMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xbcc4cc,
          roughness: 0.38,
          metalness: 0.52,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xbcc4cc,
          roughness: 0.36,
          metalness: 0.54,
          anisotropy: 0.4,
          clearcoat: 0.1,
          clearcoatRoughness: 0.35,
        }),
  );

  const castIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x363434,
      roughness: 0.68,
      metalness: 0.42,
    }),
  );

  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbe623d,
      bumpMap: textures.plasterBump,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const shutterGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x28544b,
      bumpMap: textures.shutterBump,
      bumpScale: 0.028,
      roughness: 0.5,
      metalness: 0.36,
    }),
  );

  const fridgeBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x265e54,
      roughness: 0.38,
      metalness: 0.22,
    }),
  );

  const fridgeInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8deda,
      emissive: 0x2a4540,
      emissiveIntensity: 0.12,
      roughness: 0.72,
    }),
  );

  const jarGlassMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xeef6f3,
          roughness: 0.14,
          metalness: 0.05,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xeef6f3,
          roughness: 0.12,
          metalness: 0.0,
          transparent: true,
          opacity: 0.4,
          clearcoat: 0.8,
          depthWrite: false,
        }),
  );

  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowAlpha,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );

  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(1, 20));

  const addContactShadow = (x: number, z: number, rx: number, rz: number, y = FLOOR_Y + 0.012) => {
    const disc = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y, z);
    disc.scale.set(rx, rz, 1);
    root.add(disc);
  };

  const enableShadow = (obj: THREE.Object3D, cast = true, receive = true) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
  };

  const cloneForHighlight = (base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial =>
    trackMat(base.clone());

  const registerInteractable = (
    key: string,
    ref: InteractableTargetRef,
    proxyMesh: THREE.Mesh,
    ringPos: [number, number, number],
    ringRadius: number,
    highlightMeshes: THREE.Mesh[] = [],
  ) => {
    proxyMesh.userData.interactKey = key;
    proxyMesh.userData.noMerge = true;
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf4b956,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 28)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ringPos[0], ringPos[1], ringPos[2]);
    ring.visible = false;
    ring.userData.noMerge = true;
    root.add(ring);

    if (isSoftwareGl && highlightMeshes.length > 1) {
      highlightMeshes[0].userData.noMerge = true;
    } else {
      for (const hm of highlightMeshes) {
        hm.userData.noMerge = true;
      }
    }

    const worldCenter = new THREE.Vector3();
    proxyMesh.getWorldPosition(worldCenter);

    interactables.push({
      key,
      ref,
      proxyMesh,
      highlightRing: ring,
      highlightMeshes,
      focusPoint: worldCenter,
    });
    return ring;
  };

  // =========================================================================
  // 1. SINGLE-STORY CHAI ADDA ARCHITECTURAL SHELL (`chai-adda-shop.glb`)
  // =========================================================================
  const shellResult = buildFlagshipExpansion({
    root,
    textures,
    assets,
    isLowPower: isSoftwareGl,
    hingedDoors,
    pendantBulbs,
    floorMat,
    teakMat,
    darkTeakMat,
    brassMat,
    terracottaMat,
    proxyMat,
    trackGeo,
    trackMat,
    cloneForHighlight,
    registerInteractable,
  });
  colliders.push(...shellResult.colliders);

  // =========================================================================
  // 2. FRONT ROLLING SHOP SHUTTER (center bay between pillars x: -0.43..3.69, z: 2.93)
  // =========================================================================
  const shutterCenterX = 1.63;
  const shutterZ = 2.93;
  const shutterWidth = 4.12;

  const shutterBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(shutterWidth + 0.14, 0.34, 0.34)), shutterGreenMat);
  shutterBox.position.set(shutterCenterX, 3.24, shutterZ + 0.04);
  const shutterLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(shutterWidth + 0.06, 0.05, 0.06)), brassMat);
  shutterLip.position.set(shutterCenterX, 3.06, shutterZ);
  root.add(shutterBox, shutterLip);

  const shutterCurtainPivot = new THREE.Group();
  shutterCurtainPivot.position.set(shutterCenterX, 3.08, shutterZ);

  const shutterPanelMat = cloneForHighlight(shutterGreenMat);
  const shutterSheet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(shutterWidth, 2.74, 0.045)),
    shutterPanelMat,
  );
  shutterSheet.position.set(0, -1.37, 0);
  shutterCurtainPivot.add(shutterSheet);

  const slatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d3f38,
      roughness: 0.44,
      metalness: 0.55,
    }),
  );
  const slatGeo = trackGeo(new THREE.BoxGeometry(shutterWidth - 0.04, 0.042, 0.07));
  for (let i = 0; i < 15; i++) {
    const slat = new THREE.Mesh(slatGeo, slatMat);
    slat.position.set(0, -0.14 - i * 0.172, 0.008);
    shutterCurtainPivot.add(slat);
  }

  const guideRailGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.76, 0.12));
  const leftGuide = new THREE.Mesh(guideRailGeo, castIronMat);
  leftGuide.position.set(shutterCenterX - shutterWidth * 0.5, 1.72, shutterZ);
  const rightGuide = new THREE.Mesh(guideRailGeo, castIronMat);
  rightGuide.position.set(shutterCenterX + shutterWidth * 0.5, 1.72, shutterZ);
  root.add(leftGuide, rightGuide);

  const noticeCanvas = document.createElement('canvas');
  noticeCanvas.width = 512;
  noticeCanvas.height = 192;
  const nctx = noticeCanvas.getContext('2d');
  if (nctx) {
    nctx.fillStyle = '#18100b';
    nctx.fillRect(0, 0, 512, 192);
    nctx.strokeStyle = '#d9a13b';
    nctx.lineWidth = 8;
    nctx.strokeRect(10, 10, 492, 172);
    nctx.fillStyle = '#f5cb78';
    nctx.font = 'bold 40px Georgia, serif';
    nctx.textAlign = 'center';
    nctx.fillText('CHAI ADDA · CLOSED', 256, 76);
    nctx.fillStyle = '#e7f5f0';
    nctx.font = 'bold 26px sans-serif';
    nctx.fillText('PRESS SHUTTER TO OPEN SHOP', 256, 126);
    nctx.fillStyle = '#bfa684';
    nctx.font = '20px monospace';
    nctx.fillText('[ E ]  OR  CLICK  /  TAP  TO  START  DAY', 256, 160);
  }
  const noticeTex = new THREE.CanvasTexture(noticeCanvas);
  noticeTex.colorSpace = THREE.SRGBColorSpace;
  const noticeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: noticeTex,
      roughness: 0.55,
      metalness: 0.08,
      emissive: 0x2a1c0a,
      emissiveIntensity: 0.08,
    }),
  );
  const noticePlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.7, 0.03)), noticeMat);
  noticePlaque.position.set(0, -1.24, 0.056);
  shutterCurtainPivot.add(noticePlaque);
  enableShadow(shutterCurtainPivot, true, true);
  shutterCurtainPivot.traverse((c) => {
    c.userData.preserveShadow = true;
  });
  root.add(shutterCurtainPivot);

  const shutterBottomBar = new THREE.Group();
  shutterBottomBar.position.set(shutterCenterX, 0.38, shutterZ + 0.02);
  const lockBarMat = cloneForHighlight(brassMat);
  const lockBarMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(shutterWidth, 0.11, 0.09)), lockBarMat);
  shutterBottomBar.add(lockBarMesh);
  for (const hx of [-0.95, 0.95]) {
    const handleBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10)), steelMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(hx, 0.12, 0.075);
    const leftPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.03, 0.07)), steelMat);
    leftPost.position.set(hx - 0.11, 0.12, 0.04);
    const rightPost = leftPost.clone();
    rightPost.position.set(hx + 0.11, 0.12, 0.04);
    shutterBottomBar.add(handleBar, leftPost, rightPost);
  }
  const centerPadlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.13, 0.06)), brassMat);
  centerPadlock.position.set(0, 0.02, 0.065);
  shutterBottomBar.add(centerPadlock);
  root.add(shutterBottomBar);

  const shutterProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(shutterWidth, 2.74, 0.3)), proxyMat);
  shutterProxy.position.set(shutterCenterX, 1.72, shutterZ + 0.04);
  root.add(shutterProxy);
  registerInteractable(
    'door:shop_shutter',
    { kind: 'shop_shutter' },
    shutterProxy,
    [shutterCenterX, 0.25, 3.6],
    0.85,
    [shutterSheet, lockBarMesh],
  );

  const shopShutter: ShopShutterVisual = {
    curtainPivot: shutterCurtainPivot,
    bottomBar: shutterBottomBar,
    proxyMesh: shutterProxy,
    openProgress: 0,
  };

  // Two cozy warm amber interior pendant PointLights (brewing galley + chai seating hall)
  for (const [lx, ly, lz] of [
    [-3.4, 2.8, -0.35],
    [3.15, 2.8, -1.85],
  ] as const) {
    const pt = new THREE.PointLight(0xffbe68, isSoftwareGl ? 0 : 1.05, 8.8, 1.85);
    pt.castShadow = false;
    pt.position.set(lx, ly, lz);
    root.add(pt);
    interiorLights.push(pt);
  }

  // Overhead Brass-Trimmed Ceiling Fan inside main dining hall
  const fanMount = new THREE.Group();
  fanMount.position.set(1.2, 4.15, -1.65);
  const fanRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8)), castIronMat);
  fanRod.position.y = -0.28;
  const fanCanopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.08, 12)), brassMat);
  fanCanopy.position.y = -0.04;
  const ceilingFanPivot = new THREE.Group();
  ceilingFanPivot.position.y = -0.56;
  const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 16)), darkTeakMat);
  const fanBrassRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.012, 8, 20)), brassMat);
  fanBrassRing.rotation.x = Math.PI / 2;
  ceilingFanPivot.add(fanHub, fanBrassRing);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.014, 0.13));
  for (let b = 0; b < 3; b++) {
    const arm = new THREE.Group();
    arm.rotation.y = (b / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, darkTeakMat);
    blade.position.set(0.41, 0, 0);
    blade.rotation.x = 0.14;
    const bladeBracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.02, 0.06)), brassMat);
    bladeBracket.position.set(0.16, 0.008, 0);
    arm.add(blade, bladeBracket);
    ceilingFanPivot.add(arm);
  }
  fanMount.add(fanRod, fanCanopy, ceilingFanPivot);
  root.add(fanMount);

  // =========================================================================
  // 3. L-COUNTER STATIONS: BRASS SAMOVAR, GAS STOVE, LPG & STEAM
  // =========================================================================
  const samovarBrassMat = cloneForHighlight(brassMat);
  const samovarGroup = new THREE.Group();
  samovarGroup.position.set(-5.58, COUNTER_Y, -0.25);

  const samovarPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.25, 0.05),
    new THREE.Vector2(0.2, 0.1),
    new THREE.Vector2(0.27, 0.18),
    new THREE.Vector2(0.28, 0.56),
    new THREE.Vector2(0.24, 0.66),
    new THREE.Vector2(0.18, 0.72),
    new THREE.Vector2(0.2, 0.77),
    new THREE.Vector2(0.12, 0.84),
    new THREE.Vector2(0.035, 0.91),
    new THREE.Vector2(0.0, 0.94),
  ];
  const samovarBody = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(samovarPoints, 24)), samovarBrassMat);
  const waistBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.282, 0.016, 10, 24)), copperMat);
  waistBand.rotation.x = Math.PI / 2;
  waistBand.position.y = 0.38;
  const upperBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.265, 0.014, 10, 24)), copperMat);
  upperBand.rotation.x = Math.PI / 2;
  upperBand.position.y = 0.58;
  const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 14, 12)), copperMat);
  finial.position.y = 0.96;

  const spigotPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10)), copperMat);
  spigotPipe.rotation.x = Math.PI / 2;
  spigotPipe.position.set(0, 0.24, 0.31);
  const spigotNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.012, 0.09, 10)), samovarBrassMat);
  spigotNozzle.position.set(0, 0.2, 0.39);
  const spigotHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.024, 0.024)), darkTeakMat);
  spigotHandle.position.set(0, 0.29, 0.36);

  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.075, 0.013, 8, 16, Math.PI)), copperMat);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(side * 0.285, 0.44, 0);
    samovarGroup.add(handle);
  }

  const dripTray = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.02, 14)), steelMat);
  dripTray.position.set(0, 0.01, 0.38);
  const chimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.26, 12)), copperMat);
  chimney.position.set(-0.14, 0.78, -0.1);

  samovarGroup.add(samovarBody, waistBand, upperBand, finial, spigotPipe, spigotNozzle, spigotHandle, dripTray, chimney);
  enableShadow(samovarGroup, true, true);
  root.add(samovarGroup);

  const samovarProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 1.04, 0.84)), proxyMat);
  samovarProxy.position.set(-5.58, COUNTER_Y + 0.51, -0.2);
  root.add(samovarProxy);
  registerInteractable(
    'equip:samovar_boiler',
    { kind: 'samovar_boiler' },
    samovarProxy,
    [-5.58, COUNTER_Y + 0.015, -0.25],
    0.42,
    [samovarBody],
  );

  whenModelReady('tea_boiler', () => {
    const boiler = assets!.instantiateStaticModel('tea_boiler', {
      targetHeight: 0.92,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
    });
    if (boiler) {
      for (const child of [samovarBody, waistBand, upperBand, finial, spigotPipe, spigotNozzle, spigotHandle, dripTray, chimney]) {
        child.visible = false;
      }
      const sub = mergeStaticMeshesWithVertexColors(boiler, disposableMats);
      disposableGeos.push(...sub.createdGeos);
      samovarGroup.add(boiler);
    }
  });

  // Interactive Gas Stove + Live Blue Flame Ring on Front L-Counter
  const stoveX = -4.45;
  const stoveZ = -0.25;
  const stoveSteelMat = cloneForHighlight(steelMat);
  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(stoveX, COUNTER_Y, stoveZ);
  const stoveBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 0.1, 0.48)), stoveSteelMat);
  stoveBase.position.y = 0.05;
  const burnerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.015, 8, 18)), castIronMat);
  burnerRing.rotation.x = Math.PI / 2;
  burnerRing.position.set(0.0, 0.11, 0);
  const knob1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10)), castIronMat);
  knob1.rotation.x = Math.PI / 2;
  knob1.position.set(-0.16, 0.05, -0.25); // facing -Z toward player behind counter
  const knob2 = knob1.clone();
  knob2.position.x = 0.16;

  const stoveFlameGroup = new THREE.Group();
  stoveFlameGroup.position.set(0.0, 0.125, 0);
  const flameOuterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x3ba4ff, transparent: true, opacity: 0.88 }),
  );
  const flameInnerMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xb6e4ff, transparent: true, opacity: 0.92 }),
  );
  const flameJetGeo = trackGeo(new THREE.ConeGeometry(0.018, 0.055, 6));
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const jet = new THREE.Mesh(flameJetGeo, i % 2 === 0 ? flameOuterMat : flameInnerMat);
    jet.position.set(Math.cos(ang) * 0.092, 0.01, Math.sin(ang) * 0.092);
    jet.rotation.z = -Math.cos(ang) * 0.28;
    jet.rotation.x = Math.sin(ang) * 0.28;
    stoveFlameGroup.add(jet);
  }
  stoveFlameGroup.visible = false;

  const stoveFlameLight = new THREE.PointLight(0x4cb0ff, 0, 2.4, 2);
  stoveFlameLight.position.set(0, 0.24, 0);
  const knobPointer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.036, 0.014)), brassMat);
  knobPointer.position.set(0, 0.014, -0.014);
  knob1.add(knobPointer);
  stoveGroup.add(stoveBase, burnerRing, knob1, knob2, stoveFlameGroup, stoveFlameLight);
  root.add(stoveGroup);
  const stoveKnobMesh = knob1;

  const stoveProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.22, 0.54)), proxyMat);
  stoveProxy.position.set(stoveX, COUNTER_Y + 0.1, stoveZ);
  root.add(stoveProxy);
  registerInteractable(
    'equip:stove_burner',
    { kind: 'stove_burner' },
    stoveProxy,
    [stoveX, COUNTER_Y + 0.12, stoveZ],
    0.22,
    [stoveBase],
  );

  // Real Indian LPG Cylinder positioned visibly in the open inside corner next to the left L-counter + connecting gas hose
  {
    const lpgX = -4.95;
    const lpgZ = -1.16;
    const lpgMount = new THREE.Group();
    lpgMount.position.set(lpgX, FLOOR_Y, lpgZ);
    root.add(lpgMount);
    addContactShadow(lpgX, lpgZ, 0.28, 0.28);

    // Instant visible Indian Indane/HP domestic red LPG cylinder + brass regulator (hidden once GLB loads cleanly)
    const lpgFallback = new THREE.Group();
    const cylRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb9221c, roughness: 0.44, metalness: 0.36 }),
    );
    const cylDarkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.65, metalness: 0.35 }),
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a441, roughness: 0.32, metalness: 0.8 }),
    );
    const footRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.155, 0.055, 16)), cylDarkMat);
    footRing.position.y = 0.028;
    const bodyCyl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.165, 0.42, 18)), cylRedMat);
    bodyCyl.position.y = 0.265;
    bodyCyl.castShadow = !isSoftwareGl;
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.165, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      cylRedMat,
    );
    dome.scale.y = 0.68;
    dome.position.y = 0.475;
    const collarPostGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8));
    for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const post = new THREE.Mesh(collarPostGeo, cylRedMat);
      post.position.set(Math.cos(ang) * 0.09, 0.61, Math.sin(ang) * 0.09);
      lpgFallback.add(post);
    }
    const guardRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.014, 8, 18)), cylRedMat);
    guardRing.rotation.x = Math.PI / 2;
    guardRing.position.y = 0.665;
    const regValve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.075, 10)), brassMat);
    regValve.position.y = 0.62;
    lpgFallback.add(footRing, bodyCyl, dome, guardRing, regValve);
    lpgMount.add(lpgFallback);

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lpgX, FLOOR_Y + 0.68, lpgZ),
      new THREE.Vector3(lpgX + 0.18, FLOOR_Y + 0.92, lpgZ + 0.24),
      new THREE.Vector3(stoveX - 0.18, COUNTER_Y - 0.02, -0.68),
      new THREE.Vector3(stoveX, COUNTER_Y + 0.04, stoveZ - 0.22),
    ]);
    const hoseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.76, metalness: 0.08 }));
    const hoseMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hoseCurve, 16, 0.013, 8, false)), hoseMat);
    root.add(hoseMesh);
    whenModelReady('lpg_cylinder', () => {
      const cyl = assets!.instantiateStaticModel('lpg_cylinder', {
        targetHeight: 0.72,
        castShadow: true,
        receiveShadow: true,
      });
      if (cyl) {
        lpgFallback.visible = false;
        lpgMount.add(cyl);
      }
    });
  }

  // Samovar Steam Wisps
  const steamCount = 24;
  const steamGeo = trackGeo(new THREE.PlaneGeometry(0.26, 0.26));
  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff6ea,
      map: textures.softSteamSprite,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const steamMesh = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
  steamMesh.frustumCulled = false;
  root.add(steamMesh);
  const steamOrigin = new THREE.Vector3(-5.7, COUNTER_Y + 0.96, -0.35);

  // =========================================================================
  // 4. DAIRY REFRIGERATOR IN GLB RECESS ('fridge_door', facing +Z into kitchen)
  // =========================================================================
  const fridgeX = -1.43;
  const fridgeZ = -4.58;
  const fridgeGroup = new THREE.Group();
  fridgeGroup.name = 'ShopFridge';
  fridgeGroupRef = fridgeGroup;
  fridgeGroup.position.set(fridgeX, FLOOR_Y, fridgeZ);
  fridgeGroup.rotation.y = -Math.PI / 2;

  const fridgeCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 1.98, 0.94)), fridgeBodyMat);
  fridgeCabinet.position.set(-0.08, 0.99, 0);
  const fridgeCavity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.56, 0.76)), fridgeInteriorMat);
  fridgeCavity.position.set(0.25, 1.02, 0);
  const fridgeShelfMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.76)), steelMat);
  fridgeShelfMid.position.set(0.16, 0.88, 0);
  const fridgeShelfTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.76)), steelMat);
  fridgeShelfTop.position.set(0.16, 1.44, 0);
  const fridgeCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.14, 0.98)), brassMat);
  fridgeCrown.position.set(-0.06, 2.02, 0);

  const amulTex = assets?.loadTexture('/models/textures/products/amul_taaza.jpg', true) ?? null;
  const chilledMilkPack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf0ede6, map: amulTex, roughness: 0.52 })),
  );
  chilledMilkPack.position.set(0.16, 1.6, -0.2);
  shelfStockVisuals.push({
    ingredientId: 'fresh_milk',
    mesh: chilledMilkPack,
    baseY: 1.46,
    halfHeight: 0.14,
  });

  if (!isSoftwareGl) {
    for (const bz of [-0.18, 0.02, 0.22]) {
      mountReplacementGlb(
        'milk_bottle',
        fridgeGroup,
        { targetHeight: 0.26 },
        [],
        undefined,
        [0.16, 0.895, bz],
      );
    }
  }

  const chilledGingerCrate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.22)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xc29354, roughness: 0.82 })),
  );
  chilledGingerCrate.position.set(0.16, 1.54, 0.08);
  shelfStockVisuals.push({
    ingredientId: 'ginger_root',
    mesh: chilledGingerCrate,
    baseY: 1.46,
    halfHeight: 0.08,
  });

  const chilledLemonCrate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.2, 0.16, 0.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd9b836, roughness: 0.68 })),
  );
  chilledLemonCrate.position.set(0.16, 1.54, 0.3);
  shelfStockVisuals.push({
    ingredientId: 'lemon_juice',
    mesh: chilledLemonCrate,
    baseY: 1.46,
    halfHeight: 0.08,
  });

  fridgeGroup.add(
    fridgeCabinet,
    fridgeCavity,
    fridgeShelfMid,
    fridgeShelfTop,
    fridgeCrown,
    chilledMilkPack,
    chilledGingerCrate,
    chilledLemonCrate,
  );

  const fridgeDoorMat = cloneForHighlight(fridgeBodyMat);
  const fridgePivot = new THREE.Group();
  fridgePivot.position.set(0.32, 0, -0.45);
  const doorFrameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.88)), fridgeDoorMat);
  doorFrameTop.position.set(0, 1.82, 0.44);
  const doorFrameBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.24, 0.88)), fridgeDoorMat);
  doorFrameBot.position.set(0, 0.22, 0.44);
  const doorFrameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.72, 0.09)), fridgeDoorMat);
  doorFrameL.position.set(0, 1.04, 0.045);
  const doorFrameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.72, 0.09)), fridgeDoorMat);
  doorFrameR.position.set(0, 1.04, 0.835);
  const doorGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 1.42, 0.7)), jarGlassMat);
  doorGlass.position.set(0, 1.04, 0.44);
  const doorHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.48, 10)), steelMat);
  doorHandle.position.set(0.065, 1.15, 0.8);

  fridgePivot.add(doorFrameTop, doorFrameBot, doorFrameL, doorFrameR, doorGlass, doorHandle);
  fridgeGroup.add(fridgePivot);
  enableShadow(fridgeGroup, true, true);
  root.add(fridgeGroup);

  const fridgeDoorProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.75, 0.9)), proxyMat);
  fridgeDoorProxy.position.set(0.04, 1.04, 0.44);
  fridgePivot.add(fridgeDoorProxy);
  registerInteractable(
    'door:fridge_door',
    { kind: 'storage_door', doorId: 'fridge_door' },
    fridgeDoorProxy,
    [fridgeX, FLOOR_Y + 0.025, -4.0],
    0.55,
    isSoftwareGl ? [doorFrameTop] : [doorFrameTop, doorFrameBot, doorFrameL, doorFrameR],
  );
  hingedDoors.set('fridge_door', {
    doorId: 'fridge_door',
    pivot: fridgePivot,
    closedAngleY: 0,
    openAngleY: 2.08,
    currentAngleY: 0,
  });

  // =========================================================================
  // 5. TEAKWOOD SPICE CABINET ATOP REAR PREP BENCH ('cabinet_door')
  // =========================================================================
  const cabX = -3.56;
  const cabZ = -4.64;
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(cabX, BENCH_Y, cabZ);

  const cabBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.92, 0.06)), darkTeakMat);
  cabBack.position.set(0, 0.46, -0.24);
  const cabTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.08, 0.06, 0.56)), marbleMat);
  cabTop.position.set(0, 0.93, 0);
  const cabBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.06, 0.52)), darkTeakMat);
  cabBot.position.set(0, 0.03, 0);
  const cabL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.9, 0.52)), teakMat);
  cabL.position.set(-0.48, 0.46, 0);
  const cabR = cabL.clone();
  cabR.position.x = 0.48;
  const cabShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.04, 0.46)), teakMat);
  cabShelf.position.set(0, 0.46, -0.02);
  cabinetGroup.add(cabBack, cabTop, cabBot, cabL, cabR, cabShelf);

  const cabDoorMat = cloneForHighlight(teakMat);
  const cabPivot = new THREE.Group();
  cabPivot.position.set(0.45, 0.06, 0.25);
  const cabDoorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.84, 0.05)), cabDoorMat);
  cabDoorPanel.position.set(-0.45, 0.42, 0);
  const cabKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 12, 10)), brassMat);
  cabKnob.position.set(-0.8, 0.44, 0.045);
  cabPivot.add(cabDoorPanel, cabKnob);
  cabinetGroup.add(cabPivot);
  enableShadow(cabinetGroup, true, true);
  root.add(cabinetGroup);

  const cabDoorProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.88, 0.14)), proxyMat);
  cabDoorProxy.position.set(-0.45, 0.42, 0.03);
  cabPivot.add(cabDoorProxy);

  const spiceTopGroup = new THREE.Group();
  spiceTopGroup.name = 'ShopSpiceTop';
  spiceTopGroup.position.set(cabX, BENCH_Y + 0.96, cabZ);
  staticGlbMount.add(spiceTopGroup);
  mountReplacementGlb('cinnamon_sticks', spiceTopGroup, { targetMaxDim: 0.16 }, [], undefined, [-0.32, 0, 0.05], 0.42);
  mountReplacementGlb('cloves_pile', spiceTopGroup, { targetMaxDim: 0.11 }, [], undefined, [-0.04, 0, 0.1]);
  mountReplacementGlb('black_pepper', spiceTopGroup, { targetMaxDim: 0.1 }, [], undefined, [0.24, 0, 0.06]);

  registerInteractable(
    'door:cabinet_door',
    { kind: 'storage_door', doorId: 'cabinet_door' },
    cabDoorProxy,
    [cabX, BENCH_Y + 0.02, cabZ + 0.34],
    0.46,
    [cabDoorPanel],
  );
  hingedDoors.set('cabinet_door', {
    doorId: 'cabinet_door',
    pivot: cabPivot,
    closedAngleY: 0,
    openAngleY: 2.08,
    currentAngleY: 0,
  });

  // =========================================================================
  // 6. PHYSICAL PLACEMENT SLOTS & PICKUPABLE UTENSILS ON L-COUNTER & PREP BENCH
  // =========================================================================
  const registerSlot = (
    slotId: string,
    pos: [number, number, number],
    radius: number,
  ) => {
    const slotProxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius, radius, 0.16, 16)), proxyMat);
    slotProxy.position.set(pos[0], pos[1] + 0.06, pos[2]);
    root.add(slotProxy);

    const ring = registerInteractable(
      `slot:${slotId}`,
      { kind: 'slot', slotId },
      slotProxy,
      [pos[0], pos[1] + 0.008, pos[2]],
      radius,
      [],
    );

    placementSlots.set(slotId, {
      slotId,
      anchorPosition: new THREE.Vector3(pos[0], pos[1], pos[2]),
      proxyMesh: slotProxy,
      ringMesh: ring,
    });
  };

  // Left return L-counter line (x = -5.75, COUNTER_Y = 1.42)
  registerSlot('slot_counter_water', [-5.75, COUNTER_Y, -1.05], 0.18);
  registerSlot('slot_counter_left', [-5.75, COUNTER_Y, -1.55], 0.18);
  registerSlot('slot_counter_sugar', [-5.75, COUNTER_Y, -2.02], 0.17);
  registerSlot('slot_counter_ginger', [-5.75, COUNTER_Y, -2.5], 0.16);
  // Front bar L-counter line (z ~ -0.25, COUNTER_Y = 1.42)
  registerSlot('slot_stove_burner', [stoveX, COUNTER_Y + 0.11, stoveZ], 0.18);
  registerSlot('slot_counter_ladle', [-3.98, COUNTER_Y, 0.02], 0.14);
  registerSlot('slot_counter_right', [-2.35, COUNTER_Y, -0.15], 0.16);
  registerSlot('slot_counter_glass', [-1.88, COUNTER_Y, -0.15], 0.15);
  // Rear kitchen bench & storage slots (BENCH_Y = 1.34)
  registerSlot('slot_counter_specialty', [-5.65, BENCH_Y, -4.58], 0.17);
  registerSlot('slot_fridge_shelf', [fridgeX, FLOOR_Y + 0.9, fridgeZ + 0.18], 0.22);
  registerSlot('slot_cabinet_shelf', [cabX - 0.19, BENCH_Y + 0.48, cabZ + 0.04], 0.17);
  registerSlot('slot_cabinet_masala', [cabX + 0.19, BENCH_Y + 0.48, cabZ + 0.04], 0.17);

  // (A) Assam Tea Canister ('item_tea_tin')
  {
    const g = new THREE.Group();
    const tinMat = cloneForHighlight(shutterGreenMat);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.21, 16)), tinMat);
    body.position.y = 0.105;
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 16)), brassMat);
    band.position.y = 0.105;
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.086, 0.086, 0.03, 16)), brassMat);
    lid.position.y = 0.225;
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 10, 8)), copperMat);
    knob.position.y = 0.25;
    g.add(body, band, lid, knob);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12)), proxyMat);
    proxy.position.y = 0.14;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_left')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const teaHighlights: THREE.Mesh[] = [body];
    mountReplacementGlb('tea_jar', g, { targetHeight: 0.24 }, [body, band, lid, knob], teaHighlights);
    registerInteractable('pickup:item_tea_tin', { kind: 'pickup', itemId: 'item_tea_tin' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.16, teaHighlights);
    holdableProps.set('item_tea_tin', {
      itemId: 'item_tea_tin',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.32, -0.25, -0.56),
      holdLocalEuler: new THREE.Euler(0.08, -0.3, 0.05),
    });
  }

  // (A2) Filtered Potable Water Jug ('item_water_jug')
  {
    const g = new THREE.Group();
    const waterMat = cloneForHighlight(
      trackMat(new THREE.MeshStandardMaterial({ color: 0x7ac3e0, roughness: 0.16, metalness: 0.08 })),
    );
    const waterCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.078, 0.18, 16)), waterMat);
    waterCore.position.y = 0.098;
    const jugGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.088, 0.24, 16)), jarGlassMat);
    jugGlass.position.y = 0.12;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.078, 0.009, 8, 18)), steelMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.06, 0.01, 8, 14, Math.PI)), steelMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.086, 0.13, 0);
    g.add(waterCore, jugGlass, rim, handle);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.3, 12)), proxyMat);
    proxy.position.y = 0.15;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_water')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_water_jug', { kind: 'pickup', itemId: 'item_water_jug' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.16, [waterCore]);
    holdableProps.set('item_water_jug', {
      itemId: 'item_water_jug',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.32, -0.25, -0.55),
      holdLocalEuler: new THREE.Euler(0.1, -0.22, 0.04),
    });
  }

  // (A3) Country Cane Sugar Jar ('item_sugar_jar')
  {
    const g = new THREE.Group();
    const sugarFillMat = cloneForHighlight(
      trackMat(new THREE.MeshStandardMaterial({ color: 0xefe1c6, roughness: 0.85 })),
    );
    const fill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 14)), sugarFillMat);
    fill.position.y = 0.075;
    const glass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.19, 14)), jarGlassMat);
    glass.position.y = 0.095;
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.028, 14)), brassMat);
    lid.position.y = 0.2;
    g.add(fill, glass, lid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.25, 12)), proxyMat);
    proxy.position.y = 0.12;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_sugar')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const sugarHighlights: THREE.Mesh[] = [fill];
    registerInteractable('pickup:item_sugar_jar', { kind: 'pickup', itemId: 'item_sugar_jar' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.15, sugarHighlights);
    holdableProps.set('item_sugar_jar', {
      itemId: 'item_sugar_jar',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.31, -0.24, -0.54),
      holdLocalEuler: new THREE.Euler(0.08, -0.2, 0.04),
    });

    mountReplacementGlb('sugar_jar', g, { targetHeight: 0.22 }, [fill, glass, lid], sugarHighlights);
  }

  // (A4) Fresh Ginger Bowl ('item_ginger_bowl')
  {
    const g = new THREE.Group();
    const bowlMat = cloneForHighlight(brassMat);
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.052, 0.07, 16)), bowlMat);
    bowl.position.y = 0.035;
    const gingerMound = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.062, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc9a05b, roughness: 0.85 })),
    );
    gingerMound.position.y = 0.055;
    g.add(bowl, gingerMound);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 12)), proxyMat);
    proxy.position.y = 0.085;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_ginger')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const gingerHighlights: THREE.Mesh[] = [bowl];
    mountReplacementGlb('ginger_root', g, { targetMaxDim: 0.135 }, [gingerMound], gingerHighlights, [0, 0.036, 0], 0.4);
    registerInteractable('pickup:item_ginger_bowl', { kind: 'pickup', itemId: 'item_ginger_bowl' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.14, gingerHighlights);
    holdableProps.set('item_ginger_bowl', {
      itemId: 'item_ginger_bowl',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.28, -0.24, -0.5),
      holdLocalEuler: new THREE.Euler(0.15, -0.15, 0.04),
    });
  }

  // (A5) Specialty Spice / Beverage Tin ('item_specialty_tin')
  {
    const g = new THREE.Group();
    const specMat = cloneForHighlight(
      trackMat(new THREE.MeshStandardMaterial({ color: 0x8f3d28, roughness: 0.45, metalness: 0.25 })),
    );
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.18, 16)), specMat);
    body.position.y = 0.09;
    const stripe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16)), brassMat);
    stripe.position.y = 0.095;
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.028, 16)), copperMat);
    lid.position.y = 0.195;
    g.add(body, stripe, lid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12)), proxyMat);
    proxy.position.y = 0.12;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_specialty')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_specialty_tin', { kind: 'pickup', itemId: 'item_specialty_tin' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.15, [body]);
    holdableProps.set('item_specialty_tin', {
      itemId: 'item_specialty_tin',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.31, -0.24, -0.54),
      holdLocalEuler: new THREE.Euler(0.08, -0.25, 0.04),
    });
  }

  // (B) Clay Kulhad Cup ('item_kulhad_cup')
  {
    const g = new THREE.Group();
    const cupMat = cloneForHighlight(terracottaMat);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.036, 0.11, 16)), cupMat);
    body.position.y = 0.055;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.054, 0.006, 8, 18)), cupMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.11;
    const liquid = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.048, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb6723b, roughness: 0.2, metalness: 0.05 })),
    );
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 0.098;
    liquid.visible = false;
    g.add(body, rim, liquid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.19, 12)), proxyMat);
    proxy.position.y = 0.09;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_right')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_kulhad_cup', { kind: 'pickup', itemId: 'item_kulhad_cup' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.14, [body]);
    holdableProps.set('item_kulhad_cup', {
      itemId: 'item_kulhad_cup',
      group: g,
      proxyMesh: proxy,
      liquidMesh: liquid,
      holdLocalOffset: new THREE.Vector3(0.28, -0.22, -0.48),
      holdLocalEuler: new THREE.Euler(0.14, 0, -0.06),
    });
  }

  // (B2) Cutting Chai Glass ('item_tea_glass')
  {
    const g = new THREE.Group();
    const dropletNormal = assets?.loadTexture('/models/textures/chai_glass/WaterDropletsMixedBubbled001_NRM16_1K.png', false) ?? null;
    const smudgeRough = assets?.loadTexture('/models/textures/chai_glass/11_fingerprints_smudges@channels=G.png', false) ?? null;
    const glassMat = cloneForHighlight(
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf4faf7,
          roughness: 0.14,
          roughnessMap: smudgeRough,
          normalMap: dropletNormal,
          normalScale: new THREE.Vector2(0.35, 0.35),
          metalness: 0.0,
          transparent: true,
          opacity: isSoftwareGl ? 0.38 : 0.45,
          clearcoat: 0.9,
          depthWrite: false,
        }),
      ),
    );
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.03, 0.118, 12)), glassMat);
    body.position.y = 0.06;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12)), glassMat);
    base.position.y = 0.009;
    const rimRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.044, 0.003, 6, 12)), glassMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.118;
    const liquid = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.038, 0.027, 0.086, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb6723b, roughness: 0.18 })),
    );
    liquid.position.y = 0.056;
    liquid.visible = false;
    g.add(body, base, rimRing, liquid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.19, 12)), proxyMat);
    proxy.position.y = 0.09;
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_glass')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_tea_glass', { kind: 'pickup', itemId: 'item_tea_glass' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.13, [body]);
    holdableProps.set('item_tea_glass', {
      itemId: 'item_tea_glass',
      group: g,
      proxyMesh: proxy,
      liquidMesh: liquid,
      holdLocalOffset: new THREE.Vector3(0.27, -0.21, -0.47),
      holdLocalEuler: new THREE.Euler(0.12, 0.08, -0.05),
    });
  }

  // (C) Real Open-Top Copper Tea Pan / Patila ('item_copper_patila') + 3D Liquid, Bubbles, Spices, Froth & Vapor
  let patilaLiquidBodyMesh!: THREE.Mesh;
  let patilaFrothMesh!: THREE.Mesh;
  let patilaBubblesMesh!: THREE.InstancedMesh;
  let patilaIngredientsMesh!: THREE.InstancedMesh;
  {
    const g = new THREE.Group();
    const patilaMat = cloneForHighlight(copperMat);
    const innerTinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9dde0,
        roughness: 0.32,
        metalness: 0.72,
        side: THREE.BackSide,
      }),
    );
    const innerBaseMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcfd4d8,
        roughness: 0.34,
        metalness: 0.68,
      }),
    );
    const gripWoodMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x261810, roughness: 0.75, metalness: 0.05 }),
    );

    // Open-top hammered copper outer shell + kalai-tinned steel interior
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.142, 0.12, 0.155, 24, 1, true)),
      patilaMat,
    );
    pot.position.y = 0.078;
    const potOuterBottom = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.12, 20)), patilaMat);
    potOuterBottom.rotation.x = Math.PI / 2;
    potOuterBottom.position.y = 0.002;
    const potInnerWall = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.135, 0.114, 0.15, 24, 1, true)),
      innerTinMat,
    );
    potInnerWall.position.y = 0.079;
    const potInnerBottom = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.114, 20)), innerBaseMat);
    potInnerBottom.rotation.x = -Math.PI / 2;
    potInnerBottom.position.y = 0.014;

    const lip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.139, 0.007, 8, 24)), brassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.155;

    const handleStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.12, 8)), castIronMat);
    handleStem.rotation.z = Math.PI / 2 - 0.16;
    handleStem.position.set(0.185, 0.142, 0);
    const handleGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.017, 0.13, 10)), gripWoodMat);
    handleGrip.rotation.z = Math.PI / 2 - 0.16;
    handleGrip.position.set(0.285, 0.158, 0);

    const teaLiquidMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdca974,
        roughness: 0.18,
        metalness: 0.04,
      }),
    );
    // 3D liquid column inside the hollow pan (origin at bottom y=0.015, scaled along Y by fill depth)
    const liquidBodyGeo = trackGeo(new THREE.CylinderGeometry(0.127, 0.113, 1, 22));
    liquidBodyGeo.translate(0, 0.5, 0);
    patilaLiquidBodyMesh = new THREE.Mesh(liquidBodyGeo, teaLiquidMat);
    patilaLiquidBodyMesh.position.y = 0.015;
    patilaLiquidBodyMesh.visible = false;

    const liquid = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.127, 22)),
      teaLiquidMat,
    );
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 0.095;
    liquid.visible = false;

    patilaFrothMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.115, 0.018, 8, 22)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf9efe0,
          roughness: 0.6,
          transparent: true,
          opacity: 0.9,
        }),
      ),
    );
    patilaFrothMesh.rotation.x = Math.PI / 2;
    patilaFrothMesh.position.y = 0.105;
    patilaFrothMesh.visible = false;

    patilaBubblesMesh = new THREE.InstancedMesh(
      trackGeo(new THREE.SphereGeometry(0.011, 6, 5)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfff5e4,
          roughness: 0.25,
          transparent: true,
          opacity: 0.86,
        }),
      ),
      20,
    );
    patilaBubblesMesh.frustumCulled = false;
    patilaBubblesMesh.visible = false;

    patilaIngredientsMesh = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(0.0085, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x3b1f10, roughness: 0.85 })),
      16,
    );
    patilaIngredientsMesh.frustumCulled = false;
    patilaIngredientsMesh.visible = false;

    g.add(
      pot,
      potOuterBottom,
      potInnerWall,
      potInnerBottom,
      lip,
      handleStem,
      handleGrip,
      patilaLiquidBodyMesh,
      liquid,
      patilaFrothMesh,
      patilaBubblesMesh,
      patilaIngredientsMesh,
    );

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 12)), proxyMat);
    proxy.position.y = 0.11;
    g.add(proxy);

    const anchor = placementSlots.get('slot_stove_burner')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_copper_patila', { kind: 'pickup', itemId: 'item_copper_patila' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.19, [pot]);
    holdableProps.set('item_copper_patila', {
      itemId: 'item_copper_patila',
      group: g,
      proxyMesh: proxy,
      liquidMesh: liquid,
      holdLocalOffset: new THREE.Vector3(0.32, -0.26, -0.58),
      holdLocalEuler: new THREE.Euler(0.12, -0.65, 0.05),
    });
  }

  const patilaVaporMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff4e0,
      map: textures.softSteamSprite,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const patilaVaporMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.PlaneGeometry(0.22, 0.22)),
    patilaVaporMat,
    12,
  );
  patilaVaporMesh.frustumCulled = false;
  root.add(patilaVaporMesh);

  // Customer Service Counter Bell & Brass Serving Tray ('equip:serve_bell') on right end of L-counter
  {
    const bx = -1.32;
    const bz = 0.02;
    const g = new THREE.Group();
    g.position.set(bx, COUNTER_Y, bz);
    const trayMat = cloneForHighlight(brassMat);
    const tray = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.13, 0.016, 18)), trayMat);
    tray.position.y = 0.008;
    const bellBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.056, 0.018, 14)), castIronMat);
    bellBase.position.set(-0.08, 0.025, 0.05);
    const bellDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.046, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
      trayMat,
    );
    bellDome.position.set(-0.08, 0.032, 0.05);
    g.add(tray, bellBase, bellDome);
    root.add(g);

    const serveProxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 12)), proxyMat);
    serveProxy.position.set(bx, COUNTER_Y + 0.12, bz);
    root.add(serveProxy);
    registerInteractable('equip:serve_bell', { kind: 'serve_bell' }, serveProxy, [bx, COUNTER_Y + 0.015, bz], 0.18, [tray, bellDome]);
  }

  // Brass Rinse Basin ('equip:rinse_basin') at back end of Left Return L-counter
  {
    const rx = -5.75;
    const rz = -3.02;
    const g = new THREE.Group();
    g.position.set(rx, COUNTER_Y, rz);
    const basinMat = cloneForHighlight(steelMat);
    const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.32)), basinMat);
    rim.position.y = 0.025;
    const waterDisc = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.28, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x67b3d6, roughness: 0.15 })),
    );
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.052;
    const tap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8)), brassMat);
    tap.position.set(-0.14, 0.11, 0);
    g.add(rim, waterDisc, tap);
    root.add(g);

    const rinseProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.24, 0.36)), proxyMat);
    rinseProxy.position.set(rx, COUNTER_Y + 0.11, rz);
    root.add(rinseProxy);
    registerInteractable('equip:rinse_basin', { kind: 'rinse_basin' }, rinseProxy, [rx, COUNTER_Y + 0.015, rz], 0.22, [rim]);
  }

  // (C2) Stone Mortar & Pestle ('equip:mortar_pestle') between Stove (-4.45) and Strainer (-3.02)
  let mortarPestleStick!: THREE.Object3D;
  let mortarFillMesh!: THREE.Mesh;
  {
    const mx = -3.58;
    const mz = -0.25;
    const g = new THREE.Group();
    g.position.set(mx, COUNTER_Y, mz);
    const stoneMat = cloneForHighlight(
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x524c46,
          roughness: 0.9,
          metalness: 0.05,
        }),
      ),
    );
    const stoneBaseGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.072, 0),
          new THREE.Vector2(0.068, 0.036),
          new THREE.Vector2(0.098, 0.142),
          new THREE.Vector2(0.096, 0.16),
          new THREE.Vector2(0.076, 0.16),
          new THREE.Vector2(0.064, 0.068),
          new THREE.Vector2(0, 0.056),
        ],
        20,
      ),
    );
    const mortarCup = new THREE.Mesh(stoneBaseGeo, stoneMat);

    mortarFillMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.056, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc2984b, roughness: 0.85, metalness: 0.02 })),
    );
    mortarFillMesh.position.y = 0.068;
    mortarFillMesh.scale.set(1, 0.55, 1);
    mortarFillMesh.visible = false;

    const pestlePivot = new THREE.Group();
    pestlePivot.position.set(0.016, 0.135, 0);
    pestlePivot.rotation.set(0.24, 0, -0.32);
    const pestleHead = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.016, 0.21, 14)),
      stoneMat,
    );
    pestleHead.position.y = 0.04;
    const pestleBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 12, 10)), stoneMat);
    pestleBulb.position.y = 0.145;
    pestlePivot.add(pestleHead, pestleBulb);
    mortarPestleStick = pestlePivot;

    // Fresh ginger knot & green cardamom accent right beside the stone mortar base
    const gingerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc79e5e, roughness: 0.78 }));
    const gingerPiece = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.014, 0.032, 4, 8)), gingerMat);
    gingerPiece.rotation.set(Math.PI * 0.48, 0.4, 0.2);
    gingerPiece.position.set(0.115, 0.016, 0.05);
    const cardamomMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f8c4d, roughness: 0.7 }));
    const pod1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.008, 6, 6)), cardamomMat);
    pod1.scale.set(1.4, 0.8, 0.9);
    pod1.position.set(-0.108, 0.008, 0.055);
    const pod2 = pod1.clone();
    pod2.position.set(-0.095, 0.008, 0.072);

    g.add(mortarCup, mortarFillMesh, pestlePivot, gingerPiece, pod1, pod2);
    enableShadow(g, false, true);
    root.add(g);

    const mortarProxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12)), proxyMat);
    mortarProxy.position.set(mx, COUNTER_Y + 0.12, mz);
    root.add(mortarProxy);
    registerInteractable(
      'equip:mortar_pestle',
      { kind: 'mortar_pestle' },
      mortarProxy,
      [mx, COUNTER_Y + 0.015, mz],
      0.17,
      [mortarCup, pestleHead],
    );
  }

  // (C3) Holdable Steel Tea Ladle ('item_tea_ladle') for Step 3 Rolling Boil Stirring
  {
    const g = new THREE.Group();
    const ladleSteelMat = cloneForHighlight(steelMat);
    const bowlMat = cloneForHighlight(steelMat);
    bowlMat.side = THREE.DoubleSide;
    const ladleCup = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.042, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)),
      bowlMat,
    );
    ladleCup.position.set(0, 0.042, -0.075);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.007, 0.26, 8)), ladleSteelMat);
    stem.rotation.x = Math.PI * 0.44;
    stem.position.set(0, 0.052, 0.05);
    const handleGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.01, 0.085, 8)), castIronMat);
    handleGrip.rotation.x = Math.PI * 0.44;
    handleGrip.position.set(0, 0.078, 0.165);
    g.add(ladleCup, stem, handleGrip);

    const anchor = placementSlots.get('slot_counter_ladle')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const proxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.11, 0.34)), proxyMat);
    proxy.position.set(0, 0.055, 0.04);
    g.add(proxy);

    registerInteractable(
      'pickup:item_tea_ladle',
      { kind: 'pickup', itemId: 'item_tea_ladle' },
      proxy,
      [anchor.x, anchor.y + 0.01, anchor.z],
      0.13,
      [ladleCup, stem],
    );
    holdableProps.set('item_tea_ladle', {
      itemId: 'item_tea_ladle',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.28, -0.22, -0.46),
      holdLocalEuler: new THREE.Euler(0.32, -0.25, 0.12),
    });
  }

  // (D) Chilled Farm Milk Bottle ('item_milk_can') inside Dairy Refrigerator
  {
    const g = new THREE.Group();
    const canMat = cloneForHighlight(steelMat);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.105, 0.115, 0.28, 16)), canMat);
    body.position.y = 0.14;
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.098, 0.075, 16)), canMat);
    neck.position.y = 0.315;
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.032, 14)), brassMat);
    cap.position.y = 0.365;
    g.add(body, neck, cap);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 12)), proxyMat);
    proxy.position.y = 0.2;
    g.add(proxy);

    const anchor = placementSlots.get('slot_fridge_shelf')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const milkHighlights: THREE.Mesh[] = [body];
    mountReplacementGlb('milk_bottle', g, { targetHeight: 0.34 }, [body, neck, cap], milkHighlights);
    registerInteractable('pickup:item_milk_can', { kind: 'pickup', itemId: 'item_milk_can' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.17, milkHighlights);
    holdableProps.set('item_milk_can', {
      itemId: 'item_milk_can',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.34, -0.32, -0.58),
      holdLocalEuler: new THREE.Euler(0.06, 0.2, 0.04),
    });
  }

  // (E) Green Cardamom Jar ('item_spice_jar') inside Teak Spice Cabinet
  {
    const g = new THREE.Group();
    const spiceMat = cloneForHighlight(
      trackMat(new THREE.MeshStandardMaterial({ color: 0x7a9958, roughness: 0.72 })),
    );
    const fill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.16, 14)), spiceMat);
    fill.position.y = 0.085;
    const glass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.22, 14)), jarGlassMat);
    glass.position.y = 0.11;
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.086, 0.086, 0.036, 14)), brassMat);
    lid.position.y = 0.235;
    g.add(fill, glass, lid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.28, 12)), proxyMat);
    proxy.position.y = 0.14;
    g.add(proxy);

    const anchor = placementSlots.get('slot_cabinet_shelf')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const cardamomHighlights: THREE.Mesh[] = [fill];
    mountReplacementGlb('cardamom_pods', g, { targetMaxDim: 0.135 }, [fill], cardamomHighlights, [0, 0.032, 0]);
    registerInteractable('pickup:item_spice_jar', { kind: 'pickup', itemId: 'item_spice_jar' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.15, cardamomHighlights);
    holdableProps.set('item_spice_jar', {
      itemId: 'item_spice_jar',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.32, -0.24, -0.54),
      holdLocalEuler: new THREE.Euler(0.08, -0.25, 0.04),
    });
  }

  // (F) Whole Chai Masala Bowl ('item_masala_box') inside Teak Spice Cabinet
  {
    const g = new THREE.Group();
    const masalaMat = cloneForHighlight(
      trackMat(new THREE.MeshStandardMaterial({ color: 0x9c5221, roughness: 0.7 })),
    );
    const fill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.16, 14)), masalaMat);
    fill.position.y = 0.085;
    const glass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.22, 14)), jarGlassMat);
    glass.position.y = 0.11;
    const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.086, 0.086, 0.036, 14)), copperMat);
    lid.position.y = 0.235;
    g.add(fill, glass, lid);

    const proxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.28, 12)), proxyMat);
    proxy.position.y = 0.14;
    g.add(proxy);

    const anchor = placementSlots.get('slot_cabinet_masala')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, false, true);
    root.add(g);

    const masalaHighlights: THREE.Mesh[] = [fill];
    mountReplacementGlb('masala_bowl', g, { targetMaxDim: 0.19 }, [fill, glass, lid], masalaHighlights);
    registerInteractable('pickup:item_masala_box', { kind: 'pickup', itemId: 'item_masala_box' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.15, masalaHighlights);
    holdableProps.set('item_masala_box', {
      itemId: 'item_masala_box',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.32, -0.24, -0.54),
      holdLocalEuler: new THREE.Euler(0.08, -0.25, 0.04),
    });
  }

  // =========================================================================
  // 7. REAR PREP BENCH STATIONS (SPICE PANTRY RACK, KHATA LEDGER, CLOCK & MENU)
  // =========================================================================
  const pantryX = -4.75;
  const pantryZ = -4.65;
  const pantryGroup = new THREE.Group();
  pantryGroup.name = 'ShopPantry';
  pantryGroupRef = pantryGroup;
  pantryGroup.position.set(pantryX, BENCH_Y, pantryZ);
  pantryGroup.userData.noMerge = true;
  const pantryTeakMat = cloneForHighlight(teakMat);
  const pantryBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.88, 0.05)), darkTeakMat);
  pantryBack.position.set(0, 0.44, -0.22);
  const pantryLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.88, 0.44)), pantryTeakMat);
  pantryLeft.position.set(-0.56, 0.44, 0);
  const pantryRight = pantryLeft.clone();
  pantryRight.position.x = 0.56;
  const pantryCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.06, 0.48)), darkTeakMat);
  pantryCrown.position.set(0, 0.9, 0);
  pantryGroup.add(pantryBack, pantryLeft, pantryRight, pantryCrown);

  for (const sy of [0.04, 0.46]) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.04, 0.42)), pantryTeakMat);
    shelf.position.set(0, sy, 0);
    pantryGroup.add(shelf);
  }

  const jarColors = [0x5c3317, 0xc9a66b, 0x6f8f54, 0x3b2416, 0xb85d38, 0xe0b564];
  const jarIngredientIds = [
    'assam_tea',
    'cane_sugar',
    'cardamom_pods',
    'filter_coffee',
    'chai_masala',
    'badam_mix',
  ];
  const jarGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12));
  const lidGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 12));
  const pantryHighlightMeshes: THREE.Mesh[] = [pantryLeft, pantryRight];
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0.06 : 0.48;
    const xOff = -0.34 + (i % 3) * 0.34;
    const content = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.78 })),
    );
    content.position.set(xOff, row + 0.08, 0.04);
    const jar = new THREE.Mesh(jarGeo, jarGlassMat);
    jar.position.set(xOff, row + 0.1, 0.04);
    const lid = new THREE.Mesh(lidGeo, brassMat);
    lid.position.set(xOff, row + 0.19, 0.04);
    pantryGroup.add(content, jar, lid);
    shelfStockVisuals.push({
      ingredientId: jarIngredientIds[i],
      mesh: content,
      baseY: row + 0.02,
      halfHeight: 0.06,
    });
  }

  // Bulk Water Can & Kulhad Carton stored under rear kitchen prep bench
  const waterDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3e8fb5, roughness: 0.35 })),
  );
  waterDrum.position.set(-0.3, -0.78, 0.04);
  shelfStockVisuals.push({
    ingredientId: 'water',
    mesh: waterDrum,
    baseY: -0.96,
    halfHeight: 0.18,
  });

  const kulhadCarton = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.32, 0.38)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb0683c, roughness: 0.85 })),
  );
  kulhadCarton.position.set(0.28, -0.8, 0.04);
  shelfStockVisuals.push({
    ingredientId: 'clay_kulhad',
    mesh: kulhadCarton,
    baseY: -0.96,
    halfHeight: 0.16,
  });
  pantryGroup.add(waterDrum, kulhadCarton);

  enableShadow(pantryGroup, false, true);
  root.add(pantryGroup);

  const pantryProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.96, 0.56)), proxyMat);
  pantryProxy.position.set(pantryX, BENCH_Y + 0.48, pantryZ);
  root.add(pantryProxy);
  registerInteractable(
    'panel:pantry',
    {
      kind: 'station_panel',
      stationId: 'pantry',
      title: 'Spice & Milk Pantry',
      subtitle: 'IInventoryService · Bulk Restock',
    },
    pantryProxy,
    [pantryX, FLOOR_Y + 0.025, -4.0],
    0.52,
    pantryHighlightMeshes,
  );

  // Cash Box & Khata Ledger Desk on Rear Prep Bench (right of Spice Cabinet, clear of Fridge)
  const ledgerX = -2.56;
  const ledgerZ = -4.6;
  const ledgerGroup = new THREE.Group();
  ledgerGroup.position.set(ledgerX, BENCH_Y, ledgerZ);
  const deskMat = cloneForHighlight(darkTeakMat);
  const deskPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.04, 0.54)), deskMat);
  deskPad.position.y = 0.02;
  const cashBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.14, 0.32)), brassMat);
  cashBox.position.set(0.14, 0.11, -0.06);
  const khataBook = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.34)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x8a2420, roughness: 0.72 })),
  );
  khataBook.position.set(-0.18, 0.06, 0.06);
  khataBook.rotation.y = 0.14;
  const vilakkuBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.065, 0.22, 12)), brassMat);
  vilakkuBase.position.set(0.24, 0.15, 0.16);
  const vilakkuFlame = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.02, 0.06, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffc857 })),
  );
  vilakkuFlame.position.set(0.24, 0.29, 0.16);

  // Indian Digital UPI QR Stand & Green Soundbox on Counter
  const upiStandBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.02, 0.1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.4 })),
  );
  upiStandBase.position.set(-0.46, 0.01, 0.08);
  const upiCard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.17, 0.012)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.35 })),
  );
  upiCard.position.set(-0.46, 0.105, 0.06);
  upiCard.rotation.x = -0.18;
  const upiQrCenter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.078, 0.078, 0.016)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.5 })),
  );
  upiQrCenter.position.set(-0.46, 0.11, 0.06);
  upiQrCenter.rotation.x = -0.18;
  const soundboxBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.08)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x198754, roughness: 0.35 })),
  );
  soundboxBody.position.set(-0.62, 0.07, 0.02);
  const soundboxLed = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.014, 8, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x52ff88 })),
  );
  soundboxLed.position.set(-0.62, 0.145, 0.04);

  ledgerGroup.add(
    deskPad,
    cashBox,
    khataBook,
    vilakkuBase,
    vilakkuFlame,
    upiStandBase,
    upiCard,
    upiQrCenter,
    soundboxBody,
    soundboxLed,
  );
  enableShadow(ledgerGroup, true, true);
  root.add(ledgerGroup);

  whenModelReady('rupees', () => {
    const rupeeStack = assets!.instantiateStaticModel('rupees', {
      targetMaxDim: 0.2,
      rotationY: 0.32,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
    });
    if (rupeeStack) {
      rupeeStack.position.set(ledgerX - 0.12, BENCH_Y + 0.06, ledgerZ - 0.08);
      staticGlbMount.add(rupeeStack);
      scheduleRebatchStatic();
    }
  });

  const ledgerProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.45, 0.62)), proxyMat);
  ledgerProxy.position.set(ledgerX, BENCH_Y + 0.22, ledgerZ);
  root.add(ledgerProxy);
  registerInteractable(
    'panel:ledger',
    {
      kind: 'station_panel',
      stationId: 'ledger',
      title: 'Cash Box & Khata Ledger',
      subtitle: 'IEconomyService · Finances & Rank',
    },
    ledgerProxy,
    [ledgerX, FLOOR_Y + 0.025, -4.0],
    0.48,
    [deskPad],
  );

  // Tapri Bakery & Snacks display grounded cleanly atop East Booth Bar (node#311 top y=1.32, z=-4.52)
  const counterDisplay = new THREE.Group();
  counterDisplay.name = 'ShopCounterDisplay';
  counterDisplay.position.set(0, 1.32, 0);
  const boothCloth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.75, 0.012, 0.44)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x9b2d22, roughness: 0.88 })),
  );
  boothCloth.position.set(2.85, 0.006, -4.52);
  counterDisplay.add(boothCloth);
  staticGlbMount.add(counterDisplay);
  mountReplacementGlb('biscuit_jar', counterDisplay, { targetHeight: 0.24 }, [], undefined, [2.2, 0.012, -4.52], 0.15);
  mountReplacementGlb('rusk_jar', counterDisplay, { targetHeight: 0.25 }, [], undefined, [2.6, 0.012, -4.52], -0.2);
  mountReplacementGlb('bread_loaf', counterDisplay, { targetMaxDim: 0.24 }, [], undefined, [3.05, 0.012, -4.52], 0.35);
  mountReplacementGlb('parle_g_pack', counterDisplay, { targetMaxDim: 0.2 }, [], undefined, [3.48, 0.012, -4.52], 0.2);

  // Live Analog Wall Clock mounted on clean transom above rear kitchen doorway (clear of menu boards)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.07, 3.32, -4.98);
  const clockBacking = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24)),
    darkTeakMat,
  );
  clockBacking.rotation.x = Math.PI / 2;
  clockBacking.position.z = -0.02;
  const clockRimMat = cloneForHighlight(brassMat);
  const clockRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.3, 0.032, 12, 28)), clockRimMat);
  clockRim.position.z = 0.015;
  const clockFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.285, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.78 })),
  );
  clockFace.position.z = 0.008;
  const markerGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.04, 0.008));
  for (let m = 0; m < 12; m++) {
    const ang = (m / 12) * Math.PI * 2;
    const mark = new THREE.Mesh(markerGeo, m % 3 === 0 ? castIronMat : brassMat);
    mark.position.set(Math.sin(ang) * 0.235, Math.cos(ang) * 0.235, 0.016);
    mark.rotation.z = -ang;
    clockGroup.add(mark);
  }
  const clockHourHand = new THREE.Group();
  clockHourHand.position.z = 0.028;
  const hourBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.145, 0.01)), castIronMat);
  hourBar.position.y = 0.058;
  clockHourHand.add(hourBar);
  const clockMinuteHand = new THREE.Group();
  clockMinuteHand.position.z = 0.038;
  const minBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.205, 0.01)), castIronMat);
  minBar.position.y = 0.086;
  clockMinuteHand.add(minBar);
  const clockPin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.026, 10)), brassMat);
  clockPin.rotation.x = Math.PI / 2;
  clockPin.position.z = 0.044;
  clockGroup.add(clockBacking, clockRim, clockFace, clockHourHand, clockMinuteHand, clockPin);
  root.add(clockGroup);

  const clockProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.85, 0.45)), proxyMat);
  clockProxy.position.set(-0.07, 3.32, -4.82);
  root.add(clockProxy);
  registerInteractable(
    'panel:clock',
    {
      kind: 'station_panel',
      stationId: 'clock',
      title: 'Shop Shift Clock',
      subtitle: 'GameTimeManager · Speed & End Shift',
    },
    clockProxy,
    [-0.07, FLOOR_Y + 0.025, -4.1],
    0.46,
    [clockRim],
  );

  // Coimbatore Cutting-Chai Steel Glass Carrying Crate (`Tea Koodu`) + Vintage Kadai Radio + Wall Art
  {
    const koodu = new THREE.Group();
    koodu.position.set(-2.72, COUNTER_Y, 0.09);
    const frameMat = steelMat;
    const baseTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.018, 0.17)), frameMat);
    baseTray.position.y = 0.009;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6));
    for (const [px, pz] of [[-0.11, -0.075], [0.11, -0.075], [-0.11, 0.075], [0.11, 0.075]]) {
      const p = new THREE.Mesh(postGeo, frameMat);
      p.position.set(px, 0.088, pz);
      koodu.add(p);
    }
    const arch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.006, 6, 14, Math.PI)), frameMat);
    arch.position.set(0, 0.17, 0);
    const miniGlassGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.022, 0.088, 10));
    for (const [gx, gz] of [[-0.055, -0.032], [0.055, -0.032], [-0.055, 0.032], [0.055, 0.032]]) {
      const gl = new THREE.Mesh(miniGlassGeo, jarGlassMat);
      gl.position.set(gx, 0.056, gz);
      koodu.add(gl);
    }
    koodu.add(baseTray, arch);
    root.add(koodu);

    // Vintage wooden transistor radio humming on left rear bench beside Pantry
    const radio = new THREE.Group();
    radio.position.set(-5.78, BENCH_Y, -4.64);
    const radioCase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.15)), darkTeakMat);
    radioCase.position.y = 0.1;
    const radioGrille = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.19, 0.13, 0.015)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc2a87a, roughness: 0.88 })),
    );
    radioGrille.position.set(-0.04, 0.1, 0.076);
    const dial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10)), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.095, 0.12, 0.078);
    const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.003, 0.005, 0.28, 6)), steelMat);
    antenna.rotation.z = -0.22;
    antenna.position.set(-0.11, 0.32, -0.03);
    radio.add(radioCase, radioGrille, dial, antenna);
    enableShadow(radio, false, true);
    root.add(radio);
  }

  // Interactive raycast proxy mapped over the GLB's baked CHAI ADDA / FRESH BITES / COLD DRINKS menu boards
  const menuProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.7, 1.52, 0.34)), proxyMat);
  menuProxy.position.set(-3.72, 2.73, -4.86);
  root.add(menuProxy);
  registerInteractable(
    'panel:menu',
    {
      kind: 'station_panel',
      stationId: 'menu',
      title: 'Kovai Chai Menu Board',
      subtitle: 'RecipeData ScriptableObjects',
    },
    menuProxy,
    [-3.72, FLOOR_Y + 0.025, -3.9],
    0.58,
    [],
  );

  // =========================================================================
  // 8. OUTDOOR COCONUT PALMS & VERANDA LAMP POST
  // =========================================================================
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f5742,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.032,
      roughness: 0.92,
    }),
  );
  const trunkRingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x523f2f, roughness: 0.95 }));
  const frondMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x336b38, roughness: 0.66, side: THREE.DoubleSide }));
  const frondBrightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x458044, roughness: 0.62, side: THREE.DoubleSide }));
  const coconutMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e7b31, roughness: 0.56 }));
  const palmPositions: [number, number, number][] = [
    [-12.2, 4.6, 0.96],
    [11.6, 4.2, 0.94],
    [-9.5, -10.2, 1.04],
    [9.5, -10.2, 0.96],
  ];
  const palmBaseSegGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.25, 1.8, 10));
  const palmMidSegGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.19, 1.8, 10));
  const palmTopSegGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 1.75, 10));
  const frondInnerGeo = trackGeo(new THREE.BoxGeometry(1.35, 0.03, 0.36));
  const frondTipGeo = trackGeo(new THREE.ConeGeometry(0.22, 1.25, 4));
  frondTipGeo.scale(1.0, 1.0, 0.16);
  frondTipGeo.rotateZ(-Math.PI / 2);
  const coconutGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  for (let pIdx = 0; pIdx < palmPositions.length; pIdx++) {
    const [px, pz, sc] = palmPositions[pIdx];
    const palm = new THREE.Group();
    palm.position.set(px, -0.14, pz);
    palm.scale.setScalar(sc);
    palm.rotation.y = pIdx * 1.1;

    const seg1 = new THREE.Mesh(palmBaseSegGeo, trunkMat);
    seg1.position.set(0, 0.9, 0);
    seg1.rotation.z = 0.04;
    const seg2 = new THREE.Mesh(palmMidSegGeo, trunkMat);
    seg2.position.set(-0.08, 2.65, 0);
    seg2.rotation.z = 0.06;
    const seg3 = new THREE.Mesh(palmTopSegGeo, trunkMat);
    seg3.position.set(-0.18, 4.35, 0);
    seg3.rotation.z = 0.02;
    palm.add(seg1, seg2, seg3);
    for (let r = 0; r < 8; r++) {
      const ry = 0.55 + r * 0.58;
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.21 - r * 0.011, 0.016, 5, 10)), trunkRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-ry * 0.036, ry, 0);
      palm.add(ring);
    }

    const crown = new THREE.Group();
    crown.position.set(-0.2, 5.18, 0);
    for (let c = 0; c < 5; c++) {
      const cAng = (c / 5) * Math.PI * 2;
      const nut = new THREE.Mesh(coconutGeo, coconutMat);
      nut.position.set(Math.cos(cAng) * 0.16, -0.14 - (c % 2) * 0.06, Math.sin(cAng) * 0.16);
      crown.add(nut);
    }
    for (let f = 0; f < 10; f++) {
      const ang = (f / 10) * Math.PI * 2 + (f % 2) * 0.14;
      const lift = f % 2 === 0 ? 0.34 : 0.08;
      const frondPivot = new THREE.Group();
      frondPivot.rotation.y = -ang;
      const inner = new THREE.Mesh(frondInnerGeo, f % 2 === 0 ? frondMat : frondBrightMat);
      inner.position.set(0.65, 0.14 + lift * 0.5, 0);
      inner.rotation.z = lift;
      const outer = new THREE.Mesh(frondTipGeo, f % 2 === 0 ? frondBrightMat : frondMat);
      outer.position.set(1.82, 0.06 + lift * 0.85, 0);
      outer.rotation.z = lift - 0.58;
      frondPivot.add(inner, outer);
      crown.add(frondPivot);
    }
    palm.add(crown);
    palmCrowns.push(crown);
    root.add(palm);
    colliders.push({ minX: px - 0.26, maxX: px + 0.26, minZ: pz - 0.26, maxZ: pz + 0.26 });
  }

  const streetLamp = new THREE.Group();
  streetLamp.position.set(10.8, -0.04, 5.2);
  const slPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8)), castIronMat);
  slPole.position.y = 2.2;
  const slArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.06)), castIronMat);
  slArm.position.set(-0.42, 4.35, 0);
  const slBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe6b8,
      emissive: 0xffb14a,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    }),
  );
  pendantBulbs.push(slBulbMat);
  const slHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), slBulbMat);
  slHead.position.set(-0.84, 4.24, 0);
  streetLamp.add(slPole, slArm, slHead);
  root.add(streetLamp);
  colliders.push({ minX: 10.65, maxX: 10.95, minZ: 5.05, maxZ: 5.35 });

  // =========================================================================
  // 9. COMPOSITE 3D COIMBATORE GOODS DELIVERY AUTO-RICKSHAW (PHASE 5)
  // =========================================================================
  const deliveryGroup = new THREE.Group();
  deliveryGroup.name = 'ShopDeliveryAuto';
  deliveryGroup.position.set(-16, -0.02, 11.4);
  deliveryGroup.visible = false;

  const autoYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.36, metalness: 0.24 }),
  );
  const autoGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e5c45, roughness: 0.42, metalness: 0.2 }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d1c1c, roughness: 0.88, metalness: 0.05 }),
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: 0xffd57a,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );

  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.22, 1.32)), castIronMat);
  chassis.position.set(0, 0.34, 0);
  const cabLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.68, 1.24)), autoYellowMat);
  cabLower.position.set(0.86, 0.78, 0);
  const cabRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.12, 1.26)), autoGreenMat);
  cabRoof.position.set(0.82, 1.72, 0);
  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.56, 1.08)), jarGlassMat);
  windshield.position.set(1.31, 1.38, 0);
  windshield.rotation.z = -0.14;
  const bumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.14, 1.32)), brassMat);
  bumper.position.set(1.38, 0.42, 0);
  const headlamp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12)), headlightMat);
  headlamp.rotation.z = Math.PI / 2;
  headlamp.position.set(1.36, 0.76, 0);

  const cargoBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.58, 0.66, 1.3)), autoGreenMat);
  cargoBed.position.set(-0.54, 0.78, 0);
  const cargoFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.08, 1.28)), autoYellowMat);
  cargoFrame.position.set(-0.54, 1.66, 0);
  const sack1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.44, 0.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb68b57, roughness: 0.9 })),
  );
  sack1.position.set(-0.88, 1.24, -0.26);
  const sack2 = sack1.clone();
  sack2.position.set(-0.88, 1.24, 0.28);
  const cargoMilkCan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.52, 12)), steelMat);
  cargoMilkCan.position.set(-0.22, 1.28, -0.24);
  const cargoCrate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.48)), terracottaMat);
  cargoCrate.position.set(-0.22, 1.22, 0.28);

  deliveryGroup.add(
    chassis,
    cabLower,
    cabRoof,
    windshield,
    bumper,
    headlamp,
    cargoBed,
    cargoFrame,
    sack1,
    sack2,
    cargoMilkCan,
    cargoCrate,
  );

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 16));
  wheelGeo.rotateX(Math.PI / 2);
  const wheelCoords: [number, number, number][] = [
    [1.12, 0.26, 0],
    [-0.92, 0.26, -0.66],
    [-0.92, 0.26, 0.66],
  ];
  const deliveryWheels: THREE.Mesh[] = [];
  for (const [wx, wy, wz] of wheelCoords) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, wy, wz);
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10)), brassMat);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    deliveryGroup.add(wheel);
    deliveryWheels.push(wheel);
  }
  enableShadow(deliveryGroup, true, true);
  root.add(deliveryGroup);

  const deliveryCabGroup = new THREE.Group();
  deliveryCabGroup.rotation.y = Math.PI / 2;
  deliveryGroup.add(deliveryCabGroup);

  const fallbackDriver = new THREE.Group();
  const driverShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x355c7d, roughness: 0.78 }));
  const driverSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b6440, roughness: 0.72 }));
  const dTorso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2)), driverShirtMat);
  dTorso.position.set(0.86, 1.08, 0);
  const dHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 10, 10)), driverSkinMat);
  dHead.position.set(0.86, 1.44, 0);
  fallbackDriver.add(dTorso, dHead);
  deliveryGroup.add(fallbackDriver);

  whenModelReady('cargo_auto', () => {
    const realAuto = assets!.instantiateStaticModel('cargo_auto', {
      targetMaxDim: 3.15,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
    });
    if (realAuto) {
      for (const c of [chassis, cabLower, cabRoof, windshield, bumper, headlamp, cargoBed, cargoFrame, ...deliveryWheels]) {
        c.visible = false;
      }
      deliveryCabGroup.add(realAuto);
    }
  });

  {
    const artDriver = createArticulatedHuman({
      targetHeight: 1.64,
      shirtColor: 0x355c7d,
      accessory: 'cap',
      seed: 42,
    });
    artDriver.root.position.set(0, 0.1, 0.56);
    poseArticulatedDriver(artDriver, 'cargo_auto', 0);
    fallbackDriver.visible = false;
    deliveryCabGroup.add(artDriver.root);
  }

  const deliveryVehicle: DeliveryVehicleVisual = {
    group: deliveryGroup,
    wheels: deliveryWheels,
  };

  for (const dynGroup of [shutterCurtainPivot, shutterBottomBar, ceilingFanPivot, ...palmCrowns]) {
    if (dynGroup instanceof THREE.Group) {
      const sub = mergeStaticMeshesWithVertexColors(dynGroup, disposableMats);
      disposableGeos.push(...sub.createdGeos);
    }
  }
  for (const d of hingedDoors.values()) {
    if (d.pivot instanceof THREE.Group) {
      const sub = mergeStaticMeshesWithVertexColors(d.pivot, disposableMats);
      disposableGeos.push(...sub.createdGeos);
    }
  }
  for (const h of holdableProps.values()) {
    h.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.castShadow = false;
    });
    const sub = mergeStaticMeshesWithVertexColors(h.group, disposableMats, 0, isSoftwareGl);
    disposableGeos.push(...sub.createdGeos);
  }
  {
    const prevNoMerge = ceilingFanPivot.userData.noMerge;
    ceilingFanPivot.userData.noMerge = false;
    const fBatch = mergeStaticMeshesWithVertexColors(ceilingFanPivot, disposableMats, 0, isSoftwareGl);
    ceilingFanPivot.userData.noMerge = prevNoMerge;
    disposableGeos.push(...fBatch.createdGeos);
    ceilingFanPivot.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.castShadow = false;
    });
  }
  shutterCurtainPivot.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.userData.preserveShadow = true;
    }
  });

  const preserveDynamic: THREE.Object3D[] = [
    shutterCurtainPivot,
    shutterBottomBar,
    ceilingFanPivot,
    stoveFlameGroup,
    stoveKnobMesh,
    patilaLiquidBodyMesh,
    patilaFrothMesh,
    patilaBubblesMesh,
    patilaIngredientsMesh,
    mortarPestleStick,
    mortarFillMesh,
    patilaVaporMesh,
    steamMesh,
    vilakkuFlame,
    deliveryGroup,
    clockHourHand,
    clockMinuteHand,
    ...palmCrowns,
  ];
  for (const d of hingedDoors.values()) preserveDynamic.push(d.pivot);
  for (const h of holdableProps.values()) preserveDynamic.push(h.group);
  for (const s of shelfStockVisuals) preserveDynamic.push(s.mesh);
  for (const p of preserveDynamic) p.userData.noMerge = true;

  for (const inter of interactables) {
    if (isSoftwareGl && inter.ref.kind !== 'pickup' && inter.highlightMeshes.length > 1) {
      inter.highlightMeshes[0].userData.noMerge = true;
      continue;
    }
    for (const hm of inter.highlightMeshes) {
      hm.userData.noMerge = true;
    }
  }

  if (isSoftwareGl) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.receiveShadow = true;
      if (!mesh.castShadow || mesh.userData.preserveShadow) return;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const bs = mesh.geometry.boundingSphere;
      if (bs) {
        const s = mesh.scale;
        const maxScale = Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
        if (bs.radius * maxScale < 3.0) {
          mesh.castShadow = false;
        }
      }
    });
  }

  const batched = mergeStaticMeshesWithVertexColors(root, disposableMats, 0, isSoftwareGl);
  disposableGeos.push(...batched.createdGeos);
  staticRebatchReady = true;
  scheduleRebatchStatic();

  return {
    root,
    colliders,
    dynamicDoors: shellResult.dynamicDoors,
    interactables,
    holdableProps,
    placementSlots,
    hingedDoors,
    shopShutter,
    shelfStockVisuals,
    deliveryVehicle,
    stoveFlameGroup,
    stoveFlameLight,
    stoveKnobMesh,
    patilaLiquidBodyMesh,
    patilaFrothMesh,
    patilaBubblesMesh,
    patilaIngredientsMesh,
    mortarPestleStick,
    mortarFillMesh,
    patilaVaporMesh,
    patilaVaporMat,
    pendantBulbs,
    interiorLights,
    clockHourHand,
    clockMinuteHand,
    steamMesh,
    steamOrigin,
    palmCrowns,
    vilakkuFlame,
    ceilingFanPivot,
    dispose: () => {
      disposed = true;
      if (rebatchTimer !== null) {
        clearTimeout(rebatchTimer);
        rebatchTimer = null;
      }
      shellResult.dispose();
      for (const unsub of assetListeners) unsub();
      noticeTex.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
