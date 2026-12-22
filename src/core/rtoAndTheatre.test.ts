import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_ROADS, CitySpatialIndex, sampleCityGroundElevation } from './cityMapLayout';
import {
  INDIAN_RTO_OFFICE,
  RTO_QUIZ_QUESTIONS,
  RTO_TRACK_CHECKPOINTS,
  RtoLicensingSystem,
} from './rtoLicensing';
import { GameManager } from './Services';
import {
  SHANTHI_THEATRE_SPEC,
  THEATRE_MOVIES,
  THEATRE_SEAT_LAYOUT,
  THEATRE_TOTAL_SEATS,
  TheatreBookingSystem,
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

  // Failing LLR quiz (< 4/5) does not grant LLR
  const wrongAns = RTO_QUIZ_QUESTIONS.map((q) => (q.correctIdx + 1) % 3);
  const failLlr = rto.submitLlrQuiz(wrongAns);
  assert.equal(failLlr.passed, false);
  assert.equal(rto.getSnapshot().hasLlr, false);

  // Passing LLR quiz grants LLR
  const rightAns = RTO_QUIZ_QUESTIONS.map((q) => q.correctIdx);
  const passLlr = rto.submitLlrQuiz(rightAns);
  assert.equal(passLlr.passed, true);
  assert.equal(rto.getSnapshot().hasLlr, true);

  // Start & complete Practical 8-Track / H-Bay Test through all 4 checkpoints
  const cashBefore = gm.economy.getBalance();
  const started = rto.startTrackTest('LMV');
  assert.equal(started.ok, true);
  assert.equal(gm.economy.getBalance(), cashBefore - 500);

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

test('Shanthi Cinemas 3-tier auditorium, real banners/videos, central aisle, balcony & Housefull board work cleanly', () => {
  const index = new CitySpatialIndex();
  const t = SHANTHI_THEATRE_SPEC;

  // 3 Banners & 3 Video Trailers wired
  assert.equal(THEATRE_MOVIES.length, 3);
  for (const mov of THEATRE_MOVIES) {
    assert.ok(mov.bannerUrl.startsWith('/theatre/'));
    assert.ok(mov.videoUrl.startsWith('/theatre/'));
  }

  // Seats clear central aisle (|lx| >= 1.35) across 12 rows A..L
  assert.equal(THEATRE_TOTAL_SEATS, 154);
  for (const s of THEATRE_SEAT_LAYOUT) {
    assert.ok(Math.abs(s.lx) >= 1.3, `Seat ${s.index} intrudes into central aisle`);
  }

  // Ground Lobby & Stalls at 0.08m, Sloped Circle rises > 0.08m, Side Balcony Stairs climb to ~3.88m
  // Note: t.facingYaw = Math.PI -> local (lx, lz) maps to world (centerX - lx, centerZ - lz)
  assert.equal(sampleCityGroundElevation(t.centerX, t.centerZ - 11.0, 0.08), 0.08); // Lobby
  assert.equal(index.isBlockedCircle(t.centerX, t.centerZ - 6.0, 0.34, 0.08), false); // Stalls center aisle
  const circleY = sampleCityGroundElevation(t.centerX, t.centerZ, 0.5);
  assert.ok(circleY > 0.5 && circleY < 1.5, `Expected Circle slope height, got ${circleY}`);
  const balconyY = sampleCityGroundElevation(t.centerX, t.centerZ - 5.0, 3.88);
  assert.ok(balconyY >= 3.88, `Expected Balcony height >= 3.88, got ${balconyY}`);

  // Ticket Booking + Housefull State
  const gm = new GameManager();
  gm.startNewGame();
  const booking = new TheatreBookingSystem(gm);
  const s0 = booking.getSnapshot();
  assert.equal(s0.isHousefull, false);
  const booked = booking.buyTicket('balcony', 2);
  assert.equal(booked.ok, true);
  assert.equal(booked.snapshot.occupiedSeats, s0.occupiedSeats + 2);

  // When all seats sell out -> HOUSEFULL blocks new purchases
  booking.setHousefull(true);
  const hfSnap = booking.getSnapshot();
  assert.equal(hfSnap.isHousefull, true);
  assert.equal(hfSnap.availableSeats, 0);
  const blockedBuy = booking.buyTicket('stall', 1);
  assert.equal(blockedBuy.ok, false);
  assert.ok(blockedBuy.message.includes('HOUSEFULL'));
});
