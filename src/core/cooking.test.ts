import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaiCookingSystem } from './cooking';
import { PhysicalInteractionSystem } from './interaction';
import { DEFAULT_RECIPES } from './ScriptableData';
import { GameManager } from './Services';

test('All 13 requested recipes exist as data-driven definitions', () => {
  const expectedNames = [
    'Normal Chai',
    'Ginger Chai',
    'Masala Chai',
    'Sukku Malli Tea',
    'Elaichi Chai',
    'Lemon Tea',
    'Black Tea',
    'Green Tea',
    'Saffron Chai',
    'Strong Chai',
    'Filter Coffee',
    'Badam Milk',
    'Horlicks',
  ];

  const actualNames = DEFAULT_RECIPES.map((r) => r.displayName);
  assert.equal(DEFAULT_RECIPES.length, 13);
  for (const name of expectedNames) {
    assert.ok(actualNames.includes(name), `Missing recipe: ${name}`);
  }
});

test('Adding ingredients consumes real InventoryService stock and blocks when depleted', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);

  const initialTea = gm.inventory.getStock('assam_tea');
  const initialMilk = gm.inventory.getStock('fresh_milk');

  assert.equal(cooking.addIngredientToVessel('water').ok, true);
  assert.equal(cooking.addIngredientToVessel('fresh_milk').ok, true);
  assert.equal(cooking.addIngredientToVessel('assam_tea').ok, true);
  assert.equal(cooking.addIngredientToVessel('cane_sugar').ok, true);

  assert.equal(gm.inventory.getStock('assam_tea'), initialTea - 1);
  assert.equal(gm.inventory.getStock('fresh_milk'), Math.round((initialMilk - 0.2) * 100) / 100);
  assert.equal(cooking.getVesselSnapshot().matchedRecipeName, 'Normal Chai');

  // Drain saffron completely and confirm vessel refuses addition
  const saffronStock = gm.inventory.getStock('saffron_strands');
  gm.inventory.consumeStock('saffron_strands', saffronStock);
  const out = cooking.addIngredientToVessel('saffron_strands');
  assert.equal(out.ok, false);
});

test('Single default flame ignites once, heats vessel cleanly with zero overflow, and stays lit to prepare tea', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);

  assert.equal(cooking.isStoveLit(), false);
  assert.equal(cooking.getVesselSnapshot().flameLabel, 'Off');

  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');

  // Single ignite turns on default flame (no Low/Medium/High levels)
  cooking.igniteStoveOnce();
  assert.equal(cooking.isStoveLit(), true);
  assert.equal(cooking.getVesselSnapshot().flameLevel, 1);
  assert.equal(cooking.getVesselSnapshot().flameLabel, 'On');

  let sawOverflow = false;
  for (let i = 0; i < 60; i++) {
    const ev = cooking.update(0.2);
    if (ev.overflowedNow) sawOverflow = true;
    if (cooking.getCookingStage() === 'Ready') break;
  }

  const snap = cooking.getVesselSnapshot();
  assert.equal(sawOverflow, false, 'Default flame must boil cleanly without milk overflow');
  assert.equal(snap.stage, 'Ready');
  assert.equal(snap.overflowCount, 0);

  // Pouring and preparing a second batch requires no second ignition
  const poured = cooking.pourFromVesselIntoCup(true);
  assert.equal(poured.ok, true);
  assert.equal(cooking.isStoveLit(), true, 'Default flame stays lit after one-time ignition');
});

test('Direct pour yields clean high-quality chai and customer handoff credits real cash and XP', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);
  const interaction = new PhysicalInteractionSystem(cooking);

  // Brew Normal Chai carefully on Medium flame (no overflow, no burn)
  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');
  cooking.igniteStoveOnce();

  for (let i = 0; i < 100; i++) {
    cooking.update(0.2); // heats up + simmers into Ready stage
    if (cooking.getCookingStage() === 'Ready') break;
  }
  assert.equal(cooking.getCookingStage(), 'Ready');

  // Pour directly without needing a separate strainer -> high quality & clean
  const poured = cooking.pourFromVesselIntoCup(false);
  assert.equal(poured.ok, true);
  assert.ok(poured.drink);
  assert.equal(poured.drink.filtered, true);
  assert.ok(poured.drink.qualityScore >= 85, `Expected >=85, got ${poured.drink.qualityScore}`);

  // Serve the prepared drink via physical interaction system -> pays cash & XP
  const cashBefore = gm.economy.getBalance();
  const xpBefore = gm.progression.getSnapshot().xp;
  const pickCup = interaction.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'primary');
  assert.equal(pickCup.ok, true);
  interaction.getHeldItem()!.fillState = 'ready_chai';
  interaction.getHeldItem()!.preparedDrink = poured.drink;

  const served = interaction.executeAction({ kind: 'serve_bell' }, 'primary');
  assert.equal(served.ok, true);
  assert.ok(gm.economy.getBalance() > cashBefore);
  assert.ok(gm.progression.getSnapshot().xp > xpBefore);
  assert.equal(interaction.getHeldItem()?.fillState, 'empty');
});

test('Recipe unlock system unlocks higher-rank recipes via cash or rank progression', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);

  assert.equal(cooking.isRecipeUnlocked('normal_chai'), true);
  assert.equal(cooking.isRecipeUnlocked('saffron_chai'), false);

  const unlocked = cooking.unlockRecipeWithCash('masala_chai');
  assert.equal(unlocked.ok, true);
  assert.equal(cooking.isRecipeUnlocked('masala_chai'), true);

  // Advancing XP to Rank 5 automatically unlocks Saffron Chai
  gm.progression.addXp(1100, 'Master Rank Test');
  assert.equal(cooking.isRecipeUnlocked('saffron_chai'), true);
});

test('Easy 3-step brewing allows direct Ginger & Masala Chai pouring without strainer or mandatory mortar', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);
  const interaction = new PhysicalInteractionSystem(cooking);

  // Verify 3-step easy flow for Normal Chai
  const normalSnap = cooking.getVesselSnapshot('normal_chai');
  assert.deepEqual(
    normalSnap.brewSteps.map((s) => s.label),
    ['1. Add Ingredients', '2. Boil in Patila', '3. Pour & Serve'],
  );

  // Verify direct Ginger pour works without Mortar and auto-ignites burner + frees hand
  const pickGinger = interaction.executeAction({ kind: 'pickup', itemId: 'item_ginger_bowl' }, 'primary');
  assert.equal(pickGinger.ok, true);
  const directPatilaPrompt = interaction.describeTarget({ kind: 'pickup', itemId: 'item_copper_patila' });
  assert.equal(directPatilaPrompt.available, true);
  const directPour = interaction.executeAction({ kind: 'pickup', itemId: 'item_copper_patila' }, 'primary');
  assert.equal(directPour.ok, true);
  assert.equal(interaction.getHeldItem(), null, 'Ingredient container auto-returns so hand is free');
  assert.equal(cooking.isStoveLit(), true, 'Stove auto-lights to Medium when adding ingredient');

  // Add remaining Ginger Chai ingredients directly (still supports Ladle stir optionally)
  assert.equal(cooking.addIngredientToVessel('water').ok, true);
  assert.equal(cooking.addIngredientToVessel('assam_tea').ok, true);
  assert.equal(cooking.addIngredientToVessel('cane_sugar').ok, true);
  assert.equal(cooking.addIngredientToVessel('fresh_milk').ok, true);

  for (let i = 0; i < 65; i++) {
    cooking.update(0.2);
    if (cooking.getCookingStage() === 'Ready') break;
  }
  const readySnap = cooking.getVesselSnapshot('ginger_chai');
  assert.equal(readySnap.stage, 'Ready');
  assert.equal(readySnap.brewSteps[0].status, 'done');
  assert.equal(readySnap.brewSteps[1].status, 'done');
  assert.equal(readySnap.brewSteps[2].label, '3. Pour & Serve');
  assert.equal(readySnap.brewSteps[2].status, 'active');

  // Pour directly into Kulhad (no strainer required) -> Grade S/A quality
  const pickCup = interaction.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'primary');
  assert.equal(pickCup.ok, true);
  const pourRes = interaction.executeAction({ kind: 'pickup', itemId: 'item_copper_patila' }, 'primary');
  assert.equal(pourRes.ok, true);
  const heldCup = interaction.getHeldItem();
  assert.ok(heldCup?.preparedDrink);
  assert.equal(heldCup.preparedDrink.recipeId, 'ginger_chai');
  assert.equal(heldCup.preparedDrink.filtered, true);
  assert.ok(heldCup.preparedDrink.qualityScore >= 90, `Expected >=90, got ${heldCup.preparedDrink.qualityScore}`);
});
