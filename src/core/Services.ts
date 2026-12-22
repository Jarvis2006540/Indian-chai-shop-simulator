import { EventBus } from './EventBus';
import { GameTimeManager } from './GameTimeManager';
import {
  DEFAULT_EQUIPMENT,
  DEFAULT_INGREDIENTS,
  DEFAULT_RECIPES,
  DEFAULT_SHOP_CONFIG,
  PROGRESSION_RANKS,
} from './ScriptableData';
import type {
  ActiveLoan,
  BusinessMilestone,
  CoreEventMap,
  DailyFinancialReport,
  DaySummarySnapshot,
  EconomySaveData,
  EconomyTransaction,
  EquipmentData,
  FinanceCategory,
  FinancialDashboardSnapshot,
  GameSaveData,
  GameState,
  IEconomyService,
  IInventoryService,
  IProgressionService,
  IngredientData,
  LoanOffer,
  PlayerNeedsSnapshot,
  ProgressionSnapshot,
  RecipeData,
  SalesRecord,
  ShopConfig,
} from './types';

export const SAVE_STORAGE_KEY = 'chai_empire_phase1_save_v1';

export const LOAN_OFFERS: readonly LoanOffer[] = [
  {
    id: 'loan_mudra_2000',
    name: 'Kovai Mudra Working Capital',
    lender: 'Coimbatore Cooperative Bank',
    principal: 2000,
    interestRatePct: 10,
    termDays: 5,
    dailyInstallment: 440,
    description: 'Fast micro-credit for daily dairy, spices, and first staff hire (₹2,200 total over 5 days).',
  },
  {
    id: 'loan_samovar_5000',
    name: 'Samovar & Kitchen Expansion Loan',
    lender: 'Coimbatore Merchants Credit Union',
    principal: 5000,
    interestRatePct: 12,
    termDays: 8,
    dailyInstallment: 700,
    description: 'Upgrade kitchen equipment, bulk wholesale stock, and hire skilled Tea Masters (₹5,600 over 8 days).',
  },
  {
    id: 'loan_franchise_10000',
    name: 'Chai Empire Growth Facility',
    lender: 'Kongu Commercial Finance',
    principal: 10000,
    interestRatePct: 15,
    termDays: 10,
    dailyInstallment: 1150,
    description: 'Full staff payroll reserve and expansion capital for high-volume shifts (₹11,500 over 10 days).',
  },
];

function inferCategoryFromLabel(label: string, delta: number): FinanceCategory {
  const low = label.toLowerCase();
  if (low.includes('rent')) return 'Rent';
  if (low.includes('salary') || low.includes('wage') || low.includes('hire') || low.includes('train') || low.includes('payroll')) {
    return 'EmployeeSalary';
  }
  if (low.includes('electricity') || low.includes('power')) return 'Electricity';
  if (low.includes('gas') || low.includes('lpg')) return 'Gas';
  if (low.includes('upgrade') || low.includes('unlock recipe') || low.includes('equipment')) return 'EquipmentPurchase';
  if (low.includes('restock') || low.includes('grocery') || low.startsWith('po ')) return 'IngredientPurchase';
  if (low.includes('bank')) return 'BankTransfer';
  if (low.includes('loan repayment') || low.includes('loan payoff')) return 'LoanRepayment';
  if (low.includes('loan')) return 'LoanDisbursement';
  if (delta > 0 && (low.includes('served') || low.includes('delivery') || low.includes('order') || low.includes('counter'))) {
    return 'CustomerSale';
  }
  return 'Other';
}

export class InventoryService implements IInventoryService {
  private readonly definitions: readonly IngredientData[];
  private readonly stock = new Map<string, number>();
  private readonly events: EventBus<CoreEventMap>;
  private extraCapacityBonus = 0;

  constructor(definitions: readonly IngredientData[], events: EventBus<CoreEventMap>) {
    this.definitions = definitions;
    this.events = events;
    this.resetToInitial();
  }

  public setExtraCapacityBonus(bonus: number): void {
    this.extraCapacityBonus = Math.max(0, Math.round(bonus));
  }

  public getEffectiveMaxCapacity(ingredientId: string): number {
    const def = this.definitions.find((d) => d.id === ingredientId);
    return def ? def.maxCapacity + this.extraCapacityBonus : 20 + this.extraCapacityBonus;
  }

  public resetToInitial(): void {
    this.stock.clear();
    this.extraCapacityBonus = 0;
    for (const def of this.definitions) {
      this.stock.set(def.id, def.initialStock);
    }
  }

  public loadStockMap(map: Record<string, number>): void {
    for (const def of this.definitions) {
      const raw = map[def.id];
      const clamped =
        typeof raw === 'number' && Number.isFinite(raw)
          ? Math.max(0, Math.min(def.maxCapacity + this.extraCapacityBonus, raw))
          : def.initialStock;
      this.stock.set(def.id, clamped);
    }
  }

  public getIngredientDefinitions(): readonly IngredientData[] {
    return this.definitions;
  }

  public getStock(ingredientId: string): number {
    return this.stock.get(ingredientId) ?? 0;
  }

  public getAllStock(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const def of this.definitions) {
      out[def.id] = this.getStock(def.id);
    }
    return out;
  }

  public getTotalStockValue(): number {
    let total = 0;
    for (const def of this.definitions) {
      total += this.getStock(def.id) * def.unitCost;
    }
    return Math.round(total);
  }

  public hasStock(ingredientId: string, amount: number): boolean {
    if (amount <= 0) return true;
    return this.getStock(ingredientId) >= amount;
  }

  public addStock(ingredientId: string, amount: number): number {
    if (amount <= 0) return 0;
    const def = this.definitions.find((d) => d.id === ingredientId);
    if (!def) return 0;

    const current = this.getStock(ingredientId);
    const next = Math.min(def.maxCapacity + this.extraCapacityBonus, current + amount);
    const added = next - current;
    if (added > 0) {
      this.stock.set(ingredientId, next);
      this.events.publish('inventoryChanged', {
        ingredientId,
        newAmount: next,
        delta: added,
      });
    }
    return added;
  }

  public consumeStock(ingredientId: string, amount: number): boolean {
    if (amount <= 0) return true;
    const current = this.getStock(ingredientId);
    if (current < amount) return false;
    const next = Math.max(0, Math.round((current - amount) * 100) / 100);
    this.stock.set(ingredientId, next);
    this.events.publish('inventoryChanged', {
      ingredientId,
      newAmount: next,
      delta: -amount,
    });
    return true;
  }
}

/**
 * Single Authoritative Business Economy Service (Phase 1 + Phase 6).
 * Every credit, debit, customer sale, bank transfer, loan, utility, wage, and rent
 * passes through this service so cash is never duplicated or double-deducted.
 */
export class EconomyService implements IEconomyService {
  private balance: number;
  private bankBalance = 0;
  private openingBalanceForDay: number;
  private readonly dailyRent: number;
  private readonly startingCash: number;
  private readonly transactions: EconomyTransaction[] = [];
  private readonly salesRecords: SalesRecord[] = [];
  private readonly activeLoans: ActiveLoan[] = [];
  private readonly dailyReports: DailyFinancialReport[] = [];
  private readonly customPrices = new Map<string, number>();
  private readonly events: EventBus<CoreEventMap>;

  private txCounter = 0;
  private saleCounter = 0;
  private loanCounter = 0;
  private pendingGasAccrual = 0;
  private pendingElectricityAccrual = 0;
  private cumulativeRevenue = 0;
  private cumulativeOrders = 0;

  constructor(config: ShopConfig, events: EventBus<CoreEventMap>) {
    this.startingCash = config.startingCash;
    this.dailyRent = config.dailyRent;
    this.balance = config.startingCash;
    this.openingBalanceForDay = config.startingCash;
    this.events = events;
  }

  public reset(): void {
    this.balance = this.startingCash;
    this.bankBalance = 0;
    this.openingBalanceForDay = this.startingCash;
    this.transactions.length = 0;
    this.salesRecords.length = 0;
    this.activeLoans.length = 0;
    this.dailyReports.length = 0;
    this.customPrices.clear();
    this.txCounter = 0;
    this.saleCounter = 0;
    this.loanCounter = 0;
    this.pendingGasAccrual = 0;
    this.pendingElectricityAccrual = 0;
    this.cumulativeRevenue = 0;
    this.cumulativeOrders = 0;
  }

  public loadBalance(cash: number): void {
    this.balance = Number.isFinite(cash) ? Math.max(0, Math.round(cash)) : this.startingCash;
    this.openingBalanceForDay = this.balance;
  }

  public getBalance(): number {
    return this.balance;
  }

  public getBankBalance(): number {
    return this.bankBalance;
  }

  public getTotalLiquidFunds(): number {
    return this.balance + this.bankBalance;
  }

  public getOpeningBalanceForDay(): number {
    return this.openingBalanceForDay;
  }

  public getDailyRent(): number {
    return this.dailyRent;
  }

  public getLoanOffers(): readonly LoanOffer[] {
    return LOAN_OFFERS;
  }

  public getActiveLoans(): readonly ActiveLoan[] {
    return this.activeLoans;
  }

  public getTotalDebt(): number {
    return this.activeLoans.reduce((sum, l) => sum + l.remainingBalance, 0);
  }

  public canAfford(amount: number): boolean {
    return Number.isFinite(amount) && amount >= 0 && this.balance >= Math.round(amount);
  }

  public credit(
    amount: number,
    label: string,
    day: number,
    formattedTime: string,
    category?: FinanceCategory,
  ): boolean {
    if (amount <= 0 || !Number.isFinite(amount)) return false;
    const rounded = Math.round(amount);
    const resolvedCategory = category ?? inferCategoryFromLabel(label, rounded);
    this.balance += rounded;
    if (resolvedCategory === 'CustomerSale') {
      this.cumulativeRevenue += rounded;
    }
    this.recordTransaction(label, rounded, day, formattedTime, resolvedCategory);
    return true;
  }

  public debit(
    amount: number,
    label: string,
    day: number,
    formattedTime: string,
    category?: FinanceCategory,
  ): boolean {
    if (amount <= 0 || !Number.isFinite(amount)) return false;
    const rounded = Math.round(amount);
    if (this.balance < rounded) return false;
    const resolvedCategory = category ?? inferCategoryFromLabel(label, -rounded);
    this.balance -= rounded;
    this.recordTransaction(label, -rounded, day, formattedTime, resolvedCategory);
    return true;
  }

  /**
   * Authoritative single-entry customer payment + sales record logger.
   * Credits Cash Box ONCE and logs a detailed SalesRecord for order count & AOV metrics.
   */
  public recordCustomerSale(params: {
    recipeId: string;
    recipeName: string;
    customerName: string;
    grade: string;
    baseAmount: number;
    tipAmount: number;
    handledBy?: string;
    day: number;
    formattedTime: string;
  }): SalesRecord | null {
    const base = Math.max(0, Math.round(params.baseAmount));
    const tip = Math.max(0, Math.round(params.tipAmount));
    const total = base + tip;
    if (total <= 0) return null;

    const handler = params.handledBy ?? 'Owner';
    const label = `Served ${params.recipeName} (${params.grade}) to ${params.customerName}${tip > 0 ? ` +₹${tip} tip` : ''}${handler !== 'Owner' ? ` [${handler}]` : ''}`;
    const ok = this.credit(total, label, params.day, params.formattedTime, 'CustomerSale');
    if (!ok) return null;

    this.saleCounter += 1;
    this.cumulativeOrders += 1;
    const rec: SalesRecord = {
      id: `sale_${params.day}_${this.saleCounter}`,
      day: params.day,
      timestamp: params.formattedTime,
      customerName: params.customerName,
      recipeId: params.recipeId,
      recipeName: params.recipeName,
      grade: params.grade,
      baseAmount: base,
      tipAmount: tip,
      totalAmount: total,
      handledBy: handler,
    };
    this.salesRecords.unshift(rec);
    if (this.salesRecords.length > 80) {
      this.salesRecords.pop();
    }
    return rec;
  }

  /**
   * Pricing Management: lets the owner tune selling price (60% to 160% of base price).
   */
  public getRecipePrice(recipeId: string, fallbackBasePrice: number): number {
    return this.customPrices.get(recipeId) ?? fallbackBasePrice;
  }

  public setRecipePrice(recipeId: string, desiredPrice: number, basePrice: number): number {
    const minPrice = Math.max(8, Math.round(basePrice * 0.6));
    const maxPrice = Math.max(minPrice + 5, Math.round(basePrice * 1.6));
    const clamped = Math.max(minPrice, Math.min(maxPrice, Math.round(desiredPrice)));
    this.customPrices.set(recipeId, clamped);
    return clamped;
  }

  public getPriceDemandMultiplier(recipeId: string, basePrice: number): number {
    const current = this.getRecipePrice(recipeId, basePrice);
    const ratio = current / Math.max(1, basePrice);
    // Cheaper pricing increases demand slightly; aggressive overpricing slows demand & patience
    return Math.max(0.6, Math.min(1.3, 1 + (1 - ratio) * 0.55));
  }

  /**
   * Business Bank Account transfers — atomic conservation of money (Cash + Bank unchanged).
   */
  public depositToBank(amount: number, day: number, formattedTime: string): { ok: boolean; message: string } {
    const rounded = Math.round(amount);
    if (!Number.isFinite(rounded) || rounded <= 0) {
      return { ok: false, message: 'Enter a positive deposit amount.' };
    }
    if (this.balance < rounded) {
      return { ok: false, message: `Only ₹${this.balance} available in Cash Box.` };
    }
    this.balance -= rounded;
    this.bankBalance += rounded;
    this.recordTransaction(`Bank Deposit (+₹${rounded} to Business Account)`, -rounded, day, formattedTime, 'BankTransfer');
    return { ok: true, message: `Deposited ₹${rounded.toLocaleString('en-IN')} to Business Bank Account.` };
  }

  public withdrawFromBank(amount: number, day: number, formattedTime: string): { ok: boolean; message: string } {
    const rounded = Math.round(amount);
    if (!Number.isFinite(rounded) || rounded <= 0) {
      return { ok: false, message: 'Enter a positive withdrawal amount.' };
    }
    if (this.bankBalance < rounded) {
      return { ok: false, message: `Only ₹${this.bankBalance} available in Business Account.` };
    }
    this.bankBalance -= rounded;
    this.balance += rounded;
    this.recordTransaction(`Bank Withdrawal (+₹${rounded} to Cash Box)`, rounded, day, formattedTime, 'BankTransfer');
    return { ok: true, message: `Withdrew ₹${rounded.toLocaleString('en-IN')} to Cash Box.` };
  }

  /**
   * Business Loan System: disburse principal to Business Bank (or Cash Box) & track daily repayments.
   */
  public takeLoan(
    offerId: string,
    day: number,
    formattedTime: string,
    depositToCash = true,
  ): { ok: boolean; loan?: ActiveLoan; message: string } {
    const offer = LOAN_OFFERS.find((o) => o.id === offerId);
    if (!offer) return { ok: false, message: 'Unknown loan offer.' };
    if (this.activeLoans.length >= 2) {
      return { ok: false, message: 'Maximum 2 active business loans allowed at once.' };
    }
    if (this.activeLoans.some((l) => l.offerId === offerId)) {
      return { ok: false, message: `You already have an active ${offer.name}.` };
    }

    const totalPayable = Math.round(offer.principal * (1 + offer.interestRatePct / 100));
    this.loanCounter += 1;
    const loan: ActiveLoan = {
      loanId: `ln_${day}_${this.loanCounter}`,
      offerId: offer.id,
      name: offer.name,
      lender: offer.lender,
      principal: offer.principal,
      totalPayable,
      remainingBalance: totalPayable,
      dailyInstallment: offer.dailyInstallment,
      dayTaken: day,
      daysPaid: 0,
      termDays: offer.termDays,
    };
    this.activeLoans.push(loan);

    if (depositToCash) {
      this.balance += offer.principal;
      this.recordTransaction(
        `Loan Disbursed: ${offer.name}`,
        offer.principal,
        day,
        formattedTime,
        'LoanDisbursement',
      );
    } else {
      this.bankBalance += offer.principal;
      this.recordTransaction(
        `Loan Disbursed to Bank: ${offer.name} (₹${offer.principal})`,
        0,
        day,
        formattedTime,
        'LoanDisbursement',
      );
    }

    return {
      ok: true,
      loan,
      message: `Approved ${offer.name} (+₹${offer.principal.toLocaleString('en-IN')}) · Daily EMI ₹${offer.dailyInstallment}.`,
    };
  }

  public repayLoan(
    loanId: string,
    day: number,
    formattedTime: string,
    customAmount?: number,
  ): { ok: boolean; paid: number; paidOff: boolean; message: string } {
    const idx = this.activeLoans.findIndex((l) => l.loanId === loanId);
    if (idx < 0) return { ok: false, paid: 0, paidOff: false, message: 'Loan not found.' };

    const loan = this.activeLoans[idx];
    const requested = customAmount ? Math.round(customAmount) : loan.dailyInstallment;
    const due = Math.min(loan.remainingBalance, Math.max(1, requested));

    if (!this.canAfford(due)) {
      return { ok: false, paid: 0, paidOff: false, message: `Need ₹${due} in Cash Box to repay.` };
    }

    this.debit(due, `Loan Repayment: ${loan.name}`, day, formattedTime, 'LoanRepayment');
    loan.remainingBalance = Math.max(0, loan.remainingBalance - due);
    loan.daysPaid += 1;
    const paidOff = loan.remainingBalance <= 0;
    if (paidOff) {
      this.activeLoans.splice(idx, 1);
    }
    return {
      ok: true,
      paid: due,
      paidOff,
      message: paidOff
        ? `${loan.name} fully paid off!`
        : `Paid ₹${due} toward ${loan.name} (₹${loan.remainingBalance} left).`,
    };
  }

  /**
   * Real gameplay metered utility accrual:
   * - LPG Gas accrues only while the Gas Stove flame is lit (Low/Med/High).
   * - Electricity accrues while the shop lights & chilled dairy fridge run.
   */
  public accrueUtilities(
    dtSeconds: number,
    usage: { stoveFlameLevel: number; shopOpen: boolean; fridgeOpen?: boolean },
  ): void {
    const dt = Math.max(0, Math.min(dtSeconds, 0.5));
    if (usage.shopOpen) {
      // ~₹0.28 per real second of open shop (~₹35-65 per day), fridge open draws slightly more
      const elecRate = usage.fridgeOpen ? 0.42 : 0.28;
      this.pendingElectricityAccrual += dt * elecRate;
    }
    if (usage.stoveFlameLevel > 0) {
      // Single default flame LPG Gas meter accrual
      const gasRate = 0.35;
      this.pendingGasAccrual += dt * gasRate;
    }
  }

  public getPendingUtilities(): { gas: number; electricity: number } {
    return {
      gas: Math.round(this.pendingGasAccrual),
      electricity: Math.round(this.pendingElectricityAccrual),
    };
  }

  /**
   * Pays pending Gas & Electricity meters immediately (also called automatically at endDay).
   */
  public settlePendingUtilities(day: number, formattedTime: string): { gasPaid: number; electricityPaid: number } {
    const gasDue = Math.round(this.pendingGasAccrual);
    const elecDue = Math.round(this.pendingElectricityAccrual);
    let gasPaid = 0;
    let electricityPaid = 0;

    if (gasDue > 0) {
      gasPaid = this.deductFromCashOrBank(gasDue, 'LPG Gas Cylinder Meter Bill', day, formattedTime, 'Gas');
      this.pendingGasAccrual = Math.max(0, this.pendingGasAccrual - gasDue);
    }
    if (elecDue > 0) {
      electricityPaid = this.deductFromCashOrBank(
        elecDue,
        'TANGEDCO Shop Electricity Bill',
        day,
        formattedTime,
        'Electricity',
      );
      this.pendingElectricityAccrual = Math.max(0, this.pendingElectricityAccrual - elecDue);
    }

    return { gasPaid, electricityPaid };
  }

  public settleDailyRent(day: number, formattedTime: string): { paid: number; bankrupt: boolean } {
    const available = this.balance + this.bankBalance;
    if (available >= this.dailyRent) {
      const paid = this.deductFromCashOrBank(
        this.dailyRent,
        'Daily Shop Rent (Coimbatore)',
        day,
        formattedTime,
        'Rent',
      );
      return { paid, bankrupt: false };
    }
    const paid = this.deductFromCashOrBank(
      available,
      'Partial Rent Settlement',
      day,
      formattedTime,
      'Rent',
    );
    return { paid, bankrupt: true };
  }

  /**
   * End-of-day authoritative settlement for Utilities, Employee Salaries, Loan EMIs, and Shop Rent,
   * followed by archiving the Day's Financial Report.
   */
  public settleEndOfDayObligations(
    day: number,
    formattedTime: string,
    employeePayroll: number,
  ): {
    rentPaid: number;
    utilitiesPaid: number;
    salariesPaid: number;
    loanPaid: number;
    bankrupt: boolean;
    report: DailyFinancialReport;
  } {
    const util = this.settlePendingUtilities(day, formattedTime);
    const utilitiesPaid = util.gasPaid + util.electricityPaid;

    let salariesPaid = 0;
    const payrollDue = Math.max(0, Math.round(employeePayroll));
    if (payrollDue > 0) {
      salariesPaid = this.deductFromCashOrBank(
        payrollDue,
        `Daily Staff Payroll (Day ${day})`,
        day,
        formattedTime,
        'EmployeeSalary',
      );
    }

    let loanPaid = 0;
    for (let i = this.activeLoans.length - 1; i >= 0; i--) {
      const loan = this.activeLoans[i];
      const emi = Math.min(loan.remainingBalance, loan.dailyInstallment);
      if (emi <= 0) continue;
      const paid = this.deductFromCashOrBank(
        emi,
        `Daily Loan EMI: ${loan.name}`,
        day,
        formattedTime,
        'LoanRepayment',
      );
      loanPaid += paid;
      loan.remainingBalance = Math.max(0, loan.remainingBalance - paid);
      loan.daysPaid += 1;
      if (loan.remainingBalance <= 0) {
        this.activeLoans.splice(i, 1);
      }
    }

    const rentResult = this.settleDailyRent(day, formattedTime);
    const report = this.buildDayReport(day);
    // Replace if same day already archived, else prepend
    const existingIdx = this.dailyReports.findIndex((r) => r.day === day);
    if (existingIdx >= 0) {
      this.dailyReports[existingIdx] = report;
    } else {
      this.dailyReports.unshift(report);
      if (this.dailyReports.length > 30) this.dailyReports.pop();
    }

    return {
      rentPaid: rentResult.paid,
      utilitiesPaid,
      salariesPaid,
      loanPaid,
      bankrupt: rentResult.bankrupt,
      report,
    };
  }

  public markNewDayOpening(): void {
    this.openingBalanceForDay = this.balance;
  }

  public getRecentTransactions(): readonly EconomyTransaction[] {
    return this.transactions;
  }

  public getSalesRecords(): readonly SalesRecord[] {
    return this.salesRecords;
  }

  public getDailyReports(): readonly DailyFinancialReport[] {
    return this.dailyReports;
  }

  /**
   * Authoritative Business Financial Dashboard Snapshot containing all 9 KPIs,
   * expense breakdowns, loan liabilities, daily reports, and expansion milestones.
   */
  public getFinancialDashboardSnapshot(
    day: number,
    progression: ProgressionSnapshot,
    stockValue: number,
    activeEmployeesCount: number,
  ): FinancialDashboardSnapshot {
    const dayReport = this.buildDayReport(day);
    const pendingGas = Math.round(this.pendingGasAccrual);
    const pendingElec = Math.round(this.pendingElectricityAccrual);
    const totalDebt = this.getTotalDebt();
    const netWorth = this.balance + this.bankBalance + stockValue - totalDebt;

    const totalExpensesWithPending = dayReport.expenses + pendingGas + pendingElec;
    const netProfit = dayReport.revenue - totalExpensesWithPending;

    const milestones: BusinessMilestone[] = [
      {
        id: 'ms_orders_10',
        title: 'Neighborhood Favorite',
        requirementLabel: 'Serve 10 total paid customer orders',
        currentValue: this.cumulativeOrders,
        targetValue: 10,
        completed: this.cumulativeOrders >= 10,
      },
      {
        id: 'ms_revenue_1500',
        title: 'Steady Cash Register',
        requirementLabel: 'Reach ₹1,500 cumulative sales revenue',
        currentValue: this.cumulativeRevenue,
        targetValue: 1500,
        unitPrefix: '₹',
        completed: this.cumulativeRevenue >= 1500,
      },
      {
        id: 'ms_staff_2',
        title: 'Delegate the Counter',
        requirementLabel: 'Employ at least 2 active staff members',
        currentValue: activeEmployeesCount,
        targetValue: 2,
        completed: activeEmployeesCount >= 2,
      },
      {
        id: 'ms_bank_3000',
        title: 'Coimbatore Expansion Reserve',
        requirementLabel: 'Hold ₹3,000 in Business Bank Account',
        currentValue: this.bankBalance,
        targetValue: 3000,
        unitPrefix: '₹',
        completed: this.bankBalance >= 3000,
      },
      {
        id: 'ms_rep_90',
        title: 'Coimbatore Flagship Ready',
        requirementLabel: 'Achieve 90+ Shop Reputation & ₹8,000 Net Worth',
        currentValue: Math.min(progression.reputation, netWorth >= 8000 ? 90 : Math.min(89, progression.reputation)),
        targetValue: 90,
        completed: progression.reputation >= 90 && netWorth >= 8000,
      },
    ];

    return {
      day,
      currentCash: this.balance,
      bankBalance: this.bankBalance,
      todayRevenue: dayReport.revenue,
      todayExpenses: totalExpensesWithPending,
      netProfit,
      orderCount: dayReport.orderCount,
      averageOrderValue: dayReport.averageOrderValue,
      ingredientExpenditure: dayReport.ingredientExpenditure,
      employeeExpenditure: dayReport.employeeExpenditure,
      equipmentExpenditure: dayReport.equipmentExpenditure,
      electricityExpenditure: dayReport.electricityExpenditure + pendingElec,
      gasExpenditure: dayReport.gasExpenditure + pendingGas,
      rentExpenditure: dayReport.rentExpenditure,
      loanExpenditure: dayReport.loanExpenditure,
      pendingGasAccrual: pendingGas,
      pendingElectricityAccrual: pendingElec,
      totalDebt,
      netWorth,
      cumulativeRevenue: this.cumulativeRevenue,
      cumulativeOrders: this.cumulativeOrders,
      activeLoans: this.activeLoans,
      salesRecords: this.salesRecords,
      dailyReports: this.dailyReports,
      milestones,
    };
  }

  public serializeSaveData(): string {
    const customPricesObj: Record<string, number> = {};
    for (const [k, v] of this.customPrices.entries()) {
      customPricesObj[k] = v;
    }
    const payload: EconomySaveData = {
      bankBalance: this.bankBalance,
      customPrices: customPricesObj,
      activeLoans: this.activeLoans.map((l) => ({ ...l })),
      salesRecords: this.salesRecords.slice(0, 50).map((s) => ({ ...s })),
      dailyReports: this.dailyReports.slice(0, 20).map((r) => ({ ...r })),
      transactions: this.transactions.slice(0, 40).map((t) => ({ ...t })),
      pendingGasAccrual: Math.round(this.pendingGasAccrual * 100) / 100,
      pendingElectricityAccrual: Math.round(this.pendingElectricityAccrual * 100) / 100,
      cumulativeRevenue: this.cumulativeRevenue,
      cumulativeOrders: this.cumulativeOrders,
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(jsonStr?: string): boolean {
    if (!jsonStr) return false;
    try {
      const parsed = JSON.parse(jsonStr) as Partial<EconomySaveData>;
      if (!parsed || typeof parsed !== 'object') return false;
      this.bankBalance = Math.max(0, Math.round(Number(parsed.bankBalance) || 0));
      this.customPrices.clear();
      if (parsed.customPrices && typeof parsed.customPrices === 'object') {
        for (const [k, v] of Object.entries(parsed.customPrices)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            this.customPrices.set(k, Math.round(v));
          }
        }
      }
      this.activeLoans.length = 0;
      if (Array.isArray(parsed.activeLoans)) {
        for (const l of parsed.activeLoans) {
          if (l && typeof l.loanId === 'string' && l.remainingBalance > 0) {
            this.activeLoans.push({ ...l });
          }
        }
      }
      this.salesRecords.length = 0;
      if (Array.isArray(parsed.salesRecords)) {
        this.salesRecords.push(...parsed.salesRecords);
      }
      this.dailyReports.length = 0;
      if (Array.isArray(parsed.dailyReports)) {
        this.dailyReports.push(...parsed.dailyReports);
      }
      this.transactions.length = 0;
      if (Array.isArray(parsed.transactions)) {
        this.transactions.push(...parsed.transactions);
      }
      this.pendingGasAccrual = Math.max(0, Number(parsed.pendingGasAccrual) || 0);
      this.pendingElectricityAccrual = Math.max(0, Number(parsed.pendingElectricityAccrual) || 0);
      this.cumulativeRevenue = Math.max(0, Math.round(Number(parsed.cumulativeRevenue) || 0));
      this.cumulativeOrders = Math.max(0, Math.round(Number(parsed.cumulativeOrders) || 0));
      return true;
    } catch {
      return false;
    }
  }

  private deductFromCashOrBank(
    amount: number,
    label: string,
    day: number,
    formattedTime: string,
    category: FinanceCategory,
  ): number {
    const due = Math.max(0, Math.round(amount));
    if (due <= 0) return 0;

    let remaining = due;
    let paidFromCash = 0;
    let paidFromBank = 0;

    if (this.balance >= remaining) {
      paidFromCash = remaining;
      this.balance -= remaining;
      remaining = 0;
    } else {
      paidFromCash = this.balance;
      remaining -= this.balance;
      this.balance = 0;

      if (this.bankBalance >= remaining) {
        paidFromBank = remaining;
        this.bankBalance -= remaining;
        remaining = 0;
      } else {
        paidFromBank = this.bankBalance;
        remaining -= this.bankBalance;
        this.bankBalance = 0;
      }
    }

    const totalPaid = paidFromCash + paidFromBank;
    if (totalPaid > 0) {
      const suffix = paidFromBank > 0 ? ` (₹${paidFromBank} via Bank)` : '';
      this.recordTransaction(`${label}${suffix}`, -totalPaid, day, formattedTime, category);
    }
    return totalPaid;
  }

  private buildDayReport(day: number): DailyFinancialReport {
    let revenue = 0;
    let ingredientExpenditure = 0;
    let equipmentExpenditure = 0;
    let employeeExpenditure = 0;
    let electricityExpenditure = 0;
    let gasExpenditure = 0;
    let rentExpenditure = 0;
    let loanExpenditure = 0;
    let otherExpenses = 0;

    for (const tx of this.transactions) {
      if (tx.day !== day) continue;
      const cat = tx.category ?? inferCategoryFromLabel(tx.label, tx.amount);
      if (tx.amount > 0) {
        if (cat === 'CustomerSale' || cat === 'Other') {
          revenue += tx.amount;
        }
      } else if (tx.amount < 0) {
        const abs = Math.abs(tx.amount);
        switch (cat) {
          case 'IngredientPurchase':
            ingredientExpenditure += abs;
            break;
          case 'EquipmentPurchase':
            equipmentExpenditure += abs;
            break;
          case 'EmployeeSalary':
            employeeExpenditure += abs;
            break;
          case 'Electricity':
            electricityExpenditure += abs;
            break;
          case 'Gas':
            gasExpenditure += abs;
            break;
          case 'Rent':
            rentExpenditure += abs;
            break;
          case 'LoanRepayment':
            loanExpenditure += abs;
            break;
          case 'BankTransfer':
            // Internal cash<->bank transfer is NOT an operating expense
            break;
          default:
            otherExpenses += abs;
            break;
        }
      }
    }

    const daySales = this.salesRecords.filter((s) => s.day === day);
    const orderCount = daySales.length;
    const salesTotal = daySales.reduce((sum, s) => sum + s.totalAmount, 0);
    const averageOrderValue = orderCount > 0 ? Math.round(salesTotal / orderCount) : 0;

    const expenses =
      ingredientExpenditure +
      equipmentExpenditure +
      employeeExpenditure +
      electricityExpenditure +
      gasExpenditure +
      rentExpenditure +
      loanExpenditure +
      otherExpenses;

    return {
      day,
      revenue,
      expenses,
      netProfit: revenue - expenses,
      orderCount,
      averageOrderValue,
      ingredientExpenditure,
      equipmentExpenditure,
      employeeExpenditure,
      electricityExpenditure,
      gasExpenditure,
      rentExpenditure,
      loanExpenditure,
      closingCash: this.balance,
      closingBank: this.bankBalance,
    };
  }

  private recordTransaction(
    label: string,
    delta: number,
    day: number,
    formattedTime: string,
    category: FinanceCategory,
  ): void {
    this.txCounter += 1;
    const tx: EconomyTransaction = {
      id: `tx_${day}_${this.txCounter}`,
      timestamp: formattedTime,
      day,
      label,
      amount: delta,
      balanceAfter: this.balance,
      category,
    };
    this.transactions.unshift(tx);
    if (this.transactions.length > 120) {
      this.transactions.pop();
    }
    this.events.publish('economyChanged', {
      balance: this.balance,
      delta,
      label,
    });
  }
}

export class ProgressionService implements IProgressionService {
  private xp = 0;
  private xpEarnedToday = 0;
  private reputation = 72;
  private readonly recipes: readonly RecipeData[];
  private readonly events: EventBus<CoreEventMap>;

  constructor(recipes: readonly RecipeData[], events: EventBus<CoreEventMap>) {
    this.recipes = recipes;
    this.events = events;
  }

  public reset(): void {
    this.xp = 0;
    this.xpEarnedToday = 0;
    this.reputation = 72;
  }

  public loadState(xp: number, reputation: number): void {
    this.xp = Number.isFinite(xp) ? Math.max(0, Math.round(xp)) : 0;
    this.reputation = Number.isFinite(reputation)
      ? Math.max(0, Math.min(100, Math.round(reputation)))
      : 72;
    this.xpEarnedToday = 0;
  }

  public getXpEarnedToday(): number {
    return this.xpEarnedToday;
  }

  public resetDailyCounters(): void {
    this.xpEarnedToday = 0;
  }

  public addXp(amount: number, _reason: string): ProgressionSnapshot {
    if (amount > 0 && Number.isFinite(amount)) {
      const gained = Math.round(amount);
      this.xp += gained;
      this.xpEarnedToday += gained;
      const snap = this.getSnapshot();
      this.events.publish('progressionChanged', snap);
      return snap;
    }
    return this.getSnapshot();
  }

  public adjustReputation(delta: number): number {
    this.reputation = Math.max(0, Math.min(100, Math.round(this.reputation + delta)));
    this.events.publish('progressionChanged', this.getSnapshot());
    return this.reputation;
  }

  public getSnapshot(): ProgressionSnapshot {
    let current = PROGRESSION_RANKS[0];
    let next = PROGRESSION_RANKS[1] ?? PROGRESSION_RANKS[0];

    for (let i = 0; i < PROGRESSION_RANKS.length; i++) {
      if (this.xp >= PROGRESSION_RANKS[i].minXp) {
        current = PROGRESSION_RANKS[i];
        next = PROGRESSION_RANKS[i + 1] ?? PROGRESSION_RANKS[i];
      }
    }

    const unlockedRecipeIds = this.recipes
      .filter((r) => r.unlockRank <= current.rank)
      .map((r) => r.id);

    return {
      rank: current.rank,
      rankTitle: current.title,
      xp: this.xp,
      nextRankXp: next.minXp > this.xp ? next.minXp : current.minXp,
      reputation: this.reputation,
      unlockedRecipeIds,
    };
  }
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class SaveManager {
  private readonly storage: StorageAdapter | null;

  constructor(storage?: StorageAdapter | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
  }

  public save(data: GameSaveData): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  public load(): GameSaveData | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<GameSaveData>;
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        parsed.version !== 1 ||
        typeof parsed.day !== 'number' ||
        typeof parsed.cash !== 'number'
      ) {
        return null;
      }
      return parsed as GameSaveData;
    } catch {
      return null;
    }
  }

  public hasSave(): boolean {
    return this.load() !== null;
  }

  public clear(): void {
    try {
      this.storage?.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore storage errors in private browsing
    }
  }
}

export class GameManager {
  public readonly config: ShopConfig;
  public readonly events: EventBus<CoreEventMap>;
  public readonly time: GameTimeManager;
  public readonly inventory: InventoryService;
  public readonly economy: EconomyService;
  public readonly progression: ProgressionService;
  public readonly saveManager: SaveManager;
  public readonly recipes: readonly RecipeData[];
  public readonly equipment: EquipmentData[];

  private state: GameState = 'MainMenu';
  private lastDaySummary: DaySummarySnapshot | null = null;
  private lastLoadedSaveData: GameSaveData | null = null;
  private payrollProvider: (() => { totalWages: number; activeCount: number }) | null = null;
  private sleepToCompleteDayEnabled = false;
  private shopClosedForNight = false;
  private playerHunger = 88;
  private playerHydration = 86;

  constructor(options?: {
    config?: ShopConfig;
    ingredients?: readonly IngredientData[];
    recipes?: readonly RecipeData[];
    equipment?: readonly EquipmentData[];
    storage?: StorageAdapter | null;
  }) {
    this.config = options?.config ?? DEFAULT_SHOP_CONFIG;
    this.recipes = options?.recipes ?? DEFAULT_RECIPES;
    this.equipment = (options?.equipment ?? DEFAULT_EQUIPMENT).map((e) => ({ ...e }));

    // Safe, explicit dependency injection — zero static singletons or circular refs
    this.events = new EventBus<CoreEventMap>();
    this.time = new GameTimeManager(this.config);
    this.inventory = new InventoryService(options?.ingredients ?? DEFAULT_INGREDIENTS, this.events);
    this.economy = new EconomyService(this.config, this.events);
    this.progression = new ProgressionService(this.recipes, this.events);
    this.saveManager = new SaveManager(options?.storage);
  }

  public enableSleepToCompleteDay(enabled = true): void {
    this.sleepToCompleteDayEnabled = enabled;
  }

  public isShopClosedForNight(): boolean {
    return this.shopClosedForNight;
  }

  public completeShopShiftForNight(): void {
    if (this.shopClosedForNight) return;
    this.shopClosedForNight = true;
    const snap = this.time.getSnapshot();
    this.events.publish('shopClosingForNight', { day: snap.day, closedForNight: true });
    this.events.publish('notification', {
      message: `Shop shift complete! Walk home to #10 Kovai Chai House and sleep in your bed [E] to finish Day ${snap.day}.`,
      tone: 'info',
    });
  }

  public sleepInHomeBed(): { ok: boolean; message: string; summary?: DaySummarySnapshot } {
    const canSleep = this.shopClosedForNight || this.time.getSnapshot().minuteOfDay >= 19 * 60;
    if (!canSleep) {
      return {
        ok: false,
        message: 'Shop shift is still open! Serve customers or finish your shift via Shift Clock before sleeping.',
      };
    }
    this.shopClosedForNight = false;
    this.playerHunger = Math.max(this.playerHunger, 76);
    this.playerHydration = Math.max(this.playerHydration, 74);
    const summary = this.endDay();
    return {
      ok: true,
      message: `Good night! Day ${summary.day} settled cleanly.`,
      summary,
    };
  }

  public getPlayerNeeds(): PlayerNeedsSnapshot {
    const hunger = Math.round(this.playerHunger);
    const hydration = Math.round(this.playerHydration);
    let statusLabel: PlayerNeedsSnapshot['statusLabel'] = 'Energized';
    if (hunger < 22 && hydration < 22) {
      statusLabel = 'Exhausted';
    } else if (hydration < 30 && hydration <= hunger) {
      statusLabel = 'Thirsty';
    } else if (hunger < 30) {
      statusLabel = 'Hungry';
    } else if (hunger < 55 || hydration < 55) {
      statusLabel = 'Peckish';
    }
    return { hunger, hydration, statusLabel };
  }

  public consumeMealOrDrink(opts: {
    label: string;
    priceRs: number;
    hungerRestore: number;
    hydrationRestore: number;
  }): { ok: boolean; message: string; needs: PlayerNeedsSnapshot } {
    const clock = this.time.getSnapshot();
    if (opts.priceRs > 0 && !this.economy.canAfford(opts.priceRs)) {
      return {
        ok: false,
        message: `Need ₹${opts.priceRs} for ${opts.label}.`,
        needs: this.getPlayerNeeds(),
      };
    }
    if (opts.priceRs > 0) {
      this.economy.debit(
        opts.priceRs,
        `Meal & Drink: ${opts.label}`,
        clock.day,
        clock.formattedTime,
        'Other',
      );
    }
    this.playerHunger = Math.min(100, Math.max(0, this.playerHunger + opts.hungerRestore));
    this.playerHydration = Math.min(100, Math.max(0, this.playerHydration + opts.hydrationRestore));
    const needs = this.getPlayerNeeds();
    this.progression.addXp(5, `Refreshment: ${opts.label}`);
    this.events.publish('playerNeedsChanged', needs);
    this.events.publish('notification', {
      message: `${opts.label} enjoyed! Hunger ${needs.hunger}% · Water ${needs.hydration}%`,
      tone: 'success',
    });
    return {
      ok: true,
      message: `Enjoyed ${opts.label}! Hunger ${needs.hunger}%, Water ${needs.hydration}%.`,
      needs,
    };
  }

  public setPayrollProvider(provider: (() => { totalWages: number; activeCount: number }) | null): void {
    this.payrollProvider = provider;
  }

  public getActiveEmployeeCount(): number {
    return this.payrollProvider ? this.payrollProvider().activeCount : 0;
  }

  public getState(): GameState {
    return this.state;
  }

  public getLastDaySummary(): DaySummarySnapshot | null {
    return this.lastDaySummary;
  }

  public setState(next: GameState): void {
    if (this.state === next) return;
    const previous = this.state;
    this.state = next;
    this.events.publish('gameStateChanged', { previous, current: next });
  }

  public startNewGame(): void {
    this.time.resetToDayOne();
    this.inventory.resetToInitial();
    this.economy.reset();
    this.progression.reset();
    this.equipment.forEach((eq) => {
      eq.tier = 1;
      eq.efficiencyMultiplier = 1.0;
    });
    this.lastDaySummary = null;
    this.shopClosedForNight = false;
    this.playerHunger = 88;
    this.playerHydration = 86;
    this.setState('Playing');
    this.events.publish('timeTick', this.time.getSnapshot());
    this.events.publish('playerNeedsChanged', this.getPlayerNeeds());
  }

  public resumeOrStart(): void {
    if (this.state === 'MainMenu') {
      this.setState('Playing');
      this.events.publish('timeTick', this.time.getSnapshot());
    } else if (this.state === 'Paused') {
      this.setState('Playing');
    }
  }

  public pauseGame(): void {
    if (this.state === 'Playing') {
      this.setState('Paused');
    }
  }

  public resumeGame(): void {
    if (this.state === 'Paused') {
      this.setState('Playing');
    }
  }

  public returnToMainMenu(): void {
    this.setState('MainMenu');
  }

  public setAfterHoursMode(enabled: boolean): void {
    this.time.setAfterHoursMode(enabled);
    this.events.publish('timeTick', this.time.getSnapshot());
  }

  public isAfterHoursMode(): boolean {
    return this.time.isAfterHoursMode();
  }

  public update(realDtSeconds: number): void {
    if (this.state !== 'Playing') return;
    const prevMinute = this.time.getSnapshot().minuteOfDay;
    const result = this.time.advance(realDtSeconds);
    const nextMinute = this.time.getSnapshot().minuteOfDay;
    const deltaGameMinutes =
      nextMinute >= prevMinute ? nextMinute - prevMinute : nextMinute + 1440 - prevMinute;
    if (deltaGameMinutes > 0) {
      const prevNeeds = this.getPlayerNeeds();
      this.playerHunger = Math.max(5, this.playerHunger - deltaGameMinutes * 0.068);
      this.playerHydration = Math.max(5, this.playerHydration - deltaGameMinutes * 0.095);
      const nextNeeds = this.getPlayerNeeds();
      if (
        nextNeeds.hunger !== prevNeeds.hunger ||
        nextNeeds.hydration !== prevNeeds.hydration ||
        nextNeeds.statusLabel !== prevNeeds.statusLabel
      ) {
        this.events.publish('playerNeedsChanged', nextNeeds);
      }
    }
    if (result.minuteChanged) {
      this.events.publish('timeTick', this.time.getSnapshot());
    }
    if (result.reachedClosingTime) {
      if (this.sleepToCompleteDayEnabled) {
        this.completeShopShiftForNight();
      } else {
        this.endDay();
      }
    }
  }

  public purchaseIngredientPack(ingredientId: string): { ok: boolean; message: string } {
    const def = this.inventory.getIngredientDefinitions().find((d) => d.id === ingredientId);
    if (!def) return { ok: false, message: 'Unknown ingredient definition.' };

    const current = this.inventory.getStock(ingredientId);
    const spaceLeft = this.inventory.getEffectiveMaxCapacity(def.id) - current;
    if (spaceLeft <= 0) {
      return { ok: false, message: `${def.displayName} jar is already at max capacity.` };
    }

    const quantity = Math.min(def.packSize, spaceLeft);
    const cost = Math.round(quantity * def.unitCost);
    if (!this.economy.canAfford(cost)) {
      return { ok: false, message: `Need ₹${cost} to restock ${def.displayName}.` };
    }

    const clock = this.time.getSnapshot();
    this.economy.debit(
      cost,
      `Restock ${quantity} ${def.unit} ${def.displayName}`,
      clock.day,
      clock.formattedTime,
      'IngredientPurchase',
    );
    this.inventory.addStock(ingredientId, quantity);
    this.progression.addXp(12, 'Inventory Restock');
    this.events.publish('notification', {
      message: `Restocked +${quantity} ${def.unit} ${def.displayName} (₹${cost})`,
      tone: 'success',
    });
    return { ok: true, message: `Restocked ${quantity} ${def.unit}.` };
  }

  public upgradeEquipment(equipmentId: string): { ok: boolean; message: string } {
    const eq = this.equipment.find((e) => e.id === equipmentId);
    if (!eq) return { ok: false, message: 'Equipment not found.' };
    if (eq.tier >= 3) return { ok: false, message: `${eq.displayName} is already at Max Tier 3.` };

    const cost = Math.round(eq.upgradeCost * eq.tier);
    if (!this.economy.canAfford(cost)) {
      return { ok: false, message: `Need ₹${cost} to upgrade ${eq.displayName}.` };
    }

    const clock = this.time.getSnapshot();
    this.economy.debit(
      cost,
      `Upgrade ${eq.displayName} to Tier ${eq.tier + 1}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    eq.tier += 1;
    eq.efficiencyMultiplier = Math.round((1 + (eq.tier - 1) * 0.25) * 100) / 100;
    this.progression.addXp(45, 'Equipment Upgrade');
    this.progression.adjustReputation(4);
    this.events.publish('notification', {
      message: `Upgraded ${eq.displayName} to Tier ${eq.tier}`,
      tone: 'success',
    });
    return { ok: true, message: `Upgraded to Tier ${eq.tier}.` };
  }

  public recordCounterDeposit(amount: number, label: string): boolean {
    const clock = this.time.getSnapshot();
    const ok = this.economy.credit(amount, label, clock.day, clock.formattedTime, 'CustomerSale');
    if (ok) {
      this.progression.addXp(15, label);
      this.events.publish('notification', {
        message: `Logged ₹${Math.round(amount)} — ${label}`,
        tone: 'info',
      });
    }
    return ok;
  }

  public getFinancialDashboard(): FinancialDashboardSnapshot {
    return this.economy.getFinancialDashboardSnapshot(
      this.time.getSnapshot().day,
      this.progression.getSnapshot(),
      this.inventory.getTotalStockValue(),
      this.getActiveEmployeeCount(),
    );
  }

  public endDay(): DaySummarySnapshot {
    const clock = this.time.getSnapshot();
    const openingCash = this.economy.getOpeningBalanceForDay();
    const payrollDue = this.payrollProvider ? this.payrollProvider().totalWages : 0;
    const settlement = this.economy.settleEndOfDayObligations(
      clock.day,
      clock.formattedTime,
      payrollDue,
    );
    const prog = this.progression.getSnapshot();
    const summary: DaySummarySnapshot = {
      day: clock.day,
      outcome: settlement.bankrupt ? 'Bankrupt' : 'DayComplete',
      openingCash,
      closingCash: this.economy.getBalance(),
      rentPaid: settlement.rentPaid,
      salariesPaid: settlement.salariesPaid,
      utilitiesPaid: settlement.utilitiesPaid,
      loanPaid: settlement.loanPaid,
      bankBalance: this.economy.getBankBalance(),
      todayRevenue: settlement.report.revenue,
      todayExpenses: settlement.report.expenses,
      netProfit: settlement.report.netProfit,
      stockValue: this.inventory.getTotalStockValue(),
      xpEarnedToday: this.progression.getXpEarnedToday(),
      rankTitle: prog.rankTitle,
      transactionsCount: this.economy.getRecentTransactions().filter((t) => t.day === clock.day).length,
    };
    this.lastDaySummary = summary;
    this.shopClosedForNight = false;
    this.setState('GameOver');
    this.events.publish('dayEnded', summary);
    return summary;
  }

  public startNextDay(): void {
    if (this.lastDaySummary?.outcome === 'Bankrupt') {
      this.startNewGame();
      return;
    }
    this.shopClosedForNight = false;
    this.playerHunger = Math.max(this.playerHunger, 76);
    this.playerHydration = Math.max(this.playerHydration, 74);
    this.time.startNextDay();
    this.economy.markNewDayOpening();
    this.progression.resetDailyCounters();
    this.lastDaySummary = null;
    this.setState('Playing');
    const snap = this.time.getSnapshot();
    this.events.publish('shopClosingForNight', { day: snap.day, closedForNight: false });
    this.events.publish('dayChanged', { day: snap.day });
    this.events.publish('timeTick', snap);
    this.events.publish('playerNeedsChanged', this.getPlayerNeeds());
  }

  public getLastLoadedSaveData(): GameSaveData | null {
    return this.lastLoadedSaveData;
  }

  public saveProgress(extra?: {
    supplyChainJson?: string;
    employeesJson?: string;
    constructionJson?: string;
    reputationJson?: string;
    onlineDeliveryJson?: string;
    cityWorldJson?: string;
  }): GameSaveData | null {
    const clock = this.time.getSnapshot();
    const prog = this.progression.getSnapshot();
    const equipmentTiers: Record<string, number> = {};
    for (const eq of this.equipment) {
      equipmentTiers[eq.id] = eq.tier;
    }
    const payload: GameSaveData = {
      version: 1,
      savedAtIso: new Date().toISOString(),
      day: clock.day,
      minuteOfDay: Math.floor(clock.minuteOfDay),
      cash: this.economy.getBalance(),
      xp: prog.xp,
      reputation: prog.reputation,
      playerHunger: Math.round(this.playerHunger),
      playerHydration: Math.round(this.playerHydration),
      stockByIngredientId: this.inventory.getAllStock(),
      equipmentTiers,
      economyJson: this.economy.serializeSaveData(),
      ...(extra?.supplyChainJson ? { supplyChainJson: extra.supplyChainJson } : {}),
      ...(extra?.employeesJson ? { employeesJson: extra.employeesJson } : {}),
      ...(extra?.constructionJson ? { constructionJson: extra.constructionJson } : {}),
      ...(extra?.reputationJson ? { reputationJson: extra.reputationJson } : {}),
      ...(extra?.onlineDeliveryJson ? { onlineDeliveryJson: extra.onlineDeliveryJson } : {}),
      ...(extra?.cityWorldJson ? { cityWorldJson: extra.cityWorldJson } : {}),
    };
    const ok = this.saveManager.save(payload);
    if (ok) {
      this.events.publish('gameSaved', { savedAtIso: payload.savedAtIso });
      this.events.publish('notification', {
        message: `Saved Day ${payload.day} (${clock.formattedTime}) to local storage`,
        tone: 'success',
      });
      return payload;
    }
    return null;
  }

  public loadProgress(): boolean {
    const data = this.saveManager.load();
    if (!data) return false;
    this.lastLoadedSaveData = data;
    this.time.setClock(data.day, data.minuteOfDay);
    this.economy.reset();
    this.economy.loadSaveData(data.economyJson);
    this.economy.loadBalance(data.cash);
    this.progression.loadState(data.xp, data.reputation);
    this.playerHunger =
      typeof data.playerHunger === 'number'
        ? Math.max(0, Math.min(100, data.playerHunger))
        : 88;
    this.playerHydration =
      typeof data.playerHydration === 'number'
        ? Math.max(0, Math.min(100, data.playerHydration))
        : 86;
    this.inventory.loadStockMap(data.stockByIngredientId ?? {});
    for (const eq of this.equipment) {
      const savedTier = data.equipmentTiers?.[eq.id];
      if (typeof savedTier === 'number' && savedTier >= 1 && savedTier <= 3) {
        eq.tier = savedTier;
        eq.efficiencyMultiplier = Math.round((1 + (eq.tier - 1) * 0.25) * 100) / 100;
      }
    }
    this.lastDaySummary = null;
    this.events.publish('timeTick', this.time.getSnapshot());
    this.events.publish('progressionChanged', this.progression.getSnapshot());
    this.events.publish('playerNeedsChanged', this.getPlayerNeeds());
    return true;
  }
}
