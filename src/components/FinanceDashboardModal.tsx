import React, { useState } from 'react';
import type { GameManager } from '../core/Services';

interface FinanceDashboardModalProps {
  gameManager: GameManager;
  version: number;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
  onSaveAll?: () => void;
}

type FinanceTab = 'overview' | 'sales' | 'pricing' | 'banking';

export const FinanceDashboardModal: React.FC<FinanceDashboardModalProps> = ({
  gameManager,
  version: _version,
  onClose,
  onActionFeedback,
  onRefresh,
  onSaveAll,
}) => {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [transferAmount, setTransferAmount] = useState<number>(500);
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const clock = gameManager.time.getSnapshot();
  const dash = gameManager.getFinancialDashboard();
  const transactions = gameManager.economy.getRecentTransactions();
  const loanOffers = gameManager.economy.getLoanOffers();
  const ingredients = gameManager.inventory.getIngredientDefinitions();

  const flash = (text: string, tone: 'ok' | 'warn') => {
    setBanner({ text, tone });
  };

  const computeIngredientCost = (recipeId: string): number => {
    const recipe = gameManager.recipes.find((r) => r.id === recipeId);
    if (!recipe) return 0;
    let sum = 5; // kulhad cup
    for (const req of recipe.ingredients) {
      const def = ingredients.find((d) => d.id === req.ingredientId);
      if (def) sum += def.unitCost * req.amount;
    }
    return Math.round(sum);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Business Financial Dashboard"
      data-testid="finance-dashboard-modal"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              Business Economy & Financial Dashboard
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Single Authoritative EconomyService · Day {dash.day} ({clock.formattedTime}) · Net Worth ₹
              {dash.netWorth.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onSaveAll) onSaveAll();
                else gameManager.saveProgress();
                onActionFeedback('tap');
                flash('Financial records saved to local storage.', 'ok');
                onRefresh();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#1e3d37] hover:bg-[#275149] border border-[#5ba395]/40 text-xs font-semibold text-[#e1f5f0] cursor-pointer whitespace-nowrap"
            >
              Save Records
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Financial Dashboard"
              className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#150e0a]">
          {(
            [
              ['overview', 'Overview & KPIs'],
              ['sales', `Sales & Ledger (${dash.orderCount})`],
              ['pricing', 'Pricing Management'],
              ['banking', `Bank, Loans & Reports${dash.activeLoans.length > 0 ? ` (${dash.activeLoans.length})` : ''}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setBanner(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#d49235] text-[#170f09]'
                  : 'text-[#d8c3a5] hover:bg-[#261a12] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {banner && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b ${
              banner.tone === 'ok'
                ? 'bg-[#162d28] text-[#b4f0e1] border-[#5ba395]/30'
                : 'bg-[#361912] text-[#ffd4c7] border-[#e05a3a]/40'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto chai-scroll space-y-5">
          {tab === 'overview' && (
            <>
              {/* All 9 Core Financial Dashboard KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" data-testid="finance-kpi-grid">
                <div className="p-3.5 rounded-lg border border-[#d4963a]/30" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Current Cash (Counter Box)</div>
                  <div className="text-xl font-bold text-[#f5cb78] font-mono-num mt-0.5" data-testid="kpi-cash">
                    ₹{dash.currentCash.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-[#5ba395]/35" style={{ backgroundColor: '#1b2926' }}>
                  <div className="text-[11px] text-[#a7d7cb]">Business Bank Balance</div>
                  <div className="text-xl font-bold text-[#95e0ce] font-mono-num mt-0.5" data-testid="kpi-bank">
                    ₹{dash.bankBalance.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Today&apos;s Revenue</div>
                  <div className="text-xl font-bold text-[#84d6c1] font-mono-num mt-0.5" data-testid="kpi-revenue">
                    ₹{dash.todayRevenue.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Today&apos;s Expenses</div>
                  <div className="text-xl font-bold text-[#f29e74] font-mono-num mt-0.5" data-testid="kpi-expenses">
                    ₹{dash.todayExpenses.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Today&apos;s Net Profit</div>
                  <div
                    className={`text-xl font-bold font-mono-num mt-0.5 ${
                      dash.netProfit >= 0 ? 'text-[#84d6c1]' : 'text-[#f2785c]'
                    }`}
                    data-testid="kpi-net-profit"
                  >
                    {dash.netProfit >= 0 ? '+' : ''}₹{dash.netProfit.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Order Count · Avg Order Value</div>
                  <div className="text-lg font-bold text-[#f8ecd9] font-mono-num mt-0.5" data-testid="kpi-orders">
                    {dash.orderCount} orders · ₹{dash.averageOrderValue} avg
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Ingredient Expenditure</div>
                  <div className="text-lg font-bold text-[#f2b880] font-mono-num mt-0.5">
                    ₹{dash.ingredientExpenditure.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Employee Expenditure</div>
                  <div className="text-lg font-bold text-[#e8b4d8] font-mono-num mt-0.5">
                    ₹{dash.employeeExpenditure.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Active Loan Liability</div>
                  <div className="text-lg font-bold text-[#f28a74] font-mono-num mt-0.5">
                    ₹{dash.totalDebt.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Operating Expense Breakdown (Utilities, Gas, Rent, Equipment) */}
              <div className="p-4 rounded-lg border border-white/10 space-y-3" style={{ backgroundColor: '#211710' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#f5cb78]">
                      Live Operating Overheads (Electricity, LPG Gas, Rent & Equipment)
                    </h3>
                    <p className="text-[11px] text-[#a79075]">
                      Gas accrues when stove flame is lit; Electricity runs with shop lights & dairy fridge.
                    </p>
                  </div>
                  {(dash.pendingGasAccrual > 0 || dash.pendingElectricityAccrual > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = gameManager.economy.settlePendingUtilities(clock.day, clock.formattedTime);
                        onActionFeedback('coin');
                        flash(
                          `Settled live utility meters: Electricity ₹${res.electricityPaid}, LPG Gas ₹${res.gasPaid}.`,
                          'ok',
                        );
                        onRefresh();
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#281d15] hover:bg-[#38271c] border border-[#d4963a]/40 text-xs font-semibold text-[#f5d28c] cursor-pointer whitespace-nowrap"
                    >
                      Pay Meters Now (₹{dash.pendingGasAccrual + dash.pendingElectricityAccrual})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div className="p-2.5 rounded bg-[#18110c] border border-white/5">
                    <div className="text-[10px] text-[#a79075]">Electricity</div>
                    <div className="font-mono-num font-semibold text-[#f8ecd9] mt-0.5">
                      ₹{dash.electricityExpenditure}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#18110c] border border-white/5">
                    <div className="text-[10px] text-[#a79075]">LPG Gas</div>
                    <div className="font-mono-num font-semibold text-[#ffb980] mt-0.5">
                      ₹{dash.gasExpenditure}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#18110c] border border-white/5">
                    <div className="text-[10px] text-[#a79075]">Daily Rent</div>
                    <div className="font-mono-num font-semibold text-[#f29e74] mt-0.5">
                      ₹{dash.rentExpenditure > 0 ? dash.rentExpenditure : gameManager.economy.getDailyRent()}
                      <span className="text-[10px] text-[#9b866d] ml-1">
                        {dash.rentExpenditure > 0 ? 'paid' : 'due'}
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#18110c] border border-white/5">
                    <div className="text-[10px] text-[#a79075]">Equipment / Unlocks</div>
                    <div className="font-mono-num font-semibold text-[#f8ecd9] mt-0.5">
                      ₹{dash.equipmentExpenditure}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[#18110c] border border-white/5">
                    <div className="text-[10px] text-[#a79075]">Loan Repayments</div>
                    <div className="font-mono-num font-semibold text-[#f29e74] mt-0.5">
                      ₹{dash.loanExpenditure}
                    </div>
                  </div>
                </div>
              </div>

              {/* Business Progression Requirements */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Business Progression & Expansion Requirements
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {dash.milestones.map((m) => {
                    const pct = Math.min(100, Math.round((m.currentValue / Math.max(1, m.targetValue)) * 100));
                    return (
                      <div
                        key={m.id}
                        className={`p-3 rounded-lg border ${
                          m.completed ? 'border-[#5ba395]/55 bg-[#162925]' : 'border-white/10 bg-[#211710]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#f8ecd9]">{m.title}</span>
                          <span className={`font-mono-num text-[11px] font-semibold ${m.completed ? 'text-[#84d6c1]' : 'text-[#f5cb78]'}`}>
                            {m.completed
                              ? 'Completed'
                              : `${m.unitPrefix ?? ''}${m.currentValue.toLocaleString('en-IN')} / ${m.unitPrefix ?? ''}${m.targetValue.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#b49c7f] mt-0.5">{m.requirementLabel}</div>
                        <div className="w-full h-1.5 rounded bg-[#120c08] mt-2 overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: m.completed ? '#5ba395' : '#d49235',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'sales' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Sales Records */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Customer Sales Records ({dash.salesRecords.length})
                </h3>
                {dash.salesRecords.length === 0 ? (
                  <p className="text-xs text-[#a79075] p-4 rounded-lg border border-white/10 bg-[#211710]">
                    Serve guests at the counter (or hire a Tea Master + Server) to record live sales and average order value.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg overflow-hidden max-h-96 overflow-y-auto chai-scroll">
                    {dash.salesRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs bg-[#211710]"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="font-semibold text-[#f8ecd9] truncate">
                            {rec.recipeName} <span className="text-[#84d6c1]">({rec.grade})</span> · {rec.customerName}
                          </div>
                          <div className="text-[11px] text-[#a79075]">
                            Day {rec.day} · {rec.timestamp} · Handled by {rec.handledBy}
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="font-semibold text-[#84d6c1]">+₹{rec.totalAmount}</div>
                          {rec.tipAmount > 0 && (
                            <div className="text-[10px] text-[#f5cb78]">incl. ₹{rec.tipAmount} tip</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Categorized Khata Ledger */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Authoritative Khata Ledger ({transactions.length} entries)
                </h3>
                {transactions.length === 0 ? (
                  <p className="text-xs text-[#a79075] p-4 rounded-lg border border-white/10 bg-[#211710]">
                    No financial transactions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg overflow-hidden max-h-96 overflow-y-auto chai-scroll">
                    {transactions.slice(0, 30).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs bg-[#211710]"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="text-[#f5eadc] truncate">{tx.label}</div>
                          <div className="text-[11px] text-[#a79075]">
                            Day {tx.day} · {tx.timestamp} · {tx.category ?? 'Other'}
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className={`font-semibold ${tx.amount >= 0 ? 'text-[#7fd4bc]' : 'text-[#f29e74]'}`}>
                            {tx.amount >= 0 ? '+' : ''}₹{tx.amount}
                          </div>
                          <div className="text-[10px] text-[#9c876e]">Bal ₹{tx.balanceAfter}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'pricing' && (
            <div className="space-y-3">
              <p className="text-xs text-[#cbb394]">
                Adjust selling prices across all 13 menu recipes (60%–160% of base). Changes immediately affect real customer order payments, margins, and average order value.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="pricing-management-list">
                {gameManager.recipes.map((recipe) => {
                  const currentPrice = gameManager.economy.getRecipePrice(recipe.id, recipe.basePrice);
                  const unitCost = computeIngredientCost(recipe.id);
                  const margin = currentPrice - unitCost;
                  const demandPct = Math.round(
                    gameManager.economy.getPriceDemandMultiplier(recipe.id, recipe.basePrice) * 100,
                  );

                  return (
                    <div
                      key={recipe.id}
                      className="p-3.5 rounded-lg border border-white/10 flex items-center justify-between gap-3 bg-[#211710]"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f8ecd9] truncate">
                          {recipe.displayName}
                        </div>
                        <div className="text-[11px] text-[#b49c7f] font-mono-num mt-0.5">
                          Base ₹{recipe.basePrice} · Cost ~₹{unitCost} · Margin{' '}
                          <span className={margin >= 0 ? 'text-[#84d6c1]' : 'text-[#f2785c]'}>
                            {margin >= 0 ? '+' : ''}₹{margin}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#9ec4ba] mt-0.5">
                          Demand Index: {demandPct}%
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease price of ${recipe.displayName}`}
                          onClick={() => {
                            gameManager.economy.setRecipePrice(recipe.id, currentPrice - 2, recipe.basePrice);
                            onActionFeedback('tap');
                            onRefresh();
                          }}
                          className="w-7 h-7 rounded bg-[#2c2017] hover:bg-[#3c2b1f] border border-white/15 text-[#f5e6cf] font-mono-num font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span
                          className="min-w-[54px] text-center font-mono-num text-sm font-bold text-[#f5cb78]"
                          data-testid={`price-val-${recipe.id}`}
                        >
                          ₹{currentPrice}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase price of ${recipe.displayName}`}
                          onClick={() => {
                            gameManager.economy.setRecipePrice(recipe.id, currentPrice + 2, recipe.basePrice);
                            onActionFeedback('tap');
                            onRefresh();
                          }}
                          className="w-7 h-7 rounded bg-[#2c2017] hover:bg-[#3c2b1f] border border-white/15 text-[#f5e6cf] font-mono-num font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'banking' && (
            <div className="space-y-5">
              {/* Business Bank Account Transfers */}
              <div className="p-4 rounded-lg border border-[#5ba395]/35 bg-[#172421] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#e6f5f1]">
                      Kovai Commercial Business Bank Account
                    </h3>
                    <p className="text-xs text-[#9ec4ba]">
                      Atomic transfers between Counter Cash Box and Business Account — protects capital & auto-covers rent/payroll if counter runs low.
                    </p>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-[11px] text-[#9ec4ba]">Bank Balance</div>
                    <div className="text-lg font-bold text-[#95e0ce]">
                      ₹{dash.bankBalance.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[250, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTransferAmount(amt)}
                      className={`px-2.5 py-1 rounded text-xs font-mono-num font-semibold cursor-pointer ${
                        transferAmount === amt
                          ? 'bg-[#d49235] text-[#170f09]'
                          : 'bg-[#223631] text-[#d8efe9] border border-white/10'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}

                  <button
                    type="button"
                    data-testid="bank-deposit-btn"
                    onClick={() => {
                      const res = gameManager.economy.depositToBank(transferAmount, clock.day, clock.formattedTime);
                      if (res.ok) onActionFeedback('coin');
                      flash(res.message, res.ok ? 'ok' : 'warn');
                      onRefresh();
                    }}
                    className="px-3.5 py-1.5 rounded-md bg-[#225248] hover:bg-[#2c665a] text-[#e6faf4] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Deposit ₹{transferAmount} to Bank
                  </button>

                  <button
                    type="button"
                    data-testid="bank-withdraw-btn"
                    onClick={() => {
                      const res = gameManager.economy.withdrawFromBank(transferAmount, clock.day, clock.formattedTime);
                      if (res.ok) onActionFeedback('coin');
                      flash(res.message, res.ok ? 'ok' : 'warn');
                      onRefresh();
                    }}
                    className="px-3.5 py-1.5 rounded-md bg-[#2b2017] hover:bg-[#3a2a1e] border border-[#d4963a]/40 text-[#f5d28c] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Withdraw ₹{transferAmount} to Cash
                  </button>
                </div>
              </div>

              {/* Active Loans & Loan Catalog */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Business Loans & Daily Repayments (Max 2 Active)
                </h3>

                {dash.activeLoans.length > 0 && (
                  <div className="space-y-2">
                    {dash.activeLoans.map((loan) => (
                      <div
                        key={loan.loanId}
                        className="p-3.5 rounded-lg border border-[#e08b55]/40 bg-[#291912] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f8ecd9]">{loan.name}</div>
                          <div className="text-xs text-[#cbb394] font-mono-num">
                            Remaining: ₹{loan.remainingBalance.toLocaleString('en-IN')} / ₹
                            {loan.totalPayable.toLocaleString('en-IN')} · Daily EMI: ₹{loan.dailyInstallment}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = gameManager.economy.repayLoan(loan.loanId, clock.day, clock.formattedTime);
                              if (res.ok) onActionFeedback('coin');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-3 py-1.5 rounded bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Pay EMI (₹{Math.min(loan.remainingBalance, loan.dailyInstallment)})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = gameManager.economy.repayLoan(
                                loan.loanId,
                                clock.day,
                                clock.formattedTime,
                                loan.remainingBalance,
                              );
                              if (res.ok) onActionFeedback('bell');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-3 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] text-[#e1f5f0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Pay Off Full
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {loanOffers.map((offer) => {
                    const alreadyActive = dash.activeLoans.some((l) => l.offerId === offer.id);
                    return (
                      <div
                        key={offer.id}
                        className="p-3.5 rounded-lg border border-white/10 bg-[#211710] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f8ecd9]">{offer.name}</div>
                          <div className="text-[11px] text-[#9ec4ba] mt-0.5">{offer.lender}</div>
                          <div className="text-xs font-mono-num text-[#f5cb78] mt-1.5">
                            Principal ₹{offer.principal.toLocaleString('en-IN')} · {offer.interestRatePct}% flat · EMI ₹
                            {offer.dailyInstallment}/day
                          </div>
                          <p className="text-[11px] text-[#bda689] mt-1 leading-relaxed">
                            {offer.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyActive || dash.activeLoans.length >= 2}
                          data-testid={`take-loan-${offer.id}`}
                          onClick={() => {
                            const res = gameManager.economy.takeLoan(offer.id, clock.day, clock.formattedTime, true);
                            if (res.ok) onActionFeedback('coin');
                            flash(res.message, res.ok ? 'ok' : 'warn');
                            onRefresh();
                          }}
                          className="w-full py-2 rounded-md bg-[#d49235] hover:bg-[#e3a347] disabled:opacity-40 disabled:cursor-not-allowed text-[#170f09] text-xs font-semibold cursor-pointer"
                        >
                          {alreadyActive ? 'Active Loan' : `Borrow ₹${offer.principal.toLocaleString('en-IN')}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Daily Financial Reports Archive */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Daily Financial Reports Archive ({dash.dailyReports.length})
                </h3>
                {dash.dailyReports.length === 0 ? (
                  <p className="text-xs text-[#a79075] p-3.5 rounded-lg border border-white/10 bg-[#211710]">
                    Complete Day {dash.day} (via Shop Clock or Pause → End Day) to archive your first signed Daily Financial Report.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead style={{ backgroundColor: '#261a12' }}>
                        <tr className="border-b border-white/10 text-[#f5cb78]">
                          <th className="px-3 py-2">Day</th>
                          <th className="px-3 py-2">Orders (Avg)</th>
                          <th className="px-3 py-2">Revenue</th>
                          <th className="px-3 py-2">Expenses</th>
                          <th className="px-3 py-2">Net Profit</th>
                          <th className="px-3 py-2">Closing Cash / Bank</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 bg-[#1c140f] font-mono-num">
                        {dash.dailyReports.map((r) => (
                          <tr key={r.day}>
                            <td className="px-3 py-2 text-[#f8ecd9]">Day {r.day}</td>
                            <td className="px-3 py-2 text-[#d6be9e]">
                              {r.orderCount} (₹{r.averageOrderValue})
                            </td>
                            <td className="px-3 py-2 text-[#84d6c1]">₹{r.revenue}</td>
                            <td className="px-3 py-2 text-[#f29e74]">₹{r.expenses}</td>
                            <td className={`px-3 py-2 font-semibold ${r.netProfit >= 0 ? 'text-[#84d6c1]' : 'text-[#f2785c]'}`}>
                              {r.netProfit >= 0 ? '+' : ''}₹{r.netProfit}
                            </td>
                            <td className="px-3 py-2 text-[#f5cb78]">
                              ₹{r.closingCash} / ₹{r.closingBank}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
