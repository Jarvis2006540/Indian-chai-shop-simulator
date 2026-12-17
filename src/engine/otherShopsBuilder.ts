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
  animateRealCharacter,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';
import type { ColliderBox } from './shopBuilder';
import type { ProceduralTextureSet } from './textures';

interface OwnerVisual {
  shopDef: OtherShopDefinition;
  shopGroup: THREE.Group;
  interiorGroup: THREE.Group;
  hingedDoorPivot: THREE.Group | null;
  roofMesh: THREE.Mesh;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  realChar: RealCharacterInstance | null;
  mixamoRequested: boolean;
  proxyMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  signTex: THREE.CanvasTexture;
}

interface ResidentVisual {
  id: string;
  modelKey: CharacterModelKey;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  realChar: RealCharacterInstance | null;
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
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly assetUnsubs: (() => void)[] = [];

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, assets: RealAssetLibrary) {
    this.textures = textures;
    this.assets = assets;
    this.group.name = 'RealOtherShopsLayer';
    parent.add(this.group);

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

  private buildRealOpenShop(def: OtherShopDefinition): void {
    const shopGroup = new THREE.Group();
    shopGroup.position.set(def.centerX, 0, def.centerZ);
    // Rotate shop around Y so facingYaw === 0 faces +Z, Math.PI faces -Z
    shopGroup.rotation.y = def.facingYaw;
    this.group.add(shopGroup);

    const w = def.width;
    const d = def.depth;
    const h = 3.9;
    const hw = w / 2;
    const hd = d / 2;

    const floorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xe3d9ca,
        map: this.textures.floorColor,
        roughness: 0.72,
      }),
    );
    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd4bfa2,
        map: this.textures.plasterColor,
        bumpMap: this.textures.plasterBump,
        bumpScale: 0.02,
        roughness: 0.9,
      }),
    );
    const trimMat = this.tm(
      new THREE.MeshStandardMaterial({ color: def.themeColorHex, roughness: 0.65, metalness: 0.12 }),
    );
    const woodMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.teakColor,
        bumpMap: this.textures.teakBump,
        bumpScale: 0.015,
        roughness: 0.52,
      }),
    );
    const counterTopMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 0.36 }),
    );
    const brassMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd49c3a, roughness: 0.28, metalness: 0.85 }),
    );

    // Solid Stone Foundation Plinth extending into terrain (-0.28..+0.02) so walls never float
    const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.16, 0.3, d + 0.16)), trimMat);
    plinth.position.set(0, -0.13, 0);
    plinth.receiveShadow = true;
    shopGroup.add(plinth);

    // Interior Floor & Roof (casting real shadows so interior isn't washed out)
    const floor = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(w, d)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    floor.receiveShadow = true;
    shopGroup.add(floor);

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.3, 0.36, d + 0.3)), trimMat);
    roof.position.set(0, h + 0.18, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    shopGroup.add(roof);

    // Back wall, Left wall, Right wall
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.22)), wallMat);
    backWall.position.set(0, h / 2, -hd + 0.11);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    leftWall.position.set(-hw + 0.11, h / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    rightWall.position.set(hw - 0.11, h / 2, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    shopGroup.add(backWall, leftWall, rightWall);

    // Glazed Display Front (wide 3.6m center doorway + glazed showcase windows when jambs permit)
    const doorHalf = 1.8;
    const jambW = (w - doorHalf * 2) / 2;
    const glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd9eef8,
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    if (jambW > 0.9) {
      for (const side of [-1, 1] as const) {
        const cx = side * (hw - jambW / 2);
        const sill = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, 1.05, 0.24)), wallMat);
        sill.position.set(cx, 0.525, hd - 0.12);
        sill.castShadow = true;
        sill.receiveShadow = true;
        const innerPost = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, h - 1.05, 0.24)), woodMat);
        innerPost.position.set(side * (doorHalf + 0.09), 1.05 + (h - 1.05) / 2, hd - 0.12);
        const outerPost = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h - 1.05, 0.24)), wallMat);
        outerPost.position.set(side * (hw - 0.11), 1.05 + (h - 1.05) / 2, hd - 0.12);
        const paneW = Math.max(0.3, jambW - 0.42);
        const paneH = h - 2.15;
        const pane = new THREE.Mesh(this.tg(new THREE.BoxGeometry(paneW, paneH, 0.04)), glassMat);
        pane.position.set(cx, 1.05 + paneH / 2, hd - 0.12);
        const mullion = new THREE.Mesh(this.tg(new THREE.BoxGeometry(paneW, 0.05, 0.08)), trimMat);
        mullion.position.set(cx, 1.05 + paneH * 0.52, hd - 0.12);
        shopGroup.add(sill, innerPost, outerPost, pane, mullion);
      }
    } else if (jambW > 0.2) {
      const leftJamb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, h, 0.24)), wallMat);
      leftJamb.position.set(-hw + jambW / 2, h / 2, hd - 0.12);
      leftJamb.castShadow = true;
      const rightJamb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(jambW, h, 0.24)), wallMat);
      rightJamb.position.set(hw - jambW / 2, h / 2, hd - 0.12);
      rightJamb.castShadow = true;
      shopGroup.add(leftJamb, rightJamb);
    }

    // Hinged Wooden & Glass Entrance Door held welcomingly open along left jamb
    const hingedDoorPivot = new THREE.Group();
    hingedDoorPivot.position.set(-doorHalf + 0.04, 0, hd - 0.12);
    hingedDoorPivot.rotation.y = -Math.PI * 0.46;
    const doorFrame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.02, 2.35, 0.06)), woodMat);
    doorFrame.position.set(0.51, 1.18, 0);
    const doorPane = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.74, 1.25, 0.03)), glassMat);
    doorPane.position.set(0.51, 1.48, 0);
    const doorHandle = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.05, 0.26, 0.12)), brassMat);
    doorHandle.position.set(0.9, 1.08, 0);
    hingedDoorPivot.add(doorFrame, doorPane, doorHandle);
    shopGroup.add(hingedDoorPivot);

    const frontHeader = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, 1.05, 0.24)), wallMat);
    frontHeader.position.set(0, h - 0.525, hd - 0.12);
    frontHeader.castShadow = true;
    const awning = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.4, 0.14, 1.6)), trimMat);
    awning.position.set(0, 3.05, hd + 0.65);
    awning.rotation.x = 0.2;
    awning.castShadow = true;
    shopGroup.add(frontHeader, awning);

    // Signboard on shop front
    const signTex = this.paintBanner(def.shopName, `${def.ownerName} · ${def.categoryLabel}`, def.themeColorHex);
    const signMat = this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }));
    const signFace = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(Math.min(w - 0.8, 5.2), 0.78)), signMat);
    signFace.position.set(0, 3.45, hd + 0.04);
    shopGroup.add(signFace);

    // Proximity-streamed detailed interior group
    const interiorGroup = new THREE.Group();
    interiorGroup.name = `${def.id}_Interior`;
    shopGroup.add(interiorGroup);

    // Interior Warm Ceiling Tube Fixture (emissive glow without spawning extra dynamic point lights)
    const ceilingTube = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(Math.min(w - 1.8, 2.8), 0.07, 0.12)),
      this.tm(
        new THREE.MeshStandardMaterial({
          color: 0xfff5dc,
          emissive: 0xffe4ad,
          emissiveIntensity: 0.72,
          roughness: 0.3,
        }),
      ),
    );
    ceilingTube.position.set(0, h - 0.16, 0);
    interiorGroup.add(ceilingTube);

    // Shopkeeper Counter (inside shop, facing front entrance)
    const counterW = Math.min(w - 2.2, 3.6);
    const counterBody = new THREE.Mesh(this.tg(new THREE.BoxGeometry(counterW, 0.9, 0.85)), woodMat);
    counterBody.position.set(0, 0.45, -0.35);
    counterBody.castShadow = true;
    counterBody.receiveShadow = true;
    const counterTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(counterW + 0.12, 0.06, 0.96)), counterTopMat);
    counterTop.position.set(0, 0.93, -0.35);
    counterTop.castShadow = true;
    counterTop.receiveShadow = true;
    const cashBox = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.36, 0.14, 0.4)), brassMat);
    cashBox.position.set(counterW * 0.3, 1.03, -0.35);
    interiorGroup.add(counterBody, counterTop, cashBox);

    // Back wall storage shelves stocked with real product packs
    const shelfUnit = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w - 1.6, 2.1, 0.48)), woodMat);
    shelfUnit.position.set(0, 1.05, -hd + 0.55);
    interiorGroup.add(shelfUnit);

    const productFiles = [
      '/models/textures/products/parle_g.jpg',
      '/models/textures/products/maggi.jpg',
      '/models/textures/products/amul_taaza.jpg',
      '/models/textures/products/fortune_oil.jpg',
      '/models/textures/products/dark_fantasy.jpg',
    ];
    for (let i = 0; i < 4; i++) {
      const tex = this.assets.loadTexture(productFiles[(i + def.shopName.length) % productFiles.length], true);
      const box = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(0.32, 0.36, 0.24)),
        this.tm(new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.45 })),
      );
      box.position.set(-1.35 + i * 0.9, 1.65, -hd + 0.62);
      interiorGroup.add(box);
    }

    // Shop-specific custom interior props (weighing scale, glass snack case, idli steamer, milk crates)
    if (def.id === 'shop_kirana' || def.id === 'shop_depot') {
      const scaleBase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, 0.08, 0.24)), brassMat);
      scaleBase.position.set(0.18, 1.0, -0.2);
      const scaleTray = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.11, 0.04, 10)), counterTopMat);
      scaleTray.position.set(0.18, 1.09, -0.2);
      const sackMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xc29e69, roughness: 0.92 }));
      const sack = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.26, 0.3, 0.56, 8)), sackMat);
      sack.position.set(hw - 0.8, 0.28, -hd + 1.0);
      interiorGroup.add(scaleBase, scaleTray, sack);
    }

    if (def.id === 'shop_tiffin' || def.id === 'shop_rival') {
      const steamer = new THREE.Mesh(
        this.tg(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 12)),
        this.tm(new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 0.72, roughness: 0.26 })),
      );
      steamer.position.set(0.35, 1.15, -0.35);
      const snackCase = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.9, 0.44, 0.42)), glassMat);
      snackCase.position.set(-counterW * 0.26, 1.18, -0.18);
      interiorGroup.add(steamer, snackCase);
    }

    if (def.id === 'shop_dairy') {
      const crateMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2c6eb5, roughness: 0.7 }));
      for (let cy = 0; cy < 2; cy++) {
        const crate = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.46, 0.28, 0.36)), crateMat);
        crate.position.set(hw - 0.75, 0.14 + cy * 0.29, -hd + 1.1);
        interiorGroup.add(crate);
      }
    }

    // Real 3D GLB Props inside each other shop depending on shop type
    this.whenReady('rupees', () => {
      const cash = this.assets.instantiateStaticModel('rupees', { targetMaxDim: 0.22 });
      if (cash) {
        cash.position.set(counterW * 0.12, 0.96, -0.25);
        interiorGroup.add(cash);
      }
    });

    if (def.id === 'shop_dairy' || def.id === 'shop_tiffin' || def.id === 'shop_depot') {
      this.whenReady('fridge', () => {
        const fridge = this.assets.instantiateStaticModel('fridge', { targetHeight: 1.92 });
        if (fridge) {
          fridge.position.set(-hw + 0.85, 0.01, -1.35);
          fridge.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (m && m.name === 'Material.001') {
              m.transparent = true;
              m.opacity = 0.24;
              m.depthWrite = false;
            }
          });
          interiorGroup.add(fridge);
        }
      });
    }

    if (def.id === 'shop_rival') {
      this.whenReady('tea_boiler', () => {
        const boiler = this.assets.instantiateStaticModel('tea_boiler', { targetHeight: 0.9 });
        if (boiler) {
          boiler.position.set(-0.65, 0.96, -0.35);
          interiorGroup.add(boiler);
        }
      });
      this.whenReady('lpg_cylinder', () => {
        const cyl = this.assets.instantiateStaticModel('lpg_cylinder', { targetHeight: 0.66 });
        if (cyl) {
          cyl.position.set(1.2, 0.01, -1.6);
          interiorGroup.add(cyl);
        }
      });
    }

    if (def.id === 'shop_kirana') {
      this.whenReady('sugar_bowl', () => {
        const sugar = this.assets.instantiateStaticModel('sugar_bowl', { targetHeight: 0.2 });
        if (sugar) {
          sugar.position.set(-0.55, 0.96, -0.3);
          interiorGroup.add(sugar);
        }
      });
      this.whenReady('wafers', () => {
        const bags = this.assets.instantiateNormalizedParts('wafers', 3, 0.26);
        bags.forEach((bag, idx) => {
          bag.position.set(-0.1 + idx * 0.22, 0.96, -0.2);
          interiorGroup.add(bag);
        });
      });
    }

    // Low-poly outdoor sidewalk seating table & stools outside rival/tiffin shops
    if (def.id === 'shop_rival' || def.id === 'shop_tiffin') {
      const tbl = new THREE.Group();
      tbl.position.set(hw - 1.5, 0.01, hd + 1.25);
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
    }

    // World-space Colliders (walls + counter, leaving 3.6m center doorway open so player can walk inside!)
    const signCos = Math.cos(def.facingYaw); // +1 for +Z shops, -1 for -Z shops
    const fz = def.centerZ + signCos * (hd - 0.12);
    const bz = def.centerZ - signCos * (hd - 0.12);
    this.colliders.push(
      // Left & Right side walls
      { minX: def.centerX - hw - 0.1, maxX: def.centerX - hw + 0.35, minZ: def.centerZ - hd, maxZ: def.centerZ + hd },
      { minX: def.centerX + hw - 0.35, maxX: def.centerX + hw + 0.1, minZ: def.centerZ - hd, maxZ: def.centerZ + hd },
      // Back wall
      { minX: def.centerX - hw, maxX: def.centerX + hw, minZ: bz - 0.25, maxZ: bz + 0.25 },
      // Front left & right jambs (leaving +-1.8m open doorway!)
      { minX: def.centerX - hw, maxX: def.centerX - 1.8, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: def.centerX + 1.8, maxX: def.centerX + hw, minZ: fz - 0.25, maxZ: fz + 0.25 },
      // Counter collider
      {
        minX: def.centerX - counterW / 2 - 0.1,
        maxX: def.centerX + counterW / 2 + 0.1,
        minZ: def.centerZ - signCos * 0.35 - 0.5,
        maxZ: def.centerZ - signCos * 0.35 + 0.5,
      },
    );

    // Real 3D NPC Shop Owner standing behind the counter + Interactive Proxy
    const ownerRoot = new THREE.Group();
    ownerRoot.position.set(def.ownerX, 0.01, def.ownerZ);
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
    ring.position.set(def.visitorSpotX, 0.025, def.visitorSpotZ);
    this.group.add(ring);

    // Floating Nameplate above Shop Owner
    const tagTex = this.paintBanner(def.ownerName, `${def.shopName} · [E] Trade`, def.themeColorHex);
    const sprite = new THREE.Sprite(
      this.tm(new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: true })),
    );
    sprite.position.set(0, 2.25, 0);
    sprite.scale.set(1.85, 0.42, 1);
    ownerRoot.add(sprite);

    const ownerVis: OwnerVisual = {
      shopDef: def,
      shopGroup,
      interiorGroup,
      hingedDoorPivot,
      roofMesh: roof,
      root: ownerRoot,
      articulatedChar,
      realChar: null,
      mixamoRequested: false,
      proxyMesh: proxy,
      ringMesh: ring,
      signTex,
    };
    this.owners.set(def.id, ownerVis);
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
    // 1. Update Shop visibility, proximity interior streaming, doors & Owner animations
    for (const [shopId, vis] of this.owners.entries()) {
      const st = sys.getShopState(shopId);
      const nearView = isInProximityRange(
        playerX,
        playerZ,
        vis.shopDef.centerX,
        vis.shopDef.centerZ,
        qualityProfile.viewDistance + 12,
      );
      vis.shopGroup.visible = nearView;
      vis.root.visible = nearView;
      vis.ringMesh.visible = nearView;
      if (!nearView) continue;

      const nearInterior = isInProximityRange(
        playerX,
        playerZ,
        vis.shopDef.centerX,
        vis.shopDef.centerZ,
        qualityProfile.interiorStreamDistance,
      );
      vis.interiorGroup.visible = nearInterior;
      vis.roofMesh.castShadow = qualityProfile.shadowsEnabled;

      if (vis.hingedDoorPivot) {
        const doorTargetYaw = isInProximityRange(
          playerX,
          playerZ,
          vis.shopDef.centerX,
          vis.shopDef.centerZ,
          6.0,
        )
          ? -Math.PI * 0.56
          : -Math.PI * 0.44;
        vis.hingedDoorPivot.rotation.y += (doorTargetYaw - vis.hingedDoorPivot.rotation.y) * 0.1;
      }

      const isFocused = focusedShopId === shopId;
      (vis.ringMesh.material as THREE.MeshBasicMaterial).opacity = isFocused ? 0.75 : 0;

      // Lazy Mixamo upgrade only when enabled by quality preset and player is within view
      if (qualityProfile.useMixamoCharacterGlbs && !vis.mixamoRequested && nearInterior) {
        vis.mixamoRequested = true;
        this.whenReady(vis.shopDef.ownerModel, () => {
          const charInst = this.assets.instantiateCharacter(vis.shopDef.ownerModel, 1.72, true);
          if (charInst) {
            vis.realChar = charInst;
            vis.root.add(charInst.root);
          }
        });
      }

      const useReal = qualityProfile.useMixamoCharacterGlbs && vis.realChar !== null;
      if (vis.realChar) {
        vis.realChar.root.visible = useReal;
      }
      vis.articulatedChar.root.visible = !useReal;

      // Owner turns politely toward nearby player or visitor
      const distPlayer = Math.hypot(playerX - vis.shopDef.ownerX, playerZ - vis.shopDef.ownerZ);
      let targetYaw = vis.shopDef.facingYaw;
      if (distPlayer < 4.5) {
        targetYaw = Math.atan2(playerX - vis.shopDef.ownerX, playerZ - vis.shopDef.ownerZ);
      }
      vis.root.rotation.y += (targetYaw - vis.root.rotation.y) * 0.08;

      if (useReal && vis.realChar) {
        animateRealCharacter(vis.realChar, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          holdingCup: false,
          sipping: false,
          workingAction: st?.ownerAction ?? 'idle',
          seed: vis.shopDef.centerX,
        });
      } else {
        animateArticulatedHuman(vis.articulatedChar, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          workingAction: st?.ownerAction ?? 'idle',
          talking: distPlayer < 4.5,
          seed: vis.shopDef.centerX,
        });
      }
    }

    // 2. Sync Roaming Neighborhood Pedestrian NPCs visiting the other shops (capped by quality preset)
    const residents = sys.getResidents();
    const residentCap = qualityProfile.tier === 'potato' ? Math.min(3, qualityProfile.maxPedestrians) : residents.length;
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
          root,
          articulatedChar,
          realChar: null,
          parcelMesh: parcel,
        };
        this.residents.set(res.id, rv);
      }

      const dist = Math.hypot(res.x - playerX, res.z - playerZ);
      const visible = i < residentCap && dist <= qualityProfile.viewDistance;
      rv.root.visible = visible;
      if (!visible) continue;

      if (
        qualityProfile.useMixamoCharacterGlbs &&
        !rv.realChar &&
        dist < 36 &&
        this.assets.isLoaded(rv.modelKey)
      ) {
        const inst = this.assets.instantiateCharacter(rv.modelKey, 1.7, true);
        if (inst) {
          rv.realChar = inst;
          rv.root.add(inst.root);
        }
      }

      const useReal = qualityProfile.useMixamoCharacterGlbs && rv.realChar !== null && dist < 38;
      if (rv.realChar) {
        rv.realChar.root.visible = useReal;
      }
      rv.articulatedChar.root.visible = !useReal;
      rv.articulatedChar.castShadow(qualityProfile.shadowsEnabled);

      const groundY = sampleCityGroundElevation(res.x, res.z);
      rv.root.position.set(res.x, groundY, res.z);
      rv.root.rotation.y = res.yaw;
      rv.parcelMesh.visible = res.holdingParcel;

      if (useReal && rv.realChar) {
        animateRealCharacter(rv.realChar, {
          isMoving: res.state === 'Walking',
          walkCycle: res.walkCycle,
          tSec,
          holdingCup: false,
          sipping: false,
          workingAction: res.state === 'Shopping' ? 'serve' : 'idle',
          seed: res.x,
        });
      } else {
        animateArticulatedHuman(rv.articulatedChar, {
          isMoving: res.state === 'Walking',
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
    for (const u of this.assetUnsubs) u();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
