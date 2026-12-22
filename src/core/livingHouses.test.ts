import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HOUSE_FLOOR1_Y,
  HOUSE_FLOOR2_Y,
  LIVING_HOUSES,
  buildLivingHouseColliders,
  getAssignedHouseForNpc,
  getPlayerHomeSpec,
  sampleLivingHouseElevation,
} from './livingHouses';
import { stepFirstPersonMovement } from './playerController';
import { GameManager } from './Services';
import { ChaiCookingSystem } from './cooking';
import { CustomerAISystem } from './customers';
import { EmployeeAISystem } from './employees';

describe('Living Houses Architecture, 2nd-Floor Stairs, NPC Assignments & Sleep-to-Complete-Day', () => {
  it('defines all 17 living houses with interiors, player home #10, and non-overlapping footprints', () => {
    assert.equal(LIVING_HOUSES.length, 17);
    const home = getPlayerHomeSpec();
    assert.equal(home.id, 'home_player');
    assert.equal(home.houseNumber, '#10');
    assert.equal(home.floors, 2);

    // Ensure no two living houses overlap physically
    for (let i = 0; i < LIVING_HOUSES.length; i++) {
      const a = LIVING_HOUSES[i];
      for (let j = i + 1; j < LIVING_HOUSES.length; j++) {
        const b = LIVING_HOUSES[j];
        const dx = Math.abs(a.x - b.x);
        const dz = Math.abs(a.z - b.z);
        const separated = dx >= (a.width + b.width) * 0.5 || dz >= (a.depth + b.depth) * 0.5;
        assert.equal(separated, true, `${a.id} overlaps ${b.id}`);
      }
    }
  });

  it('rebuilds 2nd-floor steps continuously from ground porch up to 2nd floor & balcony across every house', () => {
    for (const h of LIVING_HOUSES) {
      // Front ground steps (outside porch) climb toward floor 1
      const stepElev = sampleLivingHouseElevation(h.x, h.z + 5.2, 0);
      assert.ok(stepElev !== null && stepElev > -0.04 && stepElev <= HOUSE_FLOOR1_Y);

      // Inside 1st floor living room sits at HOUSE_FLOOR1_Y
      const floor1Elev = sampleLivingHouseElevation(h.x - 1.5, h.z + 1.5, HOUSE_FLOOR1_Y);
      assert.equal(floor1Elev, HOUSE_FLOOR1_Y);

      // East gallery stairs climb smoothly from z=+2.6 to z=-2.4 up to HOUSE_FLOOR2_Y (3.38m)
      const bottomStair = sampleLivingHouseElevation(h.x + 3.1, h.z + 2.5, HOUSE_FLOOR1_Y);
      const midStair = sampleLivingHouseElevation(h.x + 3.1, h.z + 0.1, 1.7);
      const topStair = sampleLivingHouseElevation(h.x + 3.1, h.z - 2.35, 3.2);
      assert.ok(bottomStair !== null && midStair !== null && topStair !== null);
      assert.ok(bottomStair < midStair && midStair < topStair);
      assert.ok(topStair >= HOUSE_FLOOR2_Y - 0.15);

      // 2nd floor bedroom & street balcony stay cleanly at HOUSE_FLOOR2_Y when player is upstairs
      const floor2Room = sampleLivingHouseElevation(h.x - 2.0, h.z - 2.0, HOUSE_FLOOR2_Y);
      const balcony = sampleLivingHouseElevation(h.x - 1.0, h.z + 4.3, HOUSE_FLOOR2_Y);
      assert.equal(floor2Room, HOUSE_FLOOR2_Y);
      assert.equal(balcony, HOUSE_FLOOR2_Y);
    }
  });

  it('filters elevation-aware colliders so 2nd-floor movement ignores ground furniture & keeps 2nd-floor guardrails', () => {
    const home = getPlayerHomeSpec();
    const colliders = buildLivingHouseColliders(home);

    // Standing at 2nd floor over the 1st-floor coffee table (home.x - 1.4, home.z + 1.6) should move freely!
    const upstairsWalk = stepFirstPersonMovement({
      x: home.x - 1.4,
      z: home.z + 1.6,
      playerY: HOUSE_FLOOR2_Y,
      yaw: 0,
      forward: 1,
      strafe: 0,
      sprint: false,
      dt: 0.25,
      radius: 0.34,
      bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
      colliders,
      shutterClosed: false,
    });
    assert.ok(Math.abs(upstairsWalk.z - (home.z + 1.6)) > 0.4, 'upstairs should not collide with ground coffee table');

    // Standing on 2nd-floor landing walking into the balcony front railing (z = +4.65) in engine substeps should be blocked!
    let bx = home.x - 1.0;
    let bz = home.z + 4.18;
    for (let s = 0; s < 12; s++) {
      const res = stepFirstPersonMovement({
        x: bx,
        z: bz,
        playerY: HOUSE_FLOOR2_Y,
        yaw: Math.PI, // facing +Z
        forward: 1,
        strafe: 0,
        sprint: false,
        dt: 0.03,
        radius: 0.34,
        bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
        colliders,
        shutterClosed: false,
      });
      bx = res.x;
      bz = res.z;
    }
    assert.ok(bz < home.z + 4.45, 'balcony front railing should prevent walking off ledge');

    // Walking off the top of the 2nd-floor stair landing into the 2nd-floor bedroom/hallway must be unblocked
    let sx = home.x + 3.0;
    let sz = home.z - 2.9;
    for (let s = 0; s < 25; s++) {
      const res = stepFirstPersonMovement({
        x: sx,
        z: sz,
        playerY: HOUSE_FLOOR2_Y,
        yaw: Math.PI / 2, // facing -X toward the 2nd-floor corridor/bedroom
        forward: 1,
        strafe: 0,
        sprint: false,
        dt: 0.04,
        radius: 0.34,
        bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
        colliders,
        shutterClosed: false,
      });
      sx = res.x;
      sz = res.z;
    }
    assert.ok(sx < home.x + 0.8, `expected clear 2nd-floor exit off stair landing, ended at x=${sx}`);
  });

  it('assigns every customer and employee NPC to a non-player living house', () => {
    const npcs = [
      'Karthik (Coimbatore)',
      'Meenakshi Amma',
      'Kalaivani (Tea Master)',
      'Prakash (Peelamedu)',
      'Random Guest Name',
    ];
    for (const name of npcs) {
      const assigned = getAssignedHouseForNpc(name);
      assert.ok(assigned, `expected house for ${name}`);
      assert.notEqual(assigned.id, 'home_player');
    }
  });

  it('routes shop closing through sleep-in-bed day completion when enabled, and sends staff/customers home', () => {
    const gm = new GameManager();
    gm.enableSleepToCompleteDay(true);
    gm.startNewGame();

    const cooking = new ChaiCookingSystem(gm);
    const customers = new CustomerAISystem(gm, cooking);
    const employees = new EmployeeAISystem(gm, cooking, customers);
    const cand = employees.getCandidates()[0];
    assert.ok(cand);
    const hireRes = employees.hireCandidate(cand.candidateId);
    assert.equal(hireRes.ok, true);

    // Early morning bed sleep should be rejected
    const tooEarly = gm.sleepInHomeBed();
    assert.equal(tooEarly.ok, false);
    assert.equal(gm.getState(), 'Playing');

    // Closing time (10:00 PM / 1320 mins) triggers shopClosedForNight rather than immediate GameOver
    gm.time.setTimeScale(15);
    gm.time.skipMinutes(960);
    gm.update(0.25);
    assert.equal(gm.isShopClosedForNight(), true);
    assert.equal(gm.getState(), 'Playing');

    // Employees transition to OffShift and receive assigned living house coordinates
    employees.update(0.2);
    const staffSnap = employees.getEmployees()[0];
    assert.equal(staffSnap.state, 'OffShift');
    assert.ok(staffSnap.homeHouseId && staffSnap.homeHouseName);

    // Customers receive homeHouseId/homeHouseName while active and stop spawning after shop closes
    const earlyCustomer = customers.spawnCustomer();
    assert.ok(earlyCustomer && earlyCustomer.homeHouseId && earlyCustomer.homeHouseName);
    const custUpdate = customers.update(0.25);
    assert.equal(custUpdate.newArrivals.length, 0);

    // Sleeping in home bed settles the day and transitions cleanly to Day summary + Day 2
    const sleepDone = gm.sleepInHomeBed();
    assert.equal(sleepDone.ok, true);
    assert.ok(sleepDone.summary);
    assert.equal(gm.getState(), 'GameOver');
    gm.startNextDay();
    assert.equal(gm.time.getSnapshot().day, 2);
    assert.equal(gm.getState(), 'Playing');
    assert.equal(gm.isShopClosedForNight(), false);
  });
});
