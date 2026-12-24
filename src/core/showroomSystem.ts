import type { GameManager } from './Services';
import {
  VEHICLE_HALF_EXTENTS,
  VEHICLE_SPECS,
  type DrivableVehicleState,
  type DrivableVehicleSystem,
  type VehicleKind,
} from './vehicles';

export type ShowroomCarKind =
  | 'wagonr'
  | 'swift'
  | 'dzire'
  | 'mahindra_bolero'
  | 'tata_nexon'
  | 'mahindra_thar'
  | 'scorpio_classic'
  | 'innova_crysta';

export interface ShowroomCarCatalogEntry {
  kind: ShowroomCarKind;
  name: string;
  brand: string;
  segment: string;
  priceRs: number;
  exchangePriceRs: number;
  topSpeedKmh: number;
  seats: number;
  colorHex: number;
  swatchHex: string;
  tagline: string;
}

export const SHOWROOM_CAR_CATALOG: readonly ShowroomCarCatalogEntry[] = [
  {
    kind: 'wagonr',
    name: 'Maruti Suzuki WagonR',
    brand: 'Maruti Suzuki Arena',
    segment: 'Tallboy City Hatch',
    priceRs: 2400,
    exchangePriceRs: 1200,
    topSpeedKmh: Math.round(VEHICLE_SPECS.wagonr.maxForwardSpeed * 3.6),
    seats: 5,
    colorHex: 0xdce4ec,
    swatchHex: '#dce4ec',
    tagline: 'Easy city parking, upright cabin & frugal mileage',
  },
  {
    kind: 'swift',
    name: 'Maruti Suzuki Swift',
    brand: 'Maruti Suzuki Arena',
    segment: 'Sporty Hatchback',
    priceRs: 2800,
    exchangePriceRs: 1400,
    topSpeedKmh: Math.round(VEHICLE_SPECS.swift.maxForwardSpeed * 3.6),
    seats: 5,
    colorHex: 0x1d4ed8,
    swatchHex: '#2563eb',
    tagline: 'Razor-sharp GTA-style cornering & agile powerslide',
  },
  {
    kind: 'dzire',
    name: 'Maruti Suzuki Dzire',
    brand: 'Maruti Suzuki Arena',
    segment: 'Compact Sedan',
    priceRs: 3200,
    exchangePriceRs: 1600,
    topSpeedKmh: Math.round(VEHICLE_SPECS.dzire.maxForwardSpeed * 3.6),
    seats: 5,
    colorHex: 0xb91c1c,
    swatchHex: '#dc2626',
    tagline: 'Balanced high-speed highway sedan with plush boot',
  },
  {
    kind: 'mahindra_bolero',
    name: 'Mahindra Bolero',
    brand: 'Multi-Brand Partner Bay',
    segment: 'Rugged Utility MUV',
    priceRs: 3600,
    exchangePriceRs: 1800,
    topSpeedKmh: Math.round(VEHICLE_SPECS.mahindra_bolero.maxForwardSpeed * 3.6),
    seats: 7,
    colorHex: 0xe5e7eb,
    swatchHex: '#e5e7eb',
    tagline: 'Tough ladder-frame workhorse built for Kovai roads',
  },
  {
    kind: 'tata_nexon',
    name: 'Tata Nexon',
    brand: 'Multi-Brand Partner Bay',
    segment: '5-Star Compact SUV',
    priceRs: 4000,
    exchangePriceRs: 2000,
    topSpeedKmh: Math.round(VEHICLE_SPECS.tata_nexon.maxForwardSpeed * 3.6),
    seats: 5,
    colorHex: 0x0f766e,
    swatchHex: '#0d9488',
    tagline: 'Turbocharged compact SUV with strong high-speed stability',
  },
  {
    kind: 'mahindra_thar',
    name: 'Mahindra Thar 4x4',
    brand: 'Multi-Brand Partner Bay',
    segment: '4x4 Off-Road SUV',
    priceRs: 4600,
    exchangePriceRs: 2300,
    topSpeedKmh: Math.round(VEHICLE_SPECS.mahindra_thar.maxForwardSpeed * 3.6),
    seats: 4,
    colorHex: 0x7f1d1d,
    swatchHex: '#991b1b',
    tagline: 'High-torque 4x4 torque curve & wide off-road stance',
  },
  {
    kind: 'scorpio_classic',
    name: 'Mahindra Scorpio Classic',
    brand: 'Multi-Brand Partner Bay',
    segment: 'Full-Size SUV',
    priceRs: 5200,
    exchangePriceRs: 2600,
    topSpeedKmh: Math.round(VEHICLE_SPECS.scorpio_classic.maxForwardSpeed * 3.6),
    seats: 7,
    colorHex: 0x1e293b,
    swatchHex: '#334155',
    tagline: 'Commanding road presence & explosive acceleration',
  },
  {
    kind: 'innova_crysta',
    name: 'Toyota Innova Crysta',
    brand: 'Multi-Brand Partner Bay',
    segment: 'Executive Touring MPV',
    priceRs: 6000,
    exchangePriceRs: 3000,
    topSpeedKmh: Math.round(VEHICLE_SPECS.innova_crysta.maxForwardSpeed * 3.6),
    seats: 7,
    colorHex: 0xd6d3d1,
    swatchHex: '#a8a29e',
    tagline: 'Flagship Kovai highway cruiser — smooth, fast, unstoppable',
  },
];

const SHOWROOM_DELIVERY_SLOTS: readonly { x: number; z: number; yaw: number }[] = [
  { x: -195.2, z: -1.1, yaw: 0 },
  { x: -199.0, z: -1.1, yaw: 0 },
  { x: -202.2, z: -0.9, yaw: 0.15 },
  { x: -191.5, z: -0.9, yaw: -0.15 },
  { x: -197.0, z: 3.2, yaw: Math.PI / 2 },
];

export function isEligibleTradeInVehicle(v: DrivableVehicleState): boolean {
  if (v.isTraffic || v.isShowroomDisplay) return false;
  if (v.kind === 'ambulance' || v.kind === 'police_jeep' || v.kind === 'town_bus') return false;
  return true;
}

export function getEligibleTradeInVehicles(
  vehicleSystem: DrivableVehicleSystem,
): DrivableVehicleState[] {
  return vehicleSystem.getAllVehicles().filter(isEligibleTradeInVehicle);
}

export function computeShowroomPayAmount(
  entry: ShowroomCarCatalogEntry,
  useExchange: boolean,
): number {
  return useExchange ? Math.round(entry.priceRs * 0.5) : entry.priceRs;
}

export function purchaseShowroomCar(params: {
  kind: ShowroomCarKind;
  tradeInVehicleId?: string | null;
  gameManager: GameManager;
  vehicleSystem: DrivableVehicleSystem;
}): {
  ok: boolean;
  message: string;
  paidRs: number;
  newVehicleId?: string;
  tradedInLabel?: string;
} {
  const entry = SHOWROOM_CAR_CATALOG.find((c) => c.kind === params.kind);
  if (!entry) {
    return { ok: false, message: 'Selected showroom model is unavailable.', paidRs: 0 };
  }

  let tradeInVeh: DrivableVehicleState | null = null;
  if (params.tradeInVehicleId) {
    const candidate = params.vehicleSystem.getVehicle(params.tradeInVehicleId);
    if (!candidate || !isEligibleTradeInVehicle(candidate)) {
      return {
        ok: false,
        message: 'Selected old car is not eligible for Showroom 50% Exchange.',
        paidRs: 0,
      };
    }
    tradeInVeh = candidate;
  }

  const useExchange = tradeInVeh !== null;
  const payAmount = computeShowroomPayAmount(entry, useExchange);

  if (!params.gameManager.economy.canAfford(payAmount)) {
    return {
      ok: false,
      message: `Need ₹${payAmount.toLocaleString('en-IN')} (${useExchange ? '50% exchange price' : 'full price'}). Earn more or withdraw from KVB Bank ATM.`,
      paidRs: payAmount,
    };
  }

  const clock = params.gameManager.time.getSnapshot();
  const txLabel = useExchange
    ? `Showroom Exchange (${entry.name} for ${tradeInVeh!.label})`
    : `Showroom Purchase (${entry.name})`;
  params.gameManager.economy.debit(payAmount, txLabel, clock.day, clock.formattedTime, 'Other');

  let tradedInLabel: string | undefined;
  if (tradeInVeh) {
    tradedInLabel = tradeInVeh.label;
    params.vehicleSystem.removeVehicle(tradeInVeh.id);
  }

  // Pick a clear delivery slot at Maruti Suzuki Showroom forecourt/gate
  const existing = params.vehicleSystem.getAllVehicles();
  const myHl = VEHICLE_HALF_EXTENTS[entry.kind as VehicleKind].hl;
  let chosen = SHOWROOM_DELIVERY_SLOTS[0];
  for (const slot of SHOWROOM_DELIVERY_SLOTS) {
    const occupied = existing.some(
      (ev) => Math.hypot(ev.x - slot.x, ev.z - slot.z) < myHl + 1.8,
    );
    if (!occupied) {
      chosen = slot;
      break;
    }
  }

  const created = params.vehicleSystem.spawnOwnedCarAtShowroom(
    entry.kind,
    chosen.x,
    chosen.z,
    chosen.yaw,
    entry.colorHex,
  );

  const msg = tradedInLabel
    ? `Exchanged ${tradedInLabel} -> Brand New ${entry.name} for ₹${payAmount.toLocaleString('en-IN')} (50% Half-Price Deal)! Parked at Showroom Delivery Bay.`
    : `Purchased Brand New ${entry.name} for ₹${payAmount.toLocaleString('en-IN')}! Ready to drive at Showroom Delivery Bay.`;

  return {
    ok: true,
    message: msg,
    paidRs: payAmount,
    newVehicleId: created.id,
    tradedInLabel,
  };
}
