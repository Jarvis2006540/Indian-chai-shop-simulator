import * as THREE from 'three';
import { isInProximityRange, sampleCityGroundElevation } from '../core/cityMapLayout';
import {
  OTHER_SHOP_DEFINITIONS,
  type OtherShopDefinition,
  type OtherShopId,
  type OtherShopsSystem,
} from '../core/otherShops';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  type CharacterModelKey,
  type RealAssetLibrary,
} from './assetLoader';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { AabbCollider } from '../core/playerController';
import type { ColliderBox } from './shopBuilder';
import type { ProceduralTextureSet } from './textures';

import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';
import {
  addIlluminatedChiller,
  addShopDiningSet,
  addShopProductRack,
  mountCoimbatorePropGlb,
  type PropTrackers,
} from './shopInteriorPropsBuilder';

interface OwnerVisual {
  shopDef: OtherShopDefinition;
  baseY: number;
  shopGroup: THREE.Group;
  interiorGroup: THREE.Group;
  hingedDoorPivot: THREE.Group | null;
  shutterCurtain: THREE.Group;
  doorwayCollider: AabbCollider;
  roofMesh: THREE.Mesh;
  fanPivot: THREE.Group;
  bulbMats: THREE.MeshStandardMaterial[];
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  proxyMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  signTex: THREE.CanvasTexture;
  nameSprite: THREE.Sprite;
}

interface ResidentVisual {
  id: string;
  modelKey: CharacterModelKey;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  parcelMesh: THREE.Mesh;
}

export class OtherShopsVisuals {
  public readonly group = new THREE.Group();
  public readonly colliders: ColliderBox[] = [];
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly owners = new Map<OtherShopId, OwnerVisual>();
  private readonly residents = new Map<string, ResidentVisual>();
  private readonly assets: RealAssetLibrary;
  private readonly textures: ProceduralTextureSet;
  private readonly isLowPower: boolean;
  private readonly sharedFloorMat: THREE.MeshStandardMaterial;
  private readonly sharedWallMat: THREE.MeshStandardMaterial;
  private readonly sharedWoodMat: THREE.MeshStandardMaterial;
  private readonly sharedCounterTopMat: THREE.MeshStandardMaterial;
  private readonly sharedBrassMat: THREE.MeshStandardMaterial;
  private readonly sharedGlassMat: THREE.MeshStandardMaterial;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly assetUnsubs: (() => void)[] = [];
  private disposed = false;
  private lastSyncTSec = -1;

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    isLowPower = false,
  ) {
    this.textures = textures;
    this.assets = assets;
    this.isLowPower = isLowPower;
    this.group.name = 'RealOtherShopsLayer';
    parent.add(this.group);

    this.sharedFloorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd8cab8,
        map: this.textures.floorColor,
        roughness: 0.88,
      }),
    );
    this.sharedWallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf2e6d0,
        bumpMap: isLowPower ? undefined : this.textures.plasterBump,
        bumpScale: 0.018,
        roughness: 0.9,
      }),
    );
    this.sharedWoodMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf2e6d6,
        map: this.textures.teakColor,
        bumpMap: isLowPower ? undefined : this.textures.teakBump,
        bumpScale: 0.015,
        roughness: 0.7,
      }),
    );
    this.sharedCounterTopMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xc2b6a4, roughness: 0.82 }),
    );
    this.sharedBrassMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.34, metalness: 0.55 }),
    );
    this.sharedGlassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xbdd6e3,
        roughness: 0.16,
        metalness: 0.08,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );

    for (const def of OTHER_SHOP_DEFINITIONS) {
      this.buildRealOpenShop(def);
    }
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private whenReady(key: Parameters<RealAssetLibrary['loadModel']>[0], cb: () => void): void {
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

  private paintBanner(title: string, subtitle: string, accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1d140e';
      ctx.fillRect(0, 0, 512, 112);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 502, 102);
      ctx.fillStyle = '#faedd8';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title.toUpperCase().slice(0, 26), 256, 42);
      ctx.fillStyle = accentHex;
      ctx.font = '600 18px sans-serif';
      ctx.fillText(subtitle.slice(0, 42), 256, 82);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    return tex;
  }

  private buildRolledUpShutterAndToran(
    parent: THREE.Group,
    doorHalf: number,
    hd: number,
    h: number,
    shutterColor: number,
    shopId: OtherShopId,
  ): THREE.Group {
    const shutterW = doorHalf * 2 + 0.16;
    const zShutter = hd - 0.12;
    const shutterMat = this.tm(new THREE.MeshStandardMaterial({ color: shutterColor, roughness: 0.44, metalness: 0.52 }));
    const slatMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1c2825, roughness: 0.45, metalness: 0.55 }));

    const hood = new THREE.Mesh(this.tg(new THREE.BoxGeometry(shutterW + 0.14, 0.3, 0.32)), shutterMat);
    hood.position.set(0, h - 0.62, zShutter + 0.04);
    const lip = new THREE.Mesh(this.tg(new THREE.BoxGeometry(shutterW + 0.08, 0.05, 0.08)), this.sharedBrassMat);
    lip.position.set(0, h - 0.78, zShutter + 0.02);

    const railGeo = this.tg(new THREE.BoxGeometry(0.07, h - 0.85, 0.1));
    for (const sx of [-doorHalf + 0.02, doorHalf - 0.02]) {
      const rail = new THREE.Mesh(railGeo, slatMat);
      rail.position.set(sx, (h - 0.85) * 0.5, zShutter + 0.02);
      parent.add(rail);
    }

    // Animated full-height corrugated shutter curtain (pivoted at top header y = h - 0.82)
    const curtainH = h - 0.84;
    const curtainGroup = new THREE.Group();
    curtainGroup.userData.noMerge = true;
    curtainGroup.position.set(0, h - 0.82, zShutter + 0.01);
    const panel = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(shutterW - 0.08, curtainH, 0.05)),
      shutterMat,
    );
    panel.position.y = -curtainH * 0.5;
    panel.userData.interactKey = `other_shop:${shopId}`;
    panel.userData.otherShopId = shopId;
    this.interactProxies.push(panel);

    const ribGeo = this.tg(new THREE.BoxGeometry(shutterW - 0.1, 0.035, 0.07));
    for (let r = 1; r <= 7; r++) {
      const rib = new THREE.Mesh(ribGeo, slatMat);
      rib.position.y = -(r / 8) * curtainH;
      curtainGroup.add(rib);
    }
    const bottomLock = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(shutterW - 0.06, 0.08, 0.085)),
      this.sharedBrassMat,
    );
    bottomLock.position.y = -curtainH + 0.04;
    curtainGroup.add(panel, bottomLock);

    // Marigold entrance Poo Mala draped cleanly over open bay
    const goldMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf49d1a, roughness: 0.72 }));
    const orangeMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe35f1e, roughness: 0.74 }));
    const puffGeo = this.tg(new THREE.SphereGeometry(0.045, 6, 6));
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const mx = -doorHalf + 0.14 + t * (doorHalf * 2 - 0.28);
      const sag = Math.sin(t * Math.PI) * 0.18;
      const bead = new THREE.Mesh(puffGeo, i % 3 === 0 ? orangeMat : goldMat);
      bead.position.set(mx, h - 1.08 - sag, zShutter + 0.12);
      parent.add(bead);
    }
    parent.add(hood, lip, curtainGroup);
    return curtainGroup;
  }

  private buildCeilingFanAndPendants(
    interiorGroup: THREE.Group,
    h: number,
  ): { fanPivot: THREE.Group; bulbMats: THREE.MeshStandardMaterial[] } {
    const ironMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.65, metalness: 0.35 }));
    const fanMount = new THREE.Group();
    fanMount.position.set(0, h - 0.05, 0.25);
    const rod = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.016, 0.016, 0.45, 8)), ironMat);
    rod.position.y = -0.22;
    const fanPivot = new THREE.Group();
    fanPivot.userData.noMerge = true;
    fanPivot.position.y = -0.45;
    const hub = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12)), this.sharedWoodMat);
    const ring = new THREE.Mesh(this.tg(new THREE.TorusGeometry(0.11, 0.01, 6, 14)), this.sharedBrassMat);
    ring.rotation.x = Math.PI / 2;
    fanPivot.add(hub, ring);
    const bladeGeo = this.tg(new THREE.BoxGeometry(0.5, 0.012, 0.11));
    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.y = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, this.sharedWoodMat);
      blade.position.set(0.35, 0, 0);
      blade.rotation.x = 0.12;
      arm.add(blade);
      fanPivot.add(arm);
    }
    fanMount.add(rod, fanPivot);
    interiorGroup.add(fanMount);

    const bulbMats: THREE.MeshStandardMaterial[] = [];
    const cordGeo = this.tg(new THREE.CylinderGeometry(0.01, 0.01, 0.65, 6));
    const shadeGeo = this.tg(new THREE.ConeGeometry(0.2, 0.14, 10, 1, true));
    const bulbGeo = this.tg(new THREE.SphereGeometry(0.055, 8, 8));
    const shadeMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xc58b32, roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide }),
    );
    for (const [lx, lz] of [[-1.35, -0.35], [1.35, -0.35]] as const) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, h - 0.68, lz);
      const cord = new THREE.Mesh(cordGeo, ironMat);
      cord.position.y = 0.32;
      const shade = new THREE.Mesh(shadeGeo, shadeMat);
      const bulbMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: 0xffe4ad,
          emissive: 0xffb347,
          emissiveIntensity: 0.55,
          roughness: 0.24,
        }),
      );
      bulbMats.push(bulbMat);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = -0.05;
      lamp.add(cord, shade, bulb);
      interiorGroup.add(lamp);
    }
    return { fanPivot, bulbMats };
  }

  private buildRealOpenShop(def: OtherShopDefinition): void {
    const baseY = sampleCityGroundElevation(def.centerX, def.centerZ);
    const shopGroup = new THREE.Group();
    shopGroup.position.set(def.centerX, baseY, def.centerZ);
    // Rotate shop around Y so facingYaw === 0 faces +Z, Math.PI faces -Z
    shopGroup.rotation.y = def.facingYaw;
    this.group.add(shopGroup);

    const w = def.width;
    const d = def.depth;
    const h = 3.9;
    const hw = w / 2;
    const hd = d / 2;

    const floorMat = this.sharedFloorMat;
    const wallHexByShop: Record<OtherShopId, number> = {
      shop_kirana: 0xf4e4c1, // Warm turmeric cream
      shop_dairy: 0xeaf0e6,  // Nilgiri cream-white
      shop_rival: 0xf2dfd0,  // Sunlit sandstone
      shop_tiffin: 0xf0ead6, // Banana-leaf ivory
      shop_depot: 0xe4eaef,  // Clean industrial cream-blue
    };
    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: wallHexByShop[def.id] ?? 0xf2e6d0,
        bumpMap: this.isLowPower ? undefined : this.textures.plasterBump,
        bumpScale: 0.018,
        roughness: 0.88,
      }),
    );
    const trimMat = this.tm(
      new THREE.MeshStandardMaterial({ color: def.themeColorHex, roughness: 0.76, metalness: 0.06 }),
    );
    const terracottaMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xa64a28, roughness: 0.82 }));
    const woodMat = this.sharedWoodMat;
    const counterTopMat = this.sharedCounterTopMat;
    const brassMat = this.sharedBrassMat;

    // Solid Stone Foundation Plinth + Welcoming Veranda Step Apron extending into ground
    const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.32, 0.32, d + 1.15)), trimMat);
    plinth.position.set(0, -0.14, 0.45);
    plinth.receiveShadow = true;
    const step = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 0.12, 0.48)), counterTopMat);
    step.position.set(0, 0.02, hd + 1.08);
    shopGroup.add(plinth, step);

    // Interior Floor & Gabled Overhanging Terracotta Roof
    const floor = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(w, d + 0.8)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.025, 0.35);
    floor.receiveShadow = true;
    shopGroup.add(floor);

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.56, 0.32, d + 0.56)), trimMat);
    roof.position.set(0, h + 0.16, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    roof.userData.preserveShadow = true;
    const gableCap = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.55, w + 0.72, 4)), terracottaMat);
    gableCap.rotation.z = Math.PI / 2;
    gableCap.rotation.x = Math.PI / 4;
    gableCap.scale.set(0.65, 1, 2.2);
    gableCap.position.set(0, h + 0.46, 0);
    shopGroup.add(roof, gableCap);

    // Back wall, Left wall, Right wall
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.22)), wallMat);
    backWall.position.set(0, h / 2, -hd + 0.11);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    backWall.userData.preserveShadow = true;
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    leftWall.position.set(-hw + 0.11, h / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    leftWall.userData.preserveShadow = true;
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    rightWall.position.set(hw - 0.11, h / 2, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    rightWall.userData.preserveShadow = true;
    shopGroup.add(backWall, leftWall, rightWall);

    // Glazed Display Front + Corner Veranda Pillars + Rolled-Up Storefront Shutter + Marigold Toran
    const doorHalf = 1.8;
    const jambW = (w - doorHalf * 2) / 2;
    const glassMat = this.sharedGlassMat;
    if (jambW > 0.9) {
      for (const side of [-1, 1] as const) {
        const cx = side * (hw - jambW / 2);
        const sill = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, 1.05, 0.24)), wallMat);
        sill.position.set(cx, 0.525, hd - 0.12);
        sill.receiveShadow = true;
        const ledge = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, 0.08, 0.38)), counterTopMat);
        ledge.position.set(cx, 1.06, hd - 0.06);
        const innerPost = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.2, h - 1.05, 0.24)), woodMat);
        innerPost.position.set(side * (doorHalf + 0.09), 1.05 + (h - 1.05) / 2, hd - 0.12);
        const outerPost = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.24, h - 1.05, 0.24)), wallMat);
        outerPost.position.set(side * (hw - 0.12), 1.05 + (h - 1.05) / 2, hd - 0.12);
        const paneW = Math.max(0.3, jambW - 0.42);
        const paneH = h - 2.15;
        const pane = new THREE.Mesh(this.tg(new THREE.BoxGeometry(paneW, paneH, 0.04)), glassMat);
        pane.position.set(cx, 1.05 + paneH / 2, hd - 0.12);
        const mullion = new THREE.Mesh(this.tg(new THREE.BoxGeometry(paneW, 0.05, 0.08)), trimMat);
        mullion.position.set(cx, 1.05 + paneH * 0.52, hd - 0.12);
        // Front veranda porch pillar supporting awning overhang
        const porchCol = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.2, 2.95, 0.2)), woodMat);
        porchCol.position.set(side * (hw - 0.24), 1.48, hd + 0.88);
        const colBase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.3, 0.28, 0.3)), counterTopMat);
        colBase.position.set(side * (hw - 0.24), 0.14, hd + 0.88);
        shopGroup.add(sill, ledge, innerPost, outerPost, pane, mullion, porchCol, colBase);
      }
    } else if (jambW > 0.2) {
      const leftJamb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, h, 0.24)), wallMat);
      leftJamb.position.set(-hw + jambW / 2, h / 2, hd - 0.12);
      const rightJamb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, h, 0.24)), wallMat);
      rightJamb.position.set(hw - jambW / 2, h / 2, hd - 0.12);
      shopGroup.add(leftJamb, rightJamb);
    }

    const shutterColors: Record<OtherShopId, number> = {
      shop_kirana: 0x2a5646,
      shop_dairy: 0x1e5c4c,
      shop_rival: 0x214a42,
      shop_tiffin: 0x5c3721,
      shop_depot: 0x294861,
    };
    const shutterCurtain = this.buildRolledUpShutterAndToran(
      shopGroup,
      doorHalf,
      hd,
      h,
      shutterColors[def.id] ?? 0x214a42,
      def.id,
    );

    // Hinged Wooden & Glass Entrance Door held welcomingly open along left jamb
    const hingedDoorPivot = new THREE.Group();
    hingedDoorPivot.userData.noMerge = true;
    hingedDoorPivot.position.set(-doorHalf + 0.04, 0, hd - 0.12);
    hingedDoorPivot.rotation.y = -Math.PI * 0.46;
    const doorFrame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.02, 2.35, 0.06)), woodMat);
    doorFrame.position.set(0.51, 1.18, 0);
    const doorPane = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.74, 1.25, 0.03)), glassMat);
    doorPane.position.set(0.51, 1.48, 0);
    const doorHandle = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.05, 0.26, 0.12)), brassMat);
    doorHandle.position.set(0.9, 1.08, 0);
    hingedDoorPivot.add(doorFrame, doorPane, doorHandle);
    const doorBatch = mergeStaticMeshesWithVertexColors(hingedDoorPivot, this.disposableMats, 0, true);
    this.disposableGeos.push(...doorBatch.createdGeos);
    shopGroup.add(hingedDoorPivot);

    const frontHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, 0.62, 0.24)), wallMat);
    frontHeader.position.set(0, h - 0.31, hd - 0.12);
    frontHeader.castShadow = true;
    frontHeader.userData.preserveShadow = true;
    const awning = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.44, 0.12, 1.48)), terracottaMat);
    awning.position.set(0, 3.04, hd + 0.55);
    awning.rotation.x = 0.22;
    const ironMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.65, metalness: 0.35 }),
    );
    for (const bx of [-w * 0.44, 0, w * 0.44]) {
      const bracket = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.06, 0.06, 1.1)), ironMat);
      bracket.position.set(bx, 2.86, hd + 0.42);
      bracket.rotation.x = -Math.PI / 5.5;
      shopGroup.add(bracket);
    }
    shopGroup.add(frontHeader, awning);

    // Signboard on shop front
    const signTex = this.paintBanner(def.shopName, `${def.ownerName} · ${def.categoryLabel}`, def.themeColorHex);
    const signMat = this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.52 }));
    const signFace = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(Math.min(w - 0.6, 5.4), 0.78)), signMat);
    signFace.position.set(0, 3.48, hd + 0.05);
    signFace.userData.noMerge = true;
    shopGroup.add(signFace);

    // Proximity-streamed detailed interior group
    const interiorGroup = new THREE.Group();
    interiorGroup.name = `${def.id}_Interior`;
    interiorGroup.userData.noMerge = true;
    shopGroup.add(interiorGroup);

    const { fanPivot, bulbMats } = this.buildCeilingFanAndPendants(interiorGroup, h);

    // Non-batched group for streamed 3D interior GLB models
    const asyncPropsGroup = new THREE.Group();
    asyncPropsGroup.name = `${def.id}_AsyncProps`;
    asyncPropsGroup.userData.noMerge = true;
    interiorGroup.add(asyncPropsGroup);

    const isCancelled = () => this.disposed;
    const shopCos = Math.cos(def.facingYaw);
    const shopSin = Math.sin(def.facingYaw);
    const pushShopLocalCollider = (lx: number, lz: number, localRotY: number, halfW: number, halfD: number) => {
      const wx = def.centerX + lx * shopCos + lz * shopSin;
      const wz = def.centerZ - lx * shopSin + lz * shopCos;
      const rCos = Math.abs(Math.cos(def.facingYaw + localRotY));
      const rSin = Math.abs(Math.sin(def.facingYaw + localRotY));
      const cw = halfW * rCos + halfD * rSin;
      const cd = halfW * rSin + halfD * rCos;
      this.colliders.push({
        minX: wx - cw,
        maxX: wx + cw,
        minZ: wz - cd,
        maxZ: wz + cd,
      });
    };
    const mountInterior = (
      file: string,
      opts: { targetHeight?: number; targetMaxDim?: number; scale?: number; stripFloorSlab?: boolean },
      pos: readonly [number, number, number],
      rotY = 0,
      colliderHalfExtents?: readonly [number, number],
    ) => {
      mountCoimbatorePropGlb(
        asyncPropsGroup,
        `/models/coimbatore/interiors/${file}`,
        opts,
        pos,
        rotY,
        isCancelled,
      );
      if (colliderHalfExtents) {
        pushShopLocalCollider(pos[0], pos[2], rotY, colliderHalfExtents[0], colliderHalfExtents[1]);
      }
    };

    const propCtx: PropTrackers = {
      tg: (geom) => this.tg(geom),
      tm: (mat) => this.tm(mat),
      glassMat,
      woodMat,
      brassMat,
      counterTopMat: this.sharedCounterTopMat,
    };

    if (def.id === 'shop_kirana') {
      mountInterior('checkout-lane-02.glb', { targetMaxDim: 2.45, stripFloorSlab: true }, [0, 0.025, -0.25], 0);
      mountInterior('aisle-03-gondola.glb', { targetMaxDim: 2.65, stripFloorSlab: true }, [-1.55, 0.025, -2.75], 0, [1.22, 0.58]);
      addShopProductRack(propCtx, interiorGroup, 1.85, -2.85, 0, 'kirana');
      pushShopLocalCollider(1.85, -2.85, 0, 0.9, 0.28);
      addShopProductRack(propCtx, interiorGroup, -2.65, 1.35, Math.PI / 2, 'kirana');
      pushShopLocalCollider(-2.65, 1.35, Math.PI / 2, 0.9, 0.28);
      mountInterior('fresh-produce-stand.glb', { targetMaxDim: 2.35, stripFloorSlab: true }, [2.4, 0.025, 1.35], -Math.PI / 2, [1.12, 0.72]);
    } else if (def.id === 'shop_dairy') {
      mountInterior('sweet-pastry-case.glb', { targetMaxDim: 2.45 }, [0, 0.025, -0.22], 0);
      mountInterior('fresh-bread-stand.glb', { targetMaxDim: 2.45 }, [-1.7, 0.025, -2.95], 0, [1.15, 0.46]);
      mountInterior('bakery-rack.glb', { targetMaxDim: 2.25 }, [1.8, 0.025, -2.75], 0, [0.75, 0.55]);
      addIlluminatedChiller(propCtx, interiorGroup, -2.65, 1.35, Math.PI / 2, 'dairy');
      pushShopLocalCollider(-2.65, 1.35, Math.PI / 2, 0.65, 0.35);
      addShopProductRack(propCtx, interiorGroup, 2.65, 1.35, -Math.PI / 2, 'bakery');
      pushShopLocalCollider(2.65, 1.35, -Math.PI / 2, 0.9, 0.28);
    } else if (def.id === 'shop_rival') {
      mountInterior('sweet-shop-cabinet.glb', { targetMaxDim: 2.75 }, [0, 0.025, -0.32], 0);
      mountInterior('bakery-rack.glb', { targetMaxDim: 2.2 }, [-2.15, 0.025, -2.65], 0, [0.74, 0.52]);
      mountInterior('fresh-bread-stand.glb', { targetMaxDim: 2.45 }, [1.9, 0.025, -2.7], 0, [1.15, 0.46]);
      addShopProductRack(propCtx, interiorGroup, -2.85, 1.2, Math.PI / 2, 'bakery');
      pushShopLocalCollider(-2.85, 1.2, Math.PI / 2, 0.9, 0.28);
      addIlluminatedChiller(propCtx, interiorGroup, 2.85, 1.2, -Math.PI / 2, 'dairy');
      pushShopLocalCollider(2.85, 1.2, -Math.PI / 2, 0.65, 0.35);
    } else if (def.id === 'shop_tiffin') {
      mountInterior('sweet-pastry-case.glb', { targetMaxDim: 2.45 }, [0, 0.025, -0.32], 0);
      mountInterior('sweet-shop-cabinet.glb', { targetMaxDim: 2.7 }, [-1.85, 0.025, -2.65], 0, [1.28, 0.52]);
      mountInterior('fresh-bread-stand.glb', { targetMaxDim: 2.35 }, [2.0, 0.025, -2.7], 0, [1.1, 0.45]);
      addShopProductRack(propCtx, interiorGroup, -2.85, 1.2, Math.PI / 2, 'tiffin');
      pushShopLocalCollider(-2.85, 1.2, Math.PI / 2, 0.9, 0.28);
      addIlluminatedChiller(propCtx, interiorGroup, 2.85, 1.2, -Math.PI / 2, 'dairy');
      pushShopLocalCollider(2.85, 1.2, -Math.PI / 2, 0.65, 0.35);
      addShopDiningSet(propCtx, interiorGroup, -2.15, 2.3, true);
      pushShopLocalCollider(-2.15, 2.3, 0, 0.68, 0.42);
    } else if (def.id === 'shop_depot') {
      mountInterior('checkout-lane-02.glb', { targetMaxDim: 2.65, stripFloorSlab: true }, [0, 0.025, -0.25], 0);
      mountInterior('aisle-03-gondola.glb', { targetMaxDim: 2.75, stripFloorSlab: true }, [-2.1, 0.025, -2.75], 0, [1.28, 0.62]);
      addShopProductRack(propCtx, interiorGroup, 2.05, -2.85, 0, 'wholesale');
      pushShopLocalCollider(2.05, -2.85, 0, 0.9, 0.28);
      addShopProductRack(propCtx, interiorGroup, -3.2, 1.25, Math.PI / 2, 'wholesale');
      pushShopLocalCollider(-3.2, 1.25, Math.PI / 2, 0.9, 0.28);
      mountInterior('fresh-produce-stand.glb', { targetMaxDim: 2.45, stripFloorSlab: true }, [3.05, 0.025, 1.25], -Math.PI / 2, [1.18, 0.76]);
    }

    const shopBatch = mergeStaticMeshesWithVertexColors(shopGroup, this.disposableMats, 0, true);
    this.disposableGeos.push(...shopBatch.createdGeos);

    // Outdoor veranda sidewalk bench & tea table cleanly positioned at front porch side
    if (def.id === 'shop_rival' || def.id === 'shop_tiffin' || def.id === 'shop_dairy') {
      const tbl = new THREE.Group();
      tbl.position.set(hw - 1.45, 0.02, hd + 1.38);
      const tTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.05, 0.65)), woodMat);
      tTop.position.y = 0.74;
      const tLegGeo = this.tg(new THREE.BoxGeometry(0.06, 0.72, 0.06));
      for (const [lx, lz] of [[-0.4, -0.24], [0.4, -0.24], [-0.4, 0.24], [0.4, 0.24]]) {
        const leg = new THREE.Mesh(tLegGeo, trimMat);
        leg.position.set(lx, 0.36, lz);
        tbl.add(leg);
      }
      const stoolGeo = this.tg(new THREE.BoxGeometry(0.32, 0.42, 0.32));
      for (const sz of [-0.55, 0.55]) {
        const stool = new THREE.Mesh(stoolGeo, woodMat);
        stool.position.set(0, 0.21, sz);
        tbl.add(stool);
      }
      tbl.add(tTop);
      shopGroup.add(tbl);
      pushShopLocalCollider(hw - 1.45, hd + 1.38, 0, 0.48, 0.65);
    }

    // World-space Colliders (walls + center counter, leaving 3.6m center doorway open so player can walk inside!)
    const signCos = Math.cos(def.facingYaw); // +1 for +Z shops, -1 for -Z shops
    const fz = def.centerZ + signCos * (hd - 0.12);
    const bz = def.centerZ - signCos * (hd - 0.12);
    const counterHalfW = def.id === 'shop_rival' ? 1.42 : def.id === 'shop_depot' ? 1.38 : 1.28;
    this.colliders.push(
      // Left & Right side walls
      { minX: def.centerX - hw - 0.1, maxX: def.centerX - hw + 0.35, minZ: def.centerZ - hd, maxZ: def.centerZ + hd },
      { minX: def.centerX + hw - 0.35, maxX: def.centerX + hw + 0.1, minZ: def.centerZ - hd, maxZ: def.centerZ + hd },
      // Back wall
      { minX: def.centerX - hw, maxX: def.centerX + hw, minZ: bz - 0.25, maxZ: bz + 0.25 },
      // Front left & right jambs (leaving +-1.8m open doorway!)
      { minX: def.centerX - hw, maxX: def.centerX - 1.8, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: def.centerX + 1.8, maxX: def.centerX + hw, minZ: fz - 0.25, maxZ: fz + 0.25 },
      // Center counter / showcase collider
      {
        minX: def.centerX - counterHalfW,
        maxX: def.centerX + counterHalfW,
        minZ: def.centerZ - signCos * 0.28 - 0.52,
        maxZ: def.centerZ - signCos * 0.28 + 0.52,
      },
    );

    // Real 3D NPC Shop Owner standing behind the counter atop actual ground baseY + Interactive Proxy
    const ownerRoot = new THREE.Group();
    ownerRoot.position.set(def.ownerX, baseY + 0.02, def.ownerZ);
    ownerRoot.rotation.y = def.facingYaw;
    this.group.add(ownerRoot);

    const articulatedChar = createArticulatedHuman({
      targetHeight: 1.72,
      shirtColor: new THREE.Color(def.themeColorHex).getHex(),
      accessory: def.id === 'shop_rival' || def.id === 'shop_tiffin' ? 'apron' : 'none',
      accessoryColor: 0xf4ead6,
      seed: def.centerX + def.centerZ,
    });
    ownerRoot.add(articulatedChar.root);

    const proxy = new THREE.Mesh(
      this.tg(new THREE.CylinderGeometry(0.65, 0.65, 1.9, 10)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.y = 0.95;
    proxy.userData.interactKey = `other_shop:${def.id}`;
    proxy.userData.otherShopId = def.id;
    ownerRoot.add(proxy);
    this.interactProxies.push(proxy);

    const ring = new THREE.Mesh(
      this.tg(new THREE.RingGeometry(0.55, 0.72, 24)),
      this.tm(
        new THREE.MeshBasicMaterial({
          color: 0x7ecbb9,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.visitorSpotX, baseY + 0.035, def.visitorSpotZ);
    ring.visible = false;
    this.group.add(ring);

    // Floating Nameplate above Shop Owner
    const tagTex = this.paintBanner(def.ownerName, `${def.shopName} · [E] Trade`, def.themeColorHex);
    const sprite = new THREE.Sprite(
      this.tm(new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: true })),
    );
    sprite.position.set(0, 2.25, 0);
    sprite.scale.set(1.85, 0.42, 1);
    sprite.visible = false;
    ownerRoot.add(sprite);

    const ownerVis: OwnerVisual = {
      shopDef: def,
      baseY,
      shopGroup,
      interiorGroup,
      hingedDoorPivot,
      shutterCurtain,
      doorwayCollider: {
        minX: def.centerX - 1.85,
        maxX: def.centerX + 1.85,
        minZ: fz - 0.25,
        maxZ: fz + 0.25,
      },
      roofMesh: roof,
      fanPivot,
      bulbMats,
      root: ownerRoot,
      articulatedChar,
      coimbatoreChar: null,
      proxyMesh: proxy,
      ringMesh: ring,
      signTex,
      nameSprite: sprite,
    };
    this.owners.set(def.id, ownerVis);
  }

  public appendClosedDoorColliders(out: AabbCollider[]): void {
    for (const vis of this.owners.values()) {
      if (vis.shutterCurtain.scale.y > 0.35) {
        out.push(vis.doorwayCollider);
      }
    }
  }

  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', { isSoftwareGl: false });

  public sync(
    sys: OtherShopsSystem,
    focusedShopId: OtherShopId | null,
    playerX: number,
    playerZ: number,
    tSec: number,
    qualityProfile: QualityProfile = OtherShopsVisuals.FALLBACK_QUALITY,
  ): void {
    const dt = this.lastSyncTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;
    // 1. Update Shop visibility, proximity interior streaming, doors & Owner animations
    for (const [shopId, vis] of this.owners.entries()) {
      const st = sys.getShopState(shopId);
      const isShopOpen = st?.isOpen ?? true;
      const openProgress = st?.openProgress ?? 1;
      const shopRange = Math.max(120, qualityProfile.viewDistance + 12);
      const nearView = isInProximityRange(
        playerX,
        playerZ,
        vis.shopDef.centerX,
        vis.shopDef.centerZ,
        shopRange,
      );
      vis.shopGroup.visible = nearView;
      vis.root.visible = nearView && isShopOpen;
      if (!nearView) {
        vis.ringMesh.visible = false;
        vis.nameSprite.visible = false;
        continue;
      }

      // Real-time animated rolling shutter (0.09 tucked at top when open -> 1.0 full height when closed)
      vis.shutterCurtain.scale.y = 1.0 - openProgress * 0.91;

      const interiorRange = Math.max(36, qualityProfile.interiorStreamDistance);
      const nearInterior = isInProximityRange(
        playerX,
        playerZ,
        vis.shopDef.centerX,
        vis.shopDef.centerZ,
        interiorRange,
      );
      // Always show interior counters, racks & goods whenever the shop facade is in view (no hollow street shells!)
      vis.interiorGroup.visible = true;
      vis.roofMesh.castShadow = qualityProfile.shadowsEnabled;
      vis.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      if (nearInterior) {
        if (isShopOpen) {
          vis.fanPivot.rotation.y += dt * 4.2;
        }
        const warmPulse = isShopOpen
          ? 1.65 + Math.sin(tSec * 2.1 + vis.shopDef.centerX) * 0.14
          : 0.04;
        for (const bm of vis.bulbMats) {
          bm.emissiveIntensity = warmPulse;
        }
      }

      if (vis.hingedDoorPivot) {
        const doorTargetYaw = !isShopOpen
          ? 0
          : isInProximityRange(playerX, playerZ, vis.shopDef.centerX, vis.shopDef.centerZ, 6.0)
            ? -Math.PI * 0.56
            : -Math.PI * 0.44;
        vis.hingedDoorPivot.rotation.y += (doorTargetYaw - vis.hingedDoorPivot.rotation.y) * 0.12;
      }

      const ownerX = st?.ownerCurrentX ?? vis.shopDef.ownerX;
      const ownerZ = st?.ownerCurrentZ ?? vis.shopDef.ownerZ;
      vis.root.position.set(ownerX, vis.baseY + 0.02, ownerZ);

      const isFocused = focusedShopId === shopId;
      vis.ringMesh.visible = isFocused && isShopOpen;
      (vis.ringMesh.material as THREE.MeshBasicMaterial).opacity = isFocused && isShopOpen ? 0.75 : 0;

      if (!isShopOpen) {
        vis.nameSprite.visible = false;
        continue;
      }

      if (!vis.coimbatoreChar && nearInterior) {
        const kovai = tryInstantiateCoimbatoreHuman(
          pickCoimbatoreCharacterUrl(vis.shopDef.ownerModel),
          { targetHeight: 1.72, castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' },
        );
        if (kovai) {
          vis.coimbatoreChar = kovai;
          vis.root.add(kovai.root);
        }
      }
      const useKovai = vis.coimbatoreChar !== null;
      if (vis.coimbatoreChar) {
        vis.coimbatoreChar.root.visible = useKovai;
        if (useKovai) {
          vis.coimbatoreChar.setCastShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');
        }
      }
      vis.articulatedChar.root.visible = !useKovai;

      // Owner walks inside front/side aisles & turns via shortest-angle wrap toward nearby player or doorway
      const distPlayer = Math.hypot(playerX - ownerX, playerZ - ownerZ);
      vis.nameSprite.visible = distPlayer < 7.2 || isFocused;
      const isMoving = st?.ownerIsMoving ?? false;
      let targetYaw = st?.ownerYaw ?? vis.shopDef.facingYaw;
      if (distPlayer < 4.8 && (!isMoving || isFocused)) {
        targetYaw = Math.atan2(playerX - ownerX, playerZ - ownerZ);
      }
      const yawDiff = Math.atan2(
        Math.sin(targetYaw - vis.root.rotation.y),
        Math.cos(targetYaw - vis.root.rotation.y),
      );
      vis.root.rotation.y += yawDiff * Math.min(1, 0.14);

      if (useKovai && vis.coimbatoreChar) {
        vis.coimbatoreChar.play(isMoving ? 'Walk' : distPlayer < 4.5 ? 'Wave' : 'Idle', 0.24);
        vis.coimbatoreChar.update(dt);
      } else {
        animateArticulatedHuman(vis.articulatedChar, {
          isMoving,
          walkCycle: st?.ownerWalkCycle ?? 0,
          tSec,
          workingAction: st?.ownerAction ?? 'idle',
          talking: distPlayer < 4.5 && !isMoving,
          seed: vis.shopDef.centerX,
        });
      }
    }

    // 2. Sync Roaming Neighborhood Pedestrian NPCs visiting the other shops (capped by quality preset)
    const residents = sys.getResidents();
    const residentCap = qualityProfile.tier === 'potato' ? Math.min(1, qualityProfile.maxPedestrians) : residents.length;
    for (let i = 0; i < residents.length; i++) {
      const res = residents[i];
      let rv = this.residents.get(res.id);
      if (!rv) {
        const root = new THREE.Group();
        const articulatedChar = createArticulatedHuman({
          targetHeight: 1.68,
          accessory: i % 2 === 0 ? 'bag' : 'none',
          seed: (i + 1) * 19,
        });
        const parcel = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(0.18, 0.16, 0.14)),
          this.tm(new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.85 })),
        );
        parcel.position.set(0.22, 0.92, 0.18);
        root.add(articulatedChar.root, parcel);
        this.group.add(root);
        rv = {
          id: res.id,
          modelKey: res.modelKey,
          coimbatoreUrl: pickCoimbatoreCharacterUrl(res.modelKey),
          root,
          articulatedChar,
          coimbatoreChar: null,
          parcelMesh: parcel,
        };
        this.residents.set(res.id, rv);
      }

      const dist = Math.hypot(res.x - playerX, res.z - playerZ);
      const visible = i < residentCap && dist <= qualityProfile.viewDistance;
      rv.root.visible = visible;
      if (!visible) continue;

      if (!rv.coimbatoreChar && dist < 40) {
        const kovai = tryInstantiateCoimbatoreHuman(rv.coimbatoreUrl, {
          targetHeight: 1.7,
          castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato',
        });
        if (kovai) {
          rv.coimbatoreChar = kovai;
          rv.root.add(kovai.root);
        }
      }
      const useKovai = rv.coimbatoreChar !== null;
      if (rv.coimbatoreChar) {
        rv.coimbatoreChar.root.visible = useKovai;
        if (useKovai) {
          rv.coimbatoreChar.setCastShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');
        }
      }
      rv.articulatedChar.root.visible = !useKovai;
      rv.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      const groundY = sampleCityGroundElevation(res.x, res.z);
      rv.root.position.set(res.x, groundY, res.z);
      rv.root.rotation.y = res.yaw;
      rv.parcelMesh.visible = res.holdingParcel;

      const isResidentWalking =
        res.state === 'Walking' || res.state === 'Entering' || res.state === 'Exiting';
      if (useKovai && rv.coimbatoreChar) {
        rv.coimbatoreChar.play(isResidentWalking ? 'Walk' : 'Talk', 0.24);
        rv.coimbatoreChar.update(dt);
      } else {
        animateArticulatedHuman(rv.articulatedChar, {
          isMoving: isResidentWalking,
          walkCycle: res.walkCycle,
          tSec,
          workingAction: res.state === 'Shopping' ? 'serve' : 'idle',
          talking: res.state === 'Shopping',
          carryingBag: res.holdingParcel,
          seed: i * 17,
        });
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const u of this.assetUnsubs) u();
    for (const o of this.owners.values()) o.coimbatoreChar?.dispose();
    for (const r of this.residents.values()) r.coimbatoreChar?.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
