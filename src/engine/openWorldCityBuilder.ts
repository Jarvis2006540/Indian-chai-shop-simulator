import * as THREE from 'three';
import {
  BRIDGE_BOUNDS,
  CANAL_BOUNDS,
  CITY_INTERSECTIONS,
  CITY_ROADS,
  CITY_WORLD_BOUNDS,
  getTrafficSignalPhase,
  sampleBridgeHeight,
  SOUTH_BRIDGE_BOUNDS,
} from '../core/cityMapLayout';
import { mergeStaticMeshesWithVertexColors } from './meshBatcher';
import type { ModelKey, RealAssetLibrary } from './assetLoader';
import type { ResolvedQualityTier } from '../core/qualitySettings';
import type { AabbCollider } from '../core/playerController';
import type { ProceduralTextureSet } from './textures';

interface SignalLensMaterials {
  ewRed: THREE.MeshStandardMaterial;
  ewAmber: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
  nsRed: THREE.MeshStandardMaterial;
  nsAmber: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
}

/**
 * Renders the full custom Kovai Nagar open-world streetscape, dual arched canal bridges,
 * instanced street props, live traffic signals, streetlights, shade trees, bus stops & landmarks
 * with strict draw-call batching for potato-PC smoothness.
 */
export class OpenWorldCityVisuals {
  public readonly group = new THREE.Group();
  public readonly colliders: AabbCollider[] = [];
  public readonly streetLampPositions: { x: number; y: number; z: number }[] = [];

  private readonly textures: ProceduralTextureSet;
  private readonly assets: RealAssetLibrary | null;
  private readonly isLowPower: boolean;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly assetUnsubs: (() => void)[] = [];
  private readonly roadMats: THREE.MeshStandardMaterial[] = [];
  private readonly lampBulbMat: THREE.MeshStandardMaterial;
  private readonly lampPoolMat: THREE.MeshBasicMaterial;
  private readonly lampPoolMesh: THREE.InstancedMesh;
  private signalLensMats!: SignalLensMaterials;
  private readonly detailGroups: { obj: THREE.Object3D; minTier: ResolvedQualityTier }[] = [];

  constructor(
    parent: THREE.Group,
    textures: ProceduralTextureSet,
    assets?: RealAssetLibrary,
    isLowPower = false,
  ) {
    this.textures = textures;
    this.assets = assets ?? null;
    this.isLowPower = isLowPower;
    this.group.name = 'OpenWorldKovaiNagarCity';
    parent.add(this.group);

    this.lampBulbMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xfff1c9,
        emissive: 0xffb648,
        emissiveIntensity: 0.15,
        roughness: 0.25,
      }),
    );

    const glowTex = this.createRadialGlowTexture();
    this.lampPoolMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xffca7a,
        map: glowTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    this.buildDistrictGroundBase();
    this.buildRoadNetworkAndSidewalks();
    this.buildArchedBridges();
    this.lampPoolMesh = this.buildInstancedStreetProps();
    this.buildTrafficSignals();
    this.buildDistrictLandmarks();

    // Batch all static asphalt roads, paver sidewalks, bridge curbs/pylons, wires & landmark stonework
    const batched = mergeStaticMeshesWithVertexColors(this.group, this.disposableMats);
    this.disposableGeos.push(...batched.createdGeos);
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private whenModelReady(key: ModelKey, cb: () => void): void {
    if (!this.assets) return;
    if (this.assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = this.assets.onModelReady((loadedKey) => {
      if (loadedKey === key) {
        cb();
        unsub();
      }
    });
    this.assetUnsubs.push(unsub);
    this.assets.loadModel(key);
  }

  private createRadialGlowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 224, 155, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 190, 95, 0.38)');
    grad.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    this.disposableTexs.push(tex);
    return tex;
  }

  private buildDistrictGroundBase(): void {
    const w = CITY_WORLD_BOUNDS.maxX - CITY_WORLD_BOUNDS.minX; // 290
    const l = CITY_WORLD_BOUNDS.maxZ - CITY_WORLD_BOUNDS.minZ; // 240
    const cx = (CITY_WORLD_BOUNDS.minX + CITY_WORLD_BOUNDS.maxX) * 0.5;
    const cz = (CITY_WORLD_BOUNDS.minZ + CITY_WORLD_BOUNDS.maxZ) * 0.5;

    // West & East base terrain flanking the canal (canal is x: 42..82, so never covers water!)
    const earthMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xbba88c, roughness: 0.94 }));
    const grassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4f7f42, roughness: 0.9 }));

    const westW = CANAL_BOUNDS.minX - CITY_WORLD_BOUNDS.minX; // 187m
    const westGround = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(westW, l)), earthMat);
    westGround.rotation.x = -Math.PI / 2;
    westGround.position.set(CITY_WORLD_BOUNDS.minX + westW * 0.5, -0.055, cz);
    westGround.receiveShadow = true;

    const eastW = CITY_WORLD_BOUNDS.maxX - CANAL_BOUNDS.maxX; // 63m
    const eastGround = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(eastW, l)), earthMat);
    eastGround.rotation.x = -Math.PI / 2;
    eastGround.position.set(CANAL_BOUNDS.maxX + eastW * 0.5, -0.055, cz);
    eastGround.receiveShadow = true;

    // District green park & campus lawns
    const collegeLawn = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(82, 52)), grassMat);
    collegeLawn.rotation.x = -Math.PI / 2;
    collegeLawn.position.set(-5, -0.046, 86);
    collegeLawn.receiveShadow = true;

    const residentialLawn = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(76, 62)), grassMat);
    residentialLawn.rotation.x = -Math.PI / 2;
    residentialLawn.position.set(-4, -0.046, -74);
    residentialLawn.receiveShadow = true;

    this.group.add(westGround, eastGround, collegeLawn, residentialLawn);
  }

  private buildRoadNetworkAndSidewalks(): void {
    const roadMatBase = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.asphaltColor,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.025,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    this.roadMats.push(roadMatBase);

    const sidewalkMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xebe3d5,
        map: this.textures.paverColor,
        bumpMap: this.textures.paverBump,
        bumpScale: 0.018,
        roughness: 0.86,
        metalness: 0.02,
      }),
    );

    const subtractIntervals = (
      baseStart: number,
      baseEnd: number,
      cuts: readonly [number, number][],
    ): [number, number][] => {
      let spans: [number, number][] = [[baseStart, baseEnd]];
      for (const [c0, c1] of cuts) {
        const next: [number, number][] = [];
        for (const [a, b] of spans) {
          if (c1 <= a || c0 >= b) {
            next.push([a, b]);
          } else {
            if (c0 > a + 0.04) next.push([a, c0]);
            if (c1 < b - 0.04) next.push([c1, b]);
          }
        }
        spans = next;
      }
      return spans.filter(([a, b]) => b - a > 0.25);
    };

    const addRoadRibbon = (axis: 'x' | 'z', center: number, s0: number, s1: number, width: number) => {
      const len = s1 - s0;
      if (len <= 0.25) return;
      const mid = (s0 + s1) * 0.5;
      const roadGeo =
        axis === 'x'
          ? this.tg(new THREE.PlaneGeometry(len, width))
          : this.tg(new THREE.PlaneGeometry(width, len));
      const road = new THREE.Mesh(roadGeo, roadMatBase);
      road.rotation.x = -Math.PI / 2;
      road.position.set(axis === 'x' ? mid : center, -0.02, axis === 'x' ? center : mid);
      road.receiveShadow = true;
      this.group.add(road);
    };

    const addSidewalkRibbon = (axis: 'x' | 'z', swCenterCoord: number, s0: number, s1: number, sw: number) => {
      const len = s1 - s0;
      if (len <= 0.25) return;
      const mid = (s0 + s1) * 0.5;
      const swGeo =
        axis === 'x'
          ? this.tg(new THREE.BoxGeometry(len, 0.09, sw))
          : this.tg(new THREE.BoxGeometry(sw, 0.09, len));
      const walk = new THREE.Mesh(swGeo, sidewalkMat);
      walk.position.set(axis === 'x' ? mid : swCenterCoord, -0.005, axis === 'x' ? swCenterCoord : mid);
      walk.receiveShadow = true;
      this.group.add(walk);
    };

    const ewRoads = CITY_ROADS.filter((r) => r.axis === 'x');
    const nsRoads = CITY_ROADS.filter((r) => r.axis === 'z');

    // E-W road asphalt & sidewalks (break sidewalks across every intersecting N-S roadway & bridge)
    for (const r of ewRoads) {
      const roadCuts: [number, number][] = [];
      if (r.start < CANAL_BOUNDS.minX && r.end > CANAL_BOUNDS.maxX) {
        roadCuts.push([BRIDGE_BOUNDS.minX, BRIDGE_BOUNDS.maxX]);
      }
      for (const [a, b] of subtractIntervals(r.start, r.end, roadCuts)) {
        addRoadRibbon('x', r.centerCoord, a, b, r.width);
      }

      for (const side of [-1, 1] as const) {
        const swCenterZ = r.centerCoord + side * (r.width * 0.5 + r.sidewalkWidth * 0.5);
        const swCuts: [number, number][] = [...roadCuts];
        for (const ns of nsRoads) {
          if (swCenterZ >= ns.start - 0.1 && swCenterZ <= ns.end + 0.1) {
            swCuts.push([ns.centerCoord - ns.width * 0.5, ns.centerCoord + ns.width * 0.5]);
          }
        }
        for (const [a, b] of subtractIntervals(r.start, r.end, swCuts)) {
          addSidewalkRibbon('x', swCenterZ, a, b, r.sidewalkWidth);
        }
      }
    }

    // N-S road asphalt & sidewalks (split asphalt at E-W roadways & sidewalks outside full E-W outer curbs — zero intersection overlap!)
    for (const r of nsRoads) {
      const roadCuts: [number, number][] = [];
      for (const ew of ewRoads) {
        if (r.centerCoord >= ew.start - 0.5 && r.centerCoord <= ew.end + 0.5) {
          roadCuts.push([ew.centerCoord - ew.width * 0.5, ew.centerCoord + ew.width * 0.5]);
        }
      }
      for (const [a, b] of subtractIntervals(r.start, r.end, roadCuts)) {
        addRoadRibbon('z', r.centerCoord, a, b, r.width);
      }

      for (const side of [-1, 1] as const) {
        const swCenterX = r.centerCoord + side * (r.width * 0.5 + r.sidewalkWidth * 0.5);
        const swCuts: [number, number][] = [];
        for (const ew of ewRoads) {
          if (swCenterX >= ew.start - 3.0 && swCenterX <= ew.end + 3.0) {
            const outerHalf = ew.width * 0.5 + ew.sidewalkWidth;
            swCuts.push([ew.centerCoord - outerHalf, ew.centerCoord + outerHalf]);
          }
        }
        for (const [a, b] of subtractIntervals(r.start, r.end, swCuts)) {
          addSidewalkRibbon('z', swCenterX, a, b, r.sidewalkWidth);
        }
      }
    }

    // Instanced yellow road center dashes (stop cleanly outside intersection boxes & bridges)
    const dashGeo = this.tg(new THREE.BoxGeometry(1.4, 0.012, 0.14));
    const dashMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe8cb78, roughness: 0.78 }));
    const dashMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const r of CITY_ROADS) {
      const perps = r.axis === 'x' ? nsRoads : ewRoads;
      for (let s = r.start + 4; s <= r.end - 4; s += 3.8) {
        if (r.axis === 'x' && s >= BRIDGE_BOUNDS.minX - 1.5 && s <= BRIDGE_BOUNDS.maxX + 1.5) continue;
        let inJunction = false;
        for (const p of perps) {
          if (r.centerCoord >= p.start - 1 && r.centerCoord <= p.end + 1 && Math.abs(s - p.centerCoord) < p.width * 0.5 + 3.8) {
            inJunction = true;
            break;
          }
        }
        if (inJunction) continue;
        if (r.axis === 'x') {
          dummy.position.set(s, -0.012, r.centerCoord);
          dummy.rotation.set(0, 0, 0);
        } else {
          dummy.position.set(r.centerCoord, -0.012, s);
          dummy.rotation.set(0, Math.PI / 2, 0);
        }
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }
    const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    dashInst.instanceMatrix.needsUpdate = true;
    this.group.add(dashInst);

    // Zebra crosswalk stripes at intersections + shopfront crossing
    const zebraGeo = this.tg(new THREE.BoxGeometry(0.42, 0.012, 2.2));
    const zebraMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.8 }));
    const zebraMats: THREE.Matrix4[] = [];
    const crosswalkCenters: { x: number; z: number; rotY: number }[] = [
      { x: -6.2, z: 10.0, rotY: 0 },
      { x: 23.0, z: 10.0, rotY: 0 },
      ...CITY_INTERSECTIONS.flatMap((n) => [
        { x: n.x - 5.2, z: n.z, rotY: 0 },
        { x: n.x + 5.2, z: n.z, rotY: 0 },
        { x: n.x, z: n.z - 5.2, rotY: Math.PI / 2 },
        { x: n.x, z: n.z + 5.2, rotY: Math.PI / 2 },
      ]),
    ];
    for (const cw of crosswalkCenters) {
      for (const laneOff of [-1.7, 1.7]) {
        for (let st = -1.3; st <= 1.35; st += 0.68) {
          if (cw.rotY === 0) {
            dummy.position.set(cw.x + st, -0.012, cw.z + laneOff);
          } else {
            dummy.position.set(cw.x + laneOff, -0.012, cw.z + st);
          }
          dummy.rotation.set(0, cw.rotY, 0);
          dummy.updateMatrix();
          zebraMats.push(dummy.matrix.clone());
        }
      }
    }
    const zebraInst = new THREE.InstancedMesh(zebraGeo, zebraMat, zebraMats.length);
    zebraMats.forEach((m, i) => zebraInst.setMatrixAt(i, m));
    zebraInst.instanceMatrix.needsUpdate = true;
    this.group.add(zebraInst);
  }

  private buildArchedBridges(): void {
    const roadMat = this.roadMats[0];
    const stoneMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x918678,
        map: this.textures.paverColor,
        roughness: 0.84,
      }),
    );
    const railMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.44, metalness: 0.65 }));

    const buildOneBridge = (bounds: typeof BRIDGE_BOUNDS | typeof SOUTH_BRIDGE_BOUNDS) => {
      const spanX = bounds.maxX - bounds.minX;
      const midZ = (bounds.minZ + bounds.maxZ) * 0.5;
      const segments = 12;
      const segW = spanX / segments;

      for (let i = 0; i < segments; i++) {
        const x0 = bounds.minX + i * segW;
        const x1 = x0 + segW;
        const xc = (x0 + x1) * 0.5;
        const y0 = sampleBridgeHeight(x0, midZ) ?? 0;
        const y1 = sampleBridgeHeight(x1, midZ) ?? 0;
        const yc = (y0 + y1) * 0.5;
        const slope = Math.atan2(y1 - y0, segW);
        const segLen = Math.hypot(segW, y1 - y0) + 0.08;

        const deck = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.24, 6.8)), roadMat);
        deck.position.set(xc, yc - 0.12, midZ);
        deck.rotation.z = slope;
        deck.receiveShadow = true;
        this.group.add(deck);

        if (i === 0 || i === segments - 1) {
          const isWest = i === 0;
          const ramp = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.1, 6.76)), roadMat);
          ramp.position.set(isWest ? bounds.minX - 0.42 : bounds.maxX + 0.42, -0.06, midZ);
          ramp.rotation.z = isWest ? 0.024 : -0.024;
          ramp.receiveShadow = true;
          this.group.add(ramp);
        }

        for (const side of [-1, 1]) {
          const bz = midZ + side * 4.0;
          const curb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.18, 1.2)), stoneMat);
          curb.position.set(xc, yc - 0.05, bz);
          curb.rotation.z = slope;
          curb.receiveShadow = true;

          const rail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.1, 0.14)), railMat);
          rail.position.set(xc, yc + 0.85, bz + side * 0.52);
          rail.rotation.z = slope;
          this.group.add(curb, rail);

          if (i % 3 === 0 || i === segments - 1) {
            const baluster = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.8, 0.18)), stoneMat);
            baluster.position.set(xc, yc + 0.44, bz + side * 0.52);
            baluster.receiveShadow = true;
            this.group.add(baluster);
          }
        }
      }

      // Structured stone entry pylons flanking the outer parapet of the bridge walkways
      const pylonGeo = this.tg(new THREE.BoxGeometry(0.75, 1.55, 0.75));
      for (const endX of [bounds.minX + 0.4, bounds.maxX - 0.4]) {
        const ey = sampleBridgeHeight(endX, midZ) ?? 0.05;
        for (const side of [-1, 1]) {
          const pylon = new THREE.Mesh(pylonGeo, stoneMat);
          pylon.position.set(endX, ey + 0.75, midZ + side * 4.65);
          pylon.castShadow = true;
          pylon.receiveShadow = true;
          this.group.add(pylon);
        }
      }

      // Bridge side parapet colliders kept outside the dedicated 1.2m pedestrian sidewalks
      this.colliders.push(
        { minX: bounds.minX, maxX: bounds.maxX, minZ: bounds.minZ - 0.1, maxZ: bounds.minZ + 0.3 },
        { minX: bounds.minX, maxX: bounds.maxX, minZ: bounds.maxZ - 0.3, maxZ: bounds.maxZ + 0.1 },
      );

      // Bridge piers dropping cleanly into canal water
      const pierGeo = this.tg(new THREE.BoxGeometry(1.6, 3.6, 9.2));
      for (const px of [53, 62, 71]) {
        const py = sampleBridgeHeight(px, midZ) ?? 0.5;
        const pier = new THREE.Mesh(pierGeo, stoneMat);
        pier.position.set(px, py - 1.9, midZ);
        pier.castShadow = true;
        pier.receiveShadow = true;
        this.group.add(pier);
      }
    };

    buildOneBridge(BRIDGE_BOUNDS);
    buildOneBridge(SOUTH_BRIDGE_BOUNDS);
  }

  private buildInstancedStreetProps(): THREE.InstancedMesh {
    const poleMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x333940, roughness: 0.5, metalness: 0.65 }));
    const benchWoodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x7d4f28, roughness: 0.72 }));
    const trunkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x624b37, roughness: 0.9 }));
    const leafMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x356e39, roughness: 0.72 }));
    const palmLeafMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x458044, roughness: 0.68 }));
    const binMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x26664c, roughness: 0.55 }));
    const bollardMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9a83b, roughness: 0.5 }));
    const wireMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.78 }));

    // Collect streetlamp coordinates across all avenues + bridges
    const lamps: { x: number; y: number; z: number; rotY: number }[] = [];
    for (let x = -112; x <= 132; x += 18) {
      if (Math.abs(x) < 11) continue; // Keep front of Chai Empire veranda open
      const bridgeY = sampleBridgeHeight(x, 14.0);
      const onBridgeSpan = bridgeY !== null;
      const lz = onBridgeSpan ? 14.48 : 13.7;
      const yBase = bridgeY !== null ? bridgeY : 0;
      lamps.push({ x, y: yBase, z: lz, rotY: 0 });
    }
    for (let x = -100; x <= 128; x += 24) {
      const bridgeY = sampleBridgeHeight(x, 58.0);
      const lz = bridgeY !== null ? 58.48 : 57.7;
      lamps.push({ x, y: bridgeY ?? 0, z: lz, rotY: 0 });
    }
    for (let z = -76; z <= 96; z += 26) {
      if (Math.abs(z - 10) < 9 || Math.abs(z - 54) < 9 || Math.abs(z + 38) < 9) continue;
      lamps.push({ x: -42.1, y: 0, z, rotY: Math.PI / 2 });
      lamps.push({ x: 97.9, y: 0, z, rotY: -Math.PI / 2 });
    }

    const postGeo = this.tg(new THREE.CylinderGeometry(0.055, 0.08, 4.6, 7));
    const armGeo = this.tg(new THREE.BoxGeometry(0.07, 0.07, 1.05));
    const bulbGeo = this.tg(new THREE.BoxGeometry(0.3, 0.12, 0.4));
    const poolGeo = this.tg(new THREE.PlaneGeometry(5.6, 5.6));

    const postInst = new THREE.InstancedMesh(postGeo, poleMat, lamps.length);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, lamps.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, lamps.length);
    const poolInst = new THREE.InstancedMesh(poolGeo, this.lampPoolMat, lamps.length);

    const dummy = new THREE.Object3D();
    lamps.forEach((lp, i) => {
      dummy.position.set(lp.x, lp.y + 2.3, lp.z);
      dummy.rotation.set(0, lp.rotY, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      const fwdX = -Math.sin(lp.rotY);
      const fwdZ = -Math.cos(lp.rotY);
      dummy.position.set(lp.x + fwdX * 0.48, lp.y + 4.55, lp.z + fwdZ * 0.48);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x + fwdX * 0.92, lp.y + 4.46, lp.z + fwdZ * 0.92);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x + fwdX * 1.1, lp.y + 0.02, lp.z + fwdZ * 1.1);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);

      this.streetLampPositions.push({ x: lp.x + fwdX * 0.9, y: lp.y + 4.3, z: lp.z + fwdZ * 0.9 });
      this.colliders.push({ minX: lp.x - 0.16, maxX: lp.x + 0.16, minZ: lp.z - 0.16, maxZ: lp.z + 0.16 });
    });
    postInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poolInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, armInst, bulbInst, poolInst);

    // Overhead catenary utility wires along Grand Avenue
    for (let i = 0; i < lamps.length - 1; i++) {
      const a = lamps[i];
      const b = lamps[i + 1];
      if (a.z > 13.4 && a.z < 14.8 && b.z > 13.4 && b.z < 14.8 && Math.abs(b.x - a.x) < 28) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(a.x, a.y + 4.3, a.z),
          new THREE.Vector3((a.x + b.x) * 0.5, Math.min(a.y, b.y) + 3.88, a.z),
          new THREE.Vector3(b.x, b.y + 4.3, b.z),
        );
        const wire = new THREE.Mesh(this.tg(new THREE.TubeGeometry(curve, 8, 0.014, 4, false)), wireMat);
        this.group.add(wire);
      }
    }

    // Instanced Neem/Gulmohar Shade Trees + Coconut Palms along avenues & parks
    const treeCoords: { x: number; z: number; palm: boolean; scale: number }[] = [];
    for (let x = -118; x <= 122; x += 19) {
      if ((x > -34 && x < 24) || (x > 36 && x < 88)) continue;
      treeCoords.push({ x, z: 5.5, palm: Math.abs(x) % 2 === 1, scale: 0.95 + (Math.abs(x) % 3) * 0.12 });
      treeCoords.push({ x: x + 7, z: 14.8, palm: Math.abs(x) % 2 === 0, scale: 1.0 });
    }
    for (let z = -84; z <= 92; z += 22) {
      if (Math.abs(z - 10) < 12 || Math.abs(z - 54) < 12 || Math.abs(z + 38) < 12) continue;
      treeCoords.push({ x: 35.8, z, palm: true, scale: 1.06 });
      treeCoords.push({ x: 88.2, z, palm: false, scale: 0.96 });
      treeCoords.push({ x: -39.5, z, palm: false, scale: 1.0 });
    }
    const trunkGeo = this.tg(new THREE.CylinderGeometry(0.14, 0.24, 3.3, 8));
    const canopyGeo = this.tg(new THREE.DodecahedronGeometry(1.75, 1));
    const canopyTopGeo = this.tg(new THREE.DodecahedronGeometry(1.22, 1));
    const palmCanopyGeo = this.tg(new THREE.ConeGeometry(1.95, 0.95, 8));
    const leafLightMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4d8a43, roughness: 0.7 }));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const shadeTrees = treeCoords.filter((t) => !t.palm);
    const palmTrees = treeCoords.filter((t) => t.palm);
    const shadeInst = new THREE.InstancedMesh(canopyGeo, leafMat, Math.max(1, shadeTrees.length));
    const shadeTopInst = new THREE.InstancedMesh(canopyTopGeo, leafLightMat, Math.max(1, shadeTrees.length));
    const palmInst = new THREE.InstancedMesh(palmCanopyGeo, palmLeafMat, Math.max(1, palmTrees.length));

    let sIdx = 0;
    let pIdx = 0;
    treeCoords.forEach((tr, i) => {
      dummy.position.set(tr.x, 1.6 * tr.scale, tr.z);
      dummy.rotation.set(0, i * 0.7, tr.palm ? 0.06 : 0);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      if (tr.palm) {
        dummy.position.set(tr.x - 0.14, 3.55 * tr.scale, tr.z);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.set(tr.scale * 1.12, tr.scale * 0.72, tr.scale * 1.12);
        dummy.updateMatrix();
        palmInst.setMatrixAt(pIdx++, dummy.matrix);
      } else {
        dummy.position.set(tr.x, 3.45 * tr.scale, tr.z);
        dummy.rotation.set(0.1, i * 0.8, 0.08);
        dummy.scale.set(tr.scale * 1.28, tr.scale * 0.72, tr.scale * 1.18);
        dummy.updateMatrix();
        shadeInst.setMatrixAt(sIdx, dummy.matrix);

        dummy.position.set(tr.x + 0.35 * tr.scale, 4.15 * tr.scale, tr.z - 0.25 * tr.scale);
        dummy.rotation.set(-0.08, i * 1.4, -0.06);
        dummy.scale.set(tr.scale * 0.95, tr.scale * 0.72, tr.scale * 0.95);
        dummy.updateMatrix();
        shadeTopInst.setMatrixAt(sIdx, dummy.matrix);
        sIdx++;
      }
      this.colliders.push({ minX: tr.x - 0.25, maxX: tr.x + 0.25, minZ: tr.z - 0.25, maxZ: tr.z + 0.25 });
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    shadeInst.instanceMatrix.needsUpdate = true;
    shadeTopInst.instanceMatrix.needsUpdate = true;
    palmInst.instanceMatrix.needsUpdate = true;
    shadeInst.castShadow = true;
    this.group.add(trunkInst, shadeInst, shadeTopInst, palmInst);

    // Instanced Small Props (Benches, Dustbins, Bollards) - hidden in Potato past 75m via detail group
    const propGroup = new THREE.Group();
    const binLocations: [number, number][] = [
      [-10.2, 5.8], [10.2, 5.8], [-22.5, 14.3], [9.5, 14.3], [36.5, 14.2], [87.5, 14.2], [101.5, 14.2], [-41.5, 58.5],
    ];
    const binGeo = this.tg(new THREE.CylinderGeometry(0.19, 0.16, 0.68, 8));
    const binInst = new THREE.InstancedMesh(binGeo, binMat, binLocations.length);
    binLocations.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.34, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      binInst.setMatrixAt(i, dummy.matrix);
      this.colliders.push({ minX: bx - 0.22, maxX: bx + 0.22, minZ: bz - 0.22, maxZ: bz + 0.22 });
    });
    binInst.instanceMatrix.needsUpdate = true;

    const benchLocs: [number, number, number][] = [
      [-21.5, 14.3, Math.PI],
      [37.2, 22.0, Math.PI / 2],
      [37.2, 36.0, Math.PI / 2],
      [87.2, 16.5, -Math.PI / 2],
      [-18.0, 58.6, Math.PI],
      [-10.0, -42.5, 0],
    ];
    const benchGeo = this.tg(new THREE.BoxGeometry(1.75, 0.44, 0.48));
    const benchInst = new THREE.InstancedMesh(benchGeo, benchWoodMat, benchLocs.length);
    benchLocs.forEach(([bx, bz, ry], i) => {
      dummy.position.set(bx, 0.22, bz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchInst.setMatrixAt(i, dummy.matrix);
      this.colliders.push({ minX: bx - 0.8, maxX: bx + 0.8, minZ: bz - 0.35, maxZ: bz + 0.35 });
    });
    benchInst.instanceMatrix.needsUpdate = true;

    const bollardLocs: [number, number][] = [
      [-37, 6.3], [-37, 13.7], [37.5, 6.3], [37.5, 13.7], [86.5, 6.3], [86.5, 13.7],
    ];
    const bolGeo = this.tg(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 8));
    const bolInst = new THREE.InstancedMesh(bolGeo, bollardMat, bollardLocs.length);
    bollardLocs.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.36, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bolInst.setMatrixAt(i, dummy.matrix);
      this.colliders.push({ minX: bx - 0.14, maxX: bx + 0.14, minZ: bz - 0.14, maxZ: bz + 0.14 });
    });
    bolInst.instanceMatrix.needsUpdate = true;

    propGroup.add(binInst, benchInst, bolInst);
    this.group.add(propGroup);
    this.detailGroups.push({ obj: propGroup, minTier: 'potato' });

    return poolInst;
  }

  private buildTrafficSignals(): void {
    const poleMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x2b3137, roughness: 0.48, metalness: 0.6 }));
    const boxMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x181b1e, roughness: 0.55 }));
    const mkLens = (color: number) =>
      this.tm(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.12, roughness: 0.3 }));

    this.signalLensMats = {
      ewRed: mkLens(0xff2c2c),
      ewAmber: mkLens(0xffb424),
      ewGreen: mkLens(0x28e066),
      nsRed: mkLens(0xff2c2c),
      nsAmber: mkLens(0xffb424),
      nsGreen: mkLens(0x28e066),
    };

    const sigNodes = CITY_INTERSECTIONS.filter((i) => i.hasSignal);
    const poleGeo = this.tg(new THREE.CylinderGeometry(0.09, 0.12, 4.9, 8));
    const headGeo = this.tg(new THREE.BoxGeometry(0.36, 1.05, 0.36));
    const lensGeo = this.tg(new THREE.SphereGeometry(0.09, 8, 8));

    const addInst = (mat: THREE.Material, yOff: number, xOff: number, zOff: number) => {
      const inst = new THREE.InstancedMesh(lensGeo, mat, sigNodes.length);
      const dummy = new THREE.Object3D();
      sigNodes.forEach((inter, idx) => {
        dummy.position.set(inter.x + 4.4 + xOff, yOff, inter.z + 4.4 + zOff);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    };

    for (const inter of sigNodes) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(inter.x + 4.4, 2.45, inter.z + 4.4);
      const head = new THREE.Mesh(headGeo, boxMat);
      head.position.set(inter.x + 4.4, 4.35, inter.z + 4.4);
      this.group.add(pole, head);
      this.colliders.push({
        minX: inter.x + 4.15,
        maxX: inter.x + 4.65,
        minZ: inter.z + 4.15,
        maxZ: inter.z + 4.65,
      });
    }

    addInst(this.signalLensMats.ewRed, 4.66, -0.19, 0);
    addInst(this.signalLensMats.ewAmber, 4.35, -0.19, 0);
    addInst(this.signalLensMats.ewGreen, 4.04, -0.19, 0);
    addInst(this.signalLensMats.nsRed, 4.66, 0, -0.19);
    addInst(this.signalLensMats.nsAmber, 4.35, 0, -0.19);
    addInst(this.signalLensMats.nsGreen, 4.04, 0, -0.19);
  }

  private buildDistrictLandmarks(): void {
    const stoneMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xdccbb2, roughness: 0.85 }));
    const brickMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xa84d31, roughness: 0.82 }));
    const brassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.3, metalness: 0.82 }));
    const woodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x6f4627, roughness: 0.72 }));

    // 1. RS Puram Heritage Clock Tower at (-54.2, 1.8) overlooking West Market Junction
    const tower = new THREE.Group();
    tower.userData.noMerge = true;
    tower.position.set(-54.2, -0.04, 1.8);
    const base = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.2, 2.2, 3.2)), brickMat);
    base.position.y = 1.1;
    const shaft = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.3, 6.2, 2.3)), stoneMat);
    shaft.position.y = 5.3;
    const dome = new THREE.Mesh(this.tg(new THREE.SphereGeometry(1.35, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), brassMat);
    dome.position.y = 8.4;
    const dialMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xf6eedb, emissive: 0xffdea0, emissiveIntensity: 0.35 }));
    const dialGeo = this.tg(new THREE.CircleGeometry(0.62, 14));
    for (const [dx, dz, ry] of [
      [0, 1.18, 0],
      [0, -1.18, Math.PI],
      [1.18, 0, Math.PI / 2],
      [-1.18, 0, -Math.PI / 2],
    ]) {
      const dial = new THREE.Mesh(dialGeo, dialMat);
      dial.position.set(dx, 7.1, dz);
      dial.rotation.y = ry;
      tower.add(dial);
    }
    tower.add(base, shaft, dome);
    tower.castShadow = !this.isLowPower;
    this.group.add(tower);
    this.colliders.push({ minX: -56.4, maxX: -52.0, minZ: -0.4, maxZ: 4.0 });

    this.whenModelReady('coimbatore_clock_tower', () => {
      const realTower = this.assets?.instantiateStaticModel('coimbatore_clock_tower', {
        targetHeight: 11.9,
        castShadow: !this.isLowPower,
        receiveShadow: true,
      });
      if (realTower) {
        tower.visible = false;
        realTower.position.set(-54.2, -0.04, 1.8);
        this.group.add(realTower);
      }
    });

    // 1b. Coimbatore Tea Warehouse HQ at (-72.0, -1.4) along Grand Ave (Industrial District)
    this.colliders.push({ minX: -76.8, maxX: -67.2, minZ: -5.2, maxZ: 3.9 });
    this.whenModelReady('coimbatore_tea_warehouse', () => {
      const warehouse = this.assets?.instantiateStaticModel('coimbatore_tea_warehouse', {
        targetHeight: 5.72,
        castShadow: !this.isLowPower,
        receiveShadow: true,
      });
      if (warehouse) {
        warehouse.position.set(-72.0, -0.04, -1.4);
        this.group.add(warehouse);
      }
    });

    // 1c. Coimbatore Temple Gopuram at (-17.5, -49.5) in Saibaba Enclave (Residential District)
    // Flanking pier colliders keep the central granite archway (-18.2..-16.8) walkable
    this.colliders.push(
      { minX: -20.3, maxX: -18.2, minZ: -51.5, maxZ: -47.5 },
      { minX: -16.8, maxX: -14.7, minZ: -51.5, maxZ: -47.5 },
    );
    this.whenModelReady('coimbatore_temple_gopuram', () => {
      const gopuram = this.assets?.instantiateStaticModel('coimbatore_temple_gopuram', {
        targetHeight: 8.8,
        castShadow: !this.isLowPower,
        receiveShadow: true,
      });
      if (gopuram) {
        gopuram.position.set(-17.5, -0.04, -49.5);
        this.group.add(gopuram);
      }
    });

    // 2. Peelamedu College Arch Gate at (-20, 62)
    const arch = new THREE.Group();
    arch.position.set(-20, 0, 61.5);
    for (const ax of [-3.6, 3.6]) {
      const col = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.1, 4.8, 1.1)), stoneMat);
      col.position.set(ax, 2.4, 0);
      arch.add(col);
      this.colliders.push({ minX: -20 + ax - 0.6, maxX: -20 + ax + 0.6, minZ: 60.9, maxZ: 62.1 });
    }
    const lintel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(8.8, 1.1, 1.2)), brickMat);
    lintel.position.set(0, 5.2, 0);
    arch.add(lintel);
    this.group.add(arch);

    // 3. Roadside Pushcart Stalls (Flower Cart & Tender Coconut Cart) for micro-world life
    for (const [cx, cz, canopyColor] of [
      [-23.2, 5.2, 0xd66a2e],
      [23.2, 14.6, 0x3b8a6b],
      [98.5, 14.6, 0xd8a136],
    ] as [number, number, number][]) {
      const cart = new THREE.Group();
      cart.position.set(cx, 0, cz);
      const bed = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.6, 0.45, 0.9)), woodMat);
      bed.position.y = 0.72;
      const wheelGeo = this.tg(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10));
      wheelGeo.rotateX(Math.PI / 2);
      for (const wx of [-0.55, 0.55]) {
        const w = new THREE.Mesh(wheelGeo, brickMat);
        w.position.set(wx, 0.26, 0.46);
        cart.add(w);
      }
      const postGeo = this.tg(new THREE.BoxGeometry(0.06, 1.25, 0.06));
      for (const px of [-0.82, 0.82]) {
        for (const pz of [-0.48, 0.48]) {
          const post = new THREE.Mesh(postGeo, woodMat);
          post.position.set(px, 1.32, pz);
          cart.add(post);
        }
      }
      const canopy = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(1.85, 0.1, 1.15)),
        this.tm(new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.78 })),
      );
      canopy.position.y = 1.95;
      cart.add(bed, canopy);
      this.group.add(cart);
      this.colliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.55, maxZ: cz + 0.55 });
    }
  }

  public update(tSec: number, sunElevation: number, rainIntensity: number, qualityTier: ResolvedQualityTier): void {
    const isNight = sunElevation < 0.22;
    this.lampBulbMat.emissiveIntensity = isNight ? 0.95 : 0.08;
    this.lampPoolMat.opacity = isNight ? 0.34 : 0.0;
    this.lampPoolMesh.visible = isNight;

    const wetRoughness = rainIntensity > 0.2 ? 0.34 : 0.86;
    for (const m of this.roadMats) {
      m.roughness = wetRoughness;
    }

    // Update live intersection traffic signal bulbs
    const sig = getTrafficSignalPhase(tSec);
    this.signalLensMats.ewRed.emissiveIntensity = sig.ew === 'red' ? 1.85 : 0.08;
    this.signalLensMats.ewAmber.emissiveIntensity = sig.ew === 'amber' ? 1.85 : 0.08;
    this.signalLensMats.ewGreen.emissiveIntensity = sig.ew === 'green' ? 1.85 : 0.08;
    this.signalLensMats.nsRed.emissiveIntensity = sig.ns === 'red' ? 1.85 : 0.08;
    this.signalLensMats.nsAmber.emissiveIntensity = sig.ns === 'amber' ? 1.85 : 0.08;
    this.signalLensMats.nsGreen.emissiveIntensity = sig.ns === 'green' ? 1.85 : 0.08;

    for (const d of this.detailGroups) {
      d.obj.visible =
        qualityTier === 'high' ||
        (qualityTier === 'balanced' && d.minTier !== 'high') ||
        d.minTier === 'potato';
    }
  }

  public dispose(): void {
    for (const u of this.assetUnsubs) u();
    this.assetUnsubs.length = 0;
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}
