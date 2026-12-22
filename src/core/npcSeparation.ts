/**
 * Unified spatial-hash NPC separation & anti-ghosting solver.
 * Prevents any two human agents across different subsystems (Ambient Pedestrians,
 * Coimbatore Citizens, Patrol Police, Shop Customers, Shop Employees, Other-Shop
 * Residents, and Hospital Staff/Patients) from walking through each other like ghosts,
 * and ensures solid player-vs-NPC personal-space collision.
 */

export interface SeparableNpcBody {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** True when stationary (waiting, seated, praying, lying in hospital bed, knocked down) */
  stationary: boolean;
  /** Optional vertical floor Y so upper-floor NPCs don't collide with ground-floor NPCs */
  y?: number;
  applyPos: (x: number, z: number) => void;
}

export type BlockedQuery = (x: number, z: number, radius: number) => boolean;

const CELL_SIZE = 2.0;
const _grid = new Map<number, number[]>();
const _pool: number[][] = [];

function cellHash(cx: number, cz: number): number {
  return ((cx + 512) << 10) ^ (cz + 512);
}

function getBucket(): number[] {
  return _pool.pop() ?? [];
}

/**
 * Resolves circle-vs-circle overlap across ALL active NPCs in 3 relaxation passes.
 * Stationary agents act as heavy obstacles (`invMass = 0.08` vs `1.0` for movers)
 * so walking NPCs smoothly step around standing/waiting NPCs instead of passing through them.
 */
export function resolveGlobalNpcSeparation(
  bodies: readonly SeparableNpcBody[],
  isBlocked?: BlockedQuery,
  passes = 3,
): void {
  const n = bodies.length;
  if (n < 2) return;

  for (let pass = 0; pass < passes; pass++) {
    for (const arr of _grid.values()) {
      arr.length = 0;
      _pool.push(arr);
    }
    _grid.clear();

    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      const cx = Math.floor(b.x / CELL_SIZE);
      const cz = Math.floor(b.z / CELL_SIZE);
      const key = cellHash(cx, cz);
      let bucket = _grid.get(key);
      if (!bucket) {
        bucket = getBucket();
        _grid.set(key, bucket);
      }
      bucket.push(i);
    }

    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      const cx = Math.floor(a.x / CELL_SIZE);
      const cz = Math.floor(a.z / CELL_SIZE);

      for (let dxCell = -1; dxCell <= 1; dxCell++) {
        for (let dzCell = -1; dzCell <= 1; dzCell++) {
          const bucket = _grid.get(cellHash(cx + dxCell, cz + dzCell));
          if (!bucket) continue;

          for (let bi = 0; bi < bucket.length; bi++) {
            const j = bucket[bi];
            if (j <= i) continue;
            const b = bodies[j];

            if (a.y !== undefined && b.y !== undefined && Math.abs(a.y - b.y) > 1.6) {
              continue;
            }
            if (a.stationary && b.stationary) continue;

            const minSep = a.radius + b.radius;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const dSq = dx * dx + dz * dz;
            if (dSq >= minSep * minSep) continue;

            let nx: number;
            let nz: number;
            let dist: number;
            if (dSq < 1e-6) {
              // Deterministic tie-breaker angle so exact-zero overlaps separate cleanly
              const ang = ((i * 1.6180339 + j * 0.754877) % 1) * Math.PI * 2;
              nx = Math.cos(ang);
              nz = Math.sin(ang);
              dist = 0;
            } else {
              dist = Math.sqrt(dSq);
              nx = dx / dist;
              nz = dz / dist;
            }

            const overlap = minSep - dist;
            const wA = a.stationary ? 0.05 : 1.0;
            const wB = b.stationary ? 0.05 : 1.0;
            const wSum = wA + wB;
            const shareA = wA / wSum;
            const shareB = wB / wSum;

            // Add slight right-shoulder tangential bias to prevent head-on oscillation
            const tx = -nz;
            const tz = nx;
            const tangent = overlap * 0.22;

            const nextAx = a.x - nx * overlap * shareA + tx * tangent * shareA;
            const nextAz = a.z - nz * overlap * shareA + tz * tangent * shareA;
            const nextBx = b.x + nx * overlap * shareB - tx * tangent * shareB;
            const nextBz = b.z + nz * overlap * shareB - tz * tangent * shareB;

            if (!a.stationary && (!isBlocked || !isBlocked(nextAx, nextAz, a.radius * 0.9))) {
              a.x = nextAx;
              a.z = nextAz;
              a.applyPos(nextAx, nextAz);
            }
            if (!b.stationary && (!isBlocked || !isBlocked(nextBx, nextBz, b.radius * 0.9))) {
              b.x = nextBx;
              b.z = nextBz;
              b.applyPos(nextBx, nextBz);
            }
          }
        }
      }
    }
  }
}

/**
 * Resolves the player's horizontal position against all nearby standing/walking NPCs
 * so the player cannot walk through NPCs like a ghost (unless jumping clearly overhead).
 */
export function resolvePlayerVsNpcs(
  px: number,
  pz: number,
  playerRadius: number,
  playerGroundOffsetY: number,
  bodies: readonly SeparableNpcBody[],
  isBlocked?: BlockedQuery,
): { x: number; z: number; collided: boolean } {
  // If jumping high (> 0.95m above ground), player can leap over crouching/low obstacles
  if (playerGroundOffsetY > 1.25) {
    return { x: px, z: pz, collided: false };
  }

  let x = px;
  let z = pz;
  let collided = false;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.y !== undefined && Math.abs(b.y) > 1.6) continue;
      const minSep = playerRadius + b.radius * 0.92;
      const dx = x - b.x;
      const dz = z - b.z;
      const dSq = dx * dx + dz * dz;
      if (dSq >= minSep * minSep) continue;

      collided = true;
      const dist = dSq > 1e-6 ? Math.sqrt(dSq) : 0;
      const nx = dist > 0 ? dx / dist : 1;
      const nz = dist > 0 ? dz / dist : 0;
      const overlap = minSep - dist;

      // Split push slightly so player stops solidly while unseated NPC yields a tiny step
      const playerShare = b.stationary ? 1.0 : 0.72;
      const npcShare = 1.0 - playerShare;
      const candPx = x + nx * overlap * playerShare;
      const candPz = z + nz * overlap * playerShare;
      if (!isBlocked || !isBlocked(candPx, candPz, playerRadius)) {
        x = candPx;
        z = candPz;
      }
      if (!b.stationary && npcShare > 0) {
        const candBx = b.x - nx * overlap * npcShare;
        const candBz = b.z - nz * overlap * npcShare;
        if (!isBlocked || !isBlocked(candBx, candBz, b.radius * 0.9)) {
          b.x = candBx;
          b.z = candBz;
          b.applyPos(candBx, candBz);
        }
      }
    }
  }

  return { x, z, collided };
}
