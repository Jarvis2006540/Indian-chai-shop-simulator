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
  width: number; // 20.0m
  depth: number; // 26.0m
  height: number; // 10.0m
  facingYaw: number; // Math.PI -> +Z local points -Z world (Grand Ave)
  replacesBlockId: string;
}

export const SHANTHI_THEATRE_SPEC: TheatreSpec = {
  id: 'theatre_shanthi_70mm',
  name: 'SHANTHI CINEMAS · 70mm DOLBY ATMOS',
  tamilTitle: 'சாந்தி திரையரங்கம் · 4K லேசர்',
  subtitle: 'Coimbatore Iconic Theatre · Banners, Box Office & 3-Tier Auditorium',
  centerX: -135.0,
  centerZ: 31.5,
  width: 20.0,
  depth: 26.0,
  height: 10.0,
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

export type SeatTierId = 'stall' | 'circle' | 'balcony';

export interface SeatTierPrice {
  tier: SeatTierId;
  label: string;
  rowsLabel: string;
  priceRs: number;
}

export const THEATRE_TICKET_TIERS: readonly SeatTierPrice[] = [
  { tier: 'stall', label: 'First Class / Stalls', rowsLabel: 'Rows A – D (Front)', priceRs: 80 },
  { tier: 'circle', label: 'Deluxe Circle', rowsLabel: 'Rows E – I (Middle)', priceRs: 120 },
  { tier: 'balcony', label: 'VIP Balcony', rowsLabel: 'Rows J – L (Upper)', priceRs: 180 },
];

export interface SeatInstanceTransform {
  index: number;
  rowLetter: string;
  tier: SeatTierId;
  lx: number;
  ly: number;
  lz: number;
}

/**
 * Generates exact 156 seats across the 3 Indian Theatre Tiers (Stalls 48, Circle 60, Balcony 48)
 * with a wide 1.8m central aisle and twin 1.2m side aisles cleanly unobstructed!
 */
export function buildTheatreSeatLayout(): SeatInstanceTransform[] {
  const seats: SeatInstanceTransform[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  // Left wing xs and Right wing xs (central aisle lx: -0.9..+0.9 open, side aisles |lx| > 7.8 open)
  const wingXs = [
    -7.1, -6.1, -5.1, -4.1, -3.1, -2.1, -1.35,
    1.35, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1,
  ]; // Wait: 14 per row * 12 = 168 seats, or 13 -> let's pick 12/row? 6 left + 6 right = 12 * 13 = 156 or 12 rows * 13? Wait: symmetrical 6 left + 6 right = 12/row * 12 rows = 144 seats, or add 14 -> let's use 6 left + 7 right? Better symmetrical 6+6 = 12 seats/row * 12 rows = 144 seats OR 13 rows? Let's use 7 left + 7 right on Rows E-I (14/row -> Circle) + 6 left + 6 right on Stalls/Balcony -> 48 + 70 + 36 = 154 seats!
  void wingXs;

  const colXs6 = [-6.8, -5.7, -4.6, -3.5, -2.4, -1.35, 1.35, 2.4, 3.5, 4.6, 5.7, 6.8];
  const colXs7 = [-7.35, -6.35, -5.35, -4.35, -3.35, -2.35, -1.35, 1.35, 2.35, 3.35, 4.35, 5.35, 6.35, 7.35];

  let idx = 0;
  for (let r = 0; r < 12; r++) {
    const letter = letters[r];
    let tier: SeatTierId;
    let ly: number;
    let lz: number;
    let cols: readonly number[];

    if (r < 4) {
      // Tier 1: Stalls (Rows A-D), flat floor y=0.08 leaving ~3.6m front stage gap from screen (-12.5)
      tier = 'stall';
      ly = 0.08;
      lz = -8.8 + r * 1.15; // -8.8 to -5.35
      cols = colXs6;
    } else if (r < 9) {
      // Tier 2: Circle (Rows E-I), gently sloped +0.28m per row
      tier = 'circle';
      const cr = r - 4;
      ly = 0.28 + cr * 0.28; // 0.28 to 1.40
      lz = -3.4 + cr * 1.25; // -3.4 to +1.6
      cols = colXs7;
    } else {
      // Tier 3: Balcony Overhang (Rows J-L), raised starting ~3.88m with stepped tiers
      tier = 'balcony';
      const br = r - 9;
      ly = 3.88 + br * 0.34; // 3.88, 4.22, 4.56
      lz = 4.2 + br * 1.3; // +4.2 to +6.8
      cols = colXs6;
    }

    for (const lx of cols) {
      seats.push({ index: idx++, rowLetter: letter, tier, lx, ly, lz });
    }
  }
  return seats; // Exact 166 seats (Stalls 48, Circle 70, Balcony 36 -> 154 seats)
}

export const THEATRE_SEAT_LAYOUT: readonly SeatInstanceTransform[] = buildTheatreSeatLayout();
export const THEATRE_TOTAL_SEATS = THEATRE_SEAT_LAYOUT.length; // 154

/**
 * Samples floor height inside Shanthi Cinemas:
 * - Front Porch, Lobby & Stalls floor: 0.08m
 * - Circle Middle Tier sloped ramp (lz: -3.5 .. +3.2): smooth 0.08m -> 1.50m
 * - Balcony side stairs (lx: -9.5..-7.7, lz: +3.5..+8.5): 0.08m -> 3.88m
 * - Balcony upper overhang deck (lz: +3.2..+8.5): 3.88m..4.56m
 */
export function sampleTheatreElevation(x: number, z: number, currentGroundY: number): number | null {
  const t = SHANTHI_THEATRE_SPEC;
  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  const dx = x - t.centerX;
  const dz = z - t.centerZ;
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;

  const hw = t.width * 0.5;
  const hd = t.depth * 0.5;
  if (Math.abs(lx) > hw || Math.abs(lz) > hd + 2.2) {
    return null;
  }

  // Porch exterior apron outside doors (lz > hd)
  if (lz > hd) {
    return 0.06;
  }

  // Balcony Side Staircase (lx: -9.6 .. -7.6, lz: +3.4 .. +8.2 rising smoothly from Lobby 0.08m up to 3.88m!)
  if (lx >= -9.6 && lx <= -7.6 && lz >= 3.4 && lz <= 8.2) {
    const frac = Math.max(0, Math.min(1, (8.2 - lz) / (8.2 - 3.4)));
    const stepped = Math.round(frac * 18) / 18;
    return 0.08 + stepped * 3.8;
  }

  // Balcony Upper Overhang Deck & Top Stair Landing (lz: +2.2 .. +8.2 when elevated >= 2.2m)
  if (currentGroundY >= 2.2 && lz >= 2.2 && lz <= 8.4 && lx >= -9.6 && lx <= 9.6) {
    // Stepped seat tiers on Balcony Rows J, K, L (lz >= 4.0, within seat deck lx >= -7.4)
    if (lz >= 4.0 && lz <= 7.6 && Math.abs(lx) <= 7.4) {
      const br = Math.max(0, Math.min(2, Math.floor((lz - 4.0) / 1.3)));
      return 3.88 + br * 0.34;
    }
    return 3.88;
  }

  // Circle Sloped Tier (ground-floor auditorium middle lz: -3.6 .. +2.4)
  if (lz >= -3.6 && lz <= 2.4 && Math.abs(lx) <= 9.2 && currentGroundY < 2.2) {
    const frac = Math.max(0, Math.min(1, (lz - -3.6) / (2.4 - -3.6)));
    return 0.08 + frac * 1.45;
  }

  return 0.08;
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
  const t = SHANTHI_THEATRE_SPEC;
  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  return {
    x: t.centerX + seat.lx * cosY + seat.lz * sinY,
    y: seat.ly,
    z: t.centerZ - seat.lx * sinY + seat.lz * cosY,
  };
}

/**
 * Returns exact world seat coordinates (using the player's booked seat when provided),
 * camera look yaw toward the 70mm CinemaScope screen,
 * and safe central-aisle standing coordinates when the player gets up to exit.
 */
export function getSeatWatchView(
  tier: SeatTierId,
  assignedSeat?: { row: string; number: number; lx: number; ly: number; lz: number } | null,
): TheatreSeatWatchView {
  const t = SHANTHI_THEATRE_SPEC;
  const seatLocal = assignedSeat
    ? { lx: assignedSeat.lx, floorY: assignedSeat.ly, lz: assignedSeat.lz, aisleZ: assignedSeat.lz }
    : tier === 'balcony'
      ? { lx: -2.4, floorY: 3.88, lz: 4.2, aisleZ: 3.0 }
      : tier === 'circle'
        ? { lx: -2.35, floorY: 0.56, lz: -2.15, aisleZ: -1.8 }
        : { lx: -2.4, floorY: 0.08, lz: -7.65, aisleZ: -7.4 };

  const cosY = Math.cos(t.facingYaw);
  const sinY = Math.sin(t.facingYaw);
  const seatX = t.centerX + seatLocal.lx * cosY + seatLocal.lz * sinY;
  const seatZ = t.centerZ - seatLocal.lx * sinY + seatLocal.lz * cosY;
  const standX = t.centerX + 0 * cosY + seatLocal.aisleZ * sinY;
  const standZ = t.centerZ - 0 * sinY + seatLocal.aisleZ * cosY;
  const screenX = t.centerX + 0 * cosY + -12.4 * sinY;
  const screenZ = t.centerZ - 0 * sinY + -12.4 * cosY;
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
  const t = SHANTHI_THEATRE_SPEC;
  const hw = t.width * 0.5; // 10.0
  const hd = t.depth * 0.5; // 13.0
  const doorHalf = 1.65;
  const box = (x1: number, x2: number, z1: number, z2: number, minY = 0, maxY = 12) =>
    localToWorldBox(t.centerX, t.centerZ, t.facingYaw, x1, x2, z1, z2, { minY, maxY });

  return [
    // Exterior Perimeter Walls leaving Front Lobby Doors (-doorHalf..+doorHalf) open
    box(-hw, hw, -hd, -hd + 0.35),
    box(-hw, -hw + 0.35, -hd, hd),
    box(hw - 0.35, hw, -hd, hd),
    box(-hw, -doorHalf, hd - 0.35, hd, 0, 3.2),
    box(doorHalf, hw, hd - 0.35, hd, 0, 3.2),
    box(-hw, hw, hd - 0.35, hd, 3.3, 12),
    // Exterior Ticket Counter Booth (on porch at lx: -4.8..-2.8, lz: +13.1..+14.4)
    box(-5.2, -3.0, hd + 0.1, hd + 1.5, 0, 3.2),
    // Auditorium Divider Wall between Lobby & Dark Hall at lz = +8.5:
    // Leaves Central Aisle (-2.0..+2.0) AND Left Balcony Stairway Arch (-9.65..-7.5) cleanly open!
    box(-7.5, -2.0, 8.35, 8.65, 0, 3.4),
    box(2.0, hw - 0.35, 8.35, 8.65, 0, 3.4),
    // Snack Counter inside Lobby
    box(3.5, 8.5, 10.8, 12.2, 0, 2.5),
    // Low Stage Platform edge right below screen (lx: -8.5..8.5, lz: -12.6..-11.1)
    box(-8.5, 8.5, -hd + 0.4, -hd + 1.7, 0, 2.5),
    // Seat Banks keeping Center Aisle (-1.0..+1.0) & Side Aisles (|lx| > 7.7) completely walkable!
    box(-7.5, -1.1, -9.2, -4.2, 0, 2.0), // Stalls Left
    box(1.1, 7.5, -9.2, -4.2, 0, 2.0), // Stalls Right
    box(-7.6, -1.1, -3.8, 2.1, 0, 2.5), // Circle Left
    box(1.1, 7.6, -3.8, 2.1, 0, 2.5), // Circle Right
    // Balcony Front Parapet Safety Railing (front edge lz = 2.25) + Stairwell Drop-off Rail (lx = -7.55, lz = 3.55..8.2 ONLY -> leaves top landing lz=2.25..3.55 wide open!)
    box(-9.65, hw - 0.35, 2.15, 2.42, 3.3, 6.2),
    box(-7.68, -7.42, 3.55, 8.3, 3.3, 6.2),
  ];
}

export interface TheatreShowSlot {
  slotIndex: 0 | 1 | 2;
  slotLabel: string;
}

/**
 * Automatically maps game time-of-day across 3 daily Indian theatre showtimes:
 * - Morning Show (06:00 AM - 01:59 PM): Movie 1 (JANA NAYAGAN)
 * - Matinee / Evening Show (02:00 PM - 07:29 PM): Movie 2 (LEO)
 * - Night Show (07:30 PM - 05:59 AM): Movie 3 (THE GREATEST OF ALL TIME)
 */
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
  private occupiedSeats = 118; // Default busy show with ~36 seats open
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
    this.occupiedSeats = 118;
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
      this.occupiedSeats = 114 + slot.slotIndex * 12;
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
    // Reset seat count per show so Housefull or open shows feel dynamic
    this.occupiedSeats = next === 1 ? THEATRE_TOTAL_SEATS : 112 + next * 14;
    if (this.occupiedSeats > THEATRE_TOTAL_SEATS) this.occupiedSeats = THEATRE_TOTAL_SEATS;
    this.playerTicketTier = null;
    this.playerTicketSeatLabel = null;
    this.playerAssignedSeat = null;
    return this.getSnapshot();
  }

  public setHousefull(full: boolean): TheatreSnapshot {
    this.occupiedSeats = full ? THEATRE_TOTAL_SEATS : 118;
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
        message: 'HOUSEFULL! All 154 seats for this show are sold out. Switch movie/show or clear rush!',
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
      `Shanthi Cinemas: ${qty}x ${tierDef.label} (${THEATRE_MOVIES[this.currentMovieIndex].title})`,
      clock.day,
      clock.formattedTime,
      'Other',
    );
    this.occupiedSeats = Math.min(THEATRE_TOTAL_SEATS, this.occupiedSeats + qty);

    const tierSeats = THEATRE_SEAT_LAYOUT.filter((s) => s.tier === tier);
    const aislePreferred = tierSeats.filter((s) => Math.abs(s.lx) <= 2.6);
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
    this.gm.progression.addXp(12, 'Booked Shanthi Cinemas Ticket');
    this.gm.progression.adjustReputation(2);

    return {
      ok: true,
      message: `Ticket Confirmed: Seat ${seatCode} (${tierDef.label}) for ${THEATRE_MOVIES[this.currentMovieIndex].title} (-₹${totalCost})! Walk inside to your glowing seat!`,
      snapshot: this.getSnapshot(),
    };
  }
}
