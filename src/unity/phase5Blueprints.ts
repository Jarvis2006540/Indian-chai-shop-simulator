import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

export interface UnityBrandCatalogSpec {
  ingredient: string;
  fictionalBrand: string;
  packaging: string;
  storageZone: 'DryShelf' | 'Refrigerator' | 'PackagingRack';
  shelfLife: string;
  supplier: string;
}

export const UNITY_PHASE5_BRAND_CATALOG: readonly UnityBrandCatalogSpec[] = [
  {
    ingredient: 'Fresh Milk',
    fictionalBrand: 'Pollachi Green Dairy',
    packaging: '2L Chilled Pouch Crate',
    storageZone: 'Refrigerator',
    shelfLife: '2 days (perishable)',
    supplier: 'Pollachi Green Cold-Chain Co-op',
  },
  {
    ingredient: 'Potable Water',
    fictionalBrand: 'Siruvani Pure',
    packaging: '10L Blue Dispenser Can',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Coimbatore Packaging & Water Depot',
  },
  {
    ingredient: 'Assam CTC Tea Powder',
    fictionalBrand: 'Nilgiri Gold Estates',
    packaging: '1kg Foil-Lined Brass Tin',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Nilgiri Estates Tea & Spice Wholesale',
  },
  {
    ingredient: 'Country Cane Sugar',
    fictionalBrand: 'Erode Valley Cane',
    packaging: '2kg Kraft Mill Sack',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Nilgiri Estates Tea & Spice Wholesale',
  },
  {
    ingredient: 'Fresh Ginger Root',
    fictionalBrand: 'Wayanad Root Co-op',
    packaging: '500g Breathable Jute Mesh',
    storageZone: 'Refrigerator',
    shelfLife: '3 days (perishable)',
    supplier: 'Pollachi Green Cold-Chain Co-op',
  },
  {
    ingredient: 'Green Cardamom & Chai Masala',
    fictionalBrand: 'Idukki Breeze / Kovai Spice Mill',
    packaging: '250g Aroma-Lock Glass Jar',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Nilgiri Estates Tea & Spice Wholesale',
  },
  {
    ingredient: 'South Filter Coffee Powder',
    fictionalBrand: 'Yercaud Roast 80:20',
    packaging: '500g Vacuum Valve Pouch',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Nilgiri Estates Tea & Spice Wholesale',
  },
  {
    ingredient: 'Fresh Lemons',
    fictionalBrand: 'Theni Citrus Orchards',
    packaging: '20-Lemon Ventilated Basket',
    storageZone: 'Refrigerator',
    shelfLife: '3 days (perishable)',
    supplier: 'Pollachi Green Cold-Chain Co-op',
  },
  {
    ingredient: 'Roasted Badam & MaltVibe Classic',
    fictionalBrand: 'Kongu Nut Works / MaltVibe Nutrition',
    packaging: '400g–500g Sealed Tin',
    storageZone: 'DryShelf',
    shelfLife: 'Non-perishable',
    supplier: 'Nilgiri Estates Tea & Spice Wholesale',
  },
  {
    ingredient: 'Clay Kulhads & Parcel Sleeves',
    fictionalBrand: 'Kumhar Craft Packaging',
    packaging: '25-Cup Corrugated Tray',
    storageZone: 'PackagingRack',
    shelfLife: 'Non-perishable',
    supplier: 'Coimbatore Packaging & Water Depot',
  },
];

export const UNITY_PHASE5_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: '[Systems] / InventoryAndSupplyRoot',
    indent: 0,
    components: ['InventoryManagerV2', 'SupplierAndPurchaseOrderManager', 'InventoryReportGenerator'],
    notes: 'Additive child under your existing [Systems] root; binds to existing EconomyService, EventBus, and GameTimeManager.',
  },
  {
    name: 'PhysicalPantryShelves (Existing Pantry Props)',
    indent: 1,
    components: ['PhysicalStorageShelf', 'BoxCollider (Interactable)'],
    notes: 'Assign jar content child transforms per ProductDefinitionSO so jars visibly deplete as chai is cooked and refill on delivery.',
  },
  {
    name: 'DairyRefrigerator (Existing Hinged Fridge)',
    indent: 1,
    components: ['RefrigeratorStorage', 'HingedStorageDoor (Phase 2)'],
    notes: 'Tracks chilled perishable stock (Milk, Ginger, Lemons) and extends shelf life by +1 day when door remains closed.',
  },
  {
    name: 'KulhadPackagingRack',
    indent: 1,
    components: ['PhysicalStorageShelf'],
    notes: 'Displays Kumhar Craft terracotta cup stacks and parcel trays proportional to PackagingRack stock.',
  },
  {
    name: 'DeliveryLane / CoimbatoreGoodsAuto (Prefab)',
    indent: 0,
    components: ['DeliveryVehicleController', 'AudioSource (Horn)', 'BoxCollider'],
    notes: 'Drives from SpawnWaypoint -> ShopUnloadPoint -> ExitWaypoint on Coimbatore Rd when wholesale POs arrive.',
  },
  {
    name: 'Canvas_HUD / SupplyStoreUI',
    indent: 0,
    components: ['SupplyStorePanelController', 'CanvasGroup'],
    notes: '4-tab UI Canvas (Grocery Mart, Wholesale Suppliers, Orders & Delivery Tracker, Inventory Report) opened via Pantry or [G].',
  },
];

export const UNITY_PHASE5_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Fictional Brand ScriptableObjects & Storage Zones',
    steps: [
      'Create ProductDefinitionSO assets for all 15 ingredients with original brand names and storageZone (DryShelf / Refrigerator / PackagingRack).',
      'Assign all assets to InventoryManagerV2.productCatalog in Inspector and press Play.',
    ],
    expectedResult:
      'All pantry jars, refrigerator crates, and kulhad cartons initialize to their configured starting fill levels with zero missing references.',
  },
  {
    title: '2. Retail Grocery Instant Purchase & Cash Deduction',
    steps: [
      'Open SupplyStoreUI via Pantry or [G], filter by Refrigerator, and buy +1 pack of Pollachi Green Dairy Milk from RS Puram Daily Grocery Mart.',
      'Inspect Cash Box HUD, Khata Ledger, and Refrigerator visual crate.',
    ],
    expectedResult:
      'Exact retail cost is debited from IEconomyService, milk inventory increases immediately without exceeding maxCapacity, and Purchase History logs the receipt.',
  },
  {
    title: '3. Wholesale Bulk Discount, Loyalty Tier & 3D Delivery Vehicle',
    steps: [
      'Switch to Wholesale Suppliers -> Nilgiri Estates Tea & Spice Wholesale, add 5+ packs to the cart, and click Place Purchase Order.',
      'Close the modal and watch Coimbatore Rd through the shop entrance as the ETA reaches 0s.',
    ],
    expectedResult:
      'Wholesale + 12% bulk discount is applied, cash deducts immediately, CoimbatoreGoodsAuto drives up with horn audio, stocks are credited upon arrival, and Supplier Affinity increases.',
  },
  {
    title: '4. Real Cooking Consumption & Shortage Alerts',
    steps: [
      'Brew multiple Masala Chai batches on the Gas Stove using Phase 3 CookingStation until Milk or Assam Tea drops below 15% capacity.',
      'Open the Inventory Report tab and check the HUD Store badge.',
    ],
    expectedResult:
      'Each pour/scoop decrements FIFO StockBatches, shrinks the corresponding 3D pantry/fridge mesh, and raises a Critical Shortage Alert.',
  },
  {
    title: '5. Overnight Perishable Batch Expiry & Spoilage Report',
    steps: [
      'Advance 2 full shop days via Shift Clock (End Day -> Next Day) while Day 1 Pollachi Milk remains in the fridge.',
      'Inspect morning notifications and Inventory Report Spoilage Loss KPI.',
    ],
    expectedResult:
      'Expired milk batch is removed from InventoryManagerV2, fridge milk visual updates, and spoiled quantity + rupee loss appear in the Inventory Report.',
  },
  {
    title: '6. Serializable Save / Load Round-Trip',
    steps: [
      'Place a wholesale order, wait for delivery, click Pause -> Save Progress, stop Play Mode, and re-enter Play Mode -> Continue Saved Shop.',
    ],
    expectedResult:
      'Stock quantities, remaining FIFO expiry days, Supplier Affinity tiers, and Purchase History restore identically from JSON save data.',
  },
];

export const UNITY_PHASE5_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p5_product_supplier_so',
    fileName: 'ProductAndSupplierSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Inventory/Data/ProductAndSupplierSO.cs',
    folder: 'Inventory/Data',
    status: 'New',
    summary:
      'Data-driven ScriptableObjects for fictional branded products, physical storage zones, perishable shelf-life, and wholesale supplier bulk/loyalty tiers.',
    gameObjectTarget: 'Project Asset (Create -> Chai Empire -> Inventory / Supplier)',
    inspectorAssignments: [
      'Assign original fictional brandName & packagingLabel (no third-party trademarks)',
      'Set storageZone (DryShelf / Refrigerator / PackagingRack) and shelfLifeDays (0 = non-perishable)',
      'Assign catalogProducts list & deliveryVehiclePrefab on each SupplierDefinitionSO',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Inventory
{
    public enum StorageZoneType
    {
        DryShelf = 0,
        Refrigerator = 1,
        PackagingRack = 2
    }

    public enum PurchaseChannelType
    {
        RetailInstant = 0,
        WholesaleDelivery = 1
    }

    public enum SupplierLoyaltyTier
    {
        New = 0,
        Regular = 1,
        Preferred = 2,
        VipPartner = 3
    }

    [CreateAssetMenu(fileName = "Product_New", menuName = "Chai Empire/Inventory/Product Definition")]
    public class ProductDefinitionSO : ScriptableObject
    {
        [Header("Identity & Original Fictional Branding")]
        public string ingredientId = "fresh_milk";
        public string displayName = "Fresh Farm Milk";
        public string brandName = "Pollachi Green Dairy";
        public string packagingLabel = "2L Chilled Pouch Crate";
        public Sprite icon;

        [Header("Physical Storage & Expiry")]
        public StorageZoneType storageZone = StorageZoneType.Refrigerator;
        public string unitLabel = "L";
        public float initialStock = 16f;
        public float maxCapacity = 28f;
        public float packSize = 6f;
        [Tooltip("0 = Non-perishable dry/packaging stock; >0 = expires after N shop days.")]
        public int shelfLifeDays = 2;

        [Header("Pricing (INR)")]
        public float retailUnitCost = 14f;
    }

    [CreateAssetMenu(fileName = "Supplier_New", menuName = "Chai Empire/Inventory/Supplier Definition")]
    public class SupplierDefinitionSO : ScriptableObject
    {
        public string supplierId = "sup_pollachi_dairy";
        public string supplierName = "Pollachi Green Cold-Chain Co-op";
        [TextArea] public string tagline = "Direct farm dairy & chilled produce";
        public PurchaseChannelType channel = PurchaseChannelType.WholesaleDelivery;

        [Range(0f, 0.3f)] public float baseWholesaleDiscount = 0.10f;
        public float baseDeliverySeconds = 10f;
        public string vehicleLabel = "Pollachi Chiller Van";
        public GameObject deliveryVehiclePrefab;

        [Header("Supplied Product Catalog")]
        public List<ProductDefinitionSO> catalogProducts = new();

        public static float GetBulkDiscount(int totalPacks, PurchaseChannelType channel)
        {
            if (channel == PurchaseChannelType.RetailInstant)
                return totalPacks >= 4 ? 0.04f : 0f;
            if (totalPacks >= 5) return 0.12f;
            if (totalPacks >= 3) return 0.06f;
            return 0f;
        }

        public static (SupplierLoyaltyTier tier, float loyaltyDiscount) EvaluateAffinity(int affinity)
        {
            if (affinity >= 75) return (SupplierLoyaltyTier.VipPartner, 0.10f);
            if (affinity >= 45) return (SupplierLoyaltyTier.Preferred, 0.06f);
            if (affinity >= 20) return (SupplierLoyaltyTier.Regular, 0.03f);
            return (SupplierLoyaltyTier.New, 0f);
        }
    }
}`,
  },
  {
    id: 'p5_inventory_manager_v2',
    fileName: 'InventoryManagerV2.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Inventory/InventoryManagerV2.cs',
    folder: 'Inventory',
    status: 'Adapter (Preserves Existing)',
    summary:
      'Upgrades Phase 1 InventoryService with capacity checks, FIFO StockBatches, real consumption hooks for Phase 3 CookingStation, overnight perishable expiry, and shortage alerts.',
    gameObjectTarget: '[Systems] / InventoryAndSupplyRoot',
    inspectorAssignments: [
      'catalog: drag all 15 ProductDefinitionSO assets',
      'lowStockThresholdRatio: 0.30, criticalThresholdRatio: 0.15',
      'Subscribe OnDayChanged from GameTimeManager to trigger ProcessDailyExpiry()',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Inventory
{
    [Serializable]
    public class StockBatch
    {
        public string batchId;
        public string ingredientId;
        public float quantity;
        public int receivedOnDay;
        public int expiresOnDay; // -1 = non-perishable
    }

    public struct ShortageAlertInfo
    {
        public string ingredientId;
        public string displayName;
        public StorageZoneType zone;
        public bool isCritical;
        public bool isExpiringSoon;
        public string message;
    }

    public class InventoryManagerV2 : MonoBehaviour
    {
        [Header("Data-Driven Product Catalog")]
        [SerializeField] private List<ProductDefinitionSO> catalog = new();
        [SerializeField, Range(0.05f, 0.5f)] private float criticalRatio = 0.15f;
        [SerializeField, Range(0.15f, 0.6f)] private float lowRatio = 0.30f;

        private readonly Dictionary<string, ProductDefinitionSO> _defs = new();
        private readonly Dictionary<string, float> _stock = new();
        private readonly List<StockBatch> _batches = new();
        private int _batchSeq = 1;

        public float ConsumedUnitsToday { get; private set; }
        public float SpoiledUnitsTotal { get; private set; }
        public int SpoiledValueLossTotal { get; private set; }

        public event Action<string, float, float> OnStockChanged; // id, newQty, delta
        public event Action<string> OnExpiryNotification;

        public IReadOnlyList<ProductDefinitionSO> Catalog => catalog;
        public IReadOnlyList<StockBatch> Batches => _batches;

        private void Awake()
        {
            _defs.Clear();
            foreach (var def in catalog)
            {
                if (def != null && !_defs.ContainsKey(def.ingredientId))
                    _defs.Add(def.ingredientId, def);
            }
            ResetToInitial(1);
        }

        public void ResetToInitial(int currentDay)
        {
            _stock.Clear();
            _batches.Clear();
            ConsumedUnitsToday = 0f;
            SpoiledUnitsTotal = 0f;
            SpoiledValueLossTotal = 0;

            foreach (var def in catalog)
            {
                if (def == null) continue;
                _stock[def.ingredientId] = def.initialStock;
                if (def.initialStock > 0f)
                {
                    _batches.Add(new StockBatch
                    {
                        batchId = $"bat_{_batchSeq++}",
                        ingredientId = def.ingredientId,
                        quantity = def.initialStock,
                        receivedOnDay = currentDay,
                        expiresOnDay = def.shelfLifeDays > 0 ? currentDay + def.shelfLifeDays : -1
                    });
                }
            }
        }

        public float GetStock(string ingredientId) =>
            _stock.TryGetValue(ingredientId, out var qty) ? qty : 0f;

        public ProductDefinitionSO GetDefinition(string ingredientId) =>
            _defs.TryGetValue(ingredientId, out var def) ? def : null;

        public float GetAvailableSpace(string ingredientId)
        {
            var def = GetDefinition(ingredientId);
            return def == null ? 0f : Mathf.Max(0f, def.maxCapacity - GetStock(ingredientId));
        }

        public float AddStock(string ingredientId, float amount, int currentDay, int bonusShelfDays = 0)
        {
            var def = GetDefinition(ingredientId);
            if (def == null || amount <= 0f) return 0f;

            float current = GetStock(ingredientId);
            float next = Mathf.Min(def.maxCapacity, current + amount);
            float added = next - current;
            if (added <= 0f) return 0f;

            _stock[ingredientId] = next;
            _batches.Add(new StockBatch
            {
                batchId = $"bat_{_batchSeq++}",
                ingredientId = ingredientId,
                quantity = added,
                receivedOnDay = currentDay,
                expiresOnDay = def.shelfLifeDays > 0 ? currentDay + def.shelfLifeDays + bonusShelfDays : -1
            });

            OnStockChanged?.Invoke(ingredientId, next, added);
            return added;
        }

        /// <summary>Called by Phase 3 CookingStation when adding ingredients to Copper Patila.</summary>
        public bool ConsumeStock(string ingredientId, float amount)
        {
            if (amount <= 0f) return true;
            float current = GetStock(ingredientId);
            if (current < amount) return false;

            float next = Mathf.Max(0f, current - amount);
            _stock[ingredientId] = next;
            ConsumedUnitsToday += amount;
            DrainFifoBatches(ingredientId, amount);

            OnStockChanged?.Invoke(ingredientId, next, -amount);
            return true;
        }

        public void ProcessDailyExpiry(int newDay)
        {
            ConsumedUnitsToday = 0f;
            int loss = 0;
            float spoiled = 0f;

            for (int i = _batches.Count - 1; i >= 0; i--)
            {
                var b = _batches[i];
                if (b.expiresOnDay > 0 && b.expiresOnDay <= newDay && b.quantity > 0f)
                {
                    var def = GetDefinition(b.ingredientId);
                    float removeQty = Mathf.Min(b.quantity, GetStock(b.ingredientId));
                    if (removeQty > 0f)
                    {
                        _stock[b.ingredientId] = Mathf.Max(0f, GetStock(b.ingredientId) - removeQty);
                        spoiled += removeQty;
                        loss += Mathf.RoundToInt(removeQty * (def != null ? def.retailUnitCost : 10f));
                        OnStockChanged?.Invoke(b.ingredientId, _stock[b.ingredientId], -removeQty);
                    }
                    _batches.RemoveAt(i);
                }
            }

            if (spoiled > 0f)
            {
                SpoiledUnitsTotal += spoiled;
                SpoiledValueLossTotal += loss;
                OnExpiryNotification?.Invoke($"Perishable stock spoiled overnight (-INR {loss})");
            }
        }

        public List<ShortageAlertInfo> CollectShortageAlerts(int currentDay)
        {
            var alerts = new List<ShortageAlertInfo>();
            foreach (var def in catalog)
            {
                if (def == null) continue;
                float qty = GetStock(def.ingredientId);
                float ratio = qty / Mathf.Max(1f, def.maxCapacity);

                if (qty <= 0f || ratio <= criticalRatio)
                {
                    alerts.Add(new ShortageAlertInfo
                    {
                        ingredientId = def.ingredientId,
                        displayName = def.displayName,
                        zone = def.storageZone,
                        isCritical = true,
                        message = qty <= 0f ? "OUT OF STOCK" : $"Critical low ({qty:0.#} {def.unitLabel})"
                    });
                }
                else if (ratio <= lowRatio)
                {
                    alerts.Add(new ShortageAlertInfo
                    {
                        ingredientId = def.ingredientId,
                        displayName = def.displayName,
                        zone = def.storageZone,
                        message = $"Low stock ({qty:0.#}/{def.maxCapacity:0.#} {def.unitLabel})"
                    });
                }
            }
            return alerts;
        }

        private void DrainFifoBatches(string ingredientId, float amount)
        {
            float remaining = amount;
            for (int i = 0; i < _batches.Count && remaining > 0f; i++)
            {
                var b = _batches[i];
                if (b.ingredientId != ingredientId || b.quantity <= 0f) continue;
                float take = Mathf.Min(b.quantity, remaining);
                b.quantity -= take;
                remaining -= take;
            }
            _batches.RemoveAll(b => b.quantity <= 0.001f);
        }
    }
}`,
  },
  {
    id: 'p5_physical_shelves_fridge',
    fileName: 'PhysicalStorageShelf.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Inventory/PhysicalStorageShelf.cs',
    folder: 'Inventory',
    status: 'New',
    summary:
      'Synchronizes physical 3D shelf jars, refrigerator crates, and kulhad cartons with live InventoryManagerV2 stock ratios without replacing existing furniture.',
    gameObjectTarget: 'PhysicalPantryShelves & DairyRefrigerator (Existing Furniture)',
    inspectorAssignments: [
      'inventory: reference InventoryManagerV2',
      'slots: map each ingredientId to its inner jar/crate Transform & baseLocalY',
      'Set isRefrigerator = true on DairyRefrigerator for chilled shelf-life bonus',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Inventory
{
    public class PhysicalStorageShelf : MonoBehaviour
    {
        [Serializable]
        public struct ShelfVisualSlot
        {
            public string ingredientId;
            public Transform fillVisualTransform;
            public float baseLocalY;
            public float halfHeight;
        }

        [SerializeField] private InventoryManagerV2 inventory;
        [SerializeField] private StorageZoneType storageZone = StorageZoneType.DryShelf;
        [SerializeField] private bool isRefrigerator;
        [SerializeField] private List<ShelfVisualSlot> slots = new();

        public StorageZoneType StorageZone => storageZone;
        public bool IsRefrigerator => isRefrigerator;

        private void OnEnable()
        {
            if (inventory != null)
            {
                inventory.OnStockChanged += HandleStockChanged;
                RefreshAllVisuals();
            }
        }

        private void OnDisable()
        {
            if (inventory != null)
                inventory.OnStockChanged -= HandleStockChanged;
        }

        private void HandleStockChanged(string ingredientId, float _, float __)
        {
            foreach (var slot in slots)
            {
                if (slot.ingredientId == ingredientId)
                    ApplySlotScale(slot);
            }
        }

        public void RefreshAllVisuals()
        {
            foreach (var slot in slots)
                ApplySlotScale(slot);
        }

        private void ApplySlotScale(ShelfVisualSlot slot)
        {
            if (slot.fillVisualTransform == null || inventory == null) return;
            var def = inventory.GetDefinition(slot.ingredientId);
            if (def == null) return;

            float qty = inventory.GetStock(slot.ingredientId);
            bool visible = qty > 0.01f;
            slot.fillVisualTransform.gameObject.SetActive(visible);
            if (!visible) return;

            float ratio = Mathf.Clamp01(qty / Mathf.Max(1f, def.maxCapacity));
            float sy = Mathf.Max(0.18f, ratio);

            Vector3 sc = slot.fillVisualTransform.localScale;
            sc.y = sy;
            slot.fillVisualTransform.localScale = sc;

            Vector3 pos = slot.fillVisualTransform.localPosition;
            pos.y = slot.baseLocalY + slot.halfHeight * sy;
            slot.fillVisualTransform.localPosition = pos;
        }
    }
}`,
  },
  {
    id: 'p5_supplier_po_manager',
    fileName: 'SupplierAndPurchaseOrderManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Suppliers/SupplierAndPurchaseOrderManager.cs',
    folder: 'Suppliers',
    status: 'New',
    summary:
      'Handles Grocery instant purchases, Wholesale Purchase Orders, stacked bulk + loyalty discounts, EconomyService cash deduction, delivery scheduling, and Purchase History.',
    gameObjectTarget: '[Systems] / InventoryAndSupplyRoot',
    inspectorAssignments: [
      'inventory: InventoryManagerV2',
      'suppliers: drag RS Puram Grocery + 3 Wholesale SupplierDefinitionSO assets',
      'deliveryVehicle: DeliveryVehicleController on Coimbatore Rd',
    ],
    code: `using System;
using System.Collections.Generic;
using ChaiEmpire.Inventory;
using UnityEngine;

namespace ChaiEmpire.Suppliers
{
    [Serializable]
    public class SupplierRelationshipRecord
    {
        public string supplierId;
        public int affinity;
        public int ordersPlaced;
        public int totalSpent;
    }

    [Serializable]
    public class PurchaseOrderRecord
    {
        public string orderId;
        public string supplierId;
        public string supplierName;
        public int dayPlaced;
        public int retailSubtotal;
        public int discountSaved;
        public int totalPaid;
        public float etaRemainingSeconds;
        public bool delivered;
        public List<string> ingredientIds = new();
        public List<float> quantities = new();
    }

    public class SupplierAndPurchaseOrderManager : MonoBehaviour
    {
        [SerializeField] private InventoryManagerV2 inventory;
        [SerializeField] private DeliveryVehicleController deliveryVehicle;
        [SerializeField] private List<SupplierDefinitionSO> suppliers = new();

        private readonly Dictionary<string, SupplierRelationshipRecord> _relationships = new();
        private readonly List<PurchaseOrderRecord> _history = new();
        private int _orderSeq = 1;

        public int TotalProcurementSpend { get; private set; }
        public int TotalDiscountsSaved { get; private set; }
        public IReadOnlyList<PurchaseOrderRecord> History => _history;

        public event Action<PurchaseOrderRecord> OnOrderDispatched;
        public event Action<PurchaseOrderRecord> OnOrderDelivered;

        private void Awake()
        {
            foreach (var sup in suppliers)
            {
                if (sup != null && !_relationships.ContainsKey(sup.supplierId))
                {
                    _relationships[sup.supplierId] = new SupplierRelationshipRecord { supplierId = sup.supplierId };
                }
            }
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            for (int i = 0; i < _history.Count; i++)
            {
                var ord = _history[i];
                if (ord.delivered) continue;

                ord.etaRemainingSeconds = Mathf.Max(0f, ord.etaRemainingSeconds - dt);
                if (ord.etaRemainingSeconds <= 3.5f && deliveryVehicle != null && !deliveryVehicle.IsActive)
                {
                    deliveryVehicle.BeginArrival(ord.supplierName);
                }

                if (ord.etaRemainingSeconds <= 0f)
                {
                    CompleteDelivery(ord, currentDay: 1);
                }
            }
        }

        /// <summary>
        /// Places Retail (instant) or Wholesale (delivery vehicle) Purchase Order.
        /// Passes debitCash callback to existing Phase 1 IEconomyService.Debit().
        /// </summary>
        public bool PlacePurchaseOrder(
            SupplierDefinitionSO supplier,
            Dictionary<string, int> packsByIngredient,
            int currentDay,
            Func<int, string, bool> debitCash,
            out string feedbackMessage)
        {
            feedbackMessage = string.Empty;
            if (supplier == null || packsByIngredient.Count == 0)
            {
                feedbackMessage = "Select at least one product.";
                return false;
            }

            int totalPacks = 0;
            foreach (var kv in packsByIngredient) totalPacks += Mathf.Max(0, kv.Value);

            var rel = _relationships[supplier.supplierId];
            var (_, loyaltyPct) = SupplierDefinitionSO.EvaluateAffinity(rel.affinity);
            float bulkPct = SupplierDefinitionSO.GetBulkDiscount(totalPacks, supplier.channel);
            float totalDiscount = Mathf.Min(0.40f, supplier.baseWholesaleDiscount + bulkPct + loyaltyPct);

            var order = new PurchaseOrderRecord
            {
                orderId = $"PO-{currentDay}-{_orderSeq++:000}",
                supplierId = supplier.supplierId,
                supplierName = supplier.supplierName,
                dayPlaced = currentDay
            };

            foreach (var kv in packsByIngredient)
            {
                if (kv.Value <= 0) continue;
                var def = inventory.GetDefinition(kv.Key);
                if (def == null) continue;
                float space = inventory.GetAvailableSpace(def.ingredientId);
                float qty = Mathf.Min(kv.Value * def.packSize, space);
                if (qty <= 0f) continue;

                int retail = Mathf.RoundToInt(qty * def.retailUnitCost);
                int net = Mathf.Max(1, Mathf.RoundToInt(retail * (1f - totalDiscount)));

                order.retailSubtotal += retail;
                order.totalPaid += net;
                order.ingredientIds.Add(def.ingredientId);
                order.quantities.Add(qty);
            }

            if (order.ingredientIds.Count == 0)
            {
                feedbackMessage = "Shelves and refrigerator are already at full capacity.";
                return false;
            }

            order.discountSaved = Mathf.Max(0, order.retailSubtotal - order.totalPaid);

            // Real money deduction via existing Phase 1 EconomyService
            if (!debitCash(order.totalPaid, $"PO {order.orderId}: {supplier.supplierName}"))
            {
                feedbackMessage = $"Insufficient cash (need INR {order.totalPaid}).";
                return false;
            }

            TotalProcurementSpend += order.totalPaid;
            TotalDiscountsSaved += order.discountSaved;
            order.etaRemainingSeconds = supplier.channel == PurchaseChannelType.RetailInstant
                ? 0f
                : Mathf.Max(4f, supplier.baseDeliverySeconds * (1f - loyaltyPct * 2f));

            _history.Insert(0, order);

            if (order.etaRemainingSeconds <= 0f)
            {
                CompleteDelivery(order, currentDay);
                feedbackMessage = $"Bought immediately at {supplier.supplierName} (-INR {order.totalPaid})";
            }
            else
            {
                OnOrderDispatched?.Invoke(order);
                feedbackMessage = $"{order.orderId} dispatched! Arriving in {Mathf.CeilToInt(order.etaRemainingSeconds)}s.";
            }
            return true;
        }

        private void CompleteDelivery(PurchaseOrderRecord order, int currentDay)
        {
            order.delivered = true;
            for (int i = 0; i < order.ingredientIds.Count; i++)
            {
                inventory.AddStock(order.ingredientIds[i], order.quantities[i], currentDay);
            }

            if (_relationships.TryGetValue(order.supplierId, out var rel))
            {
                rel.ordersPlaced++;
                rel.totalSpent += order.totalPaid;
                rel.affinity = Mathf.Min(100, rel.affinity + Mathf.Clamp(order.totalPaid / 45, 5, 18));
            }

            if (deliveryVehicle != null) deliveryVehicle.BeginUnloadAndDepart();
            OnOrderDelivered?.Invoke(order);
        }
    }
}`,
  },
  {
    id: 'p5_delivery_vehicle_controller',
    fileName: 'DeliveryVehicleController.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Suppliers/DeliveryVehicleController.cs',
    folder: 'Suppliers',
    status: 'New',
    summary:
      'Drives the Coimbatore Goods Auto / Chiller Van along Coimbatore Rd, spins wheels, triggers horn SFX on arrival, unloads stock at the veranda, and departs cleanly.',
    gameObjectTarget: 'DeliveryLane / CoimbatoreGoodsAuto',
    inspectorAssignments: [
      'spawnPoint / unloadPoint / exitPoint: Empty Transforms placed along Coimbatore Rd (Z = 8.0)',
      'wheelMeshes: assign 3 wheel Transforms',
      'hornSource & hornClip: AudioSource with delivery horn sound',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Suppliers
{
    public class DeliveryVehicleController : MonoBehaviour
    {
        public enum VehiclePhase { Idle, Arriving, Unloading, Departing }

        [SerializeField] private Transform spawnPoint;
        [SerializeField] private Transform unloadPoint;
        [SerializeField] private Transform exitPoint;
        [SerializeField] private Transform[] wheelMeshes;
        [SerializeField] private AudioSource hornSource;
        [SerializeField] private AudioClip hornClip;
        [SerializeField] private float driveSpeed = 4.8f;
        [SerializeField] private float unloadDuration = 2.6f;

        private VehiclePhase _phase = VehiclePhase.Idle;
        private float _unloadTimer;

        public bool IsActive => _phase != VehiclePhase.Idle;

        private void Awake()
        {
            gameObject.SetActive(false);
        }

        public void BeginArrival(string supplierName)
        {
            if (spawnPoint != null) transform.position = spawnPoint.position;
            gameObject.SetActive(true);
            _phase = VehiclePhase.Arriving;
        }

        public void BeginUnloadAndDepart()
        {
            if (!gameObject.activeSelf && unloadPoint != null)
            {
                transform.position = unloadPoint.position;
                gameObject.SetActive(true);
            }
            _phase = VehiclePhase.Unloading;
            _unloadTimer = unloadDuration;
            if (hornSource != null && hornClip != null) hornSource.PlayOneShot(hornClip);
        }

        private void Update()
        {
            if (_phase == VehiclePhase.Idle) return;

            if (_phase == VehiclePhase.Arriving && unloadPoint != null)
            {
                MoveToward(unloadPoint.position);
            }
            else if (_phase == VehiclePhase.Unloading)
            {
                _unloadTimer -= Time.deltaTime;
                if (_unloadTimer <= 0f) _phase = VehiclePhase.Departing;
            }
            else if (_phase == VehiclePhase.Departing && exitPoint != null)
            {
                if (MoveToward(exitPoint.position))
                {
                    _phase = VehiclePhase.Idle;
                    gameObject.SetActive(false);
                }
            }
        }

        private bool MoveToward(Vector3 target)
        {
            transform.position = Vector3.MoveTowards(transform.position, target, driveSpeed * Time.deltaTime);
            foreach (var w in wheelMeshes)
            {
                if (w != null) w.Rotate(Vector3.forward, -360f * Time.deltaTime, Space.Self);
            }
            return Vector3.Distance(transform.position, target) < 0.08f;
        }
    }
}`,
  },
  {
    id: 'p5_inventory_report_save',
    fileName: 'InventoryReportAndSaveData.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Inventory/InventoryReportAndSaveData.cs',
    folder: 'Inventory',
    status: 'New',
    summary:
      'Serializable SupplyChainSavePayload integrated into Phase 1 SaveManager JSON plus daily Inventory Report snapshot for UI dashboards.',
    gameObjectTarget: '[Systems] / InventoryAndSupplyRoot',
    inspectorAssignments: [
      'Attach alongside InventoryManagerV2 and SupplierAndPurchaseOrderManager',
      'Call ExportJson() inside existing SaveManager.Save() and ImportJson() inside SaveManager.Load()',
    ],
    code: `using System;
using System.Collections.Generic;
using ChaiEmpire.Suppliers;
using UnityEngine;

namespace ChaiEmpire.Inventory
{
    [Serializable]
    public class SupplyChainSavePayload
    {
        public List<StockBatch> batches = new();
        public List<SupplierRelationshipRecord> relationships = new();
        public List<PurchaseOrderRecord> recentOrders = new();
        public int totalProcurementSpend;
        public int totalDiscountsSaved;
        public float spoiledUnitsTotal;
        public int spoiledValueLossTotal;
    }

    [Serializable]
    public struct InventoryReportData
    {
        public int totalStockAssetValue;
        public int procurementSpend;
        public int discountsSaved;
        public float consumedToday;
        public int spoilageLoss;
        public float dryShelfUtilization;
        public float fridgeUtilization;
        public float packagingUtilization;
    }

    public class InventoryReportGenerator : MonoBehaviour
    {
        [SerializeField] private InventoryManagerV2 inventory;
        [SerializeField] private SupplierAndPurchaseOrderManager supplierManager;

        public InventoryReportData BuildReport()
        {
            var data = new InventoryReportData
            {
                procurementSpend = supplierManager != null ? supplierManager.TotalProcurementSpend : 0,
                discountsSaved = supplierManager != null ? supplierManager.TotalDiscountsSaved : 0,
                consumedToday = inventory != null ? inventory.ConsumedUnitsToday : 0f,
                spoilageLoss = inventory != null ? inventory.SpoiledValueLossTotal : 0
            };

            if (inventory == null) return data;

            float drySum = 0f, fridgeSum = 0f, packSum = 0f;
            int dryCount = 0, fridgeCount = 0, packCount = 0;

            foreach (var def in inventory.Catalog)
            {
                if (def == null) continue;
                float qty = inventory.GetStock(def.ingredientId);
                float ratio = Mathf.Clamp01(qty / Mathf.Max(1f, def.maxCapacity));
                data.totalStockAssetValue += Mathf.RoundToInt(qty * def.retailUnitCost);

                switch (def.storageZone)
                {
                    case StorageZoneType.DryShelf: drySum += ratio; dryCount++; break;
                    case StorageZoneType.Refrigerator: fridgeSum += ratio; fridgeCount++; break;
                    case StorageZoneType.PackagingRack: packSum += ratio; packCount++; break;
                }
            }

            data.dryShelfUtilization = dryCount > 0 ? drySum / dryCount : 0f;
            data.fridgeUtilization = fridgeCount > 0 ? fridgeSum / fridgeCount : 0f;
            data.packagingUtilization = packCount > 0 ? packSum / packCount : 0f;
            return data;
        }

        public string ExportJson()
        {
            var payload = new SupplyChainSavePayload
            {
                totalProcurementSpend = supplierManager != null ? supplierManager.TotalProcurementSpend : 0,
                totalDiscountsSaved = supplierManager != null ? supplierManager.TotalDiscountsSaved : 0,
                spoiledUnitsTotal = inventory != null ? inventory.SpoiledUnitsTotal : 0f,
                spoiledValueLossTotal = inventory != null ? inventory.SpoiledValueLossTotal : 0
            };
            if (inventory != null) payload.batches.AddRange(inventory.Batches);
            if (supplierManager != null) payload.recentOrders.AddRange(supplierManager.History);
            return JsonUtility.ToJson(payload, true);
        }
    }
}`,
  },
];
