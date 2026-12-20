import assert from 'node:assert/strict';
import test from 'node:test';
import { CityWorldSystem } from './cityWorld';
import { ConstructionSystem } from './construction';
import { ChaiCookingSystem } from './cooking';
import { OnlineDeliverySystem } from './onlineDelivery';
import { ReputationSystem } from './reputation';
import { GameManager } from './Services';

test('Phase 8: Construction validates grid placement, deducts cash, upgrades, wears/repairs, expands tiers & saves', () => {
  const gm = new GameManager();
  gm.startNewGame();
  gm.economy.credit(20000, 'Expansion Test Capital', 1, '06:00 AM', 'Other');

  const construction = new ConstructionSystem(gm);
  assert.equal(construction.getCatalog().length, 12);
  assert.equal(construction.getShopTiers().length, 5);
  assert.equal(construction.getCurrentTier().title, 'Roadside Chai Stall');

  // Collision check against existing main counter (0, -0.3) must be rejected
  const badCheck = construction.validatePlacement('eq_seating_table', 0, -0.3, 0);
  assert.equal(badCheck.valid, false);

  // Valid spot purchase on Chai Adda floor deducts cash once and increases seating/comfort bonuses
  const cashBefore = gm.economy.getBalance();
  const tableCost = construction.getBlueprint('eq_seating_table').cost;
  const placed = construction.purchaseAndPlace('eq_seating_table', 5.0, -3.0, 0);
  assert.equal(placed.ok, true);
  assert.equal(gm.economy.getBalance(), cashBefore - tableCost);
  assert.equal(construction.getPlacedEquipment().length, 1);

  const instId = placed.instance!.instanceId;
  // Duplicate placement on exact same tile must fail collision validation
  const dup = construction.purchaseAndPlace('eq_water_filter', 5.0, -3.0, 0);
  assert.equal(dup.ok, false);

  // Rotate & Upgrade & Durability Wear & Repair
  assert.equal(construction.rotatePlacedEquipment(instId).ok, true);
  assert.equal(construction.upgradePlacedEquipment(instId).ok, true);
  assert.equal(construction.getPlacedEquipment()[0].level, 2);

  // Simulate wear then repair
  for (let i = 0; i < 60; i++) construction.update(20);
  assert.ok(construction.getPlacedEquipment()[0].durability < 100);
  const repaired = construction.repairEquipment(instId);
  assert.equal(repaired.ok, true);
  assert.equal(construction.getPlacedEquipment()[0].durability, 100);

  // Branding & Shop Expansion Progression
  construction.updateBranding({ shopName: 'KONGU ROYAL CHAI', signboardTheme: 'royal_gold' });
  gm.progression.adjustReputation(30);
  const expRes = construction.expandShopTier(10);
  assert.equal(expRes.ok, true);
  assert.equal(construction.getCurrentTier().title, 'Small Tea Shop');

  // Save/Load round-trip
  const json = construction.serializeSaveData();
  const restored = new ConstructionSystem(gm);
  restored.loadSaveData(json);
  assert.equal(restored.getCurrentTier().title, 'Small Tea Shop');
  assert.equal(restored.getBranding().shopName, 'KONGU ROYAL CHAI');
  assert.equal(restored.getPlacedEquipment().length, 1);

  // Single-story ground floor placement works while 2nd-floor rooftop placement (floorY = 4.1) is rejected
  const verandaSpot = construction.purchaseAndPlace('eq_seating_table', -3.0, 4.5, 0, 0);
  assert.equal(verandaSpot.ok, true);
  assert.equal(verandaSpot.instance?.floorY, 0);

  const upperSpot = construction.purchaseAndPlace('eq_seating_table', 2.0, 0.0, 0, 4.1);
  assert.equal(upperSpot.ok, false, 'Single-story Chai Adda must reject 2nd floor placement');

  const savedSingle = construction.serializeSaveData();
  const restoredSingle = new ConstructionSystem(gm);
  restoredSingle.loadSaveData(savedSingle);
  assert.equal(restoredSingle.getPlacedEquipment().every((p) => (p.floorY ?? 0) === 0), true);
});

test('Phase 9: Reviews derive 8 factors from real orders, grow loyalty, handle negative events & affect traffic', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const rep = new ReputationSystem(gm);

  // Great real experience -> high stars, loyalty growth, positive reputation
  const r1 = rep.recordExperience({
    customerName: 'Karthik (Coimbatore)',
    recipeId: 'masala_chai',
    recipeName: 'Masala Chai',
    channel: 'ShopCounter',
    matchedOrder: true,
    drinkQualityScore: 95,
    actualPrice: 30,
    fairBasePrice: 30,
    waitPatienceRatio: 0.9,
    shopCleanliness: 94,
    staffBehaviorScore: 90,
    seatingComfortScore: 88,
    servedBy: 'Murugan Master',
  });
  assert.ok(r1.overallStars >= 4.5);
  assert.ok(r1.comment.length > 15);

  // Second visit promotes Karthik to Regular with bonus tip
  rep.recordExperience({
    customerName: 'Karthik (Coimbatore)',
    recipeId: 'ginger_chai',
    recipeName: 'Ginger Chai',
    channel: 'ShopCounter',
    matchedOrder: true,
    drinkQualityScore: 92,
    actualPrice: 28,
    fairBasePrice: 28,
    waitPatienceRatio: 0.85,
    shopCleanliness: 92,
    staffBehaviorScore: 88,
    seatingComfortScore: 85,
    servedBy: 'Owner',
  });
  assert.ok(rep.getCustomerLoyaltyTip('Karthik (Coimbatore)') >= 4);

  // Poor experience (dirty shop + overpriced + wrong order) -> low stars & negative event
  const bad = rep.recordExperience({
    customerName: 'Senthil (Mill Rd)',
    recipeId: 'normal_chai',
    recipeName: 'Normal Chai',
    channel: 'ShopCounter',
    matchedOrder: false,
    drinkQualityScore: 30,
    actualPrice: 45,
    fairBasePrice: 20,
    waitPatienceRatio: 0.1,
    shopCleanliness: 25,
    staffBehaviorScore: 40,
    seatingComfortScore: 40,
    servedBy: 'Owner',
  });
  assert.ok(bad.overallStars <= 2.5);
  const dash = rep.getDashboardSnapshot();
  assert.ok(dash.negativeEvents.length >= 1);

  // Resolve negative event with voucher
  const resolved = rep.resolveNegativeEvent(dash.negativeEvents[0].id);
  assert.equal(resolved.ok, true);
  assert.equal(rep.getDashboardSnapshot().negativeEvents[0].resolved, true);

  // Save/load round-trip
  const saved = rep.serializeSaveData();
  const rep2 = new ReputationSystem(gm);
  rep2.loadSaveData(saved);
  assert.equal(rep2.getDashboardSnapshot().totalReviews, 3);
});

test('Phase 10: KovaiBite Express consumes real stock & paper cups, dispatches riders, credits economy & logs rating', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const rep = new ReputationSystem(gm);
  const delivery = new OnlineDeliverySystem(gm, cooking);
  delivery.attachReputationSystem(rep);

  // Recruit rider through EconomyService
  const riderCand = delivery.getRecruitCandidates()[0];
  const hired = delivery.recruitRider(riderCand.id);
  assert.equal(hired.ok, true);
  assert.equal(delivery.getRiders().length, 1);

  // Spawn an incoming online order for Normal Chai and accept -> consumes real tea, milk, sugar, clay_kulhad
  const cupsBefore = gm.inventory.getStock('clay_kulhad');
  const order = delivery.spawnIncomingOrder('normal_chai');
  const accepted = delivery.acceptAndPrepareOrder(order.id, 6, 1.2);
  assert.equal(accepted.ok, true);
  assert.equal(gm.inventory.getStock('clay_kulhad'), cupsBefore - order.quantity);

  // Advance simulation until order finishes preparing, auto-dispatches rider, delivers & rider returns
  const cashBeforeDelivery = gm.economy.getBalance();
  for (let i = 0; i < 60; i++) {
    delivery.update(1.0, { cleanliness: 92, staffBehavior: 88 });
  }
  assert.equal(delivery.getStats().completedCount, 1);
  assert.ok(gm.economy.getBalance() > cashBeforeDelivery);
  assert.equal(delivery.getRiders()[0].status, 'Available');
  assert.equal(rep.getDashboardSnapshot().totalReviews, 1);
});

test('Phase 11: Kovai Nagar manages 6 progressive districts, competitor tracking, travel, weather & persistence', () => {
  const gm = new GameManager();
  gm.startNewGame();
  gm.economy.credit(10000, 'Branch Expansion Test', 1, '06:00 AM', 'Other');
  gm.progression.adjustReputation(30);

  const city = new CityWorldSystem(gm);
  assert.equal(city.getDistricts().length, 6);
  assert.equal(city.getActiveDistrict().id, 'central_market');

  // Cannot travel to locked College District yet
  assert.equal(city.travelToDistrict('college_district').ok, false);

  // Unlock College District & travel there
  const unlock = city.unlockDistrict('college_district', 1);
  assert.equal(unlock.ok, true);
  const travel = city.travelToDistrict('college_district');
  assert.equal(travel.ok, true);
  assert.equal(city.getActiveDistrict().id, 'college_district');

  // Monsoon drizzle increases hot chai demand multiplier
  const rain = city.setWeather('monsoon_drizzle');
  assert.ok(rain.hotChaiDemandMultiplier > 1.3);
  assert.ok(city.getCombinedFootfallMultiplier() > 1.5);

  // Record 3 high-star sales in branch -> beats local competitor
  city.recordBranchSale(45, 4.6);
  city.recordBranchSale(45, 4.6);
  city.recordBranchSale(45, 4.6);
  assert.equal(city.getBranchStats('college_district').competitorBeaten, true);

  // Save/load round-trip
  const json = city.serializeSaveData();
  const city2 = new CityWorldSystem(gm);
  city2.loadSaveData(json);
  assert.equal(city2.getActiveDistrict().id, 'college_district');
  assert.equal(city2.getWeather().condition, 'monsoon_drizzle');
  assert.equal(city2.isDistrictUnlocked('college_district'), true);
});
