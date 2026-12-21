import * as THREE from 'three';
import { BRIDGE_BOUNDS, CANAL_BOUNDS, SOUTH_BRIDGE_BOUNDS } from '../core/cityMapLayout';
import type { WeatherState } from '../core/cityWorld';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 0.45 + uTime * 1.4) * 0.035 + cos(pos.y * 0.38 - uTime * 1.1) * 0.03;
    pos.z += wave;
    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform float uRainIntensity;
  uniform vec3 uSunDir;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // Dual-direction flowing ripples along the canal (-Z / +Z flow)
    vec2 uv1 = vWorldPos.xz * 0.18 + vec2(0.0, uTime * 0.12);
    vec2 uv2 = vWorldPos.xz * 0.31 + vec2(uTime * 0.04, -uTime * 0.09);

    float r1 = sin(uv1.x * 4.2 + cos(uv1.y * 3.5)) * 0.5 + 0.5;
    float r2 = cos(uv2.y * 5.0 - sin(uv2.x * 4.1)) * 0.5 + 0.5;
    float ripple = mix(r1, r2, 0.5);

    vec3 normal = normalize(vec3(
      (r1 - 0.5) * 0.24 + (r2 - 0.5) * 0.18,
      1.0,
      (r2 - 0.5) * 0.24 - (r1 - 0.5) * 0.16
    ));

    // Rain droplet concentric ring shimmer during monsoon weather
    if (uRainIntensity > 0.15) {
      vec2 cell = floor(vWorldPos.xz * 1.4);
      vec2 local = fract(vWorldPos.xz * 1.4) - 0.5;
      float seed = hash21(cell);
      float tRing = fract(uTime * 1.6 + seed * 6.28);
      float dist = length(local);
      float ring = smoothstep(0.05, 0.0, abs(dist - tRing * 0.44)) * (1.0 - tRing);
      normal.xz += normalize(local + vec2(0.001)) * ring * 0.35 * uRainIntensity;
      ripple = clamp(ripple + ring * 0.4 * uRainIntensity, 0.0, 1.0);
    }

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), 3.2);

    // Bank proximity foam (canal width x: 42..82)
    float bankDist = min(abs(vWorldPos.x - 42.0), abs(82.0 - vWorldPos.x));
    float bankFoam = smoothstep(2.1, 0.15, bankDist) * (0.45 + 0.55 * sin(vWorldPos.z * 0.7 + uTime * 2.2) * 0.5 + 0.5);

    // Bridge pier wake foam around z = 10 & z = 54
    float pierZ1 = abs(vWorldPos.z - 10.0);
    float pierZ2 = abs(vWorldPos.z - 54.0);
    float pierDist = min(pierZ1, pierZ2);
    float pierMask = smoothstep(3.8, 0.8, pierDist) *
      max(smoothstep(1.8, 0.4, abs(vWorldPos.x - 53.0)),
          max(smoothstep(1.8, 0.4, abs(vWorldPos.x - 62.0)),
              smoothstep(1.8, 0.4, abs(vWorldPos.x - 71.0))));

    vec3 waterCol = mix(uDeepColor, uShallowColor, smoothstep(5.5, 0.2, bankDist) * 0.7 + ripple * 0.22);
    waterCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.44, 0.0, 0.48));

    // Damped sun shimmer without harsh white water glare
    vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 48.0) * 0.26;
    waterCol += vec3(1.0, 0.94, 0.82) * spec;

    // Shoreline & pier foam highlights
    float foam = clamp(bankFoam * 0.44 + pierMask * 0.38, 0.0, 0.78);
    waterCol = mix(waterCol, vec3(0.84, 0.91, 0.93), foam * 0.48);

    // Exponential squared distance fog matching Three.js FogExp2
    float depth = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * depth * depth);
    waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(waterCol, 0.92);
  }
`;

export class CanalWaterSystem {
  public readonly group = new THREE.Group();

  private readonly shaderMat: THREE.ShaderMaterial;
  private readonly simpleWaterMat: THREE.MeshStandardMaterial;
  private readonly simpleWaterTex: THREE.CanvasTexture;
  private readonly waterMesh: THREE.Mesh;
  private readonly boatGroup = new THREE.Group();
  private readonly reedsMesh: THREE.InstancedMesh;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  constructor(parent: THREE.Group) {
    this.group.name = 'KovaiCanalWaterSystem';
    parent.add(this.group);

    const canalW = CANAL_BOUNDS.maxX - CANAL_BOUNDS.minX; // 40m
    // Visually extend the canal & embankments far north/south (±680m) so the river flows seamlessly to the horizon
    const visualMinZ = -680;
    const visualMaxZ = 680;
    const canalL = visualMaxZ - visualMinZ; // 1360m
    const centerX = (CANAL_BOUNDS.minX + CANAL_BOUNDS.maxX) * 0.5; // 62
    const centerZ = (visualMinZ + visualMaxZ) * 0.5; // 0

    // 1. Riverbed & sloped concrete embankments
    const bedMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x222c2a, roughness: 0.95 }));
    const bankMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x766e64, roughness: 0.9 }));
    const wetStoneMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x454643, roughness: 0.48 }));

    const bed = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(canalW + 4, canalL)), bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(centerX, CANAL_BOUNDS.bedY, centerZ);
    bed.receiveShadow = true;
    this.group.add(bed);

    // West & East sloped canal walls + top stone curb walls (leaving openings for bridges & boat ghat)
    const slopeGeo = this.tg(new THREE.BoxGeometry(3.2, 0.45, canalL));
    const curbSpanRanges = (side: number): [number, number][] => {
      const blocked: [number, number][] = [
        [BRIDGE_BOUNDS.minZ, BRIDGE_BOUNDS.maxZ],
        [SOUTH_BRIDGE_BOUNDS.minZ, SOUTH_BRIDGE_BOUNDS.maxZ],
      ];
      if (side < 0) {
        blocked.push([24.2, 33.8]); // Boat ghat landing steps
      }
      blocked.sort((a, b) => a[0] - b[0]);
      const spans: [number, number][] = [];
      let cursor: number = visualMinZ;
      for (const [bStart, bEnd] of blocked) {
        if (bStart > cursor + 0.5) spans.push([cursor, bStart]);
        cursor = Math.max(cursor, bEnd);
      }
      if (visualMaxZ > cursor + 0.5) spans.push([cursor, visualMaxZ]);
      return spans;
    };
    for (const side of [-1, 1]) {
      const bankX = side < 0 ? CANAL_BOUNDS.minX - 0.6 : CANAL_BOUNDS.maxX + 0.6;
      const slope = new THREE.Mesh(slopeGeo, bankMat);
      slope.position.set(bankX, -0.78, centerZ);
      slope.rotation.z = side < 0 ? -0.62 : 0.62;
      slope.receiveShadow = true;

      const wetStrip = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.1, 0.42, canalL)), wetStoneMat);
      wetStrip.position.set(side < 0 ? CANAL_BOUNDS.minX + 0.15 : CANAL_BOUNDS.maxX - 0.15, -1.34, centerZ);
      this.group.add(slope, wetStrip);

      const curbX = side < 0 ? CANAL_BOUNDS.minX - 2.0 : CANAL_BOUNDS.maxX + 2.0;
      for (const [z0, z1] of curbSpanRanges(side)) {
        const spanLen = z1 - z0;
        const curb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.65, 0.48, spanLen)), bankMat);
        curb.position.set(curbX, 0.14, (z0 + z1) * 0.5);
        curb.receiveShadow = true;
        this.group.add(curb);
      }
    }

    // 2. Stepped Stone Boat Ghat on west embankment (x: 38.5..43.2, z: 24..34)
    const ghatGroup = new THREE.Group();
    const stepMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x8a7e6e, roughness: 0.88 }));
    for (let s = 0; s < 6; s++) {
      const step = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.1, 0.28, 9.2)), stepMat);
      step.position.set(39.4 + s * 0.68, -0.08 - s * 0.24, 29.0);
      step.receiveShadow = true;
      ghatGroup.add(step);
    }
    // Stone mooring bollards on ghat
    const bollardGeo = this.tg(new THREE.CylinderGeometry(0.14, 0.18, 0.62, 10));
    const darkStoneMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4b4640, roughness: 0.82 }));
    for (const bz of [25.2, 32.8]) {
      const bollard = new THREE.Mesh(bollardGeo, darkStoneMat);
      bollard.position.set(39.5, 0.28, bz);
      ghatGroup.add(bollard);
    }
    this.group.add(ghatGroup);

    // 3. Animated Water Surface (Full GLSL Shader + Potato Simple Material)
    this.shaderMat = this.tm(
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERTEX_SHADER,
        fragmentShader: WATER_FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uRainIntensity: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
          uDeepColor: { value: new THREE.Color(0x0f4654) },
          uShallowColor: { value: new THREE.Color(0x1f6e78) },
          uSkyColor: { value: new THREE.Color(0x9bc7e6) },
          uFogColor: { value: new THREE.Color(0xd8c3a5) },
          uFogDensity: { value: 0.0022 },
        },
      }),
    );

    this.simpleWaterTex = this.createSimpleWaterTexture();
    this.simpleWaterMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x1d5f6f,
        map: this.simpleWaterTex,
        roughness: 0.48,
        metalness: 0.05,
        transparent: true,
        opacity: 0.92,
      }),
    );

    const waterGeo = this.tg(new THREE.PlaneGeometry(canalW + 0.6, canalL, 18, 128));
    this.waterMesh = new THREE.Mesh(waterGeo, this.shaderMat);
    this.waterMesh.userData.noMerge = true;
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(centerX, CANAL_BOUNDS.waterY, centerZ);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // 4. Instanced Shoreline Reeds / Cattails (1 draw call!)
    const reedGeo = this.tg(new THREE.ConeGeometry(0.06, 1.15, 5));
    reedGeo.translate(0, 0.55, 0);
    const reedMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.78 }));
    const reedPlacements: [number, number, number][] = [];
    for (let z = -260; z <= 270; z += 6.5) {
      // Skip bridge footprints
      if (
        (z >= BRIDGE_BOUNDS.minZ - 3 && z <= BRIDGE_BOUNDS.maxZ + 3) ||
        (z >= SOUTH_BRIDGE_BOUNDS.minZ - 3 && z <= SOUTH_BRIDGE_BOUNDS.maxZ + 3) ||
        (z >= 24 && z <= 34)
      ) {
        continue;
      }
      for (let k = 0; k < 2; k++) {
        const side = (Math.floor(z) + k) % 2 === 0 ? -1 : 1;
        const rx = side < 0 ? CANAL_BOUNDS.minX + 0.5 + k * 0.45 : CANAL_BOUNDS.maxX - 0.5 - k * 0.45;
        const rz = z + (k - 0.5) * 1.4;
        const sc = 0.85 + ((Math.abs(Math.floor(z * 3 + k)) % 5) * 0.12);
        reedPlacements.push([rx, rz, sc]);
      }
    }
    this.reedsMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedPlacements.length);
    const dummy = new THREE.Object3D();
    reedPlacements.forEach(([rx, rz, sc], idx) => {
      dummy.position.set(rx, CANAL_BOUNDS.waterY - 0.12, rz);
      dummy.rotation.set(((idx % 3) - 1) * 0.12, idx * 0.9, ((idx % 5) - 2) * 0.08);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      this.reedsMesh.setMatrixAt(idx, dummy.matrix);
    });
    this.reedsMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.reedsMesh);

    // 5. Moored Painted Wooden Rowboat gently bobbing near the Ghat
    this.buildMooredBoat();
    this.boatGroup.userData.noMerge = true;
    const boatBatch = mergeStaticMeshesWithVertexColors(this.boatGroup, this.disposableMats);
    this.disposableGeos.push(...boatBatch.createdGeos);
    const canalBatch = mergeStaticMeshesWithVertexColors(this.group, this.disposableMats);
    this.disposableGeos.push(...canalBatch.createdGeos);
  }

  private buildMooredBoat(): void {
    const hullMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x6b4125, roughness: 0.72 }));
    const trimMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x22685b, roughness: 0.6 }));
    const seatMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xa47448, roughness: 0.76 }));

    const hull = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.32, 0.42, 3.6)), hullMat);
    hull.position.y = 0.12;
    const bow = new THREE.Mesh(this.tg(new THREE.ConeGeometry(0.68, 0.95, 4)), trimMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, 0.45);
    bow.position.set(0, 0.14, 2.25);
    const stern = bow.clone();
    stern.rotation.x = -Math.PI / 2;
    stern.position.set(0, 0.14, -2.25);
    const gunwale = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.4, 0.08, 3.7)), trimMat);
    gunwale.position.y = 0.34;
    for (const sz of [-0.9, 0.0, 0.9]) {
      const bench = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.18, 0.06, 0.28)), seatMat);
      bench.position.set(0, 0.26, sz);
      this.boatGroup.add(bench);
    }
    // Wooden oar resting diagonally
    const oar = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6)), seatMat);
    oar.rotation.set(Math.PI / 2, 0.22, 0.1);
    oar.position.set(0.32, 0.39, 0.2);

    this.boatGroup.add(hull, bow, stern, gunwale, oar);
    this.boatGroup.position.set(44.2, CANAL_BOUNDS.waterY + 0.06, 29.0);
    this.boatGroup.rotation.y = 0.18;
    this.group.add(this.boatGroup);
  }

  private createSimpleWaterTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1b5f70';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 210, 220, 0.18)' : 'rgba(10, 50, 62, 0.22)';
      ctx.fillRect(x, y, 22, 3);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 36);
    return tex;
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  public update(
    tSec: number,
    sunDir: THREE.Vector3,
    skyColorHex: number,
    fogColorHex: number,
    fogDensity: number,
    weather: WeatherState,
    qualityTier: 'potato' | 'balanced' | 'high',
  ): void {
    const useSimple = qualityTier === 'potato';
    const targetMat = useSimple ? this.simpleWaterMat : this.shaderMat;
    if (this.waterMesh.material !== targetMat) {
      this.waterMesh.material = targetMat;
    }

    if (useSimple) {
      this.simpleWaterTex.offset.y = (tSec * 0.08) % 1;
      this.simpleWaterTex.offset.x = Math.sin(tSec * 0.25) * 0.04;
    } else {
      this.shaderMat.uniforms.uTime.value = tSec;
      this.shaderMat.uniforms.uRainIntensity.value = weather.rainIntensity;
      this.shaderMat.uniforms.uSunDir.value.copy(sunDir);
      (this.shaderMat.uniforms.uSkyColor.value as THREE.Color).setHex(skyColorHex);
      (this.shaderMat.uniforms.uFogColor.value as THREE.Color).setHex(fogColorHex);
      this.shaderMat.uniforms.uFogDensity.value = fogDensity;
    }

    // Gentle boat buoyancy bob
    this.boatGroup.position.y = CANAL_BOUNDS.waterY + 0.06 + Math.sin(tSec * 1.6) * 0.04;
    this.boatGroup.rotation.z = Math.sin(tSec * 1.2) * 0.035;
    this.boatGroup.rotation.x = Math.cos(tSec * 0.9) * 0.025;
  }

  public dispose(): void {
    this.simpleWaterTex.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
