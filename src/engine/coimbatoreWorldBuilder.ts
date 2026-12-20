/**
 * Chai Empire 3D — Authentic Coimbatore World Layer
 * Loads and places all 40 provided Coimbatore GLB buildings, houses, landmarks,
 * street props, Indian snack displays, and parked local vehicles across Kovai Nagar.
 *
 * Also drives subtle live animations on rigged sub-nodes inside the provided shops:
 *   - Rig_Fruit_HangingScale gentle sway (Kovai Pazhamudir Fruits)
 *   - Rig_Dhaba_ChulhaFire flickering ember glow (Yadav Dhaba)
 *   - Nighttime emissive window/lantern warmth synced to sunElevation
 */

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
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
import {
  mountCoimbatorePropGlb,
  waitForHeroAssetsReady,
} from './shopInteriorPropsBuilder';

/**
 * Plain placeholder building block IDs in `cityMapLayout.ts` replaced cleanly
 * by authentic Coimbatore GLB architecture (`chai-adda-shop.glb` + `house-01..05.glb`).
 */
export const REPLACED_BUILDING_BLOCK_IDS = new Set<string>([
  'blk_cm_n1',
  'blk_cm_n2',
  'blk_cm_n3',
  'blk_cm_s1',
  'blk_cm_s2',
  'blk_cm_s3',
  'blk_res_1',
  'blk_res_2',
  'blk_res_3',
  'blk_res_4',
  'blk_res_5',
]);

interface PlacementSpec {
  url: string;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  /** Uniform scale multiplier (1 = native real-world meters) */
  scale?: number;
  /** If set, scales model uniformly so its bounding height equals targetHeight */
  targetHeight?: number;
  /** If set, scales model uniformly so its max XZ dimension does not exceed maxFootprint */
  maxFootprint?: number;
  /** Optional AABB collider derived around (x, z) after placement */
  collider?: boolean;
  /** 'box' (default solid footprint) or 'u_shop' (open front porch + perimeter walls) */
  colliderMode?: 'box' | 'u_shop';
  /** Shrink collider horizontally slightly so players don't snag on eaves/awnings */
  colliderInset?: number;
  castShadow?: boolean;
  /** Label for debugging/scene graph */
  name: string;
}

const BUILDING_PLACEMENTS: readonly PlacementSpec[] = [
  // --- Grand Ave Iconic Coimbatore Landmarks & Street Shops ---
  {
    name: 'DravidianTempleShrine',
    url: '/models/coimbatore/buildings/dravidian-temple-shrine.glb',
    x: -35.8,
    y: -0.02,
    z: 1.0,
    rotY: 0, // Faces +Z toward Grand Ave & praying devotees
    collider: true,
    colliderInset: 0.25,
    castShadow: true,
  },
  {
    name: 'BanyanTreePlaza',
    url: '/models/coimbatore/buildings/banyan-tree-plaza.glb',
    x: -33.4,
    y: -0.02,
    z: 21.8,
    rotY: Math.PI, // Faces -Z toward Grand Ave opposite temple
    maxFootprint: 9.2,
    collider: false, // Walkable shaded plaza around base trunk!
    castShadow: true,
  },
  {
    name: 'KovaiBakeryStall',
    url: '/models/coimbatore/buildings/kovai-bakery-stall.glb',
    x: -22.2,
    y: -0.02,
    z: 21.0,
    rotY: Math.PI, // Faces -Z onto Grand Ave south sidewalk
    maxFootprint: 10.6,
    collider: true,
    colliderMode: 'u_shop',
    colliderInset: 0.35,
    castShadow: true,
  },
  {
    name: 'SriMuruganProvisions',
    url: '/models/coimbatore/buildings/sri-murugan-provisions.glb',
    x: -61.8,
    y: -0.02,
    z: 0.0,
    rotY: 0, // Fits cleanly between Clock Tower (-56.4) & Tea Warehouse (-67.2)
    maxFootprint: 9.8,
    collider: true,
    colliderMode: 'u_shop',
    colliderInset: 0.35,
    castShadow: true,
  },
  {
    name: 'KovaiPazhamudirFruits',
    url: '/models/coimbatore/buildings/kovai-pazhamudir-fruits.glb',
    x: -83.4,
    y: -0.02,
    z: 0.0,
    rotY: 0, // West of Tea Warehouse along Grand Ave
    maxFootprint: 10.4,
    collider: true,
    colliderMode: 'u_shop',
    colliderInset: 0.35,
    castShadow: true,
  },
  {
    name: 'YadavDhabaStall',
    url: '/models/coimbatore/buildings/yadav-dhaba-stall.glb',
    x: -68.0,
    y: -0.02,
    z: 20.6,
    rotY: Math.PI, // Faces -Z onto Grand Ave south side across from Clock Tower / Provisions
    maxFootprint: 15.2,
    collider: true,
    colliderMode: 'u_shop',
    colliderInset: 0.5,
    castShadow: true,
  },
];

interface StreetShopKeeperSpec {
  localX: number;
  localZ: number;
  charKey: string;
  seed: number;
}

const STREET_SHOP_KEEPERS: Record<string, StreetShopKeeperSpec> = {
  KovaiBakeryStall: { localX: 0.15, localZ: -0.35, charKey: 'woman_saree', seed: 101 },
  SriMuruganProvisions: { localX: 0.0, localZ: -0.42, charKey: 'man_dhoti', seed: 102 },
  KovaiPazhamudirFruits: { localX: 0.18, localZ: -0.52, charKey: 'woman_hoodie', seed: 103 },
  YadavDhabaStall: { localX: -0.85, localZ: -1.15, charKey: 'man_kurta_2', seed: 104 },
};

interface StreetShopKeeperVisual {
  worldX: number;
  worldZ: number;
  baseYaw: number;
  seed: number;
  coimbatoreUrl: string;
  root: THREE.Group;
  articulatedChar: ArticulatedHumanInstance;
  coimbatoreChar: CoimbatoreRigInstance | null;
}

const _floorRay = new THREE.Raycaster();
const _downDir = new THREE.Vector3(0, -1, 0);

const HOUSE_PLACEMENTS: readonly PlacementSpec[] = [
  // --- Central Market Rear Row (replacing blk_cm_n3 behind player shop) ---
  {
    name: 'House_CM_N3_Peach',
    url: '/models/coimbatore/houses/house-05-pastel-peach.glb',
    x: 3.5,
    y: -0.02,
    z: -22.2,
    rotY: Math.PI,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'House_CM_N3_CornerCarport',
    url: '/models/coimbatore/houses/house-03-corner-carport.glb',
    x: 15.5,
    y: -0.02,
    z: -22.2,
    rotY: Math.PI,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'House_CM_N3_EastCottage',
    url: '/models/coimbatore/houses/house-01-tiled-cottage.glb',
    x: -6.5,
    y: -0.02,
    z: -22.5,
    rotY: Math.PI,
    collider: true,
    colliderInset: 0.35,
  },

  // --- Central Market South Mid-Block (replacing blk_cm_s1..s3, facing South College Rd) ---
  {
    name: 'House_CM_S1_TwoStory',
    url: '/models/coimbatore/houses/house-02-narrow-twostory.glb',
    x: -31.5,
    y: -0.02,
    z: 34.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'House_CM_S1_Cottage',
    url: '/models/coimbatore/houses/house-01-tiled-cottage.glb',
    x: -21.5,
    y: -0.02,
    z: 35.0,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'House_CM_S2_Apartment',
    url: '/models/coimbatore/houses/house-04-apartment-3story.glb',
    x: -8.5,
    y: -0.02,
    z: 34.8,
    rotY: 0,
    collider: true,
    colliderInset: 0.4,
  },
  {
    name: 'House_CM_S2_Peach',
    url: '/models/coimbatore/houses/house-05-pastel-peach.glb',
    x: 4.0,
    y: -0.02,
    z: 35.2,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'House_CM_S3_Carport',
    url: '/models/coimbatore/houses/house-03-corner-carport.glb',
    x: 15.8,
    y: -0.02,
    z: 34.8,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },

  // --- Saibaba Colony Residential District (replacing blk_res_1..5) ---
  {
    name: 'Res_TiledCottage_1',
    url: '/models/coimbatore/houses/house-01-tiled-cottage.glb',
    x: -29.5,
    y: -0.02,
    z: -57.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'Res_PastelPeach_1',
    url: '/models/coimbatore/houses/house-05-pastel-peach.glb',
    x: -18.5,
    y: -0.02,
    z: -57.8,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'Res_NarrowTwoStory_1',
    url: '/models/coimbatore/houses/house-02-narrow-twostory.glb',
    x: -7.5,
    y: -0.02,
    z: -57.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'Res_Apartment_1',
    url: '/models/coimbatore/houses/house-04-apartment-3story.glb',
    x: 4.5,
    y: -0.02,
    z: -57.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.4,
  },
  {
    name: 'Res_CornerCarport_1',
    url: '/models/coimbatore/houses/house-03-corner-carport.glb',
    x: 16.5,
    y: -0.02,
    z: -57.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  // Back lane of Saibaba Colony
  {
    name: 'Res_Apartment_2',
    url: '/models/coimbatore/houses/house-04-apartment-3story.glb',
    x: -24.0,
    y: -0.02,
    z: -82.0,
    rotY: 0,
    collider: true,
    colliderInset: 0.4,
  },
  {
    name: 'Res_NarrowTwoStory_2',
    url: '/models/coimbatore/houses/house-02-narrow-twostory.glb',
    x: -10.5,
    y: -0.02,
    z: -82.0,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'Res_TiledCottage_2',
    url: '/models/coimbatore/houses/house-01-tiled-cottage.glb',
    x: 1.5,
    y: -0.02,
    z: -82.0,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
  {
    name: 'Res_CornerCarport_2',
    url: '/models/coimbatore/houses/house-03-corner-carport.glb',
    x: 13.5,
    y: -0.02,
    z: -82.0,
    rotY: 0,
    collider: true,
    colliderInset: 0.35,
  },
];

const VERANDA_TOP_Y = 0.2;
const SIDEWALK_TOP_Y = 0.04;
const SNACK_TABLE_TOP_Y = 1.0; // Height of our wooden exterior snack display tables atop Chai Adda veranda (0.20m)

const STREET_PROP_PLACEMENTS: readonly PlacementSpec[] = [
  // --- Player's Chai Adda Front Veranda (leaving central entrance x:-0.8..3.8 clear!) ---
  {
    name: 'ChaiShop_AFrameSigns',
    url: '/models/coimbatore/props/prop-11-aframe-signs.glb',
    x: -2.2,
    y: SIDEWALK_TOP_Y,
    z: 6.28,
    rotY: 0.14,
    collider: false,
  },
  {
    name: 'ChaiShop_BenchesStools_East',
    url: '/models/coimbatore/props/prop-02-benches-stools.glb',
    x: 8.15,
    y: VERANDA_TOP_Y,
    z: 4.95,
    rotY: -0.08,
    collider: true,
    colliderInset: 0.15,
  },
  {
    name: 'ChaiShop_BenchesStools_West',
    url: '/models/coimbatore/props/prop-02-benches-stools.glb',
    x: -8.0,
    y: VERANDA_TOP_Y,
    z: 5.1,
    rotY: 0.06,
    collider: true,
    colliderInset: 0.15,
  },
  {
    name: 'ChaiShop_SodaCrates',
    url: '/models/coimbatore/props/prop-08-soda-bottle-crates.glb',
    x: 9.22,
    y: VERANDA_TOP_Y,
    z: 4.14,
    rotY: -0.18,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'ChaiShop_BrassSamovarDisplay',
    url: '/models/coimbatore/props/prop-04-brass-samovar-set.glb',
    x: -2.65,
    y: VERANDA_TOP_Y,
    z: 4.58,
    rotY: 0.06,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'ChaiShop_KadaiFryingTable',
    url: '/models/coimbatore/props/prop-05-kadai-frying-table.glb',
    x: -6.35,
    y: VERANDA_TOP_Y,
    z: 4.38,
    rotY: 0.04,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'ChaiShop_LpgGasStove_Side',
    url: '/models/coimbatore/props/prop-03-lpg-gas-stove.glb',
    x: -9.15,
    y: VERANDA_TOP_Y,
    z: 4.35,
    rotY: 0.12,
    collider: true,
    colliderInset: 0.1,
  },

  // --- Street & Landmark Props across Grand Ave ---
  {
    name: 'BanyanPlaza_CharpaiCot',
    url: '/models/coimbatore/props/prop-01-charpai-cot.glb',
    x: -29.2,
    y: 0.0,
    z: 20.6,
    rotY: 0.35,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Dhaba_CharpaiCot',
    url: '/models/coimbatore/props/prop-01-charpai-cot.glb',
    x: -58.8,
    y: 0.0,
    z: 17.8,
    rotY: -0.2,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Temple_HandWaterPump',
    url: '/models/coimbatore/props/prop-06-hand-water-pump.glb',
    x: -32.2,
    y: SIDEWALK_TOP_Y,
    z: 3.3,
    rotY: 0.4,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Residential_HandWaterPump',
    url: '/models/coimbatore/props/prop-06-hand-water-pump.glb',
    x: -14.2,
    y: 0.0,
    z: -48.6,
    rotY: -0.5,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Depot_CargoStack',
    url: '/models/coimbatore/props/prop-09-cargo-stack.glb',
    x: 21.1,
    y: SIDEWALK_TOP_Y,
    z: 1.9,
    rotY: 0.08,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Kirana_CargoStack',
    url: '/models/coimbatore/props/prop-09-cargo-stack.glb',
    x: -21.2,
    y: SIDEWALK_TOP_Y,
    z: 1.9,
    rotY: -0.08,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Bakery_SodaCrates',
    url: '/models/coimbatore/props/prop-08-soda-bottle-crates.glb',
    x: -17.2,
    y: SIDEWALK_TOP_Y,
    z: 16.4,
    rotY: 0.12,
    collider: true,
    colliderInset: 0.1,
  },
  {
    name: 'Bakery_AFrameSigns',
    url: '/models/coimbatore/props/prop-11-aframe-signs.glb',
    x: -21.0,
    y: SIDEWALK_TOP_Y,
    z: 15.6,
    rotY: Math.PI - 0.15,
    collider: false,
  },

  // --- Authentic Tamil Nadu EB Transformer Poles lining Grand Ave ---
  {
    name: 'EB_TransformerPole_W1',
    url: '/models/coimbatore/props/prop-07-transformer-pole.glb',
    x: -11.4,
    y: SIDEWALK_TOP_Y,
    z: 4.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.25,
  },
  {
    name: 'EB_TransformerPole_E1',
    url: '/models/coimbatore/props/prop-07-transformer-pole.glb',
    x: 22.8,
    y: SIDEWALK_TOP_Y,
    z: 4.5,
    rotY: 0,
    collider: true,
    colliderInset: 0.25,
  },
  {
    name: 'EB_TransformerPole_SW',
    url: '/models/coimbatore/props/prop-07-transformer-pole.glb',
    x: -38.8,
    y: SIDEWALK_TOP_Y,
    z: 15.4,
    rotY: Math.PI,
    collider: true,
    colliderInset: 0.25,
  },
  {
    name: 'EB_TransformerPole_SE',
    url: '/models/coimbatore/props/prop-07-transformer-pole.glb',
    x: 22.6,
    y: SIDEWALK_TOP_Y,
    z: 15.4,
    rotY: Math.PI,
    collider: true,
    colliderInset: 0.25,
  },
];

// Arranged cleanly on the two authentic wooden snack-display tables flanking the Chai Shop doorway!
const FOOD_PLACEMENTS: readonly PlacementSpec[] = [
  // East Snack Display Table (x: 4.05..7.25, z: 4.05..4.91, top y = 0.785)
  {
    name: 'Food_GlassPastryCase',
    url: '/models/coimbatore/food/food-01-glass-pastry-case.glb',
    x: 5.9,
    y: SNACK_TABLE_TOP_Y,
    z: 4.48,
    rotY: 0,
    scale: 0.84,
  },
  {
    name: 'Food_SamosaTray',
    url: '/models/coimbatore/food/food-08-samosa-tray.glb',
    x: 5.02,
    y: SNACK_TABLE_TOP_Y,
    z: 4.62,
    rotY: 0.1,
  },
  {
    name: 'Food_JalebiGulabJamun',
    url: '/models/coimbatore/food/food-09-jalebi-gulab-jamun.glb',
    x: 5.02,
    y: SNACK_TABLE_TOP_Y,
    z: 4.25,
    rotY: -0.06,
  },
  {
    name: 'Food_GlassBiscuitJars',
    url: '/models/coimbatore/food/food-02-glass-biscuit-jars.glb',
    x: 6.72,
    y: SNACK_TABLE_TOP_Y,
    z: 4.26,
    rotY: 0,
    scale: 0.85,
  },
  {
    name: 'Food_BiscuitPlatesTrio',
    url: '/models/coimbatore/food/food-11-biscuit-plates-trio.glb',
    x: 6.7,
    y: SNACK_TABLE_TOP_Y,
    z: 4.62,
    rotY: 0.12,
    scale: 0.9,
  },
  {
    name: 'Food_HangingSnacks',
    url: '/models/coimbatore/food/food-03-hanging-snacks.glb',
    x: 5.0,
    y: 2.28,
    z: 5.72,
    rotY: 0,
  },
  // West Tiffin & Chai Counter Table (x: -5.27..-3.22, z: 4.05..4.91, top y = 0.785)
  {
    name: 'Food_TawaGriddle',
    url: '/models/coimbatore/food/food-06-tawa-griddle.glb',
    x: -4.72,
    y: SNACK_TABLE_TOP_Y,
    z: 4.4,
    rotY: 0.08,
  },
  {
    name: 'Food_MeduVadaPlate',
    url: '/models/coimbatore/food/food-04-medu-vada-plate.glb',
    x: -3.72,
    y: SNACK_TABLE_TOP_Y,
    z: 4.62,
    rotY: 0.1,
  },
  {
    name: 'Food_BunMaskaPlates',
    url: '/models/coimbatore/food/food-05-bun-maska-plates.glb',
    x: -3.72,
    y: SNACK_TABLE_TOP_Y,
    z: 4.28,
    rotY: -0.06,
  },
  {
    name: 'Food_EggCartons',
    url: '/models/coimbatore/food/food-07-egg-cartons.glb',
    x: -4.55,
    y: SNACK_TABLE_TOP_Y,
    z: 4.72,
    rotY: 0,
  },
  {
    name: 'Food_PaperwareSet',
    url: '/models/coimbatore/food/food-10-paperware-set.glb',
    x: 4.35,
    y: SNACK_TABLE_TOP_Y,
    z: 4.62,
    rotY: -0.1,
    scale: 0.85,
  },
  {
    name: 'Prop_BiscuitTinsJars',
    url: '/models/coimbatore/props/prop-10-biscuit-tins-jars.glb',
    x: 4.38,
    y: SNACK_TABLE_TOP_Y,
    z: 4.25,
    rotY: 0.05,
    scale: 0.85,
  },
];

const PARKED_VEHICLE_PLACEMENTS: readonly PlacementSpec[] = [
  // Iconic Tamil Nadu TVS XL Moped parked right outside the Chai Shop east curb
  {
    name: 'Parked_TvsXlMoped_Shop',
    url: '/models/coimbatore/vehicles/vehicle-tvs-xl-moped.glb',
    x: 8.6,
    y: -0.02,
    z: 7.05,
    rotY: Math.PI / 2 - 0.08,
    collider: true,
    colliderInset: 0.15,
  },
  // Classic Yellow-Black Coimbatore Auto Rickshaw waiting cleanly along curb (clear of crosswalk)
  {
    name: 'Parked_AutoRickshaw_East',
    url: '/models/coimbatore/vehicles/vehicle-auto-rickshaw.glb',
    x: 16.8,
    y: -0.02,
    z: 7.65,
    rotY: -Math.PI / 2,
    collider: true,
    colliderInset: 0.2,
  },
  // Cargo Auto (Piaggio Ape style) parked by Sri Murugan Provisions / Clock Tower
  {
    name: 'Parked_CargoAuto_Provisions',
    url: '/models/coimbatore/vehicles/vehicle-cargo-auto.glb',
    x: -60.5,
    y: -0.02,
    z: 7.4,
    rotY: Math.PI / 2,
    collider: true,
    colliderInset: 0.2,
  },
  // Cycle Rickshaw waiting near Kovai Bakery / Banyan Plaza
  {
    name: 'Parked_CycleRickshaw_Bakery',
    url: '/models/coimbatore/vehicles/vehicle-cycle-rickshaw.glb',
    x: -23.5,
    y: -0.02,
    z: 12.6,
    rotY: Math.PI / 2 + 0.06,
    collider: true,
    colliderInset: 0.2,
  },
  // Milk/Newspaper Delivery Bicycle leaning near the Chai Shop west side
  {
    name: 'Parked_DeliveryBicycle_Shop',
    url: '/models/coimbatore/vehicles/vehicle-delivery-bicycle.glb',
    x: -10.0,
    y: -0.02,
    z: 6.85,
    rotY: Math.PI / 2 + 0.14,
    collider: true,
    colliderInset: 0.1,
  },
  // Tata Ace Mini-Truck (Chai & Wholesale supply) parked outside Tea Warehouse
  {
    name: 'Parked_TataAceTruck_Warehouse',
    url: '/models/coimbatore/vehicles/vehicle-tata-ace-truck.glb',
    x: -72.5,
    y: -0.02,
    z: 7.55,
    rotY: Math.PI / 2,
    collider: true,
    colliderInset: 0.25,
  },
];

export class CoimbatoreWorldLayer {
  public readonly group = new THREE.Group();
  public readonly colliders: AabbCollider[] = [];

  private readonly baseStaticColliders: AabbCollider[] = [];
  private readonly collidersBySpec = new Map<string, AabbCollider[]>();
  private readonly loader = new GLTFLoader();
  private readonly gltfCache = new Map<string, Promise<GLTF | null>>();
  private readonly hangingScales: THREE.Object3D[] = [];
  private readonly chulhaFires: THREE.Object3D[] = [];
  private readonly nightEmissiveMats: { mat: THREE.MeshStandardMaterial; baseIntensity: number }[] = [];
  private readonly shopKeepers: StreetShopKeeperVisual[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly isLowPower: boolean;
  private disposed = false;
  private loadedCount = 0;
  private lastUpdateTSec = -1;

  constructor(
    parent: THREE.Group,
    isLowPower = false,
    onCollidersUpdated?: () => void,
  ) {
    this.isLowPower = isLowPower;
    this.group.name = 'CoimbatoreWorldLayer';
    parent.add(this.group);

    this.buildVerandaSnackTables(isLowPower);
    this.registerPreloadColliders();
    this.rebuildColliders();
    this.loadAllAsync(isLowPower, onCollidersUpdated);
  }

  private rebuildColliders(): void {
    this.colliders.length = 0;
    this.colliders.push(...this.baseStaticColliders);
    for (const boxes of this.collidersBySpec.values()) {
      this.colliders.push(...boxes);
    }
  }

  private static readonly KNOWN_MODEL_FOOTPRINTS: Record<string, [number, number]> = {
    '/models/coimbatore/buildings/dravidian-temple-shrine.glb': [5.2, 5.2],
    '/models/coimbatore/buildings/banyan-tree-plaza.glb': [9.2, 8.4],
    '/models/coimbatore/buildings/kovai-bakery-stall.glb': [10.6, 8.48],
    '/models/coimbatore/buildings/sri-murugan-provisions.glb': [9.8, 8.23],
    '/models/coimbatore/buildings/kovai-pazhamudir-fruits.glb': [10.4, 8.44],
    '/models/coimbatore/buildings/yadav-dhaba-stall.glb': [15.2, 10.57],
    '/models/coimbatore/houses/house-01-tiled-cottage.glb': [7.8, 7.2],
    '/models/coimbatore/houses/house-02-narrow-twostory.glb': [7.0, 8.2],
    '/models/coimbatore/houses/house-03-corner-carport.glb': [9.8, 9.2],
    '/models/coimbatore/houses/house-04-apartment-3story.glb': [9.2, 10.23],
    '/models/coimbatore/houses/house-05-pastel-peach.glb': [8.2, 7.6],
    '/models/coimbatore/vehicles/vehicle-tvs-xl-moped.glb': [0.91, 1.86],
    '/models/coimbatore/vehicles/vehicle-auto-rickshaw.glb': [1.55, 2.7],
    '/models/coimbatore/vehicles/vehicle-cargo-auto.glb': [1.74, 3.24],
    '/models/coimbatore/vehicles/vehicle-cycle-rickshaw.glb': [1.46, 2.74],
    '/models/coimbatore/vehicles/vehicle-delivery-bicycle.glb': [0.52, 1.86],
    '/models/coimbatore/vehicles/vehicle-tata-ace-truck.glb': [2.02, 4.44],
  };

  private buildUShopColliders(
    specName: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    rotY: number,
    inset: number,
  ): AabbCollider[] {
    const wX = maxX - minX;
    const wZ = maxZ - minZ;
    const fwdZ = Math.cos(rotY);
    if (Math.abs(fwdZ) <= 0.5 || wX <= 4 || wZ <= 4) {
      return [{ minX: minX + inset, maxX: maxX - inset, minZ: minZ + inset, maxZ: maxZ - inset }];
    }
    const rearWallDepth = Math.min(2.2, wZ * 0.28);
    const sideDepth = wZ * 0.88;
    const sideWallThick = specName === 'YadavDhabaStall' ? 1.65 : 1.15;
    if (fwdZ > 0) {
      return [
        { minX: minX + inset, maxX: maxX - inset, minZ: minZ + inset, maxZ: minZ + rearWallDepth },
        { minX: minX + inset, maxX: minX + inset + sideWallThick, minZ: minZ + inset, maxZ: minZ + sideDepth },
        { minX: maxX - inset - sideWallThick, maxX: maxX - inset, minZ: minZ + inset, maxZ: minZ + sideDepth },
      ];
    }
    return [
      { minX: minX + inset, maxX: maxX - inset, minZ: maxZ - rearWallDepth, maxZ: maxZ - inset },
      { minX: minX + inset, maxX: minX + inset + sideWallThick, minZ: maxZ - sideDepth, maxZ: maxZ - inset },
      { minX: maxX - inset - sideWallThick, maxX: maxX - inset, minZ: maxZ - sideDepth, maxZ: maxZ - inset },
    ];
  }

  private registerPreloadColliders(): void {
    // Banyan tree trunk collider so players walk under canopy without clipping through the trunk
    this.baseStaticColliders.push({ minX: -34.75, maxX: -32.05, minZ: 20.45, maxZ: 23.15 });

    for (const spec of [...BUILDING_PLACEMENTS, ...HOUSE_PLACEMENTS, ...PARKED_VEHICLE_PLACEMENTS]) {
      if (!spec.collider) continue;
      const dims = CoimbatoreWorldLayer.KNOWN_MODEL_FOOTPRINTS[spec.url];
      if (!dims) continue;
      const yaw = spec.rotY ?? 0;
      const absCos = Math.abs(Math.cos(yaw));
      const absSin = Math.abs(Math.sin(yaw));
      const wX = dims[0] * absCos + dims[1] * absSin;
      const wZ = dims[0] * absSin + dims[1] * absCos;
      const inset = spec.colliderInset ?? 0.2;
      const minX = spec.x - wX * 0.5;
      const maxX = spec.x + wX * 0.5;
      const minZ = spec.z - wZ * 0.5;
      const maxZ = spec.z + wZ * 0.5;
      if (spec.colliderMode === 'u_shop') {
        this.collidersBySpec.set(spec.name, this.buildUShopColliders(spec.name, minX, maxX, minZ, maxZ, yaw, inset));
      } else {
        this.collidersBySpec.set(spec.name, [
          { minX: minX + inset, maxX: maxX - inset, minZ: minZ + inset, maxZ: maxZ - inset },
        ]);
      }
    }
  }

  /**
   * Builds 2 clean teakwood snack display tables flanking the Chai Shop doorway
   * so all 11 authentic Indian food GLBs rest solidly with zero floating.
   */
  private buildVerandaSnackTables(isLowPower: boolean): void {
    const teakMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.72, metalness: 0.05 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2212, roughness: 0.64, metalness: 0.08 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xb93c28, roughness: 0.9 });
    this.disposableMats.push(teakMat, trimMat, clothMat);

    const makeTable = (cx: number, cz: number, width: number, depth: number) => {
      const g = new THREE.Group();
      g.name = `ChaiShopSnackTable_${cx > 0 ? 'East' : 'West'}`;
      const topH = 0.06;
      const topY = SNACK_TABLE_TOP_Y;
      const legH = topY - topH - VERANDA_TOP_Y;

      const topGeo = new THREE.BoxGeometry(width, topH, depth);
      const clothGeo = new THREE.BoxGeometry(width - 0.14, 0.008, depth - 0.12);
      const legGeo = new THREE.BoxGeometry(0.07, legH, 0.07);
      const apronGeo = new THREE.BoxGeometry(width - 0.16, 0.09, depth - 0.16);
      this.disposableGeos.push(topGeo, clothGeo, legGeo, apronGeo);

      const top = new THREE.Mesh(topGeo, teakMat);
      top.position.set(cx, topY - topH * 0.5, cz);
      top.castShadow = !isLowPower;
      top.receiveShadow = true;

      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(cx, topY + 0.002, cz);
      cloth.receiveShadow = true;

      const apron = new THREE.Mesh(apronGeo, trimMat);
      apron.position.set(cx, topY - topH - 0.05, cz);

      g.add(top, cloth, apron);
      const lx = width * 0.5 - 0.09;
      const lz = depth * 0.5 - 0.09;
      for (const sx of [-lx, lx]) {
        for (const sz of [-lz, lz]) {
          const leg = new THREE.Mesh(legGeo, trimMat);
          leg.position.set(cx + sx, VERANDA_TOP_Y + legH * 0.5, cz + sz);
          leg.castShadow = !isLowPower;
          leg.receiveShadow = true;
          g.add(leg);
        }
      }
      this.group.add(g);
      this.baseStaticColliders.push({
        minX: cx - width * 0.5,
        maxX: cx + width * 0.5,
        minZ: cz - depth * 0.5,
        maxZ: cz + depth * 0.5,
      });
    };

    // East snack display table (glass pastry case, samosa, jalebi, biscuit jars, paperware)
    makeTable(5.65, 4.48, 3.2, 0.86);
    // West tiffin & vada counter table (tawa griddle, medu vada, bun maska, egg cartons)
    makeTable(-4.25, 4.48, 2.05, 0.86);
  }

  private loadGltfCached(url: string): Promise<GLTF | null> {
    const existing = this.gltfCache.get(url);
    if (existing) return existing;
    const p = this.loader.loadAsync(url).catch((err) => {
      console.warn(`[CoimbatoreWorldLayer] Failed to load ${url}:`, err);
      return null;
    });
    this.gltfCache.set(url, p);
    return p;
  }

  private async placeOne(spec: PlacementSpec, isLowPower: boolean): Promise<void> {
    const gltf = await this.loadGltfCached(spec.url);
    if (!gltf || this.disposed) return;

    const root = new THREE.Group();
    root.name = spec.name;
    const clone = gltf.scene.clone(true);

    // Strip embedded punctual lights so WebGL shader uniforms stay within budget
    const toRemove: THREE.Object3D[] = [];
    clone.traverse((obj) => {
      if ((obj as THREE.Light).isLight) {
        toRemove.push(obj);
      }
    });
    for (const l of toRemove) l.parent?.remove(l);

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);

    let scale = spec.scale ?? 1;
    if (spec.targetHeight && size.y > 0.001) {
      scale = spec.targetHeight / size.y;
    } else if (spec.maxFootprint) {
      const fp = Math.max(size.x, size.z);
      if (fp > spec.maxFootprint && fp > 0.001) {
        scale = spec.maxFootprint / fp;
      }
    }

    clone.scale.multiplyScalar(scale);
    clone.updateMatrixWorld(true);
    box.setFromObject(clone);
    box.getCenter(center);

    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box.min.y;

    const cast = spec.castShadow ?? (!isLowPower && !spec.name.startsWith('Food_'));
    clone.traverse((obj) => {
      if (obj.name === 'Rig_Fruit_HangingScale') {
        this.hangingScales.push(obj);
      } else if (obj.name === 'Rig_Dhaba_ChulhaFire') {
        this.chulhaFires.push(obj);
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.envMapIntensity = 0.65;
              if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.15)) {
                this.nightEmissiveMats.push({
                  mat: m,
                  baseIntensity: Math.max(0.25, m.emissiveIntensity || 0.8),
                });
              }
            }
          }
        }
      }
    });

    root.add(clone);
    const placedY =
      spec.colliderMode === 'u_shop'
        ? sampleCityGroundElevation(spec.x, spec.z) - 0.01
        : spec.y;
    root.position.set(spec.x, placedY, spec.z);
    if (spec.rotY) root.rotation.y = spec.rotY;
    this.group.add(root);
    this.loadedCount++;

    if (spec.collider) {
      root.updateMatrixWorld(true);
      const wb = new THREE.Box3().setFromObject(root);
      const inset = spec.colliderInset ?? 0.2;
      const wX = wb.max.x - wb.min.x;
      const wZ = wb.max.z - wb.min.z;
      if (spec.colliderMode === 'u_shop') {
        this.collidersBySpec.set(
          spec.name,
          this.buildUShopColliders(spec.name, wb.min.x, wb.max.x, wb.min.z, wb.max.z, spec.rotY ?? 0, inset),
        );
      } else if (wX > inset * 2.2 && wZ > inset * 2.2) {
        this.collidersBySpec.set(spec.name, [
          {
            minX: wb.min.x + inset,
            maxX: wb.max.x - inset,
            minZ: wb.min.z + inset,
            maxZ: wb.max.z - inset,
          },
        ]);
      }
      this.rebuildColliders();
    }

    const keeperSpec = STREET_SHOP_KEEPERS[spec.name];
    if (keeperSpec) {
      root.updateMatrixWorld(true);
      const yaw = spec.rotY ?? 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const kx = spec.x + keeperSpec.localX * cosY + keeperSpec.localZ * sinY;
      const kz = spec.z - keeperSpec.localX * sinY + keeperSpec.localZ * cosY;

      _floorRay.set(new THREE.Vector3(kx, placedY + 1.4, kz), _downDir);
      const hits = _floorRay
        .intersectObject(clone, true)
        .filter((h) => h.point.y >= placedY - 0.05 && h.point.y <= placedY + 0.85);
      const floorY = hits.length > 0 ? hits[0].point.y : sampleCityGroundElevation(kx, kz) + 0.14;

      const kRoot = new THREE.Group();
      kRoot.name = `${spec.name}_Shopkeeper`;
      kRoot.position.set(kx, floorY, kz);
      kRoot.rotation.y = yaw;
      const articulatedChar = createArticulatedHuman({
        targetHeight: 1.7,
        seed: keeperSpec.seed,
      });
      articulatedChar.castShadow(!isLowPower);
      kRoot.add(articulatedChar.root);
      this.group.add(kRoot);

      // Warm interior stall lamp dome synced with evening glow
      const lampBulbMat = new THREE.MeshStandardMaterial({
        color: 0xffe4ad,
        emissive: 0xffb84d,
        emissiveIntensity: 1.15,
        roughness: 0.28,
      });
      const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
      this.disposableMats.push(lampBulbMat);
      this.disposableGeos.push(bulbGeo);
      const bulbMesh = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulbMesh.position.set(kx + sinY * 0.4, placedY + 2.68, kz + cosY * 0.4);
      this.group.add(bulbMesh);
      this.nightEmissiveMats.push({ mat: lampBulbMat, baseIntensity: 1.25 });

      // Counter/keeper blocker directly in front of keeper so visitors converse cleanly
      const counterZ = kz + cosY * 0.62;
      this.baseStaticColliders.push({
        minX: kx - 1.15,
        maxX: kx + 1.15,
        minZ: counterZ - 0.34,
        maxZ: counterZ + 0.34,
      });

      this.shopKeepers.push({
        worldX: kx,
        worldZ: kz,
        baseYaw: yaw,
        seed: keeperSpec.seed,
        coimbatoreUrl: pickCoimbatoreCharacterUrl(keeperSpec.charKey),
        root: kRoot,
        articulatedChar,
        coimbatoreChar: null,
      });

      // Populate the 4 Grand Ave GLB stalls with the provided 3D interior models
      const stallPropsGroup = new THREE.Group();
      stallPropsGroup.name = `${spec.name}_InteriorMerch`;
      stallPropsGroup.position.set(spec.x, floorY, spec.z);
      stallPropsGroup.rotation.y = yaw;
      this.group.add(stallPropsGroup);

      const cancelled = () => this.disposed;
      const pushStallLocalCollider = (lx: number, lz: number, hw: number, hd: number) => {
        const wx = spec.x + lx * cosY + lz * sinY;
        const wz = spec.z - lx * sinY + lz * cosY;
        this.baseStaticColliders.push({
          minX: wx - hw,
          maxX: wx + hw,
          minZ: wz - hd,
          maxZ: wz + hd,
        });
      };
      const mountStallInterior = (
        file: string,
        opts: { targetHeight?: number; targetMaxDim?: number; scale?: number; stripFloorSlab?: boolean },
        pos: readonly [number, number, number],
        rotY = 0,
        colliderHalfExtents?: readonly [number, number],
      ) => {
        mountCoimbatorePropGlb(
          stallPropsGroup,
          `/models/coimbatore/interiors/${file}`,
          opts,
          pos,
          rotY,
          cancelled,
        );
        if (colliderHalfExtents) {
          const rCos = Math.abs(Math.cos(yaw + rotY));
          const rSin = Math.abs(Math.sin(yaw + rotY));
          const hw = colliderHalfExtents[0] * rCos + colliderHalfExtents[1] * rSin;
          const hd = colliderHalfExtents[0] * rSin + colliderHalfExtents[1] * rCos;
          pushStallLocalCollider(pos[0], pos[2], hw, hd);
        }
      };

      if (spec.name === 'KovaiBakeryStall') {
        mountStallInterior('sweet-pastry-case.glb', { targetMaxDim: 2.1 }, [-1.35, 0.02, 0.55], 0, [1.0, 0.52]);
        mountStallInterior('fresh-bread-stand.glb', { targetMaxDim: 2.05 }, [-1.65, 0.02, -1.85], 0, [0.98, 0.42]);
        mountStallInterior('bakery-rack.glb', { targetMaxDim: 1.95 }, [1.75, 0.02, -1.65], 0, [0.65, 0.48]);
        mountStallInterior('bakery-snacks.glb', { targetMaxDim: 1.45 }, [1.55, 0.02, 0.75], -0.2, [0.7, 0.5]);
      } else if (spec.name === 'SriMuruganProvisions') {
        mountStallInterior('aisle-03-gondola.glb', { targetMaxDim: 2.35, stripFloorSlab: true }, [0.25, 0.02, -1.8], 0, [1.12, 0.55]);
        mountStallInterior('pantry-dry-goods.glb', { targetMaxDim: 1.9 }, [-2.1, 0.02, 0.65], Math.PI / 2, [0.92, 0.62]);
        mountStallInterior('dairy-beverages.glb', { targetMaxDim: 1.85, stripFloorSlab: true }, [2.1, 0.02, 0.9], -Math.PI / 2, [0.9, 0.7]);
      } else if (spec.name === 'KovaiPazhamudirFruits') {
        mountStallInterior('fresh-produce-stand.glb', { targetMaxDim: 2.45, stripFloorSlab: true }, [-1.45, 0.02, 1.05], 0, [1.18, 0.75]);
        mountStallInterior('dairy-beverages.glb', { targetMaxDim: 1.85, stripFloorSlab: true }, [1.85, 0.02, 1.1], -Math.PI / 2, [0.9, 0.7]);
      } else if (spec.name === 'YadavDhabaStall') {
        mountStallInterior('sweet-shop-cabinet.glb', { targetMaxDim: 2.4 }, [-2.15, 0.02, -0.85], Math.PI / 2, [1.15, 0.48]);
        mountStallInterior('bakery-snacks.glb', { targetMaxDim: 1.55 }, [1.65, 0.02, -0.85], 0, [0.75, 0.52]);
        mountStallInterior('dairy-beverages.glb', { targetMaxDim: 1.85, stripFloorSlab: true }, [2.65, 0.02, 0.85], -Math.PI / 2, [0.9, 0.7]);
      }
      this.rebuildColliders();
    }
  }

  private async loadAllAsync(isLowPower: boolean, onCollidersUpdated?: () => void): Promise<void> {
    // Wait for hero Chai Adda shop Wave 0 before streaming surrounding world GLBs
    await waitForHeroAssetsReady();
    if (this.disposed) return;

    const runBatched = async (specs: PlacementSpec[], chunkSize: number, pauseMs: number) => {
      for (let i = 0; i < specs.length; i += chunkSize) {
        if (this.disposed) return;
        await Promise.all(specs.slice(i, i + chunkSize).map((s) => this.placeOne(s, isLowPower)));
        if (!this.disposed) {
          onCollidersUpdated?.();
        }
        if (pauseMs > 0 && i + chunkSize < specs.length) {
          await new Promise((r) => setTimeout(r, pauseMs));
        }
      }
    };

    // Sub-wave A: Hero veranda snack tables right in front of Title Screen
    await runBatched([...FOOD_PLACEMENTS], 4, 10);
    if (this.disposed) return;

    // Sub-wave B: Grand Ave landmarks, street shops, props & parked vehicles
    await runBatched(
      [...BUILDING_PLACEMENTS, ...STREET_PROP_PLACEMENTS, ...PARKED_VEHICLE_PLACEMENTS],
      4,
      16,
    );
    if (!this.disposed) {
      onCollidersUpdated?.();
    }

    // Sub-wave C: Residential houses streamed smoothly in small chunks
    await runBatched([...HOUSE_PLACEMENTS], 3, 20);
    if (!this.disposed) {
      onCollidersUpdated?.();
    }
  }

  public update(tSec: number, sunElevation: number, playerX = 0, playerZ = 6.75): void {
    const dt = this.lastUpdateTSec < 0 ? 0.016 : Math.min(0.05, Math.max(0, tSec - this.lastUpdateTSec));
    this.lastUpdateTSec = tSec;

    // Gentle breeze sway on Pazhamudir hanging fruit scale
    for (let i = 0; i < this.hangingScales.length; i++) {
      this.hangingScales[i].rotation.z = Math.sin(tSec * 1.4 + i) * 0.055;
    }

    // Live warm ember flicker on Yadav Dhaba chulha fire
    for (let i = 0; i < this.chulhaFires.length; i++) {
      const s = 0.92 + Math.sin(tSec * 13 + i * 2) * 0.1 + Math.cos(tSec * 23) * 0.06;
      this.chulhaFires[i].scale.set(1, s, 1);
    }

    // Warm nighttime lamp/sign glow across Coimbatore shops & temples
    const nightBoost = sunElevation < 0.24 ? THREE.MathUtils.clamp((0.24 - sunElevation) / 0.28, 0, 1) : 0;
    const targetMult = 0.45 + nightBoost * 1.35;
    for (let i = 0; i < this.nightEmissiveMats.length; i++) {
      const entry = this.nightEmissiveMats[i];
      entry.mat.emissiveIntensity = entry.baseIntensity * targetMult;
    }

    // Animated Coimbatore street-shop keepers welcoming nearby players
    for (let i = 0; i < this.shopKeepers.length; i++) {
      const sk = this.shopKeepers[i];
      const dist = Math.hypot(playerX - sk.worldX, playerZ - sk.worldZ);
      const visible = dist < 44;
      sk.root.visible = visible;
      if (!visible) continue;

      if (!sk.coimbatoreChar && dist < 36) {
        const kovai = tryInstantiateCoimbatoreHuman(sk.coimbatoreUrl, {
          targetHeight: 1.7,
          castShadow: !this.isLowPower,
        });
        if (kovai) {
          sk.coimbatoreChar = kovai;
          sk.root.add(kovai.root);
        }
      }
      const useKovai = sk.coimbatoreChar !== null;
      if (sk.coimbatoreChar) sk.coimbatoreChar.root.visible = useKovai;
      sk.articulatedChar.root.visible = !useKovai;

      const targetYaw = dist < 4.8 ? Math.atan2(playerX - sk.worldX, playerZ - sk.worldZ) : sk.baseYaw;
      const yawDiff = Math.atan2(
        Math.sin(targetYaw - sk.root.rotation.y),
        Math.cos(targetYaw - sk.root.rotation.y),
      );
      sk.root.rotation.y += yawDiff * 0.08;

      if (useKovai && sk.coimbatoreChar) {
        sk.coimbatoreChar.play(dist < 4.8 ? 'Wave' : 'Idle', 0.28);
        sk.coimbatoreChar.update(dt);
      } else {
        animateArticulatedHuman(sk.articulatedChar, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          workingAction: 'serve',
          talking: dist < 4.8,
          seed: sk.seed,
        });
      }
    }
  }

  public getLoadedCount(): number {
    return this.loadedCount;
  }

  public dispose(): void {
    this.disposed = true;
    for (const sk of this.shopKeepers) sk.coimbatoreChar?.dispose();
    this.shopKeepers.length = 0;
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.disposableGeos.length = 0;
    this.disposableMats.length = 0;
    this.hangingScales.length = 0;
    this.chulhaFires.length = 0;
    this.nightEmissiveMats.length = 0;
  }
}
