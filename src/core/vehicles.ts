import {
  CITY_INTERSECTIONS,
  getTrafficSignalPhase,
} from './cityMapLayout';
import {
  OPEN_WORLD_BOUNDS,
  resolveCircleVsAabb,
  type AabbCollider,
  type WorldWalkBounds,
} from './playerController';

export type VehicleKind = 'auto' | 'scooter' | 'cycle' | 'mini_truck' | 'city_bus';

export interface VehiclePhysicsSpec {
  kind: VehicleKind;
  displayName: string;
  maxForwardSpeed: number; // m/s
  maxReverseSpeed: number; // m/s
  accel: number; // m/s^2
  brakeDecel: number; // m/s^2
  coastDrag: number; // 1/s
  turnRate: number; // rad/s
  collisionRadius: number; // meters
  eyeOffset: { x: number; y: number; z: number };
  chaseDistance: number;
  chaseHeight: number;
}

export const VEHICLE_HALF_EXTENTS: Record<VehicleKind, { hw: number; hl: number }> = {
  auto: { hw: 0.72, hl: 1.24 },
  scooter: { hw: 0.44, hl: 0.88 },
  cycle: { hw: 0.32, hl: 0.92 },
  mini_truck: { hw: 0.98, hl: 2.15 },
  city_bus: { hw: 1.22, hl: 4.15 },
};

/**
 * Resolves a world-space circle (e.g., player on foot or another vehicle) against a rotated
 * drivable vehicle's oriented bounding box so vehicles feel solid from all sides.
 */
export function resolveCircleVsVehicleObb(
  x: number,
  z: number,
  radius: number,
  veh: Pick<DrivableVehicleState, 'x' | 'z' | 'yaw' | 'kind'>,
): { x: number; z: number; collided: boolean } {
  const ext = VEHICLE_HALF_EXTENTS[veh.kind];
  const fwdX = Math.sin(veh.yaw);
  const fwdZ = Math.cos(veh.yaw);
  const rightX = Math.cos(veh.yaw);
  const rightZ = -Math.sin(veh.yaw);
  const dx = x - veh.x;
  const dz = z - veh.z;
  const lx = dx * rightX + dz * rightZ;
  const lz = dx * fwdX + dz * fwdZ;

  const res = resolveCircleVsAabb(lx, lz, radius, {
    minX: -ext.hw,
    maxX: ext.hw,
    minZ: -ext.hl,
    maxZ: ext.hl,
  });
  if (!res.collided) {
    return { x, z, collided: false };
  }
  return {
    x: veh.x + res.x * rightX + res.z * fwdX,
    z: veh.z + res.x * rightZ + res.z * fwdZ,
    collided: true,
  };
}

export const VEHICLE_SPECS: Record<VehicleKind, VehiclePhysicsSpec> = {
  auto: {
    kind: 'auto',
    displayName: 'Kovai Auto-Rickshaw',
    maxForwardSpeed: 16.5,
    maxReverseSpeed: 5.5,
    accel: 11.0,
    brakeDecel: 20.0,
    coastDrag: 2.6,
    turnRate: 2.2,
    collisionRadius: 0.92,
    eyeOffset: { x: 0, y: 1.28, z: 0.18 },
    chaseDistance: 5.1,
    chaseHeight: 2.45,
  },
  scooter: {
    kind: 'scooter',
    displayName: 'Vespa Scooter',
    maxForwardSpeed: 19.0,
    maxReverseSpeed: 3.8,
    accel: 13.5,
    brakeDecel: 22.0,
    coastDrag: 2.9,
    turnRate: 2.65,
    collisionRadius: 0.62,
    eyeOffset: { x: 0, y: 1.28, z: -0.16 },
    chaseDistance: 4.1,
    chaseHeight: 2.05,
  },
  cycle: {
    kind: 'cycle',
    displayName: 'Roadster Bicycle',
    maxForwardSpeed: 9.8,
    maxReverseSpeed: 2.6,
    accel: 7.8,
    brakeDecel: 15.0,
    coastDrag: 2.1,
    turnRate: 2.85,
    collisionRadius: 0.54,
    eyeOffset: { x: 0, y: 1.32, z: -0.18 },
    chaseDistance: 3.7,
    chaseHeight: 1.9,
  },
  mini_truck: {
    kind: 'mini_truck',
    displayName: 'Kovai Ace Mini-Truck',
    maxForwardSpeed: 15.2,
    maxReverseSpeed: 5.0,
    accel: 9.2,
    brakeDecel: 18.0,
    coastDrag: 2.3,
    turnRate: 1.85,
    collisionRadius: 1.38,
    eyeOffset: { x: -0.42, y: 1.58, z: 0.96 },
    chaseDistance: 6.4,
    chaseHeight: 3.1,
  },
  city_bus: {
    kind: 'city_bus',
    displayName: 'Kovai Town Bus',
    maxForwardSpeed: 13.6,
    maxReverseSpeed: 4.2,
    accel: 6.8,
    brakeDecel: 16.0,
    coastDrag: 2.0,
    turnRate: 1.35,
    collisionRadius: 2.15,
    eyeOffset: { x: -0.68, y: 2.05, z: 2.15 },
    chaseDistance: 9.2,
    chaseHeight: 4.1,
  },
};

export interface TrafficPoint {
  x: number;
  z: number;
}

// Connected closed traffic loops matching CITY_ROADS lanes and both Kovai Canal Bridges
const TRAFFIC_LOOPS: readonly (readonly TrafficPoint[])[] = [
  // Loop 0 (Inner/Eastbound Grand Ave z=8.45 -> Transport East Ave x=129.55 -> South College Rd z=55.55 -> RS Puram West x=-44.45)
  [
    { x: -44.45, z: 8.45 },
    { x: 129.55, z: 8.45 },
    { x: 129.55, z: 55.55 },
    { x: -44.45, z: 55.55 },
  ],
  // Loop 1 (Clockwise ring: RS Puram Southbound x=-47.55 -> South College Rd z=52.45 -> Downtown Northbound x=95.55 -> Grand Ave Westbound z=11.45)
  [
    { x: -47.55, z: 11.45 },
    { x: -47.55, z: 52.45 },
    { x: 95.55, z: 52.45 },
    { x: 95.55, z: 11.45 },
  ],
];

export interface DrivableVehicleState {
  id: string;
  label: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number; // 0 = facing +Z
  speed: number; // signed forward speed m/s
  steerInput: number; // -1..1 smoothed
  leanAngle: number; // roll for 2-wheelers
  wheelSpin: number;
  pedalPhase: number;
  brakeLightOn: boolean;
  occupiedByPlayer: boolean;
  hasNpcDriver: boolean;
  npcDriverModel: string;
  isTraffic: boolean;
  trafficRouteIdx: number;
  trafficTargetWaypointIdx: number;
  trafficLaneZ: number;
  trafficDir: 1 | -1;
  trafficCruiseSpeed: number;
  bodyColorHex: number;
  radius: number;
}

export interface VehicleControlInput {
  throttle: number; // -1..1 (W/S)
  steer: number; // -1..1 (A=-1 left, D=+1 right)
  brake: boolean;
  boost: boolean;
  dt: number;
}

export interface VehicleCollisionQuery {
  bounds?: WorldWalkBounds;
  colliders: readonly AabbCollider[];
  isBlockedAt?: (x: number, z: number, radius: number) => boolean;
  sampleGroundY?: (x: number, z: number) => number;
  simTimeSec?: number;
  pedestrians?: readonly { x: number; z: number }[];
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, Math.max(0, t));
}

export class DrivableVehicleSystem {
  private readonly vehicles = new Map<string, DrivableVehicleState>();
  private activeVehicleId: string | null = null;
  private simTimeSec = 0;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.vehicles.clear();
    this.activeVehicleId = null;
    this.simTimeSec = 0;

    // 1. Parked Player & Neighborhood Vehicles around the Chai Shop & Open World
    const parkedConfigs: Array<{
      id: string;
      label: string;
      kind: VehicleKind;
      x: number;
      z: number;
      yaw: number;
      colorHex: number;
    }> = [
      {
        id: 'veh_shop_auto',
        label: 'Chai Shop Auto-Rickshaw',
        kind: 'auto',
        x: -12.4,
        z: 6.15,
        yaw: Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_shop_scooter',
        label: 'Kovai Vespa Scooter',
        kind: 'scooter',
        x: -14.8,
        z: 5.55,
        yaw: -Math.PI / 2,
        colorHex: 0x2a668a,
      },
      {
        id: 'veh_shop_cycle',
        label: 'Shop Roadster Bicycle',
        kind: 'cycle',
        x: 10.8,
        z: 5.45,
        yaw: -0.52,
        colorHex: 0x265c42,
      },
      {
        id: 'veh_kirana_auto',
        label: 'Kovai Mandi Cargo Auto',
        kind: 'auto',
        x: -18.8,
        z: 6.15,
        yaw: Math.PI / 2,
        colorHex: 0xdca11d,
      },
      {
        id: 'veh_dairy_scooter',
        label: 'Nilgiri Dairy Vespa',
        kind: 'scooter',
        x: 18.2,
        z: 5.65,
        yaw: -Math.PI / 2,
        colorHex: 0xb3432b,
      },
      {
        id: 'veh_bridge_cycle',
        label: 'Canal Avenue Bicycle',
        kind: 'cycle',
        x: 38.5,
        z: 6.4,
        yaw: Math.PI / 2,
        colorHex: 0x3b6c8c,
      },
      {
        id: 'veh_depot_truck',
        label: 'Wholesale Supply Mini-Truck',
        kind: 'mini_truck',
        x: 103.5,
        z: 13.6,
        yaw: -Math.PI / 2,
        colorHex: 0x396b88,
      },
      {
        id: 'veh_warehouse_truck',
        label: 'Coimbatore Tea Warehouse Truck',
        kind: 'mini_truck',
        x: -66.0,
        z: 6.15,
        yaw: Math.PI / 2,
        colorHex: 0xd17e2a,
      },
      {
        id: 'veh_bus_bay',
        label: 'Coimbatore Express Town Bus',
        kind: 'city_bus',
        x: -57.5,
        z: 13.5,
        yaw: Math.PI / 2,
        colorHex: 0x25725a,
      },
      {
        id: 'veh_downtown_auto',
        label: 'Downtown Plaza Auto-Rickshaw',
        kind: 'auto',
        x: 99.5,
        z: 6.15,
        yaw: -Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_downtown_scooter',
        label: 'City Center Vespa',
        kind: 'scooter',
        x: 107.2,
        z: 13.8,
        yaw: Math.PI,
        colorHex: 0x2b7566,
      },
    ];

    for (const p of parkedConfigs) {
      this.vehicles.set(p.id, {
        id: p.id,
        label: p.label,
        kind: p.kind,
        x: p.x,
        y: -0.02,
        z: p.z,
        yaw: p.yaw,
        speed: 0,
        steerInput: 0,
        leanAngle: 0,
        wheelSpin: 0,
        pedalPhase: 0,
        brakeLightOn: false,
        occupiedByPlayer: false,
        hasNpcDriver: false,
        npcDriverModel: 'man_casual',
        isTraffic: false,
        trafficRouteIdx: 0,
        trafficTargetWaypointIdx: 0,
        trafficLaneZ: p.z,
        trafficDir: 1,
        trafficCruiseSpeed: 0,
        bodyColorHex: p.colorHex,
        radius: VEHICLE_SPECS[p.kind].collisionRadius,
      });
    }

    // 2. Connected-Route City Traffic (Autos, Scooters, Bicycles, Mini-Trucks, Town Bus)
    const trafficConfigs: Array<{
      id: string;
      label: string;
      kind: VehicleKind;
      routeIdx: number;
      targetWp: number;
      x: number;
      z: number;
      speed: number;
      driver: string;
      colorHex: number;
    }> = [
      {
        id: 'traffic_auto_1',
        label: 'Street Auto-Rickshaw #1',
        kind: 'auto',
        routeIdx: 0,
        targetWp: 1,
        x: -22,
        z: 8.45,
        speed: 5.0,
        driver: 'man_kurta',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_scooter_1',
        label: 'Street Vespa Scooter #1',
        kind: 'scooter',
        routeIdx: 0,
        targetWp: 1,
        x: 12,
        z: 8.45,
        speed: 6.2,
        driver: 'man_sunglasses',
        colorHex: 0x2d698f,
      },
      {
        id: 'traffic_truck_1',
        label: 'Market Cargo Mini-Truck',
        kind: 'mini_truck',
        routeIdx: 0,
        targetWp: 1,
        x: -36,
        z: 8.45,
        speed: 4.8,
        driver: 'man_shaven',
        colorHex: 0xd17e2a,
      },
      {
        id: 'traffic_bus_1',
        label: 'Kovai Town Bus #42',
        kind: 'city_bus',
        routeIdx: 1,
        targetWp: 0,
        x: 56,
        z: 11.45,
        speed: 4.6,
        driver: 'man_kurta_2',
        colorHex: 0x1e6b54,
      },
      {
        id: 'traffic_auto_2',
        label: 'Street Auto-Rickshaw #2',
        kind: 'auto',
        routeIdx: 1,
        targetWp: 0,
        x: 20,
        z: 11.45,
        speed: 5.1,
        driver: 'man_casual',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_scooter_2',
        label: 'Street Vespa Scooter #2',
        kind: 'scooter',
        routeIdx: 1,
        targetWp: 2,
        x: 10,
        z: 52.45,
        speed: 6.4,
        driver: 'office_woman',
        colorHex: 0x7b3f61,
      },
      {
        id: 'traffic_cycle_1',
        label: 'Street Roadster Bicycle',
        kind: 'cycle',
        routeIdx: 0,
        targetWp: 1,
        x: -4,
        z: 8.45,
        speed: 3.1,
        driver: 'teenager',
        colorHex: 0x2f6b4e,
      },
    ];

    for (const t of trafficConfigs) {
      const route = TRAFFIC_LOOPS[t.routeIdx];
      const wp = route[t.targetWp % route.length];
      const yaw = Math.atan2(wp.x - t.x, wp.z - t.z);
      this.vehicles.set(t.id, {
        id: t.id,
        label: t.label,
        kind: t.kind,
        x: t.x,
        y: -0.02,
        z: t.z,
        yaw,
        speed: t.speed,
        steerInput: 0,
        leanAngle: 0,
        wheelSpin: 0,
        pedalPhase: Math.abs(t.x) * 0.6,
        brakeLightOn: false,
        occupiedByPlayer: false,
        hasNpcDriver: true,
        npcDriverModel: t.driver,
        isTraffic: true,
        trafficRouteIdx: t.routeIdx,
        trafficTargetWaypointIdx: t.targetWp,
        trafficLaneZ: t.z,
        trafficDir: Math.sin(yaw) >= 0 ? 1 : -1,
        trafficCruiseSpeed: t.speed,
        bodyColorHex: t.colorHex,
        radius: VEHICLE_SPECS[t.kind].collisionRadius,
      });
    }
  }

  public spawnTrafficAtRoutePoint(
    id: string,
    x: number,
    z: number,
    routeIdx: number,
    kind: VehicleKind,
    cruiseSpeed: number,
  ): DrivableVehicleState {
    const safeRouteIdx = ((routeIdx % TRAFFIC_LOOPS.length) + TRAFFIC_LOOPS.length) % TRAFFIC_LOOPS.length;
    const route = TRAFFIC_LOOPS[safeRouteIdx];
    const targetWp = 1 % route.length;
    const wp = route[targetWp];
    const yaw = Math.atan2(wp.x - x, wp.z - z);
    const v: DrivableVehicleState = {
      id,
      label: VEHICLE_SPECS[kind].displayName,
      kind,
      x,
      y: -0.02,
      z,
      yaw,
      speed: cruiseSpeed,
      steerInput: 0,
      leanAngle: 0,
      wheelSpin: 0,
      pedalPhase: 0,
      brakeLightOn: false,
      occupiedByPlayer: false,
      hasNpcDriver: true,
      npcDriverModel: 'man_kurta',
      isTraffic: true,
      trafficRouteIdx: safeRouteIdx,
      trafficTargetWaypointIdx: targetWp,
      trafficLaneZ: z,
      trafficDir: 1,
      trafficCruiseSpeed: cruiseSpeed,
      bodyColorHex: 0x2f6b54,
      radius: VEHICLE_SPECS[kind].collisionRadius,
    };
    this.vehicles.set(id, v);
    return v;
  }

  public triggerHorn(
    fallbackX?: number,
    fallbackZ?: number,
  ): { active: boolean; x: number; z: number; radius: number } {
    const active = this.getActiveVehicle();
    if (!active) {
      return { active: false, x: fallbackX ?? 0, z: fallbackZ ?? 0, radius: 0 };
    }
    return { active: true, x: active.x, z: active.z, radius: 18 };
  }

  public getAllVehicles(): DrivableVehicleState[] {
    return Array.from(this.vehicles.values());
  }

  public getVehicle(id: string): DrivableVehicleState | null {
    return this.vehicles.get(id) ?? null;
  }

  public getActiveVehicle(): DrivableVehicleState | null {
    if (!this.activeVehicleId) return null;
    return this.vehicles.get(this.activeVehicleId) ?? null;
  }

  public isDriving(): boolean {
    return this.activeVehicleId !== null;
  }

  public enterVehicle(vehicleId: string): { ok: boolean; vehicle: DrivableVehicleState | null; message: string } {
    if (this.activeVehicleId) {
      return { ok: false, vehicle: this.getActiveVehicle(), message: 'Exit your current vehicle first.' };
    }
    const v = this.vehicles.get(vehicleId);
    if (!v) {
      return { ok: false, vehicle: null, message: 'Vehicle not found.' };
    }
    v.occupiedByPlayer = true;
    v.hasNpcDriver = false;
    v.isTraffic = false;
    v.speed = 0;
    v.brakeLightOn = false;
    this.activeVehicleId = v.id;
    return {
      ok: true,
      vehicle: v,
      message: `Driving ${v.label} — W/S Drive · A/D Steer · Space Brake · X Horn · Z Camera · E Exit`,
    };
  }

  public exitVehicle(
    collision?: VehicleCollisionQuery,
  ): { ok: boolean; exitX: number; exitZ: number; yaw: number; vehicleLabel: string } {
    const v = this.getActiveVehicle();
    if (!v) {
      return { ok: false, exitX: 0, exitZ: 6.5, yaw: 0, vehicleLabel: '' };
    }

    const spec = VEHICLE_SPECS[v.kind];
    const sideDist = spec.collisionRadius + 0.72;
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);

    const candidates: [number, number][] = [
      [v.x - rightX * sideDist, v.z - rightZ * sideDist],
      [v.x + rightX * sideDist, v.z + rightZ * sideDist],
      [v.x - fwdX * (sideDist + 0.4), v.z - fwdZ * (sideDist + 0.4)],
      [v.x + fwdX * (sideDist + 0.4), v.z + fwdZ * (sideDist + 0.4)],
    ];

    let exitX = candidates[0][0];
    let exitZ = candidates[0][1];
    if (collision) {
      for (const [cx, cz] of candidates) {
        if (!this.isPointColliding(cx, cz, 0.34, collision, v.id)) {
          exitX = cx;
          exitZ = cz;
          break;
        }
      }
    }

    v.occupiedByPlayer = false;
    v.speed = 0;
    v.leanAngle = 0;
    v.brakeLightOn = false;
    const label = v.label;
    this.activeVehicleId = null;

    return {
      ok: true,
      exitX,
      exitZ,
      yaw: v.yaw + Math.PI,
      vehicleLabel: label,
    };
  }

  private isPointColliding(
    x: number,
    z: number,
    radius: number,
    collision: VehicleCollisionQuery,
    ignoreVehicleId?: string,
  ): boolean {
    const bounds = collision.bounds ?? OPEN_WORLD_BOUNDS;
    if (x < bounds.minX + radius || x > bounds.maxX - radius || z < bounds.minZ + radius || z > bounds.maxZ - radius) {
      return true;
    }
    if (collision.isBlockedAt?.(x, z, radius)) return true;
    for (let i = 0; i < collision.colliders.length; i++) {
      if (resolveCircleVsAabb(x, z, radius, collision.colliders[i]).collided) return true;
    }
    for (const other of this.vehicles.values()) {
      if (other.id === ignoreVehicleId) continue;
      if (resolveCircleVsVehicleObb(x, z, radius, other).collided) return true;
    }
    return false;
  }

  private computeTrafficDesiredSpeed(
    v: DrivableVehicleState,
    fwdX: number,
    fwdZ: number,
    signalTimeSec: number,
    pedestrians: readonly { x: number; z: number }[] | undefined,
  ): number {
    let desired = v.trafficCruiseSpeed;
    const isEw = Math.abs(fwdX) >= Math.abs(fwdZ);
    const phase = getTrafficSignalPhase(signalTimeSec);
    const signalState = isEw ? phase.ew : phase.ns;

    // 1. Intersection Traffic Light Check
    if (signalState !== 'green') {
      const stopMin = 2.6;
      const stopMax = 9.5 + v.radius;
      for (const inter of CITY_INTERSECTIONS) {
        if (!inter.hasSignal) continue;
        const dx = inter.x - v.x;
        const dz = inter.z - v.z;
        const along = dx * fwdX + dz * fwdZ;
        if (along > stopMin && along < stopMax) {
          const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
          if (lateral < 4.4) {
            desired = 0;
            break;
          }
        }
      }
    }

    // 2. Yield to Crosswalk / Street Pedestrians Ahead (lane-width check so sidewalk walkers don't stall buses)
    if (desired > 0 && pedestrians && pedestrians.length > 0) {
      const lookAhead = 7.5 + v.radius;
      const laneHalfWidth = Math.min(2.25, v.radius + 0.65);
      for (const p of pedestrians) {
        const dx = p.x - v.x;
        const dz = p.z - v.z;
        const along = dx * fwdX + dz * fwdZ;
        if (along > 0.4 && along < lookAhead) {
          const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
          if (lateral < laneHalfWidth) {
            desired = 0;
            break;
          }
        }
      }
    }

    // 3. Lead-Vehicle Following / Safe Braking Gap (only yield to vehicles blocking this driving lane)
    if (desired > 0) {
      for (const other of this.vehicles.values()) {
        if (other.id === v.id) continue;
        const dx = other.x - v.x;
        const dz = other.z - v.z;
        const along = dx * fwdX + dz * fwdZ;
        const minGap = v.radius + other.radius + 4.8;
        if (along > 0.2 && along < minGap) {
          const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
          const laneTol = other.isTraffic || other.occupiedByPlayer
            ? Math.min(2.05, (v.radius + other.radius) * 0.72)
            : 1.35;
          if (lateral < laneTol) {
            desired = 0;
            break;
          }
        }
      }
    }

    return desired;
  }

  public update(
    dt: number,
    playerInput: VehicleControlInput | null,
    collision: VehicleCollisionQuery,
  ): void {
    const stepDt = Math.max(0.001, Math.min(dt, 0.08));
    this.simTimeSec = collision.simTimeSec ?? (this.simTimeSec + stepDt);
    const bounds = collision.bounds ?? OPEN_WORLD_BOUNDS;

    for (const v of this.vehicles.values()) {
      if (v.occupiedByPlayer && playerInput) {
        const spec = VEHICLE_SPECS[v.kind];
        const topSpeed = spec.maxForwardSpeed * (playerInput.boost ? 1.18 : 1.0);
        const throttle = Math.max(-1, Math.min(1, playerInput.throttle));
        const steerTarget = Math.max(-1, Math.min(1, playerInput.steer));
        v.steerInput += (steerTarget - v.steerInput) * Math.min(1, 10 * stepDt);

        if (playerInput.brake) {
          const decel = spec.brakeDecel * stepDt;
          if (Math.abs(v.speed) <= decel) v.speed = 0;
          else v.speed -= Math.sign(v.speed) * decel;
          v.brakeLightOn = true;
        } else if (Math.abs(throttle) > 0.02) {
          v.brakeLightOn = throttle < 0;
          if (throttle > 0) {
            if (v.speed < 0) v.speed += spec.brakeDecel * stepDt;
            else v.speed = Math.min(topSpeed, v.speed + throttle * spec.accel * stepDt);
          } else {
            if (v.speed > 0.4) v.speed -= spec.brakeDecel * stepDt;
            else v.speed = Math.max(-spec.maxReverseSpeed, v.speed + throttle * spec.accel * 0.72 * stepDt);
          }
        } else {
          v.brakeLightOn = false;
          v.speed *= Math.exp(-spec.coastDrag * stepDt);
          if (Math.abs(v.speed) < 0.05) v.speed = 0;
        }

        const speedNorm = Math.min(1, Math.abs(v.speed) / 3.5);
        const turnSign = v.speed >= -0.1 ? 1 : -1;
        v.yaw -= v.steerInput * spec.turnRate * speedNorm * turnSign * stepDt;

        const targetLean =
          v.kind === 'auto' || v.kind === 'mini_truck' || v.kind === 'city_bus'
            ? -v.steerInput * speedNorm * 0.04
            : -v.steerInput * speedNorm * 0.18;
        v.leanAngle += (targetLean - v.leanAngle) * Math.min(1, 9 * stepDt);

        const moveDist = v.speed * stepDt;
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        let nx = v.x + fwdX * moveDist;
        let nz = v.z + fwdZ * moveDist;

        nx = Math.max(bounds.minX + v.radius, Math.min(bounds.maxX - v.radius, nx));
        nz = Math.max(bounds.minZ + v.radius, Math.min(bounds.maxZ - v.radius, nz));

        let hitWall = false;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < collision.colliders.length; i++) {
            const res = resolveCircleVsAabb(nx, nz, v.radius, collision.colliders[i]);
            if (res.collided) {
              nx = res.x;
              nz = res.z;
              hitWall = true;
            }
          }
          for (const other of this.vehicles.values()) {
            if (other.id === v.id) continue;
            const res = resolveCircleVsVehicleObb(nx, nz, v.radius, other);
            if (res.collided) {
              nx = res.x;
              nz = res.z;
              hitWall = true;
            }
          }
        }

        if (collision.isBlockedAt?.(nx, nz, v.radius)) {
          const canX = !collision.isBlockedAt(nx, v.z, v.radius);
          const canZ = !collision.isBlockedAt(v.x, nz, v.radius);
          if (canX) nz = v.z;
          else if (canZ) nx = v.x;
          else {
            nx = v.x;
            nz = v.z;
          }
          hitWall = true;
        }

        if (hitWall) {
          v.speed *= 0.55;
        }

        v.x = nx;
        v.z = nz;
        v.wheelSpin += moveDist / 0.24;
        if (v.kind === 'cycle') {
          v.pedalPhase += Math.abs(moveDist) * 2.4;
        }
        if (collision.sampleGroundY) {
          const gy = collision.sampleGroundY(v.x, v.z);
          v.y += (gy - v.y) * Math.min(1, 14 * stepDt);
        }
      } else if (v.isTraffic) {
        const route = TRAFFIC_LOOPS[v.trafficRouteIdx % TRAFFIC_LOOPS.length];
        const targetPt = route[v.trafficTargetWaypointIdx % route.length];
        const dx = targetPt.x - v.x;
        const dz = targetPt.z - v.z;
        const distToPt = Math.hypot(dx, dz);

        if (distToPt < 2.2) {
          v.trafficTargetWaypointIdx = (v.trafficTargetWaypointIdx + 1) % route.length;
        }

        const nextPt = route[v.trafficTargetWaypointIdx % route.length];
        const tdx = nextPt.x - v.x;
        const tdz = nextPt.z - v.z;
        const targetYaw = Math.atan2(tdx, tdz);
        v.yaw = lerpAngle(v.yaw, targetYaw, 5.5 * stepDt);

        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const desiredSpeed = this.computeTrafficDesiredSpeed(
          v,
          fwdX,
          fwdZ,
          this.simTimeSec,
          collision.pedestrians,
        );

        const rate = desiredSpeed < v.speed ? 14.0 : 5.5;
        if (desiredSpeed < v.speed - 0.1) {
          v.speed = Math.max(desiredSpeed, v.speed - rate * stepDt);
          v.brakeLightOn = true;
        } else {
          v.speed = Math.min(desiredSpeed, v.speed + rate * stepDt);
          v.brakeLightOn = desiredSpeed < 0.2;
        }

        const stepDist = v.speed * stepDt;
        v.x += fwdX * stepDist;
        v.z += fwdZ * stepDist;
        v.wheelSpin += stepDist / 0.24;
        if (v.kind === 'cycle') {
          v.pedalPhase += stepDist * 2.6;
        }
        if (collision.sampleGroundY) {
          v.y = collision.sampleGroundY(v.x, v.z);
        }
      }
    }
  }
}
