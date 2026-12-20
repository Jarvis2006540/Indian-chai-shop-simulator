import type { GameManager } from './Services';
import type { IngredientData, StorageZone } from './types';

export type PurchaseChannel = 'Retail' | 'Wholesale';

export type SupplierTier = 'New' | 'Regular' | 'Preferred' | 'VIP Partner';

export interface SupplierDefinition {
  id: string;
  name: string;
  tagline: string;
  channel: PurchaseChannel;
  baseDiscountPct: number; // e.g. 0.12 = 12% wholesale savings
  deliverySeconds: number; // 0 = instant retail, >0 = delivery vehicle ETA
  vehicleLabel: string;
  catalogIngredientIds: readonly string[];
}

export interface SupplierRelationshipState {
  supplierId: string;
  affinity: number; // 0..100
  tier: SupplierTier;
  loyaltyDiscountPct: number; // 0, 0.03, 0.06, 0.10
  ordersPlaced: number;
  totalSpent: number;
}

export interface StockBatch {
  batchId: string;
  ingredientId: string;
  quantity: number;
  receivedOnDay: number;
  expiresOnDay: number | null; // null = non-perishable
}

export interface PurchaseOrderItem {
  ingredientId: string;
  displayName: string;
  brandName: string;
  packs: number;
  quantity: number;
  unit: string;
  retailCost: number;
  netCost: number;
}

export interface PurchaseOrder {
  orderId: string;
  supplierId: string;
  supplierName: string;
  channel: PurchaseChannel;
  dayPlaced: number;
  timePlaced: string;
  items: PurchaseOrderItem[];
  retailSubtotal: number;
  discountSaved: number;
  totalPaid: number;
  etaTotalSeconds: number;
  etaRemainingSeconds: number;
  status: 'InTransit' | 'Delivered';
  vehicleLabel: string;
}

export interface ShortageAlert {
  ingredientId: string;
  displayName: string;
  brandName: string;
  storageZone: StorageZone;
  currentStock: number;
  maxCapacity: number;
  severity: 'critical' | 'low' | 'expiring';
  message: string;
}

export interface ZoneUtilization {
  zone: StorageZone;
  label: string;
  usedRatio: number; // 0..1
  itemCount: number;
  totalValue: number;
  lowCount: number;
}

export interface InventoryReportSnapshot {
  day: number;
  totalStockValue: number;
  totalProcurementSpend: number;
  totalDiscountSaved: number;
  consumedUnitsToday: number;
  spoiledUnitsTotal: number;
  spoiledValueLoss: number;
  activeDeliveriesCount: number;
  zones: ZoneUtilization[];
  alerts: ShortageAlert[];
}

export interface DeliveryVehicleState {
  active: boolean;
  phase: 'Idle' | 'Arriving' | 'Unloading' | 'Departing';
  progress: number; // 0..1 along street track
  supplierName: string;
  orderId: string | null;
}

export interface SupplyChainSaveData {
  batches: StockBatch[];
  relationships: Record<string, { affinity: number; ordersPlaced: number; totalSpent: number }>;
  purchaseHistory: PurchaseOrder[];
  totalProcurementSpend: number;
  totalDiscountSaved: number;
  consumedUnitsToday: number;
  spoiledUnitsTotal: number;
  spoiledValueLoss: number;
}

export interface PricingQuote {
  ingredientId: string;
  packs: number;
  quantity: number;
  retailCost: number;
  wholesaleDiscountPct: number;
  bulkDiscountPct: number;
  loyaltyDiscountPct: number;
  totalDiscountPct: number;
  discountSaved: number;
  finalCost: number;
  cappedByCapacity: boolean;
}

export const SUPPLIER_CATALOG: readonly SupplierDefinition[] = [
  {
    id: 'sup_rspuram_mart',
    name: 'Coimbatore Daily Grocery Mart',
    tagline: 'Instant retail counter pickup for urgent restocks (0% wholesale discount)',
    channel: 'Retail',
    baseDiscountPct: 0,
    deliverySeconds: 0,
    vehicleLabel: 'Counter Pickup',
    catalogIngredientIds: [
      'water',
      'fresh_milk',
      'assam_tea',
      'cane_sugar',
      'ginger_root',
      'cardamom_pods',
      'chai_masala',
      'sukku_malli',
      'lemon_juice',
      'green_tea',
      'saffron_strands',
      'filter_coffee',
      'badam_mix',
      'horlicks_malt',
      'clay_kulhad',
    ],
  },
  {
    id: 'sup_pollachi_dairy',
    name: 'Pollachi Green Cold-Chain Co-op',
    tagline: 'Direct farm dairy & fresh chilled produce · 10% wholesale + bulk tiers',
    channel: 'Wholesale',
    baseDiscountPct: 0.1,
    deliverySeconds: 9,
    vehicleLabel: 'Pollachi Chiller Van',
    catalogIngredientIds: ['fresh_milk', 'ginger_root', 'lemon_juice'],
  },
  {
    id: 'sup_nilgiri_estates',
    name: 'Nilgiri Estates Tea & Spice Wholesale',
    tagline: 'Bulk CTC tea, coffee, cardamom, masala, saffron, almonds & malt · 14% off',
    channel: 'Wholesale',
    baseDiscountPct: 0.14,
    deliverySeconds: 12,
    vehicleLabel: 'Kovai Goods Auto',
    catalogIngredientIds: [
      'assam_tea',
      'cane_sugar',
      'cardamom_pods',
      'chai_masala',
      'sukku_malli',
      'green_tea',
      'saffron_strands',
      'filter_coffee',
      'badam_mix',
      'horlicks_malt',
    ],
  },
  {
    id: 'sup_kovai_packaging',
    name: 'Coimbatore Packaging & Water Depot',
    tagline: 'Wholesale terracotta kulhads, glasses, parcel sleeves & Siruvani water · 15% off',
    channel: 'Wholesale',
    baseDiscountPct: 0.15,
    deliverySeconds: 10,
    vehicleLabel: 'Kumhar Cargo Auto',
    catalogIngredientIds: ['clay_kulhad', 'water'],
  },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeSupplierTier(affinity: number): {
  tier: SupplierTier;
  loyaltyDiscountPct: number;
} {
  if (affinity >= 75) return { tier: 'VIP Partner', loyaltyDiscountPct: 0.1 };
  if (affinity >= 45) return { tier: 'Preferred', loyaltyDiscountPct: 0.06 };
  if (affinity >= 20) return { tier: 'Regular', loyaltyDiscountPct: 0.03 };
  return { tier: 'New', loyaltyDiscountPct: 0 };
}

export function computeBulkDiscountPct(packs: number, channel: PurchaseChannel): number {
  if (channel === 'Retail') return packs >= 4 ? 0.04 : 0;
  if (packs >= 5) return 0.12;
  if (packs >= 3) return 0.06;
  return 0;
}

/**
 * Phase 5: Complete Inventory, Shelf/Refrigerator Capacity, Batch Expiry,
 * Grocery Retail, Wholesale Supplier Relationships, Purchase Orders & Delivery Events.
 */
export class SupplyChainSystem {
  private readonly gm: GameManager;
  private readonly batches: StockBatch[] = [];
  private readonly relationships = new Map<
    string,
    { affinity: number; ordersPlaced: number; totalSpent: number }
  >();
  private readonly purchaseOrders: PurchaseOrder[] = [];

  private batchSeq = 1;
  private orderSeq = 1;
  private totalProcurementSpend = 0;
  private totalDiscountSaved = 0;
  private consumedUnitsToday = 0;
  private spoiledUnitsTotal = 0;
  private spoiledValueLoss = 0;

  // Live 3D Delivery Vehicle animation state
  private vehiclePhase: DeliveryVehicleState['phase'] = 'Idle';
  private vehicleProgress = 0;
  private vehicleTimer = 0;
  private vehicleSupplierName = '';
  private vehicleOrderId: string | null = null;

  private readonly unsubs: (() => void)[] = [];

  constructor(gameManager: GameManager) {
    this.gm = gameManager;
    this.reset();

    // Wire real-time consumption & day-change expiry into existing Phase 1 EventBus
    this.unsubs.push(
      this.gm.events.subscribe('inventoryChanged', ({ ingredientId, delta }) => {
        if (delta < 0) {
          const consumed = Math.abs(delta);
          this.consumedUnitsToday = round2(this.consumedUnitsToday + consumed);
          this.drainBatchesFifo(ingredientId, consumed);
        }
      }),
      this.gm.events.subscribe('dayChanged', ({ day }) => {
        this.consumedUnitsToday = 0;
        this.processDailyExpiry(day);
      }),
    );
  }

  public dispose(): void {
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
  }

  public reset(): void {
    this.batches.length = 0;
    this.purchaseOrders.length = 0;
    this.relationships.clear();
    this.batchSeq = 1;
    this.orderSeq = 1;
    this.totalProcurementSpend = 0;
    this.totalDiscountSaved = 0;
    this.consumedUnitsToday = 0;
    this.spoiledUnitsTotal = 0;
    this.spoiledValueLoss = 0;
    this.vehiclePhase = 'Idle';
    this.vehicleProgress = 0;
    this.vehicleTimer = 0;
    this.vehicleSupplierName = '';
    this.vehicleOrderId = null;

    for (const sup of SUPPLIER_CATALOG) {
      this.relationships.set(sup.id, { affinity: 0, ordersPlaced: 0, totalSpent: 0 });
    }

    const currentDay = this.gm.time.getSnapshot().day;
    for (const def of this.gm.inventory.getIngredientDefinitions()) {
      const qty = this.gm.inventory.getStock(def.id);
      if (qty > 0) {
        this.batches.push({
          batchId: `bat_${this.batchSeq++}`,
          ingredientId: def.id,
          quantity: qty,
          receivedOnDay: currentDay,
          expiresOnDay: def.shelfLifeDays && def.shelfLifeDays > 0 ? currentDay + def.shelfLifeDays : null,
        });
      }
    }
  }

  public getSuppliers(): readonly SupplierDefinition[] {
    return SUPPLIER_CATALOG;
  }

  public getSupplierRelationship(supplierId: string): SupplierRelationshipState {
    const rec = this.relationships.get(supplierId) ?? { affinity: 0, ordersPlaced: 0, totalSpent: 0 };
    const { tier, loyaltyDiscountPct } = computeSupplierTier(rec.affinity);
    return {
      supplierId,
      affinity: rec.affinity,
      tier,
      loyaltyDiscountPct,
      ordersPlaced: rec.ordersPlaced,
      totalSpent: rec.totalSpent,
    };
  }

  public getAllRelationships(): SupplierRelationshipState[] {
    return SUPPLIER_CATALOG.map((s) => this.getSupplierRelationship(s.id));
  }

  public getPurchaseHistory(): readonly PurchaseOrder[] {
    return this.purchaseOrders;
  }

  public getPendingDeliveries(): PurchaseOrder[] {
    return this.purchaseOrders.filter((o) => o.status === 'InTransit');
  }

  public getDeliveryVehicleState(): DeliveryVehicleState {
    return {
      active: this.vehiclePhase !== 'Idle',
      phase: this.vehiclePhase,
      progress: this.vehicleProgress,
      supplierName: this.vehicleSupplierName,
      orderId: this.vehicleOrderId,
    };
  }

  public getBatchesForIngredient(ingredientId: string): readonly StockBatch[] {
    return this.batches.filter((b) => b.ingredientId === ingredientId && b.quantity > 0);
  }

  public getNearestExpiryDays(ingredientId: string): number | null {
    const currentDay = this.gm.time.getSnapshot().day;
    let nearest: number | null = null;
    for (const b of this.batches) {
      if (b.ingredientId !== ingredientId || b.quantity <= 0 || b.expiresOnDay === null) continue;
      const daysLeft = b.expiresOnDay - currentDay;
      if (nearest === null || daysLeft < nearest) nearest = daysLeft;
    }
    return nearest;
  }

  public getPendingIncomingQty(ingredientId: string): number {
    let incoming = 0;
    for (const ord of this.purchaseOrders) {
      if (ord.status !== 'InTransit') continue;
      for (const item of ord.items) {
        if (item.ingredientId === ingredientId) incoming += item.quantity;
      }
    }
    return round2(incoming);
  }

  /**
   * Computes transparent product pricing with wholesale, bulk pack, and relationship discounts.
   */
  public quoteProductOrder(
    supplierId: string,
    ingredientId: string,
    packs: number,
  ): PricingQuote | null {
    const sup = SUPPLIER_CATALOG.find((s) => s.id === supplierId);
    const def = this.gm.inventory.getIngredientDefinitions().find((d) => d.id === ingredientId);
    if (!sup || !def || packs <= 0) return null;

    const current = this.gm.inventory.getStock(ingredientId);
    const incoming = this.getPendingIncomingQty(ingredientId);
    const availableSpace = Math.max(0, round2(def.maxCapacity - current - incoming));
    const requestedQty = round2(packs * def.packSize);
    const quantity = Math.min(requestedQty, availableSpace);
    const cappedByCapacity = quantity < requestedQty;

    const retailCost = Math.round(quantity * def.unitCost);
    const rel = this.getSupplierRelationship(supplierId);
    const wholesaleDiscountPct = sup.baseDiscountPct;
    const bulkDiscountPct = computeBulkDiscountPct(packs, sup.channel);
    const loyaltyDiscountPct = sup.channel === 'Wholesale' ? rel.loyaltyDiscountPct : 0;
    const totalDiscountPct = Math.min(0.4, wholesaleDiscountPct + bulkDiscountPct + loyaltyDiscountPct);

    const finalCost = quantity > 0 ? Math.max(1, Math.round(retailCost * (1 - totalDiscountPct))) : 0;
    const discountSaved = Math.max(0, retailCost - finalCost);

    return {
      ingredientId,
      packs,
      quantity,
      retailCost,
      wholesaleDiscountPct,
      bulkDiscountPct,
      loyaltyDiscountPct,
      totalDiscountPct,
      discountSaved,
      finalCost,
      cappedByCapacity,
    };
  }

  /**
   * Places a Grocery (instant) or Wholesale Supplier (delivery vehicle) Purchase Order.
   * Always deducts money immediately from EconomyService; delivered stock increases InventoryService.
   */
  public placePurchaseOrder(
    supplierId: string,
    requests: readonly { ingredientId: string; packs: number }[],
  ): { ok: boolean; order?: PurchaseOrder; message: string } {
    const sup = SUPPLIER_CATALOG.find((s) => s.id === supplierId);
    if (!sup) return { ok: false, message: 'Unknown supplier.' };
    if (requests.length === 0) return { ok: false, message: 'Add at least one item to your order.' };

    const totalPacks = requests.reduce((sum, r) => sum + Math.max(0, r.packs), 0);
    const rel = this.getSupplierRelationship(supplierId);
    const items: PurchaseOrderItem[] = [];
    let retailSubtotal = 0;
    let totalPaid = 0;

    for (const req of requests) {
      if (req.packs <= 0) continue;
      if (!sup.catalogIngredientIds.includes(req.ingredientId)) continue;
      const def = this.gm.inventory.getIngredientDefinitions().find((d) => d.id === req.ingredientId);
      if (!def) continue;

      // Apply total cart pack count for bulk discount across wholesale order
      const quote = this.quoteProductOrder(supplierId, req.ingredientId, Math.max(req.packs, totalPacks));
      if (!quote) continue;

      const current = this.gm.inventory.getStock(req.ingredientId);
      const incoming = this.getPendingIncomingQty(req.ingredientId);
      const space = Math.max(0, round2(def.maxCapacity - current - incoming));
      const qty = Math.min(round2(req.packs * def.packSize), space);
      if (qty <= 0) continue;

      const itemRetail = Math.round(qty * def.unitCost);
      const itemNet = Math.max(1, Math.round(itemRetail * (1 - quote.totalDiscountPct)));

      retailSubtotal += itemRetail;
      totalPaid += itemNet;
      items.push({
        ingredientId: def.id,
        displayName: def.displayName,
        brandName: def.brandName ?? 'Kovai Heritage',
        packs: req.packs,
        quantity: qty,
        unit: def.unit,
        retailCost: itemRetail,
        netCost: itemNet,
      });
    }

    if (items.length === 0) {
      return { ok: false, message: 'Selected storage shelves/fridge are already at full capacity.' };
    }

    if (!this.gm.economy.canAfford(totalPaid)) {
      return {
        ok: false,
        message: `Insufficient cash — need ₹${totalPaid.toLocaleString('en-IN')} for this order.`,
      };
    }

    const clock = this.gm.time.getSnapshot();
    const discountSaved = Math.max(0, retailSubtotal - totalPaid);
    const orderId = `PO-${clock.day}-${String(this.orderSeq++).padStart(3, '0')}`;

    // Deduct cash immediately via existing EconomyService
    const label =
      sup.channel === 'Retail'
        ? `Grocery: ${items[0].displayName}${items.length > 1 ? ` +${items.length - 1}` : ''}`
        : `PO ${orderId}: ${sup.name}`;
    const debited = this.gm.economy.debit(
      totalPaid,
      label,
      clock.day,
      clock.formattedTime,
      'IngredientPurchase',
    );
    if (!debited) {
      return { ok: false, message: 'Payment could not be processed.' };
    }

    this.totalProcurementSpend += totalPaid;
    this.totalDiscountSaved += discountSaved;

    // Speed up delivery slightly for higher relationship tiers
    const deliverySpeedup = Math.max(0.7, 1 - rel.loyaltyDiscountPct * 2.5);
    const eta = sup.deliverySeconds > 0 ? Math.max(4, Math.round(sup.deliverySeconds * deliverySpeedup)) : 0;

    const order: PurchaseOrder = {
      orderId,
      supplierId: sup.id,
      supplierName: sup.name,
      channel: sup.channel,
      dayPlaced: clock.day,
      timePlaced: clock.formattedTime,
      items,
      retailSubtotal,
      discountSaved,
      totalPaid,
      etaTotalSeconds: eta,
      etaRemainingSeconds: eta,
      status: eta === 0 ? 'Delivered' : 'InTransit',
      vehicleLabel: sup.vehicleLabel,
    };

    this.purchaseOrders.unshift(order);
    if (this.purchaseOrders.length > 40) {
      this.purchaseOrders.pop();
    }

    if (eta === 0) {
      this.deliverOrderStock(order);
      this.boostRelationship(sup.id, totalPaid);
      const saveTag = discountSaved > 0 ? ` (Saved ₹${discountSaved})` : '';
      return {
        ok: true,
        order,
        message: `Bought ${items.length} item${items.length > 1 ? 's' : ''} at RS Puram Grocery · -₹${totalPaid}${saveTag}`,
      };
    }

    // Kick off live 3D delivery vehicle countdown!
    this.gm.events.publish('notification', {
      message: `${orderId} dispatched via ${sup.vehicleLabel} (ETA ${eta}s · Saved ₹${discountSaved})`,
      tone: 'info',
    });

    return {
      ok: true,
      order,
      message: `Purchase Order ${orderId} confirmed (-₹${totalPaid}) · ${sup.vehicleLabel} arrives in ${eta}s!`,
    };
  }

  /**
   * Advances in-transit Purchase Orders and live 3D delivery vehicle kinematics.
   * Returns newly delivered orders so engine can play delivery horn SFX.
   */
  public update(dtSeconds: number): { deliveredOrders: PurchaseOrder[] } {
    const dt = Math.max(0, Math.min(dtSeconds, 0.25));
    const deliveredOrders: PurchaseOrder[] = [];

    for (const order of this.purchaseOrders) {
      if (order.status !== 'InTransit') continue;
      order.etaRemainingSeconds = Math.max(0, order.etaRemainingSeconds - dt);

      // Start driving the 3D delivery vehicle in during the final 3.5s before arrival
      if (order.etaRemainingSeconds <= 3.5 && this.vehiclePhase === 'Idle') {
        this.vehiclePhase = 'Arriving';
        this.vehicleProgress = 0;
        this.vehicleSupplierName = order.supplierName;
        this.vehicleOrderId = order.orderId;
      }

      if (order.etaRemainingSeconds <= 0) {
        order.status = 'Delivered';
        this.deliverOrderStock(order);
        this.boostRelationship(order.supplierId, order.totalPaid);
        deliveredOrders.push(order);

        this.vehiclePhase = 'Unloading';
        this.vehicleProgress = 0.5;
        this.vehicleTimer = 2.6;
        this.vehicleSupplierName = order.supplierName;
        this.vehicleOrderId = order.orderId;
      }
    }

    // Advance 3D delivery vehicle movement along Coimbatore Road
    if (this.vehiclePhase === 'Arriving') {
      this.vehicleProgress = Math.min(0.5, this.vehicleProgress + dt * 0.145);
    } else if (this.vehiclePhase === 'Unloading') {
      this.vehicleTimer -= dt;
      if (this.vehicleTimer <= 0) {
        this.vehiclePhase = 'Departing';
      }
    } else if (this.vehiclePhase === 'Departing') {
      this.vehicleProgress += dt * 0.16;
      if (this.vehicleProgress >= 1) {
        this.vehiclePhase = 'Idle';
        this.vehicleProgress = 0;
        this.vehicleOrderId = null;
      }
    }

    return { deliveredOrders };
  }

  /**
   * Processes perishable batch expiration when a new day starts.
   * Removes spoiled stock from InventoryService and records loss in Inventory Report.
   */
  public processDailyExpiry(currentDay: number): {
    spoiledCount: number;
    spoiledValue: number;
    spoiledNames: string[];
  } {
    let spoiledCount = 0;
    let spoiledValue = 0;
    const spoiledNames: string[] = [];

    for (let i = this.batches.length - 1; i >= 0; i--) {
      const b = this.batches[i];
      if (b.expiresOnDay !== null && b.expiresOnDay <= currentDay && b.quantity > 0) {
        const def = this.gm.inventory.getIngredientDefinitions().find((d) => d.id === b.ingredientId);
        const currentStock = this.gm.inventory.getStock(b.ingredientId);
        const removeQty = Math.min(b.quantity, currentStock);
        if (removeQty > 0) {
          this.gm.inventory.consumeStock(b.ingredientId, removeQty);
          const loss = Math.round(removeQty * (def?.unitCost ?? 5));
          spoiledCount = round2(spoiledCount + removeQty);
          spoiledValue += loss;
          if (def && !spoiledNames.includes(def.displayName)) {
            spoiledNames.push(def.displayName);
          }
        }
        this.batches.splice(i, 1);
      }
    }

    if (spoiledCount > 0) {
      this.spoiledUnitsTotal = round2(this.spoiledUnitsTotal + spoiledCount);
      this.spoiledValueLoss += spoiledValue;
      this.gm.events.publish('notification', {
        message: `Expiry Alert: ${spoiledNames.join(', ')} spoiled overnight (-₹${spoiledValue} stock loss)`,
        tone: 'warning',
      });
    }

    return { spoiledCount, spoiledValue, spoiledNames };
  }

  public getShortageAlerts(): ShortageAlert[] {
    const alerts: ShortageAlert[] = [];
    const currentDay = this.gm.time.getSnapshot().day;

    for (const def of this.gm.inventory.getIngredientDefinitions()) {
      const qty = this.gm.inventory.getStock(def.id);
      const ratio = qty / Math.max(1, def.maxCapacity);
      const zone: StorageZone = def.storageZone ?? 'DryShelf';

      if (qty <= 0 || ratio <= 0.15) {
        alerts.push({
          ingredientId: def.id,
          displayName: def.displayName,
          brandName: def.brandName ?? 'Kovai Heritage',
          storageZone: zone,
          currentStock: qty,
          maxCapacity: def.maxCapacity,
          severity: 'critical',
          message: qty <= 0 ? 'OUT OF STOCK — Restock urgently' : `Critical low (${qty} ${def.unit} left)`,
        });
      } else if (ratio < 0.25) {
        alerts.push({
          ingredientId: def.id,
          displayName: def.displayName,
          brandName: def.brandName ?? 'Kovai Heritage',
          storageZone: zone,
          currentStock: qty,
          maxCapacity: def.maxCapacity,
          severity: 'low',
          message: `Low stock (${qty}/${def.maxCapacity} ${def.unit})`,
        });
      }

      const nearest = this.getNearestExpiryDays(def.id);
      if (qty > 0 && nearest !== null && nearest <= 1) {
        alerts.push({
          ingredientId: def.id,
          displayName: def.displayName,
          brandName: def.brandName ?? 'Kovai Heritage',
          storageZone: zone,
          currentStock: qty,
          maxCapacity: def.maxCapacity,
          severity: 'expiring',
          message:
            nearest <= 0
              ? `Expires today (Day ${currentDay})`
              : `Perishable batch expires tomorrow (Day ${currentDay + 1})`,
        });
      }
    }

    const orderRank = { critical: 0, expiring: 1, low: 2 };
    alerts.sort((a, b) => orderRank[a.severity] - orderRank[b.severity]);
    return alerts;
  }

  public getInventoryReport(): InventoryReportSnapshot {
    const defs = this.gm.inventory.getIngredientDefinitions();
    const zoneConfigs: readonly { zone: StorageZone; label: string }[] = [
      { zone: 'DryShelf', label: 'Teak Dry Shelves & Spice Cabinet' },
      { zone: 'Refrigerator', label: 'Chilled Dairy & Produce Fridge' },
      { zone: 'PackagingRack', label: 'Kulhad & Packaging Rack' },
    ];

    const zones: ZoneUtilization[] = zoneConfigs.map(({ zone, label }) => {
      const items = defs.filter((d) => (d.storageZone ?? 'DryShelf') === zone);
      let ratioSum = 0;
      let totalValue = 0;
      let lowCount = 0;
      for (const d of items) {
        const qty = this.gm.inventory.getStock(d.id);
        const r = Math.min(1, qty / Math.max(1, d.maxCapacity));
        ratioSum += r;
        totalValue += qty * d.unitCost;
        if (r < 0.25) lowCount += 1;
      }
      return {
        zone,
        label,
        usedRatio: items.length > 0 ? ratioSum / items.length : 0,
        itemCount: items.length,
        totalValue: Math.round(totalValue),
        lowCount,
      };
    });

    return {
      day: this.gm.time.getSnapshot().day,
      totalStockValue: this.gm.inventory.getTotalStockValue(),
      totalProcurementSpend: this.totalProcurementSpend,
      totalDiscountSaved: this.totalDiscountSaved,
      consumedUnitsToday: this.consumedUnitsToday,
      spoiledUnitsTotal: this.spoiledUnitsTotal,
      spoiledValueLoss: this.spoiledValueLoss,
      activeDeliveriesCount: this.getPendingDeliveries().length,
      zones,
      alerts: this.getShortageAlerts(),
    };
  }

  public serializeSaveData(): string {
    const relObj: SupplyChainSaveData['relationships'] = {};
    for (const [k, v] of this.relationships.entries()) {
      relObj[k] = { ...v };
    }
    const payload: SupplyChainSaveData = {
      batches: this.batches.map((b) => ({ ...b })),
      relationships: relObj,
      purchaseHistory: this.purchaseOrders.slice(0, 20),
      totalProcurementSpend: this.totalProcurementSpend,
      totalDiscountSaved: this.totalDiscountSaved,
      consumedUnitsToday: this.consumedUnitsToday,
      spoiledUnitsTotal: this.spoiledUnitsTotal,
      spoiledValueLoss: this.spoiledValueLoss,
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(jsonStr?: string): boolean {
    if (!jsonStr) return false;
    try {
      const parsed = JSON.parse(jsonStr) as Partial<SupplyChainSaveData>;
      if (!parsed || typeof parsed !== 'object') return false;

      if (Array.isArray(parsed.batches)) {
        this.batches.length = 0;
        for (const b of parsed.batches) {
          if (b && typeof b.ingredientId === 'string' && typeof b.quantity === 'number') {
            this.batches.push({ ...b });
          }
        }
      }
      if (parsed.relationships && typeof parsed.relationships === 'object') {
        for (const sup of SUPPLIER_CATALOG) {
          const saved = parsed.relationships[sup.id];
          if (saved) {
            this.relationships.set(sup.id, {
              affinity: Number(saved.affinity) || 0,
              ordersPlaced: Number(saved.ordersPlaced) || 0,
              totalSpent: Number(saved.totalSpent) || 0,
            });
          }
        }
      }
      if (Array.isArray(parsed.purchaseHistory)) {
        this.purchaseOrders.length = 0;
        this.purchaseOrders.push(...parsed.purchaseHistory);
      }
      this.totalProcurementSpend = Number(parsed.totalProcurementSpend) || 0;
      this.totalDiscountSaved = Number(parsed.totalDiscountSaved) || 0;
      this.consumedUnitsToday = Number(parsed.consumedUnitsToday) || 0;
      this.spoiledUnitsTotal = Number(parsed.spoiledUnitsTotal) || 0;
      this.spoiledValueLoss = Number(parsed.spoiledValueLoss) || 0;
      return true;
    } catch {
      return false;
    }
  }

  private deliverOrderStock(order: PurchaseOrder): void {
    const currentDay = this.gm.time.getSnapshot().day;
    for (const item of order.items) {
      const added = this.gm.inventory.addStock(item.ingredientId, item.quantity);
      if (added > 0) {
        const def = this.gm.inventory.getIngredientDefinitions().find((d) => d.id === item.ingredientId);
        this.batches.push({
          batchId: `bat_${this.batchSeq++}`,
          ingredientId: item.ingredientId,
          quantity: added,
          receivedOnDay: currentDay,
          expiresOnDay:
            def?.shelfLifeDays && def.shelfLifeDays > 0 ? currentDay + def.shelfLifeDays : null,
        });
      }
    }
    this.gm.progression.addXp(order.channel === 'Wholesale' ? 20 : 10, `Stock Delivery ${order.orderId}`);
    if (order.channel === 'Wholesale') {
      this.gm.events.publish('notification', {
        message: `${order.vehicleLabel} delivered ${order.orderId} (${order.items.length} product${order.items.length > 1 ? 's' : ''} stocked!)`,
        tone: 'success',
      });
    }
  }

  private boostRelationship(supplierId: string, spent: number): void {
    const rec = this.relationships.get(supplierId);
    if (!rec) return;
    const gain = Math.min(18, Math.max(5, Math.round(spent / 45)));
    rec.affinity = Math.min(100, rec.affinity + gain);
    rec.ordersPlaced += 1;
    rec.totalSpent += spent;
  }

  private drainBatchesFifo(ingredientId: string, amount: number): void {
    let remaining = amount;
    // Drain oldest / soonest-expiring batch first (FIFO)
    for (let i = 0; i < this.batches.length && remaining > 0; i++) {
      const b = this.batches[i];
      if (b.ingredientId !== ingredientId || b.quantity <= 0) continue;
      const take = Math.min(b.quantity, remaining);
      b.quantity = round2(b.quantity - take);
      remaining = round2(remaining - take);
    }
    // Prune empty batches
    for (let i = this.batches.length - 1; i >= 0; i--) {
      if (this.batches[i].quantity <= 0) this.batches.splice(i, 1);
    }
  }
}

export function getIngredientsByZone(
  defs: readonly IngredientData[],
  zone: StorageZone | 'All',
): readonly IngredientData[] {
  if (zone === 'All') return defs;
  return defs.filter((d) => (d.storageZone ?? 'DryShelf') === zone);
}
