/**
 * Pure camera mouse-look & mobile landscape coordinate helpers.
 * Decoupled from DOM/Three.js so orientation and 360-degree camera math are deterministic and unit-tested.
 */

export const MIN_LOOK_PITCH = -1.15;
export const MAX_LOOK_PITCH = 1.08;

export interface CameraAngles {
  yaw: number;
  pitch: number;
}

/**
 * Applies unbounded 360-degree horizontal yaw and safely clamped vertical pitch.
 */
export function applyMouseLookDelta(
  current: CameraAngles,
  dx: number,
  dy: number,
  sensitivity: number,
): CameraAngles {
  const nextYaw = current.yaw - dx * sensitivity;
  const rawPitch = current.pitch - dy * sensitivity;
  const nextPitch = Math.max(MIN_LOOK_PITCH, Math.min(MAX_LOOK_PITCH, rawPitch));
  return { yaw: nextYaw, pitch: nextPitch };
}

/**
 * Determines whether the app should CSS-rotate the stage into landscape mode.
 * Triggers whenever a phone/tablet or narrow portrait viewport has height > width and width <= 960px.
 */
export function shouldForceCssLandscape(
  viewportWidth: number,
  viewportHeight: number,
  isTouchLike: boolean,
): boolean {
  if (viewportWidth <= 0 || viewportHeight <= 0) return false;
  const isPortrait = viewportHeight > viewportWidth;
  if (!isPortrait) return false;
  // Always enforce landscape on touch devices held in portrait, or any portrait viewport <= 960px wide
  return isTouchLike || viewportWidth <= 960;
}

/**
 * Transforms a raw screen-space pointer delta (dx, dy) into landscape-stage coordinates.
 * When #landscape-stage is rotated +90deg clockwise (top-right becomes visual top-left):
 *   visual +X (right)  = physical +Y (down)
 *   visual +Y (down)   = physical -X (left)
 */
export function transformTouchLookDelta(
  rawDx: number,
  rawDy: number,
  isCssRotatedLandscape: boolean,
): { dx: number; dy: number } {
  if (!isCssRotatedLandscape) {
    return { dx: rawDx, dy: rawDy };
  }
  return {
    dx: rawDy || 0,
    dy: -rawDx || 0,
  };
}

/**
 * Transforms a pointer offset from the joystick center (in physical screen coords)
 * into visual joystick coordinates (visualX right, visualY down) and normalized movement (moveX, forwardY).
 */
export function transformJoystickVector(
  rawOffsetX: number,
  rawOffsetY: number,
  maxRadius: number,
  isCssRotatedLandscape: boolean,
): {
  knobX: number;
  knobY: number;
  moveX: number;
  moveY: number;
} {
  let vx = isCssRotatedLandscape ? rawOffsetY : rawOffsetX;
  let vy = isCssRotatedLandscape ? -rawOffsetX : rawOffsetY;

  const dist = Math.hypot(vx, vy);
  if (dist > maxRadius && dist > 0) {
    vx = (vx / dist) * maxRadius;
    vy = (vy / dist) * maxRadius;
  }

  return {
    knobX: vx || 0,
    knobY: vy || 0,
    moveX: maxRadius > 0 ? (vx / maxRadius) || 0 : 0,
    moveY: maxRadius > 0 ? (-vy / maxRadius) || 0 : 0,
  };
}
