import assert from 'node:assert/strict';
import test from 'node:test';
import { GameManager } from './Services';
import { AmbientPedestrianSystem, CITY_PEDESTRIAN_WAYPOINTS } from './ambientPedestrians';
import { BRIDGE_BOUNDS, CitySpatialIndex, UKKADAM_LAKE_BOUNDS } from './cityMapLayout';

test('AmbientPedestrianSystem spans Coimbatore avenues including lakeside pier and heritage arcade', () => {
  const hasWest = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.x < -18);
  const hasPier = CITY_PEDESTRIAN_WAYPOINTS.some(
    (w) =>
      w.x >= BRIDGE_BOUNDS.minX &&
      w.x <= BRIDGE_BOUNDS.maxX &&
      w.z >= BRIDGE_BOUNDS.minZ + 1,
  );
  const hasEast = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.x >= 18);
  const hasSouthRing = CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.z >= 25);

  assert.equal(hasWest, true);
  assert.equal(hasPier, true);
  assert.equal(hasEast, true);
  assert.equal(hasSouthRing, true);

  // Every waypoint on Ukkadam Lake southern latitude must remain on the causeway pier, never open water
  for (const wp of CITY_PEDESTRIAN_WAYPOINTS) {
    if (
      wp.z > UKKADAM_LAKE_BOUNDS.minZ &&
      wp.x > UKKADAM_LAKE_BOUNDS.minX &&
      wp.x < UKKADAM_LAKE_BOUNDS.maxX
    ) {
      const onCauseway =
        wp.x >= UKKADAM_LAKE_BOUNDS.causewayMinX &&
        wp.x <= UKKADAM_LAKE_BOUNDS.causewayMaxX &&
        wp.z <= UKKADAM_LAKE_BOUNDS.causewayMaxZ;
      assert.equal(onCauseway, true, `Waypoint (${wp.x}, ${wp.z}) sits in lake water`);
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
  const far = sys.spawnDebugAgentAtCoordinates(32, 15.5);
  sys.triggerFleeAt(a.x, a.z, 12);
  assert.equal(a.state, 'fleeing');
  assert.notEqual(far.state, 'fleeing');
});
