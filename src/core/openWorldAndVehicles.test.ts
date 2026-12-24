import assert from 'node:assert/strict';
import test from 'node:test';
import { OtherShopsSystem } from './otherShops';
import { OPEN_WORLD_BOUNDS, getOpenWorldElevationAt } from './playerController';
import { GameManager } from './Services';
import {
  DrivableVehicleSystem,
  resolveCircleVsVehicleObb,
  VEHICLE_SPECS,
} from './vehicles';
import {
  getEligibleTradeInVehicles,
  purchaseShowroomCar,
  SHOWROOM_CAR_CATALOG,
} from './showroomSystem';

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
    'ice_cream_cart',
    'auto_rickshaw',
    'cargo_auto',
    'omni_van',
    'tata_ace',
    'bolero_pikup',
    'ashok_leyland_lorry',
    'town_bus',
    'swift',
    'wagonr',
    'dzire',
    'tata_nexon',
    'mahindra_bolero',
    'mahindra_thar',
    'scorpio_classic',
    'innova_crysta',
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

test('Vehicle steering returns cleanly to zero center when steer input releases', () => {
  const sys = new DrivableVehicleSystem();
  const car = sys.getAllVehicles().find((v) => v.kind === 'omni_van')!;
  sys.enterVehicle(car.id);

  for (let i = 0; i < 12; i++) {
    sys.update(0.05, { throttle: 1, steer: 1, brake: false, boost: false, dt: 0.05 }, { bounds: OPEN_WORLD_BOUNDS, colliders: [] });
  }
  assert.ok(car.steerInput > 0.7, 'Steering should build smoothly during turn input');

  for (let i = 0; i < 18; i++) {
    sys.update(0.05, { throttle: 1, steer: 0, brake: false, boost: false, dt: 0.05 }, { bounds: OPEN_WORLD_BOUNDS, colliders: [] });
  }
  assert.equal(car.steerInput, 0, 'Steering should auto-center back to zero after releasing turn input');
});

test('GTA 5 vehicle physics supports acceleration squat, handbrake drift powerslide, and tire grip recovery', () => {
  const sys = new DrivableVehicleSystem();
  const jeep = sys.getAllVehicles().find((v) => v.kind === 'police_jeep')!;
  assert.ok(jeep);
  sys.enterVehicle(jeep.id);

  // Accelerate cleanly up to speed -> positive speed + rear suspension squat (pitchAngle < 0)
  for (let i = 0; i < 20; i++) {
    sys.update(0.05, { throttle: 1, steer: 0, brake: false, boost: false, dt: 0.05 }, { bounds: OPEN_WORLD_BOUNDS, colliders: [] });
  }
  assert.ok(jeep.speed > 10, `Jeep should accelerate briskly (got ${jeep.speed.toFixed(2)})`);
  assert.ok((jeep.pitchAngle ?? 0) < 0, 'Hard acceleration should squat rear suspension');

  // Slam handbrake + full steer -> engages drift powerslide with measurable lateral tire slip
  for (let i = 0; i < 8; i++) {
    sys.update(0.05, { throttle: 0.4, steer: 1, brake: true, boost: false, dt: 0.05 }, { bounds: OPEN_WORLD_BOUNDS, colliders: [] });
  }
  assert.equal(jeep.isDrifting, true, 'Handbrake + steer at speed must trigger drift powerslide');
  assert.ok(Math.abs(jeep.lateralSpeed ?? 0) > 0.25, 'Drift must build real lateral slip velocity');
  assert.ok((jeep.pitchAngle ?? 0) > 0, 'Braking during drift should pitch nose down');

  // Release handbrake + counter-straighten -> traction recovers smoothly back forward
  for (let i = 0; i < 20; i++) {
    sys.update(0.05, { throttle: 1, steer: 0, brake: false, boost: false, dt: 0.05 }, { bounds: OPEN_WORLD_BOUNDS, colliders: [] });
  }
  assert.equal(jeep.isDrifting, false);
  assert.ok(Math.abs(jeep.lateralSpeed ?? 0) < 0.15, 'Tires should grip cleanly after releasing handbrake');
});

test('Player hunger and drinking water drain during shift and replenish by eating & drinking at Coimbatore Tiffin & Snacks', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const shops = new OtherShopsSystem(gm);

  const initialNeeds = gm.getPlayerNeeds();
  assert.equal(initialNeeds.hunger, 88);
  assert.equal(initialNeeds.hydration, 86);

  // Advance game day (1x scale) so hunger & water naturally decline
  gm.time.setTimeScale(15);
  for (let i = 0; i < 40; i++) {
    gm.update(0.25);
  }
  const midDayNeeds = gm.getPlayerNeeds();
  assert.ok(midDayNeeds.hunger < initialNeeds.hunger, 'Hunger should decrease over active shift');
  assert.ok(midDayNeeds.hydration < initialNeeds.hydration, 'Water hydration should decrease over active shift');

  const cashBefore = gm.economy.getBalance();
  const eatRes = shops.eatOrDrinkAtShop('shop_tiffin', 'tiffin_masala_dosa');
  assert.equal(eatRes.ok, true);
  assert.ok(gm.getPlayerNeeds().hunger > midDayNeeds.hunger, 'Eating masala dosa at Tiffin Shop restores hunger');

  const drinkRes = shops.eatOrDrinkAtShop('shop_tiffin', 'tiffin_siruvani_water');
  assert.equal(drinkRes.ok, true);
  assert.ok(gm.getPlayerNeeds().hydration > midDayNeeds.hydration, 'Drinking water at Tiffin Shop restores hydration');
  assert.equal(gm.economy.getBalance(), cashBefore - 60);
});

test('Other shops follow real-time Coimbatore opening/closing schedules and shop owners walk in front shop aisles', () => {
  const gm = new GameManager();
  gm.startNewGame(); // Day 1 06:00 AM
  const shops = new OtherShopsSystem(gm);

  // At 6:00 AM: Wholesale Depot (opens 8:00 AM) is closed & shutter is down, while Bazaar Corner Samovar is open
  assert.equal(shops.isShopOpen('shop_depot'), false);
  assert.equal(shops.getShopState('shop_depot')!.openProgress, 0);
  const closedBuy = shops.buyFromOtherShop('shop_depot', 'assam_tea');
  assert.equal(closedBuy.ok, false);

  assert.equal(shops.isShopOpen('shop_rival'), true);
  const rivalInit = shops.getShopState('shop_rival')!;
  const rivalDef = shops.getShopDefinition('shop_rival')!;
  // Rival shop faces -Z (centerZ=19.4), so front interior floor is < centerZ (17.5..19.0), NOT stuck behind cabinet (>20)
  assert.ok(rivalInit.ownerCurrentZ < rivalDef.centerZ, 'Rival owner should stand in front interior area facing street');
  const startX = rivalInit.ownerCurrentX;
  const startZ = rivalInit.ownerCurrentZ;

  // Update simulation so shop owners walk between interior aisles
  for (let i = 0; i < 45; i++) {
    shops.update(0.15);
  }
  const movedDist = Math.hypot(rivalInit.ownerCurrentX - startX, rivalInit.ownerCurrentZ - startZ);
  assert.ok(movedDist > 0.35, `Shop owner should walk inside their shop floor (moved ${movedDist.toFixed(2)}m)`);

  // Advance clock to 8:30 AM (510 mins) -> Wholesale Depot opens & shutter rolls up!
  gm.time.setClock(1, 510);
  for (let i = 0; i < 15; i++) shops.update(0.1);
  assert.equal(shops.isShopOpen('shop_depot'), true);
  assert.equal(shops.getShopState('shop_depot')!.openProgress, 1);
  assert.equal(shops.buyFromOtherShop('shop_depot', 'assam_tea').ok, true);

  // Late night 11:00 PM -> Coimbatore shops roll their shutters closed
  gm.time.setClock(1, 23 * 60);
  for (let i = 0; i < 15; i++) shops.update(0.1);
  assert.equal(shops.isShopOpen('shop_rival'), false);
  assert.equal(shops.isShopOpen('shop_tiffin'), false);
  assert.equal(shops.getShopState('shop_rival')!.openProgress, 0);
});

test('Maruti Suzuki Showroom replaces dummies with drivable cars and supports 50% old-car exchange', () => {
  const gm = new GameManager();
  gm.startNewGame();
  gm.economy.credit(10000, 'Seed Showroom Test Cash', 1, '08:00 AM', 'Other');
  const sys = new DrivableVehicleSystem();

  assert.equal(SHOWROOM_CAR_CATALOG.length, 8);
  const displayCars = sys.getAllVehicles().filter((v) => v.isShowroomDisplay);
  assert.equal(displayCars.length, 8, 'All 8 new cars should replace showroom dummy vehicles');

  // Buy Swift at full price (₹2,800)
  const cashBeforeFull = gm.economy.getBalance();
  const fullBuy = purchaseShowroomCar({
    kind: 'swift',
    gameManager: gm,
    vehicleSystem: sys,
  });
  assert.equal(fullBuy.ok, true);
  assert.equal(fullBuy.paidRs, 2800);
  assert.equal(gm.economy.getBalance(), cashBeforeFull - 2800);
  assert.ok(fullBuy.newVehicleId && sys.getVehicle(fullBuy.newVehicleId)?.isOwnedPlayerCar);

  // Trade in an eligible old car (or the Swift just purchased) to get Scorpio Classic at 50% off (₹2,600 instead of ₹5,200)
  const tradeCandidates = getEligibleTradeInVehicles(sys);
  assert.ok(tradeCandidates.length > 0);
  const tradeTarget = fullBuy.newVehicleId!;
  const cashBeforeExchange = gm.economy.getBalance();
  const exRes = purchaseShowroomCar({
    kind: 'scorpio_classic',
    tradeInVehicleId: tradeTarget,
    gameManager: gm,
    vehicleSystem: sys,
  });
  assert.equal(exRes.ok, true);
  assert.equal(exRes.paidRs, 2600);
  assert.equal(gm.economy.getBalance(), cashBeforeExchange - 2600);
  assert.equal(sys.getVehicle(tradeTarget), null, 'Old traded-in car must be removed from world');
  assert.ok(exRes.newVehicleId && sys.getVehicle(exRes.newVehicleId)?.kind === 'scorpio_classic');
});
