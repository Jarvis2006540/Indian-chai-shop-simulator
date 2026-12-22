import type { ChaiCookingSystem, DrinkQualityGrade, PreparedDrink } from './cooking';
import type { DistrictId } from './cityWorld';
import { getAssignedHouseForNpc } from './livingHouses';
import {
  DEFAULT_SHOP_NAV_OBSTACLES,
  SHOP_DOORWAY_WAYPOINT,
  ShopNavMesh,
  type CustomerAISystem,
  type Vec2,
} from './customers';
import type { GameManager } from './Services';
import type { RecipeData } from './types';

export type EmployeeRole =
  | 'TeaMaster'
  | 'Assistant'
  | 'Cashier'
  | 'Server'
  | 'Cleaner'
  | 'StoreManager'
  | 'DeliveryRider';

export type EmployeeShift = 'Morning' | 'Evening' | 'FullDay';

export type EmployeeTaskMode = 'Auto' | 'PriorityOnly' | 'RestBreak';

export type EmployeeAIState =
  | 'Idle'
  | 'WalkingToTask'
  | 'BrewingTea'
  | 'PreppingIngredients'
  | 'ProcessingOrder'
  | 'PickingUpDrink'
  | 'ServingCustomer'
  | 'CleaningMess'
  | 'ManagingFloor'
  | 'DeliveringOrder'
  | 'ReturningFromDelivery'
  | 'Resting'
  | 'OffShift';

export interface EmployeeRoleMetadata {
  role: EmployeeRole;
  label: string;
  shortLabel: string;
  description: string;
  baseDailyWage: number;
  baseHiringFee: number;
  apronColor: string;
  badgeColor: string;
  homePos: Vec2;
  homeYaw: number;
}

export interface RecruitmentCandidate {
  candidateId: string;
  name: string;
  role: EmployeeRole;
  skillLevel: number; // 1..5
  dailyWage: number;
  hiringFee: number;
  trait: string;
  shirtColor: string;
  apronColor: string;
  skinTone: string;
  assignedDistrictId?: DistrictId;
}

export interface EmployeeSnapshot {
  id: string;
  name: string;
  role: EmployeeRole;
  roleLabel: string;
  skillLevel: number;
  xp: number;
  nextSkillXp: number;
  dailyWage: number;
  shift: EmployeeShift;
  taskMode: EmployeeTaskMode;
  state: EmployeeAIState;
  currentTaskLabel: string;
  fatigue: number; // 0..100
  performanceRating: number; // 0..100
  productivityMultiplier: number; // ~0.6..1.6
  tasksCompletedToday: number;
  totalTasksCompleted: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  workAnimPhase: number;
  shirtColor: string;
  apronColor: string;
  skinTone: string;
  carryingProp: 'none' | 'cup' | 'broom' | 'ladle' | 'parcel' | 'clipboard';
  cupLiquidColor: string | null;
  onShift: boolean;
  assignedDistrictId: DistrictId;
  earnedToday: number;
  homeHouseId: string;
  homeHouseName: string;
}

export interface ReadyTrayDrink {
  trayId: string;
  drink: PreparedDrink;
  brewedBy: string;
  targetCustomerId: string | null;
  forDeliveryId: string | null;
  claimedByEmployeeId: string | null;
}

export interface DirtyMessSpot {
  messId: string;
  x: number;
  z: number;
  label: string;
  severity: number; // 1..2
  claimedByEmployeeId: string | null;
}

export interface ExternalDeliveryOrder {
  deliveryId: string;
  destinationName: string;
  recipeId: string;
  recipeName: string;
  payoutBonus: number;
  claimedByEmployeeId: string | null;
}

export interface EmployeeSaveEntry {
  id: string;
  name: string;
  role: EmployeeRole;
  skillLevel: number;
  xp: number;
  dailyWage: number;
  shift: EmployeeShift;
  taskMode: EmployeeTaskMode;
  fatigue: number;
  performanceRating: number;
  totalTasksCompleted: number;
  shirtColor: string;
  apronColor: string;
  skinTone: string;
  assignedDistrictId?: DistrictId;
}

export interface EmployeeSystemSaveData {
  employees: EmployeeSaveEntry[];
  cleanliness: number;
}

export interface BranchEmployeeSimContext {
  getBranchMultipliers: (districtId: DistrictId) => {
    districtName: string;
    footfallMultiplier: number;
    priceToleranceMultiplier: number;
    weatherMultiplier: number;
    cookSpeedMultiplier: number;
  };
  onBranchSale?: (districtId: DistrictId, earned: number, recipeName: string) => void;
}
export interface EmployeeUpdateEvents {
  completedJobs: { employeeName: string; role: EmployeeRole; summary: string }[];
  ordersChanged: boolean;
}

export const EMPLOYEE_ROLES: Record<EmployeeRole, EmployeeRoleMetadata> = {
  TeaMaster: {
    role: 'TeaMaster',
    label: 'Tea Master',
    shortLabel: 'Master',
    description: 'Brews actual ordered recipes at the Gas Stove using real stock & places cups on Ready Tray.',
    baseDailyWage: 280,
    baseHiringFee: 450,
    apronColor: '#8c3b20',
    badgeColor: '#f5cb78',
    homePos: { x: -4.45, z: -1.35 },
    homeYaw: 0,
  },
  Assistant: {
    role: 'Assistant',
    label: 'Kitchen Assistant',
    shortLabel: 'Asst',
    description: 'Preps milk & spices behind the counter (+25% Tea Master brew speed) and brews backup chai.',
    baseDailyWage: 180,
    baseHiringFee: 280,
    apronColor: '#5c4b37',
    badgeColor: '#d9c19c',
    homePos: { x: -3.35, z: -1.85 },
    homeYaw: 0,
  },
  Cashier: {
    role: 'Cashier',
    label: 'Cashier',
    shortLabel: 'Cashier',
    description: 'Processes counter orders & payments at the Khata Desk, adding billing accuracy tip bonuses.',
    baseDailyWage: 210,
    baseHiringFee: 320,
    apronColor: '#254a42',
    badgeColor: '#8ce0cb',
    homePos: { x: -2.55, z: -3.45 },
    homeYaw: Math.PI,
  },
  Server: {
    role: 'Server',
    label: 'Floor Server',
    shortLabel: 'Server',
    description: 'Physically carries hot chai cups from Ready Tray to waiting customers across the shop.',
    baseDailyWage: 190,
    baseHiringFee: 300,
    apronColor: '#2c465c',
    badgeColor: '#a6d2f2',
    homePos: { x: 0.45, z: -1.35 },
    homeYaw: Math.PI,
  },
  Cleaner: {
    role: 'Cleaner',
    label: 'Shop Cleaner',
    shortLabel: 'Cleaner',
    description: 'Walks to actual dirty cups & tea spills at tables/veranda and sweeps them clean for reputation.',
    baseDailyWage: 165,
    baseHiringFee: 240,
    apronColor: '#4e5d3a',
    badgeColor: '#b7db8a',
    homePos: { x: 0.85, z: 0.55 },
    homeYaw: 0,
  },
  StoreManager: {
    role: 'StoreManager',
    label: 'Store Manager',
    shortLabel: 'Manager',
    description: 'Supervises shop floor, boosts all staff productivity by +18% & lowers fatigue drain by 30%.',
    baseDailyWage: 340,
    baseHiringFee: 600,
    apronColor: '#3b2b4a',
    badgeColor: '#d7b8f5',
    homePos: { x: -0.85, z: -2.15 },
    homeYaw: 0,
  },
  DeliveryRider: {
    role: 'DeliveryRider',
    label: 'Delivery Rider',
    shortLabel: 'Rider',
    description: 'Picks up hot parcel chai from counter and delivers to Coimbatore offices on Main Rd.',
    baseDailyWage: 220,
    baseHiringFee: 360,
    apronColor: '#a64b1c',
    badgeColor: '#ffd18c',
    homePos: { x: 1.65, z: 4.35 },
    homeYaw: 0,
  },
};

export const ALL_EMPLOYEE_ROLES: readonly EmployeeRole[] = [
  'TeaMaster',
  'Assistant',
  'Cashier',
  'Server',
  'Cleaner',
  'StoreManager',
  'DeliveryRider',
];

const REST_BENCH_POS: Vec2 = { x: 1.85, z: 4.55 };
const COUNTER_PICKUP_POS: Vec2 = { x: -1.55, z: 0.65 };
const DELIVERY_PICKUP_POS: Vec2 = { x: -1.15, z: 0.65 };
const DELIVERY_STREET_EXIT: Vec2 = { x: 4.6, z: 6.3 };

const DELIVERY_DESTINATIONS = [
  'DB Road Textile Office',
  'Coimbatore Clinic',
  'Cross Cut Rd Bookshop',
  'Lawley Rd Studio',
  'Brookefields Tech Desk',
];

const INITIAL_CANDIDATE_POOL: readonly RecruitmentCandidate[] = [
  {
    candidateId: 'cand_tm_1',
    name: 'Murugan Master',
    role: 'TeaMaster',
    skillLevel: 3,
    dailyWage: 300,
    hiringFee: 450,
    trait: '12 yrs Kovai Samovar veteran — brews Grade S Ginger & Masala Chai fast.',
    shirtColor: '#f2e8d5',
    apronColor: '#8c3b20',
    skinTone: '#a86b45',
  },
  {
    candidateId: 'cand_tm_2',
    name: 'Selvamani K.',
    role: 'TeaMaster',
    skillLevel: 2,
    dailyWage: 250,
    hiringFee: 360,
    trait: 'Steady morning brewer with low wastage on Assam CTC & milk.',
    shirtColor: '#d9c6a3',
    apronColor: '#7a2f1c',
    skinTone: '#bc8159',
  },
  {
    candidateId: 'cand_asst_1',
    name: 'Deepak Raja',
    role: 'Assistant',
    skillLevel: 2,
    dailyWage: 180,
    hiringFee: 280,
    trait: 'Quick ginger crusher & pantry runner; speeds up stove prep by +25%.',
    shirtColor: '#7c93a6',
    apronColor: '#5c4b37',
    skinTone: '#c58c63',
  },
  {
    candidateId: 'cand_cash_1',
    name: 'Kavitha Devi',
    role: 'Cashier',
    skillLevel: 3,
    dailyWage: 220,
    hiringFee: 320,
    trait: 'Fast khata billing & polite counter service (+₹4 tip bonus on orders).',
    shirtColor: '#e8c499',
    apronColor: '#254a42',
    skinTone: '#b3764d',
  },
  {
    candidateId: 'cand_srv_1',
    name: 'Arjun Pandian',
    role: 'Server',
    skillLevel: 2,
    dailyWage: 190,
    hiringFee: 300,
    trait: 'Nimble floor runner who delivers steaming kulhads before patience drops.',
    shirtColor: '#d6dde3',
    apronColor: '#2c465c',
    skinTone: '#9c623d',
  },
  {
    candidateId: 'cand_srv_2',
    name: 'Nithya S.',
    role: 'Server',
    skillLevel: 3,
    dailyWage: 225,
    hiringFee: 360,
    trait: 'Warm hospitality — earns extra tips from Commuters and Connoisseurs.',
    shirtColor: '#d6a5a5',
    apronColor: '#2c465c',
    skinTone: '#c79067',
  },
  {
    candidateId: 'cand_cln_1',
    name: 'Ramesh Babu',
    role: 'Cleaner',
    skillLevel: 2,
    dailyWage: 165,
    hiringFee: 240,
    trait: 'Keeps teak tables, veranda bench & tiles spotless after every guest.',
    shirtColor: '#b5c2a8',
    apronColor: '#4e5d3a',
    skinTone: '#8d5533',
  },
  {
    candidateId: 'cand_mgr_1',
    name: 'Sundaravel M.',
    role: 'StoreManager',
    skillLevel: 3,
    dailyWage: 340,
    hiringFee: 600,
    trait: 'Organizes shift pace — +18% team productivity & -30% staff fatigue.',
    shirtColor: '#e6e1d8',
    apronColor: '#3b2b4a',
    skinTone: '#b0744b',
  },
  {
    candidateId: 'cand_del_1',
    name: 'Surya Prakash',
    role: 'DeliveryRider',
    skillLevel: 2,
    dailyWage: 220,
    hiringFee: 360,
    trait: 'Knows every Coimbatore & DB Road shortcut for hot parcel chai drops.',
    shirtColor: '#e8b366',
    apronColor: '#a64b1c',
    skinTone: '#a56842',
  },
];

interface InternalEmployee {
  id: string;
  name: string;
  role: EmployeeRole;
  skillLevel: number;
  xp: number;
  dailyWage: number;
  shift: EmployeeShift;
  taskMode: EmployeeTaskMode;
  state: EmployeeAIState;
  currentTaskLabel: string;
  fatigue: number;
  performanceRating: number;
  tasksCompletedToday: number;
  totalTasksCompleted: number;
  x: number;
  z: number;
  yaw: number;
  targetYaw: number;
  speed: number;
  walkCycle: number;
  workAnimPhase: number;
  path: Vec2[];
  pathIndex: number;
  workTimer: number;
  workDuration: number;
  shirtColor: string;
  apronColor: string;
  skinTone: string;
  assignedDistrictId: DistrictId;
  earnedToday: number;
  branchSaleCooldown: number;
  carryingProp: EmployeeSnapshot['carryingProp'];
  cupLiquidColor: string | null;
  // Exclusive task reservation handles (prevents conflicting jobs!)
  activeTargetCustomerId: string | null;
  activeTargetTrayId: string | null;
  activeTargetMessId: string | null;
  activeTargetDeliveryId: string | null;
  brewingRecipeId: string | null;
  carriedDrink: PreparedDrink | null;
  patrolToggle: boolean;
}

function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function gradeFromScore(score: number): DrinkQualityGrade {
  if (score >= 90) return 'S';
  if (score >= 76) return 'A';
  if (score >= 60) return 'B';
  if (score >= 42) return 'C';
  return 'F';
}

function priceMultiplierForGrade(grade: DrinkQualityGrade): number {
  switch (grade) {
    case 'S':
      return 1.3;
    case 'A':
      return 1.12;
    case 'B':
      return 1.0;
    case 'C':
      return 0.78;
    case 'F':
      return 0.35;
  }
}

export function isHourWithinShift(hour: number, shift: EmployeeShift): boolean {
  if (shift === 'FullDay') return hour >= 6 && hour < 22;
  if (shift === 'Morning') return hour >= 6 && hour < 14;
  return hour >= 14 && hour < 22;
}

/**
 * Phase 7: Complete Employee Hiring, Shift/Fatigue Management, Priority Task Queue
 * with Conflict Prevention, and Physical 3D Job Execution on the ShopNavMesh.
 */
export class EmployeeAISystem {
  private readonly gm: GameManager;
  private readonly cooking: ChaiCookingSystem;
  private readonly customers: CustomerAISystem;
  private readonly navMesh: ShopNavMesh;

  private readonly employees: InternalEmployee[] = [];
  private readonly candidates: RecruitmentCandidate[] = [];
  private readonly readyTray: ReadyTrayDrink[] = [];
  private readonly dirtyMesses: DirtyMessSpot[] = [];
  private readonly externalDeliveries: ExternalDeliveryOrder[] = [];

  private empSeq = 1;
  private traySeq = 1;
  private messSeq = 1;
  private deliverySeq = 1;
  private deliverySpawnTimer = 9;
  private cleanliness = 94; // 0..100
  private branchSimContext: (() => BranchEmployeeSimContext) | null = null;

  private readonly unsubs: (() => void)[] = [];

  public setBranchSimContext(provider: (() => BranchEmployeeSimContext) | null): void {
    this.branchSimContext = provider;
  }

  constructor(
    gameManager: GameManager,
    cookingSystem: ChaiCookingSystem,
    customerSystem: CustomerAISystem,
  ) {
    this.gm = gameManager;
    this.cooking = cookingSystem;
    this.customers = customerSystem;
    this.navMesh = new ShopNavMesh(DEFAULT_SHOP_NAV_OBSTACLES);
    this.reset();

    // Register authoritative payroll callback with GameManager so wages deduct ONCE on endDay()
    this.gm.setPayrollProvider(() => ({
      totalWages: this.getDailyPayrollTotal(),
      activeCount: this.employees.length,
    }));

    this.unsubs.push(
      this.gm.events.subscribe('dayChanged', () => {
        for (const emp of this.employees) {
          emp.tasksCompletedToday = 0;
          emp.earnedToday = 0;
          emp.fatigue = Math.max(0, emp.fatigue - 55); // Overnight rest
          this.releaseEmployeeLocks(emp);
          emp.state = 'Idle';
          emp.carryingProp = 'none';
          emp.cupLiquidColor = null;
          emp.carriedDrink = null;
        }
        this.readyTray.length = 0;
        this.externalDeliveries.length = 0;
      }),
    );
  }

  public dispose(): void {
    this.gm.setPayrollProvider(null);
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
  }

  public reset(): void {
    this.employees.length = 0;
    this.readyTray.length = 0;
    this.dirtyMesses.length = 0;
    this.externalDeliveries.length = 0;
    this.candidates.length = 0;
    for (const c of INITIAL_CANDIDATE_POOL) {
      this.candidates.push({ ...c });
    }
    this.empSeq = 1;
    this.traySeq = 1;
    this.messSeq = 1;
    this.deliverySeq = 1;
    this.deliverySpawnTimer = 7;
    this.cleanliness = 94;
  }

  public getCandidates(): readonly RecruitmentCandidate[] {
    return this.candidates;
  }

  public getEmployees(districtId?: DistrictId): EmployeeSnapshot[] {
    const hour = this.gm.time.getSnapshot().hour;
    const managerBoost = this.hasActiveManager(hour);
    const list = districtId
      ? this.employees.filter((e) => e.assignedDistrictId === districtId)
      : this.employees;
    return list.map((e) => this.toSnapshot(e, hour, managerBoost));
  }

  public getBranchFinancialSummary(
    districtId: DistrictId,
    externalBranchRevenue = 0,
  ): {
    staffCount: number;
    staffEarnedToday: number;
    grossRevenue: number;
    employeeCoolie: number;
    netAfterCoolie: number;
  } {
    const branchStaff = this.employees.filter((e) => e.assignedDistrictId === districtId);
    const employeeCoolie = branchStaff.reduce((sum, e) => sum + e.dailyWage, 0);
    const staffEarnedToday = branchStaff.reduce((sum, e) => sum + e.earnedToday, 0);
    const grossRevenue = Math.max(staffEarnedToday, externalBranchRevenue);
    return {
      staffCount: branchStaff.length,
      staffEarnedToday,
      grossRevenue,
      employeeCoolie,
      netAfterCoolie: grossRevenue - employeeCoolie,
    };
  }

  public setEmployeeBranch(employeeId: string, districtId: DistrictId): { ok: boolean; message: string } {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (!emp) return { ok: false, message: 'Employee not found.' };
    if (emp.assignedDistrictId === districtId) {
      return { ok: true, message: `${emp.name} is already assigned to this branch.` };
    }
    const maxAtTarget = districtId === 'central_market' ? 7 : 4;
    if (this.employees.filter((e) => e.assignedDistrictId === districtId).length >= maxAtTarget) {
      return { ok: false, message: `Target branch already has ${maxAtTarget} staff assigned.` };
    }
    this.releaseEmployeeLocks(emp);
    emp.assignedDistrictId = districtId;
    emp.state = 'Idle';
    emp.currentTaskLabel =
      districtId === 'central_market'
        ? `Transferred to Central Market shop`
        : `Working ${districtId.replace('_', ' ')} branch counter`;
    return { ok: true, message: `Assigned ${emp.name} to ${districtId.replace('_', ' ')} branch.` };
  }

  public getReadyTrayDrinks(): readonly ReadyTrayDrink[] {
    return this.readyTray;
  }

  public getDirtyMesses(): readonly DirtyMessSpot[] {
    return this.dirtyMesses;
  }

  public getExternalDeliveries(): readonly ExternalDeliveryOrder[] {
    return this.externalDeliveries;
  }

  public getCleanliness(): number {
    return Math.round(this.cleanliness);
  }

  public getDailyPayrollTotal(): number {
    return this.employees.reduce((sum, e) => sum + e.dailyWage, 0);
  }

  public spawnDirtyMess(x: number, z: number, label: string): DirtyMessSpot | null {
    if (this.dirtyMesses.length >= 6) return null;
    // Slight scatter so multiple messes near a table remain distinct
    const jitterX = ((this.messSeq % 3) - 1) * 0.22;
    const jitterZ = (((this.messSeq + 1) % 3) - 1) * 0.18;
    const mess: DirtyMessSpot = {
      messId: `mess_${this.messSeq++}`,
      x: Math.max(-5.5, Math.min(5.9, x + jitterX)),
      z: Math.max(-3.9, Math.min(4.9, z + jitterZ)),
      label,
      severity: 1,
      claimedByEmployeeId: null,
    };
    this.dirtyMesses.push(mess);
    this.cleanliness = Math.max(20, this.cleanliness - 9);
    return mess;
  }

  public spawnExternalDeliveryOrder(): ExternalDeliveryOrder | null {
    if (this.externalDeliveries.length >= 3) return null;
    const unlocked = this.cooking.getUnlockedRecipes();
    const pool = unlocked.length > 0 ? unlocked : this.gm.recipes.slice(0, 2);
    const pick = pool[(this.deliverySeq - 1) % pool.length];
    const dest = DELIVERY_DESTINATIONS[(this.deliverySeq - 1) % DELIVERY_DESTINATIONS.length];
    const order: ExternalDeliveryOrder = {
      deliveryId: `del_${this.deliverySeq++}`,
      destinationName: dest,
      recipeId: pick.id,
      recipeName: pick.displayName,
      payoutBonus: 18,
      claimedByEmployeeId: null,
    };
    this.externalDeliveries.push(order);
    return order;
  }

  public hireCandidate(
    candidateId: string,
    shift: EmployeeShift = 'FullDay',
    districtId: DistrictId = 'central_market',
  ): { ok: boolean; employee?: EmployeeSnapshot; message: string } {
    const idx = this.candidates.findIndex((c) => c.candidateId === candidateId);
    if (idx < 0) return { ok: false, message: 'Candidate is no longer available.' };
    const maxAtBranch = districtId === 'central_market' ? 7 : 4;
    const currentAtBranch = this.employees.filter((e) => e.assignedDistrictId === districtId).length;
    if (currentAtBranch >= maxAtBranch) {
      return {
        ok: false,
        message: `${districtId === 'central_market' ? 'Main shop' : 'Branch'} is at maximum ${maxAtBranch} active staff members.`,
      };
    }

    const cand = this.candidates[idx];
    if (!this.gm.economy.canAfford(cand.hiringFee)) {
      return {
        ok: false,
        message: `Need ₹${cand.hiringFee} hiring fee for ${cand.name} (${EMPLOYEE_ROLES[cand.role].label}).`,
      };
    }

    const clock = this.gm.time.getSnapshot();
    const paid = this.gm.economy.debit(
      cand.hiringFee,
      `Hired ${cand.name} (${EMPLOYEE_ROLES[cand.role].label})`,
      clock.day,
      clock.formattedTime,
      'EmployeeSalary',
    );
    if (!paid) return { ok: false, message: 'Could not deduct hiring fee.' };

    const meta = EMPLOYEE_ROLES[cand.role];
    const spawnPos: Vec2 = { x: SHOP_DOORWAY_WAYPOINT.x, z: SHOP_DOORWAY_WAYPOINT.z };
    const isOuterBranch = districtId !== 'central_market';
    const emp: InternalEmployee = {
      id: `emp_${this.empSeq++}`,
      name: cand.name,
      role: cand.role,
      skillLevel: cand.skillLevel,
      xp: 0,
      dailyWage: cand.dailyWage,
      shift,
      taskMode: 'Auto',
      state: isOuterBranch ? 'BrewingTea' : 'WalkingToTask',
      currentTaskLabel: isOuterBranch
        ? `Running ${districtId.replace('_', ' ')} branch counter`
        : `Reporting to ${meta.label} station`,
      fatigue: 8,
      performanceRating: 74 + cand.skillLevel * 4,
      tasksCompletedToday: 0,
      totalTasksCompleted: 0,
      x: spawnPos.x,
      z: spawnPos.z,
      yaw: Math.PI,
      targetYaw: meta.homeYaw,
      speed: 0,
      walkCycle: 0,
      workAnimPhase: 0,
      path: isOuterBranch ? [] : this.navMesh.findPath(spawnPos, meta.homePos),
      pathIndex: 0,
      workTimer: 0,
      workDuration: 0,
      shirtColor: cand.shirtColor,
      apronColor: cand.apronColor,
      skinTone: cand.skinTone,
      assignedDistrictId: districtId,
      earnedToday: 0,
      branchSaleCooldown: 5.5,
      carryingProp: cand.role === 'Cleaner' ? 'broom' : cand.role === 'StoreManager' ? 'clipboard' : 'none',
      cupLiquidColor: null,
      activeTargetCustomerId: null,
      activeTargetTrayId: null,
      activeTargetMessId: null,
      activeTargetDeliveryId: null,
      brewingRecipeId: null,
      carriedDrink: null,
      patrolToggle: false,
    };

    this.employees.push(emp);
    this.candidates.splice(idx, 1);

    // Replenish a fresh local recruit for that role so every Kovai Nagar branch can always hire
    const firstNames = ['Arjun', 'Divya', 'Sathish', 'Nandhini', 'Murali', 'Priya', 'Vasanth', 'Kalaivani', 'Karthik', 'Sneha'];
    const suffixNames = ['(RS Puram)', '(Peelamedu)', '(Saibaba Colony)', '(Race Course)', '(Gandhipuram)', '(SIDCO)'];
    const seqNum = this.empSeq + this.candidates.length;
    this.candidates.push({
      candidateId: `cand_dyn_${seqNum}_${Date.now()}`,
      name: `${firstNames[seqNum % firstNames.length]} ${suffixNames[seqNum % suffixNames.length]}`,
      role: cand.role,
      skillLevel: 1 + (seqNum % 2),
      dailyWage: meta.baseDailyWage + (seqNum % 2) * 20,
      hiringFee: meta.baseHiringFee + (seqNum % 2) * 35,
      trait: `Coimbatore ${meta.label} recruit ready for Central or District branches.`,
      shirtColor: cand.shirtColor,
      apronColor: cand.apronColor,
      skinTone: cand.skinTone,
    });

    this.gm.progression.addXp(25, `Hired ${emp.name}`);
    this.gm.events.publish('notification', {
      message: `Hired ${emp.name} (${meta.label}) for ${districtId === 'central_market' ? 'Central Market' : districtId.replace('_', ' ')} · Coolie ₹${emp.dailyWage}/day`,
      tone: 'success',
    });

    // If hiring a Cleaner when main shop has no messes yet, spawn 1 realistic used cup on a table
    if (!isOuterBranch && emp.role === 'Cleaner' && this.dirtyMesses.length === 0) {
      this.spawnDirtyMess(1.32, -2.9, 'Center Cafe Table');
    }
    // If hiring a DeliveryRider on main shop, ensure an immediate takeaway order is queued
    if (!isOuterBranch && emp.role === 'DeliveryRider' && this.externalDeliveries.length === 0) {
      this.spawnExternalDeliveryOrder();
    }

    return {
      ok: true,
      employee: this.toSnapshot(emp, clock.hour, this.hasActiveManager(clock.hour)),
      message: `Hired ${emp.name} as ${meta.label}!`,
    };
  }

  public fireEmployee(employeeId: string): { ok: boolean; message: string } {
    const idx = this.employees.findIndex((e) => e.id === employeeId);
    if (idx < 0) return { ok: false, message: 'Employee not found.' };
    const emp = this.employees[idx];
    this.releaseEmployeeLocks(emp);
    this.employees.splice(idx, 1);

    // Return a fresh candidate for that role so player is never locked out of a role
    const meta = EMPLOYEE_ROLES[emp.role];
    this.candidates.push({
      candidateId: `cand_re_${Date.now()}_${this.empSeq++}`,
      name: emp.name,
      role: emp.role,
      skillLevel: Math.max(1, emp.skillLevel),
      dailyWage: emp.dailyWage,
      hiringFee: meta.baseHiringFee,
      trait: `Available ${meta.label} candidate ready to join RS Puram shift.`,
      shirtColor: emp.shirtColor,
      apronColor: emp.apronColor,
      skinTone: emp.skinTone,
    });

    this.gm.events.publish('notification', {
      message: `Terminated ${emp.name} (${meta.label}) from payroll.`,
      tone: 'info',
    });
    return { ok: true, message: `Terminated ${emp.name}.` };
  }

  public trainEmployee(employeeId: string): { ok: boolean; message: string } {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (!emp) return { ok: false, message: 'Employee not found.' };
    if (emp.skillLevel >= 5) {
      return { ok: false, message: `${emp.name} is already at Max Skill Lv.5.` };
    }
    const cost = 180 * emp.skillLevel;
    if (!this.gm.economy.canAfford(cost)) {
      return { ok: false, message: `Need ₹${cost} for ${emp.name}'s skill training.` };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      cost,
      `Staff Training: ${emp.name} to Lv.${emp.skillLevel + 1}`,
      clock.day,
      clock.formattedTime,
      'EmployeeSalary',
    );
    emp.skillLevel += 1;
    emp.xp = 0;
    emp.performanceRating = Math.min(100, emp.performanceRating + 6);
    emp.dailyWage += 25;
    this.gm.progression.addXp(20, `Trained ${emp.name}`);
    this.gm.events.publish('notification', {
      message: `Trained ${emp.name} to Skill Lv.${emp.skillLevel}! Faster & higher quality work.`,
      tone: 'success',
    });
    return { ok: true, message: `${emp.name} promoted to Skill Lv.${emp.skillLevel}!` };
  }

  public setEmployeeShift(employeeId: string, shift: EmployeeShift): boolean {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (!emp) return false;
    emp.shift = shift;
    return true;
  }

  public setEmployeeTaskMode(employeeId: string, mode: EmployeeTaskMode): boolean {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (!emp) return false;
    emp.taskMode = mode;
    if (mode === 'RestBreak') {
      this.releaseEmployeeLocks(emp);
      this.sendEmployeeTo(emp, REST_BENCH_POS, Math.PI, 'Resting', 'Taking scheduled rest break');
    } else if (emp.state === 'Resting') {
      emp.state = 'Idle';
      emp.currentTaskLabel = 'Ready for tasks';
    }
    return true;
  }

  /**
   * Advances physical NavMesh movement, task priority scheduling, exclusive target locking,
   * real ingredient consumption / tea brewing, order serving, cleaning, and fatigue/rest.
   */
  public update(dtSeconds: number): EmployeeUpdateEvents {
    const dt = Math.max(0, Math.min(dtSeconds, 0.25));
    const events: EmployeeUpdateEvents = { completedJobs: [], ordersChanged: false };
    if (this.employees.length === 0) return events;

    const clock = this.gm.time.getSnapshot();
    const hasManager = this.hasActiveManager(clock.hour);
    const hasActiveAssistant = this.employees.some(
      (e) =>
        e.assignedDistrictId === 'central_market' &&
        e.role === 'Assistant' &&
        isHourWithinShift(clock.hour, e.shift) &&
        e.state !== 'Resting' &&
        e.state !== 'OffShift',
    );

    // Spawn external delivery orders periodically if a DeliveryRider is employed at main shop
    if (
      this.employees.some((e) => e.role === 'DeliveryRider' && e.assignedDistrictId === 'central_market') &&
      clock.isShopOpen
    ) {
      this.deliverySpawnTimer -= dt;
      if (this.deliverySpawnTimer <= 0) {
        this.spawnExternalDeliveryOrder();
        this.deliverySpawnTimer = 16;
      }
    }

    const simCtx = this.branchSimContext?.();
    const centralCookMult = simCtx?.getBranchMultipliers('central_market').cookSpeedMultiplier ?? 1;

    for (const emp of this.employees) {
      const closedForNight = this.gm.isShopClosedForNight();
      const onShift = !closedForNight && isHourWithinShift(clock.hour, emp.shift);
      const productivity = this.computeProductivity(emp, hasManager);

      // Autonomous Outer District Branch Employee Work & Earnings (Gross revenue minus coolie)
      if (emp.assignedDistrictId !== 'central_market') {
        if (!onShift) {
          emp.state = 'OffShift';
          emp.currentTaskLabel = closedForNight
            ? `Heading home (${emp.assignedDistrictId.replace('_', ' ')})`
            : `Off-shift (${emp.shift})`;
          emp.fatigue = Math.max(0, emp.fatigue - dt * 4);
          continue;
        }
        emp.state = emp.role === 'DeliveryRider' ? 'DeliveringOrder' : 'BrewingTea';
        emp.workAnimPhase += dt * 3.2;
        if (clock.isShopOpen) {
          const bMult = simCtx?.getBranchMultipliers(emp.assignedDistrictId) ?? {
            districtName: emp.assignedDistrictId.replace('_', ' '),
            footfallMultiplier: 1.15,
            priceToleranceMultiplier: 1.0,
            weatherMultiplier: 1.0,
            cookSpeedMultiplier: 1.0,
          };
          const rolePace =
            emp.role === 'TeaMaster'
              ? 1.25
              : emp.role === 'Server' || emp.role === 'Cashier'
                ? 1.15
                : emp.role === 'DeliveryRider'
                  ? 1.1
                  : emp.role === 'StoreManager'
                    ? 0.95
                    : 1.0;
          const timeScaleFactor = Math.max(0.5, clock.timeScale / 1.5);
          emp.branchSaleCooldown -= dt * timeScaleFactor * bMult.footfallMultiplier * productivity * rolePace;
          if (emp.branchSaleCooldown <= 0) {
            emp.branchSaleCooldown = 7.5;
            const unlocked = this.cooking.getUnlockedRecipes();
            const pick = unlocked[emp.tasksCompletedToday % Math.max(1, unlocked.length)] ?? this.gm.recipes[0];
            const basePrice = this.gm.economy.getRecipePrice(pick.id, pick.basePrice);
            const tip = emp.role === 'Cashier' || emp.role === 'DeliveryRider' ? 5 : 3;
            const earned = Math.max(
              18,
              Math.round(basePrice * bMult.priceToleranceMultiplier * (0.92 + bMult.weatherMultiplier * 0.14)) + tip,
            );
            this.gm.economy.recordCustomerSale({
              recipeId: pick.id,
              recipeName: `${pick.displayName} (${bMult.districtName})`,
              customerName: `${bMult.districtName} Guest`,
              grade: 'A',
              baseAmount: earned - tip,
              tipAmount: tip,
              handledBy: `${emp.name} (${bMult.districtName})`,
              day: clock.day,
              formattedTime: clock.formattedTime,
            });
            emp.earnedToday += earned;
            this.awardEmployeeJobXp(emp, 10, 1);
            simCtx?.onBranchSale?.(emp.assignedDistrictId, earned, pick.displayName);
            emp.currentTaskLabel = `${bMult.districtName}: Earned ₹${emp.earnedToday} (Coolie ₹${emp.dailyWage})`;
            events.completedJobs.push({
              employeeName: emp.name,
              role: emp.role,
              summary: `Served ${pick.displayName} at ${bMult.districtName} (+₹${earned})`,
            });
          }
        }
        continue;
      }

      // 1. Shift / Night Home Check
      if (!onShift) {
        const home = getAssignedHouseForNpc(emp.name);
        if (emp.state !== 'OffShift') {
          this.releaseEmployeeLocks(emp);
          this.sendEmployeeTo(
            emp,
            closedForNight ? SHOP_DOORWAY_WAYPOINT : REST_BENCH_POS,
            Math.PI,
            'OffShift',
            closedForNight ? `Heading home to ${home.houseNumber} ${home.name}` : `Off-shift (${emp.shift})`,
          );
        } else {
          this.stepAlongPath(emp, dt, 1.45);
          emp.fatigue = Math.max(0, emp.fatigue - dt * 4.5);
        }
        continue;
      } else if (emp.state === 'OffShift') {
        emp.state = 'Idle';
        emp.currentTaskLabel = 'Starting shift';
      }

      // 2. Fatigue & Mandatory Rest Check (Priority 0 — overrides new tasks)
      if (emp.taskMode === 'RestBreak' || (emp.fatigue >= 88 && emp.state === 'Idle')) {
        if (emp.state !== 'Resting') {
          this.releaseEmployeeLocks(emp);
          this.sendEmployeeTo(emp, REST_BENCH_POS, Math.PI, 'Resting', 'Resting on veranda bench');
        }
      }

      if (emp.state === 'Resting') {
        const arrived = this.stepAlongPath(emp, dt, 1.5);
        if (arrived) {
          emp.fatigue = Math.max(0, emp.fatigue - dt * 8.5);
          emp.currentTaskLabel = `Resting (${Math.round(emp.fatigue)}% fatigue)`;
          if (emp.taskMode !== 'RestBreak' && emp.fatigue <= 25) {
            emp.state = 'Idle';
            emp.currentTaskLabel = 'Refreshed & ready';
          }
        }
        continue;
      }

      // Gentle fatigue drain while actively working (Manager cuts fatigue by 30%)
      const fatigueRate = emp.state === 'Idle' ? 0.3 : 1.15;
      emp.fatigue = Math.min(100, emp.fatigue + dt * fatigueRate * (hasManager ? 0.7 : 1.0));

      // 3. State Machine Execution
      if (emp.state === 'WalkingToTask') {
        const arrived = this.stepAlongPath(emp, dt, 1.75 * Math.min(1.25, productivity));
        if (arrived) {
          this.onArrivedAtTaskTarget(emp, productivity, hasActiveAssistant);
        }
      } else if (emp.state === 'BrewingTea') {
        emp.speed = 0;
        emp.workAnimPhase += dt * 5.2;
        const speedBoost = hasActiveAssistant ? 1.25 : 1.0;
        emp.workTimer -= dt * productivity * speedBoost * centralCookMult;
        if (emp.workTimer <= 0) {
          const summary = this.finishBrewingTea(emp);
          if (summary) events.completedJobs.push({ employeeName: emp.name, role: emp.role, summary });
        }
      } else if (emp.state === 'PreppingIngredients') {
        emp.speed = 0;
        emp.workAnimPhase += dt * 4.5;
        emp.workTimer -= dt * productivity;
        if (emp.workTimer <= 0) {
          this.awardEmployeeJobXp(emp, 8, 1);
          emp.state = 'Idle';
          emp.currentTaskLabel = 'Ready to assist kitchen';
        }
      } else if (emp.state === 'ProcessingOrder') {
        emp.speed = 0;
        emp.workAnimPhase += dt * 4.0;
        emp.workTimer -= dt * productivity;
        if (emp.workTimer <= 0) {
          const served = this.finishCashierProcess(emp);
          if (served) {
            events.completedJobs.push({ employeeName: emp.name, role: emp.role, summary: served });
            events.ordersChanged = true;
          }
        }
      } else if (emp.state === 'PickingUpDrink') {
        const arrived = this.stepAlongPath(emp, dt, 1.85 * Math.min(1.25, productivity));
        if (arrived) {
          this.onPickedUpDrinkForServing(emp);
        }
      } else if (emp.state === 'ServingCustomer') {
        const arrived = this.stepAlongPath(emp, dt, 1.85 * Math.min(1.25, productivity));
        if (arrived) {
          const summary = this.finishServingCustomer(emp);
          if (summary) {
            events.completedJobs.push({ employeeName: emp.name, role: emp.role, summary });
            events.ordersChanged = true;
          }
        }
      } else if (emp.state === 'CleaningMess') {
        emp.speed = 0;
        emp.workAnimPhase += dt * 6.5;
        emp.workTimer -= dt * productivity;
        if (emp.workTimer <= 0) {
          const summary = this.finishCleaningMess(emp);
          if (summary) {
            events.completedJobs.push({ employeeName: emp.name, role: emp.role, summary });
          }
        }
      } else if (emp.state === 'ManagingFloor') {
        emp.speed = 0;
        emp.workAnimPhase += dt * 2.5;
        emp.workTimer -= dt;
        if (emp.workTimer <= 0) {
          this.awardEmployeeJobXp(emp, 6, 1);
          emp.patrolToggle = !emp.patrolToggle;
          emp.state = 'Idle';
          emp.currentTaskLabel = 'Supervising shift';
        }
      } else if (emp.state === 'DeliveringOrder') {
        const arrived = this.stepAlongPath(emp, dt, 2.2 * Math.min(1.3, productivity));
        if (arrived) {
          const summary = this.finishExternalDelivery(emp);
          if (summary) {
            events.completedJobs.push({ employeeName: emp.name, role: emp.role, summary });
          }
        }
      } else if (emp.state === 'ReturningFromDelivery') {
        const arrived = this.stepAlongPath(emp, dt, 2.1);
        if (arrived) {
          emp.state = 'Idle';
          emp.carryingProp = 'none';
          emp.currentTaskLabel = 'Ready for next delivery';
        }
      } else if (emp.state === 'Idle') {
        this.assignNextPriorityTask(emp);
      }
    }

    return events;
  }

  public serializeSaveData(): string {
    const payload: EmployeeSystemSaveData = {
      employees: this.employees.map((e) => ({
        id: e.id,
        name: e.name,
        role: e.role,
        skillLevel: e.skillLevel,
        xp: e.xp,
        dailyWage: e.dailyWage,
        shift: e.shift,
        taskMode: e.taskMode,
        fatigue: Math.round(e.fatigue),
        performanceRating: Math.round(e.performanceRating),
        totalTasksCompleted: e.totalTasksCompleted,
        shirtColor: e.shirtColor,
        apronColor: e.apronColor,
        skinTone: e.skinTone,
        assignedDistrictId: e.assignedDistrictId,
      })),
      cleanliness: Math.round(this.cleanliness),
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(jsonStr?: string): boolean {
    if (!jsonStr) return false;
    try {
      const parsed = JSON.parse(jsonStr) as Partial<EmployeeSystemSaveData>;
      if (!parsed || typeof parsed !== 'object') return false;
      this.reset();
      if (typeof parsed.cleanliness === 'number' && Number.isFinite(parsed.cleanliness)) {
        this.cleanliness = Math.max(20, Math.min(100, parsed.cleanliness));
      }
      if (Array.isArray(parsed.employees)) {
        for (const s of parsed.employees) {
          if (!s || !EMPLOYEE_ROLES[s.role]) continue;
          const meta = EMPLOYEE_ROLES[s.role];
          this.employees.push({
            id: s.id || `emp_${this.empSeq++}`,
            name: s.name,
            role: s.role,
            skillLevel: Math.max(1, Math.min(5, Number(s.skillLevel) || 1)),
            xp: Math.max(0, Number(s.xp) || 0),
            dailyWage: Math.max(100, Number(s.dailyWage) || meta.baseDailyWage),
            shift: s.shift ?? 'FullDay',
            taskMode: s.taskMode ?? 'Auto',
            state: 'Idle',
            currentTaskLabel: `On duty (${meta.label})`,
            fatigue: Math.max(0, Math.min(100, Number(s.fatigue) || 10)),
            performanceRating: Math.max(40, Math.min(100, Number(s.performanceRating) || 78)),
            tasksCompletedToday: 0,
            totalTasksCompleted: Math.max(0, Number(s.totalTasksCompleted) || 0),
            x: meta.homePos.x,
            z: meta.homePos.z,
            yaw: meta.homeYaw,
            targetYaw: meta.homeYaw,
            speed: 0,
            walkCycle: 0,
            workAnimPhase: 0,
            path: [],
            pathIndex: 0,
            workTimer: 0,
            workDuration: 0,
            shirtColor: s.shirtColor || '#e2d7c3',
            apronColor: s.apronColor || meta.apronColor,
            skinTone: s.skinTone || '#b0744b',
            assignedDistrictId: s.assignedDistrictId || 'central_market',
            earnedToday: 0,
            branchSaleCooldown: 5.5,
            carryingProp: s.role === 'Cleaner' ? 'broom' : s.role === 'StoreManager' ? 'clipboard' : 'none',
            cupLiquidColor: null,
            activeTargetCustomerId: null,
            activeTargetTrayId: null,
            activeTargetMessId: null,
            activeTargetDeliveryId: null,
            brewingRecipeId: null,
            carriedDrink: null,
            patrolToggle: false,
          });
          // Remove matching candidate by name so they aren't duplicated in recruitment pool
          const cIdx = this.candidates.findIndex((c) => c.name === s.name);
          if (cIdx >= 0) this.candidates.splice(cIdx, 1);
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  private hasActiveManager(hour: number): boolean {
    return this.employees.some(
      (e) =>
        e.role === 'StoreManager' &&
        isHourWithinShift(hour, e.shift) &&
        e.state !== 'Resting' &&
        e.state !== 'OffShift',
    );
  }

  private computeProductivity(emp: InternalEmployee, hasManager: boolean): number {
    const skillFactor = 0.85 + emp.skillLevel * 0.13; // Lv1=0.98, Lv5=1.50
    const fatiguePenalty = emp.fatigue > 65 ? 1 - ((emp.fatigue - 65) / 35) * 0.35 : 1.0;
    const managerBonus = hasManager && emp.role !== 'StoreManager' ? 1.18 : 1.0;
    return Math.round(skillFactor * fatiguePenalty * managerBonus * 100) / 100;
  }

  private isCustomerAlreadyBrewedOrClaimed(customerId: string): boolean {
    if (this.readyTray.some((t) => t.targetCustomerId === customerId)) return true;
    return this.employees.some(
      (e) => e.activeTargetCustomerId === customerId && (e.role === 'TeaMaster' || e.role === 'Assistant'),
    );
  }

  private isCustomerBeingServed(customerId: string): boolean {
    return this.employees.some(
      (e) => e.activeTargetCustomerId === customerId && (e.role === 'Server' || e.role === 'Cashier'),
    );
  }

  /**
   * Role-specific Priority Task Scheduler with exclusive conflict locking.
   */
  private assignNextPriorityTask(emp: InternalEmployee): void {
    const meta = EMPLOYEE_ROLES[emp.role];

    if (emp.role === 'TeaMaster') {
      // Priority 1: Brew for a waiting customer who does not yet have a ready/in-progress cup
      const orders = this.customers.getActiveOrders();
      for (const ord of orders) {
        if (this.isCustomerAlreadyBrewedOrClaimed(ord.customerId)) continue;
        const recipe = this.gm.recipes.find((r) => r.id === ord.recipeId);
        if (!recipe || !this.hasIngredientsForRecipe(recipe)) continue;
        emp.activeTargetCustomerId = ord.customerId;
        emp.brewingRecipeId = recipe.id;
        emp.carryingProp = 'ladle';
        this.sendEmployeeTo(
          emp,
          meta.homePos,
          meta.homeYaw,
          'WalkingToTask',
          `Going to brew ${recipe.displayName} for ${ord.customerName}`,
        );
        return;
      }

      // Priority 2: Brew for a pending external delivery order
      for (const del of this.externalDeliveries) {
        if (this.readyTray.some((t) => t.forDeliveryId === del.deliveryId)) continue;
        if (this.employees.some((e) => e.activeTargetDeliveryId === del.deliveryId && e.role === 'TeaMaster')) {
          continue;
        }
        const recipe = this.gm.recipes.find((r) => r.id === del.recipeId);
        if (!recipe || !this.hasIngredientsForRecipe(recipe)) continue;
        emp.activeTargetDeliveryId = del.deliveryId;
        emp.brewingRecipeId = recipe.id;
        emp.carryingProp = 'ladle';
        this.sendEmployeeTo(
          emp,
          meta.homePos,
          meta.homeYaw,
          'WalkingToTask',
          `Brewing parcel ${recipe.displayName} (${del.destinationName})`,
        );
        return;
      }

      emp.currentTaskLabel = 'Standing by Gas Stove';
      return;
    }

    if (emp.role === 'Assistant') {
      const hasTeaMaster = this.employees.some((e) => e.role === 'TeaMaster');
      // If no Tea Master is hired, Assistant helps brew waiting Normal/Ginger Chai orders!
      if (!hasTeaMaster) {
        const orders = this.customers.getActiveOrders();
        for (const ord of orders) {
          if (this.isCustomerAlreadyBrewedOrClaimed(ord.customerId)) continue;
          const recipe = this.gm.recipes.find((r) => r.id === ord.recipeId);
          if (!recipe || !this.hasIngredientsForRecipe(recipe)) continue;
          emp.activeTargetCustomerId = ord.customerId;
          emp.brewingRecipeId = recipe.id;
          emp.carryingProp = 'ladle';
          this.sendEmployeeTo(
            emp,
            { x: -3.3, z: -3.35 },
            0,
            'WalkingToTask',
            `Helping brew ${recipe.displayName}`,
          );
          return;
        }
      }

      // Otherwise assist at Spice/Milk prep counter inside kitchen
      this.sendEmployeeTo(
        emp,
        emp.patrolToggle ? { x: -2.25, z: -3.35 } : { x: -3.3, z: -3.35 },
        0,
        'WalkingToTask',
        'Prepping spices & chilled milk',
      );
      emp.patrolToggle = !emp.patrolToggle;
      return;
    }

    if (emp.role === 'Server') {
      // Priority 1: Pick up an unclaimed Ready Tray drink & deliver physically to waiting customer
      for (const item of this.readyTray) {
        if (item.claimedByEmployeeId || item.forDeliveryId) continue;
        const targetCust = this.findMatchingWaitingCustomer(item);
        if (!targetCust || this.isCustomerBeingServed(targetCust.id)) continue;

        item.claimedByEmployeeId = emp.id;
        emp.activeTargetTrayId = item.trayId;
        emp.activeTargetCustomerId = targetCust.id;
        this.sendEmployeeTo(
          emp,
          COUNTER_PICKUP_POS,
          Math.PI,
          'PickingUpDrink',
          `Fetching ${item.drink.displayName} for ${targetCust.name}`,
        );
        return;
      }
      emp.currentTaskLabel = 'Waiting for ready chai on tray';
      return;
    }

    if (emp.role === 'Cashier') {
      // Priority 1: If a ready drink is waiting at counter for a customer and no Server claimed it, Cashier completes checkout & serves!
      for (const item of this.readyTray) {
        if (item.claimedByEmployeeId || item.forDeliveryId) continue;
        const targetCust = this.findMatchingWaitingCustomer(item);
        if (!targetCust || this.isCustomerBeingServed(targetCust.id)) continue;

        item.claimedByEmployeeId = emp.id;
        emp.activeTargetTrayId = item.trayId;
        emp.activeTargetCustomerId = targetCust.id;
        this.sendEmployeeTo(
          emp,
          meta.homePos,
          meta.homeYaw,
          'WalkingToTask',
          `Billing & serving ${targetCust.name}`,
        );
        return;
      }
      emp.currentTaskLabel = 'Staffing Khata Cash Desk';
      return;
    }

    if (emp.role === 'Cleaner') {
      // Priority 1: Claim oldest unclaimed actual dirty mess and walk to sweep it
      const mess = this.dirtyMesses.find((m) => !m.claimedByEmployeeId);
      if (mess) {
        mess.claimedByEmployeeId = emp.id;
        emp.activeTargetMessId = mess.messId;
        emp.carryingProp = 'broom';
        this.sendEmployeeTo(
          emp,
          { x: mess.x, z: mess.z },
          0,
          'WalkingToTask',
          `Walking to clean ${mess.label}`,
        );
        return;
      }
      emp.carryingProp = 'broom';
      emp.currentTaskLabel = `Shop spotless (${Math.round(this.cleanliness)}%)`;
      return;
    }

    if (emp.role === 'StoreManager') {
      const target = emp.patrolToggle ? { x: -1.85, z: -2.25 } : { x: 0.65, z: 1.4 };
      emp.carryingProp = 'clipboard';
      this.sendEmployeeTo(
        emp,
        target,
        emp.patrolToggle ? Math.PI * 0.2 : Math.PI,
        'WalkingToTask',
        emp.patrolToggle ? 'Auditing Pantry & Stock Levels' : 'Supervising Floor & Morale',
      );
      return;
    }

    if (emp.role === 'DeliveryRider') {
      // Priority 1: Pick up a ready delivery drink from counter & ride out to Coimbatore Rd
      const readyDel = this.readyTray.find((t) => t.forDeliveryId && !t.claimedByEmployeeId);
      if (readyDel && readyDel.forDeliveryId) {
        const delOrder = this.externalDeliveries.find((d) => d.deliveryId === readyDel.forDeliveryId);
        if (delOrder && !delOrder.claimedByEmployeeId) {
          readyDel.claimedByEmployeeId = emp.id;
          delOrder.claimedByEmployeeId = emp.id;
          emp.activeTargetTrayId = readyDel.trayId;
          emp.activeTargetDeliveryId = delOrder.deliveryId;
          this.sendEmployeeTo(
            emp,
            DELIVERY_PICKUP_POS,
            Math.PI,
            'WalkingToTask',
            `Picking up parcel for ${delOrder.destinationName}`,
          );
          return;
        }
      }

      // Priority 2: If no TeaMaster is hired, Rider can pack & take an external delivery directly if stock allows
      const hasTeaMaster = this.employees.some((e) => e.role === 'TeaMaster');
      if (!hasTeaMaster) {
        const delOrder = this.externalDeliveries.find((d) => !d.claimedByEmployeeId);
        if (delOrder) {
          const recipe = this.gm.recipes.find((r) => r.id === delOrder.recipeId);
          if (recipe && this.hasIngredientsForRecipe(recipe)) {
            delOrder.claimedByEmployeeId = emp.id;
            emp.activeTargetDeliveryId = delOrder.deliveryId;
            emp.brewingRecipeId = recipe.id;
            this.sendEmployeeTo(
              emp,
              DELIVERY_PICKUP_POS,
              Math.PI,
              'WalkingToTask',
              `Packing parcel ${recipe.displayName} for ${delOrder.destinationName}`,
            );
            return;
          }
        }
      }

      emp.currentTaskLabel = 'Standing by for delivery parcels';
    }
  }

  private onArrivedAtTaskTarget(
    emp: InternalEmployee,
    productivity: number,
    hasAssistant: boolean,
  ): void {
    if (emp.brewingRecipeId && (emp.role === 'TeaMaster' || emp.role === 'Assistant')) {
      const recipe = this.gm.recipes.find((r) => r.id === emp.brewingRecipeId);
      if (!recipe || !this.consumeIngredientsForRecipe(recipe)) {
        this.releaseEmployeeLocks(emp);
        emp.state = 'Idle';
        emp.currentTaskLabel = 'Waiting for stock restock';
        return;
      }
      emp.state = 'BrewingTea';
      emp.workDuration = Math.max(1.8, (4.2 - emp.skillLevel * 0.4) / (hasAssistant ? 1.15 : 1.0));
      emp.workTimer = emp.workDuration;
      emp.currentTaskLabel = `Brewing ${recipe.displayName}...`;
      return;
    }

    if (emp.role === 'Assistant') {
      emp.state = 'PreppingIngredients';
      emp.workDuration = 3.2;
      emp.workTimer = 3.2;
      emp.currentTaskLabel = 'Crushing ginger & prepping milk';
      return;
    }

    if (emp.role === 'Cashier' && emp.activeTargetTrayId && emp.activeTargetCustomerId) {
      emp.state = 'ProcessingOrder';
      emp.workDuration = Math.max(1.1, 2.2 - emp.skillLevel * 0.2);
      emp.workTimer = emp.workDuration;
      emp.currentTaskLabel = 'Processing payment & order...';
      return;
    }

    if (emp.role === 'Cleaner' && emp.activeTargetMessId) {
      emp.state = 'CleaningMess';
      emp.workDuration = Math.max(1.2, 2.6 / productivity);
      emp.workTimer = emp.workDuration;
      emp.currentTaskLabel = 'Sweeping & wiping mess...';
      return;
    }

    if (emp.role === 'StoreManager') {
      emp.state = 'ManagingFloor';
      emp.workDuration = 4.0;
      emp.workTimer = 4.0;
      emp.currentTaskLabel = 'Boosting staff morale (+18%)';
      return;
    }

    if (emp.role === 'DeliveryRider' && emp.activeTargetDeliveryId) {
      if (emp.activeTargetTrayId) {
        const idx = this.readyTray.findIndex((t) => t.trayId === emp.activeTargetTrayId);
        if (idx >= 0) {
          emp.carriedDrink = this.readyTray[idx].drink;
          this.readyTray.splice(idx, 1);
        }
        emp.activeTargetTrayId = null;
      } else if (emp.brewingRecipeId) {
        const recipe = this.gm.recipes.find((r) => r.id === emp.brewingRecipeId);
        if (recipe && this.consumeIngredientsForRecipe(recipe)) {
          emp.carriedDrink = this.buildPreparedDrink(recipe, emp.skillLevel);
        }
        emp.brewingRecipeId = null;
      }

      if (!emp.carriedDrink) {
        this.releaseEmployeeLocks(emp);
        emp.state = 'Idle';
        return;
      }

      emp.carryingProp = 'parcel';
      const del = this.externalDeliveries.find((d) => d.deliveryId === emp.activeTargetDeliveryId);
      this.sendEmployeeTo(
        emp,
        DELIVERY_STREET_EXIT,
        0,
        'DeliveringOrder',
        `Delivering to ${del?.destinationName ?? 'RS Puram'}`,
      );
      return;
    }

    emp.state = 'Idle';
    emp.currentTaskLabel = `At ${EMPLOYEE_ROLES[emp.role].label} station`;
  }

  private finishBrewingTea(emp: InternalEmployee): string | null {
    const recipe = this.gm.recipes.find((r) => r.id === emp.brewingRecipeId);
    const targetCustomerId = emp.activeTargetCustomerId;
    const targetDeliveryId = emp.activeTargetDeliveryId;
    emp.brewingRecipeId = null;
    emp.activeTargetCustomerId = null;
    emp.activeTargetDeliveryId = null;
    emp.carryingProp = 'none';
    emp.state = 'Idle';

    if (!recipe) return null;

    const drink = this.buildPreparedDrink(recipe, emp.skillLevel);
    this.readyTray.push({
      trayId: `tray_${this.traySeq++}`,
      drink,
      brewedBy: emp.name,
      targetCustomerId,
      forDeliveryId: targetDeliveryId,
      claimedByEmployeeId: null,
    });

    this.awardEmployeeJobXp(emp, 14, 2);
    emp.currentTaskLabel = `Placed ${drink.displayName} (${drink.grade}) on tray`;
    return `Brewed ${drink.displayName} (Grade ${drink.grade})`;
  }

  private onPickedUpDrinkForServing(emp: InternalEmployee): void {
    const trayIdx = this.readyTray.findIndex((t) => t.trayId === emp.activeTargetTrayId);
    if (trayIdx < 0) {
      this.releaseEmployeeLocks(emp);
      emp.state = 'Idle';
      return;
    }

    const item = this.readyTray[trayIdx];
    const cust = emp.activeTargetCustomerId
      ? this.customers.getCustomerById(emp.activeTargetCustomerId)
      : null;

    if (!cust || !cust.order || cust.order.status === 'Served' || (cust.state !== 'WaitingAtTable' && cust.state !== 'WalkingToSeat')) {
      // Customer already served or left — release tray item cleanly for another guest
      item.claimedByEmployeeId = null;
      item.targetCustomerId = null;
      this.releaseEmployeeLocks(emp);
      emp.state = 'Idle';
      return;
    }

    this.readyTray.splice(trayIdx, 1);
    emp.activeTargetTrayId = null;
    emp.carriedDrink = item.drink;
    emp.carryingProp = 'cup';
    emp.cupLiquidColor = item.drink.liquidColorHex;

    this.sendEmployeeTo(
      emp,
      { x: cust.x, z: cust.z },
      0,
      'ServingCustomer',
      `Delivering ${item.drink.displayName} to ${cust.name}`,
    );
  }

  private finishServingCustomer(emp: InternalEmployee): string | null {
    const drink = emp.carriedDrink;
    const custId = emp.activeTargetCustomerId;
    emp.carriedDrink = null;
    emp.activeTargetCustomerId = null;
    emp.carryingProp = 'none';
    emp.cupLiquidColor = null;
    emp.state = 'Idle';

    if (!drink) return null;
    const extraTip = emp.skillLevel >= 3 ? 4 : 2;
    const res = this.customers.serveDrink(drink, custId ?? undefined, {
      handledBy: emp.name,
      extraTip,
    });
    if (res.ok) {
      emp.earnedToday += res.payout;
      this.awardEmployeeJobXp(emp, 16, 2);
      emp.currentTaskLabel = `Served ${res.customerName} (+₹${res.payout})`;
      return `Served ${drink.displayName} to ${res.customerName} (+₹${res.payout})`;
    }
    emp.currentTaskLabel = 'Ready for next tray order';
    return null;
  }

  private finishCashierProcess(emp: InternalEmployee): string | null {
    const trayIdx = this.readyTray.findIndex((t) => t.trayId === emp.activeTargetTrayId);
    const custId = emp.activeTargetCustomerId;
    emp.activeTargetTrayId = null;
    emp.activeTargetCustomerId = null;
    emp.state = 'Idle';

    if (trayIdx < 0) return null;
    const item = this.readyTray[trayIdx];
    this.readyTray.splice(trayIdx, 1);

    const extraTip = 3 + emp.skillLevel;
    const res = this.customers.serveDrink(item.drink, custId ?? undefined, {
      handledBy: `${emp.name} (Cashier)`,
      extraTip,
    });
    if (res.ok) {
      emp.earnedToday += res.payout;
      this.awardEmployeeJobXp(emp, 14, 2);
      emp.currentTaskLabel = `Billed ${res.customerName} (+₹${res.payout})`;
      return `Processed order for ${res.customerName} (+₹${res.payout})`;
    }
    return null;
  }

  private finishCleaningMess(emp: InternalEmployee): string | null {
    const idx = this.dirtyMesses.findIndex((m) => m.messId === emp.activeTargetMessId);
    emp.activeTargetMessId = null;
    emp.state = 'Idle';

    if (idx < 0) return null;
    const mess = this.dirtyMesses[idx];
    this.dirtyMesses.splice(idx, 1);
    this.cleanliness = Math.min(100, this.cleanliness + 12);
    this.gm.progression.adjustReputation(1);
    this.gm.progression.addXp(8, `Cleaned ${mess.label}`);
    this.awardEmployeeJobXp(emp, 14, 2);
    emp.currentTaskLabel = `Cleaned ${mess.label}`;
    return `Cleaned dirty cup at ${mess.label}`;
  }

  private finishExternalDelivery(emp: InternalEmployee): string | null {
    const drink = emp.carriedDrink;
    const delIdx = this.externalDeliveries.findIndex((d) => d.deliveryId === emp.activeTargetDeliveryId);
    const delOrder = delIdx >= 0 ? this.externalDeliveries[delIdx] : null;
    if (delIdx >= 0) this.externalDeliveries.splice(delIdx, 1);

    emp.carriedDrink = null;
    emp.activeTargetDeliveryId = null;
    emp.carryingProp = 'none';

    const meta = EMPLOYEE_ROLES.DeliveryRider;
    this.sendEmployeeTo(emp, meta.homePos, meta.homeYaw, 'ReturningFromDelivery', 'Returning to shop');

    if (!drink || !delOrder) return null;

    const clock = this.gm.time.getSnapshot();
    const deliveryTip = delOrder.payoutBonus + emp.skillLevel * 3;
    this.gm.economy.recordCustomerSale({
      recipeId: drink.recipeId ?? delOrder.recipeId,
      recipeName: `${drink.displayName} (Delivery)`,
      customerName: delOrder.destinationName,
      grade: drink.grade,
      baseAmount: drink.computedPrice,
      tipAmount: deliveryTip,
      handledBy: `${emp.name} (Rider)`,
      day: clock.day,
      formattedTime: clock.formattedTime,
    });
    this.gm.progression.addXp(16, `Delivered to ${delOrder.destinationName}`);
    this.awardEmployeeJobXp(emp, 18, 2);

    const total = drink.computedPrice + deliveryTip;
    emp.earnedToday += total;
    return `Delivered ${drink.displayName} to ${delOrder.destinationName} (+₹${total})`;
  }

  private buildPreparedDrink(recipe: RecipeData, skillLevel: number): PreparedDrink {
    const score = Math.min(99, Math.round(70 + skillLevel * 5.8));
    const grade = gradeFromScore(score);
    const basePrice = this.gm.economy.getRecipePrice(recipe.id, recipe.basePrice);
    const computedPrice = Math.max(5, Math.round(basePrice * priceMultiplierForGrade(grade)));
    return {
      recipeId: recipe.id,
      displayName: recipe.displayName,
      qualityScore: score,
      grade,
      filtered: true,
      wasOverflowed: false,
      wasBurnt: false,
      liquidColorHex: recipe.liquidColorHex ?? '#b97b45',
      basePrice,
      computedPrice,
      feedbackSummary: `Staff crafted (Lv.${skillLevel})`,
    };
  }

  private hasIngredientsForRecipe(recipe: RecipeData): boolean {
    if (!this.gm.inventory.hasStock('clay_kulhad', 1)) return false;
    return recipe.ingredients.every((req) => this.gm.inventory.hasStock(req.ingredientId, req.amount));
  }

  private consumeIngredientsForRecipe(recipe: RecipeData): boolean {
    if (!this.hasIngredientsForRecipe(recipe)) return false;
    for (const req of recipe.ingredients) {
      this.gm.inventory.consumeStock(req.ingredientId, req.amount);
    }
    this.gm.inventory.consumeStock('clay_kulhad', 1);
    return true;
  }

  private findMatchingWaitingCustomer(item: ReadyTrayDrink) {
    if (item.targetCustomerId) {
      const exact = this.customers.getCustomerById(item.targetCustomerId);
      if (exact && exact.order && exact.order.status !== 'Served' && (exact.state === 'WaitingAtTable' || exact.state === 'WalkingToSeat')) {
        return exact;
      }
    }
    const all = this.customers
      .getAllCustomers()
      .filter((c) => c.order && c.order.status !== 'Served' && (c.state === 'WaitingAtTable' || c.state === 'WalkingToSeat'));
    return all.find((c) => c.order?.recipeId === item.drink.recipeId) ?? all[0] ?? null;
  }

  private awardEmployeeJobXp(emp: InternalEmployee, xpGain: number, perfGain: number): void {
    emp.tasksCompletedToday += 1;
    emp.totalTasksCompleted += 1;
    emp.xp += xpGain;
    emp.performanceRating = Math.min(100, emp.performanceRating + perfGain);
    const threshold = emp.skillLevel * 60;
    if (emp.skillLevel < 5 && emp.xp >= threshold) {
      emp.xp -= threshold;
      emp.skillLevel += 1;
      this.gm.events.publish('notification', {
        message: `${emp.name} leveled up to Skill Lv.${emp.skillLevel} from experience!`,
        tone: 'success',
      });
    }
  }

  private releaseEmployeeLocks(emp: InternalEmployee): void {
    if (emp.activeTargetTrayId) {
      const item = this.readyTray.find((t) => t.trayId === emp.activeTargetTrayId);
      if (item && item.claimedByEmployeeId === emp.id) item.claimedByEmployeeId = null;
    }
    if (emp.activeTargetMessId) {
      const mess = this.dirtyMesses.find((m) => m.messId === emp.activeTargetMessId);
      if (mess && mess.claimedByEmployeeId === emp.id) mess.claimedByEmployeeId = null;
    }
    if (emp.activeTargetDeliveryId) {
      const del = this.externalDeliveries.find((d) => d.deliveryId === emp.activeTargetDeliveryId);
      if (del && del.claimedByEmployeeId === emp.id) del.claimedByEmployeeId = null;
    }
    emp.activeTargetCustomerId = null;
    emp.activeTargetTrayId = null;
    emp.activeTargetMessId = null;
    emp.activeTargetDeliveryId = null;
    emp.brewingRecipeId = null;
  }

  private sendEmployeeTo(
    emp: InternalEmployee,
    dest: Vec2,
    faceYaw: number,
    nextState: EmployeeAIState,
    taskLabel: string,
  ): void {
    emp.state = nextState;
    emp.currentTaskLabel = taskLabel;
    emp.targetYaw = faceYaw;
    emp.path = this.navMesh.findPath({ x: emp.x, z: emp.z }, dest);
    emp.pathIndex = 0;
  }

  private stepAlongPath(emp: InternalEmployee, dt: number, moveSpeed: number): boolean {
    if (emp.pathIndex >= emp.path.length) {
      emp.speed = 0;
      return true;
    }

    const wp = emp.path[emp.pathIndex];
    const dx = wp.x - emp.x;
    const dz = wp.z - emp.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.14) {
      emp.x = wp.x;
      emp.z = wp.z;
      emp.pathIndex += 1;
      if (emp.pathIndex >= emp.path.length) {
        emp.speed = 0;
        emp.yaw = emp.targetYaw;
        return true;
      }
      return false;
    }

    let dirX = dx / dist;
    let dirZ = dz / dist;

    // Gentle local agent-to-agent avoidance among staff
    for (const other of this.employees) {
      if (other.id === emp.id) continue;
      const ox = emp.x - other.x;
      const oz = emp.z - other.z;
      const d = Math.hypot(ox, oz);
      if (d > 0.001 && d < 0.58) {
        const push = ((0.58 - d) / 0.58) * 0.45;
        dirX += (ox / d) * push;
        dirZ += (oz / d) * push;
      }
    }

    const len = Math.hypot(dirX, dirZ) || 1;
    dirX /= len;
    dirZ /= len;

    const step = Math.min(dist, moveSpeed * dt);
    emp.x += dirX * step;
    emp.z += dirZ * step;
    emp.speed = moveSpeed;
    emp.walkCycle += step * 5.2;

    const desiredYaw = Math.atan2(dirX, dirZ);
    emp.yaw += normalizeAngleDiff(desiredYaw, emp.yaw) * Math.min(1, 10 * dt);
    return false;
  }

  public setEmployeePosition(employeeId: string, x: number, z: number): void {
    const emp = this.employees.find((e) => e.id === employeeId);
    if (emp && emp.state === 'WalkingToTask') {
      emp.x = x;
      emp.z = z;
    }
  }

  private toSnapshot(emp: InternalEmployee, hour: number, hasManager: boolean): EmployeeSnapshot {
    const meta = EMPLOYEE_ROLES[emp.role];
    const home = getAssignedHouseForNpc(emp.name);
    return {
      id: emp.id,
      name: emp.name,
      role: emp.role,
      roleLabel: meta.label,
      skillLevel: emp.skillLevel,
      xp: emp.xp,
      nextSkillXp: emp.skillLevel < 5 ? emp.skillLevel * 60 : emp.xp,
      dailyWage: emp.dailyWage,
      shift: emp.shift,
      taskMode: emp.taskMode,
      state: emp.state,
      currentTaskLabel: emp.currentTaskLabel,
      fatigue: Math.round(emp.fatigue),
      performanceRating: Math.round(emp.performanceRating),
      productivityMultiplier: this.computeProductivity(emp, hasManager),
      tasksCompletedToday: emp.tasksCompletedToday,
      totalTasksCompleted: emp.totalTasksCompleted,
      x: emp.x,
      z: emp.z,
      yaw: emp.yaw,
      speed: emp.speed,
      walkCycle: emp.walkCycle,
      workAnimPhase: emp.workAnimPhase,
      shirtColor: emp.shirtColor,
      apronColor: emp.apronColor,
      skinTone: emp.skinTone,
      carryingProp: emp.carryingProp,
      cupLiquidColor: emp.cupLiquidColor,
      onShift: isHourWithinShift(hour, emp.shift),
      assignedDistrictId: emp.assignedDistrictId,
      earnedToday: Math.round(emp.earnedToday),
      homeHouseId: home.id,
      homeHouseName: `${home.houseNumber} ${home.name}`,
    };
  }
}
