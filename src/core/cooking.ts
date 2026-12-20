import type { GameManager } from './Services';
import type { RecipeData } from './types';

export type FlameLevel = 0 | 1 | 2 | 3; // 0=Off, 1=Low, 2=Medium, 3=High

export type CookingStage =
  | 'Empty'
  | 'RawMix'
  | 'Warming'
  | 'Simmering'
  | 'Boiling'
  | 'Ready'
  | 'Overflowing'
  | 'Burnt';

export type DrinkQualityGrade = 'S' | 'A' | 'B' | 'C' | 'F';

export const CRUSHABLE_INGREDIENT_IDS = [
  'ginger_root',
  'cardamom_pods',
  'chai_masala',
] as const;

export function isCrushableIngredient(ingredientId: string): boolean {
  return (CRUSHABLE_INGREDIENT_IDS as readonly string[]).includes(ingredientId);
}

export type BrewStepStatus = 'pending' | 'active' | 'done';

export interface BrewStepView {
  step: 1 | 2 | 3 | 4;
  label: string;
  detail: string;
  status: BrewStepStatus;
}

export interface PreparedDrink {
  recipeId: string | null;
  displayName: string;
  qualityScore: number; // 0..100
  grade: DrinkQualityGrade;
  filtered: boolean;
  wasOverflowed: boolean;
  wasBurnt: boolean;
  liquidColorHex: string;
  basePrice: number;
  computedPrice: number;
  feedbackSummary: string;
  crushedAromaticsUsed?: boolean;
  ladleStirred?: boolean;
  decoctionSteepedFirst?: boolean;
  brewMethodBonus?: number;
}

export interface CustomerOrderTicket {
  orderId: string;
  customerName: string;
  recipeId: string;
  recipeName: string;
  basePrice: number;
}

export interface VesselCookingSnapshot {
  isOnStove: boolean;
  flameLevel: FlameLevel;
  flameLabel: 'Off' | 'Low' | 'Medium' | 'High';
  temperatureC: number;
  stage: CookingStage;
  ingredients: Record<string, number>;
  ingredientCount: number;
  totalLiquidUnits: number;
  matchedRecipeId: string | null;
  matchedRecipeName: string | null;
  cookElapsedSeconds: number;
  idealBoilSeconds: number;
  boilProgress: number; // 0..1
  overflowMeter: number; // 0..100
  burnMeter: number; // 0..100
  overflowCount: number;
  strainerPlaced: boolean;
  liquidColorHex: string;
  servingsRemaining: number;
  mortarIngredients: Record<string, number>;
  mortarCount: number;
  mortarCrushCount: number;
  crushedIngredientsInVessel: string[];
  ladleStirCount: number;
  decoctionSimmeredBeforeMilk: boolean;
  brewSteps: BrewStepView[];
  activeBrewStep: 1 | 2 | 3 | 4;
}

export interface CookingStepFeedback {
  ok: boolean;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

const AMBIENT_TEMP_C = 24;
const FLAME_LABELS: Record<FlameLevel, 'Off' | 'Low' | 'Medium' | 'High'> = {
  0: 'Off',
  1: 'Low',
  2: 'Medium',
  3: 'High',
};

const CUSTOMER_NAMES = [
  'Karthik (Coimbatore)',
  'Meenakshi Amma',
  'Senthil (Mill Rd)',
  'Priya (PSG Tech)',
  'Aravind (Town Hall)',
  'Lakshmi Narayanan',
  'Bala (Gandhipuram)',
  'Divya Krishnan',
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function gradeFromScore(score: number): DrinkQualityGrade {
  if (score >= 92) return 'S';
  if (score >= 78) return 'A';
  if (score >= 60) return 'B';
  if (score >= 40) return 'C';
  return 'F';
}

function priceMultiplierForGrade(grade: DrinkQualityGrade): number {
  switch (grade) {
    case 'S':
      return 1.35;
    case 'A':
      return 1.15;
    case 'B':
      return 1.0;
    case 'C':
      return 0.72;
    case 'F':
      return 0.35;
  }
}

/**
 * Pure, decoupled Phase 3 Physical Chai Preparation & Recipe Simulation Engine.
 * Mirrors Unity GasStoveInteractable + CookingVesselInteractable + RecipeUnlockManager.
 */
export class ChaiCookingSystem {
  private readonly gm: GameManager;

  // Stove & Vessel physical state
  private flameLevel: FlameLevel = 0;
  private isVesselOnStove = true;
  private temperatureC = AMBIENT_TEMP_C;
  private ingredients: Record<string, number> = {};
  private cookElapsedSeconds = 0;
  private overflowMeter = 0;
  private burnMeter = 0;
  private overflowCount = 0;
  private servingsRemaining = 0;
  private strainerPlaced = false;
  private overflowPulsePending = false;
  private burnPulsePending = false;
  private mortarIngredients: Record<string, number> = {};
  private mortarCrushCount = 0;
  private readonly crushedInVessel = new Set<string>();
  private readonly rawUncrushedInVessel = new Set<string>();
  private ladleStirCount = 0;
  private decoctionSimmerSeconds = 0;
  private decoctionSimmeredBeforeMilk = false;

  // Data-driven recipe unlocks (supplements rank-based unlocks from ProgressionService)
  private readonly manuallyUnlockedRecipes = new Set<string>();

  // Active customer order queue (so serving prepared drinks has immediate real gameplay payoff)
  private orderCounter = 1;
  private currentOrder: CustomerOrderTicket;
  private drinksServedCount = 0;

  constructor(gameManager: GameManager) {
    this.gm = gameManager;
    this.currentOrder = this.generateNextOrder();
  }

  public reset(): void {
    this.flameLevel = 0;
    this.isVesselOnStove = true;
    this.temperatureC = AMBIENT_TEMP_C;
    this.clearBatchBrewMetadata(true);
    this.strainerPlaced = false;
    this.overflowPulsePending = false;
    this.burnPulsePending = false;
    this.manuallyUnlockedRecipes.clear();
    this.orderCounter = 1;
    this.drinksServedCount = 0;
    this.currentOrder = this.generateNextOrder();
  }

  private clearBatchBrewMetadata(clearMortar = false): void {
    this.ingredients = {};
    this.cookElapsedSeconds = 0;
    this.overflowMeter = 0;
    this.burnMeter = 0;
    this.overflowCount = 0;
    this.servingsRemaining = 0;
    this.crushedInVessel.clear();
    this.rawUncrushedInVessel.clear();
    this.ladleStirCount = 0;
    this.decoctionSimmerSeconds = 0;
    this.decoctionSimmeredBeforeMilk = false;
    if (clearMortar) {
      this.mortarIngredients = {};
      this.mortarCrushCount = 0;
    }
  }

  public getFlameLevel(): FlameLevel {
    return this.flameLevel;
  }

  public isStoveLit(): boolean {
    return this.flameLevel > 0;
  }

  public setVesselOnStove(onStove: boolean): void {
    this.isVesselOnStove = onStove;
  }

  public setStrainerPlaced(placed: boolean): void {
    this.strainerPlaced = placed;
  }

  public isStrainerPlaced(): boolean {
    return this.strainerPlaced;
  }

  public getCurrentOrder(): CustomerOrderTicket {
    return this.currentOrder;
  }

  public getDrinksServedCount(): number {
    return this.drinksServedCount;
  }

  public cycleFlameLevel(): { level: FlameLevel; label: string } {
    this.flameLevel = ((this.flameLevel + 1) % 4) as FlameLevel;
    return { level: this.flameLevel, label: FLAME_LABELS[this.flameLevel] };
  }

  public setFlameLevel(level: FlameLevel): void {
    this.flameLevel = level;
  }

  public isRecipeUnlocked(recipeId: string): boolean {
    const recipe = this.gm.recipes.find((r) => r.id === recipeId);
    if (!recipe) return false;
    const prog = this.gm.progression.getSnapshot();
    return prog.rank >= recipe.unlockRank || this.manuallyUnlockedRecipes.has(recipeId);
  }

  public getUnlockedRecipes(): readonly RecipeData[] {
    return this.gm.recipes.filter((r) => this.isRecipeUnlocked(r.id));
  }

  public unlockRecipeWithCash(recipeId: string): CookingStepFeedback {
    const recipe = this.gm.recipes.find((r) => r.id === recipeId);
    if (!recipe) {
      return { ok: false, message: 'Unknown recipe.', tone: 'warning' };
    }
    if (this.isRecipeUnlocked(recipeId)) {
      return { ok: true, message: `${recipe.displayName} is already unlocked.`, tone: 'info' };
    }
    const cost = recipe.unlockCost ?? recipe.unlockRank * 120;
    if (!this.gm.economy.canAfford(cost)) {
      return {
        ok: false,
        message: `Need ₹${cost} (or Shop Rank ${recipe.unlockRank}) to unlock ${recipe.displayName}.`,
        tone: 'warning',
      };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      cost,
      `Unlock Recipe: ${recipe.displayName}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    this.manuallyUnlockedRecipes.add(recipeId);
    this.gm.progression.addXp(25, `Unlocked ${recipe.displayName}`);
    return {
      ok: true,
      message: `Unlocked ${recipe.displayName} recipe for ₹${cost}!`,
      tone: 'success',
    };
  }

  private formatIngredientList(map: Record<string, number>): string {
    const defs = this.gm.inventory.getIngredientDefinitions();
    return Object.entries(map)
      .filter(([, amt]) => amt > 0)
      .map(([id]) => defs.find((d) => d.id === id)?.displayName ?? id)
      .join(' + ');
  }

  /**
   * Step 1 helper: crushes fresh ginger or whole spices inside the Stone Mortar & Pestle.
   */
  public crushIngredientInMortar(ingredientId: string, customAmount?: number): CookingStepFeedback {
    const def = this.gm.inventory
      .getIngredientDefinitions()
      .find((d) => d.id === ingredientId);
    if (!def) {
      return { ok: false, message: 'Unknown ingredient.', tone: 'warning' };
    }
    if (!isCrushableIngredient(ingredientId)) {
      return {
        ok: false,
        message: `${def.displayName} goes directly into the Copper Patila — no mortar crushing needed.`,
        tone: 'info',
      };
    }

    const dose = customAmount ?? def.pourDose ?? 1;
    if (!this.gm.inventory.hasStock(ingredientId, dose)) {
      return {
        ok: false,
        message: `Out of ${def.displayName}! Restock in the Supply Store (G).`,
        tone: 'warning',
      };
    }

    this.gm.inventory.consumeStock(ingredientId, dose);
    this.mortarIngredients[ingredientId] = round2((this.mortarIngredients[ingredientId] ?? 0) + dose);
    this.mortarCrushCount += 1;

    const summary = this.formatIngredientList(this.mortarIngredients);
    return {
      ok: true,
      message: `Crushed ${def.displayName} in Stone Mortar (${summary})! Press E empty-handed or LMB here to tip into Patila.`,
      tone: 'success',
    };
  }

  /**
   * Moves freshly crushed aromatics from the Stone Mortar & Pestle directly into the Copper Patila.
   */
  public transferMortarToVessel(): CookingStepFeedback {
    const entries = Object.entries(this.mortarIngredients).filter(([, amt]) => amt > 0);
    if (entries.length === 0) {
      return {
        ok: false,
        message: 'Stone Mortar is empty — hold Fresh Ginger, Cardamom, or Chai Masala and press E here first.',
        tone: 'info',
      };
    }
    if (this.burnMeter >= 100) {
      return {
        ok: false,
        message: 'Copper Patila is burnt — rinse it at the Basin before adding crushed aromatics.',
        tone: 'warning',
      };
    }

    for (const [id, amt] of entries) {
      this.ingredients[id] = round2((this.ingredients[id] ?? 0) + amt);
      this.crushedInVessel.add(id);
      this.rawUncrushedInVessel.delete(id);
    }

    const summary = this.formatIngredientList(this.mortarIngredients);
    this.mortarIngredients = {};
    this.mortarCrushCount = 0;

    if (this.servingsRemaining === 0 && this.getTotalLiquidUnits() > 0) {
      this.servingsRemaining = 1;
    }

    const matched = this.matchBestRecipe();
    const hint = matched ? ` (Brewing: ${matched.recipe.displayName})` : '';
    return {
      ok: true,
      message: `Tipped freshly crushed ${summary} from Stone Mortar into Patila${hint}`,
      tone: 'success',
    };
  }

  public getMortarSnapshot(): { ingredients: Record<string, number>; count: number; crushCount: number } {
    const count = Object.values(this.mortarIngredients).filter((v) => v > 0).length;
    return {
      ingredients: { ...this.mortarIngredients },
      count,
      crushCount: this.mortarCrushCount,
    };
  }

  /**
   * Step 3 helper: stirs & aerates simmering milk tea with the Steel Ladle, calming boil-over froth.
   */
  public stirVesselWithLadle(): CookingStepFeedback {
    const liquid = this.getTotalLiquidUnits();
    if (liquid <= 0 || Object.keys(this.ingredients).length === 0) {
      return {
        ok: false,
        message: 'Copper Patila is empty — boil water, tea & milk before stirring with the Ladle.',
        tone: 'info',
      };
    }
    if (this.burnMeter >= 100) {
      return {
        ok: false,
        message: 'Batch is burnt — rinse and empty the Copper Patila at the Rinse Basin.',
        tone: 'warning',
      };
    }

    this.ladleStirCount += 1;
    this.overflowMeter = Math.max(0, this.overflowMeter - 28);
    if (this.temperatureC > 99) {
      this.temperatureC = Math.max(96, this.temperatureC - 2.2);
    }
    if (this.temperatureC >= 70) {
      this.cookElapsedSeconds += 0.45;
    }

    const matched = this.matchBestRecipe();
    const verb = matched?.recipe.id === 'masala_chai' ? 'Double-boil aerated' : 'Ladle-stirred';
    return {
      ok: true,
      message: `${verb} ${matched?.recipe.displayName ?? 'brew'} — aroma lifted & overflow calmed!`,
      tone: 'success',
    };
  }

  /**
   * Adds one physical dose of an ingredient to the cooking vessel, consuming actual inventory stock.
   */
  public addIngredientToVessel(
    ingredientId: string,
    customAmount?: number,
    opts?: { fromMortar?: boolean },
  ): CookingStepFeedback {
    const def = this.gm.inventory
      .getIngredientDefinitions()
      .find((d) => d.id === ingredientId);
    if (!def) {
      return { ok: false, message: 'Unknown ingredient.', tone: 'warning' };
    }
    if (this.burnMeter >= 100) {
      return {
        ok: false,
        message: 'Vessel is burnt — rinse and empty the Copper Patila before cooking again.',
        tone: 'warning',
      };
    }

    const dose = customAmount ?? def.pourDose ?? 1;
    if (!this.gm.inventory.hasStock(ingredientId, dose)) {
      return {
        ok: false,
        message: `Out of ${def.displayName}! Restock in the Spice & Milk Pantry.`,
        tone: 'warning',
      };
    }

    this.gm.inventory.consumeStock(ingredientId, dose);
    const prev = this.ingredients[ingredientId] ?? 0;
    this.ingredients[ingredientId] = round2(prev + dose);

    if (isCrushableIngredient(ingredientId)) {
      if (opts?.fromMortar) {
        this.crushedInVessel.add(ingredientId);
        this.rawUncrushedInVessel.delete(ingredientId);
      } else if (!this.crushedInVessel.has(ingredientId)) {
        this.rawUncrushedInVessel.add(ingredientId);
      }
    }

    if (ingredientId === 'fresh_milk') {
      const hasDecoctionBase =
        (this.ingredients['water'] ?? 0) > 0 &&
        ((this.ingredients['assam_tea'] ?? 0) > 0 ||
          (this.ingredients['filter_coffee'] ?? 0) > 0 ||
          this.crushedInVessel.size > 0 ||
          (this.ingredients['ginger_root'] ?? 0) > 0);
      if (hasDecoctionBase && this.decoctionSimmerSeconds >= 1.0) {
        this.decoctionSimmeredBeforeMilk = true;
      }
    }

    // Adding cool liquid slightly drops vessel temperature and refreshes servings capacity
    if (def.isLiquid) {
      this.temperatureC = Math.max(AMBIENT_TEMP_C, this.temperatureC - 7);
      this.overflowMeter = Math.max(0, this.overflowMeter - 14);
      this.servingsRemaining = Math.min(3, Math.max(1, this.servingsRemaining + 1));
    } else if (this.servingsRemaining === 0 && this.getTotalLiquidUnits() > 0) {
      this.servingsRemaining = 1;
    }

    const matched = this.matchBestRecipe();
    const hint = matched ? ` (Brewing: ${matched.recipe.displayName})` : '';
    return {
      ok: true,
      message: `Added ${dose} ${def.unit} ${def.displayName} to Patila${hint}`,
      tone: 'success',
    };
  }

  public emptyAndRinseVessel(): CookingStepFeedback {
    this.clearBatchBrewMetadata(false);
    this.temperatureC = Math.max(AMBIENT_TEMP_C, this.temperatureC - 40);
    return {
      ok: true,
      message: 'Rinsed and emptied the Copper Patila — ready for a fresh batch.',
      tone: 'info',
    };
  }

  public getTotalLiquidUnits(): number {
    let total = 0;
    for (const [id, amt] of Object.entries(this.ingredients)) {
      if (id === 'water' || id === 'fresh_milk' || id === 'lemon_juice') {
        total += amt;
      }
    }
    return round2(total);
  }

  public hasMilk(): boolean {
    return (this.ingredients['fresh_milk'] ?? 0) > 0;
  }

  /**
   * Data-driven recipe matcher: scores all 13 RecipeData definitions against vessel ingredients.
   */
  public matchBestRecipe(): { recipe: RecipeData; accuracy: number; missing: string[] } | null {
    const addedKeys = Object.keys(this.ingredients).filter((k) => this.ingredients[k] > 0);
    if (addedKeys.length === 0) return null;

    let best: { recipe: RecipeData; accuracy: number; missing: string[]; score: number } | null = null;

    for (const recipe of this.gm.recipes) {
      const reqMap = new Map<string, number>();
      for (const req of recipe.ingredients) {
        reqMap.set(req.ingredientId, req.amount);
      }

      let matchedWeight = 0;
      let totalReqWeight = 0;
      const missing: string[] = [];

      for (const req of recipe.ingredients) {
        totalReqWeight += 1;
        const have = this.ingredients[req.ingredientId] ?? 0;
        if (have <= 0) {
          missing.push(req.ingredientId);
        } else {
          const ratio = Math.min(have, req.amount) / Math.max(have, req.amount);
          matchedWeight += ratio;
        }
      }

      let extraPenalty = 0;
      for (const key of addedKeys) {
        if (!reqMap.has(key)) {
          extraPenalty += 0.38;
        }
      }

      const accuracy = Math.max(0, Math.min(1, matchedWeight / Math.max(1, totalReqWeight) - extraPenalty));
      // Tie-break toward recipes where all required ingredients are present and fewer extras exist
      const exactBonus = missing.length === 0 && extraPenalty === 0 ? 0.25 : 0;
      const rankScore = accuracy + exactBonus;

      if (!best || rankScore > best.score) {
        best = { recipe, accuracy, missing, score: rankScore };
      }
    }

    if (!best || best.accuracy < 0.25) return null;
    return { recipe: best.recipe, accuracy: best.accuracy, missing: best.missing };
  }

  /**
   * Advances real-time thermodynamics, boiling timer, milk overflow, and burning.
   * Returns any newly triggered hazard event for audio/HUD notification.
   */
  public update(dtSeconds: number): { overflowedNow: boolean; burntNow: boolean } {
    const dt = Math.max(0, Math.min(dtSeconds, 0.25));
    this.overflowPulsePending = false;
    this.burnPulsePending = false;

    const hasContents = Object.keys(this.ingredients).length > 0;
    const liquid = this.getTotalLiquidUnits();
    const matched = this.matchBestRecipe();
    const idealTemp = matched?.recipe.idealTempC ?? 95;
    const idealBoil = matched?.recipe.idealBoilSeconds ?? 8;
    const burnGrace = matched?.recipe.burnGraceSeconds ?? 10;

    if (this.isVesselOnStove && this.flameLevel > 0) {
      const heatRates: Record<FlameLevel, number> = { 0: 0, 1: 4.8, 2: 9.8, 3: 17.0 };
      const maxTemp = liquid > 0 ? (this.flameLevel === 3 ? 106 : this.flameLevel === 2 ? 100 : 94) : 120;
      const rate = heatRates[this.flameLevel];
      if (this.temperatureC < maxTemp) {
        this.temperatureC = Math.min(maxTemp, this.temperatureC + rate * dt);
      } else {
        this.temperatureC = Math.max(maxTemp, this.temperatureC - 2.5 * dt);
      }

      // Advance boiling/cooking timer once temperature enters simmering zone
      if (hasContents && liquid > 0 && this.temperatureC >= idealTemp - 8 && this.burnMeter < 100) {
        const speedMult = this.flameLevel === 3 ? 1.25 : this.flameLevel === 2 ? 1.0 : 0.7;
        this.cookElapsedSeconds += dt * speedMult;
      }

      // Track pre-milk tea & spice decoction boil time for 4-step process authenticity
      if (
        !this.hasMilk() &&
        this.temperatureC >= 68 &&
        this.burnMeter < 100 &&
        ((this.ingredients['water'] ?? 0) > 0 || (this.ingredients['assam_tea'] ?? 0) > 0) &&
        ((this.ingredients['assam_tea'] ?? 0) > 0 ||
          (this.ingredients['filter_coffee'] ?? 0) > 0 ||
          this.crushedInVessel.size > 0 ||
          (this.ingredients['ginger_root'] ?? 0) > 0)
      ) {
        this.decoctionSimmerSeconds += dt;
      }

      // Milk boil-over condition: High heat + milk + >= 98°C
      if (this.hasMilk() && this.flameLevel === 3 && this.temperatureC >= 98 && this.burnMeter < 100) {
        this.overflowMeter = Math.min(100, this.overflowMeter + 18 * dt);
        if (this.overflowMeter >= 100) {
          this.overflowCount += 1;
          this.overflowMeter = 35; // froth splashes over then drops slightly
          this.overflowPulsePending = true;
          if (this.ingredients['fresh_milk']) {
            this.ingredients['fresh_milk'] = round2(Math.max(0.05, this.ingredients['fresh_milk'] * 0.82));
          }
        }
      } else {
        this.overflowMeter = Math.max(0, this.overflowMeter - 16 * dt);
      }

      // Burning condition: overcooking past grace window OR scorching dry vessel
      const overcooked = hasContents && liquid > 0 && this.cookElapsedSeconds > idealBoil + burnGrace;
      const scorchingDelicate =
        matched?.recipe.id === 'green_tea' && this.flameLevel === 3 && this.temperatureC > 95;
      const dryScorch = hasContents && liquid === 0 && this.temperatureC > 95;

      if (overcooked || scorchingDelicate || dryScorch) {
        const prevBurn = this.burnMeter;
        const burnRate = this.flameLevel === 3 ? 22 : this.flameLevel === 2 ? 14 : 8;
        this.burnMeter = Math.min(100, this.burnMeter + burnRate * dt);
        if (prevBurn < 100 && this.burnMeter >= 100) {
          this.burnPulsePending = true;
        }
      }
    } else {
      // Natural cooling when flame is off or vessel lifted off stove
      this.temperatureC = Math.max(AMBIENT_TEMP_C, this.temperatureC - 3.8 * dt);
      this.overflowMeter = Math.max(0, this.overflowMeter - 24 * dt);
    }

    return {
      overflowedNow: this.overflowPulsePending,
      burntNow: this.burnPulsePending,
    };
  }

  public getCookingStage(): CookingStage {
    const hasContents = Object.keys(this.ingredients).length > 0;
    if (!hasContents) return 'Empty';
    if (this.burnMeter >= 100) return 'Burnt';
    if (this.overflowMeter >= 72) return 'Overflowing';

    const matched = this.matchBestRecipe();
    const idealBoil = matched?.recipe.idealBoilSeconds ?? 8;
    const idealTemp = matched?.recipe.idealTempC ?? 95;

    if (this.cookElapsedSeconds >= idealBoil * 0.85) return 'Ready';
    if (this.temperatureC >= idealTemp - 2) return 'Boiling';
    if (this.temperatureC >= idealTemp - 14) return 'Simmering';
    if (this.temperatureC >= 40) return 'Warming';
    return 'RawMix';
  }

  public computeLiquidColorHex(): string {
    if (this.burnMeter >= 100) return '#23160f';
    const matched = this.matchBestRecipe();
    if (matched?.recipe.liquidColorHex && this.cookElapsedSeconds > 1.5) {
      return matched.recipe.liquidColorHex;
    }
    if (this.hasMilk() && (this.ingredients['assam_tea'] ?? 0) > 0) return '#cfa174';
    if (this.hasMilk()) return '#f2ead9';
    if ((this.ingredients['assam_tea'] ?? 0) > 0) return '#6f3218';
    if ((this.ingredients['green_tea'] ?? 0) > 0) return '#9cb36b';
    if ((this.ingredients['water'] ?? 0) > 0) return '#9ccde2';
    return '#b97b45';
  }

  public computeBrewSteps(preferredRecipeId?: string | null): {
    steps: BrewStepView[];
    activeStep: 1 | 2 | 3 | 4;
  } {
    const matched = this.matchBestRecipe();
    const targetRecipe =
      matched?.recipe ??
      this.gm.recipes.find((r) => r.id === (preferredRecipeId ?? this.currentOrder.recipeId)) ??
      this.gm.recipes[0];

    const stage = this.getCookingStage();
    const idealBoil = targetRecipe?.idealBoilSeconds ?? 8;
    const isReadyToServe = stage === 'Ready' || this.cookElapsedSeconds >= idealBoil * 0.85;
    const reqIds = targetRecipe ? targetRecipe.ingredients.map((i) => i.ingredientId) : [];
    const crushTargets = reqIds.filter((id) => isCrushableIngredient(id));
    const needsCrush = crushTargets.length > 0;
    const needsMilk = reqIds.includes('fresh_milk');
    const needsWater = reqIds.includes('water');

    const baseLeafId =
      (['green_tea', 'filter_coffee', 'sukku_malli', 'assam_tea', 'badam_mix', 'horlicks_malt'] as const).find(
        (id) => reqIds.includes(id),
      ) ?? null;

    const crushInVesselDone =
      crushTargets.length > 0 && crushTargets.every((id) => (this.ingredients[id] ?? 0) > 0);
    const crushInMortarReady = crushTargets.some((id) => (this.mortarIngredients[id] ?? 0) > 0);
    const hasWaterBase = !needsWater || (this.ingredients['water'] ?? 0) > 0;
    const hasBaseTea = !baseLeafId || (this.ingredients[baseLeafId] ?? 0) > 0;
    const hasMilkNow = (this.ingredients['fresh_milk'] ?? 0) > 0;
    const hasSugar = !reqIds.includes('cane_sugar') || (this.ingredients['cane_sugar'] ?? 0) > 0;
    const decoctionHot =
      hasWaterBase &&
      hasBaseTea &&
      (this.decoctionSimmerSeconds >= 1.0 || this.temperatureC >= 68 || this.cookElapsedSeconds >= 1.2);

    const resolveSteps = (defs: Array<{ label: string; detail: string; done: boolean }>): {
      steps: BrewStepView[];
      activeStep: 1 | 2 | 3 | 4;
    } => {
      let activeStep: 1 | 2 | 3 | 4 = 4;
      let foundActive = false;
      const steps: BrewStepView[] = defs.map((d, idx) => {
        const stepNum = (idx + 1) as 1 | 2 | 3 | 4;
        let status: BrewStepStatus;
        if (d.done && !foundActive) {
          status = 'done';
        } else if (!foundActive) {
          status = 'active';
          activeStep = stepNum;
          foundActive = true;
        } else {
          status = 'pending';
        }
        return { step: stepNum, label: d.label, detail: d.detail, status };
      });
      return { steps, activeStep };
    };

    const rid = targetRecipe?.id ?? 'normal_chai';
    if (needsCrush) {
      const step1Label =
        rid === 'ginger_chai' || rid === 'sukku_malli_tea'
          ? 'Crushing Fresh Ginger'
          : rid === 'masala_chai'
            ? 'Crushing Whole Spices'
            : 'Crushing Cardamom';
      const step2Label =
        rid === 'ginger_chai'
          ? 'Boiling Ginger & Tea'
          : rid === 'masala_chai'
            ? 'Brewing Spices & Tea Leaves'
            : rid === 'badam_milk'
              ? 'Warming Milk & Aromatics'
              : 'Brewing Spices & Tea';
      const step3Label =
        rid === 'masala_chai'
          ? 'Adding Milk & Double Boiling'
          : needsMilk
            ? 'Adding Milk & Rolling Boil'
            : 'Rolling Boil & Stirring';
      const step4Label =
        rid === 'masala_chai' ? 'Straining & Serving in Kulhads' : 'Straining & Hot Serving';

      return resolveSteps([
        {
          label: step1Label,
          done: crushInVesselDone,
          detail: crushInVesselDone
            ? 'Freshly crushed & added to Patila'
            : crushInMortarReady
              ? 'Crushed in Mortar — press E on Mortar to add to Patila'
              : 'Hold Ginger/Spices & press E on Stone Mortar',
        },
        {
          label: step2Label,
          done:
            crushInVesselDone &&
            hasWaterBase &&
            hasBaseTea &&
            (decoctionHot || (needsMilk && hasMilkNow && this.cookElapsedSeconds >= 0.5)),
          detail:
            !hasWaterBase || !hasBaseTea
              ? 'Add Water, Assam Tea (+ Sugar) & light Stove'
              : 'Heat until spice decoction begins simmering',
        },
        {
          label: step3Label,
          done: (needsMilk ? hasMilkNow : true) && isReadyToServe,
          detail:
            needsMilk && !hasMilkNow
              ? 'Pour Fresh Milk from Dairy Fridge & simmer'
              : this.ladleStirCount === 0
                ? 'Simmer to Ready & stir with Steel Ladle'
                : 'Ladle aerated! Watch gauge to Ready',
        },
        {
          label: step4Label,
          done: false,
          detail:
            targetRecipe?.requiresFilter && !this.strainerPlaced
              ? 'Attach Brass Strainer, pour into Kulhad & serve'
              : 'Pour steaming chai into Kulhad/Glass & serve',
        },
      ]);
    }

    if (needsMilk) {
      const step1Done =
        rid === 'horlicks'
          ? hasMilkNow && this.temperatureC >= 55
          : hasWaterBase && hasBaseTea && decoctionHot;
      const step2Done =
        rid === 'horlicks' ? hasBaseTea && hasMilkNow && hasSugar : step1Done && hasMilkNow;
      return resolveSteps([
        {
          label: rid === 'horlicks' ? 'Warming Fresh Milk' : 'Boiling Water & Tea Leaves',
          done: step1Done,
          detail:
            rid === 'horlicks'
              ? 'Pour Fresh Milk & warm on stove'
              : !hasWaterBase || !hasBaseTea
                ? 'Add Water + Assam Tea (+ Sugar) & light stove'
                : 'Heat decoction to simmer (~70°C)',
        },
        {
          label: rid === 'horlicks' ? 'Adding MaltVibe & Sugar' : 'Adding Fresh Milk',
          done: step2Done,
          detail: hasMilkNow ? 'Fresh Milk poured' : 'Open Dairy Fridge & pour Fresh Milk',
        },
        {
          label: 'Rolling Boil & Simmering',
          done: step2Done && isReadyToServe,
          detail:
            this.ladleStirCount === 0
              ? 'Stir with Steel Ladle while bringing to rolling boil'
              : 'Ladle stirred! Simmer until Ready',
        },
        {
          label: targetRecipe?.requiresFilter ? 'Straining & Serving' : 'Whisking & Hot Serving',
          done: false,
          detail:
            targetRecipe?.requiresFilter && !this.strainerPlaced
              ? 'Attach Brass Strainer, pour into Kulhad & serve'
              : 'Pour hot brew into Kulhad/Glass & serve',
        },
      ]);
    }

    return resolveSteps([
      {
        label: 'Boiling Water & Tea Leaves',
        done: hasWaterBase && hasBaseTea && hasSugar,
        detail: 'Add Water + Tea Leaves (+ Sugar) to Patila',
      },
      {
        label:
          rid === 'lemon_tea'
            ? 'Adding Citrus & Steeping'
            : rid === 'green_tea'
              ? 'Gentle Low-Heat Steep'
              : 'Extracting Tea Decoction',
        done: hasWaterBase && hasBaseTea && (rid !== 'lemon_tea' || (this.ingredients['lemon_juice'] ?? 0) > 0) && this.temperatureC >= 68,
        detail: rid === 'green_tea' ? 'Steep gently on Low/Med flame' : 'Simmer leaves briskly',
      },
      {
        label: 'Simmering & Ladle Stir',
        done: isReadyToServe,
        detail:
          this.ladleStirCount === 0
            ? 'Stir lightly with Steel Ladle while simmering'
            : 'Ready soon!',
      },
      {
        label: 'Straining & Hot Serving',
        done: false,
        detail: 'Attach Brass Strainer, pour & serve hot',
      },
    ]);
  }

  public getVesselSnapshot(preferredRecipeId?: string | null): VesselCookingSnapshot {
    const matched = this.matchBestRecipe();
    const idealBoil = matched?.recipe.idealBoilSeconds ?? 8;
    const stage = this.getCookingStage();
    const brewProgress = this.computeBrewSteps(preferredRecipeId);
    const mortarCount = Object.values(this.mortarIngredients).filter((v) => v > 0).length;

    return {
      isOnStove: this.isVesselOnStove,
      flameLevel: this.flameLevel,
      flameLabel: FLAME_LABELS[this.flameLevel],
      temperatureC: Math.round(this.temperatureC),
      stage,
      ingredients: { ...this.ingredients },
      ingredientCount: Object.keys(this.ingredients).length,
      totalLiquidUnits: this.getTotalLiquidUnits(),
      matchedRecipeId: matched?.recipe.id ?? null,
      matchedRecipeName: matched?.recipe.displayName ?? null,
      cookElapsedSeconds: Math.round(this.cookElapsedSeconds * 10) / 10,
      idealBoilSeconds: idealBoil,
      boilProgress: Math.max(0, Math.min(1, this.cookElapsedSeconds / Math.max(1, idealBoil))),
      overflowMeter: Math.round(this.overflowMeter),
      burnMeter: Math.round(this.burnMeter),
      overflowCount: this.overflowCount,
      strainerPlaced: this.strainerPlaced,
      liquidColorHex: this.computeLiquidColorHex(),
      servingsRemaining: this.servingsRemaining,
      mortarIngredients: { ...this.mortarIngredients },
      mortarCount,
      mortarCrushCount: this.mortarCrushCount,
      crushedIngredientsInVessel: Array.from(this.crushedInVessel),
      ladleStirCount: this.ladleStirCount,
      decoctionSimmeredBeforeMilk: this.decoctionSimmeredBeforeMilk,
      brewSteps: brewProgress.steps,
      activeBrewStep: brewProgress.activeStep,
    };
  }

  /**
   * Filters and pours one serving from the Copper Patila into a Glass or Clay Kulhad,
   * calculating the final PreparedDrink quality score and grade.
   */
  public pourFromVesselIntoCup(useStrainer: boolean): {
    ok: boolean;
    drink?: PreparedDrink;
    message: string;
  } {
    const liquid = this.getTotalLiquidUnits();
    if (liquid <= 0 || Object.keys(this.ingredients).length === 0) {
      return {
        ok: false,
        message: 'Copper Patila is empty — add water/milk and tea ingredients first.',
      };
    }

    const matched = this.matchBestRecipe();
    const recipe = matched?.recipe ?? null;
    const isBurnt = this.burnMeter >= 100;
    const filtered = useStrainer || this.strainerPlaced;

    // Calculate quality score out of 100 (authentic 4-step bonuses earn Grade S & peak price)
    let score = 92;
    const notes: string[] = [];
    const crushTargets = recipe
      ? recipe.ingredients.filter((i) => isCrushableIngredient(i.ingredientId)).map((i) => i.ingredientId)
      : [];
    const crushedAromaticsUsed =
      crushTargets.length > 0 && crushTargets.every((id) => this.crushedInVessel.has(id));
    const hasUncrushedPenalty = this.rawUncrushedInVessel.size > 0;
    const ladleStirred = this.ladleStirCount >= 1;
    const decoctionSteepedFirst = this.decoctionSimmeredBeforeMilk;
    let brewMethodBonus = 0;

    if (!recipe) {
      score -= 40;
      notes.push('Unrecognized mix');
    } else {
      const ratioPenalty = Math.round((1 - (matched?.accuracy ?? 0)) * 45);
      if (ratioPenalty > 0) {
        score -= ratioPenalty;
        notes.push('Imbalanced ingredients');
      }

      const idealBoil = recipe.idealBoilSeconds ?? 8;
      if (this.cookElapsedSeconds < idealBoil * 0.55) {
        score -= 32;
        notes.push('Under-boiled');
      } else if (this.cookElapsedSeconds < idealBoil * 0.85) {
        score -= 12;
        notes.push('Slightly light boil');
      } else if (this.cookElapsedSeconds <= idealBoil + 4) {
        notes.push('Perfect simmer');
      } else {
        score -= 14;
        notes.push('Over-reduced');
      }

      if (recipe.requiresFilter && !filtered) {
        score -= 26;
        notes.push('Unfiltered tea leaves');
      } else if (recipe.requiresFilter && filtered) {
        notes.push('Strained clean');
      }

      if (crushedAromaticsUsed) {
        brewMethodBonus += 5;
        notes.push('Mortar-crushed aromatics');
      } else if (hasUncrushedPenalty) {
        score -= 12;
        notes.push('Spices added uncrushed');
      }

      if (decoctionSteepedFirst) {
        brewMethodBonus += 4;
        notes.push('Decoction boiled before milk');
      }

      if (ladleStirred) {
        brewMethodBonus += 5;
        notes.push('Ladle-aerated boil');
      }
    }

    score += brewMethodBonus;

    if (this.overflowCount > 0) {
      score -= Math.min(30, this.overflowCount * 15);
      notes.push('Boiled over');
    }

    if (isBurnt) {
      score = Math.min(score, 18);
      notes.push('Burnt batch');
    }

    score = Math.max(5, Math.min(100, Math.round(score)));
    const grade = gradeFromScore(score);
    const basePrice = recipe
      ? this.gm.economy.getRecipePrice(recipe.id, recipe.basePrice)
      : 15;
    const computedPrice = Math.max(5, Math.round(basePrice * priceMultiplierForGrade(grade)));

    const drink: PreparedDrink = {
      recipeId: recipe?.id ?? null,
      displayName: isBurnt
        ? `Burnt ${recipe?.displayName ?? 'Brew'}`
        : recipe?.displayName ?? 'Custom Chai Mix',
      qualityScore: score,
      grade,
      filtered,
      wasOverflowed: this.overflowCount > 0,
      wasBurnt: isBurnt,
      liquidColorHex: this.computeLiquidColorHex(),
      basePrice,
      computedPrice,
      feedbackSummary: notes.join(' · '),
      crushedAromaticsUsed,
      ladleStirred,
      decoctionSteepedFirst,
      brewMethodBonus,
    };

    // Consume one serving from the vessel; if empty, clear vessel cleanly
    this.servingsRemaining = Math.max(0, this.servingsRemaining - 1);
    if (this.servingsRemaining === 0) {
      this.clearBatchBrewMetadata(false);
    }

    // Consume 1 cup from inventory stock if available
    this.gm.inventory.consumeStock('clay_kulhad', 1);

    return {
      ok: true,
      drink,
      message: `${filtered ? 'Filtered & poured' : 'Poured (unstrained)'} ${drink.displayName} — Grade ${drink.grade} (${drink.qualityScore}%)`,
    };
  }

  /**
   * Delivers the actual prepared drink to the waiting customer, paying real cash & XP.
   */
  public servePreparedDrinkToCustomer(drink: PreparedDrink): {
    ok: boolean;
    payout: number;
    xpEarned: number;
    matchedOrder: boolean;
    message: string;
  } {
    const order = this.currentOrder;
    const matchedOrder = drink.recipeId === order.recipeId && !drink.wasBurnt;
    const orderBonus = matchedOrder ? 1.15 : 0.75;
    const payout = Math.max(5, Math.round(drink.computedPrice * orderBonus));
    const xpEarned = drink.wasBurnt ? 4 : matchedOrder ? Math.round(14 + drink.qualityScore * 0.22) : 10;

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.recordCustomerSale({
      recipeId: drink.recipeId ?? order.recipeId,
      recipeName: drink.displayName,
      customerName: order.customerName,
      grade: drink.grade,
      baseAmount: payout,
      tipAmount: 0,
      handledBy: 'Owner',
      day: clock.day,
      formattedTime: clock.formattedTime,
    });
    this.gm.progression.addXp(xpEarned, `Served ${drink.displayName}`);

    if (drink.wasBurnt) {
      this.gm.progression.adjustReputation(-4);
    } else if (drink.grade === 'S' || drink.grade === 'A') {
      this.gm.progression.adjustReputation(matchedOrder ? 3 : 1);
    } else if (drink.grade === 'F') {
      this.gm.progression.adjustReputation(-2);
    }

    this.drinksServedCount += 1;
    const prevCustomer = order.customerName;
    const prevWanted = order.recipeName;
    this.currentOrder = this.generateNextOrder();

    const message = matchedOrder
      ? `Served ${drink.displayName} (${drink.grade}, ${drink.qualityScore}%) to ${prevCustomer} · +₹${payout} (+${xpEarned} XP)`
      : `Served ${drink.displayName} (${drink.grade}) — ${prevCustomer} wanted ${prevWanted} · +₹${payout}`;

    return { ok: true, payout, xpEarned, matchedOrder, message };
  }

  private generateNextOrder(): CustomerOrderTicket {
    const unlocked = this.getUnlockedRecipes();
    const pool = unlocked.length > 0 ? unlocked : this.gm.recipes.slice(0, 1);
    const pick = pool[(this.orderCounter - 1) % pool.length];
    const customerName = CUSTOMER_NAMES[(this.orderCounter - 1) % CUSTOMER_NAMES.length];
    const ticket: CustomerOrderTicket = {
      orderId: `ord_${this.orderCounter}`,
      customerName,
      recipeId: pick.id,
      recipeName: pick.displayName,
      basePrice: this.gm.economy.getRecipePrice(pick.id, pick.basePrice),
    };
    this.orderCounter += 1;
    return ticket;
  }
}
