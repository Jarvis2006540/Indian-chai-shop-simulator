import * as THREE from 'three';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import {
  CITY_BUILDING_BLOCKS,
  DISTRICT_KIOSK_SPOTS,
  ENTERABLE_CIVIC_VENUES,
  isInProximityRange,
  sampleCityGroundElevation,
  type CityBuildingBlockSpec,
  type EnterableCivicVenueSpec,
} from '../core/cityMapLayout';
import type { DistrictId } from '../core/cityWorld';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import type { AabbCollider } from '../core/playerController';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import {
  pickCoimbatoreCharacterUrl,
  tryInstantiateCoimbatoreHuman,
  type CoimbatoreRigInstance,
} from './coimbatoreHumanRig';
import { mountCoimbatorePropGlb } from './shopInteriorPropsBuilder';
import type { ProceduralTextureSet } from './textures';

interface ProximityVenue {
  centerX: number;
  centerZ: number;
  facingYaw: number;
  interiorGroup: THREE.Group;
  doorPivot: THREE.Group;
  doorOpen: boolean;
  doorAngle: number;
  fanPivot: THREE.Group;
  bulbMats: THREE.MeshStandardMaterial[];
  clerkRoot: THREE.Group;
  articulatedClerk: ArticulatedHumanInstance;
  coimbatoreClerk: CoimbatoreRigInstance | null;
  coimbatoreUrl: string;
  clerkWorldX: number;
  clerkWorldZ: number;
  seed: number;
}

export class CityBuildingsVisuals {
  public readonly group = new THREE.Group();
  public readonly colliders: AabbCollider[] = [];
  public readonly doorProxies: THREE.Mesh[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;
  private readonly nightWindowMat: THREE.MeshStandardMaterial;
  private readonly glassPaneMat: THREE.MeshStandardMaterial;
  private readonly venues: ProximityVenue[] = [];
  private readonly kiosksByDistrict = new Map<DistrictId, THREE.Group>();
  private readonly kioskCollidersByDistrict = new Map<DistrictId, AabbCollider>();
  private lastUpdateTSec = -1;
  private disposed = false;

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, isLowPower = false) {
    this.isLowPower = isLowPower;
    this.group.name = 'KovaiNagarCityBuildings';
    parent.add(this.group);

    this.nightWindowMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x5c7f99,
        emissive: 0xffc478,
        emissiveIntensity: 0.08,
        roughness: 0.22,
        metalness: 0.45,
      }),
    );

    this.glassPaneMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xbdd6e3,
        roughness: 0.16,
        metalness: 0.08,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );

    this.buildDistrictBlocksInstanced(textures);
    for (const v of ENTERABLE_CIVIC_VENUES) {
      this.buildEnterableCivicVenue(v, textures);
    }
    this.buildDistrictKiosks(textures);

    const batched = mergeStaticMeshesWithVertexColors(this.group, this.disposableMats, 0, isLowPower);
    this.disposableGeos.push(...batched.createdGeos);
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildDistrictBlocksInstanced(textures: ProceduralTextureSet): void {
    // 1. Batched building bodies grouped by style/material + instanced windows, doors, balconies & rooftop water tanks
    const windowTransforms: THREE.Matrix4[] = [];
    const windowSillTransforms: THREE.Matrix4[] = [];
    const balconyTransforms: THREE.Matrix4[] = [];
    const balconyRailTransforms: THREE.Matrix4[] = [];
    const awningTransforms: THREE.Matrix4[] = [];
    const tankTransforms: THREE.Matrix4[] = [];
    const acTransforms: THREE.Matrix4[] = [];
    const doorTransforms: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const styleMats = new Map<string, THREE.MeshStandardMaterial>();
    const getFacadeMat = (b: CityBuildingBlockSpec) => {
      const key = `${b.facadeHex}_${b.style}`;
      let m = styleMats.get(key);
      if (!m) {
        m = this.tm(
          new THREE.MeshStandardMaterial({
            color: b.facadeHex,
            map: this.isLowPower || b.style === 'commercial' ? undefined : textures.plasterColor,
            roughness: b.style === 'commercial' ? 0.56 : 0.92,
            metalness: b.style === 'commercial' ? 0.12 : 0.0,
          }),
        );
        styleMats.set(key, m);
      }
      return m;
    };

    const trimMats = new Map<number, THREE.MeshStandardMaterial>();
    const getTrimMat = (hex: number) => {
      let m = trimMats.get(hex);
      if (!m) {
        m = this.tm(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.06 }));
        trimMats.set(hex, m);
      }
      return m;
    };

    const plinthMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.92 }));

    for (const b of CITY_BUILDING_BLOCKS) {
      if (b.replacedByGlb) continue;
      const totalH = b.floors * b.floorHeight;
      const hw = b.width * 0.5;
      const hd = b.depth * 0.5;

      // Solid foundation plinth
      const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width + 0.35, 0.48, b.depth + 0.35)), plinthMat);
      plinth.position.set(b.centerX, 0.08, b.centerZ);
      plinth.receiveShadow = true;

      // Main building mass
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width, totalH, b.depth)), getFacadeMat(b));
      body.position.set(b.centerX, totalH * 0.5 + 0.2, b.centerZ);
      body.castShadow = !this.isLowPower;
      body.receiveShadow = true;

      // Parapet cornice & overhanging eave band
      const cap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width + 0.56, 0.38, b.depth + 0.56)), getTrimMat(b.trimHex));
      cap.position.set(b.centerX, totalH + 0.38, b.centerZ);
      const eave = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width + 0.85, 0.14, b.depth + 0.85)), plinthMat);
      eave.position.set(b.centerX, totalH + 0.16, b.centerZ);
      this.group.add(plinth, body, cap, eave);

      // Rooftop Sintex water tank & outdoor AC/solar condenser unit
      dummy.position.set(b.centerX - hw * 0.45, totalH + 1.05, b.centerZ - hd * 0.35);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankTransforms.push(dummy.matrix.clone());

      dummy.position.set(b.centerX + hw * 0.36, totalH + 0.78, b.centerZ - hd * 0.25);
      dummy.rotation.set(0, b.facingYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      acTransforms.push(dummy.matrix.clone());

      // Recessed ground-floor door on front face
      const fwdX = Math.sin(b.facingYaw);
      const fwdZ = Math.cos(b.facingYaw);
      dummy.position.set(b.centerX + fwdX * (hd + 0.04), 1.35, b.centerZ + fwdZ * (hd + 0.04));
      dummy.rotation.set(0, b.facingYaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      doorTransforms.push(dummy.matrix.clone());

      if (b.hasAwning) {
        dummy.position.set(b.centerX + fwdX * (hd + 0.65), 2.95, b.centerZ + fwdZ * (hd + 0.65));
        dummy.rotation.set(0, b.facingYaw, 0);
        dummy.scale.set(b.width * 0.72, 1, 1);
        dummy.updateMatrix();
        awningTransforms.push(dummy.matrix.clone());
      }

      // Multi-floor window grid along front & rear faces with sills
      const winCols = Math.max(2, Math.floor((b.width - 2) / 3.2));
      for (let f = 0; f < b.floors; f++) {
        const wy = f * b.floorHeight + b.floorHeight * 0.56 + 0.2;
        for (let c = 0; c < winCols; c++) {
          const offsetAlong = -b.width * 0.36 + (winCols === 1 ? 0 : (c / (winCols - 1)) * (b.width * 0.72));
          for (const faceSign of [-1, 1]) {
            const isFront = (faceSign > 0 && Math.abs(fwdZ) > 0.5) || (faceSign < 0 && Math.abs(fwdZ) <= 0.5);
            if (f === 0 && isFront && Math.abs(offsetAlong) < 1.2) continue; // keep center doorway clear
            const wx = Math.abs(fwdZ) > 0.5 ? b.centerX + offsetAlong : b.centerX + faceSign * (hw + 0.03);
            const wz = Math.abs(fwdZ) > 0.5 ? b.centerZ + faceSign * (hd + 0.03) : b.centerZ + offsetAlong;
            const ry = Math.abs(fwdZ) > 0.5 ? 0 : Math.PI / 2;
            const sw = b.style === 'commercial' ? 1.45 : 1.0;
            const sh = b.style === 'commercial' ? 1.35 : 1.0;
            dummy.position.set(wx, wy, wz);
            dummy.rotation.set(0, ry, 0);
            dummy.scale.set(sw, sh, 1);
            dummy.updateMatrix();
            windowTransforms.push(dummy.matrix.clone());

            dummy.position.set(wx, wy - sh * 0.72, wz);
            dummy.rotation.set(0, ry, 0);
            dummy.scale.set(sw * 1.08, 1, 1);
            dummy.updateMatrix();
            windowSillTransforms.push(dummy.matrix.clone());
          }
        }
        if (b.hasBalconies && f >= 1) {
          dummy.position.set(b.centerX + fwdX * (hd + 0.45), wy - 0.82, b.centerZ + fwdZ * (hd + 0.45));
          dummy.rotation.set(0, b.facingYaw, 0);
          dummy.scale.set(b.width * 0.55, 1, 1);
          dummy.updateMatrix();
          balconyTransforms.push(dummy.matrix.clone());

          dummy.position.set(b.centerX + fwdX * (hd + 0.86), wy - 0.36, b.centerZ + fwdZ * (hd + 0.86));
          dummy.rotation.set(0, b.facingYaw, 0);
          dummy.scale.set(b.width * 0.55, 1, 1);
          dummy.updateMatrix();
          balconyRailTransforms.push(dummy.matrix.clone());
        }
      }
    }

    const pushInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    };

    pushInstanced(this.tg(new THREE.BoxGeometry(1.45, 1.35, 0.08)), this.nightWindowMat, windowTransforms);
    pushInstanced(this.tg(new THREE.BoxGeometry(1.62, 0.14, 0.22)), plinthMat, windowSillTransforms);
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.5, 2.35, 0.1)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.72 })),
      doorTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.0, 0.16, 0.96)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.85 })),
      balconyTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.0, 0.08, 0.08)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x262d32, roughness: 0.55, metalness: 0.5 })),
      balconyRailTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.0, 0.14, 1.3)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x9c452d, roughness: 0.76 })),
      awningTransforms,
    );
    pushInstanced(
      this.tg(new THREE.CylinderGeometry(0.62, 0.62, 1.15, 10)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.6 })),
      tankTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(0.95, 0.55, 0.48)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0xd0ccc2, roughness: 0.65 })),
      acTransforms,
    );
  }

  private paintSign(title: string, sub: string, accent: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181410';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = `#${accent.toString(16).padStart(6, '0')}`;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 102);
    ctx.fillStyle = '#fbf1de';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title.toUpperCase().slice(0, 28), 256, 48);
    ctx.fillStyle = `#${accent.toString(16).padStart(6, '0')}`;
    ctx.font = '600 18px sans-serif';
    ctx.fillText(sub.slice(0, 40), 256, 84);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(tex);
    return tex;
  }

  private buildEnterableCivicVenue(spec: EnterableCivicVenueSpec, textures: ProceduralTextureSet): void {
    const g = new THREE.Group();
    const baseY = sampleCityGroundElevation(spec.centerX, spec.centerZ);
    g.position.set(spec.centerX, baseY, spec.centerZ);
    g.rotation.y = spec.facingYaw;
    this.group.add(g);

    const w = spec.width;
    const d = spec.depth;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const h = 4.05;

    const floorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: spec.id === 'shop_medical' ? 0xe4ebe7 : 0xdecbb3,
        map: textures.floorColor,
        roughness: 0.84,
      }),
    );
    const verandaMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.88 }));
    const wallMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: spec.id === 'shop_medical' ? 0xeef5f2 : 0xf4ecda,
        bumpMap: this.isLowPower ? undefined : textures.plasterBump,
        bumpScale: 0.015,
        roughness: 0.9,
      }),
    );
    const trimMat = this.tm(new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.68 }));
    const woodMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf2e6d6,
        map: textures.teakColor,
        roughness: 0.68,
      }),
    );
    const shutterMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x3b4846, roughness: 0.55, metalness: 0.48 }),
    );
    const brassMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0xdba43d, roughness: 0.34, metalness: 0.62 }),
    );

    const floor = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(w - 0.12, d - 0.12)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.04;
    floor.receiveShadow = true;

    const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.36, 0.14, d + 0.36)), verandaMat);
    plinth.position.set(0, -0.04, 0);
    plinth.receiveShadow = true;

    // Stepped Coimbatore granite veranda apron in front of storefront
    const veranda = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.9, 0.1, 1.48)), verandaMat);
    veranda.position.set(0, 0.01, hd + 0.72);
    veranda.receiveShadow = true;
    const welcomeMat = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(1.75, 0.025, 0.72)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x8f3a26, roughness: 0.96 })),
    );
    welcomeMat.position.set(0, 0.06, hd + 0.36);

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.42, 0.34, d + 0.42)), trimMat);
    roof.position.set(0, h + 0.17, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    roof.userData.preserveShadow = true;
    const roofParapet = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.2, 0.22, d + 0.2)), wallMat);
    roofParapet.position.set(0, h + 0.42, 0);

    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.22)), wallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.11);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    backWall.userData.preserveShadow = true;
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    leftWall.position.set(-hw + 0.11, h * 0.5, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    leftWall.userData.preserveShadow = true;
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    rightWall.position.set(hw - 0.11, h * 0.5, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    rightWall.userData.preserveShadow = true;

    // Front wall with wide center open shutter bay + two framed storefront showcase windows
    const doorHalfW = 1.18;
    const sideW = hw - doorHalfW;
    for (const side of [-1, 1]) {
      const cx = side * (doorHalfW + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 0.96, 0.22)), wallMat);
      low.position.set(cx, 0.48, hd - 0.11);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.28, 0.22)), wallMat);
      top.position.set(cx, h - 0.64, hd - 0.11);
      const sill = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.12, 0.08, 0.34)), trimMat);
      sill.position.set(cx, 0.98, hd - 0.04);
      const glass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.34, 1.78, 0.04)), this.glassPaneMat);
      glass.position.set(cx, 1.9, hd - 0.11);
      g.add(low, top, sill, glass);

      // Veranda porch support columns flanking front bay
      const col = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, 3.05, 0.22)), wallMat);
      col.position.set(side * (hw - 0.2), 1.54, hd + 1.22);
      const colBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, 0.26, 0.26)), trimMat);
      colBand.position.set(side * (hw - 0.2), 0.18, hd + 1.22);
      g.add(col, colBand);
    }
    const header = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalfW * 2, 1.32, 0.22)), wallMat);
    header.position.set(0, h - 0.66, hd - 0.11);

    // Rolled-up Coimbatore corrugated metal shop shutter + drum + marigold Poo Mala toran
    const shutterDrum = new THREE.Mesh(
      this.tg(new THREE.CylinderGeometry(0.16, 0.16, doorHalfW * 2 + 0.24, 10)),
      shutterMat,
    );
    shutterDrum.rotation.z = Math.PI / 2;
    shutterDrum.position.set(0, 2.94, hd + 0.02);
    const shutterSlats = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(doorHalfW * 2 + 0.14, 0.34, 0.06)),
      shutterMat,
    );
    shutterSlats.position.set(0, 2.66, hd + 0.02);
    const shutterPullBar = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(doorHalfW * 2 + 0.18, 0.05, 0.1)),
      brassMat,
    );
    shutterPullBar.position.set(0, 2.47, hd + 0.04);
    g.add(shutterDrum, shutterSlats, shutterPullBar);

    const marigoldMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf48c1a, roughness: 0.72 }));
    const leafMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2f6c31, roughness: 0.78 }));
    for (let m = 0; m < 7; m++) {
      const mx = -doorHalfW + 0.22 + (m / 6) * (doorHalfW * 2 - 0.44);
      const sag = Math.sin((m / 6) * Math.PI) * 0.12;
      const flower = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.065, 6, 5)), marigoldMat);
      flower.position.set(mx, 2.38 - sag, hd + 0.08);
      const leaf = new THREE.Mesh(this.tg(new THREE.ConeGeometry(0.04, 0.11, 4)), leafMat);
      leaf.rotation.x = Math.PI;
      leaf.position.set(mx, 2.31 - sag, hd + 0.08);
      g.add(flower, leaf);
    }

    // Sloped veranda metal canopy with ribs
    const overhang = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.65, 0.1, 1.56)), trimMat);
    overhang.position.set(0, 3.04, hd + 0.72);
    overhang.rotation.x = 0.14;
    overhang.castShadow = true;

    // Hinged entrance door swung open cleanly against reveal
    const doorPivot = new THREE.Group();
    doorPivot.userData.noMerge = true;
    doorPivot.position.set(-doorHalfW, 0, hd - 0.11);
    doorPivot.rotation.y = -1.36;
    const doorLeaf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalfW * 1.05, 2.42, 0.06)), woodMat);
    doorLeaf.position.set(doorHalfW * 0.52, 1.24, 0);
    const doorGlass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.62, 1.3, 0.08)), this.glassPaneMat);
    doorGlass.position.set(doorHalfW * 0.52, 1.54, 0);
    doorPivot.add(doorLeaf, doorGlass);

    const signTex = this.paintSign(spec.shopName, `${spec.clerkName} · ${spec.subtitle}`, spec.accentHex);
    const signFace = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(w - 0.7, 0.82)),
      this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48 })),
    );
    signFace.position.set(0, 3.55, hd + 0.04);
    signFace.userData.noMerge = true;

    if (spec.id === 'shop_medical') {
      // Glowing green pharmacy cross sign beside shop board
      const crossMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: 0x26b46b,
          emissive: 0x1ee07c,
          emissiveIntensity: 1.5,
          roughness: 0.3,
        }),
      );
      const cxPos = hw - 0.48;
      const crossV = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.54, 0.12)), crossMat);
      crossV.position.set(cxPos, 2.35, hd + 0.08);
      const crossH = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.54, 0.18, 0.12)), crossMat);
      crossH.position.set(cxPos, 2.35, hd + 0.08);
      g.add(crossV, crossH);
    } else {
      // Exterior multi-tier newspaper & Tamil magazine display stand tucked cleanly on right veranda
      const standMat = woodMat;
      const stand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.92, 0.96, 0.34)), standMat);
      stand.position.set(hw - 0.78, 0.52, hd + 0.34);
      for (const [px, col] of [[-0.95, 0xf4eee0], [-0.62, 0xd84f32], [-0.78, 0x2d6a8e]] as const) {
        const paper = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(0.28, 0.16, 0.24)),
          this.tm(new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })),
        );
        paper.position.set(hw + px, 1.07, hd + 0.34);
        g.add(paper);
      }
      g.add(stand);
    }

    g.add(floor, plinth, veranda, welcomeMat, roof, roofParapet, backWall, leftWall, rightWall, header, doorPivot, signFace, overhang);

    // Proximity-streamed detailed interior props (3D GLB shelves, checkout, fan, & live clerk)
    const interior = new THREE.Group();
    interior.userData.noMerge = true;

    const asyncProps = new THREE.Group();
    asyncProps.userData.noMerge = true;
    interior.add(asyncProps);
    const isCancelled = () => this.disposed;
    const cosY = Math.cos(spec.facingYaw);
    const sinY = Math.sin(spec.facingYaw);
    const pushCivicLocalCollider = (lx: number, lz: number, localRotY: number, halfW: number, halfD: number) => {
      const wx = spec.centerX + lx * cosY + lz * sinY;
      const wz = spec.centerZ - lx * sinY + lz * cosY;
      const rCos = Math.abs(Math.cos(spec.facingYaw + localRotY));
      const rSin = Math.abs(Math.sin(spec.facingYaw + localRotY));
      const cw = halfW * rCos + halfD * rSin;
      const cd = halfW * rSin + halfD * rCos;
      this.colliders.push({
        minX: wx - cw,
        maxX: wx + cw,
        minZ: wz - cd,
        maxZ: wz + cd,
      });
    };
    const mountCivicInterior = (
      file: string,
      opts: { targetHeight?: number; targetMaxDim?: number; scale?: number; stripFloorSlab?: boolean },
      pos: readonly [number, number, number],
      rotY = 0,
      colliderHalfExtents?: readonly [number, number],
    ) => {
      mountCoimbatorePropGlb(
        asyncProps,
        `/models/coimbatore/interiors/${file}`,
        opts,
        pos,
        rotY,
        isCancelled,
      );
      if (colliderHalfExtents) {
        pushCivicLocalCollider(pos[0], pos[2], rotY, colliderHalfExtents[0], colliderHalfExtents[1]);
      }
    };

    if (spec.id === 'shop_medical') {
      mountCivicInterior('checkout-lane-02.glb', { targetMaxDim: 2.45, stripFloorSlab: true }, [0, 0.04, -0.45], 0);
      mountCivicInterior('medical-supply-rack.glb', { targetMaxDim: 2.7 }, [0, 0.04, -2.9], 0, [1.3, 0.36]);
      mountCivicInterior('medical-supply-rack.glb', { targetMaxDim: 2.45 }, [-2.55, 0.04, 0.95], Math.PI / 2, [1.2, 0.34]);
      mountCivicInterior('dairy-beverages.glb', { targetMaxDim: 2.0, stripFloorSlab: true }, [2.5, 0.04, 0.95], -Math.PI / 2, [0.92, 0.74]);
    } else {
      mountCivicInterior('checkout-lane-02.glb', { targetMaxDim: 2.45, stripFloorSlab: true }, [0, 0.04, -0.45], 0);
      mountCivicInterior('stationery-gondola.glb', { targetMaxDim: 3.0 }, [0, 0.04, -2.85], 0, [1.42, 0.48]);
      mountCivicInterior('stationery-gondola.glb', { targetMaxDim: 2.55 }, [-2.45, 0.04, 1.0], Math.PI / 2, [1.22, 0.42]);
      mountCivicInterior('stationery-gondola.glb', { targetMaxDim: 2.55 }, [2.45, 0.04, 1.0], -Math.PI / 2, [1.22, 0.42]);
    }

    // Warm hanging brass pendant lamps
    const bulbMats: THREE.MeshStandardMaterial[] = [];
    for (const lx of [-1.25, 1.25]) {
      const cord = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.015, 0.015, 0.75, 5)), shutterMat);
      cord.position.set(lx, h - 0.38, -0.2);
      const shade = new THREE.Mesh(this.tg(new THREE.ConeGeometry(0.22, 0.16, 10)), brassMat);
      shade.position.set(lx, h - 0.76, -0.2);
      const bulbMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: 0xffe6b0,
          emissive: 0xffc668,
          emissiveIntensity: 1.5,
          roughness: 0.25,
        }),
      );
      bulbMats.push(bulbMat);
      const bulb = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.075, 8, 6)), bulbMat);
      bulb.position.set(lx, h - 0.82, -0.2);
      interior.add(cord, shade, bulb);
    }

    // Spinning ceiling fan in center bay
    const fanPivot = new THREE.Group();
    fanPivot.position.set(0, h - 0.38, 0.25);
    const fanRod = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6)), brassMat);
    fanRod.position.y = 0.18;
    const fanHub = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.14, 0.16, 0.09, 10)), trimMat);
    fanPivot.add(fanRod, fanHub);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.62, 0.018, 0.12)), shutterMat);
      const ang = (b * Math.PI * 2) / 3;
      blade.position.set(Math.cos(ang) * 0.36, 0, Math.sin(ang) * 0.36);
      blade.rotation.y = -ang;
      fanPivot.add(blade);
    }
    interior.add(fanPivot);

    // Animated shopkeeper behind counter (Articulated instant fallback + Coimbatore GLB upgrade)
    const clerkRoot = new THREE.Group();
    clerkRoot.position.set(0, 0.04, -1.42);
    const clerkSeed = spec.id === 'shop_medical' ? 37 : 23;
    const articulatedClerk = createArticulatedHuman({
      targetHeight: 1.72,
      accessory: spec.id === 'shop_medical' ? 'apron' : 'none',
      accessoryColor: 0xf2f7f5,
      seed: clerkSeed,
    });
    clerkRoot.add(articulatedClerk.root);
    interior.add(clerkRoot);

    g.add(interior);
    g.userData.noMerge = true;
    const venueBatch = mergeStaticMeshesWithVertexColors(g, this.disposableMats, 0, this.isLowPower);
    this.disposableGeos.push(...venueBatch.createdGeos);

    const clerkWorldX = spec.centerX + (-1.42) * sinY;
    const clerkWorldZ = spec.centerZ + (-1.42) * cosY;

    this.venues.push({
      centerX: spec.centerX,
      centerZ: spec.centerZ,
      facingYaw: spec.facingYaw,
      interiorGroup: interior,
      doorPivot,
      doorOpen: true,
      doorAngle: -1.36,
      fanPivot,
      bulbMats,
      clerkRoot,
      articulatedClerk,
      coimbatoreClerk: null,
      coimbatoreUrl: pickCoimbatoreCharacterUrl(spec.id === 'shop_medical' ? 'man_shaven' : 'man_kurta'),
      clerkWorldX,
      clerkWorldZ,
      seed: clerkSeed,
    });

    // World-space wall & counter colliders leaving center doorway & veranda open
    const fz = spec.centerZ + cosY * (hd - 0.11);
    const bz = spec.centerZ - cosY * (hd - 0.11);
    const cz = spec.centerZ + cosY * (-0.5);
    this.colliders.push(
      { minX: spec.centerX - hw - 0.1, maxX: spec.centerX - hw + 0.3, minZ: spec.centerZ - hd, maxZ: spec.centerZ + hd },
      { minX: spec.centerX + hw - 0.3, maxX: spec.centerX + hw + 0.1, minZ: spec.centerZ - hd, maxZ: spec.centerZ + hd },
      { minX: spec.centerX - hw, maxX: spec.centerX + hw, minZ: bz - 0.25, maxZ: bz + 0.25 },
      { minX: spec.centerX - hw, maxX: spec.centerX - doorHalfW, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: spec.centerX + doorHalfW, maxX: spec.centerX + hw, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: spec.centerX - 1.28, maxX: spec.centerX + 1.28, minZ: cz - 0.48, maxZ: cz + 0.48 },
    );
  }

  private buildDistrictKiosks(textures: ProceduralTextureSet): void {
    const woodMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xf2e6d6,
        map: textures.teakColor,
        roughness: 0.7,
      }),
    );
    const brassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.34, metalness: 0.55 }));
    const canopyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x224f45, roughness: 0.78 }));

    for (const spot of DISTRICT_KIOSK_SPOTS) {
      const kiosk = new THREE.Group();
      kiosk.userData.noMerge = true;
      kiosk.position.set(spot.x, sampleCityGroundElevation(spot.x, spot.z), spot.z);
      kiosk.rotation.y = spot.yaw;
      kiosk.visible = false;

      const base = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.8, 0.98, 1.8)), woodMat);
      base.position.y = 0.49;
      const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.2, 0.16, 2.2)), canopyMat);
      roof.position.y = 2.65;
      const samovar = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.22, 0.62, 10)), brassMat);
      samovar.position.set(-0.6, 1.29, 0.35);
      for (const px of [-1.35, 1.35]) {
        for (const pz of [-0.85, 0.85]) {
          const post = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6)), brassMat);
          post.position.set(px, 1.3, pz);
          kiosk.add(post);
        }
      }
      const signTex = this.paintSign('CHAI EMPIRE EXPRESS', `${spot.districtId.replace('_', ' ')}`, 0xe0a448);
      const sign = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(2.8, 0.52)),
        this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })),
      );
      sign.position.set(0, 2.98, 0.95);
      sign.userData.noMerge = true;
      kiosk.add(base, roof, samovar, sign);
      const kBatch = mergeStaticMeshesWithVertexColors(kiosk, this.disposableMats);
      this.disposableGeos.push(...kBatch.createdGeos);
      this.group.add(kiosk);
      this.kiosksByDistrict.set(spot.districtId, kiosk);
      const kCos = Math.abs(Math.cos(spot.yaw));
      const kSin = Math.abs(Math.sin(spot.yaw));
      const khw = 1.45 * kCos + 0.95 * kSin;
      const khd = 1.45 * kSin + 0.95 * kCos;
      this.kioskCollidersByDistrict.set(spot.districtId, {
        minX: spot.x - khw,
        maxX: spot.x + khw,
        minZ: spot.z - khd,
        maxZ: spot.z + khd,
      });
    }
  }

  public appendActiveKioskColliders(
    unlockedDistricts: readonly DistrictId[],
    out: AabbCollider[],
  ): void {
    for (let i = 0; i < unlockedDistricts.length; i++) {
      const col = this.kioskCollidersByDistrict.get(unlockedDistricts[i]);
      if (col) out.push(col);
    }
  }

  public update(
    playerX: number,
    playerZ: number,
    sunElevation: number,
    qualityTier: ResolvedQualityTier,
    unlockedDistricts: readonly DistrictId[],
    tSec = 0,
  ): void {
    const dt = this.lastUpdateTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastUpdateTSec));
    this.lastUpdateTSec = tSec;
    const isNight = sunElevation < 0.22;
    this.nightWindowMat.emissiveIntensity = isNight ? 0.52 : 0.06;

    const streamDist = qualityTier === 'potato' ? 32 : qualityTier === 'balanced' ? 46 : 62;
    for (const v of this.venues) {
      const visible = isInProximityRange(playerX, playerZ, v.centerX, v.centerZ, streamDist);
      v.interiorGroup.visible = true;
      if (!visible) continue;

      v.fanPivot.rotation.y += dt * 4.0;
      const bulbPulse = (isNight ? 2.1 : 1.35) + Math.sin(tSec * 2.0 + v.seed) * 0.12;
      for (const bm of v.bulbMats) {
        bm.emissiveIntensity = bulbPulse;
      }

      if (!v.coimbatoreClerk) {
        const kovai = tryInstantiateCoimbatoreHuman(v.coimbatoreUrl, {
          targetHeight: 1.72,
          castShadow: !this.isLowPower && qualityTier !== 'potato',
        });
        if (kovai) {
          v.coimbatoreClerk = kovai;
          v.clerkRoot.add(kovai.root);
        }
      }
      const useKovai = v.coimbatoreClerk !== null;
      if (v.coimbatoreClerk) v.coimbatoreClerk.root.visible = useKovai;
      v.articulatedClerk.root.visible = !useKovai;

      const distPlayer = Math.hypot(playerX - v.clerkWorldX, playerZ - v.clerkWorldZ);
      let targetLocalYaw = 0;
      if (distPlayer < 4.5) {
        const worldYaw = Math.atan2(playerX - v.clerkWorldX, playerZ - v.clerkWorldZ);
        targetLocalYaw = Math.atan2(Math.sin(worldYaw - v.facingYaw), Math.cos(worldYaw - v.facingYaw));
      }
      const yawDiff = Math.atan2(
        Math.sin(targetLocalYaw - v.clerkRoot.rotation.y),
        Math.cos(targetLocalYaw - v.clerkRoot.rotation.y),
      );
      v.clerkRoot.rotation.y += yawDiff * 0.08;

      if (useKovai && v.coimbatoreClerk) {
        v.coimbatoreClerk.play(distPlayer < 4.5 ? 'Wave' : 'Idle', 0.28);
        v.coimbatoreClerk.update(dt);
      } else {
        animateArticulatedHuman(v.articulatedClerk, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          workingAction: 'serve',
          talking: distPlayer < 4.5,
          seed: v.seed,
        });
      }
    }

    for (const [id, kiosk] of this.kiosksByDistrict.entries()) {
      kiosk.visible = unlockedDistricts.includes(id);
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const v of this.venues) v.coimbatoreClerk?.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
