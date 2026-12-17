import assert from 'node:assert/strict';
import test from 'node:test';
import { OtherShopsSystem } from './otherShops';
import { OPEN_WORLD_BOUNDS, getOpenWorldElevationAt } from './playerController';
import { GameManager } from './Services';
import { DrivableVehicleSystem } from './vehicles';

test('Player can enter, drive, steer, and exit ALL vehicles in the game (parked and live traffic)', () => {
  const sys = new DrivableVehicleSystem();
  const all = sys.getAllVehicles();
  assert.ok(all.length >= 10, 'Should include parked neighborhood, downtown, and live street traffic vehicles');

  // Test driving every vehicle kind including live street traffic auto-rickshaw
  for (const target of all) {
    const enterRes = sys.enterVehicle(target.id);
    assert.equal(enterRes.ok, true, `Should enter ${target.id}`);
    assert.equal(sys.isDriving(), true);

    const startX = target.x;
    const startZ = target.z;
    for (let i = 0; i < 15; i++) {
      sys.update(
        0.05,
        { throttle: 1, steer: 0.35, brake: false, boost: false, dt: 0.05 },
        { bounds: OPEN_WORLD_BOUNDS, colliders: [] },
      );
    }
    const active = sys.getActiveVehicle()!;
    assert.ok(active.speed > 1.5, `Vehicle ${target.id} should accelerate forward`);
    assert.ok(Math.hypot(active.x - startX, active.z - startZ) > 0.5, `Vehicle ${target.id} should move`);

    const exitRes = sys.exitVehicle({ bounds: OPEN_WORLD_BOUNDS, colliders: [] });
    assert.equal(exitRes.ok, true);
    assert.equal(sys.isDriving(), false);
  }
});

test('Other real shops have real NPC owners running them, roaming shoppers, and direct inventory trading', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const shops = new OtherShopsSystem(gm);

  const kirana = shops.getShopDefinition('shop_kirana');
  assert.ok(kirana && kirana.ownerName.length > 0);
  const cashBefore = gm.economy.getBalance();
  const teaBefore = gm.inventory.getStock('assam_tea');

  const buyRes = shops.buyFromOtherShop('shop_kirana', 'assam_tea');
  assert.equal(buyRes.ok, true);
  assert.ok(gm.economy.getBalance() < cashBefore);
  assert.ok(gm.inventory.getStock('assam_tea') > teaBefore);

  // Advance simulation so roaming neighborhood residents walk and visit shops
  for (let i = 0; i < 60; i++) {
    shops.update(0.2);
  }
  const residents = shops.getResidents();
  assert.equal(residents.length, 8);
});

test('Open world elevation covers expanded Chai Empire, relocated neighbor shops, and arched canal bridge', () => {
  assert.equal(getOpenWorldElevationAt(-4.8, 0), 0);
  assert.equal(getOpenWorldElevationAt(-16.5, 0), 0);
  assert.equal(getOpenWorldElevationAt(16.5, 0), 0);
  assert.ok(Math.abs(getOpenWorldElevationAt(62, 10) - 1.1) < 0.05);
  assert.equal(getOpenWorldElevationAt(106, 19.8), 0.04);
  assert.equal(getOpenWorldElevationAt(106, -24, () => 0.12), 0.12);
});
