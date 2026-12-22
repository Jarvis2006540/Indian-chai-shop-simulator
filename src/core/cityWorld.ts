import type { GameManager } from './Services';

export type DistrictId =
  | 'central_market'
  | 'college_district'
  | 'residential_district'
  | 'premium_commercial'
  | 'transport_hub'
  | 'industrial_district'
  | 'it_corridor'
  | 'university_town'
  | 'gandhipuram_central'
  | 'kuniyamuthur_tech';

export type WeatherConditionId = 'clear_sun' | 'kovai_breeze' | 'nilgiri_mist' | 'monsoon_drizzle';

export interface CompetitorTeaShop {
  name: string;
  specialty: string;
  avgPrice: number;
  starRating: number;
}

export interface CityDistrictDefinition {
  id: DistrictId;
  name: string;
  tamilSubtitle: string;
  orderIndex: number;
  unlockCost: number;
  minReputation: number;
  minShopTierIndex: number;
  dailyBranchRent: number;
  footfallMultiplier: number; // affects customer arrival pace
  priceToleranceMultiplier: number; // affects tips & willingness to pay
  onlineDemandMultiplier: number;
  preferredArchetype: 'regular' | 'student' | 'commuter' | 'connoisseur';
  localSupplierName: string;
  busStopName: string;
  competitor: CompetitorTeaShop;
  themeColorHex: string;
  skyTintHex: string;
  facadeColorHex: string;
  description: string;
}

export interface WeatherState {
  condition: WeatherConditionId;
  label: string;
  rainIntensity: number; // 0..1
  fogDensityBonus: number;
  hotChaiDemandMultiplier: number; // Rain & mist boost Ginger/Masala/Sukku Malli!
  temperatureC: number;
  forecastNote: string;
}

export interface DistrictBranchStats {
  districtId: DistrictId;
  unlocked: boolean;
  ordersServedHere: number;
  revenueEarnedHere: number;
  competitorBeaten: boolean;
}

export interface CityWorldSaveData {
  activeDistrictId: DistrictId;
  unlockedDistrictIds: DistrictId[];
  weatherCondition: WeatherConditionId;
  branchStats: Record<string, DistrictBranchStats>;
}

export const KOVAI_NAGAR_DISTRICTS: readonly CityDistrictDefinition[] = [
  {
    id: 'central_market',
    name: 'Central Market',
    tamilSubtitle: 'Coimbatore & Town Hall Bazaar',
    orderIndex: 0,
    unlockCost: 0,
    minReputation: 0,
    minShopTierIndex: 0,
    dailyBranchRent: 350,
    footfallMultiplier: 1.0,
    priceToleranceMultiplier: 1.0,
    onlineDemandMultiplier: 1.0,
    preferredArchetype: 'regular',
    localSupplierName: 'Kovai Mandi Spice & Dairy Hub',
    busStopName: 'Coimbatore Clock Arch Stop',
    competitor: {
      name: 'Bazaar Corner Samovar',
      specialty: 'Normal Cutting Chai',
      avgPrice: 18,
      starRating: 3.7,
    },
    themeColorHex: '#d4963a',
    skyTintHex: '#dcb488',
    facadeColorHex: '#d9c3a5',
    description: 'Compact starter district with bustling spice shops, bus stop, and steady morning regulars.',
  },
  {
    id: 'college_district',
    name: 'College District',
    tamilSubtitle: 'Peelamedu Tech & Campus Row',
    orderIndex: 1,
    unlockCost: 1600,
    minReputation: 58,
    minShopTierIndex: 0,
    dailyBranchRent: 420,
    footfallMultiplier: 1.28,
    priceToleranceMultiplier: 0.95,
    onlineDemandMultiplier: 1.35,
    preferredArchetype: 'student',
    localSupplierName: 'Peelamedu Fresh Bakery & Dairy',
    busStopName: 'PSG Tech Main Gate Bus Bay',
    competitor: {
      name: 'Hostel Gate Lemon Tea',
      specialty: 'Lemon & Masala Chai',
      avgPrice: 22,
      starRating: 4.0,
    },
    themeColorHex: '#4f9f8e',
    skyTintHex: '#c9d9e6',
    facadeColorHex: '#d4ddd8',
    description: 'High-volume student footfall with massive evening KovaiBite delivery bursts.',
  },
  {
    id: 'residential_district',
    name: 'Residential District',
    tamilSubtitle: 'Saibaba Enclave & Garden Lanes',
    orderIndex: 2,
    unlockCost: 2400,
    minReputation: 66,
    minShopTierIndex: 1,
    dailyBranchRent: 460,
    footfallMultiplier: 1.15,
    priceToleranceMultiplier: 1.12,
    onlineDemandMultiplier: 1.2,
    preferredArchetype: 'regular',
    localSupplierName: 'Nilgiri Morning Milk Depot',
    busStopName: 'Saibaba Kovil Junction Stop',
    competitor: {
      name: 'Avenue Filter Kaapi & Tea',
      specialty: 'Filter Coffee & Elaichi',
      avgPrice: 28,
      starRating: 4.2,
    },
    themeColorHex: '#7da868',
    skyTintHex: '#d6e3cc',
    facadeColorHex: '#e3d5bf',
    description: 'Tree-lined quiet enclave where loyal regulars reward clean seating and consistent taste.',
  },
  {
    id: 'premium_commercial',
    name: 'Premium Commercial District',
    tamilSubtitle: 'Race Course Boulevard & IT Plaza',
    orderIndex: 3,
    unlockCost: 4200,
    minReputation: 76,
    minShopTierIndex: 2,
    dailyBranchRent: 680,
    footfallMultiplier: 1.22,
    priceToleranceMultiplier: 1.38,
    onlineDemandMultiplier: 1.4,
    preferredArchetype: 'connoisseur',
    localSupplierName: 'Kongu Artisan Tea & Saffron House',
    busStopName: 'Race Course Pavilion Stop',
    competitor: {
      name: 'The Colonial Chai Lounge',
      specialty: 'Saffron & Green Tea',
      avgPrice: 55,
      starRating: 4.5,
    },
    themeColorHex: '#c88c4b',
    skyTintHex: '#d9c9b4',
    facadeColorHex: '#e6dcc8',
    description: 'Upscale commercial avenue where connoisseurs pay top rupees for Saffron Chai & Badam Milk.',
  },
  {
    id: 'transport_hub',
    name: 'Transport Hub',
    tamilSubtitle: 'Kovai Central Bus Terminus & Rail Link',
    orderIndex: 4,
    unlockCost: 5600,
    minReputation: 82,
    minShopTierIndex: 2,
    dailyBranchRent: 760,
    footfallMultiplier: 1.55,
    priceToleranceMultiplier: 1.05,
    onlineDemandMultiplier: 1.15,
    preferredArchetype: 'commuter',
    localSupplierName: 'Express Wholesale Packaging & Tea',
    busStopName: 'Kovai Terminus Platform 1',
    competitor: {
      name: 'Platform 2 Express Boiler',
      specialty: 'Strong Ginger Chai',
      avgPrice: 24,
      starRating: 4.1,
    },
    themeColorHex: '#cf6e46',
    skyTintHex: '#dec4a2',
    facadeColorHex: '#d8c5b4',
    description: 'Non-stop rush-hour commuter surges demanding fast Tea Masters and dual boilers.',
  },
  {
    id: 'industrial_district',
    name: 'Industrial District',
    tamilSubtitle: 'SIDCO Engineering & Textile Park',
    orderIndex: 5,
    unlockCost: 7200,
    minReputation: 88,
    minShopTierIndex: 3,
    dailyBranchRent: 840,
    footfallMultiplier: 1.48,
    priceToleranceMultiplier: 1.22,
    onlineDemandMultiplier: 1.55,
    preferredArchetype: 'commuter',
    localSupplierName: 'Coimbatore Bulk Foundry Supply Depot',
    busStopName: 'SIDCO Gate 3 Shuttle Stop',
    competitor: {
      name: 'Foundry Shift Kadai',
      specialty: 'Sukku Malli & Strong Chai',
      avgPrice: 26,
      starRating: 4.3,
    },
    themeColorHex: '#6c8aa3',
    skyTintHex: '#c8d2dc',
    facadeColorHex: '#cfd4d8',
    description: 'Massive shift-change bulk orders and corporate canteen KovaiBite contracts.',
  },
  {
    id: 'it_corridor',
    name: 'Saravanampatti IT Park',
    tamilSubtitle: 'TCS · Infosys · Google Tech Corridor',
    orderIndex: 6,
    unlockCost: 6200,
    minReputation: 74,
    minShopTierIndex: 2,
    dailyBranchRent: 720,
    footfallMultiplier: 1.46,
    priceToleranceMultiplier: 1.34,
    onlineDemandMultiplier: 1.65,
    preferredArchetype: 'connoisseur',
    localSupplierName: 'Tidel Gourmet Coffee & Spice Hub',
    busStopName: 'TCS · Infosys IT Shuttle Bay',
    competitor: {
      name: 'Cyber Park Brew Lounge',
      specialty: 'Filter Kaapi & Saffron Chai',
      avgPrice: 52,
      starRating: 4.4,
    },
    themeColorHex: '#3e84b8',
    skyTintHex: '#c8dced',
    facadeColorHex: '#d5e0ea',
    description: 'Bustling tech-park avenue hosting TCS, Infosys, and Google campuses with huge corporate tea rush.',
  },
  {
    id: 'university_town',
    name: 'University Avenue',
    tamilSubtitle: 'Hindustan & Sri Ramakrishna Campuses',
    orderIndex: 7,
    unlockCost: 3400,
    minReputation: 64,
    minShopTierIndex: 1,
    dailyBranchRent: 510,
    footfallMultiplier: 1.52,
    priceToleranceMultiplier: 0.98,
    onlineDemandMultiplier: 1.45,
    preferredArchetype: 'student',
    localSupplierName: 'Avinashi Campus Dairy & Snacks',
    busStopName: 'Hindustan & Ramakrishna Bus Bay',
    competitor: {
      name: 'Campus Arch Chai Corner',
      specialty: 'Ginger & Cardamom Chai',
      avgPrice: 22,
      starRating: 4.1,
    },
    themeColorHex: '#3b8c75',
    skyTintHex: '#cbe0da',
    facadeColorHex: '#d9e3dc',
    description: 'Lively south campus belt anchored by Hindustan College and Sri Ramakrishna College of Arts & Science.',
  },
  {
    id: 'gandhipuram_central',
    name: 'Gandhipuram Hub',
    tamilSubtitle: 'Cross-Cut Shopping & Commercial Arcade',
    orderIndex: 8,
    unlockCost: 4800,
    minReputation: 70,
    minShopTierIndex: 1,
    dailyBranchRent: 640,
    footfallMultiplier: 1.58,
    priceToleranceMultiplier: 1.16,
    onlineDemandMultiplier: 1.38,
    preferredArchetype: 'regular',
    localSupplierName: 'Cross-Cut Wholesale Spice Market',
    busStopName: 'Gandhipuram Town Bus Stand',
    competitor: {
      name: 'Cross-Cut Silk Kadai Tea',
      specialty: 'Strong Assam Masala Chai',
      avgPrice: 26,
      starRating: 4.2,
    },
    themeColorHex: '#c97d3b',
    skyTintHex: '#e0cbb0',
    facadeColorHex: '#e6d8c3',
    description: 'Coimbatore shopping heartland packed with jewellery arcades, textile shops, offices & bus commuters.',
  },
  {
    id: 'kuniyamuthur_tech',
    name: 'Kuniyamuthur Hub',
    tamilSubtitle: 'Southwest Arts & Commercial Belt',
    orderIndex: 9,
    unlockCost: 5200,
    minReputation: 72,
    minShopTierIndex: 2,
    dailyBranchRent: 590,
    footfallMultiplier: 1.34,
    priceToleranceMultiplier: 1.1,
    onlineDemandMultiplier: 1.32,
    preferredArchetype: 'student',
    localSupplierName: 'Ukkadam Bulk Sugar & Milk Supply',
    busStopName: 'Kuniyamuthur Gate Stop',
    competitor: {
      name: 'Lakeside Samovar Stall',
      specialty: 'Sukku Malli & Ginger Chai',
      avgPrice: 24,
      starRating: 4.0,
    },
    themeColorHex: '#73915a',
    skyTintHex: '#d3dfc8',
    facadeColorHex: '#dee4d4',
    description: 'Growing suburban college and hardware market corridor bustling with students and morning shoppers.',
  },
];

const WEATHER_DEFINITIONS: Record<WeatherConditionId, WeatherState> = {
  clear_sun: {
    condition: 'clear_sun',
    label: 'Warm Kovai Sun',
    rainIntensity: 0,
    fogDensityBonus: 0,
    hotChaiDemandMultiplier: 1.0,
    temperatureC: 31,
    forecastNote: 'Clear Coimbatore skies — balanced demand for Chai, Lemon Tea & Filter Coffee.',
  },
  kovai_breeze: {
    condition: 'kovai_breeze',
    label: 'Palakkad Gap Breeze',
    rainIntensity: 0,
    fogDensityBonus: 0.004,
    hotChaiDemandMultiplier: 1.12,
    temperatureC: 27,
    forecastNote: 'Pleasant western winds lift footfall and evening snack orders (+12% demand).',
  },
  nilgiri_mist: {
    condition: 'nilgiri_mist',
    label: 'Nilgiri Morning Mist',
    rainIntensity: 0.1,
    fogDensityBonus: 0.015,
    hotChaiDemandMultiplier: 1.24,
    temperatureC: 22,
    forecastNote: 'Cool foothills mist makes Ginger, Masala & Sukku Malli Tea fly off the counter!',
  },
  monsoon_drizzle: {
    condition: 'monsoon_drizzle',
    label: 'Kovai Monsoon Drizzle',
    rainIntensity: 0.85,
    fogDensityBonus: 0.018,
    hotChaiDemandMultiplier: 1.38,
    temperatureC: 23,
    forecastNote: 'Monsoon rain surges piping-hot chai craving & KovaiBite delivery orders (+38%)!',
  },
};

const WEATHER_CYCLE: readonly WeatherConditionId[] = [
  'clear_sun',
  'kovai_breeze',
  'nilgiri_mist',
  'monsoon_drizzle',
];

export class CityWorldSystem {
  private readonly gm: GameManager;
  private activeDistrictId: DistrictId = 'central_market';
  private readonly unlocked = new Set<DistrictId>(['central_market']);
  private weatherCondition: WeatherConditionId = 'kovai_breeze';
  private weatherTimer = 75;
  private readonly branchStats = new Map<DistrictId, DistrictBranchStats>();

  constructor(gm: GameManager) {
    this.gm = gm;
    this.initBranchStats();
  }

  private initBranchStats(): void {
    this.branchStats.clear();
    for (const d of KOVAI_NAGAR_DISTRICTS) {
      this.branchStats.set(d.id, {
        districtId: d.id,
        unlocked: d.id === 'central_market',
        ordersServedHere: 0,
        revenueEarnedHere: 0,
        competitorBeaten: false,
      });
    }
  }

  public reset(): void {
    this.activeDistrictId = 'central_market';
    this.unlocked.clear();
    this.unlocked.add('central_market');
    this.weatherCondition = 'kovai_breeze';
    this.weatherTimer = 75;
    this.initBranchStats();
  }

  public getDistricts(): readonly CityDistrictDefinition[] {
    return KOVAI_NAGAR_DISTRICTS;
  }

  public getActiveDistrict(): CityDistrictDefinition {
    return (
      KOVAI_NAGAR_DISTRICTS.find((d) => d.id === this.activeDistrictId) ?? KOVAI_NAGAR_DISTRICTS[0]
    );
  }

  public getUnlockedDistrictIds(): DistrictId[] {
    return Array.from(this.unlocked);
  }

  public isDistrictUnlocked(id: DistrictId): boolean {
    return this.unlocked.has(id);
  }

  public getBranchStats(id: DistrictId): DistrictBranchStats {
    return (
      this.branchStats.get(id) ?? {
        districtId: id,
        unlocked: this.unlocked.has(id),
        ordersServedHere: 0,
        revenueEarnedHere: 0,
        competitorBeaten: false,
      }
    );
  }

  public getWeather(): WeatherState {
    return { ...WEATHER_DEFINITIONS[this.weatherCondition] };
  }

  public setWeather(condition: WeatherConditionId): WeatherState {
    this.weatherCondition = condition;
    this.weatherTimer = 90;
    return this.getWeather();
  }

  public cycleWeather(): WeatherState {
    const idx = WEATHER_CYCLE.indexOf(this.weatherCondition);
    const next = WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
    return this.setWeather(next);
  }

  public unlockDistrict(
    districtId: DistrictId,
    currentShopTierIndex: number,
  ): { ok: boolean; message: string } {
    const def = KOVAI_NAGAR_DISTRICTS.find((d) => d.id === districtId);
    if (!def) return { ok: false, message: 'District not found.' };
    if (this.unlocked.has(districtId)) {
      return { ok: false, message: `${def.name} is already unlocked.` };
    }
    const rep = this.gm.progression.getSnapshot().reputation;
    if (rep < def.minReputation) {
      return { ok: false, message: `Requires ${def.minReputation} Reputation (currently ${rep}).` };
    }
    if (currentShopTierIndex < def.minShopTierIndex) {
      return { ok: false, message: `Expand your shop tier first to lease ${def.name}.` };
    }
    if (!this.gm.economy.canAfford(def.unlockCost)) {
      return { ok: false, message: `Need ₹${def.unlockCost.toLocaleString('en-IN')} lease deposit for ${def.name}.` };
    }

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      def.unlockCost,
      `Kovai Nagar Lease: ${def.name}`,
      clock.day,
      clock.formattedTime,
      'EquipmentPurchase',
    );
    this.unlocked.add(districtId);
    const stats = this.getBranchStats(districtId);
    stats.unlocked = true;
    this.branchStats.set(districtId, stats);
    this.gm.progression.addXp(90, `Unlocked ${def.name} district`);
    return { ok: true, message: `Leased new shop branch in ${def.name}! Travel there anytime.` };
  }

  public travelToDistrict(districtId: DistrictId): { ok: boolean; message: string; district: CityDistrictDefinition } {
    const def = KOVAI_NAGAR_DISTRICTS.find((d) => d.id === districtId) ?? KOVAI_NAGAR_DISTRICTS[0];
    if (!this.unlocked.has(def.id)) {
      return {
        ok: false,
        message: `Unlock ${def.name} first before travelling there.`,
        district: this.getActiveDistrict(),
      };
    }
    this.activeDistrictId = def.id;
    return {
      ok: true,
      message: `Arrived at ${def.name} (${def.tamilSubtitle}) — business open!`,
      district: def,
    };
  }

  public recordBranchSale(amount: number, shopStarAverage: number, districtId?: DistrictId): void {
    const targetId = districtId ?? this.activeDistrictId;
    const targetDef = KOVAI_NAGAR_DISTRICTS.find((d) => d.id === targetId) ?? this.getActiveDistrict();
    const st = this.getBranchStats(targetDef.id);
    st.ordersServedHere += 1;
    st.revenueEarnedHere += Math.round(amount);
    if (shopStarAverage > targetDef.competitor.starRating && st.ordersServedHere >= 3) {
      st.competitorBeaten = true;
    }
    this.branchStats.set(targetDef.id, st);
  }

  public serveCounterOrderAtBranch(districtId: DistrictId): {
    ok: boolean;
    earned: number;
    recipeName: string;
    message: string;
  } {
    const def = KOVAI_NAGAR_DISTRICTS.find((d) => d.id === districtId);
    if (!def) {
      return { ok: false, earned: 0, recipeName: 'Masala Chai', message: 'Branch not found.' };
    }
    if (!this.unlocked.has(def.id)) {
      return {
        ok: false,
        earned: 0,
        recipeName: 'Masala Chai',
        message: `Unlock ${def.name} lease first before operating this branch.`,
      };
    }

    const branchSignatures: Record<DistrictId, { name: string; basePrice: number }> = {
      central_market: { name: 'Coimbatore Ginger Chai', basePrice: 22 },
      college_district: { name: 'Peelamedu Lemon Masala Chai', basePrice: 24 },
      residential_district: { name: 'Saibaba Filter Kaapi & Tea', basePrice: 28 },
      premium_commercial: { name: 'Race Course Saffron Chai', basePrice: 44 },
      transport_hub: { name: 'Terminus Strong Cutting Chai', basePrice: 24 },
      industrial_district: { name: 'SIDCO Sukku Malli Brew', basePrice: 28 },
      it_corridor: { name: 'Tidel Park Artisan Filter Coffee', basePrice: 38 },
      university_town: { name: 'Campus Rose & Masala Chai', basePrice: 24 },
      gandhipuram_central: { name: 'Cross-Cut Elaichi Gold Chai', basePrice: 30 },
      kuniyamuthur_tech: { name: 'Suburban Sukku Cardamom Chai', basePrice: 26 },
    };
    const sig = branchSignatures[def.id] ?? { name: 'Masala Chai', basePrice: 24 };
    const weather = this.getWeather();
    const price = Math.max(
      14,
      Math.round(sig.basePrice * def.priceToleranceMultiplier * (0.95 + weather.hotChaiDemandMultiplier * 0.1)),
    );
    const tip = Math.round(3 + (this.gm.progression.getSnapshot().reputation / 100) * 6 * def.priceToleranceMultiplier);
    const clock = this.gm.time.getSnapshot();

    this.gm.economy.recordCustomerSale({
      recipeId: `branch_${def.id}`,
      recipeName: `${sig.name} (${def.name})`,
      customerName: `${def.name} Walk-in`,
      grade: 'A',
      baseAmount: price,
      tipAmount: tip,
      handledBy: `You @ ${def.name}`,
      day: clock.day,
      formattedTime: clock.formattedTime,
    });

    const total = price + tip;
    this.recordBranchSale(total, 4.4, def.id);
    this.gm.progression.addXp(16, `Served ${sig.name} at ${def.name}`);
    this.gm.events.publish('notification', {
      message: `Served ${sig.name} at ${def.name} (+₹${total})`,
      tone: 'success',
    });

    return {
      ok: true,
      earned: total,
      recipeName: sig.name,
      message: `Served ${sig.name} (+₹${total})`,
    };
  }

  public getFestivalState(day: number): {
    isFestival: boolean;
    name: string;
    footfallMultiplier: number;
    tipBonus: number;
  } {
    if (day <= 0 || day % 4 !== 0) {
      return { isFestival: false, name: '', footfallMultiplier: 1.0, tipBonus: 0 };
    }
    const festivals = [
      'Thaipusam Bazaar Day',
      'Kovai Chithirai Thiruvizha',
      'Pongal Harvest Mela',
      'Aadi Perukku Utsav',
    ];
    const idx = Math.floor(day / 4 - 1) % festivals.length;
    return {
      isFestival: true,
      name: festivals[idx],
      footfallMultiplier: 1.35,
      tipBonus: 5,
    };
  }

  public getCombinedFootfallMultiplier(): number {
    const d = this.getActiveDistrict();
    const w = this.getWeather();
    const fest = this.getFestivalState(this.gm.time.getSnapshot().day);
    return Math.round(d.footfallMultiplier * w.hotChaiDemandMultiplier * fest.footfallMultiplier * 100) / 100;
  }

  public update(dt: number): { weatherChanged: boolean } {
    if (dt <= 0) return { weatherChanged: false };
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.cycleWeather();
      return { weatherChanged: true };
    }
    return { weatherChanged: false };
  }

  public serializeSaveData(): string {
    const statsObj: Record<string, DistrictBranchStats> = {};
    for (const [k, v] of this.branchStats.entries()) {
      statsObj[k] = { ...v };
    }
    const payload: CityWorldSaveData = {
      activeDistrictId: this.activeDistrictId,
      unlockedDistrictIds: Array.from(this.unlocked),
      weatherCondition: this.weatherCondition,
      branchStats: statsObj,
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(json?: string): void {
    if (!json) return;
    try {
      const parsed = JSON.parse(json) as Partial<CityWorldSaveData>;
      if (Array.isArray(parsed.unlockedDistrictIds)) {
        this.unlocked.clear();
        this.unlocked.add('central_market');
        for (const id of parsed.unlockedDistrictIds) this.unlocked.add(id);
      }
      if (parsed.activeDistrictId && this.unlocked.has(parsed.activeDistrictId)) {
        this.activeDistrictId = parsed.activeDistrictId;
      }
      if (parsed.weatherCondition && WEATHER_DEFINITIONS[parsed.weatherCondition]) {
        this.weatherCondition = parsed.weatherCondition;
      }
      if (parsed.branchStats) {
        for (const d of KOVAI_NAGAR_DISTRICTS) {
          const saved = parsed.branchStats[d.id];
          if (saved) {
            this.branchStats.set(d.id, { ...saved, unlocked: this.unlocked.has(d.id) });
          }
        }
      }
    } catch {
      // Ignore malformed payload
    }
  }
}
