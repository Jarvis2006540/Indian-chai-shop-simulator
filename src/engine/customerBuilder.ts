import * as THREE from 'three';
import type { CustomerAgentSnapshot } from '../core/customers';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedAccessory,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  animateRealCharacter,
  CUSTOMER_CHARACTER_MODELS,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';

export interface CustomerRigVisual {
  customerId: string;
  modelKey: CharacterModelKey;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  realChar: RealCharacterInstance | null;
  mixamoRequested: boolean;
  cupGroup: THREE.Group;
  cupLiquidMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  proxyMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  orderSprite: THREE.Sprite;
  orderCanvas: HTMLCanvasElement;
  orderTexture: THREE.CanvasTexture;
  lastOrderKey: string;
}

/**
 * Pooled 3D customer renderer: renders full-joint articulated human rigs immediately (Potato-friendly),
 * and streams Mixamo rigged GLBs on Balanced/High presets with kulhad cup attachment.
 */
export class CustomerVisualPool {
  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', {
    isSoftwareGl: false,
  });

  private readonly parent: THREE.Group;
  private readonly contactShadowAlpha: THREE.Texture;
  private readonly assets: RealAssetLibrary | null;
  private readonly rigs = new Map<string, CustomerRigVisual>();
  private readonly activeIdsScratch = new Set<string>();
  private readonly activeProxiesScratch: THREE.Mesh[] = [];
  private lastSyncTSec = -1;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly cupGeo: THREE.CylinderGeometry;
  private readonly cupLiquidGeo: THREE.CircleGeometry;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly cupMat: THREE.MeshStandardMaterial;
  private readonly proxyMat: THREE.MeshBasicMaterial;

  constructor(
    parent: THREE.Group,
    contactShadowAlpha: THREE.Texture,
    assets?: RealAssetLibrary,
  ) {
    this.parent = parent;
    this.contactShadowAlpha = contactShadowAlpha;
    this.assets = assets ?? null;

    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      this.sharedGeos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      this.sharedMats.push(m);
      return m;
    };

    this.shadowGeo = tg(new THREE.CircleGeometry(0.36, 16));
    this.shadowMat = tm(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowAlpha,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );

    this.cupGeo = tg(new THREE.CylinderGeometry(0.045, 0.03, 0.085, 10));
    this.cupLiquidGeo = tg(new THREE.CircleGeometry(0.038, 10));
    this.proxyGeo = tg(new THREE.CylinderGeometry(0.32, 0.32, 1.72, 8));
    this.ringGeo = tg(new THREE.RingGeometry(0.34, 0.44, 22));

    this.cupMat = tm(new THREE.MeshStandardMaterial({ color: 0xb45b38, roughness: 0.85, metalness: 0.02 }));
    this.proxyMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
  }

  public sync(
    customers: readonly CustomerAgentSnapshot[],
    focusedCustomerId: string | null,
    focusedAvailable: boolean,
    tSec: number,
    qualityProfile: QualityProfile = CustomerVisualPool.FALLBACK_QUALITY,
  ): THREE.Mesh[] {
    const activeIds = this.activeIdsScratch;
    activeIds.clear();
    const activeProxies = this.activeProxiesScratch;
    activeProxies.length = 0;
    const dt = this.lastSyncTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;

    for (const c of customers) {
      activeIds.add(c.id);
      let rig = this.rigs.get(c.id);
      if (!rig) {
        rig = this.createRig(c);
        this.rigs.set(c.id, rig);
        this.parent.add(rig.root);
      }

      if (qualityProfile.useMixamoCharacterGlbs && this.assets && !rig.realChar) {
        if (!rig.mixamoRequested) {
          rig.mixamoRequested = true;
          this.assets.loadModel(rig.modelKey);
        }
        if (this.assets.isLoaded(rig.modelKey)) {
          const real = this.assets.instantiateCharacter(rig.modelKey, 1.72, qualityProfile.shadowsEnabled);
          if (real) {
            rig.realChar = real;
            rig.root.add(real.root);
          }
        }
      }

      if (!qualityProfile.useMixamoCharacterGlbs && !rig.coimbatoreChar) {
        const kovai = tryInstantiateCoimbatoreHuman(rig.coimbatoreUrl, {
          targetHeight: 1.7,
          castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato',
          cloneMaterials: true,
        });
        if (kovai) {
          rig.coimbatoreChar = kovai;
          rig.root.add(kovai.root);
        }
      }

      const useReal = qualityProfile.useMixamoCharacterGlbs && rig.realChar !== null;
      const useKovai = !useReal && rig.coimbatoreChar !== null;
      if (rig.realChar) {
        rig.realChar.root.visible = useReal;
      }
      if (rig.coimbatoreChar) {
        rig.coimbatoreChar.root.visible = useKovai;
        if (useKovai) {
          rig.coimbatoreChar.setCastShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');
        }
      }
      rig.articulatedChar.root.visible = !useReal && !useKovai;
      rig.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

      const cupMount = useReal && rig.realChar
        ? rig.realChar.rightHandCupMount
        : useKovai && rig.coimbatoreChar
          ? rig.coimbatoreChar.rightHandCupMount
          : rig.articulatedChar.rightHandCupMount;
      if (rig.cupGroup.parent !== cupMount) {
        rig.cupGroup.position.set(0, useReal ? 0.02 : useKovai ? 0.0 : -0.02, 0.02);
        rig.cupGroup.rotation.set(useReal ? 0.2 : 0.7, 0, 0);
        cupMount.add(rig.cupGroup);
      }

      const groundY = Math.max(0, sampleCityGroundElevation(c.x, c.z));
      rig.root.position.set(c.x, groundY, c.z);
      rig.root.rotation.y = c.yaw;

      const isMoving = c.speed > 0.08;
      const isImpatient = !isMoving && c.state === 'WaitingAtCounter' && (c.order?.patienceRatio ?? 1) < 0.35;
      const isSipping = !isMoving && c.state === 'SippingTea';

      if (useReal && rig.realChar) {
        animateRealCharacter(rig.realChar, {
          isMoving,
          walkCycle: c.walkCycle,
          tSec,
          holdingCup: c.holdingCup,
          sipping: isSipping,
          impatient: isImpatient,
          seed: c.x * 1.7 + c.z * 0.9,
        });
      } else if (useKovai && rig.coimbatoreChar) {
        rig.coimbatoreChar.play(
          isMoving ? 'Walk' : isImpatient ? 'Wave' : isSipping ? 'Idle' : 'Talk',
          0.24,
        );
        rig.coimbatoreChar.update(dt);
      } else {
        animateArticulatedHuman(rig.articulatedChar, {
          isMoving,
          walkCycle: c.walkCycle,
          tSec,
          holdingCup: c.holdingCup,
          sipping: isSipping,
          impatient: isImpatient,
          seed: c.x * 1.7 + c.z * 0.9,
        });
      }

      rig.cupGroup.visible = c.holdingCup;
      if (c.holdingCup && c.cupLiquidColor) {
        rig.cupLiquidMat.color.set(c.cupLiquidColor);
      }

      const isFocused = focusedCustomerId === c.id;
      const ringMat = rig.highlightRing.material as THREE.MeshBasicMaterial;
      const emissiveHex = isFocused ? (focusedAvailable ? 0x3b280c : 0x3a130c) : 0x000000;
      rig.highlightRing.visible = isFocused;
      if (isFocused) {
        ringMat.color.setHex(focusedAvailable ? 0xf4b956 : 0xe05a3a);
        ringMat.opacity = 0.84;
      } else {
        ringMat.opacity = 0;
      }
      if (useReal && rig.realChar) {
        for (const mat of rig.realChar.materials) {
          if (mat.emissive) mat.emissive.setHex(emissiveHex);
        }
      } else if (useKovai && rig.coimbatoreChar) {
        for (const mat of rig.coimbatoreChar.materials) {
          if (mat.emissive) mat.emissive.setHex(emissiveHex);
        }
      }

      const showSign =
        c.order !== null && (c.state === 'WaitingAtCounter' || c.state === 'WalkingToQueue');
      rig.orderSprite.visible = showSign;
      if (showSign && c.order) {
        const bucket = Math.round(c.order.patienceRatio * 20);
        const key = `${c.order.recipeName}|${bucket}|${c.queueIndex}`;
        if (key !== rig.lastOrderKey) {
          rig.lastOrderKey = key;
          this.redrawOrderSign(rig, c.order.recipeName, c.order.patienceRatio, c.queueIndex === 0);
        }
      }

      if (c.state === 'WaitingAtCounter' || c.state === 'WalkingToQueue') {
        activeProxies.push(rig.proxyMesh);
      }
    }

    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.parent.remove(rig.root);
        this.disposeRig(rig);
        this.rigs.delete(id);
      }
    }

    return activeProxies;
  }

  private createRig(c: CustomerAgentSnapshot): CustomerRigVisual {
    const root = new THREE.Group();
    const hash = c.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const accessory: ArticulatedAccessory = hash % 6 === 0 ? 'bag' : hash % 8 === 0 ? 'cap' : 'none';

    const articulatedChar = createArticulatedHuman({
      targetHeight: 1.71,
      shirtColor: new THREE.Color(c.shirtColor).getHex(),
      skinColor: new THREE.Color(c.skinTone).getHex(),
      accessory,
      accessoryColor: new THREE.Color(c.accentColor).getHex(),
      seed: hash,
    });
    root.add(articulatedChar.root);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf4b956,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const highlightRing = new THREE.Mesh(this.ringGeo, ringMat);
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.position.y = 0.022;
    highlightRing.visible = false;
    root.add(highlightRing);

    const cupGroup = new THREE.Group();
    cupGroup.position.set(0, -0.02, 0.02);
    cupGroup.rotation.x = 0.7;
    const cupBody = new THREE.Mesh(this.cupGeo, this.cupMat);
    const cupLiquidMat = new THREE.MeshStandardMaterial({ color: 0xb97b45, roughness: 0.2 });
    const cupLiquid = new THREE.Mesh(this.cupLiquidGeo, cupLiquidMat);
    cupLiquid.rotation.x = -Math.PI / 2;
    cupLiquid.position.y = 0.036;
    cupGroup.add(cupBody, cupLiquid);
    cupGroup.visible = false;
    articulatedChar.rightHandCupMount.add(cupGroup);

    const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
    proxyMesh.position.y = 0.9;
    proxyMesh.userData.interactKey = `customer:${c.id}`;
    proxyMesh.userData.customerId = c.id;
    root.add(proxyMesh);

    const orderCanvas = document.createElement('canvas');
    orderCanvas.width = 256;
    orderCanvas.height = 76;
    const orderTexture = new THREE.CanvasTexture(orderCanvas);
    orderTexture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({
      map: orderTexture,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const orderSprite = new THREE.Sprite(spriteMat);
    orderSprite.position.set(0, 2.02, 0);
    orderSprite.scale.set(0.92, 0.28, 1);
    root.add(orderSprite);

    const modelKey = CUSTOMER_CHARACTER_MODELS[hash % CUSTOMER_CHARACTER_MODELS.length];

    return {
      customerId: c.id,
      modelKey,
      coimbatoreUrl: pickCoimbatoreCharacterUrl(modelKey),
      root,
      articulatedChar,
      coimbatoreChar: null,
      realChar: null,
      mixamoRequested: false,
      cupGroup,
      cupLiquidMat,
      shadowMesh: shadow,
      proxyMesh,
      highlightRing,
      orderSprite,
      orderCanvas,
      orderTexture,
      lastOrderKey: '',
    };
  }

  private redrawOrderSign(
    rig: CustomerRigVisual,
    recipeName: string,
    patienceRatio: number,
    isFront: boolean,
  ): void {
    const ctx = rig.orderCanvas.getContext('2d');
    if (!ctx) return;

    const w = rig.orderCanvas.width;
    const h = rig.orderCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 12);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = isFront ? '#e3a84a' : '#8a6b43';
    ctx.stroke();

    ctx.fillStyle = '#f8ecd9';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recipeName, w / 2, 30, w - 28);

    const barX = 20;
    const barY = 52;
    const barW = w - 40;
    const barH = 11;
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(barX, barY, barW, barH);

    const ratio = Math.max(0, Math.min(1, patienceRatio));
    ctx.fillStyle = ratio > 0.5 ? '#59b89c' : ratio > 0.25 ? '#e3a84a' : '#e05a3a';
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    rig.orderTexture.needsUpdate = true;
  }

  private disposeRig(rig: CustomerRigVisual): void {
    rig.cupLiquidMat.dispose();
    rig.coimbatoreChar?.dispose();
    if (rig.realChar) {
      for (const m of rig.realChar.materials) m.dispose();
    }
    (rig.highlightRing.material as THREE.Material).dispose();
    rig.orderTexture.dispose();
    (rig.orderSprite.material as THREE.Material).dispose();
  }

  public dispose(): void {
    for (const rig of this.rigs.values()) {
      this.parent.remove(rig.root);
      this.disposeRig(rig);
    }
    this.rigs.clear();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
  }
}
