import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInteractionSystem } from './interaction';
import {
  applyMouseLookDelta,
  MAX_LOOK_PITCH,
  MIN_LOOK_PITCH,
  shouldForceCssLandscape,
  transformJoystickVector,
  transformTouchLookDelta,
} from './viewportOrientation';

test('Shop rolling shutter starts closed and opens on primary or secondary interaction', () => {
  const sys = new PhysicalInteractionSystem();
  assert.equal(sys.isShopShutterOpen(), false);

  const closedPrompt = sys.describeTarget({ kind: 'shop_shutter' });
  assert.equal(closedPrompt.available, true);
  assert.match(closedPrompt.primaryLabel, /Open Shop Shutter/i);

  const openRes = sys.executeAction({ kind: 'shop_shutter' }, 'secondary');
  assert.equal(openRes.ok, true);
  assert.equal(openRes.feedback, 'shutter');
  assert.equal(sys.isShopShutterOpen(), true);

  // Opening again while already open is blocked
  const repeatRes = sys.executeAction({ kind: 'shop_shutter' }, 'primary');
  assert.equal(repeatRes.ok, false);
  assert.equal(repeatRes.feedback, 'error');

  // Reset returns shutter to closed for a fresh day
  sys.reset();
  assert.equal(sys.isShopShutterOpen(), false);
});

test('360-degree PC mouse rotation allows full multi-turn yaw and clamps vertical pitch', () => {
  let angles = { yaw: 0, pitch: 0 };
  // Rotate right well beyond 360 degrees (2 * PI radians)
  for (let i = 0; i < 40; i++) {
    angles = applyMouseLookDelta(angles, 80, 0, 0.0028);
  }
  assert.ok(Math.abs(angles.yaw) > Math.PI * 2, 'Yaw should rotate freely beyond 360 degrees');

  const pitchedUp = applyMouseLookDelta(angles, 0, -5000, 0.0028);
  assert.equal(pitchedUp.pitch, MAX_LOOK_PITCH);

  const pitchedDown = applyMouseLookDelta(angles, 0, 5000, 0.0028);
  assert.equal(pitchedDown.pitch, MIN_LOOK_PITCH);
});

test('Landscape enforcement triggers for portrait mobile viewports and stays native in landscape/desktop', () => {
  assert.equal(shouldForceCssLandscape(390, 844, true), true);
  assert.equal(shouldForceCssLandscape(390, 844, false), true);
  assert.equal(shouldForceCssLandscape(844, 390, true), false);
  assert.equal(shouldForceCssLandscape(1440, 900, false), false);
});

test('Touch look and virtual joystick transform cleanly in CSS-rotated landscape mode', () => {
  // Swiping physically down (+Y) in portrait equals swiping visually right (+X) in 90deg rotated landscape
  const look = transformTouchLookDelta(0, 25, true);
  assert.equal(look.dx, 25);
  assert.equal(look.dy, 0);

  // Pushing thumb physically right (+X) in portrait equals pushing visually UP (-Y) = walking forward (+moveY)
  const joy = transformJoystickVector(40, 0, 40, true);
  assert.equal(joy.knobX, 0);
  assert.equal(joy.knobY, -40);
  assert.equal(joy.moveX, 0);
  assert.equal(joy.moveY, 1);

  // Native landscape passes through unchanged
  const nativeJoy = transformJoystickVector(0, -40, 40, false);
  assert.equal(nativeJoy.moveY, 1);
});
