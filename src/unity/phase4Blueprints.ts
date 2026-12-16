import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

export interface UnityNavMeshStep {
  step: string;
  packagePath: string;
  details: string;
  compatibilityNote: string;
}

export interface UnityCustomerAnimatorHook {
  parameter: string;
  type: 'Float' | 'Bool' | 'Trigger';
  usage: string;
}

export const UNITY_PHASE4_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p4_archetype_so',
    fileName: 'CustomerArchetypeSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Customers/CustomerArchetypeSO.cs',
    folder: 'Customers/Data',
    status: 'New',
    summary:
      'Data-driven ScriptableObject defining customer types (Regular, Commuter, Student, Connoisseur), NavMeshAgent speed, patience, tip ceiling, and preferred DrinkRecipeSO list.',
    gameObjectTarget: 'Project Asset -> Assets/_ChaiEmpire/ScriptableObjects/Customers/',
    inspectorAssignments: [
      'Create 4 assets: Regular, OfficeCommuter, CollegeStudent, ChaiConnoisseur',
      'Assign preferredRecipes from your Phase 3 DrinkRecipeSO assets',
      'Assign customerPrefabVariants (each with NavMeshAgent + CapsuleCollider + CustomerAI)',
    ],
    code: `using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Cooking;

namespace ChaiEmpire.Customers
{
    [CreateAssetMenu(menuName = "Chai Empire/Customer Archetype", fileName = "CustomerArchetype_New")]
    public class CustomerArchetypeSO : ScriptableObject
    {
        [Header("Identity")]
        public string archetypeId = "regular";
        public string displayLabel = "Daily Regular";
        public string[] sampleNames =
        {
            "Karthik (RS Puram)", "Meenakshi Amma", "Senthil (Mill Rd)", "Priya (PSG Tech)"
        };

        [Header("NavMesh Movement & Avoidance")]
        [Range(0.9f, 2.5f)] public float walkSpeed = 1.4f;
        [Range(180f, 540f)] public float angularSpeed = 360f;
        [Range(0.25f, 0.45f)] public float agentRadius = 0.32f;
        [Range(20, 80)] public int avoidancePriorityMin = 35;
        [Range(20, 80)] public int avoidancePriorityMax = 65;

        [Header("Order Patience & Economy")]
        [Min(25f)] public float maxPatienceSeconds = 85f;
        [Min(0)] public int maxTipBonusRupees = 10;
        [Range(1, 3)] public int reputationWeight = 1;

        [Header("Preferred Drinks & Visual Variants")]
        public List<DrinkRecipeSO> preferredRecipes = new();
        public List<GameObject> customerPrefabVariants = new();

        public string PickRandomName()
        {
            if (sampleNames == null || sampleNames.Length == 0) return displayLabel;
            return sampleNames[Random.Range(0, sampleNames.Length)];
        }
    }
}`,
  },
  {
    id: 'p4_order_manager',
    fileName: 'CustomerOrder.cs & OrderManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Customers/OrderManager.cs',
    folder: 'Customers',
    status: 'New',
    summary:
      'Central order queue manager bridging Phase 3 PreparedDrink quality scoring with Phase 1 EconomyService, ProgressionService, and live HUD order tickets.',
    gameObjectTarget: '_ChaiEmpire_Systems/OrderManager',
    inspectorAssignments: [
      'Assign RecipeUnlockManager (Phase 3) and GameServices (Phase 1)',
      'Subscribe your HUD OrderQueueUI to OnOrdersChanged',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Cooking;

namespace ChaiEmpire.Customers
{
    public enum OrderStatus { Queued, AtCounter, Served, Expired }

    [Serializable]
    public class CustomerOrderTicket
    {
        public string orderId;
        public string customerId;
        public string customerName;
        public CustomerArchetypeSO archetype;
        public DrinkRecipeSO requestedRecipe;
        public float patienceRemaining;
        public float patienceMax;
        public int queueIndex;
        public OrderStatus status;

        public float PatienceRatio => patienceMax > 0f ? Mathf.Clamp01(patienceRemaining / patienceMax) : 0f;
    }

    public struct OrderFulfillmentResult
    {
        public bool ok;
        public bool matchedOrder;
        public int totalPayout;
        public int tipAmount;
        public int xpEarned;
        public int reputationDelta;
        public string feedbackMessage;
    }

    public class OrderManager : MonoBehaviour
    {
        [Header("Dependencies (Existing Systems)")]
        [SerializeField] private RecipeUnlockManager recipeUnlocks;

        private readonly List<CustomerOrderTicket> _activeOrders = new();
        private int _orderSeq = 1;

        public event Action<IReadOnlyList<CustomerOrderTicket>> OnOrdersChanged;
        public IReadOnlyList<CustomerOrderTicket> ActiveOrders => _activeOrders;

        public CustomerOrderTicket CreateOrderForCustomer(string customerId, string customerName, CustomerArchetypeSO archetype, int queueIndex)
        {
            DrinkRecipeSO recipe = PickUnlockedRecipe(archetype);
            var ticket = new CustomerOrderTicket
            {
                orderId = $"ORD_{_orderSeq++:000}",
                customerId = customerId,
                customerName = customerName,
                archetype = archetype,
                requestedRecipe = recipe,
                patienceMax = archetype.maxPatienceSeconds,
                patienceRemaining = archetype.maxPatienceSeconds,
                queueIndex = queueIndex,
                status = queueIndex == 0 ? OrderStatus.AtCounter : OrderStatus.Queued
            };

            _activeOrders.Add(ticket);
            NotifyChanged();
            return ticket;
        }

        public void UpdateQueueIndex(CustomerOrderTicket ticket, int newIndex)
        {
            if (ticket == null) return;
            ticket.queueIndex = newIndex;
            if (ticket.status == OrderStatus.Queued || ticket.status == OrderStatus.AtCounter)
                ticket.status = newIndex == 0 ? OrderStatus.AtCounter : OrderStatus.Queued;
            NotifyChanged();
        }

        public void MarkOrderExpired(CustomerOrderTicket ticket)
        {
            if (ticket == null) return;
            ticket.status = OrderStatus.Expired;
            _activeOrders.Remove(ticket);

            int repLoss = -3 * (ticket.archetype != null ? ticket.archetype.reputationWeight : 1);
            GameServices.Instance?.Progression?.AdjustReputation(repLoss);
            GameServices.Instance?.Events?.PublishToast($"{ticket.customerName} left tired of waiting for {ticket.requestedRecipe.displayName}!");
            NotifyChanged();
        }

        public OrderFulfillmentResult FulfillOrder(CustomerOrderTicket ticket, PreparedDrinkData drink)
        {
            if (ticket == null || drink == null)
                return new OrderFulfillmentResult { ok = false, feedbackMessage = "No active order or prepared drink." };

            bool matched = drink.recipe != null && drink.recipe == ticket.requestedRecipe && !drink.wasBurnt;
            float speedFactor = ticket.PatienceRatio;

            int tip = 0;
            if (matched && drink.qualityScore >= 60 && ticket.archetype != null)
            {
                float qualityFactor = Mathf.Clamp01((drink.qualityScore - 50f) / 50f);
                tip = Mathf.RoundToInt(ticket.archetype.maxTipBonusRupees * (0.5f * speedFactor + 0.5f * qualityFactor));
            }

            float mult = matched ? 1.15f : 0.72f;
            int basePay = Mathf.Max(5, Mathf.RoundToInt(drink.computedPrice * mult));
            int totalPay = basePay + tip;
            int xp = drink.wasBurnt ? 4 : (matched ? Mathf.RoundToInt(16 + drink.qualityScore * 0.22f) : 10);

            int weight = ticket.archetype != null ? ticket.archetype.reputationWeight : 1;
            int repDelta = drink.wasBurnt ? -4 * weight
                : !matched ? -1
                : drink.qualityScore >= 78 ? 3 * weight
                : drink.qualityScore >= 60 ? 1 : -2;

            GameServices.Instance?.Economy?.Credit(totalPay, $"Served {drink.displayName} to {ticket.customerName}");
            GameServices.Instance?.Progression?.AddXp(xp);
            if (repDelta != 0) GameServices.Instance?.Progression?.AdjustReputation(repDelta);

            ticket.status = OrderStatus.Served;
            _activeOrders.Remove(ticket);
            NotifyChanged();

            string msg = matched
                ? $"Served {drink.displayName} ({drink.grade}) to {ticket.customerName} · +₹{totalPay}"
                : $"Served {drink.displayName} — {ticket.customerName} wanted {ticket.requestedRecipe.displayName} · +₹{totalPay}";

            return new OrderFulfillmentResult
            {
                ok = true,
                matchedOrder = matched,
                totalPayout = totalPay,
                tipAmount = tip,
                xpEarned = xp,
                reputationDelta = repDelta,
                feedbackMessage = msg
            };
        }

        private DrinkRecipeSO PickUnlockedRecipe(CustomerArchetypeSO archetype)
        {
            var unlocked = recipeUnlocks != null ? recipeUnlocks.GetUnlockedRecipes() : null;
            if (unlocked == null || unlocked.Count == 0) return archetype.preferredRecipes[0];

            var favUnlocked = new List<DrinkRecipeSO>();
            foreach (var pref in archetype.preferredRecipes)
            {
                if (unlocked.Contains(pref)) favUnlocked.Add(pref);
            }

            var pool = favUnlocked.Count > 0 ? favUnlocked : unlocked;
            return pool[UnityEngine.Random.Range(0, pool.Count)];
        }

        private void NotifyChanged() => OnOrdersChanged?.Invoke(_activeOrders);
    }
}`,
  },
  {
    id: 'p4_queue_seating',
    fileName: 'CustomerQueueAndSeating.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Customers/CustomerQueueAndSeating.cs',
    folder: 'Customers',
    status: 'New',
    summary:
      'Manages counter queue waypoints with automatic line shifting when the front customer is served or leaves, plus cafe table / veranda sipping seats.',
    gameObjectTarget: '_ChaiEmpire_Systems/CustomerQueueAndSeating',
    inspectorAssignments: [
      'Assign 3-5 counterQueuePoints (Empty Transforms placed on walkable NavMesh in front of Service Counter)',
      'Assign sippingSeatPoints (Empty Transforms beside Cafe Tables & Veranda Bench)',
      'Assign streetExitPoints (Empty Transforms on sidewalk left & right)',
    ],
    code: `using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Customers
{
    public class CustomerQueueAndSeating : MonoBehaviour
    {
        [Header("Baked NavMesh Waypoint Transforms")]
        [SerializeField] private Transform[] counterQueuePoints;
        [SerializeField] private Transform[] sippingSeatPoints;
        [SerializeField] private Transform[] streetExitPoints;

        private CustomerAI[] _queueSlots;
        private CustomerAI[] _seatSlots;

        private void Awake()
        {
            _queueSlots = new CustomerAI[counterQueuePoints != null ? counterQueuePoints.Length : 0];
            _seatSlots = new CustomerAI[sippingSeatPoints != null ? sippingSeatPoints.Length : 0];
        }

        public bool HasFreeQueueSlot => FindFirstEmptyIndex(_queueSlots) >= 0;

        public int ReserveQueueSlot(CustomerAI customer, out Transform targetPoint)
        {
            int idx = FindFirstEmptyIndex(_queueSlots);
            if (idx < 0)
            {
                targetPoint = null;
                return -1;
            }

            _queueSlots[idx] = customer;
            targetPoint = counterQueuePoints[idx];
            return idx;
        }

        /// <summary>
        /// Releases a customer's queue slot and smoothly advances everyone behind them forward along the NavMesh.
        /// </summary>
        public void ReleaseQueueSlotAndAdvance(CustomerAI customer)
        {
            int freedIdx = System.Array.IndexOf(_queueSlots, customer);
            if (freedIdx < 0) return;

            _queueSlots[freedIdx] = null;

            for (int i = freedIdx + 1; i < _queueSlots.Length; i++)
            {
                CustomerAI follower = _queueSlots[i];
                if (follower == null) continue;

                _queueSlots[i - 1] = follower;
                _queueSlots[i] = null;
                follower.AdvanceToQueueSlot(i - 1, counterQueuePoints[i - 1]);
            }
        }

        public int ReserveSippingSeat(CustomerAI customer, out Transform seatPoint)
        {
            int idx = FindFirstEmptyIndex(_seatSlots);
            if (idx < 0)
            {
                seatPoint = null;
                return -1;
            }

            _seatSlots[idx] = customer;
            seatPoint = sippingSeatPoints[idx];
            return idx;
        }

        public void ReleaseSippingSeat(CustomerAI customer)
        {
            int idx = System.Array.IndexOf(_seatSlots, customer);
            if (idx >= 0) _seatSlots[idx] = null;
        }

        public CustomerAI GetFrontCustomer() => _queueSlots.Length > 0 ? _queueSlots[0] : null;

        public Vector3 GetRandomExitPosition()
        {
            if (streetExitPoints == null || streetExitPoints.Length == 0) return Vector3.zero;
            return streetExitPoints[Random.Range(0, streetExitPoints.Length)].position;
        }

        private static int FindFirstEmptyIndex(CustomerAI[] arr)
        {
            for (int i = 0; i < arr.Length; i++)
                if (arr[i] == null) return i;
            return -1;
        }
    }
}`,
  },
  {
    id: 'p4_customer_ai',
    fileName: 'CustomerAI.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Customers/CustomerAI.cs',
    folder: 'Customers',
    status: 'New',
    summary:
      'NavMeshAgent-driven customer state machine implementing Phase 2 IInteractable so the existing first-person raycast can hand prepared cups directly to customers.',
    gameObjectTarget: 'Customer Prefab Root (Requires NavMeshAgent + CapsuleCollider)',
    inspectorAssignments: [
      'NavMeshAgent: Radius 0.32, Height 1.72, StoppingDistance 0.15, ObstacleAvoidance = HighQuality',
      'Optional Animator: Speed (Float), IsSipping (Bool), IsAngry (Bool), ReceiveDrink (Trigger)',
      'Layer: Interactable (same layer used by Phase 2 FirstPersonInteractor)',
    ],
    code: `using UnityEngine;
using UnityEngine.AI;
using ChaiEmpire.Interaction;
using ChaiEmpire.Cooking;

namespace ChaiEmpire.Customers
{
    public enum CustomerState
    {
        WalkingToQueue,
        WaitingAtCounter,
        WalkingToSeat,
        SippingTea,
        LeavingHappy,
        LeavingAngry
    }

    [RequireComponent(typeof(NavMeshAgent))]
    public class CustomerAI : MonoBehaviour, IInteractable
    {
        [Header("Optional Visual & Audio Hooks")]
        [SerializeField] private Animator animator;
        [SerializeField] private GameObject heldCupVisual;
        [SerializeField] private float sipDurationSeconds = 7f;

        private NavMeshAgent _agent;
        private CustomerArchetypeSO _archetype;
        private OrderManager _orderManager;
        private CustomerQueueAndSeating _queueSystem;
        private CustomerOrderTicket _ticket;

        private CustomerState _state = CustomerState.WalkingToQueue;
        private Transform _facingTarget;
        private float _sipTimer;
        private string _customerId;

        public CustomerState CurrentState => _state;
        public CustomerOrderTicket ActiveTicket => _ticket;

        private static readonly int AnimSpeed = Animator.StringToHash("Speed");
        private static readonly int AnimSipping = Animator.StringToHash("IsSipping");
        private static readonly int AnimAngry = Animator.StringToHash("IsAngry");
        private static readonly int AnimReceive = Animator.StringToHash("ReceiveDrink");

        private void Awake()
        {
            _agent = GetComponent<NavMeshAgent>();
            if (heldCupVisual != null) heldCupVisual.SetActive(false);
        }

        public void Initialize(
            string customerId,
            CustomerArchetypeSO archetype,
            OrderManager orderManager,
            CustomerQueueAndSeating queueSystem,
            int queueIndex,
            Transform initialQueuePoint)
        {
            _customerId = customerId;
            _archetype = archetype;
            _orderManager = orderManager;
            _queueSystem = queueSystem;

            // Configure NavMeshAgent per archetype with randomized priority to prevent hallway deadlocks
            _agent.speed = archetype.walkSpeed;
            _agent.angularSpeed = archetype.angularSpeed;
            _agent.radius = archetype.agentRadius;
            _agent.avoidancePriority = Random.Range(archetype.avoidancePriorityMin, archetype.avoidancePriorityMax + 1);
            _agent.obstacleAvoidanceType = ObstacleAvoidanceType.HighQualityObstacleAvoidance;

            string displayName = archetype.PickRandomName();
            _ticket = _orderManager.CreateOrderForCustomer(customerId, displayName, archetype, queueIndex);

            _state = CustomerState.WalkingToQueue;
            _facingTarget = initialQueuePoint;
            SetSafeDestination(initialQueuePoint.position);
        }

        public void AdvanceToQueueSlot(int newSlotIndex, Transform newQueuePoint)
        {
            _facingTarget = newQueuePoint;
            _orderManager.UpdateQueueIndex(_ticket, newSlotIndex);
            _state = CustomerState.WalkingToQueue;
            SetSafeDestination(newQueuePoint.position);
        }

        private void Update()
        {
            if (animator != null)
            {
                animator.SetFloat(AnimSpeed, _agent.velocity.magnitude);
            }

            switch (_state)
            {
                case CustomerState.WalkingToQueue:
                    if (HasArrived())
                    {
                        _state = CustomerState.WaitingAtCounter;
                    }
                    break;

                case CustomerState.WaitingAtCounter:
                    FaceTransformForward(_facingTarget);
                    TickPatience();
                    break;

                case CustomerState.WalkingToSeat:
                    if (HasArrived())
                    {
                        _state = CustomerState.SippingTea;
                        _sipTimer = sipDurationSeconds;
                        if (animator != null) animator.SetBool(AnimSipping, true);
                    }
                    break;

                case CustomerState.SippingTea:
                    FaceTransformForward(_facingTarget);
                    _sipTimer -= Time.deltaTime;
                    if (_sipTimer <= 0f)
                    {
                        if (animator != null) animator.SetBool(AnimSipping, false);
                        if (heldCupVisual != null) heldCupVisual.SetActive(false);
                        _queueSystem.ReleaseSippingSeat(this);
                        BeginDeparture(CustomerState.LeavingHappy);
                    }
                    break;

                case CustomerState.LeavingHappy:
                case CustomerState.LeavingAngry:
                    if (HasArrived())
                    {
                        Destroy(gameObject);
                    }
                    break;
            }
        }

        private void TickPatience()
        {
            if (_ticket == null) return;
            float rate = _ticket.queueIndex == 0 ? 1f : 0.65f;
            _ticket.patienceRemaining = Mathf.Max(0f, _ticket.patienceRemaining - Time.deltaTime * rate);
            if (_ticket.patienceRemaining <= 0f)
            {
                _orderManager.MarkOrderExpired(_ticket);
                _ticket = null;
                _queueSystem.ReleaseQueueSlotAndAdvance(this);
                if (animator != null) animator.SetBool(AnimAngry, true);
                BeginDeparture(CustomerState.LeavingAngry);
            }
        }

        public bool TryReceiveDrink(PreparedDrinkData drink, out OrderFulfillmentResult result)
        {
            result = default;
            if (_ticket == null || (_state != CustomerState.WaitingAtCounter && _state != CustomerState.WalkingToQueue))
                return false;

            result = _orderManager.FulfillOrder(_ticket, drink);
            if (!result.ok) return false;

            _ticket = null;
            _queueSystem.ReleaseQueueSlotAndAdvance(this);

            if (animator != null) animator.SetTrigger(AnimReceive);
            if (heldCupVisual != null && !drink.wasBurnt) heldCupVisual.SetActive(true);

            if (!drink.wasBurnt && _queueSystem.ReserveSippingSeat(this, out Transform seat) >= 0)
            {
                _state = CustomerState.WalkingToSeat;
                _facingTarget = seat;
                SetSafeDestination(seat.position);
            }
            else
            {
                BeginDeparture(drink.wasBurnt ? CustomerState.LeavingAngry : CustomerState.LeavingHappy);
            }

            return true;
        }

        private void BeginDeparture(CustomerState exitState)
        {
            _state = exitState;
            if (exitState == CustomerState.LeavingAngry) _agent.speed *= 1.18f;
            SetSafeDestination(_queueSystem.GetRandomExitPosition());
        }

        private void SetSafeDestination(Vector3 targetPos)
        {
            if (!_agent.isOnNavMesh) return;
            if (NavMesh.SamplePosition(targetPos, out NavMeshHit hit, 1.5f, NavMesh.AllAreas))
            {
                _agent.SetDestination(hit.position);
            }
        }

        private bool HasArrived()
        {
            return !_agent.pathPending && _agent.remainingDistance <= _agent.stoppingDistance + 0.08f;
        }

        private void FaceTransformForward(Transform target)
        {
            if (target == null) return;
            transform.rotation = Quaternion.Slerp(transform.rotation, target.rotation, Time.deltaTime * 6f);
        }

        // --- Phase 2 IInteractable Implementation (Preserves Existing First-Person Raycast) ---
        public string GetPromptTitle() => _ticket != null ? $"{_ticket.customerName} ({_archetype.displayLabel})" : "Guest";

        public string GetPromptSubtitle(InteractionContext ctx)
        {
            if (_ticket == null) return "Enjoying Chai";
            int pct = Mathf.RoundToInt(_ticket.PatienceRatio * 100f);
            return $"Order: {_ticket.requestedRecipe.displayName} · Patience {pct}%";
        }

        public bool CanInteract(InteractionContext ctx, out string unavailableReason)
        {
            if (_ticket == null)
            {
                unavailableReason = "Customer has already been served.";
                return false;
            }
            unavailableReason = null;
            return true;
        }

        public void OnPrimaryInteract(InteractionContext ctx)
        {
            if (_ticket == null) return;
            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out ServingCupInteractable cup) && cup.HasPreparedDrink)
            {
                if (TryReceiveDrink(cup.ConsumePreparedDrink(), out var res))
                {
                    ctx.ShowFeedback(res.feedbackMessage);
                }
                return;
            }

            ctx.ShowFeedback($"{_ticket.customerName} wants {_ticket.requestedRecipe.displayName}.");
        }
    }
}`,
  },
  {
    id: 'p4_spawner',
    fileName: 'CustomerSpawner.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Customers/CustomerSpawner.cs',
    folder: 'Customers',
    status: 'New',
    summary:
      'Time-of-day rush spawner using NavMesh.SamplePosition + NavMeshAgent.Warp so customers always enter cleanly on baked street NavMesh areas without floating or physics pop.',
    gameObjectTarget: '_ChaiEmpire_Systems/CustomerSpawner',
    inspectorAssignments: [
      'Assign archetypes list (Regular, Commuter, Student, Connoisseur)',
      'Assign streetSpawnPoints on baked sidewalk NavMesh',
      'Assign OrderManager & CustomerQueueAndSeating references',
    ],
    code: `using System.Collections.Generic;
using UnityEngine;
using UnityEngine.AI;
using ChaiEmpire.Core;

namespace ChaiEmpire.Customers
{
    public class CustomerSpawner : MonoBehaviour
    {
        [Header("Scene References")]
        [SerializeField] private OrderManager orderManager;
        [SerializeField] private CustomerQueueAndSeating queueSystem;
        [SerializeField] private Transform[] streetSpawnPoints;

        [Header("Data-Driven Archetypes")]
        [SerializeField] private List<CustomerArchetypeSO> archetypes = new();

        [Header("Pacing & Population Cap")]
        [SerializeField] private int maxActiveCustomers = 5;
        [SerializeField] private float morningRushInterval = 11f;
        [SerializeField] private float afternoonInterval = 16f;
        [SerializeField] private float eveningRushInterval = 10f;
        [SerializeField] private float nightInterval = 22f;

        private readonly List<CustomerAI> _activeAgents = new();
        private float _spawnTimer = 2f;
        private int _spawnSeq = 1;

        private void Update()
        {
            var services = GameServices.Instance;
            if (services == null || services.State != GameState.Playing || !services.Time.IsShopOpen)
                return;

            _activeAgents.RemoveAll(a => a == null);
            if (_activeAgents.Count >= maxActiveCustomers || !queueSystem.HasFreeQueueSlot)
                return;

            _spawnTimer -= Time.deltaTime;
            if (_spawnTimer <= 0f)
            {
                TrySpawnCustomer();
                _spawnTimer = ComputeNextInterval(services.Time.CurrentDayPhase, services.Progression.Reputation);
            }
        }

        public CustomerAI TrySpawnCustomer()
        {
            if (archetypes.Count == 0 || streetSpawnPoints.Length == 0) return null;

            CustomerArchetypeSO arch = archetypes[Random.Range(0, archetypes.Count)];
            if (arch.customerPrefabVariants == null || arch.customerPrefabVariants.Count == 0) return null;

            GameObject prefab = arch.customerPrefabVariants[Random.Range(0, arch.customerPrefabVariants.Count)];
            Vector3 rawSpawn = streetSpawnPoints[Random.Range(0, streetSpawnPoints.Length)].position;

            // Snap cleanly onto baked NavMesh before instantiating
            if (!NavMesh.SamplePosition(rawSpawn, out NavMeshHit hit, 2.5f, NavMesh.AllAreas))
            {
                Debug.LogWarning("[CustomerSpawner] No baked NavMesh found near streetSpawnPoint!");
                return null;
            }

            GameObject go = Instantiate(prefab, hit.position, Quaternion.identity);
            if (!go.TryGetComponent(out CustomerAI ai) || !go.TryGetComponent(out NavMeshAgent agent))
            {
                Destroy(go);
                return null;
            }

            agent.Warp(hit.position);
            int slotIndex = queueSystem.ReserveQueueSlot(ai, out Transform queueTarget);
            if (slotIndex < 0)
            {
                Destroy(go);
                return null;
            }

            ai.Initialize($"CUST_{_spawnSeq++:000}", arch, orderManager, queueSystem, slotIndex, queueTarget);
            _activeAgents.Add(ai);
            return ai;
        }

        private float ComputeNextInterval(DayPhase phase, float reputation)
        {
            float baseInterval = phase switch
            {
                DayPhase.Morning => morningRushInterval,
                DayPhase.Evening => eveningRushInterval,
                DayPhase.Night => nightInterval,
                _ => afternoonInterval
            };
            float repFactor = Mathf.Clamp(1.15f - reputation * 0.004f, 0.72f, 1.15f);
            return baseInterval * repFactor;
        }
    }
}`,
  },
];

export const UNITY_PHASE4_NAVMESH_STEPS: readonly UnityNavMeshStep[] = [
  {
    step: '1. Verify AI Navigation Package (Unity 2022.3 LTS / Unity 6)',
    packagePath: 'Window -> Package Manager -> Unity Registry -> AI Navigation (com.unity.ai.navigation)',
    details:
      'Install AI Navigation (v1.1.x on Unity 2022.3 LTS, v2.0.x on Unity 6). This unlocks component-based NavMeshSurface baking without touching your existing scene lighting or player controller.',
    compatibilityNote:
      'Legacy Fallback: If your existing Unity project uses built-in Window -> AI -> Navigation (Obsolete) without com.unity.ai.navigation, mark your Floor/Veranda/Sidewalk meshes Navigation Static (Walkable), Counter/Walls Not Walkable, and click Bake — all 5 C# scripts above use standard UnityEngine.AI and work unchanged on both!',
  },
  {
    step: '2. Configure Humanoid Agent Type & Bake NavMeshSurface',
    packagePath: 'ShopEnvironment Root -> Add Component -> NavMeshSurface',
    details:
      'Set Agent Type = Humanoid (Radius: 0.32m, Height: 1.72m, Step Height: 0.25m, Max Slope: 30°). Set Collect Objects = Children (or Volume covering street + interior), Include Layers = Floor + Environment (exclude Player & Interactables), then click Bake.',
    compatibilityNote:
      'Confirm blue baked NavMesh overlay flows seamlessly from the sidewalk through the open doorway right up to the counter queue and around both cafe tables.',
  },
  {
    step: '3. Carve Static & Dynamic Obstacles (NavMeshObstacle)',
    packagePath: 'ServingCounter, CafeTables, FridgeDoor, SpiceCabinetDoor -> Add Component -> NavMeshObstacle',
    details:
      'Attach NavMeshObstacle (Shape: Box/Capsule, Carve: Checked, Carve Only Stationary: Checked for doors/movable props) so customers smoothly steer around counters, tables, and opened refrigerator doors.',
    compatibilityNote:
      'Never add NavMeshObstacle to the First-Person Player if you want zero jitter; keep customers on a separate avoidance layer or small 0.25m un-carved player obstacle only if desired.',
  },
  {
    step: '4. Place Queue, Seating & Street Spawn Waypoints',
    packagePath: '_ChaiEmpire_Systems/CustomerQueueAndSeating',
    details:
      'Create empty child Transforms on the blue NavMesh floor: 3-5 CounterQueueSlots (Z-forward facing the counter/player), 2-3 SippingSeats beside cafe tables/bench, and 2 StreetSpawn/Exit points left & right on the sidewalk.',
    compatibilityNote:
      'Ensure every waypoint sits within 0.3m vertically of the baked NavMesh so NavMesh.SamplePosition always succeeds.',
  },
];

export const UNITY_PHASE4_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: 'Existing_Player_Rig (PRESERVED)',
    indent: 0,
    components: ['Existing PlayerController', 'FirstPersonInteractor (Phase 2)'],
    notes: 'Untouched. Raycasts directly onto CustomerAI (IInteractable) and ServiceCounterBell.',
  },
  {
    name: 'ShopEnvironment (Existing Scene)',
    indent: 0,
    components: ['NavMeshSurface (Baked Walkable Area)'],
    notes: 'Floor, Veranda, and Street meshes baked walkable; Serving Counter & Tables carved with NavMeshObstacle.',
  },
  {
    name: '_ChaiEmpire_Systems',
    indent: 0,
    components: ['GameServices (Phase 1)', 'RecipeUnlockManager (Phase 3)'],
    notes: 'Existing persistent root expanded additively with Customer systems below.',
  },
  {
    name: 'OrderManager',
    indent: 1,
    components: ['OrderManager.cs'],
    notes: 'Tracks active CustomerOrderTickets, computes quality + speed tips, and notifies OrderQueueHUD.',
  },
  {
    name: 'CustomerQueueAndSeating',
    indent: 1,
    components: ['CustomerQueueAndSeating.cs', 'CounterQueueSlots[0..2]', 'SippingSeats[0..2]', 'StreetExits[0..1]'],
    notes: 'Manages line advancement and open cafe table spots on baked NavMesh coordinates.',
  },
  {
    name: 'CustomerSpawner',
    indent: 1,
    components: ['CustomerSpawner.cs'],
    notes: 'Spawns archetypes at peak hours using NavMesh.SamplePosition + NavMeshAgent.Warp.',
  },
  {
    name: 'PF_Customer_Base (Prefab)',
    indent: 0,
    components: ['NavMeshAgent', 'CapsuleCollider (Layer: Interactable)', 'CustomerAI.cs', 'Animator (Optional)'],
    notes: 'Duplicate for visual variants (Kurta, Office Shirt, College, Saree) and reference in CustomerArchetypeSO.',
  },
];

export const UNITY_PHASE4_ANIMATOR_HOOKS: readonly UnityCustomerAnimatorHook[] = [
  {
    parameter: 'Speed',
    type: 'Float',
    usage: 'Driven every frame from NavMeshAgent.velocity.magnitude (0 = Idle, >0.1 = Walk Blend Tree).',
  },
  {
    parameter: 'IsSipping',
    type: 'Bool',
    usage: 'Set true on arrival at a Cafe Table / Veranda Bench seat; false when finished drinking.',
  },
  {
    parameter: 'ReceiveDrink',
    type: 'Trigger',
    usage: 'Fired on successful cup handoff to play a grateful nod / reach animation.',
  },
  {
    parameter: 'IsAngry',
    type: 'Bool',
    usage: 'Set true when patience hits 0 or burnt chai is served, switching to frustrated walk exit.',
  },
];

export const UNITY_PHASE4_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Baked NavMesh Continuity & Doorway Passage',
    steps: [
      'Open Window -> AI -> Navigation (or select NavMeshSurface) and verify the blue walkable overlay.',
      'Confirm continuous blue connectivity from StreetSpawnPoints -> Doorway -> CounterQueueSlots -> SippingSeats.',
      'Enter Play Mode and observe the first spawned customer walking through the doorway without clipping jambs.',
    ],
    expectedResult:
      'Agent path status is PathComplete; customer enters smoothly and stops cleanly at Queue Slot 0 facing the counter.',
  },
  {
    title: '2. Multi-Agent Obstacle Avoidance & Queue Line Shifting',
    steps: [
      'Allow 2-3 customers to spawn and form a line at CounterQueueSlots[0..2].',
      'Serve a brewed chai cup to Customer #1 (either by aiming directly at them + E or via the Service Counter Bell).',
      'Watch Customer #1 walk to a Cafe Table while Customer #2 and #3 advance forward.',
    ],
    expectedResult:
      'Agents steer past each other without getting stuck or overlapping; Slot 1 smoothly moves up to Slot 0.',
  },
  {
    title: '3. Direct Hand-Off, Speed Tip & Quality Payout',
    steps: [
      'Brew a Grade S/A match of the front customer’s requested recipe while their patience is above 65%.',
      'Aim the first-person reticle at the customer, confirm contextual prompt shows their name, order, and patience %, and press E.',
    ],
    expectedResult:
      'EconomyService credits drink price + order match bonus + speed/quality tip, customer holds the cup, and routes to a sipping seat.',
  },
  {
    title: '4. Patience Expiry & Reputation Penalty',
    steps: [
      'Wait until a queued customer’s patience meter reaches 0 without serving them.',
      'Observe HUD notification, reputation readout, and NavMesh exit behavior.',
    ],
    expectedResult:
      'Order is removed from OrderManager, Reputation drops, customer walks angrily back to StreetExit, and the next customer advances.',
  },
  {
    title: '5. Dynamic Door Obstacle Carving (Fridge / Cabinet)',
    steps: [
      'Open the hinged Refrigerator Door (Phase 2) while a customer walks toward the West Cafe Table.',
      'Confirm NavMeshObstacle carving reroutes the agent around the open door.',
    ],
    expectedResult:
      'NavMeshAgent dynamically steers around the carved door collider without walking through geometry.',
  },
  {
    title: '6. Peak-Hour Rush Pacing & Android Performance',
    steps: [
      'Set time scale to 5x and observe Morning (6-10 AM) vs Afternoon vs Evening (4-8 PM) arrival cadence.',
      'Verify active customer count never exceeds maxActiveCustomers (4-5) to keep mobile frame rates smooth.',
    ],
    expectedResult:
      'Morning and Evening rushes spawn customers noticeably faster while staying strictly within the active population cap.',
  },
];
