export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldWalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlayerMoveInput {
  x: number;
  z: number;
  yaw: number;
  forward: number; // -1..1
  strafe: number; // -1..1
  sprint: boolean;
  dt: number;
  radius: number;
  bounds: WorldWalkBounds;
  colliders: readonly AabbCollider[];
  shutterClosed: boolean;
}

export interface PlayerMoveResult {
  x: number;
  z: number;
  movedDistance: number;
}

export const WALK_SPEED_MPS = 3.25;
export const SPRINT_SPEED_MPS = 4.9;
export const PLAYER_COLLISION_RADIUS = 0.32;

// Full walkable Coimbatore neighborhood: inside shop, veranda, side alleys, back lane, street & far footpath
export const NEIGHBORHOOD_WALK_BOUNDS: WorldWalkBounds = {
  minX: -22.5,
  maxX: 22.5,
  minZ: -9.8,
  maxZ: 15.2,
};

// Full open-world city_map.glb perimeter (scaled 0.01 around offset (-100, -0.22, +145))
export const OPEN_WORLD_BOUNDS: WorldWalkBounds = {
  minX: -265,
  maxX: 385,
  minZ: -410,
  maxZ: 145,
};

// Shop doorway shutter gate blocker (only active while shutter is closed / still rolling up)
export const SHUTTER_GATE_COLLIDER: AabbCollider = {
  minX: -2.14,
  maxX: 2.14,
  minZ: 3.5,
  maxZ: 3.96,
};

/**
 * Clamp sudden OS/Chromium Pointer Lock spikes (e.g., first frame after lock emitting +/-900px)
 * while preserving snappy 360-degree mouse flicks.
 */
export function clampMouseLookDelta(
  dx: number,
  dy: number,
  maxStepPx = 95,
): { dx: number; dy: number } {
  const safeDx = Number.isFinite(dx) ? Math.max(-maxStepPx, Math.min(maxStepPx, dx)) : 0;
  const safeDy = Number.isFinite(dy) ? Math.max(-maxStepPx, Math.min(maxStepPx, dy)) : 0;
  return { dx: safeDx || 0, dy: safeDy || 0 };
}

/**
 * Frame-rate independent exponential smoothing for camera yaw/pitch & elevation transitions.
 */
export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const alpha = 1 - Math.exp(-lambda * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/**
 * Resolves a circle of given radius against an axis-aligned box by pushing the circle
 * out along the shortest penetration axis. Enables silky wall-sliding around corners
 * instead of snagging or freezing on walls/counters.
 */
export function resolveCircleVsAabb(
  x: number,
  z: number,
  radius: number,
  box: AabbCollider,
): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  // Circle center is inside the AABB (distSq === 0): push out along shallowest face
  if (distSq < 1e-8) {
    const penLeft = Math.abs(x - box.minX);
    const penRight = Math.abs(box.maxX - x);
    const penBack = Math.abs(z - box.minZ);
    const penFront = Math.abs(box.maxZ - z);
    const minPen = Math.min(penLeft, penRight, penBack, penFront);
    if (minPen === penLeft) return { x: box.minX - radius, z, collided: true };
    if (minPen === penRight) return { x: box.maxX + radius, z, collided: true };
    if (minPen === penBack) return { x, z: box.minZ - radius, collided: true };
    return { x, z: box.maxZ + radius, collided: true };
  }

  const dist = Math.sqrt(distSq);
  const overlap = radius - dist;
  return {
    x: x + (dx / dist) * overlap,
    z: z + (dz / dist) * overlap,
    collided: true,
  };
}

/**
 * Advances the first-person player in world space using yaw-relative forward/strafe input,
 * smooth circle-vs-AABB wall sliding (2 relaxation passes), shutter gate check, and world clamping.
 */
export function stepFirstPersonMovement(input: PlayerMoveInput): PlayerMoveResult {
  let fwd = input.forward;
  let str = input.strafe;
  const magSq = fwd * fwd + str * str;
  if (magSq < 1e-6 || input.dt <= 0) {
    return { x: input.x, z: input.z, movedDistance: 0 };
  }
  if (magSq > 1) {
    const inv = 1 / Math.sqrt(magSq);
    fwd *= inv;
    str *= inv;
  }

  const speed = input.sprint ? SPRINT_SPEED_MPS : WALK_SPEED_MPS;
  const stepDist = speed * input.dt;

  const forwardX = -Math.sin(input.yaw);
  const forwardZ = -Math.cos(input.yaw);
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  let nextX = input.x + (forwardX * fwd + rightX * str) * stepDist;
  let nextZ = input.z + (forwardZ * fwd + rightZ * str) * stepDist;

  // Clamp to outer neighborhood perimeter
  nextX = Math.max(input.bounds.minX, Math.min(input.bounds.maxX, nextX));
  nextZ = Math.max(input.bounds.minZ, Math.min(input.bounds.maxZ, nextZ));

  // Two relaxation passes guarantee smooth corner sliding across touching walls/counters
  for (let pass = 0; pass < 2; pass++) {
    if (input.shutterClosed) {
      const gate = resolveCircleVsAabb(nextX, nextZ, input.radius, SHUTTER_GATE_COLLIDER);
      nextX = gate.x;
      nextZ = gate.z;
    }
    for (let i = 0; i < input.colliders.length; i++) {
      const res = resolveCircleVsAabb(nextX, nextZ, input.radius, input.colliders[i]);
      nextX = res.x;
      nextZ = res.z;
    }
    nextX = Math.max(input.bounds.minX, Math.min(input.bounds.maxX, nextX));
    nextZ = Math.max(input.bounds.minZ, Math.min(input.bounds.maxZ, nextZ));
  }

  const movedDistance = Math.hypot(nextX - input.x, nextZ - input.z);
  return { x: nextX, z: nextZ, movedDistance };
}

/**
 * Returns the physical ground surface Y height at any walkable (x, z) coordinate
 * across the interior shop floor, raised veranda, Coimbatore roadway, and far sidewalk.
 */
export function getGroundElevationAt(x: number, z: number): number {
  // Inside main Chai Shop floor (enlarged 10.8m x 8.5m interior)
  if (x >= -5.4 && x <= 5.4 && z >= -4.8 && z <= 3.72) {
    return 0.0;
  }
  // Raised concrete shop veranda & front footpath apron
  if (x >= -6.4 && x <= 6.4 && z > 3.72 && z <= 6.65) {
    return -0.015;
  }
  // Far Kovai Nagar pedestrian sidewalk & bus stop platform
  if (z >= 13.1 && z <= 15.8) {
    return 0.04;
  }
  // Coimbatore street roadway & flanking footpaths
  if (z >= 6.65 && z < 13.1) {
    return -0.02;
  }
  // Side alleys & rear lane ground
  return -0.14;
}

export function getOpenWorldElevationAt(
  x: number,
  z: number,
  sampleCityY?: (wx: number, wz: number) => number | null,
): number {
  // Inside main Chai Shop floor
  if (x >= -5.4 && x <= 5.4 && z >= -4.8 && z <= 3.72) {
    return 0.0;
  }
  // Left & Right real neighbor shop interiors + across-the-street real open shops
  if (z >= -4.8 && z <= 3.72 && ((x >= -15.6 && x <= -7.4) || (x >= 7.4 && x <= 15.6))) {
    return 0.0;
  }
  if (z >= 15.6 && z <= 23.6 && x >= -15.2 && x <= 7.0) {
    return 0.04;
  }
  // Continuous front sidewalk apron in front of neighboring shops
  if (x >= -26 && x <= 26 && z > 3.72 && z <= 6.65) {
    return -0.015;
  }
  // Far Kovai Nagar pedestrian sidewalk
  if (z >= 13.1 && z <= 16.0 && x >= -26 && x <= 26) {
    return 0.04;
  }
  // Kovai Canal Bridge deck spanning x = 44..124, z = 6.2..13.8
  if (x >= 44 && x <= 124 && z >= 6.2 && z <= 13.8) {
    return 0.08;
  }
  // Coimbatore street roadway
  if (z >= 6.65 && z < 13.1 && x >= -32 && x <= 44) {
    return -0.02;
  }
  const cityY = sampleCityY?.(x, z);
  if (cityY !== null && cityY !== undefined && Number.isFinite(cityY)) {
    return cityY;
  }
  if (z >= 6.65 && z < 13.1) return -0.02;
  return -0.04;
}
