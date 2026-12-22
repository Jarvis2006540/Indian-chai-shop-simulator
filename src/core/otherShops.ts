import type { GameManager } from './Services';

export type OtherShopId =
  | 'shop_kirana'
  | 'shop_dairy'
  | 'shop_rival'
  | 'shop_tiffin'
  | 'shop_depot';

export interface OtherShopTradeItem {
  ingredientId: string;
  label: string;
  unitLabel: string;
  packQty: number;
  priceRs: number;
}

export interface ShopConsumableItem {
  id: string;
  label: string;
  description: string;
  kind: 'food' | 'drink';
  priceRs: number;
  hungerRestore: number;
  hydrationRestore: number;
}

export interface OtherShopDefinition {
  id: OtherShopId;
  shopName: string;
  categoryLabel: string;
  ownerName: string;
  ownerTitle: string;
  ownerModel:
    | 'man_dhoti'
    | 'woman_saree'
    | 'man_sunglasses'
    | 'man_kurta_2'
    | 'office_woman';
  centerX: number;
  centerZ: number;
  facingYaw: number; // direction shop front faces (0 = +Z, Math.PI = -Z)
  width: number;
  depth: number;
  ownerX: number;
  ownerZ: number;
  visitorSpotX: number;
  visitorSpotZ: number;
  themeColorHex: string;
  greetingLine: string;
  openMinute: number;
  closeMinute: number;
  tradeItems: readonly OtherShopTradeItem[];
  consumableMenu?: readonly ShopConsumableItem[];
}

export interface OtherShopRuntimeState {
  shopId: OtherShopId;
  salesToday: number;
  revenueToday: number;
  ownerBusyTimer: number;
  ownerAction: 'idle' | 'serve' | 'brew';
  currentVisitorName: string | null;
  isOpen: boolean;
  openProgress: number; // 0 = closed shutter down, 1 = open shutter up
  ownerCurrentX: number;
  ownerCurrentZ: number;
  ownerYaw: number;
  ownerWalkCycle: number;
  ownerIsMoving: boolean;
  ownerWaypointIdx: number;
  ownerPauseTimer: number;
}

export function formatMinute12h(minuteOfDay: number): string {
  const m = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function isShopOpenAtMinute(
  openMinute: number,
  closeMinute: number,
  minuteOfDay: number,
): boolean {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  if (openMinute <= closeMinute) {
    return m >= openMinute && m < closeMinute;
  }
  return m >= openMinute || m < closeMinute;
}

export interface RoamingResidentNpc {
  id: string;
  name: string;
  modelKey:
    | 'teenager'
    | 'woman_hoodie'
    | 'man_casual'
    | 'man_shaven'
    | 'man_kurta'
    | 'office_woman'
    | 'woman_saree';
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walkCycle: number;
  state: 'Walking' | 'Entering' | 'Shopping' | 'Exiting';
  targetShopId: OtherShopId;
  waypointIndex: number;
  shopTimer: number;
  holdingParcel: boolean;
}

export const OTHER_SHOP_DEFINITIONS: readonly OtherShopDefinition[] = [
  {
    id: 'shop_kirana',
    shopName: 'Kovai Mandi Spice & Kirana',
    categoryLabel: 'Grocery & Spices',
    ownerName: 'Murugan Annan',
    ownerTitle: 'Kirana & Spice Merchant',
    ownerModel: 'man_dhoti',
    centerX: -16.5,
    centerZ: -0.4,
    facingYaw: 0,
    width: 7.4,
    depth: 7.8,
    ownerX: -16.5,
    ownerZ: -1.45,
    visitorSpotX: -16.5,
    visitorSpotZ: 0.65,
    themeColorHex: '#c87e32',
    greetingLine: 'Vanakkam! Fresh Assam tea dust, cane sugar & country spices ready for your kadai.',
    openMinute: 6 * 60, // 6:00 AM
    closeMinute: 21 * 60 + 30, // 9:30 PM
    tradeItems: [
      { ingredientId: 'assam_tea', label: 'Assam CTC Tea Dust', unitLabel: '1 kg Pack', packQty: 12, priceRs: 165 },
      { ingredientId: 'cane_sugar', label: 'Country Cane Sugar', unitLabel: '2 kg Sack', packQty: 16, priceRs: 95 },
      { ingredientId: 'cardamom_pods', label: 'Idukki Green Cardamom', unitLabel: '250 g Tin', packQty: 10, priceRs: 145 },
      { ingredientId: 'chai_masala', label: 'Whole Chai Masala', unitLabel: '500 g Jar', packQty: 10, priceRs: 120 },
      { ingredientId: 'clay_kulhad', label: 'Fired Clay Kulhads', unitLabel: '24 Cups', packQty: 24, priceRs: 110 },
    ],
  },
  {
    id: 'shop_dairy',
    shopName: 'Nilgiri Dairy & Bakery Corner',
    categoryLabel: 'Dairy & Cold Drinks',
    ownerName: 'Kavitha Akka',
    ownerTitle: 'Dairy & Bakery Owner',
    ownerModel: 'woman_saree',
    centerX: 16.5,
    centerZ: -0.4,
    facingYaw: 0,
    width: 7.4,
    depth: 7.8,
    ownerX: 16.5,
    ownerZ: -1.45,
    visitorSpotX: 16.5,
    visitorSpotZ: 0.65,
    themeColorHex: '#3f8f7b',
    greetingLine: 'Morning farm milk just arrived from Pollachi! Need chilled milk or lemons?',
    openMinute: 5 * 60 + 30, // 5:30 AM
    closeMinute: 21 * 60 + 30, // 9:30 PM
    consumableMenu: [
      {
        id: 'dairy_buttermilk',
        label: 'Chilled Spiced Buttermilk',
        description: 'Cool Pollachi curd buttermilk with curry leaves',
        kind: 'drink',
        priceRs: 18,
        hungerRestore: 8,
        hydrationRestore: 48,
      },
      {
        id: 'dairy_badam_glass',
        label: 'Cool Badam Milk Glass',
        description: 'Saffron almond cold milk glass',
        kind: 'drink',
        priceRs: 35,
        hungerRestore: 18,
        hydrationRestore: 38,
      },
      {
        id: 'dairy_bun_butter',
        label: 'Soft Bakery Bun & Jam',
        description: 'Freshly baked sweet bakery bun',
        kind: 'food',
        priceRs: 22,
        hungerRestore: 28,
        hydrationRestore: 0,
      },
    ],
    tradeItems: [
      { ingredientId: 'fresh_milk', label: 'Pollachi Farm Milk', unitLabel: '6 L Can', packQty: 12, priceRs: 190 },
      { ingredientId: 'ginger_root', label: 'Fresh Erode Ginger', unitLabel: '1 kg Crate', packQty: 12, priceRs: 88 },
      { ingredientId: 'lemon_juice', label: 'Orchard Lemons', unitLabel: '12 pcs', packQty: 12, priceRs: 64 },
      { ingredientId: 'badam_mix', label: 'Roasted Badam Mix', unitLabel: '500 g Tin', packQty: 8, priceRs: 155 },
      { ingredientId: 'horlicks_malt', label: 'Classic Malt Jar', unitLabel: '500 g Jar', packQty: 8, priceRs: 135 },
    ],
  },
  {
    id: 'shop_rival',
    shopName: 'Bazaar Corner Samovar',
    categoryLabel: 'Neighborhood Tea Kadai',
    ownerName: 'Selvam Master',
    ownerTitle: 'Rival Chai Shop Owner',
    ownerModel: 'man_sunglasses',
    centerX: 2.0,
    centerZ: 19.4,
    facingYaw: Math.PI,
    width: 8.2,
    depth: 7.2,
    ownerX: 2.0,
    ownerZ: 20.5,
    visitorSpotX: 2.0,
    visitorSpotZ: 18.2,
    themeColorHex: '#b85a38',
    greetingLine: 'Good morning neighbor! Plenty of Coimbatore commuters for both our samovars today.',
    openMinute: 6 * 60, // 6:00 AM
    closeMinute: 22 * 60, // 10:00 PM
    consumableMenu: [
      {
        id: 'rival_water_cup',
        label: 'Filtered Drinking Water Glass',
        description: 'Crisp chilled drinking water',
        kind: 'drink',
        priceRs: 10,
        hungerRestore: 0,
        hydrationRestore: 40,
      },
      {
        id: 'rival_filter_kaapi',
        label: 'Coimbatore Brass Filter Kaapi',
        description: 'Hot frothy degree coffee',
        kind: 'drink',
        priceRs: 25,
        hungerRestore: 8,
        hydrationRestore: 24,
      },
    ],
    tradeItems: [
      { ingredientId: 'filter_coffee', label: 'Kumbakonam Coffee Roast', unitLabel: '500 g Tin', packQty: 10, priceRs: 140 },
      { ingredientId: 'green_tea', label: 'Nilgiri Green Tea Leaf', unitLabel: '250 g Tin', packQty: 10, priceRs: 130 },
      { ingredientId: 'sukku_malli', label: 'Sukku Malli Herbal Blend', unitLabel: '400 g Jar', packQty: 10, priceRs: 115 },
      { ingredientId: 'saffron_strands', label: 'Kashmiri Saffron Box', unitLabel: '10 g Tin', packQty: 8, priceRs: 220 },
    ],
  },
  {
    id: 'shop_tiffin',
    shopName: 'Coimbatore Tiffin & Snacks',
    categoryLabel: 'Tiffin & Cold Bar',
    ownerName: 'Anand Chef',
    ownerTitle: 'Tiffin & Snack Shop Owner',
    ownerModel: 'man_kurta_2',
    centerX: -11.5,
    centerZ: 19.6,
    facingYaw: Math.PI,
    width: 8.0,
    depth: 7.2,
    ownerX: -11.5,
    ownerZ: 20.7,
    visitorSpotX: -11.5,
    visitorSpotZ: 18.4,
    themeColorHex: '#8d6e42',
    greetingLine: 'Hot idli, ghee dosa, sambar vadas, and chilled drinking water ready! Eat & drink right here anytime.',
    openMinute: 6 * 60, // 6:00 AM
    closeMinute: 22 * 60 + 30, // 10:30 PM
    consumableMenu: [
      {
        id: 'tiffin_idli_vada',
        label: 'Hot Idli (2) & Medu Vada',
        description: 'Steamed fluffy idlis & crispy vada with sambar + 3 chutneys',
        kind: 'food',
        priceRs: 30,
        hungerRestore: 38,
        hydrationRestore: 8,
      },
      {
        id: 'tiffin_masala_dosa',
        label: 'Ghee Roast Masala Dosa',
        description: 'Golden crispy Kongu masala dosa with potato palya & chutneys',
        kind: 'food',
        priceRs: 45,
        hungerRestore: 52,
        hydrationRestore: 6,
      },
      {
        id: 'tiffin_ven_pongal',
        label: 'Ven Pongal & Crispy Vadai',
        description: 'Pepper-cashew ghee pongal served on banana leaf',
        kind: 'food',
        priceRs: 40,
        hungerRestore: 48,
        hydrationRestore: 10,
      },
      {
        id: 'tiffin_bun_parotta',
        label: 'Madurai Bun Parotta & Kurma',
        description: 'Two flaky bun parottas with hot vegetable salna',
        kind: 'food',
        priceRs: 50,
        hungerRestore: 58,
        hydrationRestore: 5,
      },
      {
        id: 'tiffin_samosa_bajji',
        label: 'Onion Samosa & Mirchi Bajji Plate',
        description: 'Hot evening tiffin snacks straight from the kadai',
        kind: 'food',
        priceRs: 20,
        hungerRestore: 26,
        hydrationRestore: 0,
      },
      {
        id: 'tiffin_siruvani_water',
        label: 'Siruvani Drinking Water (1L Bottle)',
        description: 'Pure chilled Coimbatore Siruvani drinking water',
        kind: 'drink',
        priceRs: 15,
        hungerRestore: 0,
        hydrationRestore: 52,
      },
      {
        id: 'tiffin_neer_mor',
        label: 'Spiced Neer Mor (Buttermilk)',
        description: 'Chilled salted buttermilk with ginger, green chilli & cilantro',
        kind: 'drink',
        priceRs: 20,
        hungerRestore: 10,
        hydrationRestore: 55,
      },
      {
        id: 'tiffin_tender_coconut',
        label: 'Fresh Pollachi Elaneer (Coconut)',
        description: 'Sweet farm tender coconut water straight from the shell',
        kind: 'drink',
        priceRs: 35,
        hungerRestore: 14,
        hydrationRestore: 64,
      },
      {
        id: 'tiffin_rose_milk',
        label: 'Chilled Madurai Rose Milk',
        description: 'Cold sweetened milk infused with fragrant rose & sabja',
        kind: 'drink',
        priceRs: 30,
        hungerRestore: 16,
        hydrationRestore: 44,
      },
      {
        id: 'tiffin_nimbu_soda',
        label: 'Fresh Nimbu Masala Soda',
        description: 'Tangy sparkling lime cooler with black salt',
        kind: 'drink',
        priceRs: 20,
        hungerRestore: 0,
        hydrationRestore: 48,
      },
    ],
    tradeItems: [
      { ingredientId: 'water', label: 'Siruvani Water Can', unitLabel: '20 L Drum', packQty: 18, priceRs: 45 },
      { ingredientId: 'cane_sugar', label: 'Refined Tea Sugar', unitLabel: '2 kg Pack', packQty: 14, priceRs: 88 },
      { ingredientId: 'paper_cup', label: 'KovaiBite Parcel Cups', unitLabel: '20 Cups', packQty: 20, priceRs: 65 },
    ],
  },
  {
    id: 'shop_depot',
    shopName: 'City Center Wholesale Depot',
    categoryLabel: 'Downtown Supply Hub',
    ownerName: 'Deepa Madam',
    ownerTitle: 'Downtown Depot Manager',
    ownerModel: 'office_woman',
    centerX: 106.0,
    centerZ: 19.8,
    facingYaw: Math.PI,
    width: 9.0,
    depth: 7.6,
    ownerX: 106.0,
    ownerZ: 20.9,
    visitorSpotX: 106.0,
    visitorSpotZ: 18.5,
    themeColorHex: '#4f7c99',
    greetingLine: 'Welcome across the canal bridge! Best bulk rates in downtown Kovai Nagar right here.',
    openMinute: 8 * 60, // 8:00 AM
    closeMinute: 20 * 60 + 30, // 8:30 PM
    tradeItems: [
      { ingredientId: 'assam_tea', label: 'Estate Bulk Assam Tea', unitLabel: '2 kg Sack', packQty: 25, priceRs: 310 },
      { ingredientId: 'fresh_milk', label: 'Dairy Tanker Milk', unitLabel: '12 L Crate', packQty: 24, priceRs: 350 },
      { ingredientId: 'cane_sugar', label: 'Wholesale Sugar Sack', unitLabel: '5 kg Sack', packQty: 32, priceRs: 175 },
      { ingredientId: 'clay_kulhad', label: 'Kiln Direct Kulhads', unitLabel: '40 Cups', packQty: 40, priceRs: 160 },
    ],
  },
];

const RESIDENT_NAMES = [
  'Suresh (Coimbatore)',
  'Nithya (Peelamedu)',
  'Ramesh Uncle',
  'Keerthana',
  'Mohan (Town Hall)',
  'Shanthi',
  'Kavin (Tech Park)',
  'Gayathri',
];

const RESIDENT_MODELS: readonly RoamingResidentNpc['modelKey'][] = [
  'teenager',
  'woman_hoodie',
  'man_casual',
  'man_shaven',
  'man_kurta',
  'office_woman',
  'woman_saree',
  'man_casual',
];

const SIDEWALK_LOOP: readonly { x: number; z: number }[] = [
  { x: -24, z: 5.4 },
  { x: -16.5, z: 5.4 },
  { x: -7.5, z: 5.4 },
  { x: 5.5, z: 5.4 },
  { x: 16.5, z: 5.4 },
  { x: 24, z: 5.4 },
  { x: 24, z: 14.3 },
  { x: 15.5, z: 14.3 },
  { x: 2.0, z: 14.3 },
  { x: -11.5, z: 14.3 },
  { x: -24, z: 14.3 },
];

const OWNER_LOCAL_PATROL_WAYPOINTS: readonly { lx: number; lz: number }[] = [
  { lx: -0.95, lz: 1.55 }, // Front-left greeting aisle in front of counter
  { lx: 1.35, lz: 1.55 },  // Front-right showcase aisle
  { lx: 1.45, lz: 0.55 },  // East rack inspection
  { lx: 0.15, lz: 1.85 },  // Center front entrance welcome spot
  { lx: -1.45, lz: 0.65 }, // West rack inspection
];

function localShopPointToWorld(
  def: OtherShopDefinition,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const cos = Math.cos(def.facingYaw);
  const sin = Math.sin(def.facingYaw);
  return {
    x: def.centerX + lx * cos + lz * sin,
    z: def.centerZ - lx * sin + lz * cos,
  };
}

export class OtherShopsSystem {
  private readonly gm: GameManager;
  private readonly states = new Map<OtherShopId, OtherShopRuntimeState>();
  private readonly residents: RoamingResidentNpc[] = [];

  constructor(gm: GameManager) {
    this.gm = gm;
    this.reset();
  }

  public reset(): void {
    this.states.clear();
    this.residents.length = 0;
    const nowMinute = this.gm.time.getSnapshot().minuteOfDay;

    for (let idx = 0; idx < OTHER_SHOP_DEFINITIONS.length; idx++) {
      const def = OTHER_SHOP_DEFINITIONS[idx];
      const openNow = isShopOpenAtMinute(def.openMinute, def.closeMinute, nowMinute);
      const startWp = OWNER_LOCAL_PATROL_WAYPOINTS[idx % OWNER_LOCAL_PATROL_WAYPOINTS.length];
      const startPos = localShopPointToWorld(def, startWp.lx, startWp.lz);
      this.states.set(def.id, {
        shopId: def.id,
        salesToday: 2 + Math.floor(Math.random() * 4),
        revenueToday: 180 + Math.floor(Math.random() * 240),
        ownerBusyTimer: 0,
        ownerAction: def.id === 'shop_rival' ? 'brew' : 'idle',
        currentVisitorName: null,
        isOpen: openNow,
        openProgress: openNow ? 1 : 0,
        ownerCurrentX: startPos.x,
        ownerCurrentZ: startPos.z,
        ownerYaw: def.facingYaw,
        ownerWalkCycle: 0,
        ownerIsMoving: false,
        ownerWaypointIdx: (idx + 1) % OWNER_LOCAL_PATROL_WAYPOINTS.length,
        ownerPauseTimer: 1.4 + idx * 0.6,
      });
    }

    for (let i = 0; i < 8; i++) {
      const wp = SIDEWALK_LOOP[(i * 2) % SIDEWALK_LOOP.length];
      const shopDef = OTHER_SHOP_DEFINITIONS[i % 4];
      this.residents.push({
        id: `res_${i + 1}`,
        name: RESIDENT_NAMES[i % RESIDENT_NAMES.length],
        modelKey: RESIDENT_MODELS[i % RESIDENT_MODELS.length],
        x: wp.x,
        z: wp.z,
        yaw: 0,
        speed: 1.25 + (i % 3) * 0.14,
        walkCycle: i * 1.1,
        state: i < 2 ? 'Shopping' : 'Walking',
        targetShopId: shopDef.id,
        waypointIndex: (i * 2 + 1) % SIDEWALK_LOOP.length,
        shopTimer: i < 2 ? 3.5 + i * 2.2 : 0,
        holdingParcel: i % 2 === 1,
      });
      if (i < 2) {
        const res = this.residents[this.residents.length - 1];
        res.x = shopDef.visitorSpotX;
        res.z = shopDef.visitorSpotZ;
        res.yaw = Math.atan2(shopDef.ownerX - res.x, shopDef.ownerZ - res.z);
        const st = this.states.get(shopDef.id);
        if (st) {
          st.ownerAction = 'serve';
          st.ownerBusyTimer = 3.5;
          st.currentVisitorName = res.name;
        }
      }
    }
  }

  public getShopDefinition(shopId: OtherShopId): OtherShopDefinition | null {
    return OTHER_SHOP_DEFINITIONS.find((s) => s.id === shopId) ?? null;
  }

  public getShopState(shopId: OtherShopId): OtherShopRuntimeState | null {
    return this.states.get(shopId) ?? null;
  }

  public getResidents(): readonly RoamingResidentNpc[] {
    return this.residents;
  }

  public isShopOpen(shopId: OtherShopId): boolean {
    const def = this.getShopDefinition(shopId);
    if (!def) return false;
    return isShopOpenAtMinute(def.openMinute, def.closeMinute, this.gm.time.getSnapshot().minuteOfDay);
  }

  public getScheduleLabel(shopId: OtherShopId): string {
    const def = this.getShopDefinition(shopId);
    if (!def) return '';
    return `${formatMinute12h(def.openMinute)} – ${formatMinute12h(def.closeMinute)}`;
  }

  public buyFromOtherShop(
    shopId: OtherShopId,
    ingredientId: string,
  ): { ok: boolean; message: string } {
    const def = this.getShopDefinition(shopId);
    if (!def) return { ok: false, message: 'Shop not found.' };
    if (!this.isShopOpen(shopId)) {
      return {
        ok: false,
        message: `${def.shopName} is closed right now (Hours: ${this.getScheduleLabel(shopId)}).`,
      };
    }
    const item = def.tradeItems.find((t) => t.ingredientId === ingredientId);
    if (!item) return { ok: false, message: 'Item not carried at this shop.' };

    const snap = this.gm.time.getSnapshot();
    const paid = this.gm.economy.debit(
      item.priceRs,
      `${def.shopName}: ${item.label} (${item.unitLabel})`,
      snap.day,
      snap.formattedTime,
    );
    if (!paid) {
      return {
        ok: false,
        message: `Need ₹${item.priceRs} in Cash Box to buy ${item.label}.`,
      };
    }

    const added = this.gm.inventory.addStock(item.ingredientId, item.packQty);
    const st = this.states.get(shopId);
    if (st) {
      st.salesToday += 1;
      st.revenueToday += item.priceRs;
      st.ownerAction = 'serve';
      st.ownerBusyTimer = 2.4;
    }

    return {
      ok: true,
      message: `Bought +${added} ${item.label} from ${def.ownerName} for ₹${item.priceRs}!`,
    };
  }

  public eatOrDrinkAtShop(
    shopId: OtherShopId,
    consumableId: string,
  ): { ok: boolean; message: string } {
    const def = this.getShopDefinition(shopId);
    if (!def) return { ok: false, message: 'Shop not found.' };
    if (!this.isShopOpen(shopId)) {
      return {
        ok: false,
        message: `${def.shopName} is closed right now (Hours: ${this.getScheduleLabel(shopId)}).`,
      };
    }
    const item = def.consumableMenu?.find((c) => c.id === consumableId);
    if (!item) return { ok: false, message: 'Item not available on dining menu.' };

    const res = this.gm.consumeMealOrDrink({
      label: `${item.label} (${def.shopName})`,
      priceRs: item.priceRs,
      hungerRestore: item.hungerRestore,
      hydrationRestore: item.hydrationRestore,
    });
    if (!res.ok) return { ok: false, message: res.message };

    const st = this.states.get(shopId);
    if (st) {
      st.salesToday += 1;
      st.revenueToday += item.priceRs;
      st.ownerAction = item.kind === 'drink' ? 'brew' : 'serve';
      st.ownerBusyTimer = 2.4;
    }
    return { ok: true, message: res.message };
  }

  public setResidentPosition(residentId: string, x: number, z: number): void {
    const res = this.residents.find((r) => r.id === residentId);
    if (res && res.state !== 'Shopping') {
      res.x = x;
      res.z = z;
    }
  }

  public update(dt: number): void {
    const stepDt = Math.max(0, Math.min(dt, 0.2));
    const nowMinute = this.gm.time.getSnapshot().minuteOfDay;

    for (const def of OTHER_SHOP_DEFINITIONS) {
      const st = this.states.get(def.id);
      if (!st) continue;
      st.isOpen = isShopOpenAtMinute(def.openMinute, def.closeMinute, nowMinute);
      const targetProg = st.isOpen ? 1 : 0;
      const progDelta = targetProg - st.openProgress;
      if (Math.abs(progDelta) < 0.005) {
        st.openProgress = targetProg;
      } else {
        st.openProgress += Math.sign(progDelta) * Math.min(Math.abs(progDelta), stepDt * 1.4);
      }

      if (st.ownerBusyTimer > 0) {
        st.ownerBusyTimer = Math.max(0, st.ownerBusyTimer - stepDt);
        if (st.ownerBusyTimer <= 0) {
          st.ownerAction = st.shopId === 'shop_rival' ? 'brew' : 'idle';
          st.currentVisitorName = null;
        }
      }

      // When shop is open & owner isn't actively handing a parcel to a visitor, walk around front & interior aisles
      if (!st.isOpen) {
        st.ownerIsMoving = false;
        continue;
      }
      if (st.ownerBusyTimer > 0) {
        st.ownerIsMoving = false;
        const frontYaw = def.facingYaw;
        const yawDiff = Math.atan2(Math.sin(frontYaw - st.ownerYaw), Math.cos(frontYaw - st.ownerYaw));
        st.ownerYaw += yawDiff * Math.min(1, stepDt * 8);
        continue;
      }
      if (st.ownerPauseTimer > 0) {
        st.ownerPauseTimer = Math.max(0, st.ownerPauseTimer - stepDt);
        st.ownerIsMoving = false;
        const yawDiff = Math.atan2(Math.sin(def.facingYaw - st.ownerYaw), Math.cos(def.facingYaw - st.ownerYaw));
        st.ownerYaw += yawDiff * Math.min(1, stepDt * 6);
      } else {
        const wp = OWNER_LOCAL_PATROL_WAYPOINTS[st.ownerWaypointIdx % OWNER_LOCAL_PATROL_WAYPOINTS.length];
        const target = localShopPointToWorld(def, wp.lx, wp.lz);
        const dx = target.x - st.ownerCurrentX;
        const dz = target.z - st.ownerCurrentZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.12) {
          st.ownerIsMoving = false;
          st.ownerPauseTimer = 2.6 + (st.ownerWaypointIdx % 3) * 1.2;
          st.ownerWaypointIdx = (st.ownerWaypointIdx + 1) % OWNER_LOCAL_PATROL_WAYPOINTS.length;
        } else {
          st.ownerIsMoving = true;
          const speed = 0.85;
          const step = Math.min(dist, speed * stepDt);
          st.ownerCurrentX += (dx / dist) * step;
          st.ownerCurrentZ += (dz / dist) * step;
          st.ownerWalkCycle += step * 3.4;
          const desiredYaw = Math.atan2(dx, dz);
          const yawDiff = Math.atan2(Math.sin(desiredYaw - st.ownerYaw), Math.cos(desiredYaw - st.ownerYaw));
          st.ownerYaw += yawDiff * Math.min(1, stepDt * 9);
        }
      }
    }

    for (let i = 0; i < this.residents.length; i++) {
      const r = this.residents[i];
      const targetShop = this.getShopDefinition(r.targetShopId)!;
      const targetState = this.states.get(r.targetShopId);
      const targetShopOpen = targetState?.isOpen ?? true;
      const moveTowards = (tx: number, tz: number, speedMult = 1): boolean => {
        const dx = tx - r.x;
        const dz = tz - r.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.16) return true;
        const step = Math.min(dist, r.speed * speedMult * stepDt);
        r.x += (dx / dist) * step;
        r.z += (dz / dist) * step;
        r.yaw = Math.atan2(dx, dz);
        r.walkCycle += step * 3.1;
        return dist - step <= 0.16;
      };

      if (r.state === 'Shopping') {
        r.shopTimer -= stepDt;
        const ox = targetState?.ownerCurrentX ?? targetShop.ownerX;
        const oz = targetState?.ownerCurrentZ ?? targetShop.ownerZ;
        r.yaw = Math.atan2(ox - r.x, oz - r.z);
        if (r.shopTimer <= 0 || !targetShopOpen) {
          if (targetShopOpen) {
            const st = this.states.get(r.targetShopId);
            if (st) {
              st.salesToday += 1;
              st.revenueToday += 35 + ((i * 15) % 60);
            }
            r.holdingParcel = true;
          }
          r.state = 'Exiting';
        }
        continue;
      }

      const thresholdZ = targetShop.facingYaw === 0 ? 4.85 : 14.85;
      if (r.state === 'Entering') {
        if (!targetShopOpen) {
          r.state = 'Exiting';
          continue;
        }
        const doorTargetZ = targetShop.facingYaw === 0 ? Math.min(thresholdZ, r.z) : Math.max(thresholdZ, r.z);
        if (Math.abs(r.z - thresholdZ) > 0.45 && Math.hypot(targetShop.centerX - r.x, thresholdZ - r.z) > 1.0 && Math.abs(r.x - targetShop.centerX) > 1.1) {
          moveTowards(targetShop.centerX, thresholdZ);
        } else if (moveTowards(targetShop.visitorSpotX, targetShop.visitorSpotZ)) {
          r.state = 'Shopping';
          r.shopTimer = 4.2 + (i % 3) * 1.4;
          const st = this.states.get(targetShop.id);
          if (st) {
            st.ownerAction = 'serve';
            st.ownerBusyTimer = r.shopTimer;
            st.currentVisitorName = r.name;
          }
        }
        void doorTargetZ;
        continue;
      }

      if (r.state === 'Exiting') {
        if (moveTowards(targetShop.centerX, thresholdZ)) {
          r.state = 'Walking';
          const nextIdx = (OTHER_SHOP_DEFINITIONS.findIndex((s) => s.id === r.targetShopId) + 1) % 4;
          r.targetShopId = OTHER_SHOP_DEFINITIONS[nextIdx].id;
        }
        continue;
      }

      // Walk along sidewalk loop and step naturally into nearby open shops
      const wp = SIDEWALK_LOOP[r.waypointIndex];
      const dx = wp.x - r.x;
      const dz = wp.z - r.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        const distToShop = Math.hypot(targetShop.visitorSpotX - r.x, targetShop.visitorSpotZ - r.z);
        if (targetShopOpen && distToShop < 7.2 && Math.abs(r.z - (targetShop.facingYaw === 0 ? 5.4 : 14.3)) < 1.2) {
          r.state = 'Entering';
          continue;
        }
        r.waypointIndex = (r.waypointIndex + 1) % SIDEWALK_LOOP.length;
      } else {
        const move = Math.min(dist, r.speed * stepDt);
        r.x += (dx / dist) * move;
        r.z += (dz / dist) * move;
        r.yaw = Math.atan2(dx, dz);
        r.walkCycle += move * 3.1;
      }
    }
  }
}
