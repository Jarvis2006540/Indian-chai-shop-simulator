export type GameState = 'MainMenu' | 'Playing' | 'Paused' | 'GameOver';

export type DayPhase = 'Morning' | 'Afternoon' | 'Evening' | 'Night';

export type StationId =
  | 'samovar'
  | 'pantry'
  | 'ledger'
  | 'clock'
  | 'menu'
  | 'staff'
  | 'build'
  | 'reviews'
  | 'delivery'
  | 'city';

export type StorageZone = 'DryShelf' | 'Refrigerator' | 'PackagingRack';

export type FinanceCategory =
  | 'CustomerSale'
  | 'IngredientPurchase'
  | 'EquipmentPurchase'
  | 'EmployeeSalary'
  | 'Electricity'
  | 'Gas'
  | 'Rent'
  | 'BankTransfer'
  | 'LoanDisbursement'
  | 'LoanRepayment'
  | 'Other';

export interface IngredientData {
  id: string;
  displayName: string;
  brandName?: string;
  packagingLabel?: string;
  storageZone?: StorageZone;
  shelfLifeDays?: number; // 0 or undefined = non-perishable
  unit: string;
  unitCost: number;
  packSize: number;
  maxCapacity: number;
  initialStock: number;
  category: 'Tea' | 'Dairy' | 'Spice' | 'Sweetener' | 'Cup' | 'Liquid' | 'Specialty';
  shelfColor: string;
  pourDose?: number;
  isLiquid?: boolean;
}

export interface RecipeIngredientRequirement {
  ingredientId: string;
  amount: number;
}

export interface RecipeData {
  id: string;
  displayName: string;
  basePrice: number;
  prepSeconds: number;
  unlockRank: number;
  unlockCost?: number;
  ingredients: RecipeIngredientRequirement[];
  notes: string;
  idealTempC?: number;
  idealBoilSeconds?: number;
  burnGraceSeconds?: number;
  requiresFilter?: boolean;
  liquidColorHex?: string;
}

export interface EquipmentData {
  id: string;
  displayName: string;
  tier: number;
  capacityLabel: string;
  efficiencyMultiplier: number;
  upgradeCost: number;
  description: string;
}

export interface ShopConfig {
  shopName: string;
  cityDistrict: string;
  openingHour: number;
  closingHour: number;
  realSecondsPerGameMinute: number;
  startingCash: number;
  dailyRent: number;
}

export interface EconomyTransaction {
  id: string;
  timestamp: string;
  day: number;
  label: string;
  amount: number;
  balanceAfter: number;
  category?: FinanceCategory;
}

export interface SalesRecord {
  id: string;
  day: number;
  timestamp: string;
  customerName: string;
  recipeId: string;
  recipeName: string;
  grade: string;
  baseAmount: number;
  tipAmount: number;
  totalAmount: number;
  handledBy: string; // 'Owner' | employee name
}

export interface LoanOffer {
  id: string;
  name: string;
  lender: string;
  principal: number;
  interestRatePct: number; // total flat interest % over loan term
  termDays: number;
  dailyInstallment: number;
  description: string;
}

export interface ActiveLoan {
  loanId: string;
  offerId: string;
  name: string;
  lender: string;
  principal: number;
  totalPayable: number;
  remainingBalance: number;
  dailyInstallment: number;
  dayTaken: number;
  daysPaid: number;
  termDays: number;
}

export interface DailyFinancialReport {
  day: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  orderCount: number;
  averageOrderValue: number;
  ingredientExpenditure: number;
  equipmentExpenditure: number;
  employeeExpenditure: number;
  electricityExpenditure: number;
  gasExpenditure: number;
  rentExpenditure: number;
  loanExpenditure: number;
  closingCash: number;
  closingBank: number;
}

export interface BusinessMilestone {
  id: string;
  title: string;
  requirementLabel: string;
  currentValue: number;
  targetValue: number;
  unitPrefix?: string;
  completed: boolean;
}

export interface FinancialDashboardSnapshot {
  day: number;
  currentCash: number;
  bankBalance: number;
  todayRevenue: number;
  todayExpenses: number;
  netProfit: number;
  orderCount: number;
  averageOrderValue: number;
  ingredientExpenditure: number;
  employeeExpenditure: number;
  equipmentExpenditure: number;
  electricityExpenditure: number;
  gasExpenditure: number;
  rentExpenditure: number;
  loanExpenditure: number;
  pendingGasAccrual: number;
  pendingElectricityAccrual: number;
  totalDebt: number;
  netWorth: number;
  cumulativeRevenue: number;
  cumulativeOrders: number;
  activeLoans: readonly ActiveLoan[];
  salesRecords: readonly SalesRecord[];
  dailyReports: readonly DailyFinancialReport[];
  milestones: readonly BusinessMilestone[];
}

export interface EconomySaveData {
  bankBalance: number;
  customPrices: Record<string, number>;
  activeLoans: ActiveLoan[];
  salesRecords: SalesRecord[];
  dailyReports: DailyFinancialReport[];
  transactions: EconomyTransaction[];
  pendingGasAccrual: number;
  pendingElectricityAccrual: number;
  cumulativeRevenue: number;
  cumulativeOrders: number;
}

export interface TimeSnapshot {
  day: number;
  minuteOfDay: number;
  hour: number;
  minute: number;
  formattedTime: string;
  dayPhase: DayPhase;
  timeScale: number;
  isShopOpen: boolean;
  sunElevation: number; // 0 (night) to 1 (midday)
}

export interface ProgressionSnapshot {
  rank: number;
  rankTitle: string;
  xp: number;
  nextRankXp: number;
  reputation: number; // 0..100
  unlockedRecipeIds: string[];
}

export interface DaySummarySnapshot {
  day: number;
  outcome: 'DayComplete' | 'Bankrupt';
  openingCash: number;
  closingCash: number;
  rentPaid: number;
  stockValue: number;
  xpEarnedToday: number;
  rankTitle: string;
  transactionsCount: number;
  salariesPaid?: number;
  utilitiesPaid?: number;
  loanPaid?: number;
  bankBalance?: number;
  todayRevenue?: number;
  todayExpenses?: number;
  netProfit?: number;
}

export interface PlayerNeedsSnapshot {
  hunger: number; // 0..100 (100 = full, 0 = hungry)
  hydration: number; // 0..100 (100 = hydrated, 0 = thirsty)
  statusLabel: 'Energized' | 'Peckish' | 'Thirsty' | 'Hungry' | 'Exhausted';
}

export interface GameSaveData {
  version: number;
  savedAtIso: string;
  day: number;
  minuteOfDay: number;
  cash: number;
  xp: number;
  reputation: number;
  playerHunger?: number;
  playerHydration?: number;
  stockByIngredientId: Record<string, number>;
  equipmentTiers: Record<string, number>;
  supplyChainJson?: string;
  economyJson?: string;
  employeesJson?: string;
  constructionJson?: string;
  reputationJson?: string;
  onlineDeliveryJson?: string;
  cityWorldJson?: string;
}

export interface IInteractable {
  readonly id: StationId;
  readonly promptTitle: string;
  readonly promptSubtitle: string;
  readonly actionVerb: string;
  canInteract(): boolean;
}

export interface IInventoryService {
  getStock(ingredientId: string): number;
  getAllStock(): Record<string, number>;
  getTotalStockValue(): number;
  hasStock(ingredientId: string, amount: number): boolean;
  addStock(ingredientId: string, amount: number): number;
  consumeStock(ingredientId: string, amount: number): boolean;
  getIngredientDefinitions(): readonly IngredientData[];
}

export interface IEconomyService {
  getBalance(): number;
  getBankBalance(): number;
  getOpeningBalanceForDay(): number;
  getDailyRent(): number;
  canAfford(amount: number): boolean;
  credit(
    amount: number,
    label: string,
    day: number,
    formattedTime: string,
    category?: FinanceCategory,
  ): boolean;
  debit(
    amount: number,
    label: string,
    day: number,
    formattedTime: string,
    category?: FinanceCategory,
  ): boolean;
  settleDailyRent(day: number, formattedTime: string): { paid: number; bankrupt: boolean };
  markNewDayOpening(): void;
  getRecentTransactions(): readonly EconomyTransaction[];
}

export interface IProgressionService {
  getSnapshot(): ProgressionSnapshot;
  getXpEarnedToday(): number;
  addXp(amount: number, reason: string): ProgressionSnapshot;
  adjustReputation(delta: number): number;
  resetDailyCounters(): void;
}

export interface CoreEventMap {
  gameStateChanged: { previous: GameState; current: GameState };
  timeTick: TimeSnapshot;
  dayChanged: { day: number };
  inventoryChanged: { ingredientId: string; newAmount: number; delta: number };
  economyChanged: { balance: number; delta: number; label: string };
  progressionChanged: ProgressionSnapshot;
  dayEnded: DaySummarySnapshot;
  shopClosingForNight: { day: number; closedForNight: boolean };
  playerNeedsChanged: PlayerNeedsSnapshot;
  gameSaved: { savedAtIso: string };
  notification: { message: string; tone: 'info' | 'success' | 'warning' };
}
