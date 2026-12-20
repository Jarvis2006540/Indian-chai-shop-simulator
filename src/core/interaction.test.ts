import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaiCookingSystem } from './cooking';
import { PhysicalInteractionSystem } from './interaction';
import { GameManager } from './Services';

test('Closed refrigerator blocks pickup until door is opened', () => {
  const sys = new PhysicalInteractionSystem();

  // Attempt to pick up chilled milk while fridge is closed
  const blocked = sys.executeAction({ kind: 'pickup', itemId: 'item_milk_can' }, 'primary');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.feedback, 'error');
  assert.equal(sys.getHeldItem(), null);

  // Open refrigerator door
  const opened = sys.executeAction({ kind: 'storage_door', doorId: 'fridge_door' }, 'primary');
  assert.equal(opened.ok, true);
  assert.equal(sys.isDoorOpen('fridge_door'), true);

  // Now pickup succeeds
  const picked = sys.executeAction({ kind: 'pickup', itemId: 'item_milk_can' }, 'primary');
  assert.equal(picked.ok, true);
  assert.equal(sys.getHeldItem()?.id, 'item_milk_can');
});

test('Hands full prevents picking up a second item and placement validates allowed categories', () => {
  const sys = new PhysicalInteractionSystem();

  // Pick up Kulhad cup
  assert.equal(sys.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'primary').ok, true);

  // Trying to pick up Assam tea canister while holding cup fails cleanly
  const second = sys.executeAction({ kind: 'pickup', itemId: 'item_tea_tin' }, 'primary');
  assert.equal(second.ok, false);
  assert.equal(second.feedback, 'error');

  // Clear stove slot first? Even if stove slot is occupied, trying to place a cup onto stove fails
  const wrongPlace = sys.executeAction({ kind: 'slot', slotId: 'slot_stove_burner' }, 'primary');
  assert.equal(wrongPlace.ok, false);

  // Place cup back on Serving Tray (now empty)
  const placed = sys.executeAction({ kind: 'slot', slotId: 'slot_counter_right' }, 'primary');
  assert.equal(placed.ok, true);
  assert.equal(sys.getHeldItem(), null);
});

test('Samovar secondary pour requires held cup/vessel and stove ignites and heats copper patila', () => {
  const sys = new PhysicalInteractionSystem();

  // Secondary action on samovar with empty hands fails with clear error
  const emptyPour = sys.executeAction({ kind: 'samovar_boiler' }, 'secondary');
  assert.equal(emptyPour.ok, false);
  assert.equal(emptyPour.feedback, 'error');

  // Pick up Clay Kulhad and pour from samovar
  sys.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'primary');
  const filled = sys.executeAction({ kind: 'samovar_boiler' }, 'secondary');
  assert.equal(filled.ok, true);
  assert.equal(filled.feedback, 'pour');
  assert.equal(sys.getHeldItem()?.fillState, 'ready_chai');

  // Ignite stove burner with Copper Patila sitting on it -> marks vessel simmering
  const ignited = sys.executeAction({ kind: 'stove_burner' }, 'secondary');
  assert.equal(ignited.ok, true);
  assert.equal(sys.getEquipmentState().stoveBurnerOn, true);
  assert.equal(sys.getItem('item_copper_patila')?.fillState, 'simmering_chai');
});

test('Interaction distance clamps cleanly within configurable bounds', () => {
  const sys = new PhysicalInteractionSystem();
  assert.equal(sys.setInteractionDistance(0.5), 1.5);
  assert.equal(sys.setInteractionDistance(9.2), 6.0);
  assert.equal(sys.setInteractionDistance(3.75), 3.8);
});

test('Exterior flagship doors stay locked while shop shutter is closed and toggle once open', () => {
  const sys = new PhysicalInteractionSystem();

  const lockedAlley = sys.executeAction({ kind: 'storage_door', doorId: 'alley_door' }, 'primary');
  assert.equal(lockedAlley.ok, false);
  assert.equal(sys.isDoorOpen('alley_door'), false);

  // Open main rolling shutter
  assert.equal(sys.executeAction({ kind: 'shop_shutter' }, 'primary').ok, true);

  // Single-story Chai Adda doors toggle cleanly (no upstairs terrace door)
  assert.equal(sys.executeAction({ kind: 'storage_door', doorId: 'fridge_door' }, 'primary').ok, true);
  assert.equal(sys.executeAction({ kind: 'storage_door', doorId: 'cabinet_door' }, 'primary').ok, true);
  assert.equal(sys.executeAction({ kind: 'storage_door', doorId: 'alley_door' }, 'primary').ok, true);
  assert.equal(sys.isDoorOpen('alley_door'), true);
  assert.equal(sys.executeAction({ kind: 'storage_door', doorId: 'terrace_door' }, 'primary').ok, false);
});

test('Holding Copper Patila pours hot chai directly into counter cup on secondary interact', () => {
  const gm = new GameManager({ storage: null });
  const cooking = new ChaiCookingSystem(gm);
  const sys = new PhysicalInteractionSystem(cooking);

  cooking.addIngredientToVessel('water');
  cooking.addIngredientToVessel('fresh_milk');
  cooking.addIngredientToVessel('assam_tea');
  cooking.addIngredientToVessel('cane_sugar');
  cooking.setFlameLevel(2);
  for (let i = 0; i < 100; i++) {
    cooking.update(0.2);
    if (cooking.getCookingStage() === 'Ready') break;
  }
  assert.equal(cooking.getCookingStage(), 'Ready');

  // Pick up hot Copper Patila and verify prompt + pour directly into Clay Kulhad sitting on counter
  assert.equal(sys.executeAction({ kind: 'pickup', itemId: 'item_copper_patila' }, 'primary').ok, true);
  const prompt = sys.describeTarget({ kind: 'pickup', itemId: 'item_kulhad_cup' });
  assert.equal(prompt.available, true);
  assert.equal(prompt.secondaryLabel, 'Pour Serving');

  const pour = sys.executeAction({ kind: 'pickup', itemId: 'item_kulhad_cup' }, 'secondary');
  assert.equal(pour.ok, true);
  assert.equal(pour.feedback, 'pour');
  assert.equal(sys.getItem('item_kulhad_cup')?.fillState, 'ready_chai');
});
