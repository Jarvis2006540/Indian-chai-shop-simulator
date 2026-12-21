import * as THREE from 'three';
import type { InteractableTargetRef } from '../core/interaction';
import type { AabbCollider } from '../core/playerController';
import type { RealAssetLibrary } from './assetLoader';
import type { HingedDoorVisual } from './shopBuilder';
import type { ProceduralTextureSet } from './textures';

/**
 * World-space offset placing `chai-adda-shop.glb` squarely onto the flagship plot
 * facing +Z onto Grand Avenue without overhanging road asphalt.
 */
export const CHAI_ADDA_WORLD_OFFSET = { x: 0, y: -0.02, z: -0.65 } as const;

export interface ChaiAddaShellResult {
  colliders: AabbCollider[];
  dynamicDoors: { doorId: string; collider: AabbCollider }[];
  dispose: () => void;
}

export interface ChaiAddaShellContext {
  root: THREE.Group;
  textures: ProceduralTextureSet;
  assets?: RealAssetLibrary | null;
  isLowPower?: boolean;
  hingedDoors: Map<string, HingedDoorVisual>;
  pendantBulbs: THREE.MeshStandardMaterial[];
  floorMat: THREE.MeshStandardMaterial;
  teakMat: THREE.MeshStandardMaterial;
  darkTeakMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  terracottaMat: THREE.MeshStandardMaterial;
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

// Local GLB XZ coordinates of baked static mannequin figures inside chai-adda-shop.glb
const BAKED_MANNEQUIN_CENTERS: readonly [number, number][] = [
  [-2.7, -0.7],
  [2.18, -3.67],
  [4.38, -3.67],
  [6.26, -0.23],
  [-3.03, 1.72],
  [-1.2, 1.98],
  [6.7, 5.3],
];

const _filterBox = new THREE.Box3();
const _filterSize = new THREE.Vector3();
const _filterCenter = new THREE.Vector3();

function stripStaticDecoyNodes(shellRoot: THREE.Object3D): void {
  shellRoot.updateMatrixWorld(true);
  const modelRoot = shellRoot.getObjectByName('ChaiAdda_ShopModel') ?? shellRoot;

  for (const child of modelRoot.children) {
    _filterBox.setFromObject(child);
    if (_filterBox.isEmpty()) continue;
    _filterBox.getSize(_filterSize);
    _filterBox.getCenter(_filterCenter);

    // 1. Strip baked static mannequin humans + their ground shadow disks (never touch wide furniture/floors)
    if (_filterBox.max.y < 2.25 && _filterSize.x < 1.15 && _filterSize.z < 1.15) {
      let isMannequin = false;
      const matchRadius = _filterSize.y < 0.12 ? 0.85 : 0.65;
      for (const [mx, mz] of BAKED_MANNEQUIN_CENTERS) {
        if (Math.hypot(_filterCenter.x - mx, _filterCenter.z - mz) < matchRadius) {
          isMannequin = true;
          break;
        }
      }
      if (isMannequin) {
        child.visible = false;
        continue;
      }
    }

    // 2. Clear static urns/cups sitting atop the L-counter front bar so interactive stove, patila & cups mount cleanly
    if (
      _filterBox.min.y >= 1.4 &&
      _filterBox.max.y <= 2.6 &&
      _filterBox.min.x >= -5.65 &&
      _filterBox.max.x <= -0.95 &&
      _filterBox.min.z >= 0.05 &&
      _filterBox.max.z <= 0.85
    ) {
      child.visible = false;
      continue;
    }

    // 3. Hide baked static rear door leaf + doorknob (`node#47`, `node#48`) so hinged `alley_door` takes its place
    if (
      _filterBox.min.x >= -0.62 &&
      _filterBox.max.x <= 0.48 &&
      _filterBox.min.z >= -4.58 &&
      _filterBox.max.z <= -4.3 &&
      _filterBox.min.y >= 0.35 &&
      _filterBox.max.y <= 2.76
    ) {
      child.visible = false;
      continue;
    }

    // 4. Hide baked static fridge (`node#276`) and baked sink/faucet (`node#274`, `node#275`)
    //    so our interactive Dairy Fridge & Teak Spice Cabinet sit flush with zero Z-fighting
    if (
      _filterBox.min.x >= -2.02 &&
      _filterBox.max.x <= -0.84 &&
      _filterBox.min.z >= -4.42 &&
      _filterBox.max.z <= -3.42 &&
      _filterBox.min.y >= 0.35 &&
      _filterBox.max.y <= 2.54
    ) {
      child.visible = false;
      continue;
    }
    if (
      _filterBox.min.x >= -4.55 &&
      _filterBox.max.x <= -3.65 &&
      _filterBox.min.z >= -4.35 &&
      _filterBox.max.z <= -3.68 &&
      _filterBox.min.y >= 1.2 &&
      _filterBox.max.y <= 1.85
    ) {
      child.visible = false;
      continue;
    }

    // 5. Hide the two baked exterior standing tables inside the front shutter bay (`node#543`, `node#550`)
    //    plus stray sub-floor teapot debris (`node#155`, `node#217`) so doorway & floor are clear
    if (
      (_filterBox.min.z >= 4.4 &&
        _filterBox.max.z <= 5.3 &&
        _filterBox.min.y >= 0.18 &&
        _filterBox.max.y <= 1.35 &&
        ((_filterBox.min.x >= -0.5 && _filterBox.max.x <= 0.5) ||
          (_filterBox.min.x >= 3.0 && _filterBox.max.x <= 4.0))) ||
      (_filterBox.min.x >= 0.1 &&
        _filterBox.max.x <= 0.45 &&
        _filterBox.min.z >= -0.75 &&
        _filterBox.max.z <= -0.45 &&
        _filterBox.max.y <= 0.25)
    ) {
      child.visible = false;
    }
  }
}

/**
 * Builds the single-story Chai Adda main shop shell from `chai-adda-shop.glb`,
 * matching wall/table/planter colliders, rear hinged exit door, and warm interior lights.
 */
export function buildFlagshipExpansion(ctx: ChaiAddaShellContext): ChaiAddaShellResult {
  const {
    root,
    assets,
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
    isLowPower = false,
  } = ctx;

  const assetUnsubs: (() => void)[] = [];
  let disposed = false;
  const colliders: AabbCollider[] = [];
  const dynamicDoors: { doorId: string; collider: AabbCollider }[] = [];

  const shellGroup = new THREE.Group();
  shellGroup.name = 'ChaiAddaMainShopShell';
  shellGroup.userData.noMerge = true;
  root.add(shellGroup);

  // Instant pre-GLB placeholder floor pad (hidden as soon as `chai_adda_shop` GLB mounts)
  const placeholderGroup = new THREE.Group();
  const placeholderPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 0.36, 8.8)), floorMat);
  placeholderPad.position.set(0.25, 0.16, -1.05);
  placeholderPad.receiveShadow = true;
  placeholderGroup.add(placeholderPad);
  shellGroup.add(placeholderGroup);

  const attachChaiAddaModel = () => {
    if (disposed || !assets) return;
    const gltf = assets.getRawGltf('chai_adda_shop');
    if (!gltf) return;

    const model = gltf.scene.clone(true);
    stripStaticDecoyNodes(model);
    model.position.set(CHAI_ADDA_WORLD_OFFSET.x, CHAI_ADDA_WORLD_OFFSET.y, CHAI_ADDA_WORLD_OFFSET.z);
    model.userData.noMerge = true;

    model.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.receiveShadow = true;
      if (!isLowPower) {
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const radius = m.geometry.boundingSphere?.radius ?? 0;
        m.castShadow = radius > 0.7;
      } else {
        m.castShadow = false;
      }
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMapIntensity = 0.55;
            if (mat.roughness < 0.35) mat.roughness = 0.42;
          }
        }
      }
    });

    placeholderGroup.visible = false;
    shellGroup.add(model);
  };

  if (assets) {
    if (assets.isLoaded('chai_adda_shop')) {
      attachChaiAddaModel();
    } else {
      const unsub = assets.onModelReady((key) => {
        if (key === 'chai_adda_shop') {
          attachChaiAddaModel();
          unsub();
        }
      });
      assetUnsubs.push(unsub);
      assets.loadModel('chai_adda_shop');
    }
  }

  // Interactive Hinged Rear Alley Exit Door (`alley_door` at x=-0.55..0.41, z=-5.12, y=0.34)
  {
    const leafMat = cloneForHighlight(teakMat);
    const holder = new THREE.Group();
    holder.position.set(-0.55, 0.34, -5.12);
    const pivot = new THREE.Group();
    holder.add(pivot);

    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 2.34, 0.06)), leafMat);
    leaf.position.set(0.48, 1.17, 0);
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 8)), brassMat);
    knob.position.set(0.84, 1.05, 0.05);
    const backKnob = knob.clone();
    backKnob.position.z = -0.05;
    pivot.add(leaf, knob, backKnob);
    shellGroup.add(holder);

    const proxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 2.45, 0.28)), proxyMat);
    proxy.position.set(0.48, 1.22, 0);
    pivot.add(proxy);

    registerInteractable(
      'door:alley_door',
      { kind: 'storage_door', doorId: 'alley_door' },
      proxy,
      [-0.07, 0.365, -5.45],
      0.55,
      [leaf],
    );
    hingedDoors.set('alley_door', {
      doorId: 'alley_door',
      pivot,
      closedAngleY: 0,
      openAngleY: -1.65,
      currentAngleY: 0,
    });
    dynamicDoors.push({
      doorId: 'alley_door',
      collider: { minX: -0.62, maxX: 0.48, minZ: -5.28, maxZ: -4.96 },
    });
  }

  // Decorative low wooden guardrail across the left open veranda gap (-6.45..-4.28)
  const leftRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.92, 0.14)), darkTeakMat);
  leftRail.position.set(-5.36, 0.8, 2.93);
  leftRail.receiveShadow = true;
  root.add(leftRail);

  // Warm interior & veranda brass pendant lamps suspended cleanly beneath Chai Adda rafters
  const lampCordGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6));
  const lampShadeGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.16, 12, 1, true));
  const lampBulbGeo = trackGeo(new THREE.SphereGeometry(0.065, 10, 8));
  const brassLampMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc58b32, roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide }));
  for (const [lx, ly, lz] of [
    [-3.4, 3.05, -0.25],
    [-1.4, 3.05, -2.5],
    [3.2, 3.05, -1.85],
  ] as const) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, ly, lz);
    const cord = new THREE.Mesh(lampCordGeo, darkTeakMat);
    cord.position.y = 0.42;
    const shade = new THREE.Mesh(lampShadeGeo, brassLampMat);
    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe5b4,
        emissive: 0xffb347,
        emissiveIntensity: 0.85,
        roughness: 0.24,
      }),
    );
    pendantBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(lampBulbGeo, bulbMat);
    bulb.position.y = -0.06;
    lamp.add(cord, shade, bulb);
    root.add(lamp);
  }

  // Festive Coimbatore Marigold & Mango-Leaf Entrance Toran (`Poo Mala`) draped along top lintel clear of marquee lettering
  const marigoldGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf49d1a, roughness: 0.72 }));
  const marigoldDeepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe35f1e, roughness: 0.74 }));
  const leafGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.78 }));
  const beadGeo = trackGeo(new THREE.SphereGeometry(0.048, 7, 6));
  const toranGroup = new THREE.Group();
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const tx = -0.45 + t * 4.18;
    const sag = Math.sin(t * Math.PI) * 0.14;
    const puff = new THREE.Mesh(beadGeo, i % 3 === 0 ? marigoldDeepMat : marigoldGoldMat);
    puff.position.set(tx, 3.55 - sag, 3.06);
    toranGroup.add(puff);
    if (i % 2 === 0 && i > 0 && i < 22) {
      const leaf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.11, 4)), leafGreenMat);
      leaf.rotation.x = Math.PI;
      leaf.position.set(tx, 3.47 - sag, 3.06);
      toranGroup.add(leaf);
    }
  }
  for (const px of [-0.56, 3.82]) {
    for (let j = 0; j < 6; j++) {
      const drop = new THREE.Mesh(beadGeo, j % 2 === 0 ? marigoldGoldMat : marigoldDeepMat);
      drop.position.set(px, 3.44 - j * 0.11, 3.06);
      toranGroup.add(drop);
    }
  }
  root.add(toranGroup);

  // Stone rear service alley & neighborhood compound wall behind Chai Adda
  const alleyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f8272, roughness: 0.9 }));
  const rearLane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(21.2, 3.2)), alleyMat);
  rearLane.rotation.x = -Math.PI / 2;
  rearLane.position.set(0, -0.048, -9.8);
  rearLane.receiveShadow = true;
  root.add(rearLane);

  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbda588, roughness: 0.9 }));
  // Segmented rear compound wall with open backyard gate behind Chai Adda (-2..2) and side alleys (-13..-9.8, 10.2..13)
  for (const [segMinX, segMaxX] of [
    [-29, -13],
    [-9.8, -2],
    [2, 10.2],
    [13, 29],
  ] as const) {
    const segW = segMaxX - segMinX;
    const segCx = (segMinX + segMaxX) * 0.5;
    const segWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 2.2, 0.28)), wallMat);
    segWall.position.set(segCx, 0.95, -13.2);
    const segCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW + 0.16, 0.14, 0.36)), terracottaMat);
    segCap.position.set(segCx, 2.1, -13.2);
    root.add(segWall, segCap);
    colliders.push({ minX: segMinX, maxX: segMaxX, minZ: -13.4, maxZ: -13.0 });
  }
  for (const px of [-2.05, 2.05]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 2.55, 0.42)), wallMat);
    post.position.set(px, 1.15, -13.2);
    const postCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.18, 0.52)), terracottaMat);
    postCap.position.set(px, 2.5, -13.2);
    root.add(post, postCap);
  }

  // Exact structural & furniture colliders matching chai-adda-shop.glb (at 0, -0.02, -0.65)
  colliders.push(
    // L-shaped Serving Counter (front bar + left return)
    { minX: -6.32, maxX: -0.86, minZ: -0.82, maxZ: 0.28 },
    { minX: -6.34, maxX: -5.22, minZ: -3.35, maxZ: -0.6 },
    // Interior wooden pillar at L-counter corner (`node#95/96`) & kitchen partition wall (`node#54`)
    { minX: -0.86, maxX: -0.4, minZ: -0.02, maxZ: 0.48 },
    { minX: -0.82, maxX: -0.44, minZ: -5.22, maxZ: -3.58 },
    // Rear Prep Bench + Pantry + Fridge line
    { minX: -6.75, maxX: -0.88, minZ: -5.15, maxZ: -4.15 },
    // Back wall left & right of Rear Exit Door (x=-0.55..0.41)
    { minX: -7.15, maxX: -0.58, minZ: -5.45, maxZ: -4.92 },
    { minX: 0.44, maxX: 7.55, minZ: -5.45, maxZ: -4.92 },
    // Left wall & column return
    { minX: -7.1, maxX: -6.58, minZ: -5.4, maxZ: 0.5 },
    { minX: -6.85, maxX: -6.38, minZ: 2.68, maxZ: 3.16 },
    // East parapet counter & side benches
    { minX: 6.15, maxX: 8.2, minZ: -5.1, maxZ: 3.1 },
    { minX: 0.9, maxX: 6.9, minZ: -4.95, maxZ: -4.15 },
    // Front veranda benches & pillars closing left (-6.85..-0.42) & right (3.68..7.95), keeping center door open
    { minX: -6.85, maxX: -0.42, minZ: 2.7, maxZ: 3.6 },
    { minX: 3.68, maxX: 7.95, minZ: 2.7, maxZ: 3.6 },
    // Two interior round cafe tables + stools
    { minX: 1.72, maxX: 3.12, minZ: -3.55, maxZ: -2.25 },
    { minX: 4.45, maxX: 5.75, minZ: -1.55, maxZ: -0.25 },
    { minX: 3.88, maxX: 4.46, minZ: -1.75, maxZ: -1.18 },
    { minX: 3.88, maxX: 4.46, minZ: -0.82, maxZ: -0.24 },
    // Flanking trees, planters & veranda corner urns (keeping shutter doorway wide open!)
    { minX: -9.75, maxX: -7.9, minZ: -2.7, maxZ: -0.9 },
    { minX: 7.95, maxX: 9.7, minZ: -4.6, maxZ: -2.9 },
    { minX: -8.0, maxX: -6.9, minZ: 0.6, maxZ: 2.4 },
    { minX: 7.7, maxX: 8.7, minZ: 1.5, maxZ: 2.5 },
  );

  return {
    colliders,
    dynamicDoors,
    dispose: () => {
      disposed = true;
      for (const unsub of assetUnsubs) unsub();
    },
  };
}
