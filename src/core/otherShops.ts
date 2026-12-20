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
  tradeItems: readonly OtherShopTradeItem[];
}

export interface OtherShopRuntimeState {
  shopId: OtherShopId;
  salesToday: number;
  revenueToday: number;
  ownerBusyTimer: number;
  ownerAction: 'idle' | 'serve' | 'brew';
  currentVisitorName: string | null;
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
    greetingLine: 'Hot vadas and chilled drinks ready! Grab extra bottled water or sugar anytime.',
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

    for (const def of OTHER_SHOP_DEFINITIONS) {
      this.states.set(def.id, {
        shopId: def.id,
        salesToday: 2 + Math.floor(Math.random() * 4),
        revenueToday: 180 + Math.floor(Math.random() * 240),
        ownerBusyTimer: 0,
        ownerAction: def.id === 'shop_rival' ? 'brew' : 'idle',
        currentVisitorName: null,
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

  public buyFromOtherShop(
    shopId: OtherShopId,
    ingredientId: string,
  ): { ok: boolean; message: string } {
    const def = this.getShopDefinition(shopId);
    if (!def) return { ok: false, message: 'Shop not found.' };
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

  public update(dt: number): void {
    const stepDt = Math.max(0, Math.min(dt, 0.2));

    for (const st of this.states.values()) {
      if (st.ownerBusyTimer > 0) {
        st.ownerBusyTimer = Math.max(0, st.ownerBusyTimer - stepDt);
        if (st.ownerBusyTimer <= 0) {
          st.ownerAction = st.shopId === 'shop_rival' ? 'brew' : 'idle';
          st.currentVisitorName = null;
        }
      }
    }

    for (let i = 0; i < this.residents.length; i++) {
      const r = this.residents[i];
      const targetShop = this.getShopDefinition(r.targetShopId)!;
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
        r.yaw = Math.atan2(targetShop.ownerX - r.x, targetShop.ownerZ - r.z);
        if (r.shopTimer <= 0) {
          const st = this.states.get(r.targetShopId);
          if (st) {
            st.salesToday += 1;
            st.revenueToday += 35 + ((i * 15) % 60);
          }
          r.holdingParcel = true;
          r.state = 'Exiting';
        }
        continue;
      }

      const thresholdZ = targetShop.facingYaw === 0 ? 4.85 : 14.85;
      if (r.state === 'Entering') {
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
        if (distToShop < 7.2 && Math.abs(r.z - (targetShop.facingYaw === 0 ? 5.4 : 14.3)) < 1.2) {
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
