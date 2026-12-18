import assert from 'node:assert/strict';
import test from 'node:test';
import { OtherShopsSystem } from './otherShops';
import { OPEN_WORLD_BOUNDS, getOpenWorldElevationAt } from './playerController';
import { GameManager } from './Services';
import { DrivableVehicleSystem, VEHICLE_SPECS } from './vehicles';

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

test('Open world elevation covers expanded Chai Empire, neighbor bazaars, lake causeway, and GLB terrain', () => {
  assert.equal(getOpenWorldElevationAt(-4.8, 0), 0);
  assert.equal(getOpenWorldElevationAt(-24.35, 15.3), 0.04);
  assert.equal(getOpenWorldElevationAt(22.0, 23.9), 0.02);
  assert.ok(Math.abs(getOpenWorldElevationAt(-14, 35.15) - 0.48) < 0.05);
  assert.equal(getOpenWorldElevationAt(0, 12), 0.02);
  assert.equal(getOpenWorldElevationAt(-34, -18, () => 4.2), 4.2);
});

test('Multi-type vehicles include drivable mini_truck and city_bus in open-world fleet', () => {
  assert.ok(VEHICLE_SPECS.mini_truck, 'VEHICLE_SPECS should include mini_truck');
  assert.ok(VEHICLE_SPECS.city_bus, 'VEHICLE_SPECS should include city_bus');

  const sys = new DrivableVehicleSystem();
  const kinds = new Set(sys.getAllVehicles().map((v) => v.kind));
  assert.equal(kinds.has('mini_truck'), true, 'Should spawn at least one drivable mini_truck');
  assert.equal(kinds.has('city_bus'), true, 'Should spawn at least one drivable city_bus');

  const hornRes = sys.triggerHorn(0, 0);
  assert.equal(hornRes.active, false, 'Horn only triggers while player drives a vehicle');

  const bus = sys.getAllVehicles().find((v) => v.kind === 'city_bus')!;
  sys.enterVehicle(bus.id);
  const activeHorn = sys.triggerHorn();
  assert.equal(activeHorn.active, true);
  assert.ok(activeHorn.radius >= 14);
});

test('Traffic AI brakes on red intersection signals, yields for pedestrians, and navigates city turns', () => {
  const sys = new DrivableVehicleSystem();
  const probe = sys.spawnTrafficAtRoutePoint('grand_loop_probe', 0, 10.65, 0, 'city_bus', 6.0);

  // Advance with ew='red' (tSec = 14 -> ew is red) right before intersection x=14
  for (let i = 0; i < 30; i++) {
    sys.update(
      0.1,
      null,
      {
        bounds: OPEN_WORLD_BOUNDS,
        colliders: [],
        simTimeSec: 14,
      },
    );
  }
  assert.ok(probe.x < 13.5, `Vehicle should stop before red signal at x=14 (was x=${probe.x.toFixed(2)})`);
  assert.ok(probe.speed < 0.8, `Vehicle should brake on red light (speed=${probe.speed.toFixed(2)})`);

  // Turn signal green (ew='green' at tSec=2), place pedestrian directly ahead on road
  const stopX = probe.x;
  sys.update(
    0.15,
    null,
    {
      bounds: OPEN_WORLD_BOUNDS,
      colliders: [],
      simTimeSec: 2,
      pedestrians: [{ x: stopX + 4.5, z: probe.z }],
    },
  );
  assert.ok(probe.speed < 1.2, 'Vehicle should brake for pedestrian ahead in lane');

  // Step clear traffic along full city loop and verify turning onto N-S avenues (Z coordinate changes across loop)
  const zSamples = new Set<number>();
  for (let i = 0; i < 450; i++) {
    sys.update(
      0.08,
      null,
      {
        bounds: OPEN_WORLD_BOUNDS,
        colliders: [],
        simTimeSec: 2,
      },
    );
    zSamples.add(Math.round(probe.z));
  }
  assert.ok(zSamples.size >= 3, `Connected route traffic should turn across E-W and N-S avenues (samples=${Array.from(zSamples).join(',')})`);
});
