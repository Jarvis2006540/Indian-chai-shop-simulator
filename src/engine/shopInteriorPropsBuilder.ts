import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeOpaqueUntexturedWithVertexColors } from './meshBatcher';

export interface PropTrackers {
  tg: <T extends THREE.BufferGeometry>(g: T) => T;
  tm: <T extends THREE.Material>(m: T) => T;
  glassMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  counterTopMat: THREE.MeshStandardMaterial;
}

const _propLoader = new GLTFLoader();
const _propGltfCache = new Map<string, Promise<GLTF | null>>();
const _propBox = new THREE.Box3();
const _propSize = new THREE.Vector3();
const _propCenter = new THREE.Vector3();

// Coordinate startup so hero flagship shop loads first before background street & neighbor GLBs compete for sockets
let _heroAssetsReady = false;
const _heroReadyResolvers: (() => void)[] = [];
let _heroFailsafeStarted = false;

export function notifyHeroAssetsReady(): void {
  if (_heroAssetsReady) return;
  _heroAssetsReady = true;
  while (_heroReadyResolvers.length > 0) {
    _heroReadyResolvers.shift()?.();
  }
}

export function waitForHeroAssetsReady(): Promise<void> {
  if (_heroAssetsReady) return Promise.resolve();
  if (!_heroFailsafeStarted && typeof window !== 'undefined') {
    _heroFailsafeStarted = true;
    window.setTimeout(notifyHeroAssetsReady, 1800);
  }
  return new Promise((resolve) => {
    _heroReadyResolvers.push(resolve);
  });
}

const _bgLoadQueue: (() => Promise<void>)[] = [];
let _bgActiveCount = 0;
const MAX_CONCURRENT_BG_GLB = 3;

function drainBackgroundGlbQueue(): void {
  while (_bgActiveCount < MAX_CONCURRENT_BG_GLB && _bgLoadQueue.length > 0) {
    const next = _bgLoadQueue.shift()!;
    _bgActiveCount++;
    next().finally(() => {
      _bgActiveCount--;
      if (_bgLoadQueue.length > 0) {
        setTimeout(drainBackgroundGlbQueue, 8);
      }
    });
  }
}

function enqueueBackgroundPropTask(task: () => Promise<void>): void {
  void waitForHeroAssetsReady().then(() => {
    _bgLoadQueue.push(task);
    drainBackgroundGlbQueue();
  });
}

function loadCachedPropGlb(url: string): Promise<GLTF | null> {
  const cached = _propGltfCache.get(url);
  if (cached) return cached;
  const p = _propLoader.loadAsync(url).catch((err) => {
    console.warn(`[shopInteriorPropsBuilder] Failed to load prop GLB ${url}:`, err);
    return null;
  });
  _propGltfCache.set(url, p);
  return p;
}

/**
 * Lazily streams and mounts a shared Coimbatore GLB food/prop asset onto a non-merged parent group,
 * normalizing pivot so the model's bottom rests flush at local `y`.
 */
export function mountCoimbatorePropGlb(
  parent: THREE.Group,
  url: string,
  opts: { targetHeight?: number; targetMaxDim?: number; scale?: number; stripFloorSlab?: boolean },
  pos: readonly [number, number, number],
  rotY = 0,
  shouldCancel?: () => boolean,
): void {
  enqueueBackgroundPropTask(async () => {
    if (shouldCancel?.()) return;
    const gltf = await loadCachedPropGlb(url);
    if (!gltf || shouldCancel?.()) return;
    const wrapper = new THREE.Group();
    const clone = gltf.scene.clone(true);
    const toRemove: THREE.Object3D[] = [];
    clone.updateMatrixWorld(true);
    const slabBox = new THREE.Box3();
    const slabSize = new THREE.Vector3();
    clone.traverse((o) => {
      if ((o as THREE.Light).isLight) {
        toRemove.push(o);
        return;
      }
      if (opts.stripFloorSlab && (o as THREE.Mesh).isMesh && o.children.length === 0) {
        slabBox.setFromObject(o);
        slabBox.getSize(slabSize);
        if (
          slabSize.y <= 0.14 &&
          slabSize.x >= 1.8 &&
          slabSize.z >= 1.4 &&
          slabBox.min.y >= -0.05 &&
          slabBox.max.y <= 0.15
        ) {
          toRemove.push(o);
        }
      }
    });
    for (const l of toRemove) l.parent?.remove(l);

    clone.updateMatrixWorld(true);
    _propBox.setFromObject(clone);
    _propBox.getSize(_propSize);

    let scale = opts.scale ?? 1;
    if (opts.targetHeight && _propSize.y > 0.001) {
      scale = opts.targetHeight / _propSize.y;
    } else if (opts.targetMaxDim) {
      const m = Math.max(_propSize.x, _propSize.y, _propSize.z);
      if (m > 0.001) scale = opts.targetMaxDim / m;
    }
    clone.scale.multiplyScalar(scale);
    clone.updateMatrixWorld(true);
    _propBox.setFromObject(clone);
    _propBox.getCenter(_propCenter);

    clone.position.x -= _propCenter.x;
    clone.position.z -= _propCenter.z;
    clone.position.y -= _propBox.min.y;

    clone.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = true;
      }
    });

    const scratchMats: THREE.Material[] = [];
    mergeOpaqueUntexturedWithVertexColors(clone, scratchMats, 0, true);
    wrapper.add(clone);
    wrapper.position.set(pos[0], pos[1], pos[2]);
    if (rotY !== 0) wrapper.rotation.y = rotY;
    wrapper.userData.noMerge = true;
    parent.add(wrapper);
  });
}

/**
 * Open-frame multi-tier retail shelf rack with corner uprights and recessed back panel.
 * Returns shelf surface Y coordinates so merchandise sits accurately on every tier.
 */
export function addSlottedRack(
  ctx: PropTrackers,
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  width: number,
  height: number,
  depth: number,
  levels: number,
  frameHex: number,
  plankMat: THREE.Material = ctx.woodMat,
): { rackGroup: THREE.Group; shelfTopYs: number[] } {
  const g = new THREE.Group();
  g.position.set(x, 0.025, z);
  g.rotation.y = rotY;

  const frameMat = ctx.tm(new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.48, metalness: 0.42 }));
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const postGeo = ctx.tg(new THREE.BoxGeometry(0.055, height, 0.055));
  for (const [px, pz] of [
    [-hw + 0.03, -hd + 0.03],
    [hw - 0.03, -hd + 0.03],
    [-hw + 0.03, hd - 0.03],
    [hw - 0.03, hd - 0.03],
  ] as const) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, height * 0.5, pz);
    g.add(post);
  }

  const backPanel = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(width - 0.06, height - 0.14, 0.025)), frameMat);
  backPanel.position.set(0, height * 0.5 + 0.05, -hd + 0.02);
  g.add(backPanel);

  const plankGeo = ctx.tg(new THREE.BoxGeometry(width - 0.04, 0.038, depth - 0.03));
  const shelfTopYs: number[] = [];
  const topY = height - 0.12;
  const bottomY = 0.24;
  for (let l = 0; l < levels; l++) {
    const py = levels === 1 ? bottomY : bottomY + (l / (levels - 1)) * (topY - bottomY);
    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.set(0, py, 0);
    g.add(plank);
    shelfTopYs.push(py + 0.019);
  }

  parent.add(g);
  return { rackGroup: g, shelfTopYs };
}

/**
 * Fills multi-tier grocery/depot shelves with recognizable oil jerrycans, spice jars,
 * branded-tint biscuit boxes, and cylindrical storage tins.
 */
export function populateGroceryShelf(
  ctx: PropTrackers,
  rackGroup: THREE.Group,
  width: number,
  depth: number,
  shelfTopYs: readonly number[],
  productTextures: readonly THREE.Texture[] = [],
): void {
  const oilMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.34, metalness: 0.06 }));
  const redCapMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xc93026, roughness: 0.45 }));
  const tinMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xc4cbd2, roughness: 0.32, metalness: 0.68 }));
  const spiceMats = [0xd6482b, 0x2a7d5c, 0xdca029, 0x6b4528, 0x326296, 0xe8dfd0].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 })),
  );
  const spiceFillMats = [0xc97b1e, 0x3e6f28, 0xb83024, 0x63391e].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })),
  );

  const usableW = Math.max(0.6, width - 0.28);
  const cols = Math.max(3, Math.floor(usableW / 0.28));
  const rowZ = depth * 0.08;

  shelfTopYs.forEach((sy, levelIdx) => {
    for (let c = 0; c < cols; c++) {
      const ix = -usableW * 0.5 + (c + 0.5) * (usableW / cols);
      const kind = (levelIdx + c) % 4;
      if (kind === 0) {
        // Golden cooking oil jerrycan with molded neck + red cap
        const can = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.17, 0.27, 0.13)), oilMat);
        can.position.set(ix, sy + 0.135, rowZ);
        const cap = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.028, 0.032, 0.04, 8)), redCapMat);
        cap.position.set(ix + 0.04, sy + 0.29, rowZ);
        rackGroup.add(can, cap);
      } else if (kind === 1) {
        // Transparent storage jar with spice grains & brass screw lid
        const body = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.075, 0.07, 0.21, 10)), ctx.glassMat);
        body.position.set(ix, sy + 0.105, rowZ);
        const inner = new THREE.Mesh(
          ctx.tg(new THREE.CylinderGeometry(0.062, 0.058, 0.145, 9)),
          spiceFillMats[(c + levelIdx) % spiceFillMats.length],
        );
        inner.position.set(ix, sy + 0.078, rowZ);
        const lid = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.078, 0.078, 0.032, 10)), ctx.brassMat);
        lid.position.set(ix, sy + 0.22, rowZ);
        rackGroup.add(inner, body, lid);
      } else if (kind === 2) {
        // Packaged food carton (textured when productTexture available)
        const tex =
          productTextures.length > 0 ? productTextures[(c + levelIdx) % productTextures.length] : undefined;
        const mat = tex
          ? ctx.tm(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, map: tex, roughness: 0.52 }))
          : spiceMats[(c + levelIdx) % spiceMats.length];
        const box = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.21, 0.25, 0.15)), mat);
        box.position.set(ix, sy + 0.125, rowZ);
        rackGroup.add(box);
      } else {
        // Twin stacked biscuit tins / spice cans
        const tin1 = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12)), tinMat);
        tin1.position.set(ix, sy + 0.07, rowZ);
        const tin2 = new THREE.Mesh(
          ctx.tg(new THREE.CylinderGeometry(0.078, 0.078, 0.12, 12)),
          spiceMats[(c + 2) % spiceMats.length],
        );
        tin2.position.set(ix, sy + 0.2, rowZ);
        rackGroup.add(tin1, tin2);
      }
    }
  });
}

/**
 * Bulging burlap ponni-rice / dal / sugar gunny sacks standing open beside Kirana & Depot counters.
 */
export function addBurlapSackRow(
  ctx: PropTrackers,
  parent: THREE.Group,
  startX: number,
  z: number,
  count: number,
  stepX: number,
): void {
  const burlapMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xb9925b, roughness: 0.94 }));
  const cuffMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x99733f, roughness: 0.96 }));
  const fillColors = [0xf2ede0, 0xe8b93b, 0xded3be, 0x5c3720];
  const steelMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.3, metalness: 0.72 }));

  for (let i = 0; i < count; i++) {
    const sx = startX + i * stepX;
    const sack = new THREE.Group();
    sack.position.set(sx, 0.025, z);
    const body = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.24, 0.29, 0.52, 12)), burlapMat);
    body.scale.set(1.06, 1, 0.92);
    body.position.y = 0.26;
    const cuff = new THREE.Mesh(ctx.tg(new THREE.TorusGeometry(0.23, 0.042, 8, 14)), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.51;
    const grain = new THREE.Mesh(
      ctx.tg(new THREE.SphereGeometry(0.21, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45)),
      ctx.tm(new THREE.MeshStandardMaterial({ color: fillColors[i % fillColors.length], roughness: 0.85 })),
    );
    grain.scale.y = 0.42;
    grain.position.y = 0.49;
    const scoop = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.032, 0.024, 0.14, 8)), steelMat);
    scoop.rotation.set(0.45, 0.2, 0.55);
    scoop.position.set(0.05, 0.55, 0.02);
    sack.add(body, cuff, grain, scoop);
    parent.add(sack);
  }
}

/**
 * Vertical hanging snack/shampoo/tea-sachet strings hung from shopfront rafters (classic Kovai kadai visual).
 */
export function addHangingSnackStrips(
  ctx: PropTrackers,
  parent: THREE.Group,
  positions: readonly [number, number, number][],
): void {
  const stringMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x3a322c, roughness: 0.8 }));
  const packMats = [0xd93829, 0xe8a825, 0x268255, 0x2f68a8, 0xd45b24].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.44, metalness: 0.18 })),
  );
  const ribbonGeo = ctx.tg(new THREE.BoxGeometry(0.014, 1.05, 0.01));
  const packGeo = ctx.tg(new THREE.BoxGeometry(0.14, 0.15, 0.045));

  positions.forEach(([x, topY, z], idx) => {
    const strip = new THREE.Group();
    strip.position.set(x, topY, z);
    const ribbon = new THREE.Mesh(ribbonGeo, stringMat);
    ribbon.position.y = -0.52;
    strip.add(ribbon);
    const mat = packMats[idx % packMats.length];
    for (let k = 0; k < 5; k++) {
      const pack = new THREE.Mesh(packGeo, k % 2 === 0 ? mat : packMats[(idx + 2) % packMats.length]);
      pack.position.set(0, -0.14 - k * 0.19, 0.015);
      pack.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.12;
      strip.add(pack);
    }
    parent.add(strip);
  });
}

/**
 * Commercial illuminated glass-door refrigerator stocked inside with dairy or pharmacy goods.
 */
export function addIlluminatedChiller(
  ctx: PropTrackers,
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  variant: 'dairy' | 'medical',
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.025, z);
  g.rotation.y = rotY;

  const w = 1.25;
  const h = 1.98;
  const d = 0.66;
  const bodyMat = ctx.tm(
    new THREE.MeshStandardMaterial({
      color: variant === 'dairy' ? 0x1e5c8c : 0xeaf2f0,
      roughness: 0.42,
      metalness: 0.25,
    }),
  );
  const glowBackMat = ctx.tm(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: variant === 'dairy' ? 0xcbeeff : 0xd6fff2,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  );
  const chromeMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xcbd2d8, roughness: 0.26, metalness: 0.78 }));

  // Outer shell sides + top header + base kickplate leaving front cavity open behind glass doors
  const back = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(w, h, 0.08)), bodyMat);
  back.position.set(0, h * 0.5, -d * 0.5 + 0.04);
  const innerGlow = new THREE.Mesh(ctx.tg(new THREE.PlaneGeometry(w - 0.14, h - 0.34)), glowBackMat);
  innerGlow.position.set(0, h * 0.5 + 0.04, -d * 0.5 + 0.085);
  const left = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.07, h, d)), bodyMat);
  left.position.set(-w * 0.5 + 0.035, h * 0.5, 0);
  const right = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.07, h, d)), bodyMat);
  right.position.set(w * 0.5 - 0.035, h * 0.5, 0);
  const top = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(w, 0.22, d)), bodyMat);
  top.position.set(0, h - 0.11, 0);
  const base = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(w, 0.24, d)), bodyMat);
  base.position.set(0, 0.12, 0);
  g.add(back, innerGlow, left, right, top, base);

  // Stocked inner shelves
  const itemA = ctx.tm(new THREE.MeshStandardMaterial({ color: variant === 'dairy' ? 0xf5f9fc : 0x3da87a, roughness: 0.4 }));
  const itemB = ctx.tm(new THREE.MeshStandardMaterial({ color: variant === 'dairy' ? 0x3074b8 : 0xf4f7f6, roughness: 0.45 }));
  const itemC = ctx.tm(new THREE.MeshStandardMaterial({ color: variant === 'dairy' ? 0xe09b34 : 0x4b7cb5, roughness: 0.45 }));

  const shelfGeo = ctx.tg(new THREE.BoxGeometry(w - 0.16, 0.024, d - 0.14));
  const bottleGeo = ctx.tg(new THREE.CylinderGeometry(0.034, 0.038, 0.18, 8));
  const packGeo = ctx.tg(new THREE.BoxGeometry(0.085, 0.15, 0.075));

  for (let lv = 0; lv < 4; lv++) {
    const sy = 0.38 + lv * 0.36;
    const shelf = new THREE.Mesh(shelfGeo, chromeMat);
    shelf.position.set(0, sy, 0.02);
    g.add(shelf);
    for (let c = 0; c < 6; c++) {
      const ix = -0.43 + c * 0.172;
      if ((lv + c) % 2 === 0) {
        const b = new THREE.Mesh(bottleGeo, (lv + c) % 4 === 0 ? itemC : itemA);
        b.position.set(ix, sy + 0.1, 0.06);
        g.add(b);
      } else {
        const p = new THREE.Mesh(packGeo, itemB);
        p.position.set(ix, sy + 0.085, 0.06);
        g.add(p);
      }
    }
  }

  // Twin transparent front doors + vertical chrome handles
  for (const side of [-1, 1] as const) {
    const doorGlass = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(w * 0.46, h - 0.48, 0.02)), ctx.glassMat);
    doorGlass.position.set(side * (w * 0.24), h * 0.5, d * 0.5 - 0.02);
    const handle = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.025, 0.42, 0.04)), chromeMat);
    handle.position.set(side * 0.06, h * 0.5, d * 0.5 + 0.01);
    g.add(doorGlass, handle);
  }
  parent.add(g);
}

/**
 * Multi-tier glass counter display vitrine filled with pastries, snacks, or pharmacy supplies.
 */
export function addGlassShowcaseCounter(
  ctx: PropTrackers,
  parent: THREE.Group,
  x: number,
  counterTopY: number,
  z: number,
  width: number,
  kind: 'bakery' | 'snacks' | 'pharmacy',
): void {
  const g = new THREE.Group();
  g.position.set(x, counterTopY, z);

  const height = 0.52;
  const depth = 0.46;
  const trimMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xc8cfd5, roughness: 0.28, metalness: 0.72 }));
  const trayMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xd9dee3, roughness: 0.34, metalness: 0.65 }));

  // Outer metal frame posts + top rail + mid tray + glass enclosure
  const basePlate = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(width, 0.025, depth)), trimMat);
  basePlate.position.y = 0.012;
  const topCap = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(width, 0.025, depth)), trimMat);
  topCap.position.y = height;
  const midTray = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(width - 0.06, 0.02, depth - 0.06)), trayMat);
  midTray.position.y = height * 0.48;
  const glassFront = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(width - 0.04, height - 0.04, 0.02)), ctx.glassMat);
  glassFront.position.set(0, height * 0.5, depth * 0.5 - 0.02);
  const glassLeft = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.02, height - 0.04, depth - 0.04)), ctx.glassMat);
  glassLeft.position.set(-width * 0.5 + 0.02, height * 0.5, 0);
  const glassRight = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.02, height - 0.04, depth - 0.04)), ctx.glassMat);
  glassRight.position.set(width * 0.5 - 0.02, height * 0.5, 0);
  g.add(basePlate, topCap, midTray, glassFront, glassLeft, glassRight);

  // Stock contents inside vitrine tiers
  const cols = Math.max(3, Math.floor((width - 0.16) / 0.22));
  const goldenMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xd99234, roughness: 0.62 }));
  const crustMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xa65c26, roughness: 0.68 }));
  const creamMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xf6eed6, roughness: 0.52 }));
  const medMintMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x3ea87b, roughness: 0.45 }));

  for (const ty of [0.03, height * 0.495]) {
    for (let c = 0; c < cols; c++) {
      const ix = -(width - 0.24) * 0.5 + (cols === 1 ? 0 : (c / (cols - 1)) * (width - 0.24));
      if (kind === 'bakery') {
        const cake = new THREE.Mesh(
          ctx.tg(new THREE.BoxGeometry(0.14, 0.09, 0.18)),
          c % 2 === 0 ? goldenMat : creamMat,
        );
        cake.position.set(ix, ty + 0.045, 0);
        const icing = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.142, 0.025, 0.182)), crustMat);
        icing.position.set(ix, ty + 0.095, 0);
        g.add(cake, icing);
      } else if (kind === 'snacks') {
        if (c % 2 === 0) {
          // Triangular golden samosa stack
          const samosaGeo = ctx.tg(new THREE.ConeGeometry(0.055, 0.09, 3));
          const s1 = new THREE.Mesh(samosaGeo, goldenMat);
          s1.position.set(ix - 0.025, ty + 0.045, 0.02);
          const s2 = new THREE.Mesh(samosaGeo, crustMat);
          s2.position.set(ix + 0.03, ty + 0.045, -0.02);
          g.add(s1, s2);
        } else {
          // Medu vada rings
          const vada = new THREE.Mesh(ctx.tg(new THREE.TorusGeometry(0.045, 0.022, 8, 12)), crustMat);
          vada.rotation.x = Math.PI / 2;
          vada.position.set(ix, ty + 0.025, 0);
          g.add(vada);
        }
      } else {
        const box = new THREE.Mesh(
          ctx.tg(new THREE.BoxGeometry(0.14, 0.08, 0.12)),
          c % 2 === 0 ? creamMat : medMintMat,
        );
        box.position.set(ix, ty + 0.04, 0);
        g.add(box);
      }
    }
  }
  parent.add(g);
}

/**
 * Detailed Chai Samovar / Hot Dosa Tawa & Idli Steamer cooking station atop counter.
 */
export function addTeaOrTiffinStation(
  ctx: PropTrackers,
  parent: THREE.Group,
  counterTopY: number,
  variant: 'tea' | 'tiffin',
): void {
  const steelMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.78 }));
  const castIronMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x222427, roughness: 0.65, metalness: 0.45 }));
  const copperMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xb95f29, roughness: 0.34, metalness: 0.64 }));
  const flameMat = ctx.tm(new THREE.MeshBasicMaterial({ color: 0x42a8ff }));
  const chutneyMats = [0xede6d3, 0xc75c24, 0xd89626].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })),
  );

  // Commercial Stainless Double Gas Burner Unit
  const stove = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.92, 0.1, 0.46)), steelMat);
  stove.position.set(-0.35, counterTopY + 0.05, -0.35);
  parent.add(stove);

  for (const bx of [-0.6, -0.1]) {
    const flame = new THREE.Mesh(ctx.tg(new THREE.TorusGeometry(0.085, 0.012, 6, 14)), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(bx, counterTopY + 0.11, -0.35);
    parent.add(flame);
  }

  if (variant === 'tea') {
    // Gleaming Brass Samovar Urn + Boiling Copper Patila
    const samovar = new THREE.Group();
    samovar.position.set(-1.05, counterTopY, -0.32);
    const foot = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 14)), ctx.brassMat);
    foot.position.y = 0.06;
    const drum = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.2, 0.17, 0.56, 16)), ctx.brassMat);
    drum.position.y = 0.38;
    const dome = new THREE.Mesh(ctx.tg(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), ctx.brassMat);
    dome.position.y = 0.66;
    const finial = new THREE.Mesh(ctx.tg(new THREE.ConeGeometry(0.05, 0.12, 10)), ctx.brassMat);
    finial.position.y = 0.88;
    const spout = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.016, 0.018, 0.12, 8)), ctx.brassMat);
    spout.rotation.x = Math.PI / 2;
    spout.position.set(0, 0.24, 0.21);
    samovar.add(foot, drum, dome, finial, spout);
    parent.add(samovar);

    const patila = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.15, 0.13, 0.17, 14)), copperMat);
    patila.position.set(-0.6, counterTopY + 0.19, -0.35);
    const ket = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.11, 0.14, 0.2, 12)), steelMat);
    ket.position.set(-0.1, counterTopY + 0.2, -0.35);
    parent.add(patila, ket);
  } else {
    // 4-Tier Idli Steamer + Black Cast-Iron Dosa Tawa + Sambar/Chutney Bain-Marie Wells
    const steamer = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 16)), steelMat);
    steamer.position.set(0.35, counterTopY + 0.21, -0.35);
    const lid = new THREE.Mesh(ctx.tg(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), steelMat);
    lid.scale.y = 0.48;
    lid.position.set(0.35, counterTopY + 0.42, -0.35);
    const tawa = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 16)), castIronMat);
    tawa.position.set(-0.6, counterTopY + 0.12, -0.35);
    const dosaCrepe = new THREE.Mesh(
      ctx.tg(new THREE.CircleGeometry(0.19, 14)),
      ctx.tm(new THREE.MeshStandardMaterial({ color: 0xcf8734, roughness: 0.72 })),
    );
    dosaCrepe.rotation.x = -Math.PI / 2;
    dosaCrepe.position.set(-0.6, counterTopY + 0.136, -0.35);
    parent.add(steamer, lid, tawa, dosaCrepe);

    // Three stainless sambar/chutney containers with resting ladles
    for (let k = 0; k < 3; k++) {
      const potX = -0.15 + k * 0.24;
      const pot = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.095, 0.085, 0.12, 12)), steelMat);
      pot.position.set(potX, counterTopY + 0.06, -0.02);
      const chutney = new THREE.Mesh(ctx.tg(new THREE.CircleGeometry(0.085, 12)), chutneyMats[k]);
      chutney.rotation.x = -Math.PI / 2;
      chutney.position.set(potX, counterTopY + 0.122, -0.02);
      const ladle = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6)), steelMat);
      ladle.rotation.z = 0.45;
      ladle.position.set(potX + 0.03, counterTopY + 0.16, -0.02);
      parent.add(pot, chutney, ladle);
    }
  }
}

/**
 * Multi-color standing book rows and flat ruled-notebook stacks for Kovai Books & Stationery.
 */
export function populateBookstoreShelf(
  ctx: PropTrackers,
  rackGroup: THREE.Group,
  width: number,
  shelfTopYs: readonly number[],
): void {
  const spineColors = [0xc94932, 0x265d82, 0xd49a2a, 0x3b784e, 0x7d365c, 0x425669, 0xba6b2c];
  const spineMats = spineColors.map((c) => ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })));
  const pageMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.85 }));
  const usableW = Math.max(0.8, width - 0.28);

  shelfTopYs.forEach((sy, levelIdx) => {
    let cursorX = -usableW * 0.5;
    let idx = levelIdx * 7;
    while (cursorX < usableW * 0.5 - 0.12) {
      if (idx % 5 === 4 && cursorX < usableW * 0.5 - 0.34) {
        // Horizontal stack of ruled notebooks with visible white page blocks
        for (let st = 0; st < 3; st++) {
          const stack = new THREE.Mesh(
            ctx.tg(new THREE.BoxGeometry(0.24, 0.035, 0.18)),
            st === 2 ? spineMats[(idx + st) % spineMats.length] : pageMat,
          );
          stack.position.set(cursorX + 0.13, sy + 0.018 + st * 0.036, 0.03);
          rackGroup.add(stack);
        }
        cursorX += 0.3;
      } else {
        const bw = 0.042 + (idx % 3) * 0.014;
        const bh = 0.24 + (idx % 4) * 0.025;
        const book = new THREE.Mesh(
          ctx.tg(new THREE.BoxGeometry(bw, bh, 0.19)),
          spineMats[idx % spineMats.length],
        );
        book.position.set(cursorX + bw * 0.5, sy + bh * 0.5, 0.03);
        if (idx % 7 === 6) book.rotation.z = 0.12;
        rackGroup.add(book);
        cursorX += bw + 0.014;
      }
      idx++;
    }
  });
}

/**
 * Pharmaceutical syrup bottles, tablet cartons, and first-aid kits for RS Puram Medicals.
 */
export function populateMedicalShelf(
  ctx: PropTrackers,
  rackGroup: THREE.Group,
  width: number,
  shelfTopYs: readonly number[],
): void {
  const amberMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x7a3818, roughness: 0.25, metalness: 0.15 }));
  const boxWhite = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xf4f8f7, roughness: 0.52 }));
  const boxTeal = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x2f9b78, roughness: 0.52 }));
  const boxBlue = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x3b76a8, roughness: 0.52 }));
  const labelMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xf5f5ee, roughness: 0.65 }));

  const usableW = Math.max(0.8, width - 0.28);
  const cols = Math.max(4, Math.floor(usableW / 0.19));

  shelfTopYs.forEach((sy, levelIdx) => {
    for (let c = 0; c < cols; c++) {
      const ix = -usableW * 0.5 + (c + 0.5) * (usableW / cols);
      if ((c + levelIdx) % 3 === 0) {
        // Amber syrup bottle with white tamper cap & label
        const bottle = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.038, 0.04, 0.17, 10)), amberMat);
        bottle.position.set(ix, sy + 0.085, 0.04);
        const cap = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8)), boxWhite);
        cap.position.set(ix, sy + 0.185, 0.04);
        const band = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.041, 0.041, 0.075, 10)), labelMat);
        band.position.set(ix, sy + 0.085, 0.04);
        rackGroup.add(bottle, cap, band);
      } else {
        const mat = (c + levelIdx) % 3 === 1 ? boxTeal : (c + levelIdx) % 2 === 0 ? boxWhite : boxBlue;
        const carton = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.13, 0.17, 0.11)), mat);
        carton.position.set(ix, sy + 0.085, 0.04);
        rackGroup.add(carton);
      }
    }
  });
}

/**
 * Indoor customer table + stools + steel tumbler & banana-leaf tiffin plate setup.
 */
export function addShopDiningSet(
  ctx: PropTrackers,
  parent: THREE.Group,
  x: number,
  z: number,
  isTiffin: boolean,
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.025, z);
  const ironMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.45, metalness: 0.55 }));
  const steelMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.3, metalness: 0.72 }));
  const leafMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0x3b7d38, roughness: 0.68 }));

  const top = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.92, 0.045, 0.62)), isTiffin ? steelMat : ctx.woodMat);
  top.position.y = 0.74;
  const ped = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.05, 0.18, 0.72, 10)), ironMat);
  ped.position.y = 0.36;
  g.add(top, ped);

  for (const sx of [-0.54, 0.54]) {
    const stoolTop = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12)), isTiffin ? steelMat : ctx.woodMat);
    stoolTop.position.set(sx, 0.44, 0);
    const stoolLeg = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.04, 0.12, 0.42, 10)), ironMat);
    stoolLeg.position.set(sx, 0.21, 0);
    g.add(stoolTop, stoolLeg);
  }

  // Tumbler & leaf plate on table
  const tumbler = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.038, 0.028, 0.1, 10)), steelMat);
  tumbler.position.set(0.24, 0.81, 0.12);
  g.add(tumbler);
  if (isTiffin) {
    const leaf = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(0.32, 0.012, 0.2)), leafMat);
    leaf.position.set(-0.15, 0.77, 0);
    g.add(leaf);
  }
  parent.add(g);
}

/**
 * Woven bamboo crates stacked with bright mangoes, oranges, and bananas for fruit stalls.
 */
export function addProduceBaskets(
  ctx: PropTrackers,
  parent: THREE.Group,
  spots: readonly [number, number, number][],
): void {
  const basketMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xb68a4c, roughness: 0.9 }));
  const fruitMats = [0xf2a81d, 0xd84326, 0x7cb52c, 0xf4cf2a].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.68 })),
  );
  const fruitGeo = ctx.tg(new THREE.SphereGeometry(0.055, 8, 6));

  spots.forEach(([x, y, z], idx) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const crate = new THREE.Mesh(ctx.tg(new THREE.CylinderGeometry(0.28, 0.22, 0.22, 10)), basketMat);
    crate.position.y = 0.11;
    g.add(crate);
    const fMat = fruitMats[idx % fruitMats.length];
    for (let k = 0; k < 7; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const r = k === 6 ? 0 : 0.13;
      const fy = k === 6 ? 0.25 : 0.21;
      const f = new THREE.Mesh(fruitGeo, fMat);
      f.position.set(Math.cos(ang) * r, fy, Math.sin(ang) * r);
      g.add(f);
    }
    parent.add(g);
  });
}

/**
 * Multi-tier commercial retail product rack (1:1 human scale) tailored to each shop's real stock.
 */
export function addShopProductRack(
  ctx: PropTrackers,
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  variant: 'kirana' | 'tiffin' | 'wholesale' | 'medical' | 'bakery',
): void {
  const g = new THREE.Group();
  g.position.set(x, 0.025, z);
  g.rotation.y = rotY;

  const w = 1.75;
  const h = 1.86;
  const d = 0.52;
  const frameColor =
    variant === 'medical'
      ? 0xeef4f2
      : variant === 'bakery'
        ? 0x6f4324
        : variant === 'wholesale'
          ? 0x2e4c66
          : 0x3b4844;
  const frameMat = ctx.tm(new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.48, metalness: 0.35 }));
  const shelfMat = ctx.tm(
    new THREE.MeshStandardMaterial({
      color: variant === 'bakery' || variant === 'kirana' ? 0xc89a64 : 0xd6dde2,
      roughness: 0.58,
      metalness: variant === 'medical' || variant === 'wholesale' ? 0.45 : 0.1,
    }),
  );

  // 4 corner uprights + slatted back panel
  const postGeo = ctx.tg(new THREE.BoxGeometry(0.05, h, 0.05));
  for (const px of [-w * 0.48, w * 0.48]) {
    for (const pz of [-d * 0.44, d * 0.44]) {
      const post = new THREE.Mesh(postGeo, frameMat);
      post.position.set(px, h * 0.5, pz);
      g.add(post);
    }
  }
  const backPanel = new THREE.Mesh(ctx.tg(new THREE.BoxGeometry(w - 0.06, h - 0.18, 0.03)), frameMat);
  backPanel.position.set(0, h * 0.5 + 0.05, -d * 0.46);
  g.add(backPanel);

  const shelfYs = [0.22, 0.68, 1.14, 1.6];
  const shelfGeo = ctx.tg(new THREE.BoxGeometry(w - 0.06, 0.032, d - 0.04));

  const accentPalette: Record<typeof variant, number[]> = {
    kirana: [0xc8562b, 0x3c7d48, 0xd49a2a, 0x8f4e27],
    tiffin: [0xd2d7dd, 0x388e6c, 0xd88c2c, 0x4ca6d8],
    wholesale: [0xb86f2c, 0x2f6b58, 0xc9a050, 0x4f7c99],
    medical: [0xf4f8f7, 0x2f9b78, 0x3b76a8, 0x7a3818],
    bakery: [0xcf8734, 0xdfac5c, 0x9b4528, 0xf2e4c9],
  };
  const mats = accentPalette[variant].map((c) =>
    ctx.tm(new THREE.MeshStandardMaterial({ color: c, roughness: 0.48 })),
  );
  const lidMat = ctx.tm(new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.4 }));
  const jarGeo = ctx.tg(new THREE.CylinderGeometry(0.055, 0.055, 0.15, 10));
  const lidGeo = ctx.tg(new THREE.CylinderGeometry(0.058, 0.058, 0.024, 10));
  const packGeo = ctx.tg(new THREE.BoxGeometry(0.16, 0.19, 0.13));
  const sackGeo = ctx.tg(new THREE.BoxGeometry(0.28, 0.14, 0.22));

  shelfYs.forEach((sy, levelIdx) => {
    const shelf = new THREE.Mesh(shelfGeo, shelfMat);
    shelf.position.set(0, sy, 0);
    g.add(shelf);

    if (variant === 'medical') {
      // Neat rows of pharmacy boxes & amber bottles at real small scale
      for (let c = 0; c < 8; c++) {
        const ix = -0.7 + c * 0.2;
        if ((c + levelIdx) % 3 === 0) {
          const bottle = new THREE.Mesh(jarGeo, mats[3]);
          bottle.scale.set(0.72, 0.95, 0.72);
          bottle.position.set(ix, sy + 0.085, 0.04);
          const cap = new THREE.Mesh(lidGeo, mats[0]);
          cap.scale.set(0.65, 1, 0.65);
          cap.position.set(ix, sy + 0.165, 0.04);
          g.add(bottle, cap);
        } else {
          const carton = new THREE.Mesh(packGeo, mats[(c + levelIdx) % 3]);
          carton.scale.set(0.85, 0.92, 0.85);
          carton.position.set(ix, sy + 0.1, 0.04);
          g.add(carton);
        }
      }
      return;
    }

    if (variant === 'wholesale' && levelIdx === 0) {
      // Bottom heavy sacks of Assam tea & sugar
      for (let c = 0; c < 5; c++) {
        const sack = new THREE.Mesh(sackGeo, mats[c % 3]);
        sack.position.set(-0.64 + c * 0.32, sy + 0.085, 0.02);
        g.add(sack);
      }
      return;
    }

    for (let c = 0; c < 7; c++) {
      const ix = -0.66 + c * 0.22;
      const mat = mats[(c + levelIdx) % mats.length];
      if ((c + levelIdx) % 2 === 0) {
        const jar = new THREE.Mesh(jarGeo, mat);
        jar.position.set(ix, sy + 0.09, 0.04);
        const cap = new THREE.Mesh(lidGeo, lidMat);
        cap.position.set(ix, sy + 0.175, 0.04);
        g.add(jar, cap);
      } else {
        const pack = new THREE.Mesh(packGeo, mat);
        pack.position.set(ix, sy + 0.11, 0.04);
        g.add(pack);
      }
    }
  });

  parent.add(g);
}
