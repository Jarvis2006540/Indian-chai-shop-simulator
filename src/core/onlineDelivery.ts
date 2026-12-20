import type { ChaiCookingSystem } from './cooking';
import type { ReputationSystem } from './reputation';
import type { GameManager } from './Services';

export type OnlineOrderStatus =
  | 'Incoming'
  | 'Preparing'
  | 'PackedReady'
  | 'OutForDelivery'
  | 'Delivered'
  | 'Expired';

export interface DeliveryDestination {
  id: string;
  name: string;
  landmark: string;
  distanceMeters: number; // Compact 45m - 190m radius around the existing shop
  travelSeconds: number;
  baseDeliveryFee: number;
  worldDirX: number; // Street direction vector (-1 left / +1 right along Kovai street)
}

export interface DeliveryRiderAgent {
  id: string;
  name: string;
  vehicleLabel: string;
  speedMultiplier: number; // 1.0 - 1.45
  perDeliveryWage: number;
  hiringFee: number;
  status: 'Available' | 'Delivering' | 'Returning';
  assignedOrderId: string | null;
  progress01: number; // 0 at shop -> 1 at destination (or 1 -> 0 returning)
  deliveriesCompleted: number;
  averageRating: number;
  worldX: number; // Live 3D coordinate along street for scooter/rider mesh
  worldZ: number;
  facingYaw: number;
}

export interface OnlineOrderRecord {
  id: string;
  appName: 'KovaiBite Express';
  customerName: string;
  recipeId: string;
  recipeName: string;
  quantity: number;
  destination: DeliveryDestination;
  itemSubtotal: number;
  deliveryFee: number;
  packagingCost: number;
  platformCommission: number;
  netPayout: number;
  status: OnlineOrderStatus;
  timeLimitSeconds: number;
  timeRemainingSeconds: number;
  prepSecondsRemaining: number;
  assignedRiderId: string | null;
  assignedRiderName: string | null;
  packedQualityScore: number;
  ratingStars?: number;
  day: number;
  createdTimeLabel: string;
}

export interface OnlineDeliveryStats {
  completedCount: number;
  expiredCount: number;
  totalRevenue: number;
  totalExpenses: number;
  averageRating: number;
}

export interface OnlineDeliverySaveData {
  riders: DeliveryRiderAgent[];
  orders: OnlineOrderRecord[];
  stats: OnlineDeliveryStats;
}

// Compact local delivery neighborhood directly surrounding the Coimbatore / Central Market shop
export const LOCAL_DELIVERY_DESTINATIONS: readonly DeliveryDestination[] = [
  {
    id: 'dest_clock_tower',
    name: 'Diwan Bahadur Rd Offices',
    landmark: 'Next to Kovai Clock Arch',
    distanceMeters: 55,
    travelSeconds: 9,
    baseDeliveryFee: 18,
    worldDirX: -1,
  },
  {
    id: 'dest_lawley_rd',
    name: 'Lawley Road Bookshop',
    landmark: 'Opposite Tamil Sangam Corner',
    distanceMeters: 85,
    travelSeconds: 12,
    baseDeliveryFee: 22,
    worldDirX: 1,
  },
  {
    id: 'dest_brookefields',
    name: 'BrookeBond Textile Arcade',
    landmark: 'Gate 2 Security Cabin',
    distanceMeters: 120,
    travelSeconds: 15,
    baseDeliveryFee: 26,
    worldDirX: -1,
  },
  {
    id: 'dest_race_course',
    name: 'Race Course Walkers Pavilion',
    landmark: 'South Tree-Lined Track',
    distanceMeters: 155,
    travelSeconds: 18,
    baseDeliveryFee: 32,
    worldDirX: 1,
  },
  {
    id: 'dest_gandhipuram',
    name: 'Central Market Bus Stand',
    landmark: 'Platform 4 Parcel Desk',
    distanceMeters: 185,
    travelSeconds: 21,
    baseDeliveryFee: 36,
    worldDirX: -1,
  },
];

export interface RiderCandidate {
  id: string;
  name: string;
  vehicleLabel: string;
  speedMultiplier: number;
  perDeliveryWage: number;
  hiringFee: number;
  bio: string;
}

export const RIDER_RECRUIT_POOL: readonly RiderCandidate[] = [
  {
    id: 'rider_karthikeyan',
    name: 'Karthikeyan M.',
    vehicleLabel: 'TVS XL100 Brass Carrier',
    speedMultiplier: 1.05,
    perDeliveryWage: 12,
    hiringFee: 280,
    bio: 'Knows every Coimbatore shortcut; insulated brass flask box keeps chai piping hot.',
  },
  {
    id: 'rider_deepak',
    name: 'Deepak Subramanian',
    vehicleLabel: 'Kovai Electric Scooter',
    speedMultiplier: 1.25,
    perDeliveryWage: 15,
    hiringFee: 420,
    bio: 'Fast zero-emission e-scooter ideal for 15-minute KovaiBite Express sprints.',
  },
  {
    id: 'rider_nithya',
    name: 'Nithya Selvam',
    vehicleLabel: 'Thermal Box Scooty',
    speedMultiplier: 1.38,
    perDeliveryWage: 18,
    hiringFee: 580,
    bio: 'Zero-spill carrier pro with 4.9★ customer ratings across Kovai Nagar.',
  },
];

const ONLINE_CUSTOMER_NAMES = [
  'Surya (DB Road)',
  'Kavitha Raj',
  'Harish (BrookeBond)',
  'Nandini Menon',
  'Gokul Krishnan',
  'Deepa Sundar',
  'Praveen Kumar',
  'Aishwarya V.',
];

export class OnlineDeliverySystem {
  private readonly gm: GameManager;
  private readonly cooking: ChaiCookingSystem;
  private reputation: ReputationSystem | null = null;

  private riders: DeliveryRiderAgent[] = [];
  private orders: OnlineOrderRecord[] = [];
  private stats: OnlineDeliveryStats = {
    completedCount: 0,
    expiredCount: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    averageRating: 4.6,
  };
  private orderSeq = 1;
  private spawnTimer = 14;
  private ratingSum = 0;
  private ratingCount = 0;

  constructor(gm: GameManager, cooking: ChaiCookingSystem) {
    this.gm = gm;
    this.cooking = cooking;
  }

  public attachReputationSystem(rep: ReputationSystem): void {
    this.reputation = rep;
  }

  public reset(): void {
    this.riders = [];
    this.orders = [];
    this.stats = {
      completedCount: 0,
      expiredCount: 0,
      totalRevenue: 0,
      totalExpenses: 0,
      averageRating: 4.6,
    };
    this.orderSeq = 1;
    this.spawnTimer = 12;
    this.ratingSum = 0;
    this.ratingCount = 0;
  }

  public getDestinations(): readonly DeliveryDestination[] {
    return LOCAL_DELIVERY_DESTINATIONS;
  }

  public getRecruitCandidates(): readonly RiderCandidate[] {
    const hiredIds = new Set(this.riders.map((r) => r.id));
    return RIDER_RECRUIT_POOL.filter((c) => !hiredIds.has(c.id));
  }

  public getRiders(): readonly DeliveryRiderAgent[] {
    return this.riders;
  }

  public getOrders(): readonly OnlineOrderRecord[] {
    return this.orders;
  }

  public getActiveOrderCount(): number {
    return this.orders.filter(
      (o) =>
        o.status === 'Incoming' ||
        o.status === 'Preparing' ||
        o.status === 'PackedReady' ||
        o.status === 'OutForDelivery',
    ).length;
  }

  public getStats(): OnlineDeliveryStats {
    return { ...this.stats };
  }

  public recruitRider(candidateId: string): { ok: boolean; message: string } {
    const cand = RIDER_RECRUIT_POOL.find((c) => c.id === candidateId);
    if (!cand) return { ok: false, message: 'Rider candidate not found.' };
    if (this.riders.some((r) => r.id === cand.id)) {
      return { ok: false, message: `${cand.name} is already on your fleet.` };
    }
    if (!this.gm.economy.canAfford(cand.hiringFee)) {
      return { ok: false, message: `Need ₹${cand.hiringFee} onboarding fee for ${cand.name}.` };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      cand.hiringFee,
      `KovaiBite Rider Onboard: ${cand.name}`,
      clock.day,
      clock.formattedTime,
      'EmployeeSalary',
    );
    this.stats.totalExpenses += cand.hiringFee;
    this.riders.push({
      id: cand.id,
      name: cand.name,
      vehicleLabel: cand.vehicleLabel,
      speedMultiplier: cand.speedMultiplier,
      perDeliveryWage: cand.perDeliveryWage,
      hiringFee: cand.hiringFee,
      status: 'Available',
      assignedOrderId: null,
      progress01: 0,
      deliveriesCompleted: 0,
      averageRating: 4.7,
      worldX: 4.8 + this.riders.length * 1.1,
      worldZ: 6.9,
      facingYaw: -Math.PI / 2,
    });
    this.gm.progression.addXp(25, `Recruited delivery rider ${cand.name}`);
    return { ok: true, message: `${cand.name} joined KovaiBite Express (${cand.vehicleLabel})!` };
  }

  public spawnIncomingOrder(preferredRecipeId?: string): OnlineOrderRecord {
    const unlocked = this.cooking.getUnlockedRecipes();
    const recipe =
      (preferredRecipeId ? unlocked.find((r) => r.id === preferredRecipeId) : null) ??
      unlocked[this.orderSeq % unlocked.length] ??
      this.gm.recipes[0];
    const dest = LOCAL_DELIVERY_DESTINATIONS[this.orderSeq % LOCAL_DELIVERY_DESTINATIONS.length];
    const customerName = ONLINE_CUSTOMER_NAMES[this.orderSeq % ONLINE_CUSTOMER_NAMES.length];
    const quantity = this.orderSeq % 3 === 0 ? 2 : 1;

    const unitPrice = this.gm.economy.getRecipePrice(recipe.id, recipe.basePrice);
    const itemSubtotal = unitPrice * quantity;
    const deliveryFee = dest.baseDeliveryFee + (quantity > 1 ? 6 : 0);
    const packagingCost = quantity * 4; // insulated cup + kraft parcel sleeve
    const platformCommission = Math.round(itemSubtotal * 0.12);
    const netPayout = Math.max(10, itemSubtotal + deliveryFee - platformCommission);

    const clock = this.gm.time.getSnapshot();
    const timeLimit = Math.round(75 + dest.travelSeconds * 2.2);

    const order: OnlineOrderRecord = {
      id: `KB-${100 + this.orderSeq++}`,
      appName: 'KovaiBite Express',
      customerName,
      recipeId: recipe.id,
      recipeName: recipe.displayName,
      quantity,
      destination: dest,
      itemSubtotal,
      deliveryFee,
      packagingCost,
      platformCommission,
      netPayout,
      status: 'Incoming',
      timeLimitSeconds: timeLimit,
      timeRemainingSeconds: timeLimit,
      prepSecondsRemaining: Math.max(4, Math.round((recipe.idealBoilSeconds ?? 8) * 0.55) * quantity),
      assignedRiderId: null,
      assignedRiderName: null,
      packedQualityScore: 86,
      day: clock.day,
      createdTimeLabel: clock.formattedTime,
    };

    this.orders.unshift(order);
    if (this.orders.length > 35) this.orders.pop();
    return order;
  }

  /**
   * Accepts an incoming KovaiBite order: consumes real ingredients + takeaway cups from InventoryService
   * and deducts packaging expense through the authoritative EconomyService.
   */
  public acceptAndPrepareOrder(
    orderId: string,
    equipmentQualityBonus = 0,
    cookSpeedMult = 1,
  ): { ok: boolean; message: string } {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Online order not found.' };
    if (order.status !== 'Incoming') return { ok: false, message: `Order is already ${order.status}.` };

    const recipe = this.gm.recipes.find((r) => r.id === order.recipeId);
    if (!recipe) return { ok: false, message: 'Recipe definition missing.' };

    // Verify real ingredient stock + takeaway paper cups
    for (const req of recipe.ingredients) {
      const needed = Math.round(req.amount * order.quantity * 100) / 100;
      if (!this.gm.inventory.hasStock(req.ingredientId, needed)) {
        return {
          ok: false,
          message: `Insufficient ${req.ingredientId} for ${order.quantity}x ${order.recipeName}. Restock in Store [G].`,
        };
      }
    }
    if (!this.gm.inventory.hasStock('clay_kulhad', order.quantity)) {
      return {
        ok: false,
        message: `Need ${order.quantity} Cup & Parcel Sleeve(s) in Packaging Rack to pack ${order.id}.`,
      };
    }

    // Consume real ingredients & packaging cups
    for (const req of recipe.ingredients) {
      this.gm.inventory.consumeStock(req.ingredientId, Math.round(req.amount * order.quantity * 100) / 100);
    }
    this.gm.inventory.consumeStock('clay_kulhad', order.quantity);

    // Deduct parcel sleeve & flask liner cost if affordable
    const clock = this.gm.time.getSnapshot();
    if (this.gm.economy.canAfford(order.packagingCost)) {
      this.gm.economy.debit(
        order.packagingCost,
        `KovaiBite Packaging (${order.id})`,
        clock.day,
        clock.formattedTime,
        'IngredientPurchase',
      );
      this.stats.totalExpenses += order.packagingCost;
    }

    order.status = 'Preparing';
    order.prepSecondsRemaining = Math.max(2.5, Math.round((order.prepSecondsRemaining / Math.max(0.75, cookSpeedMult)) * 10) / 10);
    order.packedQualityScore = Math.min(99, 82 + Math.round(equipmentQualityBonus));
    return {
      ok: true,
      message: `Brewing & packing ${order.quantity}x ${order.recipeName} (${order.id}) — stock consumed!`,
    };
  }

  /**
   * Assigns an available rider (or dispatches a freelance gig rider for a higher fee)
   * to pick up a PackedReady order and navigate to the local destination.
   */
  public dispatchOrderToRider(
    orderId: string,
    riderId?: string,
  ): { ok: boolean; message: string } {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Order not found.' };
    if (order.status !== 'PackedReady') {
      return { ok: false, message: `Order ${order.id} must be Packed & Ready before rider pickup.` };
    }

    const rider = riderId
      ? this.riders.find((r) => r.id === riderId && r.status === 'Available')
      : this.riders.find((r) => r.status === 'Available');

    if (!rider) {
      return {
        ok: false,
        message:
          this.riders.length === 0
            ? 'Recruit a KovaiBite Delivery Rider first to dispatch parcels.'
            : 'All riders are currently out on deliveries. Wait for one to return!',
      };
    }

    const clock = this.gm.time.getSnapshot();
    if (this.gm.economy.canAfford(rider.perDeliveryWage)) {
      this.gm.economy.debit(
        rider.perDeliveryWage,
        `Rider Trip Payout (${rider.name} · ${order.id})`,
        clock.day,
        clock.formattedTime,
        'EmployeeSalary',
      );
      this.stats.totalExpenses += rider.perDeliveryWage;
    }

    rider.status = 'Delivering';
    rider.assignedOrderId = order.id;
    rider.progress01 = 0;
    rider.worldX = 0;
    rider.worldZ = 6.9;
    rider.facingYaw = order.destination.worldDirX > 0 ? Math.PI / 2 : -Math.PI / 2;

    order.status = 'OutForDelivery';
    order.assignedRiderId = rider.id;
    order.assignedRiderName = rider.name;
    return {
      ok: true,
      message: `${rider.name} picked up ${order.id} -> riding to ${order.destination.name}!`,
    };
  }

  public update(
    dt: number,
    opts?: { cleanliness?: number; staffBehavior?: number; districtDemandMult?: number },
  ): { completedOrders: OnlineOrderRecord[]; newIncoming: OnlineOrderRecord | null } {
    const completedOrders: OnlineOrderRecord[] = [];
    let newIncoming: OnlineOrderRecord | null = null;
    if (dt <= 0) return { completedOrders, newIncoming };

    const isOpen = this.gm.time.getSnapshot().isShopOpen;
    const demandMult = opts?.districtDemandMult ?? 1;

    // Periodic incoming KovaiBite orders while shop is open (max 3 waiting incoming)
    const incomingCount = this.orders.filter((o) => o.status === 'Incoming').length;
    if (isOpen && incomingCount < 3) {
      this.spawnTimer -= dt * demandMult;
      if (this.spawnTimer <= 0) {
        newIncoming = this.spawnIncomingOrder();
        this.spawnTimer = 26 + (this.orderSeq % 14);
      }
    }

    // Advance order prep timers & countdown deadlines
    for (const order of this.orders) {
      if (
        order.status === 'Incoming' ||
        order.status === 'Preparing' ||
        order.status === 'PackedReady' ||
        order.status === 'OutForDelivery'
      ) {
        order.timeRemainingSeconds = Math.max(0, order.timeRemainingSeconds - dt);

        if (order.status === 'Preparing') {
          order.prepSecondsRemaining = Math.max(0, order.prepSecondsRemaining - dt);
          if (order.prepSecondsRemaining <= 0) {
            order.status = 'PackedReady';
            // Auto-dispatch if an idle rider is available!
            const idleRider = this.riders.find((r) => r.status === 'Available');
            if (idleRider) {
              this.dispatchOrderToRider(order.id, idleRider.id);
            }
          }
        }

        if (order.timeRemainingSeconds <= 0 && order.status !== 'OutForDelivery') {
          order.status = 'Expired';
          this.stats.expiredCount += 1;
          this.gm.progression.adjustReputation(-2);
        }
      }
    }

    // Move delivery riders physically along Kovai Nagar road to destination and back
    for (const rider of this.riders) {
      if (rider.status === 'Delivering' && rider.assignedOrderId) {
        const order = this.orders.find((o) => o.id === rider.assignedOrderId);
        if (!order) {
          rider.status = 'Available';
          rider.assignedOrderId = null;
          continue;
        }
        const tripDuration = order.destination.travelSeconds / Math.max(0.8, rider.speedMultiplier);
        rider.progress01 = Math.min(1, rider.progress01 + dt / Math.max(2, tripDuration));
        rider.worldX = order.destination.worldDirX * rider.progress01 * 18;
        rider.worldZ = 6.9;
        rider.facingYaw = order.destination.worldDirX > 0 ? Math.PI / 2 : -Math.PI / 2;

        if (rider.progress01 >= 1) {
          // Order delivered! Credit authoritative EconomyService & record real Reputation review
          const onTime = order.timeRemainingSeconds > 0;
          const clock = this.gm.time.getSnapshot();
          const tip = onTime ? Math.round(6 + order.packedQualityScore * 0.08) : 0;
          const payout = onTime ? order.netPayout : Math.round(order.netPayout * 0.8);

          this.gm.economy.recordCustomerSale({
            day: clock.day,
            formattedTime: clock.formattedTime,
            customerName: `${order.customerName} (KovaiBite)`,
            recipeId: order.recipeId,
            recipeName: `${order.quantity}x ${order.recipeName}`,
            grade: onTime ? 'Hot Delivery' : 'Late Delivery',
            baseAmount: payout,
            tipAmount: tip,
            handledBy: rider.name,
          });
          this.gm.progression.addXp(onTime ? 26 : 10, `KovaiBite ${order.id} delivered`);

          const recipeDef = this.gm.recipes.find((r) => r.id === order.recipeId);
          let stars = onTime ? 4.7 : 2.4;
          if (this.reputation) {
            const rev = this.reputation.recordExperience({
              customerName: order.customerName,
              recipeId: order.recipeId,
              recipeName: order.recipeName,
              channel: 'OnlineDelivery',
              matchedOrder: true,
              drinkQualityScore: order.packedQualityScore,
              actualPrice: Math.round(order.itemSubtotal / order.quantity),
              fairBasePrice: recipeDef?.basePrice ?? 25,
              waitPatienceRatio: order.timeRemainingSeconds / Math.max(1, order.timeLimitSeconds),
              shopCleanliness: opts?.cleanliness ?? 85,
              staffBehaviorScore: opts?.staffBehavior ?? 84,
              seatingComfortScore: 80,
              servedBy: rider.name,
              deliveryOnTime: onTime,
            });
            stars = rev.overallStars;
          }

          order.status = 'Delivered';
          order.ratingStars = stars;
          this.stats.completedCount += 1;
          this.stats.totalRevenue += payout + tip;
          this.ratingSum += stars;
          this.ratingCount += 1;
          this.stats.averageRating = Math.round((this.ratingSum / this.ratingCount) * 10) / 10;

          rider.deliveriesCompleted += 1;
          rider.averageRating = Math.round(((rider.averageRating * 3 + stars) / 4) * 10) / 10;
          rider.status = 'Returning';
          rider.assignedOrderId = null;
          rider.facingYaw = order.destination.worldDirX > 0 ? -Math.PI / 2 : Math.PI / 2;
          completedOrders.push(order);
        }
      } else if (rider.status === 'Returning') {
        const returnDuration = 6 / Math.max(0.8, rider.speedMultiplier);
        rider.progress01 = Math.max(0, rider.progress01 - dt / returnDuration);
        const dirSign = rider.worldX >= 0 ? 1 : -1;
        rider.worldX = dirSign * rider.progress01 * 18;
        rider.worldZ = 6.9;

        if (rider.progress01 <= 0.01) {
          rider.progress01 = 0;
          rider.status = 'Available';
          rider.worldX = 4.8 + this.riders.indexOf(rider) * 1.1;
          rider.facingYaw = -Math.PI / 2;
        }
      }
    }

    return { completedOrders, newIncoming };
  }

  public serializeSaveData(): string {
    const payload: OnlineDeliverySaveData = {
      riders: this.riders.map((r) => ({ ...r })),
      orders: this.orders.slice(0, 25).map((o) => ({ ...o })),
      stats: { ...this.stats },
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(json?: string): void {
    if (!json) return;
    try {
      const parsed = JSON.parse(json) as Partial<OnlineDeliverySaveData>;
      if (Array.isArray(parsed.riders)) this.riders = parsed.riders.map((r) => ({ ...r }));
      if (Array.isArray(parsed.orders)) this.orders = parsed.orders.map((o) => ({ ...o }));
      if (parsed.stats) this.stats = { ...this.stats, ...parsed.stats };
      this.orderSeq = this.orders.length + 1;
    } catch {
      // Ignore malformed payload
    }
  }
}
