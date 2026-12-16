import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampMouseLookDelta,
  expDamp,
  getGroundElevationAt,
  NEIGHBORHOOD_WALK_BOUNDS,
  PLAYER_COLLISION_RADIUS,
  resolveCircleVsAabb,
  stepFirstPersonMovement,
} from './playerController';

test('Player can walk freely across entire neighborhood: outside, side alleys, road, and far sidewalk', () => {
  const shopWalls = [
    { minX: -4.38, maxX: -4.12, minZ: -4.18, maxZ: 3.84 }, // left wall
    { minX: 4.12, maxX: 4.38, minZ: -4.18, maxZ: 3.84 }, // right wall
    { minX: -4.38, maxX: 4.38, minZ: -4.18, maxZ: -3.92 }, // back wall
    { minX: -4.38, maxX: -2.12, minZ: 3.56, maxZ: 3.86 }, // front left jamb
    { minX: 2.12, maxX: 4.38, minZ: 3.56, maxZ: 3.86 }, // front right jamb
  ];

  // Start outside on veranda and strafe far right along the Coimbatore street (past old 3.78m wall!)
  let x = 0;
  let z = 6.75;
  for (let i = 0; i < 60; i++) {
    const res = stepFirstPersonMovement({
      x,
      z,
      yaw: 0,
      forward: 0,
      strafe: 1,
      sprint: true,
      dt: 0.05,
      radius: PLAYER_COLLISION_RADIUS,
      bounds: NEIGHBORHOOD_WALK_BOUNDS,
      colliders: shopWalls,
      shutterClosed: true,
    });
    x = res.x;
    z = res.z;
  }
  assert.ok(x > 10, `Expected player to walk freely past x=10 outside, got x=${x}`);

  // Walk across the road toward the far sidewalk & bus stop
  for (let i = 0; i < 40; i++) {
    const res = stepFirstPersonMovement({
      x,
      z,
      yaw: 0,
      forward: -1, // south (+Z)
      strafe: 0,
      sprint: true,
      dt: 0.05,
      radius: PLAYER_COLLISION_RADIUS,
      bounds: NEIGHBORHOOD_WALK_BOUNDS,
      colliders: shopWalls,
      shutterClosed: true,
    });
    x = res.x;
    z = res.z;
  }
  assert.ok(z > 13.5, `Expected player to cross road onto far sidewalk (z > 13.5), got z=${z}`);
});

test('Closed shutter blocks entering shop, while open shutter allows walking inside smoothly', () => {
  const jambs = [
    { minX: -4.38, maxX: -2.12, minZ: 3.56, maxZ: 3.86 },
    { minX: 2.12, maxX: 4.38, minZ: 3.56, maxZ: 3.86 },
  ];

  // Attempt to walk forward (-Z) into shop while shutter is closed
  let x = 0;
  let z = 4.6;
  for (let i = 0; i < 20; i++) {
    const res = stepFirstPersonMovement({
      x,
      z,
      yaw: 0,
      forward: 1,
      strafe: 0,
      sprint: false,
      dt: 0.05,
      radius: PLAYER_COLLISION_RADIUS,
      bounds: NEIGHBORHOOD_WALK_BOUNDS,
      colliders: jambs,
      shutterClosed: true,
    });
    x = res.x;
    z = res.z;
  }
  assert.ok(z >= 4.25, `Closed shutter must block player outside z>=4.25, got z=${z}`);

  // Now open shutter and walk inside
  for (let i = 0; i < 30; i++) {
    const res = stepFirstPersonMovement({
      x,
      z,
      yaw: 0,
      forward: 1,
      strafe: 0,
      sprint: false,
      dt: 0.05,
      radius: PLAYER_COLLISION_RADIUS,
      bounds: NEIGHBORHOOD_WALK_BOUNDS,
      colliders: jambs,
      shutterClosed: false,
    });
    x = res.x;
    z = res.z;
  }
  assert.ok(z < 1.5, `Open shutter must let player walk inside shop (z < 1.5), got z=${z}`);
});

test('Circle-vs-AABB wall sliding glides smoothly diagonally along counters without snagging', () => {
  const counter = { minX: -2.35, maxX: 2.15, minZ: -2.42, maxZ: -1.05 };
  const startX = 0;
  const startZ = -0.7;

  // Walk diagonally into the counter (forward + right)
  const res = stepFirstPersonMovement({
    x: startX,
    z: startZ,
    yaw: 0,
    forward: 1,
    strafe: 1,
    sprint: false,
    dt: 0.1,
    radius: PLAYER_COLLISION_RADIUS,
    bounds: NEIGHBORHOOD_WALK_BOUNDS,
    colliders: [counter],
    shutterClosed: false,
  });

  // Should slide right along +X while remaining safely outside counter front face
  assert.ok(res.x > startX + 0.12, `Expected smooth lateral wall slide, got x=${res.x}`);
  assert.ok(res.z >= counter.maxZ + PLAYER_COLLISION_RADIUS - 0.01);

  const push = resolveCircleVsAabb(0, -1.0, PLAYER_COLLISION_RADIUS, counter);
  assert.equal(push.collided, true);
  assert.ok(push.z >= counter.maxZ + PLAYER_COLLISION_RADIUS - 1e-4);
});

test('Mouse spike clamp filters Chromium Pointer Lock jumps and elevation steps naturally', () => {
  const clamped = clampMouseLookDelta(920, -640, 95);
  assert.deepEqual(clamped, { dx: 95, dy: -95 });

  const normal = clampMouseLookDelta(-14, 8, 95);
  assert.deepEqual(normal, { dx: -14, dy: 8 });

  const nanSafe = clampMouseLookDelta(Number.NaN, Number.POSITIVE_INFINITY, 95);
  assert.deepEqual(nanSafe, { dx: 0, dy: 0 });

  assert.equal(getGroundElevationAt(0, 0), 0);
  assert.equal(getGroundElevationAt(0, 5.2), -0.015);
  assert.equal(getGroundElevationAt(0, 14.2), 0.04);
  assert.equal(getGroundElevationAt(-12, -4), -0.14);

  const damped = expDamp(0, 1, 20, 0.05);
  assert.ok(damped > 0.5 && damped < 1);
});
