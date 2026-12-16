import {
  OPEN_WORLD_BOUNDS,
  resolveCircleVsAabb,
  type AabbCollider,
  type WorldWalkBounds,
} from './playerController';

export type VehicleKind = 'auto' | 'scooter' | 'cycle';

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
};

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
  occupiedByPlayer: boolean;
  hasNpcDriver: boolean;
  npcDriverModel: string;
  isTraffic: boolean;
  trafficLaneZ: number;
  trafficDir: 1 | -1;
  trafficCruiseSpeed: number;
  bodyColorHex: number;
  radius: number;
}

export interface VehicleControlInput {
  throttle: number; // -1..1 (W/S)
  steer: number; // -1..1 (A right? Note: A=-1 left, D=+1 right)
  brake: boolean;
  boost: boolean;
  dt: number;
}

export interface VehicleCollisionQuery {
  bounds?: WorldWalkBounds;
  colliders: readonly AabbCollider[];
  isBlockedAt?: (x: number, z: number, radius: number) => boolean;
  sampleGroundY?: (x: number, z: number) => number;
}

export class DrivableVehicleSystem {
  private readonly vehicles = new Map<string, DrivableVehicleState>();
  private activeVehicleId: string | null = null;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.vehicles.clear();
    this.activeVehicleId = null;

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
        x: -7.8,
        z: 7.45,
        yaw: Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_shop_scooter',
        label: 'Kovai Vespa Scooter',
        kind: 'scooter',
        x: -6.45,
        z: 5.55,
        yaw: 0.45,
        colorHex: 0x2a668a,
      },
      {
        id: 'veh_shop_cycle',
        label: 'Shop Roadster Bicycle',
        kind: 'cycle',
        x: 6.45,
        z: 5.45,
        yaw: -0.52,
        colorHex: 0x265c42,
      },
      {
        id: 'veh_kirana_auto',
        label: 'Kovai Mandi Cargo Auto',
        kind: 'auto',
        x: -14.8,
        z: 7.45,
        yaw: Math.PI / 2,
        colorHex: 0xdca11d,
      },
      {
        id: 'veh_dairy_scooter',
        label: 'Nilgiri Dairy Vespa',
        kind: 'scooter',
        x: 15.2,
        z: 5.65,
        yaw: -0.38,
        colorHex: 0xb3432b,
      },
      {
        id: 'veh_bridge_cycle',
        label: 'Canal Avenue Bicycle',
        kind: 'cycle',
        x: 42.5,
        z: 6.4,
        yaw: Math.PI / 2,
        colorHex: 0x3b6c8c,
      },
      {
        id: 'veh_downtown_auto',
        label: 'Downtown Plaza Auto-Rickshaw',
        kind: 'auto',
        x: 129.5,
        z: 7.75,
        yaw: -Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_downtown_scooter',
        label: 'City Center Vespa',
        kind: 'scooter',
        x: 135.0,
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
        occupiedByPlayer: false,
        hasNpcDriver: false,
        npcDriverModel: 'man_casual',
        isTraffic: false,
        trafficLaneZ: p.z,
        trafficDir: 1,
        trafficCruiseSpeed: 0,
        bodyColorHex: p.colorHex,
        radius: VEHICLE_SPECS[p.kind].collisionRadius,
      });
    }

    // 2. Live Street Traffic Vehicles (Player can hail, board, and drive ALL of these too!)
    const trafficConfigs: Array<{
      id: string;
      label: string;
      kind: VehicleKind;
      laneZ: number;
      dir: 1 | -1;
      speed: number;
      x: number;
      driver: string;
      colorHex: number;
    }> = [
      {
        id: 'traffic_auto_1',
        label: 'Street Auto-Rickshaw #1',
        kind: 'auto',
        laneZ: 8.45,
        dir: 1,
        speed: 4.8,
        x: -22,
        driver: 'man_kurta',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_scooter_1',
        label: 'Street Vespa Scooter #1',
        kind: 'scooter',
        laneZ: 8.45,
        dir: 1,
        speed: 6.2,
        x: 12,
        driver: 'man_sunglasses',
        colorHex: 0x2d698f,
      },
      {
        id: 'traffic_auto_2',
        label: 'Street Auto-Rickshaw #2',
        kind: 'auto',
        laneZ: 11.45,
        dir: -1,
        speed: 5.1,
        x: 24,
        driver: 'man_casual',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_scooter_2',
        label: 'Street Vespa Scooter #2',
        kind: 'scooter',
        laneZ: 11.45,
        dir: -1,
        speed: 6.6,
        x: -10,
        driver: 'office_woman',
        colorHex: 0x7b3f61,
      },
      {
        id: 'traffic_cycle_1',
        label: 'Street Roadster Bicycle',
        kind: 'cycle',
        laneZ: 7.85,
        dir: 1,
        speed: 3.1,
        x: -4,
        driver: 'teenager',
        colorHex: 0x2f6b4e,
      },
    ];

    for (const t of trafficConfigs) {
      this.vehicles.set(t.id, {
        id: t.id,
        label: t.label,
        kind: t.kind,
        x: t.x,
        y: -0.02,
        z: t.laneZ,
        yaw: t.dir === 1 ? Math.PI / 2 : -Math.PI / 2,
        speed: t.speed,
        steerInput: 0,
        leanAngle: 0,
        wheelSpin: 0,
        pedalPhase: Math.abs(t.x) * 0.6,
        occupiedByPlayer: false,
        hasNpcDriver: true,
        npcDriverModel: t.driver,
        isTraffic: true,
        trafficLaneZ: t.laneZ,
        trafficDir: t.dir,
        trafficCruiseSpeed: t.speed,
        bodyColorHex: t.colorHex,
        radius: VEHICLE_SPECS[t.kind].collisionRadius,
      });
    }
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
    this.activeVehicleId = v.id;
    return {
      ok: true,
      vehicle: v,
      message: `Driving ${v.label} — W/S Drive · A/D Steer · Space Brake · F Horn · Z Camera · E Exit`,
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
      [v.x - rightX * sideDist, v.z - rightZ * sideDist], // left side
      [v.x + rightX * sideDist, v.z + rightZ * sideDist], // right side
      [v.x - fwdX * (sideDist + 0.4), v.z - fwdZ * (sideDist + 0.4)], // rear
      [v.x + fwdX * (sideDist + 0.4), v.z + fwdZ * (sideDist + 0.4)], // front
    ];

    let exitX = candidates[0][0];
    let exitZ = candidates[0][1];
    if (collision) {
      for (const [cx, cz] of candidates) {
        if (!this.isPointColliding(cx, cz, 0.34, collision)) {
          exitX = cx;
          exitZ = cz;
          break;
        }
      }
    }

    v.occupiedByPlayer = false;
    v.speed = 0;
    v.leanAngle = 0;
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
  ): boolean {
    const bounds = collision.bounds ?? OPEN_WORLD_BOUNDS;
    if (x < bounds.minX + radius || x > bounds.maxX - radius || z < bounds.minZ + radius || z > bounds.maxZ - radius) {
      return true;
    }
    if (collision.isBlockedAt?.(x, z, radius)) return true;
    for (let i = 0; i < collision.colliders.length; i++) {
      if (resolveCircleVsAabb(x, z, radius, collision.colliders[i]).collided) return true;
    }
    return false;
  }

  public update(
    dt: number,
    playerInput: VehicleControlInput | null,
    collision: VehicleCollisionQuery,
  ): void {
    const stepDt = Math.max(0.001, Math.min(dt, 0.08));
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
        } else if (Math.abs(throttle) > 0.02) {
          if (throttle > 0) {
            if (v.speed < 0) v.speed += spec.brakeDecel * stepDt;
            else v.speed = Math.min(topSpeed, v.speed + throttle * spec.accel * stepDt);
          } else {
            if (v.speed > 0.4) v.speed -= spec.brakeDecel * stepDt;
            else v.speed = Math.max(-spec.maxReverseSpeed, v.speed + throttle * spec.accel * 0.72 * stepDt);
          }
        } else {
          // Smooth rolling drag
          v.speed *= Math.exp(-spec.coastDrag * stepDt);
          if (Math.abs(v.speed) < 0.05) v.speed = 0;
        }

        // Steering only turns vehicle when rolling (or subtle pivot for cycles/scooters)
        const speedNorm = Math.min(1, Math.abs(v.speed) / 3.5);
        const turnSign = v.speed >= -0.1 ? 1 : -1;
        // Negative steer input (A = left) increases yaw (+CCW around Y); D (+1 right) decreases yaw
        v.yaw -= v.steerInput * spec.turnRate * speedNorm * turnSign * stepDt;

        // Subtle motorcycle/scooter/bicycle lean into turns
        const targetLean =
          v.kind === 'auto'
            ? -v.steerInput * speedNorm * 0.05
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
        }

        if (collision.isBlockedAt?.(nx, nz, v.radius)) {
          // Slide cleanly along X or Z independently if open-world city grid blocks diagonal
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
        // Cruise smoothly along Coimbatore avenue + canal boulevard (-32 .. +138)
        v.x += v.trafficDir * v.trafficCruiseSpeed * stepDt;
        if (v.trafficDir === 1 && v.x > 136) v.x = -34;
        if (v.trafficDir === -1 && v.x < -34) v.x = 136;
        v.z = v.trafficLaneZ;
        v.yaw = v.trafficDir === 1 ? Math.PI / 2 : -Math.PI / 2;
        v.wheelSpin += (v.trafficCruiseSpeed * stepDt) / 0.24;
        if (v.kind === 'cycle') {
          v.pedalPhase += stepDt * v.trafficCruiseSpeed * 2.6;
        }
        if (collision.sampleGroundY) {
          v.y = collision.sampleGroundY(v.x, v.z);
        }
      }
    }
  }
}
