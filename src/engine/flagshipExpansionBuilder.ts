import * as THREE from 'three';
import type { InteractableTargetRef } from '../core/interaction';
import type { AabbCollider } from '../core/playerController';
import type { HingedDoorVisual } from './shopBuilder';
import type { RealAssetLibrary } from './assetLoader';
import type { ProceduralTextureSet } from './textures';

export interface FlagshipExpansionResult {
  groundColliders: AabbCollider[];
  upperColliders: AabbCollider[];
  dynamicDoors: {
    doorId: string;
    collider: AabbCollider;
    isUpperFloor?: boolean;
  }[];
  secondCeilingFanPivot: THREE.Object3D;
  emissiveSignMats: THREE.MeshStandardMaterial[];
  setPotatoVisibility: (playerZ: number, playerY?: number) => void;
  dispose: () => void;
}

export interface FlagshipSharedContext {
  root: THREE.Group;
  textures: ProceduralTextureSet;
  assets?: RealAssetLibrary | null;
  isLowPower?: boolean;
  hingedDoors: Map<string, HingedDoorVisual>;
  pendantBulbs: THREE.MeshStandardMaterial[];
  floorMat: THREE.MeshStandardMaterial;
  plasterMat: THREE.MeshStandardMaterial;
  teakMat: THREE.MeshStandardMaterial;
  darkTeakMat: THREE.MeshStandardMaterial;
  marbleMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  castIronMat: THREE.MeshStandardMaterial;
  terracottaMat: THREE.MeshStandardMaterial;
  glassMat: THREE.Material;
  proxyMat: THREE.MeshBasicMaterial;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  cloneForHighlight: (base: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial;
  registerInteractable: (
    key: string,
    ref: InteractableTargetRef,
    proxyMesh: THREE.Mesh,
    ringPos: [number, number, number],
    ringRadius: number,
    highlightMeshes?: THREE.Mesh[],
  ) => THREE.Mesh;
}

export function buildFlagshipExpansion(ctx: FlagshipSharedContext): FlagshipExpansionResult {
  const {
    root,
    textures,
    assets,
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
    glassMat,
    proxyMat,
    trackGeo,
    trackMat,
    cloneForHighlight,
    registerInteractable,
    isLowPower = false,
  } = ctx;

  const disposableTexs: THREE.Texture[] = [];
  const assetUnsubs: (() => void)[] = [];
  let expansionDisposed = false;

  const whenAssetReady = (key: Parameters<RealAssetLibrary['loadModel']>[0], cb: () => void) => {
    if (!assets) return;
    if (assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = assets.onModelReady((k) => {
      if (k === key) {
        cb();
        unsub();
      }
    });
    assetUnsubs.push(unsub);
    assets.loadModel(key);
  };
  const groundColliders: AabbCollider[] = [];
  const upperColliders: AabbCollider[] = [];
  const dynamicDoors: { doorId: string; collider: AabbCollider; isUpperFloor?: boolean }[] = [];
  const emissiveSignMats: THREE.MeshStandardMaterial[] = [];

  const g = new THREE.Group();
  g.name = 'ChaiEmpireFlagshipExpansion';
  root.add(g);

  const paverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3d8c6,
      map: textures.paverColor,
      bumpMap: textures.paverBump,
      bumpScale: 0.018,
      roughness: 0.84,
    }),
  );

  // Helper: build a framed multi-pane glazed window
  const buildGlazedWindow = (w: number, h: number, depth = 0.28): THREE.Group => {
    const wg = new THREE.Group();
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.07, depth + 0.08)), darkTeakMat);
    sill.position.y = -h * 0.5;
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.1, 0.07, depth + 0.04)), darkTeakMat);
    top.position.y = h * 0.5;
    const leftPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, h, depth)), darkTeakMat);
    leftPost.position.x = -w * 0.5 + 0.035;
    const rightPost = leftPost.clone();
    rightPost.position.x = w * 0.5 - 0.035;
    const centerMullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, h, depth * 0.55)), teakMat);
    const transBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.08, 0.045, depth * 0.55)), teakMat);
    transBar.position.y = h * 0.16;
    const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.1, h - 0.08, 0.03)), glassMat);
    wg.add(sill, top, leftPost, rightPost, centerMullion, transBar, pane);
    return wg;
  };

  // Helper: build an interactive hinged glass+teak door
  const buildHingedDoor = (
    doorId: string,
    pivotPos: [number, number, number],
    baseRotY: number,
    width: number,
    height: number,
    openAngle: number,
    worldCollider: AabbCollider,
    isUpperFloor = false,
    ringOffset: [number, number, number] = [0, 0.03, 0],
  ) => {
    const holder = new THREE.Group();
    holder.position.set(...pivotPos);
    holder.rotation.y = baseRotY;
    g.add(holder);

    const doorMat = cloneForHighlight(teakMat);
    const pivot = new THREE.Group();
    pivot.userData.noMerge = true;
    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, height, 0.06)), doorMat);
    leaf.position.set(width * 0.5, height * 0.5, 0);
    leaf.castShadow = !isLowPower;
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.58, height * 0.44, 0.075)), glassMat);
    win.position.set(width * 0.5, height * 0.62, 0);
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8)), brassMat);
    handle.position.set(width * 0.86, 1.05, 0.055);
    pivot.add(leaf, win, handle);
    if (!isLowPower) {
      const handleBack = handle.clone();
      handleBack.position.z = -0.055;
      pivot.add(handleBack);
    }
    holder.add(pivot);

    const proxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.14, height, 0.28)), proxyMat);
    proxy.position.set(width * 0.5, height * 0.5, 0);
    pivot.add(proxy);

    const rx = pivotPos[0] + ringOffset[0];
    const ry = pivotPos[1] + ringOffset[1];
    const rz = pivotPos[2] + ringOffset[2];

    registerInteractable(
      `door:${doorId}`,
      { kind: 'storage_door', doorId },
      proxy,
      [rx, ry, rz],
      0.56,
      [leaf],
    );

    hingedDoors.set(doorId, {
      doorId,
      pivot,
      closedAngleY: 0,
      openAngleY: openAngle,
      currentAngleY: 0,
    });

    dynamicDoors.push({ doorId, collider: worldCollider, isUpperFloor });
    return holder;
  };

  // Helper: build crisp low-poly café dining set (zero 149k-tri bloat)
  const buildTeakTableSet = (x: number, y: number, z: number, chairs = 2, withUmbrella = false): THREE.Group => {
    const tgGroup = new THREE.Group();
    tgGroup.position.set(x, y, z);

    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.05, 0.78)), teakMat);
    top.position.y = 0.74;
    top.castShadow = !isLowPower;
    top.receiveShadow = true;
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.7, 8)), castIronMat);
    ped.position.y = 0.36;
    const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.04, 0.55)), castIronMat);
    foot.position.y = 0.02;

    // Small table props: brass sugar canister, folded menu card, tissue holder, clay cup
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 8)), brassMat);
    pot.position.set(-0.2, 0.81, -0.1);
    const napkin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.06)), marbleMat);
    napkin.position.set(0.22, 0.81, 0.08);
    const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.026, 0.08, 8)), terracottaMat);
    cup.position.set(0.05, 0.8, -0.16);
    tgGroup.add(top, ped, foot, pot, napkin, cup);

    const seatGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.04, 0.38));
    const backGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.04));
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.44, 6));
    const chairOffsets: [number, number, number][] =
      chairs >= 4
        ? [
            [-0.65, 0, Math.PI / 2],
            [0.65, 0, -Math.PI / 2],
            [0, -0.58, 0],
            [0, 0.58, Math.PI],
          ]
        : [
            [-0.62, 0, Math.PI / 2],
            [0.62, 0, -Math.PI / 2],
          ];
    for (const [cx, cz, ry] of chairOffsets) {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = ry;
      const seat = new THREE.Mesh(seatGeo, teakMat);
      seat.position.y = 0.44;
      const back = new THREE.Mesh(backGeo, teakMat);
      back.position.set(0, 0.63, -0.17);
      for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
        const leg = new THREE.Mesh(legGeo, castIronMat);
        leg.position.set(lx, 0.22, lz);
        ch.add(leg);
      }
      ch.add(seat, back);
      tgGroup.add(ch);
    }

    if (withUmbrella) {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6)), brassMat);
      pole.position.y = 1.15;
      const shade = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.18, 0.45, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb84a2d, roughness: 0.72, side: THREE.DoubleSide })),
      );
      shade.position.y = 2.25;
      tgGroup.add(pole, shade);
    }

    g.add(tgGroup);
    return tgGroup;
  };

  // =========================================================================
  // 1. CORE HALL UPGRADES: GLASS SNACK CASE, EXHAUST HOOD, SINK, DUSTBIN & GLAZED FRONT WINDOWS
  // =========================================================================
  // Illuminated Glass Snack Display Case (on counter right side x=1.78, z=-1.68)
  const snackCase = new THREE.Group();
  snackCase.position.set(1.72, 0.97, -1.68);
  const caseFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.48, 0.44)), glassMat);
  caseFrame.position.y = 0.24;
  const caseBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.04, 0.46)), steelMat);
  caseBase.position.y = 0.02;
  const caseShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.02, 0.4)), steelMat);
  caseShelf.position.y = 0.24;
  const samosaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd99238, roughness: 0.74 }));
  const bunMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc4773e, roughness: 0.78 }));
  for (let i = 0; i < 4; i++) {
    const samosa = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.042, 0.068, 3)), samosaMat);
    samosa.position.set(-0.2 + i * 0.13, 0.07, 0.04);
    const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 8, 6)), bunMat);
    bun.scale.set(1.1, 0.65, 1.0);
    bun.position.set(-0.2 + i * 0.13, 0.28, -0.02);
    snackCase.add(samosa, bun);
  }
  snackCase.add(caseFrame, caseBase, caseShelf);
  g.add(snackCase);

  // Stainless Steel Exhaust Hood & Chimney Duct over Gas Stove (x=0.55, z=-1.78)
  const hood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.56, 0.44, 4)), steelMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(0.55, 2.58, -1.78);
  const duct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 1.32, 0.28)), steelMat);
  duct.position.set(0.55, 3.42, -1.78);
  g.add(hood, duct);

  // Stainless Dustbin beside Counter
  const dustbin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.15, 0.56, 12)), steelMat);
  dustbin.position.set(2.35, 0.28, -2.18);
  g.add(dustbin);
  groundColliders.push({ minX: 2.15, maxX: 2.55, minZ: -2.38, maxZ: -1.98 });

  // Framed Front Glazed Storefront Display Windows on Left & Right Front Jambs (z=3.7)
  for (const wx of [-3.8, 3.8]) {
    const win = buildGlazedWindow(2.1, 1.65, 0.3);
    win.position.set(wx, 1.85, 3.7);
    g.add(win);
  }

  // =========================================================================
  // 2. EAST INDOOR DINING WING (x: 5.4..9.4, z: -4.8..3.7)
  // =========================================================================
  const eastFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.1, 8.7)), floorMat);
  eastFloor.rotation.x = -Math.PI / 2;
  eastFloor.position.set(7.45, 0.005, -0.55);
  eastFloor.receiveShadow = true;
  g.add(eastFloor);

  // East outer wall with 2 glazed windows
  const eastWallLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.05, 8.7)), plasterMat);
  eastWallLower.position.set(9.45, 0.525, -0.55);
  const eastWallTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.15, 8.7)), plasterMat);
  eastWallTop.position.set(9.45, 3.5, -0.55);
  const eastMidBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.9, 1.8)), plasterMat);
  eastMidBack.position.set(9.45, 1.98, -4.0);
  const eastMidCenter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.9, 1.5)), plasterMat);
  eastMidCenter.position.set(9.45, 1.98, -0.55);
  const eastMidFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.9, 1.6)), plasterMat);
  eastMidFront.position.set(9.45, 1.98, 2.95);
  g.add(eastWallLower, eastWallTop, eastMidBack, eastMidCenter, eastMidFront);

  for (const wz of [-2.25, 1.25]) {
    const ew = buildGlazedWindow(1.9, 1.88, 0.28);
    ew.rotation.y = Math.PI / 2;
    ew.position.set(9.45, 1.98, wz);
    g.add(ew);
  }

  // East front wall with glazed window + East Hinged Double Entry Door (x: 6.4..7.8, z: 3.7)
  const eastFrontLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 4.08, 0.26)), plasterMat);
  eastFrontLeft.position.set(5.92, 2.04, 3.7);
  const eastFrontHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.48, 0.26)), plasterMat);
  eastFrontHeader.position.set(7.1, 3.34, 3.7);
  const eastFrontRightLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.05, 0.26)), plasterMat);
  eastFrontRightLow.position.set(8.68, 0.525, 3.7);
  const eastFrontRightTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.18, 0.26)), plasterMat);
  eastFrontRightTop.position.set(8.68, 3.49, 3.7);
  const eastFrontWin = buildGlazedWindow(1.55, 1.85, 0.28);
  eastFrontWin.position.set(8.68, 1.98, 3.7);
  g.add(eastFrontLeft, eastFrontHeader, eastFrontRightLow, eastFrontRightTop, eastFrontWin);

  buildHingedDoor(
    'east_entry_door',
    [6.42, 0, 3.7],
    0,
    1.36,
    2.55,
    -1.65,
    { minX: 6.32, maxX: 7.88, minZ: 3.55, maxZ: 3.88 },
    false,
    [0.68, 0.03, 0.35],
  );

  // East Back Wall + East Dining Furniture, Split AC & Wall Sconces
  const eastBackWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 4.08, 0.24)), plasterMat);
  eastBackWall.position.set(7.45, 2.04, -4.85);
  const eastCeiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.1, 8.7)), plasterMat);
  eastCeiling.rotation.x = Math.PI / 2;
  eastCeiling.position.set(7.45, 4.06, -0.55);
  g.add(eastBackWall, eastCeiling);

  // Split AC indoor unit + wall art in East Dining Hall
  const acUnit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.34, 0.24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.32 })),
  );
  acUnit.position.set(7.45, 3.35, -4.6);
  const artFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.95, 0.05)), darkTeakMat);
  artFrame.position.set(7.45, 2.25, -4.71);
  const artCanvas = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.22, 0.78)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xc97b3e, roughness: 0.85 })),
  );
  artCanvas.position.set(7.45, 2.25, -4.68);
  g.add(acUnit, artFrame, artCanvas);

  // Two East Dining Tables (matching SIPPING_SPOTS at x=7.35, z=1.5 and z=-2.2)
  buildTeakTableSet(8.35, 0, 1.5, 2, false);
  buildTeakTableSet(8.35, 0, -2.2, 2, false);
  groundColliders.push(
    { minX: 7.75, maxX: 9.0, minZ: 0.9, maxZ: 2.1 },
    { minX: 7.75, maxX: 9.0, minZ: -2.8, maxZ: -1.6 },
    { minX: 9.3, maxX: 9.65, minZ: -5.0, maxZ: 3.88 }, // East outer wall
    { minX: 5.4, maxX: 6.4, minZ: 3.55, maxZ: 3.88 }, // East front left jamb
    { minX: 7.82, maxX: 9.6, minZ: 3.55, maxZ: 3.88 }, // East front right jamb
    { minX: 5.45, maxX: 9.6, minZ: -5.0, maxZ: -4.65 }, // East back wall
  );

  // East Ceiling Fan
  const fan2Mount = new THREE.Group();
  fan2Mount.position.set(7.45, 3.96, -0.5);
  const fan2Pivot = new THREE.Group();
  fan2Pivot.position.y = -0.48;
  const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12)), darkTeakMat);
  fan2Pivot.add(fanHub);
  const bladeGeo2 = trackGeo(new THREE.BoxGeometry(0.52, 0.014, 0.11));
  for (let b = 0; b < 3; b++) {
    const arm = new THREE.Group();
    arm.rotation.y = (b / 3) * Math.PI * 2;
    const bl = new THREE.Mesh(bladeGeo2, darkTeakMat);
    bl.position.set(0.36, 0, 0);
    arm.add(bl);
    fan2Pivot.add(arm);
  }
  const fan2Rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.48, 6)), castIronMat);
  fan2Rod.position.y = -0.24;
  fan2Mount.add(fan2Rod, fan2Pivot);
  g.add(fan2Mount);

  // =========================================================================
  // 3. WEST COVERED PATIO, HANDWASH CORNER & WALKABLE STAIRCASE (x: -9.4..-5.4)
  // =========================================================================
  const westFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 0.08, 8.7)), paverMat);
  westFloor.position.set(-7.45, -0.04, -0.55);
  westFloor.receiveShadow = true;
  g.add(westFloor);

  // Pergola wooden rafters & stone support columns along West Patio outer edge (x=-9.25)
  for (const pz of [-4.5, -0.5, 3.5]) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 4.08, 0.26)), teakMat);
    col.position.set(-9.25, 2.04, pz);
    col.castShadow = !isLowPower;
    g.add(col);
  }
  const westLowWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 1.05, 8.4)), plasterMat);
  westLowWall.position.set(-9.3, 0.52, -0.55);
  g.add(westLowWall);
  groundColliders.push({ minX: -9.55, maxX: -9.05, minZ: -4.95, maxZ: 3.7 });

  // Side Patio Hinged Door (`patio_door`) in core left wall at x=-5.45, z=-0.6..0.5
  buildHingedDoor(
    'patio_door',
    [-5.45, 0, -0.55],
    Math.PI / 2,
    1.1,
    2.45,
    1.65,
    { minX: -5.65, maxX: -5.25, minZ: -0.65, maxZ: 0.65 },
    false,
    [-0.35, 0.03, 0.55],
  );

  // Handwash Basin & Mirror on West Patio
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(-5.85, 0, 1.75);
  const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.78, 10)), marbleMat);
  pedestal.position.y = 0.39;
  const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 12)), marbleMat);
  bowl.position.y = 0.84;
  const tap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6)), steelMat);
  tap.position.set(0.12, 0.98, 0);
  const mirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.62, 0.44)), steelMat);
  mirror.position.set(0.22, 1.48, 0);
  sinkGroup.add(pedestal, bowl, tap, mirror);
  g.add(sinkGroup);
  groundColliders.push({ minX: -6.15, maxX: -5.5, minZ: 1.45, maxZ: 2.05 });

  // Walkable Staircase rising North (-Z) from z=2.2 (y=0) to z=-3.4 (y=4.1m) at x=-8.2..-6.3
  const stepCount = 15;
  const stepGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.16, 0.42));
  for (let s = 0; s < stepCount; s++) {
    const t = (s + 0.5) / stepCount;
    const sz = 2.2 - t * 5.6;
    const sy = t * 4.1 - 0.08;
    const step = new THREE.Mesh(stepGeo, teakMat);
    step.position.set(-7.25, sy, sz);
    step.castShadow = !isLowPower;
    step.receiveShadow = true;
    g.add(step);
  }
  // Staircase handrails
  for (const rx of [-8.22, -6.28]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.06, 6.85)), brassMat);
    rail.position.set(rx, 2.85, -0.6);
    rail.rotation.x = Math.atan2(4.1, 5.6);
    g.add(rail);
  }
  // Solid under-stair storage alcove wall (prevents walking underneath upper landing)
  const underStairBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 4.0, 1.6)), plasterMat);
  underStairBlock.position.set(-7.25, 2.0, -4.1);
  g.add(underStairBlock);
  groundColliders.push(
    { minX: -8.35, maxX: -8.1, minZ: -4.85, maxZ: 2.3 },
    { minX: -6.4, maxX: -6.15, minZ: -4.85, maxZ: 2.3 },
    { minX: -8.25, maxX: -6.25, minZ: -4.85, maxZ: -3.35 },
  );

  // =========================================================================
  // 4. REAR PANTRY, STORAGE & PREP ROOM (x: -9.4..9.4, z: -8.2..-4.8)
  // =========================================================================
  const pantryFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18.8, 3.4)), floorMat);
  pantryFloor.rotation.x = -Math.PI / 2;
  pantryFloor.position.set(0, 0.005, -6.5);
  pantryFloor.receiveShadow = true;
  g.add(pantryFloor);

  // Rear exterior wall with Rear Alley Exit Door (`alley_door`) + service windows
  const rearWallLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.1, 4.08, 0.24)), plasterMat);
  rearWallLeft.position.set(-5.45, 2.04, -8.2);
  const rearWallRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 4.08, 0.24)), plasterMat);
  rearWallRight.position.set(4.65, 2.04, -8.2);
  const rearDoorHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 1.48, 0.24)), plasterMat);
  rearDoorHeader.position.set(-0.85, 3.34, -8.2);
  const pantryLeftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 4.08, 3.5)), plasterMat);
  pantryLeftWall.position.set(-9.4, 2.04, -6.5);
  const pantryRightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 4.08, 3.5)), plasterMat);
  pantryRightWall.position.set(9.4, 2.04, -6.5);
  const pantryCeiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18.8, 3.5)), plasterMat);
  pantryCeiling.rotation.x = Math.PI / 2;
  pantryCeiling.position.set(0, 4.06, -6.5);
  g.add(rearWallLeft, rearWallRight, rearDoorHeader, pantryLeftWall, pantryRightWall, pantryCeiling);

  // Rear frosted pantry windows
  for (const rwx of [-5.2, 4.5]) {
    const rw = buildGlazedWindow(2.0, 1.25, 0.26);
    rw.position.set(rwx, 2.45, -8.2);
    g.add(rw);
  }

  buildHingedDoor(
    'pantry_door',
    [-1.4, 0, -4.85],
    0,
    1.1,
    2.45,
    1.65,
    { minX: -1.5, maxX: -0.2, minZ: -5.05, maxZ: -4.65 },
    false,
    [0.55, 0.03, 0.35],
  );
  const alleyDoorHolder = buildHingedDoor(
    'alley_door',
    [-1.4, 0, -8.2],
    0,
    1.1,
    2.45,
    -1.65,
    { minX: -1.5, maxX: -0.2, minZ: -8.38, maxZ: -8.02 },
    false,
    [0.55, 0.03, -0.35],
  );

  groundColliders.push(
    { minX: -9.55, maxX: -1.45, minZ: -8.35, maxZ: -8.02 },
    { minX: -0.25, maxX: 9.55, minZ: -8.35, maxZ: -8.02 },
    { minX: -9.55, maxX: -9.2, minZ: -8.35, maxZ: -4.8 },
    { minX: 9.2, maxX: 9.55, minZ: -8.35, maxZ: -4.8 },
  );

  // Storage Racks, Gunny Tea Sacks, Milk Crates & 20L Water Dispenser inside Rear Pantry
  const sackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.92 }));
  const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a6c9e, roughness: 0.55 }));
  const waterCanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5ab2db, roughness: 0.25, transparent: true, opacity: 0.85 }));

  const rearPantryRacksGroup = new THREE.Group();
  rearPantryRacksGroup.name = 'RearPantryRacksGroup';
  g.add(rearPantryRacksGroup);

  for (const rx of [-5.8, 3.2, 6.8]) {
    const rack = new THREE.Group();
    rack.position.set(rx, 0, -7.4);
    const mountRealRack = !isLowPower || rx === 3.2;
    if (mountRealRack) rack.userData.noMerge = true;
    const fallbackParts: THREE.Object3D[] = [];
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-0.28, 0.28]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.1, 0.06)), steelMat);
        post.position.set(sx, 1.05, sz);
        rack.add(post);
        fallbackParts.push(post);
      }
    }
    for (const sy of [0.22, 1.05, 1.88]) {
      const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.04, 0.62)), teakMat);
      shelf.position.y = sy;
      rack.add(shelf);
      fallbackParts.push(shelf);
    }
    // Gunny sacks & crates
    const sack1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.36, 0.44)), sackMat);
    sack1.position.set(-0.5, 0.42, 0);
    const crate1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.42)), crateMat);
    crate1.position.set(0.45, 1.24, 0);
    rack.add(sack1, crate1);
    fallbackParts.push(sack1, crate1);
    if (mountRealRack) {
      whenAssetReady('metal_rack', () => {
        if (expansionDisposed) return;
        const realRack = assets!.instantiateStaticModel('metal_rack', {
          targetHeight: 2.02,
          castShadow: false,
          receiveShadow: true,
        });
        if (realRack) {
          realRack.scale.x *= 1.48;
          rack.add(realRack);
          for (const p of fallbackParts) p.visible = false;
        }
      });
    }
    rearPantryRacksGroup.add(rack);
    groundColliders.push({ minX: rx - 1.15, maxX: rx + 1.15, minZ: -7.75, maxZ: -7.0 });
  }

  // 20L Siruvani Water Dispenser Stand
  const dispenser = new THREE.Group();
  dispenser.position.set(1.2, 0, -5.5);
  const stand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.85, 0.42)), steelMat);
  stand.position.y = 0.425;
  const jug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.48, 12)), waterCanMat);
  jug.position.y = 1.09;
  dispenser.add(stand, jug);
  g.add(dispenser);
  groundColliders.push({ minX: 0.95, maxX: 1.45, minZ: -5.75, maxZ: -5.25 });

  // =========================================================================
  // 5. UPSTAIRS LOUNGE & OPEN ROOFTOP TERRACE (y = 4.1m)
  // =========================================================================
  const upperY = 4.1;
  // Upper slab segments (leaving stairwell opening x: -8.4..-6.15, z: -3.4..2.3 clear!)
  const mainUpperSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.6, 0.16, 12.0)), floorMat);
  mainUpperSlab.position.set(1.6, upperY - 0.08, -2.1);
  mainUpperSlab.receiveShadow = true;
  mainUpperSlab.castShadow = true;
  const westLandingSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.16, 4.9)), floorMat);
  westLandingSlab.position.set(-7.8, upperY - 0.08, -5.75);
  westLandingSlab.receiveShadow = true;
  const westFrontDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.16, 1.6)), floorMat);
  westFrontDeck.position.set(-7.8, upperY - 0.08, 3.0);
  g.add(mainUpperSlab, westLandingSlab, westFrontDeck);

  // Perimeter Rooftop Terrace Balustrade Railings (upperColliders only — never blocks ground floor!)
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.12, 1.05, 0.12));
  const addUpperRailing = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const rotY = Math.atan2(x2 - x1, z2 - z1);
    const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.08, len)), brassMat);
    topRail.position.set(midX, upperY + 1.02, midZ);
    topRail.rotation.y = rotY;
    const lowWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.42, len)), terracottaMat);
    lowWall.position.set(midX, upperY + 0.21, midZ);
    lowWall.rotation.y = rotY;
    g.add(topRail, lowWall);
    const minX = Math.min(x1, x2) - 0.15;
    const maxX = Math.max(x1, x2) + 0.15;
    const minZ = Math.min(z1, z2) - 0.15;
    const maxZ = Math.max(z1, z2) + 0.15;
    upperColliders.push({ minX, maxX, minZ, maxZ });
  };

  addUpperRailing(-9.2, 3.7, 9.2, 3.7); // Front overlook
  addUpperRailing(9.2, -8.0, 9.2, 3.7); // East overlook
  addUpperRailing(-9.2, -8.0, 9.2, -8.0); // Rear overlook
  addUpperRailing(-9.2, -8.0, -9.2, 3.7); // West overlook
  // Stairwell safety railing on upper floor around stairwell opening
  addUpperRailing(-6.15, -3.4, -6.15, 2.3);
  addUpperRailing(-8.4, 2.3, -6.15, 2.3);

  // Upstairs Covered Lounge Room (x: -5.4..3.6, z: -7.8..-1.4)
  const loungeFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.0, 6.4)), floorMat);
  loungeFloor.rotation.x = -Math.PI / 2;
  loungeFloor.position.set(-0.9, upperY + 0.01, -4.6);
  const loungeRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.28, 6.8)), terracottaMat);
  loungeRoof.position.set(-0.9, upperY + 3.4, -4.6);
  loungeRoof.castShadow = true;
  const lBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.0, 3.3, 0.22)), plasterMat);
  lBack.position.set(-0.9, upperY + 1.65, -7.75);
  const lLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.3, 6.4)), plasterMat);
  lLeft.position.set(-5.35, upperY + 1.65, -4.6);
  const lRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.3, 6.4)), plasterMat);
  lRight.position.set(3.55, upperY + 1.65, -4.6);
  const lFrontL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 3.3, 0.22)), plasterMat);
  lFrontL.position.set(-3.65, upperY + 1.65, -1.4);
  const lFrontR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 3.3, 0.22)), plasterMat);
  lFrontR.position.set(1.45, upperY + 1.65, -1.4);
  const lFrontHdr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.85, 0.22)), plasterMat);
  lFrontHdr.position.set(-1.3, upperY + 2.88, -1.4);
  g.add(loungeFloor, loungeRoof, lBack, lLeft, lRight, lFrontL, lFrontR, lFrontHdr);

  // Upstairs Terrace Door (`terrace_door`)
  const terraceDoorHolder = buildHingedDoor(
    'terrace_door',
    [-1.95, upperY, -1.4],
    0,
    1.25,
    2.4,
    1.65,
    { minX: -2.0, maxX: -0.65, minZ: -1.58, maxZ: -1.22 },
    true,
    [0.62, 0.03, 0.35],
  );

  // Panoramic glazed windows on Upstairs Lounge
  const upWinF = buildGlazedWindow(2.5, 1.5, 0.26);
  upWinF.position.set(1.45, upperY + 1.7, -1.4);
  const upWinR = buildGlazedWindow(2.6, 1.5, 0.26);
  upWinR.rotation.y = Math.PI / 2;
  upWinR.position.set(3.55, upperY + 1.7, -4.6);
  g.add(upWinF, upWinR);

  // Lounge Sofa Booth + Coffee Table
  const sofaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3424, roughness: 0.78 }));
  const sofaSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.45, 0.82)), sofaMat);
  sofaSeat.position.set(-1.0, upperY + 0.23, -6.9);
  const sofaBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.65, 0.18)), sofaMat);
  sofaBack.position.set(-1.0, upperY + 0.68, -7.24);
  const coffeeTbl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.42, 0.7)), teakMat);
  coffeeTbl.position.set(-1.0, upperY + 0.21, -5.85);
  g.add(sofaSeat, sofaBack, coffeeTbl);

  upperColliders.push(
    { minX: -5.45, maxX: 3.65, minZ: -7.9, maxZ: -7.55 },
    { minX: -5.5, maxX: -5.2, minZ: -7.8, maxZ: -1.35 },
    { minX: 3.4, maxX: 3.7, minZ: -7.8, maxZ: -1.35 },
    { minX: -5.4, maxX: -1.98, minZ: -1.55, maxZ: -1.25 },
    { minX: -0.68, maxX: 3.65, minZ: -1.55, maxZ: -1.25 },
    { minX: -2.35, maxX: 0.35, minZ: -7.35, maxZ: -5.45 },
  );

  // Open Rooftop Terrace Tables with Shade Umbrellas (x: 5.5..7.5 and -2.5..3.0)
  for (const [tx, tz] of [
    [6.4, 1.2],
    [6.4, -3.5],
    [1.8, 1.4],
  ]) {
    buildTeakTableSet(tx, upperY, tz, 4, true);
    upperColliders.push({ minX: tx - 0.75, maxX: tx + 0.75, minZ: tz - 0.75, maxZ: tz + 0.75 });
  }

  // Rooftop Sintex Water Tank & AC Outdoor Condenser on Lounge Roof
  const waterTank = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 1.32, 12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x182128, roughness: 0.5 })),
  );
  waterTank.position.set(-3.8, upperY + 4.2, -6.2);
  const acOut = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.82, 0.58, 0.32)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.48 })),
  );
  acOut.position.set(2.4, upperY + 3.85, -6.8);
  g.add(waterTank, acOut);

  // Warm Rooftop String Festoon Bulbs
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.06, 6, 6));
  const festoonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffb14a,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  pendantBulbs.push(festoonMat);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const bx = -4.5 + t * 13.0;
    const bz = -1.2 + Math.sin(t * Math.PI) * 3.8;
    const b = new THREE.Mesh(bulbGeo, festoonMat);
    b.position.set(bx, upperY + 2.85 - Math.sin(t * Math.PI) * 0.28, bz);
    g.add(b);
  }

  // Grand Illuminated "CHAI EMPIRE" Rooftop Marquee Signboard (visible down Kovai Grand Avenue!)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 768;
  signCanvas.height = 160;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#1b110b';
  sctx.fillRect(0, 0, 768, 160);
  sctx.strokeStyle = '#f2b84b';
  sctx.lineWidth = 8;
  sctx.strokeRect(8, 8, 752, 144);
  sctx.fillStyle = '#ffdf8e';
  sctx.font = 'bold 64px Georgia, serif';
  sctx.textAlign = 'center';
  sctx.fillText('CHAI EMPIRE', 384, 88);
  sctx.fillStyle = '#8adbc4';
  sctx.font = 'bold 24px sans-serif';
  sctx.fillText('HERITAGE TEA HOUSE · ROOFTOP LOUNGE · EST. 1998', 384, 132);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  disposableTexs.push(signTex);

  const marqueeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffd27a,
      emissiveMap: signTex,
      emissiveIntensity: 0.45,
      roughness: 0.36,
    }),
  );
  emissiveSignMats.push(marqueeMat);
  const marqueeBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.45, 0.22)), darkTeakMat);
  marqueeBox.position.set(-0.9, upperY + 4.35, -1.28);
  const marqueeFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.5, 1.28)), marqueeMat);
  marqueeFace.position.set(-0.9, upperY + 4.35, -1.16);
  g.add(marqueeBox, marqueeFace);

  fan2Pivot.userData.noMerge = true;

  if (isLowPower) {
    rearPantryRacksGroup.visible = false;
    alleyDoorHolder.visible = false;
    terraceDoorHolder.visible = false;
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.receiveShadow = true;
        if (m !== mainUpperSlab && m !== loungeRoof) m.castShadow = false;
      }
    });
  }

  return {
    groundColliders,
    upperColliders,
    dynamicDoors,
    secondCeilingFanPivot: fan2Pivot,
    emissiveSignMats,
    setPotatoVisibility: (playerZ: number, playerY = 0) => {
      if (isLowPower) {
        const inRear = playerZ < -1.8;
        rearPantryRacksGroup.visible = inRear;
        alleyDoorHolder.visible = inRear;
        terraceDoorHolder.visible = playerY >= 2.2;
      }
    },
    dispose: () => {
      expansionDisposed = true;
      for (const u of assetUnsubs) u();
      for (const t of disposableTexs) t.dispose();
    },
  };
}
