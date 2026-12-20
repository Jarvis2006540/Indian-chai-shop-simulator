import {
  isCrushableIngredient,
  type ChaiCookingSystem,
  type FlameLevel,
  type PreparedDrink,
} from './cooking';
import type { CustomerAISystem } from './customers';
import type { StationId } from './types';

export type HoldableCategory = 'ingredient_container' | 'cup' | 'vessel' | 'strainer' | 'ladle';

export type VesselFillState = 'empty' | 'hot_water' | 'simmering_chai' | 'ready_chai';

export interface HoldableItemState {
  id: string;
  displayName: string;
  category: HoldableCategory;
  ingredientId?: string;
  fillState: VesselFillState;
  preparedDrink?: PreparedDrink | null;
  slotId: string | null; // null while held in player's hand
  requiresOpenStorageId?: string;
}

export interface PlacementSlotState {
  id: string;
  displayName: string;
  allowedCategories: readonly HoldableCategory[];
  occupantItemId: string | null;
  requiresOpenStorageId?: string;
  isHeatedSurface?: boolean;
}

export interface StorageDoorState {
  id: string;
  displayName: string;
  isOpen: boolean;
  requiresOpenShutter?: boolean;
}

export interface EquipmentRuntimeState {
  stoveBurnerOn: boolean;
  flameLevel: FlameLevel;
  samovarValveOn: boolean;
  samovarHeated: boolean;
}

export type InteractionActionType = 'primary' | 'secondary';

export type InteractableTargetRef =
  | { kind: 'pickup'; itemId: string }
  | { kind: 'slot'; slotId: string }
  | { kind: 'storage_door'; doorId: string }
  | { kind: 'stove_burner' }
  | { kind: 'samovar_boiler' }
  | { kind: 'serve_bell' }
  | { kind: 'rinse_basin' }
  | { kind: 'mortar_pestle' }
  | { kind: 'shop_shutter' }
  | { kind: 'customer'; customerId: string }
  | { kind: 'station_panel'; stationId: StationId; title: string; subtitle: string };

export interface InteractionPromptView {
  targetKey: string;
  title: string;
  subtitle: string;
  primaryLabel: string;
  secondaryLabel: string | null;
  available: boolean;
  unavailableReason: string | null;
}

export interface InteractionActionResult {
  ok: boolean;
  message: string;
  feedback:
    | 'pickup'
    | 'place'
    | 'door'
    | 'shutter'
    | 'flame'
    | 'pour'
    | 'scoop'
    | 'crush'
    | 'stir'
    | 'serve'
    | 'rinse'
    | 'panel'
    | 'error';
  openStationPanel?: StationId;
  xpReward?: number;
}

export const SPECIALTY_CYCLE_LIST: readonly { ingredientId: string; label: string }[] = [
  { ingredientId: 'lemon_juice', label: 'Fresh Lemon Squeeze' },
  { ingredientId: 'green_tea', label: 'Nilgiri Green Tea Tin' },
  { ingredientId: 'filter_coffee', label: 'Kumbakonam Coffee Tin' },
  { ingredientId: 'sukku_malli', label: 'Sukku Malli Herbal Jar' },
  { ingredientId: 'horlicks_malt', label: 'Horlicks Malt Jar' },
  { ingredientId: 'badam_mix', label: 'Roasted Badam Mix Jar' },
  { ingredientId: 'saffron_strands', label: 'Kashmiri Saffron Tin' },
];

export function createInitialInteractionState(): {
  items: HoldableItemState[];
  slots: PlacementSlotState[];
  doors: StorageDoorState[];
  equipment: EquipmentRuntimeState;
} {
  return {
    doors: [
      { id: 'fridge_door', displayName: 'Dairy Refrigerator', isOpen: false },
      { id: 'cabinet_door', displayName: 'Teak Spice Cabinet', isOpen: false },
      { id: 'alley_door', displayName: 'Rear Exit Door', isOpen: false, requiresOpenShutter: true },
    ],
    slots: [
      {
        id: 'slot_counter_left',
        displayName: 'Marble Counter (Tea Zone)',
        allowedCategories: ['ingredient_container', 'cup', 'vessel', 'strainer'],
        occupantItemId: 'item_tea_tin',
      },
      {
        id: 'slot_counter_water',
        displayName: 'Water Jug Pad',
        allowedCategories: ['ingredient_container', 'cup', 'vessel', 'strainer'],
        occupantItemId: 'item_water_jug',
      },
      {
        id: 'slot_counter_sugar',
        displayName: 'Sugar & Ginger Tray',
        allowedCategories: ['ingredient_container', 'cup', 'strainer'],
        occupantItemId: 'item_sugar_jar',
      },
      {
        id: 'slot_counter_ginger',
        displayName: 'Fresh Ginger Bowl Pad',
        allowedCategories: ['ingredient_container', 'cup', 'strainer', 'ladle'],
        occupantItemId: 'item_ginger_bowl',
      },
      {
        id: 'slot_counter_ladle',
        displayName: 'Ladle Rest',
        allowedCategories: ['ladle', 'strainer', 'cup'],
        occupantItemId: 'item_tea_ladle',
      },
      {
        id: 'slot_counter_strainer',
        displayName: 'Strainer Rest',
        allowedCategories: ['strainer', 'cup', 'ingredient_container', 'ladle'],
        occupantItemId: 'item_tea_strainer',
      },
      {
        id: 'slot_counter_right',
        displayName: 'Serving Tray (Kulhad)',
        allowedCategories: ['cup', 'vessel', 'ingredient_container', 'strainer'],
        occupantItemId: 'item_kulhad_cup',
      },
      {
        id: 'slot_counter_glass',
        displayName: 'Cutting Glass Pad',
        allowedCategories: ['cup', 'strainer', 'ingredient_container'],
        occupantItemId: 'item_tea_glass',
      },
      {
        id: 'slot_counter_specialty',
        displayName: 'Specialty Spice Stand',
        allowedCategories: ['ingredient_container', 'cup', 'strainer'],
        occupantItemId: 'item_specialty_tin',
      },
      {
        id: 'slot_stove_burner',
        displayName: 'Gas Stove Burner',
        allowedCategories: ['vessel'],
        occupantItemId: 'item_copper_patila',
        isHeatedSurface: true,
      },
      {
        id: 'slot_fridge_shelf',
        displayName: 'Refrigerator Shelf',
        allowedCategories: ['ingredient_container'],
        occupantItemId: 'item_milk_can',
        requiresOpenStorageId: 'fridge_door',
      },
      {
        id: 'slot_cabinet_shelf',
        displayName: 'Spice Cabinet (Cardamom)',
        allowedCategories: ['ingredient_container'],
        occupantItemId: 'item_spice_jar',
        requiresOpenStorageId: 'cabinet_door',
      },
      {
        id: 'slot_cabinet_masala',
        displayName: 'Spice Cabinet (Masala)',
        allowedCategories: ['ingredient_container'],
        occupantItemId: 'item_masala_box',
        requiresOpenStorageId: 'cabinet_door',
      },
    ],
    items: [
      {
        id: 'item_tea_tin',
        displayName: 'Assam Tea Powder Tin',
        category: 'ingredient_container',
        ingredientId: 'assam_tea',
        fillState: 'empty',
        slotId: 'slot_counter_left',
      },
      {
        id: 'item_water_jug',
        displayName: 'Filtered Water Jug',
        category: 'ingredient_container',
        ingredientId: 'water',
        fillState: 'hot_water',
        slotId: 'slot_counter_water',
      },
      {
        id: 'item_sugar_jar',
        displayName: 'Cane Sugar Jar',
        category: 'ingredient_container',
        ingredientId: 'cane_sugar',
        fillState: 'empty',
        slotId: 'slot_counter_sugar',
      },
      {
        id: 'item_ginger_bowl',
        displayName: 'Fresh Ginger Bowl',
        category: 'ingredient_container',
        ingredientId: 'ginger_root',
        fillState: 'empty',
        slotId: 'slot_counter_ginger',
      },
      {
        id: 'item_tea_ladle',
        displayName: 'Steel Tea Ladle',
        category: 'ladle',
        fillState: 'empty',
        slotId: 'slot_counter_ladle',
      },
      {
        id: 'item_tea_strainer',
        displayName: 'Brass Tea Strainer',
        category: 'strainer',
        fillState: 'empty',
        slotId: 'slot_counter_strainer',
      },
      {
        id: 'item_kulhad_cup',
        displayName: 'Clay Kulhad Cup',
        category: 'cup',
        ingredientId: 'clay_kulhad',
        fillState: 'empty',
        preparedDrink: null,
        slotId: 'slot_counter_right',
      },
      {
        id: 'item_tea_glass',
        displayName: 'Cutting Chai Glass',
        category: 'cup',
        ingredientId: 'clay_kulhad',
        fillState: 'empty',
        preparedDrink: null,
        slotId: 'slot_counter_glass',
      },
      {
        id: 'item_specialty_tin',
        displayName: SPECIALTY_CYCLE_LIST[0].label,
        category: 'ingredient_container',
        ingredientId: SPECIALTY_CYCLE_LIST[0].ingredientId,
        fillState: 'empty',
        slotId: 'slot_counter_specialty',
      },
      {
        id: 'item_copper_patila',
        displayName: 'Copper Tea Vessel (Patila)',
        category: 'vessel',
        fillState: 'empty',
        slotId: 'slot_stove_burner',
      },
      {
        id: 'item_milk_can',
        displayName: 'Chilled Farm Milk Can',
        category: 'ingredient_container',
        ingredientId: 'fresh_milk',
        fillState: 'empty',
        slotId: 'slot_fridge_shelf',
        requiresOpenStorageId: 'fridge_door',
      },
      {
        id: 'item_spice_jar',
        displayName: 'Green Cardamom (Elaichi) Jar',
        category: 'ingredient_container',
        ingredientId: 'cardamom_pods',
        fillState: 'empty',
        slotId: 'slot_cabinet_shelf',
        requiresOpenStorageId: 'cabinet_door',
      },
      {
        id: 'item_masala_box',
        displayName: 'Whole Chai Masala Tin',
        category: 'ingredient_container',
        ingredientId: 'chai_masala',
        fillState: 'empty',
        slotId: 'slot_cabinet_masala',
        requiresOpenStorageId: 'cabinet_door',
      },
    ],
    equipment: {
      stoveBurnerOn: false,
      flameLevel: 0,
      samovarValveOn: false,
      samovarHeated: true,
    },
  };
}

/**
 * Pure, decoupled Phase 2 + Phase 3 First-Person Physical Interaction Controller.
 * Governs pickup/putdown, hinged storage doors, gas flame levels, physical cooking vessel pouring,
 * strainer filtration, cup management, and customer service handoff.
 */
export class PhysicalInteractionSystem {
  private readonly cooking: ChaiCookingSystem | null;
  private readonly customers: CustomerAISystem | null;
  private items: HoldableItemState[] = [];
  private slots: PlacementSlotState[] = [];
  private doors: StorageDoorState[] = [];
  private equipment: EquipmentRuntimeState = {
    stoveBurnerOn: false,
    flameLevel: 0,
    samovarValveOn: false,
    samovarHeated: true,
  };
  private heldItemId: string | null = null;
  private interactionDistance = 3.6;
  private specialtyIndex = 0;
  private shopShutterOpen = false;

  constructor(cooking?: ChaiCookingSystem, customers?: CustomerAISystem) {
    this.cooking = cooking ?? null;
    this.customers = customers ?? null;
    this.reset();
  }

  public reset(): void {
    const init = createInitialInteractionState();
    this.items = init.items;
    this.slots = init.slots;
    this.doors = init.doors;
    this.equipment = init.equipment;
    this.heldItemId = null;
    this.specialtyIndex = 0;
    this.shopShutterOpen = false;
    this.cooking?.reset();
    this.customers?.reset();
  }

  public isShopShutterOpen(): boolean {
    return this.shopShutterOpen;
  }

  public setShopShutterOpen(open: boolean): void {
    this.shopShutterOpen = open;
  }

  public openShopShutter(): boolean {
    if (this.shopShutterOpen) return false;
    this.shopShutterOpen = true;
    return true;
  }

  public getCookingSystem(): ChaiCookingSystem | null {
    return this.cooking;
  }

  public getCustomerSystem(): CustomerAISystem | null {
    return this.customers;
  }

  public getInteractionDistance(): number {
    return this.interactionDistance;
  }

  public setInteractionDistance(meters: number): number {
    this.interactionDistance = Math.max(1.5, Math.min(6.0, Math.round(meters * 10) / 10));
    return this.interactionDistance;
  }

  public getHeldItem(): HoldableItemState | null {
    if (!this.heldItemId) return null;
    return this.items.find((i) => i.id === this.heldItemId) ?? null;
  }

  public getItem(itemId: string): HoldableItemState | undefined {
    return this.items.find((i) => i.id === itemId);
  }

  public getSlot(slotId: string): PlacementSlotState | undefined {
    return this.slots.find((s) => s.id === slotId);
  }

  public getDoor(doorId: string): StorageDoorState | undefined {
    return this.doors.find((d) => d.id === doorId);
  }

  public getEquipmentState(): Readonly<EquipmentRuntimeState> {
    if (this.cooking) {
      const level = this.cooking.getFlameLevel();
      this.equipment.flameLevel = level;
      this.equipment.stoveBurnerOn = level > 0;
    }
    return this.equipment;
  }

  public getAllItems(): readonly HoldableItemState[] {
    return this.items;
  }

  public getAllSlots(): readonly PlacementSlotState[] {
    return this.slots;
  }

  public getAllDoors(): readonly StorageDoorState[] {
    return this.doors;
  }

  public isDoorOpen(doorId: string): boolean {
    return this.getDoor(doorId)?.isOpen ?? false;
  }

  public setSpecialtyIngredient(ingredientId: string): boolean {
    const idx = SPECIALTY_CYCLE_LIST.findIndex((s) => s.ingredientId === ingredientId);
    if (idx < 0) return false;
    this.specialtyIndex = idx;
    const item = this.getItem('item_specialty_tin');
    if (item) {
      item.ingredientId = SPECIALTY_CYCLE_LIST[idx].ingredientId;
      item.displayName = SPECIALTY_CYCLE_LIST[idx].label;
    }
    return true;
  }

  private getBlockingDoorName(storageDoorId?: string): string | null {
    if (!storageDoorId) return null;
    const door = this.getDoor(storageDoorId);
    if (door && !door.isOpen) return door.displayName;
    return null;
  }

  public describeTarget(target: InteractableTargetRef): InteractionPromptView {
    const held = this.getHeldItem();
    const cookSnap = this.cooking?.getVesselSnapshot() ?? null;

    switch (target.kind) {
      case 'shop_shutter': {
        if (!this.shopShutterOpen) {
          return {
            targetKey: 'door:shop_shutter',
            title: 'Shop Rolling Shutter',
            subtitle: 'Shop Closed · Press E or Click to roll up shutter & start the day',
            primaryLabel: 'Open Shop Shutter',
            secondaryLabel: 'Roll Up & Start Day',
            available: true,
            unavailableReason: null,
          };
        }
        return {
          targetKey: 'door:shop_shutter',
          title: 'Shop Rolling Shutter',
          subtitle: 'Shop Open · Customers Welcomed',
          primaryLabel: 'Shop Open',
          secondaryLabel: null,
          available: false,
          unavailableReason: 'Shop shutter is already open for today.',
        };
      }

      case 'storage_door': {
        const door = this.getDoor(target.doorId);
        const isOpen = door?.isOpen ?? false;
        const lockedByShutter = Boolean(door?.requiresOpenShutter && !this.shopShutterOpen);
        return {
          targetKey: `door:${target.doorId}`,
          title: door?.displayName ?? 'Door',
          subtitle: lockedByShutter
            ? 'Locked · Open main rolling shop shutter first'
            : isOpen
              ? 'Door Open · Passable'
              : 'Door Closed',
          primaryLabel: lockedByShutter ? 'Locked' : isOpen ? 'Close Door' : 'Open Door',
          secondaryLabel: null,
          available: !lockedByShutter,
          unavailableReason: lockedByShutter ? 'Open main shop shutter first.' : null,
        };
      }

      case 'pickup': {
        const item = this.getItem(target.itemId);
        if (!item) {
          return {
            targetKey: `pickup:${target.itemId}`,
            title: 'Object',
            subtitle: 'Unavailable',
            primaryLabel: 'Pick Up',
            secondaryLabel: null,
            available: false,
            unavailableReason: 'Object is not available.',
          };
        }

        // Phase 3 + 4: Interacting directly with the Copper Patila while holding an ingredient, ladle, cup, or strainer
        if (item.id === 'item_copper_patila' && this.cooking && held && held.id !== item.id) {
          if (held.category === 'ingredient_container' && held.ingredientId) {
            if (isCrushableIngredient(held.ingredientId)) {
              return {
                targetKey: `pickup:${item.id}`,
                title: item.displayName,
                subtitle: 'Step 1 Required: Crush whole aromatics at Stone Mortar & Pestle first!',
                primaryLabel: 'Crush in Mortar First',
                secondaryLabel: null,
                available: false,
                unavailableReason: `Aim at the Stone Mortar & Pestle to crush ${held.displayName} before boiling.`,
              };
            }
            return {
              targetKey: `pickup:${item.id}`,
              title: item.displayName,
              subtitle:
                cookSnap && cookSnap.ingredientCount > 0
                  ? `${cookSnap.stage} · ${cookSnap.temperatureC}°C (${cookSnap.matchedRecipeName ?? 'Custom Mix'})`
                  : `Add ${held.displayName} to brew`,
              primaryLabel: `Add ${held.displayName}`,
              secondaryLabel: `Pour ${held.displayName} into Vessel`,
              available: cookSnap?.stage !== 'Burnt',
              unavailableReason:
                cookSnap?.stage === 'Burnt' ? 'Patila is burnt — rinse it at the Rinse Basin first.' : null,
            };
          }

          if (held.category === 'ladle') {
            const hasLiquid = (cookSnap?.totalLiquidUnits ?? 0) > 0;
            const isBurnt = cookSnap?.stage === 'Burnt';
            const canStir = hasLiquid && !isBurnt;
            return {
              targetKey: `pickup:${item.id}`,
              title: item.displayName,
              subtitle: !hasLiquid
                ? 'Add water/milk & tea before stirring'
                : `${cookSnap?.stage ?? 'Simmering'} · ${cookSnap?.temperatureC ?? 28}°C · Calms overflow & boosts aroma`,
              primaryLabel: canStir ? 'Stir & Aerate Brew' : 'Nothing to Stir',
              secondaryLabel: canStir ? 'Rolling Boil Stir' : null,
              available: canStir,
              unavailableReason: !hasLiquid
                ? 'Add liquid & tea ingredients to Copper Patila first.'
                : isBurnt
                  ? 'Patila is burnt — rinse it at the Rinse Basin first.'
                  : null,
            };
          }

          if (held.category === 'strainer') {
            return {
              targetKey: `pickup:${item.id}`,
              title: item.displayName,
              subtitle: cookSnap?.strainerPlaced
                ? 'Brass Strainer Already Ready'
                : 'Attach Brass Strainer for clean filtered pour',
              primaryLabel: 'Place Strainer on Vessel',
              secondaryLabel: 'Attach Strainer',
              available: true,
              unavailableReason: null,
            };
          }

          if (held.category === 'cup') {
            const hasLiquid = (cookSnap?.totalLiquidUnits ?? 0) > 0;
            const cupAlreadyFull = held.fillState === 'ready_chai';
            const canPour = hasLiquid && !cupAlreadyFull;
            return {
              targetKey: `pickup:${item.id}`,
              title: item.displayName,
              subtitle: !hasLiquid
                ? 'Vessel Empty — Add Water/Milk & Tea First'
                : cupAlreadyFull
                  ? `${held.displayName} Already Filled`
                  : `${cookSnap?.matchedRecipeName ?? 'Brew'} · ${cookSnap?.stage} (${cookSnap?.strainerPlaced ? 'Strainer Ready' : 'Unfiltered'})`,
              primaryLabel: canPour
                ? `${cookSnap?.strainerPlaced ? 'Filter & Pour' : 'Pour'} into ${held.displayName}`
                : 'Cannot Pour',
              secondaryLabel: canPour ? 'Pour Serving' : null,
              available: canPour,
              unavailableReason: !hasLiquid
                ? 'Add ingredients and boil tea before pouring.'
                : cupAlreadyFull
                  ? 'Serve or empty your held cup first.'
                  : null,
            };
          }
        }

        // Phase 3: Placing strainer OR pouring from held Copper Patila into a cup on the counter
        if (item.category === 'cup' && this.cooking && held?.category === 'strainer') {
          return {
            targetKey: `pickup:${item.id}`,
            title: item.displayName,
            subtitle: 'Set Brass Strainer over cup for clean filtration',
            primaryLabel: 'Ready Strainer',
            secondaryLabel: null,
            available: true,
            unavailableReason: null,
          };
        }

        if (item.category === 'cup' && this.cooking && held?.id === 'item_copper_patila') {
          const hasLiquid = (cookSnap?.totalLiquidUnits ?? 0) > 0;
          const cupAlreadyFull = item.fillState === 'ready_chai';
          const canPour = hasLiquid && !cupAlreadyFull;
          return {
            targetKey: `pickup:${item.id}`,
            title: item.displayName,
            subtitle: !hasLiquid
              ? 'Patila Empty — Brew water/milk & tea on the stove first'
              : cupAlreadyFull
                ? `${item.displayName} Already Filled`
                : `${cookSnap?.matchedRecipeName ?? 'Brew'} · ${cookSnap?.stage} (${cookSnap?.strainerPlaced ? 'Strainer Ready' : 'Unfiltered'})`,
            primaryLabel: canPour
              ? `${cookSnap?.strainerPlaced ? 'Filter & Pour' : 'Pour'} into ${item.displayName}`
              : 'Cannot Pour',
            secondaryLabel: canPour ? 'Pour Serving' : null,
            available: canPour,
            unavailableReason: !hasLiquid
              ? 'Add ingredients and boil tea before pouring.'
              : cupAlreadyFull
                ? 'Choose an empty cup or rinse this cup first.'
                : null,
          };
        }

        const slot = item.slotId ? this.getSlot(item.slotId) : undefined;
        const blockingDoor = this.getBlockingDoorName(slot?.requiresOpenStorageId ?? item.requiresOpenStorageId);
        if (blockingDoor) {
          return {
            targetKey: `pickup:${item.id}`,
            title: item.displayName,
            subtitle: `Inside ${blockingDoor}`,
            primaryLabel: 'Blocked',
            secondaryLabel: null,
            available: false,
            unavailableReason: `Open ${blockingDoor} before picking this up.`,
          };
        }

        if (held && held.id !== item.id) {
          return {
            targetKey: `pickup:${item.id}`,
            title: item.displayName,
            subtitle: `Holding ${held.displayName}`,
            primaryLabel: 'Hands Full',
            secondaryLabel: null,
            available: false,
            unavailableReason: `Place ${held.displayName} down before picking up another item.`,
          };
        }

        let fillTag =
          item.fillState === 'ready_chai'
            ? item.preparedDrink
              ? `${item.preparedDrink.displayName} · Grade ${item.preparedDrink.grade} (${item.preparedDrink.qualityScore}%)`
              : 'Filled · Hot Decoction'
            : item.fillState === 'simmering_chai'
              ? 'Simmering on Flame'
              : item.fillState === 'hot_water'
                ? 'Filtered Potable Water'
                : item.category === 'vessel'
                  ? 'Empty Copper Vessel'
                  : item.category === 'cup'
                    ? 'Empty Serving Vessel'
                    : item.category === 'strainer'
                      ? 'Fine Mesh Tea Filter'
                      : item.category === 'ladle'
                        ? 'Stainless Rolling-Boil Stirring Ladle'
                        : 'Ingredient Container';

        if (item.id === 'item_copper_patila' && cookSnap) {
          fillTag =
            cookSnap.ingredientCount > 0
              ? `${cookSnap.stage} · ${cookSnap.temperatureC}°C · ${cookSnap.matchedRecipeName ?? 'Custom Mix'}`
              : `Empty Patila · ${cookSnap.temperatureC}°C · Flame ${cookSnap.flameLabel}`;
        }

        let secondaryLabel: string | null = null;
        if (item.id === 'item_copper_patila' && item.slotId === 'slot_stove_burner') {
          if (cookSnap?.stage === 'Burnt') {
            secondaryLabel = 'Rinse & Empty Burnt Vessel';
          } else {
            const eq = this.getEquipmentState();
            secondaryLabel = this.cooking
              ? `Cycle Flame (Now: ${cookSnap?.flameLabel ?? 'Off'})`
              : eq.stoveBurnerOn
                ? 'Turn Off Burner'
                : 'Ignite Burner';
          }
        } else if (item.id === 'item_specialty_tin') {
          secondaryLabel = 'Switch Specialty Jar (Lemon / Coffee / Green / Badam / Horlicks / Saffron)';
        }

        return {
          targetKey: `pickup:${item.id}`,
          title: item.displayName,
          subtitle: fillTag,
          primaryLabel: 'Pick Up',
          secondaryLabel,
          available: true,
          unavailableReason: null,
        };
      }

      case 'slot': {
        const slot = this.getSlot(target.slotId);
        if (!slot) {
          return {
            targetKey: `slot:${target.slotId}`,
            title: 'Surface',
            subtitle: 'Unavailable',
            primaryLabel: 'Place',
            secondaryLabel: null,
            available: false,
            unavailableReason: 'Invalid placement surface.',
          };
        }

        const blockingDoor = this.getBlockingDoorName(slot.requiresOpenStorageId);
        if (blockingDoor) {
          return {
            targetKey: `slot:${slot.id}`,
            title: slot.displayName,
            subtitle: `${blockingDoor} Closed`,
            primaryLabel: 'Blocked',
            secondaryLabel: null,
            available: false,
            unavailableReason: `Open ${blockingDoor} first.`,
          };
        }

        if (!held) {
          if (slot.occupantItemId) {
            return this.describeTarget({ kind: 'pickup', itemId: slot.occupantItemId });
          }
          return {
            targetKey: `slot:${slot.id}`,
            title: slot.displayName,
            subtitle: 'Empty Placement Slot',
            primaryLabel: 'Nothing Held',
            secondaryLabel: null,
            available: false,
            unavailableReason: 'Pick up a cup, vessel, or container to place here.',
          };
        }

        if (slot.occupantItemId) {
          return {
            targetKey: `slot:${slot.id}`,
            title: slot.displayName,
            subtitle: 'Slot Occupied',
            primaryLabel: 'Occupied',
            secondaryLabel: null,
            available: false,
            unavailableReason: `${slot.displayName} already holds another item.`,
          };
        }

        if (!slot.allowedCategories.includes(held.category)) {
          return {
            targetKey: `slot:${slot.id}`,
            title: slot.displayName,
            subtitle: 'Incompatible Item',
            primaryLabel: 'Cannot Place',
            secondaryLabel: null,
            available: false,
            unavailableReason: `${held.displayName} cannot be placed on ${slot.displayName}.`,
          };
        }

        return {
          targetKey: `slot:${slot.id}`,
          title: slot.displayName,
          subtitle: `Place ${held.displayName}`,
          primaryLabel: `Place ${held.displayName}`,
          secondaryLabel: 'Put Down',
          available: true,
          unavailableReason: null,
        };
      }

      case 'stove_burner': {
        const burnerSlot = this.getSlot('slot_stove_burner');
        const eq = this.getEquipmentState();
        const flameText = cookSnap ? cookSnap.flameLabel : eq.stoveBurnerOn ? 'On' : 'Off';
        const canPlaceHeld =
          held !== null &&
          burnerSlot !== undefined &&
          !burnerSlot.occupantItemId &&
          burnerSlot.allowedCategories.includes(held.category);

        const primaryLabel = canPlaceHeld
          ? `Place ${held.displayName}`
          : this.cooking
            ? `Adjust Flame (${flameText})`
            : eq.stoveBurnerOn
              ? 'Turn Off Burner'
              : 'Ignite Gas Burner';

        const secondaryLabel = this.cooking
          ? `Cycle Gas Knob (Off / Low / Med / High)`
          : eq.stoveBurnerOn
            ? 'Extinguish Flame'
            : 'Ignite Flame';

        return {
          targetKey: 'equip:stove_burner',
          title: 'Gas Stove Burner',
          subtitle: eq.stoveBurnerOn
            ? `Flame: ${flameText} · ${cookSnap ? `${cookSnap.temperatureC}°C` : 'Simmering Ready'}`
            : 'Burner Off · Ready to Ignite',
          primaryLabel,
          secondaryLabel,
          available: true,
          unavailableReason: null,
        };
      }

      case 'samovar_boiler': {
        const canPourIntoHeld =
          held !== null && (held.category === 'cup' || held.category === 'vessel');
        const secondaryLabel = canPourIntoHeld
          ? `Dispense Hot Tea into ${held.displayName}`
          : 'Open Tap (Hold Cup/Vessel)';

        return {
          targetKey: 'equip:samovar_boiler',
          title: 'Brass Samovar Boiler',
          subtitle: this.equipment.samovarHeated
            ? 'Boiler Simmering · Tap Ready'
            : 'Boiler Cooling',
          primaryLabel: 'Inspect Station',
          secondaryLabel,
          available: true,
          unavailableReason: null,
        };
      }

      case 'serve_bell': {
        const frontCustomer = this.customers?.getFrontWaitingCustomer() ?? null;
        const fallbackOrder = this.cooking?.getCurrentOrder() ?? null;
        const activeOrder = frontCustomer?.order ?? fallbackOrder;
        const holdingFilledCup = held?.category === 'cup' && held.fillState === 'ready_chai';
        const hasCustomer = this.customers ? Boolean(frontCustomer?.order) : Boolean(fallbackOrder);
        return {
          targetKey: 'equip:serve_bell',
          title: 'Customer Service Counter',
          subtitle: activeOrder
            ? `Order: ${activeOrder.recipeName} for ${activeOrder.customerName} (₹${activeOrder.basePrice})`
            : 'Waiting for next customer to enter...',
          primaryLabel: !hasCustomer
            ? 'No Customer Waiting'
            : holdingFilledCup
              ? `Serve ${held.preparedDrink?.displayName ?? 'Hot Chai'}`
              : 'Hold Prepared Cup to Serve',
          secondaryLabel: holdingFilledCup && hasCustomer ? 'Hand Over Drink' : null,
          available: Boolean(holdingFilledCup && hasCustomer),
          unavailableReason: !hasCustomer
            ? 'Wait for a customer to walk up to the counter queue.'
            : holdingFilledCup
              ? null
              : 'Brew tea in the Copper Patila, pour into a Kulhad/Glass, then serve here.',
        };
      }

      case 'customer': {
        const customer = this.customers?.getCustomerById(target.customerId) ?? null;
        if (!customer || !customer.order) {
          return {
            targetKey: `customer:${target.customerId}`,
            title: customer?.name ?? 'Customer',
            subtitle: 'Enjoying Chai',
            primaryLabel: 'Greet',
            secondaryLabel: null,
            available: false,
            unavailableReason: 'This customer has already been served.',
          };
        }
        const holdingFilledCup = held?.category === 'cup' && held.fillState === 'ready_chai';
        const pct = Math.round(customer.order.patienceRatio * 100);
        return {
          targetKey: `customer:${customer.id}`,
          title: `${customer.name} · ${customer.archetypeLabel}`,
          subtitle: `Wants ${customer.order.recipeName} (₹${customer.order.basePrice}) · Patience ${pct}%`,
          primaryLabel: holdingFilledCup
            ? `Serve ${held.preparedDrink?.displayName ?? 'Hot Chai'}`
            : `Take Order (${customer.order.recipeName})`,
          secondaryLabel: holdingFilledCup ? 'Hand Drink Directly' : null,
          available: true,
          unavailableReason: null,
        };
      }

      case 'mortar_pestle': {
        const mortarCount = cookSnap?.mortarCount ?? 0;
        const holdingCrushable = Boolean(
          held?.category === 'ingredient_container' &&
            held.ingredientId &&
            isCrushableIngredient(held.ingredientId),
        );
        if (holdingCrushable && held) {
          return {
            targetKey: 'equip:mortar_pestle',
            title: 'Stone Mortar & Pestle',
            subtitle:
              mortarCount > 0
                ? 'Crushed spices ready · E to crush more · LMB to tip into Patila'
                : `Step 1: Crush ${held.displayName} before boiling`,
            primaryLabel: `Crush ${held.displayName}`,
            secondaryLabel: mortarCount > 0 ? 'Tip Crushed Mix to Patila' : 'Pound & Crush',
            available: true,
            unavailableReason: null,
          };
        }
        if (mortarCount > 0) {
          return {
            targetKey: 'equip:mortar_pestle',
            title: 'Stone Mortar & Pestle',
            subtitle: 'Freshly crushed aromatics ready — tip straight into Copper Patila',
            primaryLabel: 'Tip Crushed Mix into Patila',
            secondaryLabel: 'Transfer to Patila',
            available: cookSnap?.stage !== 'Burnt',
            unavailableReason:
              cookSnap?.stage === 'Burnt' ? 'Rinse the burnt Copper Patila before adding aromatics.' : null,
          };
        }
        return {
          targetKey: 'equip:mortar_pestle',
          title: 'Stone Mortar & Pestle',
          subtitle: 'Hold Fresh Ginger, Green Cardamom, or Chai Masala first',
          primaryLabel: 'Hold Spice to Crush',
          secondaryLabel: null,
          available: false,
          unavailableReason: 'Pick up Fresh Ginger, Cardamom, or Chai Masala to crush in the Mortar.',
        };
      }

      case 'rinse_basin': {
        const hasVesselContents = (cookSnap?.ingredientCount ?? 0) > 0;
        const holdingFilledCup = held?.category === 'cup' && held.fillState === 'ready_chai';
        const canRinse = hasVesselContents || holdingFilledCup;
        return {
          targetKey: 'equip:rinse_basin',
          title: 'Brass Rinse Basin',
          subtitle: holdingFilledCup
            ? `Empty & rinse ${held.displayName}`
            : hasVesselContents
              ? 'Discard & wash Copper Patila for a fresh batch'
              : 'Clean Water Basin',
          primaryLabel: holdingFilledCup ? 'Rinse Held Cup' : 'Rinse & Empty Patila',
          secondaryLabel: null,
          available: canRinse,
          unavailableReason: canRinse ? null : 'Vessel and cup are already clean.',
        };
      }

      case 'station_panel':
        return {
          targetKey: `panel:${target.stationId}`,
          title: target.title,
          subtitle: target.subtitle,
          primaryLabel: 'Inspect',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
    }
  }

  public executeAction(
    target: InteractableTargetRef,
    action: InteractionActionType,
  ): InteractionActionResult {
    const held = this.getHeldItem();

    switch (target.kind) {
      case 'shop_shutter': {
        if (this.shopShutterOpen) {
          return {
            ok: false,
            message: 'Shop shutter is already open for today.',
            feedback: 'error',
          };
        }
        this.shopShutterOpen = true;
        return {
          ok: true,
          message: 'Rolling shutter opened! Your Chai Shop is now open for the day.',
          feedback: 'shutter',
          xpReward: 5,
        };
      }

      case 'storage_door': {
        const door = this.getDoor(target.doorId);
        if (!door) {
          return { ok: false, message: 'Storage door not found.', feedback: 'error' };
        }
        if (door.requiresOpenShutter && !this.shopShutterOpen) {
          return { ok: false, message: 'Open main shop shutter first.', feedback: 'error' };
        }
        door.isOpen = !door.isOpen;
        return {
          ok: true,
          message: door.isOpen ? `Opened ${door.displayName}` : `Closed ${door.displayName}`,
          feedback: 'door',
        };
      }

      case 'pickup': {
        const item = this.getItem(target.itemId);
        if (!item) {
          return { ok: false, message: 'Object is no longer available.', feedback: 'error' };
        }

        // Cycle specialty ingredient jar via Secondary Action [LMB]
        if (action === 'secondary' && item.id === 'item_specialty_tin' && !held) {
          this.specialtyIndex = (this.specialtyIndex + 1) % SPECIALTY_CYCLE_LIST.length;
          const next = SPECIALTY_CYCLE_LIST[this.specialtyIndex];
          item.ingredientId = next.ingredientId;
          item.displayName = next.label;
          return {
            ok: true,
            message: `Switched Specialty Tin to ${next.label}`,
            feedback: 'scoop',
          };
        }

        // Phase 3 + 4: Held Ingredient Container -> Pour/Scoop into Copper Patila
        if (
          item.id === 'item_copper_patila' &&
          this.cooking &&
          held &&
          held.category === 'ingredient_container' &&
          held.ingredientId
        ) {
          if (isCrushableIngredient(held.ingredientId)) {
            return {
              ok: false,
              message: `Step 1: Crush ${held.displayName} at the Stone Mortar & Pestle right next to the stove first!`,
              feedback: 'error',
            };
          }
          const res = this.cooking.addIngredientToVessel(held.ingredientId);
          if (res.ok) {
            item.fillState = this.cooking.isStoveLit() ? 'simmering_chai' : 'hot_water';
            return {
              ok: true,
              message: res.message,
              feedback: held.ingredientId === 'water' || held.ingredientId === 'fresh_milk' ? 'pour' : 'scoop',
            };
          }
          return { ok: false, message: res.message, feedback: 'error' };
        }

        // Phase 4: Held Steel Ladle -> Stir & Aerate Rolling Boil in Copper Patila
        if (item.id === 'item_copper_patila' && this.cooking && held?.category === 'ladle') {
          const stir = this.cooking.stirVesselWithLadle();
          return {
            ok: stir.ok,
            message: stir.message,
            feedback: stir.ok ? 'stir' : 'error',
            xpReward: stir.ok ? 2 : 0,
          };
        }

        // Phase 3: Held Brass Strainer -> Attach onto Copper Patila or Cup
        if (
          (item.id === 'item_copper_patila' || item.category === 'cup') &&
          this.cooking &&
          held?.category === 'strainer'
        ) {
          this.cooking.setStrainerPlaced(true);
          // Return strainer to strainer rest slot so player's hands are free to pour
          const strainerSlot = this.getSlot('slot_counter_strainer');
          if (strainerSlot && !strainerSlot.occupantItemId) {
            strainerSlot.occupantItemId = held.id;
            held.slotId = strainerSlot.id;
            this.heldItemId = null;
          }
          return {
            ok: true,
            message: 'Brass Tea Strainer set ready — next pour will be cleanly filtered!',
            feedback: 'place',
          };
        }

        // Phase 4: Held Copper Patila -> Filter & Pour directly into an empty Cup on counter
        if (item.category === 'cup' && this.cooking && held?.id === 'item_copper_patila') {
          if (item.fillState === 'ready_chai') {
            return {
              ok: false,
              message: `${item.displayName} is already filled. Pick up and serve it or use the Rinse Basin!`,
              feedback: 'error',
            };
          }
          const pour = this.cooking.pourFromVesselIntoCup(this.cooking.isStrainerPlaced());
          if (!pour.ok || !pour.drink) {
            return { ok: false, message: pour.message, feedback: 'error' };
          }
          item.fillState = 'ready_chai';
          item.preparedDrink = pour.drink;
          if (this.cooking.getVesselSnapshot().ingredientCount === 0) {
            held.fillState = 'empty';
          }
          return {
            ok: true,
            message: pour.message,
            feedback: 'pour',
          };
        }

        // Phase 3: Held Empty Cup -> Filter & Pour from Copper Patila
        if (item.id === 'item_copper_patila' && this.cooking && held?.category === 'cup') {
          if (held.fillState === 'ready_chai') {
            return {
              ok: false,
              message: `${held.displayName} is already filled. Serve it at the counter first!`,
              feedback: 'error',
            };
          }
          const pour = this.cooking.pourFromVesselIntoCup(this.cooking.isStrainerPlaced());
          if (!pour.ok || !pour.drink) {
            return { ok: false, message: pour.message, feedback: 'error' };
          }
          held.fillState = 'ready_chai';
          held.preparedDrink = pour.drink;
          if (this.cooking.getVesselSnapshot().ingredientCount === 0) {
            item.fillState = 'empty';
          }
          return {
            ok: true,
            message: pour.message,
            feedback: 'pour',
          };
        }

        // Secondary action while looking at the patila sitting on the stove
        if (
          action === 'secondary' &&
          item.id === 'item_copper_patila' &&
          item.slotId === 'slot_stove_burner'
        ) {
          if (this.cooking && this.cooking.getCookingStage() === 'Burnt') {
            const rinse = this.cooking.emptyAndRinseVessel();
            item.fillState = 'empty';
            return { ok: true, message: rinse.message, feedback: 'rinse' };
          }
          return this.cycleOrToggleStoveBurner();
        }

        const slot = item.slotId ? this.getSlot(item.slotId) : undefined;
        const blockingDoor = this.getBlockingDoorName(
          slot?.requiresOpenStorageId ?? item.requiresOpenStorageId,
        );
        if (blockingDoor) {
          return {
            ok: false,
            message: `Open ${blockingDoor} first to reach ${item.displayName}.`,
            feedback: 'error',
          };
        }

        if (held) {
          return {
            ok: false,
            message: `Hands full (${held.displayName}) — place it on a counter or shelf first.`,
            feedback: 'error',
          };
        }

        if (slot && slot.occupantItemId === item.id) {
          slot.occupantItemId = null;
        }
        item.slotId = null;
        this.heldItemId = item.id;
        if (item.id === 'item_copper_patila' && this.cooking) {
          this.cooking.setVesselOnStove(false);
        }
        return {
          ok: true,
          message: `Picked up ${item.displayName}`,
          feedback: 'pickup',
        };
      }

      case 'slot': {
        const slot = this.getSlot(target.slotId);
        if (!slot) {
          return { ok: false, message: 'Invalid placement slot.', feedback: 'error' };
        }

        const blockingDoor = this.getBlockingDoorName(slot.requiresOpenStorageId);
        if (blockingDoor) {
          return {
            ok: false,
            message: `Open ${blockingDoor} before accessing ${slot.displayName}.`,
            feedback: 'error',
          };
        }

        if (!held) {
          if (slot.occupantItemId) {
            return this.executeAction({ kind: 'pickup', itemId: slot.occupantItemId }, action);
          }
          return {
            ok: false,
            message: 'Nothing held — pick up a container, cup, or tea vessel first.',
            feedback: 'error',
          };
        }

        if (slot.occupantItemId) {
          return {
            ok: false,
            message: `${slot.displayName} is already occupied.`,
            feedback: 'error',
          };
        }

        if (!slot.allowedCategories.includes(held.category)) {
          return {
            ok: false,
            message: `Cannot place ${held.displayName} on ${slot.displayName}.`,
            feedback: 'error',
          };
        }

        slot.occupantItemId = held.id;
        held.slotId = slot.id;
        this.heldItemId = null;

        if (held.id === 'item_copper_patila' && this.cooking) {
          this.cooking.setVesselOnStove(Boolean(slot.isHeatedSurface));
        }

        const eq = this.getEquipmentState();
        if (slot.isHeatedSurface && eq.stoveBurnerOn && held.category === 'vessel') {
          held.fillState = 'simmering_chai';
          return {
            ok: true,
            message: `Placed ${held.displayName} on lit burner — vessel heating`,
            feedback: 'place',
            xpReward: 5,
          };
        }

        return {
          ok: true,
          message: `Placed ${held.displayName} on ${slot.displayName}`,
          feedback: 'place',
        };
      }

      case 'stove_burner': {
        const burnerSlot = this.getSlot('slot_stove_burner');
        if (action === 'primary' && held && burnerSlot && !burnerSlot.occupantItemId) {
          if (!burnerSlot.allowedCategories.includes(held.category)) {
            return {
              ok: false,
              message: `Only a Tea Vessel can be placed on the Gas Stove Burner (holding ${held.displayName}).`,
              feedback: 'error',
            };
          }
          return this.executeAction({ kind: 'slot', slotId: 'slot_stove_burner' }, 'primary');
        }
        return this.cycleOrToggleStoveBurner();
      }

      case 'samovar_boiler': {
        if (action === 'primary') {
          return {
            ok: true,
            message: 'Inspecting Brass Samovar Station',
            feedback: 'panel',
            openStationPanel: 'samovar',
          };
        }

        if (!held || (held.category !== 'cup' && held.category !== 'vessel')) {
          return {
            ok: false,
            message: 'Hold a Clay Kulhad or Copper Tea Vessel to dispense from the samovar tap.',
            feedback: 'error',
          };
        }

        if (held.fillState === 'ready_chai') {
          return {
            ok: false,
            message: `${held.displayName} is already filled with hot chai.`,
            feedback: 'error',
          };
        }

        held.fillState = 'ready_chai';
        held.preparedDrink = {
          recipeId: 'normal_chai',
          displayName: 'Samovar Normal Chai',
          qualityScore: 76,
          grade: 'B',
          filtered: true,
          wasOverflowed: false,
          wasBurnt: false,
          liquidColorHex: '#b97b45',
          basePrice: 20,
          computedPrice: 20,
          feedbackSummary: 'Samovar tap dispense · Fresh stove brew scores higher!',
        };
        this.equipment.samovarValveOn = true;
        return {
          ok: true,
          message: `Dispensed steaming chai from samovar into ${held.displayName}`,
          feedback: 'pour',
          xpReward: 8,
        };
      }

      case 'serve_bell': {
        if (!this.cooking) {
          return { ok: false, message: 'Cooking service unavailable.', feedback: 'error' };
        }
        if (!held || held.category !== 'cup' || held.fillState !== 'ready_chai' || !held.preparedDrink) {
          return {
            ok: false,
            message: 'Hold a filled Kulhad or Tea Glass to serve the waiting customer.',
            feedback: 'error',
          };
        }
        if (this.customers) {
          const served = this.customers.serveDrink(held.preparedDrink);
          if (!served.ok) {
            return { ok: false, message: served.message, feedback: 'error' };
          }
          held.fillState = 'empty';
          held.preparedDrink = null;
          return {
            ok: true,
            message: served.message,
            feedback: 'serve',
          };
        }
        const served = this.cooking.servePreparedDrinkToCustomer(held.preparedDrink);
        held.fillState = 'empty';
        held.preparedDrink = null;
        return {
          ok: true,
          message: served.message,
          feedback: 'serve',
        };
      }

      case 'customer': {
        if (!this.customers) {
          return { ok: false, message: 'Customer system unavailable.', feedback: 'error' };
        }
        const customer = this.customers.getCustomerById(target.customerId);
        if (!customer || !customer.order) {
          return { ok: false, message: 'Customer is no longer waiting in queue.', feedback: 'error' };
        }
        if (held && held.category === 'cup' && held.fillState === 'ready_chai' && held.preparedDrink) {
          const served = this.customers.serveDrink(held.preparedDrink, customer.id);
          if (!served.ok) {
            return { ok: false, message: served.message, feedback: 'error' };
          }
          held.fillState = 'empty';
          held.preparedDrink = null;
          return {
            ok: true,
            message: served.message,
            feedback: 'serve',
          };
        }
        const pct = Math.round(customer.order.patienceRatio * 100);
        return {
          ok: true,
          message: `${customer.name} (${customer.archetypeLabel}) ordered ${customer.order.recipeName} · Patience ${pct}%`,
          feedback: 'panel',
        };
      }

      case 'mortar_pestle': {
        if (!this.cooking) {
          return { ok: false, message: 'Stone Mortar unavailable.', feedback: 'error' };
        }
        const mortarSnap = this.cooking.getMortarSnapshot();
        const holdingCrushable = Boolean(
          held?.category === 'ingredient_container' &&
            held.ingredientId &&
            isCrushableIngredient(held.ingredientId),
        );
        if (holdingCrushable && held?.ingredientId) {
          if (action === 'secondary' && mortarSnap.count > 0) {
            const tipRes = this.cooking.transferMortarToVessel();
            const patila = this.getItem('item_copper_patila');
            if (tipRes.ok && patila && this.cooking.isStoveLit()) {
              patila.fillState = 'simmering_chai';
            }
            return {
              ok: tipRes.ok,
              message: tipRes.message,
              feedback: tipRes.ok ? 'scoop' : 'error',
              xpReward: tipRes.ok ? 3 : 0,
            };
          }
          const crushRes = this.cooking.crushIngredientInMortar(held.ingredientId);
          return {
            ok: crushRes.ok,
            message: crushRes.message,
            feedback: crushRes.ok ? 'crush' : 'error',
            xpReward: crushRes.ok ? 4 : 0,
          };
        }

        if (mortarSnap.count > 0) {
          const tipRes = this.cooking.transferMortarToVessel();
          const patila = this.getItem('item_copper_patila');
          if (tipRes.ok && patila && this.cooking.isStoveLit()) {
            patila.fillState = 'simmering_chai';
          }
          return {
            ok: tipRes.ok,
            message: tipRes.message,
            feedback: tipRes.ok ? 'scoop' : 'error',
            xpReward: tipRes.ok ? 3 : 0,
          };
        }

        return {
          ok: false,
          message: 'Hold Fresh Ginger, Green Cardamom, or Chai Masala and press E here to crush it first.',
          feedback: 'error',
        };
      }

      case 'rinse_basin': {
        if (!this.cooking) {
          return { ok: false, message: 'Rinse basin unavailable.', feedback: 'error' };
        }
        if (held?.category === 'cup' && held.fillState === 'ready_chai') {
          held.fillState = 'empty';
          held.preparedDrink = null;
          return {
            ok: true,
            message: `Rinsed and emptied ${held.displayName}.`,
            feedback: 'rinse',
          };
        }
        const res = this.cooking.emptyAndRinseVessel();
        const patila = this.getItem('item_copper_patila');
        if (patila) patila.fillState = 'empty';
        return {
          ok: true,
          message: res.message,
          feedback: 'rinse',
        };
      }

      case 'station_panel':
        return {
          ok: true,
          message: `Opened ${target.title}`,
          feedback: 'panel',
          openStationPanel: target.stationId,
        };
    }
  }

  private cycleOrToggleStoveBurner(): InteractionActionResult {
    const burnerSlot = this.getSlot('slot_stove_burner');
    if (this.cooking) {
      const next = this.cooking.cycleFlameLevel();
      this.equipment.flameLevel = next.level;
      this.equipment.stoveBurnerOn = next.level > 0;
      if (this.equipment.stoveBurnerOn && burnerSlot?.occupantItemId) {
        const vessel = this.getItem(burnerSlot.occupantItemId);
        if (vessel && vessel.category === 'vessel') {
          vessel.fillState = 'simmering_chai';
        }
      }
      return {
        ok: true,
        message:
          next.level === 0
            ? 'Gas Stove Burner turned OFF'
            : `Gas Stove Flame set to ${next.label.toUpperCase()}`,
        feedback: 'flame',
      };
    }

    // Phase 2 standalone fallback
    this.equipment.stoveBurnerOn = !this.equipment.stoveBurnerOn;
    this.equipment.flameLevel = this.equipment.stoveBurnerOn ? 2 : 0;
    if (this.equipment.stoveBurnerOn && burnerSlot?.occupantItemId) {
      const vessel = this.getItem(burnerSlot.occupantItemId);
      if (vessel && vessel.category === 'vessel') {
        vessel.fillState = 'simmering_chai';
      }
    }
    return {
      ok: true,
      message: this.equipment.stoveBurnerOn
        ? 'Gas Stove Burner ignited'
        : 'Gas Stove Burner turned off',
      feedback: 'flame',
    };
  }
}
