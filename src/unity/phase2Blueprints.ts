import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

export interface UnityLayerTagSpec {
  kind: 'Layer' | 'Tag' | 'Collider';
  name: string;
  usage: string;
}

export const UNITY_PHASE2_LAYERS_TAGS: readonly UnityLayerTagSpec[] = [
  {
    kind: 'Layer',
    name: 'Interactable (Layer 8)',
    usage: 'Assign to every interactable equipment, door, placement slot, and pickup collider so the raycast LayerMask ignores walls/floors.',
  },
  {
    kind: 'Layer',
    name: 'HeldObject (Layer 9)',
    usage: 'Assigned temporarily to an object while carried in the first-person HandAnchor so the camera raycast passes right through the held item onto placement surfaces.',
  },
  {
    kind: 'Tag',
    name: 'KitchenEquipment',
    usage: 'Gas stoves, brass samovar boilers, and steam units for Phase 3 cooking hooks.',
  },
  {
    kind: 'Tag',
    name: 'StorageDoor',
    usage: 'Refrigerator doors, spice cabinets, and pantry shutters.',
  },
  {
    kind: 'Tag',
    name: 'HoldableProp',
    usage: 'Ingredient containers, tea tins, milk cans, clay kulhads, and copper tea vessels.',
  },
  {
    kind: 'Collider',
    name: 'Holdable Props (BoxCollider / CapsuleCollider + Rigidbody)',
    usage: 'Keep non-trigger Collider on root + Rigidbody (isKinematic = true while held or snapped to a PlacementSurface). Disable collider or switch to HeldObject layer while carried.',
  },
  {
    kind: 'Collider',
    name: 'Storage Doors & Counter Slots (BoxCollider)',
    usage: 'Place BoxCollider on the swinging door mesh pivot for doors, and a thin BoxCollider (height 0.08m, isTrigger = true) on PlacementSurface spots.',
  },
];

export const UNITY_PHASE2_INPUT_BINDINGS: readonly {
  action: string;
  pcBinding: string;
  androidBinding: string;
}[] = [
  { action: 'Move', pcBinding: 'W / A / S / D (Existing PlayerController)', androidBinding: 'Bottom-Left VirtualJoystickUI -> Vector2' },
  { action: 'Camera Look', pcBinding: 'Mouse Delta (Existing PlayerCamera)', androidBinding: 'Right-Half Touch Drag Panel -> LookDelta' },
  { action: 'Primary Interact', pcBinding: 'E Key', androidBinding: 'Contextual [Interact] Touch Button' },
  { action: 'Secondary / Quick Action', pcBinding: 'Left Mouse Button (Mouse0)', androidBinding: 'Contextual [Action / Put Down] Touch Button' },
  { action: 'Pause Menu', pcBinding: 'Escape Key', androidBinding: 'Top-Right Pause Icon Button' },
];

export const UNITY_PHASE2_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: 'Existing Player (Preserved Prefab)',
    indent: 0,
    components: ['Existing PlayerController', 'Existing PlayerCamera', 'PlayerCoreBridge', 'PlayerInputRouter (NEW)', 'PlayerInteractionController (NEW)'],
    notes: 'Do NOT replace PlayerController or PlayerCamera. PlayerInteractionController reads Camera.main / existing Camera reference.',
  },
  {
    name: 'Main Camera (Existing Child)',
    indent: 1,
    components: ['Camera'],
    notes: 'Assign to PlayerInteractionController.playerCamera.',
  },
  {
    name: 'HandHoldAnchor (NEW Empty Child of Camera)',
    indent: 2,
    components: ['Transform (Local Pos: 0.34, -0.26, 0.58)'],
    notes: 'Target transform where picked-up containers, cups, and vessels smoothly damp in first-person view.',
  },
  {
    name: 'DairyRefrigerator / DoorPivot',
    indent: 0,
    components: ['HingedStorageInteractable', 'ObjectHighlighter', 'BoxCollider (Layer: Interactable)'],
    notes: 'Assign interior HoldableObject colliders or PlacementSurfaces to childProtectedInteractables so closed doors block pickups.',
  },
  {
    name: 'GasStove / Burner01',
    indent: 0,
    components: ['GasStoveInteractable', 'PlacementSurface (Allowed: Vessel)', 'ObjectHighlighter', 'BoxCollider (Layer: Interactable)'],
    notes: 'Assign FlameVFX GameObject and AudioSource for live ignition feedback.',
  },
  {
    name: 'BrassSamovar / BoilerTap',
    indent: 0,
    components: ['SamovarBoilerInteractable', 'ObjectHighlighter', 'BoxCollider (Layer: Interactable)'],
    notes: 'Primary [E] opens station inspection; Secondary [LMB] dispenses hot chai into a held cup or vessel.',
  },
  {
    name: 'MobileControlsCanvas (Android Active Only)',
    indent: 0,
    components: ['Canvas', 'VirtualJoystickUI', 'TouchLookZoneUI', 'InteractionPromptHUD'],
    notes: 'Auto-enabled on Android/iOS or when ForceMobileUI is toggled in Inspector for Editor testing.',
  },
];

export const UNITY_PHASE2_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '1. Raycast Distance, LayerMask & Highlighting',
    steps: [
      'Create Layer 8 "Interactable" and Layer 9 "HeldObject" in Project Settings > Tags and Layers.',
      'Set PlayerInteractionController.interactionDistance to 3.2 and interactableMask to Interactable only.',
      'Look at the Brass Samovar from 5m away (no prompt/highlight), walk within 3.2m (highlight activates and contextual prompt appears).',
    ],
    expectedResult: 'Raycast hits only Layer 8 props within 3.2m; looking away clears highlight immediately.',
  },
  {
    title: '2. Closed Storage Blocking & Hinged Door Swing',
    steps: [
      'Aim through the glass Dairy Refrigerator door at the Chilled Milk Can while the door is closed and press E.',
      'Verify an invalid-action warning appears ("Open Dairy Refrigerator first") and pickup is rejected.',
      'Aim at the door handle, press E to swing it open, then pick up the Milk Can.',
    ],
    expectedResult: 'Closed storage prevents reaching interior items; opening swings smoothly and unlocks interior pickups.',
  },
  {
    title: '3. Pick Up, Carry, Invalid Placement & Put Down',
    steps: [
      'Pick up the Clay Kulhad Cup with E and verify it glides to HandHoldAnchor in first-person view.',
      'Try picking up the Assam Tea Canister while holding the cup (verify "Hands full" warning).',
      'Try placing the Clay Kulhad onto the Gas Stove Burner (verify "Only vessels allowed" warning), then place it on the Marble Counter PlacementSurface.',
    ],
    expectedResult: 'Physics/layers switch cleanly during hold; invalid actions fail safely with readable feedback.',
  },
  {
    title: '4. Kitchen Equipment & Android Touch Simulation',
    steps: [
      'Left-click the Gas Stove Burner to ignite the flame, then left-click the Brass Samovar while holding a Clay Kulhad to dispense tea.',
      'Enable ForceMobileUI on PlayerInputRouter in the Unity Editor and test the Virtual Joystick, Touch Look Zone, and Contextual Interact/Action buttons.',
    ],
    expectedResult: 'PC (WASD + Mouse + E + LMB + Esc) and Android touch controls drive the exact same PlayerInteractionController without duplicating logic.',
  },
];

export const UNITY_PHASE2_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p2_interactable',
    fileName: 'IInteractable.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/IInteractable.cs',
    folder: 'Core',
    status: 'New',
    summary: 'Reusable Phase 2 interaction contract supporting primary [E] and secondary [LMB] actions, availability checks, and error reasons.',
    gameObjectTarget: 'Pure C# interfaces & structs (no GameObject component needed)',
    inspectorAssignments: ['None — implemented by HoldableObject, HingedStorageInteractable, and kitchen equipment'],
    code: `using UnityEngine;
using ChaiEmpire.Core;

namespace ChaiEmpire.Interaction
{
    public enum HoldableCategory
    {
        IngredientContainer = 0,
        Cup = 1,
        TeaVessel = 2
    }

    public readonly struct InteractionContext
    {
        public readonly GameServices Services;
        public readonly PlayerInteractionController Interactor;
        public readonly HoldableObject HeldObject;

        public InteractionContext(
            GameServices services,
            PlayerInteractionController interactor,
            HoldableObject heldObject)
        {
            Services = services;
            Interactor = interactor;
            HeldObject = heldObject;
        }
    }

    public readonly struct InteractionPromptData
    {
        public readonly string Title;
        public readonly string Subtitle;
        public readonly string PrimaryLabel;
        public readonly string SecondaryLabel;
        public readonly bool IsAvailable;
        public readonly string UnavailableReason;

        public InteractionPromptData(
            string title,
            string subtitle,
            string primaryLabel,
            string secondaryLabel = null,
            bool isAvailable = true,
            string unavailableReason = null)
        {
            Title = title;
            Subtitle = subtitle;
            PrimaryLabel = primaryLabel;
            SecondaryLabel = secondaryLabel;
            IsAvailable = isAvailable;
            UnavailableReason = unavailableReason;
        }
    }

    public readonly struct InteractionResult
    {
        public readonly bool Success;
        public readonly string FeedbackMessage;

        public InteractionResult(bool success, string feedbackMessage)
        {
            Success = success;
            FeedbackMessage = feedbackMessage;
        }

        public static InteractionResult Ok(string message) => new InteractionResult(true, message);
        public static InteractionResult Fail(string reason) => new InteractionResult(false, reason);
    }

    public interface IInteractable
    {
        Transform InteractionTransform { get; }
        InteractionPromptData GetPrompt(in InteractionContext context);
        InteractionResult OnPrimaryInteract(in InteractionContext context);
        InteractionResult OnSecondaryAction(in InteractionContext context);
    }
}`,
  },
  {
    id: 'p2_input_abstraction',
    fileName: 'PlayerInputRouter.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/PlayerInputRouter.cs',
    folder: 'Player Preservation',
    status: 'Adapter (Preserves Existing)',
    summary: 'Unified input abstraction for PC (Keyboard/Mouse) and Android (Virtual Joystick + Touch Look + Contextual Buttons) without replacing your existing PlayerController.',
    gameObjectTarget: 'Your Existing Player GameObject',
    inspectorAssignments: [
      'forceMobileControlsInEditor -> Toggle ON to preview Android controls inside Editor',
      'virtualJoystick -> Drag VirtualJoystickUI from MobileControlsCanvas',
      'touchLookSensitivity -> 0.22',
    ],
    code: `using UnityEngine;
using UnityEngine.EventSystems;

namespace ChaiEmpire.Interaction
{
    public interface IPlayerInputSource
    {
        Vector2 MoveInput { get; }
        Vector2 LookDelta { get; }
        bool PrimaryInteractPressed { get; }
        bool SecondaryActionPressed { get; }
        bool PausePressed { get; }
        bool IsMobileMode { get; }
    }

    /// <summary>
    /// Routes PC (Legacy Input / New Input compatible) and Android touch inputs behind one interface.
    /// Existing PlayerController can optionally read MoveInput/LookDelta on Android while staying untouched on PC.
    /// </summary>
    public sealed class PlayerInputRouter : MonoBehaviour, IPlayerInputSource
    {
        [Header("Platform Mode")]
        [SerializeField] private bool forceMobileControlsInEditor = false;
        [SerializeField] private KeyCode primaryInteractKey = KeyCode.E;
        [SerializeField] private KeyCode pauseKey = KeyCode.Escape;

        [Header("Android Touch UI References")]
        [SerializeField] private VirtualJoystickUI virtualJoystick;
        [SerializeField] private GameObject mobileControlsRoot;
        [SerializeField] private float touchLookSensitivity = 0.22f;

        private bool _queuedMobilePrimary;
        private bool _queuedMobileSecondary;
        private bool _queuedMobilePause;
        private Vector2 _mobileLookDelta;

        public bool IsMobileMode =>
#if UNITY_ANDROID || UNITY_IOS
            true;
#else
            forceMobileControlsInEditor;
#endif

        public Vector2 MoveInput { get; private set; }
        public Vector2 LookDelta { get; private set; }
        public bool PrimaryInteractPressed { get; private set; }
        public bool SecondaryActionPressed { get; private set; }
        public bool PausePressed { get; private set; }

        private void Start()
        {
            if (mobileControlsRoot != null)
            {
                mobileControlsRoot.SetActive(IsMobileMode);
            }
        }

        private void Update()
        {
            if (IsMobileMode)
            {
                MoveInput = virtualJoystick != null ? virtualJoystick.Direction : Vector2.zero;
                LookDelta = _mobileLookDelta;
                PrimaryInteractPressed = _queuedMobilePrimary;
                SecondaryActionPressed = _queuedMobileSecondary;
                PausePressed = _queuedMobilePause;

                _mobileLookDelta = Vector2.zero;
                _queuedMobilePrimary = false;
                _queuedMobileSecondary = false;
                _queuedMobilePause = false;
                return;
            }

            // Desktop PC inputs (safe against UI clicks)
            bool pointerOverUi = EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
            MoveInput = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
            LookDelta = new Vector2(Input.GetAxis("Mouse X"), Input.GetAxis("Mouse Y"));
            PrimaryInteractPressed = Input.GetKeyDown(primaryInteractKey);
            SecondaryActionPressed = !pointerOverUi && Input.GetMouseButtonDown(0);
            PausePressed = Input.GetKeyDown(pauseKey);
        }

        // Hook these to Android UI Buttons & TouchLookZoneUI
        public void TriggerMobilePrimaryInteract() => _queuedMobilePrimary = true;
        public void TriggerMobileSecondaryAction() => _queuedMobileSecondary = true;
        public void TriggerMobilePause() => _queuedMobilePause = true;
        public void AddMobileLookDelta(Vector2 pixelDelta) => _mobileLookDelta += pixelDelta * touchLookSensitivity;
    }

    public sealed class VirtualJoystickUI : MonoBehaviour, IDragHandler, IPointerDownHandler, IPointerUpHandler
    {
        [SerializeField] private RectTransform background;
        [SerializeField] private RectTransform handle;
        [SerializeField] private float handleRange = 48f;

        public Vector2 Direction { get; private set; }

        public void OnPointerDown(PointerEventData eventData) => OnDrag(eventData);

        public void OnDrag(PointerEventData eventData)
        {
            if (background == null) return;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(
                background, eventData.position, eventData.pressEventCamera, out Vector2 localPos);

            Vector2 clamped = Vector2.ClampMagnitude(localPos, handleRange);
            Direction = clamped / Mathf.Max(1f, handleRange);
            if (handle != null) handle.anchoredPosition = clamped;
        }

        public void OnPointerUp(PointerEventData eventData)
        {
            Direction = Vector2.zero;
            if (handle != null) handle.anchoredPosition = Vector2.zero;
        }
    }
}`,
  },
  {
    id: 'p2_interaction_controller',
    fileName: 'PlayerInteractionController.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/PlayerInteractionController.cs',
    folder: 'Player Preservation',
    status: 'New',
    summary: 'Camera-centered raycast interaction engine with configurable distance, LayerMask filtering, object highlighting, held-item damping, and invalid-action handling.',
    gameObjectTarget: 'Your Existing Player GameObject',
    inspectorAssignments: [
      'services -> _ChaiEmpireCore (GameServices)',
      'inputRouter -> PlayerInputRouter on Player',
      'playerCamera -> Existing First-Person Camera',
      'handHoldAnchor -> HandHoldAnchor child under Camera',
      'interactionDistance -> 3.2',
      'interactableLayerMask -> Interactable (Layer 8)',
      'heldObjectLayer -> 9 (HeldObject)',
    ],
    code: `using System;
using UnityEngine;
using ChaiEmpire.Core;

namespace ChaiEmpire.Interaction
{
    public sealed class PlayerInteractionController : MonoBehaviour
    {
        [Header("Dependencies (No Static Singletons)")]
        [SerializeField] private GameServices services;
        [SerializeField] private PlayerInputRouter inputRouter;
        [SerializeField] private Camera playerCamera;
        [SerializeField] private Transform handHoldAnchor;

        [Header("Raycast Configuration")]
        [Range(1.5f, 6.0f)]
        [SerializeField] private float interactionDistance = 3.2f;
        [SerializeField] private LayerMask interactableLayerMask = ~0;
        [SerializeField] private int heldObjectLayer = 9;
        [SerializeField] private float holdLerpSpeed = 16f;

        private IInteractable _focused;
        private ObjectHighlighter _focusedHighlighter;
        private HoldableObject _heldObject;
        private bool _interactionEnabled = true;

        public HoldableObject HeldObject => _heldObject;
        public float InteractionDistance
        {
            get => interactionDistance;
            set => interactionDistance = Mathf.Clamp(value, 1.5f, 6.0f);
        }

        public event Action<InteractionPromptData?> OnPromptChanged;
        public event Action<InteractionResult> OnInteractionFeedback;
        public event Action<HoldableObject> OnHeldObjectChanged;

        private void Awake()
        {
            if (playerCamera == null) playerCamera = Camera.main;
        }

        private void OnEnable()
        {
            services?.Events?.Subscribe<GameStateChangedEvent>(HandleGameStateChanged);
        }

        private void OnDisable()
        {
            services?.Events?.Unsubscribe<GameStateChangedEvent>(HandleGameStateChanged);
            ClearHighlight();
        }

        private void HandleGameStateChanged(GameStateChangedEvent evt)
        {
            _interactionEnabled = evt.Current == GameState.Playing;
            if (!_interactionEnabled)
            {
                ClearHighlight();
                OnPromptChanged?.Invoke(null);
            }
        }

        private void Update()
        {
            if (!_interactionEnabled || playerCamera == null || inputRouter == null) return;

            UpdateHeldObjectTransform();
            PerformCenterRaycast();

            if (_focused == null) return;

            var ctx = new InteractionContext(services, this, _heldObject);

            if (inputRouter.PrimaryInteractPressed)
            {
                InteractionResult result = _focused.OnPrimaryInteract(in ctx);
                OnInteractionFeedback?.Invoke(result);
                RefreshPrompt();
            }
            else if (inputRouter.SecondaryActionPressed)
            {
                InteractionResult result = _focused.OnSecondaryAction(in ctx);
                OnInteractionFeedback?.Invoke(result);
                RefreshPrompt();
            }
        }

        private void PerformCenterRaycast()
        {
            Ray ray = playerCamera.ViewportPointToRay(new Vector3(0.5f, 0.5f, 0f));
            IInteractable nextTarget = null;
            ObjectHighlighter nextHighlighter = null;

            if (Physics.Raycast(ray, out RaycastHit hit, interactionDistance, interactableLayerMask, QueryTriggerInteraction.Collide))
            {
                nextTarget = hit.collider.GetComponentInParent<IInteractable>();
                if (nextTarget != null)
                {
                    nextHighlighter = hit.collider.GetComponentInParent<ObjectHighlighter>();
                }
            }

            if (!ReferenceEquals(nextTarget, _focused))
            {
                ClearHighlight();
                _focused = nextTarget;
                _focusedHighlighter = nextHighlighter;
                RefreshPrompt();
            }
        }

        public void RefreshPrompt()
        {
            if (_focused == null)
            {
                OnPromptChanged?.Invoke(null);
                return;
            }

            var ctx = new InteractionContext(services, this, _heldObject);
            InteractionPromptData prompt = _focused.GetPrompt(in ctx);
            _focusedHighlighter?.SetHighlighted(true, prompt.IsAvailable);
            OnPromptChanged?.Invoke(prompt);
        }

        public bool TryPickUp(HoldableObject item)
        {
            if (item == null || _heldObject != null || handHoldAnchor == null) return false;
            _heldObject = item;
            _heldObject.OnPickedUp(handHoldAnchor, heldObjectLayer);
            OnHeldObjectChanged?.Invoke(_heldObject);
            return true;
        }

        public HoldableObject ReleaseHeldObject(Transform targetParent, Vector3 worldPos, Quaternion worldRot)
        {
            if (_heldObject == null) return null;
            HoldableObject released = _heldObject;
            _heldObject = null;
            released.OnPlacedDown(targetParent, worldPos, worldRot);
            OnHeldObjectChanged?.Invoke(null);
            return released;
        }

        private void UpdateHeldObjectTransform()
        {
            if (_heldObject == null || handHoldAnchor == null) return;
            float t = 1f - Mathf.Exp(-holdLerpSpeed * Time.deltaTime);
            _heldObject.transform.position = Vector3.Lerp(_heldObject.transform.position, handHoldAnchor.position, t);
            _heldObject.transform.rotation = Quaternion.Slerp(_heldObject.transform.rotation, handHoldAnchor.rotation, t);
        }

        private void ClearHighlight()
        {
            _focusedHighlighter?.SetHighlighted(false, true);
            _focusedHighlighter = null;
            _focused = null;
        }
    }
}`,
  },
  {
    id: 'p2_highlighter',
    fileName: 'ObjectHighlighter.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/ObjectHighlighter.cs',
    folder: 'Services',
    status: 'New',
    summary: 'Zero-allocation MaterialPropertyBlock emissive highlighter showing warm amber for available actions and muted terracotta for blocked actions.',
    gameObjectTarget: 'Any interactable prop, door, or equipment root',
    inspectorAssignments: [
      'targetRenderers -> Auto-populated from children if left empty',
      'availableTint -> #F4B956 (Warm Brass)',
      'unavailableTint -> #E05A3A (Blocked Terracotta)',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Interaction
{
    public sealed class ObjectHighlighter : MonoBehaviour
    {
        [SerializeField] private Renderer[] targetRenderers;
        [SerializeField] private Color availableTint = new Color(0.96f, 0.72f, 0.34f, 1f);
        [SerializeField] private Color unavailableTint = new Color(0.88f, 0.35f, 0.23f, 1f);
        [SerializeField] private float emissionStrength = 0.32f;

        private static readonly int EmissionColorId = Shader.PropertyToID("_EmissionColor");
        private MaterialPropertyBlock _mpb;

        private void Awake()
        {
            _mpb = new MaterialPropertyBlock();
            if (targetRenderers == null || targetRenderers.Length == 0)
            {
                targetRenderers = GetComponentsInChildren<Renderer>(true);
            }
        }

        public void SetHighlighted(bool active, bool isAvailable)
        {
            if (targetRenderers == null) return;
            Color tint = active ? (isAvailable ? availableTint : unavailableTint) * emissionStrength : Color.black;

            for (int i = 0; i < targetRenderers.Length; i++)
            {
                Renderer r = targetRenderers[i];
                if (r == null) continue;
                r.GetPropertyBlock(_mpb);
                _mpb.SetColor(EmissionColorId, tint);
                r.SetPropertyBlock(_mpb);
            }
        }
    }
}`,
  },
  {
    id: 'p2_holdable_placement',
    fileName: 'HoldableObject.cs & PlacementSurface.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/HoldableObject.cs',
    folder: 'Services',
    status: 'New',
    summary: 'Pick up and put down ingredient containers, cups, and tea vessels with safe layer switching, category filtering, and closed-storage guards.',
    gameObjectTarget: 'Ingredient Containers, Clay Kulhads, Copper Tea Vessels & Counter Placement Slots',
    inspectorAssignments: [
      'HoldableObject.category -> IngredientContainer / Cup / TeaVessel',
      'HoldableObject.enclosingDoor -> Drag HingedStorageInteractable if stored inside Fridge/Cabinet',
      'PlacementSurface.allowedCategories -> Configure which categories can rest on this spot',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Interaction
{
    [RequireComponent(typeof(Collider))]
    public sealed class HoldableObject : MonoBehaviour, IInteractable
    {
        [SerializeField] private string displayName = "Clay Kulhad Cup";
        [SerializeField] private HoldableCategory category = HoldableCategory.Cup;
        [SerializeField] private HingedStorageInteractable enclosingDoor;
        [SerializeField] private Rigidbody body;

        private int _originalLayer;
        private PlacementSurface _currentSurface;
        private bool _isFilled;

        public string DisplayName => displayName;
        public HoldableCategory Category => category;
        public bool IsFilled => _isFilled;
        public Transform InteractionTransform => transform;

        private void Awake()
        {
            _originalLayer = gameObject.layer;
            if (body == null) body = GetComponent<Rigidbody>();
        }

        public void SetCurrentSurface(PlacementSurface surface) => _currentSurface = surface;

        public void MarkFilled() => _isFilled = true;

        public InteractionPromptData GetPrompt(in InteractionContext context)
        {
            if (enclosingDoor != null && !enclosingDoor.IsOpen)
            {
                return new InteractionPromptData(displayName, $"Inside {enclosingDoor.DisplayName}", "Blocked", null, false, $"Open {enclosingDoor.DisplayName} first.");
            }
            if (context.HeldObject != null)
            {
                return new InteractionPromptData(displayName, $"Holding {context.HeldObject.DisplayName}", "Hands Full", null, false, "Place your held item down first.");
            }
            return new InteractionPromptData(displayName, _isFilled ? "Filled · Hot Chai" : category.ToString(), "Pick Up");
        }

        public InteractionResult OnPrimaryInteract(in InteractionContext context)
        {
            if (enclosingDoor != null && !enclosingDoor.IsOpen)
                return InteractionResult.Fail($"Open {enclosingDoor.DisplayName} first.");

            if (context.HeldObject != null)
                return InteractionResult.Fail("Hands full — place your held object down first.");

            if (context.Interactor.TryPickUp(this))
            {
                _currentSurface?.ClearOccupant(this);
                _currentSurface = null;
                enclosingDoor = null;
                return InteractionResult.Ok($"Picked up {displayName}");
            }
            return InteractionResult.Fail("Unable to pick up item.");
        }

        public InteractionResult OnSecondaryAction(in InteractionContext context) => OnPrimaryInteract(in context);

        public void OnPickedUp(Transform anchor, int heldLayer)
        {
            if (body != null) body.isKinematic = true;
            SetLayerRecursive(gameObject, heldLayer);
            transform.SetParent(anchor, true);
        }

        public void OnPlacedDown(Transform newParent, Vector3 worldPos, Quaternion worldRot)
        {
            transform.SetParent(newParent, true);
            transform.SetPositionAndRotation(worldPos, worldRot);
            SetLayerRecursive(gameObject, _originalLayer);
            if (body != null) body.isKinematic = true;
        }

        private static void SetLayerRecursive(GameObject go, int layer)
        {
            go.layer = layer;
            foreach (Transform child in go.transform) SetLayerRecursive(child.gameObject, layer);
        }
    }

    [RequireComponent(typeof(Collider))]
    public sealed class PlacementSurface : MonoBehaviour, IInteractable
    {
        [SerializeField] private string surfaceName = "Marble Counter";
        [SerializeField] private Transform snapPoint;
        [SerializeField] private HoldableCategory[] allowedCategories = { HoldableCategory.Cup, HoldableCategory.IngredientContainer, HoldableCategory.TeaVessel };
        [SerializeField] private HingedStorageInteractable enclosingDoor;

        private HoldableObject _occupant;
        public HoldableObject Occupant => _occupant;
        public Transform InteractionTransform => transform;

        public void ClearOccupant(HoldableObject item)
        {
            if (_occupant == item) _occupant = null;
        }

        public InteractionPromptData GetPrompt(in InteractionContext context)
        {
            if (enclosingDoor != null && !enclosingDoor.IsOpen)
                return new InteractionPromptData(surfaceName, "Storage Closed", "Blocked", null, false, $"Open {enclosingDoor.DisplayName} first.");

            if (context.HeldObject == null)
                return new InteractionPromptData(surfaceName, "Empty Surface", "Nothing Held", null, false, "Pick up an item to place here.");

            if (_occupant != null)
                return new InteractionPromptData(surfaceName, "Occupied", "Occupied", null, false, $"{surfaceName} is already occupied.");

            if (!IsAllowed(context.HeldObject.Category))
                return new InteractionPromptData(surfaceName, "Incompatible", "Cannot Place", null, false, $"{context.HeldObject.DisplayName} does not belong on {surfaceName}.");

            return new InteractionPromptData(surfaceName, $"Place {context.HeldObject.DisplayName}", "Place Down", "Put Down");
        }

        public InteractionResult OnPrimaryInteract(in InteractionContext context)
        {
            if (enclosingDoor != null && !enclosingDoor.IsOpen)
                return InteractionResult.Fail($"Open {enclosingDoor.DisplayName} first.");
            if (context.HeldObject == null)
                return InteractionResult.Fail("Hold an object to place it here.");
            if (_occupant != null)
                return InteractionResult.Fail($"{surfaceName} is already occupied.");
            if (!IsAllowed(context.HeldObject.Category))
                return InteractionResult.Fail($"{context.HeldObject.DisplayName} cannot be placed on {surfaceName}.");

            Transform target = snapPoint != null ? snapPoint : transform;
            _occupant = context.Interactor.ReleaseHeldObject(target, target.position, target.rotation);
            _occupant?.SetCurrentSurface(this);
            return InteractionResult.Ok($"Placed {_occupant?.DisplayName} on {surfaceName}");
        }

        public InteractionResult OnSecondaryAction(in InteractionContext context) => OnPrimaryInteract(in context);

        private bool IsAllowed(HoldableCategory cat)
        {
            for (int i = 0; i < allowedCategories.Length; i++)
                if (allowedCategories[i] == cat) return true;
            return false;
        }
    }
}`,
  },
  {
    id: 'p2_storage_equipment',
    fileName: 'HingedStorage & KitchenEquipmentInteractables.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Interaction/KitchenEquipmentInteractables.cs',
    folder: 'Services',
    status: 'New',
    summary: 'Hinged refrigerator/cabinet doors plus interactive Gas Stove Burner and Brass Samovar Boiler validating held cups/vessels.',
    gameObjectTarget: 'DairyRefrigerator/DoorPivot, SpiceCabinet/DoorPivot, GasStove/Burner01, BrassSamovar',
    inspectorAssignments: [
      'HingedStorageInteractable.openAngleY -> 98 (or -98 for right-hinged doors)',
      'GasStoveInteractable.flameVisual -> Blue gas burner ring child object',
      'SamovarBoilerInteractable.pourParticles -> Steam/tea stream ParticleSystem',
    ],
    code: `using UnityEngine;

namespace ChaiEmpire.Interaction
{
    public sealed class HingedStorageInteractable : MonoBehaviour, IInteractable
    {
        [SerializeField] private string displayName = "Dairy Refrigerator";
        [SerializeField] private Transform doorPivot;
        [SerializeField] private float openAngleY = 98f;
        [SerializeField] private float swingSpeed = 8f;

        private Quaternion _closedRot;
        private Quaternion _openRot;
        public bool IsOpen { get; private set; }
        public string DisplayName => displayName;
        public Transform InteractionTransform => transform;

        private void Awake()
        {
            if (doorPivot == null) doorPivot = transform;
            _closedRot = doorPivot.localRotation;
            _openRot = _closedRot * Quaternion.Euler(0f, openAngleY, 0f);
        }

        private void Update()
        {
            Quaternion target = IsOpen ? _openRot : _closedRot;
            doorPivot.localRotation = Quaternion.Slerp(doorPivot.localRotation, target, 1f - Mathf.Exp(-swingSpeed * Time.deltaTime));
        }

        public InteractionPromptData GetPrompt(in InteractionContext context) =>
            new InteractionPromptData(displayName, IsOpen ? "Open" : "Closed", IsOpen ? "Close Door" : "Open Door");

        public InteractionResult OnPrimaryInteract(in InteractionContext context)
        {
            IsOpen = !IsOpen;
            return InteractionResult.Ok(IsOpen ? $"Opened {displayName}" : $"Closed {displayName}");
        }

        public InteractionResult OnSecondaryAction(in InteractionContext context) => OnPrimaryInteract(in context);
    }

    public sealed class GasStoveInteractable : MonoBehaviour, IInteractable
    {
        [SerializeField] private GameObject flameVisual;
        [SerializeField] private PlacementSurface burnerSurface;
        public bool IsBurnerOn { get; private set; }
        public Transform InteractionTransform => transform;

        public InteractionPromptData GetPrompt(in InteractionContext context)
        {
            bool canPlaceVessel = context.HeldObject != null && context.HeldObject.Category == HoldableCategory.TeaVessel && burnerSurface != null && burnerSurface.Occupant == null;
            string primary = canPlaceVessel ? $"Place {context.HeldObject.DisplayName}" : (IsBurnerOn ? "Turn Off Burner" : "Ignite Gas Burner");
            string secondary = IsBurnerOn ? "Turn Off Flame" : "Ignite Flame";
            return new InteractionPromptData("Gas Stove Burner", IsBurnerOn ? "Flame Active" : "Burner Off", primary, secondary);
        }

        public InteractionResult OnPrimaryInteract(in InteractionContext context)
        {
            if (context.HeldObject != null && burnerSurface != null && burnerSurface.Occupant == null)
            {
                return burnerSurface.OnPrimaryInteract(in context);
            }
            return ToggleFlame();
        }

        public InteractionResult OnSecondaryAction(in InteractionContext context) => ToggleFlame();

        private InteractionResult ToggleFlame()
        {
            IsBurnerOn = !IsBurnerOn;
            if (flameVisual != null) flameVisual.SetActive(IsBurnerOn);
            return InteractionResult.Ok(IsBurnerOn ? "Gas stove ignited" : "Gas stove turned off");
        }
    }

    public sealed class SamovarBoilerInteractable : MonoBehaviour, IInteractable
    {
        public Transform InteractionTransform => transform;

        public InteractionPromptData GetPrompt(in InteractionContext context)
        {
            bool hasCupOrVessel = context.HeldObject != null &&
                (context.HeldObject.Category == HoldableCategory.Cup || context.HeldObject.Category == HoldableCategory.TeaVessel);

            return new InteractionPromptData(
                "Brass Samovar Boiler",
                "Boiler Simmering · Tap Ready",
                "Inspect Station",
                hasCupOrVessel ? $"Dispense into {context.HeldObject.DisplayName}" : "Open Tap (Hold Cup/Vessel)");
        }

        public InteractionResult OnPrimaryInteract(in InteractionContext context) =>
            InteractionResult.Ok("Opened Brass Samovar Station");

        public InteractionResult OnSecondaryAction(in InteractionContext context)
        {
            if (context.HeldObject == null ||
                (context.HeldObject.Category != HoldableCategory.Cup && context.HeldObject.Category != HoldableCategory.TeaVessel))
            {
                return InteractionResult.Fail("Hold a Clay Kulhad or Tea Vessel before opening the samovar tap.");
            }
            if (context.HeldObject.IsFilled)
            {
                return InteractionResult.Fail($"{context.HeldObject.DisplayName} is already filled.");
            }

            context.HeldObject.MarkFilled();
            context.Services?.Progression?.AddXp(8, "Samovar Dispense");
            return InteractionResult.Ok($"Dispensed steaming chai into {context.HeldObject.DisplayName}");
        }
    }
}`,
  },
];
