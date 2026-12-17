import {
  CANAL_BOUNDS,
  CitySpatialIndex,
  getTrafficSignalPhase,
} from './cityMapLayout';
import type { GameManager } from './Services';

export type AmbientPedestrianState = 'walking' | 'waiting' | 'idle' | 'crossing' | 'fleeing';

export interface Waypoint {
  x: number;
  z: number;
  connections: number[];
  type: 'sidewalk' | 'crosswalk' | 'plaza' | 'building_entrance' | 'bus_stop' | 'parked_vehicle';
  crossAxis?: 'ew' | 'ns';
}

export interface AmbientPedestrianAgent {
  id: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  targetSpeed: number;
  state: AmbientPedestrianState;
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
const SPAWN_DISTANCE_MIN = 18;
const SPAWN_DISTANCE_MAX = 115;
const DESPAWN_DISTANCE = 148;
const HARD_MAX_PEDESTRIANS = 48;
const CROSSWALK_SPEED_MULT = 1.32;
const FLEE_SPEED_MULT = 2.25;

function buildCityPedestrianGraph(): Waypoint[] {
  const nodes: Waypoint[] = [];
  const addNode = (
    x: number,
    z: number,
    type: Waypoint['type'] = 'sidewalk',
    crossAxis?: 'ew' | 'ns',
  ): number => {
    const idx = nodes.length;
    nodes.push({ x, z, connections: [], type, crossAxis });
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

  // Grand Avenue E-W (x from -96 across North Bridge 40..84 to 130)
  const grandXs = [-96, -70, -51, -41, -24, -10, 0, 10, 26, 36, 52, 62, 72, 88, 99, 114, 124];
  const grandNorth = grandXs.map((x) => {
    const onBridge = x > CANAL_BOUNDS.minX - 2 && x < CANAL_BOUNDS.maxX + 2;
    return addNode(x, onBridge ? 6.45 : 5.35, 'sidewalk');
  });
  const grandSouth = grandXs.map((x) => {
    const onBridge = x > CANAL_BOUNDS.minX - 2 && x < CANAL_BOUNDS.maxX + 2;
    return addNode(x, onBridge ? 13.55 : 14.65, 'sidewalk');
  });
  linkChain(grandNorth);
  linkChain(grandSouth);

  // Crosswalks spanning Grand Avenue (at key intersections & shops)
  const grandCrossIndices = [3, 5, 8, 14, 16]; // x = -41, -10, 26, 99, 124
  for (const idx of grandCrossIndices) {
    const cw = addNode(grandXs[idx], 10.0, 'crosswalk', 'ew');
    connect(grandNorth[idx], cw);
    connect(cw, grandSouth[idx]);
  }

  // South College Road E-W (z = 49.4 / 58.6, South Bridge x: 40..84)
  const southXs = [-96, -51, -41, -20, 10, 26, 36, 52, 62, 72, 88, 99, 124];
  const southNorth = southXs.map((x) => {
    const onBridge = x > CANAL_BOUNDS.minX - 2 && x < CANAL_BOUNDS.maxX + 2;
    return addNode(x, onBridge ? 50.45 : 49.35, 'sidewalk');
  });
  const southSouth = southXs.map((x) => {
    const onBridge = x > CANAL_BOUNDS.minX - 2 && x < CANAL_BOUNDS.maxX + 2;
    return addNode(x, onBridge ? 57.55 : 58.65, 'sidewalk');
  });
  linkChain(southNorth);
  linkChain(southSouth);

  // Crosswalks across South College Road
  for (const idx of [2, 5, 11, 12]) {
    const cw = addNode(southXs[idx], 54.0, 'crosswalk', 'ew');
    connect(southNorth[idx], cw);
    connect(cw, southSouth[idx]);
  }

  // North Ring Avenue West (-46..31) & East (94..128) at z = -33.4
  const nWestXs = [-41, -16, 12, 26];
  const northWest = nWestXs.map((x) => addNode(x, -33.4, 'sidewalk'));
  linkChain(northWest);

  const nEastXs = [88, 99, 124];
  const northEast = nEastXs.map((x) => addNode(x, -33.4, 'sidewalk'));
  linkChain(northEast);

  // North-South Avenue Sidewalks linking North Ring <-> Grand Ave <-> South College Rd
  // 1) RS Puram West Ave (west edge x = -51, east edge x = -41)
  const nsRsMidNorth = addNode(-41, -14, 'sidewalk');
  connect(northWest[0], nsRsMidNorth);
  connect(nsRsMidNorth, grandNorth[3]);
  const nsRsMidSouth = addNode(-41, 32, 'sidewalk');
  connect(grandSouth[3], nsRsMidSouth);
  connect(nsRsMidSouth, southNorth[2]);

  // 2) Canal West Promenade (x = 26)
  const nsCanMidNorth = addNode(26, -14, 'sidewalk');
  connect(northWest[3], nsCanMidNorth);
  connect(nsCanMidNorth, grandNorth[8]);
  const nsCanMidSouth = addNode(26, 32, 'sidewalk');
  connect(grandSouth[8], nsCanMidSouth);
  connect(nsCanMidSouth, southNorth[5]);

  // 3) Downtown Plaza Promenade (x = 88)
  const nsDtMidNorth = addNode(88, -14, 'sidewalk');
  connect(northEast[0], nsDtMidNorth);
  connect(nsDtMidNorth, grandNorth[13]);
  const nsDtMidSouth = addNode(88, 32, 'sidewalk');
  connect(grandSouth[13], nsDtMidSouth);
  connect(nsDtMidSouth, southNorth[10]);

  // 4) Transport Hub East Avenue (x = 124)
  const nsTrMidNorth = addNode(124, -14, 'sidewalk');
  connect(northEast[2], nsTrMidNorth);
  connect(nsTrMidNorth, grandNorth[16]);
  const nsTrMidSouth = addNode(124, 32, 'sidewalk');
  connect(grandSouth[16], nsTrMidSouth);
  connect(nsTrMidSouth, southNorth[12]);

  // City POIs: Chai Empire Patio, Civic Bookshop, Medicals, Bus Stop, College Archway, Downtown Plaza
  const chaiFront = addNode(0, 4.1, 'plaza');
  connect(grandNorth[6], chaiFront);

  const booksFront = addNode(-24, 3.3, 'building_entrance');
  connect(grandNorth[4], booksFront);

  const medicalsFront = addNode(26, 16.3, 'building_entrance');
  connect(grandSouth[8], medicalsFront);

  const busStop = addNode(-23.5, 16.0, 'bus_stop');
  connect(grandSouth[4], busStop);

  const collegeGate = addNode(-20, 61.5, 'plaza');
  connect(southSouth[3], collegeGate);

  const downtownPlaza = addNode(104, 17.0, 'plaza');
  connect(grandSouth[14], downtownPlaza);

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

export class AmbientPedestrianSystem {
  private readonly gm: GameManager;
  private readonly agents = new Map<string, AmbientPedestrianAgent>();
  private spatialIndex: CitySpatialIndex | null = null;
  private nextAgentId = 1;
  private spawnTimer = 0;
  private simTimeSec = 0;
  private maxPedestriansCap = 24;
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
    const initialCount = Math.min(this.maxPedestriansCap, 14);
    for (let i = 0; i < initialCount; i++) {
      this.trySpawnPedestrian();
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
    const nextWp = this.pickNextWaypoint(safeIdx, -1);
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
      modelKey: PEDESTRIAN_MODELS[seed % PEDESTRIAN_MODELS.length],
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
    this.playerPos.x = playerX;
    this.playerPos.z = playerZ;
    this.playerYaw = playerYaw;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 2.0 + Math.random() * 2.5;
      this.trySpawnPedestrian();
    }

    const toRemove: string[] = [];
    for (const [id, agent] of this.agents.entries()) {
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
    }

    this.applyPedestrianSeparation(dt);
  }

  private trySpawnPedestrian(): void {
    if (this.agents.size >= this.maxPedestriansCap) return;

    const spawnWpIdx = this.pickSpawnWaypoint();
    if (spawnWpIdx === -1) return;

    const wp = CITY_PEDESTRIAN_WAYPOINTS[spawnWpIdx];
    const seed = this.nextAgentId++;
    const nextWp = this.pickNextWaypoint(spawnWpIdx, -1);
    const targetWp = CITY_PEDESTRIAN_WAYPOINTS[nextWp];
    const dx = targetWp.x - wp.x;
    const dz = targetWp.z - wp.z;

    let sx = wp.x + (Math.random() - 0.5) * 0.9;
    let sz = wp.z + (Math.random() - 0.5) * 0.9;
    if (this.spatialIndex && this.spatialIndex.isBlockedCircle(sx, sz, 0.35)) {
      sx = wp.x;
      sz = wp.z;
    }

    const agent: AmbientPedestrianAgent = {
      id: `ambient_${seed}`,
      x: sx,
      z: sz,
      yaw: Math.atan2(dx, dz),
      speed: 0,
      targetSpeed: WALK_SPEED_BASE + (Math.random() - 0.5) * WALK_SPEED_VARIANCE,
      state: 'walking',
      modelKey: PEDESTRIAN_MODELS[Math.floor(Math.random() * PEDESTRIAN_MODELS.length)],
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
      idleTimer: 0,
      seed,
      distanceToPlayer: 0,
      lodLevel: 0,
    };

    this.agents.set(agent.id, agent);
  }

  private pickSpawnWaypoint(): number {
    const candidates: number[] = [];
    for (let i = 0; i < CITY_PEDESTRIAN_WAYPOINTS.length; i++) {
      const wp = CITY_PEDESTRIAN_WAYPOINTS[i];
      if (wp.type === 'crosswalk') continue;
      const dist = Math.hypot(wp.x - this.playerPos.x, wp.z - this.playerPos.z);
      if (dist >= SPAWN_DISTANCE_MIN && dist <= SPAWN_DISTANCE_MAX) {
        candidates.push(i);
      }
    }
    if (candidates.length === 0) return -1;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private pickNextWaypoint(current: number, previous: number): number {
    const wp = CITY_PEDESTRIAN_WAYPOINTS[current];
    if (!wp || wp.connections.length === 0) return current;
    const valid = wp.connections.filter((c) => c !== previous);
    const pool = valid.length > 0 ? valid : wp.connections;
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
        break;
      case 'waiting':
        this.updateWaiting(agent, wpCurrent, dt, traffic);
        break;
      case 'idle':
        this.updateIdle(agent, dt);
        break;
      case 'crossing':
        this.updateCrossing(agent, wpTarget, dt);
        break;
      case 'fleeing':
        this.updateFleeing(agent, dt);
        break;
    }

    if (agent.speed > 0.1) {
      agent.walkCycle += agent.speed * dt * 2.6;
    }
  }

  private advancePositionSafely(agent: AmbientPedestrianAgent, stepX: number, stepZ: number): void {
    const nextX = agent.x + stepX;
    const nextZ = agent.z + stepZ;
    if (!this.spatialIndex) {
      agent.x = nextX;
      agent.z = nextZ;
      return;
    }
    if (!this.spatialIndex.isBlockedCircle(nextX, nextZ, 0.35)) {
      agent.x = nextX;
      agent.z = nextZ;
      return;
    }
    if (!this.spatialIndex.isBlockedCircle(nextX, agent.z, 0.35)) {
      agent.x = nextX;
    } else if (!this.spatialIndex.isBlockedCircle(agent.x, nextZ, 0.35)) {
      agent.z = nextZ;
    } else {
      agent.yaw += Math.PI * 0.45;
    }
  }

  private updateWalking(agent: AmbientPedestrianAgent, wpTarget: Waypoint, dt: number): void {
    const dx = wpTarget.x - agent.x;
    const dz = wpTarget.z - agent.z;
    const distToTarget = Math.hypot(dx, dz);

    const targetYaw = Math.atan2(dx, dz);
    agent.yaw = this.lerpAngle(agent.yaw, targetYaw, 8 * dt);

    if (distToTarget < 0.65) {
      const prev = agent.currentWaypoint;
      agent.previousWaypoint = prev;
      agent.currentWaypoint = agent.targetWaypoint;

      const reachedWp = CITY_PEDESTRIAN_WAYPOINTS[agent.currentWaypoint];
      if (reachedWp.type === 'crosswalk') {
        agent.state = 'waiting';
        agent.waitTimer =
          WAIT_AT_CROSSWALK_MIN + Math.random() * (WAIT_AT_CROSSWALK_MAX - WAIT_AT_CROSSWALK_MIN);
        agent.targetSpeed = 0;
      } else if (
        reachedWp.type === 'building_entrance' ||
        reachedWp.type === 'bus_stop' ||
        reachedWp.type === 'plaza'
      ) {
        if (Math.random() < 0.35) {
          agent.state = 'idle';
          agent.idleTimer = IDLE_AT_POI_MIN + Math.random() * (IDLE_AT_POI_MAX - IDLE_AT_POI_MIN);
          agent.targetSpeed = 0;
        } else {
          agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, prev);
        }
      } else {
        agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, prev);
      }
      return;
    }

    agent.targetSpeed = WALK_SPEED_BASE + Math.sin(agent.seed * 0.7) * 0.5 * WALK_SPEED_VARIANCE;
    agent.speed = this.lerp(agent.speed, agent.targetSpeed, 4.5 * dt);

    this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt);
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
    agent.waitTimer -= dt;
    agent.speed = this.lerp(agent.speed, 0, 6 * dt);

    if (agent.waitTimer <= 0) {
      if (!this.canCrossNow(wpCurrent, traffic)) {
        agent.waitTimer = 0.25;
        return;
      }
      agent.state = 'crossing';
      agent.targetSpeed = WALK_SPEED_BASE * CROSSWALK_SPEED_MULT;
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, agent.previousWaypoint);
    }
  }

  private updateIdle(agent: AmbientPedestrianAgent, dt: number): void {
    agent.idleTimer -= dt;
    agent.speed = this.lerp(agent.speed, 0, 8 * dt);
    agent.yaw += Math.sin(agent.seed + agent.idleTimer * 0.5) * 0.25 * dt;

    if (agent.idleTimer <= 0) {
      agent.state = 'walking';
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, agent.previousWaypoint);
    }
  }

  private updateCrossing(agent: AmbientPedestrianAgent, wpTarget: Waypoint, dt: number): void {
    const dx = wpTarget.x - agent.x;
    const dz = wpTarget.z - agent.z;
    const distToTarget = Math.hypot(dx, dz);

    const targetYaw = Math.atan2(dx, dz);
    agent.yaw = this.lerpAngle(agent.yaw, targetYaw, 10 * dt);

    agent.targetSpeed = WALK_SPEED_BASE * CROSSWALK_SPEED_MULT;
    agent.speed = this.lerp(agent.speed, agent.targetSpeed, 6 * dt);

    this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt);

    if (distToTarget < 0.65) {
      const prev = agent.currentWaypoint;
      agent.previousWaypoint = prev;
      agent.currentWaypoint = agent.targetWaypoint;
      agent.state = 'walking';
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, prev);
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

      this.advancePositionSafely(agent, Math.sin(agent.yaw) * agent.speed * dt, Math.cos(agent.yaw) * agent.speed * dt);
    }

    if (dist > 24) {
      agent.state = 'walking';
      agent.targetWaypoint = this.pickNextWaypoint(agent.currentWaypoint, -1);
    }
  }

  private applyPedestrianSeparation(dt: number): void {
    const list = Array.from(this.agents.values());
    const minSep = 0.85;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state === 'waiting') continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-4 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) * 0.5) * Math.min(1, dt * 8);
          const nx = dx / d;
          const nz = dz / d;
          this.advancePositionSafely(a, -nx * push, -nz * push);
          this.advancePositionSafely(b, nx * push, nz * push);
        }
      }
    }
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
