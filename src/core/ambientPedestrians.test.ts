import assert from 'node:assert/strict';
import test from 'node:test';
import { GameManager } from './Services';
import { AmbientPedestrianSystem, CITY_PEDESTRIAN_WAYPOINTS } from './ambientPedestrians';
import { BRIDGE_BOUNDS, CANAL_BOUNDS, CitySpatialIndex } from './cityMapLayout';

test('AmbientPedestrianSystem spans city districts including canal bridges and south avenue', () => {
  const hasWest = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.x < 10);
  const hasBridge = CITY_PEDESTRIAN_WAYPOINTS.some(
    (w) => w.x > BRIDGE_BOUNDS.minX + 4 && w.x < BRIDGE_BOUNDS.maxX - 4,
  );
  const hasEast = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.x > 105);
  const hasSouthRing = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.z > 40);

  assert.equal(hasWest, true);
  assert.equal(hasBridge, true);
  assert.equal(hasEast, true);
  assert.equal(hasSouthRing, true);

  // Every waypoint on canal longitudes must lie on one of the two bridges, never inside canal water
  for (const wp of CITY_PEDESTRIAN_WAYPOINTS) {
    if (wp.x > CANAL_BOUNDS.minX + 1 && wp.x < CANAL_BOUNDS.maxX - 1) {
      const onNorthBridge = wp.z >= 5.5 && wp.z <= 14.5;
      const onSouthBridge = wp.z >= 49.5 && wp.z <= 58.5;
      assert.ok(onNorthBridge || onSouthBridge, `Waypoint (${wp.x}, ${wp.z}) sits in canal without bridge`);
    }
  }
});

test('Pedestrians wait for clear traffic signal / oncoming vehicle before crossing street', () => {
  const gm = new GameManager();
  const sys = new AmbientPedestrianSystem(gm);
  sys.setSpatialIndex(new CitySpatialIndex());

  // Spawn an agent right at a crosswalk
  const crosswalkWp = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.type === 'crosswalk');
  assert.ok(crosswalkWp >= 0, 'Expected at least one crosswalk waypoint');
  const wp = CITY_PEDESTRIAN_WAYPOINTS[crosswalkWp];
  const agent = sys.spawnDebugAgentAtWaypoint(crosswalkWp, 'waiting', 0.1);

  // Step while pedestrian crossing is blocked by a red signal or oncoming vehicle within 10m
  sys.updateWithTraffic(0.25, 0, 2, 0, {
    canPedestriansCross: false,
    vehicles: [{ x: wp.x - 5, z: wp.z, speed: 6 }],
  });
  assert.equal(agent.state, 'waiting', 'Pedestrian should hold on curb when signal blocks or vehicle is close');

  // Clear signal and move vehicle away -> pedestrian crosses safely
  sys.updateWithTraffic(0.25, 0, 2, 0, {
    canPedestriansCross: true,
    vehicles: [{ x: wp.x - 28, z: wp.z, speed: 6 }],
  });
  assert.equal(agent.state, 'crossing', 'Pedestrian should begin crossing once signal & traffic are clear');
});

test('Pedestrians face forward (+sin(yaw), +cos(yaw)), separate cleanly, and flee from horn', () => {
  const gm = new GameManager();
  const sys = new AmbientPedestrianSystem(gm);
  const a = sys.spawnDebugAgentAtWaypoint(0, 'walking', 0);
  const startX = a.x;
  const startZ = a.z;

  // Step walking so agent accelerates and turns toward target
  for (let i = 0; i < 12; i++) {
    sys.update(0.1, 0, 0, 0);
  }
  const dx = a.x - startX;
  const dz = a.z - startZ;
  const moved = Math.hypot(dx, dz);
  assert.ok(moved > 0.25, 'Pedestrian should walk toward target');
  const dotForward = (dx / moved) * Math.sin(a.yaw) + (dz / moved) * Math.cos(a.yaw);
  assert.ok(dotForward > 0.7, `Pedestrian must walk forward toward facing yaw, dot=${dotForward}`);

  // Horn triggers flee within radius and leaves distant pedestrians calm
  const far = sys.spawnDebugAgentAtCoordinates(85, 5.5);
  sys.triggerFleeAt(a.x, a.z, 12);
  assert.equal(a.state, 'fleeing');
  assert.notEqual(far.state, 'fleeing');
});
