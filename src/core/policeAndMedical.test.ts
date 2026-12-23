import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDIAN_HOSPITALS,
  INDIAN_POLICE_STATION,
  POLICE_STATION_FLOOR_Y,
} from './civicFacilities';
import { CITY_ROADS, CitySpatialIndex, ENTERABLE_CIVIC_VENUES, sampleCityGroundElevation } from './cityMapLayout';
import { LIVING_HOUSES } from './livingHouses';
import { OTHER_SHOP_DEFINITIONS } from './otherShops';
import {
  resolveGlobalNpcSeparation,
  resolvePlayerVsNpcs,
  type SeparableNpcBody,
} from './npcSeparation';
import { PoliceAndMedicalSystem } from './policeAndMedical';
import { GameManager } from './Services';
import { DrivableVehicleSystem } from './vehicles';

test('Indian Police Station and Indian Hospitals have walkable interiors, lockup cell, and inpatient beds', () => {
  const index = new CitySpatialIndex();

  // Police Station front doorway, lobby, and inside Cell A should be walkable and elevated to 0.36m
  assert.equal(
    sampleCityGroundElevation(INDIAN_POLICE_STATION.centerX, INDIAN_POLICE_STATION.centerZ, POLICE_STATION_FLOOR_Y),
    POLICE_STATION_FLOOR_Y,
  );
  assert.equal(
    index.isBlockedCircle(INDIAN_POLICE_STATION.releasePos.x, INDIAN_POLICE_STATION.releasePos.z, 0.32, POLICE_STATION_FLOOR_Y),
    false,
  );
  assert.equal(
    index.isBlockedCircle(INDIAN_POLICE_STATION.jailCellPos.x, INDIAN_POLICE_STATION.jailCellPos.z, 0.32, POLICE_STATION_FLOOR_Y),
    false,
  );
  // Police Station 2nd floor stairs climb F1 (0.36m) -> landing (2.16m) -> F2 (3.96m)
  const ps = INDIAN_POLICE_STATION;
  const cosP = Math.cos(ps.facingYaw);
  const sinP = Math.sin(ps.facingYaw);
  const toW = (lx: number, lz: number) => ({ x: ps.centerX + lx * cosP + lz * sinP, z: ps.centerZ - lx * sinP + lz * cosP });
  const stairLand = toW(-1.4, -4.7);
  const stairTop = toW(0.45, -0.49);
  const midPs = sampleCityGroundElevation(stairLand.x, stairLand.z, 0.36);
  assert.ok(Math.abs(midPs - 2.16) < 0.05);
  assert.equal(sampleCityGroundElevation(stairTop.x, stairTop.z, midPs), 3.96);
  // Front compound gate (local x=0, z=13.44) is open and passable
  const gatePos = toW(0, 13.44);
  assert.equal(index.isBlockedCircle(gatePos.x, gatePos.z, 0.32, 0.0), false);
  // Parked police jeep stays cleanly in its south side parking bay (z = -9.6, yaw = -Math.PI/2) clear of the front doorway (-38.2, -20.5)
  assert.equal(INDIAN_POLICE_STATION.jeepSpot.yaw, -Math.PI / 2);
  assert.ok(
    Math.hypot(
      INDIAN_POLICE_STATION.jeepSpot.x - (INDIAN_POLICE_STATION.centerX - INDIAN_POLICE_STATION.depth * 0.5),
      INDIAN_POLICE_STATION.jeepSpot.z - INDIAN_POLICE_STATION.centerZ,
    ) >= 6.0,
    'Police jeep side parking bay must sit cleanly beside police station and clear of front entrance',
  );

  // Verify Police Station is placed on a completely empty lot clear of roads, houses, shops & Grand Ave plaza
  const psHalfX = INDIAN_POLICE_STATION.depth * 0.5;
  const psHalfZ = INDIAN_POLICE_STATION.width * 0.5;
  const psMinX = INDIAN_POLICE_STATION.centerX - psHalfX;
  const psMaxX = INDIAN_POLICE_STATION.centerX + psHalfX;
  const psMinZ = INDIAN_POLICE_STATION.centerZ - psHalfZ;
  const psMaxZ = INDIAN_POLICE_STATION.centerZ + psHalfZ;
  for (const r of CITY_ROADS) {
    const hw = r.width * 0.5;
    if (r.axis === 'x') {
      assert.equal(psMaxZ > r.centerCoord - hw && psMinZ < r.centerCoord + hw && psMaxX > r.start && psMinX < r.end, false);
    } else {
      assert.equal(psMaxX > r.centerCoord - hw && psMinX < r.centerCoord + hw && psMaxZ > r.start && psMinZ < r.end, false);
    }
  }
  for (const h of LIVING_HOUSES) {
    assert.equal(psMaxX > h.x - h.width * 0.5 && psMinX < h.x + h.width * 0.5 && psMaxZ > h.z - h.depth * 0.5 && psMinZ < h.z + h.depth * 0.5, false);
  }
  for (const s of [...OTHER_SHOP_DEFINITIONS, ...ENTERABLE_CIVIC_VENUES]) {
    assert.equal(psMaxX > s.centerX - s.width * 0.5 && psMinX < s.centerX + s.width * 0.5 && psMaxZ > s.centerZ - s.depth * 0.5 && psMinZ < s.centerZ + s.depth * 0.5, false);
  }

  // Both Indian Hospitals have walkable reception lobbies and 4 beds each
  assert.equal(INDIAN_HOSPITALS.length, 2);
  for (const hosp of INDIAN_HOSPITALS) {
    assert.equal(sampleCityGroundElevation(hosp.centerX, hosp.centerZ), 0.08);
    assert.equal(hosp.beds.length, 4);
    assert.equal(index.isBlockedCircle(hosp.receptionPos.x, hosp.receptionPos.z, 0.32), false);
  }
});

test('Global NPC separation prevents any two NPCs or player from overlapping like ghosts', () => {
  const posA = { x: 10, z: 10 };
  const posB = { x: 10.05, z: 10.02 };
  const posC = { x: 10.1, z: 10.0 };

  const bodies: SeparableNpcBody[] = [
    {
      id: 'npc_a',
      x: posA.x,
      z: posA.z,
      radius: 0.36,
      stationary: false,
      applyPos: (x, z) => {
        posA.x = x;
        posA.z = z;
      },
    },
    {
      id: 'npc_b',
      x: posB.x,
      z: posB.z,
      radius: 0.36,
      stationary: false,
      applyPos: (x, z) => {
        posB.x = x;
        posB.z = z;
      },
    },
    {
      id: 'npc_c_waiting',
      x: posC.x,
      z: posC.z,
      radius: 0.36,
      stationary: true,
      applyPos: (x, z) => {
        posC.x = x;
        posC.z = z;
      },
    },
  ];

  resolveGlobalNpcSeparation(bodies, undefined, 4);

  const dAB = Math.hypot(posA.x - posB.x, posA.z - posB.z);
  const dAC = Math.hypot(posA.x - posC.x, posA.z - posC.z);
  const dBC = Math.hypot(posB.x - posC.x, posB.z - posC.z);
  assert.ok(dAB >= 0.70, `Expected NPC A and B separated (>=0.70m), got ${dAB}`);
  assert.ok(dAC >= 0.68, `Expected NPC A and C separated (>=0.68m), got ${dAC}`);
  assert.ok(dBC >= 0.68, `Expected NPC B and C separated (>=0.68m), got ${dBC}`);

  // Player colliding with NPC at ground level gets pushed outside personal space
  const pRes = resolvePlayerVsNpcs(posC.x + 0.1, posC.z, 0.32, 0, bodies);
  assert.equal(pRes.collided, true);
  assert.ok(Math.hypot(pRes.x - posC.x, pRes.z - posC.z) >= 0.62);

  // Player jumping high overhead clears NPC cleanly
  const jumpRes = resolvePlayerVsNpcs(posC.x + 0.1, posC.z, 0.32, 1.4, bodies);
  assert.equal(jumpRes.collided, false);
});

test('Police officers patrol roads, pursue fights/accidents, and offer Pay Fine or Go to Jail', () => {
  const gm = new GameManager({ storage: null });
  gm.startNewGame();
  const pm = new PoliceAndMedicalSystem(gm);
  pm.setSpatialIndex(new CitySpatialIndex());
  const vehicles = new DrivableVehicleSystem();

  // Verify officers patrol in real time
  const officersBefore = pm.getOfficers();
  assert.ok(officersBefore.length >= 5);
  const patrolOfficer = officersBefore.find((o) => o.state === 'patrol');
  assert.ok(patrolOfficer);
  const startX = patrolOfficer.x;
  const startZ = patrolOfficer.z;
  for (let i = 0; i < 6; i++) {
    pm.update(0.1, 0, 6.75, false, vehicles);
  }
  const after = pm.getOfficers().find((o) => o.id === patrolOfficer.id)!;
  assert.ok(Math.hypot(after.x - startX, after.z - startZ) > 0.4, 'Patrol officer should move along road');

  // Punch NPC 8m away from the officer so NPC finishes hit_react, fights back & punches player before officer arrives
  const fightX = after.x + 8.0;
  const fightZ = after.z;
  const punch1 = pm.registerPlayerPunch({
    targetId: 'ambient_1',
    targetName: 'Shopper',
    source: 'ambient',
    targetX: fightX + 0.9,
    targetZ: fightZ,
    playerX: fightX,
    playerZ: fightZ,
    vehicles,
  });
  assert.equal(punch1.startedFight, true);
  assert.equal(punch1.policeAlerted, true);

  // Step until combatant transitions from hit_react -> fighting and punches back, and officer catches player
  let encounterOpened = null;
  let playerDamaged = false;
  for (let i = 0; i < 60; i++) {
    const ev = pm.update(0.1, fightX, fightZ, false, vehicles);
    if (ev.playerDamagedAmount > 0) playerDamaged = true;
    if (ev.encounterOpened) {
      encounterOpened = ev.encounterOpened;
      break;
    }
  }
  assert.ok(encounterOpened, 'Pursuing police officer should open Fine/Jail encounter');
  assert.equal(playerDamaged, true, 'Punched NPC should fight back and damage player');

  // Test Option 1: Pay Fine
  const cashBefore = gm.economy.getBalance();
  const fineRes = pm.payFine();
  assert.equal(fineRes.ok, true);
  assert.equal(gm.economy.getBalance(), cashBefore - encounterOpened.fineAmount);
  assert.equal(pm.getPendingEncounter(), null);

  // Trigger Vehicle Accident -> Test Option 2: Go to Jail
  const accRes = pm.registerAccident(
    { x: after.x + 0.5, z: after.z, impactSpeed: 7.5, hitPedestrianId: 'ambient_2' },
    after.x + 0.5,
    after.z,
    { name: 'Commuter', source: 'ambient' },
    vehicles,
  );
  assert.equal(accRes.policeAlerted, true);
  assert.equal(accRes.ambulanceDispatched, true);

  let accEnc = null;
  for (let i = 0; i < 80; i++) {
    const ev = pm.update(0.1, after.x + 0.5, after.z, false, vehicles);
    if (ev.encounterOpened) {
      accEnc = ev.encounterOpened;
      break;
    }
  }
  assert.ok(accEnc);
  const jailRes = pm.goToJail();
  assert.equal(jailRes.ok, true);
  assert.equal(pm.getJailStatus().isJailed, true);
  assert.ok(
    Math.hypot(
      jailRes.jailPos.x - INDIAN_POLICE_STATION.jailCellPos.x,
      jailRes.jailPos.z - INDIAN_POLICE_STATION.jailCellPos.z,
    ) < 0.1,
  );

  // Serve sentence -> released into lobby
  const rel = pm.serveJailSentenceFast();
  assert.equal(rel.released, true);
  assert.equal(pm.getJailStatus().isJailed, false);

  // Full Arrest -> Police Jeep Pickup -> Ride Inside Jeep -> Put Inside B-2 Jail Lock-Up Flow
  const acc2 = pm.registerAccident(
    { x: -12.0, z: 8.5, impactSpeed: 8.2, hitPedestrianId: 'ambient_3' },
    -12.0,
    8.5,
    { name: 'Shopper', source: 'ambient' },
    vehicles,
  );
  assert.equal(acc2.policeAlerted, true);
  const arrestStart = pm.beginPoliceJeepArrest();
  assert.equal(arrestStart.ok, true);
  assert.equal(pm.getJailStatus().phase, 'arrest_pickup');
  const dispatchedJeep = vehicles.dispatchPoliceJeepEscort(
    -12.0,
    8.5,
    arrestStart.stationSpot.x,
    arrestStart.stationSpot.z,
  );
  assert.ok(dispatchedJeep);

  let boarded = false;
  let arrivedStation = false;
  for (let i = 0; i < 320; i++) {
    vehicles.update(0.08, null, { colliders: [] });
    const evs = vehicles.consumePoliceEscortEvents();
    for (const ev of evs) {
      if (ev.type === 'boarded') {
        boarded = true;
        pm.advancePoliceCustodyPhase('jeep_transit');
        assert.equal(vehicles.getEscortingPoliceJeep()?.policeEscort?.phase, 'to_station');
      } else if (ev.type === 'arrived_station') {
        arrivedStation = true;
        pm.advancePoliceCustodyPhase('in_cell');
      }
    }
    pm.update(0.08, dispatchedJeep.x, dispatchedJeep.z, false, vehicles);
    if (arrivedStation) break;
  }
  assert.equal(boarded, true, 'Police jeep should pick up arrested player and board inside jeep');
  assert.equal(arrivedStation, true, 'Police jeep should transport player to B-2 station lockup');
  assert.equal(pm.getJailStatus().phase, 'in_cell');
  assert.equal(pm.getJailStatus().isJailed, true);
  const finalRel = pm.serveJailSentenceFast();
  assert.equal(finalRel.released, true);
});

test('108 Indian Ambulance dispatches to injured NPC and admits them into an Indian Hospital bed', () => {
  const gm = new GameManager({ storage: null });
  gm.startNewGame();
  const pm = new PoliceAndMedicalSystem(gm);
  const vehicles = new DrivableVehicleSystem();

  const initialBeds = pm.getAdmittedPatients().length;
  // Knock out an NPC near Grand Ave
  const ko = pm.registerPlayerPunch({
    targetId: 'ambient_99',
    targetName: 'Injured Citizen',
    source: 'ambient',
    targetX: 25,
    targetZ: 10,
    playerX: 24,
    playerZ: 10,
    damage: 100,
    vehicles,
  });
  assert.equal(ko.knockedDown, true);
  assert.equal(vehicles.isAmbulanceBusy('ambient_99'), true);

  // Simulate ambulance driving to patient, loading, driving to hospital, and admitting
  let admittedEvent = null;
  for (let i = 0; i < 450; i++) {
    vehicles.update(0.08, null, { colliders: [] });
    const ev = pm.update(0.08, 0, 6.75, false, vehicles);
    if (ev.patientAdmitted) {
      admittedEvent = ev.patientAdmitted;
      break;
    }
  }
  assert.ok(admittedEvent, '108 Ambulance should admit injured citizen to an Indian Hospital bed');
  assert.equal(admittedEvent.patientName, 'Injured Citizen');
  assert.equal(pm.getAdmittedPatients().length, initialBeds + 1);
});
