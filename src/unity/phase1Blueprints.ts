export interface UnityScriptFile {
  id: string;
  fileName: string;
  filePath: string;
  folder:
    | 'Core'
    | 'Data (ScriptableObjects)'
    | 'Services'
    | 'SaveSystem'
    | 'Player Preservation'
    | 'Cooking'
    | 'Cooking/Data'
    | 'Customers'
    | 'Customers/Data'
    | 'Inventory'
    | 'Inventory/Data'
    | 'Suppliers'
    | 'Economy'
    | 'Employees'
    | 'Employees/AI'
    | 'Construction'
    | 'Reputation'
    | 'Delivery'
    | 'CityWorld';
  status: 'New' | 'Adapter (Preserves Existing)';
  summary: string;
  gameObjectTarget: string;
  inspectorAssignments: string[];
  code: string;
}

export interface UnityHierarchyNode {
  name: string;
  indent: number;
  components: string[];
  notes: string;
}

export interface UnityTestStep {
  title: string;
  steps: string[];
  expectedResult: string;
}

export const UNITY_COMPATIBILITY_NOTES: readonly string[] = [
  'Targeted for Unity 2022.3 LTS and Unity 6 (6000.x) using C# 9.0 syntax — no Unity 6-only APIs required.',
  'Uses FindFirstObjectByType fallback guards wrapped in #if UNITY_2023_1_OR_NEWER with FindObjectOfType fallback for Unity 2022.3 LTS compatibility.',
  'Zero static singleton abuse: GameServices is an explicit scene-level composition root assigned in the Inspector, preventing domain-reload bugs when Enter Play Mode Options are enabled.',
  'Input System agnostic: PlayerCoreBridge disables/enables your existing First-Person Controller MonoBehaviour reference directly without rewriting its legacy Input or New Input System code.',
  'Android + Windows PC ready: Cursor lock is automatically skipped on mobile/touch platforms (#if !UNITY_ANDROID && !UNITY_IOS) so Android touch controls stay unobstructed.',
];

export const UNITY_EXISTING_SCRIPT_UPDATES: readonly {
  script: string;
  action: string;
  details: string;
}[] = [
  {
    script: 'Existing PlayerController.cs & PlayerCamera.cs',
    action: 'DO NOT REWRITE — Preserve intact',
    details:
      'Attach PlayerCoreBridge.cs to your existing Player GameObject and drag your existing PlayerController and PlayerCamera components into its Inspector slots. PlayerCoreBridge pauses/resumes them automatically via GameStateChanged events without editing a single line of your working movement code.',
  },
  {
    script: 'Existing Interaction Script (if present)',
    action: 'Optional Phase 1 Interface Adoption',
    details:
      'Have any existing interactive props implement IInteractable from CoreInterfaces.cs when ready. Existing UnityEvents or OnMouseDown/Raycast scripts continue working untouched in Phase 1.',
  },
  {
    script: 'Existing ChaiShop.unity Scene',
    action: 'Additive Hierarchy Only',
    details:
      'Keep all existing shop meshes, lights, prefabs, and Player prefab untouched. Add one root GameObject named "_ChaiEmpireCore" containing the Phase 1 manager children listed in the Hierarchy tab.',
  },
];

export const UNITY_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: '_ChaiEmpireCore (Root Empty GameObject)',
    indent: 0,
    components: ['GameServices', 'GameManager'],
    notes: 'Set Script Execution Order of GameServices to -100 so references bind before Start().',
  },
  {
    name: 'TimeSystem',
    indent: 1,
    components: ['GameTimeManager'],
    notes: 'Assign ShopConfigData asset and optional Directional Light (Sun) for day/night rotation.',
  },
  {
    name: 'InventorySystem',
    indent: 1,
    components: ['InventoryManager'],
    notes: 'Assign IngredientData ScriptableObject assets in the InitialIngredients array.',
  },
  {
    name: 'EconomySystem',
    indent: 1,
    components: ['EconomyManager'],
    notes: 'Assign ShopConfigData asset (startingCash, dailyRent).',
  },
  {
    name: 'ProgressionSystem',
    indent: 1,
    components: ['ProgressionManager'],
    notes: 'Assign RecipeData ScriptableObject assets to track rank unlocks.',
  },
  {
    name: 'SaveSystem',
    indent: 1,
    components: ['SaveManager'],
    notes: 'Reads/writes JSON to Application.persistentDataPath/chai_empire_save.json.',
  },
  {
    name: 'Existing Player (Preserved Prefab)',
    indent: 0,
    components: ['Existing PlayerController', 'Existing PlayerCamera', 'PlayerCoreBridge (NEW)'],
    notes: 'Drag _ChaiEmpireCore (GameServices) + existing PlayerController/Camera into PlayerCoreBridge.',
  },
];

export const UNITY_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Clean Compilation & Zero Circular References',
    steps: [
      'Create the Assets/_ChaiEmpire/Scripts/ subfolders and paste each script into its exact path.',
      'Open Unity Console and confirm zero compiler errors or namespace warnings.',
      'Verify Edit > Project Settings > Script Execution Order has GameServices at -100 and GameManager at -50.',
    ],
    expectedResult: 'Project compiles cleanly with zero warnings on Unity 2022.3 LTS and Unity 6.',
  },
  {
    title: '2. ScriptableObject Asset Creation',
    steps: [
      'Right-click Assets/_ChaiEmpire/ScriptableObjects/ > Create > Chai Empire > Shop Config.',
      'Create IngredientData assets (AssamTea, FreshMilk, Ginger, Cardamom, Sugar, Kulhad).',
      'Create RecipeData assets (CuttingChai, InjiChai) and reference the IngredientData assets.',
      'Assign all created assets to the corresponding managers under _ChaiEmpireCore.',
    ],
    expectedResult: 'All Inspector slots resolve with zero null-reference warnings in Console on Play.',
  },
  {
    title: '3. Game State & Preserved First-Person Controller Test',
    steps: [
      'Enter Play Mode with InitialState set to Playing (or MainMenu if UI triggers StartGame).',
      'Walk around your existing ChaiShop scene using your original first-person controller and camera.',
      'Press Escape (or call GameManager.PauseGame via Inspector ContextMenu). Confirm player movement freezes, cursor unlocks on PC, and GameTimeManager stops advancing.',
      'Resume and confirm player movement and clock resume seamlessly from the exact same transform.',
    ],
    expectedResult: 'Existing movement, camera, and scene prefabs behave identically while obeying GameManager states.',
  },
  {
    title: '4. Save/Load & Interface Sanity Test',
    steps: [
      'Use the [ContextMenu("Debug: Test Restock Tea")] and [ContextMenu("Debug: Save Game")] actions on GameManager in the Inspector while playing.',
      'Exit Play Mode, re-enter Play Mode, and invoke [ContextMenu("Debug: Load Game")].',
    ],
    expectedResult: 'Day, game minute, cash balance, XP, and ingredient quantities persist cleanly across sessions.',
  },
];

export const UNITY_PHASE1_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'game_state',
    fileName: 'GameState.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/GameState.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Defines the canonical GameState enum, DayPhase enum, and strongly-typed event structs.',
    gameObjectTarget: 'Pure C# data types (no GameObject component needed)',
    inspectorAssignments: ['None — referenced by Core scripts'],
    code: `using System;

namespace ChaiEmpire.Core
{
    public enum GameState
    {
        MainMenu = 0,
        Playing = 1,
        Paused = 2,
        GameOver = 3
    }

    public enum DayPhase
    {
        Morning = 0,
        Afternoon = 1,
        Evening = 2,
        Night = 3
    }

    public readonly struct GameStateChangedEvent
    {
        public readonly GameState Previous;
        public readonly GameState Current;

        public GameStateChangedEvent(GameState previous, GameState current)
        {
            Previous = previous;
            Current = current;
        }
    }

    public readonly struct TimeTickEvent
    {
        public readonly int Day;
        public readonly int Hour;
        public readonly int Minute;
        public readonly DayPhase Phase;
        public readonly bool IsShopOpen;

        public TimeTickEvent(int day, int hour, int minute, DayPhase phase, bool isShopOpen)
        {
            Day = day;
            Hour = hour;
            Minute = minute;
            Phase = phase;
            IsShopOpen = isShopOpen;
        }
    }

    public readonly struct InventoryChangedEvent
    {
        public readonly string IngredientId;
        public readonly float NewAmount;
        public readonly float Delta;

        public InventoryChangedEvent(string ingredientId, float newAmount, float delta)
        {
            IngredientId = ingredientId;
            NewAmount = newAmount;
            Delta = delta;
        }
    }

    public readonly struct EconomyChangedEvent
    {
        public readonly int Balance;
        public readonly int Delta;
        public readonly string Reason;

        public EconomyChangedEvent(int balance, int delta, string reason)
        {
            Balance = balance;
            Delta = delta;
            Reason = reason;
        }
    }

    public readonly struct ProgressionChangedEvent
    {
        public readonly int Rank;
        public readonly int Xp;
        public readonly int Reputation;

        public ProgressionChangedEvent(int rank, int xp, int reputation)
        {
            Rank = rank;
            Xp = xp;
            Reputation = reputation;
        }
    }
}`,
  },
  {
    id: 'event_bus',
    fileName: 'EventBus.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/EventBus.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Instance-scoped, zero-singleton event bus owned by GameServices for decoupled cross-system communication.',
    gameObjectTarget: 'Instantiated & owned by GameServices (no separate component)',
    inspectorAssignments: ['None — automatically created in GameServices.Awake()'],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Core
{
    /// <summary>
    /// Instance-scoped event bus. Owned by GameServices to avoid static singleton leaks
    /// across scene reloads and Enter Play Mode without Domain Reload.
    /// </summary>
    public sealed class EventBus
    {
        private readonly Dictionary<Type, List<Delegate>> _subscribers = new Dictionary<Type, List<Delegate>>();

        public void Subscribe<TEvent>(Action<TEvent> handler) where TEvent : struct
        {
            if (handler == null) return;

            var type = typeof(TEvent);
            if (!_subscribers.TryGetValue(type, out var list))
            {
                list = new List<Delegate>(4);
                _subscribers[type] = list;
            }

            if (!list.Contains(handler))
            {
                list.Add(handler);
            }
        }

        public void Unsubscribe<TEvent>(Action<TEvent> handler) where TEvent : struct
        {
            if (handler == null) return;

            var type = typeof(TEvent);
            if (!_subscribers.TryGetValue(type, out var list)) return;

            list.Remove(handler);
            if (list.Count == 0)
            {
                _subscribers.Remove(type);
            }
        }

        public void Publish<TEvent>(TEvent eventData) where TEvent : struct
        {
            var type = typeof(TEvent);
            if (!_subscribers.TryGetValue(type, out var list) || list.Count == 0) return;

            // Iterate backward so handlers can safely unsubscribe during dispatch
            for (int i = list.Count - 1; i >= 0; i--)
            {
                try
                {
                    ((Action<TEvent>)list[i]).Invoke(eventData);
                }
                catch (Exception ex)
                {
                    Debug.LogError($"[EventBus] Handler error for {type.Name}: {ex}");
                }
            }
        }

        public void Clear()
        {
            _subscribers.Clear();
        }
    }
}`,
  },
  {
    id: 'core_interfaces',
    fileName: 'CoreInterfaces.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/CoreInterfaces.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Shared interfaces for Inventory, Economy, Progression, Time, and First-Person Interaction so systems never circularly depend on concrete classes.',
    gameObjectTarget: 'Pure C# interfaces (no GameObject component needed)',
    inspectorAssignments: ['None — implemented by concrete managers and interactive props'],
    code: `using System.Collections.Generic;
using ChaiEmpire.Data;

namespace ChaiEmpire.Core
{
    public interface IGameTimeService
    {
        int CurrentDay { get; }
        int CurrentHour { get; }
        int CurrentMinute { get; }
        float MinuteOfDay { get; }
        DayPhase CurrentPhase { get; }
        bool IsShopOpen { get; }
        string FormattedTime { get; }
        void SetTimeScale(float scale);
        void StartNextDay();
        void SetClock(int day, float minuteOfDay);
    }

    public interface IInventoryService
    {
        float GetStock(string ingredientId);
        bool HasStock(string ingredientId, float amount);
        float AddStock(string ingredientId, float amount);
        bool ConsumeStock(string ingredientId, float amount);
        IReadOnlyDictionary<string, float> GetAllStockSnapshot();
        void LoadStockSnapshot(IReadOnlyDictionary<string, float> snapshot);
        IReadOnlyList<IngredientData> GetIngredientDefinitions();
    }

    public interface IEconomyService
    {
        int Balance { get; }
        int DailyRent { get; }
        bool CanAfford(int amount);
        bool Credit(int amount, string reason);
        bool Debit(int amount, string reason);
        bool SettleDailyRent(out int paidAmount);
        void LoadBalance(int amount);
    }

    public interface IProgressionService
    {
        int Rank { get; }
        int Xp { get; }
        int Reputation { get; }
        void AddXp(int amount, string reason);
        void AdjustReputation(int delta);
        bool IsRecipeUnlocked(RecipeData recipe);
        void LoadProgression(int xp, int reputation);
    }

    /// <summary>
    /// Reusable interaction contract. Keeps the first-person PlayerController
    /// completely independent from cooking, inventory, and customer scripts.
    /// </summary>
    public interface IInteractable
    {
        string InteractionPrompt { get; }
        bool CanInteract { get; }
        void Interact(GameServices services);
    }
}`,
  },
  {
    id: 'game_services',
    fileName: 'GameServices.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/GameServices.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Composition root that safely binds concrete managers to shared interfaces and initializes them in a guaranteed order.',
    gameObjectTarget: '_ChaiEmpireCore',
    inspectorAssignments: [
      'shopConfig -> ShopConfigData ScriptableObject asset',
      'timeManager -> TimeSystem (GameTimeManager)',
      'inventoryManager -> InventorySystem (InventoryManager)',
      'economyManager -> EconomySystem (EconomyManager)',
      'progressionManager -> ProgressionSystem (ProgressionManager)',
      'saveManager -> SaveSystem (SaveManager)',
    ],
    code: `using UnityEngine;
using ChaiEmpire.Data;
using ChaiEmpire.Inventory;
using ChaiEmpire.Business;
using ChaiEmpire.SaveSystem;

namespace ChaiEmpire.Core
{
    /// <summary>
    /// Scene-scoped dependency container. Assign concrete managers in the Inspector.
    /// Consumers depend only on interfaces (IInventoryService, IEconomyService, etc.)
    /// preventing circular dependencies and static singleton pitfalls.
    /// </summary>
    [DefaultExecutionOrder(-100)]
    public sealed class GameServices : MonoBehaviour
    {
        [Header("Configuration")]
        [SerializeField] private ShopConfigData shopConfig;

        [Header("Scene Managers")]
        [SerializeField] private GameTimeManager timeManager;
        [SerializeField] private InventoryManager inventoryManager;
        [SerializeField] private EconomyManager economyManager;
        [SerializeField] private ProgressionManager progressionManager;
        [SerializeField] private SaveManager saveManager;

        public EventBus Events { get; private set; }
        public ShopConfigData Config => shopConfig;
        public IGameTimeService Time => timeManager;
        public IInventoryService Inventory => inventoryManager;
        public IEconomyService Economy => economyManager;
        public IProgressionService Progression => progressionManager;
        public SaveManager Save => saveManager;

        public bool IsInitialized { get; private set; }

        private void Awake()
        {
            InitializeAll();
        }

        public void InitializeAll()
        {
            if (IsInitialized) return;

            Events = new EventBus();

            if (shopConfig == null)
            {
                Debug.LogError("[GameServices] Missing ShopConfigData assignment in Inspector!", this);
                return;
            }

            if (timeManager != null) timeManager.Initialize(shopConfig, Events);
            else Debug.LogWarning("[GameServices] GameTimeManager is not assigned.", this);

            if (inventoryManager != null) inventoryManager.Initialize(Events);
            else Debug.LogWarning("[GameServices] InventoryManager is not assigned.", this);

            if (economyManager != null) economyManager.Initialize(shopConfig, Events);
            else Debug.LogWarning("[GameServices] EconomyManager is not assigned.", this);

            if (progressionManager != null) progressionManager.Initialize(Events);
            else Debug.LogWarning("[GameServices] ProgressionManager is not assigned.", this);

            if (saveManager != null) saveManager.Initialize(this);

            IsInitialized = true;
        }

        private void OnDestroy()
        {
            Events?.Clear();
            IsInitialized = false;
        }
    }
}`,
  },
  {
    id: 'game_time_manager',
    fileName: 'GameTimeManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/GameTimeManager.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Drives consistent in-game clock, day phases, sun directional light rotation, and closing-time notifications.',
    gameObjectTarget: '_ChaiEmpireCore/TimeSystem',
    inspectorAssignments: [
      'sunDirectionalLight -> Existing Scene Directional Light (optional)',
      'timeScale -> 1 (default)',
    ],
    code: `using System;
using UnityEngine;
using ChaiEmpire.Data;

namespace ChaiEmpire.Core
{
    public sealed class GameTimeManager : MonoBehaviour, IGameTimeService
    {
        [Header("Optional World Lighting Hook")]
        [SerializeField] private Light sunDirectionalLight;
        [SerializeField] private float timeScale = 1f;

        private ShopConfigData _config;
        private EventBus _events;
        private bool _isRunning;

        public int CurrentDay { get; private set; } = 1;
        public float MinuteOfDay { get; private set; } = 360f; // 06:00 AM
        public int CurrentHour => Mathf.FloorToInt(MinuteOfDay / 60f) % 24;
        public int CurrentMinute => Mathf.FloorToInt(MinuteOfDay) % 60;
        public DayPhase CurrentPhase => ResolvePhase(CurrentHour);
        public bool IsShopOpen => _config != null && CurrentHour >= _config.openingHour && MinuteOfDay < _config.closingHour * 60f;

        public string FormattedTime
        {
            get
            {
                int h24 = CurrentHour;
                int m = CurrentMinute;
                string suffix = h24 >= 12 ? "PM" : "AM";
                int h12 = h24 % 12 == 0 ? 12 : h24 % 12;
                return $"{h12:00}:{m:00} {suffix}";
            }
        }

        public event Action OnClosingTimeReached;

        public void Initialize(ShopConfigData config, EventBus events)
        {
            _config = config;
            _events = events;
            CurrentDay = 1;
            MinuteOfDay = config.openingHour * 60f;
            _events.Subscribe<GameStateChangedEvent>(HandleGameStateChanged);
            UpdateSunRotation();
            PublishTick();
        }

        private void OnDestroy()
        {
            if (_events != null)
            {
                _events.Unsubscribe<GameStateChangedEvent>(HandleGameStateChanged);
            }
        }

        private void HandleGameStateChanged(GameStateChangedEvent evt)
        {
            _isRunning = evt.Current == GameState.Playing;
        }

        private void Update()
        {
            if (!_isRunning || _config == null || timeScale <= 0f) return;

            float dt = Mathf.Min(UnityEngine.Time.deltaTime, 0.1f);
            int prevMinute = Mathf.FloorToInt(MinuteOfDay);
            float closingMinute = _config.closingHour * 60f;

            float deltaGameMinutes = (dt / Mathf.Max(0.05f, _config.realSecondsPerGameMinute)) * timeScale;
            MinuteOfDay = Mathf.Min(closingMinute, MinuteOfDay + deltaGameMinutes);

            UpdateSunRotation();

            if (Mathf.FloorToInt(MinuteOfDay) != prevMinute)
            {
                PublishTick();
            }

            if (MinuteOfDay >= closingMinute)
            {
                _isRunning = false;
                OnClosingTimeReached?.Invoke();
            }
        }

        public void SetTimeScale(float scale)
        {
            timeScale = Mathf.Clamp(scale, 0f, 30f);
        }

        public void StartNextDay()
        {
            CurrentDay++;
            MinuteOfDay = _config != null ? _config.openingHour * 60f : 360f;
            UpdateSunRotation();
            PublishTick();
        }

        public void SetClock(int day, float minuteOfDay)
        {
            CurrentDay = Mathf.Max(1, day);
            MinuteOfDay = Mathf.Clamp(minuteOfDay, 0f, 1439f);
            UpdateSunRotation();
            PublishTick();
        }

        private void PublishTick()
        {
            _events?.Publish(new TimeTickEvent(CurrentDay, CurrentHour, CurrentMinute, CurrentPhase, IsShopOpen));
        }

        private void UpdateSunRotation()
        {
            if (sunDirectionalLight == null) return;
            float t = Mathf.InverseLerp(360f, 1140f, MinuteOfDay); // 06:00 to 19:00
            float pitch = Mathf.Sin(Mathf.Clamp01(t) * Mathf.PI) * 72f + 8f;
            float yaw = Mathf.Lerp(-65f, 65f, Mathf.Clamp01(t));
            sunDirectionalLight.transform.rotation = Quaternion.Euler(pitch, yaw, 0f);
        }

        private static DayPhase ResolvePhase(int hour)
        {
            if (hour >= 5 && hour < 12) return DayPhase.Morning;
            if (hour >= 12 && hour < 17) return DayPhase.Afternoon;
            if (hour >= 17 && hour < 20) return DayPhase.Evening;
            return DayPhase.Night;
        }
    }
}`,
  },
  {
    id: 'game_manager',
    fileName: 'GameManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Core/GameManager.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Central state machine (MainMenu, Playing, Paused, GameOver) with safe initialization, closing-time settlement, and Inspector debug verification hooks.',
    gameObjectTarget: '_ChaiEmpireCore',
    inspectorAssignments: [
      'services -> GameServices on same GameObject',
      'timeManager -> TimeSystem (GameTimeManager)',
      'initialState -> Playing (when testing ChaiShop.unity directly) or MainMenu',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Core
{
    [DefaultExecutionOrder(-50)]
    public sealed class GameManager : MonoBehaviour
    {
        [Header("Dependencies")]
        [SerializeField] private GameServices services;
        [SerializeField] private GameTimeManager timeManager;

        [Header("Startup")]
        [Tooltip("Use Playing when testing ChaiShop.unity directly; MainMenu when booting from MainMenu.unity")]
        [SerializeField] private GameState initialState = GameState.Playing;
        [SerializeField] private KeyCode pauseToggleKey = KeyCode.Escape;

        public GameState CurrentState { get; private set; } = GameState.MainMenu;

        private void Awake()
        {
            if (services == null) services = GetComponent<GameServices>();
            if (services != null && !services.IsInitialized)
            {
                services.InitializeAll();
            }
        }

        private void OnEnable()
        {
            if (timeManager != null)
            {
                timeManager.OnClosingTimeReached += HandleClosingTimeReached;
            }
        }

        private void OnDisable()
        {
            if (timeManager != null)
            {
                timeManager.OnClosingTimeReached -= HandleClosingTimeReached;
            }
        }

        private void Start()
        {
            // Force initial state broadcast so PlayerCoreBridge and UI synchronize cleanly
            CurrentState = initialState == GameState.MainMenu ? GameState.Paused : GameState.MainMenu;
            SetState(initialState);
        }

        private void Update()
        {
            if (Input.GetKeyDown(pauseToggleKey))
            {
                if (CurrentState == GameState.Playing) PauseGame();
                else if (CurrentState == GameState.Paused) ResumeGame();
            }
        }

        public void SetState(GameState nextState)
        {
            if (CurrentState == nextState) return;

            GameState previous = CurrentState;
            CurrentState = nextState;

            // Keep Unity physics/audio consistent without breaking unscaled UI animations
            UnityEngine.Time.timeScale = nextState == GameState.Paused ? 0f : 1f;

            services?.Events?.Publish(new GameStateChangedEvent(previous, nextState));
        }

        public void StartGame() => SetState(GameState.Playing);
        public void PauseGame() { if (CurrentState == GameState.Playing) SetState(GameState.Paused); }
        public void ResumeGame() { if (CurrentState == GameState.Paused) SetState(GameState.Playing); }
        public void ReturnToMainMenu() => SetState(GameState.MainMenu);

        public void EndDay()
        {
            if (services == null || !services.IsInitialized) return;

            bool paidFullRent = services.Economy.SettleDailyRent(out int paid);
            Debug.Log($"[GameManager] Day {services.Time.CurrentDay} ended. Rent paid: Rs.{paid}. Bankrupt: {!paidFullRent}");
            SetState(GameState.GameOver);
        }

        public void StartNextDay()
        {
            if (services == null || !services.IsInitialized) return;
            services.Time.StartNextDay();
            SetState(GameState.Playing);
        }

        private void HandleClosingTimeReached()
        {
            if (CurrentState == GameState.Playing)
            {
                EndDay();
            }
        }

        [ContextMenu("Debug: Test Restock Tea (+10)")]
        private void DebugRestockTea()
        {
            if (services == null || !services.IsInitialized) return;
            if (services.Economy.Debit(80, "Debug Tea Restock"))
            {
                services.Inventory.AddStock("assam_tea", 10f);
                services.Progression.AddXp(12, "Restock");
            }
        }

        [ContextMenu("Debug: Save Game")]
        private void DebugSaveGame() => services?.Save?.SaveGame();

        [ContextMenu("Debug: Load Game")]
        private void DebugLoadGame() => services?.Save?.LoadGame();
    }
}`,
  },
  {
    id: 'scriptable_objects',
    fileName: 'ShopConfigData.cs & Data Assets',
    filePath: 'Assets/_ChaiEmpire/Scripts/Data/ShopConfigData.cs',
    folder: 'Data (ScriptableObjects)',
    status: 'New',
    summary: 'Configurable ScriptableObject definitions for ShopConfigData, IngredientData, and RecipeData (split into 3 files in Assets/_ChaiEmpire/Scripts/Data/).',
    gameObjectTarget: 'Assets/_ChaiEmpire/ScriptableObjects/ (.asset files)',
    inspectorAssignments: [
      'Create via Right-Click > Create > Chai Empire > Shop Config / Ingredient Data / Recipe Data',
      'Assign assets to GameServices, InventoryManager, and ProgressionManager',
    ],
    code: `// =========================================================================
// FILE 1: Assets/_ChaiEmpire/Scripts/Data/ShopConfigData.cs
// =========================================================================
using UnityEngine;

namespace ChaiEmpire.Data
{
    [CreateAssetMenu(fileName = "ShopConfig", menuName = "Chai Empire/Shop Config")]
    public sealed class ShopConfigData : ScriptableObject
    {
        public string shopName = "Kovai Brass Chai Kadai";
        [Range(0, 23)] public int openingHour = 6;
        [Range(1, 24)] public int closingHour = 22;
        [Min(0.1f)] public float realSecondsPerGameMinute = 1.5f;
        [Min(0)] public int startingCash = 2500;
        [Min(0)] public int dailyRent = 350;
    }
}

// =========================================================================
// FILE 2: Assets/_ChaiEmpire/Scripts/Data/IngredientData.cs
// =========================================================================
using UnityEngine;

namespace ChaiEmpire.Data
{
    public enum IngredientCategory { Tea, Dairy, Spice, Sweetener, Cup }

    [CreateAssetMenu(fileName = "Ingredient_", menuName = "Chai Empire/Ingredient Data")]
    public sealed class IngredientData : ScriptableObject
    {
        public string ingredientId = "assam_tea";
        public string displayName = "Assam CTC Tea Leaves";
        public string unitLabel = "scoops";
        public IngredientCategory category = IngredientCategory.Tea;
        [Min(1)] public int unitCost = 8;
        [Min(1)] public float packSize = 10f;
        [Min(1)] public float maxCapacity = 100f;
        [Min(0)] public float initialStock = 30f;
    }
}

// =========================================================================
// FILE 3: Assets/_ChaiEmpire/Scripts/Data/RecipeData.cs
// =========================================================================
using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Data
{
    [Serializable]
    public struct RecipeIngredientEntry
    {
        public IngredientData ingredient;
        [Min(0.01f)] public float requiredAmount;
    }

    [CreateAssetMenu(fileName = "Recipe_", menuName = "Chai Empire/Recipe Data")]
    public sealed class RecipeData : ScriptableObject
    {
        public string recipeId = "cutting_chai";
        public string displayName = "Coimbatore Cutting Chai";
        [Min(1)] public int basePrice = 20;
        [Min(1f)] public float prepDurationSeconds = 8f;
        [Min(1)] public int unlockRank = 1;
        public List<RecipeIngredientEntry> ingredients = new List<RecipeIngredientEntry>();
    }
}`,
  },
  {
    id: 'core_managers',
    fileName: 'Inventory, Economy & Progression Managers',
    filePath: 'Assets/_ChaiEmpire/Scripts/Inventory/InventoryManager.cs',
    folder: 'Services',
    status: 'New',
    summary: 'Concrete MonoBehaviour implementations of IInventoryService, IEconomyService, and IProgressionService.',
    gameObjectTarget: '_ChaiEmpireCore/InventorySystem, EconomySystem, ProgressionSystem',
    inspectorAssignments: [
      'InventoryManager.ingredientDefinitions -> Assign all 6 IngredientData assets',
      'EconomyManager -> Initialized automatically with ShopConfigData from GameServices',
      'ProgressionManager.rankThresholds -> [0, 120, 300, 600, 1000]',
    ],
    code: `// =========================================================================
// FILE 1: Assets/_ChaiEmpire/Scripts/Inventory/InventoryManager.cs
// =========================================================================
using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Data;

namespace ChaiEmpire.Inventory
{
    public sealed class InventoryManager : MonoBehaviour, IInventoryService
    {
        [SerializeField] private List<IngredientData> ingredientDefinitions = new List<IngredientData>();

        private readonly Dictionary<string, float> _stock = new Dictionary<string, float>();
        private readonly Dictionary<string, IngredientData> _lookup = new Dictionary<string, IngredientData>();
        private EventBus _events;

        public void Initialize(EventBus events)
        {
            _events = events;
            _stock.Clear();
            _lookup.Clear();

            foreach (var def in ingredientDefinitions)
            {
                if (def == null || string.IsNullOrEmpty(def.ingredientId)) continue;
                _lookup[def.ingredientId] = def;
                _stock[def.ingredientId] = Mathf.Clamp(def.initialStock, 0f, def.maxCapacity);
            }
        }

        public float GetStock(string ingredientId) =>
            _stock.TryGetValue(ingredientId, out float qty) ? qty : 0f;

        public bool HasStock(string ingredientId, float amount) =>
            amount <= 0f || GetStock(ingredientId) >= amount;

        public float AddStock(string ingredientId, float amount)
        {
            if (amount <= 0f || !_lookup.TryGetValue(ingredientId, out var def)) return 0f;

            float current = GetStock(ingredientId);
            float next = Mathf.Min(def.maxCapacity, current + amount);
            float added = next - current;

            if (added > 0f)
            {
                _stock[ingredientId] = next;
                _events?.Publish(new InventoryChangedEvent(ingredientId, next, added));
            }
            return added;
        }

        public bool ConsumeStock(string ingredientId, float amount)
        {
            if (amount <= 0f) return true;
            float current = GetStock(ingredientId);
            if (current < amount) return false;

            float next = Mathf.Max(0f, current - amount);
            _stock[ingredientId] = next;
            _events?.Publish(new InventoryChangedEvent(ingredientId, next, -amount));
            return true;
        }

        public IReadOnlyDictionary<string, float> GetAllStockSnapshot() =>
            new Dictionary<string, float>(_stock);

        public void LoadStockSnapshot(IReadOnlyDictionary<string, float> snapshot)
        {
            if (snapshot == null) return;
            foreach (var kv in snapshot)
            {
                if (_lookup.TryGetValue(kv.Key, out var def))
                {
                    _stock[kv.Key] = Mathf.Clamp(kv.Value, 0f, def.maxCapacity);
                }
            }
        }

        public IReadOnlyList<IngredientData> GetIngredientDefinitions() => ingredientDefinitions;
    }
}

// =========================================================================
// FILE 2: Assets/_ChaiEmpire/Scripts/Business/EconomyManager.cs
// =========================================================================
using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Data;

namespace ChaiEmpire.Business
{
    public sealed class EconomyManager : MonoBehaviour, IEconomyService
    {
        private EventBus _events;

        public int Balance { get; private set; }
        public int DailyRent { get; private set; }

        public void Initialize(ShopConfigData config, EventBus events)
        {
            _events = events;
            Balance = config.startingCash;
            DailyRent = config.dailyRent;
        }

        public bool CanAfford(int amount) => amount >= 0 && Balance >= amount;

        public bool Credit(int amount, string reason)
        {
            if (amount <= 0) return false;
            Balance += amount;
            _events?.Publish(new EconomyChangedEvent(Balance, amount, reason));
            return true;
        }

        public bool Debit(int amount, string reason)
        {
            if (amount <= 0 || Balance < amount) return false;
            Balance -= amount;
            _events?.Publish(new EconomyChangedEvent(Balance, -amount, reason));
            return true;
        }

        public bool SettleDailyRent(out int paidAmount)
        {
            if (Balance >= DailyRent)
            {
                paidAmount = DailyRent;
                Debit(DailyRent, "Daily Shop Rent");
                return true;
            }
            paidAmount = Balance;
            if (paidAmount > 0) Debit(paidAmount, "Partial Rent Settlement");
            return false;
        }

        public void LoadBalance(int amount)
        {
            Balance = Mathf.Max(0, amount);
            _events?.Publish(new EconomyChangedEvent(Balance, 0, "Loaded Save"));
        }
    }
}

// =========================================================================
// FILE 3: Assets/_ChaiEmpire/Scripts/Business/ProgressionManager.cs
// =========================================================================
using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Data;

namespace ChaiEmpire.Business
{
    public sealed class ProgressionManager : MonoBehaviour, IProgressionService
    {
        [SerializeField] private int[] rankXpThresholds = { 0, 120, 300, 600, 1000 };

        private EventBus _events;

        public int Xp { get; private set; }
        public int Reputation { get; private set; } = 72;
        public int Rank => ComputeRank(Xp);

        public void Initialize(EventBus events)
        {
            _events = events;
            Xp = 0;
            Reputation = 72;
        }

        public void AddXp(int amount, string reason)
        {
            if (amount <= 0) return;
            Xp += amount;
            _events?.Publish(new ProgressionChangedEvent(Rank, Xp, Reputation));
        }

        public void AdjustReputation(int delta)
        {
            Reputation = Mathf.Clamp(Reputation + delta, 0, 100);
            _events?.Publish(new ProgressionChangedEvent(Rank, Xp, Reputation));
        }

        public bool IsRecipeUnlocked(RecipeData recipe) =>
            recipe != null && Rank >= recipe.unlockRank;

        public void LoadProgression(int xp, int reputation)
        {
            Xp = Mathf.Max(0, xp);
            Reputation = Mathf.Clamp(reputation, 0, 100);
            _events?.Publish(new ProgressionChangedEvent(Rank, Xp, Reputation));
        }

        private int ComputeRank(int totalXp)
        {
            int rank = 1;
            for (int i = 0; i < rankXpThresholds.Length; i++)
            {
                if (totalXp >= rankXpThresholds[i]) rank = i + 1;
            }
            return rank;
        }
    }
}`,
  },
  {
    id: 'save_system',
    fileName: 'SaveManager.cs & GameSaveData.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/SaveSystem/SaveManager.cs',
    folder: 'SaveSystem',
    status: 'New',
    summary: 'Cross-platform (Windows PC + Android) JSON save/load persistence using Application.persistentDataPath.',
    gameObjectTarget: '_ChaiEmpireCore/SaveSystem',
    inspectorAssignments: ['saveFileName -> chai_empire_save.json'],
    code: `using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using ChaiEmpire.Core;

namespace ChaiEmpire.SaveSystem
{
    [Serializable]
    public struct StockSaveEntry
    {
        public string ingredientId;
        public float amount;
    }

    [Serializable]
    public sealed class GameSaveData
    {
        public int version = 1;
        public int day = 1;
        public float minuteOfDay = 360f;
        public int cash = 2500;
        public int xp = 0;
        public int reputation = 72;
        public List<StockSaveEntry> stockEntries = new List<StockSaveEntry>();
    }

    public sealed class SaveManager : MonoBehaviour
    {
        [SerializeField] private string saveFileName = "chai_empire_save.json";

        private GameServices _services;
        private string SavePath => Path.Combine(Application.persistentDataPath, saveFileName);

        public void Initialize(GameServices services)
        {
            _services = services;
        }

        public bool HasSaveFile() => File.Exists(SavePath);

        public bool SaveGame()
        {
            if (_services == null || !_services.IsInitialized) return false;

            var data = new GameSaveData
            {
                version = 1,
                day = _services.Time.CurrentDay,
                minuteOfDay = _services.Time.MinuteOfDay,
                cash = _services.Economy.Balance,
                xp = _services.Progression.Xp,
                reputation = _services.Progression.Reputation
            };

            foreach (var kv in _services.Inventory.GetAllStockSnapshot())
            {
                data.stockEntries.Add(new StockSaveEntry { ingredientId = kv.Key, amount = kv.Value });
            }

            try
            {
                string json = JsonUtility.ToJson(data, true);
                File.WriteAllText(SavePath, json);
                Debug.Log($"[SaveManager] Saved progress to {SavePath}");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[SaveManager] Save failed: {ex.Message}");
                return false;
            }
        }

        public bool LoadGame()
        {
            if (_services == null || !_services.IsInitialized || !File.Exists(SavePath)) return false;

            try
            {
                string json = File.ReadAllText(SavePath);
                var data = JsonUtility.FromJson<GameSaveData>(json);
                if (data == null || data.version != 1) return false;

                _services.Time.SetClock(data.day, data.minuteOfDay);
                _services.Economy.LoadBalance(data.cash);
                _services.Progression.LoadProgression(data.xp, data.reputation);

                var stockMap = new Dictionary<string, float>(data.stockEntries.Count);
                foreach (var entry in data.stockEntries)
                {
                    stockMap[entry.ingredientId] = entry.amount;
                }
                _services.Inventory.LoadStockSnapshot(stockMap);

                Debug.Log($"[SaveManager] Loaded Day {data.day} save cleanly.");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[SaveManager] Load failed: {ex.Message}");
                return false;
            }
        }
    }
}`,
  },
  {
    id: 'player_bridge',
    fileName: 'PlayerCoreBridge.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Player/PlayerCoreBridge.cs',
    folder: 'Player Preservation',
    status: 'Adapter (Preserves Existing)',
    summary: 'Non-invasive adapter that connects your existing PlayerController and PlayerCamera to GameManager states without modifying your working player scripts.',
    gameObjectTarget: 'Your Existing Player Prefab / GameObject',
    inspectorAssignments: [
      'services -> Drag _ChaiEmpireCore (GameServices) from Hierarchy',
      'existingMovementScripts -> Drag your existing PlayerController and PlayerCamera MonoBehaviours',
    ],
    code: `using UnityEngine;
using ChaiEmpire.Core;

namespace ChaiEmpire.Player
{
    /// <summary>
    /// Preserves your existing first-person PlayerController and PlayerCamera scripts untouched.
    /// Listens to GameStateChangedEvent to pause movement/look and manage PC cursor lock safely.
    /// </summary>
    public sealed class PlayerCoreBridge : MonoBehaviour
    {
        [Header("Core Reference")]
        [SerializeField] private GameServices services;

        [Header("Existing Preserved Player Components")]
        [Tooltip("Drag your existing working PlayerController and PlayerCamera scripts here.")]
        [SerializeField] private MonoBehaviour[] existingPlayerBehaviours;

        [SerializeField] private bool lockCursorInPlayingOnDesktop = true;

        private void Awake()
        {
            if (services == null)
            {
#if UNITY_2023_1_OR_NEWER
                services = FindFirstObjectByType<GameServices>();
#else
                services = FindObjectOfType<GameServices>();
#endif
            }
        }

        private void OnEnable()
        {
            if (services != null && services.Events != null)
            {
                services.Events.Subscribe<GameStateChangedEvent>(HandleGameStateChanged);
            }
        }

        private void OnDisable()
        {
            if (services != null && services.Events != null)
            {
                services.Events.Unsubscribe<GameStateChangedEvent>(HandleGameStateChanged);
            }
        }

        private void HandleGameStateChanged(GameStateChangedEvent evt)
        {
            bool isPlaying = evt.Current == GameState.Playing;

            if (existingPlayerBehaviours != null)
            {
                for (int i = 0; i < existingPlayerBehaviours.Length; i++)
                {
                    if (existingPlayerBehaviours[i] != null)
                    {
                        existingPlayerBehaviours[i].enabled = isPlaying;
                    }
                }
            }

#if !UNITY_ANDROID && !UNITY_IOS
            if (lockCursorInPlayingOnDesktop)
            {
                Cursor.lockState = isPlaying ? CursorLockMode.Locked : CursorLockMode.None;
                Cursor.visible = !isPlaying;
            }
#endif
        }
    }
}`,
  },
];
