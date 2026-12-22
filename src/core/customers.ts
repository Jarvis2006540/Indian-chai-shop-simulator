import type { ChaiCookingSystem, PreparedDrink } from './cooking';
import { getAssignedHouseForNpc } from './livingHouses';
import type { GameManager } from './Services';
import type { DayPhase } from './types';

export type CustomerArchetypeId = 'regular' | 'commuter' | 'student' | 'connoisseur';

export type CustomerAIState =
  | 'WalkingToSeat'
  | 'WaitingAtTable'
  | 'SippingTea'
  | 'LeavingHappy'
  | 'LeavingAngry';

export interface Vec2 {
  x: number;
  z: number;
}

export interface TableSeatSpec {
  pos: Vec2;
  approachPos: Vec2;
  faceYaw: number;
  label: string;
}

export interface NavObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CustomerArchetype {
  id: CustomerArchetypeId;
  label: string;
  walkSpeed: number; // meters / sec
  patienceSeconds: number;
  maxTipBonus: number;
  reputationWeight: number;
  preferredRecipeIds: readonly string[];
  shirtColors: readonly string[];
  accentColors: readonly string[];
}

export interface CustomerOrderState {
  orderId: string;
  customerId: string;
  customerName: string;
  archetypeId: CustomerArchetypeId;
  archetypeLabel: string;
  recipeId: string;
  recipeName: string;
  basePrice: number;
  patienceRemaining: number;
  patienceMax: number;
  patienceRatio: number; // 0..1
  queueIndex: number; // arrival / order slot index
  seatLabel?: string;
  status: 'Queued' | 'AtCounter' | 'Served' | 'Expired';
}

export interface CustomerAgentSnapshot {
  id: string;
  name: string;
  archetypeId: CustomerArchetypeId;
  archetypeLabel: string;
  state: CustomerAIState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  queueIndex: number; // -1 if not in queue
  seatIndex: number; // -1 if not seated
  shirtColor: string;
  accentColor: string;
  skinTone: string;
  holdingCup: boolean;
  cupLiquidColor: string | null;
  homeHouseId: string;
  homeHouseName: string;
  order: CustomerOrderState | null;
}

export interface CustomerServeResult {
  ok: boolean;
  customerName: string;
  matchedOrder: boolean;
  payout: number;
  tip: number;
  xpEarned: number;
  reputationDelta: number;
  message: string;
}

export interface CustomerUpdateEvents {
  newArrivals: CustomerAgentSnapshot[];
  angryDepartures: { customerName: string; recipeName: string }[];
  finishedSipSpots: { x: number; z: number; label: string }[];
  queueUpdated: boolean;
}

export const CUSTOMER_ARCHETYPES: readonly CustomerArchetype[] = [
  {
    id: 'regular',
    label: 'Daily Regular',
    walkSpeed: 1.35,
    patienceSeconds: 95,
    maxTipBonus: 8,
    reputationWeight: 1,
    preferredRecipeIds: ['normal_chai', 'ginger_chai', 'strong_chai', 'elaichi_chai'],
    shirtColors: ['#d8c4a0', '#4f738a', '#b66945', '#687f5a'],
    accentColors: ['#7a3520', '#233b4d', '#e5c17d', '#3e4e34'],
  },
  {
    id: 'commuter',
    label: 'Office Commuter',
    walkSpeed: 1.72,
    patienceSeconds: 62,
    maxTipBonus: 14,
    reputationWeight: 1,
    preferredRecipeIds: ['strong_chai', 'filter_coffee', 'ginger_chai', 'black_tea'],
    shirtColors: ['#e2e7ee', '#7da0ba', '#8998a8', '#d5d2c9'],
    accentColors: ['#2a3542', '#1f2b38', '#424952', '#52392b'],
  },
  {
    id: 'student',
    label: 'College Student',
    walkSpeed: 1.55,
    patienceSeconds: 78,
    maxTipBonus: 10,
    reputationWeight: 1,
    preferredRecipeIds: ['masala_chai', 'lemon_tea', 'horlicks', 'badam_milk', 'normal_chai'],
    shirtColors: ['#c25846', '#3a7a6c', '#d49a3a', '#6a5b8c'],
    accentColors: ['#28363c', '#f2e4cc', '#332822', '#e8d9bd'],
  },
  {
    id: 'connoisseur',
    label: 'Chai Connoisseur',
    walkSpeed: 1.28,
    patienceSeconds: 86,
    maxTipBonus: 22,
    reputationWeight: 2,
    preferredRecipeIds: ['saffron_chai', 'sukku_malli_tea', 'elaichi_chai', 'green_tea', 'masala_chai'],
    shirtColors: ['#8c2f39', '#2b5951', '#7d4d2a', '#b88336'],
    accentColors: ['#e8c068', '#d9a441', '#f3dfb6', '#5e2219'],
  },
];

const CUSTOMER_POOL_NAMES = [
  'Karthik (Coimbatore)',
  'Meenakshi Amma',
  'Senthil (Mill Rd)',
  'Priya (PSG Tech)',
  'Aravind (Town Hall)',
  'Lakshmi Narayanan',
  'Bala (Gandhipuram)',
  'Divya Krishnan',
  'Prakash (Peelamedu)',
  'Revathi Sundaram',
  'Vignesh (Saibaba Colony)',
  'Anitha Moorthy',
];

const SKIN_TONES = ['#c58c63', '#b3764d', '#9c623d', '#d19d74', '#8d5533'];

// Baked Shop Waypoints matching single-story Chai Adda GLB geometry (y=-0.02, z=-0.65)
export const SHOP_SPAWN_POINTS: readonly Vec2[] = [
  { x: -7.2, z: 6.5 },
  { x: 7.4, z: 6.5 },
  { x: 1.6, z: 6.75 },
];

export const SHOP_DOORWAY_WAYPOINT: Vec2 = { x: 1.6, z: 3.1 };

// Queue stands clearly on the front (+Z) side of the Chai Adda L-counter near the serving bell
export const COUNTER_QUEUE_SPOTS: readonly { pos: Vec2; faceYaw: number }[] = [
  { pos: { x: -1.45, z: 0.78 }, faceYaw: Math.PI },
  { pos: { x: -0.55, z: 1.25 }, faceYaw: Math.PI },
  { pos: { x: 0.45, z: 1.68 }, faceYaw: Math.PI },
];

export const SIPPING_SPOTS: readonly TableSeatSpec[] = [
  {
    pos: { x: 1.9, z: -1.93 },
    approachPos: { x: 1.9, z: -1.35 },
    faceYaw: Math.PI,
    label: 'Center Cafe Table (Seat 1)',
  },
  {
    pos: { x: 2.83, z: -1.93 },
    approachPos: { x: 2.83, z: -1.35 },
    faceYaw: Math.PI,
    label: 'Center Cafe Table (Seat 2)',
  },
  {
    pos: { x: 4.17, z: -1.47 },
    approachPos: { x: 3.55, z: -1.47 },
    faceYaw: Math.PI / 2,
    label: 'East Cafe Table (Seat 1)',
  },
  {
    pos: { x: 4.17, z: -0.53 },
    approachPos: { x: 3.55, z: -0.53 },
    faceYaw: Math.PI / 2,
    label: 'East Cafe Table (Seat 2)',
  },
];

// Obstacle boxes matching playable Chai Adda GLB floorplan (L-counter, tables, walls & veranda)
export const DEFAULT_SHOP_NAV_OBSTACLES: readonly NavObstacleBox[] = [
  // L-shaped Serving Counter (front bar + left return)
  { minX: -6.32, maxX: -0.86, minZ: -0.82, maxZ: 0.28 },
  { minX: -6.34, maxX: -5.22, minZ: -3.35, maxZ: -0.6 },
  // Interior wooden pillar at L-counter corner (`node#95/96`) & kitchen partition wall (`node#54`)
  { minX: -0.86, maxX: -0.4, minZ: -0.02, maxZ: 0.48 },
  { minX: -0.82, maxX: -0.44, minZ: -5.22, maxZ: -3.58 },
  // Rear Prep Bench, Spice Cabinet & Dairy Fridge
  { minX: -6.75, maxX: -0.88, minZ: -5.15, maxZ: -4.15 },
  // Back wall split around Rear Alley Exit Door (x: -0.55..0.41)
  { minX: -7.15, maxX: -0.6, minZ: -5.5, maxZ: -4.92 },
  { minX: 0.46, maxX: 7.55, minZ: -5.5, maxZ: -4.92 },
  // Left wall
  { minX: -7.1, maxX: -6.58, minZ: -5.4, maxZ: 0.5 },
  // East wall & counter bench
  { minX: 6.15, maxX: 8.2, minZ: -5.1, maxZ: 3.1 },
  { minX: 0.9, maxX: 6.9, minZ: -4.95, maxZ: -4.15 },
  // Front veranda left & right benches/parapets leaving main entrance open (-0.42..3.69)
  { minX: -6.85, maxX: -0.42, minZ: 2.7, maxZ: 3.6 },
  { minX: 3.68, maxX: 7.95, minZ: 2.7, maxZ: 3.6 },
  // Two interior round cafe tables + stools
  { minX: 1.72, maxX: 3.12, minZ: -3.55, maxZ: -2.25 },
  { minX: 4.45, maxX: 5.75, minZ: -1.55, maxZ: -0.25 },
  { minX: 3.88, maxX: 4.46, minZ: -1.75, maxZ: -1.18 },
  { minX: 3.88, maxX: 4.46, minZ: -0.82, maxZ: -0.24 },
  // Outdoor veranda snack display tables
  { minX: 4.05, maxX: 7.25, minZ: 4.05, maxZ: 4.91 },
  { minX: -5.27, maxX: -3.22, minZ: 4.05, maxZ: 4.91 },
];

/**
 * Baked 2D Grid NavMesh mirror of Unity's NavMeshSurface + NavMeshObstacle carving.
 * Supports deterministic A* pathfinding with agent radius padding and line-of-sight smoothing.
 */
export class ShopNavMesh {
  public readonly minX = -9.6;
  public readonly maxX = 9.6;
  public readonly minZ = -5.4;
  public readonly maxZ = 7.6;
  public readonly cellSize = 0.4;
  public readonly agentRadius = 0.24;
  public readonly cols: number;
  public readonly rows: number;
  private readonly walkable: Uint8Array;

  constructor(obstacles: readonly NavObstacleBox[] = DEFAULT_SHOP_NAV_OBSTACLES) {
    this.cols = Math.ceil((this.maxX - this.minX) / this.cellSize);
    this.rows = Math.ceil((this.maxZ - this.minZ) / this.cellSize);
    this.walkable = new Uint8Array(this.cols * this.rows);
    this.bake(obstacles);
  }

  public bake(obstacles: readonly NavObstacleBox[]): void {
    this.walkable.fill(1);
    const pad = this.agentRadius;
    for (let r = 0; r < this.rows; r++) {
      const wz = this.minZ + (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const wx = this.minX + (c + 0.5) * this.cellSize;
        // Block exterior side flanks outside Chai Adda walls (keep front veranda & street open)
        if (wz < 2.8 && (wx < -7.0 || wx > 7.5)) {
          this.walkable[r * this.cols + c] = 0;
          continue;
        }
        for (const box of obstacles) {
          if (
            wx >= box.minX - pad &&
            wx <= box.maxX + pad &&
            wz >= box.minZ - pad &&
            wz <= box.maxZ + pad
          ) {
            this.walkable[r * this.cols + c] = 0;
            break;
          }
        }
      }
    }
  }

  public worldToCell(x: number, z: number): { c: number; r: number } {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cellSize)));
    return { c, r };
  }

  public cellToWorld(c: number, r: number): Vec2 {
    return {
      x: this.minX + (c + 0.5) * this.cellSize,
      z: this.minZ + (r + 0.5) * this.cellSize,
    };
  }

  public isCellWalkable(c: number, r: number): boolean {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return false;
    return this.walkable[r * this.cols + c] === 1;
  }

  public isPointWalkable(x: number, z: number): boolean {
    const { c, r } = this.worldToCell(x, z);
    return this.isCellWalkable(c, r);
  }

  /**
   * Equivalent to Unity's NavMesh.SamplePosition — snaps any point to the nearest walkable cell.
   */
  public sampleNearestWalkable(x: number, z: number): { c: number; r: number } {
    const start = this.worldToCell(x, z);
    if (this.isCellWalkable(start.c, start.r)) return start;

    for (let radius = 1; radius <= 6; radius++) {
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nc = start.c + dc;
          const nr = start.r + dr;
          if (this.isCellWalkable(nc, nr)) return { c: nc, r: nr };
        }
      }
    }
    return start;
  }

  /**
   * Computes an 8-directional A* path with corner-cutting prevention and waypoint smoothing.
   */
  public findPath(from: Vec2, to: Vec2): Vec2[] {
    const s = this.sampleNearestWalkable(from.x, from.z);
    const g = this.sampleNearestWalkable(to.x, to.z);
    const startIdx = s.r * this.cols + s.c;
    const goalIdx = g.r * this.cols + g.c;

    if (startIdx === goalIdx) {
      return [{ x: to.x, z: to.z }];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    const openList: number[] = [startIdx];

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(g.c - s.c, g.r - s.r);
    inOpen[startIdx] = 1;

    const dirs: readonly [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let found = false;
    while (openList.length > 0) {
      let bestPos = 0;
      let current = openList[0];
      let bestF = fScore[current];
      for (let i = 1; i < openList.length; i++) {
        const idx = openList[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        found = true;
        break;
      }

      openList[bestPos] = openList[openList.length - 1];
      openList.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cr = Math.floor(current / this.cols);
      const cc = current - cr * this.cols;

      for (const [dc, dr, cost] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (!this.isCellWalkable(nc, nr)) continue;
        // Prevent diagonal clipping across blocked obstacle corners
        if (dc !== 0 && dr !== 0) {
          if (!this.isCellWalkable(cc + dc, cr) || !this.isCellWalkable(cc, cr + dr)) {
            continue;
          }
        }
        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(g.c - nc, g.r - nr);
          if (!inOpen[nIdx]) {
            openList.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) {
      return [{ x: to.x, z: to.z }];
    }

    const rawPoints: Vec2[] = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const r = Math.floor(cur / this.cols);
      const c = cur - r * this.cols;
      rawPoints.push(this.cellToWorld(c, r));
      cur = cameFrom[cur];
    }
    rawPoints.reverse();
    if (rawPoints.length > 0) {
      rawPoints[rawPoints.length - 1] = { x: to.x, z: to.z };
    }

    return this.smoothPath(from, rawPoints);
  }

  private hasLineOfSight(a: Vec2, b: Vec2): boolean {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(2, Math.ceil(dist / (this.cellSize * 0.45)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = a.x + (b.x - a.x) * t;
      const sz = a.z + (b.z - a.z) * t;
      if (!this.isPointWalkable(sx, sz)) return false;
    }
    return true;
  }

  private smoothPath(start: Vec2, points: Vec2[]): Vec2[] {
    if (points.length <= 2) return points;
    const smoothed: Vec2[] = [];
    let anchor = start;
    let i = 0;
    while (i < points.length) {
      let furthest = i;
      for (let j = points.length - 1; j > i; j--) {
        if (this.hasLineOfSight(anchor, points[j])) {
          furthest = j;
          break;
        }
      }
      smoothed.push(points[furthest]);
      anchor = points[furthest];
      i = furthest + 1;
    }
    return smoothed;
  }
}

interface InternalCustomerAgent {
  id: string;
  name: string;
  archetype: CustomerArchetype;
  state: CustomerAIState;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  path: Vec2[];
  pathIndex: number;
  targetYaw: number;
  queueIndex: number;
  seatIndex: number;
  sipTimer: number;
  shirtColor: string;
  accentColor: string;
  skinTone: string;
  holdingCup: boolean;
  cupLiquidColor: string | null;
  homeHouseId: string;
  homeHouseName: string;
  order: CustomerOrderState | null;
}

function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export interface CustomerGameplayHooks {
  trafficMultiplier?: number;
  drinkQualityBonus?: number;
  checkoutTipBonus?: number;
  customSeats?: readonly TableSeatSpec[];
  getCustomerLoyaltyTip?: (customerName: string) => number;
  onOrderCompleted?: (ev: {
    customerName: string;
    recipeId: string;
    recipeName: string;
    matchedOrder: boolean;
    drinkQualityScore: number;
    actualPrice: number;
    fairBasePrice: number;
    waitPatienceRatio: number;
    servedBy: string;
    totalPayout: number;
  }) => void;
  onOrderExpired?: (customerName: string, recipeName: string) => void;
}

/**
 * Phase 4: Complete Customer AI, Baked NavMesh Pathfinding, Local Obstacle Avoidance & Order Queue Manager.
 * Mirrors Unity CustomerSpawner + CustomerQueueSystem + CustomerAI (NavMeshAgent) + OrderManager.
 */
export class CustomerAISystem {
  private readonly gm: GameManager;
  private readonly cooking: ChaiCookingSystem;
  public readonly navMesh: ShopNavMesh;

  private readonly agents: InternalCustomerAgent[] = [];
  private readonly seatOccupants: (string | null)[] = new Array(SIPPING_SPOTS.length).fill(null);

  private customerCounter = 1;
  private orderCounter = 1;
  private spawnTimer = 2.0;
  private readonly baseSeatCount = SIPPING_SPOTS.length;
  private tableFullBlocked = false;
  private totalServedToday = 0;
  private totalLostToday = 0;
  private gameplayHooks: (() => CustomerGameplayHooks) | null = null;

  private getSeatSpecs(): TableSeatSpec[] {
    const custom = this.gameplayHooks?.().customSeats;
    if (!custom || custom.length === 0) return [...SIPPING_SPOTS];
    const all = [...SIPPING_SPOTS, ...custom];
    while (this.seatOccupants.length < all.length) {
      this.seatOccupants.push(null);
    }
    return all;
  }

  private getSeatSpec(seatIndex: number): TableSeatSpec | null {
    if (seatIndex < 0) return null;
    const all = this.getSeatSpecs();
    return all[seatIndex] ?? null;
  }

  public setGameplayHooks(provider: () => CustomerGameplayHooks): void {
    this.gameplayHooks = provider;
  }

  constructor(
    gameManager: GameManager,
    cookingSystem: ChaiCookingSystem,
    obstacles: readonly NavObstacleBox[] = DEFAULT_SHOP_NAV_OBSTACLES,
  ) {
    this.gm = gameManager;
    this.cooking = cookingSystem;
    this.navMesh = new ShopNavMesh(obstacles);
    this.reset();
  }

  public reset(): void {
    this.agents.length = 0;
    this.seatOccupants.fill(null);
    this.customerCounter = 1;
    this.orderCounter = 1;
    // Shop begins closed with ZERO customers trapped inside; first guest walks in from outside after shutter opens
    this.spawnTimer = 1.4;
    this.tableFullBlocked = false;
    this.totalServedToday = 0;
    this.totalLostToday = 0;
  }

  public getSpawnIntervalForPhase(phase: DayPhase): number {
    const rep = this.gm.progression.getSnapshot().reputation;
    const repSpeedup = Math.max(0.72, 1.15 - rep * 0.004);
    switch (phase) {
      case 'Morning':
        return 11.5 * repSpeedup; // Morning chai rush
      case 'Afternoon':
        return 16.0 * repSpeedup;
      case 'Evening':
        return 10.5 * repSpeedup; // Evening tea-time rush
      case 'Night':
        return 22.0 * repSpeedup;
    }
  }

  public getFreeSeatSlot(): number {
    const seats = this.getSeatSpecs();
    for (let i = 0; i < seats.length; i++) {
      if ((this.seatOccupants[i] ?? null) === null) return i;
    }
    return -1;
  }

  public isTableFull(): boolean {
    const maxSeats = this.getSeatSpecs().length;
    return this.getFreeSeatSlot() === -1 || this.agents.length >= maxSeats;
  }

  public getActiveOrders(): CustomerOrderState[] {
    const orders: CustomerOrderState[] = [];
    for (const agent of this.agents) {
      if (agent.order && (agent.order.status === 'Queued' || agent.order.status === 'AtCounter')) {
        orders.push({ ...agent.order });
      }
    }
    orders.sort((a, b) => a.queueIndex - b.queueIndex);
    return orders;
  }

  public getFrontWaitingCustomer(): CustomerAgentSnapshot | null {
    let best: InternalCustomerAgent | null = null;
    for (const a of this.agents) {
      if (
        a.order &&
        a.order.status !== 'Served' &&
        (a.state === 'WaitingAtTable' || a.state === 'WalkingToSeat')
      ) {
        if (!best || (best.state !== 'WaitingAtTable' && a.state === 'WaitingAtTable') || a.queueIndex < best.queueIndex) {
          best = a;
        }
      }
    }
    return best ? this.toSnapshot(best) : null;
  }

  public getCustomerById(customerId: string): CustomerAgentSnapshot | null {
    const found = this.agents.find((a) => a.id === customerId);
    return found ? this.toSnapshot(found) : null;
  }

  public getAllCustomers(): CustomerAgentSnapshot[] {
    return this.agents.map((a) => this.toSnapshot(a));
  }

  public setCustomerPosition(customerId: string, x: number, z: number): void {
    const found = this.agents.find((a) => a.id === customerId);
    if (
      found &&
      (found.state === 'WalkingToSeat' ||
        found.state === 'LeavingHappy' ||
        found.state === 'LeavingAngry')
    ) {
      found.x = x;
      found.z = z;
    }
  }

  public getStats(): { servedToday: number; lostToday: number; activeCount: number; queuedCount: number } {
    return {
      servedToday: this.totalServedToday,
      lostToday: this.totalLostToday,
      activeCount: this.agents.length,
      queuedCount: this.getActiveOrders().length,
    };
  }

  public spawnCustomer(options?: {
    archetypeId?: CustomerArchetypeId;
    startNearEntrance?: boolean;
  }): CustomerAgentSnapshot | null {
    // Do not enter shop while all table seats are occupied or a departing guest is still exiting
    const seats = this.getSeatSpecs();
    if (this.agents.length >= seats.length) return null;
    const seatSlot = this.getFreeSeatSlot();
    if (seatSlot === -1) return null;

    const idx = this.customerCounter - 1;
    const archetype = options?.archetypeId
      ? CUSTOMER_ARCHETYPES.find((a) => a.id === options.archetypeId) ?? CUSTOMER_ARCHETYPES[0]
      : CUSTOMER_ARCHETYPES[idx % CUSTOMER_ARCHETYPES.length];

    const id = `cust_${this.customerCounter}`;
    const name = CUSTOMER_POOL_NAMES[idx % CUSTOMER_POOL_NAMES.length];
    this.customerCounter += 1;

    const spawnPos = options?.startNearEntrance
      ? { x: 0.45, z: 6.25 }
      : { ...SHOP_SPAWN_POINTS[idx % SHOP_SPAWN_POINTS.length] };

    const recipe = this.pickRecipeForArchetype(archetype);
    const orderId = `ord_${this.orderCounter++}`;
    const seat = seats[seatSlot];
    const order: CustomerOrderState = {
      orderId,
      customerId: id,
      customerName: name,
      archetypeId: archetype.id,
      archetypeLabel: archetype.label,
      recipeId: recipe.id,
      recipeName: recipe.displayName,
      basePrice: this.gm.economy.getRecipePrice(recipe.id, recipe.basePrice),
      patienceRemaining: archetype.patienceSeconds,
      patienceMax: archetype.patienceSeconds,
      patienceRatio: 1,
      queueIndex: seatSlot,
      seatLabel: seat.label,
      status: 'Queued',
    };

    const home = getAssignedHouseForNpc(name);
    const path = this.navMesh.findPath(spawnPos, seat.approachPos);

    const agent: InternalCustomerAgent = {
      id,
      name,
      archetype,
      state: 'WalkingToSeat',
      x: spawnPos.x,
      z: spawnPos.z,
      yaw: Math.PI,
      speed: 0,
      walkCycle: 0,
      path,
      pathIndex: 0,
      targetYaw: seat.faceYaw,
      queueIndex: seatSlot,
      seatIndex: seatSlot,
      sipTimer: 0,
      shirtColor: archetype.shirtColors[idx % archetype.shirtColors.length],
      accentColor: archetype.accentColors[idx % archetype.accentColors.length],
      skinTone: SKIN_TONES[idx % SKIN_TONES.length],
      holdingCup: false,
      cupLiquidColor: null,
      order,
      homeHouseId: home.id,
      homeHouseName: `${home.houseNumber} ${home.name}`,
    };

    this.seatOccupants[seatSlot] = id;
    this.agents.push(agent);
    return this.toSnapshot(agent);
  }

  /**
   * Advances spawning, NavMesh path following, local agent obstacle avoidance,
   * seated table waiting (no serving time limit), tea sipping, and departures.
   */
  public update(dtSeconds: number): CustomerUpdateEvents {
    const dt = Math.max(0, Math.min(dtSeconds, 0.25));
    const events: CustomerUpdateEvents = {
      newArrivals: [],
      angryDepartures: [],
      finishedSipSpots: [],
      queueUpdated: false,
    };

    const clock = this.gm.time.getSnapshot();
    const closedForNight = this.gm.isShopClosedForNight();
    const hookCtx = this.gameplayHooks?.();
    if (clock.isShopOpen && !closedForNight) {
      if (this.isTableFull()) {
        // Hold entry until a seated guest finishes drinking tea and exits the shop
        this.tableFullBlocked = true;
      } else {
        const trafficMult = Math.max(0.5, Math.min(2.2, hookCtx?.trafficMultiplier ?? 1));
        this.spawnTimer -= dt * trafficMult;
        if (this.spawnTimer <= 0) {
          const spawned = this.spawnCustomer();
          if (spawned) {
            events.newArrivals.push(spawned);
            events.queueUpdated = true;
          }
          this.spawnTimer = this.getSpawnIntervalForPhase(clock.dayPhase);
        }
      }
    }

    const toRemove: string[] = [];

    for (const agent of this.agents) {
      if (
        agent.state === 'WalkingToSeat' ||
        agent.state === 'LeavingHappy' ||
        agent.state === 'LeavingAngry'
      ) {
        const arrived = this.stepAgentAlongPath(agent, dt);
        if (arrived) {
          if (agent.state === 'WalkingToSeat') {
            const seat = this.getSeatSpec(agent.seatIndex);
            if (seat) {
              agent.x = seat.pos.x;
              agent.z = seat.pos.z;
              agent.yaw = seat.faceYaw;
              agent.targetYaw = seat.faceYaw;
            }
            agent.speed = 0;
            if (agent.order && agent.order.status !== 'Served') {
              agent.state = 'WaitingAtTable';
              agent.order.status = 'AtCounter';
              events.queueUpdated = true;
            } else {
              agent.state = 'SippingTea';
              agent.sipTimer = 6.5;
            }
          } else {
            toRemove.push(agent.id);
          }
        }
      } else if (agent.state === 'WaitingAtTable') {
        agent.speed = 0;
        const diff = normalizeAngleDiff(agent.targetYaw, agent.yaw);
        agent.yaw += diff * Math.min(1, 6 * dt);
        if (closedForNight) {
          const spot = this.getSeatSpec(agent.seatIndex);
          if (spot) {
            agent.x = spot.approachPos.x;
            agent.z = spot.approachPos.z;
          }
          this.releaseSeatSlot(agent.id);
          this.sendAgentToExit(agent, 'LeavingHappy');
        }
        // Serving time limit removed: seated guests wait patiently at their table until served
      } else if (agent.state === 'SippingTea') {
        agent.speed = 0;
        const diff = normalizeAngleDiff(agent.targetYaw, agent.yaw);
        agent.yaw += diff * Math.min(1, 5 * dt);
        agent.sipTimer -= dt;
        if (agent.sipTimer <= 0) {
          const spot = this.getSeatSpec(agent.seatIndex);
          events.finishedSipSpots.push({
            x: spot ? spot.pos.x : agent.x,
            z: spot ? spot.pos.z : agent.z,
            label: spot ? spot.label : 'Shop Floor',
          });
          if (spot) {
            agent.x = spot.approachPos.x;
            agent.z = spot.approachPos.z;
          }
          this.releaseSeatSlot(agent.id);
          agent.holdingCup = false;
          this.sendAgentToExit(agent, 'LeavingHappy');
        }
      }
    }

    if (toRemove.length > 0) {
      for (const id of toRemove) {
        const idx = this.agents.findIndex((a) => a.id === id);
        if (idx >= 0) this.agents.splice(idx, 1);
      }
      if (this.tableFullBlocked && !this.isTableFull()) {
        this.tableFullBlocked = false;
        this.spawnTimer = Math.min(this.spawnTimer, 1.0);
      }
      events.queueUpdated = true;
    }

    return events;
  }

  /**
   * Hands a prepared drink to a seated customer (or the best matching / waiting seated customer).
   * Pays cash + quality tip, grants XP & reputation, and lets the guest sip tea at their table.
   */
  public serveDrink(
    drink: PreparedDrink,
    targetCustomerId?: string,
    options?: { handledBy?: string; extraTip?: number },
  ): CustomerServeResult {
    let agent: InternalCustomerAgent | undefined;

    if (targetCustomerId) {
      agent = this.agents.find(
        (a) =>
          a.id === targetCustomerId &&
          a.order &&
          a.order.status !== 'Served' &&
          (a.state === 'WaitingAtTable' || a.state === 'WalkingToSeat'),
      );
    }

    if (!agent) {
      const waiting = this.agents
        .filter(
          (a) =>
            a.order &&
            a.order.status !== 'Served' &&
            (a.state === 'WaitingAtTable' || a.state === 'WalkingToSeat'),
        )
        .sort((a, b) => {
          if (a.state !== b.state) return a.state === 'WaitingAtTable' ? -1 : 1;
          return a.queueIndex - b.queueIndex;
        });

      agent = waiting.find((a) => a.order?.recipeId === drink.recipeId) ?? waiting[0];
    }

    if (!agent || !agent.order) {
      return {
        ok: false,
        customerName: 'Counter',
        matchedOrder: false,
        payout: 0,
        tip: 0,
        xpEarned: 0,
        reputationDelta: 0,
        message: 'No customer is waiting at a table right now — wait for the next guest to enter.',
      };
    }

    const order = agent.order;
    const matchedOrder = drink.recipeId === order.recipeId && !drink.wasBurnt;
    const speedFactor = 1;

    let tip = 0;
    if (matchedOrder && drink.qualityScore >= 60) {
      const qualityFactor = (drink.qualityScore - 50) / 50; // 0.2..1.0
      tip = Math.max(0, Math.round(agent.archetype.maxTipBonus * (0.5 + 0.5 * qualityFactor)));
    }
    if (matchedOrder && (drink.brewMethodBonus ?? 0) > 0) {
      tip += Math.max(2, Math.round((drink.brewMethodBonus ?? 0) * 0.6));
    }
    if (options?.extraTip && options.extraTip > 0 && matchedOrder) {
      tip += Math.round(options.extraTip);
    }

    const orderMultiplier = matchedOrder ? 1.15 : 0.72;
    const basePayout = Math.max(5, Math.round(drink.computedPrice * orderMultiplier));
    const xpEarned = drink.wasBurnt
      ? 4
      : matchedOrder
        ? Math.round(20 + drink.qualityScore * 0.22)
        : 10;

    let repDelta = 0;
    if (drink.wasBurnt) {
      repDelta = -4 * agent.archetype.reputationWeight;
    } else if (!matchedOrder) {
      repDelta = -1;
    } else if (drink.grade === 'S' || drink.grade === 'A') {
      repDelta = 3 * agent.archetype.reputationWeight;
    } else if (drink.grade === 'B') {
      repDelta = 1;
    } else if (drink.grade === 'F') {
      repDelta = -2;
    }

    const clock = this.gm.time.getSnapshot();
    const ctx = this.gameplayHooks?.();
    const loyaltyTip = ctx?.getCustomerLoyaltyTip ? ctx.getCustomerLoyaltyTip(agent.name) : 0;
    const checkoutBonus = matchedOrder && ctx?.checkoutTipBonus ? ctx.checkoutTipBonus : 0;
    const finalTip = tip + loyaltyTip + checkoutBonus;
    const finalTotalPayout = basePayout + finalTip;

    this.gm.economy.recordCustomerSale({
      recipeId: drink.recipeId ?? order.recipeId,
      recipeName: drink.displayName,
      customerName: agent.name,
      grade: drink.grade,
      baseAmount: basePayout,
      tipAmount: finalTip,
      handledBy: options?.handledBy ?? 'Owner',
      day: clock.day,
      formattedTime: clock.formattedTime,
    });
    this.gm.progression.addXp(xpEarned, `Served ${agent.name}`);
    if (repDelta !== 0) {
      this.gm.progression.adjustReputation(repDelta);
    }

    if (ctx?.onOrderCompleted) {
      const recipeDef = this.gm.recipes.find((r) => r.id === order.recipeId);
      ctx.onOrderCompleted({
        customerName: agent.name,
        recipeId: order.recipeId,
        recipeName: order.recipeName,
        matchedOrder,
        drinkQualityScore: Math.min(100, drink.qualityScore + (ctx.drinkQualityBonus ?? 0)),
        actualPrice: basePayout,
        fairBasePrice: recipeDef?.basePrice ?? order.basePrice,
        waitPatienceRatio: speedFactor,
        servedBy: options?.handledBy ?? 'Owner',
        totalPayout: finalTotalPayout,
      });
    }

    order.status = 'Served';
    agent.holdingCup = true;
    agent.cupLiquidColor = drink.liquidColorHex;
    this.totalServedToday += 1;

    if (drink.wasBurnt) {
      const spot = this.getSeatSpec(agent.seatIndex);
      if (spot && agent.state === 'WaitingAtTable') {
        agent.x = spot.approachPos.x;
        agent.z = spot.approachPos.z;
      }
      this.releaseSeatSlot(agent.id);
      this.sendAgentToExit(agent, 'LeavingAngry');
    } else if (agent.state === 'WaitingAtTable') {
      // Customer is already seated at their shop table — begin sipping tea right there!
      agent.state = 'SippingTea';
      agent.sipTimer = 6.5;
    } else {
      // Customer was still walking to their seat; once they arrive they will sit & sip tea
      agent.state = 'WalkingToSeat';
    }

    const tipText = finalTip > 0 ? ` (incl. ₹${finalTip} tip)` : '';
    const message = matchedOrder
      ? `Served ${drink.displayName} (${drink.grade}, ${drink.qualityScore}%) to ${agent.name} · +₹${finalTotalPayout}${tipText}`
      : `Served ${drink.displayName} (${drink.grade}) — ${agent.name} ordered ${order.recipeName} · +₹${finalTotalPayout}`;

    return {
      ok: true,
      customerName: agent.name,
      matchedOrder,
      payout: finalTotalPayout,
      tip: finalTip,
      xpEarned,
      reputationDelta: repDelta,
      message,
    };
  }

  private releaseSeatSlot(customerId: string): void {
    const idx = this.seatOccupants.indexOf(customerId);
    if (idx >= 0) this.seatOccupants[idx] = null;
    const agent = this.agents.find((a) => a.id === customerId);
    if (agent) {
      agent.seatIndex = -1;
      agent.queueIndex = -1;
    }
  }

  private sendAgentToExit(agent: InternalCustomerAgent, state: 'LeavingHappy' | 'LeavingAngry'): void {
    const exitPos = SHOP_SPAWN_POINTS[this.customerCounter % SHOP_SPAWN_POINTS.length];
    agent.state = state;
    agent.path = this.navMesh.findPath({ x: agent.x, z: agent.z }, exitPos);
    agent.pathIndex = 0;
    agent.targetYaw = 0;
  }

  private stepAgentAlongPath(agent: InternalCustomerAgent, dt: number): boolean {
    if (agent.pathIndex >= agent.path.length) {
      agent.speed = 0;
      return true;
    }

    const wp = agent.path[agent.pathIndex];
    const dx = wp.x - agent.x;
    const dz = wp.z - agent.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= 0.14) {
      agent.pathIndex += 1;
      if (agent.pathIndex >= agent.path.length) {
        agent.x = wp.x;
        agent.z = wp.z;
        agent.speed = 0;
        return true;
      }
      return false;
    }

    // Desired direction along baked NavMesh waypoint
    let dirX = dx / dist;
    let dirZ = dz / dist;

    // Local Agent-to-Agent Obstacle Avoidance (separation steering mirrors Unity NavMeshAgent avoidance)
    let sepX = 0;
    let sepZ = 0;
    const avoidDist = 0.78;
    for (const other of this.agents) {
      if (other.id === agent.id) continue;
      const ox = agent.x - other.x;
      const oz = agent.z - other.z;
      const od = Math.hypot(ox, oz);
      if (od > 0.001 && od < avoidDist) {
        const push = (avoidDist - od) / avoidDist;
        sepX += (ox / od) * push * 0.85;
        sepZ += (oz / od) * push * 0.85;
      }
    }

    dirX += sepX;
    dirZ += sepZ;
    const len = Math.hypot(dirX, dirZ) || 1;
    dirX /= len;
    dirZ /= len;

    const moveSpeed = agent.state === 'LeavingAngry' ? agent.archetype.walkSpeed * 1.18 : agent.archetype.walkSpeed;
    const step = Math.min(dist, moveSpeed * dt);
    const candX = agent.x + dirX * step;
    const candZ = agent.z + dirZ * step;

    // Respect baked NavMesh walkability on avoidance push
    if (this.navMesh.isPointWalkable(candX, candZ)) {
      agent.x = candX;
      agent.z = candZ;
    } else {
      // Fallback directly along validated A* segment
      agent.x += (dx / dist) * step;
      agent.z += (dz / dist) * step;
    }

    agent.speed = moveSpeed;
    agent.walkCycle += step * 4.4;
    const desiredYaw = Math.atan2(dirX, dirZ);
    agent.yaw += normalizeAngleDiff(desiredYaw, agent.yaw) * Math.min(1, 9.5 * dt);
    return false;
  }

  private pickRecipeForArchetype(archetype: CustomerArchetype) {
    const unlocked = this.cooking.getUnlockedRecipes();
    const pool = unlocked.length > 0 ? unlocked : this.gm.recipes.slice(0, 1);

    // Prefer archetype favorites that are currently unlocked
    const favorites = pool.filter((r) => archetype.preferredRecipeIds.includes(r.id));
    const activePool = favorites.length > 0 ? favorites : pool;
    return activePool[(this.orderCounter - 1) % activePool.length];
  }

  private toSnapshot(agent: InternalCustomerAgent): CustomerAgentSnapshot {
    const home = getAssignedHouseForNpc(agent.name);
    return {
      id: agent.id,
      name: agent.name,
      archetypeId: agent.archetype.id,
      archetypeLabel: agent.archetype.label,
      state: agent.state,
      x: agent.x,
      z: agent.z,
      yaw: agent.yaw,
      speed: agent.speed,
      walkCycle: agent.walkCycle,
      queueIndex: agent.queueIndex,
      seatIndex: agent.seatIndex,
      shirtColor: agent.shirtColor,
      accentColor: agent.accentColor,
      skinTone: agent.skinTone,
      holdingCup: agent.holdingCup,
      cupLiquidColor: agent.cupLiquidColor,
      homeHouseId: home.id,
      homeHouseName: `${home.houseNumber} ${home.name}`,
      order: agent.order ? { ...agent.order } : null,
    };
  }
}
