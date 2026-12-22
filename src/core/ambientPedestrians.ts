import {
  CANAL_BOUNDS,
  CitySpatialIndex,
  getTrafficSignalPhase,
} from './cityMapLayout';
import { LIVING_HOUSES } from './livingHouses';
import { resolveCircleVsVehicleObb, type VehicleKind } from './vehicles';
import type { GameManager } from './Services';

export type AmbientPedestrianState =
  | 'walking'
  | 'waiting'
  | 'idle'
  | 'crossing'
  | 'fleeing'
  | 'fighting'
  | 'hit_react'
  | 'injured';

export type PedestrianRoutineRole = 'college_student' | 'office_worker' | 'bus_commuter' | 'shopper';

export interface Waypoint {
  x: number;
  z: number;
  connections: number[];
  type: 'sidewalk' | 'crosswalk' | 'plaza' | 'building_entrance' | 'bus_stop' | 'parked_vehicle';
  crossAxis?: 'ew' | 'ns';
  destinationTag?: 'college' | 'office' | 'bus_stop' | 'shop' | 'home';
  label?: string;
}

export interface AmbientPedestrianAgent {
  id: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetSpeed: number;
  state: AmbientPedestrianState;
  routineRole: PedestrianRoutineRole;
  routineLabel: string;
  modelKey: string;
  skinTone: number;
  shirtColor: number;
  accentColor: number;
  walkCycle: number;
  currentWaypoint: number;
  targetWaypoint: number;
  previousWaypoint: number;
  path: number[];
  pathProgress: number;
  waitTimer: number;
  idleTimer: number;
  seed: number;
  distanceToPlayer: number;
  lodLevel: 0 | 1 | 2;
}

export interface AmbientPedestrianSnapshot extends AmbientPedestrianAgent {}

export interface TrafficVehicleObstacle {
  x: number;
  z: number;
  speed: number;
  yaw?: number;
  kind?: VehicleKind;
}

export interface PedestrianTrafficContext {
  canPedestriansCross?: boolean;
  simTimeSec?: number;
  vehicles?: readonly TrafficVehicleObstacle[];
}

const WALK_SPEED_BASE = 1.28;
const WALK_SPEED_VARIANCE = 0.32;
const WAIT_AT_CROSSWALK_MIN = 0.9;
const WAIT_AT_CROSSWALK_MAX = 2.6;
const IDLE_AT_POI_MIN = 2.5;
const IDLE_AT_POI_MAX = 6.5;
const SPAWN_DISTANCE_MIN = 8;
const SPAWN_DISTANCE_MAX = 115;
const DESPAWN_DISTANCE = 160;
const HARD_MAX_PEDESTRIANS = 96;
const CROSSWALK_SPEED_MULT = 1.32;
const FLEE_SPEED_MULT = 2.25;

function buildCityPedestrianGraph(): Waypoint[] {
  const nodes: Waypoint[] = [];
  const addNode = (
    x: number,
    z: number,
    type: Waypoint['type'] = 'sidewalk',
    crossAxis?: 'ew' | 'ns',
    destinationTag?: Waypoint['destinationTag'],
    label?: string,
  ): number => {
    const idx = nodes.length;
    nodes.push({ x, z, connections: [], type, crossAxis, destinationTag, label });
    return idx;
  };
  const connect = (a: number, b: number) => {
    if (a < 0 || b < 0 || a === b) return;
    if (!nodes[a].connections.includes(b)) nodes[a].connections.push(b);
    if (!nodes[b].connections.includes(a)) nodes[b].connections.push(a);
  };
  const linkChain = (ids: number[]) => {
    for (let i = 0; i < ids.length - 1; i++) {
      connect(ids[i], ids[i + 1]);
    }
  };

  // Grand Avenue E-W (widened 8.8m carriageway z=5.6..14.4, sidewalks z=4.65 / 15.95 clear of parked curb vehicles; North Bridge 40..84 sidewalks at z=4.95 / 15.05)
  const grandXs = [-96, -70, -52.2, -39.8, -24, -10, 0, 10, 25, 36, 39, 52, 62, 72, 85, 88, 100.5, 114, 121.8];
  const grandCrossSet = new Set([3, 5, 8, 16, 18]); // x = -39.8, -10, 25, 100.5, 121.8
  const grandNorth = grandXs.map((x, idx) => {
    const onBridgeApproach = x >= 39 && x <= 85;
    return addNode(
      x,
      onBridgeApproach ? 4.95 : 4.65,
      grandCrossSet.has(idx) ? 'crosswalk' : 'sidewalk',
      grandCrossSet.has(idx) ? 'ew' : undefined,
    );
  });
  const grandSouth = grandXs.map((x, idx) => {
    const onBridgeApproach = x >= 39 && x <= 85;
    return addNode(
      x,
      onBridgeApproach ? 15.05 : 15.95,
      grandCrossSet.has(idx) ? 'crosswalk' : 'sidewalk',
      grandCrossSet.has(idx) ? 'ew' : undefined,
    );
  });
  linkChain(grandNorth);
  linkChain(grandSouth);

  // Crosswalks spanning Grand Avenue directly between curb nodes (never stop mid-road!)
  for (const idx of grandCrossSet) {
    connect(grandNorth[idx], grandSouth[idx]);
  }

  // South College Road E-W (widened 10.0m carriageway z=49..59, sidewalks at z=48.0 / 60.6; bridge x=40..84 at z=48.4 / 59.6)
  const southXs = [-96, -52.2, -39.8, -20, 10, 25, 36, 39, 52, 62, 72, 85, 88, 100.5, 121.8];
  const southCrossSet = new Set([2, 5, 13, 14]);
  const southNorth = southXs.map((x, idx) => {
    const onBridgeApproach = x >= 39 && x <= 85;
    return addNode(
      x,
      onBridgeApproach ? 48.4 : 48.0,
      southCrossSet.has(idx) ? 'crosswalk' : 'sidewalk',
      southCrossSet.has(idx) ? 'ew' : undefined,
    );
  });
  const southSouth = southXs.map((x, idx) => {
    const onBridgeApproach = x >= 39 && x <= 85;
    return addNode(
      x,
      onBridgeApproach ? 59.6 : 60.6,
      southCrossSet.has(idx) ? 'crosswalk' : 'sidewalk',
      southCrossSet.has(idx) ? 'ew' : undefined,
    );
  });
  linkChain(southNorth);
  linkChain(southSouth);

  // Crosswalks across South College Road directly between curb nodes
  for (const idx of southCrossSet) {
    connect(southNorth[idx], southSouth[idx]);
  }

  // North Ring Avenue West (-46..31) & East (94..128) along widened z = -31.8 sidewalk
  const nWestXs = [-39.8, -16, 12, 25];
  const northWest = nWestXs.map((x) => addNode(x, -31.8, 'sidewalk'));
  linkChain(northWest);

  const nEastXs = [88, 100.5, 121.8];
  const northEast = nEastXs.map((x) => addNode(x, -31.8, 'sidewalk'));
  linkChain(northEast);

  // North-South Avenue Sidewalks linking North Ring <-> Grand Ave <-> South College Rd
  // 1) RS Puram West Ave (east sidewalk x = -39.8)
  const nsRsMidNorth = addNode(-39.8, -14, 'sidewalk');
  connect(northWest[0], nsRsMidNorth);
  connect(nsRsMidNorth, grandNorth[3]);
  const nsRsMidSouth = addNode(-39.8, 32, 'sidewalk');
  connect(grandSouth[3], nsRsMidSouth);
  connect(nsRsMidSouth, southNorth[2]);

  // 2) Canal West Promenade (x = 25)
  const nsCanMidNorth = addNode(25, -14, 'sidewalk');
  connect(northWest[3], nsCanMidNorth);
  connect(nsCanMidNorth, grandNorth[8]);
  const nsCanMidSouth = addNode(25, 32, 'sidewalk');
  connect(grandSouth[8], nsCanMidSouth);
  connect(nsCanMidSouth, southNorth[5]);

  // 3) Downtown Plaza Promenade (x = 88)
  const nsDtMidNorth = addNode(88, -14, 'sidewalk');
  connect(northEast[0], nsDtMidNorth);
  connect(nsDtMidNorth, grandNorth[15]);
  const nsDtMidSouth = addNode(88, 32, 'sidewalk');
  connect(grandSouth[15], nsDtMidSouth);
  connect(nsDtMidSouth, southNorth[12]);

  // 4) Transport Hub East Avenue (x = 121.8)
  const nsTrMidNorth = addNode(121.8, -14, 'sidewalk');
  connect(northEast[2], nsTrMidNorth);
  connect(nsTrMidNorth, grandNorth[18]);
  const nsTrMidSouth = addNode(121.8, 32, 'sidewalk');
  connect(grandSouth[18], nsTrMidSouth);
  connect(nsTrMidSouth, southNorth[14]);

  // City POIs: Chai Empire Patio, Civic Bookshop, Medicals, Bus Stop, College Archway, Downtown Plaza
  const chaiFront = addNode(0, 3.8, 'plaza');
  connect(grandNorth[6], chaiFront);

  const booksFront = addNode(-24, 3.2, 'building_entrance');
  connect(grandNorth[4], booksFront);

  const medicalsFront = addNode(25, 17.1, 'building_entrance');
  connect(grandSouth[8], medicalsFront);

  const busStop = addNode(-56.5, 16.0, 'bus_stop', undefined, 'bus_stop', 'Clock Arch Bus Stop');
  connect(grandSouth[1], busStop);
  connect(grandSouth[2], busStop);

  const theatreWalk = addNode(-135.0, 15.75, 'sidewalk');
  connect(grandSouth[0], theatreWalk);
  const theatrePlaza = addNode(-135.0, 18.0, 'plaza', undefined, 'shop', 'Shanthi Cinemas 70mm');
  connect(theatreWalk, theatrePlaza);

  const rtoSide = addNode(-54.0, -20.5, 'sidewalk');
  connect(nsRsMidNorth, rtoSide);
  const rtoPlaza = addNode(-72.0, -20.5, 'plaza', undefined, 'office', 'TN-38 Coimbatore RTO');
  connect(rtoSide, rtoPlaza);

  // Connect living houses along South College Rd & North Ring Ave so citizens visit their homes
  for (const house of LIVING_HOUSES) {
    if (house.z > 20 && house.z < 45) {
      const hNode = addNode(house.x, house.z + 5.8, 'building_entrance', undefined, 'home', house.name);
      const nearestS = house.x < -15 ? southNorth[3] : house.x < 15 ? southNorth[4] : southNorth[5];
      connect(nearestS, hNode);
    } else if (house.z < -45 && house.z > -70) {
      const hNode = addNode(house.x, house.z + 5.8, 'building_entrance', undefined, 'home', house.name);
      const nearestN = house.x < -12 ? northWest[0] : house.x < 10 ? northWest[1] : northWest[2];
      connect(nearestN, hNode);
    }
  }

  // PSG College of Arts & Science + Bus Bay
  const psgGate = addNode(-20, 62.6, 'plaza', undefined, 'college', 'PSG College of Arts & Science');
  const psgBusBay = addNode(-20, 60.6, 'bus_stop', undefined, 'bus_stop', 'PSG College Bus Bay');
  connect(southSouth[3], psgBusBay);
  connect(psgBusBay, psgGate);

  // University Town Avenue (z = 120.6 south sidewalk -> Hindustan College & Sri Ramakrishna College)
  const univXs = [-126, -96, -71, -39.8, -16, 6, 25];
  const univStrip = univXs.map((x) => addNode(x, 120.6, 'sidewalk'));
  linkChain(univStrip);
  connect(southSouth[0], univStrip[1]);
  connect(southSouth[2], univStrip[3]);
  connect(southSouth[5], univStrip[6]);

  const ramakrishnaGate = addNode(-71, 122.4, 'plaza', undefined, 'college', 'Sri Ramakrishna College');
  connect(univStrip[2], ramakrishnaGate);
  const hindustanBusStop = addNode(-16, 120.6, 'bus_stop', undefined, 'bus_stop', 'Hindustan College Bus Stop');
  connect(univStrip[4], hindustanBusStop);
  const hindustanGate = addNode(6, 122.4, 'plaza', undefined, 'college', 'Hindustan College of Arts & Science');
  connect(univStrip[5], hindustanGate);
  const kuniyamuthurGate = addNode(-126, 122.4, 'plaza', undefined, 'college', 'Kovai Arts & Tech');
  connect(univStrip[0], kuniyamuthurGate);

  // IT Corridor East Sidewalk (x = 134.6 -> TCS, Infosys, Google & IT Shuttle Stop)
  const itZs = [-129, -108.6, -78, -42, -14, 15.75, 48];
  const itCorridorWalk = itZs.map((z, idx) =>
    addNode(
      134.6,
      z,
      idx === 4 ? 'bus_stop' : 'sidewalk',
      undefined,
      idx === 4 ? 'bus_stop' : undefined,
      idx === 4 ? 'TCS / Infosys IT Shuttle Stop' : undefined,
    ),
  );
  linkChain(itCorridorWalk);
  connect(grandSouth[18], itCorridorWalk[5]);
  connect(southNorth[14], itCorridorWalk[6]);
  connect(northEast[2], itCorridorWalk[3]);

  const tcsPlaza = addNode(139.0, -14, 'plaza', undefined, 'office', 'TCS · Tata Consultancy Services');
  const infosysPlaza = addNode(139.0, -78, 'plaza', undefined, 'office', 'Infosys Coimbatore Campus');
  const googlePlaza = addNode(139.0, -129, 'plaza', undefined, 'office', 'Google Kovai Tech Hub');
  connect(itCorridorWalk[4], tcsPlaza);
  connect(itCorridorWalk[2], infosysPlaza);
  connect(itCorridorWalk[0], googlePlaza);

  // Gandhipuram Commercial Hub & Bus Stand (z = -108.6 -> Cross-Cut & Brookefields Shopping)
  const gandhiXs = [-71, -39.8, -26, -10, 25];
  const gandhiWalk = gandhiXs.map((x, idx) =>
    addNode(
      x,
      -108.6,
      idx === 2 ? 'bus_stop' : 'sidewalk',
      undefined,
      idx === 2 ? 'bus_stop' : undefined,
      idx === 2 ? 'Gandhipuram Town Bus Stand' : undefined,
    ),
  );
  linkChain(gandhiWalk);
  connect(northWest[0], gandhiWalk[1]);
  connect(northWest[3], gandhiWalk[4]);
  const crossCutMall = addNode(-26, -118.0, 'plaza', undefined, 'shop', 'Cross-Cut Silks & Jewellery');
  const brookefieldsMall = addNode(-71, -118.0, 'plaza', undefined, 'shop', 'Brookefields Galleria');
  connect(gandhiWalk[2], crossCutMall);
  connect(gandhiWalk[0], brookefieldsMall);

  // Transport Hub Terminus Bus Bay
  const terminusBusStop = addNode(110, 60.6, 'bus_stop', undefined, 'bus_stop', 'Kovai Terminus Platform 1');
  connect(southSouth[13], terminusBusStop);

  const downtownPlaza = addNode(104, 17.5, 'plaza', undefined, 'office', 'Race Course Plaza');
  connect(grandSouth[16], downtownPlaza);

  // Kovai City Police Station (B-2 RS Puram West Ave) & Indian Hospitals plazas
  const policeFront = addNode(-38.0, -20.5, 'plaza', undefined, 'office', 'Kovai City Police Station');
  connect(northWest[0], policeFront);
  connect(nsRsMidNorth, policeFront);

  const generalHospitalFront = addNode(111.0, 3.6, 'plaza', undefined, 'office', 'Kovai General Hospital');
  connect(grandNorth[16], generalHospitalFront);
  connect(grandNorth[17], generalHospitalFront);

  const medicalCenterFront = addNode(-68.0, 62.2, 'plaza', undefined, 'office', 'Sri Kovai Medical Hospital');
  connect(southSouth[0], medicalCenterFront);
  connect(southSouth[1], medicalCenterFront);

  return nodes;
}

export const CITY_PEDESTRIAN_WAYPOINTS: readonly Waypoint[] = buildCityPedestrianGraph();

const PEDESTRIAN_MODELS = [
  'man_kurta',
  'man_kurta_2',
  'man_dhoti',
  'man_sunglasses',
  'man_casual',
  'man_shaven',
  'office_woman',
  'woman_saree',
  'teenager',
  'woman_hoodie',
];

const SKIN_TONES = [0x8b5e3c, 0xa0785a, 0xc68e6a, 0xd9a87a, 0xe8c4a0, 0xf0d8b8];
const SHIRT_COLORS = [
  0xffffff, 0xf5f0e8, 0xe8dcc8, 0xd4c4b0, 0xc8b8a0, 0xb8a890,
  0x3a6b8c, 0x4a7ba8, 0x5a8bc4, 0x6a9bd0, 0x7aaadc,
  0x8c5a4a, 0x9c6a5a, 0xac7a6a, 0xbc8a7a, 0xcc9a8a,
  0x4a7c5a, 0x5a8c6a, 0x6a9c7a, 0x7aac8a,
  0x7c4a6a, 0x8c5a7a, 0x9c6a8a, 0xac7a9a,
];
const ACCENT_COLORS = [
  0x8b2500, 0xa03000, 0xb83a00, 0xcc4400, 0xd45010,
  0x1a4a7c, 0x2a5a8c, 0x3a6a9c, 0x4a7aac, 0x5a8abc,
  0x1a5a2a, 0x2a6a3a, 0x3a7a4a, 0x4a8a5a, 0x5a9a6a,
  0x5a2a4a, 0x6a3a5a, 0x7a4a6a, 0x8a5a7a,
];

const COLLEGE_MODELS = ['teenager', 'woman_hoodie', 'man_casual', 'office_woman'];
const OFFICE_MODELS = ['office_woman', 'man_sunglasses', 'man_shaven', 'man_kurta'];
const ROUTINE_POOL: readonly PedestrianRoutineRole[] = [
  'college_student',
  'office_worker',
  'bus_commuter',
  'shopper',
];

function assignRoutineForSeed(seed: number): {
  routineRole: PedestrianRoutineRole;
  routineLabel: string;
  modelKey: string;
} {
  const routineRole = ROUTINE_POOL[seed % ROUTINE_POOL.length];
  if (routineRole === 'college_student') {
    const colleges = [
      'Going to PSG College of Arts & Science',
      'Going to Hindustan College of Arts & Science',
      'Going to Sri Ramakrishna College of Arts & Science',
    ];
    return {
      routineRole,
      routineLabel: colleges[seed % colleges.length],
      modelKey: COLLEGE_MODELS[seed % COLLEGE_MODELS.length],
    };
  }
  if (routineRole === 'office_worker') {
    const offices = [
      'Commuting to TCS · Tata Consultancy Services',
      'Commuting to Infosys Kovai Campus',
      'Commuting to Google Kovai Hub',
    ];
    return {
      routineRole,
      routineLabel: offices[seed % offices.length],
      modelKey: OFFICE_MODELS[seed % OFFICE_MODELS.length],
    };
  }
  if (routineRole === 'bus_commuter') {
    return {
      routineRole,
      routineLabel: 'Waiting at Coimbatore Bus Stop',
      modelKey: PEDESTRIAN_MODELS[seed % PEDESTRIAN_MODELS.length],
    };
  }
  return {
    routineRole,
    routineLabel: 'Shopping in Kovai Nagar Market',
    modelKey: PEDESTRIAN_MODELS[seed % PEDESTRIAN_MODELS.length],
  };
}
export class AmbientPedestrianSystem {
  private readonly gm: GameManager;
  private readonly agents = new Map<string, AmbientPedestrianAgent>();
  private readonly stuckTimers = new Map<string, number>();
  private readonly progressWatch = new Map<string, { anchorX: number; anchorZ: number; elapsed: number }>();
  private spatialIndex: CitySpatialIndex | null = null;
  private nextAgentId = 1;
  private spawnTimer = 0;
  private simTimeSec = 0;
  private maxPedestriansCap = 24;
  private activeVehicles: readonly TrafficVehicleObstacle[] = [];
  private readonly playerPos = { x: 0, z: 0 };
  private playerYaw = 0;
  private isInitialized = false;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public setSpatialIndex(index: CitySpatialIndex): void {
    this.spatialIndex = index;
  }

  public setMaxPedestrians(cap: number): void {
    this.maxPedestriansCap = Math.max(0, Math.min(HARD_MAX_PEDESTRIANS, Math.floor(cap)));
    while (this.agents.size > this.maxPedestriansCap) {
      let farthestId: string | null = null;
      let farthestDist = -1;
      for (const [id, agent] of this.agents.entries()) {
        if (agent.distanceToPlayer > farthestDist) {
          farthestDist = agent.distanceToPlayer;
          farthestId = id;
        }
      }
      if (!farthestId) break;
      this.agents.delete(farthestId);
    }
  }

  public initialize(): void {
    if (this.isInitialized) return;
    this.isInitialized = true;
    const initialCount = Math.min(this.maxPedestriansCap, HARD_MAX_PEDESTRIANS);
    for (let i = 0; i < initialCount; i++) {
      this.trySpawnPedestrian(i % 3 === 0);
    }
  }

  public spawnDebugAgentAtWaypoint(
    wpIndex: number,
    state: AmbientPedestrianState = 'walking',
    waitTimer = 0,
  ): AmbientPedestrianAgent {
    const safeIdx = Math.max(0, Math.min(CITY_PEDESTRIAN_WAYPOINTS.length - 1, wpIndex));
    const wp = CITY_PEDESTRIAN_WAYPOINTS[safeIdx];
    const seed = this.nextAgentId++;
    const profile = assignRoutineForSeed(seed);
    const nextWp = this.pickNextWaypoint(safeIdx, -1, profile.routineRole);
    const target = CITY_PEDESTRIAN_WAYPOINTS[nextWp];
    const dx = target.x - wp.x;
    const dz = target.z - wp.z;
    const agent: AmbientPedestrianAgent = {
      id: `ambient_${seed}`,
      x: wp.x,
      z: wp.z,
      yaw: Math.atan2(dx, dz),
      speed: 0,
      targetSpeed: WALK_SPEED_BASE,
      state,
      routineRole: profile.routineRole,
      routineLabel: profile.routineLabel,
      modelKey: profile.modelKey,
      skinTone: SKIN_TONES[seed % SKIN_TONES.length],
      shirtColor: SHIRT_COLORS[seed % SHIRT_COLORS.length],
      accentColor: ACCENT_COLORS[seed % ACCENT_COLORS.length],
      walkCycle: 0,
      currentWaypoint: safeIdx,
      targetWaypoint: nextWp,
      previousWaypoint: safeIdx,
      path: [],
      pathProgress: 0,
      waitTimer,
      idleTimer: 0,
      seed,
      distanceToPlayer: 0,
      lodLevel: 0,
    };
    this.agents.set(agent.id, agent);
    return agent;
  }

  public spawnDebugAgentAtCoordinates(x: number, z: number): AmbientPedestrianAgent {
    let bestWp = 0;
    let bestDist = Infinity;
    for (let i = 0; i < CITY_PEDESTRIAN_WAYPOINTS.length; i++) {
      const d = Math.hypot(CITY_PEDESTRIAN_WAYPOINTS[i].x - x, CITY_PEDESTRIAN_WAYPOINTS[i].z - z);
      if (d < bestDist) {
        bestDist = d;
        bestWp = i;
      }
    }
    const agent = this.spawnDebugAgentAtWaypoint(bestWp, 'walking', 0);
    agent.x = x;
    agent.z = z;
    return agent;
  }

  public update(dt: number, playerX: number, playerZ: number, playerYaw: number): void {
    this.updateWithTraffic(dt, playerX, playerZ, playerYaw, {});
  }

  public updateWithTraffic(
    dt: number,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    traffic: PedestrianTrafficContext,
  ): void {
    if (dt <= 0) return;
    this.simTimeSec = traffic.simTimeSec ?? (this.simTimeSec + dt);
    this.activeVehicles = traffic.vehicles ?? [];
    this.playerPos.x = playerX;
    this.playerPos.z = playerZ;
    this.playerYaw = playerYaw;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.45 + Math.random() * 0.55;
      const deficit = Math.max(0, this.maxPedestriansCap - this.agents.size);
      const batch = Math.min(3, deficit);
      for (let b = 0; b < batch; b++) {
        this.trySpawnPedestrian(false);
      }
    }

    const toRemove: string[] = [];
    for (const [id, agent] of this.agents.entries()) {
      if (agent.state === 'fighting' || agent.state === 'hit_react' || agent.state === 'injured') {
        const dx = agent.x - playerX;
        const dz = agent.z - playerZ;
        agent.distanceToPlayer = Math.hypot(dx, dz);
        agent.lodLevel = agent.distanceToPlayer < 28 ? 0 : agent.distanceToPlayer < 58 ? 1 : 2;
        if (agent.speed > 0.1) {
          agent.walkCycle += agent.speed * dt * 2.8;
        }
        continue;
      }
      this.updateAgent(agent, dt, traffic);

      const dx = agent.x - playerX;
      const dz = agent.z - playerZ;
      agent.distanceToPlayer = Math.hypot(dx, dz);

      if (agent.distanceToPlayer > DESPAWN_DISTANCE) {
        toRemove.push(id);
        continue;
      }

      if (agent.distanceToPlayer < 28) agent.lodLevel = 0;
      else if (agent.distanceToPlayer < 58) agent.lodLevel = 1;
      else agent.lodLevel = 2;
    }

    for (const id of toRemove) {
      this.agents.delete(id);
      this.stuckTimers.delete(id);
      this.progressWatch.delete(id);
    }

    this.applyPedestrianSeparation(dt);
    this.resolveAllAgentsOutOfVehicles();
  }

  private resolveAllAgentsOutOfVehicles(): void {
    if (this.activeVehicles.length === 0) return;
    for (const agent of this.agents.values()) {
      for (const v of this.activeVehicles) {
        const res = resolveCircleVsVehicleObb(agent.x, agent.z, 0.44, {
          x: v.x,
          z: v.z,
          yaw: v.yaw ?? 0,
          kind: v.kind ?? 'auto_rickshaw',
        });
        if (res.collided) {
          agent.x = res.x;
          agent.z = res.z;
        }
      }
    }
  }

  private isBlockedByAnyObstacle(x: number, z: number, radius: number): boolean {
    if (this.spatialIndex?.isBlockedCircle(x, z, radius)) return true;
    for (const v of this.activeVehicles) {
      const res = resolveCircleVsVehicleObb(x, z, radius + 0.08, {
        x: v.x,
        z: v.z,
        yaw: v.yaw ?? 0,
        kind: v.kind ?? 'auto_rickshaw',
      });
      if (res.collided) return true;
    }
    return false;
  }

  private trySpawnPedestrian(preferBusStop = false): void {
    if (this.agents.size >= this.maxPedestriansCap) return;

    const spawnWpIdx = this.pickSpawnWaypoint(preferBusStop);
    if (spawnWpIdx === -1) return;

    const wp = CITY_PEDESTRIAN_WAYPOINTS[spawnWpIdx];
    const seed = this.nextAgentId++;
    const profile = preferBusStop && wp.type === 'bus_stop'
      ? {
          routineRole: 'bus_commuter' as const,
          routineLabel: `Waiting at ${wp.label ?? 'Bus Stop'}`,
          modelKey: PEDESTRIAN_MODELS[seed % PEDESTRIAN_MODELS.length],
        }
      : assignRoutineForSeed(seed);
    const nextWp = this.pickNextWaypoint(spawnWpIdx, -1, profile.routineRole);
    const targetWp = CITY_PEDESTRIAN_WAYPOINTS[nextWp];
    const dx = targetWp.x - wp.x;
    const dz = targetWp.z - wp.z;

    const nearCanalBridge = wp.x >= 38 && wp.x <= 86;
    const jitterZ = nearCanalBridge ? 0.32 : 0.9;
    let sx = wp.x + (Math.random() - 0.5) * 0.9;
    let sz = wp.z + (Math.random() - 0.5) * jitterZ;
    if (this.spatialIndex && this.spatialIndex.isBlockedCircle(sx, sz, 0.35)) {
      sx = wp.x;
      sz = wp.z;
    }

    const standAtBusStop = wp.type === 'bus_stop' && (preferBusStop || profile.routineRole === 'bus_commuter');
    const agent: AmbientPedestrianAgent = {
      id: `ambient_${seed}`,
      x: sx,
      z: sz,
      yaw: Math.atan2(dx, dz),
      speed: 0,
      targetSpeed: WALK_SPEED_BASE + (Math.random() - 0.5) * WALK_SPEED_VARIANCE,
      state: standAtBusStop ? 'idle' : 'walking',
      routineRole: profile.routineRole,
      routineLabel: profile.routineLabel,
      modelKey: profile.modelKey,
      skinTone: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      shirtColor: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
      accentColor: ACCENT_COLORS[Math.floor(Math.random() * ACCENT_COLORS.length)],
      walkCycle: Math.random() * Math.PI * 2,
      currentWaypoint: spawnWpIdx,
      targetWaypoint: nextWp,
      previousWaypoint: spawnWpIdx,
      path: [],
      pathProgress: 0,
      waitTimer: 0,
      idleTimer: standAtBusStop ? 6.0 + Math.random() * 8.0 : 0,
      seed,
      distanceToPlayer: 0,
      lodLevel: 0,
    };

    this.agents.set(agent.id, agent);
  }

  private pickSpawnWaypoint(preferBusStop = false): number {
    const candidates: number[] = [];
    const busStops: number[] = [];
    for (let i = 0; i < CITY_PEDESTRIAN_WAYPOINTS.length; i++) {
      const wp = CITY_PEDESTRIAN_WAYPOINTS[i];
      if (wp.type === 'crosswalk') continue;
      const dist = Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z);
      if (preferBusStop && wp.type === 'bus_stop' && dist <= DESPAWN_DISTANCE) {
        busStops.push(i);
      }
      if (dist >= SPAWN_DISTANCE_MIN && dist <= SPAWN_DISTANCE_MAX) {
        candidates.push(i);
      }
    }
    if (preferBusStop && busStops.length > 0) {
      return busStops[Math.floor(Math.random() * busStops.length)];
    }
    if (candidates.length === 0) return -1;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private pickNextWaypoint(
    current: number,
    previous: number,
    routineRole?: PedestrianRoutineRole,
  ): number {
    const wp = CITY_PEDESTRIAN_WAYPOINTS[current];
    if (!wp || wp.connections.length === 0) return current;
    const valid = wp.connections.filter((c) => c !== previous);
    const pool = valid.length > 0 ? valid : wp.connections;
    if (routineRole && pool.length > 1) {
      const m = this.gm.time.getSnapshot().minuteOfDay;
      let desiredTag: Waypoint['destinationTag'];
      if (routineRole === 'college_student') {
        // Colleges run 9:00 AM - 4:00 PM (arriving 8:30 AM onward)
        desiredTag = m >= 8 * 60 + 30 && m < 16 * 60 ? 'college' : 'bus_stop';
      } else if (routineRole === 'office_worker') {
        // IT Offices run IN 9:00 AM - OUT 6:00 PM
        desiredTag = m >= 8 * 60 + 30 && m < 18 * 60 ? 'office' : 'bus_stop';
      } else if (routineRole === 'bus_commuter') {
        desiredTag = 'bus_stop';
      } else {
        desiredTag = 'shop';
      }
      const preferred = pool.filter((idx) => CITY_PEDESTRIAN_WAYPOINTS[idx]?.destinationTag === desiredTag);
      if (preferred.length > 0 && Math.random() < 0.78) {
        return preferred[Math.floor(Math.random() * preferred.length)];
      }
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private updateAgent(
    agent: AmbientPedestrianAgent,
    dt: number,
    traffic: PedestrianTrafficContext,
  ): void {
    const wpCurrent = CITY_PEDESTRIAN_WAYPOINTS[agent.currentWaypoint];
    const wpTarget = CITY_PEDESTRIAN_WAYPOINTS[agent.targetWaypoint];

    switch (agent.state) {
      case 'walking':
        this.updateWalking(agent, wpTarget, dt);
        this.monitorMovementProgress(agent, wpTarget, dt);
        break;
      case 'waiting':
        this.progressWatch.delete(agent.id);
        this.updateWaiting(agent, wpCurrent, dt, traffic);
        break;
      case 'idle':
        this.progressWatch.delete(agent.id);
        this.updateIdle(agent, dt);
        break;
      case 'crossing':
        this.updateCrossing(agent, wpTarget, dt);
        this.monitorMovementProgress(agent, wpTarget, dt);
        break;
      case 'fleeing':
        this.progressWatch.delete(agent.id);
        this.updateFleeing(agent, dt);
        break;
    }

    if (agent.speed > 0.1) {
      agent.walkCycle += agent.speed * dt * 2.6;
    }
  }

  private monitorMovementProgress(
    agent: AmbientPedestrianAgent,
    wpTarget: Waypoint | undefined,
    dt: number,
  ): void {
    let watch = this.progressWatch.get(agent.id);
    if (!watch) {
      watch = { anchorX: agent.x, anchorZ: agent.z, elapsed: 0 };
      this.progressWatch.set(agent.id, watch);
      return;
    }
    watch.elapsed += dt;
    const moved = Math.hypot(agent.x - watch.anchorX, agent.z - watch.anchorZ);
    if (moved >= 0.32) {
      watch.anchorX = agent.x;
      watch.anchorZ = agent.z;
      watch.elapsed = 0;
      return;
    }
    if (watch.elapsed < 0.85 || !wpTarget) return;

    // Steer laterally around the blocking vehicle/object with realistic human detour steps
    const dx = wpTarget.x - agent.x;
    const dz = wpTarget.z - agent.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return;

    const ux = dx / dist;
    const uz = dz / dist;
    const rightX = -uz;
    const rightZ = ux;
    const detourYaw = Math.atan2(dx, dz);
    const sideSign = (agent.seed & 1) === 0 ? 1 : -1;
    const candidates: [number, number][] = [
      [agent.x + rightX * sideSign * 0.72 + ux * 0.35, agent.z + rightZ * sideSign * 0.72 + uz * 0.35],
      [agent.x - rightX * sideSign * 0.72 + ux * 0.35, agent.z - rightZ * sideSign * 0.72 + uz * 0.35],
      [agent.x + rightX * sideSign * 1.15, agent.z + rightZ * sideSign * 1.15],
      [agent.x + ux * 0.55, agent.z + uz * 0.55],
    ];
    for (const [cx, cz] of candidates) {
      if (!this.isBlockedByAnyObstacle(cx, cz, 0.36)) {
        agent.x = cx;
        agent.z = cz;
        agent.yaw = this.lerpAngle(agent.yaw, Math.atan2(cx - watch.anchorX, cz - watch.anchorZ) || detourYaw, 0.6);
        watch.anchorX = cx;
        watch.anchorZ = cz;
        watch.elapsed = 0;
        return;
      }
    }

    // If trapped behind a completely walled dead-end, pick next connected open waypoint naturally
    if (watch.elapsed >= 2.2) {
      const nextAlt = this.pickNextWaypoint(agent.currentWaypoint, agent.targetWaypoint, agent.routineRole);
      if (nextAlt !== agent.targetWaypoint) {
        agent.targetWaypoint = nextAlt;
      } else if (!this.isBlockedByAnyObstacle(wpTarget.x, wpTarget.z, 0.35)) {
        agent.x = wpTarget.x;
        agent.z = wpTarget.z;
      }
      watch.anchorX = agent.x;
      watch.anchorZ = agent.z;
      watch.elapsed = 0;
    }
  }

  /**
   * Human whisker lookahead: steers left or right around parked vehicles, lamps, trees, and corners
   * before bumping into them so NPCs walk fluidly like real city pedestrians.
   */
  private computeHumanSteeredYaw(agent: AmbientPedestrianAgent, desiredYaw: number): number {
    if (!this.spatialIndex && this.activeVehicles.length === 0) return desiredYaw;
    const probeDists = [0.85, 1.65];
    const isClearAtYaw = (yaw: number): boolean => {
      const sx = Math.sin(yaw);
      const sz = Math.cos(yaw);
      for (const d of probeDists) {
        if (this.isBlockedByAnyObstacle(agent.x + sx * d, agent.z + sz * d, 0.38)) {
          return false;
        }
      }
      return true;
    };

    if (isClearAtYaw(desiredYaw)) return desiredYaw;

    const bias = (agent.seed & 1) === 0 ? 1 : -1;
    const offsets = [0.46, -0.46, 0.88, -0.88, 1.28, -1.28, 1.65, -1.65];
    for (const rawOff of offsets) {
      const candYaw = desiredYaw + rawOff * bias;
      if (isClearAtYaw(candYaw)) {
        return candYaw;
      }
    }
    return desiredYaw;
  }

  private advancePositionSafely(agent: AmbientPedestrianAgent, stepX: number, stepZ: number, dt = 0.016): void {
    const nextX = agent.x + stepX;
    const nextZ = agent.z + stepZ;
    if (!this.spatialIndex && this.activeVehicles.length === 0) {
      agent.x = nextX;
      agent.z = nextZ;
      return;
    }
    const prevX = agent.x;
    const prevZ = agent.z;
    if (!this.isBlockedByAnyObstacle(nextX, nextZ, 0.35)) {
      agent.x = nextX;
      agent.z = nextZ;
      this.stuckTimers.set(agent.id, 0);
      return;
    }
    if (!this.isBlockedByAnyObstacle(nextX, agent.z, 0.35)) {
      agent.x = nextX;
    } else if (!this.isBlockedByAnyObstacle(agent.x, nextZ, 0.35)) {
      agent.z = nextZ;
    } else {
      // Try orthogonal sidestep around bridge curb, canal edge, pylon, or stopped vehicle
      const stepMag = Math.hypot(stepX, stepZ);
      if (stepMag > 1e-4) {
        const perpX = (-stepZ / stepMag) * stepMag;
        const perpZ = (stepX / stepMag) * stepMag;
        if (!this.isBlockedByAnyObstacle(agent.x + perpX, agent.z + perpZ, 0.35)) {
          agent.x += perpX;
          agent.z += perpZ;
        } else if (!this.isBlockedByAnyObstacle(agent.x - perpX, agent.z - perpZ, 0.35)) {
          agent.x -= perpX;
          agent.z -= perpZ;
        }
      }
    }

    const moved = Math.hypot(agent.x - prevX, agent.z - prevZ);
    if (moved > 0.005) {
      this.stuckTimers.set(agent.id, 0);
      return;
    }

    const stuckFor = (this.stuckTimers.get(agent.id) ?? 0) + dt;
    this.stuckTimers.set(agent.id, stuckFor);
    if (stuckFor > 0.5) {
      // Guide cleanly onto the target bridge/sidewalk lane if snagged on a canal parapet, pylon, or stopped vehicle
      const wpTarget = CITY_PEDESTRIAN_WAYPOINTS[agent.targetWaypoint];
      if (wpTarget) {
        const pullX = Math.sign(wpTarget.x - agent.x) * Math.min(0.18, Math.abs(wpTarget.x - agent.x));
        const pullZ = Math.sign(wpTarget.z - agent.z) * Math.min(0.18, Math.abs(wpTarget.z - agent.z));
        if ((pullX !== 0 || pullZ !== 0) && !this.isBlockedByAnyObstacle(agent.x + pullX, agent.z + pullZ, 0.35)) {
          agent.x += pullX;
          agent.z += pullZ;
          this.stuckTimers.set(agent.id, 0);
          return;
        }
        if (pullZ !== 0 && !this.isBlockedByAnyObstacle(agent.x, agent.z + pullZ, 0.35)) {
          agent.z += pullZ;
          this.stuckTimers.set(agent.id, 0);
          return;
        }
        if (stuckFor > 1.2 && !this.isBlockedByAnyObstacle(wpTarget.x, wpTarget.z, 0.35)) {
          agent.x = wpTarget.x;
          agent.z = wpTarget.z;
          this.stuckTimers.set(agent.id, 0);
        }
      }
    }
  }

  private updateWalking(agent: AmbientPedestrianAgent, wpTarget: Waypoint, dt: number): void {
    const rawDx = wpTarget.x - agent.x;
    const rawDz = wpTarget.z - agent.z;
    const distToTarget = Math.hypot(rawDx, rawDz);

    // Keep-right sub-lane offset along sidewalks & bridges so opposing walkers pass smoothly side-by-side
    let aimX = wpTarget.x;
    let aimZ = wpTarget.z;
    if (distToTarget > 1.1 && wpTarget.type === 'sidewalk') {
      const ux = rawDx / distToTarget;
      const uz = rawDz / distToTarget;
      const rightX = -uz;
      const rightZ = ux;
      const candX = wpTarget.x + rightX * 0.24;
      const candZ = wpTarget.z + rightZ * 0.24;
      if (!this.spatialIndex || !this.spatialIndex.isBlockedCircle(candX, candZ, 0.35)) {
        aimX = candX;
        aimZ = candZ;
      }
    }

    const dx = aimX - agent.x;
    const dz = aimZ - agent.z;
    const steeredYaw = this.computeHumanSteeredYaw(agent, Math.atan2(dx, dz));
    agent.yaw = this.lerpAngle(agent.yaw, steeredYaw, 10 * dt);

    if (distToTarget < 0.65) {
      const prev = agent.currentWaypoint;
      agent.previousWaypoint = prev;
      agent.currentWaypoint = agent.targetWaypoint;

      const reachedWp = CITY_PEDESTRIAN_WAYPOINTS[agent.currentWaypoint];
      const nextWp = this.pickNextWaypoint(agent.currentWaypoint, prev, agent.routineRole);
      const nextNode = CITY_PEDESTRIAN_WAYPOINTS[nextWp];
      const isAboutToCrossRoad =
        reachedWp.type === 'crosswalk' &&
        nextNode &&
        nextNode.type === 'crosswalk' &&
        Math.abs(nextNode.z - reachedWp.z) > 3.5;

      if (isAboutToCrossRoad) {
        agent.targetWaypoint = nextWp;
        agent.state = 'waiting';
        agent.waitTimer =
          WAIT_AT_CROSSWALK_MIN + Math.random() * (WAIT_AT_CROSSWALK_MAX - WAIT_AT_CROSSWALK_MIN);
        agent.targetSpeed = 0;
      } else if (
        reachedWp.type === 'building_entrance' ||
        reachedWp.type === 'bus_stop' ||
        reachedWp.type === 'plaza'
      ) {
        const isBusStopWaiter = reachedWp.type === 'bus_stop' && (agent.routineRole === 'bus_commuter' || Math.random() < 0.72);
        if (isBusStopWaiter || Math.random() < 0.42) {
          agent.state = 'idle';
          agent.idleTimer = isBusStopWaiter
            ? 6.5 + Math.random() * 8.5
            : IDLE_AT_POI_MIN + Math.random() * (IDLE_AT_POI_MAX - IDLE_AT_POI_MIN);
          agent.targetSpeed = 0;
          if (reachedWp.label) {
            agent.routineLabel =
              reachedWp.type === 'bus_stop'
                ? `Waiting for bus at ${reachedWp.label}`
                : `Visiting ${reachedWp.label}`;
          }
        } else {
          agent.targetWaypoint = nextWp;
        }
      } else {
        agent.targetWaypoint = nextWp;
      }
      return;
    }

    agent.targetSpeed = WALK_SPEED_BASE + Math.sin(agent.seed * 0.7) * 0.5 * WALK_SPEED_VARIANCE;
    agent.speed = this.lerp(agent.speed, agent.targetSpeed, 4.5 * dt);

    this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt, dt);
  }

  private isOnRoadAsphalt(x: number, z: number): boolean {
    const onGrand = Math.abs(z - 10) < 4.35 && Math.abs(x) <= 135;
    const onSouth = Math.abs(z - 54) < 4.95 && Math.abs(x) <= 135;
    const onNorthRing = Math.abs(z + 38) < 4.95 && (x <= 34 || x >= 90);
    return onGrand || onSouth || onNorthRing;
  }

  private findCrossPartner(wpIndex: number): number {
    const wp = CITY_PEDESTRIAN_WAYPOINTS[wpIndex];
    if (!wp) return wpIndex;
    for (const c of wp.connections) {
      const n = CITY_PEDESTRIAN_WAYPOINTS[c];
      if (n && n.type === 'crosswalk' && Math.abs(n.z - wp.z) > 3.5) {
        return c;
      }
    }
    return this.pickNextWaypoint(wpIndex, wpIndex);
  }

  private canCrossNow(wpCurrent: Waypoint, traffic: PedestrianTrafficContext): boolean {
    if (traffic.canPedestriansCross !== undefined) {
      if (!traffic.canPedestriansCross) return false;
    } else {
      const phase = getTrafficSignalPhase(this.simTimeSec);
      const safeBySignal = wpCurrent.crossAxis === 'ns' ? phase.ns === 'red' : phase.ew === 'red';
      if (!safeBySignal) return false;
    }

    if (traffic.vehicles && traffic.vehicles.length > 0) {
      for (const v of traffic.vehicles) {
        const distSq = (v.x - wpCurrent.x) ** 2 + (v.z - wpCurrent.z) ** 2;
        if (distSq < 11.5 * 11.5 && Math.abs(v.speed) > 0.35) {
          return false;
        }
      }
    }
    return true;
  }

  private updateWaiting(
    agent: AmbientPedestrianAgent,
    wpCurrent: Waypoint,
    dt: number,
    traffic: PedestrianTrafficContext,
  ): void {
    // Failsafe: never allow a pedestrian to stand waiting in the middle of road asphalt
    if (this.isOnRoadAsphalt(agent.x, agent.z)) {
      agent.state = 'crossing';
      agent.targetSpeed = WALK_SPEED_BASE * CROSSWALK_SPEED_MULT;
      return;
    }

    const crossPartner = this.findCrossPartner(agent.currentWaypoint);
    agent.targetWaypoint = crossPartner;
    const partnerWp = CITY_PEDESTRIAN_WAYPOINTS[crossPartner];
    if (partnerWp) {
      const targetYaw = Math.atan2(partnerWp.x - agent.x, partnerWp.z - agent.z);
      agent.yaw = this.lerpAngle(agent.yaw, targetYaw, 6 * dt);
    }

    agent.waitTimer -= dt;
    agent.speed = this.lerp(agent.speed, 0, 6 * dt);

    if (agent.waitTimer <= 0) {
      if (!this.canCrossNow(wpCurrent, traffic)) {
        agent.waitTimer = 0.25;
        return;
      }
      agent.state = 'crossing';
      agent.targetSpeed = WALK_SPEED_BASE * CROSSWALK_SPEED_MULT;
    }
  }

  private updateIdle(agent: AmbientPedestrianAgent, dt: number): void {
    agent.idleTimer -= dt;
    agent.speed = this.lerp(agent.speed, 0, 8 * dt);
    agent.yaw += Math.sin(agent.seed + agent.idleTimer * 0.5) * 0.25 * dt;

    if (agent.idleTimer <= 0) {
      agent.state = 'walking';
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, agent.previousWaypoint, agent.routineRole);
    }
  }

  private updateCrossing(agent: AmbientPedestrianAgent, wpTarget: Waypoint, dt: number): void {
    const dx = wpTarget.x - agent.x;
    const dz = wpTarget.z - agent.z;
    const distToTarget = Math.hypot(dx, dz);

    const targetYaw = this.computeHumanSteeredYaw(agent, Math.atan2(dx, dz));
    agent.yaw = this.lerpAngle(agent.yaw, targetYaw, 11 * dt);

    agent.targetSpeed = WALK_SPEED_BASE * CROSSWALK_SPEED_MULT;
    agent.speed = this.lerp(agent.speed, agent.targetSpeed, 6 * dt);

    this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt, dt);

    if (distToTarget < 0.65) {
      const prev = agent.currentWaypoint;
      agent.previousWaypoint = prev;
      agent.currentWaypoint = agent.targetWaypoint;
      agent.state = 'walking';
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, prev, agent.routineRole);
    }
  }

  private updateFleeing(agent: AmbientPedestrianAgent, dt: number): void {
    const dx = agent.x - this.playerPos.x;
    const dz = agent.z - this.playerPos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.01) {
      const fleeYaw = Math.atan2(dx, dz);
      agent.yaw = this.lerpAngle(agent.yaw, fleeYaw, 12 * dt);
      agent.targetSpeed = WALK_SPEED_BASE * FLEE_SPEED_MULT;
      agent.speed = this.lerp(agent.speed, agent.targetSpeed, 8 * dt);

      this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt, dt);
    }

    if (dist > 24) {
      let nearestIdx = agent.currentWaypoint;
      let nearestDist = Infinity;
      for (let i = 0; i < CITY_PEDESTRIAN_WAYPOINTS.length; i++) {
        const d = Math.hypot(CITY_PEDESTRIAN_WAYPOINTS[i].x - agent.x, CITY_PEDESTRIAN_WAYPOINTS[i].z - agent.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }
      agent.state = 'walking';
      agent.currentWaypoint = nearestIdx;
      agent.previousWaypoint = nearestIdx;
      agent.targetWaypoint = this.pickNextWaypoint(nearestIdx, -1, agent.routineRole);
    }
  }

  private applyPedestrianSeparation(dt: number): void {
    const list = Array.from(this.agents.values());
    const minSep = 0.78;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-4 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) * 0.55) * Math.min(1, Math.max(0.25, dt * 12));
          const nx = dx / d;
          const nz = dz / d;

          const aFixed = a.state === 'waiting' || a.state === 'injured';
          const bFixed = b.state === 'waiting' || b.state === 'injured';
          if (aFixed && bFixed) continue;

          if (aFixed && !bFixed) {
            this.advancePositionSafely(b, nx * push * 1.8, nz * push * 1.8, dt);
            continue;
          }
          if (bFixed && !aFixed) {
            this.advancePositionSafely(a, -nx * push * 1.8, -nz * push * 1.8, dt);
            continue;
          }

          const aFx = Math.sin(a.yaw);
          const aFz = Math.cos(a.yaw);
          const bFx = Math.sin(b.yaw);
          const bFz = Math.cos(b.yaw);
          const dotYaw = aFx * bFx + aFz * bFz;

          if (dotYaw < -0.2) {
            // Opposing walkers: sidestep each to their right shoulder so head-on bridge streams never deadlock
            const aRx = -aFz;
            const aRz = aFx;
            const bRx = -bFz;
            const bRz = bFx;
            const sidePush = push * 0.95;
            const backPush = push * 0.45;
            this.advancePositionSafely(a, -nx * backPush + aRx * sidePush, -nz * backPush + aRz * sidePush, dt);
            this.advancePositionSafely(b, nx * backPush + bRx * sidePush, nz * backPush + bRz * sidePush, dt);
          } else {
            // Same-direction or crossing: gentle lateral tangent avoids overtaking bottlenecks
            const tx = -nz;
            const tz = nx;
            const sideSign = (a.seed & 1) === 0 ? 1 : -1;
            const sidePush = push * 0.4 * sideSign;
            this.advancePositionSafely(a, -nx * push + tx * sidePush, -nz * push + tz * sidePush, dt);
            this.advancePositionSafely(b, nx * push - tx * sidePush, nz * push - tz * sidePush, dt);
          }
        }
      }
    }
  }

  public getRawAgents(): IterableIterator<AmbientPedestrianAgent> {
    return this.agents.values();
  }

  public getAgentById(id: string): AmbientPedestrianAgent | undefined {
    return this.agents.get(id);
  }

  public setAgentPosition(id: string, x: number, z: number): void {
    const a = this.agents.get(id);
    if (a) {
      a.x = x;
      a.z = z;
    }
  }

  public respawnAtHospitalOrReset(id: string): void {
    const a = this.agents.get(id);
    if (!a) return;
    a.state = 'walking';
    a.speed = 0;
  }

  public triggerFleeAt(sourceX: number, sourceZ: number, radius: number): void {
    for (const agent of this.agents.values()) {
      if (agent.state === 'fleeing') continue;
      const dx = agent.x - sourceX;
      const dz = agent.z - sourceZ;
      if (dx * dx + dz * dz < radius * radius) {
        agent.state = 'fleeing';
      }
    }
  }

  public getSnapshots(): AmbientPedestrianSnapshot[] {
    const result: AmbientPedestrianSnapshot[] = [];
    for (const agent of this.agents.values()) {
      result.push({ ...agent });
    }
    return result;
  }

  public getAgentCount(): number {
    return this.agents.size;
  }

  public reset(): void {
    this.agents.clear();
    this.stuckTimers.clear();
    this.progressWatch.clear();
    this.nextAgentId = 1;
    this.spawnTimer = 0;
    this.simTimeSec = 0;
    this.isInitialized = false;
  }

  private lerp(a: number, b: number, t: number): number {
    return a + (b - a) * Math.min(1, Math.max(0, t));
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, Math.max(0, t));
  }
}
