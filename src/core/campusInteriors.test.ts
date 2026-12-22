import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMPUS_FLOOR_HEIGHT,
  COLLEGE_DEGREE_COURSES,
  COLLEGE_FLOOR_DIRECTORY,
  getCampusFloorY,
  getLandmarkScheduleStatus,
  IT_OFFICE_FLOOR_DIRECTORY,
  STAIR_A_MAX_X,
  STAIR_A_MIN_X,
  STAIR_B_MAX_X,
  STAIR_B_MIN_X,
  STAIR_MAX_Z,
  STAIR_MIN_Z,
} from './campusInteriorsSpec';
import {
  CAMPUS_AND_OFFICE_LANDMARKS,
  CitySpatialIndex,
  sampleCityGroundElevation,
} from './cityMapLayout';

test('All Colleges have 4 floors, 10 UG/PG Degree courses, and 9:00 AM - 4:00 PM schedules', () => {
  const colleges = CAMPUS_AND_OFFICE_LANDMARKS.filter((l) => l.kind === 'college');
  assert.equal(colleges.length, 4);
  for (const col of colleges) {
    assert.equal(col.floors, 4, `${col.id} should be 4 floors`);
    assert.equal(col.floorHeight, CAMPUS_FLOOR_HEIGHT);
  }

  assert.equal(COLLEGE_FLOOR_DIRECTORY.length, 4);
  assert.equal(COLLEGE_DEGREE_COURSES.length, 10);
  const ugCourses = COLLEGE_DEGREE_COURSES.filter((c) => c.level === 'UG');
  const pgCourses = COLLEGE_DEGREE_COURSES.filter((c) => c.level === 'PG');
  assert.equal(ugCourses.length, 5);
  assert.equal(pgCourses.length, 5);

  const codes = new Set(COLLEGE_DEGREE_COURSES.map((c) => c.code));
  for (const required of ['B.COM', 'B.COM.CA', 'BCA', 'MCA', 'M.COM', 'MBA']) {
    assert.ok(codes.has(required), `Missing degree course ${required}`);
  }

  // Schedule 9:00 AM - 4:00 PM
  assert.equal(getLandmarkScheduleStatus('college', 8 * 60 + 59).isOpen, false);
  assert.equal(getLandmarkScheduleStatus('college', 9 * 60).isOpen, true);
  assert.equal(getLandmarkScheduleStatus('college', 15 * 60 + 59).isOpen, true);
  assert.equal(getLandmarkScheduleStatus('college', 16 * 60).isOpen, false);
});

test('All IT Offices have 5 floors, full studio floor directory, and IN 9:00 AM - OUT 6:00 PM schedules', () => {
  const offices = CAMPUS_AND_OFFICE_LANDMARKS.filter((l) => l.kind === 'it_office');
  assert.equal(offices.length, 4);
  for (const off of offices) {
    assert.equal(off.floors, 5, `${off.id} should be 5 floors`);
    assert.equal(off.floorHeight, CAMPUS_FLOOR_HEIGHT);
  }

  assert.equal(IT_OFFICE_FLOOR_DIRECTORY.length, 5);

  // Schedule IN 9:00 AM - OUT 6:00 PM
  assert.equal(getLandmarkScheduleStatus('it_office', 8 * 60 + 55).isOpen, false);
  assert.equal(getLandmarkScheduleStatus('it_office', 9 * 60).isOpen, true);
  assert.equal(getLandmarkScheduleStatus('it_office', 17 * 60 + 30).isOpen, true);
  assert.equal(getLandmarkScheduleStatus('it_office', 18 * 60).isOpen, false);
});

test('Multi-floor staircases and height-filtered colliders work from F1 to F4/F5', () => {
  const index = new CitySpatialIndex();
  const tcs = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.id === 'office_tcs')!;
  // TCS facingYaw = 0 (local +X = +worldX, local +Z = +worldZ)
  const stairAx = tcs.centerX + (STAIR_A_MIN_X + STAIR_A_MAX_X) * 0.5;
  const stairBx = tcs.centerX + (STAIR_B_MIN_X + STAIR_B_MAX_X) * 0.5;

  // F1 Lobby walking clear
  assert.equal(sampleCityGroundElevation(tcs.centerX, tcs.centerZ + 4, 0.08), getCampusFloorY(0));
  assert.equal(index.isBlockedCircle(tcs.centerX, tcs.centerZ + 4, 0.34, getCampusFloorY(0)), false);

  // Climbing Flight A F1 -> F2
  const midF1F2 = sampleCityGroundElevation(stairAx, tcs.centerZ, getCampusFloorY(0));
  assert.ok(midF1F2 > getCampusFloorY(0) + 1.0 && midF1F2 < getCampusFloorY(1));
  const topF2 = sampleCityGroundElevation(stairAx, tcs.centerZ + STAIR_MIN_Z, getCampusFloorY(0));
  assert.equal(topF2, getCampusFloorY(1));

  // Climbing Flight B F2 -> F3 -> Landing
  const topF3 = sampleCityGroundElevation(stairBx, tcs.centerZ + STAIR_MAX_Z, getCampusFloorY(1));
  assert.equal(topF3, getCampusFloorY(2));

  // Climbing Flight A F3 -> F4
  const topF4 = sampleCityGroundElevation(stairAx, tcs.centerZ + STAIR_MIN_Z, getCampusFloorY(2));
  assert.equal(topF4, getCampusFloorY(3));

  // Climbing Flight B F4 -> F5
  const topF5 = sampleCityGroundElevation(stairBx, tcs.centerZ + STAIR_MAX_Z, getCampusFloorY(3));
  assert.equal(topF5, getCampusFloorY(4));

  // Standing in central corridor on F5 (14.48m) is unobstructed
  assert.equal(sampleCityGroundElevation(tcs.centerX, tcs.centerZ, getCampusFloorY(4)), getCampusFloorY(4));
  assert.equal(index.isBlockedCircle(tcs.centerX, tcs.centerZ, 0.34, getCampusFloorY(4)), false);
});
