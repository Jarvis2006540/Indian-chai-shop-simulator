import * as THREE from 'three';
import type { CustomerAgentSnapshot } from '../core/customers';
import {
  animateRealCharacter,
  CUSTOMER_CHARACTER_MODELS,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

export interface CustomerRigVisual {
  customerId: string;
  modelKey: CharacterModelKey;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  realChar: RealCharacterInstance | null;
  realCharAttempted: boolean;
  hipL: THREE.Group;
  hipR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  headGroup: THREE.Group;
  cupGroup: THREE.Group;
  cupLiquidMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  proxyMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  orderSprite: THREE.Sprite;
  orderCanvas: HTMLCanvasElement;
  orderTexture: THREE.CanvasTexture;
  lastOrderKey: string;
}

/**
 * Pooled 3D Indian customer renderer: streams real rigged Indian character GLBs (saree, kurta, dhoti,
 * office wear, streetwear) via SkeletonUtils with procedural bone animation + clay kulhad cup attachment,
 * falling back cleanly to the articulated composite rig during initial streaming.
 */
export class CustomerVisualPool {
  private readonly parent: THREE.Group;
  private readonly contactShadowAlpha: THREE.Texture;
  private readonly assets: RealAssetLibrary | null;
  private readonly rigs = new Map<string, CustomerRigVisual>();
  private readonly activeIdsScratch = new Set<string>();
  private readonly activeProxiesScratch: THREE.Mesh[] = [];

  // Shared geometries & materials for minimal draw calls
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly legGeo: THREE.CylinderGeometry;
  private readonly shoeGeo: THREE.BoxGeometry;
  private readonly torsoGeo: THREE.CylinderGeometry;
  private readonly sashGeo: THREE.BoxGeometry;
  private readonly armGeo: THREE.CylinderGeometry;
  private readonly handGeo: THREE.SphereGeometry;
  private readonly neckGeo: THREE.CylinderGeometry;
  private readonly headGeo: THREE.SphereGeometry;
  private readonly hairGeo: THREE.SphereGeometry;
  private readonly cupGeo: THREE.CylinderGeometry;
  private readonly cupLiquidGeo: THREE.CircleGeometry;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly ringGeo: THREE.RingGeometry;

  private readonly trouserMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly hairMat: THREE.MeshStandardMaterial;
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

    this.shadowGeo = tg(new THREE.CircleGeometry(0.36, 18));
    this.shadowMat = tm(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowAlpha,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );

    this.legGeo = tg(new THREE.CylinderGeometry(0.068, 0.056, 0.76, 10));
    this.shoeGeo = tg(new THREE.BoxGeometry(0.11, 0.065, 0.21));
    this.torsoGeo = tg(new THREE.CylinderGeometry(0.185, 0.165, 0.62, 14));
    this.sashGeo = tg(new THREE.BoxGeometry(0.39, 0.09, 0.27));
    this.armGeo = tg(new THREE.CylinderGeometry(0.052, 0.044, 0.54, 10));
    this.handGeo = tg(new THREE.SphereGeometry(0.046, 10, 8));
    this.neckGeo = tg(new THREE.CylinderGeometry(0.052, 0.058, 0.08, 10));
    this.headGeo = tg(new THREE.SphereGeometry(0.135, 14, 12));
    this.hairGeo = tg(new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
    this.cupGeo = tg(new THREE.CylinderGeometry(0.045, 0.03, 0.085, 12));
    this.cupLiquidGeo = tg(new THREE.CircleGeometry(0.038, 12));
    this.proxyGeo = tg(new THREE.CylinderGeometry(0.32, 0.32, 1.72, 10));
    this.ringGeo = tg(new THREE.RingGeometry(0.34, 0.44, 24));

    this.trouserMat = tm(new THREE.MeshStandardMaterial({ color: 0x2c2b30, roughness: 0.86, metalness: 0.02 }));
    this.shoeMat = tm(new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.42, metalness: 0.08 }));
    this.hairMat = tm(new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.78, metalness: 0.04 }));
    this.cupMat = tm(new THREE.MeshStandardMaterial({ color: 0xb45b38, roughness: 0.85, metalness: 0.02 }));
    this.proxyMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
  }

  public sync(
    customers: readonly CustomerAgentSnapshot[],
    focusedCustomerId: string | null,
    focusedAvailable: boolean,
    tSec: number,
  ): THREE.Mesh[] {
    const activeIds = this.activeIdsScratch;
    activeIds.clear();
    const activeProxies = this.activeProxiesScratch;
    activeProxies.length = 0;

    for (const c of customers) {
      activeIds.add(c.id);
      let rig = this.rigs.get(c.id);
      if (!rig) {
        rig = this.createRig(c);
        this.rigs.set(c.id, rig);
        this.parent.add(rig.root);
      }

      // Upgrade procedural placeholder to real 3D Indian character GLB as soon as streamed
      if (!rig.realChar && this.assets && this.assets.isLoaded(rig.modelKey)) {
        const real = this.assets.instantiateCharacter(rig.modelKey, 1.72, true);
        if (real) {
          rig.realChar = real;
          rig.bodyGroup.visible = false;
          rig.root.add(real.root);
          rig.cupGroup.position.set(0, 0.02, 0.02);
          rig.cupGroup.rotation.set(0.2, 0, 0);
          real.rightHandCupMount.add(rig.cupGroup);
        }
      }

      // Position & Facing
      rig.root.position.set(c.x, 0, c.z);
      rig.root.rotation.y = c.yaw;

      const isMoving = c.speed > 0.08;
      if (rig.realChar) {
        animateRealCharacter(rig.realChar, {
          isMoving,
          walkCycle: c.walkCycle,
          tSec,
          holdingCup: c.holdingCup,
          sipping: !isMoving && c.state === 'SippingTea',
          impatient: !isMoving && c.state === 'WaitingAtCounter' && (c.order?.patienceRatio ?? 1) < 0.35,
          seed: c.x * 1.7 + c.z * 0.9,
        });
      } else if (isMoving) {
        const swing = Math.sin(c.walkCycle) * 0.52;
        rig.hipL.rotation.x = swing;
        rig.hipR.rotation.x = -swing;
        rig.armL.rotation.x = -swing * 0.7;
        rig.armR.rotation.x = c.holdingCup ? -0.95 : swing * 0.7;
        rig.bodyGroup.position.y = Math.abs(Math.cos(c.walkCycle)) * 0.032;
        rig.headGroup.rotation.y = 0;
      } else {
        rig.hipL.rotation.x = 0;
        rig.hipR.rotation.x = 0;
        rig.armL.rotation.x = 0.06;
        if (c.state === 'SippingTea') {
          const sipPhase = Math.sin(tSec * 2.1) * 0.5 + 0.5;
          rig.armR.rotation.x = -1.05 - sipPhase * 0.42;
          rig.headGroup.rotation.x = sipPhase * 0.14;
        } else if (c.state === 'WaitingAtCounter') {
          const impatient = (c.order?.patienceRatio ?? 1) < 0.35;
          rig.armR.rotation.x = 0.06;
          rig.headGroup.rotation.y = Math.sin(tSec * (impatient ? 3.2 : 1.1)) * (impatient ? 0.22 : 0.1);
          rig.headGroup.rotation.x = 0;
        } else {
          rig.armR.rotation.x = c.holdingCup ? -0.95 : 0.06;
          rig.headGroup.rotation.y = 0;
          rig.headGroup.rotation.x = 0;
        }
        rig.bodyGroup.position.y = Math.sin(tSec * 2.0 + c.x) * 0.008;
      }

      // Miniature held kulhad cup visibility & drink tint
      rig.cupGroup.visible = c.holdingCup;
      if (c.holdingCup && c.cupLiquidColor) {
        rig.cupLiquidMat.color.set(c.cupLiquidColor);
      }

      // Focus Highlight Ring & Emissive
      const isFocused = focusedCustomerId === c.id;
      const ringMat = rig.highlightRing.material as THREE.MeshBasicMaterial;
      const emissiveHex = isFocused ? (focusedAvailable ? 0x3b280c : 0x3a130c) : 0x000000;
      if (isFocused) {
        ringMat.color.setHex(focusedAvailable ? 0xf4b956 : 0xe05a3a);
        ringMat.opacity = 0.78;
      } else {
        ringMat.opacity = 0;
      }
      if (rig.realChar) {
        for (const mat of rig.realChar.materials) {
          if (mat.emissive) mat.emissive.setHex(emissiveHex);
        }
      } else {
        rig.shirtMat.emissive.setHex(emissiveHex);
      }

      // Floating World-Space Order Sign (only while queued/waiting at counter)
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

      // Only allow raycasting customers who are waiting / walking to queue
      if (c.state === 'WaitingAtCounter' || c.state === 'WalkingToQueue') {
        activeProxies.push(rig.proxyMesh);
      }
    }

    // Remove departed customer rigs & dispose per-instance resources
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
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Ground Contact Shadow
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    // Floor Focus Ring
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
    root.add(highlightRing);

    const shirtMat = new THREE.MeshStandardMaterial({
      color: c.shirtColor,
      roughness: 0.82,
      metalness: 0.02,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: c.accentColor,
      roughness: 0.68,
      metalness: 0.06,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: c.skinTone,
      roughness: 0.62,
      metalness: 0.02,
    });

    // Articulated Left & Right Legs (bottom-center grounded at y=0)
    const buildLeg = (xOff: number) => {
      const hip = new THREE.Group();
      hip.position.set(xOff, 0.78, 0);
      const leg = new THREE.Mesh(this.legGeo, this.trouserMat);
      leg.position.y = -0.38;
      leg.castShadow = true;
      const shoe = new THREE.Mesh(this.shoeGeo, this.shoeMat);
      shoe.position.set(0, -0.745, 0.045);
      hip.add(leg, shoe);
      return hip;
    };
    const hipL = buildLeg(-0.095);
    const hipR = buildLeg(0.095);
    bodyGroup.add(hipL, hipR);

    // Torso (Kurta / Shirt) + Accent Collar/Sash
    const torso = new THREE.Mesh(this.torsoGeo, shirtMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    const sash = new THREE.Mesh(this.sashGeo, accentMat);
    sash.position.set(0, 1.32, 0.01);
    bodyGroup.add(torso, sash);

    // Articulated Left & Right Arms
    const buildArm = (xOff: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOff, 1.32, 0);
      const sleeve = new THREE.Mesh(this.armGeo, shirtMat);
      sleeve.position.y = -0.25;
      const hand = new THREE.Mesh(this.handGeo, skinMat);
      hand.position.y = -0.53;
      shoulder.add(sleeve, hand);
      return shoulder;
    };
    const armL = buildArm(-0.23);
    const armR = buildArm(0.23);
    bodyGroup.add(armL, armR);

    // Miniature Held Kulhad Cup attached to Right Hand
    const cupGroup = new THREE.Group();
    cupGroup.position.set(0, -0.54, 0.055);
    cupGroup.rotation.x = 0.95;
    const cupBody = new THREE.Mesh(this.cupGeo, this.cupMat);
    const cupLiquidMat = new THREE.MeshStandardMaterial({ color: 0xb97b45, roughness: 0.2 });
    const cupLiquid = new THREE.Mesh(this.cupLiquidGeo, cupLiquidMat);
    cupLiquid.rotation.x = -Math.PI / 2;
    cupLiquid.position.y = 0.036;
    cupGroup.add(cupBody, cupLiquid);
    cupGroup.visible = false;
    armR.add(cupGroup);

    // Head + Hair Cap + Sculpted Lifelike Facial Features
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.44, 0);
    const neck = new THREE.Mesh(this.neckGeo, skinMat);
    neck.position.y = 0.02;
    const head = new THREE.Mesh(this.headGeo, skinMat);
    head.position.y = 0.145;
    head.scale.set(0.92, 1.06, 0.96);
    head.castShadow = true;
    const hair = new THREE.Mesh(this.hairGeo, this.hairMat);
    hair.position.set(0, 0.17, -0.01);
    hair.scale.set(0.95, 1.02, 0.98);

    // Eyes, pupils, eyebrows & nose bridge (facing +Z local forward)
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f3ed, roughness: 0.35 });
    const eyeGeo = new THREE.SphereGeometry(0.017, 7, 6);
    const pupilGeo = new THREE.SphereGeometry(0.01, 6, 6);
    const browGeo = new THREE.BoxGeometry(0.036, 0.008, 0.01);
    for (const ex of [-0.042, 0.042]) {
      const sclera = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      sclera.position.set(ex, 0.158, 0.118);
      const pupil = new THREE.Mesh(pupilGeo, this.hairMat);
      pupil.position.set(ex, 0.158, 0.129);
      const brow = new THREE.Mesh(browGeo, this.hairMat);
      brow.position.set(ex, 0.182, 0.12);
      headGroup.add(sclera, pupil, brow);
    }
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.024), skinMat);
    nose.position.set(0, 0.138, 0.126);
    headGroup.add(neck, head, hair, nose);

    // Deterministic South Indian character variety (mustache, vermilion bindi, or thin spectacles)
    const hash = c.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    if (hash % 3 === 0) {
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.014), this.hairMat);
      mustache.position.set(0, 0.114, 0.126);
      headGroup.add(mustache);
    } else if (hash % 3 === 1) {
      const bindiMat = new THREE.MeshStandardMaterial({ color: 0xb82424, roughness: 0.45 });
      const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), bindiMat);
      bindi.position.set(0, 0.184, 0.126);
      headGroup.add(bindi);
    } else {
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x262424, metalness: 0.7, roughness: 0.3 });
      for (const gx of [-0.042, 0.042]) {
        const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0035, 6, 12), rimMat);
        lensRim.position.set(gx, 0.158, 0.132);
        headGroup.add(lensRim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.005, 0.005), rimMat);
      bridge.position.set(0, 0.16, 0.132);
      headGroup.add(bridge);
    }

    bodyGroup.add(headGroup);

    // Invisible Raycast Interaction Proxy
    const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
    proxyMesh.position.y = 0.9;
    proxyMesh.userData.interactKey = `customer:${c.id}`;
    proxyMesh.userData.customerId = c.id;
    root.add(proxyMesh);

    // Procedural World-Space Order Sign Sprite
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
    this.assets?.loadModel(modelKey);

    return {
      customerId: c.id,
      modelKey,
      root,
      bodyGroup,
      realChar: null,
      realCharAttempted: false,
      hipL,
      hipR,
      armL,
      armR,
      headGroup,
      cupGroup,
      cupLiquidMat,
      shirtMat,
      accentMat,
      skinMat,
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

    // Dark teak pill plate with brass border
    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 12);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = isFront ? '#e3a84a' : '#8a6b43';
    ctx.stroke();

    // Drink title
    ctx.fillStyle = '#f8ecd9';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recipeName, w / 2, 30, w - 28);

    // Patience bar track
    const barX = 20;
    const barY = 52;
    const barW = w - 40;
    const barH = 11;
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(barX, barY, barW, barH);

    // Color-coded patience bar fill
    const ratio = Math.max(0, Math.min(1, patienceRatio));
    ctx.fillStyle = ratio > 0.5 ? '#59b89c' : ratio > 0.25 ? '#e3a84a' : '#e05a3a';
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    rig.orderTexture.needsUpdate = true;
  }

  private disposeRig(rig: CustomerRigVisual): void {
    rig.shirtMat.dispose();
    rig.accentMat.dispose();
    rig.skinMat.dispose();
    rig.cupLiquidMat.dispose();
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
