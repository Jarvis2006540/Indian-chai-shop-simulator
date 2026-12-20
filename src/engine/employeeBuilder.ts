import * as THREE from 'three';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import {
  EMPLOYEE_ROLES,
  type DirtyMessSpot,
  type EmployeeSnapshot,
  type ReadyTrayDrink,
} from '../core/employees';
import { resolveQualityProfile, type QualityProfile } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedAccessory,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  animateRealCharacter,
  EMPLOYEE_CHARACTER_MODELS,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';

interface EmployeeVisualRig {
  id: string;
  modelKey: CharacterModelKey;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
  realChar: RealCharacterInstance | null;
  mixamoRequested: boolean;
  cupGroup: THREE.Group;
  cupLiquidMat: THREE.MeshStandardMaterial;
  broomGroup: THREE.Group;
  ladleGroup: THREE.Group;
  parcelGroup: THREE.Group;
  clipboardGroup: THREE.Group;
  plateCanvas: HTMLCanvasElement;
  plateCtx: CanvasRenderingContext2D;
  plateTexture: THREE.CanvasTexture;
  lastPlateSig: string;
}

interface MessVisual {
  id: string;
  group: THREE.Group;
}

interface TrayCupVisual {
  id: string;
  group: THREE.Group;
}

/**
 * Renders physical 3D Employees, Counter Ready Tray cups brewed by Tea Masters,
 * and actual 3D Dirty Messes (tipped clay cups + tea puddles) that Cleaners sweep up.
 */
export class EmployeeVisualPool {
  private static readonly FALLBACK_QUALITY = resolveQualityProfile('balanced', {
    isSoftwareGl: false,
  });

  private readonly parent: THREE.Group;
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly assets: RealAssetLibrary | null;
  private readonly rigs = new Map<string, EmployeeVisualRig>();
  private readonly messes = new Map<string, MessVisual>();
  private readonly trayCups = new Map<string, TrayCupVisual>();
  private readonly activeEmpScratch = new Set<string>();
  private readonly activeMessScratch = new Set<string>();
  private readonly activeTrayScratch = new Set<string>();
  private lastSyncTSec = -1;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.PlaneGeometry;
  private readonly cupGeo: THREE.CylinderGeometry;
  private readonly liquidGeo: THREE.CircleGeometry;
  private readonly puddleGeo: THREE.CircleGeometry;
  private readonly broomHandleGeo: THREE.CylinderGeometry;
  private readonly broomBristlesGeo: THREE.ConeGeometry;
  private readonly ladleStickGeo: THREE.CylinderGeometry;
  private readonly ladleBowlGeo: THREE.SphereGeometry;
  private readonly parcelBoxGeo: THREE.BoxGeometry;
  private readonly clipboardGeo: THREE.BoxGeometry;

  private readonly kulhadMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly strawMat: THREE.MeshStandardMaterial;
  private readonly parcelMat: THREE.MeshStandardMaterial;
  private readonly puddleMat: THREE.MeshStandardMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;

  constructor(
    parent: THREE.Group,
    contactShadowAlpha: THREE.CanvasTexture,
    assets?: RealAssetLibrary,
  ) {
    this.parent = parent;
    this.shadowTex = contactShadowAlpha;
    this.assets = assets ?? null;

    this.shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
    this.cupGeo = new THREE.CylinderGeometry(0.044, 0.032, 0.088, 10);
    this.liquidGeo = new THREE.CircleGeometry(0.038, 10);
    this.puddleGeo = new THREE.CircleGeometry(0.32, 12);
    this.broomHandleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6);
    this.broomBristlesGeo = new THREE.ConeGeometry(0.095, 0.24, 8);
    this.ladleStickGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6);
    this.ladleBowlGeo = new THREE.SphereGeometry(0.055, 8, 6);
    this.parcelBoxGeo = new THREE.BoxGeometry(0.2, 0.16, 0.16);
    this.clipboardGeo = new THREE.BoxGeometry(0.18, 0.24, 0.02);
    this.sharedGeos.push(
      this.shadowGeo,
      this.cupGeo,
      this.liquidGeo,
      this.puddleGeo,
      this.broomHandleGeo,
      this.broomBristlesGeo,
      this.ladleStickGeo,
      this.ladleBowlGeo,
      this.parcelBoxGeo,
      this.clipboardGeo,
    );

    this.kulhadMat = new THREE.MeshStandardMaterial({ color: 0xb45e36, roughness: 0.88 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x614026, roughness: 0.78 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.34, metalness: 0.55 });
    this.strawMat = new THREE.MeshStandardMaterial({ color: 0xc29e5a, roughness: 0.94 });
    this.parcelMat = new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.9 });
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x5c361c,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    });
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: this.shadowTex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.sharedMats.push(
      this.kulhadMat,
      this.woodMat,
      this.brassMat,
      this.strawMat,
      this.parcelMat,
      this.puddleMat,
      this.shadowMat,
    );
  }

  public sync(
    employees: readonly EmployeeSnapshot[],
    messes: readonly DirtyMessSpot[],
    trayDrinks: readonly ReadyTrayDrink[],
    tSec: number,
    qualityProfile: QualityProfile = EmployeeVisualPool.FALLBACK_QUALITY,
  ): void {
    const activeEmpIds = this.activeEmpScratch;
    activeEmpIds.clear();
    const dt = this.lastSyncTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastSyncTSec));
    this.lastSyncTSec = tSec;
    for (const emp of employees) {
      activeEmpIds.add(emp.id);
      let rig = this.rigs.get(emp.id);
      if (!rig) {
        rig = this.createEmployeeRig(emp);
        this.rigs.set(emp.id, rig);
        this.parent.add(rig.root);
      }
      this.updateEmployeeRig(rig, emp, tSec, dt, qualityProfile);
    }
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeEmpIds.has(id)) {
        this.parent.remove(rig.root);
        rig.coimbatoreChar?.dispose();
        rig.plateTexture.dispose();
        rig.cupLiquidMat.dispose();
        this.rigs.delete(id);
      }
    }

    const activeMessIds = this.activeMessScratch;
    activeMessIds.clear();
    for (const mess of messes) {
      activeMessIds.add(mess.messId);
      let vis = this.messes.get(mess.messId);
      if (!vis) {
        vis = this.createDirtyMessVisual(mess);
        this.messes.set(mess.messId, vis);
        this.parent.add(vis.group);
      }
      const messGroundY = Math.max(0, sampleCityGroundElevation(mess.x, mess.z));
      vis.group.position.set(mess.x, messGroundY + 0.014, mess.z);
    }
    for (const [id, vis] of this.messes.entries()) {
      if (!activeMessIds.has(id)) {
        this.parent.remove(vis.group);
        this.messes.delete(id);
      }
    }

    const activeTrayIds = this.activeTrayScratch;
    activeTrayIds.clear();
    const trayCount = Math.min(5, trayDrinks.length);
    for (let idx = 0; idx < trayCount; idx++) {
      const item = trayDrinks[idx];
      activeTrayIds.add(item.trayId);
      let vis = this.trayCups.get(item.trayId);
      if (!vis) {
        vis = this.createTrayCupVisual(item);
        this.trayCups.set(item.trayId, vis);
        this.parent.add(vis.group);
      }
      vis.group.position.set(-2.25 + idx * 0.16, 1.42, 0.05);
    }
    for (const [id, vis] of this.trayCups.entries()) {
      if (!activeTrayIds.has(id)) {
        this.parent.remove(vis.group);
        this.trayCups.delete(id);
      }
    }
  }

  private createEmployeeRig(emp: EmployeeSnapshot): EmployeeVisualRig {
    const root = new THREE.Group();
    const shirtHex = new THREE.Color(emp.shirtColor).getHex();
    const apronHex = new THREE.Color(emp.apronColor).getHex();
    const accessory: ArticulatedAccessory =
      emp.role === 'TeaMaster' || emp.role === 'DeliveryRider' || emp.role === 'Cashier'
        ? 'cap'
        : 'apron';

    const articulatedChar = createArticulatedHuman({
      targetHeight: 1.72,
      shirtColor: shirtHex,
      accessory,
      accessoryColor: apronHex,
      seed: emp.name.length * 13,
    });
    root.add(articulatedChar.root);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    const cupGroup = new THREE.Group();
    const cupMesh = new THREE.Mesh(this.cupGeo, this.kulhadMat);
    const cupLiquidMat = new THREE.MeshStandardMaterial({ color: 0xb97b45, roughness: 0.3 });
    const cupLiquid = new THREE.Mesh(this.liquidGeo, cupLiquidMat);
    cupLiquid.rotation.x = -Math.PI / 2;
    cupLiquid.position.y = 0.042;
    cupGroup.add(cupMesh, cupLiquid);
    cupGroup.visible = false;

    const broomGroup = new THREE.Group();
    const handle = new THREE.Mesh(this.broomHandleGeo, this.woodMat);
    handle.position.y = -0.1;
    const bristles = new THREE.Mesh(this.broomBristlesGeo, this.strawMat);
    bristles.position.y = -0.58;
    broomGroup.add(handle, bristles);
    broomGroup.visible = false;

    const ladleGroup = new THREE.Group();
    const ladleStick = new THREE.Mesh(this.ladleStickGeo, this.brassMat);
    ladleStick.rotation.x = Math.PI * 0.42;
    const ladleBowl = new THREE.Mesh(this.ladleBowlGeo, this.brassMat);
    ladleBowl.position.set(0, -0.05, 0.18);
    ladleGroup.add(ladleStick, ladleBowl);
    ladleGroup.visible = false;

    const parcelGroup = new THREE.Group();
    const box = new THREE.Mesh(this.parcelBoxGeo, this.parcelMat);
    parcelGroup.add(box);
    parcelGroup.visible = false;

    const clipboardGroup = new THREE.Group();
    const board = new THREE.Mesh(this.clipboardGeo, this.woodMat);
    board.rotation.x = -0.45;
    clipboardGroup.add(board);
    clipboardGroup.visible = false;

    for (const prop of [cupGroup, broomGroup, ladleGroup, parcelGroup, clipboardGroup]) {
      prop.position.set(0, -0.02, 0.04);
      articulatedChar.rightHandCupMount.add(prop);
    }

    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 256;
    plateCanvas.height = 72;
    const plateCtx = plateCanvas.getContext('2d')!;
    const plateTexture = new THREE.CanvasTexture(plateCanvas);
    plateTexture.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: plateTexture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 1.98, 0);
    sprite.scale.set(0.92, 0.26, 1);
    root.add(sprite);

    const modelKey: CharacterModelKey = EMPLOYEE_CHARACTER_MODELS[emp.role] ?? 'man_kurta';

    return {
      id: emp.id,
      modelKey,
      coimbatoreUrl: pickCoimbatoreCharacterUrl(modelKey),
      root,
      articulatedChar,
      coimbatoreChar: null,
      realChar: null,
      mixamoRequested: false,
      cupGroup,
      cupLiquidMat,
      broomGroup,
      ladleGroup,
      parcelGroup,
      clipboardGroup,
      plateCanvas,
      plateCtx,
      plateTexture,
      lastPlateSig: '',
    };
  }

  private updateEmployeeRig(
    rig: EmployeeVisualRig,
    emp: EmployeeSnapshot,
    tSec: number,
    dt: number,
    qualityProfile: QualityProfile,
  ): void {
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

    const useReal = qualityProfile.useMixamoCharacterGlbs && rig.realChar !== null;
    if (!useReal && !rig.coimbatoreChar) {
      const kovai = tryInstantiateCoimbatoreHuman(rig.coimbatoreUrl, {
        targetHeight: 1.72,
        castShadow: qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato',
      });
      if (kovai) {
        rig.coimbatoreChar = kovai;
        rig.root.add(kovai.root);
      }
    }
    const useKovai = !useReal && rig.coimbatoreChar !== null;
    if (rig.realChar) {
      rig.realChar.root.visible = useReal;
    }
    if (rig.coimbatoreChar) {
      rig.coimbatoreChar.root.visible = useKovai;
    }
    rig.articulatedChar.root.visible = !useReal && !useKovai;
    rig.articulatedChar.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato');

    const propMount = useReal && rig.realChar
      ? rig.realChar.rightHandCupMount
      : useKovai && rig.coimbatoreChar
        ? rig.coimbatoreChar.rightHandCupMount
        : rig.articulatedChar.rightHandCupMount;
    for (const prop of [rig.cupGroup, rig.broomGroup, rig.ladleGroup, rig.parcelGroup, rig.clipboardGroup]) {
      if (prop.parent !== propMount) {
        prop.position.set(0, useReal ? 0.02 : -0.02, 0.04);
        propMount.add(prop);
      }
    }

    const empGroundY = Math.max(0, sampleCityGroundElevation(emp.x, emp.z));
    rig.root.position.set(emp.x, empGroundY, emp.z);
    rig.root.rotation.y = emp.yaw;

    const moving = emp.speed > 0.08;
    const working =
      emp.state === 'BrewingTea' ||
      emp.state === 'PreppingIngredients' ||
      emp.state === 'CleaningMess' ||
      emp.state === 'ProcessingOrder';

    const workingAction =
      emp.state === 'CleaningMess'
        ? 'sweep'
        : emp.state === 'BrewingTea' || emp.state === 'PreppingIngredients'
          ? 'brew'
          : working
            ? 'serve'
            : 'idle';

    if (useReal && rig.realChar) {
      animateRealCharacter(rig.realChar, {
        isMoving: moving,
        walkCycle: emp.walkCycle,
        tSec,
        holdingCup: emp.carryingProp === 'cup' || emp.carryingProp === 'parcel',
        sipping: false,
        workingAction,
        seed: emp.x + emp.z,
      });
    } else if (useKovai && rig.coimbatoreChar) {
      rig.coimbatoreChar.play(
        moving ? 'Walk' : working ? 'Talk' : 'Idle',
        0.24,
      );
      rig.coimbatoreChar.update(dt);
    } else {
      animateArticulatedHuman(rig.articulatedChar, {
        isMoving: moving,
        walkCycle: emp.walkCycle,
        tSec,
        holdingCup: emp.carryingProp === 'cup' || emp.carryingProp === 'parcel',
        workingAction,
        seed: emp.x + emp.z,
      });
    }

    rig.cupGroup.visible = emp.carryingProp === 'cup';
    if (rig.cupGroup.visible && emp.cupLiquidColor) {
      rig.cupLiquidMat.color.set(emp.cupLiquidColor);
    }
    rig.broomGroup.visible = emp.carryingProp === 'broom';
    rig.ladleGroup.visible = emp.carryingProp === 'ladle';
    rig.parcelGroup.visible = emp.carryingProp === 'parcel';
    rig.clipboardGroup.visible = emp.carryingProp === 'clipboard';

    const meta = EMPLOYEE_ROLES[emp.role];
    const shortStatus =
      emp.state === 'BrewingTea'
        ? 'Brewing Chai'
        : emp.state === 'CleaningMess'
          ? 'Cleaning Spill'
          : emp.state === 'ServingCustomer'
            ? 'Serving Guest'
            : emp.state === 'DeliveringOrder'
              ? 'Delivering'
              : emp.state === 'Resting'
                ? 'Resting'
                : emp.state === 'OffShift'
                  ? 'Off Shift'
                  : emp.state === 'ProcessingOrder'
                    ? 'Billing Order'
                    : meta.shortLabel;
    const sig = `${emp.name}|${shortStatus}|${emp.skillLevel}`;
    if (sig !== rig.lastPlateSig) {
      rig.lastPlateSig = sig;
      const ctx = rig.plateCtx;
      ctx.clearRect(0, 0, 256, 72);
      ctx.fillStyle = 'rgba(20, 14, 10, 0.86)';
      ctx.strokeStyle = meta.badgeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(6, 6, 244, 60, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = meta.badgeColor;
      ctx.font = '700 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${meta.shortLabel} · Lv.${emp.skillLevel}`, 128, 30);

      ctx.fillStyle = '#f8ecd9';
      ctx.font = '600 16px sans-serif';
      ctx.fillText(`${emp.name.split(' ')[0]} — ${shortStatus}`, 128, 54);
      rig.plateTexture.needsUpdate = true;
    }
  }

  private createDirtyMessVisual(mess: DirtyMessSpot): MessVisual {
    const group = new THREE.Group();
    const puddle = new THREE.Mesh(this.puddleGeo, this.puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    group.add(puddle);

    const tippedCup = new THREE.Mesh(this.cupGeo, this.kulhadMat);
    tippedCup.rotation.z = Math.PI * 0.48;
    tippedCup.rotation.y = 0.6;
    tippedCup.position.set(0.08, 0.042, 0.04);
    group.add(tippedCup);

    return { id: mess.messId, group };
  }

  private createTrayCupVisual(item: ReadyTrayDrink): TrayCupVisual {
    const group = new THREE.Group();
    const cup = new THREE.Mesh(this.cupGeo, this.kulhadMat);
    cup.position.y = 0.048;
    const liqMat = new THREE.MeshStandardMaterial({
      color: item.drink.liquidColorHex,
      roughness: 0.25,
    });
    const liq = new THREE.Mesh(this.liquidGeo, liqMat);
    liq.rotation.x = -Math.PI / 2;
    liq.position.y = 0.092;
    group.add(cup, liq);
    return { id: item.trayId, group };
  }

  public dispose(): void {
    for (const rig of this.rigs.values()) {
      this.parent.remove(rig.root);
      rig.plateTexture.dispose();
      rig.cupLiquidMat.dispose();
    }
    this.rigs.clear();
    for (const m of this.messes.values()) this.parent.remove(m.group);
    this.messes.clear();
    for (const c of this.trayCups.values()) this.parent.remove(c.group);
    this.trayCups.clear();

    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
  }
}
