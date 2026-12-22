import assert from 'node:assert/strict';
import test from 'node:test';
import { GameManager } from './Services';
import { AmbientPedestrianSystem, CITY_PEDESTRIAN_WAYPOINTS } from './ambientPedestrians';
import { BRIDGE_BOUNDS, CANAL_BOUNDS, CitySpatialIndex, SOUTH_BRIDGE_BOUNDS } from './cityMapLayout';
import { resolveCircleVsVehicleObb } from './vehicles';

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
      const onNorthBridge = wp.z >= BRIDGE_BOUNDS.minZ + 0.2 && wp.z <= BRIDGE_BOUNDS.maxZ - 0.2;
      const onSouthBridge = wp.z >= SOUTH_BRIDGE_BOUNDS.minZ + 0.2 && wp.z <= SOUTH_BRIDGE_BOUNDS.maxZ - 0.2;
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

test('Crosswalk wait nodes stay on curbs (never mid-road) and road-bound agents immediately clear asphalt', () => {
  for (const wp of CITY_PEDESTRIAN_WAYPOINTS) {
    if (wp.type === 'crosswalk') {
      assert.ok(Math.abs(wp.z - 10) > 3.5, `Crosswalk node (${wp.x}, ${wp.z}) must stay on curb, not mid-Grand-Ave`);
      assert.ok(Math.abs(wp.z - 54) > 3.5, `Crosswalk node (${wp.x}, ${wp.z}) must stay on curb, not mid-South-Rd`);
    }
  }

  const gm = new GameManager();
  const sys = new AmbientPedestrianSystem(gm);
  const midRoad = sys.spawnDebugAgentAtWaypoint(
    CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.type === 'crosswalk'),
    'waiting',
    3.0,
  );
  midRoad.z = 10.0;
  sys.updateWithTraffic(0.1, 0, 2, 0, { canPedestriansCross: false, vehicles: [] });
  assert.equal(midRoad.state, 'crossing', 'Waiting agent caught on road asphalt must keep crossing instead of freezing');
});

test('Opposing pedestrian streams pass across canal bridges without head-on deadlocks', () => {
  const gm = new GameManager();
  const spatial = new CitySpatialIndex();
  const sys = new AmbientPedestrianSystem(gm);
  sys.setSpatialIndex(spatial);
  sys.setMaxPedestrians(32);

  // Place multiple opposing pairs directly on both widened canal bridge corridors
  const eastWp = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 52 && w.z === 4.95);
  const westWp = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 72 && w.z === 4.95);
  const sEastWp = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 52 && w.z === 59.6);
  const sWestWp = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 72 && w.z === 59.6);
  assert.ok(eastWp >= 0 && westWp >= 0 && sEastWp >= 0 && sWestWp >= 0);

  const pairs = [
    [eastWp, westWp, 4.95],
    [eastWp, westWp, 4.95],
    [sEastWp, sWestWp, 59.6],
  ] as const;

  const tracked: ReturnType<AmbientPedestrianSystem['spawnDebugAgentAtWaypoint']>[] = [];
  for (const [eIdx, wIdx, zVal] of pairs) {
    const a = sys.spawnDebugAgentAtWaypoint(eIdx, 'walking', 0);
    a.targetWaypoint = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 62 && w.z === zVal);
    a.previousWaypoint = eIdx - 1;
    a.yaw = Math.PI / 2;
    const b = sys.spawnDebugAgentAtWaypoint(wIdx, 'walking', 0);
    b.targetWaypoint = CITY_PEDESTRIAN_WAYPOINTS.findIndex((w) => w.x === 62 && w.z === zVal);
    b.previousWaypoint = wIdx + 1;
    b.yaw = -Math.PI / 2;
    tracked.push(a, b);
  }

  const prev = new Map<string, { x: number; z: number }>();
  let maxConsecutiveStuck = 0;
  const stuckStreak = new Map<string, number>();

  for (let s = 0; s < 400; s++) {
    sys.updateWithTraffic(0.05, 62, 10, 0, { simTimeSec: s * 0.05, vehicles: [] });
    for (const a of sys.getSnapshots()) {
      const p = prev.get(a.id);
      if (p && a.state === 'walking') {
        const moved = Math.hypot(a.x - p.x, a.z - p.z);
        const nextStreak = moved < 0.002 ? (stuckStreak.get(a.id) ?? 0) + 1 : 0;
        stuckStreak.set(a.id, nextStreak);
        if (nextStreak > maxConsecutiveStuck) maxConsecutiveStuck = nextStreak;
      } else {
        stuckStreak.set(a.id, 0);
      }
      prev.set(a.id, { x: a.x, z: a.z });
    }
  }

  assert.ok(maxConsecutiveStuck < 25, `Opposing bridge walkers stalled for ${maxConsecutiveStuck} frames`);
  for (const agent of tracked) {
    assert.equal(spatial.isBlockedCircle(agent.x, agent.z, 0.35), false, `${agent.id} ended up in blocked canal tile`);
  }
});

test('Routine pedestrians visit Colleges, IT Offices & Bus Stops across expanded districts', () => {
  const gm = new GameManager();
  const sys = new AmbientPedestrianSystem(gm);
  sys.setSpatialIndex(new CitySpatialIndex());
  sys.setMaxPedestrians(40);
  sys.initialize();

  const roles = new Set<string>();
  const states = new Set<string>();
  for (let i = 0; i < 60; i++) {
    sys.updateWithTraffic(0.1, 0, 10, 0, { simTimeSec: i * 0.1, vehicles: [] });
  }
  for (const a of sys.getSnapshots()) {
    roles.add(a.routineRole);
    states.add(a.state);
  }

  assert.equal(roles.has('college_student'), true);
  assert.equal(roles.has('office_worker'), true);
  assert.equal(roles.has('bus_commuter'), true);
  assert.equal(roles.has('shopper'), true);
  assert.equal(states.has('idle'), true, 'Bus commuters should stand waiting at bus stops');

  // Verify graph includes college gates, IT office plazas & multiple bus stops
  assert.ok(CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.destinationTag === 'college'));
  assert.ok(CITY_PEDESTRIAN_WAYPOINTS.some((w) => w.destinationTag === 'office'));
  assert.ok(CITY_PEDESTRIAN_WAYPOINTS.filter((w) => w.type === 'bus_stop').length >= 5);
});

test('Pedestrians never ghost inside stopped vehicles parked on sidewalks or road shoulders', () => {
  const gm = new GameManager();
  const sys = new AmbientPedestrianSystem(gm);
  sys.setSpatialIndex(new CitySpatialIndex());

  // Spawn an agent right beside a stopped auto rickshaw on its path and advance
  const agent = sys.spawnDebugAgentAtWaypoint(0, 'walking', 0);
  const wpNext = CITY_PEDESTRIAN_WAYPOINTS[agent.targetWaypoint];
  const parkedX = (agent.x + wpNext.x) * 0.5;
  const parkedZ = (agent.z + wpNext.z) * 0.5;
  const stoppedAuto = { x: parkedX, z: parkedZ, yaw: 0, kind: 'omni_van' as const, speed: 0 };

  for (let i = 0; i < 40; i++) {
    sys.updateWithTraffic(0.1, agent.x, agent.z, 0, {
      simTimeSec: i * 0.1,
      vehicles: [stoppedAuto],
    });
    const inside = resolveCircleVsVehicleObb(agent.x, agent.z, 0.34, stoppedAuto);
    assert.equal(inside.collided, false, `Pedestrian ghosted inside stopped vehicle at step ${i}`);
  }
  assert.ok(
    Math.hypot(agent.x - parkedX, agent.z - parkedZ) > 0.6,
    'Pedestrian should steer around the stopped vehicle instead of getting stuck against it',
  );
});
