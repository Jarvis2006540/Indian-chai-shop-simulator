export type GraphicsQualityPreset = 'auto' | 'potato' | 'balanced' | 'high';
export type ResolvedQualityTier = 'potato' | 'balanced' | 'high';

export interface QualityHardwareHint {
  isSoftwareGl: boolean;
  hardwareConcurrency?: number;
  devicePixelRatio?: number;
  rendererName?: string;
}

export interface QualityProfile {
  preset: GraphicsQualityPreset;
  tier: ResolvedQualityTier;
  label: string;
  maxPixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  shadowFrustumSpan: number;
  viewDistance: number;
  fogDensityScale: number;
  maxPointLights: number;
  useMixamoCharacterGlbs: boolean;
  maxHeroMixamoPedestrians: number;
  maxPedestrians: number;
  maxTrafficVehicles: number;
  waterShaderDetail: 'simple' | 'full';
  interiorStreamDistance: number;
  propDrawDistance: number;
}

export const QUALITY_STORAGE_KEY = 'chai_empire_graphics_quality_v1';
export const DEFAULT_QUALITY_PRESET: GraphicsQualityPreset = 'auto';

const QUALITY_PROFILES: Record<ResolvedQualityTier, Omit<QualityProfile, 'preset'>> = {
  potato: {
    tier: 'potato',
    label: 'Potato / Weak PC (35+ FPS)',
    maxPixelRatio: 1.0,
    antialias: false,
    shadowsEnabled: true,
    shadowMapSize: 512,
    shadowFrustumSpan: 20,
    viewDistance: 135,
    fogDensityScale: 1.15,
    maxPointLights: 0,
    useMixamoCharacterGlbs: false,
    maxHeroMixamoPedestrians: 0,
    maxPedestrians: 18,
    maxTrafficVehicles: 9,
    waterShaderDetail: 'simple',
    interiorStreamDistance: 24,
    propDrawDistance: 72,
  },
  balanced: {
    tier: 'balanced',
    label: 'Balanced (35+ FPS)',
    maxPixelRatio: 1.15,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustumSpan: 28,
    viewDistance: 195,
    fogDensityScale: 1.0,
    maxPointLights: 2,
    useMixamoCharacterGlbs: false,
    maxHeroMixamoPedestrians: 0,
    maxPedestrians: 36,
    maxTrafficVehicles: 14,
    waterShaderDetail: 'full',
    interiorStreamDistance: 36,
    propDrawDistance: 115,
  },
  high: {
    tier: 'high',
    label: 'High Realism (30–35+ FPS)',
    maxPixelRatio: 1.25,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustumSpan: 38,
    viewDistance: 250,
    fogDensityScale: 0.9,
    maxPointLights: 4,
    useMixamoCharacterGlbs: false,
    maxHeroMixamoPedestrians: 0,
    maxPedestrians: 58,
    maxTrafficVehicles: 18,
    waterShaderDetail: 'full',
    interiorStreamDistance: 48,
    propDrawDistance: 155,
  },
};

const WEAK_GPU_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Intel\(R\) HD|UHD Graphics 6|Mali-G5|Adreno \(TM\) 5/i;

export function detectWeakHardwareTier(hint: QualityHardwareHint): ResolvedQualityTier {
  if (hint.isSoftwareGl) return 'potato';
  if (hint.rendererName && WEAK_GPU_REGEX.test(hint.rendererName)) return 'potato';
  const cores = hint.hardwareConcurrency ?? 8;
  if (cores <= 4) return 'potato';
  return 'balanced';
}

export function resolveQualityProfile(
  preset: GraphicsQualityPreset,
  hint: QualityHardwareHint,
): QualityProfile {
  const tier: ResolvedQualityTier = preset === 'auto' ? detectWeakHardwareTier(hint) : preset;
  return {
    preset,
    ...QUALITY_PROFILES[tier],
  };
}

export function loadSavedQualityPreset(): GraphicsQualityPreset {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_QUALITY_PRESET;
    const raw = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw === 'auto' || raw === 'potato' || raw === 'balanced' || raw === 'high') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_QUALITY_PRESET;
}

export function saveQualityPreset(preset: GraphicsQualityPreset): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(QUALITY_STORAGE_KEY, preset);
    }
  } catch {
    // Ignore storage access errors
  }
}
