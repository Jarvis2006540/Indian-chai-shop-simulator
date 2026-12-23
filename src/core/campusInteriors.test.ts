import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDING_GLB_SPECS } from './buildingGlbSpecs';
import {
  CAMPUS_FLOOR_HEIGHT,
  COLLEGE_DEGREE_COURSES,
  COLLEGE_FLOOR_DIRECTORY,
  getCampusFloorY,
  getLandmarkScheduleStatus,
  IT_OFFICE_FLOOR_DIRECTORY,
} from './campusInteriorsSpec';
import {
  CAMPUS_AND_OFFICE_LANDMARKS,
  CitySpatialIndex,
  sampleCityGroundElevation,
} from './cityMapLayout';

test('All Colleges have 4 floors, 2+2 GLB split, 10 UG/PG Degree courses, and 9:00 AM - 4:00 PM schedules', () => {
  const colleges = CAMPUS_AND_OFFICE_LANDMARKS.filter((l) => l.kind === 'college');
  assert.equal(colleges.length, 4);
  for (const col of colleges) {
    assert.equal(col.floors, 4, `${col.id} should be 4 floors`);
    assert.ok(col.glbKey === 'govt_college' || col.glbKey === 'private_uni');
    assert.equal(col.floorHeight, BUILDING_GLB_SPECS[col.glbKey].floorHeight);
  }
  assert.equal(colleges.find((c) => c.id === 'campus_psg')?.glbKey, 'govt_college');
  assert.equal(colleges.find((c) => c.id === 'campus_ramakrishna')?.glbKey, 'govt_college');
  assert.equal(colleges.find((c) => c.id === 'campus_hindustan')?.glbKey, 'private_uni');
  assert.equal(colleges.find((c) => c.id === 'campus_kuniyamuthur')?.glbKey, 'private_uni');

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
  const techSpec = BUILDING_GLB_SPECS.techpark;
  const westX = tcs.centerX + (techSpec.stairs.westMinX + techSpec.stairs.westMaxX) * 0.5;
  const eastX = tcs.centerX + (techSpec.stairs.eastMinX + techSpec.stairs.eastMaxX) * 0.5;
  const midFlightZ = tcs.centerZ + (techSpec.stairs.frontZ + techSpec.stairs.landingFrontZ) * 0.5;
  const landingZ = tcs.centerZ + (techSpec.stairs.landingBackZ + techSpec.stairs.landingFrontZ) * 0.5;
  const frontZ = tcs.centerZ + techSpec.stairs.frontZ;

  // F1 Lobby walking clear (0.24m slab)
  assert.equal(sampleCityGroundElevation(tcs.centerX, tcs.centerZ + 4, 0.24), getCampusFloorY(0, tcs));
  assert.equal(index.isBlockedCircle(tcs.centerX, tcs.centerZ + 4, 0.34, getCampusFloorY(0, tcs)), false);

  // Climbing West flight F1 -> mid-landing -> East flight -> F2
  const midF1 = sampleCityGroundElevation(westX, midFlightZ, getCampusFloorY(0, tcs));
  assert.ok(midF1 > getCampusFloorY(0, tcs) + 0.5 && midF1 < getCampusFloorY(1, tcs));
  const midLanding = sampleCityGroundElevation(westX, landingZ, getCampusFloorY(0, tcs));
  assert.ok(Math.abs(midLanding - (getCampusFloorY(0, tcs) + techSpec.floorHeight * 0.5)) < 0.05);
  const topF2 = sampleCityGroundElevation(eastX, frontZ, midLanding);
  assert.equal(topF2, getCampusFloorY(1, tcs));

  // Climbing F2 -> F3 -> F4 -> F5 via U-turn switchback stairs
  const midLanding2 = sampleCityGroundElevation(westX, landingZ, getCampusFloorY(1, tcs));
  const topF3 = sampleCityGroundElevation(eastX, frontZ, midLanding2);
  assert.equal(topF3, getCampusFloorY(2, tcs));

  const midLanding3 = sampleCityGroundElevation(westX, landingZ, getCampusFloorY(2, tcs));
  const topF4 = sampleCityGroundElevation(eastX, frontZ, midLanding3);
  assert.equal(topF4, getCampusFloorY(3, tcs));

  const midLanding4 = sampleCityGroundElevation(westX, landingZ, getCampusFloorY(3, tcs));
  const topF5 = sampleCityGroundElevation(eastX, frontZ, midLanding4);
  assert.equal(topF5, getCampusFloorY(4, tcs));

  // Standing in central corridor on F5 (14.64m) is unobstructed
  assert.equal(sampleCityGroundElevation(tcs.centerX, tcs.centerZ, getCampusFloorY(4, tcs)), getCampusFloorY(4, tcs));
  assert.equal(index.isBlockedCircle(tcs.centerX, tcs.centerZ, 0.34, getCampusFloorY(4, tcs)), false);

  // Govt College (PSG) & Private Uni (Hindustan) staircases climb F1 -> F4 cleanly (facingYaw = Math.PI)
  for (const colId of ['campus_psg', 'campus_hindustan'] as const) {
    const col = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.id === colId)!;
    const spec = BUILDING_GLB_SPECS[col.glbKey!];
    // facingYaw = Math.PI flips local X -> -worldX and local Z -> -worldZ
    const cWestX = col.centerX - (spec.stairs.westMinX + spec.stairs.westMaxX) * 0.5;
    const cEastX = col.centerX - (spec.stairs.eastMinX + spec.stairs.eastMaxX) * 0.5;
    const cLandZ = col.centerZ - (spec.stairs.landingBackZ + spec.stairs.landingFrontZ) * 0.5;
    const cFrontZ = col.centerZ - spec.stairs.frontZ;

    const mid1 = sampleCityGroundElevation(cWestX, cLandZ, getCampusFloorY(0, col));
    assert.ok(Math.abs(mid1 - (getCampusFloorY(0, col) + spec.floorHeight * 0.5)) < 0.05);
    const f2 = sampleCityGroundElevation(cEastX, cFrontZ, mid1);
    assert.equal(f2, getCampusFloorY(1, col));
    const mid3 = sampleCityGroundElevation(cWestX, cLandZ, getCampusFloorY(2, col));
    const f4 = sampleCityGroundElevation(cEastX, cFrontZ, mid3);
    assert.equal(f4, getCampusFloorY(3, col));
  }
});
