import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRIDGE_BOUNDS,
  CITY_WORLD_BOUNDS,
  CitySpatialIndex,
  getDistrictAtPosition,
  getTrafficSignalPhase,
  isInProximityRange,
  sampleCityGroundElevation,
  UKKADAM_LAKE_BOUNDS,
} from './cityMapLayout';
import { OTHER_SHOP_DEFINITIONS } from './otherShops';

test('Ukkadam Lake blocks movement while stone causeway stays open and elevated', () => {
  const index = new CitySpatialIndex();
  assert.equal(index.ready, true);

  // Open Ukkadam Lake water away from causeway must be blocked
  assert.equal(index.isBlockedCircle(10, 35, 0.35), true);
  assert.equal(index.isBlockedCircle(UKKADAM_LAKE_BOUNDS.minX + 4, 34, 0.35), true);

  // Lake causeway pier at x=-14 must remain passable and rise smoothly
  assert.equal(index.isBlockedCircle(-14, 35, 0.35), false);
  const edgeY = sampleCityGroundElevation(-14, BRIDGE_BOUNDS.minZ);
  const midY = sampleCityGroundElevation(-14, (BRIDGE_BOUNDS.minZ + BRIDGE_BOUNDS.maxZ) * 0.5);
  assert.ok(edgeY >= -0.05 && edgeY <= 0.15);
  assert.ok(Math.abs(midY - BRIDGE_BOUNDS.peakHeight) < 0.05, `Expected causeway peak ~${BRIDGE_BOUNDS.peakHeight}m, got ${midY}`);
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

test('All neighbor trading shops stay completely clear of Chai Empire building plot (-9.4..9.4, -8.2..6.65)', () => {
  const index = new CitySpatialIndex();
  assert.ok(OTHER_SHOP_DEFINITIONS.length >= 5);
  for (const s of OTHER_SHOP_DEFINITIONS) {
    const overlapsChai =
      s.centerX + s.width / 2 > -9.4 &&
      s.centerX - s.width / 2 < 9.4 &&
      s.centerZ + s.depth / 2 > -8.2 &&
      s.centerZ - s.depth / 2 < 6.65;
    assert.equal(overlapsChai, false, `${s.id} must not overlap Chai Empire shop plot`);
    assert.equal(
      index.isBlockedCircle(s.visitorSpotX, s.visitorSpotZ, 0.3),
      false,
      `${s.id} visitor spot (${s.visitorSpotX}, ${s.visitorSpotZ}) must be reachable`,
    );
  }
});

test('District lookup, deterministic traffic signal phase, and proximity streaming thresholds work across Coimbatore map', () => {
  assert.equal(getDistrictAtPosition(0, 0), 'central_market');
  assert.equal(getDistrictAtPosition(0, 25), 'college_district');
  assert.equal(getDistrictAtPosition(0, -28), 'residential_district');
  assert.equal(getDistrictAtPosition(28, 4), 'premium_commercial');
  assert.equal(getDistrictAtPosition(28, 22), 'transport_hub');
  assert.equal(getDistrictAtPosition(-32, -10), 'industrial_district');

  assert.ok(CITY_WORLD_BOUNDS.maxX >= 50 && CITY_WORLD_BOUNDS.minX <= -50);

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
