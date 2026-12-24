import { useCallback, useEffect, useRef, useState } from 'react';
import { CityWorldSystem } from './core/cityWorld';
import { ConstructionSystem } from './core/construction';
import {
  ChaiCookingSystem,
  type CustomerOrderTicket,
  type VesselCookingSnapshot,
} from './core/cooking';
import { CustomerAISystem, type CustomerOrderState } from './core/customers';
import { EmployeeAISystem } from './core/employees';
import {
  PhysicalInteractionSystem,
  type HoldableItemState,
  type InteractionPromptView,
} from './core/interaction';
import { OnlineDeliverySystem } from './core/onlineDelivery';
import { ReputationSystem } from './core/reputation';
import { GameManager } from './core/Services';
import { SupplyChainSystem } from './core/supplyChain';
import {
  DEFAULT_QUALITY_PRESET,
  type GraphicsQualityPreset,
} from './core/qualitySettings';
import type {
  DaySummarySnapshot,
  GameState,
  ProgressionSnapshot,
  StationId,
  TimeSnapshot,
} from './core/types';
import { shouldForceCssLandscape } from './core/viewportOrientation';
import { SoundEngine } from './engine/audio';
import { OtherShopsSystem, type OtherShopId } from './core/otherShops';
import { DrivableVehicleSystem } from './core/vehicles';
import type { ChaiShopEngine, BuildPreviewHudState, DrivingHudState } from './engine/ChaiShopEngine';
import { GameHud } from './components/GameHud';
import { GameOverModal, MainMenuSettingsModal, PauseModal } from './components/GameModals';
import { HospitalModal } from './components/HospitalModal';
import { OtherShopModal } from './components/OtherShopModal';
import { PoliceEncounterModal } from './components/PoliceEncounterModal';
import { StationModal } from './components/StationModal';
import { AtmModal } from './components/AtmModal';
import { BusTravelModal } from './components/BusTravelModal';
import { BuildingLiftModal } from './components/BuildingLiftModal';
import { RtoModal } from './components/RtoModal';
import { TheatreModal } from './components/TheatreModal';
import { ShowroomModal } from './components/ShowroomModal';
import { Win10PcModal, type Win10PcContext } from './components/Win10PcModal';
import type { EmergencyMissionHudState } from './core/emergencyMissions';
import type { RtoSnapshot } from './core/rtoLicensing';
import type { TheatreSnapshot } from './core/theatreSystem';
import { ATM_KIOSKS } from './core/civicFacilities';
import type {
  JailStatusSnapshot,
  PoliceEncounterSnapshot,
  RadarBlipSnapshot,
} from './core/policeAndMedical';
import { LoadingOverlay } from './components/LoadingOverlay';
import { IntroOverlay } from './components/IntroOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import {
  FullTutorialModal,
  isTutorialCompleted,
  setTutorialCompleted,
  TutorialCoachCard,
  type TutorialLiveState,
} from './components/TutorialOverlay';

function computeViewportOrientationState(): {
  isCssRotatedLandscape: boolean;
  isTouchControlsActive: boolean;
} {
  if (typeof window === 'undefined') {
    return { isCssRotatedLandscape: false, isTouchControlsActive: false };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouchLike =
    window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const isCssRotatedLandscape = shouldForceCssLandscape(w, h, isTouchLike);
  const effectiveHeight = isCssRotatedLandscape ? w : h;
  const isTouchControlsActive = isTouchLike || isCssRotatedLandscape || effectiveHeight <= 540;
  return { isCssRotatedLandscape, isTouchControlsActive };
}

function tryLockNativeLandscape(): void {
  try {
    const ori = (screen as unknown as { orientation?: { lock?: (o: string) => Promise<void> } })
      .orientation;
    ori?.lock?.('landscape')?.catch?.(() => {});
  } catch {
    // Fallback CSS landscape stage handles portrait devices automatically
  }
}

function mapStateToDataset(state: GameState): string {
  switch (state) {
    case 'MainMenu':
      return 'title';
    case 'Playing':
      return 'playing';
    case 'Paused':
      return 'paused';
    case 'GameOver':
      return 'gameover';
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const gameManagerRef = useRef<GameManager | null>(null);
  const cookingRef = useRef<ChaiCookingSystem | null>(null);
  const customerRef = useRef<CustomerAISystem | null>(null);
  const interactionRef = useRef<PhysicalInteractionSystem | null>(null);
  const supplyRef = useRef<SupplyChainSystem | null>(null);
  const employeeRef = useRef<EmployeeAISystem | null>(null);
  const constructionRef = useRef<ConstructionSystem | null>(null);
  const reputationRef = useRef<ReputationSystem | null>(null);
  const onlineDeliveryRef = useRef<OnlineDeliverySystem | null>(null);
  const cityWorldRef = useRef<CityWorldSystem | null>(null);
  const otherShopsRef = useRef<OtherShopsSystem | null>(null);
  const vehiclesRef = useRef<DrivableVehicleSystem | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const engineRef = useRef<ChaiShopEngine | null>(null);

  if (!gameManagerRef.current) {
    gameManagerRef.current = new GameManager();
  }
  if (!cookingRef.current) {
    cookingRef.current = new ChaiCookingSystem(gameManagerRef.current);
  }
  if (!customerRef.current) {
    customerRef.current = new CustomerAISystem(gameManagerRef.current, cookingRef.current);
  }
  if (!interactionRef.current) {
    interactionRef.current = new PhysicalInteractionSystem(cookingRef.current, customerRef.current);
  }
  if (!supplyRef.current) {
    supplyRef.current = new SupplyChainSystem(gameManagerRef.current);
  }
  if (!employeeRef.current) {
    employeeRef.current = new EmployeeAISystem(
      gameManagerRef.current,
      cookingRef.current,
      customerRef.current,
    );
  }
  if (!constructionRef.current) {
    constructionRef.current = new ConstructionSystem(gameManagerRef.current);
  }
  if (!reputationRef.current) {
    reputationRef.current = new ReputationSystem(gameManagerRef.current);
  }
  if (!onlineDeliveryRef.current) {
    onlineDeliveryRef.current = new OnlineDeliverySystem(gameManagerRef.current, cookingRef.current);
    onlineDeliveryRef.current.attachReputationSystem(reputationRef.current);
  }
  if (!cityWorldRef.current) {
    cityWorldRef.current = new CityWorldSystem(gameManagerRef.current);
  }
  if (!otherShopsRef.current) {
    otherShopsRef.current = new OtherShopsSystem(gameManagerRef.current);
  }
  if (!vehiclesRef.current) {
    vehiclesRef.current = new DrivableVehicleSystem();
  }
  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }

  const gm = gameManagerRef.current;
  const cookingSys = cookingRef.current;
  const customerSys = customerRef.current;
  const interactionSys = interactionRef.current;
  const supplySys = supplyRef.current;
  const employeeSys = employeeRef.current;
  const constructionSys = constructionRef.current;
  const reputationSys = reputationRef.current;
  const onlineDeliverySys = onlineDeliveryRef.current;
  const cityWorldSys = cityWorldRef.current;
  const otherShopsSys = otherShopsRef.current;
  const vehiclesSys = vehiclesRef.current;

  // Wire live cross-service gameplay hooks so Reviews, Traffic, Equipment Bonuses & Kovai Nagar stay 100% synced
  customerSys.setGameplayHooks(() => {
    const bonuses = constructionSys.getGameplayBonuses();
    const customSeats = constructionSys
      .getPlacedEquipment()
      .filter((inst) => inst.blueprintId === 'eq_seating_table' && !inst.isBroken)
      .flatMap((inst, idx) => [
        {
          pos: { x: inst.x, z: inst.z - 0.52 },
          approachPos: { x: inst.x, z: inst.z - 0.95 },
          faceYaw: 0,
          label: `Custom Table ${idx + 1} (Seat A)`,
        },
        {
          pos: { x: inst.x, z: inst.z + 0.52 },
          approachPos: { x: inst.x, z: inst.z + 0.95 },
          faceYaw: Math.PI,
          label: `Custom Table ${idx + 1} (Seat B)`,
        },
      ])
      .slice(0, bonuses.extraSeats);
    const staff = employeeSys.getEmployees('central_market');
    const staffBehavior =
      staff.length > 0
        ? Math.round(staff.reduce((s, e) => s + e.performanceRating, 0) / staff.length)
        : 84;
    const cleanliness = Math.min(100, employeeSys.getCleanliness() + bonuses.cleanlinessBonus);
    const tierTraffic = 1 + constructionSys.getCurrentTier().trafficBonusPct / 100;
    const trafficMultiplier =
      reputationSys.getTrafficMultiplier() *
      cityWorldSys.getCombinedFootfallMultiplier() *
      tierTraffic;

    return {
      trafficMultiplier,
      drinkQualityBonus: bonuses.drinkQualityBonus,
      checkoutTipBonus: bonuses.checkoutTipBonus,
      customSeats,
      getCustomerLoyaltyTip: (name) => reputationSys.getCustomerLoyaltyTip(name),
      onOrderCompleted: (ev) => {
        reputationSys.recordExperience({
          customerName: ev.customerName,
          recipeId: ev.recipeId,
          recipeName: ev.recipeName,
          channel: 'ShopCounter',
          matchedOrder: ev.matchedOrder,
          drinkQualityScore: ev.drinkQualityScore,
          actualPrice: ev.actualPrice,
          fairBasePrice: ev.fairBasePrice,
          waitPatienceRatio: ev.waitPatienceRatio,
          shopCleanliness: cleanliness,
          staffBehaviorScore: staffBehavior,
          seatingComfortScore: bonuses.seatingComfortScore,
          servedBy: ev.servedBy,
        });
        cityWorldSys.recordBranchSale(ev.totalPayout, reputationSys.getAverageStars(), 'central_market');
      },
      onOrderExpired: (customerName, recipeName) => {
        reputationSys.recordMissedCustomer(customerName, recipeName, cleanliness);
      },
    };
  });

  employeeSys.setBranchSimContext(() => {
    const bonuses = constructionSys.getGameplayBonuses();
    const weather = cityWorldSys.getWeather();
    const districts = cityWorldSys.getDistricts();
    return {
      getBranchMultipliers: (districtId) => {
        const d = districts.find((x) => x.id === districtId) ?? districts[0];
        return {
          districtName: d.name,
          footfallMultiplier: d.footfallMultiplier,
          priceToleranceMultiplier: d.priceToleranceMultiplier,
          weatherMultiplier: weather.hotChaiDemandMultiplier,
          cookSpeedMultiplier: bonuses.cookSpeedMultiplier,
        };
      },
      onBranchSale: (districtId, earned) => {
        cityWorldSys.recordBranchSale(earned, reputationSys.getAverageStars(), districtId);
      },
    };
  });

  const [gameState, setGameState] = useState<GameState>(() => gm.getState());
  const [timeSnap, setTimeSnap] = useState<TimeSnapshot>(() => gm.time.getSnapshot());
  const [cash, setCash] = useState<number>(() => gm.economy.getBalance());
  const [progression, setProgression] = useState<ProgressionSnapshot>(() =>
    gm.progression.getSnapshot(),
  );
  const [playerNeeds, setPlayerNeeds] = useState(() => gm.getPlayerNeeds());
  const [daySummary, setDaySummary] = useState<DaySummarySnapshot | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => gm.saveManager.hasSave());
  const [muted, setMuted] = useState<boolean>(false);
  const [interactionDistance, setInteractionDistance] = useState<number>(() =>
    interactionSys.getInteractionDistance(),
  );
  const [forceTouchControls, setForceTouchControls] = useState<boolean>(false);
  const [prompt, setPrompt] = useState<InteractionPromptView | null>(null);
  const [heldItem, setHeldItem] = useState<HoldableItemState | null>(null);
  const [vesselSnap, setVesselSnap] = useState<VesselCookingSnapshot>(() =>
    cookingSys.getVesselSnapshot(),
  );
  const [currentOrder, setCurrentOrder] = useState<CustomerOrderTicket>(() =>
    cookingSys.getCurrentOrder(),
  );
  const [activeOrders, setActiveOrders] = useState<CustomerOrderState[]>(() =>
    customerSys.getActiveOrders(),
  );
  const [servedToday, setServedToday] = useState<number>(0);
  const [supplyAlertCount, setSupplyAlertCount] = useState<number>(() =>
    supplySys.getShortageAlerts().length,
  );
  const [activeDeliveriesCount, setActiveDeliveriesCount] = useState<number>(0);
  const [activeStaffCount, setActiveStaffCount] = useState<number>(0);
  const [onlineOrdersCount, setOnlineOrdersCount] = useState<number>(0);
  const [activeDistrictName, setActiveDistrictName] = useState<string>(
    () => cityWorldSys.getActiveDistrict().name,
  );
  const [weatherLabel, setWeatherLabel] = useState<string>(() => cityWorldSys.getWeather().label);
  const [buildPreview, setBuildPreview] = useState<BuildPreviewHudState | null>(null);
  const [drivingState, setDrivingState] = useState<DrivingHudState | null>(null);
  const [qualityPreset, setQualityPreset] = useState<GraphicsQualityPreset>(DEFAULT_QUALITY_PRESET);
  const [qualityLabel, setQualityLabel] = useState<string>('Auto');
  const [afterHoursMode, setAfterHoursMode] = useState<boolean>(false);
  const [shopNightStatus, setShopNightStatus] = useState<{
    closedForNight: boolean;
    homeDistanceM: number;
  } | null>(null);
  const [playerNav, setPlayerNav] = useState<{ x: number; z: number; yaw: number }>({
    x: 1.6,
    z: 6.75,
    yaw: 0,
  });
  const [waypoint, setWaypoint] = useState<import('./components/Minimap').MinimapWaypoint | null>(null);
  const [activeOtherShop, setActiveOtherShop] = useState<OtherShopId | null>(null);
  const [activeStation, setActiveStation] = useState<StationId | null>(null);
  const [policeEncounter, setPoliceEncounter] = useState<PoliceEncounterSnapshot | null>(null);
  const [jailStatus, setJailStatus] = useState<JailStatusSnapshot | null>(null);
  const [activeHospitalId, setActiveHospitalId] = useState<string | null>(null);
  const [activeAtmId, setActiveAtmId] = useState<string | null>(null);
  const [activeBusStopId, setActiveBusStopId] = useState<string | null>(null);
  const [activeLiftInfo, setActiveLiftInfo] = useState<{ landmarkId: string; floor: number } | null>(null);
  const [showRtoModal, setShowRtoModal] = useState<boolean>(false);
  const [rtoSnapshot, setRtoSnapshot] = useState<RtoSnapshot | null>(null);
  const [showTheatreModal, setShowTheatreModal] = useState<boolean>(false);
  const [theatreSnapshot, setTheatreSnapshot] = useState<TheatreSnapshot | null>(null);
  const [seatedInTheatreTier, setSeatedInTheatreTier] = useState<string | null>(null);
  const [showShowroomModal, setShowShowroomModal] = useState<boolean>(false);
  const [activeWin10Pc, setActiveWin10Pc] = useState<Win10PcContext | null>(null);
  const [radarBlips, setRadarBlips] = useState<RadarBlipSnapshot[]>([]);
  const [emergencyDuty, setEmergencyDuty] = useState<EmergencyMissionHudState | null>(null);
  const [festivalBanner, setFestivalBanner] = useState<{ isFestival: boolean; name: string } | null>(null);
  const [playerHp, setPlayerHp] = useState<number>(100);
  const [playerDamageFlash, setPlayerDamageFlash] = useState<boolean>(false);
  const damageFlashTimerRef = useRef<number | null>(null);
  const [staffTargetDistrict, setStaffTargetDistrict] = useState<import('./core/cityWorld').DistrictId | undefined>(undefined);
  const [showTutorialModal, setShowTutorialModal] = useState<boolean>(false);
  const [showMainMenuSettings, setShowMainMenuSettings] = useState<boolean>(false);
  const [tutorialCoachVisible, setTutorialCoachVisible] = useState<boolean>(
    () => !isTutorialCompleted(),
  );
  const [tutorialStepOffset, setTutorialStepOffset] = useState<number>(0);
  const [tutorialMinimized, setTutorialMinimized] = useState<boolean>(false);
  const [visitedBusinessPanel, setVisitedBusinessPanel] = useState<boolean>(false);
  const [notification, setNotification] = useState<{
    message: string;
    tone: 'info' | 'success' | 'warning';
  } | null>(null);
  const [uiVersion, setUiVersion] = useState<number>(0);

  const notifTimeoutRef = useRef<number | null>(null);

  const saveAllSystems = useCallback(() => {
    gm.saveProgress({
      supplyChainJson: supplySys.serializeSaveData(),
      employeesJson: employeeSys.serializeSaveData(),
      constructionJson: constructionSys.serializeSaveData(),
      reputationJson: reputationSys.serializeSaveData(),
      onlineDeliveryJson: onlineDeliverySys.serializeSaveData(),
      cityWorldJson: cityWorldSys.serializeSaveData(),
    });
  }, [gm, supplySys, employeeSys, constructionSys, reputationSys, onlineDeliverySys, cityWorldSys]);

  const [shopShutterOpen, setShopShutterOpen] = useState<boolean>(false);
  const [pointerLocked, setPointerLocked] = useState<boolean>(false);
  const [viewportOri, setViewportOri] = useState(() => computeViewportOrientationState());
  const [introFinished, setIntroFinished] = useState<boolean>(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1',
  );
  const [loadingState, setLoadingState] = useState<{
    percent: number;
    label: string;
    ready: boolean;
  }>(() => ({
    percent: 18,
    label: 'Initializing 3D chai shop...',
    ready: typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1',
  }));
  const [loadingDismissed, setLoadingDismissed] = useState<boolean>(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1',
  );

  useEffect(() => {
    if (!loadingState.ready || loadingDismissed) return;
    const t = window.setTimeout(() => setLoadingDismissed(true), 180);
    return () => window.clearTimeout(t);
  }, [loadingState.ready, loadingDismissed]);

  useEffect(() => {
    const syncOrientation = () => setViewportOri(computeViewportOrientationState());
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  useEffect(() => {
    if (activeStation !== null) {
      setVisitedBusinessPanel(true);
    }
  }, [activeStation]);

  useEffect(() => {
    const blocking =
      !introFinished ||
      activeStation !== null ||
      activeOtherShop !== null ||
      policeEncounter !== null ||
      activeHospitalId !== null ||
      activeAtmId !== null ||
      activeBusStopId !== null ||
      activeLiftInfo !== null ||
      showRtoModal ||
      showTheatreModal ||
      showShowroomModal ||
      activeWin10Pc !== null ||
      showTutorialModal ||
      showMainMenuSettings ||
      gameState !== 'Playing';
    engineRef.current?.setModalBlocking(blocking);
  }, [
    introFinished,
    activeStation,
    activeOtherShop,
    policeEncounter,
    activeHospitalId,
    activeAtmId,
    activeBusStopId,
    activeLiftInfo,
    showRtoModal,
    showTheatreModal,
    showShowroomModal,
    activeWin10Pc,
    showTutorialModal,
    showMainMenuSettings,
    gameState,
  ]);

  useEffect(() => {
    document.body.dataset.state = mapStateToDataset(gameState);
  }, [gameState]);

  const startFreshShop = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    tryLockNativeLandscape();
    setActiveStation(null);
    setActiveOtherShop(null);
    setPoliceEncounter(null);
    setActiveHospitalId(null);
    setActiveAtmId(null);
    setActiveBusStopId(null);
    setActiveLiftInfo(null);
    setShowRtoModal(false);
    setShowTheatreModal(false);
    setShowShowroomModal(false);
    setActiveWin10Pc(null);
    setSeatedInTheatreTier(null);
    setEmergencyDuty(null);
    setJailStatus(null);
    setPlayerHp(100);
    setShowMainMenuSettings(false);
    setDrivingState(null);
    setShowTutorialModal(false);
    if (!isTutorialCompleted()) {
      setTutorialCoachVisible(true);
      setTutorialStepOffset(0);
      setTutorialMinimized(false);
    }
    interactionSys.reset();
    setShopShutterOpen(false);
    gm.startNewGame();
    supplySys.reset();
    employeeSys.reset();
    constructionSys.reset();
    reputationSys.reset();
    onlineDeliverySys.reset();
    cityWorldSys.reset();
    otherShopsSys.reset();
    vehiclesSys.reset();
    setSupplyAlertCount(supplySys.getShortageAlerts().length);
    setActiveDeliveriesCount(0);
    setActiveStaffCount(0);
    setOnlineOrdersCount(0);
    setActiveDistrictName(cityWorldSys.getActiveDistrict().name);
    setWeatherLabel(cityWorldSys.getWeather().label);
    setBuildPreview(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.snapToPlayerSpawn({ insideShop: false });
    engineRef.current?.setModalBlocking(false);
    engineRef.current?.requestMouseLookLock();
    soundRef.current?.playWoodTap();
    setCash(gm.economy.getBalance());
    setProgression(gm.progression.getSnapshot());
    setTimeSnap(gm.time.getSnapshot());
  }, [
    gm,
    interactionSys,
    supplySys,
    employeeSys,
    constructionSys,
    reputationSys,
    onlineDeliverySys,
    cityWorldSys,
    otherShopsSys,
    vehiclesSys,
  ]);

  const continueSavedShop = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveStation(null);
    gm.loadProgress();
    const loaded = gm.getLastLoadedSaveData();
    supplySys.reset();
    supplySys.loadSaveData(loaded?.supplyChainJson);
    employeeSys.reset();
    employeeSys.loadSaveData(loaded?.employeesJson);
    constructionSys.reset();
    constructionSys.loadSaveData(loaded?.constructionJson);
    reputationSys.reset();
    reputationSys.loadSaveData(loaded?.reputationJson);
    onlineDeliverySys.reset();
    onlineDeliverySys.loadSaveData(loaded?.onlineDeliveryJson);
    cityWorldSys.reset();
    cityWorldSys.loadSaveData(loaded?.cityWorldJson);
    setSupplyAlertCount(supplySys.getShortageAlerts().length);
    setActiveDeliveriesCount(supplySys.getPendingDeliveries().length);
    setActiveStaffCount(employeeSys.getEmployees().length);
    setOnlineOrdersCount(onlineDeliverySys.getActiveOrderCount());
    setActiveDistrictName(cityWorldSys.getActiveDistrict().name);
    setWeatherLabel(cityWorldSys.getWeather().label);
    tryLockNativeLandscape();
    const alreadyMidDay = (loaded?.minuteOfDay ?? 360) > 362;
    interactionSys.setShopShutterOpen(alreadyMidDay);
    setShopShutterOpen(alreadyMidDay);
    gm.resumeOrStart();
    document.body.dataset.state = 'playing';
    engineRef.current?.snapToPlayerSpawn({ insideShop: alreadyMidDay });
    engineRef.current?.setModalBlocking(false);
    engineRef.current?.requestMouseLookLock();
    soundRef.current?.playBrassBell();
    setCash(gm.economy.getBalance());
    setProgression(gm.progression.getSnapshot());
    setTimeSnap(gm.time.getSnapshot());
  }, [
    gm,
    supplySys,
    employeeSys,
    constructionSys,
    reputationSys,
    onlineDeliverySys,
    cityWorldSys,
  ]);

  const callbacksRef = useRef({
    startFromTitle: () => {},
    togglePause: () => {},
    toggleRecipeBook: () => {},
    toggleSupplyStore: () => {},
    toggleFinanceDashboard: () => {},
    toggleStaffModal: () => {},
    toggleBuildModal: () => {},
    toggleReviewsModal: () => {},
    toggleDeliveryModal: () => {},
    toggleCityModal: () => {},
    toggleTutorial: () => {},
  });

  callbacksRef.current.startFromTitle = () => {
    if (gm.saveManager.hasSave()) {
      continueSavedShop();
    } else {
      startFreshShop();
    }
  };

  callbacksRef.current.togglePause = () => {
    if (showTutorialModal) {
      setShowTutorialModal(false);
      return;
    }
    if (showMainMenuSettings) {
      setShowMainMenuSettings(false);
      return;
    }
    if (showRtoModal) {
      setShowRtoModal(false);
      return;
    }
    if (showTheatreModal) {
      setShowTheatreModal(false);
      return;
    }
    if (showShowroomModal) {
      setShowShowroomModal(false);
      return;
    }
    if (activeWin10Pc !== null) {
      setActiveWin10Pc(null);
      return;
    }
    if (activeAtmId !== null) {
      setActiveAtmId(null);
      return;
    }
    if (activeBusStopId !== null) {
      setActiveBusStopId(null);
      return;
    }
    if (activeLiftInfo !== null) {
      setActiveLiftInfo(null);
      return;
    }
    if (activeHospitalId !== null) {
      setActiveHospitalId(null);
      return;
    }
    if (activeOtherShop !== null) {
      setActiveOtherShop(null);
      return;
    }
    if (activeStation !== null) {
      setActiveStation(null);
      return;
    }
    const cur = gm.getState();
    if (cur === 'Playing') {
      gm.pauseGame();
    } else if (cur === 'Paused') {
      gm.resumeGame();
    }
  };

  callbacksRef.current.toggleTutorial = () => {
    setShowTutorialModal((prev) => !prev);
  };
  callbacksRef.current.toggleRecipeBook = () => {
    setActiveStation((prev) => (prev === 'menu' ? null : 'menu'));
  };
  callbacksRef.current.toggleSupplyStore = () => {
    setActiveStation((prev) => (prev === 'pantry' ? null : 'pantry'));
  };
  callbacksRef.current.toggleFinanceDashboard = () => {
    setActiveStation((prev) => (prev === 'ledger' ? null : 'ledger'));
  };
  callbacksRef.current.toggleStaffModal = () => {
    setActiveStation((prev) => (prev === 'staff' ? null : 'staff'));
  };
  callbacksRef.current.toggleBuildModal = () => {
    setActiveStation((prev) => (prev === 'build' ? null : 'build'));
  };
  callbacksRef.current.toggleReviewsModal = () => {
    setActiveStation((prev) => (prev === 'reviews' ? null : 'reviews'));
  };
  callbacksRef.current.toggleDeliveryModal = () => {
    setActiveStation((prev) => (prev === 'delivery' ? null : 'delivery'));
  };
  callbacksRef.current.toggleCityModal = () => {
    setActiveStation((prev) => (prev === 'city' ? null : 'city'));
  };

  useEffect(() => {
    const unsubs = [
      gm.events.subscribe('gameStateChanged', ({ current }) => {
        setGameState(current);
        document.body.dataset.state = mapStateToDataset(current);
        if (current !== 'Playing') {
          setActiveStation(null);
          setActiveOtherShop(null);
          setActiveHospitalId(null);
          setActiveAtmId(null);
          setActiveBusStopId(null);
          setActiveLiftInfo(null);
          setShowRtoModal(false);
          setShowTheatreModal(false);
          setShowShowroomModal(false);
          setActiveWin10Pc(null);
        }
      }),
      gm.events.subscribe('timeTick', (snap) => setTimeSnap(snap)),
      gm.events.subscribe('economyChanged', ({ balance }) => setCash(balance)),
      gm.events.subscribe('progressionChanged', (snap) => setProgression(snap)),
      gm.events.subscribe('playerNeedsChanged', (needs) => setPlayerNeeds(needs)),
      gm.events.subscribe('dayEnded', (summary) => {
        setDaySummary(summary);
        setShopNightStatus(null);
        soundRef.current?.playDayCompleteChord();
      }),
      gm.events.subscribe('shopClosingForNight', ({ closedForNight }) => {
        if (!closedForNight) {
          setShopNightStatus(null);
        } else {
          setShopNightStatus((prev) => prev ?? { closedForNight: true, homeDistanceM: 28 });
        }
      }),
      gm.events.subscribe('gameSaved', () => setHasSavedGame(true)),
      gm.events.subscribe('notification', (payload) => {
        setNotification(payload);
        if (notifTimeoutRef.current) {
          window.clearTimeout(notifTimeoutRef.current);
        }
        notifTimeoutRef.current = window.setTimeout(() => {
          setNotification(null);
        }, 3200);
      }),
    ];

    return () => {
      for (const unsub of unsubs) unsub();
      if (notifTimeoutRef.current) window.clearTimeout(notifTimeoutRef.current);
    };
  }, [gm]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    let cancelled = false;
    let engine: ChaiShopEngine | null = null;

    setLoadingState({ percent: 26, label: 'Loading 3D engine...', ready: false });
    void import('./engine/ChaiShopEngine').then(({ ChaiShopEngine: EngineCtor }) => {
      if (cancelled) return;
      engine = new EngineCtor(
        mount,
        gm,
        interactionSys,
        soundRef.current!,
        {
          onPromptChange: (p) => setPrompt(p),
          onHeldItemChange: (item) => setHeldItem(item),
          onCookingChange: (vessel, order) => {
            setVesselSnap(vessel);
            setCurrentOrder(order);
          },
          onOrdersChange: (orders, served) => {
            setActiveOrders(orders);
            setServedToday(served);
          },
          onSupplyChange: (alerts, deliveries) => {
            setSupplyAlertCount(alerts);
            setActiveDeliveriesCount(deliveries);
          },
          onStaffChange: (count) => setActiveStaffCount(count),
          onExpansionTick: (onlineActive, wLabel, dName) => {
            setOnlineOrdersCount(onlineActive);
            setWeatherLabel(wLabel);
            setActiveDistrictName(dName);
          },
          onBuildPreviewChange: (preview) => setBuildPreview(preview),
          onDrivingChange: (driving) => setDrivingState(driving),
          onOpenOtherShop: (shopId) => setActiveOtherShop(shopId),
          onShopShutterChange: (isOpen) => setShopShutterOpen(isOpen),
          onShopNightStatusChange: (status) => setShopNightStatus(status),
          onPlayerNavChange: (nav) => setPlayerNav(nav),
          onPoliceEncounter: (enc) => setPoliceEncounter(enc),
          onJailStatusChange: (jail) => setJailStatus(jail.isJailed ? jail : null),
          onOpenHospitalModal: (hospId) => setActiveHospitalId(hospId),
          onOpenAtmModal: (atmId) => setActiveAtmId(atmId),
          onOpenBusModal: (stopId) => setActiveBusStopId(stopId),
          onOpenLiftModal: (info) => setActiveLiftInfo(info),
          onOpenRtoModal: (snap) => {
            setRtoSnapshot(snap);
            setShowRtoModal(true);
          },
          onRtoStateChange: (snap) => setRtoSnapshot(snap),
          onOpenTheatreModal: (snap) => {
            setTheatreSnapshot(snap);
            setShowTheatreModal(true);
          },
          onTheatreStateChange: (snap) => setTheatreSnapshot(snap),
          onTheatreSeatedChange: (tier) => setSeatedInTheatreTier(tier),
          onOpenShowroomModal: () => setShowShowroomModal(true),
          onOpenWin10PcModal: (pc) => setActiveWin10Pc(pc),
          onRadarUpdate: (blips) => setRadarBlips(blips),
          onEmergencyDutyChange: (hud) => setEmergencyDuty(hud),
          onFestivalChange: (fest) => setFestivalBanner(fest),
          onPlayerHealthChange: (hp, damaged) => {
            setPlayerHp(hp);
            if (damaged) {
              setPlayerDamageFlash(true);
              if (damageFlashTimerRef.current) window.clearTimeout(damageFlashTimerRef.current);
              damageFlashTimerRef.current = window.setTimeout(() => setPlayerDamageFlash(false), 260);
            }
          },
          onOpenStaffForDistrict: (dId) => {
            setStaffTargetDistrict(dId);
            setActiveStation('staff');
          },
          onInteractStation: (stationId) => {
            setStaffTargetDistrict(undefined);
            setActiveStation(stationId);
          },
          onTogglePause: () => callbacksRef.current.togglePause(),
          onToggleRecipeBook: () => callbacksRef.current.toggleRecipeBook(),
          onToggleSupplyStore: () => callbacksRef.current.toggleSupplyStore(),
          onToggleFinanceDashboard: () => callbacksRef.current.toggleFinanceDashboard(),
          onToggleStaffModal: () => callbacksRef.current.toggleStaffModal(),
          onToggleBuildModal: () => callbacksRef.current.toggleBuildModal(),
          onToggleReviewsModal: () => callbacksRef.current.toggleReviewsModal(),
          onToggleDeliveryModal: () => callbacksRef.current.toggleDeliveryModal(),
          onToggleCityModal: () => callbacksRef.current.toggleCityModal(),
          onToggleTutorial: () => callbacksRef.current.toggleTutorial(),
          onStartFromTitle: () => callbacksRef.current.startFromTitle(),
          onPointerLockChange: (locked) => setPointerLocked(locked),
          onLoadingProgress: (progress) => setLoadingState(progress),
        },
        supplySys,
        employeeSys,
        {
          construction: constructionSys,
          reputation: reputationSys,
          onlineDelivery: onlineDeliverySys,
          cityWorld: cityWorldSys,
          otherShops: otherShopsSys,
          vehicles: vehiclesSys,
        },
      );
      engineRef.current = engine;
      const qp = engine.getQualityProfile();
      setQualityPreset(qp.preset);
      setQualityLabel(`${qp.preset === 'auto' ? 'Auto · ' : ''}${qp.label}`);
      setAfterHoursMode(gm.isAfterHoursMode());

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        interactionSys.reset();
        setShopShutterOpen(false);
        gm.startNewGame();
        supplySys.reset();
        employeeSys.reset();
        constructionSys.reset();
        reputationSys.reset();
        onlineDeliverySys.reset();
        cityWorldSys.reset();
        document.body.dataset.state = 'playing';
        engine.snapToPlayerSpawn({ insideShop: false });
        setCash(gm.economy.getBalance());
        setProgression(gm.progression.getSnapshot());
        setTimeSnap(gm.time.getSnapshot());
      } else {
        document.body.dataset.state = 'title';
      }
    });

    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [
    gm,
    interactionSys,
    supplySys,
    employeeSys,
    constructionSys,
    reputationSys,
    onlineDeliverySys,
    cityWorldSys,
    otherShopsSys,
    vehiclesSys,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM' && !e.repeat) {
        const nextMuted = soundRef.current?.toggleMute() ?? false;
        setMuted(nextMuted);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleActionFeedback = useCallback((kind: 'coin' | 'tap' | 'bell') => {
    if (kind === 'coin') soundRef.current?.playCoinClink();
    else if (kind === 'bell') soundRef.current?.playBrassBell();
    else soundRef.current?.playWoodTap();
  }, []);

  const tutorialLiveState: TutorialLiveState = {
    shopShutterOpen,
    activeOrdersCount: activeOrders.length,
    servedToday,
    vesselIngredientCount: vesselSnap.ingredientCount,
    vesselFlameLevel: vesselSnap.flameLevel,
    vesselStage: vesselSnap.stage,
    visitedBusinessPanel,
  };

  return (
    <main
      id="landscape-stage"
      data-testid="landscape-stage"
      data-orientation={viewportOri.isCssRotatedLandscape ? 'landscape-rotated' : 'landscape-native'}
      data-shutter={shopShutterOpen ? 'open' : 'closed'}
      className={
        viewportOri.isCssRotatedLandscape
          ? 'landscape-stage-rotated bg-[#120d0a]'
          : 'relative w-screen h-screen overflow-hidden bg-[#120d0a]'
      }
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        data-testid="chai-shop-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {gameState === 'MainMenu' && !showTutorialModal && (
        <TitleOverlay
          hasSavedGame={hasSavedGame}
          onStartNew={startFreshShop}
          onContinueSave={continueSavedShop}
          onOpenTutorial={() => setShowTutorialModal(true)}
          onOpenSettings={() => setShowMainMenuSettings(true)}
        />
      )}

      {/* Main Menu Settings Modal */}
      {gameState === 'MainMenu' && showMainMenuSettings && !showTutorialModal && (
        <MainMenuSettingsModal
          muted={muted}
          onToggleMute={() => {
            const next = soundRef.current?.toggleMute() ?? false;
            setMuted(next);
          }}
          interactionDistance={interactionDistance}
          forceTouchControls={forceTouchControls}
          qualityPreset={qualityPreset}
          qualityLabel={qualityLabel}
          afterHoursMode={afterHoursMode}
          onChangeInteractionDistance={(meters) => {
            setInteractionDistance(meters);
            engineRef.current?.setInteractionDistance(meters);
          }}
          onToggleForceTouchControls={() => setForceTouchControls((v) => !v)}
          onChangeQualityPreset={(preset) => {
            const prof = engineRef.current?.setQualityPreset(preset);
            if (prof) {
              setQualityPreset(prof.preset);
              setQualityLabel(`${prof.preset === 'auto' ? 'Auto · ' : ''}${prof.label}`);
            }
          }}
          onToggleAfterHours={() => {
            const next = !gm.isAfterHoursMode();
            gm.setAfterHoursMode(next);
            setAfterHoursMode(next);
          }}
          onClose={() => setShowMainMenuSettings(false)}
        />
      )}

      {/* Boot / Asset Loading Page (prevents initial white screen & asset pop-in) */}
      {!loadingDismissed && (
        <LoadingOverlay
          percent={loadingState.percent}
          label={loadingState.label}
          ready={loadingState.ready}
        />
      )}

      {/* Suryacs Websolutions Presents Intro */}
      {!introFinished && <IntroOverlay onFinish={() => setIntroFinished(true)} />}

      {/* Playing HUD */}
      {gameState === 'Playing' && (
        <GameHud
          time={timeSnap}
          cash={cash}
          progression={progression}
          muted={muted}
          prompt={activeStation || showTutorialModal || buildPreview?.active ? null : prompt}
          heldItem={heldItem}
          vessel={vesselSnap}
          currentOrder={currentOrder}
          activeOrders={activeOrders}
          servedToday={servedToday}
          supplyAlertCount={supplyAlertCount}
          activeDeliveriesCount={activeDeliveriesCount}
          activeStaffCount={activeStaffCount}
          onlineOrdersCount={onlineOrdersCount}
          activeDistrictName={activeDistrictName}
          weatherLabel={weatherLabel}
          buildPreview={activeStation || activeOtherShop || showTutorialModal ? null : buildPreview}
          drivingState={activeStation || activeOtherShop || showTutorialModal ? null : drivingState}
          onToggleDrivingCamera={() => engineRef.current?.toggleDrivingCamera()}
          onToggleVehicleDoors={() => engineRef.current?.toggleVehicleDoors()}
          onTriggerHorn={() => engineRef.current?.triggerVehicleHorn()}
          onExitVehicle={() => engineRef.current?.exitCurrentVehicle()}
          forceTouchControls={forceTouchControls}
          shopShutterOpen={shopShutterOpen}
          shopNightStatus={shopNightStatus}
          pointerLocked={pointerLocked}
          isCssRotatedLandscape={viewportOri.isCssRotatedLandscape}
          isTouchControlsActive={viewportOri.isTouchControlsActive}
          notification={notification}
          onCycleTimeScale={() => {
            gm.time.cycleTimeScale();
            soundRef.current?.playWoodTap();
            setTimeSnap(gm.time.getSnapshot());
          }}
          onToggleMute={() => {
            const next = soundRef.current?.toggleMute() ?? false;
            setMuted(next);
          }}
          onOpenFinance={() => setActiveStation('ledger')}
          onOpenStaff={() => setActiveStation('staff')}
          onOpenSupplyStore={() => setActiveStation('pantry')}
          onOpenRecipeBook={() => setActiveStation('menu')}
          onOpenBuild={() => setActiveStation('build')}
          onOpenReviews={() => setActiveStation('reviews')}
          onOpenDelivery={() => setActiveStation('delivery')}
          onOpenCity={() => setActiveStation('city')}
          onRotateBuildPreview={() => {
            constructionSys.rotateBuildPreview();
            soundRef.current?.playWoodTap();
          }}
          onCancelBuildMode={() => {
            constructionSys.exitBuildMode();
            setBuildPreview(null);
          }}
          onConfirmBuildMode={() => engineRef.current?.triggerFocusedAction('primary')}
          onOpenTutorial={() => setShowTutorialModal(true)}
          onPause={() => gm.pauseGame()}
          onTriggerAction={(action) => engineRef.current?.triggerFocusedAction(action)}
          onVirtualMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
          onTouchLookDelta={(dx, dy) => engineRef.current?.addTouchLookDelta(dx, dy)}
          playerNav={playerNav}
          unlockedDistrictIds={cityWorldSys.getUnlockedDistrictIds()}
          waypoint={waypoint}
          onSetWaypoint={(wp) => {
            setWaypoint(wp);
            engineRef.current?.setWaypoint(wp.x, wp.z);
          }}
          onClearWaypoint={() => {
            setWaypoint(null);
            engineRef.current?.clearWaypoint();
          }}
          playerNeeds={playerNeeds}
          playerHp={playerHp}
          playerDamageFlash={playerDamageFlash}
          jailStatus={jailStatus}
          onServeJailSentence={() => engineRef.current?.serveJailSentenceNow()}
          onJump={() => engineRef.current?.triggerJump()}
          onPunch={() => engineRef.current?.triggerPunchAttack()}
          radarBlips={radarBlips}
          emergencyDuty={emergencyDuty}
          festivalBanner={festivalBanner}
          rtoSnapshot={rtoSnapshot}
          theatreSnapshot={theatreSnapshot}
          seatedInTheatreTier={seatedInTheatreTier}
          onStandUpFromTheatre={() => engineRef.current?.standUpFromTheatre()}
          onOpenTheatreControls={() => {
            if (theatreSnapshot) setShowTheatreModal(true);
          }}
          onToggleEmergencyDuty={() => engineRef.current?.toggleEmergencyDuty()}
          onDial100={() => engineRef.current?.callPolice100()}
        />
      )}

      {/* Indian Police Station Fine / Go to Jail Encounter Modal */}
      {gameState === 'Playing' && policeEncounter && (
        <PoliceEncounterModal
          encounter={policeEncounter}
          cashBalance={cash}
          bankBalance={gm.economy.getBankBalance()}
          onPayFine={() => {
            engineRef.current?.payPoliceFine();
            setCash(gm.economy.getBalance());
          }}
          onGoToJail={() => {
            engineRef.current?.goToPoliceJail();
          }}
        />
      )}

      {/* Indian Hospital Inpatient Ward & OPD Treatment Modal */}
      {gameState === 'Playing' && activeHospitalId && engineRef.current && (
        <HospitalModal
          hospitalId={activeHospitalId}
          policeAndMedical={engineRef.current.getPoliceAndMedicalSystem()}
          cashBalance={cash}
          onTreatPlayer={(hId) => {
            engineRef.current?.treatAtHospital(hId);
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
          }}
          onAdmitWalkIn={(hId) => {
            const pm = engineRef.current?.getPoliceAndMedicalSystem();
            if (pm) {
              const names = ['Karthik (Kovai)', 'Deepa (RS Puram)', 'Anand (Peelamedu)', 'Lakshmi Amma'];
              const diag = ['High Fever & IV Drip', 'Road Sprain Care', 'Dehydration Observation', 'Chest Checkup'];
              const idx = Math.floor(Math.random() * names.length);
              const res = pm.admitPatientRecord(
                `walkin_${Date.now()}`,
                names[idx],
                diag[idx],
                hId,
              );
              gm.events.publish('notification', {
                message: res.ok
                  ? `Admitted ${names[idx]} to ${res.hospitalName} (${res.bedLabel}).`
                  : 'All ward beds are currently occupied.',
                tone: res.ok ? 'success' : 'warning',
              });
              setUiVersion((v) => v + 1);
            }
          }}
          onClose={() => setActiveHospitalId(null)}
        />
      )}

      {/* 24x7 Kovai Co-op Bank ATM Modal */}
      {gameState === 'Playing' && activeAtmId && (
        <AtmModal
          open
          bankLabel={ATM_KIOSKS.find((a) => a.id === activeAtmId)?.label ?? 'Kovai Co-op Bank ATM'}
          cashBalance={cash}
          bankBalance={gm.economy.getBankBalance()}
          onDeposit={(amt) => {
            const c = gm.time.getSnapshot();
            const res = gm.economy.depositToBank(amt, c.day, c.formattedTime);
            handleActionFeedback(res.ok ? 'coin' : 'tap');
            gm.events.publish('notification', { message: res.message, tone: res.ok ? 'success' : 'warning' });
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
          }}
          onWithdraw={(amt) => {
            const c = gm.time.getSnapshot();
            const res = gm.economy.withdrawFromBank(amt, c.day, c.formattedTime);
            handleActionFeedback(res.ok ? 'coin' : 'tap');
            gm.events.publish('notification', { message: res.message, tone: res.ok ? 'success' : 'warning' });
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
          }}
          onClose={() => setActiveAtmId(null)}
        />
      )}

      {/* Kovai Town Bus Transit Selector Modal */}
      {gameState === 'Playing' && activeBusStopId && (
        <BusTravelModal
          open
          currentStopId={activeBusStopId}
          playerX={playerNav.x}
          playerZ={playerNav.z}
          cashBalance={cash}
          ticketFare={15}
          onSelectDestination={(stopId) => {
            const res = engineRef.current?.travelByBus(stopId);
            if (res?.ok) {
              setCash(gm.economy.getBalance());
              setActiveBusStopId(null);
              setUiVersion((v) => v + 1);
            } else if (res) {
              gm.events.publish('notification', { message: res.message, tone: 'warning' });
            }
          }}
          onClose={() => setActiveBusStopId(null)}
        />
      )}

      {/* Multi-Floor College (4F) & IT Office (5F) Elevator & Floor Directory Modal */}
      {gameState === 'Playing' && activeLiftInfo && (
        <BuildingLiftModal
          open
          landmarkId={activeLiftInfo.landmarkId}
          currentFloor={activeLiftInfo.floor}
          minuteOfDay={timeSnap.minuteOfDay}
          onSelectFloor={(fl) => {
            engineRef.current?.rideLandmarkLift(activeLiftInfo.landmarkId, fl);
            setActiveLiftInfo(null);
          }}
          onClose={() => setActiveLiftInfo(null)}
        />
      )}

      {/* TN-38 Coimbatore South RTO Office (LLR Quiz, Track Test & PUC) Modal */}
      {gameState === 'Playing' && showRtoModal && rtoSnapshot && (
        <RtoModal
          open
          snapshot={rtoSnapshot}
          cashBalance={cash}
          onSubmitQuiz={(ans, applicantName) => {
            const res = engineRef.current?.submitRtoQuiz(ans, applicantName);
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
            return res;
          }}
          onStartTrackTest={(cat) => {
            const res = engineRef.current?.startRtoTrackTest(cat);
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
            if (res?.ok) setShowRtoModal(false);
            return res;
          }}
          onCancelTrackTest={() => {
            engineRef.current?.cancelRtoTrackTest();
            setUiVersion((v) => v + 1);
          }}
          onRenewPuc={() => {
            const res = engineRef.current?.renewRtoPuc();
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
            return res;
          }}
          onClose={() => setShowRtoModal(false)}
        />
      )}

      {/* Kaveri Cinemas 4K Box Office, Movie Player & Banner Studio Modal */}
      {gameState === 'Playing' && showTheatreModal && theatreSnapshot && engineRef.current && (
        <TheatreModal
          open
          snapshot={theatreSnapshot}
          cashBalance={cash}
          cinemaState={engineRef.current.getCinemaPlaybackState()}
          banners={engineRef.current.getTheatreBanners()}
          initialTab={seatedInTheatreTier ? 'cinema' : 'tickets'}
          onBuyTicket={(tier) => {
            const next = engineRef.current?.buyTheatreTicket(tier);
            if (next) setTheatreSnapshot(next);
            setCash(gm.economy.getBalance());
          }}
          onSwitchMovie={(idx) => {
            const next = engineRef.current?.switchTheatreMovie(idx);
            if (next) setTheatreSnapshot(next);
            setUiVersion((v) => v + 1);
          }}
          onToggleHousefull={(full) => {
            const next = engineRef.current?.setTheatreHousefull(full);
            if (next) setTheatreSnapshot(next);
          }}
          onPlayDemoReel={() => {
            engineRef.current?.loadCinemaDemo();
            setUiVersion((v) => v + 1);
          }}
          onPlayVideoUrl={(url, title) => {
            void engineRef.current?.loadCinemaVideo(url, title).then(() => {
              setUiVersion((v) => v + 1);
            });
          }}
          onToggleCinemaPlay={() => {
            engineRef.current?.toggleCinemaPlay();
            setUiVersion((v) => v + 1);
          }}
          onSetCinemaMuted={(m) => {
            engineRef.current?.setCinemaMuted(m);
            setUiVersion((v) => v + 1);
          }}
          onSeekCinema={(sec) => {
            engineRef.current?.seekCinema(sec);
            setUiVersion((v) => v + 1);
          }}
          onSetLightZone={(zone, val) => {
            engineRef.current?.setCinemaLightZone(zone, val);
            setUiVersion((v) => v + 1);
          }}
          onApplyLightPreset={(preset) => {
            engineRef.current?.applyCinemaLightingPreset(preset);
            setUiVersion((v) => v + 1);
          }}
          onSitInTier={(tier) => {
            engineRef.current?.sitInTheatreSeat(tier);
            setUiVersion((v) => v + 1);
          }}
          onUpdateBannerText={(id, patch) => {
            engineRef.current?.updateTheatreBannerText(id, patch);
            setUiVersion((v) => v + 1);
          }}
          onUploadBannerImage={(id, dataUrl, fileName) => {
            void engineRef.current?.updateTheatreBannerImage(id, dataUrl, fileName).then(() => {
              setUiVersion((v) => v + 1);
            });
          }}
          onResetBanner={(id) => {
            engineRef.current?.resetTheatreBanner(id);
            setUiVersion((v) => v + 1);
          }}
          onClose={() => setShowTheatreModal(false)}
        />
      )}

      {/* Maruti Suzuki Arena Car Showroom Buy & 50% Old-Car Exchange Modal */}
      {gameState === 'Playing' && showShowroomModal && engineRef.current && (
        <ShowroomModal
          open
          cashBalance={cash}
          eligibleOldVehicles={engineRef.current.getEligibleShowroomTradeIns()}
          onBuyCar={(kind, tradeInId) => {
            const res = engineRef.current?.buyOrExchangeShowroomCar(kind, tradeInId);
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
            if (res?.ok) {
              setShowShowroomModal(false);
            }
          }}
          onClose={() => setShowShowroomModal(false)}
        />
      )}

      {/* Small Workable Windows 10 OS Computer Modal (Colleges, IT Labs, Police, Bank, Showroom) */}
      {gameState === 'Playing' && activeWin10Pc && (
        <Win10PcModal
          open
          pcContext={activeWin10Pc}
          gameTimeLabel={timeSnap.formattedTime}
          playerCash={cash}
          onClose={() => setActiveWin10Pc(null)}
        />
      )}

      {/* Non-blocking Guided First-Shift Tutorial Coach */}
      {gameState === 'Playing' &&
        tutorialCoachVisible &&
        !activeStation &&
        !showTutorialModal &&
        !buildPreview?.active && (
          <TutorialCoachCard
            liveState={tutorialLiveState}
            stepOffset={tutorialStepOffset}
            minimized={tutorialMinimized}
            onAdvanceManual={() => setTutorialStepOffset((prev) => Math.min(5, prev + 1))}
            onToggleMinimize={() => setTutorialMinimized((v) => !v)}
            onDismiss={() => {
              setTutorialCoachVisible(false);
              setTutorialCompleted(true);
            }}
            onOpenFullGuide={() => setShowTutorialModal(true)}
          />
        )}

      {/* Interactive Other-Shop Owner Trade Modal */}
      {gameState === 'Playing' && activeOtherShop && !showTutorialModal && (
        <OtherShopModal
          shopId={activeOtherShop}
          otherShops={otherShopsSys}
          gameManager={gm}
          onClose={() => setActiveOtherShop(null)}
          onActionFeedback={handleActionFeedback}
          onRefresh={() => {
            setCash(gm.economy.getBalance());
            setUiVersion((v) => v + 1);
          }}
        />
      )}

      {/* Interactive Station Panel (All 10 Shop, Business, Construction, Reviews, Delivery & City Modals) */}
      {gameState === 'Playing' && activeStation && !showTutorialModal && (
        <StationModal
          stationId={activeStation}
          gameManager={gm}
          cookingSystem={cookingSys}
          interactionSystem={interactionSys}
          supplyChain={supplySys}
          employeeSystem={employeeSys}
          constructionSystem={constructionSys}
          reputationSystem={reputationSys}
          onlineDeliverySystem={onlineDeliverySys}
          cityWorldSystem={cityWorldSys}
          initialStaffDistrictId={staffTargetDistrict}
          version={uiVersion}
          onClose={() => {
            setStaffTargetDistrict(undefined);
            setActiveStation(null);
          }}
          onEnter3DBuildMode={() => setActiveStation(null)}
          onTravelToDistrict={(dId) => {
            engineRef.current?.travelToDistrictIn3D(dId);
            setActiveDistrictName(cityWorldSys.getActiveDistrict().name);
            setActiveStation(null);
            setUiVersion((v) => v + 1);
          }}
          onOpenBranchStaff={(dId) => {
            setStaffTargetDistrict(dId);
            setActiveStation('staff');
          }}
          onActionFeedback={handleActionFeedback}
          onSaveAll={saveAllSystems}
          onRefresh={() => {
            setCash(gm.economy.getBalance());
            setProgression(gm.progression.getSnapshot());
            setTimeSnap(gm.time.getSnapshot());
            setVesselSnap(cookingSys.getVesselSnapshot());
            setCurrentOrder(cookingSys.getCurrentOrder());
            setSupplyAlertCount(supplySys.getShortageAlerts().length);
            setActiveDeliveriesCount(supplySys.getPendingDeliveries().length);
            setActiveStaffCount(employeeSys.getEmployees().length);
            setOnlineOrdersCount(onlineDeliverySys.getActiveOrderCount());
            setActiveDistrictName(cityWorldSys.getActiveDistrict().name);
            setWeatherLabel(cityWorldSys.getWeather().label);
            setUiVersion((v) => v + 1);
          }}
        />
      )}

      {/* Paused Modal */}
      {gameState === 'Paused' && !showTutorialModal && (
        <PauseModal
          time={timeSnap}
          cash={cash}
          interactionDistance={interactionDistance}
          forceTouchControls={forceTouchControls}
          qualityPreset={qualityPreset}
          qualityLabel={qualityLabel}
          afterHoursMode={afterHoursMode}
          onChangeInteractionDistance={(meters) => {
            setInteractionDistance(meters);
            engineRef.current?.setInteractionDistance(meters);
          }}
          onToggleForceTouchControls={() => setForceTouchControls((v) => !v)}
          onChangeQualityPreset={(preset) => {
            const prof = engineRef.current?.setQualityPreset(preset);
            if (prof) {
              setQualityPreset(prof.preset);
              setQualityLabel(`${prof.preset === 'auto' ? 'Auto · ' : ''}${prof.label}`);
            }
          }}
          onToggleAfterHours={() => {
            const next = !gm.isAfterHoursMode();
            gm.setAfterHoursMode(next);
            setAfterHoursMode(next);
          }}
          onResume={() => {
            gm.resumeGame();
            engineRef.current?.setModalBlocking(false);
            engineRef.current?.requestMouseLookLock();
          }}
          onSave={() => {
            saveAllSystems();
            soundRef.current?.playWoodTap();
          }}
          onOpenTutorial={() => setShowTutorialModal(true)}
          onEndDay={() => gm.endDay()}
          onMainMenu={() => gm.returnToMainMenu()}
        />
      )}

      {/* Full Game Tutorial & Handbook Modal */}
      {showTutorialModal && (
        <FullTutorialModal
          liveState={tutorialLiveState}
          isPlaying={gameState === 'Playing'}
          onClose={() => setShowTutorialModal(false)}
          onRestartWalkthrough={() => {
            setTutorialCompleted(false);
            setTutorialStepOffset(0);
            setTutorialMinimized(false);
            setTutorialCoachVisible(true);
          }}
        />
      )}

      {/* Game Over / Day Complete Summary Modal */}
      {gameState === 'GameOver' && daySummary && (
        <GameOverModal
          summary={daySummary}
          onNextDayOrRetry={() => {
            const wasBankrupt = daySummary.outcome === 'Bankrupt';
            interactionSys.setShopShutterOpen(false);
            setShopShutterOpen(false);
            setShopNightStatus(null);
            gm.startNextDay();
            document.body.dataset.state = 'playing';
            engineRef.current?.snapToPlayerSpawn({
              insideShop: false,
              atHome: !wasBankrupt,
            });
            soundRef.current?.playWoodTap();
            setCash(gm.economy.getBalance());
            setProgression(gm.progression.getSnapshot());
            setTimeSnap(gm.time.getSnapshot());
          }}
          onMainMenu={() => gm.returnToMainMenu()}
        />
      )}
    </main>
  );
}
