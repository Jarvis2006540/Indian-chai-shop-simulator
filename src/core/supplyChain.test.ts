import assert from 'node:assert/strict';
import test from 'node:test';
import { GameManager, type StorageAdapter } from './Services';
import { SupplyChainSystem } from './supplyChain';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('Phase 5: All 15 ingredients define original fictional brands, packaging & storage zones', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const defs = gm.inventory.getIngredientDefinitions();
  assert.equal(defs.length, 15);

  const zones = new Set<string>();
  for (const d of defs) {
    assert.ok(d.brandName && d.brandName.length >= 4, `Missing brandName on ${d.id}`);
    assert.ok(d.packagingLabel && d.packagingLabel.length >= 4, `Missing packagingLabel on ${d.id}`);
    assert.ok(d.storageZone, `Missing storageZone on ${d.id}`);
    zones.add(d.storageZone!);
    // Verify no unlicensed real brand name appears in brand/packaging labels
    assert.ok(!/horlicks|amul|tata|nestle/i.test(d.brandName!), `Real brand leaked in ${d.id}`);
    assert.ok(!/horlicks|amul|tata|nestle/i.test(d.packagingLabel!), `Real brand leaked in ${d.id}`);
  }
  assert.ok(zones.has('DryShelf'));
  assert.ok(zones.has('Refrigerator'));
  assert.ok(zones.has('PackagingRack'));
});

test('Phase 5: Instant Retail Grocery purchase deducts cash and immediately increases inventory', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  gm.startNewGame();
  const supply = new SupplyChainSystem(gm);

  // Consume some milk first so fridge has room
  assert.equal(gm.inventory.consumeStock('fresh_milk', 6), true);
  const cashBefore = gm.economy.getBalance();
  const stockBefore = gm.inventory.getStock('fresh_milk');

  const res = supply.placePurchaseOrder('sup_rspuram_mart', [{ ingredientId: 'fresh_milk', packs: 1 }]);
  assert.equal(res.ok, true);
  assert.ok(res.order);
  assert.equal(res.order!.status, 'Delivered');
  assert.equal(gm.economy.getBalance(), cashBefore - res.order!.totalPaid);
  assert.equal(gm.inventory.getStock('fresh_milk'), stockBefore + 2);
  assert.equal(supply.getPurchaseHistory().length, 1);
  supply.dispose();
});

test('Phase 5: Wholesale Purchase Order applies bulk discounts, delivers via vehicle, and grows relationship', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  gm.startNewGame();
  const supply = new SupplyChainSystem(gm);

  // Drain tea & sugar so multi-pack wholesale order fits easily
  gm.inventory.consumeStock('assam_tea', 15);
  gm.inventory.consumeStock('cane_sugar', 20);
  gm.inventory.consumeStock('filter_coffee', 8);

  const cashBefore = gm.economy.getBalance();
  const teaBefore = gm.inventory.getStock('assam_tea');

  const res = supply.placePurchaseOrder('sup_nilgiri_estates', [
    { ingredientId: 'assam_tea', packs: 2 },
    { ingredientId: 'cane_sugar', packs: 2 },
    { ingredientId: 'filter_coffee', packs: 1 },
  ]);
  assert.equal(res.ok, true);
  assert.ok(res.order);
  assert.equal(res.order!.status, 'InTransit');
  assert.ok(res.order!.discountSaved > 0, 'Wholesale + bulk 5-pack order must save money');
  assert.equal(gm.economy.getBalance(), cashBefore - res.order!.totalPaid);
  // Stock is NOT added until the delivery vehicle arrives
  assert.equal(gm.inventory.getStock('assam_tea'), teaBefore);

  // Simulate delivery countdown (12s total) in 0.25s steps
  let deliveredCount = 0;
  let sawVehicleArriving = false;
  for (let i = 0; i < 65; i++) {
    const tick = supply.update(0.25);
    if (supply.getDeliveryVehicleState().phase === 'Arriving') {
      sawVehicleArriving = true;
    }
    deliveredCount += tick.deliveredOrders.length;
  }

  assert.equal(deliveredCount, 1);
  assert.equal(sawVehicleArriving, true);
  assert.equal(res.order!.status, 'Delivered');
  assert.ok(gm.inventory.getStock('assam_tea') > teaBefore, 'Delivered wholesale stock must increase inventory');

  const rel = supply.getSupplierRelationship('sup_nilgiri_estates');
  assert.equal(rel.ordersPlaced, 1);
  assert.ok(rel.affinity > 0);
  supply.dispose();
});

test('Phase 5: FIFO consumption, shortage alerts, and overnight perishable expiry update inventory & report', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  gm.startNewGame();
  const supply = new SupplyChainSystem(gm);

  // Drain milk from 8L down to 3L (10% of 30L capacity -> critical threshold <=15%)
  assert.equal(gm.inventory.consumeStock('fresh_milk', 5), true);
  const alerts = supply.getShortageAlerts();
  assert.ok(
    alerts.some((a) => a.ingredientId === 'fresh_milk' && a.severity === 'critical'),
    'Low milk stock should trigger a critical shortage alert',
  );

  const reportBeforeExpiry = supply.getInventoryReport();
  assert.equal(reportBeforeExpiry.consumedUnitsToday, 5);
  assert.equal(reportBeforeExpiry.zones.length, 3);

  // Milk starts on Day 1 with 2-day shelf life (expires on Day 3)
  const stockDay1 = gm.inventory.getStock('fresh_milk');
  assert.ok(stockDay1 > 0);

  // Advance to Day 3 via GameManager day transitions
  gm.endDay();
  gm.startNextDay(); // Day 2 (still fresh, expires tomorrow -> expiring alert!)
  assert.equal(gm.inventory.getStock('fresh_milk'), stockDay1);
  const day2Alerts = supply.getShortageAlerts();
  assert.ok(
    day2Alerts.some((a) => a.ingredientId === 'fresh_milk' && a.severity === 'expiring'),
    'Milk expiring tomorrow must emit an expiring alert on Day 2',
  );

  gm.endDay();
  gm.startNextDay(); // Day 3 -> Day 1 milk batch spoils overnight!
  assert.equal(gm.inventory.getStock('fresh_milk'), 0);

  const reportAfterExpiry = supply.getInventoryReport();
  assert.ok(reportAfterExpiry.spoiledUnitsTotal >= stockDay1);
  assert.ok(reportAfterExpiry.spoiledValueLoss > 0);
  supply.dispose();
});

test('Phase 5: Serializable save data persists supplier relationships, batches & history across reloads', () => {
  const storage = createMemoryStorage();
  const gm1 = new GameManager({ storage });
  gm1.startNewGame();
  const supply1 = new SupplyChainSystem(gm1);

  gm1.inventory.consumeStock('clay_kulhad', 30);
  const res = supply1.placePurchaseOrder('sup_rspuram_mart', [{ ingredientId: 'clay_kulhad', packs: 1 }]);
  assert.equal(res.ok, true);

  const saved = gm1.saveProgress({ supplyChainJson: supply1.serializeSaveData() });
  assert.ok(saved?.supplyChainJson);
  supply1.dispose();

  // Reload into a fresh GameManager + SupplyChainSystem
  const gm2 = new GameManager({ storage });
  assert.equal(gm2.loadProgress(), true);
  const supply2 = new SupplyChainSystem(gm2);
  assert.equal(supply2.loadSaveData(gm2.getLastLoadedSaveData()?.supplyChainJson), true);

  assert.equal(supply2.getPurchaseHistory().length, 1);
  assert.equal(supply2.getSupplierRelationship('sup_rspuram_mart').ordersPlaced, 1);
  assert.equal(supply2.getInventoryReport().totalProcurementSpend, res.order!.totalPaid);
  supply2.dispose();
});
