import type { WeatherConditionId } from './cityWorld';

export type SurfaceMaterial = 'tile' | 'veranda' | 'asphalt' | 'alley';

export interface AtmosphericSkyParams {
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  moonElevationDeg: number;
  moonAzimuthDeg: number;
  starIntensity: number;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  exposure: number;
  skyColorHex: number;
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
  if (x >= -7.05 && x <= 7.55 && z >= -5.45 && z <= 3.35) {
    return 'tile';
  }
  if (z > 3.35 && z <= 6.85 && Math.abs(x) <= 22.5) {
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
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  // Day arc runs 6:00 AM (360) -> 7:00 PM (1140)
  const isDaytimeWindow = m >= 360 && m <= 1140;
  const dayT = isDaytimeWindow ? clamp((m - 360) / 780, 0, 1) : m < 360 ? 0 : 1;
  const sunArc = isDaytimeWindow ? Math.sin(dayT * Math.PI) : 0;

  // Continuous night factor: 0 during sunlit day, ramps across dusk/dawn, 1 through night (19:30..05:30)
  let nightFactor = 0;
  if (m >= 1110) {
    nightFactor = clamp((m - 1110) / 60, 0, 1); // 18:30 -> 19:30 fade to night
  } else if (m < 330) {
    nightFactor = 1; // Midnight -> 05:30 AM full night
  } else if (m < 390) {
    nightFactor = 1 - clamp((m - 330) / 60, 0, 1); // 05:30 -> 06:30 dawn fade
  }

  // Night arc progresses smoothly from 19:00 (1140) across midnight to 06:00 (360)
  const minsSinceSunset = m >= 1140 ? m - 1140 : m + (1440 - 1140);
  const nightT = clamp(minsSinceSunset / 660, 0, 1);
  const moonArc = Math.sin(nightT * Math.PI);
  const moonElevationDeg = lerp(8, 46, moonArc);
  const moonAzimuthDeg = lerp(95, 265, nightT);

  const sunElevationDeg = lerp(3.5, 58, Math.pow(sunArc, 0.85));
  const sunAzimuthDeg = lerp(115, 245, dayT);

  const isRain = weatherCondition === 'monsoon_drizzle';
  const isMist = weatherCondition === 'nilgiri_mist';
  const overcast = isRain ? 0.65 : isMist ? 0.35 : 0;

  const starIntensity = clamp((nightFactor - 0.1) / 0.65, 0, 1) * (1 - overcast * 0.72);

  // Dawn/dusk golden warmth vs crisp midday blue
  const goldenFactor = isDaytimeWindow ? clamp(1 - sunArc * 1.9, 0, 1) : 0.4;

  const turbidity = lerp(2.4, 5.5, Math.max(goldenFactor * 0.72, overcast));
  const rayleigh = lerp(1.45, 2.35, goldenFactor) * (1 - overcast * 0.45);
  const mieCoefficient = lerp(0.0025, 0.008, Math.max(goldenFactor * 0.75, overcast));
  const mieDirectionalG = lerp(0.68, 0.8, goldenFactor);

  // Horizon fog & sky dome tints transition cleanly across 24 hours
  const dawnFog = 0xe7b98c;
  const noonFog = 0xc5daf0;
  const rainFog = 0x8d9aa6;
  const duskFog = 0x5c5b75;
  const nightFog = 0x162138;

  let fogColorHex =
    dayT > 0.78
      ? lerpColorHex(dawnFog, duskFog, (dayT - 0.78) / 0.22)
      : lerpColorHex(dawnFog, noonFog, clamp(sunArc * 1.35, 0, 1));
  if (nightFactor > 0) {
    fogColorHex = lerpColorHex(fogColorHex, nightFog, nightFactor);
  }
  if (overcast > 0) {
    fogColorHex = lerpColorHex(fogColorHex, isDaytimeWindow ? rainFog : 0x1b2432, overcast * 0.75);
  }

  const daySkyHex = lerpColorHex(0x88b4dc, 0x62a8e8, clamp(sunArc * 1.3, 0, 1));
  const skyColorHex = nightFactor > 0 ? lerpColorHex(daySkyHex, 0x0b1324, nightFactor) : daySkyHex;

  const daySunColor = lerpColorHex(0xffd098, 0xfff3e0, clamp(sunArc * 1.3, 0, 1));
  const moonLightColor = 0x99b8ef;
  const sunColorHex = lerpColorHex(daySunColor, moonLightColor, nightFactor);

  const daySunIntensity = lerp(0.66, 1.12, sunArc) * (1 - overcast * 0.4);
  const moonIntensity = lerp(0.28, 0.42, moonArc) * (1 - overcast * 0.35);
  const sunIntensity = lerp(daySunIntensity, moonIntensity, nightFactor);

  const dayHemiSky = lerpColorHex(0xf2e2ce, 0xe8f0fa, clamp(sunArc * 1.25, 0, 1));
  const dayHemiGround = lerpColorHex(0x8c735b, 0x9c8268, sunArc);
  const hemiSkyHex = lerpColorHex(dayHemiSky, 0x4f6ba0, nightFactor);
  const hemiGroundHex = lerpColorHex(dayHemiGround, 0x2e3542, nightFactor);
  const dayHemiInt = lerp(0.76, 0.88, sunArc) * (1 - overcast * 0.16);
  const hemiIntensity = lerp(dayHemiInt, 0.42, nightFactor);

  const dayExposure = lerp(0.78, 0.8, sunArc) * (1 - overcast * 0.04);
  const exposure = lerp(dayExposure, 0.65, nightFactor);
  const indoorWarmthFactor = clamp(1 - sunArc * 1.35 + overcast * 0.4 + nightFactor * 0.4, 0.2, 1.0);
  const dayBirdMix = clamp(sunArc * 1.25, 0, 1) * (1 - overcast * 0.75) * (1 - nightFactor);
  const nightCricketMix = clamp(nightFactor * 0.9 + (1 - sunArc * 2.2) * 0.5, 0, 1);

  return {
    sunElevationDeg,
    sunAzimuthDeg,
    moonElevationDeg,
    moonAzimuthDeg,
    starIntensity,
    turbidity,
    rayleigh,
    mieCoefficient,
    mieDirectionalG,
    exposure,
    skyColorHex,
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
