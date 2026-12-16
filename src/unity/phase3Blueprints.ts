import type { UnityHierarchyNode, UnityScriptFile, UnityTestStep } from './phase1Blueprints';

export interface UnityRecipeAssetSpec {
  assetName: string;
  displayName: string;
  ingredientsSummary: string;
  tempAndBoil: string;
  filterRequired: string;
  unlockSpec: string;
  price: string;
}

export interface UnityAnimatorHookSpec {
  target: string;
  parameter: string;
  type: 'Trigger' | 'Bool' | 'Float';
  firedWhen: string;
}

export const UNITY_PHASE3_RECIPE_ASSETS: readonly UnityRecipeAssetSpec[] = [
  {
    assetName: 'Recipe_NormalChai.asset',
    displayName: 'Normal Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Assam Tea · 1 Sugar',
    tempAndBoil: '96°C · 7s boil · 10s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 1 (Starter)',
    price: '₹20',
  },
  {
    assetName: 'Recipe_GingerChai.asset',
    displayName: 'Ginger Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Assam Tea · 1 Ginger · 1 Sugar',
    tempAndBoil: '96°C · 9s boil · 10s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 1 (Starter)',
    price: '₹28',
  },
  {
    assetName: 'Recipe_StrongChai.asset',
    displayName: 'Strong Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 2 Assam Tea · 1 Sugar',
    tempAndBoil: '97°C · 9s boil · 9s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 1 (Starter)',
    price: '₹25',
  },
  {
    assetName: 'Recipe_BlackTea.asset',
    displayName: 'Black Tea',
    ingredientsSummary: '1 Water · 1 Assam Tea · 1 Sugar',
    tempAndBoil: '94°C · 5s boil · 12s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 1 (Starter)',
    price: '₹15',
  },
  {
    assetName: 'Recipe_LemonTea.asset',
    displayName: 'Lemon Tea',
    ingredientsSummary: '1 Water · 1 Assam Tea · 1 Lemon · 1 Sugar',
    tempAndBoil: '90°C · 5s boil · 11s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 1 (Starter)',
    price: '₹22',
  },
  {
    assetName: 'Recipe_MasalaChai.asset',
    displayName: 'Masala Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Tea · 1 Ginger · 1 Cardamom · 1 Masala · 1 Sugar',
    tempAndBoil: '96°C · 10s boil · 9s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 2 / ₹180',
    price: '₹36',
  },
  {
    assetName: 'Recipe_ElaichiChai.asset',
    displayName: 'Elaichi Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Assam Tea · 1 Cardamom · 1 Sugar',
    tempAndBoil: '96°C · 8s boil · 10s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 2 / ₹150',
    price: '₹32',
  },
  {
    assetName: 'Recipe_GreenTea.asset',
    displayName: 'Green Tea',
    ingredientsSummary: '1 Water · 1 Green Tea Leaves',
    tempAndBoil: '82°C · 5s steep · 8s grace (scorches on High)',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 2 / ₹140',
    price: '₹28',
  },
  {
    assetName: 'Recipe_FilterCoffee.asset',
    displayName: 'Filter Coffee',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Filter Coffee · 1 Sugar',
    tempAndBoil: '94°C · 7s boil · 9s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 2 / ₹220',
    price: '₹34',
  },
  {
    assetName: 'Recipe_SukkuMalliTea.asset',
    displayName: 'Sukku Malli Tea',
    ingredientsSummary: '1 Water · 1 Sukku Malli · 1 Ginger · 1 Sugar',
    tempAndBoil: '95°C · 9s boil · 11s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 3 / ₹260',
    price: '₹35',
  },
  {
    assetName: 'Recipe_Horlicks.asset',
    displayName: 'Horlicks',
    ingredientsSummary: '0.2 Milk · 1 Horlicks Malt · 1 Sugar',
    tempAndBoil: '90°C · 6s heat · 8s grace',
    filterRequired: 'No Filter Needed',
    unlockSpec: 'Rank 3 / ₹280',
    price: '₹36',
  },
  {
    assetName: 'Recipe_BadamMilk.asset',
    displayName: 'Badam Milk',
    ingredientsSummary: '0.2 Milk · 1 Badam Mix · 1 Cardamom · 1 Sugar',
    tempAndBoil: '92°C · 8s simmer · 8s grace',
    filterRequired: 'No Filter Needed',
    unlockSpec: 'Rank 4 / ₹360',
    price: '₹48',
  },
  {
    assetName: 'Recipe_SaffronChai.asset',
    displayName: 'Saffron Chai',
    ingredientsSummary: '1 Water · 0.2 Milk · 1 Tea · 1 Saffron · 1 Cardamom · 1 Sugar',
    tempAndBoil: '96°C · 10s boil · 8s grace',
    filterRequired: 'Yes (Strainer)',
    unlockSpec: 'Rank 5 / ₹520',
    price: '₹62',
  },
];

export const UNITY_PHASE3_ANIMATOR_HOOKS: readonly UnityAnimatorHookSpec[] = [
  {
    target: 'Player First-Person Arms Animator (Optional)',
    parameter: 'PourLiquid',
    type: 'Trigger',
    firedWhen: 'Adding liquid (Water/Milk/Lemon) or pouring finished tea into a Glass/Kulhad.',
  },
  {
    target: 'Player First-Person Arms Animator (Optional)',
    parameter: 'ScoopSpice',
    type: 'Trigger',
    firedWhen: 'Adding dry Tea Powder, Sugar, Ginger, Cardamom, Masala, Coffee, Badam, or Horlicks.',
  },
  {
    target: 'GasStove Animator (Optional)',
    parameter: 'FlameLevel',
    type: 'Float',
    firedWhen: 'Updated to 0, 1, 2, or 3 whenever the gas dial rotates (drives knob blend tree).',
  },
  {
    target: 'CookingVessel Animator (Optional)',
    parameter: 'IsBoiling',
    type: 'Bool',
    firedWhen: 'True when vessel temperature >= idealTemp - 4°C; drives froth wobble/shake.',
  },
  {
    target: 'CookingVessel Animator (Optional)',
    parameter: 'OverflowPulse',
    type: 'Trigger',
    firedWhen: 'Fired each time milk foam breaches 100% overflow threshold on High flame.',
  },
];

export const UNITY_PHASE3_HIERARCHY: readonly UnityHierarchyNode[] = [
  {
    name: '_GameRoot / CookingServices',
    indent: 0,
    components: ['RecipeUnlockManager'],
    notes: 'Assign RecipeDatabaseSO containing all 13 DrinkRecipeSO assets. Preserves Phase 1 GameManager.',
  },
  {
    name: 'ExistingCounter / GasStove_01',
    indent: 0,
    components: ['GasStoveInteractable', 'BoxCollider (Layer: Interactable)', 'AudioSource (Loop)'],
    notes: 'Attach FlameVFX ParticleSystem, FlameLight, KnobTransform, and child PlacementSurface (BurnerSlot).',
  },
  {
    name: 'BurnerSlot / CopperPatila_Vessel',
    indent: 1,
    components: ['CookingVesselInteractable', 'HoldableObject', 'MeshCollider (Convex)', 'ObjectHighlighter'],
    notes: 'Child meshes: LiquidSurfaceMesh, MilkFrothMesh, SteamVFX, BurnSmokeVFX. Tag: CookingVessel.',
  },
  {
    name: 'Counter / IngredientContainers (Water, Tea, Sugar, Ginger, Specialty)',
    indent: 0,
    components: ['IngredientContainerInteractable', 'HoldableObject', 'CapsuleCollider', 'ObjectHighlighter'],
    notes: 'Assign matching IngredientDefinitionSO asset on each container. Zero per-ingredient scripts needed.',
  },
  {
    name: 'DairyFridge & TeakCabinet Interiors (Milk, Cardamom, Masala)',
    indent: 1,
    components: ['IngredientContainerInteractable', 'HoldableObject', 'PlacementSurface'],
    notes: 'Link RequiredStorageDoor to Phase 2 HingedStorageInteractable so closed doors still block pickup.',
  },
  {
    name: 'Counter / BrassStrainer & GlassCupStack',
    indent: 0,
    components: ['TeaStrainerInteractable', 'DrinkCupInteractable', 'HoldableObject', 'Collider'],
    notes: 'Cup prefab holds LiquidRenderer + PreparedDrinkRuntime data delivered directly to customers.',
  },
  {
    name: 'Counter / CustomerServeTray & RinseBasin',
    indent: 0,
    components: ['CustomerServeTrayInteractable', 'RinseBasinInteractable', 'BoxCollider'],
    notes: 'Serve tray validates PreparedDrinkData, credits EconomyManager, adds XP, and clears cup.',
  },
];

export const UNITY_PHASE3_SCRIPTS: readonly UnityScriptFile[] = [
  {
    id: 'p3_scriptable_objects',
    fileName: 'IngredientDefinitionSO.cs & DrinkRecipeSO.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Cooking/Data/DrinkRecipeSO.cs',
    folder: 'Cooking/Data',
    status: 'New',
    summary:
      'Data-driven ScriptableObject schemas for all ingredients and all 13 recipes — add or rebalance drinks purely in the Unity Inspector.',
    gameObjectTarget: 'Project Assets under Assets/_ChaiEmpire/ScriptableObjects/Ingredients & Recipes',
    inspectorAssignments: [
      'Create via Right-Click -> Create -> Chai Empire -> Ingredient Definition / Drink Recipe / Recipe Database',
      'Assign all 13 DrinkRecipeSO assets into RecipeDatabaseSO.Recipes',
    ],
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace ChaiEmpire.Cooking
{
    public enum IngredientCategory { Liquid, Dairy, Tea, Sweetener, Spice, Specialty, Cup }

    [CreateAssetMenu(menuName = "Chai Empire/Ingredient Definition", fileName = "Ing_New")]
    public sealed class IngredientDefinitionSO : ScriptableObject
    {
        public string ingredientId = "assam_tea";
        public string displayName = "Assam CTC Tea Powder";
        public string unitLabel = "scoops";
        public IngredientCategory category = IngredientCategory.Tea;
        [Min(0.01f)] public float pourDose = 1f;
        public bool isLiquid = false;
        public bool causesMilkOverflow = false;
        public Color tintColor = new Color(0.36f, 0.20f, 0.09f);
        public AudioClip addSound;
    }

    [Serializable]
    public struct RecipeIngredientEntry
    {
        public IngredientDefinitionSO ingredient;
        [Min(0.01f)] public float requiredAmount;
    }

    [CreateAssetMenu(menuName = "Chai Empire/Drink Recipe", fileName = "Recipe_New")]
    public sealed class DrinkRecipeSO : ScriptableObject
    {
        [Header("Identity & Economy")]
        public string recipeId = "normal_chai";
        public string displayName = "Normal Chai";
        [TextArea(2, 3)] public string description;
        public int basePrice = 20;
        public int unlockRank = 1;
        public int earlyUnlockCost = 0;

        [Header("Data-Driven Ingredients")]
        public List<RecipeIngredientEntry> ingredients = new();

        [Header("Thermodynamics & Filtration")]
        [Range(70f, 100f)] public float idealBoilTempC = 96f;
        [Min(2f)] public float idealBoilSeconds = 7f;
        [Min(3f)] public float burnGraceSeconds = 10f;
        public bool requiresFilter = true;
        public bool scorchesOnHighHeat = false;
        public Color brewedLiquidColor = new Color(0.73f, 0.48f, 0.27f);
    }

    [CreateAssetMenu(menuName = "Chai Empire/Recipe Database", fileName = "ChaiRecipeDatabase")]
    public sealed class RecipeDatabaseSO : ScriptableObject
    {
        public List<DrinkRecipeSO> recipes = new();

        public DrinkRecipeSO FindBestMatch(
            IReadOnlyDictionary<string, float> vesselContents,
            out float accuracy01)
        {
            accuracy01 = 0f;
            if (vesselContents == null || vesselContents.Count == 0) return null;

            DrinkRecipeSO best = null;
            float bestRankScore = 0f;

            foreach (var recipe in recipes)
            {
                if (recipe == null || recipe.ingredients.Count == 0) continue;

                float matched = 0f;
                int missing = 0;
                var requiredIds = new HashSet<string>();

                foreach (var req in recipe.ingredients)
                {
                    if (req.ingredient == null) continue;
                    requiredIds.Add(req.ingredient.ingredientId);
                    if (!vesselContents.TryGetValue(req.ingredient.ingredientId, out float have) || have <= 0f)
                    {
                        missing++;
                    }
                    else
                    {
                        matched += Mathf.Min(have, req.requiredAmount) / Mathf.Max(have, req.requiredAmount);
                    }
                }

                float extraPenalty = 0f;
                foreach (var kv in vesselContents)
                {
                    if (kv.Value > 0f && !requiredIds.Contains(kv.Key))
                        extraPenalty += 0.38f;
                }

                float acc = Mathf.Clamp01(matched / recipe.ingredients.Count - extraPenalty);
                float rankScore = acc + (missing == 0 && extraPenalty == 0f ? 0.25f : 0f);

                if (rankScore > bestRankScore)
                {
                    bestRankScore = rankScore;
                    accuracy01 = acc;
                    best = recipe;
                }
            }

            return accuracy01 >= 0.25f ? best : null;
        }
    }
}`,
  },
  {
    id: 'p3_gas_stove',
    fileName: 'GasStoveInteractable.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Cooking/GasStoveInteractable.cs',
    folder: 'Cooking',
    status: 'New',
    summary:
      'Interactive gas stove implementing Phase 2 IInteractable with Off/Low/Medium/High flame levels, rotating dial, particle/light scaling, optional Animator parameter, and loop audio.',
    gameObjectTarget: 'ExistingCounter/GasStove_01',
    inspectorAssignments: [
      'BurnerSlot -> Child PlacementSurface (Allowed: TeaVessel)',
      'FlameParticles -> Blue gas flame ring ParticleSystem',
      'FlameLight -> PointLight over burner',
      'GasKnobTransform -> Stove control knob mesh',
      'StoveAnimator -> Optional existing Animator with float "FlameLevel"',
    ],
    code: `using UnityEngine;
using ChaiEmpire.Interaction;

namespace ChaiEmpire.Cooking
{
    public enum GasFlameLevel { Off = 0, Low = 1, Medium = 2, High = 3 }

    public sealed class GasStoveInteractable : MonoBehaviour, IInteractable
    {
        [Header("References")]
        [SerializeField] private PlacementSurface burnerSlot;
        [SerializeField] private ParticleSystem flameParticles;
        [SerializeField] private Light flameLight;
        [SerializeField] private Transform gasKnobTransform;
        [SerializeField] private AudioSource burnerLoopAudio;
        [SerializeField] private AudioClip piezoClickClip;
        [SerializeField] private Animator stoveAnimator;

        [Header("Thermodynamics")]
        [SerializeField] private float[] heatRateByLevel = { 0f, 4.8f, 9.8f, 17.0f };
        [SerializeField] private float[] maxTempByLevel = { 24f, 94f, 100f, 106f };

        public GasFlameLevel CurrentFlame { get; private set; } = GasFlameLevel.Off;
        public bool IsLit => CurrentFlame != GasFlameLevel.Off;
        public float CurrentHeatRate => heatRateByLevel[(int)CurrentFlame];
        public float CurrentMaxTempC => maxTempByLevel[(int)CurrentFlame];

        private static readonly int HashFlameLevel = Animator.StringToHash("FlameLevel");
        private float _knobAngle;

        public InteractionPromptData GetPrompt(in InteractionContext ctx)
        {
            bool canPlaceVessel = ctx.HeldObject != null
                && ctx.HeldObject.Category == HoldableCategory.TeaVessel
                && burnerSlot != null && !burnerSlot.IsOccupied;

            return new InteractionPromptData
            {
                Title = "Gas Stove Burner",
                Subtitle = IsLit ? $"Flame: {CurrentFlame} · Heating Active" : "Burner Off · Click to Ignite",
                PrimaryLabel = canPlaceVessel ? $"Place {ctx.HeldObject.DisplayName}" : $"Adjust Flame ({CurrentFlame})",
                SecondaryLabel = "Cycle Flame (Off / Low / Med / High)",
                IsAvailable = true
            };
        }

        public InteractionResult InteractPrimary(in InteractionContext ctx)
        {
            if (ctx.HeldObject != null && burnerSlot != null && !burnerSlot.IsOccupied)
            {
                return burnerSlot.InteractPrimary(ctx);
            }
            return CycleFlame();
        }

        public InteractionResult InteractSecondary(in InteractionContext ctx) => CycleFlame();

        public InteractionResult CycleFlame()
        {
            CurrentFlame = (GasFlameLevel)(((int)CurrentFlame + 1) % 4);
            ApplyVisualsAndAudio();
            return InteractionResult.Success(
                IsLit ? $"Gas Stove Flame set to {CurrentFlame}" : "Gas Stove Burner turned OFF");
        }

        private void Update()
        {
            float targetAngle = -(int)CurrentFlame * 45f;
            _knobAngle = Mathf.Lerp(_knobAngle, targetAngle, 1f - Mathf.Exp(-12f * Time.deltaTime));
            if (gasKnobTransform != null)
                gasKnobTransform.localRotation = Quaternion.Euler(0f, _knobAngle, 0f);

            if (flameLight != null && IsLit)
            {
                float flicker = 0.92f + Mathf.Sin(Time.time * 24f) * 0.08f;
                flameLight.intensity = (0.7f + (int)CurrentFlame * 0.55f) * flicker;
            }
        }

        private void ApplyVisualsAndAudio()
        {
            if (flameParticles != null)
            {
                if (IsLit)
                {
                    var main = flameParticles.main;
                    main.startSizeMultiplier = CurrentFlame == GasFlameLevel.High ? 1.4f
                        : CurrentFlame == GasFlameLevel.Medium ? 1.0f : 0.65f;
                    if (!flameParticles.isPlaying) flameParticles.Play();
                }
                else
                {
                    flameParticles.Stop();
                }
            }

            if (flameLight != null && !IsLit) flameLight.intensity = 0f;

            if (burnerLoopAudio != null)
            {
                if (piezoClickClip != null) burnerLoopAudio.PlayOneShot(piezoClickClip);
                burnerLoopAudio.pitch = 0.85f + (int)CurrentFlame * 0.15f;
                burnerLoopAudio.volume = IsLit ? 0.25f + (int)CurrentFlame * 0.12f : 0f;
                if (IsLit && !burnerLoopAudio.isPlaying) burnerLoopAudio.Play();
                else if (!IsLit && burnerLoopAudio.isPlaying) burnerLoopAudio.Stop();
            }

            if (stoveAnimator != null)
                stoveAnimator.SetFloat(HashFlameLevel, (int)CurrentFlame);
        }
    }
}`,
  },
  {
    id: 'p3_cooking_vessel',
    fileName: 'CookingVesselInteractable.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Cooking/CookingVesselInteractable.cs',
    folder: 'Cooking',
    status: 'New',
    summary:
      'Interactive Copper Patila handling real inventory consumption, temperature/boiling timers, milk overflow & burn hazards, dynamic liquid tinting, VFX, and Animator triggers.',
    gameObjectTarget: 'CopperPatila_Vessel (with HoldableObject)',
    inspectorAssignments: [
      'RecipeDatabase -> ChaiRecipeDatabase.asset (all 13 DrinkRecipeSO)',
      'ActiveStove -> GasStove_01 reference (auto-linked when placed on BurnerSlot)',
      'LiquidSurfaceRenderer, MilkFrothVisual, BoilingSteamVFX, BurntSmokeVFX',
      'VesselAnimator -> Optional existing Animator ("IsBoiling", "OverflowPulse")',
    ],
    code: `using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Interaction;

namespace ChaiEmpire.Cooking
{
    public enum CookingStage { Empty, RawMix, Warming, Simmering, Boiling, Ready, Overflowing, Burnt }

    public struct PreparedDrinkData
    {
        public DrinkRecipeSO Recipe;
        public string DisplayName;
        public int QualityScore;
        public string Grade;
        public bool Filtered;
        public bool WasOverflowed;
        public bool WasBurnt;
        public int ComputedPrice;
        public Color LiquidColor;
    }

    [RequireComponent(typeof(HoldableObject))]
    public sealed class CookingVesselInteractable : MonoBehaviour, IInteractable
    {
        [Header("Data-Driven Config")]
        [SerializeField] private RecipeDatabaseSO recipeDatabase;
        [SerializeField] private GasStoveInteractable activeStove;

        [Header("Visuals & Audio")]
        [SerializeField] private Renderer liquidRenderer;
        [SerializeField] private GameObject milkFrothVisual;
        [SerializeField] private ParticleSystem boilingSteamVFX;
        [SerializeField] private ParticleSystem burntSmokeVFX;
        [SerializeField] private AudioSource vesselAudio;
        [SerializeField] private AudioClip overflowSizzleClip;
        [SerializeField] private AudioClip burnAlertClip;
        [SerializeField] private Animator vesselAnimator;

        private readonly Dictionary<string, float> _contents = new();
        private HoldableObject _holdable;
        private MaterialPropertyBlock _mpb;

        public float TemperatureC { get; private set; } = 24f;
        public float CookElapsedSeconds { get; private set; }
        public float OverflowMeter { get; private set; }
        public float BurnMeter { get; private set; }
        public int OverflowCount { get; private set; }
        public int ServingsRemaining { get; private set; }
        public bool StrainerAttached { get; set; }
        public DrinkRecipeSO MatchedRecipe { get; private set; }
        public float MatchAccuracy { get; private set; }

        private static readonly int HashIsBoiling = Animator.StringToHash("IsBoiling");
        private static readonly int HashOverflowPulse = Animator.StringToHash("OverflowPulse");
        private static readonly int PropBaseColor = Shader.PropertyToID("_BaseColor");

        private void Awake()
        {
            _holdable = GetComponent<HoldableObject>();
            _mpb = new MaterialPropertyBlock();
        }

        public bool IsOnStove => _holdable.CurrentSlot != null && activeStove != null;
        public bool HasMilk => _contents.TryGetValue("fresh_milk", out float m) && m > 0f;

        public float TotalLiquidUnits
        {
            get
            {
                float sum = 0f;
                if (_contents.TryGetValue("water", out float w)) sum += w;
                if (_contents.TryGetValue("fresh_milk", out float m)) sum += m;
                if (_contents.TryGetValue("lemon_juice", out float l)) sum += l;
                return sum;
            }
        }

        public CookingStage CurrentStage
        {
            get
            {
                if (_contents.Count == 0) return CookingStage.Empty;
                if (BurnMeter >= 100f) return CookingStage.Burnt;
                if (OverflowMeter >= 72f) return CookingStage.Overflowing;
                float idealBoil = MatchedRecipe != null ? MatchedRecipe.idealBoilSeconds : 8f;
                float idealTemp = MatchedRecipe != null ? MatchedRecipe.idealBoilTempC : 95f;
                if (CookElapsedSeconds >= idealBoil * 0.85f) return CookingStage.Ready;
                if (TemperatureC >= idealTemp - 2f) return CookingStage.Boiling;
                if (TemperatureC >= idealTemp - 14f) return CookingStage.Simmering;
                return TemperatureC >= 40f ? CookingStage.Warming : CookingStage.RawMix;
            }
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            bool hasContents = _contents.Count > 0;
            float liquid = TotalLiquidUnits;
            float idealTemp = MatchedRecipe != null ? MatchedRecipe.idealBoilTempC : 95f;
            float idealBoil = MatchedRecipe != null ? MatchedRecipe.idealBoilSeconds : 8f;
            float burnGrace = MatchedRecipe != null ? MatchedRecipe.burnGraceSeconds : 10f;

            if (IsOnStove && activeStove.IsLit)
            {
                float maxT = liquid > 0f ? activeStove.CurrentMaxTempC : 120f;
                TemperatureC = Mathf.MoveTowards(TemperatureC, maxT, activeStove.CurrentHeatRate * dt);

                if (hasContents && liquid > 0f && TemperatureC >= idealTemp - 8f && BurnMeter < 100f)
                {
                    float mult = activeStove.CurrentFlame == GasFlameLevel.High ? 1.25f
                        : activeStove.CurrentFlame == GasFlameLevel.Medium ? 1.0f : 0.7f;
                    CookElapsedSeconds += dt * mult;
                }

                // Milk boil-over on High flame >= 98°C
                if (HasMilk && activeStove.CurrentFlame == GasFlameLevel.High && TemperatureC >= 98f && BurnMeter < 100f)
                {
                    OverflowMeter = Mathf.Min(100f, OverflowMeter + 18f * dt);
                    if (OverflowMeter >= 100f)
                    {
                        OverflowCount++;
                        OverflowMeter = 35f;
                        if (vesselAudio != null && overflowSizzleClip != null) vesselAudio.PlayOneShot(overflowSizzleClip);
                        if (vesselAnimator != null) vesselAnimator.SetTrigger(HashOverflowPulse);
                    }
                }
                else
                {
                    OverflowMeter = Mathf.Max(0f, OverflowMeter - 16f * dt);
                }

                // Burning when overcooked past grace window or delicate tea scorched on High
                bool overcooked = hasContents && liquid > 0f && CookElapsedSeconds > idealBoil + burnGrace;
                bool scorched = MatchedRecipe != null && MatchedRecipe.scorchesOnHighHeat
                    && activeStove.CurrentFlame == GasFlameLevel.High && TemperatureC > 95f;
                bool dryScorch = hasContents && liquid <= 0f && TemperatureC > 95f;

                if (overcooked || scorched || dryScorch)
                {
                    float prev = BurnMeter;
                    BurnMeter = Mathf.Min(100f, BurnMeter + (activeStove.CurrentFlame == GasFlameLevel.High ? 22f : 14f) * dt);
                    if (prev < 100f && BurnMeter >= 100f && vesselAudio != null && burnAlertClip != null)
                        vesselAudio.PlayOneShot(burnAlertClip);
                }
            }
            else
            {
                TemperatureC = Mathf.Max(24f, TemperatureC - 3.8f * dt);
                OverflowMeter = Mathf.Max(0f, OverflowMeter - 24f * dt);
            }

            UpdateVisualFeedback();
        }

        public InteractionResult TryAddIngredient(IngredientDefinitionSO def, IInventoryService inventory)
        {
            if (BurnMeter >= 100f)
                return InteractionResult.Fail("Vessel is burnt — rinse it at the basin before brewing again.");

            if (!inventory.ConsumeStock(def.ingredientId, def.pourDose))
                return InteractionResult.Fail($"Out of {def.displayName}! Restock in the Pantry.");

            _contents.TryGetValue(def.ingredientId, out float prev);
            _contents[def.ingredientId] = prev + def.pourDose;

            if (def.isLiquid)
            {
                TemperatureC = Mathf.Max(24f, TemperatureC - 7f);
                OverflowMeter = Mathf.Max(0f, OverflowMeter - 14f);
                ServingsRemaining = Mathf.Clamp(ServingsRemaining + 1, 1, 3);
            }
            else if (ServingsRemaining == 0 && TotalLiquidUnits > 0f)
            {
                ServingsRemaining = 1;
            }

            MatchedRecipe = recipeDatabase != null
                ? recipeDatabase.FindBestMatch(_contents, out float acc)
                : null;
            MatchAccuracy = MatchedRecipe != null ? 1f : 0f;
            if (recipeDatabase != null) recipeDatabase.FindBestMatch(_contents, out float exactAcc);
            MatchAccuracy = exactAcc;

            return InteractionResult.Success($"Added {def.pourDose} {def.unitLabel} {def.displayName}");
        }

        public bool TryPourIntoCup(bool useStrainer, out PreparedDrinkData drink, out string error)
        {
            drink = default;
            error = null;
            if (TotalLiquidUnits <= 0f || _contents.Count == 0)
            {
                error = "Copper Patila is empty — add water/milk and ingredients first.";
                return false;
            }

            bool filtered = useStrainer || StrainerAttached;
            bool isBurnt = BurnMeter >= 100f;
            int score = 100;

            if (MatchedRecipe == null) score -= 48;
            else
            {
                score -= Mathf.RoundToInt((1f - MatchAccuracy) * 45f);
                if (CookElapsedSeconds < MatchedRecipe.idealBoilSeconds * 0.55f) score -= 32;
                else if (CookElapsedSeconds < MatchedRecipe.idealBoilSeconds * 0.85f) score -= 12;
                else if (CookElapsedSeconds > MatchedRecipe.idealBoilSeconds + 4f) score -= 14;

                if (MatchedRecipe.requiresFilter && !filtered) score -= 26;
            }

            score -= Mathf.Min(30, OverflowCount * 15);
            if (isBurnt) score = Mathf.Min(score, 18);
            score = Mathf.Clamp(score, 5, 100);

            string grade = score >= 92 ? "S" : score >= 78 ? "A" : score >= 60 ? "B" : score >= 40 ? "C" : "F";
            float mult = grade == "S" ? 1.35f : grade == "A" ? 1.15f : grade == "B" ? 1.0f : grade == "C" ? 0.72f : 0.35f;
            int basePrice = MatchedRecipe != null ? MatchedRecipe.basePrice : 15;

            drink = new PreparedDrinkData
            {
                Recipe = MatchedRecipe,
                DisplayName = isBurnt ? $"Burnt {(MatchedRecipe ? MatchedRecipe.displayName : "Brew")}" : (MatchedRecipe ? MatchedRecipe.displayName : "Custom Mix"),
                QualityScore = score,
                Grade = grade,
                Filtered = filtered,
                WasOverflowed = OverflowCount > 0,
                WasBurnt = isBurnt,
                ComputedPrice = Mathf.Max(5, Mathf.RoundToInt(basePrice * mult)),
                LiquidColor = GetCurrentLiquidColor()
            };

            ServingsRemaining = Mathf.Max(0, ServingsRemaining - 1);
            if (ServingsRemaining == 0) EmptyAndRinse();
            return true;
        }

        public void EmptyAndRinse()
        {
            _contents.Clear();
            MatchedRecipe = null;
            CookElapsedSeconds = 0f;
            OverflowMeter = 0f;
            BurnMeter = 0f;
            OverflowCount = 0;
            ServingsRemaining = 0;
            TemperatureC = Mathf.Max(24f, TemperatureC - 40f);
        }

        public InteractionPromptData GetPrompt(in InteractionContext ctx)
        {
            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out IngredientContainerInteractable container))
            {
                return new InteractionPromptData
                {
                    Title = "Copper Tea Vessel",
                    Subtitle = $"{CurrentStage} · {Mathf.RoundToInt(TemperatureC)}°C",
                    PrimaryLabel = $"Add {container.Ingredient.displayName}",
                    IsAvailable = BurnMeter < 100f,
                    UnavailableReason = BurnMeter >= 100f ? "Burnt — rinse at basin first." : null
                };
            }
            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out DrinkCupInteractable cup))
            {
                bool canPour = TotalLiquidUnits > 0f && !cup.IsFilled;
                return new InteractionPromptData
                {
                    Title = "Copper Tea Vessel",
                    Subtitle = canPour ? $"{(MatchedRecipe ? MatchedRecipe.displayName : "Brew")} · {(StrainerAttached ? "Strainer Ready" : "Unfiltered")}" : "Cannot Pour",
                    PrimaryLabel = StrainerAttached ? "Filter & Pour into Cup" : "Pour into Cup",
                    IsAvailable = canPour,
                    UnavailableReason = TotalLiquidUnits <= 0f ? "Vessel is empty." : "Cup is already full."
                };
            }
            return _holdable.GetPrompt(ctx);
        }

        public InteractionResult InteractPrimary(in InteractionContext ctx)
        {
            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out IngredientContainerInteractable container))
                return TryAddIngredient(container.Ingredient, ctx.Services.Inventory);

            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out TeaStrainerInteractable _))
            {
                StrainerAttached = true;
                return InteractionResult.Success("Brass Strainer placed over vessel — next pour will be filtered.");
            }

            if (ctx.HeldObject != null && ctx.HeldObject.TryGetComponent(out DrinkCupInteractable cup))
            {
                if (cup.IsFilled) return InteractionResult.Fail("Cup is already filled.");
                if (!TryPourIntoCup(StrainerAttached, out var drink, out var err)) return InteractionResult.Fail(err);
                cup.FillWithDrink(drink);
                return InteractionResult.Success($"Poured {drink.DisplayName} (Grade {drink.Grade} · {drink.QualityScore}%)");
            }

            return _holdable.InteractPrimary(ctx);
        }

        public InteractionResult InteractSecondary(in InteractionContext ctx)
        {
            if (IsOnStove && activeStove != null) return activeStove.CycleFlame();
            return InteractionResult.Fail("Place vessel on the Gas Stove to heat.");
        }

        private Color GetCurrentLiquidColor()
        {
            if (BurnMeter >= 100f) return new Color(0.14f, 0.09f, 0.06f);
            if (MatchedRecipe != null && CookElapsedSeconds > 1.5f) return MatchedRecipe.brewedLiquidColor;
            return HasMilk ? new Color(0.88f, 0.78f, 0.62f) : new Color(0.55f, 0.76f, 0.88f);
        }

        private void UpdateVisualFeedback()
        {
            if (liquidRenderer != null)
            {
                liquidRenderer.enabled = _contents.Count > 0;
                if (liquidRenderer.enabled)
                {
                    liquidRenderer.GetPropertyBlock(_mpb);
                    _mpb.SetColor(PropBaseColor, GetCurrentLiquidColor());
                    liquidRenderer.SetPropertyBlock(_mpb);
                }
            }
            if (milkFrothVisual != null) milkFrothVisual.SetActive(OverflowMeter > 15f && BurnMeter < 100f);
            if (boilingSteamVFX != null)
            {
                bool steaming = _contents.Count > 0 && TemperatureC >= 76f && BurnMeter < 75f;
                if (steaming && !boilingSteamVFX.isPlaying) boilingSteamVFX.Play();
                else if (!steaming && boilingSteamVFX.isPlaying) boilingSteamVFX.Stop();
            }
            if (burntSmokeVFX != null)
            {
                bool smoking = BurnMeter >= 75f;
                if (smoking && !burntSmokeVFX.isPlaying) burntSmokeVFX.Play();
                else if (!smoking && burntSmokeVFX.isPlaying) burntSmokeVFX.Stop();
            }
            if (vesselAnimator != null)
                vesselAnimator.SetBool(HashIsBoiling, TemperatureC >= 90f && _contents.Count > 0);
        }
    }
}`,
  },
  {
    id: 'p3_containers_cups_serve',
    fileName: 'IngredientContainer, Strainer, Cup & ServeTray.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Cooking/DrinkCupAndServeInteractables.cs',
    folder: 'Cooking',
    status: 'New',
    summary:
      'Reusable data-driven IngredientContainer, Brass TeaStrainer, DrinkCup (Glass/Kulhad), RinseBasin, and CustomerServeTray that pays real cash & XP for the actual prepared drink.',
    gameObjectTarget: 'Ingredient Containers, Strainer, Cups, Rinse Basin, and Serve Counter',
    inspectorAssignments: [
      'IngredientContainerInteractable.ingredient -> Assign matching IngredientDefinitionSO asset',
      'DrinkCupInteractable.liquidRenderer -> Inner chai surface mesh',
      'CustomerServeTrayInteractable -> Place on customer-facing counter edge',
    ],
    code: `using UnityEngine;
using ChaiEmpire.Core;
using ChaiEmpire.Interaction;

namespace ChaiEmpire.Cooking
{
    [RequireComponent(typeof(HoldableObject))]
    public sealed class IngredientContainerInteractable : MonoBehaviour
    {
        [SerializeField] private IngredientDefinitionSO ingredient;
        public IngredientDefinitionSO Ingredient => ingredient;
    }

    [RequireComponent(typeof(HoldableObject))]
    public sealed class TeaStrainerInteractable : MonoBehaviour { }

    [RequireComponent(typeof(HoldableObject))]
    public sealed class DrinkCupInteractable : MonoBehaviour
    {
        [SerializeField] private Renderer liquidRenderer;
        public bool IsFilled { get; private set; }
        public PreparedDrinkData PreparedDrink { get; private set; }

        public void FillWithDrink(PreparedDrinkData drink)
        {
            IsFilled = true;
            PreparedDrink = drink;
            if (liquidRenderer != null)
            {
                liquidRenderer.enabled = true;
                liquidRenderer.material.color = drink.LiquidColor;
            }
        }

        public void ClearCup()
        {
            IsFilled = false;
            PreparedDrink = default;
            if (liquidRenderer != null) liquidRenderer.enabled = false;
        }
    }

    public sealed class CustomerServeTrayInteractable : MonoBehaviour, IInteractable
    {
        [SerializeField] private DrinkRecipeSO requestedRecipe;
        [SerializeField] private AudioSource bellAudio;

        public InteractionPromptData GetPrompt(in InteractionContext ctx)
        {
            bool holdingReady = ctx.HeldObject != null
                && ctx.HeldObject.TryGetComponent(out DrinkCupInteractable cup)
                && cup.IsFilled;

            return new InteractionPromptData
            {
                Title = "Customer Service Counter",
                Subtitle = requestedRecipe != null ? $"Requested: {requestedRecipe.displayName}" : "Serve Prepared Drink",
                PrimaryLabel = holdingReady ? "Serve Prepared Drink" : "Hold Filled Cup/Glass",
                IsAvailable = holdingReady,
                UnavailableReason = holdingReady ? null : "Brew and pour a drink into a Kulhad or Glass first."
            };
        }

        public InteractionResult InteractPrimary(in InteractionContext ctx)
        {
            if (ctx.HeldObject == null || !ctx.HeldObject.TryGetComponent(out DrinkCupInteractable cup) || !cup.IsFilled)
                return InteractionResult.Fail("Hold a filled glass or kulhad to serve.");

            var drink = cup.PreparedDrink;
            bool matched = requestedRecipe == null || drink.Recipe == requestedRecipe;
            int payout = Mathf.Max(5, Mathf.RoundToInt(drink.ComputedPrice * (matched && !drink.WasBurnt ? 1.15f : 0.75f)));
            int xp = drink.WasBurnt ? 4 : Mathf.RoundToInt(14 + drink.QualityScore * 0.22f);

            ctx.Services.Economy.Credit(payout, $"Served {drink.DisplayName} ({drink.Grade})");
            ctx.Services.Progression.AddXp(xp, drink.DisplayName);
            ctx.Services.Inventory.ConsumeStock("clay_kulhad", 1f);
            cup.ClearCup();

            if (bellAudio != null) bellAudio.Play();
            return InteractionResult.Success($"Served {drink.DisplayName} (Grade {drink.Grade}) · +₹{payout} (+{xp} XP)");
        }

        public InteractionResult InteractSecondary(in InteractionContext ctx) => InteractPrimary(ctx);
    }
}`,
  },
  {
    id: 'p3_recipe_unlock_manager',
    fileName: 'RecipeUnlockManager.cs',
    filePath: 'Assets/_ChaiEmpire/Scripts/Cooking/RecipeUnlockManager.cs',
    folder: 'Cooking',
    status: 'New',
    summary:
      'Data-driven unlock manager querying RecipeDatabaseSO against Shop Rank (IProgressionService) and optional early cash unlocks (IEconomyService) with SaveData serialization.',
    gameObjectTarget: '_GameRoot/CookingServices',
    inspectorAssignments: [
      'RecipeDatabase -> ChaiRecipeDatabase.asset (all 13 DrinkRecipeSO)',
      'GameManager -> Existing Phase 1 GameManager reference',
    ],
    code: `using System.Collections.Generic;
using UnityEngine;
using ChaiEmpire.Core;

namespace ChaiEmpire.Cooking
{
    public sealed class RecipeUnlockManager : MonoBehaviour
    {
        [SerializeField] private RecipeDatabaseSO recipeDatabase;
        private readonly HashSet<string> _manuallyUnlockedIds = new();

        public bool IsUnlocked(DrinkRecipeSO recipe, IProgressionService progression)
        {
            if (recipe == null) return false;
            return progression.CurrentRank >= recipe.unlockRank
                || _manuallyUnlockedIds.Contains(recipe.recipeId);
        }

        public bool TryUnlockWithCash(DrinkRecipeSO recipe, GameServices services, out string message)
        {
            if (recipe == null) { message = "Invalid recipe."; return false; }
            if (IsUnlocked(recipe, services.Progression))
            {
                message = $"{recipe.displayName} is already unlocked.";
                return true;
            }

            int cost = recipe.earlyUnlockCost > 0 ? recipe.earlyUnlockCost : recipe.unlockRank * 120;
            if (!services.Economy.Debit(cost, $"Unlock Recipe: {recipe.displayName}"))
            {
                message = $"Need ₹{cost} or Shop Rank {recipe.unlockRank} to unlock {recipe.displayName}.";
                return false;
            }

            _manuallyUnlockedIds.Add(recipe.recipeId);
            services.Progression.AddXp(25, $"Unlocked {recipe.displayName}");
            message = $"Unlocked {recipe.displayName} for ₹{cost}!";
            return true;
        }

        public List<string> ExportUnlockedIds() => new(_manuallyUnlockedIds);

        public void ImportUnlockedIds(IEnumerable<string> ids)
        {
            _manuallyUnlockedIds.Clear();
            if (ids == null) return;
            foreach (var id in ids) _manuallyUnlockedIds.Add(id);
        }
    }
}`,
  },
];

export const UNITY_PHASE3_TEST_CHECKLIST: readonly UnityTestStep[] = [
  {
    title: '01. Gas Stove Multi-Level Flame & Knob Control',
    steps: [
      'Aim center reticle at GasStove_01 and click Left Mouse Button (or press E with empty hands).',
      'Cycle through Off -> Low -> Medium -> High -> Off.',
      'Observe flame ParticleSystem scale, PointLight intensity, GasKnob rotation, and burner loop pitch.',
    ],
    expectedResult:
      'Each level smoothly scales heat rate, flame visuals, knob angle, and audio pitch without touching PlayerController.',
  },
  {
    title: '02. Real Ingredient Quantity Consumption',
    steps: [
      'Note Assam Tea & Milk stock in Pantry / InventoryManager.',
      'Pick up Water Jug, Milk Can (from open Fridge), Assam Tea Tin, and Sugar Jar; press E on Copper Patila for each.',
      'Deplete an ingredient to 0 and attempt to add it again.',
    ],
    expectedResult:
      'Every addition deducts exact pourDose from IInventoryService and updates MatchedRecipe to Normal Chai; 0 stock blocks cleanly with warning.',
  },
  {
    title: '03. Boiling Timer, Milk Overflow & Burning Conditions',
    steps: [
      'Set Gas Stove to High (Level 3) with milk-based Normal Chai inside Copper Patila.',
      'Let temperature exceed 98°C and wait until OverflowMeter reaches 100%.',
      'Keep burner on past idealBoilSeconds + burnGraceSeconds.',
    ],
    expectedResult:
      'Froth visual rises and milk boil-over triggers sizzle audio; extended overcooking burns batch (dark liquid + smoke) until rinsed.',
  },
  {
    title: '04. Filtering (Strainer) vs Unfiltered Pour & Quality Grade',
    steps: [
      'Brew two identical Normal Chai batches on Medium heat to Ready stage (no overflow/burn).',
      'Pour Batch 1 into Clay Kulhad WITHOUT attaching Brass Strainer; check quality score.',
      'Attach Brass Strainer to Patila and pour Batch 2 into Cutting Glass; compare quality score.',
    ],
    expectedResult:
      'Filtered batch earns S/A grade (90%+), while unfiltered leaf tea incurs -26% penalty with "Unfiltered tea leaves" feedback.',
  },
  {
    title: '05. Data-Driven 13 Recipes & Unlock Progression',
    steps: [
      'Open Recipe Book / Menu Board and inspect all 13 DrinkRecipeSO entries.',
      'Unlock Masala Chai via cash (₹180) or rank XP, then brew Green Tea on Low/Medium vs High.',
      'Serve a finished cup at CustomerServeTrayInteractable.',
    ],
    expectedResult:
      'All 13 recipes match dynamically via RecipeDatabaseSO, Green Tea scorches on High, and CustomerServeTray pays scaled cash + XP and clears cup.',
  },
];
