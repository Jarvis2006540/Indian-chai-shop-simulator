import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRIDGE_BOUNDS,
  CANAL_BOUNDS,
  CITY_WORLD_BOUNDS,
  CitySpatialIndex,
  getDistrictAtPosition,
  getTrafficSignalPhase,
  isInProximityRange,
  sampleCityGroundElevation,
} from './cityMapLayout';
import { OTHER_SHOP_DEFINITIONS } from './otherShops';

test('Canal water blocks movement while arched Kovai Canal Bridge stays open and rises smoothly to 1.1m', () => {
  const index = new CitySpatialIndex();
  assert.equal(index.ready, true);

  // Mid-canal open water away from bridges must be blocked
  assert.equal(index.isBlockedCircle(62, 30, 0.35), true);
  assert.equal(index.isBlockedCircle(CANAL_BOUNDS.minX + 10, -15, 0.35), true);

  // Main Grand Avenue arch bridge deck at z=10 must remain passable and rise smoothly to 1.1m
  assert.equal(index.isBlockedCircle(62, 10, 0.35), false);
  const edgeY = sampleCityGroundElevation(BRIDGE_BOUNDS.minX, 10);
  const centerY = sampleCityGroundElevation(62, 10);
  assert.ok(edgeY >= -0.05 && edgeY <= 0.15);
  assert.ok(Math.abs(centerY - 1.1) < 0.05, `Expected bridge peak ~1.1m, got ${centerY}`);
});

test('Chai Empire West Patio stairs elevate smoothly from 0m to 4.1m upper rooftop terrace', () => {
  const bottomY = sampleCityGroundElevation(-7.25, 2.2, 0);
  const midY = sampleCityGroundElevation(-7.25, -0.6, 1.5);
  const topLandingY = sampleCityGroundElevation(-7.25, -3.4, 3.8);
  const upperTerraceY = sampleCityGroundElevation(2.0, -1.0, 4.1);
  const groundFloorUnderY = sampleCityGroundElevation(2.0, -1.0, 0);

  assert.ok(Math.abs(bottomY - 0) < 0.02);
  assert.ok(midY > 1.8 && midY < 2.3, `Expected mid-stair ~2.05m, got ${midY}`);
  assert.ok(Math.abs(topLandingY - 4.1) < 0.05, `Expected top landing ~4.1m, got ${topLandingY}`);
  assert.equal(upperTerraceY, 4.1);
  assert.equal(groundFloorUnderY, 0);
});

test('Relocated neighbor shops stay completely clear of expanded Chai Empire wings (-9.4..9.4)', () => {
  const kirana = OTHER_SHOP_DEFINITIONS.find((s) => s.id === 'shop_kirana');
  const dairy = OTHER_SHOP_DEFINITIONS.find((s) => s.id === 'shop_dairy');
  assert.ok(kirana && dairy);
  assert.ok(kirana.centerX + kirana.width / 2 < -9.4, 'Kirana must clear West Patio (-9.4)');
  assert.ok(dairy.centerX - dairy.width / 2 > 9.4, 'Dairy must clear East Dining (+9.4)');
  assert.ok(OTHER_SHOP_DEFINITIONS.length >= 5);
});

test('District lookup, deterministic traffic signal phase, and proximity streaming thresholds work across Kovai Nagar', () => {
  assert.equal(getDistrictAtPosition(0, 0), 'central_market');
  assert.equal(getDistrictAtPosition(-20, 75), 'college_district');
  assert.equal(getDistrictAtPosition(0, -65), 'residential_district');
  assert.equal(getDistrictAtPosition(105, 18), 'premium_commercial');
  assert.equal(getDistrictAtPosition(105, 75), 'transport_hub');
  assert.equal(getDistrictAtPosition(-85, 0), 'industrial_district');

  assert.ok(CITY_WORLD_BOUNDS.maxX >= 140 && CITY_WORLD_BOUNDS.minX <= -140);

  // Signal phases cycle cleanly between ew-green / ew-amber / ns-green / ns-amber
  const p0 = getTrafficSignalPhase(0);
  const p1 = getTrafficSignalPhase(9);
  const p2 = getTrafficSignalPhase(12);
  const p3 = getTrafficSignalPhase(21);
  assert.equal(p0.ew, 'green');
  assert.equal(p0.ns, 'red');
  assert.equal(p1.ew, 'amber');
  assert.equal(p2.ns, 'green');
  assert.equal(p2.ew, 'red');
  assert.equal(p3.ns, 'amber');

  assert.equal(isInProximityRange(0, 0, 20, 0, 24), true);
  assert.equal(isInProximityRange(0, 0, 30, 0, 24), false);
});
