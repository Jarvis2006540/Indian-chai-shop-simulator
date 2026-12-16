import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  animateRealCharacter,
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type ModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from '../engine/assetLoader';
import { CityMapLayer } from '../engine/cityMapBuilder';
import { OtherShopsVisuals } from '../engine/otherShopsBuilder';
import { buildChaiShopWorld, type BuiltShopScene } from '../engine/shopBuilder';
import { createShopTextures, type ProceduralTextureSet } from '../engine/textures';
import { WorldExpansionVisuals } from '../engine/worldExpansionBuilder';
import { KOVAI_NAGAR_DISTRICTS, type WeatherState } from '../core/cityWorld';

export const INTRO_PART1_DURATION = 10.0;

interface MovingTrafficUnit {
  root: THREE.Group;
  driver: RealCharacterInstance | null;
  kind: 'auto' | 'scooter';
  startX: number;
  endX: number;
  z: number;
  y: number;
  yaw: number;
  headlightMat: THREE.MeshStandardMaterial;
  headlightGlow: THREE.Mesh;
}

interface WalkingPedestrian {
  inst: RealCharacterInstance;
  startX: number;
  endX: number;
  z: number;
  yaw: number;
  phaseOffset: number;
}

interface HeroKettleRig {
  group: THREE.Group;
  spoutTipLocal: THREE.Vector3;
  liquidSurface: THREE.Mesh;
}

interface HeroChaiGlassRig {
  group: THREE.Group;
  liquidMesh: THREE.Mesh;
  foamMesh: THREE.Mesh;
  foamMat: THREE.MeshStandardMaterial;
  pourStreamMesh: THREE.Mesh;
  pourStreamMat: THREE.MeshPhysicalMaterial;
  splashRing: THREE.Mesh;
  splashDrops: THREE.InstancedMesh;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Standalone deterministic 10-second 16:9 (1920x1080) 3D cinematic intro controller
 * for CHAI EMPIRE — Part 1 of 3, set in Kovai Nagar at early morning sunrise.
 * Uses the exact Chai Empire shop architecture, Kovai Nagar map, and GLB assets
 * for 100% visual continuity with Parts 2 and 3.
 */
export class ChaiEmpireIntroPart1 {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sky: Sky;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimSunLight: THREE.DirectionalLight;
  private readonly counterFillLight: THREE.PointLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;
  private readonly envTexture: THREE.Texture;

  private readonly textures: ProceduralTextureSet;
  private readonly assets: RealAssetLibrary;
  private readonly world: BuiltShopScene;
  private readonly cityMapLayer: CityMapLayer;
  private readonly otherShopsVisuals: OtherShopsVisuals;
  private readonly expansionVisuals: WorldExpansionVisuals;

  private readonly traffic: MovingTrafficUnit[] = [];
  private readonly pedestrians: WalkingPedestrian[] = [];
  private shopkeeper: RealCharacterInstance | null = null;
  private readonly heroKettle: HeroKettleRig;
  private readonly heroGlass: HeroChaiGlassRig;
  private readonly sunShafts: THREE.Mesh[] = [];
  private readonly streetLampHalos: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; turnOffAt: number }[] = [];

  private readonly kettleSteam: THREE.InstancedMesh;
  private readonly kettleSteamMat: THREE.MeshBasicMaterial;
  private readonly glassSteam: THREE.InstancedMesh;
  private readonly glassSteamMat: THREE.MeshBasicMaterial;

  private readonly goldenTransitionOverlay: THREE.Mesh;
  private readonly goldenTransitionMat: THREE.MeshBasicMaterial;

  private ready = false;
  private disposed = false;
  private animFrameId = 0;
  private currentTime = 0;

  private readonly _tmpMat4 = new THREE.Matrix4();
  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpQuat = new THREE.Quaternion();
  private readonly _tmpSpin = new THREE.Quaternion();
  private readonly _tmpScale = new THREE.Vector3();
  private readonly _zAxis = new THREE.Vector3(0, 0, 1);
  private readonly _camPos = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3();
  private readonly _sunDir = new THREE.Vector3();

  // Shot 1 camera path (0s -> 3s): Aerial Kovai Nagar sunrise sweeping smoothly to Chai Shop front
  private readonly shot1PosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-15.5, 9.6, 20.5),
    new THREE.Vector3(-8.5, 5.4, 14.8),
    new THREE.Vector3(-2.6, 2.75, 9.2),
    new THREE.Vector3(-0.35, 1.92, 5.65),
  ]);
  private readonly shot1LookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.8, 1.7, 7.2),
    new THREE.Vector3(1.2, 1.5, 5.2),
    new THREE.Vector3(0.35, 1.45, 2.0),
    new THREE.Vector3(0.25, 1.32, -1.4),
  ]);

  // Shot 2 camera path (3s -> 6s): Smooth interior push-in framing shopkeeper, boiling steel kettle & spice/tea shelves
  private readonly shot2PosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 1.62, 1.25),
    new THREE.Vector3(-0.08, 1.54, 0.25),
    new THREE.Vector3(0.18, 1.46, -0.45),
    new THREE.Vector3(0.36, 1.4, -0.82),
  ]);
  private readonly shot2LookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.26, 1.28, -1.95),
    new THREE.Vector3(0.34, 1.26, -2.05),
    new THREE.Vector3(0.42, 1.24, -2.05),
    new THREE.Vector3(0.48, 1.2, -1.95),
  ]);

  // Shot 3 camera path (6s -> 10s): Dramatic slow-motion close-up of pouring chai into cutting chai glass + Part 2 handoff
  private readonly shot3PosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.24, 1.22, -0.86),
    new THREE.Vector3(1.34, 1.15, -0.98),
    new THREE.Vector3(1.42, 1.1, -1.07),
    new THREE.Vector3(1.46, 1.075, -1.13),
  ]);
  private readonly shot3LookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.41, 1.08, -1.35),
    new THREE.Vector3(1.425, 1.06, -1.35),
    new THREE.Vector3(1.435, 1.048, -1.35),
    new THREE.Vector3(1.44, 1.042, -1.35),
  ]);

  constructor(container: HTMLElement, assets: RealAssetLibrary, textures: ProceduralTextureSet) {
    this.container = container;
    this.assets = assets;
    this.textures = textures;

    const width = 1920;
    const height = 1080;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.objectFit = 'contain';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe7b98c);
    this.fog = new THREE.FogExp2(0xe7b98c, 0.0032);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.04, 950);
    this.camera.rotation.order = 'YXZ';

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    // Physically based Rayleigh/Mie sunrise sky (calibrated to game's golden dawn)
    this.sky = new Sky();
    this.sky.scale.setScalar(900);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms.turbidity.value = 6.2;
    skyUniforms.rayleigh.value = 2.4;
    skyUniforms.mieCoefficient.value = 0.008;
    skyUniforms.mieDirectionalG.value = 0.84;
    this.scene.add(this.sky);

    // Calibrated golden sunrise lighting (zero highlight blowout)
    this.hemiLight = new THREE.HemisphereLight(0xdcb89a, 0x6e4a2f, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcf94, 1.32);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Gentle warm backlight rim-light for steam & pouring chai silhouette in Shot 3
    this.rimSunLight = new THREE.DirectionalLight(0xffc978, 0.55);
    this.rimSunLight.position.set(2.4, 2.2, -3.5);
    this.rimSunLight.target.position.set(1.44, 1.05, -1.35);
    this.scene.add(this.rimSunLight, this.rimSunLight.target);

    // Subtle warm key light near counter & shelves so tea packets, sugar jars & spices read cleanly
    this.counterFillLight = new THREE.PointLight(0xffcb85, 0.52, 6.5, 1.8);
    this.counterFillLight.position.set(0.45, 2.25, -1.35);
    this.scene.add(this.counterFillLight);

    // Build exact Chai Empire world & surrounding Kovai Nagar environment
    this.world = buildChaiShopWorld(this.textures, false, this.assets);
    this.scene.add(this.world.root);

    // Open the rolling shutter completely & clean out gameplay/closed-shop visual clutter
    this.world.shopShutter.openProgress = 1;
    this.world.shopShutter.curtainPivot.scale.y = 0.04;
    this.world.shopShutter.bottomBar.position.y = 2.68;
    this.world.deliveryVehicle.group.visible = false;

    // Hide the copper patila on the stove burner so our hero stainless steel kettle takes center stage
    const patilaProp = this.world.holdableProps.get('item_copper_patila');
    if (patilaProp) {
      patilaProp.group.position.set(-1.35, 0.97, -1.78);
    }
    // Hide the default counter glass & default steam instanced meshes so our hero pouring scene & custom steam render cleanly
    const defaultGlass = this.world.holdableProps.get('item_tea_glass');
    if (defaultGlass) {
      defaultGlass.group.visible = false;
    }
    this.world.steamMesh.visible = false;
    this.world.patilaVaporMesh.visible = false;

    // Activate stove burner blue gas flame
    this.world.stoveFlameGroup.visible = true;
    this.world.stoveFlameLight.intensity = 1.15;
    this.world.stoveKnobMesh.rotation.z = -1.2;

    // Mount city map, neighboring shops, and Kovai Nagar street expansion
    this.cityMapLayer = new CityMapLayer(this.world.root, this.textures, this.assets);
    this.otherShopsVisuals = new OtherShopsVisuals(this.world.root, this.textures, this.assets);
    this.expansionVisuals = new WorldExpansionVisuals(this.world.root, this.textures, this.assets);
    this.expansionVisuals.syncDistrict(KOVAI_NAGAR_DISTRICTS[0]);

    // Remove text-heavy signboard overlay for "no random text" cleanliness, leaving clean dark brass-framed fascia
    this.hideTextSignage();

    // Add extra authentic roadside shops & kitchen shelf details (tea packets, sugar jars, milk packets, spices)
    this.buildKitchenHeroShelves();
    this.buildStreetLampHalos();
    this.buildVolumetricSunShafts();

    // Build hero stainless steel kettle & cutting chai glass
    this.heroKettle = this.buildHeroStainlessKettle();
    this.world.root.add(this.heroKettle.group);

    this.heroGlass = this.buildHeroCuttingChaiGlass();
    this.world.root.add(this.heroGlass.group);

    // Dedicated volumetric steam plumes (kettle on stove + backlit glass steam)
    const steamGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.kettleSteamMat = new THREE.MeshBasicMaterial({
      color: 0xfff4e2,
      map: this.textures.softSteamSprite,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.kettleSteam = new THREE.InstancedMesh(steamGeo, this.kettleSteamMat, 32);
    this.kettleSteam.frustumCulled = false;
    this.world.root.add(this.kettleSteam);

    this.glassSteamMat = new THREE.MeshBasicMaterial({
      color: 0xffeed2,
      map: this.textures.softSteamSprite,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.glassSteam = new THREE.InstancedMesh(steamGeo, this.glassSteamMat, 36);
    this.glassSteam.frustumCulled = false;
    this.world.root.add(this.glassSteam);

    // Camera-attached subtle warm golden transition wash for the final 0.7s handoff to Part 2
    this.goldenTransitionMat = new THREE.MeshBasicMaterial({
      color: 0xffd088,
      transparent: true,
      opacity: 0.0,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.goldenTransitionOverlay = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), this.goldenTransitionMat);
    this.goldenTransitionOverlay.position.set(0, 0, -0.35);
    this.goldenTransitionOverlay.visible = false;
    this.camera.add(this.goldenTransitionOverlay);
    this.scene.add(this.camera);

    // Load all required GLB assets & spawn animated traffic, pedestrians, and shopkeeper
    this.initAsyncAssets();
  }

  private hideTextSignage(): void {
    // Keep architectural shop structure & frames intact while hiding floating/text banners so there is zero random text
    this.world.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const sm = m as THREE.MeshStandardMaterial | undefined;
        if (!sm) continue;
        if (sm.map === this.textures.chalkboardColor || sm.map === this.textures.signboardColor) {
          mesh.visible = false;
          return;
        }
      }
      // Hide worldExpansion signboard plane & competitor text planes while preserving wooden frames
      if (mesh.geometry instanceof THREE.PlaneGeometry && mesh.position.y > 2.3) {
        const params = mesh.geometry.parameters;
        if (params && params.width >= 2.8 && params.height <= 1.2) {
          mesh.visible = false;
        }
      }
    });
  }

  private buildKitchenHeroShelves(): void {
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(0.55, 1.55, -2.92);

    const teakMat = new THREE.MeshStandardMaterial({
      map: this.textures.teakColor,
      bumpMap: this.textures.teakBump,
      bumpScale: 0.014,
      roughness: 0.5,
      metalness: 0.05,
    });
    const darkTeakMat = new THREE.MeshStandardMaterial({
      color: 0x351f13,
      roughness: 0.56,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9a13b,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f8f5,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.36,
      clearcoat: 0.9,
      depthWrite: false,
    });

    // Two-tier wall-mounted teakwood spice & tea rack directly visible behind the shopkeeper & gas stove!
    for (const sy of [0, 0.44]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.04, 0.3), teakMat);
      plank.position.set(0, sy, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      shelfGroup.add(plank);

      const lip = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.035, 0.02), brassMat);
      lip.position.set(0, sy + 0.032, 0.14);
      shelfGroup.add(lip);
    }
    for (const bx of [-1.05, 1.05]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.28), darkTeakMat);
      bracket.position.set(bx, 0.14, -0.02);
      shelfGroup.add(bracket);
    }

    // Lower shelf (y=0.02): Tea packets, Amul milk cartons/packets, and spice tins
    const amulTex = this.assets.loadTexture('/models/textures/products/amul_taaza.jpg', true);
    const parleTex = this.assets.loadTexture('/models/textures/products/parle_g.jpg', true);
    const maggiTex = this.assets.loadTexture('/models/textures/products/maggi.jpg', true);

    const teaPacketColors = [0x8b1e1a, 0x1b4d3e, 0xc26d22, 0x6b2c1e];
    for (let i = 0; i < 4; i++) {
      const pkt = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.21, 0.08),
        new THREE.MeshStandardMaterial({
          color: teaPacketColors[i],
          roughness: 0.48,
          metalness: 0.08,
        }),
      );
      pkt.position.set(-0.88 + i * 0.17, 0.125, 0.02);
      pkt.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.08;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.144, 0.055, 0.084), brassMat);
      band.position.y = 0.02;
      pkt.add(band);
      pkt.castShadow = true;
      shelfGroup.add(pkt);
    }

    // Fresh milk packets (Amul Taaza pouches & cartons)
    for (let i = 0; i < 3; i++) {
      const milkPack = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.18, 0.09),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: amulTex, roughness: 0.35 }),
      );
      milkPack.position.set(-0.12 + i * 0.14, 0.11, 0.03);
      milkPack.rotation.y = (i - 1) * 0.09;
      milkPack.castShadow = true;
      shelfGroup.add(milkPack);
    }

    // Snack & biscuit packets on right side of lower shelf
    for (const [x, tex] of [
      [0.44, parleTex],
      [0.64, maggiTex],
    ] as [number, THREE.Texture][]) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.2, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.42 }),
      );
      box.position.set(x, 0.12, 0.02);
      box.castShadow = true;
      shelfGroup.add(box);
    }

    // Upper shelf (y=0.46): Glass jars of sugar, Assam tea leaves, cardamom pods, cloves, cinnamon & turmeric/masala
    const jarSpecs = [
      { x: -0.92, color: 0xf4ead5, h: 0.22 }, // White/cane sugar jar
      { x: -0.64, color: 0x3a2012, h: 0.24 }, // CTC Assam tea granules
      { x: -0.36, color: 0x6e8f48, h: 0.19 }, // Green cardamom pods
      { x: -0.08, color: 0x4b2a1a, h: 0.19 }, // Cloves & black pepper
      { x: 0.2, color: 0x9b5428, h: 0.21 },  // Cinnamon bark & masala
      { x: 0.48, color: 0xd99e32, h: 0.18 }, // Saffron / ginger-turmeric mix
      { x: 0.76, color: 0xecd8b0, h: 0.22 }, // Rock sugar / jaggery
    ];
    for (const js of jarSpecs) {
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, js.h * 0.72, 14),
        new THREE.MeshStandardMaterial({ color: js.color, roughness: 0.85 }),
      );
      fill.position.set(js.x, 0.46 + js.h * 0.38, 0.01);

      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, js.h, 16), glassMat);
      jar.position.set(js.x, 0.46 + js.h * 0.5, 0.01);

      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.028, 16), brassMat);
      lid.position.set(js.x, 0.46 + js.h + 0.012, 0.01);
      lid.castShadow = true;

      shelfGroup.add(fill, jar, lid);
    }

    // Add extra counter-level glass sugar jar, tea tin & spice bowls near the gas stove for rich foreground/midground
    const counterMilkJug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.075, 0.17, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xd8dde0, metalness: 0.9, roughness: 0.18 }),
    );
    counterMilkJug.position.set(-0.56, 1.06, 1.24);
    shelfGroup.add(counterMilkJug);

    this.world.root.add(shelfGroup);
  }

  private buildStreetLampHalos(): void {
    const haloGeo = new THREE.SphereGeometry(0.38, 12, 10);
    const positions: [number, number, number, number][] = [
      [-24, 4.44, 12.4, 0.75],
      [-14, 4.44, 12.4, 1.05],
      [-3.5, 4.44, 12.4, 1.35],
      [6.26, 4.2, 6.45, 1.65],
      [8.5, 4.44, 12.4, 1.9],
      [19.5, 4.44, 12.4, 2.05],
    ];
    for (const [x, y, z, turnOffAt] of positions) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc66e,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(haloGeo, mat);
      mesh.position.set(x, y, z);
      this.world.root.add(mesh);
      this.streetLampHalos.push({ mesh, mat, turnOffAt });
    }
  }

  private buildVolumetricSunShafts(): void {
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffd592,
      transparent: true,
      opacity: 0.032,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaftGeo = new THREE.ConeGeometry(1.15, 7.2, 18, 1, true);
    const specs: [number, number, number, number, number][] = [
      [1.45, 2.55, 0.85, 0.58, -0.45],
      [-0.35, 2.65, 1.15, 0.55, -0.42],
    ];
    for (const [x, y, z, rx, rz] of specs) {
      const m = new THREE.Mesh(shaftGeo, shaftMat);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      this.world.root.add(m);
      this.sunShafts.push(m);
    }
  }

  private buildHeroStainlessKettle(): HeroKettleRig {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce1e6,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.25,
      clearcoatRoughness: 0.12,
      anisotropy: 0.65,
    });
    const darkHandleMat = new THREE.MeshStandardMaterial({
      color: 0x1a1919,
      roughness: 0.42,
      metalness: 0.1,
    });
    const brassKnobMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9a13b,
      metalness: 0.88,
      roughness: 0.22,
    });

    // Classic Indian stainless-steel tea kettle silhouette
    const bodyPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.112, 0.025),
      new THREE.Vector2(0.118, 0.095),
      new THREE.Vector2(0.098, 0.165),
      new THREE.Vector2(0.072, 0.195),
      new THREE.Vector2(0.076, 0.205),
      new THREE.Vector2(0.068, 0.205),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPoints, 32), steelMat);
    body.castShadow = true;
    body.receiveShadow = true;

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.016, 28), steelMat);
    lid.position.y = 0.206;
    const lidDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      steelMat,
    );
    lidDome.scale.set(1, 0.45, 1);
    lidDome.position.y = 0.196;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.022, 16), brassKnobMat);
    knob.position.y = 0.232;

    // Curved S-spout extending toward +X
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.088, 0.075, 0),
      new THREE.Vector3(0.145, 0.105, 0),
      new THREE.Vector3(0.185, 0.175, 0),
      new THREE.Vector3(0.212, 0.208, 0),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 20, 0.014, 14, false), steelMat);
    spout.castShadow = true;

    const spoutTip = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 16), steelMat);
    spoutTip.position.set(0.212, 0.208, 0);
    spoutTip.rotation.y = Math.PI / 2;
    spoutTip.rotation.x = 0.35;

    // Arched rear handle on -X
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.082, 0.175, 0),
      new THREE.Vector3(-0.148, 0.195, 0),
      new THREE.Vector3(-0.155, 0.105, 0),
      new THREE.Vector3(-0.104, 0.055, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 20, 0.013, 12, false), darkHandleMat);
    handle.castShadow = true;

    // Boiling tea visible slightly under lid lip
    const liquidSurface = new THREE.Mesh(
      new THREE.CircleGeometry(0.068, 20),
      new THREE.MeshStandardMaterial({ color: 0xb67038, roughness: 0.22 }),
    );
    liquidSurface.rotation.x = -Math.PI / 2;
    liquidSurface.position.y = 0.185;

    g.add(body, lid, lidDome, knob, spout, spoutTip, handle, liquidSurface);
    g.position.set(0.55, 1.08, -1.78);
    return {
      group: g,
      spoutTipLocal: new THREE.Vector3(0.212, 0.208, 0),
      liquidSurface,
    };
  }

  private buildHeroCuttingChaiGlass(): HeroChaiGlassRig {
    const g = new THREE.Group();
    g.position.set(1.44, 0.97, -1.35);

    const dropletNormal = this.assets.loadTexture(
      '/models/textures/chai_glass/WaterDropletsMixedBubbled001_NRM16_1K.png',
      false,
    );
    const smudgeRough = this.assets.loadTexture(
      '/models/textures/chai_glass/11_fingerprints_smudges@channels=G.png',
      false,
    );

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4faf8,
      roughness: 0.11,
      roughnessMap: smudgeRough,
      normalMap: dropletNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      metalness: 0.0,
      transmission: 0.0,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      ior: 1.5,
      depthWrite: false,
    });

    // Classic Indian cutting chai glass silhouette (thick faceted base + tapered cup)
    const glassPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.034, 0.018),
      new THREE.Vector2(0.039, 0.058),
      new THREE.Vector2(0.047, 0.122),
      new THREE.Vector2(0.049, 0.126),
      new THREE.Vector2(0.045, 0.126),
    ];
    const outerGlass = new THREE.Mesh(new THREE.LatheGeometry(glassPoints, 16), glassMat);
    outerGlass.castShadow = true;

    // Thick clear glass base puck
    const thickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.031, 0.02, 16), glassMat);
    thickBase.position.y = 0.01;

    // 12 vertical fluted ribs around the lower half of the cutting chai glass
    const ribGeo = new THREE.CylinderGeometry(0.004, 0.0032, 0.072, 6);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, glassMat);
      rib.position.set(Math.cos(ang) * 0.0355, 0.056, Math.sin(ang) * 0.0355);
      rib.rotation.z = -Math.cos(ang) * 0.1;
      rib.rotation.x = Math.sin(ang) * 0.1;
      g.add(rib);
    }

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.0028, 10, 28), glassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.125;

    // Rich golden-brown spiced milk chai liquid cylinder (scales upward from bottom as poured)
    const chaiMat = new THREE.MeshPhysicalMaterial({
      color: 0xc27739,
      emissive: 0x3b1905,
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
    // Anchor geometry at bottom (y=0) so scaling Y rises smoothly from the base
    const liqGeo = new THREE.CylinderGeometry(0.041, 0.029, 0.092, 28);
    liqGeo.translate(0, 0.046, 0);
    const liquidMesh = new THREE.Mesh(liqGeo, chaiMat);
    liquidMesh.position.y = 0.021;
    liquidMesh.scale.set(0.75, 0.08, 0.75);

    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xedd3ad,
      roughness: 0.35,
      metalness: 0.0,
    });
    const foamMesh = new THREE.Mesh(new THREE.CircleGeometry(0.038, 24), foamMat);
    foamMesh.rotation.x = -Math.PI / 2;
    foamMesh.position.y = 0.03;

    // Parabolic pouring tea stream from kettle spout above-left into center of glass
    const pourCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, 0.255, 0.004),
      new THREE.Vector3(-0.042, 0.228, 0.002),
      new THREE.Vector3(-0.015, 0.172, 0.0),
      new THREE.Vector3(-0.003, 0.105, 0.0),
      new THREE.Vector3(0.0, 0.045, 0.0),
    ]);
    const pourStreamMat = new THREE.MeshPhysicalMaterial({
      color: 0xc97b3a,
      emissive: 0x451d06,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.94,
    });
    const pourStreamMesh = new THREE.Mesh(new THREE.TubeGeometry(pourCurve, 28, 0.0058, 12, false), pourStreamMat);
    pourStreamMesh.visible = false;

    const splashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.008, 0.018, 20),
      new THREE.MeshBasicMaterial({
        color: 0xf4dec0,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    splashRing.rotation.x = -Math.PI / 2;
    splashRing.position.y = 0.032;
    splashRing.visible = false;

    const splashDrops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0028, 6, 6),
      new THREE.MeshPhysicalMaterial({ color: 0xd68b47, roughness: 0.12, clearcoat: 1.0 }),
      14,
    );
    splashDrops.visible = false;

    // Brass saucer / cutting-chai tray accent resting beside the glass on marble counter
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.056, 0.012, 24),
      new THREE.MeshPhysicalMaterial({ color: 0xd9a13b, metalness: 0.88, roughness: 0.22 }),
    );
    saucer.position.set(0, -0.002, 0);
    saucer.receiveShadow = true;

    g.add(outerGlass, thickBase, rim, liquidMesh, foamMesh, pourStreamMesh, splashRing, splashDrops, saucer);
    return {
      group: g,
      liquidMesh,
      foamMesh,
      foamMat,
      pourStreamMesh,
      pourStreamMat,
      splashRing,
      splashDrops,
    };
  }

  private initAsyncAssets(): void {
    const required: ModelKey[] = [
      'city_map',
      'stone_atelier',
      'autorikshaw',
      'scooter_vespa',
      'man_kurta',
      'man_kurta_2',
      'man_dhoti',
      'man_casual',
      'woman_saree',
      'tea_boiler',
      'lpg_cylinder',
      'sugar_bowl',
      'fridge',
      'pluta_table',
      'wafers',
      'rupees',
    ];
    for (const k of required) {
      this.assets.loadModel(k);
    }

    const checkInterval = window.setInterval(() => {
      if (this.disposed) {
        window.clearInterval(checkInterval);
        return;
      }
      const allLoaded = required.every((k) => this.assets.isLoaded(k));
      if (!allLoaded) return;

      window.clearInterval(checkInterval);
      this.spawnActorsAndTraffic();
      this.hideTextSignage();
      this.ready = true;
      this.setTime(this.currentTime);
    }, 80);
  }

  private spawnActorsAndTraffic(): void {
    // 1. Shopkeeper in traditional kurta behind the marble counter at the gas stove
    this.shopkeeper = this.assets.instantiateCharacter('man_kurta', 1.72, true);
    if (this.shopkeeper) {
      this.shopkeeper.root.position.set(0.32, 0, -2.52);
      this.shopkeeper.root.rotation.y = 0.24; // Facing slightly toward stove & open shop front
      this.world.root.add(this.shopkeeper.root);
    }

    // 2. Moving Auto-Rickshaw + 2 Scooters cruising through Kovai Nagar morning street
    const vehicleSpecs: {
      kind: 'auto' | 'scooter';
      driverKey: CharacterModelKey;
      startX: number;
      endX: number;
      z: number;
      y: number;
      yaw: number;
    }[] = [
      {
        kind: 'auto',
        driverKey: 'man_dhoti',
        startX: -19.5,
        endX: 11.5,
        z: 10.9,
        y: -0.02,
        yaw: Math.PI / 2,
      },
      {
        kind: 'scooter',
        driverKey: 'man_casual',
        startX: 14.0,
        endX: -18.0,
        z: 8.55,
        y: -0.02,
        yaw: -Math.PI / 2,
      },
      {
        kind: 'scooter',
        driverKey: 'man_kurta_2',
        startX: -28.0,
        endX: 2.0,
        z: 11.4,
        y: -0.02,
        yaw: Math.PI / 2,
      },
    ];

    for (const vs of vehicleSpecs) {
      const root = new THREE.Group();
      root.position.set(vs.startX, vs.y, vs.z);
      root.rotation.y = vs.yaw;

      const modelKey: ModelKey = vs.kind === 'auto' ? 'autorikshaw' : 'scooter_vespa';
      const vModel = this.assets.instantiateStaticModel(modelKey, {
        targetHeight: vs.kind === 'auto' ? 1.76 : 1.1,
        rotationY: VEHICLE_MODEL_FORWARD_YAW[modelKey],
        castShadow: true,
        receiveShadow: true,
      });
      if (vModel) root.add(vModel);

      const seatSpec =
        vs.kind === 'auto'
          ? { height: 1.64, y: -0.27, z: 0.14 }
          : { height: 1.66, y: -0.07, z: -0.26 };
      const driver = this.assets.instantiateCharacter(vs.driverKey, seatSpec.height, true);
      if (driver) {
        driver.root.position.set(0, seatSpec.y, seatSpec.z);
        poseSeatedDriverCharacter(driver, vs.kind);
        root.add(driver.root);
      }

      const headlightMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c4,
        emissive: 0xffd275,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      const headlightGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), headlightMat);
      headlightGlow.position.set(0, vs.kind === 'auto' ? 0.72 : 0.88, vs.kind === 'auto' ? 1.28 : 0.72);
      root.add(headlightGlow);

      this.world.root.add(root);
      this.traffic.push({
        root,
        driver,
        kind: vs.kind,
        startX: vs.startX,
        endX: vs.endX,
        z: vs.z,
        y: vs.y,
        yaw: vs.yaw,
        headlightMat,
        headlightGlow,
      });
    }

    // 3. Morning pedestrians strolling past roadside shops
    const pedSpecs: { key: CharacterModelKey; startX: number; endX: number; z: number; yaw: number; phase: number }[] = [
      { key: 'woman_saree', startX: -12.5, endX: -6.2, z: 14.3, yaw: Math.PI / 2, phase: 0.4 },
      { key: 'man_dhoti', startX: 11.2, endX: 4.8, z: 5.5, yaw: -Math.PI / 2, phase: 1.9 },
    ];
    for (const ps of pedSpecs) {
      const inst = this.assets.instantiateCharacter(ps.key, 1.66, true);
      if (inst) {
        inst.root.position.set(ps.startX, -0.02, ps.z);
        inst.root.rotation.y = ps.yaw;
        this.world.root.add(inst.root);
        this.pedestrians.push({
          inst,
          startX: ps.startX,
          endX: ps.endX,
          z: ps.z,
          yaw: ps.yaw,
          phaseOffset: ps.phase,
        });
      }
    }
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getDuration(): number {
    return INTRO_PART1_DURATION;
  }

  public setTime(tSec: number): void {
    const t = Math.max(0, Math.min(INTRO_PART1_DURATION, tSec));
    this.currentTime = t;

    this.updateAtmosphereAndLights(t);
    this.updateTrafficAndPedestrians(t);
    this.updateShopkeeperAndKettle(t);
    this.updateSteamParticles(t);
    this.updateCamera(t);

    // Subtle fan & palm sway for living morning breeze
    this.world.ceilingFanPivot.rotation.y = t * 1.4;
    for (let i = 0; i < this.world.palmCrowns.length; i++) {
      this.world.palmCrowns[i].rotation.z = Math.sin(t * 1.1 + i * 0.9) * 0.035;
    }

    // Smooth golden sunrise bloom handoff in final 0.7s (allows Part 2 to continue seamlessly from chai glass)
    const handoff = smootherstep(9.25, 10.0, t);
    this.goldenTransitionOverlay.visible = handoff > 0.005;
    this.goldenTransitionMat.opacity = handoff * 0.24;
    this.renderer.toneMappingExposure = 0.84 + handoff * 0.18;

    this.renderer.render(this.scene, this.camera);
  }

  private updateAtmosphereAndLights(t: number): void {
    // Sun rises gently from 4.5 deg to 9.5 deg over 10s, casting long golden shadows into Kovai Nagar
    const sunElevDeg = lerp(4.5, 9.5, t / INTRO_PART1_DURATION);
    const phi = THREE.MathUtils.degToRad(90 - sunElevDeg);
    const theta = THREE.MathUtils.degToRad(142);
    this._sunDir.setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms.sunPosition.value.copy(this._sunDir);

    this.sunLight.position.copy(this._sunDir).multiplyScalar(42);
    this.sunLight.target.position.set(0.5, 1.0, 1.5);
    this.sunLight.intensity = lerp(1.05, 1.38, smoothstep(0.0, 4.0, t));
    // Lower pendant light intensity so indoor close-ups stay rich and well-exposed
    for (const pl of this.world.pendantLights) {
      pl.intensity = 0.48;
    }

    // Streetlights switch off one-by-one as dawn breaks (0.7s -> 2.1s)
    for (let i = 0; i < this.streetLampHalos.length; i++) {
      const h = this.streetLampHalos[i];
      const offT = h.turnOffAt;
      const onMix = 1.0 - smoothstep(offT - 0.12, offT + 0.18, t);
      h.mat.opacity = 0.72 * onMix;
      h.mesh.visible = onMix > 0.02;
    }
    const clearWeather: WeatherState = {
      condition: 'clear_sun',
      label: 'Golden Sunrise',
      rainIntensity: 0,
      fogDensityBonus: 0,
      hotChaiDemandMultiplier: 1.0,
      temperatureC: 24,
      forecastNote: 'Early morning sun',
    };
    this.expansionVisuals.updateAmbient(0.016, t < 1.35 ? 0.2 : 0.45, clearWeather);
    for (const bulb of this.world.pendantBulbs) {
      // Keep indoor shop pendant lamps warm, turn off outdoor street lamp (last entry) at 1.65s
      if (bulb === this.world.pendantBulbs[this.world.pendantBulbs.length - 1]) {
        bulb.emissiveIntensity = t < 1.65 ? 1.6 : 0.05;
      }
    }

    // Subtle stove flame flicker
    const flicker = 1 + Math.sin(t * 28.0) * 0.06 + Math.cos(t * 43.0) * 0.04;
    this.world.stoveFlameGroup.scale.set(1, flicker, 1);
    this.world.stoveFlameLight.intensity = 1.15 * flicker;
  }

  private updateTrafficAndPedestrians(t: number): void {
    const p = clamp01(t / 4.2);
    for (const unit of this.traffic) {
      unit.root.position.x = lerp(unit.startX, unit.endX, p);
      // Slight gentle suspension bounce on asphalt
      unit.root.position.y = unit.y + Math.sin(t * 14.0 + unit.z) * 0.006;
      const headDim = 1.0 - smoothstep(1.2, 2.6, t) * 0.85;
      unit.headlightMat.emissiveIntensity = 1.8 * headDim;
      unit.headlightGlow.scale.setScalar(0.6 + 0.4 * headDim);
    }

    for (const ped of this.pedestrians) {
      const walkP = clamp01(t / 4.5);
      ped.inst.root.position.x = lerp(ped.startX, ped.endX, walkP);
      animateRealCharacter(ped.inst, {
        isMoving: true,
        walkCycle: t * 4.4 + ped.phaseOffset,
        tSec: t,
        holdingCup: false,
        sipping: false,
      });
    }
  }

  private updateShopkeeperAndKettle(t: number): void {
    // Shot 2 (3-6s): Shopkeeper tends tea on gas stove; Shot 3 (6-10s): pours hot chai into cutting chai glass
    if (this.shopkeeper) {
      if (t < 6.0) {
        this.shopkeeper.root.position.set(0.32, 0, -2.52);
        this.shopkeeper.root.rotation.y = lerp(0.18, 0.34, smoothstep(3.0, 5.8, t));
        animateRealCharacter(this.shopkeeper, {
          isMoving: false,
          walkCycle: 0,
          tSec: t,
          holdingCup: false,
          sipping: false,
          workingAction: 'brew',
          seed: 1.2,
        });
      } else {
        // Positioned subtly behind/beside counter pouring in slow motion
        this.shopkeeper.root.position.set(1.06, 0, -2.18);
        this.shopkeeper.root.rotation.y = 0.42;
        animateRealCharacter(this.shopkeeper, {
          isMoving: false,
          walkCycle: 0,
          tSec: t * 0.45,
          holdingCup: true,
          sipping: false,
          workingAction: 'serve',
          seed: 1.2,
        });
      }
    }

    if (t < 6.0) {
      // Hero kettle sitting on the gas stove burner (0.55, 1.08, -1.78) with subtle simmering vibration
      const simmerJitter = t >= 2.8 ? Math.sin(t * 34.0) * 0.0012 : 0;
      this.heroKettle.group.position.set(0.55, 1.095 + simmerJitter, -1.78);
      this.heroKettle.group.rotation.set(0, -0.45, 0);
      this.heroGlass.pourStreamMesh.visible = false;
      this.heroGlass.splashRing.visible = false;
      this.heroGlass.splashDrops.visible = false;
      this.heroGlass.liquidMesh.scale.set(0.75, 0.06, 0.75);
      this.heroGlass.foamMesh.position.y = 0.028;
      this.heroGlass.foamMat.opacity = 0.2;
    } else {
      // Shot 3 (6.0s -> 10.0s): Slow-motion dramatic tilt & pour above the cutting chai glass at (1.44, 0.97, -1.35)
      const tiltEase = smootherstep(6.0, 6.7, t) * (1.0 - smootherstep(9.15, 9.75, t) * 0.45);
      const pourActive = t >= 6.18 && t <= 9.55;
      const fillProgress = smootherstep(6.2, 9.4, t);

      // Kettle hovers tilted smoothly to the left of the glass so its spout aligns above the cup
      this.heroKettle.group.position.set(
        lerp(1.16, 1.15, fillProgress),
        lerp(1.31, 1.285, tiltEase),
        -1.35,
      );
      this.heroKettle.group.rotation.set(0, 0.04, -0.62 * tiltEase);

      // Animate flowing chai stream
      this.heroGlass.pourStreamMesh.visible = pourActive;
      if (pourActive) {
        const pulse = 1.0 + Math.sin(t * 18.0) * 0.08;
        this.heroGlass.pourStreamMesh.scale.set(pulse, 1.0, pulse);

        const liquidTopY = 0.022 + 0.092 * lerp(0.12, 0.86, fillProgress);
        this.heroGlass.splashRing.visible = true;
        this.heroGlass.splashRing.position.y = liquidTopY + 0.003;
        const ringPulse = 0.6 + ((t * 2.2) % 1.0) * 0.9;
        this.heroGlass.splashRing.scale.setScalar(ringPulse);

        // Slow-motion micro-splash droplets arcing off the rising tea surface
        this.heroGlass.splashDrops.visible = true;
        for (let i = 0; i < 14; i++) {
          const cycle = ((t * 1.45 + i * 0.13) % 1.0);
          const ang = i * 2.39996;
          const r = 0.006 + cycle * 0.024;
          const arcY = liquidTopY + Math.sin(cycle * Math.PI) * 0.028;
          this._tmpPos.set(Math.cos(ang) * r, arcY, Math.sin(ang) * r);
          const sc = Math.sin(cycle * Math.PI) * 1.1;
          this._tmpScale.setScalar(Math.max(0.01, sc));
          this._tmpQuat.identity();
          this._tmpMat4.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
          this.heroGlass.splashDrops.setMatrixAt(i, this._tmpMat4);
        }
        this.heroGlass.splashDrops.instanceMatrix.needsUpdate = true;
      } else {
        this.heroGlass.splashRing.visible = false;
        this.heroGlass.splashDrops.visible = false;
      }

      // Liquid rises smoothly inside the flared cutting chai glass
      const hScale = lerp(0.12, 0.86, fillProgress);
      const rScale = lerp(0.76, 0.99, fillProgress);
      this.heroGlass.liquidMesh.scale.set(rScale, hScale, rScale);
      const topY = 0.022 + 0.092 * hScale;
      this.heroGlass.foamMesh.position.y = topY + 0.001;
      this.heroGlass.foamMesh.scale.setScalar(lerp(0.72, 1.02, fillProgress));
    }
  }

  private updateSteamParticles(t: number): void {
    // 1. Kettle boiling steam on the gas stove (dominant 2.5s -> 6.0s)
    const kettleSteamVis = t < 6.1 ? 1.0 : 0.0;
    for (let i = 0; i < 32; i++) {
      if (kettleSteamVis <= 0) {
        this._tmpScale.setScalar(0);
        this._tmpMat4.compose(this._tmpPos.set(0, -10, 0), this._tmpQuat.identity(), this._tmpScale);
        this.kettleSteam.setMatrixAt(i, this._tmpMat4);
        continue;
      }
      const p = (t * 0.52 + i / 32) % 1.0;
      const fromSpout = i % 2 === 0;
      const ox = fromSpout ? 0.72 : 0.55;
      const oy = fromSpout ? 1.29 : 1.31;
      const oz = -1.78;
      this._tmpPos.set(
        ox + Math.sin(p * 4.5 + i) * (0.04 + p * 0.09),
        oy + p * 0.72,
        oz + Math.cos(p * 3.8 + i) * (0.04 + p * 0.08),
      );
      this._tmpQuat.copy(this.camera.quaternion);
      this._tmpSpin.setFromAxisAngle(this._zAxis, t * 0.6 + i);
      this._tmpQuat.multiply(this._tmpSpin);
      const size = (0.35 + p * 1.15) * Math.sin(p * Math.PI);
      this._tmpScale.setScalar(Math.max(0.001, size));
      this._tmpMat4.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.kettleSteam.setMatrixAt(i, this._tmpMat4);
    }
    this.kettleSteam.instanceMatrix.needsUpdate = true;

    // 2. Dramatic slow-motion warm sunlit steam rising from the cutting chai glass (6.0s -> 10.0s)
    const glassSteamVis = smoothstep(5.9, 6.4, t);
    this.glassSteamMat.opacity = 0.46 * glassSteamVis;
    for (let i = 0; i < 36; i++) {
      if (glassSteamVis <= 0.01) {
        this._tmpScale.setScalar(0);
        this._tmpMat4.compose(this._tmpPos.set(0, -10, 0), this._tmpQuat.identity(), this._tmpScale);
        this.glassSteam.setMatrixAt(i, this._tmpMat4);
        continue;
      }
      // Slow-motion upward drift
      const p = (t * 0.24 + i / 36) % 1.0;
      this._tmpPos.set(
        1.44 + Math.sin(p * 4.0 + i * 1.3) * (0.012 + p * 0.045),
        1.08 + p * 0.34,
        -1.35 + Math.cos(p * 3.4 + i * 0.9) * (0.012 + p * 0.042),
      );
      this._tmpQuat.copy(this.camera.quaternion);
      this._tmpSpin.setFromAxisAngle(this._zAxis, t * 0.25 + i);
      this._tmpQuat.multiply(this._tmpSpin);
      const size = (0.14 + p * 0.44) * Math.sin(p * Math.PI);
      this._tmpScale.setScalar(Math.max(0.001, size));
      this._tmpMat4.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.glassSteam.setMatrixAt(i, this._tmpMat4);
    }
    this.glassSteam.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(t: number): void {
    if (t < 3.0) {
      const u = smootherstep(0.0, 3.0, t);
      this.shot1PosCurve.getPoint(u, this._camPos);
      this.shot1LookCurve.getPoint(u, this._camLook);
      this.camera.fov = lerp(48, 44, u);
    } else if (t < 6.0) {
      const u = smootherstep(3.0, 6.0, t);
      this.shot2PosCurve.getPoint(u, this._camPos);
      this.shot2LookCurve.getPoint(u, this._camLook);
      this.camera.fov = lerp(42, 38, u);
    } else {
      const u = smootherstep(6.0, 10.0, t);
      this.shot3PosCurve.getPoint(u, this._camPos);
      this.shot3LookCurve.getPoint(u, this._camLook);
      this.camera.fov = lerp(38, 30, u);
    }

    // Subtle organic handheld cinematic micro-float (smooth & never jittery)
    const floatAmp = t >= 6.0 ? 0.0018 : 0.008;
    this._camPos.x += Math.sin(t * 0.85) * floatAmp;
    this._camPos.y += Math.cos(t * 1.15) * floatAmp * 0.7;

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camLook);
    this.camera.updateProjectionMatrix();
  }

  public startLivePlayback(): void {
    const startMs = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      const elapsed = ((now - startMs) / 1000) % INTRO_PART1_DURATION;
      if (this.ready) {
        this.setTime(elapsed);
      }
      this.animFrameId = window.requestAnimationFrame(tick);
    };
    this.animFrameId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.animFrameId);
    this.cityMapLayer.dispose();
    this.otherShopsVisuals.dispose();
    this.expansionVisuals.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.assets.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
