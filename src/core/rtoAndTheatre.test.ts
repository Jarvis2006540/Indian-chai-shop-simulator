import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDIAN_HOSPITALS,
  INDIAN_PETROL_BUNK,
  INDIAN_POLICE_STATION,
} from './civicFacilities';
import {
  CAMPUS_AND_OFFICE_LANDMARKS,
  CITY_ROADS,
  CitySpatialIndex,
  DISTRICT_BUS_STOPS,
  sampleCityGroundElevation,
} from './cityMapLayout';
import { getCampusFloorY } from './campusInteriorsSpec';
import { DrivableVehicleSystem } from './vehicles';
import {
  INDIAN_RTO_OFFICE,
  RTO_QUIZ_QUESTIONS,
  RTO_TRACK_CHECKPOINTS,
  RtoLicensingSystem,
} from './rtoLicensing';
import { GameManager } from './Services';
import {
  KAVERI_AISLE_LX,
  KAVERI_THEATRE_SPEC,
  THEATRE_MOVIES,
  THEATRE_SEAT_LAYOUT,
  THEATRE_TOTAL_SEATS,
  TheatreBookingSystem,
  getScheduledMovieSlot,
  getSeatWatchView,
  getTheatreSeatWorldPos,
} from './theatreSystem';

test('TN-38 RTO Office placement is road-clear and enforces Indian LLR -> Practical Track -> Smart Card DL progression', () => {
  const index = new CitySpatialIndex();

  // Office and test track stay clear of roads and walkable at doorway/pad
  for (const r of CITY_ROADS) {
    const hw = r.width * 0.5;
    if (r.axis === 'x') {
      assert.equal(
        INDIAN_RTO_OFFICE.centerZ + INDIAN_RTO_OFFICE.depth * 0.5 > r.centerCoord - hw &&
          INDIAN_RTO_OFFICE.centerZ - INDIAN_RTO_OFFICE.depth * 0.5 < r.centerCoord + hw &&
          INDIAN_RTO_OFFICE.centerX + INDIAN_RTO_OFFICE.width * 0.5 > r.start &&
          INDIAN_RTO_OFFICE.centerX - INDIAN_RTO_OFFICE.width * 0.5 < r.end,
        false,
      );
    }
  }
  assert.equal(sampleCityGroundElevation(INDIAN_RTO_OFFICE.centerX, INDIAN_RTO_OFFICE.centerZ), 0.08);
  assert.equal(index.isBlockedCircle(INDIAN_RTO_OFFICE.centerX, INDIAN_RTO_OFFICE.centerZ, 0.34, 0.08), false);
  assert.equal(sampleCityGroundElevation(INDIAN_RTO_OFFICE.testTrack.centerX, INDIAN_RTO_OFFICE.testTrack.centerZ), 0.02);

  const gm = new GameManager();
  gm.startNewGame();
  const rto = new RtoLicensingSystem(gm);

  // Without licence -> Sec 3/181 violation (+1000) & cannot take Permanent DL test yet
  const noLicStop = rto.evaluateComplianceOnStop('auto_rickshaw', true);
  assert.equal(noLicStop.extraFineRs, 1000);
  const blockedTest = rto.startTrackTest('LMV');
  assert.equal(blockedTest.ok, false);

  // Failing LLR quiz (< 4/5) does not grant LLR; empty applicant name rejected
  const wrongAns = RTO_QUIZ_QUESTIONS.map((q) => (q.correctIdx + 1) % 3);
  const badName = rto.submitLlrQuiz(RTO_QUIZ_QUESTIONS.map((q) => q.correctIdx), ' ');
  assert.equal(badName.passed, false);
  const failLlr = rto.submitLlrQuiz(wrongAns, 'Karthik Subramanian');
  assert.equal(failLlr.passed, false);
  assert.equal(rto.getSnapshot().hasLlr, false);

  // Passing LLR quiz grants LLR with entered applicant name
  const rightAns = RTO_QUIZ_QUESTIONS.map((q) => q.correctIdx);
  const passLlr = rto.submitLlrQuiz(rightAns, 'Karthik Subramanian');
  assert.equal(passLlr.passed, true);
  assert.equal(rto.getSnapshot().hasLlr, true);
  assert.equal(rto.getSnapshot().applicantName, 'Karthik Subramanian');

  // Start & complete Practical 8-Track / H-Bay Test facing south (+Z, spawnYaw = 0)
  const cashBefore = gm.economy.getBalance();
  const cancelledRun = rto.startTrackTest('MCWG');
  assert.equal(cancelledRun.ok, true);
  assert.ok(rto.getSnapshot().activeTrackTest?.active);
  rto.cancelTrackTest();
  assert.equal(rto.getSnapshot().activeTrackTest, null);

  const started = rto.startTrackTest('LMV');
  assert.equal(started.ok, true);
  assert.equal(started.spawnYaw, 0);
  assert.equal(gm.economy.getBalance(), cashBefore - 1000);

  let passedDl = false;
  for (const cp of RTO_TRACK_CHECKPOINTS) {
    const step = rto.updateTrackTest(1.0, cp.x, cp.z);
    if (step.passed) passedDl = true;
  }
  assert.equal(passedDl, true);
  assert.equal(rto.getSnapshot().hasPermanentDl, true);

  // Verified Smart Card DL incurs zero extra MV Act fine
  const verifiedStop = rto.evaluateComplianceOnStop('police_jeep', true);
  assert.equal(verifiedStop.extraFineRs, 0);
});

test('Kaveri Cinemas 2-level auditorium, real banners/videos, central aisle, balcony & Housefull board work cleanly', () => {
  const index = new CitySpatialIndex();
  const t = KAVERI_THEATRE_SPEC;

  // 3 Banners & 3 Video Trailers wired
  assert.equal(THEATRE_MOVIES.length, 3);
  for (const mov of THEATRE_MOVIES) {
    assert.ok(mov.bannerUrl.startsWith('/theatre/'));
    assert.ok(mov.videoUrl.startsWith('/theatre/'));
  }

  // Seats clear central aisle (lx = KAVERI_AISLE_LX = -2.25) across 11 rows A..L
  assert.equal(THEATRE_TOTAL_SEATS, 170);
  for (const s of THEATRE_SEAT_LAYOUT) {
    assert.ok(Math.abs(s.lx - KAVERI_AISLE_LX) >= 1.4, `Seat ${s.index} intrudes into central aisle`);
  }

  // Ground Lobby at 0.45m, Orchestra tiered floor rises >= 0.45m, Balcony Stairs climb 0.45m -> 4.55m
  // Note: t.facingYaw = Math.PI -> local (lx, lz) maps to world (centerX - lx, centerZ - lz)
  assert.equal(sampleCityGroundElevation(t.centerX + 4.7, t.centerZ - 9.0, 0.45), 0.45); // Front Lobby
  assert.equal(index.isBlockedCircle(t.centerX - KAVERI_AISLE_LX, t.centerZ + 4.0, 0.34, 0.65), false); // Stalls center aisle
  const circleY = sampleCityGroundElevation(t.centerX - KAVERI_AISLE_LX, t.centerZ + 0.5, 0.95);
  assert.ok(circleY >= 0.75 && circleY <= 1.15, `Expected Orchestra riser height, got ${circleY}`);
  const balconyY = sampleCityGroundElevation(t.centerX - KAVERI_AISLE_LX, t.centerZ - 4.0, 4.55);
  assert.ok(balconyY >= 4.55, `Expected Balcony height >= 4.55, got ${balconyY}`);

  // Ticket Booking + Housefull State
  const gm = new GameManager();
  gm.startNewGame();
  const booking = new TheatreBookingSystem(gm);
  const s0 = booking.getSnapshot();
  assert.equal(s0.isHousefull, false);
  const booked = booking.buyTicket('balcony', 2);
  assert.equal(booked.ok, true);
  assert.equal(booked.snapshot.occupiedSeats, s0.occupiedSeats + 2);
  assert.ok(booked.snapshot.playerAssignedSeat?.code, 'Should assign exact Row-Seat number after booking');
  assert.ok(booked.snapshot.playerTicketSeatLabel?.includes(booked.snapshot.playerAssignedSeat!.code));

  // Verify Balcony stair climb from F1 East Corridor (y=0.45, lx=10, lz=5.6) -> Top Landing (y=4.55, lz=1.2) -> Balcony Promenade
  const tYawCos = Math.cos(t.facingYaw);
  const tYawSin = Math.sin(t.facingYaw);
  const toWorld = (lx: number, lz: number) => ({
    x: t.centerX + lx * tYawCos + lz * tYawSin,
    z: t.centerZ - lx * tYawSin + lz * tYawCos,
  });
  const stairBottom = toWorld(10.0, 5.6);
  const stairTopLanding = toWorld(10.0, 1.0);
  const balconyEntryWalk = toWorld(4.5, 7.2);
  assert.equal(index.isBlockedCircle(stairBottom.x, stairBottom.z, 0.32, 0.45), false);
  const topY = sampleCityGroundElevation(stairTopLanding.x, stairTopLanding.z, 4.55);
  assert.ok(topY >= 4.5, `Balcony top landing should be ~4.55m, got ${topY}`);
  assert.equal(index.isBlockedCircle(stairTopLanding.x, stairTopLanding.z, 0.32, topY), false);
  assert.equal(index.isBlockedCircle(balconyEntryWalk.x, balconyEntryWalk.z, 0.32, topY), false);

  // When all seats sell out -> HOUSEFULL blocks new purchases
  booking.setHousefull(true);
  const hfSnap = booking.getSnapshot();
  assert.equal(hfSnap.isHousefull, true);
  assert.equal(hfSnap.availableSeats, 0);
  const blockedBuy = booking.buyTicket('stall', 1);
  assert.equal(blockedBuy.ok, false);
  assert.ok(blockedBuy.message.includes('HOUSEFULL'));

  // Sit & Watch Movie -> Stand up in walkable aisle cleanly
  for (const tier of ['stall', 'circle', 'balcony'] as const) {
    const view = getSeatWatchView(tier);
    assert.equal(index.isBlockedCircle(view.standX, view.standZ, 0.34, view.standGroundY), false);
    assert.ok(view.seatEyeY > view.standGroundY + 0.8);
  }

  // Every theatre seat must have solid collision (no ghost seats) while central aisle stays walkable
  for (const seat of THEATRE_SEAT_LAYOUT) {
    const worldSeat = getTheatreSeatWorldPos(seat);
    assert.equal(
      index.isBlockedCircle(worldSeat.x, worldSeat.z, 0.16, worldSeat.y + 0.35),
      true,
      `Seat ${seat.rowLetter}#${seat.index} (${seat.tier}) should block walking through`,
    );
    const aisleSeat = getTheatreSeatWorldPos({ ...seat, lx: KAVERI_AISLE_LX });
    assert.equal(
      index.isBlockedCircle(aisleSeat.x, aisleSeat.z, 0.28, seat.ly),
      false,
      `Central aisle beside ${seat.rowLetter} should stay walkable`,
    );
  }
  // Auto showtime rotation changes movie across Morning (10:30), Evening (3:00), and Night (9:45)
  booking.syncScheduledShow(10 * 60 + 30);
  assert.equal(booking.getSnapshot().currentMovieIndex, 0);
  booking.syncScheduledShow(15 * 60);
  assert.equal(booking.getSnapshot().currentMovieIndex, 1);
  assert.equal(getScheduledMovieSlot(21 * 60 + 45).slotIndex, 2);
  booking.syncScheduledShow(21 * 60 + 45);
  assert.equal(booking.getSnapshot().currentMovieIndex, 2);
});

test('Kaveri Cinemas, RTO, Bus Stops & Enterable Civic Buildings are obstacle-free', () => {
  const index = new CitySpatialIndex();
  const t = KAVERI_THEATRE_SPEC;
  const rtoTrack = INDIAN_RTO_OFFICE.testTrack;

  // Theatre (-135, 31.5) stays completely clear of Petrol Bunk, Yadav Dhaba, Town Bus, Lorry, Pump, Warehouse
  for (const blocker of [
    { name: 'Petrol Bunk', x: INDIAN_PETROL_BUNK.centerX, z: INDIAN_PETROL_BUNK.centerZ, r: 8 },
    { name: 'Yadav Dhaba', x: -68.0, z: 20.6, r: 8 },
    { name: 'Town Bus', x: -58.5, z: 14.75, r: 6 },
    { name: 'Ashok Leyland Lorry', x: -82.5, z: 5.25, r: 6 },
    { name: 'Hand Water Pump', x: -32.2, z: 3.3, r: 4 },
    { name: 'Tea Warehouse', x: -72.0, z: -1.4, r: 6 },
  ]) {
    const overlapsTheatre =
      Math.abs(t.centerX - blocker.x) < t.width * 0.5 + blocker.r &&
      Math.abs(t.centerZ - blocker.z) < t.depth * 0.5 + blocker.r;
    assert.equal(overlapsTheatre, false, `Theatre overlaps ${blocker.name}`);
  }

  // RTO track (-72, -13.5, depth 11.5) stays north & clear of Tea Warehouse (-72, -1.4)
  assert.ok(rtoTrack.centerZ + rtoTrack.depth * 0.5 < -6.5);

  // Every District Bus Stop sidewalk landing spot IN FRONT of shelter is completely walkable
  for (const bs of DISTRICT_BUS_STOPS) {
    const landX = bs.x + Math.sin(bs.yaw) * 1.5;
    const landZ = bs.z + Math.cos(bs.yaw) * 1.5;
    assert.equal(
      index.isBlockedCircle(landX, landZ, 0.34, 0.04),
      false,
      `Bus stop ${bs.id} landing blocked`,
    );
  }

  // Enterable Police Station & Hospitals use exact unpadded bounds so doorways & interiors stay clear
  assert.equal(
    index.isBlockedCircle(INDIAN_POLICE_STATION.centerX, INDIAN_POLICE_STATION.centerZ + 4.0, 0.34, 0.08),
    false,
  );
  for (const h of INDIAN_HOSPITALS) {
    assert.equal(index.isBlockedCircle(h.centerX, h.centerZ, 0.34, 0.08), false);
  }

  // College & IT Office staircase landings (Flight A top / Flight B entry at local x=2.0, z=-2.5 / +2.5) stay unblocked on F2 & F3
  const psg = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.kind === 'college')!;
  const it = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.kind === 'it_office')!;
  for (const lm of [psg, it]) {
    const cosY = Math.cos(lm.facingYaw);
    const sinY = Math.sin(lm.facingYaw);
    for (const fIdx of [1, 2]) {
      const fy = getCampusFloorY(fIdx);
      for (const lz of [-2.4, 2.4]) {
        const wx = lm.centerX + 2.0 * cosY + lz * sinY;
        const wz = lm.centerZ - 2.0 * sinY + lz * cosY;
        assert.equal(index.isBlockedCircle(wx, wz, 0.34, fy), false, `${lm.id} floor ${fIdx + 1} stair landing z=${lz} blocked`);
      }
    }
  }

  // Multiple Police Jeep road patrols exist across city routes
  const vs = new DrivableVehicleSystem();
  const policePatrols = vs.getAllVehicles().filter((v) => v.isTraffic && v.kind === 'police_jeep');
  assert.ok(policePatrols.length >= 4, `Expected >=4 Police Jeep road patrols, found ${policePatrols.length}`);
});
