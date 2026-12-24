import { localToWorldBox } from './civicFacilities';
import type { AabbCollider } from './playerController';
import type { GameManager } from './Services';

export interface TheatreSpec {
  id: string;
  name: string;
  tamilTitle: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  width: number; // 24.0m
  depth: number; // 26.0m
  height: number; // 17.4m (incl. Roof Banner Hoarding)
  facingYaw: number; // Math.PI -> +Z local points -Z world (Grand Ave)
  replacesBlockId: string;
}

export const KAVERI_THEATRE_SPEC: TheatreSpec = {
  id: 'theatre_kaveri_4k',
  name: 'KAVERI CINEMAS · 4K LASER DOLBY ATMOS',
  tamilTitle: 'காவேரி சினிமாஸ் · 4K லேசர் டால்பி அட்மாஸ்',
  subtitle: 'Coimbatore Iconic Multiplex · Banners, Box Office & 2-Level Auditorium',
  centerX: -135.0,
  centerZ: 31.2,
  width: 24.0,
  depth: 26.0,
  height: 17.4,
  facingYaw: Math.PI,
  replacesBlockId: 'blk_ind_w5',
};

export interface TheatreMovieSpec {
  id: string;
  title: string;
  tamilTag: string;
  bannerUrl: string;
  videoUrl: string;
  durationLabel: string;
  rating: string;
}

export const THEATRE_MOVIES: readonly TheatreMovieSpec[] = [
  {
    id: 'movie_jananayagan',
    title: 'JANA NAYAGAN',
    tamilTag: 'Thalapathy Vijay · Anirudh Musical',
    bannerUrl: '/theatre/banner_1.jpg',
    videoUrl: '/theatre/trailer_jananayagan.mp4',
    durationLabel: 'Showtimes: 10:30 AM · 2:15 PM · 6:30 PM',
    rating: 'UA',
  },
  {
    id: 'movie_leo',
    title: 'LEO · BLOODY SWEET',
    tamilTag: 'Thalapathy Vijay · Lokesh Kanagaraj',
    bannerUrl: '/theatre/banner_2.jpg',
    videoUrl: '/theatre/trailer_leo.mp4',
    durationLabel: 'Showtimes: 11:15 AM · 3:00 PM · 7:15 PM',
    rating: 'UA',
  },
  {
    id: 'movie_goat',
    title: 'THE GREATEST OF ALL TIME',
    tamilTag: 'Thalapathy Vijay · Venkat Prabhu',
    bannerUrl: '/theatre/banner_3.jpg',
    videoUrl: '/theatre/trailer_goat.mp4',
    durationLabel: 'Showtimes: 1:00 PM · 5:00 PM · 9:45 PM',
    rating: 'UA',
  },
];

export interface CinemaLightZones {
  stageSpot: number;
  screenGlow: number;
  orchestraHouse: number;
  balconyHouse: number;
}

export interface CinemaPlaybackState {
  sourceKind: 'demo' | 'video';
  playing: boolean;
  muted: boolean;
  dimmedLights: boolean;
  lights: CinemaLightZones;
  currentTime: number;
  duration: number;
  title: string;
  url: string;
}

export type SeatTierId = 'stall' | 'circle' | 'balcony';

export interface SeatTierPrice {
  tier: SeatTierId;
  label: string;
  rowsLabel: string;
  priceRs: number;
}

export const THEATRE_TICKET_TIERS: readonly SeatTierPrice[] = [
  { tier: 'stall', label: 'First Class / Stalls', rowsLabel: 'Rows A – D (Lower Hall)', priceRs: 80 },
  { tier: 'circle', label: 'Deluxe Circle', rowsLabel: 'Rows E – H (Upper Stalls)', priceRs: 120 },
  { tier: 'balcony', label: 'VIP Balcony', rowsLabel: 'Rows J – L (2F Deck)', priceRs: 180 },
];

export interface SeatInstanceTransform {
  index: number;
  rowLetter: string;
  tier: SeatTierId;
  lx: number;
  ly: number;
  lz: number;
}

// Central aisle inside Kaveri GLB Auditorium runs cleanly along lx = -2.25m
export const KAVERI_AISLE_LX = -2.25;

/**
 * Generates exact 170 seats matching kaveri_theatre_building_1m.glb:
 * - Orchestra Floor 1 (Rows A-D Stalls: 64, Rows E-H Circle: 64 -> 8 left + 8 right/row)
 * - Balcony Floor 2 (Rows J-L VIP Balcony: 42 -> 7 left + 7 right/row)
 */
export function buildTheatreSeatLayout(): SeatInstanceTransform[] {
  const seats: SeatInstanceTransform[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L'];

  // Exact GLB column centers matching Cinema_Seat_Row_8 (F1) & Cinema_Seat_Row_7 (F2)
  const f1Cols = [
    -7.69, -7.12, -6.55, -5.98, -5.41, -4.84, -4.27, -3.71,
    -0.79, -0.22, 0.35, 0.92, 1.49, 2.06, 2.63, 3.19,
  ];
  const f2Cols = [
    -7.14, -6.58, -6.02, -5.45, -4.89, -4.33, -3.76,
    -0.74, -0.18, 0.38, 0.95, 1.51, 2.07, 2.64,
  ];

  let idx = 0;
  for (let r = 0; r < 11; r++) {
    const letter = letters[r];
    let tier: SeatTierId;
    let ly: number;
    let lz: number;
    let cols: readonly number[];

    if (r < 4) {
      tier = 'stall';
      ly = 0.45 + r * 0.1;
      lz = -8.91 + r * 1.68;
      cols = f1Cols;
    } else if (r < 8) {
      tier = 'circle';
      ly = 0.45 + r * 0.1;
      lz = -8.91 + r * 1.68;
      cols = f1Cols;
    } else {
      tier = 'balcony';
      const br = r - 8;
      ly = 4.55 + br * 0.28;
      lz = 1.44 + br * 1.65;
      cols = f2Cols;
    }

    for (const lx of cols) {
      seats.push({ index: idx++, rowLetter: letter, tier, lx, ly, lz });
    }
  }
  return seats; // Exact 170 seats (64 + 64 + 42)
}

export const THEATRE_SEAT_LAYOUT: readonly SeatInstanceTransform[] = buildTheatreSeatLayout();
export const THEATRE_TOTAL_SEATS = THEATRE_SEAT_LAYOUT.length; // 170

/**
 * Samples walkable floor elevation inside Kaveri Cinemas 1m GLB:
 * - Front entrance steps (lx: -8.2..0.2, lz: 14.0..15.44): 0.0 -> 0.45m
 * - Front veranda, Lobby, Restroom & F1 Rear Corridor: 0.45m
 * - Orchestra stepped risers (lx: -11.8..7.3, lz: -9.5..3.7): 0.45m..1.15m
 * - Balcony Staircase (lx: 8.5..11.7, lz: 1.7..5.6): 0.45m -> 4.55m
 * - Balcony Floor 2 (lz: 0.2..10.8 when elevated >= 2.4m): 4.55m + Rows K/L risers (4.83m, 5.11m)
 */
export function sampleTheatreElevation(x: number, z: number, currentGroundY: number): number | null {
  const t = KAVERI_THEATRE_SPEC;
  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  const dx = x - t.centerX;
  const dz = z - t.centerZ;
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;

  if (Math.abs(lx) > 12.6 || lz < -15.4 || lz > 15.6) {
    return null;
  }

  // Front entrance smooth steps & apron
  if (lz > 14.0) {
    if (lx >= -8.3 && lx <= 0.3 && lz <= 15.5) {
      const frac = Math.max(0, Math.min(1, (15.44 - lz) / 1.44));
      return 0.04 + frac * 0.41;
    }
    return 0.04;
  }

  // Front Veranda (lz: 10.8..14.0)
  if (lz > 10.8 && Math.abs(lx) <= 12.0) {
    return 0.45;
  }

  // Balcony Staircase (lx: 8.45..11.75, lz: 1.55..5.75 rising south->north from F1 0.45m to F2 4.55m)
  if (lx >= 8.45 && lx <= 11.75 && lz >= 1.55 && lz <= 5.75) {
    const frac = Math.max(0, Math.min(1, (5.6 - lz) / (5.6 - 1.7)));
    return 0.45 + frac * 4.1;
  }

  // Floor 2 Balcony Deck (lz: 0.2..10.8 when elevated >= 2.35m)
  if (currentGroundY >= 2.35 && lz >= 0.2 && lz <= 10.8 && Math.abs(lx) <= 12.0) {
    if (lx >= -9.65 && lx <= 5.15) {
      if (lz >= 3.94 && lz <= 5.56) return 5.11;
      if (lz >= 2.29 && lz < 3.94) return 4.83;
    }
    return 4.55;
  }

  // Floor 1 Orchestra stepped tiers inside auditorium (lz: -9.45..3.68, matching Row A..H)
  if (lx >= -11.8 && lx <= 7.3 && lz >= -9.45 && lz <= 3.68 && currentGroundY < 2.35) {
    const step = Math.min(7, Math.max(0, Math.floor((lz - -9.45) / 1.68)));
    return 0.45 + step * 0.1;
  }

  if (Math.abs(lx) <= 12.0 && lz >= -15.2 && lz <= 10.8) {
    return 0.45;
  }
  return 0.04;
}

export interface TheatreSeatWatchView {
  tier: SeatTierId;
  seatRow: string | null;
  seatNumber: number | null;
  seatX: number;
  seatEyeY: number;
  seatZ: number;
  screenYaw: number;
  standX: number;
  standGroundY: number;
  standZ: number;
}

export function getTheatreSeatWorldPos(seat: SeatInstanceTransform): { x: number; y: number; z: number } {
  const t = KAVERI_THEATRE_SPEC;
  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  return {
    x: t.centerX + seat.lx * cosY + seat.lz * sinY,
    y: seat.ly,
    z: t.centerZ - seat.lx * sinY + seat.lz * cosY,
  };
}

/**
 * Returns exact world seat coordinates (or tier default), camera look yaw toward
 * Kaveri Cinemas' Cinema_Movie_Screen (-2.25, 3.80, -14.52), and walkable aisle stand point.
 */
export function getSeatWatchView(
  tier: SeatTierId,
  assignedSeat?: { row: string; number: number; lx: number; ly: number; lz: number } | null,
): TheatreSeatWatchView {
  const t = KAVERI_THEATRE_SPEC;
  const seatLocal = assignedSeat
    ? { lx: assignedSeat.lx, floorY: assignedSeat.ly, lz: assignedSeat.lz, aisleZ: assignedSeat.lz }
    : tier === 'balcony'
      ? { lx: -3.76, floorY: 4.55, lz: 1.44, aisleZ: 1.44 }
      : tier === 'circle'
        ? { lx: -3.71, floorY: 0.95, lz: -0.51, aisleZ: -0.51 }
        : { lx: -3.71, floorY: 0.55, lz: -7.23, aisleZ: -7.23 };

  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  const seatX = t.centerX + seatLocal.lx * cosY + seatLocal.lz * sinY;
  const seatZ = t.centerZ - seatLocal.lx * sinY + seatLocal.lz * cosY;
  const standX = t.centerX + KAVERI_AISLE_LX * cosY + seatLocal.aisleZ * sinY;
  const standZ = t.centerZ - KAVERI_AISLE_LX * sinY + seatLocal.aisleZ * cosY;
  const screenX = t.centerX + KAVERI_AISLE_LX * cosY + -14.52 * sinY;
  const screenZ = t.centerZ - KAVERI_AISLE_LX * sinY + -14.52 * cosY;
  const screenYaw = Math.atan2(-(screenX - seatX), -(screenZ - seatZ));

  return {
    tier,
    seatRow: assignedSeat?.row ?? null,
    seatNumber: assignedSeat?.number ?? null,
    seatX,
    seatEyeY: seatLocal.floorY + 1.08,
    seatZ,
    screenYaw,
    standX,
    standGroundY: seatLocal.floorY,
    standZ,
  };
}

export function getTheatreColliders(): AabbCollider[] {
  const t = KAVERI_THEATRE_SPEC;
  const box = (x1: number, x2: number, z1: number, z2: number, minY = 0, maxY = 12) =>
    localToWorldBox(t.centerX, t.centerZ, t.facingYaw, x1, x2, z1, z2, { minY, maxY });

  return [
    // Exterior Perimeter Walls (F1 + F2) leaving front double entrance doors (-7.6..-5.6 & -3.8..-1.8) open
    box(-12.14, 12.14, -15.34, -15.0, 0.4, 9.0), // Back wall
    box(-12.14, -11.86, -15.2, 10.9, 0.4, 9.0), // West wall
    box(11.86, 12.14, -15.2, 10.9, 0.4, 9.0), // East wall
    box(-12.0, -7.65, 10.66, 10.94, 0.4, 4.35), // Front wall left pier
    box(-5.55, -3.85, 10.66, 10.94, 0.4, 4.35), // Front wall center pier
    box(-1.75, 12.0, 10.66, 10.94, 0.4, 4.35), // Front wall right of doorways
    box(-12.0, 12.0, 10.66, 10.94, 4.5, 9.0), // F2 upper front wall

    // F1 Interior Walls (preserving exact doorways into Auditorium, East Lobby & Ticket Booth)
    box(-11.85, -7.2, 5.48, 5.72, 0.4, 4.35), // Auditorium entry pier left
    box(-5.2, 0.4, 5.48, 5.72, 0.4, 4.35), // Auditorium entry pier mid
    box(2.4, 7.4, 5.48, 5.72, 0.4, 4.35), // Auditorium entry pier right
    box(7.3, 7.5, -15.05, -8.1, 0.4, 4.35), // Auditorium east wall back
    box(7.3, 7.5, -6.3, 5.6, 0.4, 4.35), // Auditorium east wall south
    box(1.72, 8.48, 8.62, 10.66, 0.4, 4.35), // Ticket booth core enclosure
    box(8.72, 11.85, 6.92, 10.66, 0.4, 4.35), // East restroom block
    box(-4.06, -0.54, 6.37, 7.31, 0.4, 2.5), // Lobby Canteen Counter

    // Stage & Proscenium (lz: -15.0..-12.3)
    box(-10.1, 5.6, -15.0, -12.3, 0.4, 7.0),

    // Orchestra Individual Seat Rows (Rows A-H, 8 left + 8 right banks matching GLB Cinema_Seat_Row_8,
    // leaving 1.20m walkable legroom between rows and central/side aisles unobstructed!)
    ...Array.from({ length: 8 }, (_, r) => {
      const zMin = -9.15 + r * 1.68;
      const zMax = zMin + 0.48;
      return [
        box(-8.0, -3.42, zMin, zMax, 0.4, 2.4),
        box(-1.08, 3.5, zMin, zMax, 0.4, 2.4),
      ];
    }).flat(),

    // F2 Balcony Front Guardrail & Stairwell Guardrail + Projection Booth
    box(-11.8, 7.4, 0.15, 0.42, 4.5, 5.05), // Lowered balcony front glass railing (clear view over glass)
    box(8.2, 8.45, 1.65, 5.8, 4.5, 6.2), // Stairwell drop guard (leaves top landing z=0.2..1.65 open!)
    box(8.35, 11.85, 5.65, 5.95, 4.5, 6.2), // North stairwell cutout guardrail on Balcony F2
    box(-6.09, 1.69, 6.51, 10.65, 4.5, 8.4), // Projection Room enclosure
    box(-11.85, -9.75, 6.5, 6.7, 4.5, 8.4), // Balcony WestEntry pier
    box(-8.15, -6.0, 6.5, 6.7, 4.5, 8.4),
    box(1.6, 3.7, 6.5, 6.7, 4.5, 8.4), // Balcony EastEntry pier
    box(5.3, 7.4, 6.5, 6.7, 4.5, 8.4),
    // Balcony Individual Seat Rows (Rows J-L, 3 left + 3 right banks matching GLB Cinema_Seat_Row_7)
    ...Array.from({ length: 3 }, (_, br) => {
      const zMin = 1.2 + br * 1.65;
      const zMax = zMin + 0.48;
      return [
        box(-7.46, -3.44, zMin, zMax, 4.5, 6.4),
        box(-1.06, 2.96, zMin, zMax, 4.5, 6.4),
      ];
    }).flat(),

    // Exterior Plaza Props (Outdoor Snack Kiosk & Ticket Queue Railings)
    box(12.2, 15.4, 12.3, 14.9, 0, 2.6),
    box(3.55, 6.85, 11.0, 13.6, 0.4, 1.6),
  ];
}

export interface TheatreShowSlot {
  slotIndex: 0 | 1 | 2;
  slotLabel: string;
}

export function getScheduledMovieSlot(minuteOfDay: number): TheatreShowSlot {
  const m = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  if (m >= 360 && m < 840) {
    return { slotIndex: 0, slotLabel: 'Morning Show · 10:30 AM Slot' };
  }
  if (m >= 840 && m < 1170) {
    return { slotIndex: 1, slotLabel: 'Evening Show · 3:00 PM Slot' };
  }
  return { slotIndex: 2, slotLabel: 'Night Show · 9:45 PM Slot' };
}

export interface TheatreSnapshot {
  currentMovieIndex: number;
  movie: TheatreMovieSpec;
  activeShowSlotLabel: string;
  totalSeats: number;
  occupiedSeats: number;
  availableSeats: number;
  isHousefull: boolean;
  playerTicketTier: SeatTierId | null;
  playerTicketSeatLabel: string | null;
  playerAssignedSeat: {
    row: string;
    number: number;
    code: string;
    lx: number;
    ly: number;
    lz: number;
    worldX: number;
    worldY: number;
    worldZ: number;
  } | null;
}

export class TheatreBookingSystem {
  private readonly gm: GameManager;
  private currentMovieIndex = 0;
  private lastScheduledSlotIdx: number | null = null;
  private activeShowSlotLabel = 'Morning Show · 10:30 AM Slot';
  private occupiedSeats = 128; // Default busy show with ~42 seats open
  private playerTicketTier: SeatTierId | null = null;
  private playerTicketSeatLabel: string | null = null;
  private playerAssignedSeat: TheatreSnapshot['playerAssignedSeat'] = null;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public reset(): void {
    const slot = getScheduledMovieSlot(this.gm.time.getSnapshot().minuteOfDay);
    this.currentMovieIndex = slot.slotIndex;
    this.lastScheduledSlotIdx = slot.slotIndex;
    this.activeShowSlotLabel = slot.slotLabel;
    this.occupiedSeats = 128;
    this.playerTicketTier = null;
    this.playerTicketSeatLabel = null;
    this.playerAssignedSeat = null;
  }

  public syncScheduledShow(minuteOfDay: number): { changed: boolean; snapshot: TheatreSnapshot } {
    const slot = getScheduledMovieSlot(minuteOfDay);
    if (this.lastScheduledSlotIdx === null || slot.slotIndex !== this.lastScheduledSlotIdx) {
      const prevMovie = this.currentMovieIndex;
      this.lastScheduledSlotIdx = slot.slotIndex;
      this.currentMovieIndex = slot.slotIndex;
      this.activeShowSlotLabel = slot.slotLabel;
      this.occupiedSeats = 124 + slot.slotIndex * 14;
      this.playerTicketTier = null;
      this.playerTicketSeatLabel = null;
      this.playerAssignedSeat = null;
      return {
        changed: prevMovie !== this.currentMovieIndex,
        snapshot: this.getSnapshot(),
      };
    }
    return { changed: false, snapshot: this.getSnapshot() };
  }

  public getSnapshot(): TheatreSnapshot {
    const movie = THEATRE_MOVIES[this.currentMovieIndex % THEATRE_MOVIES.length];
    const available = Math.max(0, THEATRE_TOTAL_SEATS - this.occupiedSeats);
    return {
      currentMovieIndex: this.currentMovieIndex,
      movie,
      activeShowSlotLabel: this.activeShowSlotLabel,
      totalSeats: THEATRE_TOTAL_SEATS,
      occupiedSeats: this.occupiedSeats,
      availableSeats: available,
      isHousefull: available <= 0,
      playerTicketTier: this.playerTicketTier,
      playerTicketSeatLabel: this.playerTicketSeatLabel,
      playerAssignedSeat: this.playerAssignedSeat ? { ...this.playerAssignedSeat } : null,
    };
  }

  public switchMovie(movieIdx: number): TheatreSnapshot {
    const next = ((movieIdx % THEATRE_MOVIES.length) + THEATRE_MOVIES.length) % THEATRE_MOVIES.length;
    this.currentMovieIndex = next;
    this.occupiedSeats = next === 1 ? THEATRE_TOTAL_SEATS : 122 + next * 14;
    if (this.occupiedSeats > THEATRE_TOTAL_SEATS) this.occupiedSeats = THEATRE_TOTAL_SEATS;
    this.playerTicketTier = null;
    this.playerTicketSeatLabel = null;
    this.playerAssignedSeat = null;
    return this.getSnapshot();
  }

  public setHousefull(full: boolean): TheatreSnapshot {
    this.occupiedSeats = full ? THEATRE_TOTAL_SEATS : 128;
    return this.getSnapshot();
  }

  public buyTicket(tier: SeatTierId, count = 1): {
    ok: boolean;
    message: string;
    snapshot: TheatreSnapshot;
  } {
    const qty = Math.max(1, Math.min(6, Math.round(count)));
    const available = THEATRE_TOTAL_SEATS - this.occupiedSeats;
    if (available <= 0) {
      return {
        ok: false,
        message: 'HOUSEFULL! All 170 seats for this show are sold out. Switch movie/show or clear rush!',
        snapshot: this.getSnapshot(),
      };
    }
    if (qty > available) {
      return {
        ok: false,
        message: `Only ${available} seat(s) left before HOUSEFULL!`,
        snapshot: this.getSnapshot(),
      };
    }

    const tierDef = THEATRE_TICKET_TIERS.find((t) => t.tier === tier) ?? THEATRE_TICKET_TIERS[0];
    const totalCost = tierDef.priceRs * qty;
    if (!this.gm.economy.canAfford(totalCost)) {
      return {
        ok: false,
        message: `Need ₹${totalCost} cash for ${qty}× ${tierDef.label} ticket(s).`,
        snapshot: this.getSnapshot(),
      };
    }

    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      totalCost,
      `Kaveri Cinemas: ${qty}x ${tierDef.label} (${THEATRE_MOVIES[this.currentMovieIndex].title})`,
      clock.day,
      clock.formattedTime,
      'Other',
    );
    this.occupiedSeats = Math.min(THEATRE_TOTAL_SEATS, this.occupiedSeats + qty);

    const tierSeats = THEATRE_SEAT_LAYOUT.filter((s) => s.tier === tier);
    const aislePreferred = tierSeats.filter((s) => Math.abs(s.lx - KAVERI_AISLE_LX) <= 2.2);
    const pool = aislePreferred.length > 0 ? aislePreferred : tierSeats;
    const picked = pool[(this.occupiedSeats + clock.minuteOfDay) % pool.length];
    const rowSeats = THEATRE_SEAT_LAYOUT.filter((s) => s.rowLetter === picked.rowLetter);
    const seatNo = Math.max(1, rowSeats.findIndex((s) => s.index === picked.index) + 1);
    const seatCode = `${picked.rowLetter}-${seatNo}`;
    const worldPos = getTheatreSeatWorldPos(picked);

    this.playerTicketTier = tier;
    this.playerTicketSeatLabel = `${tierDef.label} · Seat ${seatCode}`;
    this.playerAssignedSeat = {
      row: picked.rowLetter,
      number: seatNo,
      code: seatCode,
      lx: picked.lx,
      ly: picked.ly,
      lz: picked.lz,
      worldX: worldPos.x,
      worldY: worldPos.y,
      worldZ: worldPos.z,
    };
    this.gm.progression.addXp(12, 'Booked Kaveri Cinemas Ticket');
    this.gm.progression.adjustReputation(2);

    return {
      ok: true,
      message: `Ticket Confirmed: Seat ${seatCode} (${tierDef.label}) for ${THEATRE_MOVIES[this.currentMovieIndex].title} (-₹${totalCost})! Walk inside to your glowing seat!`,
      snapshot: this.getSnapshot(),
    };
  }
}
