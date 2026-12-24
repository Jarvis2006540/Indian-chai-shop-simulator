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

export type VehicleKind =
  | 'tvs_xl100'
  | 'auto_rickshaw'
  | 'cargo_auto'
  | 'omni_van'
  | 'tata_ace'
  | 'bolero_pikup'
  | 'ashok_leyland_lorry'
  | 'town_bus'
  | 'ice_cream_cart'
  | 'ambulance'
  | 'police_jeep'
  | 'dzire'
  | 'swift'
  | 'wagonr'
  | 'tata_nexon'
  | 'mahindra_bolero'
  | 'mahindra_thar'
  | 'scorpio_classic'
  | 'innova_crysta';

export interface VehicleWheelSpec {
  id: string;
  radius: number;
  steerable: boolean;
}

export interface VehiclePhysicsSpec {
  kind: VehicleKind;
  displayName: string;
  category: string;
  plateNumber: string;
  maxForwardSpeed: number; // m/s
  maxReverseSpeed: number; // m/s
  accel: number; // m/s^2
  brakeDecel: number; // m/s^2
  coastDrag: number; // 1/s
  turnRate: number; // rad/s
  maxSteerRad: number; // rad
  wheels: readonly VehicleWheelSpec[];
  collisionRadius: number; // meters
  eyeOffset: { x: number; y: number; z: number };
  chaseDistance: number;
  chaseHeight: number;
}

export const VEHICLE_HALF_EXTENTS: Record<VehicleKind, { hw: number; hl: number }> = {
  tvs_xl100: { hw: 0.40, hl: 0.94 },
  ice_cream_cart: { hw: 0.48, hl: 0.90 },
  auto_rickshaw: { hw: 0.68, hl: 1.32 },
  cargo_auto: { hw: 0.76, hl: 1.56 },
  omni_van: { hw: 0.84, hl: 1.75 },
  tata_ace: { hw: 0.88, hl: 1.90 },
  bolero_pikup: { hw: 0.98, hl: 2.38 },
  ashok_leyland_lorry: { hw: 1.24, hl: 3.45 },
  town_bus: { hw: 1.28, hl: 4.20 },
  ambulance: { hw: 0.98, hl: 2.71 },
  police_jeep: { hw: 0.88, hl: 1.68 },
  dzire: { hw: 0.88, hl: 2.00 },
  swift: { hw: 0.88, hl: 1.92 },
  wagonr: { hw: 0.83, hl: 1.83 },
  tata_nexon: { hw: 0.92, hl: 2.00 },
  mahindra_bolero: { hw: 0.90, hl: 2.02 },
  mahindra_thar: { hw: 0.93, hl: 1.98 },
  scorpio_classic: { hw: 0.94, hl: 2.24 },
  innova_crysta: { hw: 0.93, hl: 2.38 },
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
  tvs_xl100: {
    kind: 'tvs_xl100',
    displayName: 'TVS XL 100',
    category: 'Moped',
    plateNumber: 'TN 38 CC 8634',
    maxForwardSpeed: 16.5,
    maxReverseSpeed: 3.5,
    accel: 12.0,
    brakeDecel: 20.0,
    coastDrag: 2.8,
    turnRate: 2.65,
    maxSteerRad: 0.60,
    wheels: [
      { id: 'front', radius: 0.28, steerable: true },
      { id: 'rear', radius: 0.28, steerable: false },
    ],
    collisionRadius: 0.60,
    eyeOffset: { x: 0, y: 1.28, z: -0.18 },
    chaseDistance: 3.9,
    chaseHeight: 1.95,
  },
  ice_cream_cart: {
    kind: 'ice_cream_cart',
    displayName: 'Chill Out Ice Cream Cart',
    category: 'Street Ice Cream Cycle Cart',
    plateNumber: 'KOVAI ICE 01',
    maxForwardSpeed: 10.5,
    maxReverseSpeed: 2.8,
    accel: 7.2,
    brakeDecel: 16.0,
    coastDrag: 2.9,
    turnRate: 2.45,
    maxSteerRad: 0.58,
    wheels: [
      { id: 'front_l', radius: 0.28, steerable: true },
      { id: 'front_r', radius: 0.28, steerable: true },
      { id: 'rear', radius: 0.30, steerable: false },
    ],
    collisionRadius: 0.72,
    eyeOffset: { x: 0, y: 1.46, z: -0.62 },
    chaseDistance: 4.1,
    chaseHeight: 2.15,
  },
  auto_rickshaw: {
    kind: 'auto_rickshaw',
    displayName: 'Auto Rickshaw',
    category: 'Passenger 3-Wheeler',
    plateNumber: 'TN 38 AZ 5192',
    maxForwardSpeed: 16.5,
    maxReverseSpeed: 5.5,
    accel: 11.0,
    brakeDecel: 20.0,
    coastDrag: 2.6,
    turnRate: 2.2,
    maxSteerRad: 0.66,
    wheels: [
      { id: 'front', radius: 0.23, steerable: true },
      { id: 'rl', radius: 0.24, steerable: false },
      { id: 'rr', radius: 0.24, steerable: false },
    ],
    collisionRadius: 0.92,
    eyeOffset: { x: 0, y: 1.28, z: 0.30 },
    chaseDistance: 5.1,
    chaseHeight: 2.45,
  },
  cargo_auto: {
    kind: 'cargo_auto',
    displayName: 'Goods 3-Wheeler',
    category: 'Cargo Auto',
    plateNumber: 'TN 38 BL 7412',
    maxForwardSpeed: 15.0,
    maxReverseSpeed: 5.0,
    accel: 9.8,
    brakeDecel: 18.5,
    coastDrag: 2.5,
    turnRate: 2.05,
    maxSteerRad: 0.62,
    wheels: [
      { id: 'front', radius: 0.24, steerable: true },
      { id: 'rl', radius: 0.25, steerable: false },
      { id: 'rr', radius: 0.25, steerable: false },
    ],
    collisionRadius: 1.04,
    eyeOffset: { x: 0, y: 1.30, z: 0.60 },
    chaseDistance: 5.5,
    chaseHeight: 2.6,
  },
  omni_van: {
    kind: 'omni_van',
    displayName: 'Maruti Omni Van',
    category: 'Multi-Purpose Utility',
    plateNumber: 'TN 38 AK 2105',
    maxForwardSpeed: 18.5,
    maxReverseSpeed: 5.8,
    accel: 11.5,
    brakeDecel: 21.0,
    coastDrag: 2.4,
    turnRate: 2.0,
    maxSteerRad: 0.56,
    wheels: [
      { id: 'fl', radius: 0.26, steerable: true },
      { id: 'fr', radius: 0.26, steerable: true },
      { id: 'rl', radius: 0.26, steerable: false },
      { id: 'rr', radius: 0.26, steerable: false },
    ],
    collisionRadius: 1.20,
    eyeOffset: { x: 0.32, y: 1.34, z: 0.90 },
    chaseDistance: 5.8,
    chaseHeight: 2.7,
  },
  tata_ace: {
    kind: 'tata_ace',
    displayName: 'Tata Ace',
    category: 'Mini Truck',
    plateNumber: 'TN 38 BM 1845',
    maxForwardSpeed: 15.8,
    maxReverseSpeed: 5.0,
    accel: 9.5,
    brakeDecel: 18.5,
    coastDrag: 2.3,
    turnRate: 1.85,
    maxSteerRad: 0.56,
    wheels: [
      { id: 'fl', radius: 0.27, steerable: true },
      { id: 'fr', radius: 0.27, steerable: true },
      { id: 'rl', radius: 0.28, steerable: false },
      { id: 'rr', radius: 0.28, steerable: false },
    ],
    collisionRadius: 1.32,
    eyeOffset: { x: 0.32, y: 1.42, z: 0.92 },
    chaseDistance: 6.2,
    chaseHeight: 2.9,
  },
  bolero_pikup: {
    kind: 'bolero_pikup',
    displayName: 'Mahindra Bolero Pik-Up',
    category: 'Pickup Truck',
    plateNumber: 'TN 38 CF 6720',
    maxForwardSpeed: 17.5,
    maxReverseSpeed: 5.4,
    accel: 10.2,
    brakeDecel: 19.0,
    coastDrag: 2.2,
    turnRate: 1.72,
    maxSteerRad: 0.50,
    wheels: [
      { id: 'fl', radius: 0.36, steerable: true },
      { id: 'fr', radius: 0.36, steerable: true },
      { id: 'rl', radius: 0.36, steerable: false },
      { id: 'rr', radius: 0.36, steerable: false },
    ],
    collisionRadius: 1.56,
    eyeOffset: { x: 0.36, y: 1.48, z: 0.52 },
    chaseDistance: 7.0,
    chaseHeight: 3.15,
  },
  ashok_leyland_lorry: {
    kind: 'ashok_leyland_lorry',
    displayName: 'Ashok Leyland Lorry',
    category: 'TN Goods Carrier',
    plateNumber: 'TN 38',
    maxForwardSpeed: 13.8,
    maxReverseSpeed: 4.2,
    accel: 6.6,
    brakeDecel: 15.5,
    coastDrag: 2.0,
    turnRate: 1.40,
    maxSteerRad: 0.44,
    wheels: [
      { id: 'fl', radius: 0.49, steerable: true },
      { id: 'fr', radius: 0.49, steerable: true },
      { id: 'rl', radius: 0.49, steerable: false },
      { id: 'rr', radius: 0.49, steerable: false },
    ],
    collisionRadius: 2.05,
    eyeOffset: { x: 0.52, y: 2.08, z: 2.15 },
    chaseDistance: 8.8,
    chaseHeight: 3.9,
  },
  town_bus: {
    kind: 'town_bus',
    displayName: 'Coimbatore Town Bus',
    category: 'TN-38 City Transit',
    plateNumber: 'TN 38 AB 4022',
    maxForwardSpeed: 13.6,
    maxReverseSpeed: 4.2,
    accel: 6.8,
    brakeDecel: 16.0,
    coastDrag: 2.0,
    turnRate: 1.35,
    maxSteerRad: 0.43,
    wheels: [
      { id: 'fl', radius: 0.48, steerable: true },
      { id: 'fr', radius: 0.48, steerable: true },
      { id: 'rl', radius: 0.48, steerable: false },
      { id: 'rr', radius: 0.48, steerable: false },
    ],
    collisionRadius: 2.25,
    eyeOffset: { x: 0.62, y: 2.14, z: 3.18 },
    chaseDistance: 9.6,
    chaseHeight: 4.2,
  },
  ambulance: {
    kind: 'ambulance',
    displayName: '108 Emergency Ambulance',
    category: '108 Medical Rescue',
    plateNumber: 'TN 38 G 0108',
    maxForwardSpeed: 20.5,
    maxReverseSpeed: 6.2,
    accel: 12.8,
    brakeDecel: 22.0,
    coastDrag: 2.2,
    turnRate: 1.95,
    maxSteerRad: 0.47,
    wheels: [
      { id: 'fl', radius: 0.37, steerable: true },
      { id: 'fr', radius: 0.37, steerable: true },
      { id: 'rl', radius: 0.37, steerable: false },
      { id: 'rr', radius: 0.37, steerable: false },
    ],
    collisionRadius: 1.56,
    eyeOffset: { x: 0.36, y: 1.72, z: 1.25 },
    chaseDistance: 7.4,
    chaseHeight: 3.4,
  },
  police_jeep: {
    kind: 'police_jeep',
    displayName: 'Police Patrol Jeep',
    category: 'TN-38 Police 4x4',
    plateNumber: 'TN 38 G 0100',
    maxForwardSpeed: 24.5,
    maxReverseSpeed: 7.2,
    accel: 16.0,
    brakeDecel: 24.0,
    coastDrag: 1.85,
    turnRate: 2.15,
    maxSteerRad: 0.52,
    wheels: [
      { id: 'fl', radius: 0.37, steerable: true },
      { id: 'fr', radius: 0.37, steerable: true },
      { id: 'rl', radius: 0.37, steerable: false },
      { id: 'rr', radius: 0.37, steerable: false },
    ],
    collisionRadius: 1.28,
    eyeOffset: { x: 0.34, y: 1.44, z: 0.42 },
    chaseDistance: 5.8,
    chaseHeight: 2.8,
  },
  swift: {
    kind: 'swift',
    displayName: 'Maruti Suzuki Swift',
    category: 'Sporty Hatchback',
    plateNumber: 'TN 38 DS 2025',
    maxForwardSpeed: 26.5,
    maxReverseSpeed: 7.8,
    accel: 16.8,
    brakeDecel: 25.0,
    coastDrag: 1.9,
    turnRate: 2.45,
    maxSteerRad: 0.56,
    wheels: [
      { id: 'fl', radius: 0.30, steerable: true },
      { id: 'fr', radius: 0.30, steerable: true },
      { id: 'rl', radius: 0.30, steerable: false },
      { id: 'rr', radius: 0.30, steerable: false },
    ],
    collisionRadius: 1.38,
    eyeOffset: { x: 0.36, y: 1.22, z: 0.24 },
    chaseDistance: 5.4,
    chaseHeight: 2.35,
  },
  wagonr: {
    kind: 'wagonr',
    displayName: 'Maruti Suzuki WagonR',
    category: 'Tallboy City Car',
    plateNumber: 'TN 38 WG 1108',
    maxForwardSpeed: 23.0,
    maxReverseSpeed: 6.8,
    accel: 14.2,
    brakeDecel: 23.5,
    coastDrag: 2.0,
    turnRate: 2.35,
    maxSteerRad: 0.56,
    wheels: [
      { id: 'fl', radius: 0.29, steerable: true },
      { id: 'fr', radius: 0.29, steerable: true },
      { id: 'rl', radius: 0.29, steerable: false },
      { id: 'rr', radius: 0.29, steerable: false },
    ],
    collisionRadius: 1.32,
    eyeOffset: { x: 0.34, y: 1.32, z: 0.22 },
    chaseDistance: 5.2,
    chaseHeight: 2.4,
  },
  dzire: {
    kind: 'dzire',
    displayName: 'Maruti Suzuki Dzire',
    category: 'Compact Sedan',
    plateNumber: 'TN 38 DZ 4501',
    maxForwardSpeed: 27.5,
    maxReverseSpeed: 8.0,
    accel: 16.5,
    brakeDecel: 25.0,
    coastDrag: 1.85,
    turnRate: 2.30,
    maxSteerRad: 0.54,
    wheels: [
      { id: 'fl', radius: 0.30, steerable: true },
      { id: 'fr', radius: 0.30, steerable: true },
      { id: 'rl', radius: 0.30, steerable: false },
      { id: 'rr', radius: 0.30, steerable: false },
    ],
    collisionRadius: 1.42,
    eyeOffset: { x: 0.36, y: 1.22, z: 0.24 },
    chaseDistance: 5.5,
    chaseHeight: 2.35,
  },
  tata_nexon: {
    kind: 'tata_nexon',
    displayName: 'Tata Nexon',
    category: '5-Star Compact SUV',
    plateNumber: 'TN 38 NX 9001',
    maxForwardSpeed: 28.0,
    maxReverseSpeed: 8.0,
    accel: 17.0,
    brakeDecel: 25.5,
    coastDrag: 1.85,
    turnRate: 2.25,
    maxSteerRad: 0.54,
    wheels: [
      { id: 'fl', radius: 0.33, steerable: true },
      { id: 'fr', radius: 0.33, steerable: true },
      { id: 'rl', radius: 0.33, steerable: false },
      { id: 'rr', radius: 0.33, steerable: false },
    ],
    collisionRadius: 1.45,
    eyeOffset: { x: 0.36, y: 1.32, z: 0.24 },
    chaseDistance: 5.7,
    chaseHeight: 2.5,
  },
  mahindra_bolero: {
    kind: 'mahindra_bolero',
    displayName: 'Mahindra Bolero',
    category: 'Rugged Utility MUV',
    plateNumber: 'TN 38 BL 3030',
    maxForwardSpeed: 24.0,
    maxReverseSpeed: 7.0,
    accel: 14.5,
    brakeDecel: 22.5,
    coastDrag: 1.95,
    turnRate: 2.05,
    maxSteerRad: 0.50,
    wheels: [
      { id: 'fl', radius: 0.34, steerable: true },
      { id: 'fr', radius: 0.34, steerable: true },
      { id: 'rl', radius: 0.34, steerable: false },
      { id: 'rr', radius: 0.34, steerable: false },
    ],
    collisionRadius: 1.46,
    eyeOffset: { x: 0.36, y: 1.44, z: 0.28 },
    chaseDistance: 5.9,
    chaseHeight: 2.7,
  },
  mahindra_thar: {
    kind: 'mahindra_thar',
    displayName: 'Mahindra Thar 4x4',
    category: 'Off-Road 4x4 SUV',
    plateNumber: 'TN 38 TH 0004',
    maxForwardSpeed: 27.0,
    maxReverseSpeed: 8.2,
    accel: 17.5,
    brakeDecel: 24.5,
    coastDrag: 1.85,
    turnRate: 2.25,
    maxSteerRad: 0.55,
    wheels: [
      { id: 'fl', radius: 0.39, steerable: true },
      { id: 'fr', radius: 0.39, steerable: true },
      { id: 'rl', radius: 0.39, steerable: false },
      { id: 'rr', radius: 0.39, steerable: false },
    ],
    collisionRadius: 1.46,
    eyeOffset: { x: 0.38, y: 1.46, z: 0.20 },
    chaseDistance: 5.8,
    chaseHeight: 2.7,
  },
  scorpio_classic: {
    kind: 'scorpio_classic',
    displayName: 'Mahindra Scorpio Classic',
    category: 'Full-Size Power SUV',
    plateNumber: 'TN 38 SC 0007',
    maxForwardSpeed: 29.0,
    maxReverseSpeed: 8.5,
    accel: 17.8,
    brakeDecel: 25.0,
    coastDrag: 1.8,
    turnRate: 2.15,
    maxSteerRad: 0.52,
    wheels: [
      { id: 'fl', radius: 0.36, steerable: true },
      { id: 'fr', radius: 0.36, steerable: true },
      { id: 'rl', radius: 0.36, steerable: false },
      { id: 'rr', radius: 0.36, steerable: false },
    ],
    collisionRadius: 1.58,
    eyeOffset: { x: 0.38, y: 1.52, z: 0.28 },
    chaseDistance: 6.4,
    chaseHeight: 2.85,
  },
  innova_crysta: {
    kind: 'innova_crysta',
    displayName: 'Toyota Innova Crysta',
    category: 'Executive Touring MPV',
    plateNumber: 'TN 38 IN 7777',
    maxForwardSpeed: 29.5,
    maxReverseSpeed: 8.5,
    accel: 17.2,
    brakeDecel: 25.5,
    coastDrag: 1.75,
    turnRate: 2.10,
    maxSteerRad: 0.52,
    wheels: [
      { id: 'fl', radius: 0.34, steerable: true },
      { id: 'fr', radius: 0.34, steerable: true },
      { id: 'rl', radius: 0.34, steerable: false },
      { id: 'rr', radius: 0.34, steerable: false },
    ],
    collisionRadius: 1.64,
    eyeOffset: { x: 0.38, y: 1.44, z: 0.34 },
    chaseDistance: 6.6,
    chaseHeight: 2.8,
  },
};

const VEHICLE_HANDLING: Record<
  VehicleKind,
  { grip: number; driftGrip: number; rollScale: number; pitchScale: number }
> = {
  tvs_xl100: { grip: 11.5, driftGrip: 3.4, rollScale: 0.19, pitchScale: 0.022 },
  ice_cream_cart: { grip: 10.5, driftGrip: 2.8, rollScale: 0.06, pitchScale: 0.020 },
  auto_rickshaw: { grip: 8.6, driftGrip: 2.1, rollScale: 0.068, pitchScale: 0.028 },
  cargo_auto: { grip: 8.2, driftGrip: 2.2, rollScale: 0.062, pitchScale: 0.026 },
  omni_van: { grip: 8.8, driftGrip: 2.0, rollScale: 0.056, pitchScale: 0.024 },
  tata_ace: { grip: 8.0, driftGrip: 2.3, rollScale: 0.052, pitchScale: 0.024 },
  bolero_pikup: { grip: 9.2, driftGrip: 2.15, rollScale: 0.048, pitchScale: 0.022 },
  ashok_leyland_lorry: { grip: 7.4, driftGrip: 2.6, rollScale: 0.036, pitchScale: 0.018 },
  town_bus: { grip: 7.6, driftGrip: 2.8, rollScale: 0.034, pitchScale: 0.016 },
  ambulance: { grip: 9.8, driftGrip: 2.1, rollScale: 0.044, pitchScale: 0.02 },
  police_jeep: { grip: 10.2, driftGrip: 1.9, rollScale: 0.046, pitchScale: 0.021 },
  swift: { grip: 11.4, driftGrip: 1.7, rollScale: 0.040, pitchScale: 0.022 },
  wagonr: { grip: 10.2, driftGrip: 2.0, rollScale: 0.052, pitchScale: 0.023 },
  dzire: { grip: 11.0, driftGrip: 1.75, rollScale: 0.038, pitchScale: 0.021 },
  tata_nexon: { grip: 10.8, driftGrip: 1.85, rollScale: 0.042, pitchScale: 0.022 },
  mahindra_bolero: { grip: 9.4, driftGrip: 2.1, rollScale: 0.048, pitchScale: 0.022 },
  mahindra_thar: { grip: 10.4, driftGrip: 1.8, rollScale: 0.046, pitchScale: 0.022 },
  scorpio_classic: { grip: 10.0, driftGrip: 1.85, rollScale: 0.046, pitchScale: 0.022 },
  innova_crysta: { grip: 10.6, driftGrip: 1.95, rollScale: 0.040, pitchScale: 0.020 },
};

export interface TrafficPoint {
  x: number;
  z: number;
}

// Connected Left-Hand-Traffic (LHT) loops matching widened 4-lane CITY_ROADS with generous curb shoulder for parked vehicles
const TRAFFIC_LOOPS: readonly (readonly TrafficPoint[])[] = [
  // Loop 0 (Clockwise Central-East Ring: Grand Ave Eastbound z=8.4 -> Transport East Southbound x=130.5 -> South College Westbound z=56.5 -> RS Puram Northbound x=-48.5)
  [
    { x: -48.5, z: 8.4 },
    { x: 130.5, z: 8.4 },
    { x: 130.5, z: 56.5 },
    { x: -48.5, z: 56.5 },
  ],
  // Loop 1 (Counter-Clockwise Inner Ring: RS Puram Southbound x=-43.5 -> South College Eastbound z=51.5 -> Downtown Northbound x=91.0 -> Grand Ave Westbound z=11.7)
  [
    { x: -43.5, z: 11.7 },
    { x: -43.5, z: 51.5 },
    { x: 91.0, z: 51.5 },
    { x: 91.0, z: 11.7 },
  ],
  // Loop 2 (Clockwise West Industrial Loop: Outer North Eastbound z=-104.5 -> RS Puram Southbound x=-43.5 -> South College Westbound z=56.5 -> Far West Northbound x=-166.5)
  [
    { x: -166.5, z: -104.5 },
    { x: -43.5, z: -104.5 },
    { x: -43.5, z: 56.5 },
    { x: -166.5, z: 56.5 },
  ],
  // Loop 3 (Clockwise East IT & Transport Loop: Outer North Eastbound z=-104.5 -> Far East Southbound x=176.5 -> Outer South Westbound z=116.5 -> Downtown Northbound x=91.0)
  [
    { x: 91.0, z: -104.5 },
    { x: 176.5, z: -104.5 },
    { x: 176.5, z: 116.5 },
    { x: 91.0, z: 116.5 },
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
  vx?: number; // world-space planar velocity X
  vz?: number; // world-space planar velocity Z
  lateralSpeed?: number; // sideways drift velocity m/s
  steerInput: number; // -1..1 smoothed
  leanAngle: number; // roll for 2-wheelers & suspension corners
  pitchAngle?: number; // suspension squat/nose dive
  isDrifting?: boolean;
  wheelSpin: number;
  pedalPhase: number;
  doorsOpen: boolean;
  brakeLightOn: boolean;
  fuel: number;
  condition: number;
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
  isShowroomDisplay?: boolean;
  isOwnedPlayerCar?: boolean;
  sirenActive?: boolean;
  ambulanceDispatch?: {
    phase: 'to_patient' | 'loading' | 'to_hospital' | 'unloading';
    patientId: string;
    patientName: string;
    targetX: number;
    targetZ: number;
    hospitalId: string;
    hospitalX: number;
    hospitalZ: number;
    timer: number;
  } | null;
  policeEscort?: {
    phase: 'to_suspect' | 'boarding' | 'to_station' | 'unloading';
    pickupX: number;
    pickupZ: number;
    stationX: number;
    stationZ: number;
    stationYaw: number;
    waypoints: { x: number; z: number }[];
    wpIdx: number;
    timer: number;
    transitSec: number;
  } | null;
}

export interface PoliceEscortEvent {
  type: 'boarded' | 'arrived_station';
  vehicleId: string;
  x: number;
  z: number;
  yaw: number;
}

export interface VehicleAccidentEvent {
  x: number;
  z: number;
  impactSpeed: number;
  hitPedestrianId?: string;
  hitVehicleId?: string;
}

export interface AmbulanceAdmissionEvent {
  patientId: string;
  patientName: string;
  hospitalId: string;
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
  pedestrians?: readonly { id?: string; x: number; z: number }[];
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
  private accidentCooldown = 0;
  private readonly pendingAccidents: VehicleAccidentEvent[] = [];
  private readonly pendingAdmissions: AmbulanceAdmissionEvent[] = [];
  private readonly pendingPoliceEscorts: PoliceEscortEvent[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.vehicles.clear();
    this.activeVehicleId = null;
    this.simTimeSec = 0;
    this.accidentCooldown = 0;
    this.pendingAccidents.length = 0;
    this.pendingAdmissions.length = 0;
    this.pendingPoliceEscorts.length = 0;

    // 1. Parked Player & Neighborhood Vehicles around the Chai Shop & Coimbatore Open World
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
        id: 'veh_shop_tvs_xl100',
        label: 'TVS XL 100 (TN 38 CC 8634)',
        kind: 'tvs_xl100',
        x: -12.6,
        z: 5.55,
        yaw: Math.PI / 2,
        colorHex: 0x2a668a,
      },
      {
        id: 'veh_shop_auto',
        label: 'Auto Rickshaw (TN 38 AZ 5192)',
        kind: 'auto_rickshaw',
        x: -18.2,
        z: 5.85,
        yaw: Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_mandi_cargo_auto',
        label: 'Goods 3-Wheeler (TN 38 BL 7412)',
        kind: 'cargo_auto',
        x: -24.8,
        z: 5.85,
        yaw: Math.PI / 2,
        colorHex: 0xdca11d,
      },
      {
        id: 'veh_dairy_omni_van',
        label: 'Maruti Omni Van (TN 38 AK 2105)',
        kind: 'omni_van',
        x: 20.8,
        z: 5.95,
        yaw: -Math.PI / 2,
        colorHex: 0xdbe2e8,
      },
      {
        id: 'veh_canal_bolero_pikup',
        label: 'Mahindra Bolero Pik-Up (TN 38 CF 6720)',
        kind: 'bolero_pikup',
        x: 28.0,
        z: 5.95,
        yaw: -Math.PI / 2,
        colorHex: 0xc9d2da,
      },
      {
        id: 'veh_warehouse_lorry',
        label: 'Ashok Leyland Lorry (TN 38)',
        kind: 'ashok_leyland_lorry',
        x: -112.0,
        z: 2.0,
        yaw: Math.PI / 2,
        colorHex: 0xd17e2a,
      },
      {
        id: 'veh_bus_bay',
        label: 'Coimbatore Town Bus (TN 38 AB 4022)',
        kind: 'town_bus',
        x: -58.5,
        z: 13.9,
        yaw: Math.PI / 2,
        colorHex: 0x25725a,
      },
      {
        id: 'veh_depot_tata_ace',
        label: 'Tata Ace (TN 38 BM 1845)',
        kind: 'tata_ace',
        x: 103.5,
        z: 14.0,
        yaw: -Math.PI / 2,
        colorHex: 0x396b88,
      },
      {
        id: 'veh_downtown_auto',
        label: 'Downtown Auto Rickshaw (TN 38 AZ 5192)',
        kind: 'auto_rickshaw',
        x: 99.5,
        z: 5.85,
        yaw: -Math.PI / 2,
        colorHex: 0xefb422,
      },
      {
        id: 'veh_downtown_tvs',
        label: 'City Center TVS XL 100 (TN 38 CC 8634)',
        kind: 'tvs_xl100',
        x: 107.2,
        z: 14.45,
        yaw: Math.PI,
        colorHex: 0x2b7566,
      },
      {
        id: 'veh_police_jeep_b2',
        label: 'Police Patrol Jeep (TN 38 G 0100)',
        kind: 'police_jeep',
        x: -34.2,
        z: -9.6,
        yaw: -Math.PI / 2,
        colorHex: 0xf4f4f6,
      },
      {
        id: 'veh_hosp_amb_1',
        label: '108 Emergency Ambulance (TN 38 G 0108)',
        kind: 'ambulance',
        x: 103.5,
        z: 4.5,
        yaw: Math.PI / 2,
        colorHex: 0xffffff,
      },
      {
        id: 'veh_hosp_amb_2',
        label: '108 Emergency Ambulance (TN 38 G 0108)',
        kind: 'ambulance',
        x: -60.5,
        z: 64.0,
        yaw: -Math.PI / 2,
        colorHex: 0xffffff,
      },
      {
        id: 'veh_ice_cream_cart',
        label: 'Chill Out Ice Cream Cart (Kovai Nagar)',
        kind: 'ice_cream_cart',
        x: 6.8,
        z: 5.55,
        yaw: -Math.PI / 2,
        colorHex: 0x33a1a8,
      },
      {
        id: 'veh_psg_ice_cream',
        label: 'Campus Chill Ice Cream Cart (PSG Road)',
        kind: 'ice_cream_cart',
        x: -14.0,
        z: 59.5,
        yaw: Math.PI / 2,
        colorHex: 0x33a1a8,
      },
      // Maruti Suzuki Car Showroom F1 Display Bay + Front Compound Drivable Showcase (replaces dummy GLB cars)
      {
        id: 'veh_showroom_swift',
        label: 'Showroom Maruti Swift (Test Drive)',
        kind: 'swift',
        x: -204.5,
        z: -9.3,
        yaw: 0.32,
        colorHex: 0x1d4ed8,
      },
      {
        id: 'veh_showroom_dzire',
        label: 'Showroom Maruti Dzire (Test Drive)',
        kind: 'dzire',
        x: -197.0,
        z: -9.5,
        yaw: 0.0,
        colorHex: 0xb91c1c,
      },
      {
        id: 'veh_showroom_wagonr',
        label: 'Showroom Maruti WagonR (Test Drive)',
        kind: 'wagonr',
        x: -189.5,
        z: -9.3,
        yaw: -0.32,
        colorHex: 0xdce4ec,
      },
      {
        id: 'veh_showroom_nexon',
        label: 'Showroom Tata Nexon (Test Drive)',
        kind: 'tata_nexon',
        x: -208.2,
        z: -1.5,
        yaw: 0.2,
        colorHex: 0x0f766e,
      },
      {
        id: 'veh_showroom_thar',
        label: 'Showroom Mahindra Thar 4x4 (Test Drive)',
        kind: 'mahindra_thar',
        x: -204.6,
        z: -1.5,
        yaw: 0.14,
        colorHex: 0x7f1d1d,
      },
      {
        id: 'veh_showroom_scorpio',
        label: 'Showroom Mahindra Scorpio Classic (Test Drive)',
        kind: 'scorpio_classic',
        x: -192.4,
        z: -1.3,
        yaw: -0.15,
        colorHex: 0x1e293b,
      },
      {
        id: 'veh_showroom_innova',
        label: 'Showroom Toyota Innova Crysta (Test Drive)',
        kind: 'innova_crysta',
        x: -188.4,
        z: -1.3,
        yaw: -0.25,
        colorHex: 0xd6d3d1,
      },
      {
        id: 'veh_showroom_bolero',
        label: 'Showroom Mahindra Bolero (Test Drive)',
        kind: 'mahindra_bolero',
        x: -184.4,
        z: -1.5,
        yaw: -0.35,
        colorHex: 0xe5e7eb,
      },
    ];

    for (const p of parkedConfigs) {
      const isDisplay = p.id.startsWith('veh_showroom_');
      const startY =
        p.id === 'veh_showroom_swift' ||
        p.id === 'veh_showroom_dzire' ||
        p.id === 'veh_showroom_wagonr'
          ? 0.38
          : -0.02;
      this.vehicles.set(p.id, {
        id: p.id,
        label: p.label,
        kind: p.kind,
        x: p.x,
        y: startY,
        z: p.z,
        yaw: p.yaw,
        speed: 0,
        steerInput: 0,
        leanAngle: 0,
        wheelSpin: 0,
        pedalPhase: 0,
        doorsOpen: false,
        brakeLightOn: false,
        fuel: 100,
        condition: 100,
        occupiedByPlayer: false,
        hasNpcDriver: false,
        npcDriverModel: 'man_casual',
        isTraffic: false,
        isShowroomDisplay: isDisplay,
        trafficRouteIdx: 0,
        trafficTargetWaypointIdx: 0,
        trafficLaneZ: p.z,
        trafficDir: 1,
        trafficCruiseSpeed: 0,
        bodyColorHex: p.colorHex,
        radius: VEHICLE_SPECS[p.kind].collisionRadius,
      });
    }

    // 2. Connected-Route City Traffic (all 8 TN-38 vehicle models)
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
        label: 'Auto Rickshaw (TN 38 AZ 5192)',
        kind: 'auto_rickshaw',
        routeIdx: 0,
        targetWp: 1,
        x: -22,
        z: 8.4,
        speed: 5.0,
        driver: 'man_kurta',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_tvs_1',
        label: 'TVS XL 100 (TN 38 CC 8634)',
        kind: 'tvs_xl100',
        routeIdx: 0,
        targetWp: 1,
        x: 16,
        z: 8.4,
        speed: 5.6,
        driver: 'man_sunglasses',
        colorHex: 0x2d698f,
      },
      {
        id: 'traffic_tata_ace_1',
        label: 'Tata Ace (TN 38 BM 1845)',
        kind: 'tata_ace',
        routeIdx: 0,
        targetWp: 1,
        x: -38,
        z: 8.4,
        speed: 4.8,
        driver: 'man_shaven',
        colorHex: 0xd17e2a,
      },
      {
        id: 'traffic_cargo_auto_1',
        label: 'Goods 3-Wheeler (TN 38 BL 7412)',
        kind: 'cargo_auto',
        routeIdx: 0,
        targetWp: 1,
        x: -3,
        z: 8.4,
        speed: 4.8,
        driver: 'teenager',
        colorHex: 0x2f6b4e,
      },
      {
        id: 'traffic_bus_1',
        label: 'Coimbatore Town Bus (TN 38 AB 4022)',
        kind: 'town_bus',
        routeIdx: 1,
        targetWp: 0,
        x: 56,
        z: 11.7,
        speed: 4.6,
        driver: 'man_kurta_2',
        colorHex: 0x1e6b54,
      },
      {
        id: 'traffic_auto_2',
        label: 'Auto Rickshaw #2 (TN 38 AZ 5192)',
        kind: 'auto_rickshaw',
        routeIdx: 1,
        targetWp: 0,
        x: 14,
        z: 11.7,
        speed: 5.1,
        driver: 'man_casual',
        colorHex: 0xefb422,
      },
      {
        id: 'traffic_omni_van_1',
        label: 'Maruti Omni Van (TN 38 AK 2105)',
        kind: 'omni_van',
        routeIdx: 1,
        targetWp: 2,
        x: 10,
        z: 51.5,
        speed: 6.0,
        driver: 'office_woman',
        colorHex: 0xdbe2e8,
      },
      {
        id: 'traffic_bolero_1',
        label: 'Mahindra Bolero Pik-Up (TN 38 CF 6720)',
        kind: 'bolero_pikup',
        routeIdx: 0,
        targetWp: 2,
        x: 130.5,
        z: 28,
        speed: 5.4,
        driver: 'man_dhoti',
        colorHex: 0xc9d2da,
      },
      {
        id: 'traffic_lorry_1',
        label: 'Ashok Leyland Lorry (TN 38)',
        kind: 'ashok_leyland_lorry',
        routeIdx: 1,
        targetWp: 1,
        x: -43.5,
        z: 32,
        speed: 4.5,
        driver: 'man_kurta',
        colorHex: 0xd17e2a,
      },
      {
        id: 'traffic_bolero_west',
        label: 'Mahindra Bolero Pik-Up West (TN 38 CF 6720)',
        kind: 'bolero_pikup',
        routeIdx: 2,
        targetWp: 1,
        x: -105,
        z: -104.5,
        speed: 5.4,
        driver: 'man_shaven',
        colorHex: 0xc9d2da,
      },
      {
        id: 'traffic_lorry_west',
        label: 'Ashok Leyland Lorry West (TN 38)',
        kind: 'ashok_leyland_lorry',
        routeIdx: 2,
        targetWp: 2,
        x: -43.5,
        z: -56,
        speed: 4.6,
        driver: 'man_dhoti',
        colorHex: 0xd17e2a,
      },
      {
        id: 'traffic_omni_east',
        label: 'Maruti Omni Van East (TN 38 AK 2105)',
        kind: 'omni_van',
        routeIdx: 3,
        targetWp: 1,
        x: 136,
        z: -104.5,
        speed: 6.0,
        driver: 'office_woman',
        colorHex: 0xdbe2e8,
      },
      {
        id: 'traffic_bus_east',
        label: 'Coimbatore Town Bus East (TN 38 AB 4022)',
        kind: 'town_bus',
        routeIdx: 3,
        targetWp: 2,
        x: 176.5,
        z: 18,
        speed: 4.8,
        driver: 'man_kurta_2',
        colorHex: 0x1e6b54,
      },
      {
        id: 'traffic_ambulance_1',
        label: '108 Emergency Ambulance (TN 38 G 0108)',
        kind: 'ambulance',
        routeIdx: 0,
        targetWp: 1,
        x: 24,
        z: 8.4,
        speed: 6.2,
        driver: 'man_shaven',
        colorHex: 0xffffff,
      },
      {
        id: 'traffic_police_jeep_grand',
        label: 'TN-38 Police Patrol 1 (TN 38 P 0100)',
        kind: 'police_jeep',
        routeIdx: 0,
        targetWp: 3,
        x: 42,
        z: 56.5,
        speed: 6.4,
        driver: 'man_sunglasses',
        colorHex: 0x162b5c,
      },
      {
        id: 'traffic_police_jeep_south',
        label: 'TN-38 Police Patrol 2 (TN 38 P 0102)',
        kind: 'police_jeep',
        routeIdx: 1,
        targetWp: 2,
        x: -18,
        z: 51.5,
        speed: 6.2,
        driver: 'man_shaven',
        colorHex: 0x162b5c,
      },
      {
        id: 'traffic_police_jeep_west',
        label: 'TN-38 Police Patrol 3 (TN 38 P 0104)',
        kind: 'police_jeep',
        routeIdx: 2,
        targetWp: 1,
        x: -112,
        z: -104.5,
        speed: 6.1,
        driver: 'man_casual',
        colorHex: 0x162b5c,
      },
      {
        id: 'traffic_police_jeep_east',
        label: 'TN-38 Police Patrol 4 (TN 38 P 0106)',
        kind: 'police_jeep',
        routeIdx: 3,
        targetWp: 2,
        x: 176.5,
        z: -30,
        speed: 6.3,
        driver: 'man_sunglasses',
        colorHex: 0x162b5c,
      },
      {
        id: 'traffic_swift_city',
        label: 'Maruti Swift (TN 38 DS 2025)',
        kind: 'swift',
        routeIdx: 0,
        targetWp: 2,
        x: 130.5,
        z: 42,
        speed: 6.6,
        driver: 'office_woman',
        colorHex: 0x1d4ed8,
      },
      {
        id: 'traffic_dzire_city',
        label: 'Maruti Dzire (TN 38 DZ 4501)',
        kind: 'dzire',
        routeIdx: 1,
        targetWp: 0,
        x: 48,
        z: 11.7,
        speed: 6.5,
        driver: 'man_sunglasses',
        colorHex: 0xb91c1c,
      },
      {
        id: 'traffic_nexon_west',
        label: 'Tata Nexon (TN 38 NX 9001)',
        kind: 'tata_nexon',
        routeIdx: 2,
        targetWp: 3,
        x: -102,
        z: 56.5,
        speed: 6.4,
        driver: 'woman_hoodie',
        colorHex: 0x0f766e,
      },
      {
        id: 'traffic_innova_east',
        label: 'Toyota Innova Crysta (TN 38 IN 7777)',
        kind: 'innova_crysta',
        routeIdx: 3,
        targetWp: 3,
        x: 134,
        z: 116.5,
        speed: 6.8,
        driver: 'man_casual',
        colorHex: 0xd6d3d1,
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
        doorsOpen: false,
        brakeLightOn: false,
        fuel: 100,
        condition: 100,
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
      doorsOpen: false,
      brakeLightOn: false,
      fuel: 100,
      condition: 100,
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

  public removeVehicle(id: string): boolean {
    if (this.activeVehicleId === id) {
      this.activeVehicleId = null;
    }
    return this.vehicles.delete(id);
  }

  public spawnOwnedCarAtShowroom(
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    colorHex: number,
  ): DrivableVehicleState {
    const id = `owned_${kind}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`;
    const spec = VEHICLE_SPECS[kind];
    const v: DrivableVehicleState = {
      id,
      label: `Your ${spec.displayName} (${spec.plateNumber})`,
      kind,
      x,
      y: -0.02,
      z,
      yaw,
      speed: 0,
      steerInput: 0,
      leanAngle: 0,
      wheelSpin: 0,
      pedalPhase: 0,
      doorsOpen: false,
      brakeLightOn: false,
      fuel: 100,
      condition: 100,
      occupiedByPlayer: false,
      hasNpcDriver: false,
      npcDriverModel: 'man_casual',
      isTraffic: false,
      isOwnedPlayerCar: true,
      trafficRouteIdx: 0,
      trafficTargetWaypointIdx: 0,
      trafficLaneZ: z,
      trafficDir: 1,
      trafficCruiseSpeed: 0,
      bodyColorHex: colorHex,
      radius: spec.collisionRadius,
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

  public refuelAndRepairNearest(
    x: number,
    z: number,
    maxDist = 14,
  ): { ok: boolean; label: string; fuelAdded: number; damageFixed: number; totalCost: number } {
    const active = this.getActiveVehicle();
    let target: DrivableVehicleState | null = active;
    if (!target || Math.hypot(target.x - x, target.z - z) > maxDist) {
      let bestDist = maxDist;
      target = null;
      for (const v of this.vehicles.values()) {
        if (v.isTraffic) continue;
        const d = Math.hypot(v.x - x, v.z - z);
        if (d < bestDist) {
          bestDist = d;
          target = v;
        }
      }
    }
    if (!target) {
      return {
        ok: false,
        label: '',
        fuelAdded: 0,
        damageFixed: 0,
        totalCost: 0,
      };
    }
    const fuelAdded = Math.max(0, Math.round(100 - target.fuel));
    const damageFixed = Math.max(0, Math.round(100 - target.condition));
    const totalCost = Math.max(20, Math.round(fuelAdded * 1.4 + damageFixed * 2.2));
    target.fuel = 100;
    target.condition = 100;
    return {
      ok: true,
      label: target.label,
      fuelAdded,
      damageFixed,
      totalCost,
    };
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
    v.ambulanceDispatch = null;
    v.sirenActive = false;
    v.speed = 0;
    v.brakeLightOn = false;
    this.activeVehicleId = v.id;
    return {
      ok: true,
      vehicle: v,
      message: `Driving ${v.label} — W/S Drive · A/D Steer · Space Brake · O Doors · X Horn · Z Camera · E Exit`,
    };
  }

  public toggleDoors(vehicleId?: string): { ok: boolean; doorsOpen: boolean; vehicleLabel: string } {
    const v = vehicleId ? this.vehicles.get(vehicleId) : this.getActiveVehicle();
    if (!v) {
      return { ok: false, doorsOpen: false, vehicleLabel: '' };
    }
    v.doorsOpen = !v.doorsOpen;
    return {
      ok: true,
      doorsOpen: v.doorsOpen,
      vehicleLabel: v.label,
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
      [v.x + rightX * sideDist, v.z + rightZ * sideDist],
      [v.x - rightX * sideDist, v.z - rightZ * sideDist],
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
    v.vx = 0;
    v.vz = 0;
    v.lateralSpeed = 0;
    v.leanAngle = 0;
    v.pitchAngle = 0;
    v.isDrifting = false;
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

    // 3. Lead-Vehicle Following / Safe Bumper-to-Bumper Gap (sized by real half-lengths)
    if (desired > 0) {
      const myExt = VEHICLE_HALF_EXTENTS[v.kind];
      for (const other of this.vehicles.values()) {
        if (other.id === v.id) continue;
        const otherExt = VEHICLE_HALF_EXTENTS[other.kind];
        const dx = other.x - v.x;
        const dz = other.z - v.z;
        const along = dx * fwdX + dz * fwdZ;
        const minGap = myExt.hl + otherExt.hl + 4.2;
        if (along > 0.2 && along < minGap) {
          const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
          const otherFwdX = Math.sin(other.yaw);
          const otherFwdZ = Math.cos(other.yaw);
          const dirDot = fwdX * otherFwdX + fwdZ * otherFwdZ;
          // Ignore opposing vehicles passing safely in the opposite LHT lane
          if (dirDot < -0.5 && lateral > myExt.hw + otherExt.hw + 0.35) {
            continue;
          }
          const laneTol =
            other.isTraffic || other.occupiedByPlayer
              ? myExt.hw + otherExt.hw + 0.25
              : myExt.hw + otherExt.hw * 0.55;
          if (lateral < laneTol) {
            desired = 0;
            break;
          }
        }
      }
    }

    return desired;
  }

  public consumeAccidentEvents(): VehicleAccidentEvent[] {
    if (this.pendingAccidents.length === 0) return [];
    const out = this.pendingAccidents.slice();
    this.pendingAccidents.length = 0;
    return out;
  }

  public consumeAmbulanceAdmissions(): AmbulanceAdmissionEvent[] {
    if (this.pendingAdmissions.length === 0) return [];
    const out = this.pendingAdmissions.slice();
    this.pendingAdmissions.length = 0;
    return out;
  }

  public consumePoliceEscortEvents(): PoliceEscortEvent[] {
    if (this.pendingPoliceEscorts.length === 0) return [];
    const out = this.pendingPoliceEscorts.slice();
    this.pendingPoliceEscorts.length = 0;
    return out;
  }

  public getEscortingPoliceJeep(): DrivableVehicleState | null {
    for (const v of this.vehicles.values()) {
      if (v.policeEscort) return v;
    }
    return null;
  }

  public cancelPoliceEscort(): void {
    for (const v of this.vehicles.values()) {
      if (!v.policeEscort) continue;
      v.policeEscort = null;
      v.sirenActive = false;
      v.doorsOpen = false;
      if (v.id === 'veh_police_jeep_b2') {
        v.isTraffic = false;
        v.hasNpcDriver = false;
      }
    }
  }

  public dispatchPoliceJeepEscort(
    pickupX: number,
    pickupZ: number,
    stationX: number,
    stationZ: number,
    stationYaw = -Math.PI / 2,
  ): DrivableVehicleState | null {
    const jeeps = [
      this.vehicles.get('traffic_police_jeep_grand'),
      this.vehicles.get('traffic_police_jeep_south'),
      this.vehicles.get('traffic_police_jeep_west'),
      this.vehicles.get('traffic_police_jeep_east'),
      this.vehicles.get('veh_police_jeep_b2'),
    ].filter((v): v is DrivableVehicleState => Boolean(v && !v.occupiedByPlayer));

    if (jeeps.length === 0) return null;
    jeeps.sort((a, b) => Math.hypot(a.x - pickupX, a.z - pickupZ) - Math.hypot(b.x - pickupX, b.z - pickupZ));
    const jeep = jeeps[0];

    // Snap pickup point to the nearest open road lane near the suspect so the jeep arrives smoothly on asphalt
    const roadZs = [-102, -38, 10, 54, 114];
    let nearestRoadZ = 10;
    let bestZDist = Infinity;
    for (const rz of roadZs) {
      const d = Math.abs(pickupZ - rz);
      if (d < bestZDist) {
        bestZDist = d;
        nearestRoadZ = rz;
      }
    }
    const roadXs = [-164, -96, -46, 31, 94, 128, 174];
    let nearestRoadX = -46;
    let bestXDist = Infinity;
    for (const rx of roadXs) {
      const d = Math.abs(pickupX - rx);
      if (d < bestXDist) {
        bestXDist = d;
        nearestRoadX = rx;
      }
    }
    const snapOnZ = bestZDist <= bestXDist;
    const roadPickupX = snapOnZ ? Math.max(-164, Math.min(174, pickupX)) : nearestRoadX;
    const roadPickupZ = snapOnZ ? nearestRoadZ : Math.max(-104, Math.min(114, pickupZ));

    // Stage jeep smoothly on the same avenue 18m back if far away or behind the canal
    if (Math.hypot(jeep.x - roadPickupX, jeep.z - roadPickupZ) > 34) {
      if (snapOnZ) {
        const signX = roadPickupX >= 0 ? -1 : 1;
        jeep.x = Math.max(-162, Math.min(162, roadPickupX + signX * 18));
        jeep.z = roadPickupZ;
      } else {
        const signZ = roadPickupZ >= 0 ? -1 : 1;
        jeep.x = roadPickupX;
        jeep.z = Math.max(-102, Math.min(110, roadPickupZ + signZ * 18));
      }
      jeep.yaw = Math.atan2(roadPickupX - jeep.x, roadPickupZ - jeep.z);
    }

    jeep.isTraffic = true;
    jeep.hasNpcDriver = true;
    jeep.sirenActive = true;
    jeep.doorsOpen = false;
    jeep.policeEscort = {
      phase: 'to_suspect',
      pickupX: roadPickupX,
      pickupZ: roadPickupZ,
      stationX,
      stationZ,
      stationYaw,
      waypoints: [{ x: roadPickupX, z: roadPickupZ }],
      wpIdx: 0,
      timer: 0,
      transitSec: 0,
    };
    return jeep;
  }

  private buildPoliceReturnWaypoints(fromX: number, fromZ: number, stationX: number, stationZ: number): { x: number; z: number }[] {
    const pts: { x: number; z: number }[] = [];
    const crossesCanal = fromX > 36;
    if (crossesCanal) {
      const bridgeZ = Math.abs(fromZ - 54) < Math.abs(fromZ - 10) ? 54.0 : 10.0;
      if (Math.abs(fromZ - bridgeZ) > 4.0) {
        pts.push({ x: fromX > 88 ? 94.0 : fromX, z: fromZ });
        pts.push({ x: 94.0, z: bridgeZ });
      }
      pts.push({ x: 85.0, z: bridgeZ });
      pts.push({ x: 39.0, z: bridgeZ });
    } else if (fromZ > 32 || fromZ < -32 || Math.abs(fromX + 46) > 8) {
      const nearEW = Math.abs(fromZ - 54) < Math.abs(fromZ - 10) ? 54.0 : Math.abs(fromZ + 38) < 16 ? -38.0 : 10.0;
      if (Math.abs(fromZ - nearEW) > 4.0) {
        pts.push({ x: fromX, z: nearEW });
      }
    }
    // Enter RS Puram West Ave (x = -46) cleanly south of the Side Parking Bay (z = -9.6), then turn right into the Side Bay!
    pts.push({ x: -46.0, z: Math.abs(fromZ - 10) < 22 ? 10.0 : fromZ > 0 ? 10.0 : -38.0 });
    pts.push({ x: -46.0, z: stationZ });
    pts.push({ x: -41.0, z: stationZ });
    pts.push({ x: stationX, z: stationZ });
    return pts;
  }

  public dispatchAmbulanceTo(
    patientId: string,
    patientName: string,
    targetX: number,
    targetZ: number,
    hospitalId: string,
    hospitalX: number,
    hospitalZ: number,
  ): DrivableVehicleState | null {
    // Prefer the patrolling 108 ambulance (if not player-occupied & idle), else hospital bay ambulance
    const candidates = [
      this.vehicles.get('traffic_ambulance_1'),
      this.vehicles.get('veh_hosp_amb_1'),
      this.vehicles.get('veh_hosp_amb_2'),
    ].filter((v): v is DrivableVehicleState => Boolean(v && !v.occupiedByPlayer));

    const idle = candidates.find((c) => !c.ambulanceDispatch) ?? candidates[0];
    if (!idle) return null;

    idle.isTraffic = true;
    idle.hasNpcDriver = true;
    idle.sirenActive = true;
    idle.doorsOpen = false;
    idle.ambulanceDispatch = {
      phase: 'to_patient',
      patientId,
      patientName,
      targetX,
      targetZ,
      hospitalId,
      hospitalX,
      hospitalZ,
      timer: 0,
    };
    return idle;
  }

  public isAmbulanceBusy(patientId: string): boolean {
    for (const v of this.vehicles.values()) {
      if (v.ambulanceDispatch?.patientId === patientId) return true;
    }
    return false;
  }

  public update(
    dt: number,
    playerInput: VehicleControlInput | null,
    collision: VehicleCollisionQuery,
  ): void {
    const stepDt = Math.max(0.001, Math.min(dt, 0.08));
    this.simTimeSec = collision.simTimeSec ?? (this.simTimeSec + stepDt);
    this.accidentCooldown = Math.max(0, this.accidentCooldown - stepDt);
    const bounds = collision.bounds ?? OPEN_WORLD_BOUNDS;

    for (const v of this.vehicles.values()) {
      if (v.occupiedByPlayer && playerInput) {
        const spec = VEHICLE_SPECS[v.kind];
        const handling = VEHICLE_HANDLING[v.kind];
        const topSpeed = spec.maxForwardSpeed * (playerInput.boost ? 1.2 : 1.0);
        const throttle = Math.max(-1, Math.min(1, playerInput.throttle));
        const steerTarget = Math.max(-1, Math.min(1, playerInput.steer));
        // Speed-sensitive GTA V steering ramp: snappy low-speed city turns + smooth centering on release
        const steerBlend = (steerTarget === 0 ? 14.0 : 9.5) * stepDt;
        v.steerInput += (steerTarget - v.steerInput) * Math.min(1, steerBlend);
        if (steerTarget === 0 && Math.abs(v.steerInput) < 0.005) {
          v.steerInput = 0;
        }

        const fuelCap = v.fuel <= 0.5 ? 2.8 : topSpeed;
        const condScale = 0.78 + 0.22 * (Math.max(0, Math.min(100, v.condition)) / 100);
        const effTopSpeed = fuelCap * condScale;
        const drainRate = Math.abs(throttle) > 0.05 ? 0.55 : 0.06;
        v.fuel = Math.max(0, v.fuel - drainRate * stepDt);

        const prevFwdX = Math.sin(v.yaw);
        const prevFwdZ = Math.cos(v.yaw);
        const prevRightX = Math.cos(v.yaw);
        const prevRightZ = -Math.sin(v.yaw);
        const curVx = v.vx ?? prevFwdX * v.speed;
        const curVz = v.vz ?? prevFwdZ * v.speed;
        let forwardVel = curVx * prevFwdX + curVz * prevFwdZ;
        let lateralVel = curVx * prevRightX + curVz * prevRightZ;
        const prevForwardVel = forwardVel;

        const isHandbrakeDrift =
          playerInput.brake && Math.abs(forwardVel) > 4.2 && Math.abs(v.steerInput) > 0.16;
        v.isDrifting = isHandbrakeDrift;

        if (playerInput.brake) {
          // Handbrake powerslide preserves momentum while bleeding speed cleanly; stationary/straight slams full brake
          const decel = (isHandbrakeDrift ? spec.brakeDecel * 0.42 : spec.brakeDecel) * stepDt;
          if (Math.abs(forwardVel) <= decel) forwardVel = 0;
          else forwardVel -= Math.sign(forwardVel) * decel;
          v.brakeLightOn = true;
        } else if (Math.abs(throttle) > 0.02) {
          v.brakeLightOn = throttle < 0 && forwardVel > 0.3;
          if (throttle > 0) {
            if (forwardVel < -0.2) {
              forwardVel += spec.brakeDecel * 1.05 * stepDt;
            } else {
              // Progressive GTA V launch torque curve tapering smoothly toward top gear
              const speedRatio = Math.min(1, Math.max(0, forwardVel) / Math.max(1, effTopSpeed));
              const torqueCurve = 1.06 - 0.22 * speedRatio;
              forwardVel = Math.min(effTopSpeed, forwardVel + throttle * spec.accel * torqueCurve * stepDt);
            }
          } else {
            if (forwardVel > 0.4) {
              forwardVel -= spec.brakeDecel * stepDt;
            } else {
              forwardVel = Math.max(-spec.maxReverseSpeed, forwardVel + throttle * spec.accel * 0.78 * stepDt);
            }
          }
        } else {
          v.brakeLightOn = false;
          forwardVel *= Math.exp(-spec.coastDrag * 0.85 * stepDt);
          if (Math.abs(forwardVel) < 0.05) forwardVel = 0;
        }

        const absSpeed = Math.abs(forwardVel);
        const speedNorm = absSpeed < 0.2 ? 0 : Math.min(1, Math.max(0.28, absSpeed / 2.4));
        const highSpeedStability = 1 - 0.28 * Math.min(1, absSpeed / Math.max(1, topSpeed));
        const driftYawMult = isHandbrakeDrift ? 1.34 : 1.0;
        const turnSign = forwardVel >= -0.1 ? 1 : -1;
        const yawDelta =
          -v.steerInput * spec.turnRate * speedNorm * highSpeedStability * driftYawMult * turnSign * stepDt;
        v.yaw += yawDelta;

        // Recompute body frame after turn & damp sideways tire slip (GTA V grip vs rear powerslide!)
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const rightX = Math.cos(v.yaw);
        const rightZ = -Math.sin(v.yaw);
        const speedSlipCut =
          !isHandbrakeDrift && absSpeed > 11 && Math.abs(v.steerInput) > 0.65 ? 0.65 : 1.0;
        const activeGrip = (isHandbrakeDrift ? handling.driftGrip : handling.grip) * speedSlipCut;
        // Steering injects mild lateral weight shift when drifting
        if (isHandbrakeDrift) {
          lateralVel += v.steerInput * Math.min(8, absSpeed * 0.42) * stepDt;
        }
        lateralVel *= Math.exp(-activeGrip * stepDt);
        if (Math.abs(lateralVel) < 0.02) lateralVel = 0;

        v.speed = forwardVel;
        v.lateralSpeed = lateralVel;
        const moveVx = fwdX * forwardVel + rightX * lateralVel;
        const moveVz = fwdZ * forwardVel + rightZ * lateralVel;
        v.vx = moveVx;
        v.vz = moveVz;

        // Authentic suspension roll + throttle squat / brake nose-dive
        const targetLean =
          v.kind === 'tvs_xl100'
            ? -v.steerInput * speedNorm * handling.rollScale
            : (v.steerInput * speedNorm + lateralVel * 0.06) * handling.rollScale;
        v.leanAngle += (targetLean - v.leanAngle) * Math.min(1, 10 * stepDt);

        const accelLong = Math.max(-18, Math.min(18, (forwardVel - prevForwardVel) / Math.max(0.01, stepDt)));
        const targetPitch = -accelLong * 0.003 * (handling.pitchScale / 0.022);
        const curPitch = v.pitchAngle ?? 0;
        v.pitchAngle = curPitch + (targetPitch - curPitch) * Math.min(1, 11 * stepDt);

        const moveDist = forwardVel * stepDt;
        let nx = v.x + moveVx * stepDt;
        let nz = v.z + moveVz * stepDt;

        nx = Math.max(bounds.minX + v.radius, Math.min(bounds.maxX - v.radius, nx));
        nz = Math.max(bounds.minZ + v.radius, Math.min(bounds.maxZ - v.radius, nz));

        let hitWall = false;
        let hitOtherVehicleId: string | undefined;
        const impactSpeed = Math.abs(v.speed);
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
              hitOtherVehicleId = other.id;
            }
          }
        }

        // Check pedestrian impact for accident reporting
        if (impactSpeed > 2.2 && collision.pedestrians && this.accidentCooldown <= 0) {
          for (let pi = 0; pi < collision.pedestrians.length; pi++) {
            const p = collision.pedestrians[pi];
            const pedRes = resolveCircleVsVehicleObb(p.x, p.z, 0.42, {
              x: nx,
              z: nz,
              yaw: v.yaw,
              kind: v.kind,
            });
            if (pedRes.collided) {
              this.accidentCooldown = 2.6;
              this.pendingAccidents.push({
                x: p.x,
                z: p.z,
                impactSpeed,
                hitPedestrianId: p.id,
              });
              v.speed *= 0.45;
              break;
            }
          }
        }

        if (hitOtherVehicleId && impactSpeed > 4.0 && this.accidentCooldown <= 0) {
          this.accidentCooldown = 2.6;
          this.pendingAccidents.push({
            x: nx,
            z: nz,
            impactSpeed,
            hitVehicleId: hitOtherVehicleId,
          });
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
          if (impactSpeed > 4.2) {
            v.condition = Math.max(15, v.condition - Math.min(12, impactSpeed * 0.65));
          }
          v.speed *= 0.45;
          v.vx = (v.vx ?? 0) * 0.4;
          v.vz = (v.vz ?? 0) * 0.4;
          v.lateralSpeed = 0;
        }

        v.x = nx;
        v.z = nz;
        v.wheelSpin += moveDist / 0.24;
        if (collision.sampleGroundY) {
          const gy = collision.sampleGroundY(v.x, v.z);
          v.y += (gy - v.y) * Math.min(1, 14 * stepDt);
        }
      } else if (v.ambulanceDispatch) {
        const disp = v.ambulanceDispatch;
        v.sirenActive = true;
        if (disp.phase === 'to_patient' || disp.phase === 'to_hospital') {
          const destX = disp.phase === 'to_patient' ? disp.targetX : disp.hospitalX;
          const destZ = disp.phase === 'to_patient' ? disp.targetZ : disp.hospitalZ;
          // Route cleanly via Grand Ave / Canal Bridges if crossing the canal
          let aimX = destX;
          let aimZ = destZ;
          const crossesCanal = (v.x < 40 && destX > 84) || (v.x > 84 && destX < 40);
          const onBridge = v.x >= 38 && v.x <= 86;
          if (crossesCanal && !onBridge) {
            const useSouthBridge = Math.abs(v.z - 54) < Math.abs(v.z - 10);
            const bridgeZ = useSouthBridge ? 54.0 : 10.0;
            const entryX = v.x < 40 ? 39.0 : 85.0;
            if (Math.hypot(v.x - entryX, v.z - bridgeZ) > 3.0) {
              aimX = entryX;
              aimZ = bridgeZ;
            }
          } else if (onBridge) {
            aimZ = Math.abs(v.z - 54) < Math.abs(v.z - 10) ? 54.0 : 10.0;
          }

          const dx = aimX - v.x;
          const dz = aimZ - v.z;
          const dist = Math.hypot(dx, dz);
          const destDist = Math.hypot(destX - v.x, destZ - v.z);

          if (destDist <= 4.2) {
            v.speed = 0;
            v.brakeLightOn = true;
            v.doorsOpen = true;
            disp.phase = disp.phase === 'to_patient' ? 'loading' : 'unloading';
            disp.timer = 2.6;
          } else if (dist > 0.2) {
            const targetYaw = Math.atan2(dx, dz);
            v.yaw = lerpAngle(v.yaw, targetYaw, 6.5 * stepDt);
            const desired = Math.min(9.5, Math.max(4.5, destDist * 0.9));
            v.speed += (desired - v.speed) * Math.min(1, 5.0 * stepDt);
            v.brakeLightOn = false;
            const stepDist = v.speed * stepDt;
            const nx = v.x + Math.sin(v.yaw) * stepDist;
            const nz = v.z + Math.cos(v.yaw) * stepDist;
            if (!collision.isBlockedAt?.(nx, nz, v.radius * 0.8)) {
              v.x = nx;
              v.z = nz;
            } else {
              // Slide along X or Z so ambulance navigates smoothly around corners
              if (!collision.isBlockedAt?.(nx, v.z, v.radius * 0.8)) v.x = nx;
              else if (!collision.isBlockedAt?.(v.x, nz, v.radius * 0.8)) v.z = nz;
              else {
                v.x = nx;
                v.z = nz;
              }
            }
            v.wheelSpin += stepDist / 0.24;
          }
        } else {
          v.speed = 0;
          v.brakeLightOn = true;
          disp.timer -= stepDt;
          if (disp.timer <= 0) {
            v.doorsOpen = false;
            if (disp.phase === 'loading') {
              disp.phase = 'to_hospital';
            } else {
              this.pendingAdmissions.push({
                patientId: disp.patientId,
                patientName: disp.patientName,
                hospitalId: disp.hospitalId,
              });
              v.ambulanceDispatch = null;
              v.sirenActive = false;
              if (v.id !== 'traffic_ambulance_1') {
                v.isTraffic = false;
              }
            }
          }
        }
        if (collision.sampleGroundY) {
          v.y = collision.sampleGroundY(v.x, v.z);
        }
      } else if (v.policeEscort) {
        const esc = v.policeEscort;
        v.sirenActive = true;
        v.hasNpcDriver = true;
        esc.transitSec += stepDt;

        if (esc.phase === 'to_suspect' || esc.phase === 'to_station') {
          const wp = esc.waypoints[Math.min(esc.wpIdx, esc.waypoints.length - 1)] ?? {
            x: esc.phase === 'to_suspect' ? esc.pickupX : esc.stationX,
            z: esc.phase === 'to_suspect' ? esc.pickupZ : esc.stationZ,
          };
          const dx = wp.x - v.x;
          const dz = wp.z - v.z;
          const distToWp = Math.hypot(dx, dz);
          const isFinalWp = esc.wpIdx >= esc.waypoints.length - 1;

          if (!isFinalWp && distToWp <= 2.6) {
            esc.wpIdx += 1;
          }

          const finalDestX = esc.phase === 'to_suspect' ? esc.pickupX : esc.stationX;
          const finalDestZ = esc.phase === 'to_suspect' ? esc.pickupZ : esc.stationZ;
          const destDist = Math.hypot(finalDestX - v.x, finalDestZ - v.z);
          const pickupTimeout = esc.phase === 'to_suspect' && esc.transitSec > 3.6;
          const stationTimeout = esc.phase === 'to_station' && esc.transitSec > 14.0;

          if ((isFinalWp && destDist <= (esc.phase === 'to_suspect' ? 3.5 : 1.6)) || pickupTimeout || stationTimeout) {
            v.speed = 0;
            v.brakeLightOn = true;
            v.doorsOpen = true;
            if (esc.phase === 'to_station') {
              v.x = esc.stationX;
              v.z = esc.stationZ;
              v.yaw = esc.stationYaw;
            }
            esc.phase = esc.phase === 'to_suspect' ? 'boarding' : 'unloading';
            esc.timer = esc.phase === 'boarding' ? 0.65 : 0.65;
          } else if (distToWp > 0.15) {
            const targetYaw = Math.atan2(dx, dz);
            v.yaw = lerpAngle(v.yaw, targetYaw, 8.5 * stepDt);
            const desired =
              esc.phase === 'to_suspect'
                ? Math.min(11.5, Math.max(5.5, destDist * 1.25))
                : Math.min(13.0, Math.max(4.2, destDist * 1.05));
            v.speed += (desired - v.speed) * Math.min(1, 6.2 * stepDt);
            v.brakeLightOn = false;
            const stepDist = v.speed * stepDt;
            v.x += Math.sin(v.yaw) * stepDist;
            v.z += Math.cos(v.yaw) * stepDist;
            v.wheelSpin += stepDist / 0.24;
          }
        } else {
          v.speed = 0;
          v.brakeLightOn = true;
          esc.timer -= stepDt;
          if (esc.timer <= 0) {
            v.doorsOpen = false;
            if (esc.phase === 'boarding') {
              esc.phase = 'to_station';
              esc.transitSec = 0;
              esc.waypoints = this.buildPoliceReturnWaypoints(v.x, v.z, esc.stationX, esc.stationZ);
              esc.wpIdx = 0;
              this.pendingPoliceEscorts.push({
                type: 'boarded',
                vehicleId: v.id,
                x: v.x,
                z: v.z,
                yaw: v.yaw,
              });
            } else {
              v.x = esc.stationX;
              v.z = esc.stationZ;
              v.yaw = esc.stationYaw;
              this.pendingPoliceEscorts.push({
                type: 'arrived_station',
                vehicleId: v.id,
                x: v.x,
                z: v.z,
                yaw: v.yaw,
              });
              v.policeEscort = null;
              v.sirenActive = false;
              if (v.id === 'veh_police_jeep_b2') {
                v.isTraffic = false;
                v.hasNpcDriver = false;
              }
            }
          }
        }
        if (collision.sampleGroundY) {
          v.y = collision.sampleGroundY(v.x, v.z);
        }
      } else if (v.isTraffic) {
        const route = TRAFFIC_LOOPS[v.trafficRouteIdx % TRAFFIC_LOOPS.length];
        const targetPt = route[v.trafficTargetWaypointIdx % route.length];
        const dx = targetPt.x - v.x;
        const dz = targetPt.z - v.z;
        const distToPt = Math.hypot(dx, dz);

        if (distToPt < 1.8) {
          v.trafficTargetWaypointIdx = (v.trafficTargetWaypointIdx + 1) % route.length;
        }

        const nextPt = route[v.trafficTargetWaypointIdx % route.length];
        const prevPt = route[(v.trafficTargetWaypointIdx + route.length - 1) % route.length];
        const segDx = nextPt.x - prevPt.x;
        const segDz = nextPt.z - prevPt.z;
        const segLen = Math.hypot(segDx, segDz) || 1;
        const segDirX = segDx / segLen;
        const segDirZ = segDz / segLen;
        // Blend straight-ahead along lane + slight pull back toward segment centerline (keeps buses out of opposite lane)
        const relX = v.x - prevPt.x;
        const relZ = v.z - prevPt.z;
        const proj = Math.max(0, Math.min(segLen, relX * segDirX + relZ * segDirZ));
        const aimAhead = Math.min(segLen, proj + 7.5);
        const aimX = prevPt.x + segDirX * aimAhead;
        const aimZ = prevPt.z + segDirZ * aimAhead;
        const targetYaw = Math.atan2(aimX - v.x, aimZ - v.z);
        v.yaw = lerpAngle(v.yaw, targetYaw, 8.5 * stepDt);

        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const desiredSpeed = this.computeTrafficDesiredSpeed(
          v,
          fwdX,
          fwdZ,
          this.simTimeSec,
          collision.pedestrians,
        );

        const rate = desiredSpeed < v.speed ? 16.0 : 5.5;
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
        if (collision.sampleGroundY) {
          v.y = collision.sampleGroundY(v.x, v.z);
        }
      }
    }
  }
}
