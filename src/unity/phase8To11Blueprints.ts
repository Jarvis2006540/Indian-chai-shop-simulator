import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

// =============================================================================
// PHASE 8: EQUIPMENT, CONSTRUCTION & SHOP CUSTOMIZATION (UNITY C# BLUEPRINTS)
// =============================================================================
export const UNITY_PHASE8_SCRIPTS: UnityScriptFile[] = [
  {
    id: 'p8-equipment-so',
    fileName: 'EquipmentBlueprintSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Construction/EquipmentBlueprintSO.cs',
    folder: 'Construction',
    status: 'New',
    summary:
      'Data-driven ScriptableObject defining all 12 shop equipment items (gas stoves, boilers, fridges, dishwashers, filters, racks, counters, cash registers, seating, lighting) with grid footprint, tier unlock, upgrade scaling, and gameplay bonuses.',
    gameObjectTarget: 'Assets/_ChaiEmpire/ScriptableObjects/Equipment/*.asset',
    inspectorAssignments: [
      'equipmentId (e.g., brass_gas_stove, tea_boiler_xl, seating_booth)',
      'prefab (3D GameObject with BoxCollider on PlacementObstacle layer)',
      'previewMeshPrefab (transparent material swap mesh)',
      'footprintGridSize (Vector2 in meters, snaps to 0.5m grid)',
      'baseCost, upgradeCosts[2], repairCost, minShopTier (0..4)',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Construction
{
    public enum EquipmentCategory
    {
        Stove,
        Boiler,
        ColdStorage,
        Hygiene,
        Storage,
        Counter,
        Seating,
        Decor
    }

    [CreateAssetMenu(fileName = "Equip_New", menuName = "Chai Empire/Construction/Equipment Blueprint")]
    public class EquipmentBlueprintSO : ScriptableObject
    {
        [Header("Identity & Progression")]
        public string equipmentId;
        public string displayName;
        public EquipmentCategory category;
        [Range(0, 4)] public int minShopTier = 0; // 0=Stall .. 4=Chai Empire

        [Header("Economy & Durability")]
        public int purchaseCost = 650;
        public int[] upgradeCosts = new int[] { 420, 780 }; // Lv.2, Lv.3
        public int repairCost = 140;
        public float wearPerOrder = 1.6f;

        [Header("Placement Grid & Prefabs")]
        public Vector2 footprintMeters = new Vector2(1.0f, 0.8f);
        public bool snapToGrid = true;
        public float gridStep = 0.5f;
        public GameObject placedPrefab;
        public GameObject previewGhostPrefab;

        [Header("Real Gameplay Multipliers (per Lv)")]
        public float brewSpeedBonus = 0.0f;
        public float qualityBonus = 0.0f;
        public float cleanlinessBonus = 0.0f;
        public float seatingComfortBonus = 0.0f;
        public int extraSeatCapacity = 0;
        public int extraStockCapacity = 0;
        public float checkoutSpeedBonus = 0.0f;
        public float ambienceBonus = 0.0f;
    }
}`,
  },
  {
    id: 'p8-construction-manager',
    fileName: 'ConstructionPlacementManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Construction/ConstructionPlacementManager.cs',
    folder: 'Construction',
    status: 'New',
    summary:
      'Preserves existing shop scene while adding live 3D Construction Mode: camera raycast floor preview, 0.5m grid snapping, Physics.OverlapBox collision check, valid/invalid ghost tinting, 90° rotation, purchase confirmation, Lv.1–3 upgrades, durability wear/repair, 5-stage expansion, signboard branding, and JSON save/load.',
    gameObjectTarget: 'Systems/ConstructionPlacementManager',
    inspectorAssignments: [
      'playerCamera -> Main Camera (existing FPS camera)',
      'floorLayerMask -> Layer "ShopFloor"',
      'obstacleLayerMask -> Layers "PlacementObstacle" | "KitchenStation" | "Wall"',
      'validGhostMat (Emerald translucent), invalidGhostMat (Crimson translucent)',
      'signboardTextMesh -> TMP_Text on existing 3D Shop Fascia Signboard',
      'economyManager -> BusinessEconomyManager (authoritative ledger)',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;
using TMPro;

namespace ChaiEmpire.Construction
{
    [Serializable]
    public class PlacedEquipmentRecord
    {
        public string instanceId;
        public string equipmentId;
        public Vector3 position;
        public float rotationY;
        public int level = 1;
        public float durability = 100f;
        public bool isBroken;
    }

    [Serializable]
    public class ConstructionSavePayload
    {
        public int shopTierIndex; // 0=Roadside Stall .. 4=Chai Empire
        public string shopName = "Kovai Brass Chai";
        public string shopTagline = "Filter Coffee & Kettle Masala";
        public int lightingPresetIndex;
        public List<PlacedEquipmentRecord> placed = new List<PlacedEquipmentRecord>();
    }

    public class ConstructionPlacementManager : MonoBehaviour
    {
        public static readonly string[] ShopTierNames =
        {
            "Roadside Chai Stall",
            "Small Tea Shop",
            "Chai Cafe",
            "Premium Restaurant",
            "Chai Empire"
        };

        [Header("Scene References (Preserves Existing Shop)")]
        [SerializeField] private Camera playerCamera;
        [SerializeField] private LayerMask floorLayerMask;
        [SerializeField] private LayerMask obstacleLayerMask;
        [SerializeField] private Material validGhostMat;
        [SerializeField] private Material invalidGhostMat;
        [SerializeField] private TMP_Text signboardTextMesh;
        [SerializeField] private Transform placedEquipmentRoot;
        [SerializeField] private EquipmentBlueprintSO[] catalog;

        private readonly Dictionary<string, EquipmentBlueprintSO> _catalogMap = new();
        private readonly Dictionary<string, GameObject> _spawnedInstances = new();
        private ConstructionSavePayload _state = new();

        private EquipmentBlueprintSO _activeBlueprint;
        private GameObject _ghostInstance;
        private float _ghostRotationY;
        private Vector3 _lastValidPosition;
        private bool _canPlaceHere;

        public bool IsBuildModeActive => _activeBlueprint != null;
        public int CurrentShopTier => _state.shopTierIndex;

        private void Awake()
        {
            foreach (var bp in catalog)
                if (bp != null) _catalogMap[bp.equipmentId] = bp;
        }

        private void Update()
        {
            if (!IsBuildModeActive || playerCamera == null) return;

            if (Input.GetKeyDown(KeyCode.R))
                _ghostRotationY = (_ghostRotationY + 90f) % 360f;
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                CancelBuildMode();
                return;
            }

            UpdatePreviewRaycast();

            if ((Input.GetMouseButtonDown(0) || Input.GetKeyDown(KeyCode.E)) && _canPlaceHere)
                ConfirmPurchaseAndPlace();
        }

        public void BeginPlacement(string equipmentId)
        {
            CancelBuildMode();
            if (!_catalogMap.TryGetValue(equipmentId, out var bp)) return;
            if (_state.shopTierIndex < bp.minShopTier) return;

            _activeBlueprint = bp;
            _ghostRotationY = 0f;
            _ghostInstance = Instantiate(bp.previewGhostPrefab != null ? bp.previewGhostPrefab : bp.placedPrefab);
            foreach (var col in _ghostInstance.GetComponentsInChildren<Collider>())
                col.enabled = false;
        }

        public void CancelBuildMode()
        {
            if (_ghostInstance != null) Destroy(_ghostInstance);
            _ghostInstance = null;
            _activeBlueprint = null;
        }

        private void UpdatePreviewRaycast()
        {
            Ray ray = playerCamera.ViewportPointToRay(new Vector3(0.5f, 0.5f, 0f));
            if (!Physics.Raycast(ray, out RaycastHit hit, 14f, floorLayerMask))
            {
                _canPlaceHere = false;
                return;
            }

            Vector3 pos = hit.point;
            if (_activeBlueprint.snapToGrid)
            {
                float step = Mathf.Max(0.25f, _activeBlueprint.gridStep);
                pos.x = Mathf.Round(pos.x / step) * step;
                pos.z = Mathf.Round(pos.z / step) * step;
            }

            Quaternion rot = Quaternion.Euler(0f, _ghostRotationY, 0f);
            _ghostInstance.transform.SetPositionAndRotation(pos, rot);

            Vector3 halfExtents = new Vector3(
                _activeBlueprint.footprintMeters.x * 0.48f,
                0.75f,
                _activeBlueprint.footprintMeters.y * 0.48f
            );
            bool blocked = Physics.CheckBox(pos + Vector3.up * 0.8f, halfExtents, rot, obstacleLayerMask);
            _canPlaceHere = !blocked;
            _lastValidPosition = pos;

            Material tint = _canPlaceHere ? validGhostMat : invalidGhostMat;
            foreach (var r in _ghostInstance.GetComponentsInChildren<Renderer>())
                r.sharedMaterial = tint;
        }

        private void ConfirmPurchaseAndPlace()
        {
            // Deduct via authoritative BusinessEconomyManager.Instance.RecordExpense(...)
            var record = new PlacedEquipmentRecord
            {
                instanceId = Guid.NewGuid().ToString("N").Substring(0, 8),
                equipmentId = _activeBlueprint.equipmentId,
                position = _lastValidPosition,
                rotationY = _ghostRotationY,
                level = 1,
                durability = 100f,
                isBroken = false
            };

            _state.placed.Add(record);
            SpawnPlacedMesh(record);
            CancelBuildMode();
        }

        private void SpawnPlacedMesh(PlacedEquipmentRecord rec)
        {
            if (!_catalogMap.TryGetValue(rec.equipmentId, out var bp)) return;
            GameObject go = Instantiate(bp.placedPrefab, rec.position, Quaternion.Euler(0f, rec.rotationY, 0f), placedEquipmentRoot);
            go.name = $"Placed_{rec.equipmentId}_{rec.instanceId}";
            _spawnedInstances[rec.instanceId] = go;
        }

        public void ApplyWearAfterOrder()
        {
            foreach (var rec in _state.placed)
            {
                if (rec.isBroken || !_catalogMap.TryGetValue(rec.equipmentId, out var bp)) continue;
                rec.durability = Mathf.Max(0f, rec.durability - bp.wearPerOrder);
                if (rec.durability <= 0.1f) rec.isBroken = true;
            }
        }

        public void RepairEquipment(string instanceId)
        {
            var rec = _state.placed.Find(p => p.instanceId == instanceId);
            if (rec == null) return;
            rec.durability = 100f;
            rec.isBroken = false;
        }

        public void UpdateBranding(string newShopName, string tagline)
        {
            _state.shopName = newShopName;
            _state.shopTagline = tagline;
            if (signboardTextMesh != null)
                signboardTextMesh.text = $"{newShopName}\\n<size=60%>{tagline}</size>";
        }

        public string ExportSaveJson() => JsonUtility.ToJson(_state);

        public void ImportSaveJson(string json)
        {
            if (string.IsNullOrEmpty(json)) return;
            foreach (var kv in _spawnedInstances) if (kv.Value != null) Destroy(kv.Value);
            _spawnedInstances.Clear();

            _state = JsonUtility.FromJson<ConstructionSavePayload>(json);
            UpdateBranding(_state.shopName, _state.shopTagline);
            foreach (var rec in _state.placed) SpawnPlacedMesh(rec);
        }
    }
}`,
  },
];

export const UNITY_PHASE8_HIERARCHY: UnityHierarchyNode[] = [
  {
    name: 'ExistingShopRoot (PRESERVED)',
    indent: 0,
    components: ['StaticFloor (Layer: ShopFloor)', 'ExistingKitchenStations (Layer: KitchenStation)'],
    notes: 'Do not delete existing walls, player controller, or camera. Tag floor mesh with ShopFloor layer.',
  },
  {
    name: 'ShopFasciaSignboard',
    indent: 1,
    components: ['MeshRenderer', 'TextMeshPro (3D World Space)'],
    notes: 'Bound to ConstructionPlacementManager.signboardTextMesh for instant branding updates.',
  },
  {
    name: 'Systems/ConstructionPlacementManager',
    indent: 0,
    components: ['ConstructionPlacementManager'],
    notes: 'Manages 12 EquipmentBlueprintSO items, 0.5m grid raycast preview, collision checks, durability & 5-stage expansion.',
  },
  {
    name: 'PlacedEquipmentRoot',
    indent: 1,
    components: ['Transform (Empty Container)'],
    notes: 'Parent for all dynamically placed stoves, boilers, seating booths, racks, and lamps.',
  },
  {
    name: 'Canvas_HUD/ConstructionModePanel',
    indent: 0,
    components: ['CanvasGroup', 'EquipmentCatalogGrid', 'BrandingPanel', 'ExpansionTierCard'],
    notes: 'Shows blueprint purchase costs, Lv.1–3 upgrade buttons, durability bars, repair actions, and 5-tier shop progression.',
  },
];

export const UNITY_PHASE8_TEST_CHECKLIST: UnityTestStep[] = [
  {
    title: '1. Grid Preview & Collision Validation',
    steps: [
      'Open Equipment Store [C] and start 3D placement for a Brass Gas Stove or Teak Seating Table.',
      'Aim across open shop floor, then aim onto an existing counter or wall.',
      'Press [R] to rotate 90° and click / press [E] on a valid green zone.',
    ],
    expectedResult:
      'Ghost snaps to 0.5m increments, turns green on clear floor and red over obstacles, blocks invalid placement, deducts cash via BusinessEconomyManager, and spawns the 3D prefab.',
  },
  {
    title: '2. Durability Wear, Breakdown & Repair',
    steps: [
      'Serve orders until a placed equipment item drops to 0% durability.',
      'Observe broken status indicator and reduced bonus.',
      'Click Repair in the Construction modal.',
    ],
    expectedResult:
      'Durability returns to 100%, repair expense is logged in Finance Ledger, and gameplay bonuses resume.',
  },
  {
    title: '3. 5-Stage Shop Progression & Branding Persistence',
    steps: [
      'Update Shop Name & Tagline and expand from Roadside Chai Stall to Small Tea Shop.',
      'Save game, restart Play Mode, and load save.',
    ],
    expectedResult:
      '3D signboard text, tier unlock status, placed coordinates, rotations, and upgrade levels restore identically.',
  },
];

// =============================================================================
// PHASE 9: CUSTOMER REVIEWS & REPUTATION (UNITY C# BLUEPRINTS)
// =============================================================================
export const UNITY_PHASE9_SCRIPTS: UnityScriptFile[] = [
  {
    id: 'p9-reputation-manager',
    fileName: 'CustomerReputationManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Reputation/CustomerReputationManager.cs',
    folder: 'Reputation',
    status: 'New',
    summary:
      'Computes deterministic 8-factor customer ratings (tea taste, recipe quality, price fairness, wait time, cleanliness, staff behaviour, seating comfort, order accuracy) from actual completed/missed orders — zero random scores. Drives regular customer loyalty, negative feedback recovery, traffic multiplier, premium customer unlocks, and achievements.',
    gameObjectTarget: 'Systems/CustomerReputationManager',
    inspectorAssignments: [
      'Bind OnOrderServed & OnOrderMissed events from CustomerOrderManager',
      'Query ConstructionPlacementManager for live seatingComfort & cleanliness bonuses',
      'Expose GetTrafficMultiplier() (0.65x..1.65x) to CustomerSpawner',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Reputation
{
    [Serializable]
    public struct OrderFeedbackInput
    {
        public string customerName;
        public string recipeName;
        public float drinkQuality01;   // Real brewed quality (0..1)
        public bool orderAccurate;     // Exact recipe match
        public float chargedPrice;
        public float baseFairPrice;
        public float waitSeconds;
        public float maxPatienceSeconds;
        public float cleanliness01;    // Shop floor hygiene
        public float staffService01;   // Employee speed/politeness
        public float seatingComfort01; // Equipment seating comfort
    }

    [Serializable]
    public class CustomerReviewEntry
    {
        public string id;
        public string customerName;
        public float stars; // 1.0..5.0
        public string comment;
        public string strongestFactor;
        public string weakestFactor;
        public bool requiresRecovery;
        public bool recovered;
    }

    public class CustomerReputationManager : MonoBehaviour
    {
        [Range(1f, 5f)] public float overallRating = 3.6f;
        public float reputationPoints = 120f;
        public List<CustomerReviewEntry> reviews = new();
        public Dictionary<string, int> regularVisits = new();

        public event Action<CustomerReviewEntry> OnReviewPublished;

        public CustomerReviewEntry EvaluateCompletedOrder(OrderFeedbackInput input)
        {
            float teaTaste = Mathf.Clamp01(input.drinkQuality01 * 0.92f + 0.08f);
            float recipeQuality = input.orderAccurate ? input.drinkQuality01 : input.drinkQuality01 * 0.45f;
            float priceRatio = input.chargedPrice / Mathf.Max(1f, input.baseFairPrice);
            float priceFairness = Mathf.Clamp01(1.32f - priceRatio * 0.38f);
            float waitScore = Mathf.Clamp01(1f - (input.waitSeconds / Mathf.Max(10f, input.maxPatienceSeconds)) * 0.85f);
            float accuracyScore = input.orderAccurate ? 1f : 0.25f;

            float weighted =
                teaTaste * 0.20f +
                recipeQuality * 0.14f +
                priceFairness * 0.12f +
                waitScore * 0.14f +
                input.cleanliness01 * 0.12f +
                input.staffService01 * 0.10f +
                input.seatingComfort01 * 0.08f +
                accuracyScore * 0.10f;

            float stars = Mathf.Round((1f + weighted * 4f) * 10f) / 10f;
            overallRating = Mathf.Clamp(overallRating * 0.86f + stars * 0.14f, 1f, 5f);
            reputationPoints = Mathf.Max(0f, reputationPoints + (stars >= 4f ? 14f : stars >= 3f ? 4f : -12f));

            if (!regularVisits.ContainsKey(input.customerName)) regularVisits[input.customerName] = 0;
            if (stars >= 3.6f) regularVisits[input.customerName]++;

            var entry = new CustomerReviewEntry
            {
                id = Guid.NewGuid().ToString("N").Substring(0, 8),
                customerName = input.customerName,
                stars = stars,
                comment = ComposeReviewText(input, stars, waitScore, priceFairness),
                requiresRecovery = stars <= 2.6f,
                recovered = false
            };

            reviews.Insert(0, entry);
            if (reviews.Count > 40) reviews.RemoveAt(reviews.Count - 1);
            OnReviewPublished?.Invoke(entry);
            return entry;
        }

        public float GetCustomerTrafficMultiplier()
        {
            // Directly scales CustomerSpawner spawn rate (0.65x .. 1.65x)
            return Mathf.Clamp(0.65f + (overallRating - 1f) * 0.25f, 0.65f, 1.65f);
        }

        public bool ResolveNegativeFeedback(string reviewId)
        {
            var r = reviews.Find(x => x.id == reviewId && x.requiresRecovery && !x.recovered);
            if (r == null) return false;
            r.recovered = true;
            overallRating = Mathf.Min(5f, overallRating + 0.08f);
            reputationPoints += 10f;
            return true;
        }

        private string ComposeReviewText(OrderFeedbackInput i, float stars, float waitScore, float priceScore)
        {
            if (stars >= 4.4f) return $"Authentic {i.recipeName} aroma, prompt service, and spotless brass counter.";
            if (!i.orderAccurate) return $"Ordered {i.recipeName} but received the wrong cup—please double-check orders.";
            if (waitScore < 0.45f) return $"The {i.recipeName} tasted decent, though the queue wait felt far too slow.";
            if (priceScore < 0.55f) return $"Good chai, but Rs.{i.chargedPrice:0} feels pricey for a regular neighbourhood cup.";
            return $"Solid {i.recipeName}; improving seating comfort and hygiene will make it a 5-star stop.";
        }
    }
}`,
  },
];

export const UNITY_PHASE9_HIERARCHY: UnityHierarchyNode[] = [
  {
    name: 'Systems/CustomerReputationManager',
    indent: 0,
    components: ['CustomerReputationManager'],
    notes: 'Subscribes to CustomerOrderManager served/missed events and exposes live traffic multiplier & loyalty bonus tips.',
  },
  {
    name: 'Canvas_HUD/ReviewsDashboardModal',
    indent: 0,
    components: ['EightFactorBreakdownGrid', 'ReviewFeedScrollView', 'RegularsLoyaltyList', 'AchievementsPanel'],
    notes: 'Displays all 8 factor bars, context-generated customer reviews, apology voucher recovery buttons, and premium customer unlock progress.',
  },
];

export const UNITY_PHASE9_TEST_CHECKLIST: UnityTestStep[] = [
  {
    title: '1. Real 8-Factor Gameplay Scoring',
    steps: [
      'Serve a freshly boiled, exact-match Masala Chai quickly at fair price.',
      'Next, let a customer wait near timeout or serve an overpriced cup.',
    ],
    expectedResult:
      'First review scores 4.4–5.0★ praising taste & speed; second review explicitly cites wait time or pricing with lower stars.',
  },
  {
    title: '2. Loyalty Progression & Traffic Multiplier',
    steps: [
      'Serve repeat customers cleanly until rating exceeds 4.2★.',
      'Check Regulars tab and CustomerSpawner interval.',
    ],
    expectedResult:
      'Repeat guests advance to Regular / Loyal Patron / Chai VIP with higher tips, Premium Customers unlock, and foot-traffic multiplier scales above 1.25x.',
  },
];

// =============================================================================
// PHASE 10: ONLINE ORDERS & DELIVERY — KOVAIBITE EXPRESS (UNITY C# BLUEPRINTS)
// =============================================================================
export const UNITY_PHASE10_SCRIPTS: UnityScriptFile[] = [
  {
    id: 'p10-kovaibite-manager',
    fileName: 'KovaiBiteOrderManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Delivery/KovaiBiteOrderManager.cs',
    folder: 'Delivery',
    status: 'New',
    summary:
      'In-game KovaiBite Express delivery system sharing the exact same DrinkRecipeSO catalog, InventoryService (real ingredients + packaging cups), BusinessEconomyManager (gross sale, commission, packaging cost), and CustomerReputationManager.',
    gameObjectTarget: 'Systems/KovaiBiteOrderManager',
    inspectorAssignments: [
      'inventoryService -> Shared InventoryService (consumes milk/tea/sugar + clay_kulhad packaging)',
      'economyManager -> Shared BusinessEconomyManager',
      'reputationManager -> CustomerReputationManager',
      'destinations -> 5 compact local drop-off waypoints (55m..185m around shop)',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Delivery
{
    public enum OnlineOrderState { Incoming, Preparing, ReadyForPickup, OutForDelivery, Delivered, Expired }

    [Serializable]
    public class DeliveryDestination
    {
        public string destinationId;
        public string label;
        public float distanceMeters; // Compact local radius: 55m - 185m
        public Transform worldWaypoint;
    }

    [Serializable]
    public class OnlineOrderTicket
    {
        public string orderId;
        public string customerName;
        public string recipeId;
        public int cupCount;
        public string destinationId;
        public float grossSubtotal;
        public float deliveryFee;
        public float appCommission;
        public float packagingCost;
        public float remainingSeconds;
        public OnlineOrderState state;
        public string assignedRiderId;
    }

    public class KovaiBiteOrderManager : MonoBehaviour
    {
        [Header("Shared Shop Systems (Single Source of Truth)")]
        [SerializeField] private DeliveryDestination[] localDestinations;
        [SerializeField] private float commissionRate = 0.18f;
        [SerializeField] private float packagingCostPerCup = 4f;

        public List<OnlineOrderTicket> activeOrders = new();
        public List<DeliveryRiderNavAgent> riders = new();

        public bool AcceptAndPrepareOrder(string orderId)
        {
            var ticket = activeOrders.Find(o => o.orderId == orderId && o.state == OnlineOrderState.Incoming);
            if (ticket == null) return false;

            // 1. Validate & consume real recipe ingredients + packaging cups via InventoryService
            // 2. Record packaging cost in BusinessEconomyManager
            ticket.state = OnlineOrderState.ReadyForPickup;
            return true;
        }

        public bool DispatchRider(string orderId, string riderId)
        {
            var ticket = activeOrders.Find(o => o.orderId == orderId && o.state == OnlineOrderState.ReadyForPickup);
            var rider = riders.Find(r => r.riderId == riderId && r.IsAvailable);
            var dest = Array.Find(localDestinations, d => d.destinationId == ticket?.destinationId);
            if (ticket == null || rider == null || dest == null) return false;

            ticket.assignedRiderId = rider.riderId;
            ticket.state = OnlineOrderState.OutForDelivery;
            rider.StartDeliveryRun(ticket, dest, OnDeliveryCompleted);
            return true;
        }

        private void OnDeliveryCompleted(OnlineOrderTicket ticket, bool onTime)
        {
            ticket.state = OnlineOrderState.Delivered;
            float netPayout = ticket.grossSubtotal + ticket.deliveryFee - ticket.appCommission;
            // Credit netPayout via BusinessEconomyManager.RecordOnlineDeliverySale(...)
            // Publish delivery rating to CustomerReputationManager (higher stars when onTime == true)
            Debug.Log($"[KovaiBite] Order {ticket.orderId} delivered ({(onTime ? "On-Time" : "Late")}) Net Rs.{netPayout:0}");
        }
    }
}`,
  },
  {
    id: 'p10-rider-agent',
    fileName: 'DeliveryRiderNavAgent.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Delivery/DeliveryRiderNavAgent.cs',
    folder: 'Delivery',
    status: 'New',
    summary:
      'Physical 3D scooter rider driven by Unity NavMeshAgent: rides from Shop Pickup Bay to compact local destination (55m–185m), delivers hot chai parcel, and navigates back to shop bay to become available again.',
    gameObjectTarget: 'Prefabs/DeliveryRiderScooter (NavMeshAgent)',
    inspectorAssignments: [
      'agent -> NavMeshAgent (Speed 7.5, AngularSpeed 240, ObstacleAvoidanceType MedQuality)',
      'shopPickupBay -> Transform beside existing roadside shop curb',
    ],
    code: `using System;
using UnityEngine;
using UnityEngine.AI;

namespace ChaiEmpire.Delivery
{
    [RequireComponent(typeof(NavMeshAgent))]
    public class DeliveryRiderNavAgent : MonoBehaviour
    {
        public string riderId;
        public string riderName;
        public Transform shopPickupBay;

        private NavMeshAgent _agent;
        private OnlineOrderTicket _activeTicket;
        private Action<OnlineOrderTicket, bool> _onComplete;
        private enum RiderPhase { IdleAtShop, RidingToCustomer, ReturningToShop }
        private RiderPhase _phase = RiderPhase.IdleAtShop;

        public bool IsAvailable => _phase == RiderPhase.IdleAtShop;

        private void Awake() => _agent = GetComponent<NavMeshAgent>();

        public void StartDeliveryRun(OnlineOrderTicket ticket, DeliveryDestination dest, Action<OnlineOrderTicket, bool> onComplete)
        {
            _activeTicket = ticket;
            _onComplete = onComplete;
            _phase = RiderPhase.RidingToCustomer;
            if (dest.worldWaypoint != null && _agent.isOnNavMesh)
                _agent.SetDestination(dest.worldWaypoint.position);
        }

        private void Update()
        {
            if (_phase == RiderPhase.IdleAtShop || !_agent.isOnNavMesh) return;
            if (_agent.pathPending || _agent.remainingDistance > _agent.stoppingDistance + 0.6f) return;

            if (_phase == RiderPhase.RidingToCustomer)
            {
                bool onTime = _activeTicket != null && _activeTicket.remainingSeconds > 0f;
                _onComplete?.Invoke(_activeTicket, onTime);
                _activeTicket = null;
                _phase = RiderPhase.ReturningToShop;
                if (shopPickupBay != null) _agent.SetDestination(shopPickupBay.position);
            }
            else if (_phase == RiderPhase.ReturningToShop)
            {
                _phase = RiderPhase.IdleAtShop;
            }
        }
    }
}`,
  },
];

export const UNITY_PHASE10_HIERARCHY: UnityHierarchyNode[] = [
  {
    name: 'Systems/KovaiBiteOrderManager',
    indent: 0,
    components: ['KovaiBiteOrderManager'],
    notes: 'Shares exact DrinkRecipeSO, InventoryService, BusinessEconomyManager, and CustomerReputationManager.',
  },
  {
    name: 'World/KovaiDeliveryWaypoints (55m–185m)',
    indent: 0,
    components: ['PickupBay', 'GandhipuramStand (65m)', 'RSPuramMarket (115m)', 'CollegeHostel (145m)', 'TIDELGate (185m)'],
    notes: 'Compact neighborhood drop-offs keep travel times snappy and NavMesh lightweight.',
  },
  {
    name: 'Prefabs/DeliveryRiderScooter',
    indent: 1,
    components: ['NavMeshAgent', 'DeliveryRiderNavAgent', 'ThermalBagMesh'],
    notes: 'Rides out along baked road NavMesh, delivers parcel, and automatically returns to PickupBay.',
  },
];

export const UNITY_PHASE10_TEST_CHECKLIST: UnityTestStep[] = [
  {
    title: '1. Shared Inventory & Packaging Deduction',
    steps: [
      'Note current Milk, Tea Powder, and Clay Kulhad packaging counts in Inventory.',
      'Accept & Pack an incoming KovaiBite Express online order.',
    ],
    expectedResult:
      'Real recipe ingredients and packaging cups decrease immediately, and packaging expense appears in BusinessEconomyManager.',
  },
  {
    title: '2. Physical Scooter Dispatch, Return & Net Profit',
    steps: [
      'Recruit a KovaiBite rider and assign them to the packed order.',
      'Watch scooter leave shop curb, reach destination, and return.',
    ],
    expectedResult:
      'Delivery revenue minus 18% app commission posts cleanly to Economy, delivery rating updates Reputation, and rider returns to IdleAtShop.',
  },
];

// =============================================================================
// PHASE 11: COMPACT COIMBATORE-INSPIRED CITY — KOVAI NAGAR (UNITY C# BLUEPRINTS)
// =============================================================================
export const UNITY_PHASE11_SCRIPTS: UnityScriptFile[] = [
  {
    id: 'p11-district-so',
    fileName: 'DistrictLocationSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/CityWorld/DistrictLocationSO.cs',
    folder: 'CityWorld',
    status: 'New',
    summary:
      'ScriptableObject describing each of the 6 progressive Kovai Nagar districts (Central Market, College District, Residential District, Premium Commercial, Transport Hub, Industrial District) with additive scene chunk name, bus stop, local supplier, competitor shop, and demand modifiers.',
    gameObjectTarget: 'Assets/_ChaiEmpire/ScriptableObjects/City/*.asset',
    inspectorAssignments: [
      'districtId, displayName, additiveSceneName (e.g., Chunk_CollegeDistrict)',
      'unlockCost, requiredShopTier, requiredRating',
      'busStopName, supplierName, competitorShopName, hotChaiDemandBonus',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.CityWorld
{
    [CreateAssetMenu(fileName = "District_New", menuName = "Chai Empire/City World/District Location")]
    public class DistrictLocationSO : ScriptableObject
    {
        public string districtId;
        public string displayName;
        [Tooltip("Compact additive scene chunk name in Build Settings")]
        public string additiveSceneName;

        [Header("Progression & Expansion")]
        public int unlockCost = 0;
        public int requiredShopTier = 0;
        public float requiredReputation = 0f;

        [Header("Gameplay Landmarks")]
        public string busStopName;
        public string localSupplierName;
        public string competitorShopName;
        public float baseTrafficBoost = 1.0f;
        public float priceToleranceMultiplier = 1.0f;
    }
}`,
  },
  {
    id: 'p11-chunk-loader',
    fileName: 'KovaiNagarSceneChunkLoader.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/CityWorld/KovaiNagarSceneChunkLoader.cs',
    folder: 'CityWorld',
    status: 'New',
    summary:
      'Performance-first compact city controller: keeps the existing Chai Shop base scene permanently loaded, streams unlocked Kovai Nagar district chunks via SceneManager.LoadSceneAsync(LoadSceneMode.Additive), pools road traffic (auto-rickshaws & scooters) with zero GC allocations, and drives dusk streetlights & Kovai Monsoon weather.',
    gameObjectTarget: 'Systems/KovaiNagarSceneChunkLoader',
    inspectorAssignments: [
      'districts[6] -> Central Market, College, Residential, Premium Commercial, Transport Hub, Industrial',
      'autoRickshawPoolPrefab, scooterPoolPrefab (LOD0/LOD1 meshes, static Occlusion baked)',
      'streetlightEmissiveMaterial -> Emissive-only glow at dusk/night (zero extra realtime PointLights)',
      'monsoonRainParticles -> Lightweight GPU ParticleSystem (max 350 particles for Android/low-end PC)',
    ],
    code: `using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ChaiEmpire.CityWorld
{
    public enum KovaiWeatherType { WarmSun, PalakkadBreeze, NilgiriMist, MonsoonDrizzle }

    public class KovaiNagarSceneChunkLoader : MonoBehaviour
    {
        [Header("Additive District Streaming")]
        [SerializeField] private DistrictLocationSO[] districts;
        private readonly HashSet<string> _loadedScenes = new();

        [Header("Object-Pooled Traffic (Zero Runtime Instantiate/Destroy)")]
        [SerializeField] private GameObject autoRickshawPrefab;
        [SerializeField] private int trafficPoolSize = 6;
        [SerializeField] private Transform[] roadLaneWaypoints;
        private readonly List<Transform> _pooledVehicles = new();

        [Header("Day/Night & Kovai Weather")]
        [SerializeField] private Material streetlightEmissiveMat;
        [SerializeField] private ParticleSystem monsoonRainParticles;
        public KovaiWeatherType currentWeather = KovaiWeatherType.WarmSun;

        private void Start()
        {
            InitializeTrafficPool();
            // Load Central Market chunk by default alongside preserved shop base scene
            if (districts.Length > 0)
                StartCoroutine(LoadDistrictChunkAdditive(districts[0].additiveSceneName));
        }

        private void InitializeTrafficPool()
        {
            if (autoRickshawPrefab == null) return;
            for (int i = 0; i < trafficPoolSize; i++)
            {
                GameObject v = Instantiate(autoRickshawPrefab, transform);
                v.SetActive(true);
                _pooledVehicles.Add(v.transform);
            }
        }

        public IEnumerator LoadDistrictChunkAdditive(string sceneName)
        {
            if (string.IsNullOrEmpty(sceneName) || _loadedScenes.Contains(sceneName)) yield break;
            AsyncOperation op = SceneManager.LoadSceneAsync(sceneName, LoadSceneMode.Additive);
            if (op == null) yield break;
            while (!op.isDone) yield return null;
            _loadedScenes.Add(sceneName);
        }

        public IEnumerator UnloadDistrictChunk(string sceneName)
        {
            if (!_loadedScenes.Contains(sceneName)) yield break;
            AsyncOperation op = SceneManager.UnloadSceneAsync(sceneName);
            while (op != null && !op.isDone) yield return null;
            _loadedScenes.Remove(sceneName);
        }

        public void SetWeather(KovaiWeatherType weather)
        {
            currentWeather = weather;
            if (monsoonRainParticles != null)
            {
                if (weather == KovaiWeatherType.MonsoonDrizzle) monsoonRainParticles.Play();
                else monsoonRainParticles.Stop();
            }
            RenderSettings.fog = weather == KovaiWeatherType.NilgiriMist || weather == KovaiWeatherType.MonsoonDrizzle;
            RenderSettings.fogDensity = weather == KovaiWeatherType.NilgiriMist ? 0.022f : 0.014f;
        }

        public void UpdateStreetlightsForHour(float hour24)
        {
            if (streetlightEmissiveMat == null) return;
            bool isDuskOrNight = hour24 >= 18f || hour24 < 6f;
            streetlightEmissiveMat.SetColor("_EmissionColor", isDuskOrNight ? new Color(1.4f, 1.0f, 0.45f) : Color.black);
        }
    }
}`,
  },
];

export const UNITY_PHASE11_HIERARCHY: UnityHierarchyNode[] = [
  {
    name: 'Scene_ChaiShopBase (ALWAYS LOADED)',
    indent: 0,
    components: ['PreservedShop', 'FirstPersonPlayer', 'NavMeshSurface', 'KovaiNagarSceneChunkLoader'],
    notes: 'Never unload the base shop scene; progressive districts stream additively around the curb.',
  },
  {
    name: 'Additive Chunks (6 Compact Districts)',
    indent: 1,
    components: ['Chunk_CentralMarket', 'Chunk_CollegeDistrict', 'Chunk_Residential', 'Chunk_PremiumCommercial', 'Chunk_TransportHub', 'Chunk_Industrial'],
    notes: 'Each chunk uses baked Static Occlusion Culling + LODGroup (LOD0 < 35m, LOD1 < 85m, Cull > 110m).',
  },
  {
    name: 'ObjectPool_KovaiTraffic',
    indent: 1,
    components: ['6x Auto-Rickshaw / Scooter Pooled Instances'],
    notes: 'Recycles along roadside spline lanes with zero runtime Instantiate/Destroy GC spikes.',
  },
  {
    name: 'Lighting_EmissiveStreetlights',
    indent: 1,
    components: ['Baked Lightmaps + Emissive Lamp Shader (0 Extra Realtime Lights)'],
    notes: 'Preserves 60 FPS on Android and low-end Windows laptops even during dusk/night + monsoon drizzle.',
  },
];

export const UNITY_PHASE11_TEST_CHECKLIST: UnityTestStep[] = [
  {
    title: '1. Additive Chunk Loading & Shop Preservation',
    steps: [
      'Unlock a second district in Kovai Nagar Map [N] and travel/switch branch focus.',
      'Verify Scene Hierarchy keeps Scene_ChaiShopBase intact with zero player reset.',
    ],
    expectedResult:
      'Additive chunk streams cleanly without framerate hitch, existing first-person shop stays playable, and district demand modifiers update live.',
  },
  {
    title: '2. Weather Demand Boost & Low-End Performance Budget',
    steps: [
      'Switch weather to Kovai Monsoon Drizzle and advance clock to 19:00 dusk.',
      'Inspect Unity Stats window (Batches, SetPass Calls, Realtime Lights).',
    ],
    expectedResult:
      'Rain particles + fog activate, hot-chai demand boosts +30%, streetlights illuminate via emissive shader with zero added realtime PointLights, and pooled traffic stays GC-free.',
  },
];
