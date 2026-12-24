import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import {
  bakeSmallInstancedMeshes,
  normalizeGlbMaterialsAndBatch,
  simplifyGroupForPotato,
} from './meshBatcher';

export type PropModelKey =
  | 'tea_boiler'
  | 'lpg_cylinder'
  | 'fridge'
  | 'rupees'
  | 'sugar_bowl'
  | 'wafers'
  | 'biscuit_jar'
  | 'black_pepper'
  | 'bread_loaf'
  | 'cardamom_pods'
  | 'cinnamon_sticks'
  | 'cloves_pile'
  | 'ginger_root'
  | 'masala_bowl'
  | 'metal_rack'
  | 'milk_bottle'
  | 'parle_g_pack'
  | 'rusk_jar'
  | 'sugar_jar'
  | 'sugar_packet'
  | 'tea_jar'
  | 'tea_packet'
  | 'wooden_shelf';

export type EnvironmentModelKey =
  | 'coimbatore_full_map'
  | 'coimbatore_clock_tower'
  | 'coimbatore_tea_warehouse'
  | 'coimbatore_temple_gopuram'
  | 'chai_adda_shop'
  | 'govt_college'
  | 'private_uni'
  | 'techpark'
  | 'police_station'
  | 'kaveri_theatre'
  | 'indianoil_pump'
  | 'kvb_bank'
  | 'maruti_showroom';

export type VehicleModelKey =
  | 'ashok_leyland_lorry'
  | 'auto_rickshaw'
  | 'bolero_pikup'
  | 'cargo_auto'
  | 'omni_van'
  | 'tata_ace'
  | 'town_bus'
  | 'tvs_xl100'
  | 'ice_cream_cart'
  | 'ambulance'
  | 'police_jeep'
  | 'dzire'
  | 'swift'
  | 'wagonr'
  | 'tata_nexon'
  | 'mahindra_bolero'
  | 'mahindra_thar'
  | 'scorpio_classic'
  | 'innova_crysta';

export type CharacterModelKey =
  | 'man_kurta'
  | 'man_kurta_2'
  | 'man_dhoti'
  | 'man_sunglasses'
  | 'man_casual'
  | 'man_shaven'
  | 'office_woman'
  | 'woman_saree'
  | 'teenager'
  | 'woman_hoodie';

export type ModelKey = PropModelKey | EnvironmentModelKey | VehicleModelKey | CharacterModelKey;

const VEHICLE_KEY_SET = new Set<string>([
  'ashok_leyland_lorry',
  'auto_rickshaw',
  'bolero_pikup',
  'cargo_auto',
  'omni_van',
  'tata_ace',
  'town_bus',
  'tvs_xl100',
  'ice_cream_cart',
  'ambulance',
  'police_jeep',
  'dzire',
  'swift',
  'wagonr',
  'tata_nexon',
  'mahindra_bolero',
  'mahindra_thar',
  'scorpio_classic',
  'innova_crysta',
]);

const CHARACTER_KEY_SET = new Set<string>([
  'man_kurta',
  'man_kurta_2',
  'man_dhoti',
  'man_sunglasses',
  'man_casual',
  'man_shaven',
  'office_woman',
  'woman_saree',
  'teenager',
  'woman_hoodie',
]);

const WALKABLE_BUILDING_FRONT_WALL_Z: Partial<Record<ModelKey, number>> = {
  govt_college: 14.0,
  private_uni: 17.0,
  techpark: 15.0,
  police_station: 14.0,
  kaveri_theatre: 15.5,
  indianoil_pump: 14.0,
  kvb_bank: 12.5,
  maruti_showroom: 15.0,
};

export const CUSTOMER_CHARACTER_MODELS: readonly CharacterModelKey[] = [
  'woman_saree',
  'man_kurta',
  'office_woman',
  'man_sunglasses',
  'teenager',
  'woman_hoodie',
  'man_dhoti',
  'man_casual',
  'man_kurta_2',
  'man_shaven',
];

export const EMPLOYEE_CHARACTER_MODELS: Record<string, CharacterModelKey> = {
  TeaMaster: 'man_kurta',
  Server: 'man_casual',
  Cashier: 'office_woman',
  Cleaner: 'man_dhoti',
  StoreManager: 'man_sunglasses',
  IngredientBuyer: 'teenager',
  DeliveryRider: 'man_shaven',
};

const MODEL_PATHS: Record<ModelKey, string> = {
  coimbatore_full_map: '/models/environment/coimbatore-full-map.glb',
  coimbatore_clock_tower: '/models/environment/coimbatore-clock-tower.glb',
  coimbatore_tea_warehouse: '/models/environment/coimbatore-tea-warehouse.glb',
  coimbatore_temple_gopuram: '/models/environment/coimbatore-temple-gopuram.glb',
  chai_adda_shop: '/models/coimbatore/buildings/chai-adda-shop.glb',
  govt_college: '/models/coimbatore/buildings/govt_college_building_1m.glb',
  private_uni: '/models/coimbatore/buildings/private_uni_building_1m.glb',
  techpark: '/models/coimbatore/buildings/techpark_building_1m.glb',
  police_station: '/models/coimbatore/buildings/police_building_1m.glb',
  kaveri_theatre: '/models/coimbatore/buildings/kaveri_theatre_building_1m.glb',
  indianoil_pump: '/models/coimbatore/buildings/indianoil_pump_building_1m.glb',
  kvb_bank: '/models/coimbatore/buildings/kvb_bank_building_1m.glb',
  maruti_showroom: '/models/coimbatore/buildings/maruti_showroom_building_1m.glb',
  tea_boiler: '/models/props/tea_boiler.glb',
  lpg_cylinder: '/models/props/lpg_cylinder.glb',
  fridge: '/models/props/fridge.glb',
  rupees: '/models/props/rupees.glb',
  sugar_bowl: '/models/props/sugar_bowl.glb',
  wafers: '/models/props/wafers.glb',
  biscuit_jar: '/models/props/biscuit_jar.glb',
  black_pepper: '/models/props/black_pepper.glb',
  bread_loaf: '/models/props/bread_loaf.glb',
  cardamom_pods: '/models/props/cardamom_pods.glb',
  cinnamon_sticks: '/models/props/cinnamon_sticks.glb',
  cloves_pile: '/models/props/cloves_pile.glb',
  ginger_root: '/models/props/ginger_root.glb',
  masala_bowl: '/models/props/masala_bowl.glb',
  metal_rack: '/models/props/metal_rack.glb',
  milk_bottle: '/models/props/milk_bottle.glb',
  parle_g_pack: '/models/props/parle_g_pack.glb',
  rusk_jar: '/models/props/rusk_jar.glb',
  sugar_jar: '/models/props/sugar_jar.glb',
  sugar_packet: '/models/props/sugar_packet.glb',
  tea_jar: '/models/props/tea_jar.glb',
  tea_packet: '/models/props/tea_packet.glb',
  wooden_shelf: '/models/props/wooden_shelf.glb',
  ashok_leyland_lorry: '/models/vehicles/ashok-leyland-lorry-tn38.glb',
  auto_rickshaw: '/models/vehicles/auto-rickshaw-tn38.glb',
  bolero_pikup: '/models/vehicles/bolero-pikup-tn38.glb',
  cargo_auto: '/models/vehicles/cargo-auto-tn38.glb',
  omni_van: '/models/vehicles/omni-van-tn38.glb',
  tata_ace: '/models/vehicles/tata-ace-tn38.glb',
  town_bus: '/models/vehicles/town-bus-tn38.glb',
  tvs_xl100: '/models/vehicles/tvs-xl100-tn38.glb',
  ice_cream_cart: '/models/vehicles/ice-cream-cart/cara_ic1_01.FBX',
  ambulance: '/models/vehicles/ambulance-tn38.glb',
  police_jeep: '/models/vehicles/police-jeep-tn38.glb',
  dzire: '/models/vehicles/dzire-tn38.glb',
  swift: '/models/vehicles/swift-tn38.glb',
  wagonr: '/models/vehicles/wagonr-tn38.glb',
  tata_nexon: '/models/vehicles/tata-nexon-tn38.glb',
  mahindra_bolero: '/models/vehicles/mahindra-bolero-tn38.glb',
  mahindra_thar: '/models/vehicles/mahindra-thar-tn38.glb',
  scorpio_classic: '/models/vehicles/scorpio-classic-tn38.glb',
  innova_crysta: '/models/vehicles/innova-crysta-tn38.glb',
  man_kurta: '/models/characters/man_kurta.glb',
  man_kurta_2: '/models/characters/man_kurta_2.glb',
  man_dhoti: '/models/characters/man_dhoti.glb',
  man_sunglasses: '/models/characters/man_sunglasses.glb',
  man_casual: '/models/characters/man_casual.glb',
  man_shaven: '/models/characters/man_shaven.glb',
  office_woman: '/models/characters/office_woman.glb',
  woman_saree: '/models/characters/woman_saree.glb',
  teenager: '/models/characters/teenager.glb',
  woman_hoodie: '/models/characters/woman_hoodie.glb',
};

const CHARACTER_MODEL_YAW_OFFSET: Partial<Record<CharacterModelKey, number>> = {
  man_dhoti: Math.PI / 2,
};

/**
 * Raw GLB forward-axis alignment offset so every instantiated vehicle faces local +Z.
 * All 8 structured TN-38 vehicle GLBs are authored facing +Z in real-world meters.
 */
export const VEHICLE_MODEL_FORWARD_YAW: Record<VehicleModelKey, number> = {
  ashok_leyland_lorry: 0,
  auto_rickshaw: 0,
  bolero_pikup: 0,
  cargo_auto: 0,
  omni_van: 0,
  tata_ace: 0,
  town_bus: 0,
  tvs_xl100: 0,
  ice_cream_cart: 0,
  ambulance: 0,
  police_jeep: 0,
  dzire: 0,
  swift: 0,
  wagonr: 0,
  tata_nexon: 0,
  mahindra_bolero: 0,
  mahindra_thar: 0,
  scorpio_classic: 0,
  innova_crysta: 0,
};

export type SeatedVehicleKind = VehicleModelKey;

export interface VehicleWheelBinding {
  id: string;
  radius: number;
  steerable: boolean;
  pivot: THREE.Object3D | null;
  spin: THREE.Object3D | null;
}

export interface InstantiatedVehicleRig {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  doorClip: THREE.AnimationClip | null;
  doorAction: THREE.AnimationAction | null;
  wheelBindings: VehicleWheelBinding[];
  maxSteerRad: number;
  setDoorsOpen: (open: boolean) => void;
  update: (dt: number, speedMetersPerSec: number, steerRad: number) => void;
}

export interface PropFitOptions {
  targetHeight?: number;
  targetMaxDim?: number;
  rotationY?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  centerXZ?: boolean;
  cloneMaterialsForHighlight?: boolean;
}

export interface CharacterBonesMap {
  hips: THREE.Bone | null;
  spine: THREE.Bone | null;
  head: THREE.Bone | null;
  leftArm: THREE.Bone | null;
  leftForeArm: THREE.Bone | null;
  leftHand: THREE.Bone | null;
  rightArm: THREE.Bone | null;
  rightForeArm: THREE.Bone | null;
  rightHand: THREE.Bone | null;
  leftUpLeg: THREE.Bone | null;
  leftLeg: THREE.Bone | null;
  leftFoot: THREE.Bone | null;
  rightUpLeg: THREE.Bone | null;
  rightLeg: THREE.Bone | null;
  rightFoot: THREE.Bone | null;
}

export interface RealCharacterInstance {
  key: CharacterModelKey;
  root: THREE.Group;
  model: THREE.Group;
  bones: CharacterBonesMap;
  restQuats: Map<THREE.Bone, THREE.Quaternion>;
  restLocalDirs: Map<THREE.Bone, THREE.Vector3>;
  restModelPosY: number;
  materials: THREE.MeshStandardMaterial[];
  rightHandCupMount: THREE.Group;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _wpA = new THREE.Vector3();
const _wpB = new THREE.Vector3();
const _dirNow = new THREE.Vector3();
const _curWorldDir = new THREE.Vector3();
const _desWorldDir = new THREE.Vector3();
const _pWorld = new THREE.Quaternion();
const _pWorldInv = new THREE.Quaternion();
const _boneRestRoot = new THREE.Quaternion();
const _unitDelta = new THREE.Quaternion();
const _localDelta = new THREE.Quaternion();
const _hEuler = new THREE.Euler();
const _hQuat = new THREE.Quaternion();
const _chainNodes: THREE.Object3D[] = [];

function findBone(root: THREE.Object3D, candidates: string[]): THREE.Bone | null {
  for (const name of candidates) {
    let found: THREE.Bone | null = null;
    root.traverse((obj) => {
      if (!found && (obj as THREE.Bone).isBone) {
        const bName = obj.name.replace(/^mixamorig:?/i, '');
        if (bName === name || obj.name === name) {
          found = obj as THREE.Bone;
        }
      }
    });
    if (found) return found;
  }
  return null;
}

export class RealAssetLibrary {
  private readonly loader: GLTFLoader;
  private readonly fbxLoader: FBXLoader;
  private readonly texLoader: THREE.TextureLoader;
  private readonly gltfCache = new Map<ModelKey, Promise<GLTF | null>>();
  private readonly readyModels = new Map<ModelKey, GLTF>();
  private readonly textureCache = new Map<string, THREE.Texture>();
  private readonly listeners = new Set<(key: ModelKey) => void>();
  private readonly progressListeners = new Set<(loaded: number, total: number, done: boolean) => void>();
  private readonly normalizedGeos: THREE.BufferGeometry[] = [];
  private readonly normalizedMats: THREE.Material[] = [];
  private lowPowerMode = false;
  private preloadLoaded = 0;
  private preloadTotal = 0;
  private preloadDone = false;

  constructor() {
    const manager = new THREE.LoadingManager();
    this.loader = new GLTFLoader(manager);
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.fbxLoader = new FBXLoader(manager);
    this.texLoader = new THREE.TextureLoader(manager);
  }

  public onModelReady(cb: (key: ModelKey) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onPreloadProgress(cb: (loaded: number, total: number, done: boolean) => void): () => void {
    this.progressListeners.add(cb);
    if (this.preloadTotal > 0 || this.preloadDone) {
      cb(this.preloadLoaded, this.preloadTotal, this.preloadDone);
    }
    return () => this.progressListeners.delete(cb);
  }

  public isLoaded(key: ModelKey): boolean {
    return this.readyModels.has(key);
  }

  public getRawGltf(key: ModelKey): GLTF | null {
    return this.readyModels.get(key) ?? null;
  }

  public loadModel(key: ModelKey): Promise<GLTF | null> {
    const existing = this.gltfCache.get(key);
    if (existing) return existing;

    const url = MODEL_PATHS[key];
    const rawPromise: Promise<GLTF> = url.toLowerCase().endsWith('.fbx')
      ? this.fbxLoader.loadAsync(url).then((fbxScene) => {
          if (key === 'ice_cream_cart') {
            const base = '/models/vehicles/ice-cream-cart';
            const iceCreamMat = new THREE.MeshStandardMaterial({
              map: this.loadTexture(`${base}/T_DefaultMaterial_BaseColor.jpg`, true),
              normalMap: this.loadTexture(`${base}/T_DefaultMaterial_Normal.jpg`, false),
              roughnessMap: this.loadTexture(`${base}/T_DefaultMaterial_Roughness.jpg`, false),
              metalnessMap: this.loadTexture(`${base}/T_DefaultMaterial_metallic.jpg`, false),
              aoMap: this.loadTexture(`${base}/T_DefaultMaterial_AmbientOcclusion.jpg`, false),
              roughness: 0.92,
              metalness: 0.65,
              color: 0xffffff,
            });
            fbxScene.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.material = iceCreamMat;
              }
            });
          }
          return { scene: fbxScene, animations: [] } as unknown as GLTF;
        })
      : this.loader.loadAsync(url);

    const p = rawPromise
      .then(async (gltf) => {
        const embeddedLights: THREE.Object3D[] = [];
        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Light).isLight) {
            embeddedLights.push(obj);
          }
        });
        for (const l of embeddedLights) {
          l.parent?.remove(l);
        }
        if (!CHARACTER_KEY_SET.has(key)) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.InstancedMesh).isInstancedMesh) {
              const im = obj as THREE.InstancedMesh;
              im.computeBoundingBox();
              im.computeBoundingSphere();
            }
          });
          const walkableFrontWallZ = WALKABLE_BUILDING_FRONT_WALL_Z[key];
          if (walkableFrontWallZ !== undefined) {
            // Strip embedded external Approach_Road + dashed lines + outer sidewalk curb outside compound wall
            // and keep Site_Compound_Exterior + front Door_Pivots unmerged so each city lot can trim compound & animate doors.
            gltf.scene.updateMatrixWorld(true);
            const compoundPerimeter = gltf.scene.getObjectByName('Compound_Perimeter');
            if (compoundPerimeter) {
              const toRemove: THREE.Object3D[] = [];
              const tmpBox = new THREE.Box3();
              for (const child of compoundPerimeter.children) {
                if (key === 'kaveri_theatre') {
                  if (
                    child.name === 'Approach_Road' ||
                    /Gate_Pivot/i.test(child.name)
                  ) {
                    toRemove.push(child);
                    continue;
                  }
                  if (child.name === 'Courtyard_Paving') continue;
                  tmpBox.setFromObject(child);
                  if (
                    !tmpBox.isEmpty() &&
                    (tmpBox.max.z > 15.4 || tmpBox.min.z < -15.6 || Math.abs(tmpBox.max.x) > 18.2)
                  ) {
                    toRemove.push(child);
                  }
                  continue;
                }
                if (child.name === 'Approach_Road') {
                  toRemove.push(child);
                  continue;
                }
                if (/Gate_Pivot|Security_Guard_Booth|Courtyard_Paving/i.test(child.name)) continue;
                tmpBox.setFromObject(child);
                if (
                  !tmpBox.isEmpty() &&
                  ((tmpBox.min.z > walkableFrontWallZ + 0.35) ||
                    (tmpBox.min.z >= walkableFrontWallZ - 0.05 && tmpBox.max.y <= 0.02))
                ) {
                  toRemove.push(child);
                }
              }
              for (const r of toRemove) {
                r.parent?.remove(r);
              }
            }
            const siteForecourt = gltf.scene.getObjectByName('Site_Forecourt_Islands_Road');
            if (siteForecourt && key === 'indianoil_pump') {
              const toRemove: THREE.Object3D[] = [];
              const tmpBox = new THREE.Box3();
              const tmpSize = new THREE.Vector3();
              for (const child of siteForecourt.children) {
                if (child.name === 'Approach_Road') {
                  toRemove.push(child);
                  continue;
                }
                tmpBox.setFromObject(child);
                if (tmpBox.isEmpty()) continue;
                tmpBox.getSize(tmpSize);
                // Strip outer highway approach strips protruding beyond forecourt [-17.5..17.5, -14..14]
                if (
                  tmpBox.min.z > 13.8 ||
                  tmpBox.max.x > 17.8 ||
                  tmpBox.min.x < -17.8
                ) {
                  toRemove.push(child);
                } else if (tmpSize.y < 0.08 && tmpBox.min.y < 0.02 && tmpSize.x > 10) {
                  child.position.y += 0.014;
                }
              }
              for (const r of toRemove) {
                r.parent?.remove(r);
              }
            }
            const siteCompound = gltf.scene.getObjectByName('Site_Compound_Exterior');
            if (siteCompound) {
              siteCompound.userData.noMerge = true;
            }
            const courtyardPaving = gltf.scene.getObjectByName('Courtyard_Paving');
            if (courtyardPaving) {
              courtyardPaving.position.y += 0.014;
            }
            gltf.scene.traverse((obj) => {
              if (/^Door_Pivot_/i.test(obj.name)) {
                obj.userData.openRotY = obj.rotation.y;
                obj.userData.noMerge = true;
              } else if (
                /Exterior_Portico/i.test(obj.name) ||
                obj.name === 'Cinema_Movie_Screen' ||
                obj.name === 'Top_Flex_Banner_Sheet' ||
                obj.name === 'Kaveri_Cinemas_Parapet_Nameplate' ||
                obj.name === 'Steel_Rod_Flex_Banner_Hoarding' ||
                obj.name === 'KVB_Main_Fascia_Sign' ||
                obj.name === 'Maruti_Arena_Main_Fascia'
              ) {
                obj.userData.noMerge = true;
              }
              if (obj.name === 'Cinema_Movie_Screen') {
                // Step movie screen cleanly in front of rear wall backing mesh to prevent Z-fighting flicker
                obj.position.z += 0.04;
              }
              if (key === 'kaveri_theatre' && (obj.name === 'n_5' || obj.name === 'n_6')) {
                // Lift thin 1cm foyer/lobby overlay slabs slightly above KC_Slab_F1 to eliminate floor shimmer
                obj.position.y += 0.008;
              }
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh && mesh.material) {
                const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const rawMat of mats) {
                  const m = rawMat as THREE.MeshStandardMaterial;
                  if (m && m.transparent && m.opacity < 0.95 && !m.map) {
                    m.depthWrite = false;
                    m.needsUpdate = true;
                  }
                }
              }
            });
            const porticoGroup = gltf.scene.getObjectByName('Exterior_Portico_Posters_Signage');
            if (porticoGroup) {
              porticoGroup.traverse((child) => {
                child.userData.noMerge = true;
              });
            }
          }
          if (VEHICLE_KEY_SET.has(key)) {
            // Preserve WheelPivot_*, Wheel_*, and animated DoorsOpenClose target nodes unmerged
            // while still batching static ChassisBody geometry into minimal draw calls.
            const animTargets = new Set<string>();
            for (const clip of gltf.animations) {
              for (const track of clip.tracks) {
                const nodeName = track.name.split('.')[0];
                if (nodeName) animTargets.add(nodeName);
              }
            }
            gltf.scene.traverse((obj) => {
              if (
                obj.name &&
                (obj.name.startsWith('WheelPivot_') ||
                  obj.name.startsWith('Wheel_') ||
                  animTargets.has(obj.name))
              ) {
                obj.userData.noMerge = true;
              }
            });
          }
          const keepBrandTexture =
            key === 'coimbatore_full_map' ||
            key === 'chai_adda_shop' ||
            walkableFrontWallZ !== undefined ||
            key === 'wooden_shelf' ||
            key === 'metal_rack' ||
            key === 'tea_boiler' ||
            key === 'fridge' ||
            key === 'tea_jar' ||
            key === 'sugar_jar' ||
            key === 'milk_bottle' ||
            key === 'biscuit_jar' ||
            key === 'rusk_jar' ||
            key === 'bread_loaf' ||
            key === 'masala_bowl' ||
            key === 'cardamom_pods' ||
            key === 'ginger_root' ||
            key === 'sugar_bowl' ||
            key === 'rupees' ||
            key === 'lpg_cylinder' ||
            key === 'wafers' ||
            key === 'parle_g_pack' ||
            key === 'tea_packet' ||
            key === 'sugar_packet' ||
            VEHICLE_KEY_SET.has(key);
          const skipOpt = key === 'coimbatore_full_map' || key === 'wafers' || key === 'chai_adda_shop';
          const batchRes = normalizeGlbMaterialsAndBatch(gltf.scene, {
            batchStatic: !skipOpt,
            maxTexturePixels: this.lowPowerMode && !keepBrandTexture ? 262144 : 0,
            mergeUntexturedGlass: !skipOpt && walkableFrontWallZ === undefined,
          });
          this.normalizedGeos.push(...batchRes.createdGeos);
          this.normalizedMats.push(...batchRes.createdMats);
          if (
            this.lowPowerMode &&
            !skipOpt &&
            walkableFrontWallZ === undefined &&
            gltf.animations.length === 0
          ) {
            await simplifyGroupForPotato(gltf.scene, {
              keepRatio: 0.36,
              minTris: 2800,
              createdGeos: this.normalizedGeos,
            });
            if (bakeSmallInstancedMeshes(gltf.scene, this.normalizedGeos, this.normalizedMats, 2500) > 0) {
              const postBake = normalizeGlbMaterialsAndBatch(gltf.scene, {
                batchStatic: true,
                maxTexturePixels: !keepBrandTexture ? 262144 : 0,
                mergeUntexturedGlass: true,
              });
              this.normalizedGeos.push(...postBake.createdGeos);
              this.normalizedMats.push(...postBake.createdMats);
            }
          }
        }
        this.readyModels.set(key, gltf);
        for (const cb of this.listeners) {
          cb(key);
        }
        return gltf;
      })
      .catch((err) => {
        console.warn(`[RealAssetLibrary] Failed to load ${key} (${url}):`, err);
        return null;
      });
    this.gltfCache.set(key, p);
    return p;
  }

  public loadTexture(url: string, isColor = true): THREE.Texture {
    const cacheKey = `${url}|${isColor ? 'srgb' : 'lin'}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing;

    const tex = this.texLoader.load(url);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.textureCache.set(cacheKey, tex);
    return tex;
  }

  public preloadAll(tier: 'potato' | 'balanced' | 'high' = 'balanced'): void {
    this.preloadForQuality(tier);
  }

  public preloadForQuality(tier: 'potato' | 'balanced' | 'high'): void {
    this.lowPowerMode = tier === 'potato';

    // Critical Wave 0: ONLY models needed for instant Title Screen / Chai Adda first-frame readiness
    const heroBatch: ModelKey[] = [
      'chai_adda_shop',
      'tea_boiler',
      'lpg_cylinder',
      'milk_bottle',
      'sugar_jar',
      'tea_jar',
    ];

    // Secondary Wave 1: prioritize all TN-38 vehicles & city landmarks first so roads never look empty or pop in
    const secondaryBatch: ModelKey[] = [
      'tvs_xl100',
      'ice_cream_cart',
      'auto_rickshaw',
      'cargo_auto',
      'omni_van',
      'tata_ace',
      'bolero_pikup',
      'ashok_leyland_lorry',
      'town_bus',
      'ambulance',
      'police_jeep',
      'dzire',
      'swift',
      'wagonr',
      'tata_nexon',
      'mahindra_bolero',
      'mahindra_thar',
      'scorpio_classic',
      'innova_crysta',
      'coimbatore_clock_tower',
      'coimbatore_tea_warehouse',
      'coimbatore_temple_gopuram',
      'police_station',
      'govt_college',
      'private_uni',
      'techpark',
      'kaveri_theatre',
      'indianoil_pump',
      'kvb_bank',
      'maruti_showroom',
      'rupees',
      'wooden_shelf',
      'metal_rack',
      'tea_packet',
      'sugar_packet',
      'ginger_root',
      'masala_bowl',
      'cardamom_pods',
      'biscuit_jar',
      'rusk_jar',
      'bread_loaf',
      'parle_g_pack',
      'cinnamon_sticks',
      'cloves_pile',
      'black_pepper',
    ];
    if (tier !== 'potato') {
      secondaryBatch.push('wafers', 'fridge');
    }

    const characterBatch: ModelKey[] = [
      'woman_saree',
      'man_kurta',
      'office_woman',
      'man_dhoti',
      'man_sunglasses',
      'teenager',
      'man_casual',
      'woman_hoodie',
      'man_kurta_2',
      'man_shaven',
    ];

    this.preloadTotal = heroBatch.length;
    this.preloadLoaded = 0;
    this.preloadDone = false;
    let completed = 0;
    const emitProgress = (done: boolean) => {
      this.preloadLoaded = completed;
      this.preloadDone = done;
      for (const cb of this.progressListeners) {
        cb(completed, this.preloadTotal, done);
      }
    };
    emitProgress(false);

    Promise.all(
      heroBatch.map((k) =>
        this.loadModel(k).finally(() => {
          completed++;
          emitProgress(false);
        }),
      ),
    ).then(async () => {
      emitProgress(true);
      const chunk = 6;
      for (let i = 0; i < secondaryBatch.length; i += chunk) {
        await Promise.all(secondaryBatch.slice(i, i + chunk).map((k) => this.loadModel(k)));
        await new Promise((r) => setTimeout(r, 8));
      }
      void characterBatch;
    });
  }

  public instantiateStaticModel(key: ModelKey, opts: PropFitOptions = {}): THREE.Group | null {
    const gltf = this.readyModels.get(key);
    if (!gltf) return null;

    const wrapper = new THREE.Group();
    const cloned = gltf.scene.clone(true);
    cloned.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
    });
    if (opts.rotationY) {
      cloned.rotation.y = opts.rotationY;
    }
    cloned.updateMatrixWorld(true);

    _box.setFromObject(cloned);
    _box.getSize(_size);

    let scale = 1;
    if (opts.targetHeight && _size.y > 0.0001) {
      scale = opts.targetHeight / _size.y;
    } else if (opts.targetMaxDim) {
      const maxD = Math.max(_size.x, _size.y, _size.z);
      if (maxD > 0.0001) scale = opts.targetMaxDim / maxD;
    }

    cloned.scale.multiplyScalar(scale);
    cloned.updateMatrixWorld(true);
    _box.setFromObject(cloned);
    _box.getCenter(_center);

    if (opts.centerXZ !== false) {
      cloned.position.x -= _center.x;
      cloned.position.z -= _center.z;
    }
    cloned.position.y -= _box.min.y;

    const cast = opts.castShadow ?? true;
    const receive = opts.receiveShadow ?? true;
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        if (opts.cloneMaterialsForHighlight && mesh.material) {
          if (Array.isArray(mesh.material)) {
            const clonedMats = mesh.material.map((m) => m.clone());
            this.normalizedMats.push(...clonedMats);
            mesh.material = clonedMats;
          } else {
            const clonedMat = mesh.material.clone();
            this.normalizedMats.push(clonedMat);
            mesh.material = clonedMat;
          }
        }
      }
    });

    wrapper.add(cloned);
    return wrapper;
  }

  /**
   * Instantiates one of the 1:1 scale walkable multi-floor GLB buildings (`govt_college`,
   * `private_uni`, `techpark`, `police_station`), keeping building interiors at exact 1:1 meters
   * while trimming/scaling only the outer `Compound_Perimeter` to fit the city lot cleanly.
   */
  public instantiateWalkableBuildingModel(
    key:
      | 'govt_college'
      | 'private_uni'
      | 'techpark'
      | 'police_station'
      | 'kaveri_theatre'
      | 'indianoil_pump'
      | 'kvb_bank'
      | 'maruti_showroom',
    opts: {
      compoundScaleX?: number;
      compoundScaleZ?: number;
      buildingHalfX: number;
      buildingFrontZ: number;
      compoundHalfX: number;
      compoundHalfZ: number;
      castShadow?: boolean;
      receiveShadow?: boolean;
    },
  ): THREE.Group | null {
    const gltf = this.readyModels.get(key);
    if (!gltf) return null;

    const cloned = gltf.scene.clone(true);
    const sx = opts.compoundScaleX ?? 1;
    const sz = opts.compoundScaleZ ?? 1;

    cloned.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
    });

    if (Math.abs(sx - 1) > 0.005 || Math.abs(sz - 1) > 0.005) {
      const siteCompound = cloned.getObjectByName('Site_Compound_Exterior');
      if (siteCompound) {
        siteCompound.updateMatrixWorld(true);
        const compoundPerimeter = siteCompound.getObjectByName('Compound_Perimeter');
        if (compoundPerimeter) {
          compoundPerimeter.scale.set(sx, 1, sz);
          const guardBooth = compoundPerimeter.getObjectByName('Security_Guard_Booth');
          if (guardBooth) {
            guardBooth.scale.set(1 / sx, 1, 1 / sz);
          }
        }

        const trimmedHalfX = opts.compoundHalfX * sx;
        const trimmedHalfZ = opts.compoundHalfZ * sz;
        const sideMargin = trimmedHalfX - opts.buildingHalfX;
        const tmpBox = new THREE.Box3();
        const tmpCenter = new THREE.Vector3();

        for (const child of [...siteCompound.children]) {
          if (child.name === 'Compound_Perimeter') continue;
          tmpBox.setFromObject(child);
          if (tmpBox.isEmpty()) continue;
          tmpBox.getCenter(tmpCenter);

          // Leave central entrance steps/ramps directly aligned to the 1:1 front doors
          if (Math.abs(tmpCenter.x) < 5.5 && tmpCenter.z > opts.buildingFrontZ - 0.5 && tmpBox.max.y < 1.0) {
            continue;
          }

          // Side props/trees that fall inside or outside a narrow trimmed side alley
          if (Math.abs(tmpCenter.x) > opts.buildingHalfX - 0.2 && tmpCenter.z <= opts.buildingFrontZ + 0.5) {
            if (sideMargin < 2.2) {
              if (/Diesel_Generator/i.test(child.name)) {
                // Move generator safely into front-left courtyard instead of hiding it
                child.position.x += (-opts.buildingHalfX + 1.8) - tmpCenter.x;
                child.position.z += (opts.buildingFrontZ + 2.2) - tmpCenter.z;
              } else {
                child.parent?.remove(child);
              }
              continue;
            }
          }

          const targetX = Math.max(
            -trimmedHalfX + 1.15,
            Math.min(trimmedHalfX - 1.15, tmpCenter.x * sx),
          );
          const targetZ = Math.max(
            -trimmedHalfZ + 1.15,
            Math.min(trimmedHalfZ - 1.15, tmpCenter.z * sz),
          );
          child.position.x += targetX - tmpCenter.x;
          child.position.z += targetZ - tmpCenter.z;
        }
      }
    }

    const cast = opts.castShadow ?? true;
    const receive = opts.receiveShadow ?? true;
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
      }
    });

    return cloned;
  }

  /**
   * Instantiates one of the 8 fully structured TN-38 vehicles with its own
   * AnimationMixer (`DoorsOpenClose`) and `WheelPivot_*` / `Wheel_*` bindings.
   */
  public instantiateVehicleRig(
    key: VehicleModelKey,
    wheelMeta: readonly { id: string; radius: number; steerable: boolean }[],
    maxSteerRad: number,
    opts: PropFitOptions = {},
  ): InstantiatedVehicleRig | null {
    const gltf = this.readyModels.get(key);
    if (!gltf) return null;

    const wrapper = new THREE.Group();
    const cloned = gltf.scene.clone(true);
    cloned.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
    });
    if (opts.rotationY) {
      cloned.rotation.y = opts.rotationY;
    }
    cloned.updateMatrixWorld(true);

    _box.setFromObject(cloned);
    _box.getSize(_size);
    let scale = 1;
    if (opts.targetHeight && _size.y > 0.0001) {
      scale = opts.targetHeight / _size.y;
    } else if (opts.targetMaxDim) {
      const maxD = Math.max(_size.x, _size.y, _size.z);
      if (maxD > 0.0001) scale = opts.targetMaxDim / maxD;
    }
    if (scale !== 1) {
      cloned.scale.multiplyScalar(scale);
      cloned.updateMatrixWorld(true);
      _box.setFromObject(cloned);
    }

    _box.getCenter(_center);
    if (opts.centerXZ !== false) {
      cloned.position.x -= _center.x;
      cloned.position.z -= _center.z;
    }
    cloned.position.y -= _box.min.y;

    const cast = opts.castShadow ?? true;
    const receive = opts.receiveShadow ?? true;
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const isGlass = Boolean(mat && mat.transparent && mat.opacity < 0.85);
        mesh.castShadow = cast && !isGlass;
        mesh.receiveShadow = receive;
      }
    });

    wrapper.add(cloned);

    const mixer = new THREE.AnimationMixer(cloned);
    const doorClip =
      THREE.AnimationClip.findByName(gltf.animations, 'DoorsOpenClose') ||
      gltf.animations[0] ||
      null;
    const doorAction = doorClip ? mixer.clipAction(doorClip) : null;
    if (doorAction) {
      doorAction.setLoop(THREE.LoopOnce, 1);
      doorAction.clampWhenFinished = true;
    }

    const wheelBindings: VehicleWheelBinding[] = wheelMeta.map((w) => ({
      id: w.id,
      radius: w.radius,
      steerable: w.steerable,
      pivot: cloned.getObjectByName(`WheelPivot_${w.id}`) || null,
      spin: cloned.getObjectByName(`Wheel_${w.id}`) || null,
    }));

    let doorsOpen = false;
    let wheelSpinAngle = 0;

    function setDoorsOpen(open: boolean): void {
      const next = Boolean(open);
      if (next === doorsOpen) return;
      doorsOpen = next;
      if (!doorAction) return;
      doorAction.paused = false;
      doorAction.enabled = true;
      doorAction.timeScale = doorsOpen ? 1 : -1;
      if (doorsOpen && doorAction.time === 0) {
        doorAction.reset();
      } else if (!doorsOpen && doorAction.time === 0 && doorClip) {
        doorAction.time = doorClip.duration;
      }
      doorAction.play();
    }

    function update(dt: number, speedMetersPerSec: number, steerRad: number): void {
      if (doorAction && doorAction.isRunning()) {
        mixer.update(dt);
      }
      const clampedSteer = THREE.MathUtils.clamp(steerRad, -maxSteerRad, maxSteerRad);
      for (const w of wheelBindings) {
        if (w.steerable && w.pivot) {
          w.pivot.rotation.y = clampedSteer;
        }
        if (w.spin) {
          wheelSpinAngle += (speedMetersPerSec / Math.max(0.15, w.radius)) * dt;
          w.spin.rotation.x = wheelSpinAngle;
        }
      }
    }

    return {
      root: wrapper,
      mixer,
      doorClip,
      doorAction,
      wheelBindings,
      maxSteerRad,
      setDoorsOpen,
      update,
    };
  }

  /**
   * Extracts up to `maxItems` distinct sub-meshes from a multi-pack GLB (like wafers.glb)
   * and normalizes each individual piece to `targetHeight` so small props are real-world size.
   */
  public instantiateNormalizedParts(
    key: ModelKey,
    maxItems: number,
    targetHeight: number,
  ): THREE.Group[] {
    const gltf = this.readyModels.get(key);
    if (!gltf) return [];

    const parts: THREE.Group[] = [];
    const seen = new Set<string>();
    gltf.scene.traverse((obj) => {
      if (parts.length >= maxItems) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (seen.has(mesh.name)) return;
      seen.add(mesh.name);

      const g = new THREE.Group();
      const clone = mesh.clone();
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.scale.set(1, 1, 1);
      clone.updateMatrixWorld(true);

      _box.setFromObject(clone);
      _box.getSize(_size);
      if (_size.y < 0.0001 || _size.x < 0.0001) return;

      const s = targetHeight / Math.max(_size.y, _size.x * 0.8);
      clone.scale.multiplyScalar(s);
      clone.updateMatrixWorld(true);
      _box.setFromObject(clone);
      _box.getCenter(_center);
      clone.position.x -= _center.x;
      clone.position.z -= _center.z;
      clone.position.y -= _box.min.y;
      clone.castShadow = true;
      clone.receiveShadow = true;
      g.add(clone);
      parts.push(g);
    });
    return parts;
  }

  public instantiateCharacter(
    key: CharacterModelKey,
    targetHeight = 1.72,
    castShadow = true,
  ): RealCharacterInstance | null {
    const gltf = this.readyModels.get(key);
    if (!gltf) return null;

    const root = new THREE.Group();
    const model = skeletonClone(gltf.scene) as THREE.Group;
    const yawOff = CHARACTER_MODEL_YAW_OFFSET[key] ?? 0;
    if (yawOff !== 0) {
      model.rotation.y = yawOff;
    }
    model.updateMatrixWorld(true);

    _box.setFromObject(model);
    _box.getSize(_size);

    const scale = _size.y > 0.001 ? targetHeight / _size.y : 1;
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);
    _box.setFromObject(model);
    _box.getCenter(_center);

    model.position.x -= _center.x;
    model.position.z -= _center.z;
    model.position.y -= _box.min.y;
    root.add(model);
    root.updateMatrixWorld(true);

    const materials: THREE.MeshStandardMaterial[] = [];
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const c = m.clone() as THREE.MeshStandardMaterial;
            materials.push(c);
            return c;
          });
        } else if (mesh.material) {
          const c = mesh.material.clone() as THREE.MeshStandardMaterial;
          mesh.material = c;
          materials.push(c);
        }
      }
    });

    const bones: CharacterBonesMap = {
      hips: findBone(model, ['Hips']),
      spine: findBone(model, ['Spine1', 'Spine']),
      head: findBone(model, ['Head']),
      leftArm: findBone(model, ['LeftArm']),
      leftForeArm: findBone(model, ['LeftForeArm']),
      leftHand: findBone(model, ['LeftHand']),
      rightArm: findBone(model, ['RightArm']),
      rightForeArm: findBone(model, ['RightForeArm']),
      rightHand: findBone(model, ['RightHand']),
      leftUpLeg: findBone(model, ['LeftUpLeg']),
      leftLeg: findBone(model, ['LeftLeg']),
      leftFoot: findBone(model, ['LeftFoot']),
      rightUpLeg: findBone(model, ['RightUpLeg']),
      rightLeg: findBone(model, ['RightLeg']),
      rightFoot: findBone(model, ['RightFoot']),
    };

    const restQuats = new Map<THREE.Bone, THREE.Quaternion>();
    const restLocalDirs = new Map<THREE.Bone, THREE.Vector3>();
    const pairs: [THREE.Bone | null, THREE.Bone | null][] = [
      [bones.spine, bones.head],
      [bones.leftArm, bones.leftForeArm],
      [bones.leftForeArm, bones.leftHand],
      [bones.rightArm, bones.rightForeArm],
      [bones.rightForeArm, bones.rightHand],
      [bones.leftUpLeg, bones.leftLeg],
      [bones.leftLeg, bones.leftFoot],
      [bones.rightUpLeg, bones.rightLeg],
      [bones.rightLeg, bones.rightFoot],
    ];

    for (const b of Object.values(bones)) {
      if (b) restQuats.set(b, b.quaternion.clone());
    }
    for (const [parentB, childB] of pairs) {
      if (parentB && childB) {
        parentB.getWorldPosition(_wpA);
        childB.getWorldPosition(_wpB);
        parentB.getWorldQuaternion(_pWorld);
        _pWorldInv.copy(_pWorld).invert();
        // Store bone->child axis direction inside parentB's own local frame (invariant across animations)
        _dirNow.subVectors(_wpB, _wpA).normalize().applyQuaternion(_pWorldInv).normalize();
        restLocalDirs.set(parentB, _dirNow.clone());
      }
    }

    const rightHandCupMount = new THREE.Group();
    if (bones.rightHand) {
      bones.rightHand.add(rightHandCupMount);
      rightHandCupMount.position.set(0, 0.05, 0.04);
    } else {
      root.add(rightHandCupMount);
      rightHandCupMount.position.set(0.24, 1.05, 0.25);
    }

    return {
      key,
      root,
      model,
      bones,
      restQuats,
      restLocalDirs,
      restModelPosY: model.position.y,
      materials,
      rightHandCupMount,
    };
  }

  public dispose(): void {
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    for (const g of this.normalizedGeos) {
      g.dispose();
    }
    for (const m of this.normalizedMats) {
      m.dispose();
    }
    this.normalizedGeos.length = 0;
    this.normalizedMats.length = 0;
    this.textureCache.clear();
    this.readyModels.clear();
    this.gltfCache.clear();
    this.listeners.clear();
    this.progressListeners.clear();
  }
}

function computeQuatInRoot(
  node: THREE.Object3D | null,
  stopAt: THREE.Object3D,
  out: THREE.Quaternion,
): void {
  _chainNodes.length = 0;
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== stopAt) {
    _chainNodes.push(cur);
    cur = cur.parent;
  }
  out.identity();
  for (let i = _chainNodes.length - 1; i >= 0; i--) {
    out.multiply(_chainNodes[i].quaternion);
  }
}

/**
 * Aims a limb bone along a target direction expressed in character-root space (+Z = forward, +Y = up, +X = char-left).
 * Uses precomputed local bone axes + parent quaternion chaining with zero `updateMatrixWorld(true)` calls.
 */
function aimBoneInRootSpace(
  inst: RealCharacterInstance,
  bone: THREE.Bone | null,
  _childBone: THREE.Bone | null,
  tx: number,
  ty: number,
  tz: number,
): void {
  if (!bone || !bone.parent) return;
  const restQ = inst.restQuats.get(bone);
  const localAxis = inst.restLocalDirs.get(bone);
  if (!restQ || !localAxis) return;

  computeQuatInRoot(bone.parent, inst.root, _pWorld);
  _boneRestRoot.copy(_pWorld).multiply(restQ);
  _curWorldDir.copy(localAxis).applyQuaternion(_boneRestRoot).normalize();
  _desWorldDir.set(tx, ty, tz).normalize();

  _pWorldInv.copy(_pWorld).invert();
  _unitDelta.setFromUnitVectors(_curWorldDir, _desWorldDir);
  _localDelta.copy(_pWorldInv).multiply(_unitDelta).multiply(_pWorld);
  bone.quaternion.copy(_localDelta).multiply(restQ);
}

/**
 * Animates a real 3D Mixamo character rig cleanly for walking, waiting, sipping chai, brewing, or sweeping.
 */
export function animateRealCharacter(
  inst: RealCharacterInstance,
  opts: {
    isMoving: boolean;
    walkCycle: number;
    tSec: number;
    holdingCup: boolean;
    sipping: boolean;
    impatient?: boolean;
    workingAction?: 'brew' | 'sweep' | 'serve' | 'idle';
    seed?: number;
  },
): void {
  const { bones } = inst;

  if (bones.hips) {
    const restHips = inst.restQuats.get(bones.hips);
    if (restHips) {
      const twist = opts.isMoving ? Math.sin(opts.walkCycle) * 0.065 : 0;
      _hEuler.set(0, twist, 0, 'YXZ');
      _hQuat.setFromEuler(_hEuler);
      bones.hips.quaternion.copy(restHips).multiply(_hQuat);
    }
  }
  if (bones.spine) {
    const restSpine = inst.restQuats.get(bones.spine);
    if (restSpine) {
      const counter = opts.isMoving ? -Math.sin(opts.walkCycle) * 0.08 : 0;
      const lean = opts.isMoving ? 0.04 : 0.02 + Math.sin(opts.tSec * 2 + (opts.seed ?? 0)) * 0.01;
      _hEuler.set(lean, counter, 0, 'YXZ');
      _hQuat.setFromEuler(_hEuler);
      bones.spine.quaternion.copy(restSpine).multiply(_hQuat);
    }
  }

  if (opts.isMoving) {
    const stride = Math.sin(opts.walkCycle) * 0.44;
    const cosPh = Math.cos(opts.walkCycle);
    inst.model.position.y = inst.restModelPosY + Math.abs(cosPh) * 0.024;

    aimBoneInRootSpace(inst, bones.leftUpLeg, bones.leftLeg, 0.04, -1.0, stride);
    aimBoneInRootSpace(inst, bones.rightUpLeg, bones.rightLeg, -0.04, -1.0, -stride);

    // Bend knee cleanly during forward swing phase (positive rotation pushes shin slightly back/below thigh)
    const leftKneeBack = Math.max(0.06, cosPh * 0.35 + (stride < 0 ? -stride * 0.55 : 0.05));
    const rightKneeBack = Math.max(0.06, -cosPh * 0.35 + (stride > 0 ? stride * 0.55 : 0.05));
    aimBoneInRootSpace(inst, bones.leftLeg, bones.leftFoot, 0.03, -1.0, stride - leftKneeBack);
    aimBoneInRootSpace(inst, bones.rightLeg, bones.rightFoot, -0.03, -1.0, -stride - rightKneeBack);

    aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.14, -0.96, -stride * 0.58);
    aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.08, -0.9, -stride * 0.45 + 0.3);

    if (opts.holdingCup) {
      aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.82, 0.42);
      aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.04, 0.18, 0.96);
    } else {
      aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.96, stride * 0.58);
      aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.08, -0.9, stride * 0.45 + 0.3);
    }
  } else {
    inst.model.position.y = inst.restModelPosY;
    aimBoneInRootSpace(inst, bones.leftUpLeg, bones.leftLeg, 0.03, -1.0, 0);
    aimBoneInRootSpace(inst, bones.rightUpLeg, bones.rightLeg, -0.03, -1.0, 0);
    aimBoneInRootSpace(inst, bones.leftLeg, bones.leftFoot, 0.02, -1.0, -0.03);
    aimBoneInRootSpace(inst, bones.rightLeg, bones.rightFoot, -0.02, -1.0, -0.03);

    if (opts.workingAction === 'brew') {
      const stir = Math.sin(opts.tSec * 4.5) * 0.24;
      aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.16, -0.78, 0.45);
      aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.04, -0.15, 0.85);
      aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.18 + stir * 0.2, -0.68, 0.58 + stir * 0.2);
      aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.05 + stir * 0.35, -0.1, 0.92);
    } else if (opts.workingAction === 'sweep') {
      const sweep = Math.sin(opts.tSec * 5.2) * 0.34;
      aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.14 + sweep * 0.25, -0.74, 0.52);
      aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.08 + sweep * 0.3, -0.45, 0.78);
      aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14 + sweep * 0.25, -0.74, 0.52);
      aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.08 + sweep * 0.3, -0.45, 0.78);
    } else if (opts.sipping) {
      const sip = Math.sin(opts.tSec * 2.1) * 0.5 + 0.5;
      aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.14, -0.98, 0.06);
      aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.1, -0.94, 0.22);
      aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.62, 0.65);
      aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, 0.06, 0.65 + sip * 0.42, 0.72);
    } else {
      aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.14, -0.98, 0.06);
      aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.1, -0.94, 0.2);
      if (opts.holdingCup) {
        aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.82, 0.42);
        aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.04, 0.18, 0.96);
      } else {
        aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.98, 0.06);
        aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.1, -0.94, 0.2);
      }
    }
  }

  // Subtle natural head idle / impatient glance
  if (bones.head) {
    const restH = inst.restQuats.get(bones.head);
    if (restH) {
      const lookAmp = opts.isMoving ? 0 : opts.impatient ? 0.22 : 0.09;
      const lookSpeed = opts.impatient ? 3.2 : 1.1;
      const yaw = Math.sin(opts.tSec * lookSpeed + (opts.seed ?? 0)) * lookAmp;
      const pitch = opts.sipping ? (Math.sin(opts.tSec * 2.1) * 0.5 + 0.5) * 0.14 : 0;
      _hEuler.set(pitch, yaw, 0, 'YXZ');
      _hQuat.setFromEuler(_hEuler);
      bones.head.quaternion.copy(restH).multiply(_hQuat);
    }
  }
}

/**
 * Poses a real 3D Mixamo character rig seated cleanly inside any of the 8 TN-38 vehicles
 * (auto-rickshaw, cargo auto, TVS XL 100 moped, Omni van, Tata Ace, Bolero Pik-Up, lorry, or town bus).
 */
export function poseSeatedDriverCharacter(
  inst: RealCharacterInstance,
  vehicleKind: SeatedVehicleKind,
  opts?: { tSec?: number; seed?: number },
): void {
  const { bones } = inst;

  if (vehicleKind === 'tvs_xl100' || vehicleKind === 'ice_cream_cart') {
    aimBoneInRootSpace(inst, bones.spine, bones.head, 0, 0.98, 0.2);
    aimBoneInRootSpace(inst, bones.leftUpLeg, bones.leftLeg, 0.28, -0.42, 0.86);
    aimBoneInRootSpace(inst, bones.rightUpLeg, bones.rightLeg, -0.28, -0.42, 0.86);
    aimBoneInRootSpace(inst, bones.leftLeg, bones.leftFoot, -0.06, -0.98, 0.19);
    aimBoneInRootSpace(inst, bones.rightLeg, bones.rightFoot, 0.06, -0.98, 0.19);

    aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.18, -0.46, 0.87);
    aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, 0.05, -0.18, 0.98);
    aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.18, -0.46, 0.87);
    aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, -0.05, -0.18, 0.98);
  } else {
    const isThreeWheeler = vehicleKind === 'auto_rickshaw' || vehicleKind === 'cargo_auto';
    aimBoneInRootSpace(inst, bones.spine, bones.head, 0, 0.99, 0.12);
    aimBoneInRootSpace(inst, bones.leftUpLeg, bones.leftLeg, 0.06, 0.02, 0.99);
    aimBoneInRootSpace(inst, bones.rightUpLeg, bones.rightLeg, -0.06, 0.02, 0.99);
    aimBoneInRootSpace(inst, bones.leftLeg, bones.leftFoot, 0.02, -0.97, 0.22);
    aimBoneInRootSpace(inst, bones.rightLeg, bones.rightFoot, -0.02, -0.97, 0.22);

    const steerZ = isThreeWheeler ? 0.89 : 0.84;
    aimBoneInRootSpace(inst, bones.leftArm, bones.leftForeArm, 0.14, -0.44, steerZ);
    aimBoneInRootSpace(inst, bones.leftForeArm, bones.leftHand, -0.06, 0.1, 0.99);
    aimBoneInRootSpace(inst, bones.rightArm, bones.rightForeArm, -0.14, -0.44, steerZ);
    aimBoneInRootSpace(inst, bones.rightForeArm, bones.rightHand, 0.06, 0.1, 0.99);
  }

  if (bones.head) {
    const restH = inst.restQuats.get(bones.head);
    if (restH) {
      const yaw = opts?.tSec !== undefined ? Math.sin(opts.tSec * 0.85 + (opts.seed ?? 0)) * 0.06 : 0;
      _hEuler.set(0, yaw, 0, 'YXZ');
      _hQuat.setFromEuler(_hEuler);
      bones.head.quaternion.copy(restH).multiply(_hQuat);
    }
  }
}
