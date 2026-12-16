import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaiCookingSystem } from './cooking';
import { CustomerAISystem } from './customers';
import { GameManager, type StorageAdapter } from './Services';
import { SupplyChainSystem } from './supplyChain';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test('Authoritative EconomyService tracks single-source balances without double deduction or duplication', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const supply = new SupplyChainSystem(gm);
  gm.startNewGame();

  const startCash = gm.economy.getBalance();
  assert.equal(startCash, 2500);

  // Deposit to Business Bank Account: Cash + Bank strictly conserved
  const dep = gm.economy.depositToBank(600, 1, '06:00 AM');
  assert.equal(dep.ok, true);
  assert.equal(gm.economy.getBalance(), 1900);
  assert.equal(gm.economy.getBankBalance(), 600);
  assert.equal(gm.economy.getTotalLiquidFunds(), 2500);

  // Withdraw back from Bank
  const wd = gm.economy.withdrawFromBank(200, 1, '06:02 AM');
  assert.equal(wd.ok, true);
  assert.equal(gm.economy.getBalance(), 2100);
  assert.equal(gm.economy.getBankBalance(), 400);

  // Grocery purchase deducts once under IngredientPurchase
  const po = supply.placePurchaseOrder('sup_rspuram_mart', [{ ingredientId: 'cane_sugar', packs: 1 }]);
  assert.equal(po.ok, true);
  const paidPo = po.order!.totalPaid;
  assert.equal(gm.economy.getBalance(), 2100 - paidPo);

  // Serve customer drink credits once and logs SalesRecord
  const cust = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(cust);
  const drink = {
    recipeId: cust.order!.recipeId,
    displayName: cust.order!.recipeName,
    qualityScore: 92,
    grade: 'S' as const,
    filtered: true,
    wasOverflowed: false,
    wasBurnt: false,
    liquidColorHex: '#b97b45',
    basePrice: cust.order!.basePrice,
    computedPrice: Math.round(cust.order!.basePrice * 1.3),
    feedbackSummary: 'Perfect',
  };
  const beforeSale = gm.economy.getBalance();
  const served = customers.serveDrink(drink, cust.id);
  assert.equal(served.ok, true);
  assert.equal(gm.economy.getBalance(), beforeSale + served.payout);

  const dash = gm.getFinancialDashboard();
  assert.equal(dash.currentCash, gm.economy.getBalance());
  assert.equal(dash.bankBalance, 400);
  assert.equal(dash.orderCount, 1);
  assert.equal(dash.todayRevenue, served.payout);
  assert.equal(dash.averageOrderValue, served.payout);
  assert.equal(dash.ingredientExpenditure, paidPo);
});

test('Pricing Management directly alters real customer payments & order ticket prices', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  gm.startNewGame();

  // Normal Chai basePrice is 20 -> raise to 30
  const updated = gm.economy.setRecipePrice('normal_chai', 30, 20);
  assert.equal(updated, 30);
  assert.equal(gm.economy.getRecipePrice('normal_chai', 20), 30);

  // Brew a Normal Chai batch
  cooking.addIngredientToVessel('water', 1);
  cooking.addIngredientToVessel('fresh_milk', 0.2);
  cooking.addIngredientToVessel('assam_tea', 1);
  cooking.addIngredientToVessel('cane_sugar', 1);
  cooking.setVesselOnStove(true);
  cooking.setFlameLevel(2);
  for (let i = 0; i < 60; i++) cooking.update(0.2);
  cooking.setStrainerPlaced(true);

  const poured = cooking.pourFromVesselIntoCup(true);
  assert.equal(poured.ok, true);
  assert.equal(poured.drink!.basePrice, 30);
  assert.ok(poured.drink!.computedPrice >= 30);
});

test('Metered LPG Gas, Electricity, Loans, Daily Financial Reports & Save/Load round-trip', () => {
  const storage = createMemoryStorage();
  const gm = new GameManager({ storage });
  gm.startNewGame();

  // Accrue Gas (stove on High) and Electricity (shop open)
  for (let i = 0; i < 40; i++) {
    gm.economy.accrueUtilities(0.25, { stoveFlameLevel: 3, shopOpen: true, fridgeOpen: true });
  }
  const pending = gm.economy.getPendingUtilities();
  assert.ok(pending.gas > 0);
  assert.ok(pending.electricity > 0);

  // Take Mudra Loan (+₹2000 cash, ₹2200 payable, ₹440 daily EMI)
  const loanRes = gm.economy.takeLoan('loan_mudra_2000', 1, '08:00 AM', true);
  assert.equal(loanRes.ok, true);
  assert.equal(gm.economy.getBalance(), 4500);
  assert.equal(gm.economy.getTotalDebt(), 2200);

  // Deposit ₹1,000 into Business Bank
  gm.economy.depositToBank(1000, 1, '09:00 AM');
  assert.equal(gm.economy.getBankBalance(), 1000);

  // End Day settles utilities + loan EMI (₹440) + Rent (₹350) and archives DailyFinancialReport
  const summary = gm.endDay();
  assert.equal(summary.outcome, 'DayComplete');
  assert.equal(summary.rentPaid, 350);
  assert.equal(summary.loanPaid, 440);
  assert.ok((summary.utilitiesPaid ?? 0) > 0);
  assert.equal(gm.economy.getTotalDebt(), 2200 - 440);
  assert.equal(gm.economy.getDailyReports().length, 1);
  assert.equal(gm.economy.getDailyReports()[0].day, 1);

  // Save & Load into fresh GameManager instance
  const saved = gm.saveProgress();
  assert.ok(saved?.economyJson);

  const gm2 = new GameManager({ storage });
  assert.equal(gm2.loadProgress(), true);
  assert.equal(gm2.economy.getBalance(), gm.economy.getBalance());
  assert.equal(gm2.economy.getBankBalance(), 1000);
  assert.equal(gm2.economy.getTotalDebt(), 2200 - 440);
  assert.equal(gm2.economy.getDailyReports().length, 1);
});
