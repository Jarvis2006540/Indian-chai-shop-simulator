import * as THREE from 'three';
import {
  CitySpatialIndex,
  COIMBATORE_MAP_STATIC_COLLIDERS,
  type TerrainHeightGrid,
} from '../core/cityMapLayout';
import type { AabbCollider } from '../core/playerController';
import type { RealAssetLibrary } from './assetLoader';
import { normalizeGlbMaterialsAndBatch, simplifyGroupForPotato } from './meshBatcher';
import type { ProceduralTextureSet } from './textures';

export { CitySpatialIndex };

const MAP_REMOVED_ROOT_NAMES = new Set([
  'TownHallClockTower',
  'TeaWarehouse_HQ',
  'TeaCafe_Tier2',
  'ChaiTapri_Tier1',
  'CoimbatoreAutoRickshaw',
  'TeaDeliveryTruck',
]);

/**
 * Loads and mounts `public/models/environment/coimbatore-full-map.glb`,
 * clears overlapping central buildings and static lane vehicles so playable
 * Chai Empire and live AI traffic operate with zero overlap or collisions,
 * batches all static geometry into minimal draw calls, animates the train & lake,
 * and builds live 3D terrain elevation + building colliders directly from the GLB.
 */
export class CityMapLayer {
  public readonly group = new THREE.Group();
  public readonly spatialIndex = new CitySpatialIndex();
  public readonly colliders: AabbCollider[] = [...COIMBATORE_MAP_STATIC_COLLIDERS];
  public readonly streetLampPositions: { x: number; y: number; z: number }[] = [
    { x: -10.0, y: 2.6, z: 9.2 },
    { x: -2.0, y: 2.6, z: 9.2 },
    { x: 6.0, y: 2.6, z: 9.2 },
    { x: -14.0, y: 4.5, z: 12.0 },
    { x: 14.0, y: 4.5, z: 12.0 },
    { x: -14.0, y: 4.5, z: -15.0 },
    { x: 14.0, y: 4.5, z: -15.0 },
    { x: -14.0, y: 4.5, z: 24.0 },
    { x: 14.0, y: 4.5, z: 24.0 },
  ];

  private readonly assets: RealAssetLibrary;
  private readonly isLowPower: boolean;
  private readonly onLoaded?: (colliders: readonly AabbCollider[]) => void;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly waterMats: THREE.MeshStandardMaterial[] = [];
  private readonly emissiveWindowMats: THREE.MeshStandardMaterial[] = [];
  private trainGroup: THREE.Object3D | null = null;
  private trainBaseX = 0;
  private disposed = false;
  private unsubAsset: (() => void) | null = null;

  constructor(
    parent: THREE.Group,
    _textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    isLowPower = false,
    onLoaded?: (colliders: readonly AabbCollider[]) => void,
  ) {
    this.assets = assets;
    this.isLowPower = isLowPower;
    this.onLoaded = onLoaded;
    this.group.name = 'CoimbatoreFullMapLayer';
    parent.add(this.group);

    // Subtle earthen foundation plane beneath diorama edges so far vistas never reveal a sky gap
    const baseSkirt = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(420, 420)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x3b4938, roughness: 0.96, metalness: 0 })),
    );
    baseSkirt.rotation.x = -Math.PI / 2;
    baseSkirt.position.y = -5.52;
    baseSkirt.receiveShadow = false;
    this.group.add(baseSkirt);

    if (this.assets.isLoaded('coimbatore_full_map')) {
      this.mountMap();
    } else {
      this.unsubAsset = this.assets.onModelReady((key) => {
        if (key === 'coimbatore_full_map' && !this.disposed) {
          this.mountMap();
          this.unsubAsset?.();
          this.unsubAsset = null;
        }
      });
      this.assets.loadModel('coimbatore_full_map');
    }
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private mountMap(): void {
    const gltf = this.assets.getRawGltf('coimbatore_full_map');
    if (!gltf) return;

    const mapRoot = gltf.scene.clone(true);
    mapRoot.name = 'CoimbatoreFullMapGLB';
    mapRoot.updateMatrixWorld(true);

    const worldBox = new THREE.Box3();
    const tmpV0 = new THREE.Vector3();
    const tmpV1 = new THREE.Vector3();
    const tmpV2 = new THREE.Vector3();
    const toRemove: THREE.Object3D[] = [];

    // Identify & remove central overlapping cluster and static road vehicles
    const levelRoot = mapRoot.children[0] ?? mapRoot;
    for (const child of levelRoot.children) {
      const name = child.name || '';
      if (
        name === 'CoimbatoreAutoRickshaw' ||
        name === 'TeaDeliveryTruck'
      ) {
        toRemove.push(child);
        continue;
      }

      if (name === 'CoimbatorePassengerTrain') {
        this.trainGroup = child;
        this.trainBaseX = child.position.x;
        continue;
      }

      // Check central plot overlap (-11.6..10.6, -9.2..8.7) for building clusters while keeping terrain/roads/water
      if (
        name !== 'CoimbatoreTerrain' &&
        name !== 'RoadNetwork' &&
        name !== 'UkkadamLakeAndStream' &&
        name !== 'CoimbatoreJunctionRailway' &&
        name !== 'TeaPlantationsAndTrees'
      ) {
        worldBox.setFromObject(child);
        const overlapsCenterBlock =
          worldBox.max.x > -11.6 &&
          worldBox.min.x < 10.6 &&
          worldBox.max.z > -9.2 &&
          worldBox.min.z < 8.7;
        if (overlapsCenterBlock || MAP_REMOVED_ROOT_NAMES.has(name)) {
          toRemove.push(child);
          continue;
        }
      }
    }

    // Also prune any individual subtree named in MAP_REMOVED_ROOT_NAMES inside center groups
    mapRoot.traverse((obj) => {
      if (toRemove.includes(obj)) return;
      const n = obj.name || '';
      if (
        n === 'TownHallClockTower' ||
        n === 'TeaWarehouse_HQ' ||
        n === 'CoimbatoreAutoRickshaw' ||
        n === 'TeaDeliveryTruck'
      ) {
        toRemove.push(obj);
      } else if ((n === 'TeaCafe_Tier2' || n === 'ChaiTapri_Tier1') && obj.parent === levelRoot) {
        toRemove.push(obj);
      }
    });

    for (const rem of toRemove) {
      rem.parent?.remove(rem);
    }

    mapRoot.updateMatrixWorld(true);

    // 1. Sample exact TerrainSurface elevation into a fast 1m bilinear lookup grid
    const terrainNode = mapRoot.getObjectByName('TerrainSurface') as THREE.Mesh | undefined;
    if (terrainNode && terrainNode.isMesh) {
      const grid = this.buildTerrainHeightGrid(terrainNode, tmpV0, tmpV1, tmpV2);
      this.spatialIndex.setTerrainHeightGrid(grid);
    }

    // 2. Collect lake water materials, emissive windows, shadow settings, and accurate colliders
    const extractedColliders: AabbCollider[] = [];
    const seenColliderKeys = new Set<string>();
    const addCollider = (box: THREE.Box3, inset = 0.06) => {
      const minX = box.min.x + inset;
      const maxX = box.max.x - inset;
      const minZ = box.min.z + inset;
      const maxZ = box.max.z - inset;
      if (maxX <= minX || maxZ <= minZ) return;
      const key = `${minX.toFixed(1)},${maxX.toFixed(1)},${minZ.toFixed(1)},${maxZ.toFixed(1)}`;
      if (seenColliderKeys.has(key)) return;
      seenColliderKeys.add(key);
      extractedColliders.push({ minX, maxX, minZ, maxZ });
    };

    const pushSubtreeColliders = (rootObj: THREE.Object3D) => {
      // Do not generate colliders inside the playable central Chai Empire block
      const b = new THREE.Box3().setFromObject(rootObj);
      if (b.max.x > -10.8 && b.min.x < 10.8 && b.max.z > -9.2 && b.min.z < 8.7) {
        return;
      }
      rootObj.traverse((node) => {
        const m = node as THREE.Mesh;
        if (!m.isMesh) return;
        worldBox.setFromObject(m);
        const hMin = worldBox.min.y;
        const hMax = worldBox.max.y;
        const sx = worldBox.max.x - worldBox.min.x;
        const sz = worldBox.max.z - worldBox.min.z;
        // Skip flat ground pads, small trim (<0.18m), and overhead awnings/roofs (>2.05m off ground)
        if (hMax < 0.35 || hMin > 2.05) return;
        if (sx > 18 && sz > 18 && hMax < 0.8) return;
        addCollider(worldBox, sx > 2 && sz > 2 ? 0.12 : 0.04);
      });
    };

    for (const child of levelRoot.children) {
      const cname = child.name || '';
      if (
        cname === 'CoimbatoreTerrain' ||
        cname === 'UkkadamLakeAndStream' ||
        cname === 'CoimbatorePassengerTrain'
      ) {
        continue;
      }
      if (cname === 'RoadNetwork') {
        // Only register vertical posts/signal poles inside RoadNetwork (never flat asphalt/stripes!)
        child.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          worldBox.setFromObject(m);
          if (worldBox.max.y > 1.2 && worldBox.min.y < 1.0) {
            const sx = worldBox.max.x - worldBox.min.x;
            const sz = worldBox.max.z - worldBox.min.z;
            if (sx < 1.2 && sz < 1.2) addCollider(worldBox, 0.02);
          }
        });
        continue;
      }
      if (cname === 'TeaPlantationsAndTrees') {
        // Trunks blocking walkable terrain (skip high foliage crowns above 2.1m)
        child.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if ((m as THREE.InstancedMesh).isInstancedMesh) return;
          worldBox.setFromObject(m);
          if (worldBox.min.y < 1.5 && worldBox.max.y > 0.5) {
            const sx = worldBox.max.x - worldBox.min.x;
            const sz = worldBox.max.z - worldBox.min.z;
            if (sx < 2.2 && sz < 2.2) addCollider(worldBox, 0.18);
          }
        });
        continue;
      }
      pushSubtreeColliders(child);
    }

    // Add Ukkadam Lake southern embankment guard collider (keeping x: -16.6..-11.4 pier open)
    extractedColliders.push(
      { minX: -29.0, maxX: -16.7, minZ: 27.3, maxZ: 53.5 },
      { minX: -11.3, maxX: 49.0, minZ: 27.3, maxZ: 53.5 },
    );

    this.colliders.length = 0;
    this.colliders.push(...extractedColliders);
    this.spatialIndex.setDynamicColliders(extractedColliders);

    // 3. Configure GLB materials, lake animation & directional shadow casting before static batching
    const lakeNode = mapRoot.getObjectByName('UkkadamLakeAndStream');
    if (lakeNode) {
      lakeNode.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        worldBox.setFromObject(m);
        if (worldBox.max.x - worldBox.min.x > 10 && worldBox.min.y < -0.5) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && mat.isMeshStandardMaterial) {
            const lakeMat = mat.clone();
            lakeMat.roughness = 0.14;
            lakeMat.metalness = 0.25;
            m.material = lakeMat;
            m.userData.noMerge = true;
            this.disposableMats.push(lakeMat);
            this.waterMats.push(lakeMat);
          }
        }
        m.castShadow = false;
        m.receiveShadow = true;
      });
    }

    if (this.trainGroup) {
      this.trainGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = !this.isLowPower;
          m.receiveShadow = true;
        }
      });
      const trainBatch = normalizeGlbMaterialsAndBatch(this.trainGroup as THREE.Group, {
        batchStatic: true,
        maxTexturePixels: this.isLowPower ? 65536 : 0,
      });
      this.disposableGeos.push(...trainBatch.createdGeos);
      this.disposableMats.push(...trainBatch.createdMats);
      this.trainGroup.userData.noMerge = true;
    }

    mapRoot.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        const im = m as THREE.InstancedMesh;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
      worldBox.setFromObject(m);
      const sx = worldBox.max.x - worldBox.min.x;
      const sy = worldBox.max.y - worldBox.min.y;
      const sz = worldBox.max.z - worldBox.min.z;
      const isFlatGround = sy < 0.25 && (sx > 6 || sz > 6);
      let pathNames = m.name || '';
      let anc: THREE.Object3D | null = m.parent;
      while (anc && anc !== mapRoot) {
        if (anc.name) pathNames += ' ' + anc.name;
        anc = anc.parent;
      }
      const triCount = m.geometry.index
        ? m.geometry.index.count / 3
        : (m.geometry.getAttribute('position')?.count ?? 0) / 3;
      const isFoliageOrGround = /tree|foliage|palm|bush|hill|water|lake|stream|road|terrain/i.test(pathNames);
      const isLargeLandmark =
        !isFlatGround &&
        !isFoliageOrGround &&
        sy >= 3.2 &&
        sx <= 22 &&
        sz <= 22 &&
        triCount <= 900;
      m.receiveShadow = true;
      m.castShadow = !isFlatGround && (!this.isLowPower ? sy >= 0.45 : isLargeLandmark);

      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && mat.isMeshStandardMaterial && mat.emissiveIntensity > 0.15) {
        this.emissiveWindowMats.push(mat);
      }
    });

    // Batch static geometry into vertex-colored draw batches (~12-20 total across entire city)
    const batchRes = normalizeGlbMaterialsAndBatch(mapRoot, {
      batchStatic: true,
      chunkSize: 0,
      maxTexturePixels: this.isLowPower ? 65536 : 0,
    });
    this.disposableGeos.push(...batchRes.createdGeos);
    this.disposableMats.push(...batchRes.createdMats);
    this.group.add(mapRoot);

    if (this.isLowPower) {
      void simplifyGroupForPotato(mapRoot, {
        keepRatio: 0.35,
        minTris: 400,
        createdGeos: this.disposableGeos,
      });
    }

    this.onLoaded?.(this.colliders);
  }

  private buildTerrainHeightGrid(
    mesh: THREE.Mesh,
    v0: THREE.Vector3,
    v1: THREE.Vector3,
    v2: THREE.Vector3,
  ): TerrainHeightGrid {
    const minX = -56;
    const minZ = -56;
    const step = 1;
    const cols = 113;
    const rows = 113;
    const data = new Float32Array(cols * rows);
    const hit = new Uint8Array(cols * rows);

    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const idx = mesh.geometry.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;

    const readVert = (vi: number, out: THREE.Vector3) => {
      out.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi)).applyMatrix4(mesh.matrixWorld);
    };

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      readVert(i0, v0);
      readVert(i1, v1);
      readVert(i2, v2);

      const tMinX = Math.max(0, Math.floor((Math.min(v0.x, v1.x, v2.x) - minX) / step));
      const tMaxX = Math.min(cols - 1, Math.ceil((Math.max(v0.x, v1.x, v2.x) - minX) / step));
      const tMinZ = Math.max(0, Math.floor((Math.min(v0.z, v1.z, v2.z) - minZ) / step));
      const tMaxZ = Math.min(rows - 1, Math.ceil((Math.max(v0.z, v1.z, v2.z) - minZ) / step));

      const denom = (v1.z - v2.z) * (v0.x - v2.x) + (v2.x - v1.x) * (v0.z - v2.z);
      if (Math.abs(denom) < 1e-6) continue;

      for (let gz = tMinZ; gz <= tMaxZ; gz++) {
        const pz = minZ + gz * step;
        for (let gx = tMinX; gx <= tMaxX; gx++) {
          const px = minX + gx * step;
          const w0 = ((v1.z - v2.z) * (px - v2.x) + (v2.x - v1.x) * (pz - v2.z)) / denom;
          const w1 = ((v2.z - v0.z) * (px - v2.x) + (v0.x - v2.x) * (pz - v2.z)) / denom;
          const w2 = 1 - w0 - w1;
          if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) {
            const y = w0 * v0.y + w1 * v1.y + w2 * v2.y;
            const cell = gz * cols + gx;
            if (!hit[cell] || y > data[cell]) {
              data[cell] = y;
              hit[cell] = 1;
            }
          }
        }
      }
    }
    return { minX, minZ, step, cols, rows, data };
  }

  public update(tSec: number, sunElevation: number, skyColorHex: number): void {
    // Animate Coimbatore Passenger Train smoothly back-and-forth along railway track
    if (this.trainGroup) {
      const sweep = Math.sin(tSec * 0.14) * 32;
      this.trainGroup.position.x = this.trainBaseX + sweep;
    }

    // Dynamic daytime -> dusk -> moonlit reflection shimmer on Ukkadam Lake
    if (this.waterMats.length > 0) {
      const isNight = sunElevation < 0.22;
      const tmpSky = new THREE.Color(skyColorHex);
      const baseWater = isNight ? new THREE.Color(0x0f2738) : new THREE.Color(0x1e6e7c);
      baseWater.lerp(tmpSky, isNight ? 0.28 : 0.18);
      for (const wm of this.waterMats) {
        wm.color.copy(baseWater);
        wm.roughness = 0.14 + Math.sin(tSec * 1.4) * 0.03;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubAsset?.();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
