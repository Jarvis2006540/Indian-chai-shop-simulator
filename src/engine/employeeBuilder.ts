import * as THREE from 'three';
import {
  EMPLOYEE_ROLES,
  type DirtyMessSpot,
  type EmployeeSnapshot,
  type ReadyTrayDrink,
} from '../core/employees';
import {
  animateRealCharacter,
  EMPLOYEE_CHARACTER_MODELS,
  type CharacterModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';

interface EmployeeVisualRig {
  id: string;
  modelKey: CharacterModelKey;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  realChar: RealCharacterInstance | null;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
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
  private readonly parent: THREE.Group;
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly assets: RealAssetLibrary | null;
  private readonly rigs = new Map<string, EmployeeVisualRig>();
  private readonly messes = new Map<string, MessVisual>();
  private readonly trayCups = new Map<string, TrayCupVisual>();
  private readonly activeEmpScratch = new Set<string>();
  private readonly activeMessScratch = new Set<string>();
  private readonly activeTrayScratch = new Set<string>();

  // Shared geometries & materials for crisp draw-call discipline
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly shadowGeo: THREE.PlaneGeometry;
  private readonly headGeo: THREE.SphereGeometry;
  private readonly hairGeo: THREE.SphereGeometry;
  private readonly capGeo: THREE.CylinderGeometry;
  private readonly torsoGeo: THREE.CapsuleGeometry;
  private readonly apronGeo: THREE.BoxGeometry;
  private readonly limbGeo: THREE.CapsuleGeometry;
  private readonly shoeGeo: THREE.BoxGeometry;
  private readonly cupGeo: THREE.CylinderGeometry;
  private readonly liquidGeo: THREE.CircleGeometry;
  private readonly puddleGeo: THREE.CircleGeometry;

  private readonly hairMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly trouserMat: THREE.MeshStandardMaterial;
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
    this.headGeo = new THREE.SphereGeometry(0.125, 14, 12);
    this.hairGeo = new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    this.capGeo = new THREE.CylinderGeometry(0.12, 0.135, 0.08, 12);
    this.torsoGeo = new THREE.CapsuleGeometry(0.155, 0.32, 6, 12);
    this.apronGeo = new THREE.BoxGeometry(0.27, 0.42, 0.05);
    this.limbGeo = new THREE.CapsuleGeometry(0.052, 0.34, 4, 8);
    this.shoeGeo = new THREE.BoxGeometry(0.095, 0.06, 0.18);
    this.cupGeo = new THREE.CylinderGeometry(0.044, 0.032, 0.095, 12);
    this.liquidGeo = new THREE.CircleGeometry(0.039, 10);
    this.puddleGeo = new THREE.CircleGeometry(0.24, 16);
    this.sharedGeos.push(
      this.shadowGeo,
      this.headGeo,
      this.hairGeo,
      this.capGeo,
      this.torsoGeo,
      this.apronGeo,
      this.limbGeo,
      this.shoeGeo,
      this.cupGeo,
      this.liquidGeo,
      this.puddleGeo,
    );

    this.hairMat = new THREE.MeshStandardMaterial({ color: 0x1d1613, roughness: 0.9 });
    this.shoeMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.85 });
    this.trouserMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.88 });
    this.kulhadMat = new THREE.MeshStandardMaterial({ color: 0xb85e38, roughness: 0.86 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4727, roughness: 0.78 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a143, roughness: 0.32, metalness: 0.82 });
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
      this.hairMat,
      this.shoeMat,
      this.trouserMat,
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
  ): void {
    // 1. Sync articulated 3D employees
    const activeEmpIds = this.activeEmpScratch;
    activeEmpIds.clear();
    for (const emp of employees) {
      activeEmpIds.add(emp.id);
      let rig = this.rigs.get(emp.id);
      if (!rig) {
        rig = this.createEmployeeRig(emp);
        this.rigs.set(emp.id, rig);
        this.parent.add(rig.root);
      }
      this.updateEmployeeRig(rig, emp, tSec);
    }
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeEmpIds.has(id)) {
        this.parent.remove(rig.root);
        rig.plateTexture.dispose();
        this.rigs.delete(id);
      }
    }

    // 2. Sync actual 3D Dirty Messes (tipped kulhads + tea spills)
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
      vis.group.position.set(mess.x, 0.014, mess.z);
    }
    for (const [id, vis] of this.messes.entries()) {
      if (!activeMessIds.has(id)) {
        this.parent.remove(vis.group);
        this.messes.delete(id);
      }
    }

    // 3. Sync physical cups on the Counter Ready Tray brewed by Tea Masters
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
      // Countertop height y = 0.96, positioned neatly near serving tray x = -0.35..0.55, z = -1.32
      vis.group.position.set(-0.22 + idx * 0.16, 0.96, -1.28);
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
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Contact shadow
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    root.add(shadow);

    const skinMat = new THREE.MeshStandardMaterial({ color: emp.skinTone, roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: emp.shirtColor, roughness: 0.85 });
    const apronMat = new THREE.MeshStandardMaterial({ color: emp.apronColor, roughness: 0.82 });

    // Legs
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.09, 0.72, 0);
    const leftLeg = new THREE.Mesh(this.limbGeo, this.trouserMat);
    leftLeg.position.y = -0.34;
    const leftShoe = new THREE.Mesh(this.shoeGeo, this.shoeMat);
    leftShoe.position.set(0, -0.68, 0.03);
    leftLegPivot.add(leftLeg, leftShoe);
    bodyGroup.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.09, 0.72, 0);
    const rightLeg = new THREE.Mesh(this.limbGeo, this.trouserMat);
    rightLeg.position.y = -0.34;
    const rightShoe = new THREE.Mesh(this.shoeGeo, this.shoeMat);
    rightShoe.position.set(0, -0.68, 0.03);
    rightLegPivot.add(rightLeg, rightShoe);
    bodyGroup.add(rightLegPivot);

    // Torso + Role Apron
    const torso = new THREE.Mesh(this.torsoGeo, shirtMat);
    torso.position.y = 1.06;
    bodyGroup.add(torso);

    const apron = new THREE.Mesh(this.apronGeo, apronMat);
    apron.position.set(0, 0.96, 0.14);
    bodyGroup.add(apron);

    // Head + Hair / Role Cap
    const head = new THREE.Mesh(this.headGeo, skinMat);
    head.position.y = 1.48;
    bodyGroup.add(head);

    const hair = new THREE.Mesh(this.hairGeo, this.hairMat);
    hair.position.set(0, 1.505, -0.01);
    bodyGroup.add(hair);

    if (emp.role === 'TeaMaster' || emp.role === 'DeliveryRider' || emp.role === 'Cashier') {
      const cap = new THREE.Mesh(this.capGeo, apronMat);
      cap.position.set(0, 1.59, 0.01);
      bodyGroup.add(cap);
    }

    // Arms
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.22, 1.26, 0);
    const leftArm = new THREE.Mesh(this.limbGeo, shirtMat);
    leftArm.position.y = -0.22;
    leftArm.scale.set(0.86, 0.85, 0.86);
    leftArmPivot.add(leftArm);
    bodyGroup.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.22, 1.26, 0);
    const rightArm = new THREE.Mesh(this.limbGeo, shirtMat);
    rightArm.position.y = -0.22;
    rightArm.scale.set(0.86, 0.85, 0.86);
    rightArmPivot.add(rightArm);
    bodyGroup.add(rightArmPivot);

    // Held Prop 1: Hot Chai Cup (Server)
    const cupGroup = new THREE.Group();
    cupGroup.position.set(0, -0.44, 0.12);
    const cupMesh = new THREE.Mesh(this.cupGeo, this.kulhadMat);
    const cupLiquidMat = new THREE.MeshStandardMaterial({ color: 0xb97b45, roughness: 0.3 });
    const cupLiquid = new THREE.Mesh(this.liquidGeo, cupLiquidMat);
    cupLiquid.rotation.x = -Math.PI / 2;
    cupLiquid.position.y = 0.042;
    cupGroup.add(cupMesh, cupLiquid);
    cupGroup.visible = false;
    rightArmPivot.add(cupGroup);

    // Held Prop 2: Coconut Broom (Cleaner)
    const broomGroup = new THREE.Group();
    broomGroup.position.set(0, -0.42, 0.12);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6), this.woodMat);
    handle.position.y = -0.1;
    const bristles = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 8), this.strawMat);
    bristles.position.y = -0.58;
    broomGroup.add(handle, bristles);
    broomGroup.visible = false;
    rightArmPivot.add(broomGroup);

    // Held Prop 3: Brass Chai Ladle (Tea Master / Assistant)
    const ladleGroup = new THREE.Group();
    ladleGroup.position.set(0, -0.42, 0.14);
    const ladleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), this.brassMat);
    ladleStick.rotation.x = Math.PI * 0.42;
    const ladleBowl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), this.brassMat);
    ladleBowl.position.set(0, -0.05, 0.18);
    ladleGroup.add(ladleStick, ladleBowl);
    ladleGroup.visible = false;
    rightArmPivot.add(ladleGroup);

    // Held Prop 4: Kraft Delivery Parcel (Delivery Rider)
    const parcelGroup = new THREE.Group();
    parcelGroup.position.set(0, -0.42, 0.15);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.16), this.parcelMat);
    parcelGroup.add(box);
    parcelGroup.visible = false;
    rightArmPivot.add(parcelGroup);

    // Held Prop 5: Manager Clipboard (Store Manager)
    const clipboardGroup = new THREE.Group();
    clipboardGroup.position.set(0, -0.4, 0.14);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.02), this.woodMat);
    board.rotation.x = -0.45;
    clipboardGroup.add(board);
    clipboardGroup.visible = false;
    rightArmPivot.add(clipboardGroup);

    // Overhead Role & Live Job Nameplate Sprite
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
    this.assets?.loadModel(modelKey);

    return {
      id: emp.id,
      modelKey,
      root,
      bodyGroup,
      realChar: null,
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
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

  private updateEmployeeRig(rig: EmployeeVisualRig, emp: EmployeeSnapshot, tSec: number): void {
    if (!rig.realChar && this.assets && this.assets.isLoaded(rig.modelKey)) {
      const real = this.assets.instantiateCharacter(rig.modelKey, 1.72, true);
      if (real) {
        rig.realChar = real;
        rig.bodyGroup.visible = false;
        rig.root.add(real.root);
        for (const prop of [rig.cupGroup, rig.broomGroup, rig.ladleGroup, rig.parcelGroup, rig.clipboardGroup]) {
          prop.position.set(0, 0.02, 0.04);
          real.rightHandCupMount.add(prop);
        }
      }
    }

    rig.root.position.set(emp.x, 0, emp.z);
    rig.root.rotation.y = emp.yaw;

    const moving = emp.speed > 0.08;
    const stride = moving ? Math.sin(emp.walkCycle) : 0;
    const bob = moving ? Math.abs(Math.sin(emp.walkCycle)) * 0.032 : Math.sin(tSec * 2 + emp.x) * 0.008;

    const working =
      emp.state === 'BrewingTea' ||
      emp.state === 'PreppingIngredients' ||
      emp.state === 'CleaningMess' ||
      emp.state === 'ProcessingOrder';

    if (rig.realChar) {
      const workingAction =
        emp.state === 'CleaningMess'
          ? 'sweep'
          : emp.state === 'BrewingTea' || emp.state === 'PreppingIngredients'
            ? 'brew'
            : working
              ? 'serve'
              : 'idle';
      animateRealCharacter(rig.realChar, {
        isMoving: moving,
        walkCycle: emp.walkCycle,
        tSec,
        holdingCup: emp.carryingProp === 'cup' || emp.carryingProp === 'parcel',
        sipping: false,
        workingAction,
        seed: emp.x + emp.z,
      });
    } else {
      rig.bodyGroup.position.y = emp.state === 'Resting' || emp.state === 'OffShift' ? -0.18 : bob;
      rig.leftLegPivot.rotation.x = stride * 0.55;
      rig.rightLegPivot.rotation.x = -stride * 0.55;

      if (emp.state === 'CleaningMess') {
        const sweep = Math.sin(emp.workAnimPhase) * 0.55;
        rig.rightArmPivot.rotation.x = -0.65 + Math.cos(emp.workAnimPhase) * 0.2;
        rig.rightArmPivot.rotation.z = sweep * 0.45;
        rig.leftArmPivot.rotation.x = -0.35;
      } else if (emp.state === 'BrewingTea' || emp.state === 'PreppingIngredients') {
        const stir = Math.sin(emp.workAnimPhase) * 0.32;
        rig.rightArmPivot.rotation.x = -0.85 + stir;
        rig.rightArmPivot.rotation.z = Math.cos(emp.workAnimPhase) * 0.18;
        rig.leftArmPivot.rotation.x = -0.45;
      } else if (emp.carryingProp === 'cup' || emp.carryingProp === 'parcel') {
        rig.rightArmPivot.rotation.x = -0.95;
        rig.rightArmPivot.rotation.z = 0;
        rig.leftArmPivot.rotation.x = -stride * 0.35;
      } else if (working) {
        rig.rightArmPivot.rotation.x = -0.65 + Math.sin(emp.workAnimPhase) * 0.18;
        rig.rightArmPivot.rotation.z = 0;
        rig.leftArmPivot.rotation.x = -0.35;
      } else {
        rig.rightArmPivot.rotation.x = -stride * 0.45;
        rig.rightArmPivot.rotation.z = 0;
        rig.leftArmPivot.rotation.x = stride * 0.45;
      }
    }

    // Prop visibility
    rig.cupGroup.visible = emp.carryingProp === 'cup';
    if (rig.cupGroup.visible && emp.cupLiquidColor) {
      rig.cupLiquidMat.color.set(emp.cupLiquidColor);
    }
    rig.broomGroup.visible = emp.carryingProp === 'broom';
    rig.ladleGroup.visible = emp.carryingProp === 'ladle';
    rig.parcelGroup.visible = emp.carryingProp === 'parcel';
    rig.clipboardGroup.visible = emp.carryingProp === 'clipboard';

    // Update Nameplate Canvas only when text changes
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
