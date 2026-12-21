import assert from 'node:assert/strict';
import test from 'node:test';
import { OtherShopsSystem } from './otherShops';
import { OPEN_WORLD_BOUNDS, getOpenWorldElevationAt } from './playerController';
import { GameManager } from './Services';
import { DrivableVehicleSystem, resolveCircleVsVehicleObb, VEHICLE_SPECS } from './vehicles';

test('Player can enter, drive, steer, and exit ALL vehicles in the game (parked and live traffic)', () => {
  const sys = new DrivableVehicleSystem();
  const all = sys.getAllVehicles();
  assert.ok(all.length >= 10, 'Should include parked neighborhood, downtown, and live street traffic vehicles');

  // Test driving every vehicle kind including live street traffic auto-rickshaw
  for (const targetMeta of all) {
    const freshSys = new DrivableVehicleSystem();
    const target = freshSys.getAllVehicles().find((v) => v.id === targetMeta.id)!;
    const enterRes = freshSys.enterVehicle(target.id);
    assert.equal(enterRes.ok, true, `Should enter ${target.id}`);
    assert.equal(freshSys.isDriving(), true);

    const startX = target.x;
    const startZ = target.z;
    for (let i = 0; i < 15; i++) {
      freshSys.update(
        0.05,
        { throttle: 1, steer: 0.35, brake: false, boost: false, dt: 0.05 },
        { bounds: OPEN_WORLD_BOUNDS, colliders: [] },
      );
    }
    const active = freshSys.getActiveVehicle()!;
    assert.ok(active.speed > 1.5, `Vehicle ${target.id} should accelerate forward`);
    assert.ok(Math.hypot(active.x - startX, active.z - startZ) > 0.5, `Vehicle ${target.id} should move`);

    const exitRes = freshSys.exitVehicle({ bounds: OPEN_WORLD_BOUNDS, colliders: [] });
    assert.equal(exitRes.ok, true);
    assert.equal(freshSys.isDriving(), false);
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

test('Open world elevation covers single-story Chai Adda main shop, neighbor shops, and arched canal bridge', () => {
  assert.equal(getOpenWorldElevationAt(-4.8, 0), 0.34);
  assert.equal(getOpenWorldElevationAt(-16.5, 0), 0);
  assert.equal(getOpenWorldElevationAt(16.5, 0), 0);
  assert.ok(Math.abs(getOpenWorldElevationAt(62, 10) - 1.1) < 0.05);
  assert.equal(getOpenWorldElevationAt(106, 19.8), 0.04);
  assert.equal(getOpenWorldElevationAt(106, -24, () => 0.12), 0.12);
});

test('Multi-type vehicles include all 8 structured TN-38 vehicles and remove old vehicle kinds', () => {
  const expectedKinds = [
    'tvs_xl100',
    'auto_rickshaw',
    'cargo_auto',
    'omni_van',
    'tata_ace',
    'bolero_pikup',
    'ashok_leyland_lorry',
    'town_bus',
  ] as const;

  for (const k of expectedKinds) {
    assert.ok(VEHICLE_SPECS[k], `VEHICLE_SPECS should include ${k}`);
    assert.ok(VEHICLE_SPECS[k].wheels.length >= 2, `${k} should define wheel rig bindings`);
  }

  const legacyKinds = ['auto', 'scooter', 'cycle', 'mini_truck', 'city_bus'];
  for (const legacy of legacyKinds) {
    assert.equal(legacy in VEHICLE_SPECS, false, `Legacy vehicle kind ${legacy} should be removed`);
  }

  const sys = new DrivableVehicleSystem();
  const kinds = new Set(sys.getAllVehicles().map((v) => v.kind));
  for (const k of expectedKinds) {
    assert.equal(kinds.has(k), true, `Should spawn at least one drivable ${k}`);
  }

  const hornRes = sys.triggerHorn(0, 0);
  assert.equal(hornRes.active, false, 'Horn only triggers while player drives a vehicle');

  const bus = sys.getAllVehicles().find((v) => v.kind === 'town_bus')!;
  sys.enterVehicle(bus.id);
  const activeHorn = sys.triggerHorn();
  assert.equal(activeHorn.active, true);
  assert.ok(activeHorn.radius >= 14);

  const doorOpen = sys.toggleDoors();
  assert.equal(doorOpen.ok, true);
  assert.equal(doorOpen.doorsOpen, true);
  const doorClose = sys.toggleDoors();
  assert.equal(doorClose.doorsOpen, false);
});

test('Traffic AI brakes on red intersection signals, yields for pedestrians, and navigates city turns', () => {
  const sys = new DrivableVehicleSystem();
  const probe = sys.spawnTrafficAtRoutePoint('grand_loop_probe', 18, 8.45, 0, 'town_bus', 6.0);

  // Advance with ew='red' (tSec = 14 -> ew is red) right before intersection x=31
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
  assert.ok(probe.x < 30.5, `Vehicle should stop before red signal at x=31 (was x=${probe.x.toFixed(2)})`);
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

test('Vehicles block walking on foot and collide solidly with other vehicles instead of ghosting', () => {
  const sys = new DrivableVehicleSystem();
  const bus = sys.getAllVehicles().find((v) => v.kind === 'town_bus')!;
  assert.ok(bus);

  // Walking straight into the side/front of the parked town bus must push the player out
  const push = resolveCircleVsVehicleObb(bus.x, bus.z, 0.32, bus);
  assert.equal(push.collided, true);
  assert.ok(Math.hypot(push.x - bus.x, push.z - bus.z) >= 1.2);

  // Driving one vehicle straight into another parked vehicle must stop/deflect instead of passing through
  const cargoAuto = sys.getAllVehicles().find((v) => v.id === 'veh_mandi_cargo_auto')!;
  const shopAuto = sys.getAllVehicles().find((v) => v.id === 'veh_shop_auto')!;
  sys.enterVehicle(cargoAuto.id);
  for (let i = 0; i < 40; i++) {
    sys.update(
      0.05,
      { throttle: 1, steer: 0, brake: false, boost: false, dt: 0.05 },
      { bounds: OPEN_WORLD_BOUNDS, colliders: [] },
    );
  }
  const overlap = resolveCircleVsVehicleObb(cargoAuto.x, cargoAuto.z, cargoAuto.radius * 0.5, shopAuto);
  assert.equal(overlap.collided, false, 'Driven vehicle must not pass inside another vehicle');
  assert.ok(cargoAuto.x < shopAuto.x, 'Driven vehicle must stop before passing through vehicle ahead');
});
