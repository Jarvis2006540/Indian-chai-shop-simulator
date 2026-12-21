import * as THREE from 'three';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import {
  CAMPUS_AND_OFFICE_LANDMARKS,
  CITY_BUILDING_BLOCKS,
  DISTRICT_BUS_STOPS,
  DISTRICT_KIOSK_SPOTS,
  ENTERABLE_CIVIC_VENUES,
  isInProximityRange,
  LANDMARK_REPLACED_BLOCK_IDS,
  sampleCityGroundElevation,
  type CampusLandmarkSpec,
  type CityBuildingBlockSpec,
  type EnterableCivicVenueSpec,
} from '../core/cityMapLayout';
import type { DistrictId } from '../core/cityWorld';
import { WorldChunkStreamer, type StreamChunkStats } from '../core/worldStreaming';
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
  public readonly branchInteractProxies: THREE.Mesh[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly isLowPower: boolean;
  private readonly nightWindowMat: THREE.MeshStandardMaterial;
  private readonly glassPaneMat: THREE.MeshStandardMaterial;
  private readonly venues: ProximityVenue[] = [];
  private readonly kiosksByDistrict = new Map<
    DistrictId,
    {
      group: THREE.Group;
      staffAvatars: ArticulatedHumanInstance[];
      bulbMat: THREE.MeshStandardMaterial;
      serveProxy: THREE.Mesh;
      staffProxy: THREE.Mesh;
    }
  >();
  private readonly kioskCollidersByDistrict = new Map<DistrictId, AabbCollider>();
  private readonly streamer = new WorldChunkStreamer(64);
  private branchStaffCounts: Partial<Record<DistrictId, number>> = {};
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
    this.buildCampusAndOfficeLandmarks(textures);
    this.buildDistrictBusShelters();
    for (const v of ENTERABLE_CIVIC_VENUES) {
      this.buildEnterableCivicVenue(v, textures);
    }
    this.buildDistrictKiosks(textures);
    this.streamer.update(0, 6.75, isLowPower ? 'potato' : 'balanced', true);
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
    const chunkStaticGroups = new Map<string, THREE.Group>();
    const getChunkStaticGroup = (wx: number, wz: number): THREE.Group => {
      const cx = this.streamer.getChunkCoord(wx);
      const cz = this.streamer.getChunkCoord(wz);
      const key = this.streamer.getChunkKey(cx, cz);
      let cg = chunkStaticGroups.get(key);
      if (!cg) {
        cg = new THREE.Group();
        cg.name = `StreamChunkStatic_${key}`;
        this.group.add(cg);
        chunkStaticGroups.set(key, cg);
        const centerX = (cx + 0.5) * this.streamer.chunkSize;
        const centerZ = (cz + 0.5) * this.streamer.chunkSize;
        const target = cg;
        this.streamer.register({
          x: centerX,
          z: centerZ,
          radiusBias: 24,
          setVisible: (v) => {
            target.visible = v;
          },
        });
      }
      return cg;
    };

    for (const b of CITY_BUILDING_BLOCKS) {
      if (b.replacedByGlb || LANDMARK_REPLACED_BLOCK_IDS.has(b.id)) continue;
      const totalH = b.floors * b.floorHeight;
      const hw = b.width * 0.5;
      const hd = b.depth * 0.5;
      const chunkParent = getChunkStaticGroup(b.centerX, b.centerZ);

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
      chunkParent.add(plinth, body, cap, eave);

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

    // Batch each static spatial chunk individually so distant sectors stream cleanly at 0 draw cost
    for (const cg of chunkStaticGroups.values()) {
      const cBatch = mergeStaticMeshesWithVertexColors(cg, this.disposableMats, 0, this.isLowPower);
      this.disposableGeos.push(...cBatch.createdGeos);
    }
  }

  private buildCampusAndOfficeLandmarks(textures: ProceduralTextureSet): void {
    const stoneMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x645c53, roughness: 0.88 }));
    const glassCurtainMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x3b6e92,
        emissive: 0x163854,
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.65,
      }),
    );
    const whitePillarMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.72 }));

    for (const lm of CAMPUS_AND_OFFICE_LANDMARKS) {
      const lg = new THREE.Group();
      lg.name = `Landmark_${lm.id}`;
      lg.position.set(lm.centerX, 0, lm.centerZ);
      lg.rotation.y = lm.facingYaw;
      this.group.add(lg);

      const hw = lm.width * 0.5;
      const hd = lm.depth * 0.5;
      const totalH = lm.floors * lm.floorHeight;

      const facadeMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: lm.primaryHex,
          map: lm.kind === 'it_office' || this.isLowPower ? undefined : textures.plasterColor,
          roughness: lm.kind === 'it_office' ? 0.36 : 0.82,
          metalness: lm.kind === 'it_office' ? 0.38 : 0.04,
        }),
      );
      const accentMat = this.tm(
        new THREE.MeshStandardMaterial({
          color: lm.accentHex,
          roughness: 0.42,
          metalness: lm.kind === 'it_office' ? 0.5 : 0.12,
        }),
      );

      // Base podium
      const plinth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width + 0.6, 0.5, lm.depth + 0.6)), stoneMat);
      plinth.position.y = 0.2;
      lg.add(plinth);

      if (lm.kind === 'it_office') {
        if (lm.id === 'office_tcs') {
          // Twin curtain-wall glass towers linked by an upper skybridge
          for (const tx of [-hw * 0.52, hw * 0.52]) {
            const tower = new THREE.Mesh(
              this.tg(new THREE.BoxGeometry(lm.width * 0.44, totalH, lm.depth * 0.9)),
              glassCurtainMat,
            );
            tower.position.set(tx, totalH * 0.5 + 0.4, 0);
            const crown = new THREE.Mesh(
              this.tg(new THREE.BoxGeometry(lm.width * 0.46, 0.55, lm.depth * 0.92)),
              accentMat,
            );
            crown.position.set(tx, totalH + 0.65, 0);
            lg.add(tower, crown);
          }
          const skybridge = new THREE.Mesh(
            this.tg(new THREE.BoxGeometry(lm.width * 0.32, 3.1, lm.depth * 0.45)),
            facadeMat,
          );
          skybridge.position.set(0, totalH * 0.68, 0);
          lg.add(skybridge);
        } else {
          // Monolithic modern IT corporate glass & louver facade
          const core = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width, totalH, lm.depth)), facadeMat);
          core.position.y = totalH * 0.5 + 0.4;
          const glassBand = new THREE.Mesh(
            this.tg(new THREE.BoxGeometry(lm.width * 0.92, totalH * 0.84, lm.depth + 0.08)),
            glassCurtainMat,
          );
          glassBand.position.y = totalH * 0.5 + 0.4;
          const crown = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width + 0.4, 0.65, lm.depth + 0.4)), accentMat);
          crown.position.y = totalH + 0.68;
          lg.add(core, glassBand, crown);

          // Google signature 4-color architectural facade louver stripe
          if (lm.id === 'office_google') {
            const gColors = [0x4285f4, 0xea4335, 0xfbbc05, 0x34a853];
            for (let g = 0; g < 4; g++) {
              const bar = new THREE.Mesh(
                this.tg(new THREE.BoxGeometry(lm.width * 0.2, 0.36, lm.depth + 0.2)),
                this.tm(new THREE.MeshBasicMaterial({ color: gColors[g] })),
              );
              bar.position.set(-lm.width * 0.33 + g * (lm.width * 0.22), totalH + 0.12, 0);
              lg.add(bar);
            }
          }
        }
      } else if (lm.kind === 'college') {
        // Grand College Main Block + Side Academic Wings + Classical Portico & Clock Tower
        const mainBlock = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width, totalH, lm.depth * 0.72)), facadeMat);
        mainBlock.position.set(0, totalH * 0.5 + 0.4, -hd * 0.14);
        const pedimentTower = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(lm.width * 0.3, totalH + 3.4, lm.depth * 0.32)),
          facadeMat,
        );
        pedimentTower.position.set(0, (totalH + 3.4) * 0.5 + 0.4, hd * 0.15);
        const clockDial = new THREE.Mesh(
          this.tg(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 16)),
          this.tm(new THREE.MeshBasicMaterial({ color: 0xfff6dc })),
        );
        clockDial.rotation.x = Math.PI / 2;
        clockDial.position.set(0, totalH + 1.85, hd * 0.32 + 0.08);

        const roofBand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width + 0.5, 0.48, lm.depth * 0.76)), accentMat);
        roofBand.position.set(0, totalH + 0.56, -hd * 0.14);

        // Front Neo-Classical Colonnade Pillars
        const pillarGeo = this.tg(new THREE.CylinderGeometry(0.24, 0.28, 4.2, 10));
        for (const px of [-3.6, -1.6, 1.6, 3.6]) {
          const pil = new THREE.Mesh(pillarGeo, whitePillarMat);
          pil.position.set(px, 2.5, hd * 0.48);
          lg.add(pil);
        }
        const porchRoof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(9.2, 0.42, 2.8)), accentMat);
        porchRoof.position.set(0, 4.65, hd * 0.42);
        lg.add(mainBlock, pedimentTower, clockDial, roofBand, porchRoof);
      } else {
        // Retail Shopping Mall & Showroom Complex
        const hall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(lm.width, totalH, lm.depth)), facadeMat);
        hall.position.y = totalH * 0.5 + 0.4;
        const storefrontGlass = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(lm.width * 0.86, 3.4, 0.14)),
          glassCurtainMat,
        );
        storefrontGlass.position.set(0, 2.1, hd + 0.06);
        const marqueeAwning = new THREE.Mesh(
          this.tg(new THREE.BoxGeometry(lm.width * 0.92, 0.32, 1.4)),
          accentMat,
        );
        marqueeAwning.position.set(0, 3.95, hd + 0.68);
        lg.add(hall, storefrontGlass, marqueeAwning);
      }

      // Large High-Contrast Illuminated Banner facing street
      const signTex = this.paintSign(lm.title, lm.subtitle, lm.accentHex);
      const signMesh = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(Math.min(18.5, lm.width * 0.86), 2.5)),
        this.tm(new THREE.MeshBasicMaterial({ map: signTex })),
      );
      signMesh.position.set(0, lm.kind === 'it_office' ? totalH - 1.4 : totalH + 1.45, hd + 0.36);
      signMesh.userData.noMerge = true;
      lg.add(signMesh);

      const batch = mergeStaticMeshesWithVertexColors(lg, this.disposableMats, 0, this.isLowPower);
      this.disposableGeos.push(...batch.createdGeos);

      const ref = lg;
      this.streamer.register({
        x: lm.centerX,
        z: lm.centerZ,
        radiusBias: 42,
        setVisible: (vis) => {
          ref.visible = vis;
        },
      });
    }
  }

  private buildDistrictBusShelters(): void {
    const steelMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1d5849, roughness: 0.45, metalness: 0.55 }));
    const woodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75 }));
    const yellowMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xefb422, roughness: 0.55 }));

    for (const bs of DISTRICT_BUS_STOPS) {
      const g = new THREE.Group();
      g.position.set(bs.x, 0.04, bs.z);
      g.rotation.y = bs.yaw;
      this.group.add(g);

      const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.8, 0.14, 1.65)), steelMat);
      roof.position.set(0, 2.55, 0);
      for (const px of [-1.65, 1.65]) {
        const post = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 8)), steelMat);
        post.position.set(px, 1.25, -0.55);
        g.add(post);
      }
      const bench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.8, 0.1, 0.46)), woodMat);
      bench.position.set(0, 0.48, -0.35);
      const badge = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14)), yellowMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(2.05, 2.35, 0.45);

      const tex = this.paintSign(bs.label, 'Kovai Town Bus Stop', 0xf0b844);
      const sign = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(3.3, 0.48)),
        this.tm(new THREE.MeshBasicMaterial({ map: tex })),
      );
      sign.position.set(0, 2.78, 0.85);
      sign.userData.noMerge = true;

      g.add(roof, bench, badge, sign);
      const batch = mergeStaticMeshesWithVertexColors(g, this.disposableMats, 0, this.isLowPower);
      this.disposableGeos.push(...batch.createdGeos);

      const ref = g;
      this.streamer.register({
        x: bs.x,
        z: bs.z,
        radiusBias: 16,
        setVisible: (vis) => {
          ref.visible = vis;
        },
      });
    }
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
        roughness: 0.68,
      }),
    );
    const tileFloorMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xd6c7b4,
        roughness: 0.85,
      }),
    );
    const steelMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xbcc4ca, roughness: 0.3, metalness: 0.72 }));
    const brassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9a23b, roughness: 0.34, metalness: 0.62 }));
    const canopyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x224f45, roughness: 0.74 }));
    const flameMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x5cc9ff, emissive: 0x2299ff, emissiveIntensity: 0.8 }),
    );
    const milkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.25 }));

    const districtLabels: Record<DistrictId, [string, string]> = {
      central_market: ['CENTRAL MARKET', 'Coimbatore Bazaar'],
      college_district: ['COLLEGE BRANCH', 'PSG Campus Gate'],
      residential_district: ['SAIBABA BRANCH', 'Garden Enclave'],
      premium_commercial: ['RACE COURSE BRANCH', 'IT & Lounge'],
      transport_hub: ['TERMINUS BRANCH', 'Bus & Rail Hub'],
      industrial_district: ['SIDCO BRANCH', 'Foundry Park'],
      it_corridor: ['IT CORRIDOR BRANCH', 'TCS · Infosys · Google'],
      university_town: ['UNIVERSITY BRANCH', 'Hindustan · Ramakrishna'],
      gandhipuram_central: ['GANDHIPURAM BRANCH', 'Cross-Cut & Brookefields'],
      kuniyamuthur_tech: ['KUNIYAMUTHUR BRANCH', 'South Campus Hub'],
    };

    for (let sIdx = 0; sIdx < DISTRICT_KIOSK_SPOTS.length; sIdx++) {
      const spot = DISTRICT_KIOSK_SPOTS[sIdx];
      const kiosk = new THREE.Group();
      kiosk.userData.noMerge = true;
      kiosk.position.set(spot.x, sampleCityGroundElevation(spot.x, spot.z), spot.z);
      kiosk.rotation.y = spot.yaw;
      kiosk.visible = false;

      // Raised stone & wood patio platform (4.4m x 3.2m)
      const deck = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.4, 0.14, 3.2)), tileFloorMat);
      deck.position.y = 0.07;

      // Serving counter, granite bar top & back storage cabinet
      const counter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.1, 0.96, 0.82)), woodMat);
      counter.position.set(0, 0.56, 0.65);
      const backShelf = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.2, 1.35, 0.52)), steelMat);
      backShelf.position.set(0, 0.78, -0.95);

      // Sloped pavilion roof + support posts
      const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.3, 0.18, 2.9)), canopyMat);
      roof.position.set(0, 2.86, 0);
      for (const px of [-1.95, 1.95]) {
        for (const pz of [-1.25, 1.25]) {
          const post = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.06, 0.06, 2.74, 8)), brassMat);
          post.position.set(px, 1.44, pz);
          kiosk.add(post);
        }
      }

      // Live Kitchen Equipment: Brass Samovar, Milk Pan & Stove Flame
      const samovar = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.18, 0.22, 0.62, 12)), brassMat);
      samovar.position.set(-0.78, 1.36, 0.62);
      const milkPot = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.15, 0.14, 0.26, 12)), steelMat);
      milkPot.position.set(-0.15, 1.22, 0.62);
      const milkTop = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12)), milkMat);
      milkTop.position.set(-0.15, 1.35, 0.62);
      const stoveRing = new THREE.Mesh(this.tg(new THREE.TorusGeometry(0.11, 0.02, 6, 12)), flameMat);
      stoveRing.rotation.x = Math.PI / 2;
      stoveRing.position.set(-0.15, 1.08, 0.62);

      // Digital Billing Register on east counter
      const posStand = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.42, 0.26, 0.32)), brassMat);
      posStand.position.set(0.95, 1.16, 0.62);

      // Customer Seating Bench & Small Table on right side patio
      const cBench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.15, 0.44, 0.42)), woodMat);
      cBench.position.set(-1.35, 0.3, 1.28);

      // Warm hanging pendant light bulb
      const bulbMat = this.tm(
        new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: 0.7 }),
      );
      const bulb = new THREE.Mesh(this.tg(new THREE.SphereGeometry(0.12, 10, 10)), bulbMat);
      bulb.position.set(0, 2.66, 0.4);

      const [title, sub] = districtLabels[spot.districtId] ?? ['CHAI EMPIRE', spot.districtId];
      const signTex = this.paintSign(`CHAI EMPIRE · ${title}`, `${sub} Branch`, 0xe0a448);
      const sign = new THREE.Mesh(
        this.tg(new THREE.PlaneGeometry(3.4, 0.56)),
        this.tm(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })),
      );
      sign.position.set(0, 3.16, 1.46);
      sign.userData.noMerge = true;

      kiosk.add(deck, counter, backShelf, roof, samovar, milkPot, milkTop, stoveRing, posStand, cBench, bulb, sign);
      const kBatch = mergeStaticMeshesWithVertexColors(kiosk, this.disposableMats);
      this.disposableGeos.push(...kBatch.createdGeos);

      // Articulated branch employee avatars behind the counter (shown dynamically up to hired count)
      const staffAvatars: ArticulatedHumanInstance[] = [];
      const staffX = [-0.6, 0.15, 0.85];
      const staffColors = [0xd49235, 0x2f755a, 0x456b8c];
      for (let st = 0; st < 3; st++) {
        const av = createArticulatedHuman({
          targetHeight: 1.68,
          shirtColor: staffColors[st],
          accessory: st === 0 ? 'apron' : 'cap',
          seed: 400 + sIdx * 17 + st * 9,
        });
        av.root.position.set(staffX[st], 0.14, -0.15);
        av.root.visible = false;
        av.root.userData.noMerge = true;
        kiosk.add(av.root);
        staffAvatars.push(av);
      }

      // Interactive proxies for playing at the branch counter & hiring branch staff
      const proxyMat = this.tm(new THREE.MeshBasicMaterial({ visible: false }));
      const serveProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.75, 1.45, 1.15)), proxyMat);
      serveProxy.position.set(-0.45, 1.15, 0.65);
      serveProxy.userData.interactKey = `branch_serve:${spot.districtId}`;
      serveProxy.userData.districtId = spot.districtId;
      serveProxy.userData.noMerge = true;

      const staffProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.05, 1.45, 1.05)), proxyMat);
      staffProxy.position.set(0.95, 1.15, 0.65);
      staffProxy.userData.interactKey = `branch_staff:${spot.districtId}`;
      staffProxy.userData.districtId = spot.districtId;
      staffProxy.userData.noMerge = true;

      kiosk.add(serveProxy, staffProxy);
      this.branchInteractProxies.push(serveProxy, staffProxy);

      this.group.add(kiosk);
      this.kiosksByDistrict.set(spot.districtId, {
        group: kiosk,
        staffAvatars,
        bulbMat,
        serveProxy,
        staffProxy,
      });

      const kCos = Math.abs(Math.cos(spot.yaw));
      const kSin = Math.abs(Math.sin(spot.yaw));
      const khw = 2.2 * kCos + 1.55 * kSin;
      const khd = 2.2 * kSin + 1.55 * kCos;
      this.kioskCollidersByDistrict.set(spot.districtId, {
        minX: spot.x - khw,
        maxX: spot.x + khw,
        minZ: spot.z - khd,
        maxZ: spot.z + khd,
      });
    }
  }

  public syncBranchStaffCounts(counts: Partial<Record<DistrictId, number>>): void {
    this.branchStaffCounts = counts;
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
    this.streamer.update(playerX, playerZ, qualityTier);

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

    for (const [id, entry] of this.kiosksByDistrict.entries()) {
      const unlocked = unlockedDistricts.includes(id);
      const spot = DISTRICT_KIOSK_SPOTS.find((s) => s.districtId === id);
      const inRange = !spot || isInProximityRange(playerX, playerZ, spot.x, spot.z, 195);
      entry.group.visible = unlocked && inRange;
      entry.serveProxy.visible = unlocked && inRange;
      entry.staffProxy.visible = unlocked && inRange;
      if (!unlocked || !inRange) continue;

      entry.bulbMat.emissiveIntensity = isNight ? 1.85 : 0.65;
      const hiredCount = this.branchStaffCounts[id] ?? 0;
      for (let i = 0; i < entry.staffAvatars.length; i++) {
        const av = entry.staffAvatars[i];
        const active = i < hiredCount;
        av.root.visible = active;
        if (active) {
          animateArticulatedHuman(av, {
            isMoving: false,
            walkCycle: 0,
            tSec,
            workingAction: i === 0 ? 'brew' : 'serve',
            talking: false,
            seed: 400 + i * 17,
          });
        }
      }
    }
  }

  public getStreamingStats(): StreamChunkStats {
    return this.streamer.getStats();
  }

  public dispose(): void {
    this.disposed = true;
    this.streamer.clear();
    for (const v of this.venues) v.coimbatoreClerk?.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
