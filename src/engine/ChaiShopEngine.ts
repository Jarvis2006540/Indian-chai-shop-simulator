import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import type { CustomerOrderTicket, VesselCookingSnapshot } from '../core/cooking';
import type { CustomerOrderState } from '../core/customers';
import {
  PhysicalInteractionSystem,
  type HoldableItemState,
  type InteractionActionType,
  type InteractionPromptView,
} from '../core/interaction';
import type { CityWorldSystem, WeatherState } from '../core/cityWorld';
import type { ConstructionSystem } from '../core/construction';
import type { EmployeeAISystem } from '../core/employees';
import type { OnlineDeliverySystem } from '../core/onlineDelivery';
import type { ReputationSystem } from '../core/reputation';
import type { GameManager } from '../core/Services';
import type { SupplyChainSystem } from '../core/supplyChain';
import type { StationId } from '../core/types';
import {
  clampMouseLookDelta,
  expDamp,
  getOpenWorldElevationAt,
  OPEN_WORLD_BOUNDS,
  PLAYER_COLLISION_RADIUS,
  resolveCircleVsAabb,
  stepFirstPersonMovement,
  type AabbCollider,
} from '../core/playerController';
import { OtherShopsSystem, type OtherShopId } from '../core/otherShops';
import {
  DrivableVehicleSystem,
  resolveCircleVsVehicleObb,
  VEHICLE_SPECS,
} from '../core/vehicles';
import {
  CAMPUS_AND_OFFICE_LANDMARKS,
  DISTRICT_BUS_STOPS,
  DISTRICT_KIOSK_SPOTS,
} from '../core/cityMapLayout';
import { getCampusFloorY, getLandmarkLiftPos } from '../core/campusInteriorsSpec';
import type { DistrictId } from '../core/cityWorld';
import {
  EmergencyMissionSystem,
  type EmergencyMissionHudState,
} from '../core/emergencyMissions';
import {
  computeAtmosphericSkyParams,
  computeBoilingAudioParams,
  computeFirstPersonFeel,
  getSurfaceMaterialAt,
} from '../core/realismSim';
import { applyMouseLookDelta } from '../core/viewportOrientation';
import { SoundEngine } from './audio';
import { RealAssetLibrary } from './assetLoader';
import { CityMapLayer } from './cityMapBuilder';
import { CoimbatoreCitizenCrowd } from './coimbatoreCharacterScripts';
import { preloadCoimbatoreHumans } from './coimbatoreHumanRig';
import { CoimbatoreWorldLayer } from './coimbatoreWorldBuilder';
import { CustomerVisualPool } from './customerBuilder';
import { EmployeeVisualPool } from './employeeBuilder';
import { FirstPersonRig } from './firstPersonRig';
import { LivingHousesVisuals } from './livingHousesBuilder';
import { OtherShopsVisuals } from './otherShopsBuilder';
import { getPlayerHomeSpec } from '../core/livingHouses';
import {
  buildChaiShopWorld,
  type BuiltShopScene,
  type SceneInteractableHandle,
} from './shopBuilder';
import { notifyHeroAssetsReady } from './shopInteriorPropsBuilder';
import { createShopTextures, type ProceduralTextureSet } from './textures';
import { DrivableVehicleVisuals } from './vehicleBuilder';
import { WorldExpansionVisuals } from './worldExpansionBuilder';
import { AmbientPedestrianSystem, type TrafficVehicleObstacle } from '../core/ambientPedestrians';
import {
  loadSavedQualityPreset,
  resolveQualityProfile,
  saveQualityPreset,
  type GraphicsQualityPreset,
  type QualityHardwareHint,
  type QualityProfile,
} from '../core/qualitySettings';
import { AmbientPedestrianVisuals } from './ambientPedestrianBuilder';
import { applyShadowCasterBudget } from './meshBatcher';
import { CivicFacilitiesVisuals } from './civicFacilitiesBuilder';
import { PoliceAndHospitalVisuals } from './policeAndHospitalVisuals';
import { KaveriTheatreVisuals } from './theatreBuilder';
import type { BannerSummary } from './theatreBannerRenderer';
import { RtoLicensingSystem, type RtoSnapshot } from '../core/rtoLicensing';
import {
  getEligibleTradeInVehicles,
  purchaseShowroomCar,
  type ShowroomCarKind,
} from '../core/showroomSystem';
import type { DrivableVehicleState } from '../core/vehicles';
import {
  getSeatWatchView,
  TheatreBookingSystem,
  type CinemaLightZones,
  type CinemaPlaybackState,
  type SeatTierId,
  type TheatreSnapshot,
} from '../core/theatreSystem';
import {
  PoliceAndMedicalSystem,
  type JailStatusSnapshot,
  type PoliceEncounterSnapshot,
  type RadarBlipSnapshot,
} from '../core/policeAndMedical';
import {
  resolveGlobalNpcSeparation,
  resolvePlayerVsNpcs,
  type SeparableNpcBody,
} from '../core/npcSeparation';
import {
  ATM_KIOSKS,
  INDIAN_HOSPITALS,
  INDIAN_PETROL_BUNK,
  INDIAN_POLICE_STATION,
  POLICE_STATION_FLOOR_Y,
} from '../core/civicFacilities';

export interface Win10PcLaunchInfo {
  pcId: string;
  buildingName: string;
  labTitle: string;
  kind: 'college' | 'it_office' | 'bank' | 'showroom' | 'police' | 'theatre' | 'rto';
}

export interface DrivingHudState {
  active: boolean;
  vehicleLabel: string;
  vehicleKind?: import('../core/vehicles').VehicleKind;
  plateNumber?: string;
  speedKmh: number;
  firstPersonCamera: boolean;
  doorsOpen: boolean;
  fuelPct?: number;
  conditionPct?: number;
  canToggleDuty?: boolean;
  dutyActive?: boolean;
}

export interface BuildPreviewHudState {
  active: boolean;
  blueprintName: string;
  cost: number;
  rotationDeg: number;
  valid: boolean;
  reason: string;
  snappedX: number;
  snappedZ: number;
  floorY?: number;
}

export interface EngineCallbacks {
  onPromptChange: (prompt: InteractionPromptView | null) => void;
  onHeldItemChange: (item: HoldableItemState | null) => void;
  onCookingChange: (vessel: VesselCookingSnapshot, order: CustomerOrderTicket) => void;
  onOrdersChange: (orders: CustomerOrderState[], servedToday: number) => void;
  onSupplyChange?: (shortageCount: number, activeDeliveries: number) => void;
  onStaffChange?: (activeStaff: number, cleanliness: number) => void;
  onExpansionTick?: (onlineActiveCount: number, weatherLabel: string, districtName: string) => void;
  onBuildPreviewChange?: (preview: BuildPreviewHudState | null) => void;
  onDrivingChange?: (driving: DrivingHudState | null) => void;
  onOpenOtherShop?: (shopId: OtherShopId) => void;
  onShopShutterChange?: (isOpen: boolean) => void;
  onShopNightStatusChange?: (status: { closedForNight: boolean; homeDistanceM: number }) => void;
  onOpenStaffForDistrict?: (districtId: DistrictId) => void;
  onPlayerNavChange?: (nav: { x: number; z: number; yaw: number }) => void;
  onPoliceEncounter?: (encounter: PoliceEncounterSnapshot | null) => void;
  onJailStatusChange?: (jail: JailStatusSnapshot) => void;
  onPlayerHealthChange?: (hp: number, damaged?: boolean) => void;
  onOpenHospitalModal?: (hospitalId: string) => void;
  onOpenAtmModal?: (atmId: string) => void;
  onOpenBusModal?: (stopId: string) => void;
  onOpenLiftModal?: (info: { landmarkId: string; floor: number }) => void;
  onRadarUpdate?: (blips: RadarBlipSnapshot[]) => void;
  onEmergencyDutyChange?: (hud: EmergencyMissionHudState | null) => void;
  onFestivalChange?: (fest: { isFestival: boolean; name: string }) => void;
  onOpenRtoModal?: (snap: RtoSnapshot) => void;
  onRtoStateChange?: (snap: RtoSnapshot) => void;
  onOpenTheatreModal?: (snap: TheatreSnapshot) => void;
  onTheatreStateChange?: (snap: TheatreSnapshot) => void;
  onTheatreSeatedChange?: (seatedTier: SeatTierId | null) => void;
  onOpenShowroomModal?: () => void;
  onOpenWin10PcModal?: (pc: Win10PcLaunchInfo) => void;
  onInteractStation: (stationId: StationId) => void;
  onTogglePause: () => void;
  onToggleRecipeBook: () => void;
  onToggleSupplyStore?: () => void;
  onToggleFinanceDashboard?: () => void;
  onToggleStaffModal?: () => void;
  onToggleBuildModal?: () => void;
  onToggleReviewsModal?: () => void;
  onToggleDeliveryModal?: () => void;
  onToggleCityModal?: () => void;
  onToggleTutorial?: () => void;
  onStartFromTitle: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onLoadingProgress?: (progress: { percent: number; label: string; ready: boolean }) => void;
}

const EYE_HEIGHT = 1.62;
const TURN_KEY_SPEED = 1.95;

// Module-scoped scratch objects for zero-GC render loop
const _rayCenter = new THREE.Vector2(0, 0);
const _skySunVec = new THREE.Vector3();
const _highlightOk = new THREE.Color(0x5c3e12);
const _highlightBlocked = new THREE.Color(0x5a1d12);
const _highlightOff = new THREE.Color(0x000000);
const _steamMatrix = new THREE.Matrix4();
const _steamPos = new THREE.Vector3();
const _steamQuat = new THREE.Quaternion();
const _steamSpinQuat = new THREE.Quaternion();
const _steamZAxis = new THREE.Vector3(0, 0, 1);
const _steamScale = new THREE.Vector3();
const _handTargetWorld = new THREE.Vector3();
const _handTargetQuat = new THREE.Quaternion();
const _localQuat = new THREE.Quaternion();
const _propActionEuler = new THREE.Euler();
const _propActionQuat = new THREE.Quaternion();

function getWebGLHardwareHint(): QualityHardwareHint {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      return { isSoftwareGl: true, hardwareConcurrency: cores, devicePixelRatio: dpr };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return {
      isSoftwareGl,
      rendererName: gpu,
      hardwareConcurrency: cores,
      devicePixelRatio: dpr,
    };
  } catch {
    return { isSoftwareGl: true, hardwareConcurrency: cores, devicePixelRatio: dpr };
  }
}

const _lightVec = new THREE.Vector3();

export class ChaiShopEngine {
  private readonly container: HTMLElement;
  private readonly gameManager: GameManager;
  private readonly interaction: PhysicalInteractionSystem;
  private readonly supplyChain: SupplyChainSystem | null;
  private readonly employees: EmployeeAISystem | null;
  private readonly construction: ConstructionSystem | null;
  private readonly reputation: ReputationSystem | null;
  private readonly onlineDelivery: OnlineDeliverySystem | null;
  private readonly cityWorld: CityWorldSystem | null;
  private readonly sound: SoundEngine;
  private readonly callbacks: EngineCallbacks;
  private readonly hardwareHint: QualityHardwareHint;
  private qualityProfile: QualityProfile;
  private readonly isSoftwareGl: boolean;
  private unsubInventoryVisuals: (() => void) | null = null;
  private unsubAssetSync: (() => void) | null = null;
  private unsubPreloadProgress: (() => void) | null = null;
  private loadingFallbackTimer = 0;
  private supplyUiCooldown = 0;
  private staffUiCooldown = 0;
  private expansionUiCooldown = 0;
  private lastBuildPreviewSig = '';
  private buildCursorX = -2.0;
  private buildCursorZ = 2.0;
  private buildCursorFloorY = 0;
  private buildCursorValid = false;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envTexture: THREE.Texture | null = null;
  private readonly textures: ProceduralTextureSet;
  private readonly world: BuiltShopScene;
  private readonly sky: Sky;
  private readonly starDome: THREE.Points;
  private readonly starDomeMat: THREE.PointsMaterial;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly pooledNightLights: THREE.PointLight[] = [];
  private readonly fog: THREE.FogExp2;
  private readonly raycaster = new THREE.Raycaster();
  private readonly proxyMeshes: THREE.Mesh[];
  private readonly raycastPool: THREE.Mesh[] = [];
  private activeCustomerProxies: THREE.Mesh[] = [];
  private readonly interactableByKey = new Map<string, SceneInteractableHandle>();
  private readonly baseColliders: AabbCollider[] = [];
  private readonly staticColliders: AabbCollider[] = [];
  private readonly frameColliders: AabbCollider[] = [];
  private readonly trafficObstacleScratch: TrafficVehicleObstacle[] = [];
  private readonly pedObstacleScratch: { id?: string; x: number; z: number }[] = [];
  private readonly separationBodiesScratch: SeparableNpcBody[] = [];
  private readonly nearestLampIndicesScratch: number[] = [];
  private readonly nearestLampDistScratch: number[] = [];
  private lastLampSortX = Number.NaN;
  private lastLampSortZ = Number.NaN;
  private lastLampSortBudget = -1;
  private lastShadowPlayerX = Number.NaN;
  private lastShadowPlayerZ = Number.NaN;
  private readonly customerVisuals: CustomerVisualPool;
  private readonly employeeVisuals: EmployeeVisualPool;
  private readonly expansionVisuals: WorldExpansionVisuals;
  private readonly cityMapLayer: CityMapLayer;
  private readonly otherShopsSystem: OtherShopsSystem;
  private readonly otherShopsVisuals: OtherShopsVisuals;
  private readonly livingHouses: LivingHousesVisuals;
  private readonly vehicleSystem: DrivableVehicleSystem;
  private readonly vehicleVisuals: DrivableVehicleVisuals;
  private readonly firstPersonRig: FirstPersonRig;
  private readonly assetLibrary: RealAssetLibrary;
  private readonly ambientPedestrianSystem: AmbientPedestrianSystem;
  private readonly ambientPedestrianVisuals: AmbientPedestrianVisuals;
  private readonly coimbatoreWorldLayer: CoimbatoreWorldLayer;
  private readonly coimbatoreCitizenCrowd: CoimbatoreCitizenCrowd;
  private readonly policeAndMedical: PoliceAndMedicalSystem;
  private readonly emergencyMissions: EmergencyMissionSystem;
  private readonly civicFacilities: CivicFacilitiesVisuals;
  private readonly policeHospitalVisuals: PoliceAndHospitalVisuals;
  private readonly rtoSystem: RtoLicensingSystem;
  private readonly theatreSystem: TheatreBookingSystem;
  private readonly theatreVisuals: KaveriTheatreVisuals;

  // Driving camera & focus tracking
  private focusedVehicleId: string | null = null;
  private focusedOtherShopId: OtherShopId | null = null;
  private focusedHouseDoorKey: string | null = null;
  private focusedHouseBedKey: string | null = null;
  private focusedLandmarkDoorKey: string | null = null;
  private focusedBranchActionKey: string | null = null;
  private focusedPlacedEqId: string | null = null;
  private focusedCivicDoorKey: string | null = null;
  private focusedHospitalReceptionId: string | null = null;
  private focusedHospitalBedId: string | null = null;
  private focusedPoliceDesk = false;
  private focusedPetrolPump = false;
  private focusedAtmId: string | null = null;
  private focusedBusStopId: string | null = null;
  private focusedLiftInfo: { landmarkId: string; floor: number } | null = null;
  private focusedRtoCounter = false;
  private focusedTheatreDoor = false;
  private focusedTheatreTicket = false;
  private focusedTheatreSeatTier: SeatTierId | null = null;
  private focusedShowroomCounter = false;
  private focusedWin10Pc: Win10PcLaunchInfo | null = null;
  private seatedInTheatreTier: SeatTierId | null = null;
  private focusedFightTarget: {
    id: string;
    name: string;
    source: 'ambient' | 'citizen';
    x: number;
    z: number;
    shirtColor?: number;
    skinTone?: number;
    seed?: number;
  } | null = null;
  private playerJumpOffsetY = 0;
  private playerVelY = 0;
  private playerIsGrounded = true;
  private punchCooldown = 0;
  private lastHealthReported = 100;
  private lastJailSig = '';
  private sirenAudioCooldown = 0;
  private frameCounter = 0;
  private avgFrameMs = 16.7;
  private lowFpsDurationSec = 0;
  private highFpsDurationSec = 0;
  private fpsScaleLevel: 0 | 1 | 2 = 0;
  private radarUiCooldown = 0;
  private lastFestivalSig = '';
  private lastDutySig = '';
  private lastRtoSig = '';
  private readonly dutyBeaconGroup = new THREE.Group();
  private dutyBeaconMat: THREE.MeshBasicMaterial | null = null;
  private readonly waypointBeaconGroup = new THREE.Group();
  private waypointBeaconRing: THREE.Mesh | null = null;
  private waypointBeaconMat: THREE.MeshBasicMaterial | null = null;
  private navUiCooldown = 0;
  private lastNavSig = '';
  private unsubShopNight?: () => void;
  private lastNightSig = '';
  private nightUiCooldown = 0;
  private drivingFirstPerson = false;
  private lastDrivingSig = '';
  private drivingUiCooldown = 0;
  private lastDriveVehicleYaw = 0;
  private lastEscortJeepYaw = 0;
  private lastDriveMouseLookMs = 0;

  // Preserved First-Person Player Rig (spawns outside facing full shopfront & closed shutter)
  private readonly playerPos = new THREE.Vector3(1.6, EYE_HEIGHT, 6.75);
  private playerGroundY = -0.015;
  private playerYaw = 0;
  private playerPitch = 0.05;
  private targetYaw = 0;
  private targetPitch = 0.05;
  private prevYaw = 0;
  private prevPitch = 0.05;
  private currentFov = 62;
  private currentRoll = 0;
  private handSwayX = 0;
  private handSwayY = 0;
  private cameraTrauma = 0;
  private walkDistance = 0;
  private lastStepIndex = 0;
  private titleTime = 0;
  private ambienceCooldown = 0;

  // Input Abstraction (PC 360-deg Mouse Look + Keyboard + Android Virtual Joystick/Touch Look)
  private readonly keysHeld = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private isDraggingLook = false;
  private dragButton = 0;
  private lockedOnPointerDown = false;
  private lockRequestedOnPointerDown = false;
  private pointerLockExitTime = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerTravelPx = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastHoverMouseX: number | null = null;
  private lastHoverMouseY: number | null = null;
  private hoverEdgeTurn = 0;
  private modalBlocking = false;
  // Cached canvas bounding box (updated ONLY on mount & ResizeObserver — zero reflows during mouse move!)
  private canvasRect = { left: 0, top: 0, width: 1, height: 1 };

  // Raycast focus, highlight & HUD state diffing (eliminates React re-render storms while looking around!)
  private focusedHandle: SceneInteractableHandle | null = null;
  private focusedCustomerId: string | null = null;
  private focusedCustomerAvailable = true;
  private focusedHasSecondary = false;
  private lastPromptSignature = '';
  private lastHighlightSignature = '';
  private lastCookingSig = '';
  private lastOrdersSig = '';
  private lastSupplySig = '';
  private lastStaffSig = '';
  private lastExpansionSig = '';
  private raycastCooldown = 0;
  private cookingUiCooldown = 0;
  private mortarCrushAnimTimer = 0;

  // Loop & lifecycle
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver;
  private readonly steamOffsets: Float32Array;
  private readonly patilaVaporOffsets: Float32Array;

  constructor(
    container: HTMLElement,
    gameManager: GameManager,
    interaction: PhysicalInteractionSystem,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
    supplyChain?: SupplyChainSystem,
    employees?: EmployeeAISystem,
    expansion?: {
      construction: ConstructionSystem;
      reputation: ReputationSystem;
      onlineDelivery: OnlineDeliverySystem;
      cityWorld: CityWorldSystem;
      otherShops?: OtherShopsSystem;
      vehicles?: DrivableVehicleSystem;
    },
  ) {
    this.container = container;
    this.gameManager = gameManager;
    this.interaction = interaction;
    this.supplyChain = supplyChain ?? null;
    this.employees = employees ?? null;
    this.construction = expansion?.construction ?? null;
    this.reputation = expansion?.reputation ?? null;
    this.onlineDelivery = expansion?.onlineDelivery ?? null;
    this.cityWorld = expansion?.cityWorld ?? null;
    this.otherShopsSystem = expansion?.otherShops ?? new OtherShopsSystem(gameManager);
    this.vehicleSystem = expansion?.vehicles ?? new DrivableVehicleSystem();
    this.sound = sound;
    this.callbacks = callbacks;
    this.hardwareHint = getWebGLHardwareHint();
    this.isSoftwareGl = Boolean(this.hardwareHint.isSoftwareGl);
    this.qualityProfile = resolveQualityProfile(loadSavedQualityPreset(), this.hardwareHint);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.qualityProfile.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.8;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio),
    );
    this.renderer.shadowMap.enabled = this.qualityProfile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8c3a5);
    this.fog = new THREE.FogExp2(0xd8c3a5, 0.0022 * this.qualityProfile.fogDensityScale);
    this.scene.fog = this.fog;

    // Physically-based Rayleigh/Mie Atmospheric Sky Dome & Night Starfield
    this.sky = new Sky();
    this.sky.scale.setScalar(1400);
    this.scene.add(this.sky);

    const starCount = 360;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = ((i * 73.137) % 100) / 100;
      const v = ((i * 41.913) % 100) / 100;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.12 + v * 0.88);
      const r = 340;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starDomeMat = new THREE.PointsMaterial({
      color: 0xeaf2ff,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starDome = new THREE.Points(starGeo, this.starDomeMat);
    this.starDome.frustumCulled = false;
    this.scene.add(this.starDome);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(
      62,
      width / height,
      0.18,
      Math.min(1200, Math.max(950, this.qualityProfile.viewDistance + 650)),
    );
    this.camera.rotation.order = 'YXZ';
    this.renderer.setSize(width, height, false);

    // Avoid RoomEnvironment studio light-box panels washing out indoor walls and tiles
    this.scene.environment = null;
    this.scene.environmentIntensity = 0;

    // Balanced global illumination: warm ambient fill + sky/ground hemisphere + single shadow-casting sun
    this.ambientLight = new THREE.AmbientLight(0xfff5e8, 0.68);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xf8f1e6, 0x8c735b, 0.85);
    this.scene.add(this.hemiLight);

    const shadowSpan = this.qualityProfile.shadowFrustumSpan;
    this.sunLight = new THREE.DirectionalLight(0xfff2de, 1.05);
    this.sunLight.position.set(18.0, 26.0, 18.0);
    this.sunLight.castShadow = this.qualityProfile.shadowsEnabled;
    this.sunLight.shadow.intensity = 0.8;
    this.sunLight.shadow.mapSize.set(
      this.qualityProfile.shadowMapSize,
      this.qualityProfile.shadowMapSize,
    );
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -shadowSpan;
    this.sunLight.shadow.camera.right = shadowSpan;
    this.sunLight.shadow.camera.top = shadowSpan;
    this.sunLight.shadow.camera.bottom = -shadowSpan;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    for (let i = 0; i < 4; i++) {
      const nl = new THREE.PointLight(0xffcf88, 0, 19, 1.6);
      nl.castShadow = false;
      this.scene.add(nl);
      this.pooledNightLights.push(nl);
    }

    // Build quality-aware GLB asset library, procedural textures, Chai Shop, Open-World City, Water & Traffic
    this.callbacks.onLoadingProgress?.({
      percent: 22,
      label: 'Building Kovai Nagar & shop geometry...',
      ready: false,
    });
    this.assetLibrary = new RealAssetLibrary();
    let loadingFinished = false;
    const finishLoading = () => {
      if (loadingFinished || this.disposed) return;
      loadingFinished = true;
      window.clearTimeout(this.loadingFallbackTimer);
      notifyHeroAssetsReady();
      // Defer background character GLB warmup until initial menu render settles cleanly
      window.setTimeout(() => {
        if (!this.disposed) preloadCoimbatoreHumans();
      }, 650);
      this.callbacks.onLoadingProgress?.({
        percent: 100,
        label: 'Opening Coimbatore City Chai shop...',
        ready: true,
      });
    };
    this.unsubPreloadProgress = this.assetLibrary.onPreloadProgress((loaded, total, done) => {
      if (loadingFinished) return;
      if (done) {
        finishLoading();
        return;
      }
      const ratio = total > 0 ? loaded / total : 0;
      const pct = Math.min(96, Math.round(40 + ratio * 56));
      this.callbacks.onLoadingProgress?.({
        percent: pct,
        label: `Loading Coimbatore City (${loaded}/${total})...`,
        ready: false,
      });
    });
    this.loadingFallbackTimer = window.setTimeout(finishLoading, 950);
    this.assetLibrary.preloadForQuality(this.qualityProfile.tier);
    this.textures = createShopTextures(this.renderer.capabilities.getMaxAnisotropy());
    const isLowPower = this.qualityProfile.tier === 'potato';
    this.world = buildChaiShopWorld(this.textures, isLowPower, this.assetLibrary);
    this.scene.add(this.world.root);
    const customersGroup = new THREE.Group();
    customersGroup.name = 'CustomersLayer';
    const employeesGroup = new THREE.Group();
    employeesGroup.name = 'EmployeesLayer';
    const pedestriansGroup = new THREE.Group();
    pedestriansGroup.name = 'AmbientPedestriansLayer';
    this.world.root.add(customersGroup, employeesGroup, pedestriansGroup);

    this.customerVisuals = new CustomerVisualPool(
      customersGroup,
      this.textures.contactShadowAlpha,
      this.assetLibrary,
    );
    this.employeeVisuals = new EmployeeVisualPool(
      employeesGroup,
      this.textures.contactShadowAlpha,
      this.assetLibrary,
    );
    this.expansionVisuals = new WorldExpansionVisuals(
      this.world.root,
      this.textures,
      this.assetLibrary,
      isLowPower,
    );
    this.cityMapLayer = new CityMapLayer(
      this.world.root,
      this.textures,
      this.assetLibrary,
      isLowPower,
      () => {
        this.rebuildStaticColliders();
        applyShadowCasterBudget(this.scene, this.qualityProfile.tier === 'potato');
        this.gameManager.events.publish('notification', {
          message: 'Kovai Nagar Open World City loaded — explore Grand Ave, Temple Plaza, Bakery & Canal Bridges!',
          tone: 'info',
        });
      },
    );
    this.coimbatoreWorldLayer = new CoimbatoreWorldLayer(
      this.world.root,
      isLowPower,
      () => {
        this.rebuildStaticColliders();
      },
    );
    this.coimbatoreCitizenCrowd = new CoimbatoreCitizenCrowd(
      this.world.root,
      this.textures.contactShadowAlpha,
      !isLowPower && this.qualityProfile.shadowsEnabled,
    );
    this.otherShopsVisuals = new OtherShopsVisuals(
      this.world.root,
      this.textures,
      this.assetLibrary,
      isLowPower,
    );
    this.livingHouses = new LivingHousesVisuals(this.world.root, this.textures, isLowPower);
    this.gameManager.enableSleepToCompleteDay(true);
    this.unsubShopNight = this.gameManager.events.subscribe('shopClosingForNight', ({ closedForNight }) => {
      if (closedForNight) {
        this.sound.playBrassBell();
      }
      const home = getPlayerHomeSpec();
      const homeDist = Math.round(Math.hypot(this.playerPos.x - home.x, this.playerPos.z - home.z));
      this.lastNightSig = `${closedForNight}|${homeDist}`;
      this.callbacks.onShopNightStatusChange?.({ closedForNight, homeDistanceM: homeDist });
    });
    this.vehicleVisuals = new DrivableVehicleVisuals(this.world.root, this.textures, this.assetLibrary);
    this.firstPersonRig = new FirstPersonRig(this.scene);

    // 3D Waypoint Sky-Beacon for Minimap navigation
    this.waypointBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xffb84d,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.52, 48, 12, 1, true),
      this.waypointBeaconMat,
    );
    beamMesh.position.y = 24;
    this.waypointBeaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.35, 24),
      this.waypointBeaconMat,
    );
    this.waypointBeaconRing.rotation.x = -Math.PI / 2;
    this.waypointBeaconRing.position.y = 0.14;
    this.waypointBeaconGroup.add(beamMesh, this.waypointBeaconRing);
    this.waypointBeaconGroup.visible = false;
    this.scene.add(this.waypointBeaconGroup);
    // Initialize city-wide intelligent ambient pedestrians with spatial obstacle & signal awareness
    this.ambientPedestrianSystem = new AmbientPedestrianSystem(this.gameManager);
    this.ambientPedestrianSystem.setSpatialIndex(this.cityMapLayer.spatialIndex);
    this.ambientPedestrianSystem.setMaxPedestrians(this.qualityProfile.maxPedestrians);
    this.ambientPedestrianSystem.initialize();
    this.ambientPedestrianVisuals = new AmbientPedestrianVisuals(
      pedestriansGroup,
      this.textures.contactShadowAlpha,
      this.assetLibrary,
    );
    this.policeAndMedical = new PoliceAndMedicalSystem(this.gameManager);
    this.policeAndMedical.setSpatialIndex(this.cityMapLayer.spatialIndex);
    this.emergencyMissions = new EmergencyMissionSystem(this.gameManager);
    {
      const dBeamMat = new THREE.MeshBasicMaterial({
        color: 0xff3b3b,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.dutyBeaconMat = dBeamMat;
      const dBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.35, 36, 14, 1, true), dBeamMat);
      dBeam.position.y = 18;
      this.dutyBeaconGroup.add(dBeam);
      this.dutyBeaconGroup.visible = false;
      this.scene.add(this.dutyBeaconGroup);
    }
    this.civicFacilities = new CivicFacilitiesVisuals(
      this.world.root,
      this.textures,
      this.assetLibrary,
      isLowPower,
    );
    this.rtoSystem = new RtoLicensingSystem(this.gameManager);
    this.theatreSystem = new TheatreBookingSystem(this.gameManager);
    this.theatreVisuals = new KaveriTheatreVisuals(this.world.root, this.assetLibrary, isLowPower);
    this.policeHospitalVisuals = new PoliceAndHospitalVisuals(
      this.world.root,
      this.textures.contactShadowAlpha,
    );
    if (this.construction) {
      this.expansionVisuals.syncBranding(this.construction.getBranding());
    }
    if (this.cityWorld) {
      this.expansionVisuals.syncDistrict(this.cityWorld.getActiveDistrict());
    }

    // Unified static colliders (ground base vs Coimbatore city & authentic GLB colliders)
    this.rebuildStaticColliders();

    this.proxyMeshes = this.world.interactables.map((i) => i.proxyMesh);
    for (const h of this.world.interactables) {
      this.interactableByKey.set(h.key, h);
    }

    this.raycaster.far = this.interaction.getInteractionDistance();

    this.steamOffsets = new Float32Array(24);
    for (let i = 0; i < 24; i++) {
      this.steamOffsets[i] = i / 24;
    }
    this.patilaVaporOffsets = new Float32Array(12);
    for (let i = 0; i < 12; i++) {
      this.patilaVaporOffsets[i] = i / 12;
    }

    if (this.qualityProfile.tier !== 'potato' && typeof this.renderer.compileAsync === 'function') {
      window.setTimeout(() => {
        if (!this.disposed) {
          void this.renderer.compileAsync(this.scene, this.camera);
        }
      }, 120);
    }

    this.bindEvents();
    this.updateCachedCanvasRect();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Expose lightweight read-only telemetry hook for automated E2E control & performance verification
    (window as unknown as Record<string, unknown>).__chaiEngineState = () => ({
      x: Number(this.playerPos.x.toFixed(3)),
      y: Number(this.playerPos.y.toFixed(3)),
      z: Number(this.playerPos.z.toFixed(3)),
      floorY: Number(this.playerGroundY.toFixed(2)),
      yaw: Number(this.playerYaw.toFixed(3)),
      pitch: Number(this.playerPitch.toFixed(3)),
      shutterOpen: this.interaction.isShopShutterOpen(),
      shutterProgress: Number(this.world.shopShutter.openProgress.toFixed(2)),
      pointerLocked: document.pointerLockElement === this.renderer.domElement,
      qualityPreset: this.qualityProfile.preset,
      qualityTier: this.qualityProfile.tier,
      isAfterHours: this.gameManager.isAfterHoursMode(),
      coimbatoreModelsLoaded: this.coimbatoreWorldLayer.getLoadedCount(),
      coimbatoreCitizens: this.coimbatoreCitizenCrowd.getStatusSummary(),
      streamStats: this.cityMapLayer.getStreamingStats(),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      visibleBreakdown: (() => {
        const counts: Record<string, number> = {};
        for (const child of this.world.root.children) {
          if (!child.visible) continue;
          let c = 0;
          child.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && (m.material as THREE.Material)?.visible !== false) c++;
          });
          if (c > 0) {
            const k = child.name || 'worldMesh';
            counts[k] = (counts[k] ?? 0) + c;
          }
        }
        return counts;
      })(),
      visibleTrisBreakdown: (() => {
        const tris: Record<string, number> = {};
        for (const child of this.world.root.children) {
          if (!child.visible) continue;
          let t = 0;
          child.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh || (m.material as THREE.Material)?.visible === false || !m.geometry) return;
            const cnt = m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position')?.count ?? 0;
            const mult = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
            t += Math.round((cnt / 3) * mult);
          });
          if (t > 0) {
            const k = child.name || 'worldMesh';
            tris[k] = (tris[k] ?? 0) + t;
          }
        }
        return tris;
      })(),
      worldMeshDetails: (() => {
        const items: { label: string; meshes: number; tris: number }[] = [];
        for (const child of this.world.root.children) {
          if (!child.visible || child.name) continue;
          let mCount = 0;
          let tCount = 0;
          let sampleName = '';
          child.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh || (m.material as THREE.Material)?.visible === false) return;
            mCount++;
            if (!sampleName && m.name) sampleName = m.name;
            if (m.geometry) {
              const cnt = m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position')?.count ?? 0;
              const mul = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
              tCount += Math.round((cnt / 3) * mul);
            }
          });
          if (mCount >= 2 || tCount >= 400) {
            items.push({
              label: `${sampleName || child.type}@(${Math.round(child.position.x)},${Math.round(child.position.z)})`,
              meshes: mCount,
              tris: tCount,
            });
          }
        }
        items.sort((a, b) => b.meshes - a.meshes);
        return items.slice(0, 12);
      })(),
      shadowCasters: (() => {
        let sc = 0;
        this.scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.castShadow && (m.material as THREE.Material)?.visible !== false) sc++;
        });
        return sc;
      })(),
      kovaiCityLoaded: true,
      woodenShelfLoaded: this.assetLibrary.isLoaded('wooden_shelf'),
      metalRackLoaded: this.assetLibrary.isLoaded('metal_rack'),
      teaBoilerLoaded: this.assetLibrary.isLoaded('tea_boiler'),
      autoRickshawLoaded: this.assetLibrary.isLoaded('auto_rickshaw'),
      charactersLoaded: [
        'woman_saree',
        'man_kurta',
        'office_woman',
        'man_dhoti',
        'man_sunglasses',
        'teenager',
      ].filter((k) => this.assetLibrary.isLoaded(k as Parameters<RealAssetLibrary['isLoaded']>[0])).length,
    });

    applyShadowCasterBudget(this.scene, this.qualityProfile.tier === 'potato');
    this.applyLightingForTime();
    this.syncShelfStockVisuals();
    this.unsubInventoryVisuals = this.gameManager.events.subscribe('inventoryChanged', () => {
      this.syncShelfStockVisuals();
    });
    this.unsubAssetSync = this.assetLibrary.onModelReady((k) => {
      this.syncShelfStockVisuals();
      if (
        k === 'wooden_shelf' ||
        k === 'metal_rack' ||
        k === 'auto_rickshaw' ||
        k === 'town_bus' ||
        k === 'ashok_leyland_lorry'
      ) {
        applyShadowCasterBudget(this.world.root, this.qualityProfile.tier === 'potato');
      }
    });
    this.updateTitleCamera(0);
    this.syncCustomerVisuals(0);
    this.updateAmbientAnimations(0, 0.016);
    this.renderer.render(this.scene, this.camera);

    this.lastTimestamp = performance.now();
    this.scheduleNextTick();
  }

  public setModalBlocking(blocking: boolean): void {
    this.modalBlocking = blocking;
    this.keysHeld.clear();
    this.isDraggingLook = false;
    this.lastHoverMouseX = null;
    this.lastHoverMouseY = null;
    this.hoverEdgeTurn = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.firstPersonRig.setBlocking(false);
    this.policeAndMedical.setPlayerBlocking(false);
    this.renderer.domElement.style.cursor =
      document.pointerLockElement === this.renderer.domElement ? 'none' : 'default';
    if (blocking) {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.raycastCooldown = 0;
    }
  }

  public requestMouseLookLock(): void {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom || !dom.requestPointerLock) return;
    try {
      const maybePromise = dom.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Fallback free mouse-hover 360-deg look remains active automatically
    }
  }

  public setInteractionDistance(meters: number): void {
    const clamped = this.interaction.setInteractionDistance(meters);
    this.raycaster.far = clamped;
    this.raycastCooldown = 0;
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = x;
    this.virtualMoveY = y;
  }

  public addTouchLookDelta(dx: number, dy: number): void {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;
    const clamped = clampMouseLookDelta(dx, dy, 120);
    const next = applyMouseLookDelta(
      { yaw: this.targetYaw, pitch: this.targetPitch },
      clamped.dx,
      clamped.dy,
      0.0052,
    );
    this.targetYaw = next.yaw;
    this.targetPitch = next.pitch;
  }

  public snapToPlayerSpawn(options?: { insideShop?: boolean; atHome?: boolean }): void {
    if (this.vehicleSystem.isDriving()) {
      this.vehicleSystem.exitVehicle();
      this.callbacks.onDrivingChange?.(null);
      this.lastDrivingSig = '';
    }
    const startInside = options?.insideShop ?? this.interaction.isShopShutterOpen();
    if (options?.atHome) {
      const home = getPlayerHomeSpec();
      const porchX = home.x;
      const porchZ = home.z + home.depth * 0.5 + 1.15;
      this.playerGroundY = getOpenWorldElevationAt(
        porchX,
        porchZ,
        (wx, wz) => this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
      );
      this.playerPos.set(porchX, EYE_HEIGHT + this.playerGroundY, porchZ);
      this.playerYaw = Math.PI - 0.14;
      this.playerPitch = -0.04;
      this.targetYaw = this.playerYaw;
      this.targetPitch = -0.04;
      this.world.shopShutter.openProgress = 0;
    } else if (startInside) {
      this.playerGroundY = 0.34;
      this.playerPos.set(-3.4, EYE_HEIGHT + 0.34, -1.95);
      this.playerYaw = Math.PI - 0.14;
      this.playerPitch = -0.1;
      this.targetYaw = Math.PI - 0.14;
      this.targetPitch = -0.1;
      this.world.shopShutter.openProgress = 1;
    } else {
      // Start outside on the veranda/curb facing the Chai Adda shopfront & closed rolling shutter
      this.playerGroundY = getOpenWorldElevationAt(1.6, 6.75, (wx, wz) =>
        this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
      );
      this.playerPos.set(1.6, EYE_HEIGHT + this.playerGroundY, 6.75);
      this.playerYaw = 0;
      this.playerPitch = 0.05;
      this.targetYaw = 0;
      this.targetPitch = 0.05;
      this.world.shopShutter.openProgress = 0;
    }
    this.seatedInTheatreTier = null;
    this.callbacks.onTheatreSeatedChange?.(null);
    this.applyShutterVisualTransform();
    this.keysHeld.clear();
    this.lastHoverMouseX = null;
    this.lastHoverMouseY = null;
    this.hoverEdgeTurn = 0;
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.syncPhysicalPropsImmediate();
    this.syncCustomerVisuals(performance.now() * 0.001);
    this.raycastCooldown = 0;
    this.lastPromptSignature = '__force_refresh__';
    this.lastHighlightSignature = '__force_refresh__';
    this.updateCenterRaycast(0.1);
    this.callbacks.onShopShutterChange?.(this.interaction.isShopShutterOpen());
    this.renderer.render(this.scene, this.camera);
  }

  public setWaypoint(x: number, z: number): void {
    const gy = getOpenWorldElevationAt(
      x,
      z,
      (wx, wz) => this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
    );
    this.waypointBeaconGroup.position.set(x, gy, z);
    this.waypointBeaconGroup.visible = true;
    this.gameManager.events.publish('notification', {
      message: `Waypoint set (${Math.round(x)}m, ${Math.round(z)}m) — follow the golden beam!`,
      tone: 'info',
    });
  }

  public clearWaypoint(): void {
    this.waypointBeaconGroup.visible = false;
  }

  public travelToDistrictIn3D(districtId: DistrictId): { ok: boolean; message: string } {
    if (!this.cityWorld) {
      return { ok: false, message: 'City map not active.' };
    }
    const res = this.cityWorld.travelToDistrict(districtId);
    if (!res.ok) return { ok: false, message: res.message };

    if (this.vehicleSystem.isDriving()) {
      this.vehicleSystem.exitVehicle();
      this.callbacks.onDrivingChange?.(null);
      this.lastDrivingSig = '';
    }

    if (districtId === 'central_market') {
      this.playerGroundY = getOpenWorldElevationAt(1.6, 6.75, (wx, wz) =>
        this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
      );
      this.playerPos.set(1.6, EYE_HEIGHT + this.playerGroundY, 6.75);
      this.playerYaw = 0;
      this.targetYaw = 0;
      this.playerPitch = 0.04;
      this.targetPitch = 0.04;
    } else {
      const spot = DISTRICT_KIOSK_SPOTS.find((s) => s.districtId === districtId);
      if (spot) {
        const sx = spot.x + Math.sin(spot.yaw) * 3.15;
        const sz = spot.z + Math.cos(spot.yaw) * 3.15;
        this.playerGroundY = getOpenWorldElevationAt(sx, sz, (wx, wz) =>
          this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
        );
        this.playerPos.set(sx, EYE_HEIGHT + this.playerGroundY, sz);
        this.playerYaw = spot.yaw;
        this.targetYaw = spot.yaw;
        this.playerPitch = -0.04;
        this.targetPitch = -0.04;
      }
    }

    this.keysHeld.clear();
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.clearFocus();
    this.lastPromptSignature = '__force_refresh__';
    this.updateCenterRaycast(0.1);
    this.gameManager.events.publish('notification', { message: res.message, tone: 'success' });
    this.renderer.render(this.scene, this.camera);
    return { ok: true, message: res.message };
  }

  private applyShutterVisualTransform(): void {
    const p = this.world.shopShutter.openProgress;
    this.world.shopShutter.curtainPivot.scale.y = Math.max(0.02, 1 - p);
    this.world.shopShutter.curtainPivot.visible = p < 0.985;
    this.world.shopShutter.bottomBar.position.y = 0.38 + p * 2.55;
    this.world.shopShutter.proxyMesh.visible = !this.interaction.isShopShutterOpen();
  }

  private syncShelfStockVisuals(): void {
    const defs = this.gameManager.inventory.getIngredientDefinitions();
    for (const v of this.world.shelfStockVisuals) {
      const def = defs.find((d) => d.id === v.ingredientId);
      const qty = this.gameManager.inventory.getStock(v.ingredientId);
      const maxCap = def?.maxCapacity ?? 20;
      const ratio = Math.min(1, Math.max(0, qty / Math.max(1, maxCap)));
      v.mesh.visible = qty > 0.01;
      if (v.mesh.visible) {
        const sy = Math.max(0.18, ratio);
        v.mesh.scale.set(1, sy, 1);
        v.mesh.position.y = v.baseY + v.halfHeight * sy;
      }
    }
  }

  public getQualityProfile(): QualityProfile {
    return this.qualityProfile;
  }

  public setQualityPreset(preset: GraphicsQualityPreset): QualityProfile {
    saveQualityPreset(preset);
    this.qualityProfile = resolveQualityProfile(preset, this.hardwareHint);

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio),
    );
    this.renderer.shadowMap.enabled = this.qualityProfile.shadowsEnabled;
    this.sunLight.castShadow = this.qualityProfile.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(
      this.qualityProfile.shadowMapSize,
      this.qualityProfile.shadowMapSize,
    );
    const span = this.qualityProfile.shadowFrustumSpan;
    this.sunLight.shadow.camera.left = -span;
    this.sunLight.shadow.camera.right = span;
    this.sunLight.shadow.camera.top = span;
    this.sunLight.shadow.camera.bottom = -span;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.fpsScaleLevel = 0;
    this.lowFpsDurationSec = 0;
    this.highFpsDurationSec = 0;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.camera.far = Math.max(1200, this.qualityProfile.viewDistance + 850);
    this.camera.updateProjectionMatrix();

    this.assetLibrary.preloadForQuality(this.qualityProfile.tier);
    this.ambientPedestrianSystem.setMaxPedestrians(this.qualityProfile.maxPedestrians);
    applyShadowCasterBudget(this.scene, this.qualityProfile.tier === 'potato');
    this.applyLightingForTime();
    return this.qualityProfile;
  }

  public triggerVehicleHorn(): void {
    const v = this.vehicleSystem.getActiveVehicle();
    if (!v) return;
    this.sound.playDeliveryHorn();
    const horn = this.vehicleSystem.triggerHorn(v.x, v.z);
    if (horn.active) {
      this.ambientPedestrianSystem.triggerFleeAt(horn.x, horn.z, horn.radius);
    }
  }

  public toggleVehicleDoors(): void {
    const targetId = this.vehicleSystem.isDriving() ? undefined : this.focusedVehicleId ?? undefined;
    if (!this.vehicleSystem.isDriving() && !targetId) return;
    const res = this.vehicleSystem.toggleDoors(targetId);
    if (!res.ok) return;
    this.lastDrivingSig = '';
    this.sound.playDoorSwing(res.doorsOpen);
    this.gameManager.events.publish('notification', {
      message: `${res.vehicleLabel}: ${res.doorsOpen ? 'Doors opened' : 'Doors closed'}.`,
      tone: 'info',
    });
  }

  private syncCustomerVisuals(tSec: number): void {
    const customers = this.interaction.getCustomerSystem();
    if (!customers) return;
    this.activeCustomerProxies = this.customerVisuals.sync(
      customers.getAllCustomers(),
      this.focusedCustomerId,
      this.focusedCustomerAvailable,
      tSec,
      this.qualityProfile,
    );
  }

  public syncPhysicalPropsImmediate(): void {
    const held = this.interaction.getHeldItem();
    const cooking = this.interaction.getCookingSystem();
    const frontRecipeId =
      this.interaction.getCustomerSystem()?.getFrontWaitingCustomer()?.order?.recipeId ??
      this.interaction.getCustomerSystem()?.getActiveOrders()?.[0]?.recipeId ??
      null;
    const cookSnap = cooking?.getVesselSnapshot(frontRecipeId) ?? null;

    for (const item of this.interaction.getAllItems()) {
      const visual = this.world.holdableProps.get(item.id);
      if (!visual) continue;
      if (visual.liquidMesh) {
        if (item.id === 'item_copper_patila' && cookSnap) {
          const hasLiquid = cookSnap.totalLiquidUnits > 0 || cookSnap.ingredientCount > 0;
          visual.liquidMesh.visible = hasLiquid;
          this.world.patilaLiquidBodyMesh.visible = hasLiquid;
          if (hasLiquid) {
            const mat = visual.liquidMesh.material as THREE.MeshStandardMaterial;
            mat.color.set(cookSnap.liquidColorHex);
            const depth = 0.026 + Math.min(0.076, cookSnap.totalLiquidUnits * 0.045);
            this.world.patilaLiquidBodyMesh.scale.set(1, depth, 1);
            visual.liquidMesh.position.y = 0.015 + depth;
          }
        } else {
          visual.liquidMesh.visible = item.fillState !== 'empty';
          if (visual.liquidMesh.visible && item.preparedDrink) {
            const mat = visual.liquidMesh.material as THREE.MeshStandardMaterial;
            mat.color.set(item.preparedDrink.liquidColorHex);
          }
        }
      }
      if (held && held.id === item.id) continue;
      if (item.slotId) {
        const slot = this.world.placementSlots.get(item.slotId);
        if (slot) {
          visual.group.position.copy(slot.anchorPosition);
          visual.group.rotation.set(0, 0, 0);
        }
      }
    }
    this.callbacks.onHeldItemChange(held ? { ...held } : null);
    if (cooking && cookSnap) {
      this.callbacks.onCookingChange(cookSnap, cooking.getCurrentOrder());
    }
    const customers = this.interaction.getCustomerSystem();
    if (customers) {
      this.callbacks.onOrdersChange(customers.getActiveOrders(), customers.getStats().servedToday);
    }
  }

  public toggleDrivingCamera(): void {
    if (!this.vehicleSystem.isDriving()) return;
    this.drivingFirstPerson = !this.drivingFirstPerson;
    this.lastDrivingSig = '';
    this.sound.playWoodTap();
  }

  public exitCurrentVehicle(): void {
    if (!this.vehicleSystem.isDriving()) return;
    const res = this.vehicleSystem.exitVehicle({
      bounds: OPEN_WORLD_BOUNDS,
      colliders: this.staticColliders,
      isBlockedAt: (x, z, r) => this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r),
    });
    if (res.ok) {
      this.playerGroundY = getOpenWorldElevationAt(res.exitX, res.exitZ, (wx, wz) =>
        this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
      );
      this.playerPos.set(res.exitX, EYE_HEIGHT + this.playerGroundY, res.exitZ);
      this.playerYaw = res.yaw;
      this.targetYaw = res.yaw;
      this.playerPitch = 0;
      this.targetPitch = 0;
      this.sound.playDoorSwing(false);
      this.callbacks.onDrivingChange?.(null);
      this.lastDrivingSig = '';
      this.gameManager.events.publish('notification', {
        message: `Exited ${res.vehicleLabel}.`,
        tone: 'info',
      });
    }
  }

  public getPoliceAndMedicalSystem(): PoliceAndMedicalSystem {
    return this.policeAndMedical;
  }

  public triggerJump(): void {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;
    if (this.vehicleSystem.isDriving()) return;
    const j = this.policeAndMedical.getJailStatus();
    if (j.isJailed && (j.phase === 'arrest_pickup' || j.phase === 'jeep_transit')) return;
    if (!this.playerIsGrounded) return;
    this.playerVelY = 6.9;
    this.playerIsGrounded = false;
    this.sound.playJump();
  }

  public triggerPunchAttack(): void {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;
    if (this.vehicleSystem.isDriving()) return;
    const j = this.policeAndMedical.getJailStatus();
    if (j.isJailed && (j.phase === 'arrest_pickup' || j.phase === 'jeep_transit')) return;
    if (this.punchCooldown > 0) return;
    if (this.interaction.getHeldItem()) return;

    this.firstPersonRig.setBlocking(false);
    this.policeAndMedical.setPlayerBlocking(false);
    this.punchCooldown = 0.36;
    this.sound.playPunchWhoosh();

    // Pick targeted NPC or closest pedestrian/citizen/rowdy directly in front within 2.35m
    let target = this.focusedFightTarget;
    if (!target) {
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      let bestDist = 2.35;
      for (const comp of this.policeAndMedical.getAllCombatants()) {
        if (!comp.isRowdy || comp.state === 'injured' || comp.state === 'loaded_in_ambulance') continue;
        const dx = comp.x - this.playerPos.x;
        const dz = comp.z - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < bestDist && d > 0.05 && (dx / d) * fwdX + (dz / d) * fwdZ > 0.35) {
          bestDist = d;
          target = {
            id: comp.id,
            name: comp.name,
            source: comp.source,
            x: comp.x,
            z: comp.z,
            shirtColor: comp.shirtColor,
            skinTone: comp.skinTone,
            seed: comp.seed,
          };
        }
      }
      for (const a of this.ambientPedestrianSystem.getRawAgents()) {
        if (a.state === 'injured') continue;
        const dx = a.x - this.playerPos.x;
        const dz = a.z - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < bestDist && d > 0.05 && (dx / d) * fwdX + (dz / d) * fwdZ > 0.45) {
          bestDist = d;
          target = {
            id: a.id,
            name: a.routineLabel.split(' ')[0] === 'Going' ? 'Local Pedestrian' : a.routineRole.replace('_', ' '),
            source: 'ambient',
            x: a.x,
            z: a.z,
            shirtColor: a.shirtColor,
            skinTone: a.skinTone,
            seed: a.seed,
          };
        }
      }
      for (const c of this.coimbatoreCitizenCrowd.citizens) {
        const comp = this.policeAndMedical.getCombatant(c.script.id);
        if (comp?.state === 'injured' || comp?.state === 'loaded_in_ambulance') continue;
        const cx = c.root.position.x;
        const cz = c.root.position.z;
        const dx = cx - this.playerPos.x;
        const dz = cz - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < bestDist && d > 0.05 && (dx / d) * fwdX + (dz / d) * fwdZ > 0.45) {
          bestDist = d;
          target = {
            id: c.script.id,
            name: c.script.label,
            source: 'citizen',
            x: cx,
            z: cz,
            seed: c.script.id.length * 13,
          };
        }
      }
    }

    if (!target) {
      this.firstPersonRig.triggerPunch();
      return;
    }

    const hitRes = this.policeAndMedical.registerPlayerPunch({
      targetId: target.id,
      targetName: target.name,
      source: target.source,
      targetX: target.x,
      targetZ: target.z,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      shirtColor: target.shirtColor,
      skinTone: target.skinTone,
      seed: target.seed,
      vehicles: this.vehicleSystem,
    });

    this.firstPersonRig.triggerPunch(undefined, hitRes.isHeavy);

    if (target.source === 'ambient' && !target.id.startsWith('rowdy_')) {
      const ag = this.ambientPedestrianSystem.getAgentById(target.id);
      if (ag) {
        ag.state = hitRes.knockedDown ? 'injured' : 'hit_react';
      }
    }

    this.sound.playPunchHit();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (hitRes.isHeavy ? 0.28 : 0.16));
    this.ambientPedestrianSystem.triggerFleeAt(target.x, target.z, 10);

    if (hitRes.rewardRs > 0) {
      this.sound.playCoinClink();
      this.gameManager.events.publish('notification', {
        message: `Rowdy ${target.name} knocked out! +₹${hitRes.rewardRs} & +4 Reputation!`,
        tone: 'success',
      });
    } else if (hitRes.knockedDown) {
      this.gameManager.events.publish('notification', {
        message: `${target.name} knocked out! 108 Ambulance & Police alerted!`,
        tone: 'warning',
      });
    } else if (hitRes.isHeavy) {
      this.gameManager.events.publish('notification', {
        message: `3-Hit Heavy Hook landed on ${target.name}!`,
        tone: 'info',
      });
    } else if (hitRes.startedFight) {
      this.gameManager.events.publish('notification', {
        message: `${target.name} is fighting back! Watch out for Police patrol!`,
        tone: 'warning',
      });
    }
  }

  public payPoliceFine(): { ok: boolean; message: string } {
    const res = this.policeAndMedical.payFine();
    if (res.ok) {
      this.sound.playCoinClink();
      this.callbacks.onPoliceEncounter?.(null);
      this.gameManager.events.publish('notification', { message: res.message, tone: 'success' });
    } else {
      this.sound.playInvalidAction();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'warning' });
    }
    return res;
  }

  public goToPoliceJail(): void {
    // Eject from any currently driven vehicle first so the TN-38 Police Jeep can pick the player up cleanly
    if (this.vehicleSystem.isDriving()) {
      const ex = this.vehicleSystem.exitVehicle({
        colliders: this.staticColliders,
        isBlockedAt: (x, z, r) => this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r),
      });
      this.playerPos.x = ex.exitX;
      this.playerPos.z = ex.exitZ;
      this.callbacks.onDrivingChange?.(null);
      this.lastDrivingSig = '';
    }
    this.seatedInTheatreTier = null;
    this.callbacks.onTheatreSeatedChange?.(null);
    const arrest = this.policeAndMedical.beginPoliceJeepArrest();
    const dispatched = this.vehicleSystem.dispatchPoliceJeepEscort(
      this.playerPos.x,
      this.playerPos.z,
      arrest.stationSpot.x,
      arrest.stationSpot.z,
      arrest.stationSpot.yaw,
    );
    this.sound.playPoliceWhistle();
    this.callbacks.onPoliceEncounter?.(null);

    if (!dispatched) {
      // Fallback if all police jeeps are unavailable: move straight into cell
      this.policeAndMedical.advancePoliceCustodyPhase('in_cell');
      this.sound.playDoorSwing(false);
      this.playerPos.set(
        INDIAN_POLICE_STATION.jailCellPos.x,
        EYE_HEIGHT + POLICE_STATION_FLOOR_Y,
        INDIAN_POLICE_STATION.jailCellPos.z,
      );
      this.playerGroundY = POLICE_STATION_FLOOR_Y;
      this.playerYaw = INDIAN_POLICE_STATION.jailCellPos.yaw;
      this.targetYaw = INDIAN_POLICE_STATION.jailCellPos.yaw;
      this.callbacks.onJailStatusChange?.(this.policeAndMedical.getJailStatus());
      this.gameManager.events.publish('notification', {
        message: `Locked in B-2 Police Station Cell (${arrest.sentenceSec}s sentence).`,
        tone: 'warning',
      });
      return;
    }

    this.sound.playSirenChirp();
    this.callbacks.onJailStatusChange?.(this.policeAndMedical.getJailStatus());
    this.gameManager.events.publish('notification', { message: arrest.message, tone: 'warning' });
  }

  public serveJailSentenceNow(): void {
    this.vehicleSystem.cancelPoliceEscort();
    const res = this.policeAndMedical.serveJailSentenceFast();
    if (res.released) {
      this.sound.playDoorSwing(true);
      this.playerPos.set(res.releasePos.x, EYE_HEIGHT + POLICE_STATION_FLOOR_Y, res.releasePos.z);
      this.playerGroundY = POLICE_STATION_FLOOR_Y;
      this.playerYaw = res.releasePos.yaw;
      this.targetYaw = res.releasePos.yaw;
      this.callbacks.onJailStatusChange?.(this.policeAndMedical.getJailStatus());
      this.gameManager.events.publish('notification', {
        message: 'Jail sentence served. Released from B-2 Kovai Police Station.',
        tone: 'info',
      });
    }
  }

  public toggleEmergencyDuty(): { ok: boolean; active: boolean; message: string } {
    const activeVeh = this.vehicleSystem.getActiveVehicle();
    const res = this.emergencyMissions.toggleDuty(
      activeVeh?.kind ?? null,
      this.playerPos.x,
      this.playerPos.z,
    );
    if (res.ok) {
      this.sound.playSirenChirp();
      this.lastDrivingSig = '__force__';
      this.lastDutySig = '__force__';
    } else {
      this.sound.playInvalidAction();
    }
    this.gameManager.events.publish('notification', {
      message: res.message,
      tone: res.ok ? 'info' : 'warning',
    });
    return res;
  }

  public callPolice100(): { ok: boolean; message: string } {
    const res = this.policeAndMedical.callDial100(this.playerPos.x, this.playerPos.z);
    if (res.ok) {
      this.sound.playPoliceWhistle();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'success' });
    } else {
      this.sound.playInvalidAction();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'warning' });
    }
    return res;
  }

  public travelByBus(stopId: string): { ok: boolean; message: string } {
    const target = DISTRICT_BUS_STOPS.find((s) => s.id === stopId);
    if (!target) return { ok: false, message: 'Bus stop not found.' };
    const fare = 15;
    if (!this.gameManager.economy.canAfford(fare)) {
      this.sound.playInvalidAction();
      return { ok: false, message: `Need ₹${fare} cash for Kovai Town Bus ticket.` };
    }
    const clock = this.gameManager.time.getSnapshot();
    this.gameManager.economy.debit(
      fare,
      `Kovai Town Bus -> ${target.label}`,
      clock.day,
      clock.formattedTime,
      'Other',
    );
    this.seatedInTheatreTier = null;
    this.callbacks.onTheatreSeatedChange?.(null);
    // Land on the sidewalk directly IN FRONT of the bus shelter facing the street (+Z local)
    const sinY = Math.sin(target.yaw);
    const cosY = Math.cos(target.yaw);
    let landX = target.x + sinY * 1.5;
    let landZ = target.z + cosY * 1.5;
    if (this.cityMapLayer.spatialIndex.isBlockedCircle(landX, landZ, PLAYER_COLLISION_RADIUS, 0.04)) {
      for (const dist of [2.1, -1.8, 2.8]) {
        const tx = target.x + sinY * dist;
        const tz = target.z + cosY * dist;
        if (!this.cityMapLayer.spatialIndex.isBlockedCircle(tx, tz, PLAYER_COLLISION_RADIUS, 0.04)) {
          landX = tx;
          landZ = tz;
          break;
        }
      }
    }
    const destY = getOpenWorldElevationAt(landX, landZ, (wx, wz) =>
      this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz),
    );
    this.playerGroundY = destY;
    this.playerJumpOffsetY = 0;
    this.playerVelY = 0;
    this.playerIsGrounded = true;
    this.playerPos.set(landX, EYE_HEIGHT + destY, landZ);
    const faceYaw = target.yaw + Math.PI;
    this.playerYaw = faceYaw;
    this.targetYaw = faceYaw;
    this.playerPitch = 0;
    this.targetPitch = 0;
    this.keysHeld.clear();
    this.clearFocus();
    this.raycastCooldown = 0;
    this.callbacks.onPlayerNavChange?.({ x: landX, z: landZ, yaw: faceYaw });
    this.gameManager.time.skipMinutes(10);
    this.sound.playDoorSwing(true);
    this.sound.playCoinClink();
    const msg = `Arrived at ${target.label} via Kovai Town Bus (-₹${fare})`;
    this.gameManager.events.publish('notification', { message: msg, tone: 'success' });
    return { ok: true, message: msg };
  }

  public sitInTheatreSeat(tier: SeatTierId): void {
    const snap = this.theatreSystem.getSnapshot();
    const assigned =
      snap.playerAssignedSeat && snap.playerTicketTier === tier
        ? snap.playerAssignedSeat
        : null;
    const view = getSeatWatchView(tier, assigned);
    this.theatreVisuals.unlockTheatreAudio();
    this.seatedInTheatreTier = tier;
    this.playerGroundY = view.standGroundY;
    this.playerJumpOffsetY = 0;
    this.playerVelY = 0;
    this.playerIsGrounded = true;
    this.playerPos.set(view.seatX, view.seatEyeY, view.seatZ);
    this.playerYaw = view.screenYaw;
    this.targetYaw = view.screenYaw;
    this.playerPitch = 0.05;
    this.targetPitch = 0.05;
    this.keysHeld.clear();
    this.clearFocus();
    this.callbacks.onTheatreSeatedChange?.(tier);
    this.sound.playBrassBell();
    this.gameManager.events.publish('notification', {
      message: assigned
        ? `Seated in booked seat ${assigned.code} (${tier.toUpperCase()}) watching ${snap.movie.title}. Press [E] or [Space] to stand up & exit!`
        : `Seated in Kaveri Cinemas (${tier.toUpperCase()}) watching ${snap.movie.title}. Press [E] or [Space] to stand up & exit!`,
      tone: 'success',
    });
  }

  public standUpFromTheatre(): void {
    if (!this.seatedInTheatreTier) return;
    const snap = this.theatreSystem.getSnapshot();
    const assigned =
      snap.playerAssignedSeat && snap.playerTicketTier === this.seatedInTheatreTier
        ? snap.playerAssignedSeat
        : null;
    const view = getSeatWatchView(this.seatedInTheatreTier, assigned);
    this.seatedInTheatreTier = null;
    this.playerGroundY = view.standGroundY;
    this.playerJumpOffsetY = 0;
    this.playerVelY = 0;
    this.playerIsGrounded = true;
    this.playerPos.set(view.standX, EYE_HEIGHT + view.standGroundY, view.standZ);
    this.playerPitch = 0;
    this.targetPitch = 0;
    this.keysHeld.clear();
    this.clearFocus();
    this.raycastCooldown = 0;
    this.callbacks.onTheatreSeatedChange?.(null);
    this.sound.playWoodTap();
    this.gameManager.events.publish('notification', {
      message: 'Stood up in the central aisle — walk to the lobby glass doors [E] to exit.',
      tone: 'info',
    });
  }

  public rideLandmarkLift(landmarkId: string, floorNumber: number): { ok: boolean; message: string } {
    const lm = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return { ok: false, message: 'Building not found.' };
    const clampedFloor = Math.max(1, Math.min(lm.floors, Math.round(floorNumber)));
    const targetY = getCampusFloorY(clampedFloor - 1, lm);
    const cosY = Math.cos(lm.facingYaw);
    const sinY = Math.sin(lm.facingYaw);
    const liftPos = getLandmarkLiftPos(lm);
    const lx = liftPos.x;
    const lz = liftPos.z + (lm.glbKey ? 0 : 1.15);
    const wx = lm.centerX + lx * cosY + lz * sinY;
    const wz = lm.centerZ - lx * sinY + lz * cosY;

    this.playerGroundY = targetY;
    this.playerPos.set(wx, EYE_HEIGHT + targetY, wz);
    this.playerJumpOffsetY = 0;
    this.playerVelY = 0;
    this.playerIsGrounded = true;
    this.sound.playBrassBell();
    this.sound.playDoorSwing(true);
    const msg = `${lm.title} · Arrived on Floor F${clampedFloor}`;
    this.gameManager.events.publish('notification', { message: msg, tone: 'info' });
    return { ok: true, message: msg };
  }

  public treatAtHospital(hospitalId: string): { ok: boolean; message: string } {
    const res = this.policeAndMedical.treatPlayerAtHospital(hospitalId);
    if (res.ok) {
      this.sound.playBrassBell();
      this.callbacks.onPlayerHealthChange?.(this.policeAndMedical.getPlayerHp(), false);
      this.gameManager.events.publish('notification', { message: res.message, tone: 'success' });
    } else {
      this.sound.playInvalidAction();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'warning' });
    }
    return res;
  }

  public submitRtoQuiz(answers: readonly number[], applicantName?: string): { passed: boolean; score: number; message: string } {
    const res = this.rtoSystem.submitLlrQuiz(answers, applicantName);
    if (res.passed) {
      this.sound.playBrassBell();
      this.sound.playCoinClink();
    } else {
      this.sound.playInvalidAction();
    }
    const snap = this.rtoSystem.getSnapshot();
    this.callbacks.onRtoStateChange?.(snap);
    this.gameManager.events.publish('notification', { message: res.message, tone: res.passed ? 'success' : 'warning' });
    return res;
  }

  public startRtoTrackTest(category: 'MCWG' | 'LMV'): { ok: boolean; message: string } {
    const res = this.rtoSystem.startTrackTest(category);
    if (!res.ok) {
      this.sound.playInvalidAction();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'warning' });
      return res;
    }
    // Exit any current vehicle & place suitable test vehicle facing +Z onto the Figure-8 track cleanly
    if (this.vehicleSystem.isDriving()) {
      this.vehicleSystem.exitVehicle();
    }
    const allV = this.vehicleSystem.getAllVehicles();
    const pref =
      category === 'MCWG'
        ? allV.find((v) => !v.isTraffic && v.kind === 'tvs_xl100') ?? allV[0]
        : allV.find((v) => !v.isTraffic && v.kind !== 'tvs_xl100') ?? allV[0];
    if (pref) {
      pref.x = res.spawnX;
      pref.z = res.spawnZ;
      pref.yaw = res.spawnYaw;
      pref.speed = 0;
      pref.steerInput = 0;
      pref.leanAngle = 0;
      pref.doorsOpen = false;
      pref.brakeLightOn = false;
      pref.fuel = Math.max(60, pref.fuel);
      pref.condition = 100;
      pref.y = 0.02;
      this.vehicleSystem.enterVehicle(pref.id);
    }
    this.seatedInTheatreTier = null;
    this.callbacks.onTheatreSeatedChange?.(null);
    this.playerGroundY = 0.02;
    this.playerJumpOffsetY = 0;
    this.playerVelY = 0;
    this.playerIsGrounded = true;
    this.playerPos.set(res.spawnX, EYE_HEIGHT + 0.02, res.spawnZ);
    this.playerYaw = res.spawnYaw;
    this.targetYaw = res.spawnYaw;
    this.playerPitch = 0;
    this.targetPitch = 0;
    this.setModalBlocking(false);
    this.lastDrivingSig = '__force__';
    this.sound.playPoliceWhistle();
    const snap = this.rtoSystem.getSnapshot();
    this.callbacks.onRtoStateChange?.(snap);
    this.gameManager.events.publish('notification', { message: res.message, tone: 'info' });
    return res;
  }

  public renewRtoPuc(): { ok: boolean; message: string } {
    const res = this.rtoSystem.renewPuc();
    if (res.ok) {
      this.sound.playCoinClink();
    } else {
      this.sound.playInvalidAction();
    }
    this.callbacks.onRtoStateChange?.(this.rtoSystem.getSnapshot());
    this.gameManager.events.publish('notification', { message: res.message, tone: res.ok ? 'success' : 'warning' });
    return res;
  }

  public cancelRtoTrackTest(): void {
    this.rtoSystem.cancelTrackTest();
    const snap = this.rtoSystem.getSnapshot();
    this.callbacks.onRtoStateChange?.(snap);
    this.gameManager.events.publish('notification', {
      message: 'TN-38 Practical Track Test reset. Re-apply at the RTO counter anytime.',
      tone: 'info',
    });
  }

  public buyTheatreTicket(tier: SeatTierId): TheatreSnapshot {
    const res = this.theatreSystem.buyTicket(tier, 1);
    this.theatreVisuals.unlockTheatreAudio();
    if (res.ok) {
      this.sound.playCoinClink();
      this.sound.playBrassBell();
    } else {
      this.sound.playInvalidAction();
    }
    this.callbacks.onTheatreStateChange?.(res.snapshot);
    this.gameManager.events.publish('notification', { message: res.message, tone: res.ok ? 'success' : 'warning' });
    return res.snapshot;
  }

  public switchTheatreMovie(movieIndex: number): TheatreSnapshot {
    const snap = this.theatreSystem.switchMovie(movieIndex);
    this.theatreVisuals.unlockTheatreAudio();
    this.sound.playWoodTap();
    this.callbacks.onTheatreStateChange?.(snap);
    return snap;
  }

  public setTheatreHousefull(full: boolean): TheatreSnapshot {
    const snap = this.theatreSystem.setHousefull(full);
    this.sound.playWoodTap();
    this.callbacks.onTheatreStateChange?.(snap);
    return snap;
  }

  public getCinemaPlaybackState(): CinemaPlaybackState {
    return this.theatreVisuals.getCinemaPlaybackState();
  }

  public loadCinemaDemo(): CinemaPlaybackState {
    const st = this.theatreVisuals.loadCinemaDemo();
    this.sound.playWoodTap();
    return st;
  }

  public loadCinemaVideo(url: string, title: string): Promise<CinemaPlaybackState> {
    this.theatreVisuals.unlockTheatreAudio();
    this.sound.playWoodTap();
    return this.theatreVisuals.loadCinemaVideo(url, title, true);
  }

  public toggleCinemaPlay(): CinemaPlaybackState {
    return this.theatreVisuals.toggleCinemaPlay();
  }

  public setCinemaMuted(muted: boolean): CinemaPlaybackState {
    return this.theatreVisuals.setCinemaMuted(muted);
  }

  public seekCinema(seconds: number): CinemaPlaybackState {
    return this.theatreVisuals.seekCinema(seconds);
  }

  public setCinemaLightZone(zone: keyof CinemaLightZones, value: number): CinemaPlaybackState {
    return this.theatreVisuals.setCinemaLightZone(zone, value);
  }

  public applyCinemaLightingPreset(
    preset: 'showtime' | 'intermission' | 'housefull',
  ): CinemaPlaybackState {
    this.sound.playWoodTap();
    return this.theatreVisuals.applyCinemaLightingPreset(preset);
  }

  public getTheatreBanners(): BannerSummary[] {
    return this.theatreVisuals.getBannerSummaries();
  }

  public updateTheatreBannerText(
    bannerId: string,
    patch: { title?: string; subtitle?: string; bgHex?: string; fgHex?: string; accentHex?: string },
  ): BannerSummary[] {
    return this.theatreVisuals.updateBannerText(bannerId, patch);
  }

  public updateTheatreBannerImage(
    bannerId: string,
    imageDataUrl: string,
    imageName: string,
  ): Promise<BannerSummary[]> {
    return this.theatreVisuals.updateBannerImage(bannerId, imageDataUrl, imageName);
  }

  public resetTheatreBanner(bannerId: string): BannerSummary[] {
    this.sound.playWoodTap();
    return this.theatreVisuals.resetBanner(bannerId);
  }

  public getEligibleShowroomTradeIns(): DrivableVehicleState[] {
    return getEligibleTradeInVehicles(this.vehicleSystem);
  }

  public buyOrExchangeShowroomCar(
    kind: ShowroomCarKind,
    tradeInVehicleId: string | null,
  ): { ok: boolean; message: string; paidRs: number } {
    const res = purchaseShowroomCar({
      kind,
      tradeInVehicleId,
      gameManager: this.gameManager,
      vehicleSystem: this.vehicleSystem,
    });
    if (res.ok) {
      this.sound.playBrassBell();
      this.sound.playCoinClink();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'success' });
      this.lastDrivingSig = '__force__';
      this.lastPromptSignature = '__force_refresh__';
    } else {
      this.sound.playInvalidAction();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'warning' });
    }
    return res;
  }

  public triggerFocusedAction(action: InteractionActionType): void {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;

    // While driving: [E] exits vehicle cleanly, [X]/right-click honks horn
    if (this.vehicleSystem.isDriving()) {
      if (action === 'primary') {
        this.exitCurrentVehicle();
      } else {
        this.triggerVehicleHorn();
      }
      return;
    }

    // If 3D Construction Mode is active, primary/secondary confirms placement at the snapped floor ghost!
    if (this.construction && this.construction.getBuildModeState().active) {
      const bm = this.construction.getBuildModeState();
      if (bm.blueprintId) {
        const res = this.construction.purchaseAndPlace(
          bm.blueprintId,
          this.buildCursorX,
          this.buildCursorZ,
          bm.rotationDeg,
          this.buildCursorFloorY,
        );
        if (res.ok) {
          this.sound.playBrassBell();
          this.expansionVisuals.syncPlacedEquipment(this.construction, performance.now() * 0.001);
          this.expansionVisuals.updateBuildGhost(false, 0, 0, 1, 1, 0, false, 0);
          this.callbacks.onBuildPreviewChange?.(null);
          this.lastBuildPreviewSig = '';
        } else {
          this.sound.playInvalidAction();
        }
        this.gameManager.events.publish('notification', {
          message: res.message,
          tone: res.ok ? 'success' : 'warning',
        });
      }
      return;
    }

    // Enter any drivable vehicle when aimed at
    if (this.focusedVehicleId) {
      const res = this.vehicleSystem.enterVehicle(this.focusedVehicleId);
      if (res.ok && res.vehicle) {
        this.focusedVehicleId = null;
        this.drivingFirstPerson = false;
        this.lastDriveVehicleYaw = res.vehicle.yaw;
        this.lastDriveMouseLookMs = 0;
        this.targetYaw = res.vehicle.yaw + Math.PI;
        this.playerYaw = this.targetYaw;
        this.targetPitch = -0.14;
        this.playerPitch = -0.14;
        this.hoverEdgeTurn = 0;
        this.sound.playDoorSwing(true);
        this.clearFocus();
        this.gameManager.events.publish('notification', {
          message: res.message,
          tone: 'success',
        });
      }
      return;
    }

    // Talk / Trade with real Other Shop Owners (respecting Coimbatore shop opening & closing hours)
    if (this.focusedOtherShopId) {
      const def = this.otherShopsSystem.getShopDefinition(this.focusedOtherShopId);
      if (def && !this.otherShopsSystem.isShopOpen(this.focusedOtherShopId)) {
        this.sound.playInvalidAction();
        this.gameManager.events.publish('notification', {
          message: `${def.shopName} is closed right now (Hours: ${this.otherShopsSystem.getScheduleLabel(def.id)}).`,
          tone: 'warning',
        });
        return;
      }
      this.sound.playBrassBell();
      this.callbacks.onOpenOtherShop?.(this.focusedOtherShopId);
      return;
    }

    // Open / Close hinged Main or Bedroom doors on any residential living house
    if (this.focusedHouseDoorKey) {
      const res = this.livingHouses.toggleDoor(this.focusedHouseDoorKey);
      if (res.ok) {
        this.sound.playDoorSwing(res.isOpen);
        this.firstPersonRig.triggerActionPulse();
        this.gameManager.events.publish('notification', {
          message: res.message,
          tone: 'info',
        });
        this.lastPromptSignature = '__force_refresh__';
      }
      return;
    }

    // Interact with a bed — sleep in #10 Kovai Chai House to complete the day!
    if (this.focusedHouseBedKey) {
      const bed = this.livingHouses.beds.get(this.focusedHouseBedKey);
      if (!bed) return;
      if (bed.isPlayerHome) {
        const sleepRes = this.gameManager.sleepInHomeBed();
        if (sleepRes.ok) {
          this.sound.playWoodTap();
          this.clearFocus();
        } else {
          this.sound.playInvalidAction();
          this.gameManager.events.publish('notification', {
            message: sleepRes.message,
            tone: 'warning',
          });
        }
      } else {
        this.sound.playInvalidAction();
        this.gameManager.events.publish('notification', {
          message: `${bed.houseName} is home to ${bed.residents.join(', ')}. Go to #10 Kovai Chai House to sleep.`,
          tone: 'warning',
        });
      }
      return;
    }

    // Playable Outer Kovai Nagar District Branch Counters & Branch Staffing
    if (this.focusedBranchActionKey) {
      if (this.focusedBranchActionKey.startsWith('branch_serve:')) {
        const dId = this.focusedBranchActionKey.slice('branch_serve:'.length) as DistrictId;
        if (this.cityWorld) {
          const serveRes = this.cityWorld.serveCounterOrderAtBranch(dId);
          if (serveRes.ok) {
            this.sound.playServeChime();
            this.firstPersonRig.triggerActionPulse();
            this.gameManager.progression.addXp(8, serveRes.recipeName);
          } else {
            this.sound.playInvalidAction();
          }
        }
      } else if (this.focusedBranchActionKey.startsWith('branch_staff:')) {
        const dId = this.focusedBranchActionKey.slice('branch_staff:'.length) as DistrictId;
        this.sound.playBrassBell();
        if (this.callbacks.onOpenStaffForDistrict) {
          this.callbacks.onOpenStaffForDistrict(dId);
        } else {
          this.callbacks.onToggleStaffModal?.();
        }
      }
      return;
    }

    // Open / Close Police Station or Indian Hospital Glass Double Doors
    if (this.focusedCivicDoorKey) {
      const res = this.civicFacilities.toggleDoor(this.focusedCivicDoorKey);
      if (res) {
        this.sound.playDoorSwing(res.isOpen);
        this.firstPersonRig.triggerActionPulse();
        this.gameManager.events.publish('notification', {
          message: `${res.title} ${res.isOpen ? 'opened' : 'closed'}.`,
          tone: 'info',
        });
        this.lastPromptSignature = '__force_refresh__';
      }
      return;
    }

    // Stand up cleanly if seated watching a movie inside Shanthi Cinemas
    if (this.seatedInTheatreTier !== null) {
      this.standUpFromTheatre();
      return;
    }

    // Interact with Hospital Reception or Bedside (Open Indian Hospital Ward & Treatment Modal)
    if (this.focusedHospitalReceptionId || this.focusedHospitalBedId) {
      const hospId =
        this.focusedHospitalReceptionId ??
        INDIAN_HOSPITALS.find((h) => h.beds.some((b) => b.bedId === this.focusedHospitalBedId))?.id ??
        INDIAN_HOSPITALS[0].id;
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenHospitalModal?.(hospId);
      return;
    }

    // Interact with Police Station Duty Inspector Desk
    if (this.focusedPoliceDesk) {
      this.sound.playBrassBell();
      this.gameManager.events.publish('notification', {
        message: `${INDIAN_POLICE_STATION.name}: Dial 100 Emergency active. Keep peace & drive safely!`,
        tone: 'info',
      });
      return;
    }

    // Interact with Kovai Fuels Petrol Bunk (Refuel & Auto Repair)
    if (this.focusedPetrolPump) {
      const serv = this.vehicleSystem.refuelAndRepairNearest(
        INDIAN_PETROL_BUNK.centerX,
        INDIAN_PETROL_BUNK.centerZ,
        22,
      );
      if (!serv.ok) {
        this.sound.playInvalidAction();
        this.gameManager.events.publish('notification', {
          message: 'Park any vehicle near the Kovai Fuels canopy first to refuel or service.',
          tone: 'warning',
        });
        return;
      }
      if (serv.fuelAdded === 0 && serv.damageFixed === 0) {
        this.gameManager.events.publish('notification', {
          message: `${serv.label} tank is already 100% full & engine in top condition.`,
          tone: 'info',
        });
        return;
      }
      if (!this.gameManager.economy.canAfford(serv.totalCost)) {
        this.sound.playInvalidAction();
        this.gameManager.events.publish('notification', {
          message: `Service fee is ₹${serv.totalCost}. Visit Bank ATM to withdraw cash.`,
          tone: 'warning',
        });
        return;
      }
      const clock = this.gameManager.time.getSnapshot();
      this.gameManager.economy.debit(
        serv.totalCost,
        `Kovai Fuels Service (${serv.label})`,
        clock.day,
        clock.formattedTime,
        'Other',
      );
      this.sound.playPourStream();
      this.sound.playCoinClink();
      this.gameManager.events.publish('notification', {
        message: `${serv.label} refuelled (+${serv.fuelAdded}%) & repaired (+${serv.damageFixed}%) for ₹${serv.totalCost}!`,
        tone: 'success',
      });
      this.lastDrivingSig = '__force__';
      this.lastPromptSignature = '__force_refresh__';
      return;
    }

    // Interact with 24x7 Kovai Bank ATM
    if (this.focusedAtmId) {
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenAtmModal?.(this.focusedAtmId);
      return;
    }

    // Interact with Kovai Town Bus Shelter
    if (this.focusedBusStopId) {
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenBusModal?.(this.focusedBusStopId);
      return;
    }

    // Fight / Punch targeted Pedestrian or Citizen or Rowdy
    if (this.focusedFightTarget) {
      if (action === 'secondary' || !this.interaction.getHeldItem()) {
        this.triggerPunchAttack();
        return;
      }
    }

    // Interact with Elevator / Lift inside 4-Floor College or 5-Floor IT Office
    if (this.focusedLiftInfo) {
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenLiftModal?.(this.focusedLiftInfo);
      return;
    }

    // Interact with Maruti Suzuki Car Showroom Sales & 50% Old-Car Exchange Counter
    if (this.focusedShowroomCounter) {
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenShowroomModal?.();
      return;
    }

    // Interact with Small Windows 10 OS Workstation Computer
    if (this.focusedWin10Pc) {
      this.sound.playWoodTap();
      this.setModalBlocking(true);
      this.callbacks.onOpenWin10PcModal?.(this.focusedWin10Pc);
      return;
    }

    // Interact with TN-38 RTO Office Kiosk & Desk
    if (this.focusedRtoCounter) {
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenRtoModal?.(this.rtoSystem.getSnapshot());
      return;
    }

    // Sit & Watch Movie inside Shanthi Cinemas 3-Tier Auditorium
    if (this.focusedTheatreSeatTier) {
      this.sitInTheatreSeat(this.focusedTheatreSeatTier);
      return;
    }

    // Open / Close Shanthi Cinemas Double Glass Doors
    if (this.focusedTheatreDoor) {
      const res = this.theatreVisuals.toggleMainDoors();
      this.sound.playDoorSwing(res.isOpen);
      this.firstPersonRig.triggerActionPulse();
      this.gameManager.events.publish('notification', { message: res.message, tone: 'info' });
      this.lastPromptSignature = '__force_refresh__';
      return;
    }

    // Interact with Shanthi Cinemas Box Office Ticket Counter
    if (this.focusedTheatreTicket) {
      this.theatreVisuals.unlockTheatreAudio();
      this.sound.playBrassBell();
      this.setModalBlocking(true);
      this.callbacks.onOpenTheatreModal?.(this.theatreSystem.getSnapshot());
      return;
    }

    // Open / Close hinged glass entrance doors on Colleges, IT Offices & Shopping Malls
    if (this.focusedLandmarkDoorKey) {
      const res = this.cityMapLayer.toggleLandmarkDoor(this.focusedLandmarkDoorKey);
      if (res.ok) {
        this.sound.playDoorSwing(res.isOpen);
        this.firstPersonRig.triggerActionPulse();
        this.gameManager.events.publish('notification', {
          message: res.message,
          tone: 'info',
        });
        this.lastPromptSignature = '__force_refresh__';
      }
      return;
    }

    // Placed Equipment Direct 3D Interaction (Repair / Upgrade with [E], Rotate with LMB)
    if (this.focusedPlacedEqId && this.construction) {
      if (action === 'secondary') {
        const rotRes = this.construction.rotatePlacedEquipment(this.focusedPlacedEqId);
        if (rotRes.ok) {
          this.sound.playWoodTap();
          this.expansionVisuals.syncPlacedEquipment(this.construction, performance.now() * 0.001);
        } else {
          this.sound.playInvalidAction();
        }
        this.gameManager.events.publish('notification', {
          message: rotRes.message,
          tone: rotRes.ok ? 'info' : 'warning',
        });
        return;
      }
      const repairCost = this.construction.getRepairCost(this.focusedPlacedEqId);
      const res =
        repairCost > 0
          ? this.construction.repairEquipment(this.focusedPlacedEqId)
          : this.construction.upgradePlacedEquipment(this.focusedPlacedEqId);
      if (res.ok) {
        this.sound.playBrassBell();
        this.firstPersonRig.triggerActionPulse();
        this.expansionVisuals.syncPlacedEquipment(this.construction, performance.now() * 0.001);
        this.lastPromptSignature = '__force_refresh__';
      } else {
        this.sound.playInvalidAction();
      }
      this.gameManager.events.publish('notification', {
        message: res.message,
        tone: res.ok ? 'success' : 'warning',
      });
      return;
    }

    const targetRef = this.focusedCustomerId
      ? ({ kind: 'customer', customerId: this.focusedCustomerId } as const)
      : this.focusedHandle?.ref ?? null;

    if (!targetRef) {
      // Helpful feedback when player triggers action looking at nothing
      if (action === 'primary' && this.interaction.getHeldItem()) {
        this.sound.playInvalidAction();
        this.gameManager.events.publish('notification', {
          message: 'Aim at a counter tray, shelf, stove burner, or customer to interact.',
          tone: 'warning',
        });
      }
      return;
    }

    const result = this.interaction.executeAction(targetRef, action);

    switch (result.feedback) {
      case 'pickup':
        this.sound.playPickup();
        this.firstPersonRig.triggerActionPulse();
        break;
      case 'place':
        this.sound.playPlaceDown();
        this.firstPersonRig.triggerActionPulse();
        break;
      case 'door': {
        const doorId = targetRef.kind === 'storage_door' ? targetRef.doorId : '';
        this.sound.playDoorSwing(this.interaction.isDoorOpen(doorId));
        this.firstPersonRig.triggerActionPulse();
        break;
      }
      case 'shutter': {
        this.sound.playShutterRoll();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
        this.callbacks.onShopShutterChange?.(true);
        break;
      }
      case 'flame':
        this.sound.playGasIgnite(this.interaction.getEquipmentState().stoveBurnerOn);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
        break;
      case 'pour': {
        this.sound.playPourStream();
        const heldItem = this.interaction.getHeldItem();
        const liquidHex =
          heldItem?.id === 'item_milk_can'
            ? 0xfff8ec
            : heldItem?.id === 'item_water_jug'
              ? 0xd9eef8
              : 0xb9773f;
        this.firstPersonRig.triggerPour(liquidHex, 0.58);
        break;
      }
      case 'scoop':
        this.sound.playScoopDry();
        this.firstPersonRig.triggerActionPulse();
        break;
      case 'crush':
        this.sound.playMortarCrush();
        this.mortarCrushAnimTimer = 0.56;
        this.firstPersonRig.triggerActionPulse();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.07);
        break;
      case 'stir':
        this.sound.playLadleStir();
        this.firstPersonRig.triggerActionPulse();
        break;
      case 'serve': {
        this.sound.playServeChime();
        this.sound.playUpiSoundbox();
        this.firstPersonRig.triggerActionPulse();
        const clock = this.gameManager.time.getSnapshot();
        const fest = this.cityWorld?.getFestivalState(clock.day);
        if (fest?.isFestival && fest.tipBonus > 0) {
          this.gameManager.economy.credit(
            fest.tipBonus,
            `${fest.name} Festival Tip`,
            clock.day,
            clock.formattedTime,
            'CustomerSale',
          );
        }
        break;
      }
      case 'rinse':
        this.sound.playRinseSplash();
        this.firstPersonRig.triggerPour(0xd2ebf8, 0.42);
        break;
      case 'panel':
        this.sound.playBrassBell();
        break;
      case 'error':
        this.sound.playInvalidAction();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
        break;
    }

    if (result.xpReward && result.xpReward > 0) {
      this.gameManager.progression.addXp(result.xpReward, result.message);
    }

    if (result.openStationPanel) {
      this.callbacks.onInteractStation(result.openStationPanel);
    } else {
      this.gameManager.events.publish('notification', {
        message: result.message,
        tone: result.ok ? 'success' : 'warning',
      });
    }

    this.syncPhysicalPropsImmediate();
    this.raycastCooldown = 0;
    this.lastPromptSignature = '__force_refresh__';
    this.updateCenterRaycast(0.1);
  }

  private updateCachedCanvasRect(): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.canvasRect = {
      left: rect.left,
      top: rect.top,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
    };
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.updateCachedCanvasRect();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (e.code === 'Escape') {
        (e.target as HTMLElement).blur();
      } else {
        return;
      }
    }

    const state = this.gameManager.getState();

    if (state === 'MainMenu' && !this.modalBlocking && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.callbacks.onStartFromTitle();
      return;
    }

    if (e.code === 'Escape' || (e.code === 'KeyP' && (state === 'Paused' || !this.modalBlocking))) {
      if (e.code === 'Escape' && this.construction?.getBuildModeState().active) {
        e.preventDefault();
        this.construction.exitBuildMode();
        this.expansionVisuals.updateBuildGhost(false, 0, 0, 1, 1, 0, false);
        this.callbacks.onBuildPreviewChange?.(null);
        this.lastBuildPreviewSig = '';
        return;
      }
      // Pressing Escape while Pointer Lock was active without a modal only releases the cursor cleanly without jarring pause
      if (e.code === 'Escape' && !this.modalBlocking && performance.now() - this.pointerLockExitTime < 220) {
        e.preventDefault();
        return;
      }
      if (state === 'Playing' || state === 'Paused') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (this.modalBlocking) return;

    if (e.code === 'KeyH' && !e.repeat) {
      e.preventDefault();
      this.callbacks.onToggleTutorial?.();
      return;
    }

    if (e.code === 'KeyR' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      if (this.construction?.getBuildModeState().active) {
        this.construction.rotateBuildPreview();
        this.sound.playWoodTap();
        return;
      }
      this.callbacks.onToggleRecipeBook();
      return;
    }

    if (e.code === 'KeyG' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleSupplyStore?.();
      return;
    }

    if (e.code === 'KeyB' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleFinanceDashboard?.();
      return;
    }

    if (e.code === 'KeyT' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleStaffModal?.();
      return;
    }

    if (e.code === 'KeyC' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleBuildModal?.();
      return;
    }

    if (e.code === 'KeyV' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleReviewsModal?.();
      return;
    }

    if (e.code === 'KeyO' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleDeliveryModal?.();
      return;
    }

    if (e.code === 'KeyN' && !e.repeat && state === 'Playing') {
      e.preventDefault();
      this.callbacks.onToggleCityModal?.();
      return;
    }

    if (e.code === 'KeyL' && !e.repeat && state === 'Playing' && !this.modalBlocking) {
      e.preventDefault();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      } else {
        this.requestMouseLookLock();
      }
      return;
    }

    if (state !== 'Playing' || this.modalBlocking) return;

    if (e.code === 'KeyE' && !e.repeat) {
      e.preventDefault();
      this.triggerFocusedAction('primary');
      return;
    }

    if (e.code === 'KeyF' && !e.repeat) {
      e.preventDefault();
      if (this.focusedFightTarget || (!this.focusedHandle && !this.focusedCustomerId && !this.focusedPlacedEqId && !this.interaction.getHeldItem())) {
        this.triggerPunchAttack();
        return;
      }
      this.triggerFocusedAction('secondary');
      return;
    }

    if (e.code === 'KeyJ' && !e.repeat) {
      e.preventDefault();
      this.triggerPunchAttack();
      return;
    }

    if (e.code === 'Space' && !e.repeat && !this.vehicleSystem.isDriving()) {
      e.preventDefault();
      if (this.seatedInTheatreTier !== null) {
        this.standUpFromTheatre();
      } else {
        this.triggerJump();
      }
      return;
    }

    if (e.code === 'KeyZ' && !e.repeat && state === 'Playing' && this.vehicleSystem.isDriving()) {
      e.preventDefault();
      this.toggleDrivingCamera();
      return;
    }

    if (e.code === 'KeyT' && !e.repeat && state === 'Playing' && this.vehicleSystem.isDriving()) {
      e.preventDefault();
      this.toggleEmergencyDuty();
      return;
    }

    if (e.code === 'KeyK' && !e.repeat && state === 'Playing' && !this.vehicleSystem.isDriving()) {
      e.preventDefault();
      this.callPolice100();
      return;
    }

    if (e.code === 'KeyX' && !e.repeat && state === 'Playing' && this.vehicleSystem.isDriving()) {
      e.preventDefault();
      this.triggerVehicleHorn();
      return;
    }

    if (
      e.code === 'KeyO' &&
      !e.repeat &&
      state === 'Playing' &&
      (this.vehicleSystem.isDriving() || this.focusedVehicleId)
    ) {
      e.preventDefault();
      this.toggleVehicleDoors();
      return;
    }

    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ShiftLeft' ||
      e.code === 'ShiftRight' ||
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'KeyQ'
    ) {
      this.keysHeld.add(e.code);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private readonly onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.isDraggingLook = false;
    this.lastHoverMouseX = null;
    this.lastHoverMouseY = null;
    this.hoverEdgeTurn = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.firstPersonRig.setBlocking(false);
    this.policeAndMedical.setPlayerBlocking(false);
    this.renderer.domElement.style.cursor = 'default';
  };

  private readonly onPointerLeave = (): void => {
    this.lastHoverMouseX = null;
    this.lastHoverMouseY = null;
    this.hoverEdgeTurn = 0;
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    if (this.gameManager.getState() === 'Playing' && !this.modalBlocking) {
      e.preventDefault();
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;
    if (e.button !== 0 && e.button !== 2) return;

    this.dragButton = e.button;

    // Clicking the 3D game viewport automatically locks the mouse into 360° look (standard Windows 3D game cursor)
    if (e.pointerType !== 'touch') {
      const alreadyLocked = document.pointerLockElement === this.renderer.domElement;
      this.lockedOnPointerDown = alreadyLocked;
      this.lockRequestedOnPointerDown = !alreadyLocked;
      if (!alreadyLocked) {
        this.requestMouseLookLock();
      }
      if (
        e.button === 2 &&
        !this.vehicleSystem.isDriving() &&
        !this.interaction.getHeldItem() &&
        !this.focusedHasSecondary
      ) {
        this.firstPersonRig.setBlocking(true);
        this.policeAndMedical.setPlayerBlocking(true);
      }
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.pointerTravelPx = 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.isDraggingLook = true;
      this.renderer.domElement.style.cursor =
        document.pointerLockElement === this.renderer.domElement ? 'none' : 'default';
      if (!alreadyLocked && document.pointerLockElement !== this.renderer.domElement) {
        try {
          this.renderer.domElement.setPointerCapture?.(e.pointerId);
        } catch {
          // Safe fallback if pointer capture is unsupported
        }
      }
      return;
    }

    this.isDraggingLook = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerTravelPx = 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.gameManager.getState() !== 'Playing' || this.modalBlocking) return;

    // 1. Optional Native Hardware Pointer Lock ([L] key): infinite 360-degree FPS look with Chromium spike filtering
    if (document.pointerLockElement === this.renderer.domElement) {
      const clamped = clampMouseLookDelta(e.movementX, e.movementY, 95);
      const next = applyMouseLookDelta(
        { yaw: this.targetYaw, pitch: this.targetPitch },
        clamped.dx,
        clamped.dy,
        0.0024,
      );
      this.targetYaw = next.yaw;
      this.targetPitch = next.pitch;
      this.hoverEdgeTurn = 0;
      if (Math.abs(clamped.dx) + Math.abs(clamped.dy) > 1.2) {
        this.lastDriveMouseLookMs = performance.now();
      }
      return;
    }

    // 2. Normal Free-Cursor Browser Mode: camera ONLY rotates while holding mouse button to drag-look
    //    so casual cursor movement toward HUD, Minimap, or browser chrome never spins the view!
    if (e.pointerType === 'mouse') {
      this.hoverEdgeTurn = 0;
      this.lastHoverMouseX = null;
      this.lastHoverMouseY = null;
      if (!this.isDraggingLook) {
        return;
      }
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.pointerTravelPx += Math.hypot(dx, dy);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const clamped = clampMouseLookDelta(dx, dy, 95);
      const next = applyMouseLookDelta(
        { yaw: this.targetYaw, pitch: this.targetPitch },
        clamped.dx,
        clamped.dy,
        0.0042,
      );
      this.targetYaw = next.yaw;
      this.targetPitch = next.pitch;
      if (Math.abs(clamped.dx) + Math.abs(clamped.dy) > 1.0) {
        this.lastDriveMouseLookMs = performance.now();
      }
      return;
    }

    if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.pointerTravelPx += Math.hypot(dx, dy);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const clamped = clampMouseLookDelta(dx, dy, 110);
      const next = applyMouseLookDelta(
        { yaw: this.targetYaw, pitch: this.targetPitch },
        clamped.dx,
        clamped.dy,
        0.0044,
      );
      this.targetYaw = next.yaw;
      this.targetPitch = next.pitch;
    }
  };

  private readonly onPointerCancel = (e: PointerEvent): void => {
    this.isDraggingLook = false;
    this.lockRequestedOnPointerDown = false;
    this.firstPersonRig.setBlocking(false);
    this.policeAndMedical.setPlayerBlocking(false);
    this.renderer.domElement.style.cursor =
      document.pointerLockElement === this.renderer.domElement ? 'none' : 'default';
    try {
      if (this.renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe no-op
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.firstPersonRig.setBlocking(false);
      this.policeAndMedical.setPlayerBlocking(false);
    }
    const wasDragging = this.isDraggingLook;
    const buttonUsed = this.dragButton;
    const wasLockedOnDown = this.lockedOnPointerDown;
    const lockRequestedOnDown = this.lockRequestedOnPointerDown;
    this.isDraggingLook = false;
    this.lockRequestedOnPointerDown = false;
    const isLockedNow = document.pointerLockElement === this.renderer.domElement;
    this.renderer.domElement.style.cursor = isLockedNow ? 'none' : 'default';
    try {
      if (this.renderer.domElement.hasPointerCapture?.(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe no-op
    }

    const isQuickClick =
      this.pointerTravelPx < 10 &&
      Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) < 10;

    // If this click just engaged Windows-style pointer lock from free-cursor mode, consume it cleanly without misfiring a punch
    if (lockRequestedOnDown && isLockedNow) {
      return;
    }

    if (
      !wasDragging ||
      e.pointerType === 'touch' ||
      this.gameManager.getState() !== 'Playing' ||
      this.modalBlocking
    ) {
      return;
    }

    // Right-click quick tap triggers secondary action cleanly
    if (buttonUsed === 2 && isQuickClick) {
      this.triggerFocusedAction('secondary');
      return;
    }

    if (buttonUsed !== 0) return;

    // While driving, left-click drags look without ejecting the driver
    if (this.vehicleSystem.isDriving()) return;

    const isShutterTarget = this.focusedHandle?.ref.kind === 'shop_shutter';
    if (wasLockedOnDown || isLockedNow || isQuickClick) {
      if (this.focusedFightTarget && !this.interaction.getHeldItem()) {
        this.triggerPunchAttack();
      } else if (
        !this.focusedHandle &&
        !this.focusedCustomerId &&
        !this.focusedVehicleId &&
        !this.focusedOtherShopId &&
        !this.focusedHouseDoorKey &&
        !this.focusedHouseBedKey &&
        !this.focusedLandmarkDoorKey &&
        !this.focusedCivicDoorKey &&
        !this.focusedHospitalReceptionId &&
        !this.focusedHospitalBedId &&
        !this.focusedPoliceDesk &&
        !this.focusedAtmId &&
        !this.focusedBusStopId &&
        !this.focusedLiftInfo &&
        !this.focusedRtoCounter &&
        !this.focusedTheatreDoor &&
        !this.focusedTheatreTicket &&
        !this.focusedTheatreSeatTier &&
        !this.focusedBranchActionKey &&
        !this.focusedPlacedEqId &&
        !this.interaction.getHeldItem() &&
        wasLockedOnDown
      ) {
        this.triggerPunchAttack();
      } else if (isShutterTarget || !this.focusedHasSecondary) {
        this.triggerFocusedAction('primary');
      } else {
        this.triggerFocusedAction('secondary');
      }
    }
  };

  private readonly onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked) {
      this.pointerLockExitTime = performance.now();
      this.lastHoverMouseX = null;
      this.lastHoverMouseY = null;
      this.hoverEdgeTurn = 0;
      this.isDraggingLook = false;
    }
    this.renderer.domElement.style.cursor = locked ? 'none' : 'default';
    this.callbacks.onPointerLockChange(locked);
  };

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private readonly onContextRestored = (): void => {
    if (!this.disposed) {
      this.lastTimestamp = performance.now();
      this.scheduleNextTick();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 24);
        }
      };
      this.frameId = window.setTimeout(poll, 4);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private updateFpsGovernor(rawDtSec: number): void {
    const clampedMs = Math.max(4, Math.min(110, rawDtSec * 1000));
    this.avgFrameMs = this.avgFrameMs * 0.9 + clampedMs * 0.1;

    // Guarantee >= 30-35 FPS across ALL graphics presets via progressive dynamic load trimming
    if (this.avgFrameMs > 30.5) {
      this.highFpsDurationSec = 0;
      this.lowFpsDurationSec += Math.min(0.1, rawDtSec);
      if (this.lowFpsDurationSec > 0.75 && this.fpsScaleLevel < 2) {
        this.fpsScaleLevel = (this.fpsScaleLevel + 1) as 0 | 1 | 2;
        this.lowFpsDurationSec = 0;
        const baseDpr = Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio);
        const scaledDpr = this.fpsScaleLevel === 1 ? Math.min(1.0, baseDpr) : Math.min(0.85, baseDpr);
        this.renderer.setPixelRatio(scaledDpr);
        const pedCap =
          this.fpsScaleLevel === 1
            ? Math.max(16, Math.round(this.qualityProfile.maxPedestrians * 0.7))
            : Math.max(12, Math.round(this.qualityProfile.maxPedestrians * 0.45));
        this.ambientPedestrianSystem.setMaxPedestrians(pedCap);
      }
    } else if (this.avgFrameMs < 22.0 && this.fpsScaleLevel > 0) {
      this.lowFpsDurationSec = 0;
      this.highFpsDurationSec += Math.min(0.1, rawDtSec);
      if (this.highFpsDurationSec > 2.6) {
        this.fpsScaleLevel = (this.fpsScaleLevel - 1) as 0 | 1 | 2;
        this.highFpsDurationSec = 0;
        const baseDpr = Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio);
        const scaledDpr = this.fpsScaleLevel === 1 ? Math.min(1.0, baseDpr) : baseDpr;
        this.renderer.setPixelRatio(scaledDpr);
        const pedCap =
          this.fpsScaleLevel === 1
            ? Math.max(16, Math.round(this.qualityProfile.maxPedestrians * 0.7))
            : this.qualityProfile.maxPedestrians;
        this.ambientPedestrianSystem.setMaxPedestrians(pedCap);
      }
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    this.frameCounter += 1;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const moveDt = Math.min(Math.max(rawDt, 0.001), 0.16);
    const wallDt = Math.min(Math.max(rawDt, 0.001), 0.5);

    const state = this.gameManager.getState();
    if (state === 'Playing') {
      this.updateFpsGovernor(rawDt);
    }

    if (state === 'Playing') {
      const shopOpened = this.interaction.isShopShutterOpen();
      const shopClosedForNight = this.gameManager.isShopClosedForNight();

      // Day clock, utilities, customers, staff, and online orders begin once the player opens the rolling shop shutter
      if (shopOpened) {
        this.gameManager.update(dt);
        const eqState = this.interaction.getEquipmentState();
        this.gameManager.economy.accrueUtilities(dt, {
          stoveFlameLevel: eqState.flameLevel,
          shopOpen: this.gameManager.time.getSnapshot().isShopOpen,
          fridgeOpen: this.interaction.isDoorOpen('fridge_door'),
        });
      }

      this.nightUiCooldown -= dt;
      if (this.nightUiCooldown <= 0) {
        this.nightUiCooldown = 0.25;
        const home = getPlayerHomeSpec();
        const homeDist = Math.round(Math.hypot(this.playerPos.x - home.x, this.playerPos.z - home.z));
        const nightSig = `${shopClosedForNight}|${shopClosedForNight ? homeDist : -1}`;
        if (nightSig !== this.lastNightSig) {
          this.lastNightSig = nightSig;
          this.callbacks.onShopNightStatusChange?.({
            closedForNight: shopClosedForNight,
            homeDistanceM: homeDist,
          });
        }
      }

      const cooking = this.interaction.getCookingSystem();
      if (cooking) {
        const cookSpeedMult = this.construction?.getGameplayBonuses().cookSpeedMultiplier ?? 1;
        const events = shopOpened ? cooking.update(dt * cookSpeedMult) : { overflowedNow: false, burntNow: false };
        if (events.overflowedNow) {
          this.sound.playOverflowSizzle();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
        }
        if (events.burntNow) {
          this.sound.playBurnAlert();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
          this.gameManager.events.publish('notification', {
            message: 'Batch burnt! Turn off stove and rinse the Copper Patila at the Basin.',
            tone: 'warning',
          });
        }
        this.cookingUiCooldown -= dt;
        if (this.cookingUiCooldown <= 0) {
          this.cookingUiCooldown = 0.22;
          const frontRecipeId =
            this.interaction.getCustomerSystem()?.getFrontWaitingCustomer()?.order?.recipeId ??
            this.interaction.getCustomerSystem()?.getActiveOrders()?.[0]?.recipeId ??
            null;
          const snap = cooking.getVesselSnapshot(frontRecipeId);
          const patilaVisual = this.world.holdableProps.get('item_copper_patila');
          if (patilaVisual?.liquidMesh) {
            const hasLiquid = snap.totalLiquidUnits > 0 || snap.ingredientCount > 0;
            patilaVisual.liquidMesh.visible = hasLiquid;
            this.world.patilaLiquidBodyMesh.visible = hasLiquid;
            if (hasLiquid) {
              (patilaVisual.liquidMesh.material as THREE.MeshStandardMaterial).color.set(snap.liquidColorHex);
              const boilIntensity =
                snap.temperatureC >= 82 && snap.stage !== 'Burnt'
                  ? Math.min(1, (snap.temperatureC - 82) / 18)
                  : 0;
              const baseDepth = 0.026 + Math.min(0.076, snap.totalLiquidUnits * 0.045);
              const milkRise = (snap.ingredients['fresh_milk'] ?? 0) > 0 ? boilIntensity * 0.018 : boilIntensity * 0.006;
              const depth = Math.min(0.125, baseDepth + milkRise);
              this.world.patilaLiquidBodyMesh.scale.set(1, depth, 1);
              patilaVisual.liquidMesh.position.y = 0.015 + depth;
            }
          }
          const order = cooking.getCurrentOrder();
          const cookSig = `${snap.stage}|${Math.round(snap.temperatureC)}|${Math.round(snap.boilProgress * 100)}|${Math.round(snap.overflowMeter)}|${Math.round(snap.burnMeter)}|${snap.ingredientCount}|${snap.mortarCount}|${snap.ladleStirCount}|${snap.activeBrewStep}|${snap.matchedRecipeId ?? ''}|${order.recipeId}`;
          if (cookSig !== this.lastCookingSig) {
            this.lastCookingSig = cookSig;
            this.callbacks.onCookingChange(snap, order);
          }
          const customers = this.interaction.getCustomerSystem();
          if (customers) {
            const activeOrders = customers.getActiveOrders();
            const served = customers.getStats().servedToday;
            let ordersSig = `${served}|${activeOrders.length}`;
            for (let i = 0; i < activeOrders.length; i++) {
              const o = activeOrders[i];
              ordersSig += `|${o.orderId}:${Math.round(o.patienceRatio * 20)}`;
            }
            if (ordersSig !== this.lastOrdersSig) {
              this.lastOrdersSig = ordersSig;
              this.callbacks.onOrdersChange(activeOrders, served);
            }
          }
        }
      }
      const customers = this.interaction.getCustomerSystem();
      if (customers && (shopOpened || shopClosedForNight)) {
        const custEvents = customers.update(dt);
        if (custEvents.newArrivals.length > 0) {
          const arrival = custEvents.newArrivals[0];
          this.sound.playBrassBell();
          this.gameManager.events.publish('notification', {
            message: `${arrival.name} entered and ordered ${arrival.order?.recipeName ?? 'Chai'}`,
            tone: 'info',
          });
        }
        if (custEvents.angryDepartures.length > 0) {
          const angry = custEvents.angryDepartures[0];
          this.sound.playInvalidAction();
          this.gameManager.events.publish('notification', {
            message: `${angry.customerName} left tired of waiting for ${angry.recipeName}! (-Reputation)`,
            tone: 'warning',
          });
        }
        if (this.employees && custEvents.finishedSipSpots.length > 0) {
          for (const spot of custEvents.finishedSipSpots) {
            this.employees.spawnDirtyMess(spot.x, spot.z, spot.label);
          }
        }
        if (custEvents.queueUpdated) {
          this.lastOrdersSig = '__force__';
          this.callbacks.onOrdersChange(customers.getActiveOrders(), customers.getStats().servedToday);
        }
      }
      if (this.employees) {
        if (shopOpened || shopClosedForNight) {
          const empEvents = this.employees.update(dt);
          if (empEvents.completedJobs.length > 0) {
            const job = empEvents.completedJobs[0];
            if (job.role === 'Server' || job.role === 'Cashier' || job.role === 'DeliveryRider') {
              this.sound.playCoinClink();
            }
            this.gameManager.events.publish('notification', {
              message: `${job.employeeName}: ${job.summary}`,
              tone: 'success',
            });
          }
          if (empEvents.ordersChanged && customers) {
            this.lastOrdersSig = '__force__';
            this.callbacks.onOrdersChange(customers.getActiveOrders(), customers.getStats().servedToday);
          }
        }
        this.employeeVisuals.sync(
          this.employees.getEmployees('central_market'),
          this.employees.getDirtyMesses(),
          this.employees.getReadyTrayDrinks(),
          now * 0.001,
          this.qualityProfile,
        );
        this.staffUiCooldown -= dt;
        if (this.staffUiCooldown <= 0) {
          this.staffUiCooldown = 0.5;
          const count = this.employees.getEmployees().length;
          const clean = Math.round(this.employees.getCleanliness());
          const staffSig = `${count}|${clean}`;
          if (staffSig !== this.lastStaffSig) {
            this.lastStaffSig = staffSig;
            this.callbacks.onStaffChange?.(count, clean);
          }
        }
      }
      if (this.supplyChain) {
        const supplyEvents = this.supplyChain.update(dt);
        if (supplyEvents.deliveredOrders.length > 0) {
          this.sound.playDeliveryHorn();
          this.syncShelfStockVisuals();
          const alerts = this.supplyChain.getShortageAlerts().length;
          const pending = this.supplyChain.getPendingDeliveries().length;
          this.lastSupplySig = `${alerts}|${pending}`;
          this.callbacks.onSupplyChange?.(alerts, pending);
        }
        this.supplyUiCooldown -= dt;
        if (this.supplyUiCooldown <= 0) {
          this.supplyUiCooldown = 0.5;
          const alerts = this.supplyChain.getShortageAlerts().length;
          const pending = this.supplyChain.getPendingDeliveries().length;
          const supplySig = `${alerts}|${pending}`;
          if (supplySig !== this.lastSupplySig) {
            this.lastSupplySig = supplySig;
            this.callbacks.onSupplyChange?.(alerts, pending);
          }
        }
      }
      if (this.construction) {
        const buildEv = this.construction.update(dt);
        if (buildEv.newlyBrokenNames.length > 0) {
          this.sound.playInvalidAction();
          this.gameManager.events.publish('notification', {
            message: `${buildEv.newlyBrokenNames[0]} broke down! Repair it in Build [C].`,
            tone: 'warning',
          });
        }
        this.expansionVisuals.syncBranding(
          this.construction.getBranding(),
          this.construction.getCurrentTier().index,
        );
        this.expansionVisuals.syncPlacedEquipment(this.construction, now * 0.001);
        this.gameManager.inventory.setExtraCapacityBonus(
          this.construction.getGameplayBonuses().storageCapacityBonus,
        );
        this.updateConstructionGhost();
      }
      if (this.onlineDelivery) {
        if (shopOpened) {
          const bonuses = this.construction?.getGameplayBonuses();
          const cleanliness = Math.min(
            100,
            (this.employees?.getCleanliness() ?? 88) + (bonuses?.cleanlinessBonus ?? 0),
          );
          const district = this.cityWorld?.getActiveDistrict();
          const weather = this.cityWorld?.getWeather();
          const odEv = this.onlineDelivery.update(dt, {
            cleanliness,
            staffBehavior: 86,
            districtDemandMult:
              (district?.onlineDemandMultiplier ?? 1) * (weather?.hotChaiDemandMultiplier ?? 1),
          });
          if (odEv.newIncoming) {
            this.sound.playBrassBell();
            this.gameManager.events.publish('notification', {
              message: `KovaiBite Order ${odEv.newIncoming.id}: ${odEv.newIncoming.quantity}x ${odEv.newIncoming.recipeName} (${odEv.newIncoming.destination.name}) — press O`,
              tone: 'info',
            });
          }
          if (odEv.completedOrders.length > 0) {
            const done = odEv.completedOrders[0];
            this.sound.playCoinClink();
            this.cityWorld?.recordBranchSale(done.netPayout, this.reputation?.getAverageStars() ?? 4.5);
            this.gameManager.events.publish('notification', {
              message: `KovaiBite ${done.id} delivered by ${done.assignedRiderName ?? 'Rider'} · ${done.ratingStars ?? 4.7}★!`,
              tone: 'success',
            });
          }
        }
        this.expansionVisuals.syncRiders(this.onlineDelivery.getRiders());
      }
      if (this.cityWorld) {
        const cityEv = this.cityWorld.update(dt);
        if (cityEv.weatherChanged) {
          const w = this.cityWorld.getWeather();
          this.gameManager.events.publish('notification', {
            message: `Kovai Nagar Weather: ${w.label} (${w.temperatureC}°C)`,
            tone: 'info',
          });
        }
        this.expansionVisuals.syncDistrict(this.cityWorld.getActiveDistrict());
      }
      this.expansionUiCooldown -= dt;
      if (this.expansionUiCooldown <= 0) {
        this.expansionUiCooldown = 0.6;
        const onlineCount = this.onlineDelivery?.getActiveOrderCount() ?? 0;
        const weatherLbl = this.cityWorld?.getWeather().label ?? 'Palakkad Gap Breeze';
        const distName = this.cityWorld?.getActiveDistrict().name ?? 'Central Market';
        const expSig = `${onlineCount}|${weatherLbl}|${distName}`;
        if (expSig !== this.lastExpansionSig) {
          this.lastExpansionSig = expSig;
          this.callbacks.onExpansionTick?.(onlineCount, weatherLbl, distName);
        }
      }

      // Update real neighborhood shops, shop owners & roaming pedestrians
      this.otherShopsSystem.update(dt);
      this.otherShopsVisuals.sync(
        this.otherShopsSystem,
        this.focusedOtherShopId,
        this.playerPos.x,
        this.playerPos.z,
        now * 0.001,
        this.qualityProfile,
      );

      // Update ambient pedestrians with live traffic obstacle & intersection signal awareness
      const simTimeSec = now * 0.001;
      this.punchCooldown = Math.max(0, this.punchCooldown - moveDt);
      const isDriving = this.vehicleSystem.isDriving();
      const allVehicles = this.vehicleSystem.getAllVehicles();
      this.trafficObstacleScratch.length = 0;
      for (let i = 0; i < allVehicles.length; i++) {
        const veh = allVehicles[i];
        this.trafficObstacleScratch.push({
          x: veh.x,
          z: veh.z,
          yaw: veh.yaw,
          kind: veh.kind,
          speed: veh.speed,
        });
      }
      this.ambientPedestrianSystem.updateWithTraffic(
        dt,
        this.playerPos.x,
        this.playerPos.z,
        this.playerYaw,
        {
          simTimeSec,
          vehicles: this.trafficObstacleScratch,
        },
      );
      const pedSnapshots = this.ambientPedestrianSystem.getSnapshots();

      // Update ALL drivable vehicles (parked, multi-route intersection traffic, & player-driven)
      const throttle =
        (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0) +
        this.virtualMoveY;
      const steer =
        (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
        (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) +
        this.virtualMoveX;

      this.pedObstacleScratch.length = 0;
      for (let i = 0; i < pedSnapshots.length; i++) {
        const ps = pedSnapshots[i];
        if (ps.state === 'injured') continue;
        this.pedObstacleScratch.push({ id: ps.id, x: ps.x, z: ps.z });
      }
      this.vehicleSystem.update(
        moveDt,
        isDriving && !this.modalBlocking
          ? {
              throttle,
              steer,
              brake: this.keysHeld.has('Space'),
              boost: this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'),
              dt: moveDt,
            }
          : null,
        {
          bounds: OPEN_WORLD_BOUNDS,
          colliders: this.staticColliders,
          isBlockedAt: (x, z, r) => this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r),
          sampleGroundY: (x, z) =>
            getOpenWorldElevationAt(x, z, (wx, wz) => this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz)),
          simTimeSec,
          pedestrians: this.pedObstacleScratch,
        },
      );

      // Process Vehicle Accidents -> Injure pedestrian + dispatch 108 Ambulance + alert Patrol Police
      const accidents = this.vehicleSystem.consumeAccidentEvents();
      for (const acc of accidents) {
        let hitInfo:
          | { name: string; source: 'ambient' | 'citizen'; shirtColor?: number; skinTone?: number; seed?: number }
          | undefined;
        if (acc.hitPedestrianId) {
          const ag = this.ambientPedestrianSystem.getAgentById(acc.hitPedestrianId);
          if (ag) {
            ag.state = 'injured';
            ag.speed = 0;
            hitInfo = {
              name: ag.routineRole.replace('_', ' '),
              source: 'ambient',
              shirtColor: ag.shirtColor,
              skinTone: ag.skinTone,
              seed: ag.seed,
            };
          }
        }
        const activeVehAcc = this.vehicleSystem.getActiveVehicle();
        const licCheck = this.rtoSystem.evaluateComplianceOnStop(activeVehAcc?.kind ?? 'tvs_xl100', true);
        const resAcc = this.policeAndMedical.registerAccident(
          acc,
          this.playerPos.x,
          this.playerPos.z,
          hitInfo,
          this.vehicleSystem,
          licCheck,
        );
        this.sound.playPunchHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
        this.ambientPedestrianSystem.triggerFleeAt(acc.x, acc.z, 14);
        if (resAcc.policeAlerted) {
          this.sound.playPoliceWhistle();
        }
        this.gameManager.events.publish('notification', {
          message: resAcc.ambulanceDispatched
            ? 'Road Accident! 108 Ambulance & Kovai Police responding!'
            : 'Road Collision! Kovai Police Patrol alerted!',
          tone: 'warning',
        });
      }

      // Update Police Patrols, Fighting NPCs, Hospital Wards & Jail Countdown
      const pmEv = this.policeAndMedical.update(
        moveDt,
        this.playerPos.x,
        this.playerPos.z,
        isDriving,
        this.vehicleSystem,
      );
      if (pmEv.policeWhistleTriggered) {
        this.sound.playPoliceWhistle();
      }
      if (pmEv.encounterOpened) {
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.callbacks.onPoliceEncounter?.(pmEv.encounterOpened);
      }
      if (pmEv.playerDamagedAmount > 0) {
        this.sound.playPunchHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.24);
        this.callbacks.onPlayerHealthChange?.(this.policeAndMedical.getPlayerHp(), true);
      } else {
        const hpNow = this.policeAndMedical.getPlayerHp();
        if (hpNow !== this.lastHealthReported) {
          this.lastHealthReported = hpNow;
          this.callbacks.onPlayerHealthChange?.(hpNow, false);
        }
      }
      if (pmEv.playerHospitalized) {
        const nearHosp = this.policeAndMedical.findNearestHospital(this.playerPos.x, this.playerPos.z);
        this.playerPos.set(nearHosp.receptionPos.x, EYE_HEIGHT + 0.08, nearHosp.receptionPos.z);
        this.playerGroundY = 0.08;
        this.sound.playSirenChirp();
        this.callbacks.onPlayerHealthChange?.(100, false);
        this.gameManager.events.publish('notification', {
          message: `Knocked out! 108 Ambulance admitted you to ${nearHosp.name} and restored your health.`,
          tone: 'warning',
        });
      }
      if (pmEv.patientAdmitted) {
        this.sound.playBrassBell();
        this.gameManager.events.publish('notification', {
          message: `108 Ambulance admitted ${pmEv.patientAdmitted.patientName} to ${pmEv.patientAdmitted.hospitalName} (${pmEv.patientAdmitted.bedLabel}).`,
          tone: 'info',
        });
      }
      if (pmEv.jailReleased) {
        const rel = this.policeAndMedical.serveJailSentenceFast();
        this.playerPos.set(rel.releasePos.x, EYE_HEIGHT + 0.08, rel.releasePos.z);
        this.playerGroundY = 0.08;
        this.sound.playDoorSwing(true);
        this.gameManager.events.publish('notification', {
          message: 'Jail sentence complete! You are released from B-2 Kovai Police Station.',
          tone: 'info',
        });
      }
      if (pmEv.rowdySpawned) {
        this.sound.playPoliceWhistle();
        this.gameManager.events.publish('notification', {
          message: `${pmEv.rowdySpawned.name} is creating a scene outside Chai Adda! Fight back [Click/F] or Dial 100 [K]!`,
          tone: 'warning',
        });
      }
      const activeVehNow = this.vehicleSystem.getActiveVehicle();
      if (activeVehNow) {
        const trackRes = this.rtoSystem.updateTrackTest(moveDt, activeVehNow.x, activeVehNow.z);
        if (trackRes.message) {
          if (trackRes.passed) {
            this.sound.playBrassBell();
            this.sound.playCoinClink();
          } else {
            this.sound.playPoliceWhistle();
          }
          this.gameManager.events.publish('notification', {
            message: trackRes.message,
            tone: trackRes.completed ? (trackRes.passed ? 'success' : 'warning') : 'info',
          });
        }
      }
      const rtoSnapNow = this.rtoSystem.getSnapshot();
      const tt = rtoSnapNow.activeTrackTest;
      this.civicFacilities.updateRtoTrackMarker(Boolean(tt), tt?.targetX ?? 0, tt?.targetZ ?? 0, simTimeSec);
      const rtoSig = `${rtoSnapNow.hasLlr}|${rtoSnapNow.hasPermanentDl}|${tt?.checkpointIdx ?? -1}|${tt?.coneHits ?? 0}`;
      if (rtoSig !== this.lastRtoSig) {
        this.lastRtoSig = rtoSig;
        this.callbacks.onRtoStateChange?.(rtoSnapNow);
      }
      const autoShow = this.theatreSystem.syncScheduledShow(this.gameManager.time.getSnapshot().minuteOfDay);
      if (autoShow.changed) {
        this.callbacks.onTheatreStateChange?.(autoShow.snapshot);
        this.gameManager.events.publish('notification', {
          message: `Kaveri Cinemas Showtime Changed: "${autoShow.snapshot.movie.title}" (${autoShow.snapshot.activeShowSlotLabel}) now playing!`,
          tone: 'info',
        });
        this.lastPromptSignature = '__force_refresh__';
      }
      this.theatreVisuals.update(
        dt,
        simTimeSec,
        this.playerPos.x,
        this.playerPos.z,
        this.theatreSystem.getSnapshot(),
        true,
        this.sound.isMuted(),
        this.seatedInTheatreTier !== null,
      );
      const dutyEv = this.emergencyMissions.update(
        moveDt,
        this.playerPos.x,
        this.playerPos.z,
        activeVehNow?.speed ?? 0,
        activeVehNow?.kind ?? null,
        this.policeAndMedical,
      );
      if (dutyEv.phaseAnnouncement) {
        this.sound.playSirenChirp();
        this.gameManager.events.publish('notification', { message: dutyEv.phaseAnnouncement, tone: 'info' });
      }
      if (dutyEv.completedMessage) {
        this.sound.playBrassBell();
        this.sound.playCoinClink();
        this.gameManager.events.publish('notification', { message: dutyEv.completedMessage, tone: 'success' });
      }
      const dutyHud = this.emergencyMissions.getHudState(this.playerPos.x, this.playerPos.z);
      const dutySig = `${dutyHud.dutyActive}|${dutyHud.phase}|${dutyHud.distanceM}|${dutyHud.missionsCompleted}`;
      if (dutySig !== this.lastDutySig) {
        this.lastDutySig = dutySig;
        this.callbacks.onEmergencyDutyChange?.(dutyHud.dutyActive ? dutyHud : null);
      }
      if (dutyHud.dutyActive && dutyHud.phase !== null) {
        this.dutyBeaconGroup.visible = true;
        this.dutyBeaconGroup.position.set(dutyHud.targetX, 0, dutyHud.targetZ);
        this.dutyBeaconMat?.color.setHex(dutyHud.dutyKind === 'ambulance' ? 0xff3b3b : 0x3b82f6);
      } else {
        this.dutyBeaconGroup.visible = false;
      }
      this.radarUiCooldown -= dt;
      if (this.radarUiCooldown <= 0) {
        this.radarUiCooldown = 0.2;
        this.callbacks.onRadarUpdate?.(this.policeAndMedical.getRadarBlips(this.vehicleSystem));
      }
      const festNow = this.cityWorld?.getFestivalState(this.gameManager.time.getSnapshot().day);
      const fSig = festNow ? `${festNow.isFestival}|${festNow.name}` : '0|';
      if (fSig !== this.lastFestivalSig) {
        this.lastFestivalSig = fSig;
        if (festNow) {
          this.callbacks.onFestivalChange?.({ isFestival: festNow.isFestival, name: festNow.name });
        }
      }
      // Check Police Jeep Arrest Escort progression (pickup -> board jeep -> drive to station -> B-2 Jail Lockup)
      const escortEvents = this.vehicleSystem.consumePoliceEscortEvents();
      for (const escEv of escortEvents) {
        if (escEv.type === 'boarded') {
          this.policeAndMedical.advancePoliceCustodyPhase('jeep_transit');
          this.sound.playDoorSwing(false);
          this.sound.playSirenChirp();
          this.playerYaw = escEv.yaw;
          this.targetYaw = escEv.yaw;
          this.lastEscortJeepYaw = escEv.yaw;
          this.gameManager.events.publish('notification', {
            message: 'Put inside TN-38 Police Patrol Jeep — heading to B-2 RS Puram Lockup!',
            tone: 'warning',
          });
        } else if (escEv.type === 'arrived_station') {
          this.policeAndMedical.advancePoliceCustodyPhase('in_cell');
          this.sound.playDoorSwing(false);
          const cell = INDIAN_POLICE_STATION.jailCellPos;
          this.playerPos.set(cell.x, EYE_HEIGHT + POLICE_STATION_FLOOR_Y, cell.z);
          this.playerGroundY = POLICE_STATION_FLOOR_Y;
          this.playerYaw = cell.yaw;
          this.targetYaw = cell.yaw;
          this.playerPitch = 0;
          this.targetPitch = 0;
          this.gameManager.events.publish('notification', {
            message: 'Escorted from Police Jeep into B-2 RS Puram Jail Lock-Up Cell!',
            tone: 'warning',
          });
        }
      }

      const jailSnap = this.policeAndMedical.getJailStatus();
      const jailSig = `${jailSnap.isJailed}|${jailSnap.phase ?? 'in_cell'}|${Math.ceil(jailSnap.remainingSeconds)}`;
      if (jailSig !== this.lastJailSig) {
        this.lastJailSig = jailSig;
        this.callbacks.onJailStatusChange?.(jailSnap);
      }

      // Sync 108 Ambulance siren audio chirp if nearby active ambulance
      this.sirenAudioCooldown = Math.max(0, this.sirenAudioCooldown - dt);
      if (this.sirenAudioCooldown <= 0) {
        for (let vi = 0; vi < allVehicles.length; vi++) {
          const av = allVehicles[vi];
          if (av.sirenActive && Math.hypot(av.x - this.playerPos.x, av.z - this.playerPos.z) < 55) {
            this.sound.playSirenChirp();
            this.sirenAudioCooldown = 1.65;
            break;
          }
        }
      }

      // Global Cross-System Anti-Ghosting NPC Separation (prevents any NPC walking inside another NPC!)
      const sepBodies = this.separationBodiesScratch;
      sepBodies.length = 0;
      for (let i = 0; i < pedSnapshots.length; i++) {
        const ps = pedSnapshots[i];
        const comp = this.policeAndMedical.getCombatant(ps.id);
        if (comp?.state === 'loaded_in_ambulance') continue;
        const px = comp ? comp.x : ps.x;
        const pz = comp ? comp.z : ps.z;
        const stat = ps.state === 'waiting' || ps.state === 'injured' || comp?.state === 'injured';
        sepBodies.push({
          id: ps.id,
          x: px,
          z: pz,
          radius: 0.36,
          stationary: stat,
          applyPos: (nx, nz) => {
            ps.x = nx;
            ps.z = nz;
            this.ambientPedestrianSystem.setAgentPosition(ps.id, nx, nz);
            if (comp) this.policeAndMedical.setCombatantPosition(ps.id, nx, nz);
          },
        });
      }
      for (let i = 0; i < this.coimbatoreCitizenCrowd.citizens.length; i++) {
        const c = this.coimbatoreCitizenCrowd.citizens[i];
        const comp = this.policeAndMedical.getCombatant(c.script.id);
        if (comp?.state === 'loaded_in_ambulance') continue;
        sepBodies.push({
          id: c.script.id,
          x: comp ? comp.x : c.root.position.x,
          z: comp ? comp.z : c.root.position.z,
          radius: 0.36,
          stationary: comp ? comp.state === 'injured' : c.isStationary(),
          applyPos: (nx, nz) => {
            c.setPositionXZ(nx, nz);
            if (comp) this.policeAndMedical.setCombatantPosition(c.script.id, nx, nz);
          },
        });
      }
      for (const off of this.policeAndMedical.getOfficers()) {
        if (off.state === 'station_duty') continue;
        sepBodies.push({
          id: off.id,
          x: off.x,
          z: off.z,
          radius: 0.37,
          stationary: off.state === 'apprehending',
          applyPos: (nx, nz) => this.policeAndMedical.setOfficerPosition(off.id, nx, nz),
        });
      }
      const custSys = this.interaction.getCustomerSystem();
      if (custSys) {
        for (const cu of custSys.getAllCustomers()) {
          const stat = cu.state === 'WaitingAtTable' || cu.state === 'SippingTea';
          sepBodies.push({
            id: cu.id,
            x: cu.x,
            z: cu.z,
            radius: 0.34,
            stationary: stat,
            applyPos: (nx, nz) => custSys.setCustomerPosition(cu.id, nx, nz),
          });
        }
      }
      if (this.employees) {
        for (const emp of this.employees.getEmployees()) {
          if (emp.assignedDistrictId !== 'central_market') continue;
          sepBodies.push({
            id: emp.id,
            x: emp.x,
            z: emp.z,
            radius: 0.34,
            stationary: emp.state !== 'WalkingToTask',
            applyPos: (nx, nz) => this.employees?.setEmployeePosition(emp.id, nx, nz),
          });
        }
      }
      for (const res of this.otherShopsSystem.getResidents()) {
        sepBodies.push({
          id: res.id,
          x: res.x,
          z: res.z,
          radius: 0.35,
          stationary: res.state === 'Shopping',
          applyPos: (nx, nz) => this.otherShopsSystem.setResidentPosition(res.id, nx, nz),
        });
      }

      const isBlockedWithVehicles = (x: number, z: number, r: number): boolean => {
        if (this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r, 0)) return true;
        for (let vi = 0; vi < allVehicles.length; vi++) {
          const vh = allVehicles[vi];
          if (Math.abs(vh.x - x) > 6.5 || Math.abs(vh.z - z) > 6.5) continue;
          if (resolveCircleVsVehicleObb(x, z, r, vh).collided) return true;
        }
        return false;
      };

      if (this.fpsScaleLevel === 0 || this.frameCounter % 2 === 0) {
        resolveGlobalNpcSeparation(sepBodies, isBlockedWithVehicles, 1);
      }

      // Ensure NO moving NPC (citizen, officer, resident, pedestrian) ever intersects a stopped or parked vehicle
      for (let bi = 0; bi < sepBodies.length; bi++) {
        const b = sepBodies[bi];
        if (b.stationary) continue;
        for (let vi = 0; vi < allVehicles.length; vi++) {
          const vh = allVehicles[vi];
          if (Math.abs(vh.x - b.x) > 6.5 || Math.abs(vh.z - b.z) > 6.5) continue;
          const vRes = resolveCircleVsVehicleObb(b.x, b.z, b.radius, vh);
          if (vRes.collided) {
            b.x = vRes.x;
            b.z = vRes.z;
            b.applyPos(vRes.x, vRes.z);
          }
        }
      }

      // Sync visual human pools in-place using updated pedSnapshots (zero duplicate array alloc)
      this.ambientPedestrianVisuals.sync(
        pedSnapshots,
        simTimeSec,
        this.playerPos.x,
        this.playerPos.z,
        this.qualityProfile,
        (id) => this.policeAndMedical.getCombatant(id),
      );
      this.coimbatoreCitizenCrowd.update(
        dt,
        this.playerPos.x,
        this.playerPos.z,
        (id) => this.policeAndMedical.getCombatant(id),
        simTimeSec,
      );
      this.civicFacilities.update(
        simTimeSec,
        dt,
        this.playerPos.x,
        this.playerPos.z,
        jailSnap.isJailed,
        this.qualityProfile.tier,
      );
      this.policeHospitalVisuals.sync(
        this.policeAndMedical.getOfficers(),
        this.policeAndMedical.getHospitalStaff(),
        this.policeAndMedical.getAdmittedPatients(),
        simTimeSec,
        this.playerPos.x,
        this.playerPos.z,
        this.qualityProfile,
        this.policeAndMedical.getAllCombatants(),
      );
      const timeSnapNow = this.gameManager.time.getSnapshot();
      const skyNow = computeAtmosphericSkyParams(
        timeSnapNow.minuteOfDay,
        this.cityWorld?.getWeather().condition ?? 'clear_sun',
      );
      this.vehicleVisuals.sync(
        this.vehicleSystem,
        this.focusedVehicleId,
        this.drivingFirstPerson,
        simTimeSec,
        this.qualityProfile,
        this.playerPos.x,
        this.playerPos.z,
        skyNow.sunElevationDeg,
      );
      this.livingHouses.update(
        this.playerPos.x,
        this.playerPos.z,
        skyNow.sunElevationDeg,
        this.qualityProfile.tier,
        simTimeSec,
        shopClosedForNight,
      );

      if (isDriving) {
        this.updateDrivingCamera(moveDt);
        this.clearFocus();
        this.firstPersonRig.update({
          camera: this.camera,
          isPlaying: false,
          holdingItem: false,
          walkDistance: 0,
          swayX: 0,
          swayY: 0,
          tSec: now * 0.001,
          dt: moveDt,
        });
      } else {
        this.updateFirstPersonPlayer(moveDt);
        this.updateHeldPropRig(moveDt);
        this.updateCenterRaycast(dt);
      }
      this.syncCustomerVisuals(now * 0.001);
    } else if (state === 'MainMenu') {
      this.updateTitleCamera(dt);
      const tSecMenu = now * 0.001;
      if (this.frameCounter % 3 === 0) {
        this.otherShopsVisuals.sync(this.otherShopsSystem, null, 0, 6.75, tSecMenu, this.qualityProfile);
        this.vehicleVisuals.sync(this.vehicleSystem, null, false, tSecMenu, this.qualityProfile, 0, 6.75, 40);
        this.livingHouses.update(0, 6.75, 40, this.qualityProfile.tier, tSecMenu, false);
        this.syncCustomerVisuals(tSecMenu);
        this.ambientPedestrianSystem.update(dt * 3, 0, 6.75, 0);
        this.ambientPedestrianVisuals.sync(
          this.ambientPedestrianSystem.getSnapshots(),
          tSecMenu,
          0,
          6.75,
          this.qualityProfile,
        );
        this.coimbatoreCitizenCrowd.update(dt * 3, 0, 6.75);
        this.civicFacilities.update(tSecMenu, dt * 3, 0, 6.75, false, this.qualityProfile.tier);
        this.policeHospitalVisuals.sync(
          this.policeAndMedical.getOfficers(),
          this.policeAndMedical.getHospitalStaff(),
          this.policeAndMedical.getAdmittedPatients(),
          tSecMenu,
          0,
          6.75,
          this.qualityProfile,
        );
      }
      this.clearFocus();
    }

    if (state === 'Paused') {
      if (this.frameCounter % 15 === 0) {
        this.renderer.render(this.scene, this.camera);
      }
      this.scheduleNextTick();
      return;
    }

    this.applyLightingForTime();
    this.updateAmbientAnimations(now * 0.001, dt, wallDt);

    if (this.qualityProfile.shadowsEnabled) {
      const baseStride =
        this.qualityProfile.tier === 'potato' ? 7 : this.qualityProfile.tier === 'balanced' ? 5 : 3;
      const stride = baseStride + this.fpsScaleLevel * 3;
      const movedSinceShadow =
        Number.isNaN(this.lastShadowPlayerX) ||
        Math.abs(this.playerPos.x - this.lastShadowPlayerX) > 0.35 ||
        Math.abs(this.playerPos.z - this.lastShadowPlayerZ) > 0.35;
      const effectiveStride = movedSinceShadow ? stride : stride * 2;
      if (this.frameCounter % effectiveStride === 0) {
        this.renderer.shadowMap.needsUpdate = true;
        this.lastShadowPlayerX = this.playerPos.x;
        this.lastShadowPlayerZ = this.playerPos.z;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateConstructionGhost(): void {
    if (!this.construction) return;
    const bm = this.construction.getBuildModeState();
    if (!bm.active || !bm.blueprintId || !bm.blueprint) {
      this.expansionVisuals.updateBuildGhost(false, 0, 0, 1, 1, 0, false);
      if (this.lastBuildPreviewSig !== '') {
        this.lastBuildPreviewSig = '';
        this.callbacks.onBuildPreviewChange?.(null);
      }
      return;
    }

    // Raycast from camera center onto ground-floor / veranda plane of single-story Chai Adda
    const activeFloorY = 0;
    const visualFloorY = Math.max(
      0,
      this.cityMapLayer.spatialIndex.sampleGroundY(this.playerPos.x, this.playerPos.z),
    );
    this.raycaster.setFromCamera(_rayCenter, this.camera);
    const origin = this.raycaster.ray.origin;
    const dir = this.raycaster.ray.direction;
    let targetX = this.playerPos.x - Math.sin(this.playerYaw) * 2.2;
    let targetZ = this.playerPos.z - Math.cos(this.playerYaw) * 2.2;
    if (dir.y < -0.08) {
      const t = Math.min(6.5, Math.max(1.1, (visualFloorY - origin.y) / dir.y));
      targetX = origin.x + dir.x * t;
      targetZ = origin.z + dir.z * t;
    }

    const check = this.construction.validatePlacement(
      bm.blueprintId,
      targetX,
      targetZ,
      bm.rotationDeg,
      undefined,
      activeFloorY,
    );
    const ghostGroundY = Math.max(
      0,
      this.cityMapLayer.spatialIndex.sampleGroundY(check.snappedX, check.snappedZ),
    );
    this.buildCursorX = check.snappedX;
    this.buildCursorZ = check.snappedZ;
    this.buildCursorFloorY = activeFloorY;
    this.buildCursorValid = check.valid;

    this.expansionVisuals.updateBuildGhost(
      true,
      check.snappedX,
      check.snappedZ,
      bm.blueprint.footprintW,
      bm.blueprint.footprintD,
      bm.rotationDeg,
      check.valid,
      ghostGroundY,
    );

    const sig = `${bm.blueprintId}|${bm.rotationDeg}|${check.snappedX}|${check.snappedZ}|${activeFloorY}|${check.valid}`;
    if (sig !== this.lastBuildPreviewSig) {
      this.lastBuildPreviewSig = sig;
      this.callbacks.onBuildPreviewChange?.({
        active: true,
        blueprintName: bm.blueprint.name,
        cost: bm.blueprint.cost,
        rotationDeg: bm.rotationDeg,
        valid: check.valid,
        reason: check.reason,
        snappedX: check.snappedX,
        snappedZ: check.snappedZ,
        floorY: activeFloorY,
      });
    }
  }

  private updateTitleCamera(dt: number): void {
    this.titleTime += dt;
    const sway = Math.sin(this.titleTime * 0.28);
    // Exterior establishing view showcasing single-story Chai Adda gables, signboard, veranda & rolling shutter
    this.camera.position.set(1.85 + sway * 0.9, 2.22 + Math.cos(this.titleTime * 0.22) * 0.07, 8.2);
    this.camera.lookAt(0.45, 1.9, 2.2);
  }

  private updateDrivingCamera(dt: number): void {
    const v = this.vehicleSystem.getActiveVehicle();
    if (!v) return;
    const spec = VEHICLE_SPECS[v.kind];

    // Follow vehicle steering turn so the view rotates naturally with the vehicle
    let deltaYaw = v.yaw - this.lastDriveVehicleYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.lastDriveVehicleYaw = v.yaw;
    this.targetYaw += deltaYaw;
    this.playerYaw += deltaYaw;

    // Auto-center camera smoothly behind vehicle whenever user isn't actively orbiting (works in Pointer Lock too!)
    const mouseIdleMs = performance.now() - this.lastDriveMouseLookMs;
    if (!this.isDraggingLook && mouseIdleMs > 350) {
      const behindYaw = v.yaw + Math.PI;
      let diff = behindYaw - this.targetYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const centerRate = Math.abs(v.speed) > 0.35 ? 4.8 : 2.6;
      this.targetYaw += diff * Math.min(1, centerRate * dt);

      const desiredPitch = this.drivingFirstPerson ? -0.04 : -0.14;
      this.targetPitch += (desiredPitch - this.targetPitch) * Math.min(1, 3.6 * dt);
    }

    if (this.isSoftwareGl) {
      this.playerYaw = this.targetYaw;
      this.playerPitch = this.targetPitch;
    } else {
      this.playerYaw = expDamp(this.playerYaw, this.targetYaw, 28, dt);
      this.playerPitch = expDamp(this.playerPitch, this.targetPitch, 28, dt);
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);

    if (this.drivingFirstPerson) {
      const eyeX = v.x + fwdX * spec.eyeOffset.z + rightX * spec.eyeOffset.x;
      const eyeY = v.y + spec.eyeOffset.y;
      const eyeZ = v.z + fwdZ * spec.eyeOffset.z + rightZ * spec.eyeOffset.x;
      this.playerPos.set(eyeX, eyeY, eyeZ);
      this.camera.position.lerp(this.playerPos, 1 - Math.exp(-24 * dt));
      this.camera.rotation.set(this.playerPitch, this.playerYaw, v.leanAngle * 0.45, 'YXZ');
    } else {
      const lookFwdX = -Math.sin(this.playerYaw);
      const lookFwdZ = -Math.cos(this.playerYaw);
      const camX = v.x - lookFwdX * spec.chaseDistance;
      const camZ = v.z - lookFwdZ * spec.chaseDistance;
      const camY = v.y + spec.chaseHeight - Math.sin(this.playerPitch) * 1.8;
      this.playerPos.set(v.x, v.y + EYE_HEIGHT, v.z);
      this.camera.position.lerp(_steamPos.set(camX, camY, camZ), 1 - Math.exp(-12 * dt));
      this.camera.lookAt(v.x, v.y + 1.05, v.z);
    }

    // Speed-sensitive FOV sensation
    const speedRatio = Math.min(1, Math.abs(v.speed) / spec.maxForwardSpeed);
    const desiredFov = 62 + speedRatio * 10;
    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, 1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.drivingUiCooldown -= dt;
    if (this.drivingUiCooldown <= 0) {
      this.drivingUiCooldown = 0.1;
      const speedKmh = Math.round(Math.abs(v.speed) * 3.6);
      const fuelPct = Math.round(v.fuel);
      const conditionPct = Math.round(v.condition);
      const canToggleDuty = v.kind === 'ambulance' || v.kind === 'police_jeep';
      const dutyActive = this.emergencyMissions.isDutyActive();
      const sig = `${v.id}|${speedKmh}|${this.drivingFirstPerson}|${v.doorsOpen}|${fuelPct}|${conditionPct}|${dutyActive}`;
      if (sig !== this.lastDrivingSig) {
        this.lastDrivingSig = sig;
        this.callbacks.onDrivingChange?.({
          active: true,
          vehicleLabel: v.label,
          vehicleKind: v.kind,
          plateNumber: spec.plateNumber,
          speedKmh,
          firstPersonCamera: this.drivingFirstPerson,
          doorsOpen: v.doorsOpen,
          fuelPct,
          conditionPct,
          canToggleDuty,
          dutyActive,
        });
      }
    }
  }

  private updateFirstPersonPlayer(dt: number): void {
    if (this.modalBlocking) return;

    if (this.hoverEdgeTurn !== 0 && document.pointerLockElement !== this.renderer.domElement) {
      this.targetYaw += this.hoverEdgeTurn * 0.95 * dt;
    }

    if (this.keysHeld.has('KeyQ')) this.targetYaw += TURN_KEY_SPEED * dt;
    if (this.keysHeld.has('ArrowLeft') && !this.keysHeld.has('KeyA')) {
      this.targetYaw += TURN_KEY_SPEED * 0.9 * dt;
    }
    if (this.keysHeld.has('ArrowRight') && !this.keysHeld.has('KeyD')) {
      this.targetYaw -= TURN_KEY_SPEED * 0.9 * dt;
    }

    // Silky-smooth, zero-stutter camera look damping (immediate on software GL)
    if (this.isSoftwareGl) {
      this.playerYaw = this.targetYaw;
      this.playerPitch = this.targetPitch;
    } else {
      this.playerYaw = expDamp(this.playerYaw, this.targetYaw, 34, dt);
      this.playerPitch = expDamp(this.playerPitch, this.targetPitch, 34, dt);
    }

    const custody = this.policeAndMedical.getJailStatus();
    const isCustodyTransit =
      custody.isJailed && (custody.phase === 'arrest_pickup' || custody.phase === 'jeep_transit');
    const escortJeep =
      custody.isJailed && custody.phase === 'jeep_transit'
        ? this.vehicleSystem.getEscortingPoliceJeep()
        : null;
    const isSeatedMovie = this.seatedInTheatreTier !== null || isCustodyTransit;
    const forwardInput = isSeatedMovie
      ? 0
      : (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
        (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0) +
        this.virtualMoveY;
    const strafeInput = isSeatedMovie
      ? 0
      : (this.keysHeld.has('KeyD') ? 1 : 0) - (this.keysHeld.has('KeyA') ? 1 : 0) + this.virtualMoveX;
    const sprinting = !isSeatedMovie && (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'));

    const allVehicles = this.vehicleSystem.getAllVehicles();
    const deliveryActive = this.supplyChain?.getDeliveryVehicleState().active ?? false;
    const deliveryCollider: AabbCollider | null = deliveryActive
      ? {
          minX: this.world.deliveryVehicle.group.position.x - 1.55,
          maxX: this.world.deliveryVehicle.group.position.x + 1.55,
          minZ: this.world.deliveryVehicle.group.position.z - 0.85,
          maxZ: this.world.deliveryVehicle.group.position.z + 0.85,
        }
      : null;

    if (Math.abs(forwardInput) > 0.001 || Math.abs(strafeInput) > 0.001) {
      // Build active collider list for single-story Chai Adda + open doors + placed equipment + kiosks + delivery truck
      this.frameColliders.length = 0;
      for (let i = 0; i < this.staticColliders.length; i++) {
        this.frameColliders.push(this.staticColliders[i]);
      }

      for (let i = 0; i < this.world.dynamicDoors.length; i++) {
        const door = this.world.dynamicDoors[i];
        if (!this.interaction.isDoorOpen(door.doorId)) {
          this.frameColliders.push(door.collider);
        }
      }
      this.livingHouses.appendClosedDoorColliders(this.frameColliders);
      this.cityMapLayer.appendClosedLandmarkDoorColliders(this.frameColliders);
      this.civicFacilities.appendDynamicColliders(
        this.policeAndMedical.getJailStatus().isJailed,
        this.frameColliders,
      );
      this.theatreVisuals.appendClosedDoorColliders(this.frameColliders);
      this.otherShopsVisuals.appendClosedDoorColliders(this.frameColliders);
      this.cityMapLayer.appendClosedVenueDoorColliders(this.frameColliders);

      this.cityMapLayer.appendActiveKioskColliders(
        this.cityWorld?.getUnlockedDistrictIds() ?? ['central_market'],
        this.frameColliders,
      );

      if (deliveryCollider) {
        this.frameColliders.push(deliveryCollider);
      }

      if (this.construction) {
        const placed = this.construction.getPlacedEquipment();
        for (let i = 0; i < placed.length; i++) {
          const inst = placed[i];
          const bp = this.construction.getBlueprint(inst.blueprintId);
          const rot90 = inst.rotationDeg % 180 !== 0;
          const hw = (rot90 ? bp.footprintD : bp.footprintW) * 0.45;
          const hd = (rot90 ? bp.footprintW : bp.footprintD) * 0.45;
          this.frameColliders.push({
            minX: inst.x - hw,
            maxX: inst.x + hw,
            minZ: inst.z - hd,
            maxZ: inst.z + hd,
          });
        }
      }

      const shutterClosed =
        !this.interaction.isShopShutterOpen() || this.world.shopShutter.openProgress < 0.72;
      const subSteps = Math.max(1, Math.ceil(dt / 0.04));
      const subDt = dt / subSteps;
      let curX = this.playerPos.x;
      let curZ = this.playerPos.z;
      let totalMoved = 0;
      for (let s = 0; s < subSteps; s++) {
        const moveRes = stepFirstPersonMovement({
          x: curX,
          z: curZ,
          playerY: this.playerGroundY,
          yaw: this.playerYaw,
          forward: forwardInput,
          strafe: strafeInput,
          sprint: sprinting,
          dt: subDt,
          radius: PLAYER_COLLISION_RADIUS,
          bounds: OPEN_WORLD_BOUNDS,
          colliders: this.frameColliders,
          shutterClosed,
        });
        let nextX = moveRes.x;
        let nextZ = moveRes.z;
        for (let pass = 0; pass < 2; pass++) {
          for (let vi = 0; vi < allVehicles.length; vi++) {
            const veh = allVehicles[vi];
            if (veh.occupiedByPlayer) continue;
            const vRes = resolveCircleVsVehicleObb(nextX, nextZ, PLAYER_COLLISION_RADIUS, veh);
            if (vRes.collided) {
              nextX = vRes.x;
              nextZ = vRes.z;
            }
          }
        }
        nextX = Math.max(OPEN_WORLD_BOUNDS.minX, Math.min(OPEN_WORLD_BOUNDS.maxX, nextX));
        nextZ = Math.max(OPEN_WORLD_BOUNDS.minZ, Math.min(OPEN_WORLD_BOUNDS.maxZ, nextZ));

        if (!this.cityMapLayer.spatialIndex.isBlockedCircle(nextX, nextZ, PLAYER_COLLISION_RADIUS, this.playerGroundY)) {
          totalMoved += Math.hypot(nextX - curX, nextZ - curZ);
          curX = nextX;
          curZ = nextZ;
        } else if (!this.cityMapLayer.spatialIndex.isBlockedCircle(nextX, curZ, PLAYER_COLLISION_RADIUS, this.playerGroundY)) {
          totalMoved += Math.abs(nextX - curX);
          curX = nextX;
        } else if (!this.cityMapLayer.spatialIndex.isBlockedCircle(curX, nextZ, PLAYER_COLLISION_RADIUS, this.playerGroundY)) {
          totalMoved += Math.abs(nextZ - curZ);
          curZ = nextZ;
        }
      }

      const npcsRes = resolvePlayerVsNpcs(
        curX,
        curZ,
        PLAYER_COLLISION_RADIUS,
        this.playerJumpOffsetY,
        this.separationBodiesScratch,
        (x, z, r) => this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r, this.playerGroundY),
      );
      curX = Math.max(OPEN_WORLD_BOUNDS.minX, Math.min(OPEN_WORLD_BOUNDS.maxX, npcsRes.x));
      curZ = Math.max(OPEN_WORLD_BOUNDS.minZ, Math.min(OPEN_WORLD_BOUNDS.maxZ, npcsRes.z));

      this.playerPos.x = curX;
      this.playerPos.z = curZ;
      if (totalMoved > 0.0005 && this.playerIsGrounded) {
        this.walkDistance += totalMoved;
        const stepIndex = Math.floor(this.walkDistance / 1.15);
        if (stepIndex > this.lastStepIndex) {
          this.lastStepIndex = stepIndex;
          this.sound.playFootstep(getSurfaceMaterialAt(this.playerPos.x, this.playerPos.z));
        }
      }
    } else if (!isSeatedMovie) {
      // Even while standing still, push player gently out of moving traffic, NPCs, or arriving delivery truck
      let px = this.playerPos.x;
      let pz = this.playerPos.z;
      const npcsRes = resolvePlayerVsNpcs(
        px,
        pz,
        PLAYER_COLLISION_RADIUS,
        this.playerJumpOffsetY,
        this.separationBodiesScratch,
        (x, z, r) => this.cityMapLayer.spatialIndex.isBlockedCircle(x, z, r, this.playerGroundY),
      );
      px = npcsRes.x;
      pz = npcsRes.z;
      for (let vi = 0; vi < allVehicles.length; vi++) {
        const veh = allVehicles[vi];
        if (veh.occupiedByPlayer) continue;
        const vRes = resolveCircleVsVehicleObb(px, pz, PLAYER_COLLISION_RADIUS, veh);
        if (vRes.collided) {
          px = vRes.x;
          pz = vRes.z;
        }
      }
      if (deliveryCollider) {
        const dRes = resolveCircleVsAabb(px, pz, PLAYER_COLLISION_RADIUS, deliveryCollider);
        if (dRes.collided) {
          px = dRes.x;
          pz = dRes.z;
        }
      }
      if (
        (px !== this.playerPos.x || pz !== this.playerPos.z) &&
        !this.cityMapLayer.spatialIndex.isBlockedCircle(px, pz, PLAYER_COLLISION_RADIUS, this.playerGroundY)
      ) {
        this.playerPos.x = Math.max(OPEN_WORLD_BOUNDS.minX, Math.min(OPEN_WORLD_BOUNDS.maxX, px));
        this.playerPos.z = Math.max(OPEN_WORLD_BOUNDS.minZ, Math.min(OPEN_WORLD_BOUNDS.maxZ, pz));
      }
    }

    // Tactile first-person camera feel: sprint FOV kick, subtle strafe roll & handheld sway inertia
    const moving = Math.abs(forwardInput) > 0.05 || Math.abs(strafeInput) > 0.05;
    const yawVel = (this.playerYaw - this.prevYaw) / Math.max(dt, 0.008);
    const pitchVel = (this.playerPitch - this.prevPitch) / Math.max(dt, 0.008);
    this.prevYaw = this.playerYaw;
    this.prevPitch = this.playerPitch;

    const feel = computeFirstPersonFeel({
      sprinting,
      moving,
      strafeInput,
      yawVel,
      pitchVel,
      currentFov: this.currentFov,
      currentRoll: this.currentRoll,
      currentSwayX: this.handSwayX,
      currentSwayY: this.handSwayY,
      dt,
    });
    this.currentFov = feel.fov;
    this.currentRoll = feel.roll;
    this.handSwayX = feel.swayX;
    this.handSwayY = feel.swayY;

    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Decaying micro-trauma camera punch (shutter slam, stove ignition, boiling alert)
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    const shakeSq = this.cameraTrauma * this.cameraTrauma;
    const tShake = performance.now() * 0.035;
    const shakePitch = shakeSq * Math.sin(tShake * 1.7) * 0.016;
    const shakeYaw = shakeSq * Math.cos(tShake * 2.1) * 0.014;
    const shakeRoll = shakeSq * Math.sin(tShake * 2.6) * 0.022;

    if (escortJeep) {
      // Smooth third-person Police Jeep Escort view heading cleanly into B-2 Side Parking Bay (zero roof mesh clipping!)
      const fwdX = Math.sin(escortJeep.yaw);
      const fwdZ = Math.cos(escortJeep.yaw);
      const rightX = Math.cos(escortJeep.yaw);
      const rightZ = -Math.sin(escortJeep.yaw);
      this.playerPos.set(
        escortJeep.x - fwdX * 4.4 + rightX * 0.45,
        escortJeep.y + 2.35,
        escortJeep.z - fwdZ * 4.4 + rightZ * 0.45,
      );
      this.playerGroundY = escortJeep.y;
      const dampAlpha = 1 - Math.exp(-10 * dt);
      this.camera.position.lerp(this.playerPos, dampAlpha);
      this.camera.lookAt(escortJeep.x, escortJeep.y + 1.0, escortJeep.z);
      return;
    } else if (!isSeatedMovie) {
      const targetGround = getOpenWorldElevationAt(
        this.playerPos.x,
        this.playerPos.z,
        (wx, wz) => this.cityMapLayer.spatialIndex.sampleGroundY(wx, wz, this.playerGroundY),
        this.playerGroundY,
      );
      this.playerGroundY = expDamp(this.playerGroundY, targetGround, 14, dt);

      // Jump & gravity vertical physics
      if (!this.playerIsGrounded || this.playerVelY > 0) {
        this.playerVelY -= 21.0 * dt;
        this.playerJumpOffsetY += this.playerVelY * dt;
        if (this.playerJumpOffsetY <= 0) {
          this.playerJumpOffsetY = 0;
          if (this.playerVelY < -3.0) {
            this.sound.playLand();
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.08);
          }
          this.playerVelY = 0;
          this.playerIsGrounded = true;
        }
      }
      this.playerPos.y = EYE_HEIGHT + this.playerGroundY + this.playerJumpOffsetY;
    }

    const bobAmp = !isSeatedMovie && this.playerIsGrounded ? (sprinting && moving ? 0.032 : 0.022) : 0;
    const bob = Math.sin(this.walkDistance * 5.2) * bobAmp;

    const dampAlpha = 1 - Math.exp(-18 * dt);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.playerPos.x, dampAlpha);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, this.playerPos.z, dampAlpha);
    this.camera.position.y = THREE.MathUtils.lerp(
      this.camera.position.y,
      this.playerPos.y + bob,
      dampAlpha,
    );
    this.camera.rotation.set(
      this.playerPitch + shakePitch,
      this.playerYaw + shakeYaw,
      this.currentRoll + shakeRoll,
      'YXZ',
    );
  }

  private updateHeldPropRig(dt: number): void {
    const held = this.interaction.getHeldItem();
    const tSec = performance.now() * 0.001;

    this.firstPersonRig.update({
      camera: this.camera,
      isPlaying: this.gameManager.getState() === 'Playing',
      holdingItem: Boolean(held),
      walkDistance: this.walkDistance,
      swayX: this.handSwayX,
      swayY: this.handSwayY,
      tSec,
      dt,
      verticalVelY: this.playerVelY,
    });

    if (!held) return;
    const visual = this.world.holdableProps.get(held.id);
    if (!visual) return;

    this.camera.updateMatrixWorld();
    const swayY = Math.sin(this.walkDistance * 5.2) * 0.011 + Math.sin(tSec * 2.1) * 0.004;
    const swayX = Math.cos(this.walkDistance * 2.6) * 0.009;
    const action = this.firstPersonRig.getHeldActionOffset();

    _handTargetWorld
      .copy(visual.holdLocalOffset)
      .add(
        _steamPos.set(
          swayX + this.handSwayX,
          swayY + this.handSwayY + action.posY,
          action.posZ,
        ),
      )
      .applyMatrix4(this.camera.matrixWorld);

    _localQuat.setFromEuler(visual.holdLocalEuler);
    _propActionEuler.set(action.rotX, 0, action.rotZ, 'YXZ');
    _propActionQuat.setFromEuler(_propActionEuler);
    _handTargetQuat.copy(this.camera.quaternion).multiply(_propActionQuat).multiply(_localQuat);

    const alpha = 1 - Math.exp(-20 * dt);
    visual.group.position.lerp(_handTargetWorld, alpha);
    visual.group.quaternion.slerp(_handTargetQuat, alpha);
  }

  private updateCenterRaycast(dt: number): void {
    this.raycastCooldown -= dt;
    if (this.raycastCooldown > 0) return;
    this.raycastCooldown = 0.05;

    const held = this.interaction.getHeldItem();
    const heldKey = held ? `pickup:${held.id}` : null;

    this.raycaster.far = Math.max(this.interaction.getInteractionDistance(), 4.6);
    this.raycaster.setFromCamera(_rayCenter, this.camera);

    this.raycastPool.length = 0;
    const shutterOpen = this.interaction.isShopShutterOpen();
    for (let i = 0; i < this.proxyMeshes.length; i++) {
      const m = this.proxyMeshes[i];
      if (shutterOpen && m.userData.interactKey === 'door:shop_shutter') continue;
      this.raycastPool.push(m);
    }
    for (let i = 0; i < this.activeCustomerProxies.length; i++) {
      this.raycastPool.push(this.activeCustomerProxies[i]);
    }
    for (let i = 0; i < this.vehicleVisuals.interactProxies.length; i++) {
      const vp = this.vehicleVisuals.interactProxies[i];
      if (vp.visible && vp.parent?.parent?.visible !== false) this.raycastPool.push(vp);
    }
    for (let i = 0; i < this.otherShopsVisuals.interactProxies.length; i++) {
      this.raycastPool.push(this.otherShopsVisuals.interactProxies[i]);
    }
    for (let i = 0; i < this.livingHouses.interactProxies.length; i++) {
      this.raycastPool.push(this.livingHouses.interactProxies[i]);
    }
    for (let i = 0; i < this.cityMapLayer.landmarkDoorProxies.length; i++) {
      const ldp = this.cityMapLayer.landmarkDoorProxies[i];
      if (ldp.parent?.visible !== false) this.raycastPool.push(ldp);
    }
    for (let i = 0; i < this.cityMapLayer.liftProxies.length; i++) {
      const lp = this.cityMapLayer.liftProxies[i];
      if (lp.parent?.visible !== false) this.raycastPool.push(lp);
    }
    for (let i = 0; i < this.cityMapLayer.branchInteractProxies.length; i++) {
      const bp = this.cityMapLayer.branchInteractProxies[i];
      if (bp.visible) this.raycastPool.push(bp);
    }
    for (let i = 0; i < this.expansionVisuals.placedInteractProxies.length; i++) {
      this.raycastPool.push(this.expansionVisuals.placedInteractProxies[i]);
    }
    for (let i = 0; i < this.civicFacilities.interactProxies.length; i++) {
      this.raycastPool.push(this.civicFacilities.interactProxies[i]);
    }
    for (let i = 0; i < this.theatreVisuals.interactProxies.length; i++) {
      this.raycastPool.push(this.theatreVisuals.interactProxies[i]);
    }
    for (let i = 0; i < this.policeHospitalVisuals.interactProxies.length; i++) {
      this.raycastPool.push(this.policeHospitalVisuals.interactProxies[i]);
    }
    for (let i = 0; i < this.cityMapLayer.busStopProxies.length; i++) {
      this.raycastPool.push(this.cityMapLayer.busStopProxies[i]);
    }
    for (let i = 0; i < this.ambientPedestrianVisuals.interactProxies.length; i++) {
      this.raycastPool.push(this.ambientPedestrianVisuals.interactProxies[i]);
    }
    for (let i = 0; i < this.coimbatoreCitizenCrowd.interactProxies.length; i++) {
      const cp = this.coimbatoreCitizenCrowd.interactProxies[i];
      if (cp.visible) this.raycastPool.push(cp);
    }

    const hits = this.raycaster.intersectObjects(this.raycastPool, false);

    let hitHandle: SceneInteractableHandle | null = null;
    let hitCustomerId: string | null = null;
    let hitVehicleId: string | null = null;
    let hitOtherShopId: OtherShopId | null = null;
    let hitHouseDoorKey: string | null = null;
    let hitHouseBedKey: string | null = null;
    let hitLandmarkDoorKey: string | null = null;
    let hitBranchActionKey: string | null = null;
    let hitPlacedEqId: string | null = null;
    let hitCivicDoorKey: string | null = null;
    let hitHospitalReceptionId: string | null = null;
    let hitHospitalBedId: string | null = null;
    let hitPoliceDesk = false;
    let hitPetrolPump = false;
    let hitAtmId: string | null = null;
    let hitBusStopId: string | null = null;
    let hitLiftInfo: { landmarkId: string; floor: number } | null = null;
    let hitRtoCounter = false;
    let hitTheatreDoor = false;
    let hitTheatreTicket = false;
    let hitTheatreSeatTier: SeatTierId | null = null;
    let hitShowroomCounter = false;
    let hitWin10Pc: Win10PcLaunchInfo | null = null;
    let hitFightTarget: ChaiShopEngine['focusedFightTarget'] = null;
    for (const hit of hits) {
      const key = hit.object.userData.interactKey as string | undefined;
      if (!key || key === heldKey) continue;

      if (key.startsWith('vehicle:')) {
        hitVehicleId = hit.object.userData.vehicleId as string;
        break;
      }

      if (key.startsWith('other_shop:')) {
        hitOtherShopId = hit.object.userData.otherShopId as OtherShopId;
        break;
      }

      if (key.startsWith('customer:')) {
        hitCustomerId = hit.object.userData.customerId as string;
        break;
      }

      // Allow slightly longer comfortable reach for large architectural doors, counters, bus shelters & ATMs
      const isArchitecturalOrKiosk =
        key.startsWith('atm_booth:') ||
        key.startsWith('bus_stop:') ||
        key.startsWith('petrol_pump:') ||
        key.startsWith('ticket_counter:') ||
        key.startsWith('rto_counter:') ||
        key.startsWith('theatredoor:') ||
        key.startsWith('theatresit:') ||
        key.startsWith('civicdoor:') ||
        key.startsWith('landmarkdoor:') ||
        key.startsWith('lift:') ||
        key.startsWith('hospital_reception:') ||
        key.startsWith('hospital_bed:') ||
        key.startsWith('showroom_counter:') ||
        key.startsWith('win10pc:') ||
        key === 'police_desk';
      if (isArchitecturalOrKiosk) {
        if (hit.distance > 4.5) continue;
      } else if (hit.distance > this.interaction.getInteractionDistance()) {
        continue;
      }

      if (key.startsWith('civicdoor:')) {
        hitCivicDoorKey = key;
        break;
      }

      if (key.startsWith('hospital_reception:')) {
        hitHospitalReceptionId = key.slice('hospital_reception:'.length);
        break;
      }

      if (key.startsWith('hospital_bed:')) {
        hitHospitalBedId = key.slice('hospital_bed:'.length);
        break;
      }

      if (key === 'police_desk') {
        hitPoliceDesk = true;
        break;
      }

      if (key.startsWith('petrol_pump:')) {
        hitPetrolPump = true;
        break;
      }

      if (key.startsWith('atm_booth:')) {
        hitAtmId = key.slice('atm_booth:'.length);
        break;
      }

      if (key.startsWith('bus_stop:')) {
        hitBusStopId = key.slice('bus_stop:'.length);
        break;
      }

      if (key.startsWith('rowdy:') && hit.distance <= 2.65) {
        const rid = key.slice('rowdy:'.length);
        const comp = this.policeAndMedical.getCombatant(rid);
        if (comp && comp.state !== 'injured' && comp.state !== 'loaded_in_ambulance') {
          hitFightTarget = {
            id: comp.id,
            name: comp.name,
            source: comp.source,
            x: comp.x,
            z: comp.z,
            shirtColor: comp.shirtColor,
            skinTone: comp.skinTone,
            seed: comp.seed,
          };
          break;
        }
      }

      if (key.startsWith('ambient:') && hit.distance <= 2.55) {
        const pid = hit.object.userData.pedestrianId as string;
        const ag = this.ambientPedestrianSystem.getAgentById(pid);
        if (ag && ag.state !== 'injured') {
          hitFightTarget = {
            id: pid,
            name: ag.routineRole.replace('_', ' '),
            source: 'ambient',
            x: ag.x,
            z: ag.z,
            shirtColor: ag.shirtColor,
            skinTone: ag.skinTone,
            seed: ag.seed,
          };
          break;
        }
      }

      if (key.startsWith('citizen:') && hit.distance <= 2.55) {
        const cid = hit.object.userData.citizenId as string;
        const cit = this.coimbatoreCitizenCrowd.getCitizenById(cid);
        const comp = this.policeAndMedical.getCombatant(cid);
        if (cit && comp?.state !== 'injured' && comp?.state !== 'loaded_in_ambulance') {
          hitFightTarget = {
            id: cid,
            name: cit.script.label,
            source: 'citizen',
            x: cit.root.position.x,
            z: cit.root.position.z,
            seed: cid.length * 13,
          };
          break;
        }
      }

      if (key.startsWith('housedoor:')) {
        hitHouseDoorKey = key;
        break;
      }

      if (key.startsWith('housebed:')) {
        hitHouseBedKey = key;
        break;
      }

      if (key.startsWith('landmarkdoor:')) {
        hitLandmarkDoorKey = key;
        break;
      }

      if (key.startsWith('lift:')) {
        const parts = key.split(':');
        const landmarkId = parts[1] ?? '';
        const floor = Number(parts[2] ?? '1') || 1;
        hitLiftInfo = { landmarkId, floor };
        break;
      }

      if (key.startsWith('rto_counter:')) {
        hitRtoCounter = true;
        break;
      }

      if (key === 'theatredoor:main') {
        hitTheatreDoor = true;
        break;
      }

      if (key.startsWith('ticket_counter:')) {
        hitTheatreTicket = true;
        break;
      }

      if (key.startsWith('theatresit:')) {
        hitTheatreSeatTier = key.slice('theatresit:'.length) as SeatTierId;
        break;
      }

      if (key.startsWith('showroom_counter:')) {
        hitShowroomCounter = true;
        break;
      }

      if (key.startsWith('win10pc:')) {
        const parts = key.split(':');
        hitWin10Pc = {
          pcId: parts[1] ?? 'pc',
          buildingName: parts[2] ?? 'Kovai Building',
          labTitle: parts[3] ?? 'Windows 10 PC',
          kind: (parts[4] as Win10PcLaunchInfo['kind']) ?? 'college',
        };
        break;
      }

      if (key.startsWith('branch_serve:') || key.startsWith('branch_staff:')) {
        hitBranchActionKey = key;
        break;
      }

      if (key.startsWith('placedeq:')) {
        hitPlacedEqId = hit.object.userData.placedEqId as string;
        break;
      }

      const candidate = this.interactableByKey.get(key);
      if (!candidate) continue;

      // Skip empty placement slots when player has empty hands so counter/stove underneath stay cleanly targetable
      if (candidate.ref.kind === 'slot' && !held) {
        const slot = this.interaction.getSlot(candidate.ref.slotId);
        if (!slot?.occupantItemId) continue;
      }

      // Skip any occupied placement slot proxy when holding an item so the cup, vessel, or jar sitting on top stays cleanly targetable
      if (candidate.ref.kind === 'slot' && held) {
        const slot = this.interaction.getSlot(candidate.ref.slotId);
        if (slot?.occupantItemId) {
          continue;
        }
      }

      hitHandle = candidate;
      break;
    }

    let prompt: InteractionPromptView | null = null;
    if (hitVehicleId) {
      const veh = this.vehicleSystem.getVehicle(hitVehicleId);
      if (veh) {
        const spec = VEHICLE_SPECS[veh.kind];
        prompt = {
          targetKey: `vehicle:${veh.id}`,
          title: veh.label,
          subtitle: veh.hasNpcDriver
            ? `${spec.category} · Hail & Drive · O Doors · E Exit`
            : `${spec.category} · W/S Drive · A/D Steer · O Doors · E Exit`,
          primaryLabel:
            veh.kind === 'tvs_xl100'
              ? 'Ride Moped [E]'
              : veh.kind === 'ice_cream_cart'
                ? 'Ride Ice Cream Cart [E]'
                : 'Drive Vehicle [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      }
    } else if (hitOtherShopId) {
      const def = this.otherShopsSystem.getShopDefinition(hitOtherShopId);
      const st = this.otherShopsSystem.getShopState(hitOtherShopId);
      if (def && st) {
        const isOpen = this.otherShopsSystem.isShopOpen(def.id);
        const schedule = this.otherShopsSystem.getScheduleLabel(def.id);
        prompt = isOpen
          ? {
              targetKey: `other_shop:${def.id}`,
              title: `${def.ownerName} — ${def.shopName}`,
              subtitle: `Open (${schedule}) · ${def.categoryLabel} · ${st.salesToday} Sales Today`,
              primaryLabel: def.id === 'shop_tiffin' ? 'Eat / Drink / Trade [E]' : 'Trade / Talk [E]',
              secondaryLabel: null,
              available: true,
              unavailableReason: null,
            }
          : {
              targetKey: `other_shop:${def.id}`,
              title: `${def.shopName} — Closed`,
              subtitle: `Coimbatore Hours: ${schedule} · Shutter closed right now`,
              primaryLabel: 'Closed',
              secondaryLabel: null,
              available: false,
              unavailableReason: `Opens during ${schedule}`,
            };
      }
    } else if (hitHouseDoorKey) {
      const door = this.livingHouses.doors.get(hitHouseDoorKey);
      if (door) {
        prompt = {
          targetKey: hitHouseDoorKey,
          title: `${door.houseName} — ${door.doorLabel}`,
          subtitle: door.isOpen ? 'Door is open · Enter or close behind you' : 'Door is closed · Swing open to enter',
          primaryLabel: door.isOpen ? 'Close Door [E]' : 'Open Door [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      }
    } else if (hitHouseBedKey) {
      const bed = this.livingHouses.beds.get(hitHouseBedKey);
      if (bed) {
        const isClosedForNight = this.gameManager.isShopClosedForNight();
        const isAfterLateShift = this.gameManager.time.getSnapshot().minuteOfDay >= 19 * 60;
        const canSleepNow = bed.isPlayerHome && (isClosedForNight || isAfterLateShift);
        prompt = {
          targetKey: hitHouseBedKey,
          title: bed.isPlayerHome ? 'Your Master Bed (#10 Kovai Chai House)' : `${bed.houseName} — Bed`,
          subtitle: bed.isPlayerHome
            ? canSleepNow
              ? 'Sleep now to settle rent & start tomorrow morning'
              : 'Finish today’s shop shift first (after 7 PM or close via Clock) before sleeping'
            : `Residents: ${bed.residents.join(', ')}`,
          primaryLabel: bed.isPlayerHome ? 'Sleep & Complete Day [E]' : 'Inspect Home',
          secondaryLabel: null,
          available: canSleepNow,
          unavailableReason: bed.isPlayerHome
            ? canSleepNow
              ? null
              : 'Shop shift is still active — close for the night via Shift Clock or work until 10:00 PM.'
            : 'Neighbors live here',
        };
      }
    } else if (hitBranchActionKey) {
      if (hitBranchActionKey.startsWith('branch_serve:')) {
        const dId = hitBranchActionKey.slice('branch_serve:'.length) as DistrictId;
        const dDef = this.cityWorld?.getDistricts().find((d) => d.id === dId);
        const branchStaff = this.employees?.getEmployees(dId).length ?? 0;
        prompt = {
          targetKey: hitBranchActionKey,
          title: `${dDef?.name ?? 'Kovai Branch'} — Brew & Serve Counter`,
          subtitle: `${branchStaff} staff working · Price Tolerance ${dDef?.priceToleranceMultiplier ?? 1}x`,
          primaryLabel: 'Brew & Serve Chai [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      } else {
        const dId = hitBranchActionKey.slice('branch_staff:'.length) as DistrictId;
        const dDef = this.cityWorld?.getDistricts().find((d) => d.id === dId);
        const stCount = this.employees?.getEmployees(dId).length ?? 0;
        prompt = {
          targetKey: hitBranchActionKey,
          title: `${dDef?.name ?? 'Kovai Branch'} — Branch Register`,
          subtitle: `${stCount}/4 Branch Employees Hired · View Sales minus Employee Coolie`,
          primaryLabel: 'Hire / Manage Branch Staff [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      }
    } else if (hitCivicDoorKey) {
      const cDoor = this.civicFacilities.getDoor(hitCivicDoorKey);
      if (cDoor) {
        prompt = {
          targetKey: hitCivicDoorKey,
          title: cDoor.title,
          subtitle: cDoor.isOpen ? 'Doors open · Walk inside' : 'Doors closed',
          primaryLabel: cDoor.isOpen ? 'Close Door [E]' : 'Open Door [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      }
    } else if (hitHospitalReceptionId || hitHospitalBedId) {
      const hosp =
        INDIAN_HOSPITALS.find((h) => h.id === hitHospitalReceptionId) ??
        INDIAN_HOSPITALS.find((h) => h.beds.some((b) => b.bedId === hitHospitalBedId)) ??
        INDIAN_HOSPITALS[0];
      const admitted = this.policeAndMedical.getAdmittedPatients(hosp.id);
      prompt = {
        targetKey: hitHospitalReceptionId ? `hospital_reception:${hosp.id}` : `hospital_bed:${hitHospitalBedId}`,
        title: hosp.name,
        subtitle: `${admitted.length}/${hosp.beds.length} Ward Beds Occupied · Your HP ${this.policeAndMedical.getPlayerHp()}%`,
        primaryLabel: 'Ward & Treatment [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitPoliceDesk) {
      prompt = {
        targetKey: 'police_desk',
        title: INDIAN_POLICE_STATION.name,
        subtitle: `${INDIAN_POLICE_STATION.tamilTitle} · Duty Inspector Desk`,
        primaryLabel: 'Talk to Duty Inspector [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitPetrolPump) {
      prompt = {
        targetKey: 'petrol_pump',
        title: INDIAN_PETROL_BUNK.name,
        subtitle: `${INDIAN_PETROL_BUNK.tamilTitle} · Fuel ₹${INDIAN_PETROL_BUNK.petrolPrice}/L & Service`,
        primaryLabel: 'Refuel & Repair Nearest Vehicle [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitAtmId) {
      const atm =
        hitAtmId === 'atm_kvb_main'
          ? {
              id: 'atm_kvb_main',
              bankName: 'Karur Vysya Bank (KVB)',
              label: 'Main Branch ATM & Teller Counter',
            }
          : ATM_KIOSKS.find((a) => a.id === hitAtmId) ?? ATM_KIOSKS[0];
      prompt = {
        targetKey: `atm_booth:${atm.id}`,
        title: atm.bankName,
        subtitle: `${atm.label} · Deposit & Withdraw Cash`,
        primaryLabel: 'Use Bank ATM [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitBusStopId) {
      const bs = DISTRICT_BUS_STOPS.find((s) => s.id === hitBusStopId) ?? DISTRICT_BUS_STOPS[0];
      prompt = {
        targetKey: `bus_stop:${bs.id}`,
        title: `${bs.label} · Kovai Town Bus`,
        subtitle: 'TNSTC City Bus · ₹15 Express Ticket to Any District Stop',
        primaryLabel: 'Board Town Bus [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitFightTarget) {
      const comp = this.policeAndMedical.getCombatant(hitFightTarget.id);
      prompt = {
        targetKey: `fight:${hitFightTarget.id}`,
        title: comp ? `${hitFightTarget.name} (HP ${comp.hp}/${comp.maxHp})` : hitFightTarget.name,
        subtitle: comp
          ? 'Fighting back! Punch [F / Click] or run away'
          : 'Kovai Nagar Citizen · Press [F / J / Click] to Punch',
        primaryLabel: comp ? 'Punch [F / Click]' : 'Punch / Fight [F / Click]',
        secondaryLabel: null,
        available: !held,
        unavailableReason: held ? 'Put down held item before fighting' : null,
      };
    } else if (hitLiftInfo) {
      const lm = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.id === hitLiftInfo.landmarkId);
      prompt = {
        targetKey: `lift:${hitLiftInfo.landmarkId}:${hitLiftInfo.floor}`,
        title: `${lm?.title ?? 'Building'} · Lift (F${hitLiftInfo.floor})`,
        subtitle:
          lm?.kind === 'college'
            ? 'Select Floor F1–F4 & View 10 Degree Courses'
            : 'Select Floor F1–F5 & View IT Studio Directory',
        primaryLabel: 'Use Elevator / Floor Directory [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitRtoCounter) {
      const rs = this.rtoSystem.getSnapshot();
      prompt = {
        targetKey: 'rto_counter:tn38',
        title: 'TN-38 Coimbatore South RTO Counter',
        subtitle: rs.hasPermanentDl
          ? `DL Active: ${rs.dlNumber} · Parivahan Counter`
          : rs.hasLlr
            ? `LLR Active (${rs.llrNumber}) · Apply Permanent Driving Track Test`
            : 'Apply Learner Licence (LLR ₹200) & Permanent DL Track Test',
        primaryLabel: 'Open RTO Licence Counter [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitTheatreDoor) {
      const isOpen = this.theatreVisuals.isDoorsOpen();
      prompt = {
        targetKey: 'theatredoor:main',
        title: 'Kaveri Cinemas 4K · Entrance Doors',
        subtitle: isOpen ? 'Doors open · Step inside Foyer, Stairs & Balcony' : 'Glass double doors closed',
        primaryLabel: isOpen ? 'Close Theatre Doors [E]' : 'Open Theatre Doors [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitTheatreSeatTier) {
      const ts = this.theatreSystem.getSnapshot();
      const hasTicketHere = ts.playerTicketTier === hitTheatreSeatTier && ts.playerAssignedSeat;
      const tierNames: Record<SeatTierId, string> = {
        stall: 'First Class / Stalls (Lower Hall)',
        circle: 'Deluxe Circle (Upper Stalls)',
        balcony: 'VIP Balcony (2F Deck)',
      };
      prompt = {
        targetKey: `theatresit:${hitTheatreSeatTier}`,
        title: hasTicketHere
          ? `Your Booked Seat: ${ts.playerAssignedSeat!.code} (${tierNames[hitTheatreSeatTier]})`
          : `Kaveri Cinemas · ${tierNames[hitTheatreSeatTier]}`,
        subtitle: hasTicketHere
          ? `Ticket Verified (${ts.movie.title}) · Sit & enjoy 4K Laser show`
          : 'Take a seat & watch the movie on the 4K Dolby Atmos screen',
        primaryLabel: hasTicketHere
          ? `Sit in Seat ${ts.playerAssignedSeat!.code} [E]`
          : 'Sit & Watch Movie [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitShowroomCounter) {
      prompt = {
        targetKey: 'showroom_counter:maruti_showroom',
        title: 'Maruti Suzuki Arena · Sales & Exchange Desk',
        subtitle: 'Buy Any New Car OR Exchange Old Car for 50% Half-Price Deal',
        primaryLabel: 'Open Car Showroom & Exchange [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitWin10Pc) {
      prompt = {
        targetKey: `win10pc:${hitWin10Pc.pcId}`,
        title: `Windows 10 Pro PC · ${hitWin10Pc.labTitle}`,
        subtitle: `${hitWin10Pc.buildingName} · VS Code, Terminal, Edge, Files & Calculator`,
        primaryLabel: 'Use Windows 10 Computer [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitTheatreTicket) {
      const ts = this.theatreSystem.getSnapshot();
      prompt = {
        targetKey: 'ticket_counter:kaveri',
        title: `Kaveri Cinemas Box Office · ${ts.movie.title}`,
        subtitle: ts.isHousefull
          ? 'HOUSEFULL! All 170 seats sold out'
          : `${ts.availableSeats}/${ts.totalSeats} seats open · Stall ₹80 · Circle ₹120 · Balcony ₹180`,
        primaryLabel: ts.isHousefull ? 'Open Box Office / Studio [E]' : 'Tickets, Movie & Banners [E]',
        secondaryLabel: null,
        available: true,
        unavailableReason: null,
      };
    } else if (hitLandmarkDoorKey) {
      const lDoor = this.cityMapLayer.getLandmarkDoor(hitLandmarkDoorKey);
      if (lDoor) {
        prompt = {
          targetKey: hitLandmarkDoorKey,
          title: `${lDoor.title}`,
          subtitle: lDoor.isOpen ? 'Entrance open · Walk inside to explore' : 'Glass double doors closed',
          primaryLabel: lDoor.isOpen ? 'Close Entrance [E]' : 'Open Entrance [E]',
          secondaryLabel: null,
          available: true,
          unavailableReason: null,
        };
      }
    } else if (hitPlacedEqId && this.construction) {
      const inst = this.construction.getPlacedEquipment().find((p) => p.instanceId === hitPlacedEqId);
      if (inst) {
        const bp = this.construction.getBlueprint(inst.blueprintId);
        const repairCost = this.construction.getRepairCost(inst.instanceId);
        const upgCost = Math.round(bp.upgradeBaseCost * inst.level);
        prompt = {
          targetKey: `placedeq:${inst.instanceId}`,
          title: `${bp.name} (Lv.${inst.level}/3)`,
          subtitle: inst.isBroken
            ? `Broken (0%) · Repair for ₹${repairCost}`
            : `Durability ${Math.round(inst.durability)}% · +Effects Active`,
          primaryLabel:
            repairCost > 0
              ? `Repair (₹${repairCost}) [E]`
              : inst.level < 3
                ? `Upgrade Lv.${inst.level + 1} (₹${upgCost}) [E]`
                : 'Max Level (Lv.3)',
          secondaryLabel: 'Rotate 90° [Click]',
          available: repairCost > 0 || inst.level < 3,
          unavailableReason: null,
        };
      }
    } else if (hitCustomerId) {
      prompt = this.interaction.describeTarget({ kind: 'customer', customerId: hitCustomerId });
    } else if (hitHandle) {
      prompt = this.interaction.describeTarget(hitHandle.ref);
    }

    // Update Object Highlighting ONLY when focused handle / held item / availability changed (zero wasted loops!)
    const highlightSig = `${hitHandle?.key ?? ''}|${held?.id ?? ''}|${prompt?.available ?? ''}|${this.interaction.isDoorOpen('fridge_door')}|${this.interaction.isDoorOpen('cabinet_door')}`;
    if (highlightSig !== this.lastHighlightSignature) {
      this.lastHighlightSignature = highlightSig;
      for (const item of this.world.interactables) {
        const isFocused = item === hitHandle;
        const ringMat = item.highlightRing.material as THREE.MeshBasicMaterial;

        if (isFocused && prompt) {
          ringMat.color.setHex(prompt.available ? 0xf4b956 : 0xe05a3a);
          ringMat.opacity = 0.78;
        } else if (held && item.ref.kind === 'slot') {
          const slot = this.interaction.getSlot(item.ref.slotId);
          const compatibleEmpty =
            slot &&
            !slot.occupantItemId &&
            slot.allowedCategories.includes(held.category) &&
            (!slot.requiresOpenStorageId || this.interaction.isDoorOpen(slot.requiresOpenStorageId));
          ringMat.color.setHex(0x7ecbb9);
          ringMat.opacity = compatibleEmpty ? 0.42 : 0.0;
        } else {
          ringMat.opacity = 0.0;
        }
        item.highlightRing.visible = ringMat.opacity > 0.01;

        for (const m of item.highlightMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            mat.emissive.copy(
              isFocused && prompt
                ? prompt.available
                  ? _highlightOk
                  : _highlightBlocked
                : _highlightOff,
            );
          }
        }
      }
    }

    this.focusedHandle = hitHandle;
    this.focusedCustomerId = hitCustomerId;
    this.focusedVehicleId = hitVehicleId;
    this.focusedOtherShopId = hitOtherShopId;
    this.focusedHouseDoorKey = hitHouseDoorKey;
    this.focusedHouseBedKey = hitHouseBedKey;
    this.focusedLandmarkDoorKey = hitLandmarkDoorKey;
    this.focusedBranchActionKey = hitBranchActionKey;
    this.focusedPlacedEqId = hitPlacedEqId;
    this.focusedCivicDoorKey = hitCivicDoorKey;
    this.focusedHospitalReceptionId = hitHospitalReceptionId;
    this.focusedHospitalBedId = hitHospitalBedId;
    this.focusedPoliceDesk = hitPoliceDesk;
    this.focusedPetrolPump = hitPetrolPump;
    this.focusedAtmId = hitAtmId;
    this.focusedBusStopId = hitBusStopId;
    this.focusedLiftInfo = hitLiftInfo;
    this.focusedRtoCounter = hitRtoCounter;
    this.focusedTheatreDoor = hitTheatreDoor;
    this.focusedTheatreTicket = hitTheatreTicket;
    this.focusedTheatreSeatTier = hitTheatreSeatTier;
    this.focusedShowroomCounter = hitShowroomCounter;
    this.focusedWin10Pc = hitWin10Pc;
    this.focusedFightTarget = hitFightTarget;
    this.focusedCustomerAvailable = prompt?.available ?? true;
    this.focusedHasSecondary = Boolean(prompt?.secondaryLabel);
    const sig = prompt
      ? `${prompt.targetKey}|${prompt.primaryLabel}|${prompt.secondaryLabel ?? ''}|${prompt.available}|${prompt.subtitle}`
      : '';
    if (sig !== this.lastPromptSignature) {
      this.lastPromptSignature = sig;
      this.callbacks.onPromptChange(prompt);
    }
  }

  private clearFocus(): void {
    if (
      this.focusedHandle !== null ||
      this.focusedCustomerId !== null ||
      this.focusedVehicleId !== null ||
      this.focusedOtherShopId !== null ||
      this.focusedHouseDoorKey !== null ||
      this.focusedHouseBedKey !== null ||
      this.focusedLandmarkDoorKey !== null ||
      this.focusedBranchActionKey !== null ||
      this.focusedPlacedEqId !== null ||
      this.focusedCivicDoorKey !== null ||
      this.focusedHospitalReceptionId !== null ||
      this.focusedHospitalBedId !== null ||
      this.focusedPoliceDesk ||
      this.focusedPetrolPump ||
      this.focusedAtmId !== null ||
      this.focusedBusStopId !== null ||
      this.focusedLiftInfo !== null ||
      this.focusedRtoCounter ||
      this.focusedTheatreDoor ||
      this.focusedTheatreTicket ||
      this.focusedTheatreSeatTier !== null ||
      this.focusedShowroomCounter ||
      this.focusedWin10Pc !== null ||
      this.focusedFightTarget !== null ||
      this.lastPromptSignature !== ''
    ) {
      this.focusedHandle = null;
      this.focusedCustomerId = null;
      this.focusedVehicleId = null;
      this.focusedOtherShopId = null;
      this.focusedHouseDoorKey = null;
      this.focusedHouseBedKey = null;
      this.focusedLandmarkDoorKey = null;
      this.focusedBranchActionKey = null;
      this.focusedPlacedEqId = null;
      this.focusedCivicDoorKey = null;
      this.focusedHospitalReceptionId = null;
      this.focusedHospitalBedId = null;
      this.focusedPoliceDesk = false;
      this.focusedPetrolPump = false;
      this.focusedAtmId = null;
      this.focusedBusStopId = null;
      this.focusedLiftInfo = null;
      this.focusedRtoCounter = false;
      this.focusedTheatreDoor = false;
      this.focusedTheatreTicket = false;
      this.focusedTheatreSeatTier = null;
      this.focusedShowroomCounter = false;
      this.focusedWin10Pc = null;
      this.focusedFightTarget = null;
      this.lastPromptSignature = '';
      this.callbacks.onPromptChange(null);
      for (const item of this.world.interactables) {
        (item.highlightRing.material as THREE.MeshBasicMaterial).opacity = 0;
        for (const m of item.highlightMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) mat.emissive.copy(_highlightOff);
        }
      }
    }
  }

  private applyLightingForTime(): void {
    const snap = this.gameManager.time.getSnapshot();
    const weather = this.cityWorld?.getWeather();
    const skyParams = computeAtmosphericSkyParams(snap.minuteOfDay, weather?.condition ?? 'clear_sun');

    // Update physically-based Three.js Sky Rayleigh/Mie scattering & real sun disk position
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms.turbidity.value = skyParams.turbidity;
    skyUniforms.rayleigh.value = skyParams.rayleigh;
    skyUniforms.mieCoefficient.value = skyParams.mieCoefficient;
    skyUniforms.mieDirectionalG.value = skyParams.mieDirectionalG;

    const phi = THREE.MathUtils.degToRad(90 - skyParams.sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(skyParams.sunAzimuthDeg);
    _skySunVec.setFromSphericalCoords(1, phi, theta);
    skyUniforms.sunPosition.value.copy(_skySunVec);

    const isNight = skyParams.starIntensity > 0.35;
    this.sky.visible = skyParams.starIntensity < 0.85;
    this.starDome.visible = skyParams.starIntensity > 0.03;
    this.starDome.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.starDomeMat.opacity = skyParams.starIntensity * 0.92;

    if (isNight) {
      const mPhi = THREE.MathUtils.degToRad(90 - skyParams.moonElevationDeg);
      const mTheta = THREE.MathUtils.degToRad(skyParams.moonAzimuthDeg);
      _lightVec.setFromSphericalCoords(1, mPhi, mTheta);
    } else {
      _lightVec.copy(_skySunVec);
    }

    // Sync scene horizon fog & background cleanly to day or starry night sky
    const bgHex = isNight ? skyParams.skyColorHex : skyParams.fogColorHex;
    (this.scene.background as THREE.Color).setHex(bgHex);
    this.fog.color.setHex(skyParams.fogColorHex);
    this.fog.density =
      (0.002 + (weather?.fogDensityBonus ?? 0) * 0.42) * this.qualityProfile.fogDensityScale;

    // Texel-snapped directional sun/moonlight shadows preventing shadow shimmer while moving
    const span = this.qualityProfile.shadowFrustumSpan;
    const texelSize = (span * 2) / this.qualityProfile.shadowMapSize;
    const snapX = Math.round(this.playerPos.x / texelSize) * texelSize;
    const snapZ = Math.round(this.playerPos.z / texelSize) * texelSize;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(
      snapX + _lightVec.x * 46,
      Math.max(9.0, _lightVec.y * 46),
      snapZ + _lightVec.z * 46,
    );
    this.sunLight.color.setHex(skyParams.sunColorHex);
    this.sunLight.intensity = skyParams.sunIntensity;

    const nightBlend = THREE.MathUtils.clamp((skyParams.starIntensity - 0.05) / 0.5, 0, 1);
    this.ambientLight.intensity = THREE.MathUtils.lerp(0.68, 0.36, nightBlend);

    this.hemiLight.color.setHex(skyParams.hemiSkyHex);
    this.hemiLight.groundColor.setHex(skyParams.hemiGroundHex);
    this.hemiLight.intensity = skyParams.hemiIntensity;
    this.renderer.toneMappingExposure = skyParams.exposure;

    const lightingPreset = this.construction?.getBranding().lightingPreset ?? 'warm_kadai';
    const presetMult =
      lightingPreset === 'festival_glow'
        ? 1.15
        : lightingPreset === 'cafe_amber'
          ? 1.06
          : lightingPreset === 'daylight_crisp'
            ? 0.92
            : 1.0;

    const presetColor =
      lightingPreset === 'festival_glow'
        ? 0xffcf63
        : lightingPreset === 'cafe_amber'
          ? 0xffa64d
          : lightingPreset === 'daylight_crisp'
            ? 0xfff3de
            : 0xffc178;

    const lampWarmth = skyParams.indoorWarmthFactor;
    const isOutdoorLampOn = isNight || skyParams.sunElevationDeg < 16;
    for (const bulb of this.world.pendantBulbs) {
      bulb.emissive.setHex(presetColor);
      bulb.emissiveIntensity = (0.32 + lampWarmth * 0.68) * presetMult;
    }
    const indoorIntensity =
      this.qualityProfile.tier === 'potato' ? 0 : (0.55 + lampWarmth * 1.15) * presetMult;
    for (const iLight of this.world.interiorLights) {
      iLight.color.setHex(presetColor);
      iLight.intensity = indoorIntensity;
    }

    // Pooled warm amber streetlamp PointLights nearest the player (zero-alloc top-K cache)
    const activeLampBudget = isNight || skyParams.sunElevationDeg < 14
      ? Math.min(this.pooledNightLights.length, this.qualityProfile.maxPointLights)
      : 0;
    const lamps = this.cityMapLayer.streetLampPositions;
    if (activeLampBudget > 0 && lamps.length > 0) {
      const lampShiftSq = Number.isNaN(this.lastLampSortX)
        ? Number.POSITIVE_INFINITY
        : (this.playerPos.x - this.lastLampSortX) ** 2 + (this.playerPos.z - this.lastLampSortZ) ** 2;
      if (lampShiftSq > 6.25 || this.lastLampSortBudget !== activeLampBudget) {
        this.lastLampSortX = this.playerPos.x;
        this.lastLampSortZ = this.playerPos.z;
        this.lastLampSortBudget = activeLampBudget;
        const selIdx = this.nearestLampIndicesScratch;
        const selDist = this.nearestLampDistScratch;
        selIdx.length = 0;
        selDist.length = 0;
        for (let idx = 0; idx < lamps.length; idx++) {
          const lp = lamps[idx];
          const dSq = (lp.x - this.playerPos.x) ** 2 + (lp.z - this.playerPos.z) ** 2;
          if (selIdx.length < activeLampBudget) {
            let pos = selIdx.length;
            selIdx.push(idx);
            selDist.push(dSq);
            while (pos > 0 && selDist[pos] < selDist[pos - 1]) {
              const ti = selIdx[pos];
              selIdx[pos] = selIdx[pos - 1];
              selIdx[pos - 1] = ti;
              const td = selDist[pos];
              selDist[pos] = selDist[pos - 1];
              selDist[pos - 1] = td;
              pos--;
            }
          } else if (dSq < selDist[activeLampBudget - 1]) {
            let pos = activeLampBudget - 1;
            selIdx[pos] = idx;
            selDist[pos] = dSq;
            while (pos > 0 && selDist[pos] < selDist[pos - 1]) {
              const ti = selIdx[pos];
              selIdx[pos] = selIdx[pos - 1];
              selIdx[pos - 1] = ti;
              const td = selDist[pos];
              selDist[pos] = selDist[pos - 1];
              selDist[pos - 1] = td;
              pos--;
            }
          }
        }
      }
      for (let i = 0; i < this.pooledNightLights.length; i++) {
        const light = this.pooledNightLights[i];
        if (i < activeLampBudget && i < this.nearestLampIndicesScratch.length) {
          const lp = lamps[this.nearestLampIndicesScratch[i]];
          light.position.set(lp.x, 4.9, lp.z);
          light.intensity = (0.75 + lampWarmth * 0.45) * presetMult;
        } else {
          light.intensity = 0;
        }
      }
    } else {
      this.lastLampSortBudget = 0;
      for (const light of this.pooledNightLights) {
        light.intensity = 0;
      }
    }

    const hourAngle = -((snap.hour % 12) + snap.minute / 60) * ((Math.PI * 2) / 12);
    const minAngle = -(snap.minute / 60) * Math.PI * 2;
    this.world.clockHourHand.rotation.z = hourAngle;
    this.world.clockMinuteHand.rotation.z = minAngle;
  }

  private updateAmbientAnimations(tSec: number, dt: number, wallDt = dt): void {
    // Smoothly roll up/down the corrugated steel shop shutter door in ~0.7s real wall-clock time
    const targetShutter = this.interaction.isShopShutterOpen() ? 1 : 0;
    if (Math.abs(this.world.shopShutter.openProgress - targetShutter) > 0.001) {
      const speed = targetShutter > this.world.shopShutter.openProgress ? 1.5 : 1.9;
      if (targetShutter > this.world.shopShutter.openProgress) {
        this.world.shopShutter.openProgress = Math.min(1, this.world.shopShutter.openProgress + wallDt * speed);
      } else {
        this.world.shopShutter.openProgress = Math.max(0, this.world.shopShutter.openProgress - wallDt * speed);
      }
    this.applyShutterVisualTransform();
    }

    // Smoothly swing hinged doors (Refrigerator & Spice Cabinet)
    const doorAlpha = 1 - Math.exp(-8.5 * dt);
    for (const door of this.world.hingedDoors.values()) {
      const target = this.interaction.isDoorOpen(door.doorId) ? door.openAngleY : door.closedAngleY;
      door.currentAngleY = THREE.MathUtils.lerp(door.currentAngleY, target, doorAlpha);
      door.pivot.rotation.y = door.currentAngleY;
    }

    // Live Single Default Gas Stove Flame & Knob Animation (Off / On)
    const eq = this.interaction.getEquipmentState();
    const burnerOn = eq.stoveBurnerOn;
    this.world.stoveFlameGroup.visible = burnerOn;
    const targetKnobRot = burnerOn ? -1.4 : 0;
    this.world.stoveKnobMesh.rotation.y = THREE.MathUtils.lerp(
      this.world.stoveKnobMesh.rotation.y,
      targetKnobRot,
      1 - Math.exp(-12 * dt),
    );
    if (burnerOn && this.qualityProfile.maxPointLights > 0) {
      const pulse = 0.92 + Math.sin(tSec * 24) * 0.1 + Math.cos(tSec * 37) * 0.06;
      this.world.stoveFlameGroup.scale.set(1.02, 1.04 * pulse, 1.02);
      this.world.stoveFlameLight.intensity = 1.05 * pulse;
    } else if (burnerOn) {
      const pulse = 0.92 + Math.sin(tSec * 24) * 0.1;
      this.world.stoveFlameGroup.scale.set(1.02, 1.04 * pulse, 1.02);
      this.world.stoveFlameLight.intensity = 0;
    } else {
      this.world.stoveFlameLight.intensity = 0;
    }

    // Live Patila Boiling Bubbles, Floating Tea/Spice Particles, Simmering Froth Collar & Rising Steam
    const cooking = this.interaction.getCookingSystem();
    const cookSnap = cooking?.getVesselSnapshot() ?? null;

    // Stone Mortar crushed aromatic mound visibility & pounding pestle stroke
    if (this.mortarCrushAnimTimer > 0) {
      this.mortarCrushAnimTimer = Math.max(0, this.mortarCrushAnimTimer - dt);
    }
    this.world.mortarFillMesh.visible = (cookSnap?.mortarCount ?? 0) > 0;
    if (this.mortarCrushAnimTimer > 0) {
      const p = 1 - this.mortarCrushAnimTimer / 0.56;
      const stroke = Math.abs(Math.sin(p * Math.PI * 2.5));
      this.world.mortarPestleStick.position.y = 0.135 + stroke * 0.055;
      this.world.mortarPestleStick.rotation.x = 0.24 - stroke * 0.16;
    } else {
      this.world.mortarPestleStick.position.y = 0.135;
      this.world.mortarPestleStick.rotation.x = 0.24;
    }
    const patilaVisual = this.world.holdableProps.get('item_copper_patila');
    const patilaGroup = patilaVisual?.group;
    if (cookSnap && patilaGroup && patilaVisual) {
      const hasLiquid = cookSnap.totalLiquidUnits > 0 || cookSnap.ingredientCount > 0;
      const hasMilk = (cookSnap.ingredients['fresh_milk'] ?? 0) > 0;
      const boilFactor =
        hasLiquid && cookSnap.temperatureC >= 68 && cookSnap.stage !== 'Burnt'
          ? Math.min(1, (cookSnap.temperatureC - 68) / 32)
          : 0;
      const baseDepth = 0.026 + Math.min(0.076, cookSnap.totalLiquidUnits * 0.045);
      const wavePulse = boilFactor > 0.2 ? Math.sin(tSec * 11) * 0.0025 * boilFactor : 0;
      const milkRise = hasMilk ? boilFactor * 0.016 : boilFactor * 0.005;
      const liquidSurfaceY = Math.min(0.128, 0.015 + baseDepth + milkRise + wavePulse);

      if (patilaVisual.liquidMesh) {
        patilaVisual.liquidMesh.visible = hasLiquid;
        this.world.patilaLiquidBodyMesh.visible = hasLiquid;
        if (hasLiquid) {
          this.world.patilaLiquidBodyMesh.scale.set(1, Math.max(0.01, liquidSurfaceY - 0.015), 1);
          patilaVisual.liquidMesh.position.y = liquidSurfaceY;
        }
      }

      // Simmering creamy froth collar on milk tea
      const showFroth = hasLiquid && hasMilk && cookSnap.temperatureC >= 80 && cookSnap.stage !== 'Burnt';
      this.world.patilaFrothMesh.visible = showFroth;
      if (showFroth) {
        const frothStrength = Math.min(1, (cookSnap.temperatureC - 78) / 22);
        const wobble = 0.96 + Math.sin(tSec * 14) * 0.04;
        this.world.patilaFrothMesh.position.y = liquidSurfaceY + 0.004;
        this.world.patilaFrothMesh.scale.set(wobble, 0.55 + frothStrength * 0.65, wobble);
      }

      // Real boiling bubbles rising & popping across the tea surface
      const showBubbles = hasLiquid && cookSnap.temperatureC >= 68 && cookSnap.stage !== 'Burnt';
      this.world.patilaBubblesMesh.visible = showBubbles;
      if (showBubbles) {
        const bubbleSpeed = 0.9 + boilFactor * 2.1;
        const activeCount = Math.max(5, Math.round(5 + boilFactor * 15));
        for (let i = 0; i < 20; i++) {
          if (i >= activeCount) {
            _steamScale.setScalar(0.0001);
            _steamPos.set(0, -1, 0);
            _steamQuat.identity();
            _steamMatrix.compose(_steamPos, _steamQuat, _steamScale);
            this.world.patilaBubblesMesh.setMatrixAt(i, _steamMatrix);
            continue;
          }
          const phase = (tSec * bubbleSpeed + i * 0.37) % 1;
          const angle = i * 2.39996 + Math.sin(tSec * 1.4 + i) * 0.25;
          const radial = 0.015 + ((i * 0.618) % 1) * 0.092;
          const bx = Math.cos(angle) * radial;
          const bz = Math.sin(angle) * radial;
          const by = liquidSurfaceY - 0.004 + phase * 0.012;
          const bScale = Math.sin(phase * Math.PI) * (0.45 + boilFactor * 0.85);
          _steamPos.set(bx, by, bz);
          _steamQuat.identity();
          _steamScale.setScalar(Math.max(0.01, bScale));
          _steamMatrix.compose(_steamPos, _steamQuat, _steamScale);
          this.world.patilaBubblesMesh.setMatrixAt(i, _steamMatrix);
        }
        this.world.patilaBubblesMesh.instanceMatrix.needsUpdate = true;
      }

      // Real floating tea leaves / ginger / spice bits swirling in the pan
      const dryCount = Object.entries(cookSnap.ingredients).reduce(
        (acc, [k, v]) => (k !== 'water' && k !== 'fresh_milk' && k !== 'lemon_juice' && v > 0 ? acc + 1 : acc),
        0,
      );
      const showBits = hasLiquid && dryCount > 0;
      this.world.patilaIngredientsMesh.visible = showBits;
      if (showBits) {
        const swirlSpeed = 0.35 + boilFactor * 1.45;
        const visibleBits = Math.min(16, 4 + dryCount * 3);
        for (let i = 0; i < 16; i++) {
          if (i >= visibleBits) {
            _steamScale.setScalar(0.0001);
            _steamPos.set(0, -1, 0);
            _steamQuat.identity();
            _steamMatrix.compose(_steamPos, _steamQuat, _steamScale);
            this.world.patilaIngredientsMesh.setMatrixAt(i, _steamMatrix);
            continue;
          }
          const orbitAngle = i * 1.73 + tSec * swirlSpeed * (i % 2 === 0 ? 1 : 0.75);
          const radial = 0.018 + ((i * 0.41) % 1) * 0.088;
          const px = Math.cos(orbitAngle) * radial;
          const pz = Math.sin(orbitAngle) * radial;
          const py = liquidSurfaceY + 0.001 + Math.sin(tSec * 4 + i * 1.9) * 0.003 * (0.3 + boilFactor);
          _steamPos.set(px, py, pz);
          _steamSpinQuat.setFromAxisAngle(_steamZAxis, tSec * 2 + i);
          _steamScale.set(1.1, 0.5, 0.85);
          _steamMatrix.compose(_steamPos, _steamSpinQuat, _steamScale);
          this.world.patilaIngredientsMesh.setMatrixAt(i, _steamMatrix);
        }
        this.world.patilaIngredientsMesh.instanceMatrix.needsUpdate = true;
      }

      const vaporActive =
        cookSnap.ingredientCount > 0 && (cookSnap.temperatureC >= 55 || cookSnap.stage === 'Burnt');
      if (vaporActive) {
        const isSmoke = cookSnap.stage === 'Burnt' || cookSnap.burnMeter >= 65;
        this.world.patilaVaporMat.color.setHex(isSmoke ? 0x3a322c : 0xfff5e4);
        this.world.patilaVaporMat.opacity = isSmoke
          ? 0.48
          : Math.min(0.45, ((cookSnap.temperatureC - 55) / 45) * 0.45);
        const origin = patilaGroup.position;
        for (let i = 0; i < 12; i++) {
          const phase = (this.patilaVaporOffsets[i] + tSec * (isSmoke ? 0.52 : 0.38)) % 1;
          const vx = origin.x + Math.sin(tSec * 2.2 + i * 1.6) * (0.02 + phase * 0.11);
          const vy = origin.y + liquidSurfaceY + 0.04 + phase * 0.65;
          const vz = origin.z + Math.cos(tSec * 1.7 + i * 1.1) * (0.02 + phase * 0.09);
          const sc = Math.sin(phase * Math.PI) * (0.55 + phase * 1.25);
          _steamPos.set(vx, vy, vz);
          _steamSpinQuat.setFromAxisAngle(_steamZAxis, tSec * 0.5 + i * 0.9);
          _steamQuat.copy(this.camera.quaternion).multiply(_steamSpinQuat);
          _steamScale.setScalar(Math.max(0.01, sc));
          _steamMatrix.compose(_steamPos, _steamQuat, _steamScale);
          this.world.patilaVaporMesh.setMatrixAt(i, _steamMatrix);
        }
        this.world.patilaVaporMesh.instanceMatrix.needsUpdate = true;
      } else {
        this.world.patilaVaporMat.opacity = 0;
      }
    }

    // Billboarded feathered volumetric samovar steam wisps
    for (let i = 0; i < 24; i++) {
      const phase = (this.steamOffsets[i] + tSec * 0.34) % 1;
      const sx = this.world.steamOrigin.x + Math.sin(tSec * 1.6 + i * 1.3) * (0.04 + phase * 0.16);
      const sy = this.world.steamOrigin.y + phase * 0.96;
      const sz = this.world.steamOrigin.z + Math.cos(tSec * 1.3 + i * 0.9) * (0.03 + phase * 0.12);
      const scale = Math.sin(phase * Math.PI) * (0.65 + phase * 1.35);
      _steamPos.set(sx, sy, sz);
      _steamSpinQuat.setFromAxisAngle(_steamZAxis, tSec * 0.4 + i * 0.65);
      _steamQuat.copy(this.camera.quaternion).multiply(_steamSpinQuat);
      _steamScale.setScalar(Math.max(0.01, scale));
      _steamMatrix.compose(_steamPos, _steamQuat, _steamScale);
      this.world.steamMesh.setMatrixAt(i, _steamMatrix);
    }
    this.world.steamMesh.instanceMatrix.needsUpdate = true;

    // Gentle rotating South Indian brass ceiling fan inside Chai Adda
    const fanSpeed = dt * (this.interaction.isShopShutterOpen() ? 4.8 : 1.4);
    this.world.ceilingFanPivot.rotation.y += fanSpeed;

    // Live continuous Coimbatore ambient & boiling audio update (throttled ~8Hz)
    this.ambienceCooldown -= dt;
    if (this.ambienceCooldown <= 0) {
      this.ambienceCooldown = 0.12;
      const timeSnap = this.gameManager.time.getSnapshot();
      const weather = this.cityWorld?.getWeather();
      const skyParams = computeAtmosphericSkyParams(timeSnap.minuteOfDay, weather?.condition ?? 'clear_sun');
      const boil = computeBoilingAudioParams(
        eq.flameLevel,
        cookSnap?.temperatureC ?? 28,
        cookSnap?.overflowMeter ?? 0,
        cookSnap?.stage === 'Burnt',
      );
      this.sound.updateAmbience({
        isPlaying: this.gameManager.getState() === 'Playing' && !this.modalBlocking,
        isIndoors: getSurfaceMaterialAt(this.playerPos.x, this.playerPos.z) === 'tile',
        shutterOpen: this.interaction.isShopShutterOpen(),
        isRaining: (weather?.rainIntensity ?? 0) > 0.2,
        dayBirdMix: skyParams.dayBirdMix,
        nightCricketMix: skyParams.nightCricketMix,
        boil,
      });
    }

    for (let i = 0; i < this.world.palmCrowns.length; i++) {
      this.world.palmCrowns[i].rotation.z = Math.sin(tSec * 0.9 + i * 1.7) * 0.045;
      this.world.palmCrowns[i].rotation.x = Math.cos(tSec * 0.7 + i) * 0.03;
    }

    const flicker = 0.92 + Math.sin(tSec * 11) * 0.08 + Math.cos(tSec * 17) * 0.05;
    this.world.vilakkuFlame.scale.set(1, flicker, 1);

    // Live 3D Delivery Vehicle animation on Coimbatore Rd during wholesale drops
    if (this.supplyChain) {
      const vState = this.supplyChain.getDeliveryVehicleState();
      const veh = this.world.deliveryVehicle;
      veh.group.visible = vState.active;
      if (vState.active) {
        const targetX = -16 + vState.progress * 32;
        veh.group.position.x = targetX;
        const moving = vState.phase === 'Arriving' || vState.phase === 'Departing';
        veh.group.position.y = 0.02 + (moving ? Math.abs(Math.sin(tSec * 22)) * 0.022 : 0);
        if (moving) {
          for (const w of veh.wheels) {
            w.rotation.z -= dt * 11;
          }
        }
      }
    }
    const timeSnap = this.gameManager.time.getSnapshot();
    const weather: WeatherState = this.cityWorld?.getWeather() ?? {
      condition: 'clear_sun',
      label: 'Warm Kovai Sun',
      rainIntensity: 0,
      fogDensityBonus: 0,
      hotChaiDemandMultiplier: 1.0,
      temperatureC: 31,
      forecastNote: '',
    };
    const skyParams = computeAtmosphericSkyParams(timeSnap.minuteOfDay, weather.condition);

    if (this.cityWorld) {
      this.expansionVisuals.updateAmbient(dt, timeSnap.sunElevation, weather);
    }

    // Sync branch staff counts onto Kovai Nagar kiosks so hired outer-branch employees appear behind counters
    if (this.employees) {
      const staffCounts: Partial<Record<DistrictId, number>> = {};
      for (const d of this.cityWorld?.getDistricts() ?? []) {
        if (d.id !== 'central_market') {
          staffCounts[d.id] = this.employees.getEmployees(d.id).length;
        }
      }
      this.cityMapLayer.syncBranchStaffCounts(staffCounts);
    }

    if (this.waypointBeaconGroup.visible && this.waypointBeaconRing) {
      this.waypointBeaconRing.rotation.z = tSec * 1.4;
      const pulse = 0.34 + Math.sin(tSec * 3.5) * 0.1;
      if (this.waypointBeaconMat) this.waypointBeaconMat.opacity = pulse;
    }

    this.navUiCooldown -= dt;
    if (this.navUiCooldown <= 0) {
      this.navUiCooldown = 0.12;
      const nx = Math.round(this.playerPos.x * 10) / 10;
      const nz = Math.round(this.playerPos.z * 10) / 10;
      const nyaw = Math.round(this.playerYaw * 50) / 50;
      const nSig = `${nx}|${nz}|${nyaw}`;
      if (nSig !== this.lastNavSig) {
        this.lastNavSig = nSig;
        this.callbacks.onPlayerNavChange?.({ x: nx, z: nz, yaw: this.playerYaw });
      }
    }

    // Update Kovai Nagar streetscape, canal water ripples, proximity city buildings & Coimbatore GLB layer
    this.cityMapLayer.update(
      tSec,
      timeSnap.sunElevation,
      skyParams.skyColorHex,
      skyParams.fogColorHex,
      this.fog.density,
      weather,
      this.qualityProfile.tier,
      this.playerPos.x,
      this.playerPos.z,
      this.cityWorld?.getUnlockedDistrictIds() ?? ['central_market'],
      _lightVec,
      timeSnap.minuteOfDay,
    );
    this.coimbatoreWorldLayer.update(tSec, timeSnap.sunElevation, this.playerPos.x, this.playerPos.z);
  }

  private rebuildStaticColliders(): void {
    this.baseColliders.length = 0;
    this.baseColliders.push(
      ...(this.expansionVisuals?.getStreetColliders() ?? []),
      ...(this.otherShopsVisuals?.colliders ?? []),
      ...(this.livingHouses?.staticColliders ?? []),
      ...(this.cityMapLayer?.colliders ?? []),
      ...(this.coimbatoreWorldLayer?.colliders ?? []),
    );
    this.staticColliders.length = 0;
    this.staticColliders.push(...this.world.colliders, ...this.baseColliders);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.documentElement.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointercancel', this.onPointerCancel);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    delete (window as unknown as Record<string, unknown>).__chaiEngineState;

    window.clearTimeout(this.loadingFallbackTimer);
    this.unsubInventoryVisuals?.();
    this.unsubAssetSync?.();
    this.unsubPreloadProgress?.();
    this.unsubShopNight?.();
    this.firstPersonRig.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.starDome.geometry.dispose();
    this.starDomeMat.dispose();
    this.customerVisuals.dispose();
    this.employeeVisuals.dispose();
    this.expansionVisuals.dispose();
    this.cityMapLayer.dispose();
    this.otherShopsVisuals.dispose();
    this.livingHouses.dispose();
    this.waypointBeaconMat?.dispose();
    for (const ch of this.waypointBeaconGroup.children) {
      (ch as THREE.Mesh).geometry?.dispose();
    }
    this.vehicleVisuals.dispose();
    this.ambientPedestrianVisuals.dispose();
    this.coimbatoreCitizenCrowd.dispose();
    this.civicFacilities.dispose();
    this.theatreVisuals.dispose();
    this.policeHospitalVisuals.dispose();
    this.coimbatoreWorldLayer.dispose();
    this.world.dispose();
    this.assetLibrary.dispose();
    this.textures.dispose();
    this.envTexture?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
