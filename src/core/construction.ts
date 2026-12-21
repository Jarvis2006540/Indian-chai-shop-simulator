import type { GameManager } from './Services';

export type EquipmentCategory =
  | 'Cooking'
  | 'Beverage'
  | 'Cooling'
  | 'Sanitation'
  | 'Storage'
  | 'Counter'
  | 'Furniture'
  | 'Decor';

export type EquipmentBlueprintId =
  | 'eq_gas_stove'
  | 'eq_tea_boiler'
  | 'eq_milk_boiler'
  | 'eq_refrigerator'
  | 'eq_dishwasher'
  | 'eq_water_filter'
  | 'eq_storage_rack'
  | 'eq_prep_counter'
  | 'eq_cash_register'
  | 'eq_seating_table'
  | 'eq_brass_lamp'
  | 'eq_wall_decor';

export type ShopTierId =
  | 'roadside_stall'
  | 'small_tea_shop'
  | 'chai_cafe'
  | 'premium_restaurant'
  | 'chai_empire';

export type SignboardThemeId = 'kovai_brass' | 'emerald_heritage' | 'terracotta_modern' | 'royal_gold';
export type LightingPresetId = 'warm_kadai' | 'cafe_amber' | 'festival_glow' | 'daylight_crisp';

export interface EquipmentBlueprint {
  id: EquipmentBlueprintId;
  name: string;
  category: EquipmentCategory;
  cost: number;
  upgradeBaseCost: number;
  repairCostPerMissing50: number;
  footprintW: number; // meters along X (before rotation)
  footprintD: number; // meters along Z (before rotation)
  gridSnap: number; // 0.5m grid
  minShopTierIndex: number; // 0..4
  durabilityLossPerHour: number;
  effects: {
    cookSpeedBonus?: number;
    capacityBonus?: number;
    cleanlinessBonus?: number;
    seatingSeats?: number;
    comfortScore?: number;
    qualityBonus?: number;
    checkoutSpeedBonus?: number;
  };
  description: string;
  accentColor: string;
}

export interface PlacedEquipmentInstance {
  instanceId: string;
  blueprintId: EquipmentBlueprintId;
  x: number;
  z: number;
  floorY?: number;
  rotationDeg: 0 | 90 | 180 | 270;
  level: number; // 1..3
  durability: number; // 0..100
  isBroken: boolean;
  placedOnDay: number;
}

export interface ShopTierDefinition {
  id: ShopTierId;
  index: number;
  title: string;
  upgradeCost: number;
  minReputation: number;
  minOrdersServed: number;
  maxPlacedEquipment: number;
  maxSeats: number;
  trafficBonusPct: number;
  comfortBase: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  summary: string;
}

export interface ShopBrandingConfig {
  shopName: string;
  tagline: string;
  signboardTheme: SignboardThemeId;
  lightingPreset: LightingPresetId;
}

export interface PlacementValidationResult {
  valid: boolean;
  snappedX: number;
  snappedZ: number;
  reason: string;
}

export interface ConstructionGameplayBonuses {
  cookSpeedMultiplier: number;
  storageCapacityBonus: number;
  cleanlinessBonus: number;
  extraSeats: number;
  seatingComfortScore: number; // 0..100
  drinkQualityBonus: number;
  checkoutTipBonus: number;
  brokenCount: number;
  activeEquipmentCount: number;
}

export interface ConstructionSaveData {
  tierIndex: number;
  branding: ShopBrandingConfig;
  placed: PlacedEquipmentInstance[];
}

export const SHOP_TIERS: readonly ShopTierDefinition[] = [
  {
    id: 'roadside_stall',
    index: 0,
    title: 'Roadside Chai Stall',
    upgradeCost: 0,
    minReputation: 0,
    minOrdersServed: 0,
    maxPlacedEquipment: 6,
    maxSeats: 4,
    trafficBonusPct: 0,
    comfortBase: 52,
    bounds: { minX: -6.2, maxX: 6.5, minZ: -4.2, maxZ: 5.2 },
    summary: 'Flagship Kovai Chai Adda shop with L-counter, tea tables, and sunny veranda.',
  },
  {
    id: 'small_tea_shop',
    index: 1,
    title: 'Small Tea Shop',
    upgradeCost: 1400,
    minReputation: 55,
    minOrdersServed: 5,
    maxPlacedEquipment: 10,
    maxSeats: 7,
    trafficBonusPct: 12,
    comfortBase: 64,
    bounds: { minX: -6.5, maxX: 6.8, minZ: -4.4, maxZ: 5.2 },
    summary: 'Expanded Chai Adda floor with extra prep stations and veranda seating.',
  },
  {
    id: 'chai_cafe',
    index: 2,
    title: 'Chai Cafe',
    upgradeCost: 3200,
    minReputation: 68,
    minOrdersServed: 15,
    maxPlacedEquipment: 15,
    maxSeats: 11,
    trafficBonusPct: 26,
    comfortBase: 76,
    bounds: { minX: -6.8, maxX: 7.0, minZ: -4.6, maxZ: 5.4 },
    summary: 'Modern brass-and-teak café with water filtration, milk boilers & warm lighting.',
  } as ShopTierDefinition,
  {
    id: 'premium_restaurant',
    index: 3,
    title: 'Premium Restaurant',
    upgradeCost: 6500,
    minReputation: 80,
    minOrdersServed: 32,
    maxPlacedEquipment: 22,
    maxSeats: 16,
    trafficBonusPct: 42,
    comfortBase: 86,
    bounds: { minX: -7.0, maxX: 7.2, minZ: -4.8, maxZ: 5.5 },
    summary: 'Heritage Kovai tea house attracting connoisseurs and high tips.',
  },
  {
    id: 'chai_empire',
    index: 4,
    title: 'Chai Empire',
    upgradeCost: 12000,
    minReputation: 90,
    minOrdersServed: 60,
    maxPlacedEquipment: 30,
    maxSeats: 24,
    trafficBonusPct: 60,
    comfortBase: 95,
    bounds: { minX: -7.2, maxX: 7.5, minZ: -5.0, maxZ: 5.5 },
    summary: 'Flagship Kovai Nagar Chai Adda institution with full automation and citywide renown.',
  },
];

export const EQUIPMENT_CATALOG: readonly EquipmentBlueprint[] = [
  {
    id: 'eq_gas_stove',
    name: 'Commercial Dual-Burner Gas Stove',
    category: 'Cooking',
    cost: 620,
    upgradeBaseCost: 340,
    repairCostPerMissing50: 85,
    footprintW: 0.9,
    footprintD: 0.65,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 3.2,
    effects: { cookSpeedBonus: 0.18 },
    description: 'High-BTU brass burner array boosting batch boil & Tea Master prep speed (+18% per tier).',
    accentColor: '#e07a32',
  },
  {
    id: 'eq_tea_boiler',
    name: 'Heritage Brass Tea Boiler',
    category: 'Beverage',
    cost: 780,
    upgradeBaseCost: 420,
    repairCostPerMissing50: 100,
    footprintW: 0.7,
    footprintD: 0.7,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 2.8,
    effects: { cookSpeedBonus: 0.14, qualityBonus: 5 },
    description: 'Pressurized copper-core decoction boiler raising tea aroma & brew speed.',
    accentColor: '#d9a441',
  },
  {
    id: 'eq_milk_boiler',
    name: 'Double-Jacket Milk Boiler',
    category: 'Beverage',
    cost: 680,
    upgradeBaseCost: 360,
    repairCostPerMissing50: 90,
    footprintW: 0.65,
    footprintD: 0.65,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 2.6,
    effects: { qualityBonus: 7, cookSpeedBonus: 0.08 },
    description: 'Prevents scorching and yields velvety froth for Badam Milk, Masala & Filter Coffee.',
    accentColor: '#e9dec9',
  },
  {
    id: 'eq_refrigerator',
    name: 'Glass-Door Dairy Refrigerator',
    category: 'Cooling',
    cost: 890,
    upgradeBaseCost: 450,
    repairCostPerMissing50: 120,
    footprintW: 0.9,
    footprintD: 0.75,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 1.9,
    effects: { capacityBonus: 15, qualityBonus: 4 },
    description: 'Chills extra Nilgiri dairy crates, cutting spoilage and boosting cold-stock capacity.',
    accentColor: '#76b5c5',
  },
  {
    id: 'eq_dishwasher',
    name: 'Steam Glass & Cup Dishwasher',
    category: 'Sanitation',
    cost: 950,
    upgradeBaseCost: 480,
    repairCostPerMissing50: 130,
    footprintW: 0.85,
    footprintD: 0.7,
    gridSnap: 0.5,
    minShopTierIndex: 1,
    durabilityLossPerHour: 2.5,
    effects: { cleanlinessBonus: 12 },
    description: 'Sanitizes cutting glasses automatically, raising shop hygiene & cleanliness ratings.',
    accentColor: '#69c9b4',
  },
  {
    id: 'eq_water_filter',
    name: 'Siruvani UV+RO Water Filter',
    category: 'Sanitation',
    cost: 540,
    upgradeBaseCost: 290,
    repairCostPerMissing50: 70,
    footprintW: 0.55,
    footprintD: 0.45,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 1.5,
    effects: { qualityBonus: 8, cleanlinessBonus: 5 },
    description: 'Soft Siruvani-grade water elevates tea taste scores on every served cup.',
    accentColor: '#4fa3d1',
  },
  {
    id: 'eq_storage_rack',
    name: 'Teak & Steel Dry Storage Rack',
    category: 'Storage',
    cost: 420,
    upgradeBaseCost: 240,
    repairCostPerMissing50: 45,
    footprintW: 1.1,
    footprintD: 0.55,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 0.6,
    effects: { capacityBonus: 20 },
    description: 'Heavy-duty spice & tea-sack shelving adding +20 bulk storage headroom.',
    accentColor: '#8d5b34',
  },
  {
    id: 'eq_prep_counter',
    name: 'Granite Preparation Counter',
    category: 'Counter',
    cost: 560,
    upgradeBaseCost: 300,
    repairCostPerMissing50: 60,
    footprintW: 1.2,
    footprintD: 0.7,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 0.8,
    effects: { cookSpeedBonus: 0.1, cleanlinessBonus: 4 },
    description: 'Additional stainless-trimmed prep station for spice crushing and parcel packing.',
    accentColor: '#66757f',
  },
  {
    id: 'eq_cash_register',
    name: 'Digital Billing & UPI Cash Register',
    category: 'Counter',
    cost: 640,
    upgradeBaseCost: 320,
    repairCostPerMissing50: 80,
    footprintW: 0.6,
    footprintD: 0.5,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 1.4,
    effects: { checkoutSpeedBonus: 3 },
    description: 'Instant QR/cash checkout cuts queue friction and boosts customer tips (+₹3/order).',
    accentColor: '#4a8c7b',
  },
  {
    id: 'eq_seating_table',
    name: 'Teak Kadai Table & 2 Benches',
    category: 'Furniture',
    cost: 380,
    upgradeBaseCost: 220,
    repairCostPerMissing50: 40,
    footprintW: 1.1,
    footprintD: 1.0,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 0.9,
    effects: { seatingSeats: 2, comfortScore: 9 },
    description: 'Adds 2 physical customer seats and boosts shop seating comfort ratings.',
    accentColor: '#9b6338',
  },
  {
    id: 'eq_brass_lamp',
    name: 'Handcrafted Brass Pendant Lamp',
    category: 'Decor',
    cost: 290,
    upgradeBaseCost: 180,
    repairCostPerMissing50: 35,
    footprintW: 0.5,
    footprintD: 0.5,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 0.7,
    effects: { comfortScore: 7 },
    description: 'Warm heritage Kovai brass lantern creating inviting evening café ambience.',
    accentColor: '#f2c15a',
  },
  {
    id: 'eq_wall_decor',
    name: 'Chettinad Brass & Kolam Planter',
    category: 'Decor',
    cost: 240,
    upgradeBaseCost: 150,
    repairCostPerMissing50: 30,
    footprintW: 0.6,
    footprintD: 0.6,
    gridSnap: 0.5,
    minShopTierIndex: 0,
    durabilityLossPerHour: 0.4,
    effects: { comfortScore: 6, cleanlinessBonus: 3 },
    description: 'Areca palm in hammered brass urli enhancing ambience and guest reviews.',
    accentColor: '#3c8a66',
  },
];

// Core existing Chai Adda shop obstacles that construction placement must NEVER overlap
const RESERVED_ZONES: readonly { minX: number; maxX: number; minZ: number; maxZ: number; label: string }[] = [
  { minX: -6.45, maxX: -0.75, minZ: -3.45, maxZ: 0.45, label: 'Existing L-Counter & Brew Station' },
  { minX: -0.45, maxX: 1.55, minZ: -0.35, maxZ: 5.4, label: 'Main Entrance Doorway Aisle' },
  { minX: -6.8, maxX: -0.8, minZ: -5.4, maxZ: -4.1, label: 'Rear Prep Bench & Dairy Fridge' },
];

export class ConstructionSystem {
  private readonly gm: GameManager;
  private tierIndex = 0;
  private branding: ShopBrandingConfig = {
    shopName: 'KOVAI BRASS CHAI',
    tagline: 'Coimbatore · Est. 1998 · Siruvani Brew',
    signboardTheme: 'kovai_brass',
    lightingPreset: 'warm_kadai',
  };
  private placed: PlacedEquipmentInstance[] = [];
  private instanceSeq = 1;

  // Active 3D Construction Mode State
  private buildModeBlueprintId: EquipmentBlueprintId | null = null;
  private buildModeRotation: 0 | 90 | 180 | 270 = 0;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public reset(): void {
    this.tierIndex = 0;
    this.branding = {
      shopName: 'KOVAI BRASS CHAI',
      tagline: 'Coimbatore · Est. 1998 · Siruvani Brew',
      signboardTheme: 'kovai_brass',
      lightingPreset: 'warm_kadai',
    };
    this.placed = [];
    this.instanceSeq = 1;
    this.buildModeBlueprintId = null;
    this.buildModeRotation = 0;
  }

  public getCatalog(): readonly EquipmentBlueprint[] {
    return EQUIPMENT_CATALOG;
  }

  public getBlueprint(id: EquipmentBlueprintId): EquipmentBlueprint {
    return EQUIPMENT_CATALOG.find((b) => b.id === id) ?? EQUIPMENT_CATALOG[0];
  }

  public getShopTiers(): readonly ShopTierDefinition[] {
    return SHOP_TIERS;
  }

  public getCurrentTier(): ShopTierDefinition {
    return SHOP_TIERS[this.tierIndex] ?? SHOP_TIERS[0];
  }

  public getNextTier(): ShopTierDefinition | null {
    return SHOP_TIERS[this.tierIndex + 1] ?? null;
  }

  public getBranding(): ShopBrandingConfig {
    return { ...this.branding };
  }

  public getPlacedEquipment(): readonly PlacedEquipmentInstance[] {
    return this.placed;
  }

  public getBuildModeState(): {
    active: boolean;
    blueprintId: EquipmentBlueprintId | null;
    blueprint: EquipmentBlueprint | null;
    rotationDeg: 0 | 90 | 180 | 270;
  } {
    return {
      active: this.buildModeBlueprintId !== null,
      blueprintId: this.buildModeBlueprintId,
      blueprint: this.buildModeBlueprintId ? this.getBlueprint(this.buildModeBlueprintId) : null,
      rotationDeg: this.buildModeRotation,
    };
  }

  public enterBuildMode(blueprintId: EquipmentBlueprintId): { ok: boolean; message: string } {
    const bp = this.getBlueprint(blueprintId);
    const tier = this.getCurrentTier();
    if (bp.minShopTierIndex > tier.index) {
      const req = SHOP_TIERS[bp.minShopTierIndex];
      return { ok: false, message: `Requires ${req?.title ?? 'higher shop tier'} to build ${bp.name}.` };
    }
    if (this.placed.length >= tier.maxPlacedEquipment) {
      return {
        ok: false,
        message: `Equipment limit reached (${tier.maxPlacedEquipment}). Expand shop to add more.`,
      };
    }
    this.buildModeBlueprintId = blueprintId;
    this.buildModeRotation = 0;
    return { ok: true, message: `Construction preview active for ${bp.name}. Aim at floor & click to place, R to rotate.` };
  }

  public exitBuildMode(): void {
    this.buildModeBlueprintId = null;
  }

  public rotateBuildPreview(): 0 | 90 | 180 | 270 {
    const next = ((this.buildModeRotation + 90) % 360) as 0 | 90 | 180 | 270;
    this.buildModeRotation = next;
    return next;
  }

  public validatePlacement(
    blueprintId: EquipmentBlueprintId,
    rawX: number,
    rawZ: number,
    rotationDeg: 0 | 90 | 180 | 270,
    ignoreInstanceId?: string,
    floorY = 0,
  ): PlacementValidationResult {
    const bp = this.getBlueprint(blueprintId);
    const tier = this.getCurrentTier();
    const snap = bp.gridSnap || 0.5;
    const snappedX = Math.round(rawX / snap) * snap;
    const snappedZ = Math.round(rawZ / snap) * snap;

    const rotated = rotationDeg === 90 || rotationDeg === 270;
    const halfW = (rotated ? bp.footprintD : bp.footprintW) / 2;
    const halfD = (rotated ? bp.footprintW : bp.footprintD) / 2;

    if (floorY >= 1.5) {
      return { valid: false, snappedX, snappedZ, reason: 'Chai Adda is a single-story shop — place items on the main floor or veranda.' };
    }

    const activeBounds = {
      minX: Math.min(tier.bounds.minX, -6.5),
      maxX: Math.max(tier.bounds.maxX, 7.2),
      minZ: Math.min(tier.bounds.minZ, -5.0),
      maxZ: Math.max(tier.bounds.maxZ, 5.5),
    };

    if (
      snappedX - halfW < activeBounds.minX ||
      snappedX + halfW > activeBounds.maxX ||
      snappedZ - halfD < activeBounds.minZ ||
      snappedZ + halfD > activeBounds.maxZ
    ) {
      return { valid: false, snappedX, snappedZ, reason: 'Outside buildable shop floor area.' };
    }

    for (const zone of RESERVED_ZONES) {
      if (
        snappedX + halfW > zone.minX &&
        snappedX - halfW < zone.maxX &&
        snappedZ + halfD > zone.minZ &&
        snappedZ - halfD < zone.maxZ
      ) {
        return { valid: false, snappedX, snappedZ, reason: `Blocked by ${zone.label}.` };
      }
    }

    for (const existing of this.placed) {
      if (ignoreInstanceId && existing.instanceId === ignoreInstanceId) continue;
      if (Math.abs((existing.floorY ?? 0) - floorY) > 1.5) continue;
      const ebp = this.getBlueprint(existing.blueprintId);
      const eRot = existing.rotationDeg === 90 || existing.rotationDeg === 270;
      const eHalfW = (eRot ? ebp.footprintD : ebp.footprintW) / 2 + 0.08;
      const eHalfD = (eRot ? ebp.footprintW : ebp.footprintD) / 2 + 0.08;
      if (
        snappedX + halfW > existing.x - eHalfW &&
        snappedX - halfW < existing.x + eHalfW &&
        snappedZ + halfD > existing.z - eHalfD &&
        snappedZ - halfD < existing.z + eHalfD
      ) {
        return { valid: false, snappedX, snappedZ, reason: `Collides with placed ${ebp.name}.` };
      }
    }

    return { valid: true, snappedX, snappedZ, reason: 'Valid placement — click to confirm purchase.' };
  }

  public purchaseAndPlace(
    blueprintId: EquipmentBlueprintId,
    rawX: number,
    rawZ: number,
    rotationDeg: 0 | 90 | 180 | 270,
    floorY = 0,
  ): { ok: boolean; message: string; instance?: PlacedEquipmentInstance } {
    const bp = this.getBlueprint(blueprintId);
    const tier = this.getCurrentTier();

    if (bp.minShopTierIndex > tier.index) {
      return { ok: false, message: `Upgrade shop tier first to unlock ${bp.name}.` };
    }
    if (this.placed.length >= tier.maxPlacedEquipment) {
      return { ok: false, message: `Shop equipment limit (${tier.maxPlacedEquipment}) reached.` };
    }

    const check = this.validatePlacement(blueprintId, rawX, rawZ, rotationDeg, undefined, floorY);
    if (!check.valid) {
      return { ok: false, message: check.reason };
    }

    if (!this.gm.economy.canAfford(bp.cost)) {
      return { ok: false, message: `Need ₹${bp.cost} to purchase ${bp.name}.` };
    }

    const clock = this.gm.time.getSnapshot();
    const debited = this.gm.economy.debit(
      bp.cost,
      `Equipment Purchase: ${bp.name}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    if (!debited) {
      return { ok: false, message: `Payment failed for ${bp.name}.` };
    }

    const inst: PlacedEquipmentInstance = {
      instanceId: `eq_inst_${this.instanceSeq++}`,
      blueprintId,
      x: check.snappedX,
      z: check.snappedZ,
      floorY,
      rotationDeg,
      level: 1,
      durability: 100,
      isBroken: false,
      placedOnDay: clock.day,
    };
    this.placed.push(inst);
    this.gm.progression.addXp(25, `Installed ${bp.name}`);
    this.buildModeBlueprintId = null;

    return { ok: true, message: `Installed ${bp.name} (₹${bp.cost})!`, instance: inst };
  }

  /**
   * Finds a guaranteed valid grid spot for quick-place directly from the Equipment Store modal.
   */
  public findAutoSpot(blueprintId: EquipmentBlueprintId): { x: number; z: number } | null {
    const preferred: [number, number][] = [
      [-2.0, 2.0],
      [2.5, 2.0],
      [-2.5, 2.5],
      [2.5, 3.0],
      [-3.5, 2.5],
      [3.5, 2.5],
      [2.5, -2.5],
      [4.5, -2.5],
      [-4.5, 2.0],
      [4.5, 2.0],
      [-2.0, 4.0],
      [2.5, 4.0],
    ];
    for (const [x, z] of preferred) {
      if (this.validatePlacement(blueprintId, x, z, 0).valid) {
        return { x, z };
      }
    }
    const tier = this.getCurrentTier();
    for (let z = tier.bounds.maxZ - 0.5; z >= tier.bounds.minZ + 0.5; z -= 0.5) {
      for (let x = tier.bounds.minX + 0.5; x <= tier.bounds.maxX - 0.5; x += 0.5) {
        if (this.validatePlacement(blueprintId, x, z, 0).valid) {
          return { x, z };
        }
      }
    }
    return null;
  }

  public rotatePlacedEquipment(instanceId: string): { ok: boolean; message: string } {
    const inst = this.placed.find((p) => p.instanceId === instanceId);
    if (!inst) return { ok: false, message: 'Equipment not found.' };
    const nextRot = ((inst.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
    const check = this.validatePlacement(inst.blueprintId, inst.x, inst.z, nextRot, inst.instanceId, inst.floorY ?? 0);
    if (!check.valid) {
      return { ok: false, message: `Cannot rotate in place: ${check.reason}` };
    }
    inst.rotationDeg = nextRot;
    return { ok: true, message: `Rotated to ${nextRot}°.` };
  }

  public removePlacedEquipment(instanceId: string): { ok: boolean; refund: number; message: string } {
    const idx = this.placed.findIndex((p) => p.instanceId === instanceId);
    if (idx < 0) return { ok: false, refund: 0, message: 'Equipment not found.' };
    const [removed] = this.placed.splice(idx, 1);
    const bp = this.getBlueprint(removed.blueprintId);
    const refund = Math.round(bp.cost * 0.55 * (removed.durability / 100));
    const clock = this.gm.time.getSnapshot();
    if (refund > 0) {
      this.gm.economy.credit(refund, `Equipment Salvage: ${bp.name}`, clock.day, clock.formattedTime, 'Other');
    }
    return { ok: true, refund, message: `Removed ${bp.name} (salvaged ₹${refund}).` };
  }

  public upgradePlacedEquipment(instanceId: string): { ok: boolean; message: string } {
    const inst = this.placed.find((p) => p.instanceId === instanceId);
    if (!inst) return { ok: false, message: 'Equipment not found.' };
    if (inst.level >= 3) return { ok: false, message: 'Already at Max Level (Lv.3).' };
    const bp = this.getBlueprint(inst.blueprintId);
    const cost = Math.round(bp.upgradeBaseCost * inst.level);
    if (!this.gm.economy.canAfford(cost)) {
      return { ok: false, message: `Need ₹${cost} to upgrade ${bp.name}.` };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      cost,
      `Equipment Upgrade: ${bp.name} Lv.${inst.level + 1}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    inst.level += 1;
    inst.durability = 100;
    inst.isBroken = false;
    this.gm.progression.addXp(30, `Upgraded ${bp.name} to Lv.${inst.level}`);
    return { ok: true, message: `${bp.name} upgraded to Lv.${inst.level} & fully serviced!` };
  }

  public getRepairCost(instanceId: string): number {
    const inst = this.placed.find((p) => p.instanceId === instanceId);
    if (!inst) return 0;
    const missing = Math.max(0, 100 - inst.durability);
    if (missing <= 1) return 0;
    const bp = this.getBlueprint(inst.blueprintId);
    return Math.max(25, Math.round((missing / 50) * bp.repairCostPerMissing50));
  }

  public repairEquipment(instanceId: string): { ok: boolean; cost: number; message: string } {
    const inst = this.placed.find((p) => p.instanceId === instanceId);
    if (!inst) return { ok: false, cost: 0, message: 'Equipment not found.' };
    const cost = this.getRepairCost(instanceId);
    if (cost <= 0) return { ok: false, cost: 0, message: 'Already at 100% durability.' };
    if (!this.gm.economy.canAfford(cost)) {
      return { ok: false, cost, message: `Need ₹${cost} to repair.` };
    }
    const bp = this.getBlueprint(inst.blueprintId);
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      cost,
      `Equipment Repair: ${bp.name}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    inst.durability = 100;
    inst.isBroken = false;
    return { ok: true, cost, message: `Repaired ${bp.name} to 100% durability (₹${cost}).` };
  }

  public expandShopTier(cumulativeOrdersServed: number): { ok: boolean; message: string } {
    const next = this.getNextTier();
    if (!next) return { ok: false, message: 'Already at pinnacle Chai Empire tier!' };

    const rep = this.gm.progression.getSnapshot().reputation;
    if (rep < next.minReputation) {
      return { ok: false, message: `Requires ${next.minReputation} Reputation (currently ${rep}).` };
    }
    if (cumulativeOrdersServed < next.minOrdersServed) {
      return {
        ok: false,
        message: `Requires ${next.minOrdersServed} served orders (currently ${cumulativeOrdersServed}).`,
      };
    }
    if (!this.gm.economy.canAfford(next.upgradeCost)) {
      return { ok: false, message: `Requires ₹${next.upgradeCost.toLocaleString('en-IN')} for ${next.title}.` };
    }

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      next.upgradeCost,
      `Shop Expansion: ${next.title}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    this.tierIndex = next.index;
    this.gm.progression.addXp(120, `Expanded to ${next.title}`);
    this.gm.progression.adjustReputation(5);
    return { ok: true, message: `Congratulations! Shop expanded to ${next.title}!` };
  }

  public updateBranding(partial: Partial<ShopBrandingConfig>): ShopBrandingConfig {
    if (partial.shopName !== undefined) {
      const cleaned = partial.shopName.trim().slice(0, 28);
      if (cleaned.length >= 2) this.branding.shopName = cleaned;
    }
    if (partial.tagline !== undefined) {
      const cleaned = partial.tagline.trim().slice(0, 44);
      if (cleaned.length >= 2) this.branding.tagline = cleaned;
    }
    if (partial.signboardTheme) this.branding.signboardTheme = partial.signboardTheme;
    if (partial.lightingPreset) this.branding.lightingPreset = partial.lightingPreset;
    return this.getBranding();
  }

  /**
   * Live durability wear during shop operation. Returns newly broken equipment names.
   */
  public update(realDt: number): { newlyBrokenNames: string[] } {
    const newlyBrokenNames: string[] = [];
    if (realDt <= 0 || this.placed.length === 0) return { newlyBrokenNames };

    const timeScale = this.gm.time.getSnapshot().timeScale;
    const gameHoursDelta = (realDt * timeScale) / 140; // gentle wear across shifts

    for (const inst of this.placed) {
      if (inst.isBroken) continue;
      const bp = this.getBlueprint(inst.blueprintId);
      const levelWearReduction = 1 - (inst.level - 1) * 0.18;
      inst.durability = Math.max(0, inst.durability - bp.durabilityLossPerHour * gameHoursDelta * levelWearReduction);
      if (inst.durability <= 0.01) {
        inst.durability = 0;
        inst.isBroken = true;
        newlyBrokenNames.push(bp.name);
      }
    }
    return { newlyBrokenNames };
  }

  public getGameplayBonuses(): ConstructionGameplayBonuses {
    const tier = this.getCurrentTier();
    let cookSpeedMultiplier = 1;
    let storageCapacityBonus = 0;
    let cleanlinessBonus = 0;
    let extraSeats = 0;
    let comfortPoints = tier.comfortBase;
    let drinkQualityBonus = 0;
    let checkoutTipBonus = 0;
    let brokenCount = 0;
    let activeEquipmentCount = 0;

    for (const inst of this.placed) {
      if (inst.isBroken) {
        brokenCount += 1;
        comfortPoints -= 4;
        continue;
      }
      activeEquipmentCount += 1;
      const bp = this.getBlueprint(inst.blueprintId);
      const lvMult = 1 + (inst.level - 1) * 0.35;
      if (bp.effects.cookSpeedBonus) cookSpeedMultiplier += bp.effects.cookSpeedBonus * lvMult;
      if (bp.effects.capacityBonus) storageCapacityBonus += Math.round(bp.effects.capacityBonus * lvMult);
      if (bp.effects.cleanlinessBonus) cleanlinessBonus += Math.round(bp.effects.cleanlinessBonus * lvMult);
      if (bp.effects.seatingSeats) extraSeats += bp.effects.seatingSeats;
      if (bp.effects.comfortScore) comfortPoints += Math.round(bp.effects.comfortScore * lvMult);
      if (bp.effects.qualityBonus) drinkQualityBonus += Math.round(bp.effects.qualityBonus * lvMult);
      if (bp.effects.checkoutSpeedBonus) checkoutTipBonus += Math.round(bp.effects.checkoutSpeedBonus * lvMult);
    }

    // Lighting preset ambience touch
    if (this.branding.lightingPreset === 'cafe_amber' || this.branding.lightingPreset === 'festival_glow') {
      comfortPoints += 4;
    }

    return {
      cookSpeedMultiplier: Math.round(cookSpeedMultiplier * 100) / 100,
      storageCapacityBonus,
      cleanlinessBonus,
      extraSeats: Math.min(extraSeats, tier.maxSeats - 4),
      seatingComfortScore: Math.max(20, Math.min(100, comfortPoints)),
      drinkQualityBonus,
      checkoutTipBonus,
      brokenCount,
      activeEquipmentCount,
    };
  }

  public serializeSaveData(): string {
    const payload: ConstructionSaveData = {
      tierIndex: this.tierIndex,
      branding: { ...this.branding },
      placed: this.placed.map((p) => ({ ...p })),
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(json?: string): void {
    if (!json) return;
    try {
      const parsed = JSON.parse(json) as Partial<ConstructionSaveData>;
      if (typeof parsed.tierIndex === 'number') {
        this.tierIndex = Math.max(0, Math.min(SHOP_TIERS.length - 1, Math.round(parsed.tierIndex)));
      }
      if (parsed.branding) {
        this.branding = {
          shopName: parsed.branding.shopName || 'KOVAI BRASS CHAI',
          tagline: parsed.branding.tagline || 'RS Puram · Est. 1998 · Siruvani Brew',
          signboardTheme: parsed.branding.signboardTheme || 'kovai_brass',
          lightingPreset: parsed.branding.lightingPreset || 'warm_kadai',
        };
      }
      if (Array.isArray(parsed.placed)) {
        this.placed = parsed.placed
          .filter((p) => (p.floorY ?? 0) < 1.5)
          .map((p) => ({ ...p, floorY: 0 }));
        this.instanceSeq = this.placed.length + 1;
      }
    } catch {
      // Ignore malformed save payload
    }
  }
}
