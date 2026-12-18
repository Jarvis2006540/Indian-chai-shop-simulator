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
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ColliderBox } from './shopBuilder';
import type { ProceduralTextureSet } from './textures';

interface OwnerVisual {
  shopDef: OtherShopDefinition;
  stallGroup: THREE.Group;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  realChar: RealCharacterInstance | null;
  mixamoRequested: boolean;
  proxyMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  nameplateSprite: THREE.Sprite;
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

/**
 * Renders live animated merchant counters, NPC traders & roaming neighborhood
 * shoppers integrated directly into `coimbatore-full-map.glb`'s open bazaar bays
 * and arcade storefronts with zero overlapping building boxes.
 */
export class OtherShopsVisuals {
  public readonly group = new THREE.Group();
  public readonly colliders: ColliderBox[] = [];
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly owners = new Map<OtherShopId, OwnerVisual>();
  private readonly residents = new Map<string, ResidentVisual>();
  private readonly assets: RealAssetLibrary;
  private readonly textures: ProceduralTextureSet;
  private readonly isLowPower: boolean;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly assetUnsubs: (() => void)[] = [];
  private disposed = false;

  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly counterTopMat: THREE.MeshStandardMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly parcelMat: THREE.MeshStandardMaterial;
  private readonly signBgMat: THREE.MeshStandardMaterial;

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    isLowPower = false,
  ) {
    this.textures = textures;
    this.assets = assets;
    this.isLowPower = isLowPower;
    this.group.name = 'CoimbatoreMerchantCountersLayer';
    parent.add(this.group);

    this.woodMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.teakColor,
        bumpMap: this.textures.teakBump,
        bumpScale: 0.015,
        roughness: 0.54,
      }),
    );
    this.counterTopMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 0.36 }),
    );
    this.brassMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xd49c3a, roughness: 0.28, metalness: 0.85 }),
    );
    this.parcelMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.85 }));
    this.signBgMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x264b42, roughness: 0.6 }));

    for (const def of OTHER_SHOP_DEFINITIONS) {
      this.buildMerchantCounter(def);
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

  private buildMerchantCounter(def: OtherShopDefinition): void {
    const stallGroup = new THREE.Group();
    const fwdZ = Math.cos(def.facingYaw); // +1 for +Z, -1 for -Z
    // Place compact timber merchant counter directly in front of owner toward visitor side
    const counterX = def.ownerX;
    const counterZ = def.ownerZ + fwdZ * 0.62;
    stallGroup.position.set(counterX, 0, counterZ);
    stallGroup.rotation.y = def.facingYaw;
    this.group.add(stallGroup);

    const cw = Math.min(2.2, def.width * 0.78);
    const counterBody = new THREE.Mesh(this.tg(new THREE.BoxGeometry(cw, 0.88, 0.64)), this.woodMat);
    counterBody.position.set(0, 0.44, 0);
    counterBody.receiveShadow = true;
    const counterTop = new THREE.Mesh(this.tg(new THREE.BoxGeometry(cw + 0.1, 0.06, 0.74)), this.counterTopMat);
    counterTop.position.set(0, 0.91, 0);
    counterTop.receiveShadow = true;
    const cashBox = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.32, 0.12, 0.34)), this.brassMat);
    cashBox.position.set(cw * 0.28, 1.0, 0);
    stallGroup.add(counterBody, counterTop, cashBox);

    // Depot spot at (18.5, -19.2) sits in open Heritage Arcade plaza — add clean open canopy posts
    if (def.id === 'shop_depot') {
      const canopy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(cw + 0.6, 0.1, 1.9)), this.signBgMat);
      canopy.position.set(0, 2.55, -0.35);
      canopy.castShadow = !this.isLowPower;
      for (const px of [-cw * 0.45, cw * 0.45]) {
        const post = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.08, 2.5, 0.08)), this.woodMat);
        post.position.set(px, 1.25, -0.95);
        stallGroup.add(post);
      }
      stallGroup.add(canopy);
    }

    // Add prebuilt 3D display jar/pack on the trader counter
    const propKey =
      def.id === 'shop_kirana'
        ? 'tea_jar'
        : def.id === 'shop_dairy'
          ? 'milk_bottle'
          : def.id === 'shop_tiffin'
            ? 'biscuit_jar'
            : def.id === 'shop_rival'
              ? 'tea_boiler'
              : 'tea_packet';
    const propHeight = def.id === 'shop_rival' ? 0.56 : 0.24;
    if (!this.isLowPower || def.id === 'shop_rival' || def.id === 'shop_kirana') {
      this.whenReady(propKey, () => {
        if (this.disposed) return;
        const model = this.assets.instantiateStaticModel(propKey, {
          targetHeight: propHeight,
          castShadow: false,
        receiveShadow: true,
      });
      if (model) {
        model.position.set(-cw * 0.24, 0.94, 0.02);
        stallGroup.add(model);
      }
    });
    }

    const batched = mergeStaticMeshesWithVertexColors(stallGroup, this.disposableMats);
    this.disposableGeos.push(...batched.createdGeos);

    // Compact counter collider only (leaves doorway/bazaar paths wide open)
    this.colliders.push({
      minX: counterX - cw * 0.52,
      maxX: counterX + cw * 0.52,
      minZ: counterZ - 0.38,
      maxZ: counterZ + 0.38,
    });

    // Real 3D NPC Owner standing behind counter + Interactive Proxy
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
    ring.position.set(def.visitorSpotX, 0.03, def.visitorSpotZ);
    ring.visible = false;
    this.group.add(ring);

    const signTex = this.paintBanner(def.ownerName, `${def.shopName} · [E] Trade`, def.themeColorHex);
    const nameplateSprite = new THREE.Sprite(
      this.tm(new THREE.SpriteMaterial({ map: signTex, transparent: true, depthTest: true })),
    );
    nameplateSprite.position.set(0, 2.25, 0);
    nameplateSprite.scale.set(1.85, 0.42, 1);
    ownerRoot.add(nameplateSprite);

    this.owners.set(def.id, {
      shopDef: def,
      stallGroup,
      root: ownerRoot,
      articulatedChar,
      realChar: null,
      mixamoRequested: false,
      proxyMesh: proxy,
      ringMesh: ring,
      nameplateSprite,
      signTex,
    });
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
    for (const [shopId, vis] of this.owners.entries()) {
      const st = sys.getShopState(shopId);
      const viewRange =
        qualityProfile.tier === 'potato'
          ? Math.min(qualityProfile.viewDistance, 22)
          : qualityProfile.viewDistance + 12;
      const nearView = isInProximityRange(
        playerX,
        playerZ,
        vis.shopDef.centerX,
        vis.shopDef.centerZ,
        viewRange,
      );
      vis.stallGroup.visible = nearView;
      vis.root.visible = nearView;
      vis.ringMesh.visible = focusedShopId === shopId && nearView;
      if (!nearView) continue;

      const isFocused = focusedShopId === shopId;
      (vis.ringMesh.material as THREE.MeshBasicMaterial).opacity = isFocused ? 0.75 : 0;

      const distPlayer = Math.hypot(playerX - vis.shopDef.ownerX, playerZ - vis.shopDef.ownerZ);
      vis.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');
      vis.nameplateSprite.visible = qualityProfile.tier !== 'potato' || distPlayer <= 28;

      if (qualityProfile.useMixamoCharacterGlbs && !vis.mixamoRequested && distPlayer <= qualityProfile.interiorStreamDistance) {
        vis.mixamoRequested = true;
        this.whenReady(vis.shopDef.ownerModel, () => {
          if (this.disposed) return;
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
        const parcel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.16, 0.14)), this.parcelMat);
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
        dist < 32 &&
        this.assets.isLoaded(rv.modelKey)
      ) {
        const inst = this.assets.instantiateCharacter(rv.modelKey, 1.7, true);
        if (inst) {
          rv.realChar = inst;
          rv.root.add(inst.root);
        }
      }

      const useReal = qualityProfile.useMixamoCharacterGlbs && rv.realChar !== null && dist < 34;
      if (rv.realChar) {
        rv.realChar.root.visible = useReal;
      }
      rv.articulatedChar.root.visible = !useReal;
      rv.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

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
    this.disposed = true;
    for (const u of this.assetUnsubs) u();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
