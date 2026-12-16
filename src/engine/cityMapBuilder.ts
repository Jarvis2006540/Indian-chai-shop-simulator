import * as THREE from 'three';
import type { RealAssetLibrary } from './assetLoader';
import type { ProceduralTextureSet } from './textures';

export const CITY_MAP_SCALE = 0.01;
export const CITY_MAP_OFFSET = new THREE.Vector3(-100, -0.22, 145);

const GRID_MIN_X = -275;
const GRID_MAX_X = 395;
const GRID_MIN_Z = -415;
const GRID_MAX_Z = 155;
const CELL_SIZE = 2.0;

/**
 * Spatial collision & ground height index baked directly from city_map.glb world triangles.
 * Provides O(1) wall/building/water blocking and road/bridge/sidewalk elevation queries.
 */
export class CitySpatialIndex {
  private readonly cols: number;
  private readonly rows: number;
  private readonly groundY: Float32Array;
  private readonly hasSurface: Uint8Array;
  private readonly blocked: Uint8Array;
  private readonly water: Uint8Array;
  public ready = false;

  constructor() {
    this.cols = Math.ceil((GRID_MAX_X - GRID_MIN_X) / CELL_SIZE);
    this.rows = Math.ceil((GRID_MAX_Z - GRID_MIN_Z) / CELL_SIZE);
    const total = this.cols * this.rows;
    this.groundY = new Float32Array(total).fill(-0.02);
    this.hasSurface = new Uint8Array(total);
    this.blocked = new Uint8Array(total);
    this.water = new Uint8Array(total);
  }

  public bakeFromSceneRoot(cityRoot: THREE.Object3D): void {
    cityRoot.updateMatrixWorld(true);
    this.groundY.fill(-0.02);
    this.hasSurface.fill(0);
    this.blocked.fill(0);
    this.water.fill(0);

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();

    cityRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;

      const matName = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m.name).join(',')
        : mesh.material?.name ?? '';

      if (
        matName.includes('edge_color') ||
        matName === 'leaves' ||
        matName.includes('Vegetation_Bark')
      ) {
        return;
      }

      const pos = mesh.geometry.attributes.position;
      if (!pos) return;
      const idxAttr = mesh.geometry.index;
      const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);
      const wm = mesh.matrixWorld;
      const isWaterMat = matName === 'Water_Deep';
      const isWalkableMat =
        matName === 'Asphalt_Old' ||
        matName === 'Asphalt_Old1' ||
        matName === 'Stone_Tile_Squares' ||
        matName === 'Groundcover_Sand_12' ||
        matName === 'Vegetation_Grass1' ||
        matName === 'Pavers-brick';

      for (let t = 0; t < triCount; t++) {
        const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(pos, i0).applyMatrix4(wm);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(wm);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(wm);

        const minX = Math.min(vA.x, vB.x, vC.x);
        const maxX = Math.max(vA.x, vB.x, vC.x);
        const minZ = Math.min(vA.z, vB.z, vC.z);
        const maxZ = Math.max(vA.z, vB.z, vC.z);
        const minY = Math.min(vA.y, vB.y, vC.y);
        const maxY = Math.max(vA.y, vB.y, vC.y);

        if (maxX < GRID_MIN_X || minX > GRID_MAX_X || maxZ < GRID_MIN_Z || minZ > GRID_MAX_Z) continue;
        // Skip oversized horizon grass/water background quads that cover >250m so local water/roads resolve accurately
        if ((isWaterMat || matName === 'Vegetation_Grass1') && (maxX - minX > 250 || maxZ - minZ > 250)) {
          continue;
        }

        const c0 = Math.max(0, Math.floor((minX - GRID_MIN_X) / CELL_SIZE));
        const c1 = Math.min(this.cols - 1, Math.floor((maxX - GRID_MIN_X) / CELL_SIZE));
        const r0 = Math.max(0, Math.floor((minZ - GRID_MIN_Z) / CELL_SIZE));
        const r1 = Math.min(this.rows - 1, Math.floor((maxZ - GRID_MIN_Z) / CELL_SIZE));

        for (let r = r0; r <= r1; r++) {
          const wz = GRID_MIN_Z + (r + 0.5) * CELL_SIZE;
          for (let c = c0; c <= c1; c++) {
            const wx = GRID_MIN_X + (c + 0.5) * CELL_SIZE;

            // Keep core Chai Shop block & Kovai Canal Bridge clear of city_map colliders
            if (
              (wx >= -34 && wx <= 34 && wz >= -11 && wz <= 26) ||
              (wx >= 40 && wx <= 128 && wz >= 5.2 && wz <= 14.8)
            ) {
              continue;
            }

            const cellIdx = r * this.cols + c;
            if (isWaterMat) {
              this.water[cellIdx] = 1;
              continue;
            }

            // Building/wall obstacle check (spans human/vehicle vertical band 0.38m..3.6m above ground)
            if (!isWalkableMat && maxY > 0.42 && minY < 3.4) {
              this.blocked[cellIdx] = 1;
            } else if (isWalkableMat && maxY <= 3.6 && minY >= -0.45) {
              if (!this.hasSurface[cellIdx] || maxY > this.groundY[cellIdx]) {
                this.groundY[cellIdx] = maxY;
                this.hasSurface[cellIdx] = 1;
              }
            }
          }
        }
      }
    });

    this.ready = true;
  }

  public isBlockedCircle(x: number, z: number, radius: number): boolean {
    if (!this.ready) return false;
    // Core neighborhood & canal bridge are handled by exact AABB colliders
    if (
      (x >= -34 && x <= 34 && z >= -11 && z <= 26) ||
      (x >= 40 && x <= 128 && z >= 5.8 && z <= 14.2)
    ) {
      return false;
    }

    const c0 = Math.max(0, Math.floor((x - radius - GRID_MIN_X) / CELL_SIZE));
    const c1 = Math.min(this.cols - 1, Math.floor((x + radius - GRID_MIN_X) / CELL_SIZE));
    const r0 = Math.max(0, Math.floor((z - radius - GRID_MIN_Z) / CELL_SIZE));
    const r1 = Math.min(this.rows - 1, Math.floor((z + radius - GRID_MIN_Z) / CELL_SIZE));

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const idx = r * this.cols + c;
        if (this.blocked[idx]) return true;
        // Block deep water cells that do NOT have a road/sidewalk/bridge surface over them
        if (this.water[idx] && !this.hasSurface[idx]) return true;
      }
    }
    return false;
  }

  public sampleGroundY(x: number, z: number): number | null {
    if (!this.ready) return null;
    const c = Math.floor((x - GRID_MIN_X) / CELL_SIZE);
    const r = Math.floor((z - GRID_MIN_Z) / CELL_SIZE);
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return null;
    const idx = r * this.cols + c;
    if (this.hasSurface[idx]) return this.groundY[idx];
    return null;
  }
}

export class CityMapLayer {
  public readonly group = new THREE.Group();
  public readonly spatialIndex = new CitySpatialIndex();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets: RealAssetLibrary,
    onLoaded?: () => void,
  ) {
    this.group.name = 'OpenWorldCityMap';
    parent.add(this.group);

    // Build Kovai Canal Bridge & Connecting Highway across the river canal (x: 42..126, z: 6.2..13.8)
    // so driving east from Chai Shop connects directly onto the downtown skyscraper avenue!
    this.buildCanalBridge(textures);

    // Mount real open-world city_map.glb at exact 1:1 metric scale (0.01) & aligned road offset
    const mountCity = () => {
      const city = assets.instantiateStaticModel('city_map', {
        centerXZ: false,
        castShadow: false,
        receiveShadow: true,
      });
      if (!city) return;

      // Wait — instantiateStaticModel normalizes min.y to 0; for city_map.glb we want exact world scale & offset!
      // Dispose wrapper and instead mount raw cloned scene directly with exact 0.01 scale and (-100, -0.22, 145) offset.
    };
    void mountCity;

    const handleCityReady = () => {
      const raw = assets.getRawGltf('city_map');
      if (!raw) return;
      const cityScene = raw.scene.clone(true);
      cityScene.scale.setScalar(CITY_MAP_SCALE);
      cityScene.position.copy(CITY_MAP_OFFSET);
      cityScene.updateMatrixWorld(true);

      const tmpBox = new THREE.Box3();
      cityScene.traverse((obj) => {
        // Hide SketchUp wireframe line overlays that flicker/shimmer at distance
        if ((obj as THREE.Line).isLine || (obj as THREE.LineSegments).isLineSegments) {
          obj.visible = false;
          return;
        }
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;

        const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        let isWater = false;
        let isGround = false;
        let isEdge = false;
        for (const m of matList) {
          if (!m) continue;
          const name = m.name || '';
          if (name.startsWith('edge_color')) isEdge = true;
          if (name === 'Water_Deep') isWater = true;
          if (
            name === 'Asphalt_Old' ||
            name === 'Stone_Tile_Squares' ||
            name === 'Vegetation_Grass1' ||
            name === 'Groundcover_Sand_12' ||
            name === 'Groundcover_Cedar2'
          ) {
            isGround = true;
          }
          const std = m as THREE.MeshPhysicalMaterial;
          if (std.isMeshStandardMaterial) {
            if ('clearcoat' in std) std.clearcoat = 0;
            if ('specularIntensity' in std) std.specularIntensity = isWater ? 0.25 : 0.06;
            if (isWater) {
              std.color.setHex(0x1b5c72);
              std.roughness = 0.26;
              std.metalness = 0.12;
            } else {
              std.roughness = Math.max(0.76, std.roughness ?? 0.85);
              std.metalness = Math.min(0.15, std.metalness ?? 0.02);
            }
          }
        }
        if (isEdge) {
          mesh.visible = false;
          return;
        }

        mesh.frustumCulled = true;
        mesh.receiveShadow = true;
        tmpBox.setFromObject(mesh);
        // Only tall structures cast directional shadows; skip ground & foliage for crisp performance
        mesh.castShadow = !isWater && !isGround && tmpBox.max.y > 2.2;
      });

      this.group.add(cityScene);
      this.spatialIndex.bakeFromSceneRoot(cityScene);
      onLoaded?.();
    };

    if (assets.isLoaded('city_map')) {
      handleCityReady();
    } else {
      const unsub = assets.onModelReady((key) => {
        if (key === 'city_map') {
          handleCityReady();
          unsub();
        }
      });
      assets.loadModel('city_map');
    }
  }

  private buildCanalBridge(textures: ProceduralTextureSet): void {
    const bridgeGroup = new THREE.Group();
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltColor,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x8f8578,
      map: textures.paverColor,
      roughness: 0.85,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x2b3438,
      roughness: 0.45,
      metalness: 0.65,
    });
    this.disposableMats.push(roadMat, stoneMat, railMat);

    // Main spanning asphalt bridge deck (x = 42..126, width 84m, z = 6.2..13.8)
    const deckGeo = new THREE.BoxGeometry(84, 0.24, 7.6);
    const deck = new THREE.Mesh(deckGeo, roadMat);
    deck.position.set(84, -0.04, 10.0);
    deck.receiveShadow = true;
    bridgeGroup.add(deck);
    this.disposableGeos.push(deckGeo);

    // Sidewalks & low bridge parapets along north/south edges (z = 6.1 and z = 13.9)
    const curbGeo = new THREE.BoxGeometry(84, 0.36, 0.55);
    const railGeo = new THREE.BoxGeometry(84, 0.1, 0.14);
    this.disposableGeos.push(curbGeo, railGeo);
    for (const bz of [6.05, 13.95]) {
      const curb = new THREE.Mesh(curbGeo, stoneMat);
      curb.position.set(84, 0.1, bz);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(84, 0.82, bz);
      bridgeGroup.add(curb, rail);
    }

    // Bridge pillars dropping cleanly into canal water
    const pillarGeo = new THREE.BoxGeometry(1.4, 3.2, 7.2);
    this.disposableGeos.push(pillarGeo);
    for (const px of [54, 72, 90, 108]) {
      const pil = new THREE.Mesh(pillarGeo, stoneMat);
      pil.position.set(px, -1.65, 10.0);
      bridgeGroup.add(pil);
    }

    // Dashed centerline across bridge + approach avenue
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xebd085, roughness: 0.78 });
    const dashGeo = new THREE.BoxGeometry(1.6, 0.015, 0.14);
    this.disposableMats.push(dashMat);
    this.disposableGeos.push(dashGeo);
    for (let x = 28; x <= 134; x += 3.6) {
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.position.set(x, 0.082, 10.0);
      bridgeGroup.add(d);
    }

    // Paved Waterfront Esplanade & Stone Retaining Wall flanking east of Nilgiri Dairy (x: 15..42)
    const esplanadeGeo = new THREE.BoxGeometry(28, 0.24, 15.5);
    const esplanade = new THREE.Mesh(esplanadeGeo, stoneMat);
    esplanade.position.set(29, -0.14, -1.2);
    esplanade.receiveShadow = true;
    const seawallGeo = new THREE.BoxGeometry(0.65, 1.4, 21.5);
    const seawall = new THREE.Mesh(seawallGeo, stoneMat);
    seawall.position.set(42.6, -0.5, 1.2);
    bridgeGroup.add(esplanade, seawall);
    this.disposableGeos.push(esplanadeGeo, seawallGeo);

    this.group.add(bridgeGroup);
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
