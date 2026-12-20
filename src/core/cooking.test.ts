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

test('Flame control heats vessel, advances boil timer, triggers milk overflow on High and burning on overcook', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);

  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');

  // Set flame to High (3)
  cooking.setFlameLevel(3);
  let sawOverflow = false;
  let sawBurn = false;

  // Simulate 35 seconds in 0.2s ticks
  for (let i = 0; i < 175; i++) {
    const ev = cooking.update(0.2);
    if (ev.overflowedNow) sawOverflow = true;
    if (ev.burntNow) sawBurn = true;
  }

  const snap = cooking.getVesselSnapshot();
  assert.equal(sawOverflow, true, 'Milk on High heat must trigger overflow');
  assert.equal(sawBurn, true, 'Extended overcooking must trigger burning');
  assert.equal(snap.stage, 'Burnt');
  assert.ok(snap.overflowCount >= 1);
});

test('Filtering improves drink quality and customer handoff credits real cash and XP', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);
  const interaction = new PhysicalInteractionSystem(cooking);

  // Brew Normal Chai carefully on Medium flame (no overflow, no burn)
  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');
  cooking.setFlameLevel(2);

  for (let i = 0; i < 100; i++) {
    cooking.update(0.2); // 20s total: heats up + ~8s simmer into Ready stage
    if (cooking.getCookingStage() === 'Ready') break;
  }
  assert.equal(cooking.getCookingStage(), 'Ready');

  // Pour with strainer attached -> S/A quality
  cooking.setStrainerPlaced(true);
  const filteredPour = cooking.pourFromVesselIntoCup(true);
  assert.equal(filteredPour.ok, true);
  assert.ok(filteredPour.drink);
  assert.equal(filteredPour.drink.filtered, true);
  assert.ok(filteredPour.drink.qualityScore >= 85, `Expected >=85, got ${filteredPour.drink.qualityScore}`);

  // Compare unfiltered pour on a second identical batch -> lower quality score
  cooking.setStrainerPlaced(false);
  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');
  for (let i = 0; i < 100; i++) {
    cooking.update(0.2);
    if (cooking.getCookingStage() === 'Ready') break;
  }
  const unfilteredPour = cooking.pourFromVesselIntoCup(false);
  assert.equal(unfilteredPour.ok, true);
  assert.ok(unfilteredPour.drink!.qualityScore < filteredPour.drink.qualityScore);

  // Serve the filtered drink via physical interaction system -> pays cash & XP
  const cashBefore = gm.economy.getBalance();
  const xpBefore = gm.progression.getSnapshot().xp;
  const pickCup = interaction.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'primary');
  assert.equal(pickCup.ok, true);
  interaction.getHeldItem()!.fillState = 'ready_chai';
  interaction.getHeldItem()!.preparedDrink = filteredPour.drink;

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

test('4-step Ginger & Masala Chai process requires Mortar crushing, rewards Ladle aeration & step progress', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);
  const interaction = new PhysicalInteractionSystem(cooking);

  // Verify Normal Chai steps match authentic milk chai sequence when empty
  const normalSnap = cooking.getVesselSnapshot('normal_chai');
  assert.deepEqual(
    normalSnap.brewSteps.map((s) => s.label),
    ['Boiling Water & Tea Leaves', 'Adding Fresh Milk', 'Rolling Boil & Simmering', 'Straining & Serving'],
  );

  // Verify Ginger Chai Step 1 starts at Crushing Fresh Ginger
  const preGingerSnap = cooking.getVesselSnapshot('ginger_chai');
  assert.equal(preGingerSnap.brewSteps[0].label, 'Crushing Fresh Ginger');
  assert.equal(preGingerSnap.brewSteps[0].status, 'active');

  // Trying to pour uncrushed ginger directly onto Copper Patila must require Stone Mortar first
  const pickGinger = interaction.executeAction({ kind: 'pickup', itemId: 'item_ginger_bowl' }, 'primary');
  assert.equal(pickGinger.ok, true);
  const blockedPatilaPrompt = interaction.describeTarget({ kind: 'pickup', itemId: 'item_copper_patila' });
  assert.equal(blockedPatilaPrompt.available, false);
  const blockedPour = interaction.executeAction({ kind: 'pickup', itemId: 'item_copper_patila' }, 'primary');
  assert.equal(blockedPour.ok, false);

  // Step 1: Crush Fresh Ginger at Stone Mortar & Pestle, then tip into Patila
  const crushRes = interaction.executeAction({ kind: 'mortar_pestle' }, 'primary');
  assert.equal(crushRes.ok, true);
  assert.equal(crushRes.feedback, 'crush');
  assert.equal(cooking.getMortarSnapshot().count, 1);

  const tipRes = interaction.executeAction({ kind: 'mortar_pestle' }, 'secondary');
  assert.equal(tipRes.ok, true);
  assert.equal(cooking.getMortarSnapshot().count, 0);

  // Return ginger bowl to slot
  assert.equal(interaction.executeAction({ kind: 'slot', slotId: 'slot_counter_ginger' }, 'primary').ok, true);

  // Step 2: Boil Crushed Ginger & Tea decoction before pouring milk
  assert.equal(cooking.addIngredientToVessel('water').ok, true);
  assert.equal(cooking.addIngredientToVessel('assam_tea').ok, true);
  assert.equal(cooking.addIngredientToVessel('cane_sugar').ok, true);
  cooking.setFlameLevel(3);
  for (let i = 0; i < 65; i++) {
    cooking.update(0.2);
    if (cooking.getVesselSnapshot('ginger_chai').temperatureC >= 80) break;
  }
  const midSteps = cooking.getVesselSnapshot('ginger_chai').brewSteps;
  assert.equal(midSteps[0].status, 'done');
  assert.equal(midSteps[1].label, 'Boiling Ginger & Tea');
  assert.equal(midSteps[1].status, 'done');
  assert.equal(midSteps[2].label, 'Adding Milk & Rolling Boil');
  assert.equal(midSteps[2].status, 'active');

  // Step 3: Add Farm Milk + Stir with physical Steel Tea Ladle (drops overflow & boosts aroma)
  assert.equal(cooking.addIngredientToVessel('fresh_milk').ok, true);
  for (let i = 0; i < 30; i++) {
    cooking.update(0.2);
  }
  assert.equal(interaction.executeAction({ kind: 'pickup', itemId: 'item_tea_ladle' }, 'primary').ok, true);
  const stirRes = interaction.executeAction({ kind: 'pickup', itemId: 'item_copper_patila' }, 'primary');
  assert.equal(stirRes.ok, true);
  assert.equal(stirRes.feedback, 'stir');
  assert.equal(interaction.executeAction({ kind: 'slot', slotId: 'slot_counter_ladle' }, 'primary').ok, true);

  for (let i = 0; i < 45; i++) {
    cooking.update(0.2);
    if (cooking.getCookingStage() === 'Ready') break;
  }
  const readySnap = cooking.getVesselSnapshot('ginger_chai');
  assert.equal(readySnap.brewSteps[2].status, 'done');
  assert.equal(readySnap.brewSteps[3].label, 'Straining & Hot Serving');
  assert.equal(readySnap.brewSteps[3].status, 'active');
  assert.equal(readySnap.decoctionSimmeredBeforeMilk, true);
  assert.ok(readySnap.ladleStirCount >= 1);

  // Step 4: Strain & pour -> authentic 4-step Grade S
  cooking.setStrainerPlaced(true);
  const pour = cooking.pourFromVesselIntoCup(true);
  assert.equal(pour.ok, true);
  assert.ok(pour.drink);
  assert.equal(pour.drink.recipeId, 'ginger_chai');
  assert.equal(pour.drink.grade, 'S');
  assert.ok(pour.drink.qualityScore >= 96, `Expected Grade S (>=96), got ${pour.drink.qualityScore}`);
  assert.equal(pour.drink.crushedAromaticsUsed, true);
  assert.equal(pour.drink.ladleStirred, true);
  assert.equal(pour.drink.decoctionSteepedFirst, true);
});
