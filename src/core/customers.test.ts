import assert from 'node:assert/strict';
import test from 'node:test';
import { ChaiCookingSystem, type PreparedDrink } from './cooking';
import {
  COUNTER_QUEUE_SPOTS,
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

test('ShopNavMesh blocks counter/tables/jambs and computes valid A* paths from street to counter and tables', () => {
  const nav = new ShopNavMesh();

  // L-Counter and veranda bench barriers must be unwalkable
  assert.equal(nav.isPointWalkable(-3.5, -0.3), false);
  assert.equal(nav.isPointWalkable(-3.2, 3.1), false);
  assert.equal(nav.isPointWalkable(5.2, 3.1), false);

  // Center Chai Adda doorway opening and queue spots must be walkable
  assert.equal(nav.isPointWalkable(1.6, 3.1), true);
  assert.equal(nav.isPointWalkable(COUNTER_QUEUE_SPOTS[0].pos.x, COUNTER_QUEUE_SPOTS[0].pos.z), true);

  const pathToCounter = nav.findPath(SHOP_SPAWN_POINTS[0], COUNTER_QUEUE_SPOTS[0].pos);
  assert.ok(pathToCounter.length >= 2, 'Path from street spawn to counter should route cleanly into Chai Adda');
  const last = pathToCounter[pathToCounter.length - 1];
  assert.ok(Math.hypot(last.x - COUNTER_QUEUE_SPOTS[0].pos.x, last.z - COUNTER_QUEUE_SPOTS[0].pos.z) < 0.25);

  const pathToTable = nav.findPath(COUNTER_QUEUE_SPOTS[0].pos, SIPPING_SPOTS[0].pos);
  assert.ok(pathToTable.length >= 1);

  // ShopNavMesh reaches all indoor cafe tables and outdoor veranda seating
  const eastSpot = SIPPING_SPOTS.find((s) => s.pos.x > 4.0);
  assert.ok(eastSpot, 'Expected an East Cafe Table sipping spot');
  assert.equal(nav.isPointWalkable(eastSpot!.pos.x, eastSpot!.pos.z), true);
  const pathToEast = nav.findPath(COUNTER_QUEUE_SPOTS[0].pos, eastSpot!.pos);
  assert.ok(pathToEast.length >= 1);

  const verandaSpot = SIPPING_SPOTS.find((s) => s.pos.z > 3.5);
  assert.ok(verandaSpot, 'Expected a Veranda sipping spot');
  assert.equal(nav.isPointWalkable(verandaSpot!.pos.x, verandaSpot!.pos.z), true);
  const pathToVeranda = nav.findPath(COUNTER_QUEUE_SPOTS[0].pos, verandaSpot!.pos);
  assert.ok(pathToVeranda.length >= 1);
});

test('Customer walks along NavMesh to queue, places unlocked order, gets served with cash & tip, and moves to sip spot', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  // Shop begins closed with zero customers inside; customers spawn outside and walk in once opened
  assert.equal(customers.getAllCustomers().length, 0);
  const first = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(first !== null);
  assert.ok(first.z >= 5.5, `Customer must spawn outside shop, got z=${first.z}`);
  assert.equal(first.queueIndex, 0);
  assert.ok(first.order !== null);

  // Advance time until customer walks through doorway and arrives at Counter Queue Slot 0
  for (let i = 0; i < 65; i++) {
    customers.update(0.15);
  }
  const waiting = customers.getFrontWaitingCustomer();
  assert.ok(waiting !== null);
  assert.equal(waiting.state, 'WaitingAtCounter');
  assert.ok(waiting.order);

  const cashBefore = gm.economy.getBalance();
  const drink = makePreparedDrink(waiting.order.recipeId, waiting.order.recipeName, 96, false);
  const serveRes = customers.serveDrink(drink, waiting.id);

  assert.equal(serveRes.ok, true);
  assert.equal(serveRes.matchedOrder, true);
  assert.ok(serveRes.payout > 20, 'Should pay drink price + order bonus + tip');
  assert.ok(serveRes.tip > 0, 'Fast Grade-S match should award a tip');
  assert.equal(gm.economy.getBalance(), cashBefore + serveRes.payout);

  // Customer should now be walking to a sipping seat with cup in hand
  const updated = customers.getCustomerById(waiting.id);
  assert.ok(updated);
  assert.equal(updated.holdingCup, true);
  assert.equal(updated.state, 'WalkingToSeat');
  assert.equal(updated.queueIndex, -1);
});

test('Queue shifts forward automatically when front customer is served', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  const first = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(first);
  const second = customers.spawnCustomer({ archetypeId: 'commuter' });
  assert.ok(second);
  assert.equal(second.queueIndex, 1);

  // Let both reach their spots
  for (let i = 0; i < 100; i++) {
    customers.update(0.15);
  }

  const front = customers.getFrontWaitingCustomer();
  assert.ok(front && front.order);
  customers.serveDrink(makePreparedDrink(front.order.recipeId, front.order.recipeName, 90), front.id);

  const promoted = customers.getCustomerById(second.id);
  assert.ok(promoted);
  assert.equal(promoted.queueIndex, 0, 'Second customer should advance to Queue Slot 0');
  assert.equal(promoted.state, 'WalkingToQueue');
});

test('Expired customer patience triggers angry departure, reputation penalty, and frees queue slot', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  customers.spawnCustomer({ startNearEntrance: true });
  const repBefore = gm.progression.getSnapshot().reputation;
  let angryCount = 0;

  // Tick enough time for opening customer to arrive and lose all patience (95s + travel)
  for (let i = 0; i < 720; i++) {
    const ev = customers.update(0.2);
    angryCount += ev.angryDepartures.length;
    if (angryCount > 0) break;
  }

  assert.ok(angryCount >= 1, 'Unserved customer must depart angrily when patience hits 0');
  assert.ok(
    gm.progression.getSnapshot().reputation < repBefore,
    'Angry departure should deduct shop reputation',
  );
  assert.ok(customers.getStats().lostToday >= 1);
});

test('Peak-hour spawn intervals are faster in Morning/Evening than Night and respect max capacity', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);

  const morningInt = customers.getSpawnIntervalForPhase('Morning');
  const eveningInt = customers.getSpawnIntervalForPhase('Evening');
  const nightInt = customers.getSpawnIntervalForPhase('Night');

  assert.ok(morningInt < nightInt);
  assert.ok(eveningInt < nightInt);

  // Try spawning beyond queue/concurrent cap (3 queue slots)
  customers.spawnCustomer();
  customers.spawnCustomer();
  customers.spawnCustomer();
  const overflow = customers.spawnCustomer();
  assert.equal(overflow, null, 'Should respect available queue slots (3)');
});

test('Kitchen partition wall & pillar are NavMesh obstacles while all queue and sipping spots stay reachable', () => {
  const nav = new ShopNavMesh();

  // Interior kitchen partition wall & counter-corner column must block NPCs
  assert.equal(nav.isPointWalkable(-0.63, -4.4), false);
  assert.equal(nav.isPointWalkable(-0.63, 0.23), false);

  for (const spot of COUNTER_QUEUE_SPOTS) {
    assert.equal(nav.isPointWalkable(spot.pos.x, spot.pos.z), true, `Queue spot ${spot.pos.x},${spot.pos.z} blocked`);
    assert.ok(nav.findPath(SHOP_SPAWN_POINTS[0], spot.pos).length >= 1, `No path to queue spot ${spot.pos.x},${spot.pos.z}`);
  }
  for (const spot of SIPPING_SPOTS) {
    assert.equal(nav.isPointWalkable(spot.pos.x, spot.pos.z), true, `Sipping spot ${spot.label} blocked`);
    assert.ok(nav.findPath(COUNTER_QUEUE_SPOTS[0].pos, spot.pos).length >= 1, `No path to ${spot.label}`);
  }
});
