import * as THREE from 'three';
import type { AmbientPedestrianSnapshot } from '../core/ambientPedestrians';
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
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';

interface AmbientPedestrianVisual {
  id: string;
  modelKey: CharacterModelKey;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  realChar: RealCharacterInstance | null;
  mixamoRequested: boolean;
  shadowMesh: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export class AmbientPedestrianVisuals {
  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', {
    isSoftwareGl: false,
  });

  private readonly parent: THREE.Group;
  private readonly contactShadowAlpha: THREE.Texture;
  private readonly assets: RealAssetLibrary | null;
  private readonly visuals = new Map<string, AmbientPedestrianVisual>();
  private readonly activeIdsScratch = new Set<string>();
  private lastSyncTSec = -1;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly proxyMat: THREE.MeshBasicMaterial;

  constructor(
    parent: THREE.Group,
    contactShadowAlpha: THREE.Texture,
    assets?: RealAssetLibrary,
  ) {
    this.parent = parent;
    this.contactShadowAlpha = contactShadowAlpha;
    this.assets = assets ?? null;

    this.shadowGeo = new THREE.CircleGeometry(0.36, 14);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowAlpha,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.proxyGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.72, 8);
    this.proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.sharedGeos.push(this.shadowGeo, this.proxyGeo);
    this.sharedMats.push(this.shadowMat, this.proxyMat);
  }

  public sync(
    pedestrians: readonly AmbientPedestrianSnapshot[],
    tSec: number,
    playerX: number,
    playerZ: number,
    qualityProfile: QualityProfile = AmbientPedestrianVisuals.FALLBACK_QUALITY,
  ): void {
    const activeIds = this.activeIdsScratch;
    activeIds.clear();
    const dt = this.lastSyncTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;

    // Sort nearest first so Mixamo hero budget goes strictly to closest visible pedestrians
    const sorted = pedestrians.slice().sort((a, b) => a.distanceToPlayer - b.distanceToPlayer);
    let mixamoUsed = 0;

    const isPotato = qualityProfile.tier === 'potato';
    const maxPedestrians = isPotato ? Math.min(5, qualityProfile.maxPedestrians) : qualityProfile.maxPedestrians;
    const maxDist = isPotato ? Math.min(30, qualityProfile.viewDistance) : qualityProfile.viewDistance;

    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (i >= maxPedestrians || p.distanceToPlayer > maxDist) {
        continue;
      }

      activeIds.add(p.id);
      let visual = this.visuals.get(p.id);
      if (!visual) {
        visual = this.createVisual(p);
        this.visuals.set(p.id, visual);
        this.parent.add(visual.root);
      }

      const allowMixamo =
        qualityProfile.useMixamoCharacterGlbs &&
        mixamoUsed < qualityProfile.maxHeroMixamoPedestrians &&
        p.lodLevel === 0;

      if (allowMixamo) {
        mixamoUsed++;
      }

      this.updateVisual(visual, p, tSec, dt, allowMixamo, qualityProfile, playerX, playerZ);
    }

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

    const accessory: ArticulatedAccessory =
      p.seed % 5 === 0 ? 'bag' : p.seed % 9 === 0 ? 'cap' : 'none';
    const articulatedChar = createArticulatedHuman({
      targetHeight: 1.68 + ((p.seed % 5) - 2) * 0.03,
      shirtColor: p.shirtColor,
      skinColor: p.skinTone,
      accessory,
      accessoryColor: p.accentColor,
      seed: p.seed,
    });
    root.add(articulatedChar.root);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    root.add(shadow);

    const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
    proxyMesh.position.y = 0.9;
    proxyMesh.userData.interactKey = `ambient:${p.id}`;
    proxyMesh.userData.pedestrianId = p.id;
    root.add(proxyMesh);

    return {
      id: p.id,
      modelKey: p.modelKey as CharacterModelKey,
      coimbatoreUrl: pickCoimbatoreCharacterUrl(p.seed),
      root,
      articulatedChar,
      coimbatoreChar: null,
      realChar: null,
      mixamoRequested: false,
      shadowMesh: shadow,
      proxyMesh,
    };
  }

  private updateVisual(
    visual: AmbientPedestrianVisual,
    p: AmbientPedestrianSnapshot,
    tSec: number,
    dt: number,
    allowMixamo: boolean,
    qualityProfile: QualityProfile,
    _playerX: number,
    _playerZ: number,
  ): void {
    if (allowMixamo && this.assets && !visual.realChar) {
      if (!visual.mixamoRequested) {
        visual.mixamoRequested = true;
        this.assets.loadModel(visual.modelKey);
      }
      if (this.assets.isLoaded(visual.modelKey)) {
        const real = this.assets.instantiateCharacter(visual.modelKey, 1.72, qualityProfile.shadowsEnabled);
        if (real) {
          visual.realChar = real;
          visual.root.add(real.root);
        }
      }
    }

    const useReal = allowMixamo && visual.realChar !== null;
    if (!useReal && !visual.coimbatoreChar && p.lodLevel <= 1) {
      const kovai = tryInstantiateCoimbatoreHuman(visual.coimbatoreUrl, {
        targetHeight: 1.68,
        castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && p.lodLevel === 0,
      });
      if (kovai) {
        visual.coimbatoreChar = kovai;
        visual.root.add(kovai.root);
      }
    }
    const useKovai = !useReal && visual.coimbatoreChar !== null;
    if (visual.realChar) {
      visual.realChar.root.visible = useReal;
    }
    if (visual.coimbatoreChar) {
      visual.coimbatoreChar.root.visible = useKovai;
    }
    visual.articulatedChar.root.visible = !useReal && !useKovai;
    visual.articulatedChar.castShadow(
      qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && p.lodLevel === 0,
    );

    const groundY = sampleCityGroundElevation(p.x, p.z);
    visual.root.position.set(p.x, groundY, p.z);
    visual.root.rotation.y = p.yaw;

    const isMoving = p.speed > 0.08;
    const isWaiting = p.state === 'waiting';
    const isIdle = p.state === 'idle';

    if (useReal && visual.realChar) {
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
    } else if (useKovai && visual.coimbatoreChar) {
      visual.coimbatoreChar.play(isMoving ? 'Walk' : isIdle ? 'Talk' : 'Idle', 0.26);
      visual.coimbatoreChar.update(dt);
    } else {
      animateArticulatedHuman(visual.articulatedChar, {
        isMoving,
        walkCycle: p.walkCycle,
        tSec,
        impatient: isWaiting,
        workingAction: 'idle',
        talking: isIdle,
        seed: p.seed,
      });
    }

    const lodScale = p.lodLevel === 0 ? 1 : p.lodLevel === 1 ? 0.8 : 0.55;
    visual.shadowMesh.scale.setScalar(lodScale);
    visual.shadowMesh.visible = p.lodLevel < 2;
    visual.proxyMesh.visible = p.lodLevel === 0;
  }

  private disposeVisual(visual: AmbientPedestrianVisual): void {
    visual.coimbatoreChar?.dispose();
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
