import * as THREE from 'three';
import type { AmbientPedestrianSnapshot } from '../core/ambientPedestrians';
import {
  animateRealCharacter,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

interface AmbientPedestrianVisual {
  id: string;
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
  bagGroup: THREE.Group | null;
  shadowMesh: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

const BAG_MODELS = [
  { type: 'shopping_bag', color: 0xd4a574 },
  { type: 'backpack', color: 0x3a4a5a },
  { type: 'tote', color: 0xe8c8a0 },
  { type: 'briefcase', color: 0x2a2a2a },
  { type: 'none', color: 0 },
];

export class AmbientPedestrianVisuals {
  private readonly parent: THREE.Group;
  private readonly contactShadowAlpha: THREE.Texture;
  private readonly assets: RealAssetLibrary | null;
  private readonly visuals = new Map<string, AmbientPedestrianVisual>();
  private readonly activeIdsScratch = new Set<string>();

  // Shared geometries & materials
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
  private readonly proxyGeo: THREE.CylinderGeometry;

  private readonly trouserMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly hairMat: THREE.MeshStandardMaterial;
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
        opacity: 0.38,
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
    this.proxyGeo = tg(new THREE.CylinderGeometry(0.32, 0.32, 1.72, 10));

    this.trouserMat = tm(new THREE.MeshStandardMaterial({ color: 0x2c2b30, roughness: 0.86, metalness: 0.02 }));
    this.shoeMat = tm(new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.42, metalness: 0.08 }));
    this.hairMat = tm(new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.78, metalness: 0.04 }));
    this.proxyMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
  }

  public sync(
    pedestrians: readonly AmbientPedestrianSnapshot[],
    tSec: number,
    playerX: number,
    playerZ: number,
  ): void {
    const activeIds = this.activeIdsScratch;
    activeIds.clear();

    for (const p of pedestrians) {
      activeIds.add(p.id);
      let visual = this.visuals.get(p.id);
      if (!visual) {
        visual = this.createVisual(p);
        this.visuals.set(p.id, visual);
        this.parent.add(visual.root);
      }

      this.updateVisual(visual, p, tSec);
    }

    // Remove departed
    for (const [id, visual] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        this.parent.remove(visual.root);
        this.disposeVisual(visual);
        this.visuals.delete(id);
      }
    }
  }

  private createVisual(p: AmbientPedestrianSnapshot): AmbientPedestrianVisual {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Contact shadow
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    // Materials per pedestrian (cloned for individual colors)
    const shirtMat = new THREE.MeshStandardMaterial({
      color: p.shirtColor,
      roughness: 0.82,
      metalness: 0.02,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: p.accentColor,
      roughness: 0.68,
      metalness: 0.06,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: p.skinTone,
      roughness: 0.62,
      metalness: 0.02,
    });
    this.sharedMats.push(shirtMat, accentMat, skinMat);

    // Legs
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

    // Torso + Sash/Dupatta
    const torso = new THREE.Mesh(this.torsoGeo, shirtMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    const sash = new THREE.Mesh(this.sashGeo, accentMat);
    sash.position.set(0, 1.32, 0.01);
    bodyGroup.add(torso, sash);

    // Arms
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

    // Head + Hair + Face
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

    // Eyes, pupils, eyebrows, nose
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f3ed, roughness: 0.35 });
    const eyeGeo = new THREE.SphereGeometry(0.017, 7, 6);
    const pupilGeo = new THREE.SphereGeometry(0.01, 6, 6);
    const browGeo = new THREE.BoxGeometry(0.036, 0.008, 0.01);
    this.sharedMats.push(eyeWhiteMat);
    this.sharedGeos.push(eyeGeo, pupilGeo, browGeo);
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

    // Deterministic facial features
    const hash = p.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    if (hash % 3 === 0) {
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.014), this.hairMat);
      mustache.position.set(0, 0.114, 0.126);
      headGroup.add(mustache);
    } else if (hash % 3 === 1) {
      const bindiMat = new THREE.MeshStandardMaterial({ color: 0xb82424, roughness: 0.45 });
      const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), bindiMat);
      bindi.position.set(0, 0.184, 0.126);
      headGroup.add(bindi);
      this.sharedMats.push(bindiMat);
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
      this.sharedMats.push(rimMat);
    }

    bodyGroup.add(headGroup);

    // Random bag/accessory (30% chance)
    let bagGroup: THREE.Group | null = null;
    if (Math.random() < 0.3) {
      bagGroup = this.createRandomBag(p.seed);
      bagGroup.position.set(0.15, 1.0, -0.1);
      bodyGroup.add(bagGroup);
    }

    // Raycast proxy (for potential interaction)
    const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
    proxyMesh.position.y = 0.9;
    proxyMesh.userData.interactKey = `ambient:${p.id}`;
    proxyMesh.userData.pedestrianId = p.id;
    root.add(proxyMesh);

    // Request model load
    const modelKey = p.modelKey as CharacterModelKey;
    this.assets?.loadModel(modelKey);

    return {
      id: p.id,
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
      bagGroup,
      shadowMesh: shadow,
      proxyMesh,
    };
  }

  private createRandomBag(seed: number): THREE.Group {
    const group = new THREE.Group();
    const bagType = BAG_MODELS[Math.floor(Math.random() * (BAG_MODELS.length - 1))]; // exclude 'none'
    const bagMat = new THREE.MeshStandardMaterial({ color: bagType.color, roughness: 0.7 });
    this.sharedMats.push(bagMat);

    if (bagType.type === 'shopping_bag') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.08), bagMat);
      bag.position.y = 0.12;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 12), bagMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.y = 0.28;
      group.add(bag, handle);
    } else if (bagType.type === 'backpack') {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.1), bagMat);
      pack.position.y = 0.14;
      const strapL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), bagMat);
      strapL.position.set(-0.09, -0.05, 0.08);
      strapL.rotation.x = 0.3;
      const strapR = strapL.clone();
      strapR.position.set(0.09, -0.05, 0.08);
      group.add(pack, strapL, strapR);
    } else if (bagType.type === 'tote') {
      const tote = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.1), bagMat);
      tote.position.y = 0.1;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.01, 6, 12), bagMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.y = 0.25;
      group.add(tote, handle);
    } else if (bagType.type === 'briefcase') {
      const case_ = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.07), bagMat);
      case_.position.y = 0.09;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 12), bagMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.y = 0.22;
      group.add(case_, handle);
    }

    return group;
  }

  private updateVisual(visual: AmbientPedestrianVisual, p: AmbientPedestrianSnapshot, tSec: number): void {
    // Upgrade to real character GLB when loaded
    if (!visual.realChar && !visual.realCharAttempted && this.assets && this.assets.isLoaded(visual.modelKey)) {
      visual.realCharAttempted = true;
      const real = this.assets.instantiateCharacter(visual.modelKey, 1.72, true);
      if (real) {
        visual.realChar = real;
        visual.bodyGroup.visible = false;
        visual.root.add(real.root);
        if (visual.bagGroup) {
          visual.bagGroup.position.set(0, 0.02, 0.02);
          real.rightHandCupMount.add(visual.bagGroup);
        }
      }
    }

    // Position & facing
    visual.root.position.set(p.x, 0, p.z);
    visual.root.rotation.y = p.yaw;

    const isMoving = p.speed > 0.08;
    const isCrossing = p.state === 'crossing';
    const isFleeing = p.state === 'fleeing';
    const isWaiting = p.state === 'waiting';
    const isIdle = p.state === 'idle';

    if (visual.realChar) {
      // Use shared animation system
      animateRealCharacter(visual.realChar, {
        isMoving,
        walkCycle: p.walkCycle,
        tSec,
        holdingCup: false,
        sipping: false,
        impatient: isWaiting,
        workingAction: isWaiting || isIdle ? 'idle' : undefined,
        seed: p.seed,
      });
    } else {
      // Procedural fallback animation
      if (isMoving) {
        const speedMult = isFleeing ? 2.0 : isCrossing ? 1.3 : 1.0;
        const swing = Math.sin(p.walkCycle * speedMult) * 0.52 * speedMult;
        visual.hipL.rotation.x = swing;
        visual.hipR.rotation.x = -swing;
        visual.armL.rotation.x = -swing * 0.7;
        visual.armR.rotation.x = swing * 0.7;
        visual.bodyGroup.position.y = Math.abs(Math.cos(p.walkCycle * speedMult)) * 0.032;
        visual.headGroup.rotation.y = Math.sin(tSec * 0.7 + p.seed) * 0.15;
      } else if (isWaiting) {
        // Weight shift, look around
        visual.hipL.rotation.x = 0;
        visual.hipR.rotation.x = 0;
        visual.armL.rotation.x = 0.06;
        visual.armR.rotation.x = 0.06;
        visual.headGroup.rotation.y = Math.sin(tSec * 1.2 + p.seed) * 0.3;
        visual.headGroup.rotation.x = Math.sin(tSec * 0.8 + p.seed * 1.3) * 0.08;
        visual.bodyGroup.position.y = Math.sin(tSec * 1.5 + p.seed) * 0.012;
      } else if (isIdle) {
        // Casual idle: weight shifts, phone check, look around
        visual.hipL.rotation.x = 0;
        visual.hipR.rotation.x = 0;
        visual.armL.rotation.x = 0.06;
        visual.armR.rotation.x = Math.sin(tSec * 0.6 + p.seed) * 0.3 - 0.2;
        visual.headGroup.rotation.y = Math.sin(tSec * 0.5 + p.seed) * 0.25;
        visual.headGroup.rotation.x = Math.sin(tSec * 0.4 + p.seed * 1.7) * 0.05;
        visual.bodyGroup.position.y = Math.sin(tSec * 1.2 + p.seed) * 0.01;
      } else {
        // Standing still
        visual.hipL.rotation.x = 0;
        visual.hipR.rotation.x = 0;
        visual.armL.rotation.x = 0.06;
        visual.armR.rotation.x = 0.06;
        visual.headGroup.rotation.y = 0;
        visual.bodyGroup.position.y = 0;
      }
    }

    // Shadow scale by LOD
    const lodScale = p.lodLevel === 0 ? 1 : p.lodLevel === 1 ? 0.8 : 0.5;
    visual.shadowMesh.scale.setScalar(lodScale);
    visual.shadowMesh.visible = p.lodLevel < 2;

    // Hide proxy at distance
    visual.proxyMesh.visible = p.lodLevel === 0;
  }

  private disposeVisual(visual: AmbientPedestrianVisual): void {
    // Materials are shared, don't dispose individually
    if (visual.realChar) {
      for (const m of visual.realChar.materials) m.dispose();
    }
  }

  public dispose(): void {
    for (const visual of this.visuals.values()) {
      this.parent.remove(visual.root);
      this.disposeVisual(visual);
    }
    this.visuals.clear();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
  }
}