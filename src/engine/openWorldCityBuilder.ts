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
    this.buildOuterHorizonCityAndTrees();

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
    // Seamless horizon terrain skirt extending ±950m on both sides of the canal so the map never ends in empty void!
    const horizonSpanZ = 1900;
    const earthMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xbba88c, roughness: 0.94 }));
    const suburbGreenMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x718d57, roughness: 0.94 }));
    const grassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x4f7f42, roughness: 0.9 }));

    const westW = CANAL_BOUNDS.minX - -950; // 992m
    const westGround = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(westW, horizonSpanZ)), earthMat);
    westGround.rotation.x = -Math.PI / 2;
    westGround.position.set(-950 + westW * 0.5, -0.06, 5);
    westGround.receiveShadow = true;

    const eastW = 950 - CANAL_BOUNDS.maxX; // 868m
    const eastGround = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(eastW, horizonSpanZ)), earthMat);
    eastGround.rotation.x = -Math.PI / 2;
    eastGround.position.set(CANAL_BOUNDS.maxX + eastW * 0.5, -0.06, 5);
    eastGround.receiveShadow = true;

    // Outer countryside green belt surrounding the expanded Kovai Nagar perimeter
    const outerBeltStrips: [number, number, number, number][] = [
      [-608, 5, 686, 1900],
      [608, 5, 686, 1900],
      [-70, -585, 290, 730],
      [-70, 595, 290, 730],
      [175, -585, 190, 730],
      [175, 595, 190, 730],
    ];
    for (const [bx, bz, bw, bl] of outerBeltStrips) {
      const patch = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(bw, bl)), suburbGreenMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(bx, -0.056, bz);
      patch.receiveShadow = true;
      this.group.add(patch);
    }

    // District green parks, campus quads & tree-lined commons across all 6 districts
    const parkLawns: [number, number, number, number][] = [
      [-5, 86, 82, 52],       // College District quad
      [-4, -74, 76, 62],      // Residential Enclave park
      [-130, 108, 52, 48],    // SW Polytechnic garden
      [-71, -108, 42, 40],    // NW Saibaba Garden
      [111, -108, 34, 42],    // Race Course North lawn
      [151, 86, 38, 48],      // SE Transport Plaza green
    ];
    for (const [lx, lz, lw, ll] of parkLawns) {
      const lawn = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(lw, ll)), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(lx, -0.046, lz);
      lawn.receiveShadow = true;
      this.group.add(lawn);
    }

    this.group.add(westGround, eastGround);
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

    // Zebra crosswalk stripes at widened intersections + shopfront crossing
    const zebraGeo = this.tg(new THREE.BoxGeometry(0.42, 0.012, 2.5));
    const zebraMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.8 }));
    const zebraMats: THREE.Matrix4[] = [];
    const crosswalkCenters: { x: number; z: number; rotY: number }[] = [
      { x: -6.2, z: 10.0, rotY: 0 },
      { x: 23.0, z: 10.0, rotY: 0 },
      ...CITY_INTERSECTIONS.flatMap((n) => [
        { x: n.x - 6.6, z: n.z, rotY: 0 },
        { x: n.x + 6.6, z: n.z, rotY: 0 },
        { x: n.x, z: n.z - 6.6, rotY: Math.PI / 2 },
        { x: n.x, z: n.z + 6.6, rotY: Math.PI / 2 },
      ]),
    ];
    for (const cw of crosswalkCenters) {
      for (const laneOff of [-2.3, 2.3]) {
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

    // Visual highway extensions out to ±640m + perimeter checkpost barriers so wide boulevards never end abruptly
    const highwayExtensions: Array<{ axis: 'x' | 'z'; center: number; s0: number; s1: number; width: number }> = [
      { axis: 'x', center: 10, s0: -640, s1: -205, width: 8.8 },
      { axis: 'x', center: 10, s0: 205, s1: 640, width: 8.8 },
      { axis: 'x', center: 54, s0: -640, s1: -205, width: 10.0 },
      { axis: 'x', center: 54, s0: 205, s1: 640, width: 10.0 },
      { axis: 'z', center: -96, s0: -640, s1: -162, width: 10.0 },
      { axis: 'z', center: -96, s0: 172, s1: 640, width: 10.0 },
      { axis: 'z', center: -46, s0: -640, s1: -162, width: 10.0 },
      { axis: 'z', center: -46, s0: 172, s1: 640, width: 10.0 },
      { axis: 'z', center: 94, s0: -640, s1: -162, width: 10.0 },
      { axis: 'z', center: 94, s0: 172, s1: 640, width: 10.0 },
      { axis: 'z', center: 128, s0: -640, s1: -162, width: 10.0 },
      { axis: 'z', center: 128, s0: 172, s1: 640, width: 10.0 },
    ];
    for (const h of highwayExtensions) {
      addRoadRibbon(h.axis, h.center, h.s0, h.s1, h.width);
    }

    const barrierMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.55 }));
    const postMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.6 }));
    const barrierGeoX = this.tg(new THREE.BoxGeometry(0.24, 0.72, 10.2));
    const barrierGeoZ = this.tg(new THREE.BoxGeometry(10.2, 0.72, 0.24));
    for (const bx of [-205, 205]) {
      for (const bz of [-156, -102, -38, 10, 54, 114, 166]) {
        const b = new THREE.Mesh(barrierGeoX, barrierMat);
        b.position.set(bx, 0.42, bz);
        const cap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.28, 0.14, 10.25)), postMat);
        cap.position.set(bx, 0.8, bz);
        this.group.add(b, cap);
      }
    }
    for (const bz of [-162, 172]) {
      for (const bx of [-164, -96, -46, 31, 94, 128, 174]) {
        const b = new THREE.Mesh(barrierGeoZ, barrierMat);
        b.position.set(bx, 0.42, bz);
        const cap = new THREE.Mesh(this.tg(new THREE.BoxGeometry(10.25, 0.14, 0.28)), postMat);
        cap.position.set(bx, 0.8, bz);
        this.group.add(b, cap);
      }
    }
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

    const buildOneBridge = (bounds: typeof BRIDGE_BOUNDS | typeof SOUTH_BRIDGE_BOUNDS, deckWidth: number) => {
      const spanX = bounds.maxX - bounds.minX;
      const midZ = (bounds.minZ + bounds.maxZ) * 0.5;
      const totalSpanZ = bounds.maxZ - bounds.minZ;
      const walkW = Math.max(1.2, (totalSpanZ - deckWidth) * 0.5);
      const curbOffset = deckWidth * 0.5 + walkW * 0.5;
      const railOffset = deckWidth * 0.5 + walkW - 0.1;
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

        const deck = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.24, deckWidth)), roadMat);
        deck.position.set(xc, yc - 0.12, midZ);
        deck.rotation.z = slope;
        deck.receiveShadow = true;
        this.group.add(deck);

        if (i === 0 || i === segments - 1) {
          const isWest = i === 0;
          const ramp = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.95, 0.1, deckWidth - 0.04)), roadMat);
          ramp.position.set(isWest ? bounds.minX - 0.42 : bounds.maxX + 0.42, -0.06, midZ);
          ramp.rotation.z = isWest ? 0.024 : -0.024;
          ramp.receiveShadow = true;
          this.group.add(ramp);
        }

        for (const side of [-1, 1]) {
          const bz = midZ + side * curbOffset;
          const curb = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.18, walkW)), stoneMat);
          curb.position.set(xc, yc - 0.05, bz);
          curb.rotation.z = slope;
          curb.receiveShadow = true;

          const rail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(segLen, 0.1, 0.14)), railMat);
          rail.position.set(xc, yc + 0.85, midZ + side * railOffset);
          rail.rotation.z = slope;
          this.group.add(curb, rail);

          if (i % 3 === 0 || i === segments - 1) {
            const baluster = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.18, 0.8, 0.18)), stoneMat);
            baluster.position.set(xc, yc + 0.44, midZ + side * railOffset);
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
          pylon.position.set(endX, ey + 0.75, midZ + side * (railOffset + 0.05));
          pylon.castShadow = true;
          pylon.receiveShadow = true;
          this.group.add(pylon);
        }
      }

      // Bridge side parapet colliders kept outside the dedicated pedestrian sidewalks
      this.colliders.push(
        { minX: bounds.minX, maxX: bounds.maxX, minZ: bounds.minZ - 0.1, maxZ: bounds.minZ + 0.3 },
        { minX: bounds.minX, maxX: bounds.maxX, minZ: bounds.maxZ - 0.3, maxZ: bounds.maxZ + 0.1 },
      );

      // Bridge piers dropping cleanly into canal water
      const pierGeo = this.tg(new THREE.BoxGeometry(1.6, 3.6, totalSpanZ));
      for (const px of [53, 62, 71]) {
        const py = sampleBridgeHeight(px, midZ) ?? 0.5;
        const pier = new THREE.Mesh(pierGeo, stoneMat);
        pier.position.set(px, py - 1.9, midZ);
        pier.castShadow = true;
        pier.receiveShadow = true;
        this.group.add(pier);
      }
    };

    buildOneBridge(BRIDGE_BOUNDS, 8.8);
    buildOneBridge(SOUTH_BRIDGE_BOUNDS, 10.0);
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

    // Collect streetlamp coordinates cleanly along widened road curbs & bridges
    const lamps: { x: number; y: number; z: number; rotY: number }[] = [];
    for (let x = -196; x <= 196; x += 22) {
      if (Math.abs(x) < 11) continue; // Keep front of Chai Empire veranda open
      const bridgeY = sampleBridgeHeight(x, 15.0);
      const onBridgeSpan = bridgeY !== null;
      const lz = onBridgeSpan ? 15.35 : 14.95;
      const yBase = bridgeY !== null ? bridgeY : 0;
      lamps.push({ x, y: yBase, z: lz, rotY: 0 });
    }
    for (let x = -190; x <= 190; x += 26) {
      const bridgeY = sampleBridgeHeight(x, 59.5);
      const lz = bridgeY !== null ? 59.95 : 59.65;
      lamps.push({ x, y: bridgeY ?? 0, z: lz, rotY: 0 });
    }
    for (let z = -148; z <= 156; z += 28) {
      if (Math.abs(z - 10) < 10.5 || Math.abs(z - 54) < 10.5 || Math.abs(z + 38) < 10.5 || Math.abs(z + 102) < 10.5 || Math.abs(z - 114) < 10.5) continue;
      lamps.push({ x: -40.4, y: 0, z, rotY: Math.PI / 2 });
      lamps.push({ x: 99.6, y: 0, z, rotY: -Math.PI / 2 });
      lamps.push({ x: -158.4, y: 0, z, rotY: Math.PI / 2 });
      lamps.push({ x: 168.4, y: 0, z, rotY: -Math.PI / 2 });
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

    // Instanced Neem/Gulmohar Shade Trees + Coconut Palms placed cleanly outside wide avenues
    const rawTreeCoords: { x: number; z: number; palm: boolean; scale: number }[] = [];
    for (let x = -196; x <= 196; x += 20) {
      if ((x > -34 && x < 24) || (x > 36 && x < 88)) continue;
      rawTreeCoords.push({ x, z: 3.6, palm: Math.abs(x) % 2 === 1, scale: 0.95 + (Math.abs(x) % 3) * 0.12 });
      rawTreeCoords.push({ x: x + 7, z: 16.4, palm: Math.abs(x) % 2 === 0, scale: 1.0 });
      rawTreeCoords.push({ x, z: 61.2, palm: Math.abs(x) % 2 === 0, scale: 1.02 });
      rawTreeCoords.push({ x: x + 5, z: -109.2, palm: Math.abs(x) % 2 === 1, scale: 0.98 });
    }
    for (let z = -148; z <= 156; z += 24) {
      if (Math.abs(z - 10) < 12 || Math.abs(z - 54) < 12 || Math.abs(z + 38) < 12 || Math.abs(z + 102) < 12 || Math.abs(z - 114) < 12) continue;
      rawTreeCoords.push({ x: 38.2, z, palm: true, scale: 1.08 });
      rawTreeCoords.push({ x: 86.2, z, palm: true, scale: 1.04 });
      rawTreeCoords.push({ x: -38.8, z, palm: false, scale: 1.0 });
      rawTreeCoords.push({ x: -103.5, z, palm: false, scale: 1.04 });
      rawTreeCoords.push({ x: -156.5, z, palm: true, scale: 1.0 });
      rawTreeCoords.push({ x: 135.5, z, palm: false, scale: 1.02 });
      rawTreeCoords.push({ x: 166.5, z, palm: true, scale: 1.06 });
    }
    const isTreeClear = (tx: number, tz: number): boolean => {
      // Keep clear of Chai Adda + Nilgiri Dairy + B-2 Police Station & Side Parking Bay + front pedestrian crosswalks
      if (tx >= -14 && tx <= 25 && tz >= -14 && tz <= 16.5) return false;
      if (tx >= -44 && tx <= -25 && tz >= -31 && tz <= -2) return false;
      if (tx >= CANAL_BOUNDS.minX - 2 && tx <= CANAL_BOUNDS.maxX + 2) return false;
      for (const road of CITY_ROADS) {
        const clearance = road.width * 0.5 + 1.6;
        if (
          road.axis === 'z' &&
          tz >= road.start - 2 &&
          tz <= road.end + 2 &&
          Math.abs(tx - road.centerCoord) < clearance
        ) {
          return false;
        }
        if (
          road.axis === 'x' &&
          tx >= road.start - 2 &&
          tx <= road.end + 2 &&
          Math.abs(tz - road.centerCoord) < clearance
        ) {
          return false;
        }
      }
      for (const inter of CITY_INTERSECTIONS) {
        if (Math.abs(tx - inter.x) < 9.5 && Math.abs(tz - inter.z) < 9.5) return false;
      }
      return true;
    };
    const treeCoords = rawTreeCoords.filter((t) => isTreeClear(t.x, t.z));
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
      [-23.2, 4.4, 0xd66a2e],
      [23.2, 15.6, 0x3b8a6b],
      [101.2, 15.6, 0xd8a136],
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

  /**
   * Populates the non-colliding outer suburban & city horizon (215..540m) with instanced
   * multi-story skyline blocks and palm/tree belts in 3 draw calls so there is never an empty void.
   */
  private buildOuterHorizonCityAndTrees(): void {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const buildingTransforms: { mat: THREE.Matrix4; hex: number }[] = [];
    const roofTransforms: THREE.Matrix4[] = [];
    const palette = [0xd8c6b0, 0xcfd7de, 0xe0d2bc, 0xc8ced3, 0xd6dfd7, 0xd9c2a6];

    const isHighwayClear = (x: number, z: number): boolean => {
      if (x > 34 && x < 90) return false; // Canal corridor
      if (Math.abs(z - 10) < 12 || Math.abs(z - 54) < 12) return false;
      if (
        Math.abs(x + 230) < 12 ||
        Math.abs(x + 96) < 12 ||
        Math.abs(x + 46) < 12 ||
        Math.abs(x - 94) < 12 ||
        Math.abs(x - 128) < 12 ||
        Math.abs(x - 230) < 12
      ) {
        return false;
      }
      return true;
    };

    let seed = 17;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let gx = -460; gx <= 460; gx += 36) {
      for (let gz = -440; gz <= 440; gz += 36) {
        // Skip playable core (already filled with structured CITY_BUILDING_BLOCKS)
        if (
          gx >= CITY_WORLD_BOUNDS.minX - 6 &&
          gx <= CITY_WORLD_BOUNDS.maxX + 6 &&
          gz >= CITY_WORLD_BOUNDS.minZ - 6 &&
          gz <= CITY_WORLD_BOUNDS.maxZ + 6
        ) {
          continue;
        }
        const bx = gx + (nextRand() - 0.5) * 10;
        const bz = gz + (nextRand() - 0.5) * 10;
        if (!isHighwayClear(bx, bz)) continue;
        const distRatio = Math.hypot(bx, bz) / 560;
        if (distRatio > 0.92 && nextRand() > 0.45) continue;

        const w = 13 + nextRand() * 11;
        const d = 11 + nextRand() * 10;
        const floors = Math.floor(2 + nextRand() * (distRatio < 0.65 ? 5 : 3));
        const h = floors * 3.4;

        dummy.position.set(bx, h * 0.5 - 0.05, bz);
        dummy.rotation.set(0, Math.floor(nextRand() * 4) * (Math.PI / 2), 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        buildingTransforms.push({
          mat: dummy.matrix.clone(),
          hex: palette[Math.floor(nextRand() * palette.length)],
        });

        dummy.position.set(bx, h + 0.15, bz);
        dummy.scale.set(w + 0.5, 0.35, d + 0.5);
        dummy.updateMatrix();
        roofTransforms.push(dummy.matrix.clone());
      }
    }

    if (buildingTransforms.length > 0) {
      const bGeo = this.tg(new THREE.BoxGeometry(1, 1, 1));
      const bMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
      const bInst = new THREE.InstancedMesh(bGeo, bMat, buildingTransforms.length);
      buildingTransforms.forEach((b, i) => {
        bInst.setMatrixAt(i, b.mat);
        color.setHex(b.hex);
        bInst.setColorAt(i, color);
      });
      bInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;

      const rMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.92 }));
      const rInst = new THREE.InstancedMesh(bGeo, rMat, roofTransforms.length);
      roofTransforms.forEach((m, i) => rInst.setMatrixAt(i, m));
      rInst.instanceMatrix.needsUpdate = true;

      this.group.add(bInst, rInst);
    }

    // Outer suburban coconut groves & foothills tree belt (215..620m)
    const treeMatrices: THREE.Matrix4[] = [];
    const trunkMatrices: THREE.Matrix4[] = [];
    for (let i = 0; i < 420; i++) {
      const angle = nextRand() * Math.PI * 2;
      const rad = 240 + nextRand() * 360;
      const tx = Math.cos(angle) * rad;
      const tz = Math.sin(angle) * rad;
      if (
        tx >= CITY_WORLD_BOUNDS.minX - 6 &&
        tx <= CITY_WORLD_BOUNDS.maxX + 6 &&
        tz >= CITY_WORLD_BOUNDS.minZ - 6 &&
        tz <= CITY_WORLD_BOUNDS.maxZ + 6
      ) {
        continue;
      }
      if (!isHighwayClear(tx, tz)) continue;
      const sc = 1.1 + nextRand() * 0.8;
      dummy.position.set(tx, 1.8 * sc, tz);
      dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkMatrices.push(dummy.matrix.clone());

      dummy.position.set(tx, 3.9 * sc, tz);
      dummy.scale.set(sc * 1.25, sc * 0.82, sc * 1.25);
      dummy.updateMatrix();
      treeMatrices.push(dummy.matrix.clone());
    }

    if (treeMatrices.length > 0) {
      const trGeo = this.tg(new THREE.CylinderGeometry(0.16, 0.28, 3.6, 6));
      const trMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x5d4734, roughness: 0.92 }));
      const trInst = new THREE.InstancedMesh(trGeo, trMat, trunkMatrices.length);
      trunkMatrices.forEach((m, i) => trInst.setMatrixAt(i, m));
      trInst.instanceMatrix.needsUpdate = true;

      const lfGeo = this.tg(new THREE.DodecahedronGeometry(2.1, 0));
      const lfMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x3b7339, roughness: 0.82 }));
      const lfInst = new THREE.InstancedMesh(lfGeo, lfMat, treeMatrices.length);
      treeMatrices.forEach((m, i) => lfInst.setMatrixAt(i, m));
      lfInst.instanceMatrix.needsUpdate = true;

      this.group.add(trInst, lfInst);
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
