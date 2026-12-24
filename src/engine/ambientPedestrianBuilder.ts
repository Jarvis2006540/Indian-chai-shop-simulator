import * as THREE from 'three';
import type { AmbientPedestrianSnapshot } from '../core/ambientPedestrians';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import type { CombatantNpcState, NpcAnimAction } from '../core/policeAndMedical';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedAccessory,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  type CharacterModelKey,
  type RealAssetLibrary,
} from './assetLoader';

import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';
import { RoleBadgeCache } from './indoorNpcVisuals';

interface AmbientPedestrianVisual {
  id: string;
  modelKey: CharacterModelKey;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  shadowMesh: THREE.Mesh;
  proxyMesh: THREE.Mesh;
  hpSprite: THREE.Sprite | null;
  hpCanvas: HTMLCanvasElement | null;
  hpTex: THREE.CanvasTexture | null;
  lastHpSig: string;
  roleSprite: THREE.Sprite | null;
}

export class AmbientPedestrianVisuals {
  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', {
    isSoftwareGl: false,
  });

  private readonly parent: THREE.Group;
  private readonly contactShadowAlpha: THREE.Texture;
  private readonly assets: RealAssetLibrary | null;
  private readonly visuals = new Map<string, AmbientPedestrianVisual>();
  private readonly roleBadges = new RoleBadgeCache();
  private readonly activeIdsScratch = new Set<string>();
  private lastSyncTSec = -1;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly proxyMat: THREE.MeshBasicMaterial;
  public readonly interactProxies: THREE.Mesh[] = [];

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
    getCombatState?: (id: string) => CombatantNpcState | undefined,
  ): void {
    const activeIds = this.activeIdsScratch;
    activeIds.clear();
    this.interactProxies.length = 0;
    const dt = this.lastSyncTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;

    // Sort nearest first so shadow & Coimbatore detail stays crisp on closest visible pedestrians
    const sorted = pedestrians.slice().sort((a, b) => a.distanceToPlayer - b.distanceToPlayer);

    const isPotato = qualityProfile.tier === 'potato';
    const maxPedestrians = qualityProfile.maxPedestrians;
    const maxDist = isPotato ? Math.max(65, qualityProfile.viewDistance * 0.55) : qualityProfile.viewDistance;
    let glbClonesBudget = 1;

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

      const combat = getCombatState?.(p.id);
      const instantiated = this.updateVisual(visual, p, tSec, dt, qualityProfile, playerX, playerZ, combat, glbClonesBudget > 0);
      if (instantiated) glbClonesBudget -= 1;
      if (p.lodLevel === 0 && visual.root.visible && visual.proxyMesh.visible) {
        this.interactProxies.push(visual.proxyMesh);
      }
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
      shadowMesh: shadow,
      proxyMesh,
      hpSprite: null,
      hpCanvas: null,
      hpTex: null,
      lastHpSig: '',
      roleSprite: null,
    };
  }

  private drawHpBar(
    visual: AmbientPedestrianVisual,
    hp: number,
    maxHp: number,
    label: string,
  ): void {
    if (!visual.hpSprite || !visual.hpCanvas || !visual.hpTex) {
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 48;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      this.sharedMats.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.05, 0.27, 1);
      sprite.position.set(0, 2.08, 0);
      visual.root.add(sprite);
      visual.hpSprite = sprite;
      visual.hpCanvas = canvas;
      visual.hpTex = tex;
    }

    const sig = `${Math.round(hp)}|${maxHp}|${label}`;
    if (sig === visual.lastHpSig) return;
    visual.lastHpSig = sig;

    const ctx = visual.hpCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 192, 48);
    ctx.fillStyle = 'rgba(18, 12, 10, 0.86)';
    ctx.fillRect(6, 4, 180, 40);
    ctx.strokeStyle = '#ff6b4a';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 4, 180, 40);
    ctx.fillStyle = '#fff5e4';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label.slice(0, 20), 96, 20);
    ctx.fillStyle = '#331c1a';
    ctx.fillRect(14, 26, 164, 11);
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = ratio > 0.45 ? '#e67e22' : '#e74c3c';
    ctx.fillRect(14, 26, Math.round(164 * ratio), 11);
    visual.hpTex.needsUpdate = true;
  }

  private updateVisual(
    visual: AmbientPedestrianVisual,
    p: AmbientPedestrianSnapshot,
    tSec: number,
    dt: number,
    qualityProfile: QualityProfile,
    _playerX: number,
    _playerZ: number,
    combat?: CombatantNpcState,
    allowGlbClone = true,
  ): boolean {
    if (combat?.state === 'loaded_in_ambulance') {
      visual.root.visible = false;
      return false;
    }
    visual.root.visible = true;

    let didClone = false;
    if (!visual.coimbatoreChar && p.lodLevel <= 1 && allowGlbClone) {
      const kovai = tryInstantiateCoimbatoreHuman(visual.coimbatoreUrl, {
        targetHeight: 1.68,
        castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && p.lodLevel === 0,
      });
      if (kovai) {
        visual.coimbatoreChar = kovai;
        visual.root.add(kovai.root);
        didClone = true;
      }
    }
    const useKovai = visual.coimbatoreChar !== null;
    if (visual.coimbatoreChar) {
      visual.coimbatoreChar.root.visible = useKovai;
      if (useKovai) {
        visual.coimbatoreChar.setCastShadow(
          qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && p.lodLevel === 0,
        );
      }
    }
    visual.articulatedChar.root.visible = !useKovai;
    visual.articulatedChar.castShadow(
      qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && p.lodLevel === 0,
    );

    const vx = combat ? combat.x : p.x;
    const vz = combat ? combat.z : p.z;
    const vyaw = combat ? combat.yaw : p.yaw;
    const groundY = sampleCityGroundElevation(vx, vz);
    visual.root.position.set(vx, groundY, vz);
    visual.root.rotation.y = vyaw;

    const isMoving = combat ? combat.speed > 0.08 : p.speed > 0.08;
    const isWaiting = !combat && p.state === 'waiting';
    const isIdle = !combat && p.state === 'idle';
    const animAction: NpcAnimAction | undefined = combat
      ? combat.anim
      : p.state === 'fleeing'
        ? 'run'
        : undefined;

    if (useKovai && visual.coimbatoreChar) {
      const isFast = animAction === 'run';
      visual.coimbatoreChar.play(
        isMoving ? 'Walk' : isIdle ? 'Talk' : 'Idle',
        0.22,
        isFast ? 1.6 : 1.0,
      );
      visual.coimbatoreChar.update(dt, animAction, tSec, p.seed);
    } else {
      animateArticulatedHuman(visual.articulatedChar, {
        isMoving,
        walkCycle: combat ? combat.walkCycle : p.walkCycle,
        tSec,
        impatient: isWaiting,
        workingAction: 'idle',
        talking: isIdle,
        animAction,
        seed: p.seed,
      });
    }

    const lodScale = p.lodLevel === 0 ? 1 : p.lodLevel === 1 ? 0.8 : 0.55;
    visual.shadowMesh.scale.setScalar(lodScale);
    visual.shadowMesh.visible = p.lodLevel < 2;
    visual.proxyMesh.visible = p.lodLevel === 0 && combat?.state !== 'injured';

    const showHp =
      p.lodLevel === 0 &&
      combat !== undefined &&
      (combat.state === 'fighting' || combat.state === 'hit_react');
    if (showHp && combat) {
      this.drawHpBar(visual, combat.hp, combat.maxHp, combat.name);
      if (visual.hpSprite) visual.hpSprite.visible = true;
      if (visual.roleSprite) visual.roleSprite.visible = false;
    } else {
      if (visual.hpSprite) visual.hpSprite.visible = false;
      const showRole = p.lodLevel === 0 && p.distanceToPlayer < 16;
      if (showRole) {
        if (!visual.roleSprite) {
          const [txt, col] =
            p.routineRole === 'college_student'
              ? ['STUDENT', '#0d9488']
              : p.routineRole === 'office_worker'
                ? ['IT OFFICE', '#0284c7']
                : p.routineRole === 'bus_commuter'
                  ? ['COMMUTER', '#2563eb']
                  : ['SHOPPER', '#d97706'];
          const sp = new THREE.Sprite(this.roleBadges.getMaterial(txt, col));
          sp.scale.set(1.18, 0.26, 1);
          sp.position.set(0, 2.02, 0);
          visual.root.add(sp);
          visual.roleSprite = sp;
        }
        visual.roleSprite.visible = true;
      } else if (visual.roleSprite) {
        visual.roleSprite.visible = false;
      }
    }
    return didClone;
  }

  private disposeVisual(visual: AmbientPedestrianVisual): void {
    visual.coimbatoreChar?.dispose();
    visual.hpTex?.dispose();
  }

  public dispose(): void {
    this.roleBadges.dispose();
    for (const visual of this.visuals.values()) {
      this.parent.remove(visual.root);
      this.disposeVisual(visual);
    }
    this.visuals.clear();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
  }
}
