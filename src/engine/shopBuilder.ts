import * as THREE from 'three';
import type { InteractableTargetRef } from '../core/interaction';
import {
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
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
  upperColliders: ColliderBox[];
  dynamicDoors: { doorId: string; collider: ColliderBox; isUpperFloor?: boolean }[];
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
  patilaFrothMesh: THREE.Mesh;
  patilaVaporMesh: THREE.InstancedMesh;
  patilaVaporMat: THREE.MeshBasicMaterial;
  pendantBulbs: THREE.MeshStandardMaterial[];
  pendantLights: THREE.PointLight[];
  clockHourHand: THREE.Object3D;
  clockMinuteHand: THREE.Object3D;
  steamMesh: THREE.InstancedMesh;
  steamOrigin: THREE.Vector3;
  palmCrowns: THREE.Object3D[];
  vilakkuFlame: THREE.Mesh;
  ceilingFanPivot: THREE.Object3D;
  secondCeilingFanPivot: THREE.Object3D;
  setPlayerPositionForVisibility?: (playerZ: number, playerY?: number) => void;
  dispose: () => void;
}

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
  const pendantLights: THREE.PointLight[] = [];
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
        key === 'lpg_cylinder' ||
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

  // Shared PBR Materials with calibrated roughness & metalness contrast
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6dcd0,
      map: textures.floorColor,
      bumpMap: textures.floorBump,
      bumpScale: 0.015,
      roughness: 0.68,
      metalness: 0.03,
    }),
  );

  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4bfa2,
      map: textures.plasterColor,
      bumpMap: textures.plasterBump,
      bumpScale: 0.02,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const teakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.teakColor,
      bumpMap: textures.teakBump,
      bumpScale: 0.015,
      roughness: 0.48,
      metalness: 0.06,
    }),
  );

  const darkTeakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x351f13,
      bumpMap: textures.teakBump,
      bumpScale: 0.012,
      roughness: 0.54,
      metalness: 0.05,
    }),
  );

  const marbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbcb09b,
      roughness: 0.45,
      metalness: 0.03,
    }),
  );

  const tileApronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tileApronColor,
      roughness: 0.35,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xd9a13b,
          bumpMap: textures.brassBump,
          bumpScale: 0.018,
          roughness: 0.24,
          metalness: 0.88,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xd9a13b,
          bumpMap: textures.brassBump,
          bumpScale: 0.018,
          roughness: 0.22,
          metalness: 0.9,
          clearcoat: 0.35,
          clearcoatRoughness: 0.2,
          anisotropy: 0.55,
        }),
  );

  const copperMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xb86239,
          bumpMap: textures.brassBump,
          bumpScale: 0.015,
          roughness: 0.28,
          metalness: 0.84,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xb86239,
          bumpMap: textures.brassBump,
          bumpScale: 0.015,
          roughness: 0.26,
          metalness: 0.86,
          clearcoat: 0.28,
          clearcoatRoughness: 0.25,
          anisotropy: 0.5,
        }),
  );

  const steelMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0xd2d6da,
          roughness: 0.25,
          metalness: 0.9,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xd2d6da,
          roughness: 0.22,
          metalness: 0.92,
          anisotropy: 0.65,
          clearcoat: 0.2,
        }),
  );

  const castIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262424,
      roughness: 0.72,
      metalness: 0.45,
    }),
  );

  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb45b38,
      bumpMap: textures.plasterBump,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );

  const shutterGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x254c44,
      bumpMap: textures.shutterBump,
      bumpScale: 0.028,
      roughness: 0.46,
      metalness: 0.42,
    }),
  );

  const fridgeBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e4a44,
      roughness: 0.32,
      metalness: 0.28,
    }),
  );

  const fridgeInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd2e4e1,
      emissive: 0x5c9691,
      emissiveIntensity: 0.07,
      roughness: 0.52,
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

  const addContactShadow = (x: number, z: number, rx: number, rz: number, y = 0.012) => {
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

  // Clone material for per-object emissive highlighting so highlighting one cup doesn't tint every prop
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
  // 1. ARCHITECTURAL SHELL (ENLARGED REAL-WORLD SHOP + VERANDA + AVENUE)
  // =========================================================================
  const interiorFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.0, 8.7)), floorMat);
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.set(0, 0.004, -0.55);
  interiorFloor.receiveShadow = true;
  root.add(interiorFloor);

  const verandaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xebe3d5,
      map: textures.paverColor,
      bumpMap: textures.paverBump,
      bumpScale: 0.018,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const veranda = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.8, 0.12, 3.0)), verandaMat);
  veranda.position.set(0, -0.075, 5.15);
  veranda.receiveShadow = true;
  root.add(veranda);

  // Clean stone-paved rear service walkway strictly inside Chai Empire plot (never overlaps surrounding roads)
  const alleyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8f8272, roughness: 0.9, metalness: 0.02 }),
  );
  const rearLane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(21.2, 3.2)), alleyMat);
  rearLane.rotation.x = -Math.PI / 2;
  rearLane.position.set(0, -0.048, -9.8);
  rearLane.receiveShadow = true;
  root.add(rearLane);

  const wallHeight = 4.08;
  // Core wall colliders leaving real openings for Rear Pantry Door (x: -1.4..-0.3), West Patio Door (z: -0.6..0.5),
  // East Dining Archway (z: -3.2..-0.4), and Front Rolling Shutter (x: -2.0..2.0)
  colliders.push(
    { minX: -5.65, maxX: -1.45, minZ: -5.05, maxZ: -4.65 }, // Back wall left of pantry door
    { minX: -0.25, maxX: 5.65, minZ: -5.05, maxZ: -4.65 }, // Back wall right of pantry door
    { minX: -5.65, maxX: -5.25, minZ: -5.05, maxZ: -0.65 }, // Left wall back of patio door
    { minX: -5.65, maxX: -5.25, minZ: 0.55, maxZ: 3.85 }, // Left wall front of patio door
    { minX: 5.25, maxX: 5.65, minZ: -5.05, maxZ: -3.25 }, // Right wall back of east archway
    { minX: 5.25, maxX: 5.65, minZ: -0.35, maxZ: 3.85 }, // Right wall front of east archway
    { minX: -5.65, maxX: -2.05, minZ: 3.54, maxZ: 3.88 }, // Front left jamb
    { minX: 2.05, maxX: 5.65, minZ: 3.54, maxZ: 3.88 }, // Front right jamb
  );

  // Back wall split around Rear Pantry Service Door (x: -1.4..-0.3)
  const backWallL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.15, wallHeight, 0.24)), plasterMat);
  backWallL.position.set(-3.48, wallHeight / 2, -4.85);
  const backWallR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.85, wallHeight, 0.24)), plasterMat);
  backWallR.position.set(2.62, wallHeight / 2, -4.85);
  const backDoorHdr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.55, 0.24)), plasterMat);
  backDoorHdr.position.set(-0.85, 3.3, -4.85);
  enableShadow(backWallL, true, true);
  enableShadow(backWallR, true, true);
  root.add(backWallL, backWallR, backDoorHdr);

  const backWainscotL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.9, 1.15, 0.06)), teakMat);
  backWainscotL.position.set(-3.45, 0.575, -4.71);
  const backWainscotR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 1.15, 0.06)), teakMat);
  backWainscotR.position.set(2.6, 0.575, -4.71);
  root.add(backWainscotL, backWainscotR);

  // Left wall split around West Patio Hinged Door (z: -0.6..0.5)
  const leftWallBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, wallHeight, 4.3)), plasterMat);
  leftWallBack.position.set(-5.45, wallHeight / 2, -2.75);
  const leftWallFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, wallHeight, 3.3)), plasterMat);
  leftWallFront.position.set(-5.45, wallHeight / 2, 2.2);
  const leftDoorHdr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.55, 1.2)), plasterMat);
  leftDoorHdr.position.set(-5.45, 3.3, -0.05);
  enableShadow(leftWallBack, true, true);
  enableShadow(leftWallFront, true, true);
  root.add(leftWallBack, leftWallFront, leftDoorHdr);

  const leftWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.15, 4.1)), teakMat);
  leftWainscot.position.set(-5.3, 0.575, -2.75);
  root.add(leftWainscot);

  // Right partition between Core Hall and East Dining Hall: wide open archway (z: -3.2..-0.4) + glazed pass-through window (z: -0.4..1.6)
  const rightWallBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, wallHeight, 1.75)), plasterMat);
  rightWallBack.position.set(5.45, wallHeight / 2, -4.05);
  const rightArchHdr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.25, 2.9)), plasterMat);
  rightArchHdr.position.set(5.45, 3.45, -1.8);
  const rightWinLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.18, 2.4)), plasterMat);
  rightWinLow.position.set(5.45, 0.59, 0.6);
  const rightWinTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.08, 2.4)), plasterMat);
  rightWinTop.position.set(5.45, 3.54, 0.6);
  const rightWallFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, wallHeight, 2.15)), plasterMat);
  rightWallFront.position.set(5.45, wallHeight / 2, 2.75);
  enableShadow(rightWallBack, true, true);
  enableShadow(rightWinLow, true, true);
  enableShadow(rightWallFront, true, true);
  root.add(rightWallBack, rightArchHdr, rightWinLow, rightWinTop, rightWallFront);

  const winFrame = new THREE.Group();
  winFrame.position.set(5.45, 2.08, 0.6);
  const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 2.4)), darkTeakMat);
  sill.position.y = -0.9;
  const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 2.4)), darkTeakMat);
  header.position.y = 0.9;
  const passGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 1.72, 2.25)), jarGlassMat);
  winFrame.add(sill, header, passGlass);
  root.add(winFrame);

  // Front Left & Right Jambs carved with real open Glazed Window bays (window frames added by flagshipExpansion)
  for (const fx of [-3.8, 3.8]) {
    const low = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.02, 0.28)), plasterMat);
    low.position.set(fx, 0.51, 3.7);
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.4, 0.28)), plasterMat);
    top.position.set(fx, 3.38, 3.7);
    const sideIn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.7, 0.28)), plasterMat);
    sideIn.position.set(fx + (fx < 0 ? 1.38 : -1.38), 1.85, 3.7);
    const sideOut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.7, 0.28)), plasterMat);
    sideOut.position.set(fx + (fx < 0 ? -1.38 : 1.38), 1.85, 3.7);
    enableShadow(low, true, true);
    enableShadow(top, true, true);
    root.add(low, top, sideIn, sideOut);
  }
  const frontHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.26, 0.28)), plasterMat);
  frontHeader.position.set(0, 3.45, 3.7);
  enableShadow(frontHeader, true, true);
  root.add(frontHeader);

  const shutterBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.35, 0.36, 0.38)), shutterGreenMat);
  shutterBox.position.set(0, 2.95, 3.76);
  const shutterLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.28, 0.05, 0.06)), brassMat);
  shutterLip.position.set(0, 2.75, 3.72);
  root.add(shutterBox, shutterLip);

  // Interactive Corrugated Steel Rolling Shop Shutter Door (starts closed; rolls up to open day)
  const shutterCurtainPivot = new THREE.Group();
  shutterCurtainPivot.position.set(0, 2.76, 3.72);

  const shutterPanelMat = cloneForHighlight(shutterGreenMat);
  const shutterSheet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.24, 2.78, 0.045)),
    shutterPanelMat,
  );
  shutterSheet.position.set(0, -1.39, 0);
  shutterCurtainPivot.add(shutterSheet);

  const slatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d3f38,
      roughness: 0.44,
      metalness: 0.55,
    }),
  );
  const slatGeo = trackGeo(new THREE.BoxGeometry(4.22, 0.042, 0.072));
  for (let i = 0; i < 15; i++) {
    const slat = new THREE.Mesh(slatGeo, slatMat);
    slat.position.set(0, -0.14 - i * 0.175, 0.008);
    shutterCurtainPivot.add(slat);
  }

  // Side guide rails fixed to left and right jambs
  const guideRailGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.8, 0.12));
  const leftGuide = new THREE.Mesh(guideRailGeo, castIronMat);
  leftGuide.position.set(-2.12, 1.4, 3.73);
  const rightGuide = new THREE.Mesh(guideRailGeo, castIronMat);
  rightGuide.position.set(2.12, 1.4, 3.73);
  root.add(leftGuide, rightGuide);

  // Eye-level painted notice plaque on the exterior face of the closed shutter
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
    nctx.font = 'bold 42px Georgia, serif';
    nctx.textAlign = 'center';
    nctx.fillText('SHOP CLOSED', 256, 78);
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
      roughness: 0.42,
      metalness: 0.12,
      emissive: 0x2a1c0a,
      emissiveIntensity: 0.35,
    }),
  );
  const noticePlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.7, 0.03)), noticeMat);
  noticePlaque.position.set(0, -1.24, 0.056);
  shutterCurtainPivot.add(noticePlaque);
  enableShadow(shutterCurtainPivot, true, true);
  root.add(shutterCurtainPivot);

  // Heavy bottom brass lock bar + pull handles (translates upward cleanly without squashing)
  const shutterBottomBar = new THREE.Group();
  shutterBottomBar.position.set(0, 0.06, 3.74);
  const lockBarMat = cloneForHighlight(brassMat);
  const lockBarMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.24, 0.11, 0.09)), lockBarMat);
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

  // Raycast proxy covering the closed shutter doorway
  const shutterProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.22, 2.74, 0.28)), proxyMat);
  shutterProxy.position.set(0, 1.38, 3.78);
  root.add(shutterProxy);
  registerInteractable(
    'door:shop_shutter',
    { kind: 'shop_shutter' },
    shutterProxy,
    [0, 0.03, 4.18],
    0.85,
    [shutterSheet, lockBarMesh],
  );

  const shopShutter: ShopShutterVisual = {
    curtainPivot: shutterCurtainPivot,
    bottomBar: shutterBottomBar,
    proxyMesh: shutterProxy,
    openProgress: 0,
  };

  // Grand veranda overhang spanning the flagship facade (x: -10..10)
  const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.0, 0.14, 2.7)), terracottaMat);
  canopy.position.set(0, 3.55, 4.95);
  canopy.rotation.x = 0.22;
  enableShadow(canopy, true, true);
  root.add(canopy);

  for (const px of [-9.4, -5.0, 5.0, 9.4]) {
    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(px, -0.02, 5.9);
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.32)), marbleMat);
    base.position.y = 0.11;
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.12, 0.18)), teakMat);
    shaft.position.y = 1.72;
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.14, 0.3)), darkTeakMat);
    cap.position.y = 3.28;
    pillarGroup.add(base, shaft, cap);
    enableShadow(pillarGroup, true, true);
    root.add(pillarGroup);
    addContactShadow(px, 5.9, 0.35, 0.35, -0.01);
    colliders.push({ minX: px - 0.2, maxX: px + 0.2, minZ: 5.7, maxZ: 6.1 });
  }

  // Potted terracotta veranda planters with lush multi-frond South Indian hibiscus plants
  const plantLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a693d, roughness: 0.64, side: THREE.DoubleSide }));
  const plantLeafLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3d844b, roughness: 0.6, side: THREE.DoubleSide }));
  const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 }));
  const blossomMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6532c, roughness: 0.55 }));
  const stamenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.5 }));
  const frondBladeGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.34, 5));
  frondBladeGeo.scale(1.0, 1.0, 0.18);
  frondBladeGeo.translate(0, 0.17, 0);
  for (const fx of [-3.68, 3.68]) {
    const planter = new THREE.Group();
    planter.position.set(fx, -0.02, 4.28);
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.42, 16)), terracottaMat);
    pot.position.y = 0.21;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.026, 8, 18)), terracottaMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.41;
    const soil = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.22, 14)), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.39;
    planter.add(pot, rim, soil);

    // Layered arching botanical fronds radiating organically from the pot
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 9 : 7;
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + ring * 0.38;
        const leafPivot = new THREE.Group();
        leafPivot.position.set(Math.cos(ang) * (0.04 + ring * 0.03), 0.38 + ring * 0.06, Math.sin(ang) * (0.04 + ring * 0.03));
        leafPivot.rotation.y = -ang;
        leafPivot.rotation.z = ring === 0 ? -(0.62 + (k % 3) * 0.14) : -(0.24 + (k % 2) * 0.14);
        const blade = new THREE.Mesh(frondBladeGeo, (k + ring) % 2 === 0 ? plantLeafMat : plantLeafLightMat);
        blade.scale.setScalar(ring === 0 ? 1.08 : 0.88);
        leafPivot.add(blade);
        planter.add(leafPivot);
      }
    }

    // Small tropical hibiscus blooms peeking out of the foliage
    const bloomCoords: [number, number, number][] = [
      [-0.1, 0.68, 0.13],
      [0.14, 0.62, 0.07],
      [0.02, 0.72, -0.09],
    ];
    for (const [bx, by, bz] of bloomCoords) {
      const petal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.014, 0.022, 7)), blossomMat);
      petal.position.set(bx, by, bz);
      petal.rotation.set(0.45, bx * 4, -bz * 3);
      const center = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.012, 6, 6)), stamenMat);
      center.position.set(bx, by + 0.012, bz);
      planter.add(petal, center);
    }

    root.add(planter);
    colliders.push({ minX: fx - 0.26, maxX: fx + 0.26, minZ: 4.02, maxZ: 4.54 });
  }

  // Traditional South Indian Marigold & Mango-Leaf Toran draped cleanly across the shop entrance lintel
  const toranGroup = new THREE.Group();
  const marigoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea8318, roughness: 0.72 }));
  const marigoldGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4bc28, roughness: 0.68 }));
  const mangoLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x296633, roughness: 0.58 }));
  const flowerGeo = trackGeo(new THREE.SphereGeometry(0.032, 8, 6));
  const leafGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.115, 5));
  leafGeo.scale(1.0, 1.0, 0.22);
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const x = -2.04 + t * 4.08;
    const sag = Math.sin(t * Math.PI) * 0.11;
    const y = 2.88 - sag;
    const flower = new THREE.Mesh(flowerGeo, i % 2 === 0 ? marigoldMat : marigoldGoldMat);
    flower.position.set(x, y, 4.04);
    toranGroup.add(flower);
    if (i % 2 === 1) {
      const leaf = new THREE.Mesh(leafGeo, mangoLeafMat);
      leaf.rotation.x = Math.PI;
      leaf.position.set(x, y - 0.068, 4.03);
      toranGroup.add(leaf);
    }
  }
  root.add(toranGroup);

  // Hanging yellow Cavendish banana bunch on a brass hook near the front right pillar (iconic Tamil chai kadai touch!)
  const bananaGroup = new THREE.Group();
  bananaGroup.position.set(3.62, 2.38, 5.56);
  const bananaHook = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.68, 6)), castIronMat);
  bananaHook.position.y = 0.36;
  const bananaStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.022, 0.44, 8)), mangoLeafMat);
  const bananaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8be2e, roughness: 0.48 }));
  const bananaGeo = trackGeo(new THREE.CapsuleGeometry(0.016, 0.085, 4, 6));
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + row * 0.35;
      const b = new THREE.Mesh(bananaGeo, bananaMat);
      b.position.set(Math.cos(ang) * 0.068, 0.12 - row * 0.095, Math.sin(ang) * 0.068);
      b.rotation.z = Math.cos(ang) * 0.55;
      b.rotation.x = -Math.sin(ang) * 0.55;
      bananaGroup.add(b);
    }
  }
  bananaGroup.add(bananaHook, bananaStem);
  root.add(bananaGroup);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.1, 8.8)), plasterMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 4.06, -0.55);
  enableShadow(ceiling, true, true);
  root.add(ceiling);

  const rafterGeo = trackGeo(new THREE.BoxGeometry(10.9, 0.16, 0.14));
  for (let rz = -4.1; rz <= 3.2; rz += 1.46) {
    const rafter = new THREE.Mesh(rafterGeo, darkTeakMat);
    rafter.position.set(0, 3.96, rz);
    root.add(rafter);
  }

  // Authentic Rotating South Indian Brass-Trimmed Ceiling Fan
  const fanMount = new THREE.Group();
  fanMount.position.set(0, 3.96, 0.65);
  const fanRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8)), castIronMat);
  fanRod.position.y = -0.26;
  const fanCanopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.08, 12)), brassMat);
  fanCanopy.position.y = -0.04;
  const ceilingFanPivot = new THREE.Group();
  ceilingFanPivot.position.y = -0.52;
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
  // 2. HANGING BRASS PENDANT LAMPS
  // =========================================================================
  const lampPositions: [number, number][] = [
    [-1.4, -1.5],
    [1.1, -1.5],
    [0.0, 1.2],
  ];
  lampPositions.forEach(([lx, lz], idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 3.96, lz);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.02, 8)), castIronMat);
    cord.position.y = -0.51;
    const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.18, 18, 1, true)), brassMat);
    shade.position.y = -1.02;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.012, 8, 20)), copperMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -1.11;

    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe4b3,
        emissive: 0xffa640,
        emissiveIntensity: 0.78,
        roughness: 0.25,
      }),
    );
    pendantBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 12, 10)), bulbMat);
    bulb.position.y = -1.08;
    lamp.add(cord, shade, rim, bulb);
    root.add(lamp);

    if (idx < 2) {
      const pt = new THREE.PointLight(0xffb45c, 0.95, 8.2, 2.0);
      pt.position.set(lx, 2.68, lz);
      root.add(pt);
      pendantLights.push(pt);
    }
  });

  // =========================================================================
  // 3. SERVING COUNTER, BRASS SAMOVAR BOILER & INTERACTIVE GAS STOVE
  // =========================================================================
  const counterGroup = new THREE.Group();
  counterGroup.position.set(-0.1, 0, -1.75);

  const counterBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 0.9, 1.05)), tileApronMat);
  counterBody.position.y = 0.45;
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.26, 0.07, 1.18)), marbleMat);
  counterTop.position.y = 0.935;
  const counterPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.06, 0.09, 1.0)), darkTeakMat);
  counterPlinth.position.y = 0.045;
  const brassRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 4.0, 10)), brassMat);
  brassRail.rotation.z = Math.PI / 2;
  brassRail.position.set(0, 0.22, 0.6);
  const glassGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.32, 0.03)), jarGlassMat);
  glassGuard.position.set(1.3, 1.13, 0.48);
  counterGroup.add(counterBody, counterTop, counterPlinth, brassRail, glassGuard);
  enableShadow(counterGroup, true, true);
  root.add(counterGroup);
  addContactShadow(-0.1, -1.75, 2.45, 0.95);
  colliders.push({ minX: -2.35, maxX: 2.15, minZ: -2.42, maxZ: -1.05 });

  // Composite Hand-Hammered Brass Samovar Boiler
  const samovarBrassMat = cloneForHighlight(brassMat);
  const samovarGroup = new THREE.Group();
  samovarGroup.position.set(-0.55, 0.97, -1.72);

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
  samovarProxy.position.set(-0.55, 1.48, -1.66);
  root.add(samovarProxy);
  registerInteractable(
    'equip:samovar_boiler',
    { kind: 'samovar_boiler' },
    samovarProxy,
    [-0.55, 0.985, -1.72],
    0.42,
    [samovarBody],
  );

  // Upgrade with Real Vintage Copper Tea Boiler 3D model when loaded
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

  // Interactive Gas Stove + Live Blue Flame Ring
  const stoveSteelMat = cloneForHighlight(steelMat);
  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(0.55, 0.97, -1.78);
  const stoveBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.1, 0.5)), stoveSteelMat);
  stoveBase.position.y = 0.05;
  const burnerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.015, 8, 18)), castIronMat);
  burnerRing.rotation.x = Math.PI / 2;
  burnerRing.position.set(0.0, 0.11, 0);
  const knob1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10)), castIronMat);
  knob1.rotation.x = Math.PI / 2;
  knob1.position.set(-0.16, 0.05, 0.26);
  const knob2 = knob1.clone();
  knob2.position.x = 0.16;

  // Blue Gas Flame Ring (toggled live via stoveBurnerOn)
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
  knobPointer.position.set(0, 0.014, 0.014);
  knob1.add(knobPointer);
  stoveGroup.add(stoveBase, burnerRing, knob1, knob2, stoveFlameGroup, stoveFlameLight);
  root.add(stoveGroup);
  const stoveKnobMesh = knob1;

  const stoveProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.22, 0.56)), proxyMat);
  stoveProxy.position.set(0.55, 1.07, -1.78);
  root.add(stoveProxy);
  registerInteractable(
    'equip:stove_burner',
    { kind: 'stove_burner' },
    stoveProxy,
    [0.55, 1.09, -1.78],
    0.22,
    [stoveBase],
  );

  // Real 3D Indian LPG Gas Cylinder + Black Rubber Gas Hose feeding the Gas Stove
  {
    const lpgMount = new THREE.Group();
    lpgMount.position.set(1.48, 0, -2.55);
    root.add(lpgMount);
    addContactShadow(1.48, -2.55, 0.28, 0.28);
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.48, 0.64, -2.55),
      new THREE.Vector3(1.32, 0.72, -2.35),
      new THREE.Vector3(0.95, 0.86, -2.14),
      new THREE.Vector3(0.72, 1.01, -1.96),
    ]);
    const hoseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.76, metalness: 0.08 }));
    const hoseMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hoseCurve, 14, 0.013, 8, false)), hoseMat);
    root.add(hoseMesh);
    whenModelReady('lpg_cylinder', () => {
      const cyl = assets!.instantiateStaticModel('lpg_cylinder', {
        targetHeight: 0.66,
        castShadow: true,
        receiveShadow: true,
      });
      if (cyl) lpgMount.add(cyl);
    });
  }

  // Decorative extra clay kulhads stacked at far right edge of counter
  const decorKulhadGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.028, 0.08, 12));
  const decorCups: [number, number, number][] = [
    [1.62, 1.01, -1.96],
    [1.72, 1.01, -1.94],
    [1.67, 1.09, -1.95],
  ];
  for (const [kx, ky, kz] of decorCups) {
    const cup = new THREE.Mesh(decorKulhadGeo, terracottaMat);
    cup.position.set(kx, ky, kz);
    root.add(cup);
  }

  // Soft Feathered Volumetric Steam Wisps above Samovar chimney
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
  const steamOrigin = new THREE.Vector3(-0.68, 1.94, -1.82);

  // =========================================================================
  // 4. DAIRY REFRIGERATOR WITH HINGED SWINGING DOOR ('fridge_door')
  // =========================================================================
  const fridgeGroup = new THREE.Group();
  fridgeGroup.name = 'ShopFridge';
  fridgeGroupRef = fridgeGroup;
  fridgeGroup.position.set(-4.82, 0, 0.45);
  // Facing +X toward the center of the shop!
  const fridgeCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 1.98, 0.96)), fridgeBodyMat);
  fridgeCabinet.position.set(-0.08, 0.99, 0);
  // Hollowed interior visual recess on +X front face
  const fridgeCavity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.56, 0.78)), fridgeInteriorMat);
  fridgeCavity.position.set(0.25, 1.02, 0);
  const fridgeShelfMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.78)), steelMat);
  fridgeShelfMid.position.set(0.16, 0.88, 0);
  const fridgeShelfTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.78)), steelMat);
  fridgeShelfTop.position.set(0.16, 1.44, 0);
  const fridgeCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.8, 0.14, 1.0)), brassMat);
  fridgeCrown.position.set(-0.06, 2.02, 0);

  // Chilled Refrigerator Inventory Visuals (3D Glass Milk Bottles + Ginger + Lemons)
  const amulTex = assets?.loadTexture('/models/textures/products/amul_taaza.jpg', true) ?? null;
  const chilledMilkPack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: amulTex,
        roughness: 0.42,
      }),
    ),
  );
  chilledMilkPack.position.set(0.16, 1.6, -0.2);
  shelfStockVisuals.push({
    ingredientId: 'fresh_milk',
    mesh: chilledMilkPack,
    baseY: 1.46,
    halfHeight: 0.14,
  });

  // Extra chilled 3D glass milk bottles on middle fridge shelf (Potato keeps hero item_milk_can inside fridge)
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

  // Hinged Glass-Front Door pivoting around left edge (+X, -Z corner)
  const fridgeDoorMat = cloneForHighlight(fridgeBodyMat);
  const fridgePivot = new THREE.Group();
  fridgePivot.position.set(0.32, 0, -0.45);

  const doorFrameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.9)), fridgeDoorMat);
  doorFrameTop.position.set(0, 1.82, 0.45);
  const doorFrameBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.24, 0.9)), fridgeDoorMat);
  doorFrameBot.position.set(0, 0.22, 0.45);
  const doorFrameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.72, 0.09)), fridgeDoorMat);
  doorFrameL.position.set(0, 1.04, 0.045);
  const doorFrameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.72, 0.09)), fridgeDoorMat);
  doorFrameR.position.set(0, 1.04, 0.855);
  const doorGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 1.42, 0.72)), jarGlassMat);
  doorGlass.position.set(0, 1.04, 0.45);
  const doorHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.48, 10)), steelMat);
  doorHandle.position.set(0.065, 1.15, 0.82);

  fridgePivot.add(doorFrameTop, doorFrameBot, doorFrameL, doorFrameR, doorGlass, doorHandle);
  fridgeGroup.add(fridgePivot);
  enableShadow(fridgeGroup, true, true);
  root.add(fridgeGroup);
  addContactShadow(-4.82, 0.45, 0.55, 0.65);
  colliders.push({ minX: -5.38, maxX: -4.28, minZ: -0.1, maxZ: 1.02 });

  const fridgeDoorProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.75, 0.92)), proxyMat);
  fridgeDoorProxy.position.set(0.04, 1.04, 0.45);
  fridgePivot.add(fridgeDoorProxy);
  registerInteractable(
    'door:fridge_door',
    { kind: 'storage_door', doorId: 'fridge_door' },
    fridgeDoorProxy,
    [-4.22, 0.025, 0.45],
    0.55,
    isSoftwareGl ? [doorFrameTop] : [doorFrameTop, doorFrameBot, doorFrameL, doorFrameR],
  );
  hingedDoors.set('fridge_door', {
    doorId: 'fridge_door',
    pivot: fridgePivot,
    closedAngleY: 0,
    openAngleY: 1.75, // Swings outward ~100 deg
    currentAngleY: 0,
  });

  // =========================================================================
  // 5. TEAKWOOD SPICE CABINET WITH HINGED DOOR ('cabinet_door')
  // =========================================================================
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(2.95, 0, -4.1);

  const cabBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.15, 0.08)), darkTeakMat);
  cabBack.position.set(0, 0.575, -0.34);
  const cabTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.07, 0.78)), marbleMat);
  cabTop.position.set(0, 1.16, 0);
  const cabBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.08, 0.72)), darkTeakMat);
  cabBot.position.set(0, 0.04, 0);
  const cabL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.12, 0.72)), teakMat);
  cabL.position.set(-0.52, 0.58, 0);
  const cabR = cabL.clone();
  cabR.position.x = 0.52;
  const cabShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.04, 0.64)), teakMat);
  cabShelf.position.set(0, 0.56, -0.02);
  cabinetGroup.add(cabBack, cabTop, cabBot, cabL, cabR, cabShelf);

  const cabDoorMat = cloneForHighlight(teakMat);
  const cabPivot = new THREE.Group();
  cabPivot.position.set(0.48, 0.08, 0.34);
  const cabDoorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 1.02, 0.055)), cabDoorMat);
  cabDoorPanel.position.set(-0.48, 0.51, 0);
  const cabKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 12, 10)), brassMat);
  cabKnob.position.set(-0.84, 0.56, 0.05);
  cabPivot.add(cabDoorPanel, cabKnob);
  cabinetGroup.add(cabPivot);
  enableShadow(cabinetGroup, true, true);
  root.add(cabinetGroup);
  addContactShadow(2.95, -4.1, 0.7, 0.55);
  colliders.push({ minX: 2.32, maxX: 3.58, minZ: -4.55, maxZ: -3.62 });

  const cabDoorProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 1.04, 0.14)), proxyMat);
  cabDoorProxy.position.set(-0.48, 0.51, 0.03);
  cabPivot.add(cabDoorProxy);

  // Authentic Whole Spice Display on Marble Top of Teak Spice Cabinet (Cinnamon, Cloves, Black Peppercorns)
  const spiceTopGroup = new THREE.Group();
  spiceTopGroup.name = 'ShopSpiceTop';
  spiceTopGroup.position.set(2.95, 1.195, -4.1);
  staticGlbMount.add(spiceTopGroup);
  mountReplacementGlb('cinnamon_sticks', spiceTopGroup, { targetMaxDim: 0.17 }, [], undefined, [-0.36, 0, 0.06], 0.42);
  mountReplacementGlb('cloves_pile', spiceTopGroup, { targetMaxDim: 0.12 }, [], undefined, [-0.08, 0, 0.12]);
  mountReplacementGlb('black_pepper', spiceTopGroup, { targetMaxDim: 0.11 }, [], undefined, [0.22, 0, 0.08]);
  registerInteractable(
    'door:cabinet_door',
    { kind: 'storage_door', doorId: 'cabinet_door' },
    cabDoorProxy,
    [2.95, 0.025, -3.52],
    0.52,
    [cabDoorPanel],
  );
  hingedDoors.set('cabinet_door', {
    doorId: 'cabinet_door',
    pivot: cabPivot,
    closedAngleY: 0,
    openAngleY: 1.72,
    currentAngleY: 0,
  });

  // =========================================================================
  // 6. PHYSICAL PLACEMENT SLOTS & PICKUPABLE OBJECTS (PHASE 2)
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

  registerSlot('slot_counter_left', [-1.72, 0.97, -1.62], 0.18);
  registerSlot('slot_counter_water', [-1.26, 0.97, -1.52], 0.18);
  registerSlot('slot_counter_sugar', [-1.26, 0.97, -1.96], 0.17);
  registerSlot('slot_counter_ginger', [-0.04, 0.97, -1.5], 0.16);
  registerSlot('slot_counter_specialty', [-0.04, 0.97, -1.96], 0.17);
  registerSlot('slot_counter_strainer', [1.02, 0.97, -1.95], 0.15);
  registerSlot('slot_counter_right', [1.28, 0.97, -1.54], 0.16);
  registerSlot('slot_counter_glass', [1.56, 0.97, -1.54], 0.15);
  registerSlot('slot_stove_burner', [0.55, 1.08, -1.78], 0.18);
  registerSlot('slot_fridge_shelf', [-4.62, 0.9, 0.45], 0.22);
  registerSlot('slot_cabinet_shelf', [2.76, 0.59, -4.06], 0.18);
  registerSlot('slot_cabinet_masala', [3.14, 0.59, -4.06], 0.18);

  // Build Multi-Part Pickupable Physical Objects (Phase 2 + Phase 3 Cooking Containers)
  // (A) Assam Tea Canister ('item_tea_tin') -> Upgraded with `tea_jar.glb`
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

  // (A3) Country Cane Sugar Jar ('item_sugar_jar') -> Upgraded with `sugar_jar.glb`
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

  // (A4) Crushed Ginger Bowl ('item_ginger_bowl') -> Real 3D `ginger_root.glb` inside brass bowl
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

  // (A5) Specialty Spice / Beverage Tin ('item_specialty_tin' — cycles Lemon/Green/Coffee/Sukku/Horlicks/Badam/Saffron)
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

  // (A6) Brass Tea Strainer ('item_tea_strainer')
  {
    const g = new THREE.Group();
    const strainerRimMat = cloneForHighlight(brassMat);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.056, 0.008, 8, 18)), strainerRimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.042;
    const meshCone = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.054, 0.045, 14, 1, true)),
      steelMat,
    );
    meshCone.rotation.x = Math.PI;
    meshCone.position.y = 0.022;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.15, 8)), darkTeakMat);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(0.12, 0.042, 0);
    g.add(ring, meshCone, stem);

    const proxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.16)), proxyMat);
    proxy.position.set(0.04, 0.06, 0);
    g.add(proxy);

    const anchor = placementSlots.get('slot_counter_strainer')!.anchorPosition;
    g.position.copy(anchor);
    enableShadow(g, true, true);
    root.add(g);

    registerInteractable('pickup:item_tea_strainer', { kind: 'pickup', itemId: 'item_tea_strainer' }, proxy, [anchor.x, anchor.y + 0.01, anchor.z], 0.14, [ring]);
    holdableProps.set('item_tea_strainer', {
      itemId: 'item_tea_strainer',
      group: g,
      proxyMesh: proxy,
      holdLocalOffset: new THREE.Vector3(0.26, -0.2, -0.46),
      holdLocalEuler: new THREE.Euler(0.16, -0.4, 0.04),
    });
  }

  // (B) Clay Kulhad Cup ('item_kulhad_cup') with live fillable chai surface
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

  // (B2) Cutting Chai Glass ('item_tea_glass') with authentic fluted glass, condensation & smudges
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

  // (C) Copper Tea Vessel / Patila ('item_copper_patila') on Gas Stove + Froth Collar + Boiling/Burn Plume
  let patilaFrothMesh!: THREE.Mesh;
  {
    const g = new THREE.Group();
    const patilaMat = cloneForHighlight(copperMat);
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.138, 0.118, 0.155, 20)), patilaMat);
    pot.position.y = 0.078;
    const lip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.138, 0.008, 8, 20)), brassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.155;
    const handleStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 8)), castIronMat);
    handleStem.rotation.z = Math.PI / 2;
    handleStem.position.set(0.22, 0.13, 0);
    const liquid = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.125, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xdca974, roughness: 0.22 })),
    );
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 0.122;
    liquid.visible = false;

    // Rising milk froth / boil-over rim collar
    patilaFrothMesh = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.122, 0.022, 8, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf7ecd7, roughness: 0.65 })),
    );
    patilaFrothMesh.rotation.x = Math.PI / 2;
    patilaFrothMesh.position.y = 0.145;
    patilaFrothMesh.visible = false;

    g.add(pot, lip, handleStem, liquid, patilaFrothMesh);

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

  // Soft Feathered Volumetric Boiling Steam / Burnt Smoke rising from Copper Patila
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

  // Customer Service Counter Bell & Brass Serving Tray ('equip:serve_bell')
  {
    const g = new THREE.Group();
    g.position.set(1.18, 0.97, -1.28);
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
    serveProxy.position.set(1.18, 1.09, -1.28);
    root.add(serveProxy);
    registerInteractable('equip:serve_bell', { kind: 'serve_bell' }, serveProxy, [1.18, 0.985, -1.28], 0.18, [tray, bellDome]);
  }

  // Brass Rinse Basin ('equip:rinse_basin') at left back edge of counter
  {
    const g = new THREE.Group();
    g.position.set(-1.82, 0.97, -2.02);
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
    tap.position.set(0, 0.11, -0.14);
    g.add(rim, waterDisc, tap);
    root.add(g);

    const rinseProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.24, 0.36)), proxyMat);
    rinseProxy.position.set(-1.82, 1.08, -2.02);
    root.add(rinseProxy);
    registerInteractable('equip:rinse_basin', { kind: 'rinse_basin' }, rinseProxy, [-1.82, 0.985, -2.02], 0.22, [rim]);
  }

  // (D) Chilled Farm Milk Bottle ('item_milk_can') inside Dairy Refrigerator -> `milk_bottle.glb`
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

  // (E) Green Cardamom Jar ('item_spice_jar') inside Teak Spice Cabinet -> `cardamom_pods.glb` inside crystal jar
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

  // (F) Whole Chai Masala Bowl ('item_masala_box') inside Teak Spice Cabinet -> `masala_bowl.glb`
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
  // 7. PHASE 1 PRESERVED STATIONS (PANTRY -> `wooden_shelf.glb` + packets/jars, LEDGER DESK, CLOCK, MENU)
  // =========================================================================
  const pantryGroup = new THREE.Group();
  pantryGroup.name = 'ShopPantry';
  pantryGroupRef = pantryGroup;
  pantryGroup.position.set(-4.88, 0, -2.2);
  pantryGroup.userData.noMerge = true;
  const pantryTeakMat = cloneForHighlight(teakMat);
  const pantryFallbackMeshes: THREE.Object3D[] = [];
  const pantryBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.25, 2.3)), darkTeakMat);
  pantryBack.position.set(-0.26, 1.125, 0);
  const pantryLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 2.25, 0.08)), pantryTeakMat);
  pantryLeft.position.set(0, 1.125, -1.12);
  const pantryRight = pantryLeft.clone();
  pantryRight.position.z = 1.12;
  const pantryCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.1, 2.42)), darkTeakMat);
  pantryCrown.position.set(0.02, 2.28, 0);
  pantryGroup.add(pantryBack, pantryLeft, pantryRight, pantryCrown);
  pantryFallbackMeshes.push(pantryBack, pantryLeft, pantryRight, pantryCrown);

  for (const sy of [0.12, 0.68, 1.24, 1.78]) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.05, 2.22)), pantryTeakMat);
    shelf.position.set(0, sy, 0);
    pantryGroup.add(shelf);
    pantryFallbackMeshes.push(shelf);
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
  const jarGlbKeys: ModelKey[] = [
    'tea_jar',
    'sugar_jar',
    'cardamom_pods',
    'tea_packet',
    'masala_bowl',
    'sugar_packet',
  ];
  const jarGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.23, 14));
  const lidGeo = trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.034, 14));
  const pantryHighlightMeshes: THREE.Mesh[] = [pantryLeft];
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 1.24 : 1.78;
    const zOff = -0.72 + (i % 3) * 0.72;
    const content = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.17, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.78 })),
    );
    content.position.set(0.04, row + 0.12, zOff);
    const jar = new THREE.Mesh(jarGeo, jarGlassMat);
    jar.position.set(0.04, row + 0.14, zOff);
    const lid = new THREE.Mesh(lidGeo, brassMat);
    lid.position.set(0.04, row + 0.27, zOff);
    pantryGroup.add(content, jar, lid);

    const stockHolder = new THREE.Group();
    stockHolder.position.set(0.06, row + 0.03, zOff);
    pantryGroup.add(stockHolder);
    const itemKey = jarGlbKeys[i];
    if (!isSoftwareGl || itemKey === 'tea_packet' || itemKey === 'sugar_packet') {
      const visualFallback: THREE.Mesh | null = null;
      mountReplacementGlb(
        itemKey,
        stockHolder,
        itemKey === 'tea_packet' || itemKey === 'sugar_packet' ? { targetHeight: 0.24 } : { targetMaxDim: 0.22 },
        [content, jar, lid],
        undefined,
        [0, 0, 0],
        Math.PI / 2,
        (inst) => {
          shelfStockVisuals.push({
            ingredientId: jarIngredientIds[i],
            mesh: inst,
            baseY: 0,
            halfHeight: 0,
          });
        },
      );
      void visualFallback;
    } else {
      shelfStockVisuals.push({
        ingredientId: jarIngredientIds[i],
        mesh: content,
        baseY: row + 0.035,
        halfHeight: 0.085,
      });
    }
  }

  // Upgrade wooden pantry shelves with prebuilt `wooden_shelf.glb` racks
  for (const sz of isSoftwareGl ? [0] : [-0.62, 0.62]) {
    mountReplacementGlb(
      'wooden_shelf',
      pantryGroup,
      { targetHeight: 2.15 },
      pantryFallbackMeshes,
      pantryHighlightMeshes,
      [-0.08, 0, sz],
      Math.PI / 2,
      (inst) => {
        if (isSoftwareGl) inst.scale.x *= 1.48;
      },
    );
  }

  // Lower Shelf Bulk Water Drum & Terracotta Packaging Stack (scale with water & clay_kulhad stock)
  const waterDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3e8fb5, roughness: 0.35 })),
  );
  waterDrum.position.set(0.04, 0.88, -0.58);
  shelfStockVisuals.push({
    ingredientId: 'water',
    mesh: waterDrum,
    baseY: 0.7,
    halfHeight: 0.18,
  });

  const kulhadCarton = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.32, 0.56)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb0683c, roughness: 0.85 })),
  );
  kulhadCarton.position.set(0.04, 0.86, 0.48);
  shelfStockVisuals.push({
    ingredientId: 'clay_kulhad',
    mesh: kulhadCarton,
    baseY: 0.7,
    halfHeight: 0.16,
  });
  pantryGroup.add(waterDrum, kulhadCarton);

  enableShadow(pantryGroup, false, true);
  root.add(pantryGroup);
  addContactShadow(-4.88, -2.2, 0.55, 1.32);
  colliders.push({ minX: -5.38, maxX: -4.4, minZ: -3.45, maxZ: -0.95 });

  const pantryProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 2.2, 2.3)), proxyMat);
  pantryProxy.position.set(-4.82, 1.22, -2.2);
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
    [-4.3, 0.025, -2.2],
    0.58,
    pantryHighlightMeshes,
  );

  // Cash Ledger Desk
  const ledgerGroup = new THREE.Group();
  ledgerGroup.position.set(4.65, 0, -1.2);
  const deskMat = cloneForHighlight(teakMat);
  const deskBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.94, 1.56)), deskMat);
  deskBody.position.y = 0.47;
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.06, 1.66)), darkTeakMat);
  deskTop.position.y = 0.97;
  const cashBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.46)), brassMat);
  cashBox.position.set(0.06, 1.08, -0.32);
  const khataBook = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.34, 0.04, 0.42)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x8a2420, roughness: 0.72 })),
  );
  khataBook.position.set(-0.08, 1.02, 0.25);
  khataBook.rotation.y = 0.14;
  const bellBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.02, 14)), castIronMat);
  bellBase.position.set(-0.24, 1.01, -0.45);
  const bellDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.05, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    brassMat,
  );
  bellDome.position.set(-0.24, 1.02, -0.45);
  const vilakkuBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.075, 0.26, 12)), brassMat);
  vilakkuBase.position.set(0.18, 1.13, 0.54);
  const vilakkuFlame = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.022, 0.065, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffc857 })),
  );
  vilakkuFlame.position.set(0.18, 1.3, 0.54);
  ledgerGroup.add(deskBody, deskTop, cashBox, khataBook, bellBase, bellDome, vilakkuBase, vilakkuFlame);
  enableShadow(ledgerGroup, true, true);
  root.add(ledgerGroup);
  addContactShadow(4.65, -1.2, 0.65, 0.98);
  colliders.push({ minX: 4.05, maxX: 5.3, minZ: -2.1, maxZ: -0.3 });

  // Real Indian Rupee Cash Bundle Pack on the Cash Ledger Desk
  whenModelReady('rupees', () => {
    const rupeeStack = assets!.instantiateStaticModel('rupees', {
      targetMaxDim: 0.24,
      rotationY: 0.32,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
    });
    if (rupeeStack) {
      rupeeStack.position.set(4.83, 1.0, -1.18);
      staticGlbMount.add(rupeeStack);
      scheduleRebatchStatic();
    }
  });

  // Real Stocked Commercial Cold-Drink Fridge (Coke, Pepsi, Sprite) + Tapri Snack Rack (Parle-G, Dark Fantasy, Maggi, Wafers)
  {
    const coldFridgeMount = new THREE.Group();
    coldFridgeMount.position.set(4.78, 0, 0.65);
    coldFridgeMount.userData.noMerge = true;
    root.add(coldFridgeMount);
    addContactShadow(4.78, 0.65, 0.55, 0.55);
    colliders.push({ minX: 4.18, maxX: 5.35, minZ: 0.12, maxZ: 1.18 });
    whenModelReady('fridge', () => {
      const fModel = assets!.instantiateStaticModel('fridge', {
        targetHeight: 1.94,
        rotationY: -Math.PI / 2,
        castShadow: true,
        receiveShadow: true,
      });
      if (fModel) {
        fModel.traverse((obj) => {
          const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m && m.name === 'Material.001') {
            m.transparent = true;
            m.opacity = 0.24;
            m.roughness = 0.12;
            m.depthWrite = false;
          }
        });
        coldFridgeMount.add(fModel);
      }
    });

    // Prebuilt 3D Tapri Bakery & Snack Display on Countertop (`biscuit_jar`, `rusk_jar`, `bread_loaf`, `parle_g_pack`)
    const snackStand = new THREE.Group();
    snackStand.name = 'ShopSnackStand';
    snackStand.position.set(1.86, 0.97, -1.26);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 8)), steelMat);
    pole.position.y = 0.34;
    const basePlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.02, 12)), castIronMat);
    basePlate.position.y = 0.01;
    snackStand.add(pole, basePlate);

    const pouchSpecs: { file: string; y: number; rotY: number; w: number; h: number }[] = [
      { file: '/models/textures/products/parle_g.jpg', y: 0.56, rotY: 0.12, w: 0.14, h: 0.18 },
      { file: '/models/textures/products/dark_fantasy.jpg', y: 0.36, rotY: -0.08, w: 0.15, h: 0.14 },
      { file: '/models/textures/products/maggi.jpg', y: 0.17, rotY: 0.16, w: 0.15, h: 0.17 },
    ];
    const fallbackPouches: THREE.Object3D[] = [pole, basePlate];
    for (const ps of pouchSpecs) {
      const pTex = assets?.loadTexture(ps.file, true) ?? null;
      const pouch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(ps.w, ps.h, 0.042)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: pTex, roughness: 0.42 })),
      );
      pouch.position.set(0, ps.y, 0.032);
      pouch.rotation.y = ps.rotY;
      snackStand.add(pouch);
      fallbackPouches.push(pouch);
    }
    enableShadow(snackStand, false, true);
    staticGlbMount.add(snackStand);

    const counterDisplay = new THREE.Group();
    counterDisplay.name = 'ShopCounterDisplay';
    counterDisplay.position.set(0, 0.97, 0);
    staticGlbMount.add(counterDisplay);
    mountReplacementGlb('parle_g_pack', snackStand, { targetMaxDim: 0.19 }, fallbackPouches, undefined, [-0.04, 0, -0.02], 0.25);
    mountReplacementGlb('biscuit_jar', counterDisplay, { targetHeight: 0.24 }, [], undefined, [1.42, 0, -2.08], 0.15);
    mountReplacementGlb('rusk_jar', counterDisplay, { targetHeight: 0.25 }, [], undefined, [1.68, 0, -2.08], -0.2);
    mountReplacementGlb('bread_loaf', counterDisplay, { targetMaxDim: 0.24 }, [], undefined, [1.86, 0, -1.84], 0.35);

    // Extra counter display `metal_rack.glb` against back-right wall (clear of cabinet & ledger desk)
    mountReplacementGlb('metal_rack', staticGlbMount, { targetHeight: 1.55 }, [], undefined, [4.45, 0, -4.2], 0, (inst) => {
      inst.name = 'ShopCounterMetalRack';
    });
    colliders.push({ minX: 3.7, maxX: 5.2, minZ: -4.55, maxZ: -3.85 });

    // Real-World Sized Individual Packaged Wafers / Chips Bags on counter right edge
    whenModelReady('wafers', () => {
      const bagParts = assets!.instantiateNormalizedParts('wafers', 3, 0.26);
      bagParts.forEach((bag, idx) => {
        bag.position.set(1.52 + idx * 0.14, 0.97, -1.32);
        bag.rotation.y = (idx - 1) * 0.22;
        root.add(bag);
      });
    });

    // Fortune Refined Oil Pouch on Pantry Lower Shelf
    const fortuneTex = assets?.loadTexture('/models/textures/products/fortune_oil.jpg', true) ?? null;
    const fortunePack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.07)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: fortuneTex, roughness: 0.38 })),
    );
    fortunePack.position.set(-4.84, 0.85, -2.2);
    fortunePack.rotation.y = Math.PI / 2;
    root.add(fortunePack);
  }

  const ledgerProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 1.35, 1.65)), proxyMat);
  ledgerProxy.position.set(4.62, 1.05, -1.2);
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
    [3.95, 0.025, -1.2],
    0.56,
    [deskBody],
  );

  // Live Analog Wall Clock
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-2.35, 2.65, -4.7);
  const clockRimMat = cloneForHighlight(brassMat);
  const clockRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.036, 12, 28)), clockRimMat);
  const clockFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.3, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd6cab3, roughness: 0.75 })),
  );
  clockFace.position.z = 0.01;
  const clockHourHand = new THREE.Group();
  clockHourHand.position.z = 0.032;
  const hourBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.16, 0.01)), castIronMat);
  hourBar.position.y = 0.065;
  clockHourHand.add(hourBar);
  const clockMinuteHand = new THREE.Group();
  clockMinuteHand.position.z = 0.04;
  const minBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.23, 0.01)), castIronMat);
  minBar.position.y = 0.095;
  clockMinuteHand.add(minBar);
  const clockPin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10)), brassMat);
  clockPin.rotation.x = Math.PI / 2;
  clockPin.position.z = 0.042;
  clockGroup.add(clockRim, clockFace, clockHourHand, clockMinuteHand, clockPin);
  root.add(clockGroup);

  const clockProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.95, 0.55)), proxyMat);
  clockProxy.position.set(-2.35, 2.65, -4.52);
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
    [-2.35, 0.025, -4.0],
    0.46,
    [clockRim],
  );

  // Coimbatore Menu Chalkboard
  const menuGroup = new THREE.Group();
  menuGroup.position.set(0.35, 2.48, -4.7);
  const menuMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4cec2,
      map: textures.chalkboardColor,
      roughness: 0.88,
      metalness: 0.01,
    }),
  );
  const menuBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.42, 0.06)), [
    darkTeakMat,
    darkTeakMat,
    darkTeakMat,
    darkTeakMat,
    menuMat,
    darkTeakMat,
  ]);
  menuGroup.add(menuBoard);
  root.add(menuGroup);

  const menuProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.5, 0.55)), proxyMat);
  menuProxy.position.set(0.35, 2.48, -4.52);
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
    [0.35, 0.025, -3.95],
    0.6,
    [],
  );

  // =========================================================================
  // 8. CUSTOMER SEATING & OUTDOOR COIMBATORE STREET SCENERY
  // =========================================================================
  const buildCafeTable = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 10)), castIronMat);
    pedestal.position.y = 0.36;
    const foot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 14)), castIronMat);
    foot.position.y = 0.02;
    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.036, 20)), steelMat);
    top.position.y = 0.74;
    const davara = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.036, 12)), brassMat);
    davara.position.set(0.08, 0.775, 0.04);
    const tumbler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.085, 12)), brassMat);
    tumbler.position.set(0.08, 0.815, 0.04);
    g.add(pedestal, foot, top, davara, tumbler);
    enableShadow(g, true, true);
    root.add(g);
    addContactShadow(x, z, 0.85, 0.65);
    // Exact footprint of pluta_table (1.8m x 1.3m) so chairs never clip walls/fridges
    colliders.push({ minX: x - 0.88, maxX: x + 0.88, minZ: z - 0.65, maxZ: z + 0.65 });

    // Low-poly teak & brass chairs flanking the cafe table (replaces heavy 149k-tri pluta_table GLB)
    const chairSeatGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.04, 0.38));
    const chairBackGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.36, 0.04));
    const chairLegGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.44, 6));
    for (const side of [-1, 1]) {
      const chair = new THREE.Group();
      chair.position.set(side * 0.62, 0, 0);
      chair.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      const cSeat = new THREE.Mesh(chairSeatGeo, teakMat);
      cSeat.position.y = 0.44;
      const cBack = new THREE.Mesh(chairBackGeo, teakMat);
      cBack.position.set(0, 0.64, -0.17);
      for (const [lx, lz] of [
        [-0.15, -0.15],
        [0.15, -0.15],
        [-0.15, 0.15],
        [0.15, 0.15],
      ]) {
        const leg = new THREE.Mesh(chairLegGeo, castIronMat);
        leg.position.set(lx, 0.22, lz);
        chair.add(leg);
      }
      chair.add(cSeat, cBack);
      enableShadow(chair, true, true);
      g.add(chair);
    }
  };
  buildCafeTable(-3.35, 2.05);
  buildCafeTable(3.35, 2.05);

  const benchGroup = new THREE.Group();
  benchGroup.position.set(-2.2, -0.02, 5.0);
  const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.07, 0.44)), teakMat);
  seat.position.y = 0.45;
  const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.26, 0.05)), teakMat);
  backrest.position.set(0, 0.78, -0.2);
  for (const bx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.38)), darkTeakMat);
    leg.position.set(bx, 0.22, 0);
    benchGroup.add(leg);
  }
  benchGroup.add(seat, backrest);
  enableShadow(benchGroup, true, true);
  root.add(benchGroup);
  addContactShadow(-2.2, 5.0, 1.0, 0.35, -0.01);
  colliders.push({ minX: -3.12, maxX: -1.28, minZ: 4.74, maxZ: 5.28 });

  // Rear neighborhood garden wall & neem-shaded back lane backdrop (behind enlarged shop & neighbors)
  const rearCompoundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbda588, roughness: 0.9 }),
  );
  const rearCompoundWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 2.2, 0.28)), rearCompoundMat);
  rearCompoundWall.position.set(0, 0.95, -13.2);
  root.add(rearCompoundWall);
  const rearCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58.2, 0.14, 0.36)), terracottaMat);
  rearCap.position.set(0, 2.1, -13.2);
  root.add(rearCap);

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
    [-10.1, 6.2, 1.0],
    [10.1, 6.2, 0.98],
    [-8.2, -10.0, 1.04],
    [8.2, -10.0, 0.96],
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

    // Gentle organic South Indian coconut trunk curvature (3 tapered segments + bark rings)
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
    // Tender green coconut cluster nestled under the fronds
    for (let c = 0; c < 5; c++) {
      const cAng = (c / 5) * Math.PI * 2;
      const nut = new THREE.Mesh(coconutGeo, coconutMat);
      nut.position.set(Math.cos(cAng) * 0.16, -0.14 - (c % 2) * 0.06, Math.sin(cAng) * 0.16);
      crown.add(nut);
    }
    // 10 gracefully arching multi-segment coconut fronds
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
  streetLamp.position.set(10.1, -0.04, 5.2);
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
  colliders.push({ minX: 9.95, maxX: 10.25, minZ: 5.05, maxZ: 5.35 });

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
  // Front driver cab (+X forward)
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

  // Rear Wholesale Cargo Bay with Milk Cans & Spice Sacks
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

  // 3 Wheels (1 front center, 2 rear axle)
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

  // Local +Z-forward sub-group aligned to +X driving direction for real 3D auto-rickshaw + seated NPC driver
  const deliveryCabGroup = new THREE.Group();
  deliveryCabGroup.rotation.y = Math.PI / 2;
  deliveryGroup.add(deliveryCabGroup);

  // Seated fallback driver (shown until rigged character GLB finishes streaming)
  const fallbackDriver = new THREE.Group();
  const driverShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x355c7d, roughness: 0.78 }));
  const driverSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b6440, roughness: 0.72 }));
  const dTorso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2)), driverShirtMat);
  dTorso.position.set(0, 0.86, 0.2);
  const dHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), driverSkinMat);
  dHead.position.set(0, 1.2, 0.22);
  fallbackDriver.add(dTorso, dHead);
  deliveryCabGroup.add(fallbackDriver);

  // Upgrade wholesale delivery vehicle with real 3D Indian Auto-Rickshaw (facing +Z inside deliveryCabGroup -> +X world)
  whenModelReady('autorikshaw', () => {
    const realAuto = assets!.instantiateStaticModel('autorikshaw', {
      targetHeight: 1.72,
      rotationY: VEHICLE_MODEL_FORWARD_YAW.autorikshaw,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
    });
    if (realAuto) {
      for (const child of [...deliveryGroup.children]) {
        if (child !== deliveryCabGroup) child.visible = false;
      }
      deliveryCabGroup.add(realAuto);
    }
  });

  // Mount real rigged Indian driver seated cleanly on the auto-rickshaw driver bench
  whenModelReady('man_kurta_2', () => {
    const driverChar = assets!.instantiateCharacter('man_kurta_2', 1.64, true);
    if (driverChar) {
      driverChar.root.position.set(0, -0.27, 0.14);
      poseSeatedDriverCharacter(driverChar, 'auto');
      fallbackDriver.visible = false;
      deliveryCabGroup.add(driverChar.root);
    }
  });

  const deliveryVehicle: DeliveryVehicleVisual = {
    group: deliveryGroup,
    wheels: deliveryWheels,
  };

  // Build Expanded Multi-Wing & 2nd-Floor Flagship Architecture (East Dining, West Patio & Stairs, Rear Pantry, Rooftop Terrace)
  const expansion = buildFlagshipExpansion({
    root,
    textures,
    assets,
    isLowPower: isSoftwareGl,
    hingedDoors,
    pendantBulbs,
    floorMat,
    plasterMat,
    teakMat,
    darkTeakMat,
    marbleMat,
    brassMat,
    steelMat,
    castIronMat,
    terracottaMat,
    glassMat: jarGlassMat,
    proxyMat,
    trackGeo,
    trackMat,
    cloneForHighlight,
    registerInteractable,
  });
  colliders.push(...expansion.groundColliders);

  // Compact sub-batches on hinged doors, ceiling fans, shutter slats & small tabletop holdables
  for (const dynGroup of [shutterCurtainPivot, shutterBottomBar, ceilingFanPivot, expansion.secondCeilingFanPivot, ...palmCrowns]) {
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
  for (const fanPivot of [ceilingFanPivot, expansion.secondCeilingFanPivot]) {
    const prevNoMerge = fanPivot.userData.noMerge;
    fanPivot.userData.noMerge = false;
    const fBatch = mergeStaticMeshesWithVertexColors(fanPivot, disposableMats, 0, isSoftwareGl);
    fanPivot.userData.noMerge = prevNoMerge;
    disposableGeos.push(...fBatch.createdGeos);
  }
  // Indoor shelves, bottles, shutter slats & floor stools do not need shadow-map passes
  for (const obj of [shutterCurtainPivot, ceilingFanPivot, expansion.secondCeilingFanPivot]) {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) c.castShadow = false;
    });
  }

  // Preserve dynamic, hinged, animated, holdable & interactive nodes; batch static architecture into 1 draw per material
  const preserveDynamic: THREE.Object3D[] = [
    shutterCurtainPivot,
    shutterBottomBar,
    ceilingFanPivot,
    expansion.secondCeilingFanPivot,
    stoveFlameGroup,
    stoveKnobMesh,
    patilaFrothMesh,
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

  // On low-power/Potato GPUs, strip shadow casting from small/medium pre-merge furniture & props BEFORE batching
  // so small props merge cleanly with interior geometry and skip redundant shadow-map passes.
  if (isSoftwareGl) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.receiveShadow = true;
      if (!mesh.castShadow) return;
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
    upperColliders: expansion.upperColliders,
    dynamicDoors: expansion.dynamicDoors,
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
    patilaFrothMesh,
    patilaVaporMesh,
    patilaVaporMat,
    pendantBulbs,
    pendantLights,
    clockHourHand,
    clockMinuteHand,
    steamMesh,
    steamOrigin,
    palmCrowns,
    vilakkuFlame,
    ceilingFanPivot,
    secondCeilingFanPivot: expansion.secondCeilingFanPivot,
    setPlayerPositionForVisibility: expansion.setPotatoVisibility,
    dispose: () => {
      disposed = true;
      if (rebatchTimer !== null) {
        clearTimeout(rebatchTimer);
        rebatchTimer = null;
      }
      expansion.dispose();
      for (const unsub of assetListeners) unsub();
      noticeTex.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
