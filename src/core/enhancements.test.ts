import assert from 'node:assert/strict';
import test from 'node:test';
import { ATM_KIOSKS, INDIAN_PETROL_BUNK } from './civicFacilities';
import { CITY_BUILDING_BLOCKS, CITY_ROADS, DISTRICT_BUS_STOPS, sampleCityGroundElevation } from './cityMapLayout';
import { CityWorldSystem } from './cityWorld';
import { EmergencyMissionSystem } from './emergencyMissions';
import { PoliceAndMedicalSystem } from './policeAndMedical';
import { GameManager } from './Services';
import { DrivableVehicleSystem } from './vehicles';

test('Combat Block Guard, 3-Hit Heavy Combo, and Rowdy Troublemaker + Dial 100 work as designed', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const pm = new PoliceAndMedicalSystem(gm);

  // Spawn a rowdy near Chai Adda
  const sp = pm.spawnRowdyNearShop();
  assert.equal(sp.ok, true);
  const rowdy = pm.getActiveRowdy();
  assert.ok(rowdy);

  // Hit 1 (25 dmg), Hit 2 (25 dmg), Hit 3 (42 dmg heavy) -> remaining HP = 3, Hit 4 -> knocked out
  const h1 = pm.registerPlayerPunch({
    targetId: rowdy.id,
    targetName: rowdy.name,
    source: 'ambient',
    targetX: rowdy.x,
    targetZ: rowdy.z,
    playerX: rowdy.x - 1,
    playerZ: rowdy.z,
  });
  assert.equal(h1.isHeavy, false);
  assert.equal(h1.policeAlerted, false);

  pm.registerPlayerPunch({
    targetId: rowdy.id,
    targetName: rowdy.name,
    source: 'ambient',
    targetX: rowdy.x,
    targetZ: rowdy.z,
    playerX: rowdy.x - 1,
    playerZ: rowdy.z,
  });

  const h3 = pm.registerPlayerPunch({
    targetId: rowdy.id,
    targetName: rowdy.name,
    source: 'ambient',
    targetX: rowdy.x,
    targetZ: rowdy.z,
    playerX: rowdy.x - 1,
    playerZ: rowdy.z,
  });
  assert.equal(h3.isHeavy, true);
  assert.equal(h3.comboStep, 3);

  const cashBefore = gm.economy.getBalance();
  const h4 = pm.registerPlayerPunch({
    targetId: rowdy.id,
    targetName: rowdy.name,
    source: 'ambient',
    targetX: rowdy.x,
    targetZ: rowdy.z,
    playerX: rowdy.x - 1,
    playerZ: rowdy.z,
  });
  assert.equal(h4.knockedDown, true);
  assert.equal(h4.rewardRs, 150);
  assert.equal(gm.economy.getBalance(), cashBefore + 150);

  // Dial 100 clears a new active rowdy and awards +3 reputation
  pm.spawnRowdyNearShop();
  const repBefore = gm.progression.getSnapshot().reputation;
  const dialRes = pm.callDial100(2.0, 0);
  assert.equal(dialRes.ok, true);
  assert.equal(pm.getActiveRowdy(), null);
  assert.equal(gm.progression.getSnapshot().reputation, repBefore + 3);
});

test('Blocking reduces incoming NPC punch damage by ~80% and radar blips track police & ambulances', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const pm = new PoliceAndMedicalSystem(gm);
  const vs = new DrivableVehicleSystem();

  pm.setPlayerBlocking(true);
  assert.equal(pm.isPlayerBlocking(), true);

  pm.registerPlayerPunch({
    targetId: 'amb_test_1',
    targetName: 'Commuter',
    source: 'ambient',
    targetX: 4,
    targetZ: 8,
    playerX: 4,
    playerZ: 7.4,
  });

  // Step slightly past hit_react (0.36s) so NPC swings while player blocks
  for (let i = 0; i < 16; i++) {
    pm.update(0.1, 4, 7.4, false, vs);
  }
  // Blocked hits only deal 2 dmg per swing instead of 9
  assert.ok(pm.getPlayerHp() >= 96);

  const blips = pm.getRadarBlips(vs);
  assert.ok(blips.some((b) => b.kind === 'police'));
  assert.ok(blips.some((b) => b.kind === 'ambulance'));
});

test('108 Ambulance Duty & Police Patrol Duty missions complete and credit rewards', () => {
  const gm = new GameManager();
  gm.startNewGame();
  const pm = new PoliceAndMedicalSystem(gm);
  const duty = new EmergencyMissionSystem(gm);

  // Cannot start on foot
  const denied = duty.toggleDuty(null, 0, 0);
  assert.equal(denied.ok, false);

  // Start 108 Ambulance duty
  const ambStart = duty.toggleDuty('ambulance', 0, 0);
  assert.equal(ambStart.ok, true);
  const call1 = duty.getActiveCallout()!;
  assert.equal(call1.kind, 'ambulance');
  assert.equal(call1.phase, 'to_patient');

  // Drive to patient
  const loadEv = duty.update(0.05, call1.targetX, call1.targetZ, 1.0, 'ambulance', pm);
  assert.ok(loadEv.phaseAnnouncement?.includes('Loading'));
  assert.equal(duty.getActiveCallout()?.phase, 'loading');

  // Finish loading stretcher (2.1s)
  for (let i = 0; i < 25; i++) {
    duty.update(0.1, call1.targetX, call1.targetZ, 0, 'ambulance', pm);
  }
  const hospCall = duty.getActiveCallout()!;
  assert.equal(hospCall.phase, 'to_hospital');

  // Arrive at Hospital ER bay -> admits patient and pays out
  const cashBefore = gm.economy.getBalance();
  const admEv = duty.update(0.05, hospCall.targetX, hospCall.targetZ, 1.5, 'ambulance', pm);
  assert.ok(admEv.completedMessage?.includes('admitted'));
  assert.equal(gm.economy.getBalance(), cashBefore + hospCall.rewardRs);
  assert.ok(pm.getAdmittedPatients(hospCall.hospitalId).some((p) => p.patientId === hospCall.id));

  // Switch off duty cleanly
  duty.toggleDuty('ambulance', 0, 0);
  assert.equal(duty.isDutyActive(), false);
});

test('Kovai Fuels Petrol Bunk placement is clear, fuels & repairs vehicles, and Festival calendar scales', () => {
  const bunkMinX = INDIAN_PETROL_BUNK.centerX - INDIAN_PETROL_BUNK.width * 0.5;
  const bunkMaxX = INDIAN_PETROL_BUNK.centerX + INDIAN_PETROL_BUNK.width * 0.5;
  const bunkMinZ = INDIAN_PETROL_BUNK.centerZ - INDIAN_PETROL_BUNK.depth * 0.5;
  const bunkMaxZ = INDIAN_PETROL_BUNK.centerZ + INDIAN_PETROL_BUNK.depth * 0.5;

  assert.equal(sampleCityGroundElevation(INDIAN_PETROL_BUNK.centerX, INDIAN_PETROL_BUNK.centerZ), 0.04);
  for (const r of CITY_ROADS) {
    const hw = r.width * 0.5;
    if (r.axis === 'x') {
      assert.equal(bunkMaxZ > r.centerCoord - hw && bunkMinZ < r.centerCoord + hw && bunkMaxX > r.start && bunkMinX < r.end, false);
    } else {
      assert.equal(bunkMaxX > r.centerCoord - hw && bunkMinX < r.centerCoord + hw && bunkMaxZ > r.start && bunkMinZ < r.end, false);
    }
  }
  for (const b of CITY_BUILDING_BLOCKS) {
    assert.equal(
      bunkMaxX > b.centerX - b.width * 0.5 &&
        bunkMinX < b.centerX + b.width * 0.5 &&
        bunkMaxZ > b.centerZ - b.depth * 0.5 &&
        bunkMinZ < b.centerZ + b.depth * 0.5,
      false,
    );
  }

  assert.equal(ATM_KIOSKS.length, 2);
  assert.equal(DISTRICT_BUS_STOPS.length, 5);

  // Fuel & Repair on a vehicle
  const vs = new DrivableVehicleSystem();
  const amb = vs.getAllVehicles().find((v) => !v.isTraffic && v.kind === 'ambulance')!;
  assert.ok(amb);
  amb.fuel = 40;
  amb.condition = 70;
  const res = vs.refuelAndRepairNearest(amb.x, amb.z, 10);
  assert.equal(res.ok, true);
  assert.equal(res.fuelAdded, 60);
  assert.equal(res.damageFixed, 30);
  assert.equal(amb.fuel, 100);
  assert.equal(amb.condition, 100);

  // Festival Calendar (Day 4 is festival)
  const gm = new GameManager();
  gm.startNewGame();
  const city = new CityWorldSystem(gm);
  assert.equal(city.getFestivalState(1).isFestival, false);
  const f4 = city.getFestivalState(4);
  assert.equal(f4.isFestival, true);
  assert.equal(f4.footfallMultiplier, 1.35);
  assert.equal(f4.tipBonus, 5);
});
