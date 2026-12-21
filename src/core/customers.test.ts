import assert from 'node:assert/strict';
import test from 'node:test';
import { ChaiCookingSystem, type PreparedDrink } from './cooking';
import {
  CustomerAISystem,
  SHOP_SPAWN_POINTS,
  ShopNavMesh,
  SIPPING_SPOTS,
} from './customers';
import { GameManager } from './Services';

function makePreparedDrink(recipeId: string, displayName: string, score = 95, burnt = false): PreparedDrink {
  return {
    recipeId,
    displayName,
    qualityScore: score,
    grade: burnt ? 'F' : score >= 92 ? 'S' : score >= 78 ? 'A' : 'B',
    filtered: true,
    wasOverflowed: false,
    wasBurnt: burnt,
    liquidColorHex: '#b97b45',
    basePrice: 20,
    computedPrice: burnt ? 8 : 27,
    feedbackSummary: burnt ? 'Burnt batch' : 'Perfect simmer · Strained clean',
  };
}

test('ShopNavMesh blocks counter/tables/jambs and computes valid A* paths from street to shop tables', () => {
  const nav = new ShopNavMesh();

  // L-Counter and veranda bench barriers must be unwalkable
  assert.equal(nav.isPointWalkable(-3.5, -0.3), false);
  assert.equal(nav.isPointWalkable(-3.2, 3.1), false);
  assert.equal(nav.isPointWalkable(5.2, 3.1), false);

  // Center Chai Adda doorway opening and table approach spots must be walkable
  assert.equal(nav.isPointWalkable(1.6, 3.1), true);

  for (const seat of SIPPING_SPOTS) {
    assert.equal(nav.isPointWalkable(seat.approachPos.x, seat.approachPos.z), true, `Approach for ${seat.label} blocked`);
    const pathToTable = nav.findPath(SHOP_SPAWN_POINTS[0], seat.approachPos);
    assert.ok(pathToTable.length >= 2, `Path from street spawn to ${seat.label} should route cleanly into Chai Adda`);
    const last = pathToTable[pathToTable.length - 1];
    assert.ok(Math.hypot(last.x - seat.approachPos.x, last.z - seat.approachPos.z) < 0.25);
  }
});

test('Customer sits at shop table without standing near chai boiling area, gets served, sips, and exits', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  // Shop begins closed with zero customers inside; customers spawn outside and walk directly to a table seat
  assert.equal(customers.getAllCustomers().length, 0);
  const first = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(first !== null);
  assert.ok(first.z >= 5.5, `Customer must spawn outside shop, got z=${first.z}`);
  assert.equal(first.state, 'WalkingToSeat');
  assert.ok(first.seatIndex >= 0);
  assert.ok(first.order !== null);

  // Advance time until customer walks through doorway and sits down at their shop table
  for (let i = 0; i < 85; i++) {
    customers.update(0.15);
  }
  const waiting = customers.getFrontWaitingCustomer();
  assert.ok(waiting !== null);
  assert.equal(waiting.state, 'WaitingAtTable');
  // Must be seated at table (x >= 1.5), NOT standing in front of the chai boiling counter (x < 0, z > 0)
  assert.ok(waiting.x >= 1.5 && waiting.z < 0, `Expected customer seated at table, got (${waiting.x}, ${waiting.z})`);
  assert.ok(waiting.order);

  const cashBefore = gm.economy.getBalance();
  const drink = makePreparedDrink(waiting.order.recipeId, waiting.order.recipeName, 96, false);
  const serveRes = customers.serveDrink(drink, waiting.id);

  assert.equal(serveRes.ok, true);
  assert.equal(serveRes.matchedOrder, true);
  assert.ok(serveRes.payout > 20, 'Should pay drink price + order bonus + tip');
  assert.ok(serveRes.tip > 0, 'Grade-S match should award a tip');
  assert.equal(gm.economy.getBalance(), cashBefore + serveRes.payout);

  // Customer should remain seated at the table sipping tea with cup in hand
  const updated = customers.getCustomerById(waiting.id);
  assert.ok(updated);
  assert.equal(updated.holdingCup, true);
  assert.equal(updated.state, 'SippingTea');
  assert.equal(updated.seatIndex, waiting.seatIndex);
});

test('When shop tables are full, new customers do not enter until a customer finishes tea and exits', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  // Fill all 4 table seats
  for (let i = 0; i < SIPPING_SPOTS.length; i++) {
    const spawned = customers.spawnCustomer({ startNearEntrance: true });
    assert.ok(spawned, `Seat ${i} should be assignable`);
  }
  assert.equal(customers.isTableFull(), true);
  assert.equal(customers.spawnCustomer(), null, 'No customer may enter when tables are full');

  // Let all 4 customers sit at their tables
  for (let i = 0; i < 90; i++) {
    customers.update(0.15);
  }

  // Serve one seated customer so they sip tea and then leave
  const firstSeated = customers.getFrontWaitingCustomer()!;
  assert.ok(firstSeated?.order);
  const res = customers.serveDrink(
    makePreparedDrink(firstSeated.order.recipeId, firstSeated.order.recipeName, 95),
    firstSeated.id,
  );
  assert.equal(res.ok, true);

  // Advance until they finish sipping and start walking toward the exit (still inside shop)
  for (let i = 0; i < 46; i++) {
    customers.update(0.15);
  }
  const exiting = customers.getCustomerById(firstSeated.id);
  assert.ok(exiting, 'Exiting customer should still be walking out');
  assert.equal(exiting.state, 'LeavingHappy');
  assert.equal(customers.spawnCustomer(), null, 'Must wait until customer finishes exiting before next enters');

  // Advance until the finished customer exits the shop completely
  for (let i = 0; i < 80; i++) {
    customers.update(0.15);
    if (!customers.getCustomerById(firstSeated.id)) break;
  }
  assert.equal(customers.getCustomerById(firstSeated.id), null, 'Customer should have exited shop');
  assert.equal(customers.isTableFull(), false);

  // Now a new customer can enter to occupy the freed table seat
  const nextGuest = customers.spawnCustomer();
  assert.ok(nextGuest !== null, 'New customer should enter after previous customer exited');
});

test('Serving time limit is removed: seated customers wait patiently with no expiration or reputation loss', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  const c = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(c);
  const repBefore = gm.progression.getSnapshot().reputation;
  let angryCount = 0;

  // Simulate 160 seconds of waiting seated at the table without being served
  for (let i = 0; i < 800; i++) {
    const ev = customers.update(0.2);
    angryCount += ev.angryDepartures.length;
  }

  const stillSeated = customers.getCustomerById(c.id);
  assert.ok(stillSeated, 'Customer should still be seated at table waiting to be served');
  assert.equal(stillSeated.state, 'WaitingAtTable');
  assert.equal(stillSeated.order?.patienceRatio, 1);
  assert.equal(angryCount, 0, 'No angry departures should occur when serving time limit is removed');
  assert.equal(gm.progression.getSnapshot().reputation, repBefore);
  assert.equal(customers.getStats().lostToday, 0);
});

test('Peak-hour spawn intervals are faster in Morning/Evening than Night and respect table capacity', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  const morningInt = customers.getSpawnIntervalForPhase('Morning');
  const eveningInt = customers.getSpawnIntervalForPhase('Evening');
  const nightInt = customers.getSpawnIntervalForPhase('Night');

  assert.ok(morningInt < nightInt);
  assert.ok(eveningInt < nightInt);

  for (let i = 0; i < SIPPING_SPOTS.length; i++) {
    assert.ok(customers.spawnCustomer() !== null);
  }
  const overflow = customers.spawnCustomer();
  assert.equal(overflow, null, 'Should respect available table seats (4)');
});

test('Kitchen partition wall & pillar are NavMesh obstacles while all table seats stay reachable', () => {
  const nav = new ShopNavMesh();

  // Interior kitchen partition wall & counter-corner column must block NPCs
  assert.equal(nav.isPointWalkable(-0.63, -4.4), false);
  assert.equal(nav.isPointWalkable(-0.63, 0.23), false);

  for (const spot of SIPPING_SPOTS) {
    assert.equal(nav.isPointWalkable(spot.approachPos.x, spot.approachPos.z), true, `Seat approach ${spot.label} blocked`);
    assert.ok(nav.findPath(SHOP_SPAWN_POINTS[0], spot.approachPos).length >= 1, `No path to ${spot.label}`);
  }
});
