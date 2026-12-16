import type { WeatherConditionId } from './cityWorld';

export type SurfaceMaterial = 'tile' | 'veranda' | 'asphalt' | 'alley';

export interface AtmosphericSkyParams {
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  exposure: number;
  fogColorHex: number;
  sunColorHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  indoorWarmthFactor: number;
  dayBirdMix: number;
  nightCricketMix: number;
}

export interface CameraFeelInput {
  sprinting: boolean;
  moving: boolean;
  strafeInput: number;
  yawVel: number;
  pitchVel: number;
  currentFov: number;
  currentRoll: number;
  currentSwayX: number;
  currentSwayY: number;
  dt: number;
}

export interface CameraFeelOutput {
  fov: number;
  roll: number;
  swayX: number;
  swayY: number;
}

export interface BoilingAudioParams {
  burnerGain: number;
  burnerCutoffHz: number;
  boilGain: number;
  boilCutoffHz: number;
  sizzleGain: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function lerpColorHex(hexA: number, hexB: number, t: number): number {
  const k = clamp(t, 0, 1);
  const rA = (hexA >> 16) & 0xff;
  const gA = (hexA >> 8) & 0xff;
  const bA = hexA & 0xff;
  const rB = (hexB >> 16) & 0xff;
  const gB = (hexB >> 8) & 0xff;
  const bB = hexB & 0xff;
  const r = Math.round(rA + (rB - rA) * k);
  const g = Math.round(gA + (gB - gA) * k);
  const b = Math.round(bA + (bB - bA) * k);
  return (r << 16) | (g << 8) | b;
}

/**
 * Classifies the ground material beneath the player so footsteps and tactile cues
 * match interior Athangudi tiles, veranda stone, Coimbatore Rd asphalt, or gravel alleys.
 */
export function getSurfaceMaterialAt(x: number, z: number): SurfaceMaterial {
  if (Math.abs(x) <= 4.05 && z >= -4.05 && z <= 4.05) {
    return 'tile';
  }
  if (z > 4.05 && z <= 6.85 && Math.abs(x) <= 22.5) {
    return 'veranda';
  }
  if (z > 6.85 && z < 13.15) {
    return 'asphalt';
  }
  if (z >= 13.15) {
    return 'veranda';
  }
  return 'alley';
}

/**
 * Computes physically motivated Rayleigh/Mie atmospheric Sky parameters, lighting
 * color-temperature balance, and ambient nature mix from the in-game clock & weather.
 */
export function computeAtmosphericSkyParams(
  minuteOfDay: number,
  weatherCondition: WeatherConditionId = 'clear_sun',
): AtmosphericSkyParams {
  // Day arc runs 6:00 AM (360) -> 7:00 PM (1140)
  const dayT = clamp((minuteOfDay - 360) / 780, 0, 1);
  const sunArc = Math.sin(dayT * Math.PI); // 0 at dawn/dusk, 1 at solar noon
  const sunElevationDeg = lerp(3.5, 58, Math.pow(sunArc, 0.85));
  // East -> South -> West across the Coimbatore street front (z > 0)
  const sunAzimuthDeg = lerp(115, 245, dayT);

  const isRain = weatherCondition === 'monsoon_drizzle';
  const isMist = weatherCondition === 'nilgiri_mist';
  const overcast = isRain ? 0.65 : isMist ? 0.35 : 0;

  // Dawn/dusk golden warmth vs crisp midday blue
  const goldenFactor = clamp(1 - sunArc * 1.9, 0, 1);

  const turbidity = lerp(3.2, 8.8, Math.max(goldenFactor * 0.75, overcast));
  const rayleigh = lerp(1.65, 2.85, goldenFactor) * (1 - overcast * 0.45);
  const mieCoefficient = lerp(0.0045, 0.016, Math.max(goldenFactor * 0.8, overcast));
  const mieDirectionalG = lerp(0.76, 0.9, goldenFactor);

  // Horizon fog blends seamlessly with physical Sky lower hemisphere
  const dawnFog = 0xe7b98c;
  const noonFog = 0xc5daf0;
  const rainFog = 0x8d9aa6;
  const duskFog = 0x5c5b75;
  let fogColorHex =
    dayT > 0.78
      ? lerpColorHex(dawnFog, duskFog, (dayT - 0.78) / 0.22)
      : lerpColorHex(dawnFog, noonFog, clamp(sunArc * 1.35, 0, 1));
  if (overcast > 0) {
    fogColorHex = lerpColorHex(fogColorHex, rainFog, overcast * 0.75);
  }

  const sunColorHex = lerpColorHex(0xffc98b, 0xfff5e4, clamp(sunArc * 1.3, 0, 1));
  const sunIntensity = lerp(0.68, 1.52, sunArc) * (1 - overcast * 0.45);

  const hemiSkyHex = lerpColorHex(0xdcb89a, 0xa8d0f5, clamp(sunArc * 1.25, 0, 1));
  const hemiGroundHex = lerpColorHex(0x6e4a2f, 0x876749, sunArc);
  const hemiIntensity = lerp(0.36, 0.58, sunArc) * (1 - overcast * 0.18);

  const exposure = lerp(0.76, 0.88, sunArc) * (1 - overcast * 0.06);
  const indoorWarmthFactor = clamp(1 - sunArc * 1.35 + overcast * 0.4, 0.2, 1.0);
  const dayBirdMix = clamp(sunArc * 1.25, 0, 1) * (1 - overcast * 0.75);
  const nightCricketMix = clamp(1 - sunArc * 2.2, 0, 1);

  return {
    sunElevationDeg,
    sunAzimuthDeg,
    turbidity,
    rayleigh,
    mieCoefficient,
    mieDirectionalG,
    exposure,
    fogColorHex,
    sunColorHex,
    sunIntensity,
    hemiSkyHex,
    hemiGroundHex,
    hemiIntensity,
    indoorWarmthFactor,
    dayBirdMix,
    nightCricketMix,
  };
}

/**
 * Computes damped first-person camera feel: dynamic sprint FOV kick, subtle strafe
 * roll banking, and handheld prop inertia lag opposite mouse turning speed.
 */
export function computeFirstPersonFeel(input: CameraFeelInput): CameraFeelOutput {
  const dt = clamp(input.dt, 0, 0.1);
  const fovAlpha = 1 - Math.exp(-9 * dt);
  const rollAlpha = 1 - Math.exp(-11 * dt);
  const swayAlpha = 1 - Math.exp(-14 * dt);

  const targetFov = input.sprinting && input.moving ? 66.5 : 62.0;
  const targetRoll = -clamp(input.strafeInput, -1, 1) * (input.sprinting ? 0.015 : 0.009);
  const targetSwayX = clamp(-input.yawVel * 0.014, -0.042, 0.042);
  const targetSwayY = clamp(-input.pitchVel * 0.012, -0.032, 0.032);

  return {
    fov: lerp(input.currentFov, targetFov, fovAlpha),
    roll: lerp(input.currentRoll, targetRoll, rollAlpha),
    swayX: lerp(input.currentSwayX, targetSwayX, swayAlpha),
    swayY: lerp(input.currentSwayY, targetSwayY, swayAlpha),
  };
}

/**
 * Translates live gas burner flame & copper patila thermal state into smooth procedural
 * audio gain and bandpass filter targets for realistic kitchen ambience.
 */
export function computeBoilingAudioParams(
  flameLevel: number,
  tempC: number,
  overflowMeter: number,
  isBurnt: boolean,
): BoilingAudioParams {
  const clampedFlame = clamp(flameLevel, 0, 3);
  const burnerGain = clampedFlame > 0 ? 0.012 + clampedFlame * 0.011 : 0;
  const burnerCutoffHz = 420 + clampedFlame * 260;

  const boilFactor = isBurnt ? 0 : clamp((tempC - 74) / 26, 0, 1);
  const boilGain = boilFactor * 0.038;
  const boilCutoffHz = lerp(650, 1420, boilFactor);

  const sizzleFactor = isBurnt ? 0.5 : clamp((overflowMeter - 40) / 60, 0, 1);
  const sizzleGain = sizzleFactor * 0.035;

  return {
    burnerGain,
    burnerCutoffHz,
    boilGain,
    boilCutoffHz,
    sizzleGain,
  };
}
