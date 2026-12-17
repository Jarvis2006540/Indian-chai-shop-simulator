import * as THREE from 'three';
import {
  CITY_BUILDING_BLOCKS,
  DISTRICT_KIOSK_SPOTS,
  ENTERABLE_CIVIC_VENUES,
  isInProximityRange,
  type CityBuildingBlockSpec,
  type EnterableCivicVenueSpec,
} from '../core/cityMapLayout';
import type { DistrictId } from '../core/cityWorld';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import type { AabbCollider } from '../core/playerController';
import type { ProceduralTextureSet } from './textures';

interface ProximityVenue {
  centerX: number;
  centerZ: number;
  interiorGroup: THREE.Group;
  doorPivot: THREE.Group;
  doorOpen: boolean;
  doorAngle: number;
}

export class CityBuildingsVisuals {
  public readonly group = new THREE.Group();
  public readonly colliders: AabbCollider[] = [];
  public readonly doorProxies: THREE.Mesh[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly nightWindowMat: THREE.MeshStandardMaterial;
  private readonly glassPaneMat: THREE.MeshStandardMaterial;
  private readonly venues: ProximityVenue[] = [];
  private readonly kiosksByDistrict = new Map<DistrictId, THREE.Group>();

  constructor(parent: THREE.Group, textures: ProceduralTextureSet) {
    this.group.name = 'KovaiNagarCityBuildings';
    parent.add(this.group);

    this.nightWindowMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x384654,
        emissive: 0xffc478,
        emissiveIntensity: 0.12,
        roughness: 0.2,
        metalness: 0.45,
      }),
    );

    this.glassPaneMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xcbe3ee,
        roughness: 0.14,
        metalness: 0.18,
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
    const balconyTransforms: THREE.Matrix4[] = [];
    const awningTransforms: THREE.Matrix4[] = [];
    const tankTransforms: THREE.Matrix4[] = [];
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
            map: b.style === 'commercial' ? undefined : textures.plasterColor,
            roughness: b.style === 'commercial' ? 0.38 : 0.88,
            metalness: b.style === 'commercial' ? 0.25 : 0.02,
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
        m = this.tm(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.1 }));
        trimMats.set(hex, m);
      }
      return m;
    };

    const plinthMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.9 }));

    for (const b of CITY_BUILDING_BLOCKS) {
      const totalH = b.floors * b.floorHeight;
      const hw = b.width * 0.5;
      const hd = b.depth * 0.5;

      // Solid foundation plinth
      const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width + 0.3, 0.45, b.depth + 0.3)), plinthMat);
      plinth.position.set(b.centerX, 0.1, b.centerZ);
      plinth.receiveShadow = true;

      // Main building mass
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width, totalH, b.depth)), getFacadeMat(b));
      body.position.set(b.centerX, totalH * 0.5 + 0.2, b.centerZ);
      body.castShadow = true;
      body.receiveShadow = true;

      // Parapet cornice
      const cap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(b.width + 0.45, 0.35, b.depth + 0.45)), getTrimMat(b.trimHex));
      cap.position.set(b.centerX, totalH + 0.36, b.centerZ);
      this.group.add(plinth, body, cap);

      // Rooftop Sintex water tank + solar/AC box
      dummy.position.set(b.centerX - hw * 0.45, totalH + 1.05, b.centerZ - hd * 0.35);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankTransforms.push(dummy.matrix.clone());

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

      // Multi-floor window grid along front & rear faces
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
            dummy.position.set(wx, wy, wz);
            dummy.rotation.set(0, ry, 0);
            dummy.scale.set(b.style === 'commercial' ? 1.45 : 1.0, b.style === 'commercial' ? 1.35 : 1.0, 1);
            dummy.updateMatrix();
            windowTransforms.push(dummy.matrix.clone());
          }
        }
        if (b.hasBalconies && f >= 1) {
          dummy.position.set(b.centerX + fwdX * (hd + 0.45), wy - 0.8, b.centerZ + fwdZ * (hd + 0.45));
          dummy.rotation.set(0, b.facingYaw, 0);
          dummy.scale.set(b.width * 0.55, 1, 1);
          dummy.updateMatrix();
          balconyTransforms.push(dummy.matrix.clone());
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
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.5, 2.35, 0.1)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.65 })),
      doorTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.0, 0.45, 0.95)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.8 })),
      balconyTransforms,
    );
    pushInstanced(
      this.tg(new THREE.BoxGeometry(1.0, 0.14, 1.3)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x9c452d, roughness: 0.72 })),
      awningTransforms,
    );
    pushInstanced(
      this.tg(new THREE.CylinderGeometry(0.62, 0.62, 1.15, 10)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.55 })),
      tankTransforms,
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
    g.position.set(spec.centerX, 0, spec.centerZ);
    g.rotation.y = spec.facingYaw;
    this.group.add(g);

    const w = spec.width;
    const d = spec.depth;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const h = 3.9;

    const floorMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe6ded0, map: textures.floorColor, roughness: 0.7 }));
    const wallMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xdac8ad, map: textures.plasterColor, roughness: 0.88 }));
    const trimMat = this.tm(new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.58 }));
    const woodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.teakColor, roughness: 0.55 }));

    const floor = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(w, d)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    floor.receiveShadow = true;

    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w + 0.3, 0.34, d + 0.3)), trimMat);
    roof.position.set(0, h + 0.17, 0);
    roof.castShadow = true;

    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w, h, 0.22)), wallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.11);
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    leftWall.position.set(-hw + 0.11, h * 0.5, 0);
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    rightWall.position.set(hw - 0.11, h * 0.5, 0);

    // Front wall with wide center open doorway + two glazed storefront picture windows!
    const doorHalfW = 1.05;
    const sideW = hw - doorHalfW;
    for (const side of [-1, 1]) {
      const cx = side * (doorHalfW + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 0.95, 0.22)), wallMat);
      low.position.set(cx, 0.475, hd - 0.11);
      const top = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 1.15, 0.22)), wallMat);
      top.position.set(cx, h - 0.575, hd - 0.11);
      const glass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW - 0.35, 1.8, 0.04)), this.glassPaneMat);
      glass.position.set(cx, 1.85, hd - 0.11);
      g.add(low, top, glass);
    }
    const header = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalfW * 2, 1.25, 0.22)), wallMat);
    header.position.set(0, h - 0.625, hd - 0.11);

    // Hinged entrance door (starts open 75 deg for seamless walk-in; clickable/toggleable)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorHalfW, 0, hd - 0.11);
    doorPivot.rotation.y = -1.25;
    const doorLeaf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalfW * 1.1, 2.55, 0.06)), woodMat);
    doorLeaf.position.set(doorHalfW * 0.55, 1.28, 0);
    const doorGlass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.65, 1.35, 0.08)), this.glassPaneMat);
    doorGlass.position.set(doorHalfW * 0.55, 1.55, 0);
    doorPivot.add(doorLeaf, doorGlass);

    const signTex = this.paintSign(spec.shopName, `${spec.clerkName} · ${spec.subtitle}`, spec.accentHex);
    const signFace = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(w - 0.8, 0.78)),
      this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })),
    );
    signFace.position.set(0, 3.42, hd + 0.04);

    g.add(floor, roof, backWall, leftWall, rightWall, header, doorPivot, signFace);

    // Proximity-streamed detailed interior props (counter, racks, books/medicine boxes, clerk)
    const interior = new THREE.Group();
    const counter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.2, 0.96, 0.82)), woodMat);
    counter.position.set(0, 0.48, -0.5);
    const rack = new THREE.Mesh(this.tg(new THREE.BoxGeometry(w - 1.4, 2.2, 0.46)), woodMat);
    rack.position.set(0, 1.1, -hd + 0.55);
    interior.add(counter, rack);

    const itemColors = spec.id === 'shop_books'
      ? [0xc84b31, 0x2d6a8e, 0xd8a238, 0x457d58]
      : [0xf4f7f6, 0x44aa78, 0x5d8eb8, 0xe8f2ee];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const box = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(0.38, 0.28, 0.24)),
          this.tm(new THREE.MeshStandardMaterial({ color: itemColors[(row + col) % itemColors.length], roughness: 0.65 })),
        );
        box.position.set(-1.6 + col * 0.8, 0.72 + row * 0.58, -hd + 0.6);
        interior.add(box);
      }
    }

    // Simple low-poly shop clerk behind counter
    const clerk = new THREE.Group();
    clerk.position.set(0, 0, -1.45);
    const torso = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.16, 0.62, 10)), trimMat);
    torso.position.y = 1.05;
    const head = new THREE.Mesh(
      this.tg(new THREE.SphereGeometry(0.13, 10, 8)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0xb97c52, roughness: 0.65 })),
    );
    head.position.y = 1.54;
    clerk.add(torso, head);
    interior.add(clerk);
    g.add(interior);

    this.venues.push({
      centerX: spec.centerX,
      centerZ: spec.centerZ,
      interiorGroup: interior,
      doorPivot,
      doorOpen: true,
      doorAngle: -1.25,
    });

    // World-space wall & counter colliders leaving center doorway open
    const signCos = Math.cos(spec.facingYaw);
    const fz = spec.centerZ + signCos * (hd - 0.11);
    const bz = spec.centerZ - signCos * (hd - 0.11);
    this.colliders.push(
      { minX: spec.centerX - hw - 0.1, maxX: spec.centerX - hw + 0.3, minZ: spec.centerZ - hd, maxZ: spec.centerZ + hd },
      { minX: spec.centerX + hw - 0.3, maxX: spec.centerX + hw + 0.1, minZ: spec.centerZ - hd, maxZ: spec.centerZ + hd },
      { minX: spec.centerX - hw, maxX: spec.centerX + hw, minZ: bz - 0.25, maxZ: bz + 0.25 },
      { minX: spec.centerX - hw, maxX: spec.centerX - doorHalfW, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: spec.centerX + doorHalfW, maxX: spec.centerX + hw, minZ: fz - 0.25, maxZ: fz + 0.25 },
      { minX: spec.centerX - 1.65, maxX: spec.centerX + 1.65, minZ: spec.centerZ - 0.95, maxZ: spec.centerZ - 0.05 },
    );
  }

  private buildDistrictKiosks(textures: ProceduralTextureSet): void {
    const woodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.teakColor, roughness: 0.56 }));
    const brassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.28, metalness: 0.85 }));
    const canopyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x224f45, roughness: 0.72 }));

    for (const spot of DISTRICT_KIOSK_SPOTS) {
      const kiosk = new THREE.Group();
      kiosk.position.set(spot.x, 0, spot.z);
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
        this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })),
      );
      sign.position.set(0, 2.98, 0.95);
      kiosk.add(base, roof, samovar, sign);
      this.group.add(kiosk);
      this.kiosksByDistrict.set(spot.districtId, kiosk);
    }
  }

  public update(
    playerX: number,
    playerZ: number,
    sunElevation: number,
    qualityTier: ResolvedQualityTier,
    unlockedDistricts: readonly DistrictId[],
  ): void {
    const isNight = sunElevation < 0.26;
    this.nightWindowMat.emissiveIntensity = isNight ? 0.88 : 0.1;

    const streamDist = qualityTier === 'potato' ? 24 : qualityTier === 'balanced' ? 38 : 56;
    for (const v of this.venues) {
      v.interiorGroup.visible = isInProximityRange(playerX, playerZ, v.centerX, v.centerZ, streamDist);
    }

    for (const [id, kiosk] of this.kiosksByDistrict.entries()) {
      kiosk.visible = unlockedDistricts.includes(id);
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
