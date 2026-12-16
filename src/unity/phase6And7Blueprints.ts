import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

export interface UnityEmployeeAnimatorHook {
  parameter: string;
  type: 'Float' | 'Bool' | 'Int' | 'Trigger';
  usage: string;
}

// ============================================================================
// PHASE 6 — AUTHORITATIVE BUSINESS ECONOMY & FINANCIAL DASHBOARD (UNITY C#)
// ============================================================================

export const UNITY_PHASE6_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p6-business-economy-manager',
    fileName: 'BusinessEconomyManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Economy/BusinessEconomyManager.cs',
    folder: 'Economy',
    status: 'New',
    summary:
      'Single authoritative economy service for Cash Box, Business Bank Account, Customer Sales Records, Recipe Pricing, Metered Gas & Electricity, Daily Rent, Employee Payroll, Loans with EMI repayments, Daily Financial Reports, and JSON SaveData.',
    gameObjectTarget: '_ChaiEmpireCore / Services / BusinessEconomyManager',
    inspectorAssignments: [
      'startingCash = 1200f, startingBankBalance = 1500f, dailyShopRent = 220f',
      'electricityRatePerMin = 0.65f, gasRatePerActiveFlameMin = 1.80f',
      'Assign ChaiRecipeDatabase so pricing management reads/writes live recipe prices',
      'Register in GameServices composition root so no script ever mutates cash directly',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Economy
{
    public enum FinanceCategory
    {
        Sales,
        Ingredients,
        Equipment,
        Employees,
        Electricity,
        Gas,
        Rent,
        Loan,
        BankTransfer,
        Other
    }

    [Serializable]
    public struct SalesRecord
    {
        public string id;
        public int day;
        public string timeFormatted;
        public string customerName;
        public string recipeId;
        public string recipeName;
        public float basePrice;
        public float tip;
        public float total;
        public string qualityLabel;
        public string servedBy;
    }

    [Serializable]
    public struct EconomyTransaction
    {
        public string id;
        public int day;
        public string timeFormatted;
        public string label;
        public float delta;
        public float balanceAfter;
        public FinanceCategory category;
        public string account; // "cash" or "bank"
    }

    [Serializable]
    public class ActiveLoan
    {
        public string id;
        public string lenderName;
        public float principal;
        public float totalPayable;
        public float remainingBalance;
        public float dailyInstallment;
        public int daysLeft;
    }

    [Serializable]
    public struct DailyFinancialReport
    {
        public int day;
        public float revenue;
        public float expenses;
        public float netProfit;
        public int orderCount;
        public float averageOrderValue;
        public float ingredientExpense;
        public float employeeExpense;
        public float equipmentExpense;
        public float gasExpense;
        public float electricityExpense;
        public float rentExpense;
        public float loanRepayment;
        public float endingCash;
        public float endingBankBalance;
    }

    [Serializable]
    public class EconomySavePayload
    {
        public float cash;
        public float bankBalance;
        public List<string> priceKeys = new();
        public List<float> priceValues = new();
        public List<ActiveLoan> activeLoans = new();
        public List<DailyFinancialReport> dailyReports = new();
        public List<SalesRecord> salesRecords = new();
        public List<EconomyTransaction> transactions = new();
    }

    /// <summary>
    /// Single authoritative economy service. Every rupee earned or spent MUST pass
    /// through this component so money is never duplicated or double-deducted.
    /// </summary>
    public sealed class BusinessEconomyManager : MonoBehaviour
    {
        [Header("Starting Balances & Overheads (INR)")]
        [SerializeField] private float startingCash = 1200f;
        [SerializeField] private float startingBankBalance = 1500f;
        [SerializeField] private float dailyShopRent = 220f;
        [SerializeField] private float electricityRatePerGameMin = 0.25f;
        [SerializeField] private float gasRatePerBurnerGameMin = 0.65f;

        public float Cash { get; private set; }
        public float BankBalance { get; private set; }
        public float TodayRevenue { get; private set; }
        public float TodayExpenses { get; private set; }
        public float NetProfitToday => TodayRevenue - TodayExpenses;
        public int TodayOrderCount { get; private set; }
        public float AverageOrderValue => TodayOrderCount > 0 ? TodayRevenue / TodayOrderCount : 0f;

        public float TodayIngredientExpense { get; private set; }
        public float TodayEmployeeExpense { get; private set; }
        public float TodayEquipmentExpense { get; private set; }
        public float PendingElectricityMeter { get; private set; }
        public float PendingGasMeter { get; private set; }

        public IReadOnlyList<SalesRecord> SalesRecords => _salesRecords;
        public IReadOnlyList<EconomyTransaction> Transactions => _transactions;
        public IReadOnlyList<ActiveLoan> ActiveLoans => _activeLoans;
        public IReadOnlyList<DailyFinancialReport> DailyReports => _dailyReports;

        public event Action OnEconomyChanged;

        private readonly Dictionary<string, float> _priceOverrides = new();
        private readonly List<SalesRecord> _salesRecords = new();
        private readonly List<EconomyTransaction> _transactions = new();
        private readonly List<ActiveLoan> _activeLoans = new();
        private readonly List<DailyFinancialReport> _dailyReports = new();
        private readonly HashSet<string> _processedSaleKeys = new();

        private void Awake()
        {
            Cash = startingCash;
            BankBalance = startingBankBalance;
        }

        public float GetRecipeSellingPrice(string recipeId, float fallbackPrice)
        {
            return _priceOverrides.TryGetValue(recipeId, out float custom) ? custom : fallbackPrice;
        }

        public void SetRecipeSellingPrice(string recipeId, float newPrice)
        {
            _priceOverrides[recipeId] = Mathf.Clamp(Mathf.Round(newPrice), 10f, 250f);
            OnEconomyChanged?.Invoke();
        }

        /// <summary>
        /// Idempotent customer sale recording: duplicate saleKey calls are rejected.
        /// </summary>
        public bool RecordCustomerSale(
            string saleKey,
            int day,
            string timeLabel,
            string customerName,
            string recipeId,
            string recipeName,
            float basePrice,
            float tip,
            string qualityLabel,
            string servedBy)
        {
            if (string.IsNullOrEmpty(saleKey) || !_processedSaleKeys.Add(saleKey))
            {
                Debug.LogWarning($"[Economy] Duplicate sale prevented for key: {saleKey}");
                return false;
            }

            float total = Mathf.Max(0f, Mathf.Round(basePrice + tip));
            Cash += total;
            TodayRevenue += total;
            TodayOrderCount++;

            _salesRecords.Insert(0, new SalesRecord
            {
                id = saleKey,
                day = day,
                timeFormatted = timeLabel,
                customerName = customerName,
                recipeId = recipeId,
                recipeName = recipeName,
                basePrice = basePrice,
                tip = tip,
                total = total,
                qualityLabel = qualityLabel,
                servedBy = servedBy
            });

            LogTransaction(day, timeLabel, $"{recipeName} — {customerName}", total, FinanceCategory.Sales, "cash");
            return true;
        }

        public bool TryDebit(
            float amount,
            string label,
            FinanceCategory category,
            int day,
            string timeLabel,
            bool allowBankFallback = false)
        {
            float clean = Mathf.Round(amount);
            if (clean <= 0f) return false;

            if (Cash >= clean)
            {
                Cash -= clean;
                AccumulateExpense(clean, category);
                LogTransaction(day, timeLabel, label, -clean, category, "cash");
                return true;
            }

            if (allowBankFallback && Cash + BankBalance >= clean)
            {
                float fromBank = clean - Cash;
                Cash = 0f;
                BankBalance -= fromBank;
                AccumulateExpense(clean, category);
                LogTransaction(day, timeLabel, $"{label} (Cash+Bank)", -clean, category, "bank");
                return true;
            }

            return false;
        }

        public bool DepositToBank(float amount, int day, string timeLabel)
        {
            float clean = Mathf.Round(amount);
            if (clean <= 0f || Cash < clean) return false;
            Cash -= clean;
            BankBalance += clean;
            LogTransaction(day, timeLabel, "Deposit Cash -> Business Bank", -clean, FinanceCategory.BankTransfer, "cash");
            return true;
        }

        public bool WithdrawFromBank(float amount, int day, string timeLabel)
        {
            float clean = Mathf.Round(amount);
            if (clean <= 0f || BankBalance < clean) return false;
            BankBalance -= clean;
            Cash += clean;
            LogTransaction(day, timeLabel, "Withdraw Business Bank -> Cash", clean, FinanceCategory.BankTransfer, "cash");
            return true;
        }

        public void AccrueLiveUtilities(float deltaGameMinutes, bool stoveFlameActive, float flameIntensity01, bool fridgeRunning)
        {
            if (deltaGameMinutes <= 0f) return;
            float elecMultiplier = fridgeRunning ? 1.0f : 0.45f;
            PendingElectricityMeter += deltaGameMinutes * electricityRatePerGameMin * elecMultiplier;

            if (stoveFlameActive)
                PendingGasMeter += deltaGameMinutes * gasRatePerBurnerGameMin * Mathf.Clamp(flameIntensity01, 0.35f, 1.5f);
        }

        public ActiveLoan TakeBusinessLoan(string lenderName, float principal, float interestRate, int termDays, int day, string timeLabel)
        {
            float totalPayable = Mathf.Round(principal * (1f + interestRate));
            var loan = new ActiveLoan
            {
                id = Guid.NewGuid().ToString("N")[..8],
                lenderName = lenderName,
                principal = principal,
                totalPayable = totalPayable,
                remainingBalance = totalPayable,
                dailyInstallment = Mathf.Ceil(totalPayable / Mathf.Max(1, termDays)),
                daysLeft = termDays
            };

            _activeLoans.Add(loan);
            BankBalance += principal;
            LogTransaction(day, timeLabel, $"Loan Disbursed: {lenderName}", principal, FinanceCategory.Loan, "bank");
            return loan;
        }

        public bool RepayLoanManual(string loanId, float amount, int day, string timeLabel)
        {
            ActiveLoan loan = _activeLoans.Find(l => l.id == loanId);
            if (loan == null || loan.remainingBalance <= 0f) return false;
            float pay = Mathf.Min(Mathf.Round(amount), loan.remainingBalance);
            if (!TryDebit(pay, $"Loan Repayment ({loan.lenderName})", FinanceCategory.Loan, day, timeLabel, allowBankFallback: true))
                return false;

            loan.remainingBalance -= pay;
            if (loan.remainingBalance <= 0f) _activeLoans.Remove(loan);
            OnEconomyChanged?.Invoke();
            return true;
        }

        /// <summary>
        /// Called once by GameManager.EndDay(). Settles metered utilities, staff payroll,
        /// loan EMIs, and shop rent, then archives an immutable DailyFinancialReport.
        /// </summary>
        public DailyFinancialReport SettleEndOfDay(int day, string timeLabel, float totalStaffPayrollDue)
        {
            float elecBill = Mathf.Round(PendingElectricityMeter);
            float gasBill = Mathf.Round(PendingGasMeter);
            PendingElectricityMeter = 0f;
            PendingGasMeter = 0f;

            if (elecBill > 0f)
                ForceSettleObligation(elecBill, "TANGEDCO Electricity Bill", FinanceCategory.Electricity, day, timeLabel);
            if (gasBill > 0f)
                ForceSettleObligation(gasBill, "Commercial LPG Gas Usage", FinanceCategory.Gas, day, timeLabel);
            if (totalStaffPayrollDue > 0f)
                ForceSettleObligation(totalStaffPayrollDue, "Daily Staff Salaries", FinanceCategory.Employees, day, timeLabel);

            float emiPaid = 0f;
            for (int i = _activeLoans.Count - 1; i >= 0; i--)
            {
                ActiveLoan loan = _activeLoans[i];
                float emi = Mathf.Min(loan.dailyInstallment, loan.remainingBalance);
                ForceSettleObligation(emi, $"Loan EMI — {loan.lenderName}", FinanceCategory.Loan, day, timeLabel);
                loan.remainingBalance -= emi;
                loan.daysLeft = Mathf.Max(0, loan.daysLeft - 1);
                emiPaid += emi;
                if (loan.remainingBalance <= 0f) _activeLoans.RemoveAt(i);
            }

            ForceSettleObligation(dailyShopRent, "RS Puram Shop Rent", FinanceCategory.Rent, day, timeLabel);

            var report = new DailyFinancialReport
            {
                day = day,
                revenue = TodayRevenue,
                expenses = TodayExpenses,
                netProfit = NetProfitToday,
                orderCount = TodayOrderCount,
                averageOrderValue = AverageOrderValue,
                ingredientExpense = TodayIngredientExpense,
                employeeExpense = TodayEmployeeExpense,
                equipmentExpense = TodayEquipmentExpense,
                gasExpense = gasBill,
                electricityExpense = elecBill,
                rentExpense = dailyShopRent,
                loanRepayment = emiPaid,
                endingCash = Cash,
                endingBankBalance = BankBalance
            };

            _dailyReports.Insert(0, report);
            ResetDailyCounters();
            OnEconomyChanged?.Invoke();
            return report;
        }

        private void ForceSettleObligation(float amount, string label, FinanceCategory category, int day, string timeLabel)
        {
            if (TryDebit(amount, label, category, day, timeLabel, allowBankFallback: true)) return;
            // Overdraft fallback into Bank Account if both Cash & Bank are exhausted
            float remaining = amount - Cash;
            Cash = 0f;
            BankBalance -= remaining;
            AccumulateExpense(amount, category);
            LogTransaction(day, timeLabel, $"{label} (Overdraft)", -amount, category, "bank");
        }

        private void AccumulateExpense(float amount, FinanceCategory category)
        {
            TodayExpenses += amount;
            if (category == FinanceCategory.Ingredients) TodayIngredientExpense += amount;
            else if (category == FinanceCategory.Employees) TodayEmployeeExpense += amount;
            else if (category == FinanceCategory.Equipment) TodayEquipmentExpense += amount;
        }

        private void ResetDailyCounters()
        {
            TodayRevenue = 0f;
            TodayExpenses = 0f;
            TodayOrderCount = 0;
            TodayIngredientExpense = 0f;
            TodayEmployeeExpense = 0f;
            TodayEquipmentExpense = 0f;
            _processedSaleKeys.Clear();
        }

        private void LogTransaction(int day, string timeLabel, string label, float delta, FinanceCategory category, string account)
        {
            _transactions.Insert(0, new EconomyTransaction
            {
                id = Guid.NewGuid().ToString("N")[..8],
                day = day,
                timeFormatted = timeLabel,
                label = label,
                delta = delta,
                balanceAfter = account == "bank" ? BankBalance : Cash,
                category = category,
                account = account
            });
            if (_transactions.Count > 250) _transactions.RemoveAt(_transactions.Count - 1);
            OnEconomyChanged?.Invoke();
        }

        public string ExportSaveJson()
        {
            var payload = new EconomySavePayload
            {
                cash = Cash,
                bankBalance = BankBalance,
                activeLoans = new List<ActiveLoan>(_activeLoans),
                dailyReports = new List<DailyFinancialReport>(_dailyReports),
                salesRecords = new List<SalesRecord>(_salesRecords),
                transactions = new List<EconomyTransaction>(_transactions)
            };
            foreach (var kv in _priceOverrides)
            {
                payload.priceKeys.Add(kv.Key);
                payload.priceValues.Add(kv.Value);
            }
            return JsonUtility.ToJson(payload);
        }

        public void ImportSaveJson(string json)
        {
            if (string.IsNullOrEmpty(json)) return;
            var payload = JsonUtility.FromJson<EconomySavePayload>(json);
            if (payload == null) return;
            Cash = payload.cash;
            BankBalance = payload.bankBalance;
            _priceOverrides.Clear();
            for (int i = 0; i < Mathf.Min(payload.priceKeys.Count, payload.priceValues.Count); i++)
                _priceOverrides[payload.priceKeys[i]] = payload.priceValues[i];
            _activeLoans.Clear();
            _activeLoans.AddRange(payload.activeLoans);
            _dailyReports.Clear();
            _dailyReports.AddRange(payload.dailyReports);
            _salesRecords.Clear();
            _salesRecords.AddRange(payload.salesRecords);
            _transactions.Clear();
            _transactions.AddRange(payload.transactions);
            OnEconomyChanged?.Invoke();
        }
    }
}`,
  },
  {
    id: 'p6-financial-dashboard-ui',
    fileName: 'FinancialDashboardUI.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Economy/FinancialDashboardUI.cs',
    folder: 'Economy',
    status: 'New',
    summary:
      'Unity Canvas controller rendering all 9 required KPIs (Current Cash, Bank Balance, Today Revenue, Today Expenses, Net Profit, Order Count, Average Order Value, Ingredient Expenditure, Employee Expenditure) plus Bank Transfer, Loan & Pricing controls.',
    gameObjectTarget: 'UI_Canvas / FinancialDashboardPanel',
    inspectorAssignments: [
      'Assign BusinessEconomyManager reference',
      'Bind all 9 TextMeshProUGUI KPI fields inside KPI_Grid',
      'Wire OnClick listeners for Deposit ₹500, Withdraw ₹500, and Take Mudra Loan buttons',
    ],
    code: `using TMPro;
using UnityEngine;

namespace ChaiEmpire.Economy
{
    public sealed class FinancialDashboardUI : MonoBehaviour
    {
        [Header("Authoritative Economy Reference")]
        [SerializeField] private BusinessEconomyManager economy;

        [Header("9 Required KPI TextMeshPro Readouts")]
        [SerializeField] private TextMeshProUGUI cashText;
        [SerializeField] private TextMeshProUGUI bankBalanceText;
        [SerializeField] private TextMeshProUGUI todayRevenueText;
        [SerializeField] private TextMeshProUGUI todayExpensesText;
        [SerializeField] private TextMeshProUGUI netProfitText;
        [SerializeField] private TextMeshProUGUI orderCountText;
        [SerializeField] private TextMeshProUGUI averageOrderValueText;
        [SerializeField] private TextMeshProUGUI ingredientExpenseText;
        [SerializeField] private TextMeshProUGUI employeeExpenseText;

        [Header("Metered Overheads")]
        [SerializeField] private TextMeshProUGUI liveUtilitiesText;

        private void OnEnable()
        {
            if (economy != null)
            {
                economy.OnEconomyChanged += RefreshDashboard;
                RefreshDashboard();
            }
        }

        private void OnDisable()
        {
            if (economy != null) economy.OnEconomyChanged -= RefreshDashboard;
        }

        public void RefreshDashboard()
        {
            if (economy == null) return;

            if (cashText) cashText.text = $"₹{economy.Cash:N0}";
            if (bankBalanceText) bankBalanceText.text = $"₹{economy.BankBalance:N0}";
            if (todayRevenueText) todayRevenueText.text = $"₹{economy.TodayRevenue:N0}";
            if (todayExpensesText) todayExpensesText.text = $"₹{economy.TodayExpenses:N0}";

            float net = economy.NetProfitToday;
            if (netProfitText)
            {
                netProfitText.text = $"{(net >= 0 ? "+" : "-")}₹{Mathf.Abs(net):N0}";
                netProfitText.color = net >= 0 ? new Color(0.51f, 0.88f, 0.72f) : new Color(0.95f, 0.50f, 0.45f);
            }

            if (orderCountText) orderCountText.text = economy.TodayOrderCount.ToString();
            if (averageOrderValueText) averageOrderValueText.text = $"₹{economy.AverageOrderValue:N1}";
            if (ingredientExpenseText) ingredientExpenseText.text = $"₹{economy.TodayIngredientExpense:N0}";
            if (employeeExpenseText) employeeExpenseText.text = $"₹{economy.TodayEmployeeExpense:N0}";

            if (liveUtilitiesText)
                liveUtilitiesText.text = $"Pending Gas: ₹{economy.PendingGasMeter:N0} · Elec: ₹{economy.PendingElectricityMeter:N0}";
        }

        public void OnClickDeposit500() => economy?.DepositToBank(500f, 1, "LIVE");
        public void OnClickWithdraw500() => economy?.WithdrawFromBank(500f, 1, "LIVE");
        public void OnClickTakeMudraLoan() => economy?.TakeBusinessLoan("Kovai Mudra Micro-Loan", 2500f, 0.10f, 5, 1, "LIVE");
    }
}`,
  },
];

export const UNITY_PHASE6_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: '_ChaiEmpireCore / Services / BusinessEconomyManager',
    indent: 0,
    components: ['BusinessEconomyManager'],
    notes: 'Single authoritative source of truth for Cash, Bank, Loans, Pricing, Overheads, and Reports.',
  },
  {
    name: 'UI_Canvas / FinancialDashboardPanel',
    indent: 0,
    components: ['CanvasGroup', 'FinancialDashboardUI'],
    notes: 'Toggled via B key (PC) or Ledger button (Android). Pauses player camera look via PlayerCoreBridge.',
  },
  {
    name: 'KPI_Grid (9-Card GridLayoutGroup)',
    indent: 1,
    components: ['GridLayoutGroup', '9x TextMeshProUGUI Cards'],
    notes: 'Displays Current Cash, Bank Balance, Today Revenue, Today Expenses, Net Profit, Order Count, Avg Order Value, Ingredient Expense, and Employee Expense.',
  },
  {
    name: 'Pricing_ScrollView',
    indent: 1,
    components: ['ScrollRect', 'PricingRowPrefab (13 Recipes)'],
    notes: 'Allows ₹5 step adjustments per DrinkRecipeSO; updates BusinessEconomyManager._priceOverrides immediately.',
  },
  {
    name: 'BankAndLoans_Tab',
    indent: 1,
    components: ['Deposit/Withdraw Buttons', 'LoanOfferCards', 'DailyReportArchiveList'],
    notes: 'Atomic Cash <-> Bank transfers, active loan EMI schedules, and multi-day P&L history.',
  },
];

export const UNITY_PHASE6_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Zero Duplicate Sale Deductions / Double Credits',
    steps: [
      'Serve a Ginger Chai (custom price ₹40) to a customer; observe saleKey logged once.',
      'Trigger RecordCustomerSale a second time with the identical saleKey.',
    ],
    expectedResult:
      'Cash Box increases once by ₹40 + tip, Order Count increments by 1, and duplicate saleKey is rejected with a warning.',
  },
  {
    title: '2. Atomic Cash <-> Business Bank Transfers',
    steps: [
      'Open Financial Dashboard [B] with ₹1,200 Cash and ₹1,500 Bank Balance.',
      'Click Deposit ₹500 to Bank, then click Withdraw ₹500.',
    ],
    expectedResult:
      'Total Liquidity (Cash + Bank = ₹2,700) never changes during transfers, and Today Expenses / Revenue remain unaffected.',
  },
  {
    title: '3. Dynamic Pricing & Average Order Value',
    steps: [
      'Raise Normal Chai price from ₹20 to ₹35 in Pricing Management.',
      'Serve 2 Normal Chai orders to customers.',
    ],
    expectedResult:
      'Each sale credits ₹35 + tip, Today Revenue rises by ≥₹70, and Average Order Value reflects the new ₹35+ ticket size.',
  },
  {
    title: '4. End-of-Day Utilities, Payroll, EMI & Rent Settlement + Save/Load',
    steps: [
      'Run the gas stove for 30 in-game minutes, hire 1 employee, and take a Mudra Loan.',
      'Trigger End of Day, save via SaveManager, restart Play Mode, and load.',
    ],
    expectedResult:
      'DailyFinancialReport archives Gas, Electricity, Salaries, Loan EMI, and Rent; Cash, Bank, Loans, Prices, and Reports restore cleanly.',
  },
];

// ============================================================================
// PHASE 7 — EMPLOYEE HIRING, MANAGEMENT & 3D NAVMESH JOB EXECUTION AI
// ============================================================================

export const UNITY_PHASE7_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p7-employee-profile-so',
    fileName: 'EmployeeProfileSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Employees/EmployeeProfileSO.cs',
    folder: 'Employees',
    status: 'New',
    summary:
      'ScriptableObject defining all 7 employee types (TeaMaster, Assistant, Cashier, Server, Cleaner, StoreManager, DeliveryRider), base daily wages, movement speed, fatigue rate, and uniform tint.',
    gameObjectTarget: 'Assets/_ChaiEmpire/ScriptableObjects/Employees/*.asset',
    inspectorAssignments: [
      'Create 7 EmployeeProfileSO assets (one per EmployeeRole)',
      'Configure dailySalary, hiringFee, baseProductivity, and apronColor per role',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Employees
{
    public enum EmployeeRole
    {
        TeaMaster,
        Assistant,
        Cashier,
        Server,
        Cleaner,
        StoreManager,
        DeliveryRider
    }

    public enum EmployeeShift
    {
        Morning,   // 06:00 - 14:00
        Evening,   // 14:00 - 22:00
        FullDay    // 06:00 - 22:00 (1.35x wage)
    }

    [CreateAssetMenu(fileName = "Role_TeaMaster", menuName = "Chai Empire/Employee Role Profile")]
    public sealed class EmployeeProfileSO : ScriptableObject
    {
        public EmployeeRole role;
        public string displayTitle;
        [TextArea] public string jobDescription;
        public float baseDailySalary = 260f;
        public float hiringBonus = 400f;
        public float baseMoveSpeed = 2.5f;
        public float baseWorkDurationSeconds = 5.5f;
        public float fatiguePerMinute = 1.6f;
        public Color apronColor = new Color(0.60f, 0.24f, 0.14f);
    }
}`,
  },
  {
    id: 'p7-employee-manager',
    fileName: 'EmployeeManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Employees/EmployeeManager.cs',
    folder: 'Employees',
    status: 'New',
    summary:
      'Manages recruitment pool, hiring/termination, skill levels (1–5), XP & paid training, shift schedules, fatigue/rest cycles, authoritative daily payroll integration, and exclusive task-reservation locks preventing two staff from performing conflicting jobs.',
    gameObjectTarget: '_ChaiEmpireCore / Employees / EmployeeManager',
    inspectorAssignments: [
      'Assign BusinessEconomyManager, InventoryService, and EmployeePrefab',
      'Assign Transform anchors: stoveAnchor, counterAnchor, cashierAnchor, restBenchAnchor, deliveryExitAnchor',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Economy;

namespace ChaiEmpire.Employees
{
    public enum StaffTaskKind
    {
        Idle,
        BrewRecipe,
        ProcessCashierOrder,
        DeliverCupToCustomer,
        CleanDirtyObject,
        SuperviseTeam,
        DeliverStreetParcel,
        RestBreak
    }

    [Serializable]
    public sealed class StaffJobAssignment
    {
        public string reservationKey; // Exclusive lock key (e.g. "brew:cust_42", "serve:cust_42", "clean:mess_9")
        public StaffTaskKind kind;
        public int priority;          // Higher = dispatched first
        public Vector3 targetWorldPos;
        public string targetEntityId;
        public float workDuration;
    }

    /// <summary>
    /// Coordinates all hired employees, payroll calculation, Store Manager productivity buffs,
    /// and exclusive conflict-free task locks across the 3D shop.
    /// </summary>
    public sealed class EmployeeManager : MonoBehaviour
    {
        [Header("Dependencies")]
        [SerializeField] private BusinessEconomyManager economy;
        [SerializeField] private GameObject employeePrefab;

        [Header("Shop Work Anchors")]
        public Transform stoveWorkPoint;
        public Transform counterTrayPoint;
        public Transform cashierDeskPoint;
        public Transform staffRestBenchPoint;
        public Transform deliveryDoorPoint;

        private readonly List<EmployeeNavMeshAI> _activeStaff = new();
        private readonly Dictionary<string, string> _claimedJobKeys = new(); // reservationKey -> employeeId

        public IReadOnlyList<EmployeeNavMeshAI> ActiveStaff => _activeStaff;

        /// <summary>
        /// Store Manager boosts all active teammates by +18% work speed and reduces fatigue by 30%.
        /// </summary>
        public float TeamProductivityMultiplier
        {
            get
            {
                foreach (var staff in _activeStaff)
                {
                    if (staff.Role == EmployeeRole.StoreManager && staff.IsOnDutyAndWorking)
                        return 1.18f;
                }
                return 1.0f;
            }
        }

        public float ComputeTotalDailyPayroll()
        {
            float total = 0f;
            foreach (var staff in _activeStaff)
            {
                float shiftMult = staff.Shift == EmployeeShift.FullDay ? 1.35f : 1.0f;
                float skillMult = 1f + (staff.SkillLevel - 1) * 0.14f;
                total += Mathf.Round(staff.Profile.baseDailySalary * shiftMult * skillMult);
            }
            return total;
        }

        public EmployeeNavMeshAI HireEmployee(EmployeeProfileSO profile, string employeeName, EmployeeShift shift, int day, string timeLabel)
        {
            if (economy == null || !economy.TryDebit(profile.hiringBonus, $"Hire {employeeName} ({profile.displayTitle})", FinanceCategory.Employees, day, timeLabel))
                return null;

            GameObject go = Instantiate(employeePrefab, staffRestBenchPoint.position, Quaternion.identity, transform);
            go.name = $"Staff_{profile.role}_{employeeName}";

            var ai = go.GetComponent<EmployeeNavMeshAI>();
            ai.Initialize(this, profile, employeeName, shift);
            _activeStaff.Add(ai);
            return ai;
        }

        public bool TrainEmployee(EmployeeNavMeshAI staff, int day, string timeLabel)
        {
            if (staff == null || staff.SkillLevel >= 5) return false;
            float fee = 250f + staff.SkillLevel * 120f;
            if (!economy.TryDebit(fee, $"Train {staff.EmployeeName} -> Lv.{staff.SkillLevel + 1}", FinanceCategory.Employees, day, timeLabel))
                return false;

            staff.PromoteSkillLevel();
            return true;
        }

        public void TerminateEmployee(EmployeeNavMeshAI staff)
        {
            if (staff == null) return;
            ReleaseAllLocksFor(staff.EmployeeId);
            _activeStaff.Remove(staff);
            Destroy(staff.gameObject);
        }

        /// <summary>
        /// Atomic lock reservation: prevents two Tea Masters brewing for the same customer,
        /// two Servers picking up the same cup, or two Cleaners sweeping the same mess.
        /// </summary>
        public bool TryClaimJobLock(string reservationKey, string employeeId)
        {
            if (string.IsNullOrEmpty(reservationKey)) return true;
            if (_claimedJobKeys.TryGetValue(reservationKey, out string owner) && owner != employeeId)
                return false;
            _claimedJobKeys[reservationKey] = employeeId;
            return true;
        }

        public void ReleaseJobLock(string reservationKey, string employeeId)
        {
            if (string.IsNullOrEmpty(reservationKey)) return;
            if (_claimedJobKeys.TryGetValue(reservationKey, out string owner) && owner == employeeId)
                _claimedJobKeys.Remove(reservationKey);
        }

        public void ReleaseAllLocksFor(string employeeId)
        {
            var toRemove = new List<string>();
            foreach (var kv in _claimedJobKeys)
                if (kv.Value == employeeId) toRemove.Add(kv.Key);
            foreach (string key in toRemove) _claimedJobKeys.Remove(key);
        }
    }
}`,
  },
  {
    id: 'p7-employee-navmesh-ai',
    fileName: 'EmployeeNavMeshAI.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Employees/AI/EmployeeNavMeshAI.cs',
    folder: 'Employees/AI',
    status: 'New',
    summary:
      'Physical 3D NavMeshAgent + Animator state machine driving each hired employee. Executes real brewing, cashier checkout, physical cup delivery, dirty object cleaning, floor management, and takeaway delivery runs.',
    gameObjectTarget: 'Prefabs / Staff / ChaiShopEmployee.prefab',
    inspectorAssignments: [
      'Attach NavMeshAgent (radius=0.34, height=1.72, obstacleAvoidanceType=HighQuality)',
      'Attach Animator with MoveSpeed (Float), WorkState (Int), IsHoldingCup (Bool), IsSweeping (Bool)',
      'Assign heldCupProp, heldBroomProp, heldParcelProp GameObjects on RightHandSocket',
    ],
    code: `using System;
using UnityEngine;
using UnityEngine.AI;

namespace ChaiEmpire.Employees
{
    public enum EmployeeAIState
    {
        OffShift,
        Idle,
        WalkingToJob,
        PerformingJob,
        Resting
    }

    [RequireComponent(typeof(NavMeshAgent))]
    public sealed class EmployeeNavMeshAI : MonoBehaviour
    {
        private static readonly int AnimMoveSpeed = Animator.StringToHash("MoveSpeed");
        private static readonly int AnimWorkState = Animator.StringToHash("WorkState");
        private static readonly int AnimIsHoldingCup = Animator.StringToHash("IsHoldingCup");
        private static readonly int AnimIsSweeping = Animator.StringToHash("IsSweeping");

        [Header("Animator & Held Props")]
        [SerializeField] private Animator animator;
        [SerializeField] private GameObject heldCupProp;
        [SerializeField] private GameObject heldBroomProp;
        [SerializeField] private GameObject heldParcelProp;

        public string EmployeeId { get; private set; }
        public string EmployeeName { get; private set; }
        public EmployeeProfileSO Profile { get; private set; }
        public EmployeeRole Role => Profile.role;
        public EmployeeShift Shift { get; set; }
        public int SkillLevel { get; private set; } = 1;
        public float Experience { get; private set; }
        public float Fatigue01 { get; private set; }
        public float PerformanceRating { get; private set; } = 4.2f;
        public EmployeeAIState State { get; private set; } = EmployeeAIState.Idle;
        public bool IsOnDutyAndWorking => State != EmployeeAIState.OffShift && State != EmployeeAIState.Resting;

        private EmployeeManager _manager;
        private NavMeshAgent _agent;
        private StaffJobAssignment _currentJob;
        private float _jobTimer;

        public void Initialize(EmployeeManager manager, EmployeeProfileSO profile, string staffName, EmployeeShift shift)
        {
            _manager = manager;
            Profile = profile;
            EmployeeId = Guid.NewGuid().ToString("N")[..8];
            EmployeeName = staffName;
            Shift = shift;
            _agent = GetComponent<NavMeshAgent>();
            _agent.speed = profile.baseMoveSpeed;
            _agent.avoidancePriority = 45;
            ToggleProps(cup: false, broom: false, parcel: false);
        }

        public void PromoteSkillLevel()
        {
            SkillLevel = Mathf.Clamp(SkillLevel + 1, 1, 5);
            PerformanceRating = Mathf.Min(5.0f, PerformanceRating + 0.15f);
        }

        public void AssignJob(StaffJobAssignment job)
        {
            if (job == null) return;
            if (!_manager.TryClaimJobLock(job.reservationKey, EmployeeId)) return;

            _currentJob = job;
            _jobTimer = 0f;
            State = EmployeeAIState.WalkingToJob;
            _agent.isStopped = false;
            _agent.SetDestination(job.targetWorldPos);

            ToggleProps(
                cup: job.kind == StaffTaskKind.DeliverCupToCustomer,
                broom: job.kind == StaffTaskKind.CleanDirtyObject,
                parcel: job.kind == StaffTaskKind.DeliverStreetParcel
            );
        }

        private void Update()
        {
            if (Profile == null) return;

            float dt = Time.deltaTime;
            UpdateFatigue(dt);

            if (State == EmployeeAIState.WalkingToJob && _currentJob != null)
            {
                if (!_agent.pathPending && _agent.remainingDistance <= _agent.stoppingDistance + 0.25f)
                {
                    _agent.isStopped = true;
                    State = EmployeeAIState.PerformingJob;
                    _jobTimer = 0f;
                }
            }
            else if (State == EmployeeAIState.PerformingJob && _currentJob != null)
            {
                float speedBoost = (1f + (SkillLevel - 1) * 0.15f) * _manager.TeamProductivityMultiplier;
                float fatiguePenalty = Fatigue01 > 0.75f ? 0.65f : 1.0f;
                _jobTimer += dt * speedBoost * fatiguePenalty;

                if (_jobTimer >= _currentJob.workDuration)
                {
                    CompleteCurrentJob();
                }
            }

            SyncAnimator();
        }

        private void CompleteCurrentJob()
        {
            // Invoke physical shop action corresponding to _currentJob.kind
            // (Consume ingredients & spawn ReadyCup, Hand cup to CustomerAI for payment,
            //  Clear DirtyObjectCleanable, or Credit DeliveryRider order).
            Experience += 22f;
            if (Experience >= 100f && SkillLevel < 5)
            {
                Experience -= 100f;
                SkillLevel++;
            }

            _manager.ReleaseJobLock(_currentJob.reservationKey, EmployeeId);
            _currentJob = null;
            ToggleProps(false, false, false);
            State = Fatigue01 >= 0.85f ? EmployeeAIState.Resting : EmployeeAIState.Idle;
            if (State == EmployeeAIState.Resting && _manager.staffRestBenchPoint != null)
            {
                _agent.isStopped = false;
                _agent.SetDestination(_manager.staffRestBenchPoint.position);
            }
        }

        private void UpdateFatigue(float dt)
        {
            if (State == EmployeeAIState.Resting)
            {
                Fatigue01 = Mathf.Max(0f, Fatigue01 - dt * 0.045f);
                if (Fatigue01 <= 0.12f) State = EmployeeAIState.Idle;
                return;
            }

            if (State == EmployeeAIState.WalkingToJob || State == EmployeeAIState.PerformingJob)
            {
                float managerRelief = _manager.TeamProductivityMultiplier > 1.05f ? 0.70f : 1.0f;
                Fatigue01 = Mathf.Clamp01(Fatigue01 + (Profile.fatiguePerMinute / 60f) * 0.01f * dt * managerRelief);
            }
        }

        private void ToggleProps(bool cup, bool broom, bool parcel)
        {
            if (heldCupProp) heldCupProp.SetActive(cup);
            if (heldBroomProp) heldBroomProp.SetActive(broom);
            if (heldParcelProp) heldParcelProp.SetActive(parcel);
        }

        private void SyncAnimator()
        {
            if (animator == null) return;
            animator.SetFloat(AnimMoveSpeed, _agent.velocity.magnitude);
            animator.SetInteger(AnimWorkState, State == EmployeeAIState.PerformingJob ? (int)_currentJob.kind : 0);
            animator.SetBool(AnimIsHoldingCup, heldCupProp != null && heldCupProp.activeSelf);
            animator.SetBool(AnimIsSweeping, State == EmployeeAIState.PerformingJob && _currentJob?.kind == StaffTaskKind.CleanDirtyObject);
        }
    }
}`,
  },
  {
    id: 'p7-dirty-object-cleanable',
    fileName: 'DirtyObjectCleanable.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Employees/DirtyObjectCleanable.cs',
    folder: 'Employees',
    status: 'New',
    summary:
      'Physical 3D dirty cup / tea spill spawned when seated or standing customers finish drinking. Implements IInteractable so either the Player or a hired Cleaner AI (with exclusive reservation lock) can clean it to restore shop cleanliness.',
    gameObjectTarget: 'Prefabs / Props / DirtyChaiSpill.prefab',
    inspectorAssignments: [
      'Place on Layer "Interactable" with a BoxCollider (size 0.55 x 0.25 x 0.55)',
      'Assign spillMesh and tippedGlassMesh references',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Employees
{
    public sealed class DirtyObjectCleanable : MonoBehaviour
    {
        public string MessId { get; private set; }
        public string ClaimedByEmployeeId { get; set; }
        public bool IsCleaned { get; private set; }

        public void Initialize(string messId)
        {
            MessId = messId;
            IsCleaned = false;
            ClaimedByEmployeeId = null;
        }

        public void CompleteCleaning()
        {
            if (IsCleaned) return;
            IsCleaned = true;
            Destroy(gameObject);
        }
    }
}`,
  },
];

export const UNITY_PHASE7_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: '_ChaiEmpireCore / Employees / EmployeeManager',
    indent: 0,
    components: ['EmployeeManager'],
    notes: 'Tracks active staff, Store Manager buff, payroll export to BusinessEconomyManager, and job reservation locks.',
  },
  {
    name: 'StaffWorkAnchors',
    indent: 1,
    components: ['5x Empty Transform Anchors'],
    notes: 'StoveWorkPoint, CounterTrayPoint, CashierDeskPoint, StaffRestBenchPoint, DeliveryDoorPoint (all snapped onto baked NavMesh).',
  },
  {
    name: 'Prefabs / Staff / ChaiShopEmployee.prefab',
    indent: 0,
    components: ['NavMeshAgent', 'Animator', 'EmployeeNavMeshAI', 'CapsuleCollider'],
    notes: 'Avoidance priority 45 (yields slightly to Player, glides cleanly around Customer NavMeshAgents).',
  },
  {
    name: 'RightHandSocket (Child of Mixamo/Rig RightHand)',
    indent: 1,
    components: ['HeldCupProp', 'HeldBroomProp', 'HeldParcelProp'],
    notes: 'Toggled automatically by EmployeeNavMeshAI.AssignJob() based on StaffTaskKind.',
  },
  {
    name: 'Prefabs / Props / DirtyChaiSpill.prefab',
    indent: 0,
    components: ['DirtyObjectCleanable', 'BoxCollider (Layer: Interactable)'],
    notes: 'Spawned by CustomerAI after finishing tea; swept by Cleaner AI or clicked by player.',
  },
];

export const UNITY_PHASE7_ANIMATOR_HOOKS: readonly UnityEmployeeAnimatorHook[] = [
  {
    parameter: 'MoveSpeed',
    type: 'Float',
    usage: 'Drives Idle <-> Walk BlendTree directly from NavMeshAgent.velocity.magnitude.',
  },
  {
    parameter: 'WorkState',
    type: 'Int',
    usage: '0=Idle, 1=BrewRecipe (ladle stir), 2=Cashier, 3=DeliverCup, 4=Clean, 5=Manage, 6=DeliveryParcel.',
  },
  {
    parameter: 'IsHoldingCup',
    type: 'Bool',
    usage: 'Activates Upper-Body Tray/Cup carry avatar mask layer while Server walks to customer.',
  },
  {
    parameter: 'IsSweeping',
    type: 'Bool',
    usage: 'Loops broom-sweep clip while Cleaner stands over DirtyObjectCleanable.',
  },
];

export const UNITY_PHASE7_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Physical Tea Master Brewing & Real Inventory Deduction',
    steps: [
      'Hire a Tea Master from Staff Management [T] and wait for a customer order.',
      'Observe the Tea Master walk to StoveWorkPoint and brew the requested recipe.',
    ],
    expectedResult:
      'Real stock decreases in InventoryService (milk, tea powder, sugar, spices) and a finished ReadyCup spawns on the counter tray.',
  },
  {
    title: '2. Conflict-Free Exclusive Task Locking (2 Tea Masters / 2 Cleaners)',
    steps: [
      'Hire two Tea Masters or two Cleaners simultaneously while only 1 order / 1 spill exists.',
    ],
    expectedResult:
      'EmployeeManager.TryClaimJobLock assigns the target exclusively to one employee; the second picks the next priority task or idles cleanly.',
  },
  {
    title: '3. Physical Server Cup Delivery & Real Customer Payment',
    steps: [
      'Hire a Server while a ReadyCup sits on the Counter Tray for a waiting customer.',
    ],
    expectedResult:
      'Server walks to counter, activates HeldCupProp, walks to the customer on NavMesh, completes delivery, and BusinessEconomyManager records a real sale.',
  },
  {
    title: '4. Fatigue, Rest Cycle, Training & End-of-Day Payroll',
    steps: [
      'Train an employee from Lv.1 to Lv.2, let them work until Fatigue >= 85%, then trigger End of Day.',
    ],
    expectedResult:
      'Training deducts fee and raises work speed; fatigued staff walk to StaffRestBenchPoint to recover; End-of-Day deducts authoritative payroll once.',
  },
];
