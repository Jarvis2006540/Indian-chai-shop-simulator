import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAtmosphericSkyParams,
  computeBoilingAudioParams,
  computeFirstPersonFeel,
  getSurfaceMaterialAt,
} from './realismSim';

test('getSurfaceMaterialAt classifies shop tile, veranda, road asphalt, and alleys accurately', () => {
  assert.equal(getSurfaceMaterialAt(0, 0), 'tile');
  assert.equal(getSurfaceMaterialAt(-2.5, 3.2), 'tile');
  assert.equal(getSurfaceMaterialAt(0, 5.5), 'veranda');
  assert.equal(getSurfaceMaterialAt(0, 9.8), 'asphalt');
  assert.equal(getSurfaceMaterialAt(-8.0, 0.5), 'alley');
  assert.equal(getSurfaceMaterialAt(0, 14.2), 'veranda');
});

test('computeAtmosphericSkyParams transitions smoothly from golden dawn to bright noon and monsoon overcast', () => {
  const dawn = computeAtmosphericSkyParams(380, 'clear_sun');
  const noon = computeAtmosphericSkyParams(750, 'clear_sun');
  const rain = computeAtmosphericSkyParams(750, 'monsoon_drizzle');

  assert.ok(noon.sunElevationDeg > dawn.sunElevationDeg + 30);
  assert.ok(noon.sunIntensity > dawn.sunIntensity);
  assert.ok(dawn.turbidity > noon.turbidity);
  assert.ok(rain.sunIntensity < noon.sunIntensity);
  assert.ok(rain.dayBirdMix < noon.dayBirdMix);
});

test('computeFirstPersonFeel widens FOV while sprinting and applies opposite sway inertia on turn', () => {
  const sprinting = computeFirstPersonFeel({
    sprinting: true,
    moving: true,
    strafeInput: 1,
    yawVel: 2.0,
    pitchVel: -1.0,
    currentFov: 62,
    currentRoll: 0,
    currentSwayX: 0,
    currentSwayY: 0,
    dt: 0.05,
  });

  assert.ok(sprinting.fov > 62.5);
  assert.ok(sprinting.roll < 0);
  assert.ok(sprinting.swayX < 0);
  assert.ok(sprinting.swayY > 0);
});

test('computeBoilingAudioParams silences burner at flame 0 and ramps boil & sizzle with heat', () => {
  const off = computeBoilingAudioParams(0, 32, 0, false);
  assert.equal(off.burnerGain, 0);
  assert.equal(off.boilGain, 0);
  assert.equal(off.sizzleGain, 0);

  const highBoil = computeBoilingAudioParams(3, 98, 75, false);
  assert.ok(highBoil.burnerGain > 0.03);
  assert.ok(highBoil.boilGain > 0.025);
  assert.ok(highBoil.sizzleGain > 0.015);
});

test('computeAtmosphericSkyParams supports full 24h moonlight, starfield, and readable night lighting', () => {
  const noon = computeAtmosphericSkyParams(750, 'clear_sun');
  const lateNight = computeAtmosphericSkyParams(23 * 60 + 30, 'clear_sun');
  const midnightPreDawn = computeAtmosphericSkyParams(2 * 60, 'clear_sun');

  assert.equal(noon.starIntensity, 0);
  assert.ok(lateNight.starIntensity >= 0.7, 'Stars should shine brightly at 11:30 PM');
  assert.ok(midnightPreDawn.starIntensity >= 0.7, 'Stars should shine brightly at 02:00 AM');
  assert.ok(lateNight.moonElevationDeg > 10, 'Moon should rise above horizon at night');
  assert.ok(lateNight.hemiIntensity >= 0.2, 'Night ambient hemisphere must stay readable');
  assert.ok(lateNight.exposure >= 0.56, 'Night exposure must keep city navigable');
});
