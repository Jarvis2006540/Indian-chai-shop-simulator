import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRIDGE_BOUNDS,
  CAMPUS_AND_OFFICE_LANDMARKS,
  CANAL_BOUNDS,
  CITY_BUILDING_BLOCKS,
  CITY_ROADS,
  CITY_WORLD_BOUNDS,
  CitySpatialIndex,
  DISTRICT_BUS_STOPS,
  DISTRICT_KIOSK_SPOTS,
  getDistrictAtPosition,
  getTrafficSignalPhase,
  isInProximityRange,
  sampleCityGroundElevation,
} from './cityMapLayout';
import { WorldChunkStreamer } from './worldStreaming';
import { OtherShopsSystem, OTHER_SHOP_DEFINITIONS } from './otherShops';
import { GameManager } from './Services';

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

test('Chai Adda flagship shop stays single-story with zero 2nd floor and smooth veranda step', () => {
  const insideY = sampleCityGroundElevation(0, 0, 0);
  const insideWithStaleUpperY = sampleCityGroundElevation(0, 0, 4.1);
  const oldStairPosY = sampleCityGroundElevation(-6.0, 0.5, 4.1);
  const verandaY = sampleCityGroundElevation(0, 4.8, 0);
  const sidewalkY = sampleCityGroundElevation(-12, 5.2, 0);

  assert.equal(insideY, 0.34);
  assert.equal(insideWithStaleUpperY, 0.34, '2nd floor elevation must be completely removed');
  assert.equal(oldStairPosY, 0.34, 'Old staircase footprint stays flat on ground floor');
  assert.equal(verandaY, 0.2);
  assert.equal(sidewalkY, 0.04);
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

test('Neighbor shop residents walk smoothly through Entering -> Shopping -> Exiting states', () => {
  const gm = new GameManager({ storage: null });
  const shops = new OtherShopsSystem(gm);
  const seenStates = new Set<string>();

  for (let i = 0; i < 600; i++) {
    shops.update(0.2);
    for (const r of shops.getResidents()) {
      seenStates.add(r.state);
    }
    if (seenStates.has('Entering') && seenStates.has('Shopping') && seenStates.has('Exiting')) {
      break;
    }
  }

  assert.equal(seenStates.has('Walking'), true);
  assert.equal(seenStates.has('Entering'), true, 'Residents should walk into neighborhood shops');
  assert.equal(seenStates.has('Shopping'), true, 'Residents should browse/shop inside neighbor counters');
  assert.equal(seenStates.has('Exiting'), true, 'Residents should walk cleanly out of neighbor shops');
});

test('Expanded Kovai Nagar map fills all outer quadrants with clear roads and zero road-building overlaps', () => {
  assert.ok(CITY_WORLD_BOUNDS.minX <= -200 && CITY_WORLD_BOUNDS.maxX >= 200);
  assert.ok(CITY_WORLD_BOUNDS.minZ <= -170 && CITY_WORLD_BOUNDS.maxZ >= 180);

  const activeBlocks = CITY_BUILDING_BLOCKS.filter((b) => !b.replacedByGlb);
  assert.ok(activeBlocks.length >= 45, `Expected dense expanded city blocks, got ${activeBlocks.length}`);
  assert.ok(activeBlocks.some((b) => b.centerX <= -175), 'Far-west blocks should populate outer west strip');
  assert.ok(activeBlocks.some((b) => b.centerX >= 185), 'Far-east blocks should populate outer east strip');
  assert.ok(activeBlocks.some((b) => b.centerZ <= -120), 'Far-north blocks should populate outer north strip');
  assert.ok(activeBlocks.some((b) => b.centerZ >= 130), 'Far-south blocks should populate outer south strip');

  // Verify no building overlaps any road asphalt or canal bank
  for (const b of activeBlocks) {
    const bMinX = b.centerX - b.width / 2;
    const bMaxX = b.centerX + b.width / 2;
    const bMinZ = b.centerZ - b.depth / 2;
    const bMaxZ = b.centerZ + b.depth / 2;
    assert.equal(
      bMaxX > CANAL_BOUNDS.minX && bMinX < CANAL_BOUNDS.maxX,
      false,
      `Building ${b.id} overlaps canal`,
    );
    for (const r of CITY_ROADS) {
      const roadHalf = r.width / 2;
      if (r.axis === 'x') {
        const overlapsZ = bMaxZ > r.centerCoord - roadHalf && bMinZ < r.centerCoord + roadHalf;
        const overlapsX = bMaxX > r.start && bMinX < r.end;
        assert.equal(overlapsZ && overlapsX, false, `Building ${b.id} overlaps road ${r.id}`);
      } else {
        const overlapsX = bMaxX > r.centerCoord - roadHalf && bMinX < r.centerCoord + roadHalf;
        const overlapsZ = bMaxZ > r.start && bMinZ < r.end;
        assert.equal(overlapsX && overlapsZ, false, `Building ${b.id} overlaps road ${r.id}`);
      }
    }
  }
});

test('Named Colleges, IT Offices, Shopping Malls, 10 Districts & WorldChunkStreamer work cleanly', () => {
  const titles = CAMPUS_AND_OFFICE_LANDMARKS.map((l) => l.title.toUpperCase());
  assert.ok(titles.some((t) => t.includes('PSG COLLEGE OF ARTS')), 'Expected PSG College landmark');
  assert.ok(titles.some((t) => t.includes('HINDUSTAN COLLEGE OF ARTS')), 'Expected Hindustan College landmark');
  assert.ok(titles.some((t) => t.includes('SRI RAMAKRISHNA COLLEGE OF ARTS')), 'Expected Sri Ramakrishna College landmark');
  assert.ok(titles.some((t) => t.includes('TCS') && t.includes('TATA CONSULTANCY SERVICES')), 'Expected TCS landmark');
  assert.ok(titles.some((t) => t.includes('INFOSYS')), 'Expected Infosys landmark');
  assert.ok(titles.some((t) => t.includes('GOOGLE')), 'Expected Google landmark');
  assert.ok(titles.some((t) => t.includes('CROSS-CUT') || t.includes('BROOKEFIELDS')), 'Expected commercial mall landmarks');

  // New districts resolve accurately and have kiosks + bus stops
  assert.equal(getDistrictAtPosition(151, -14), 'it_corridor');
  assert.equal(getDistrictAtPosition(6, 138), 'university_town');
  assert.equal(getDistrictAtPosition(-26, -129), 'gandhipuram_central');
  assert.equal(getDistrictAtPosition(-130, 138), 'kuniyamuthur_tech');
  assert.equal(DISTRICT_KIOSK_SPOTS.length, 9);
  assert.ok(DISTRICT_BUS_STOPS.length >= 5);

  // WorldChunkStreamer streams only near chunks and skips recompute within the same chunk
  const streamer = new WorldChunkStreamer(56);
  const stateMap = new Map<string, boolean>();
  for (const lm of CAMPUS_AND_OFFICE_LANDMARKS) {
    streamer.register({
      x: lm.centerX,
      z: lm.centerZ,
      setVisible: (vis) => stateMap.set(lm.id, vis),
    });
  }

  // When standing in Central Market (0, 0) on potato tier (radius 132m), distant far-south/east campuses cull out
  const didUpdate1 = streamer.update(0, 0, 'potato');
  assert.equal(didUpdate1, true);
  assert.equal(stateMap.get('campus_psg'), true, 'PSG campus within 132m of center should be streamed in');
  assert.equal(stateMap.get('office_google'), false, 'Google IT campus ~198m away should be culled on potato');

  // Moving 4m within the same 56m chunk skips recomputation for high FPS
  assert.equal(streamer.update(4, 4, 'potato'), false);

  // Travelling to IT Corridor brings TCS, Infosys & Google online cleanly
  assert.equal(streamer.update(145, -75, 'balanced'), true);
  assert.equal(stateMap.get('office_tcs'), true);
  assert.equal(stateMap.get('office_infosys'), true);
  assert.equal(stateMap.get('office_google'), true);
});

test('College and IT Office landmarks allow walking through front doorways into GLB interior lobbies', () => {
  const index = new CitySpatialIndex();

  // PSG College (govt_college GLB at (-20, 76), facingYaw Math.PI -> front doorway at local z=+6.8 -> world z=69.2)
  assert.equal(index.isBlockedCircle(-20, 69.2, 0.34, 0.45), false, 'PSG front doorway must be passable');
  assert.equal(index.isBlockedCircle(-20, 72.0, 0.34, 0.45), false, 'PSG interior lobby must be passable');
  assert.equal(sampleCityGroundElevation(-20, 72.0, 0.45), 0.45);
  // Exterior side wall remains solid at floor level
  assert.equal(index.isBlockedCircle(-28, 69.2, 0.34, 0.45), true, 'PSG solid front wall beside doorway must block');

  // TCS IT Office (techpark GLB at (151, -14), facingYaw 0 -> front doorway at local z=+10 -> world z=-4)
  assert.equal(index.isBlockedCircle(151, -4, 0.34, 0.24), false, 'TCS front doorway must be passable');
  assert.equal(index.isBlockedCircle(151, -7.2, 0.34, 0.24), false, 'TCS interior lobby must be passable');
  assert.equal(sampleCityGroundElevation(151, -7.2, 0.24), 0.24);

  // Extended highway buildings: KVB Bank (202, -13.5), Maruti Arena (-197, -13.7), IndianOil Station (-197, 31.7)
  assert.equal(index.isBlockedCircle(200.4, -7.8, 0.34, 0.42), false, 'KVB main entrance door must be passable');
  assert.equal(sampleCityGroundElevation(200.4, -10.5, 0.42), 0.42);
  assert.equal(index.isBlockedCircle(-197, -5.3, 0.34, 0.38), false, 'Maruti Showroom entrance door must be passable');
  assert.equal(sampleCityGroundElevation(-197, -7.5, 0.38), 0.38);
  assert.equal(index.isBlockedCircle(-197, 34.5, 0.34, 0.28), false, 'IndianOil Mart doorway must be passable');
  assert.equal(sampleCityGroundElevation(-197, 37.5, 0.28), 0.28);
});
