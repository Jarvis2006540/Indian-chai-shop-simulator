import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_QUALITY_PRESET,
  resolveQualityProfile,
  type GraphicsQualityPreset,
} from './qualitySettings';

test('Auto preset picks potato on software WebGL or low-core hardware and balanced on standard PCs', () => {
  assert.equal(DEFAULT_QUALITY_PRESET, 'auto');

  const swProfile = resolveQualityProfile('auto', {
    isSoftwareGl: true,
    hardwareConcurrency: 12,
    devicePixelRatio: 2,
  });
  assert.equal(swProfile.tier, 'potato');
  assert.equal(swProfile.useMixamoCharacterGlbs, false);
  assert.equal(swProfile.maxPedestrians, 18);
  assert.equal(swProfile.maxTrafficVehicles, 9);
  assert.equal(swProfile.shadowMapSize, 512);
  assert.equal(swProfile.maxPointLights, 0);
  assert.equal(swProfile.maxPixelRatio, 1.0);

  const weakCpuProfile = resolveQualityProfile('auto', {
    isSoftwareGl: false,
    hardwareConcurrency: 4,
    devicePixelRatio: 1.5,
  });
  assert.equal(weakCpuProfile.tier, 'potato');

  const standardProfile = resolveQualityProfile('auto', {
    isSoftwareGl: false,
    hardwareConcurrency: 8,
    devicePixelRatio: 2,
  });
  assert.equal(standardProfile.tier, 'balanced');
  assert.equal(standardProfile.useMixamoCharacterGlbs, false);
  assert.equal(standardProfile.maxHeroMixamoPedestrians, 0);
  assert.equal(standardProfile.shadowMapSize, 1024);
});

test('Explicit presets enforce potato, balanced, and high graphics budgets', () => {
  const presets: GraphicsQualityPreset[] = ['potato', 'balanced', 'high'];
  const profiles = presets.map((p) =>
    resolveQualityProfile(p, { isSoftwareGl: false, hardwareConcurrency: 16, devicePixelRatio: 2 }),
  );

  assert.equal(profiles[0].tier, 'potato');
  assert.equal(profiles[0].shadowsEnabled, true);
  assert.equal(profiles[0].waterShaderDetail, 'simple');
  assert.equal(profiles[0].interiorStreamDistance, 24);

  assert.equal(profiles[1].tier, 'balanced');
  assert.equal(profiles[1].maxPedestrians, 36);
  assert.equal(profiles[1].maxTrafficVehicles, 14);
  assert.equal(profiles[1].maxPointLights, 2);
  assert.equal(profiles[1].waterShaderDetail, 'full');

  assert.equal(profiles[2].tier, 'high');
  assert.equal(profiles[2].shadowMapSize, 1024);
  assert.equal(profiles[2].maxPedestrians, 58);
  assert.equal(profiles[2].maxHeroMixamoPedestrians, 0);
  assert.equal(profiles[2].maxTrafficVehicles, 18);
  assert.equal(profiles[2].maxPointLights, 4);
  assert.equal(profiles[2].maxPixelRatio, 1.25);
});
