import React from 'react';
import { type CustomerOrderTicket, type VesselCookingSnapshot } from '../core/cooking';
import type { CustomerOrderState } from '../core/customers';
import type {
  HoldableItemState,
  InteractionActionType,
  InteractionPromptView,
} from '../core/interaction';
import type { PlayerNeedsSnapshot, ProgressionSnapshot, TimeSnapshot } from '../core/types';
import type { DistrictId } from '../core/cityWorld';
import type { BuildPreviewHudState, DrivingHudState } from '../engine/ChaiShopEngine';
import type { EmergencyMissionHudState } from '../core/emergencyMissions';
import type { JailStatusSnapshot, RadarBlipSnapshot } from '../core/policeAndMedical';
import type { RtoSnapshot } from '../core/rtoLicensing';
import type { TheatreSnapshot } from '../core/theatreSystem';
import { Minimap, type MinimapWaypoint } from './Minimap';
import { MobileTouchControls } from './MobileTouchControls';

interface GameHudProps {
  time: TimeSnapshot;
  cash: number;
  progression: ProgressionSnapshot;
  muted: boolean;
  prompt: InteractionPromptView | null;
  heldItem: HoldableItemState | null;
  vessel: VesselCookingSnapshot | null;
  currentOrder: CustomerOrderTicket | null;
  activeOrders: CustomerOrderState[];
  servedToday: number;
  supplyAlertCount: number;
  activeDeliveriesCount: number;
  activeStaffCount: number;
  onlineOrdersCount: number;
  activeDistrictName: string;
  weatherLabel: string;
  buildPreview: BuildPreviewHudState | null;
  drivingState?: DrivingHudState | null;
  onToggleDrivingCamera?: () => void;
  onToggleVehicleDoors?: () => void;
  onTriggerHorn?: () => void;
  onExitVehicle?: () => void;
  forceTouchControls: boolean;
  shopShutterOpen: boolean;
  shopNightStatus?: { closedForNight: boolean; homeDistanceM: number } | null;
  pointerLocked: boolean;
  isCssRotatedLandscape: boolean;
  isTouchControlsActive: boolean;
  notification: { message: string; tone: 'info' | 'success' | 'warning' } | null;
  onCycleTimeScale: () => void;
  onToggleMute: () => void;
  onOpenFinance: () => void;
  onOpenStaff: () => void;
  onOpenSupplyStore: () => void;
  onOpenRecipeBook: () => void;
  onOpenBuild: () => void;
  onOpenReviews: () => void;
  onOpenDelivery: () => void;
  onOpenCity: () => void;
  onRotateBuildPreview: () => void;
  onCancelBuildMode: () => void;
  onConfirmBuildMode: () => void;
  onOpenTutorial: () => void;
  onPause: () => void;
  onTriggerAction: (action: InteractionActionType) => void;
  onVirtualMove: (x: number, y: number) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
  playerNav?: { x: number; z: number; yaw: number };
  unlockedDistrictIds?: readonly DistrictId[];
  waypoint?: MinimapWaypoint | null;
  onSetWaypoint?: (wp: MinimapWaypoint) => void;
  onClearWaypoint?: () => void;
  playerNeeds?: PlayerNeedsSnapshot;
  playerHp?: number;
  playerDamageFlash?: boolean;
  jailStatus?: JailStatusSnapshot | null;
  onServeJailSentence?: () => void;
  onJump?: () => void;
  onPunch?: () => void;
  radarBlips?: readonly RadarBlipSnapshot[];
  emergencyDuty?: EmergencyMissionHudState | null;
  festivalBanner?: { isFestival: boolean; name: string } | null;
  rtoSnapshot?: RtoSnapshot | null;
  theatreSnapshot?: TheatreSnapshot | null;
  seatedInTheatreTier?: string | null;
  onStandUpFromTheatre?: () => void;
  onOpenTheatreControls?: () => void;
  onToggleEmergencyDuty?: () => void;
  onDial100?: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  time,
  cash,
  progression,
  muted,
  prompt,
  heldItem,
  vessel,
  currentOrder,
  activeOrders,
  servedToday,
  supplyAlertCount,
  activeDeliveriesCount,
  activeStaffCount,
  onlineOrdersCount,
  activeDistrictName,
  weatherLabel,
  buildPreview,
  drivingState,
  onToggleDrivingCamera,
  onToggleVehicleDoors,
  onTriggerHorn,
  onExitVehicle,
  forceTouchControls,
  shopShutterOpen,
  shopNightStatus,
  pointerLocked,
  isCssRotatedLandscape,
  isTouchControlsActive,
  notification,
  onCycleTimeScale,
  onToggleMute,
  onOpenFinance,
  onOpenStaff,
  onOpenSupplyStore,
  onOpenRecipeBook,
  onOpenBuild,
  onOpenReviews,
  onOpenDelivery,
  onOpenCity,
  onRotateBuildPreview,
  onCancelBuildMode,
  onConfirmBuildMode,
  onOpenTutorial,
  onPause,
  onTriggerAction,
  onVirtualMove,
  onTouchLookDelta,
  playerNav,
  unlockedDistrictIds,
  waypoint = null,
  onSetWaypoint,
  onClearWaypoint,
  playerNeeds,
  playerHp = 100,
  playerDamageFlash = false,
  jailStatus = null,
  onServeJailSentence,
  onJump,
  onPunch,
  radarBlips = [],
  emergencyDuty = null,
  festivalBanner = null,
  rtoSnapshot = null,
  theatreSnapshot = null,
  seatedInTheatreTier = null,
  onStandUpFromTheatre,
  onOpenTheatreControls,
  onToggleEmergencyDuty,
  onDial100,
}) => {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle Hit Damage Red Screen Edge Vignette */}
      {playerDamageFlash && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: 'inset 0 0 90px 28px rgba(210, 32, 32, 0.55)',
          }}
        />
      )}
      {/* Top Perimeter Row: Compact Left Cluster + Compact Right Icon Utilities */}
      <div className="flex items-start justify-between p-2.5 sm:p-5 gap-2 sm:gap-3">
        <div className="flex flex-col items-start gap-1.5">
        {/* Top-Left World-Matched Brass & Teak Readout Strip */}
        <div
          className="flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-1 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-lg border border-[#d4963a]/40 shadow-lg shadow-black/50"
          style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
        >
          {/* Clock & Day */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="#2a1d14" stroke="#e0a448" strokeWidth="1.8" />
              <path
                d="M12 6.8 V12 L15.5 14"
                fill="none"
                stroke="#f8e3be"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="leading-tight">
              <div
                className="text-xs sm:text-lg font-semibold text-[#f8ecd9] font-mono-num whitespace-nowrap"
                data-testid="hud-clock"
              >
                {time.formattedTime}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#cbb394] whitespace-nowrap">
                Day {time.day} ·{' '}
                {shopNightStatus?.closedForNight
                  ? 'Go Home & Sleep'
                  : shopShutterOpen
                    ? time.dayPhase
                    : 'Closed'}
              </div>
            </div>
          </div>

          <div className="hidden sm:block h-7 w-px bg-[#d4963a]/25" aria-hidden="true" />

          {/* Cash Balance */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="#7a4c16" stroke="#f2c46c" strokeWidth="1.6" />
              <text
                x="12"
                y="16.2"
                textAnchor="middle"
                fill="#fff1cf"
                fontSize="12"
                fontWeight="700"
                fontFamily="sans-serif"
              >
                ₹
              </text>
            </svg>
            <div className="leading-tight">
              <div
                className="text-sm sm:text-lg font-semibold text-[#f5cb78] font-mono-num"
                data-testid="hud-cash"
              >
                ₹{Math.round(cash).toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#cbb394] whitespace-nowrap">Cash Box</div>
            </div>
          </div>

          <div className="hidden md:block h-7 w-px bg-[#d4963a]/25" aria-hidden="true" />

          {/* Shop Rank & XP */}
          <div className="hidden md:flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
              <path
                d="M12 2.5 L14.9 8.4 L21.4 9.3 L16.7 13.9 L17.8 20.4 L12 17.3 L6.2 20.4 L7.3 13.9 L2.6 9.3 L9.1 8.4 Z"
                fill="#224b43"
                stroke="#7ecbb9"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-[#e6f3ef] whitespace-nowrap">
                Rank {progression.rank} · <span className="font-mono-num">{progression.xp} XP</span>
              </div>
              <div className="text-[11px] text-[#9ec4ba] whitespace-nowrap">
                {progression.rankTitle}
              </div>
            </div>
          </div>
        </div>

        {/* Player Hunger & Drinking Water Vitals Bar */}
        {playerNeeds && (
          <div
            data-testid="hud-player-needs"
            title="Visit Coimbatore Tiffin & Snacks (opposite shop) to eat hot idli/dosa & drink Siruvani water"
            className="flex items-center gap-3 px-2.5 sm:px-3.5 py-1.5 rounded-lg border border-[#d4963a]/35 shadow-md shadow-black/45"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.86)' }}
          >
            {/* Hunger */}
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#f3b64f] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 13a8 8 0 0 0 16 0H4z" strokeLinejoin="round" />
                <path d="M12 5v2M8.5 6.5l1 1.5M15.5 6.5l-1 1.5" strokeLinecap="round" />
              </svg>
              <span className="text-[10px] font-semibold text-[#f3d8ad] hidden sm:inline">Food</span>
              <div className="w-14 sm:w-16 h-2 rounded-full bg-black/55 border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${playerNeeds.hunger}%`,
                    backgroundColor: playerNeeds.hunger < 25 ? '#e05a3a' : '#e6a038',
                  }}
                />
              </div>
              <span
                className={`text-[10px] font-mono-num font-semibold ${
                  playerNeeds.hunger < 25 ? 'text-[#ff9c85]' : 'text-[#f8ecd9]'
                }`}
              >
                {playerNeeds.hunger}%
              </span>
            </div>

            <div className="h-3.5 w-px bg-[#d4963a]/25" aria-hidden="true" />

            {/* Drinking Water / Hydration */}
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#5cc5e6] shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3.2C9 7.8 6 11.4 6 15a6 6 0 0 0 12 0c0-3.6-3-7.2-6-11.8z" strokeLinejoin="round" />
              </svg>
              <span className="text-[10px] font-semibold text-[#bfe9f7] hidden sm:inline">Water</span>
              <div className="w-14 sm:w-16 h-2 rounded-full bg-black/55 border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${playerNeeds.hydration}%`,
                    backgroundColor: playerNeeds.hydration < 25 ? '#e05a3a' : '#40b8d8',
                  }}
                />
              </div>
              <span
                className={`text-[10px] font-mono-num font-semibold ${
                  playerNeeds.hydration < 25 ? 'text-[#ff9c85]' : 'text-[#f8ecd9]'
                }`}
              >
                {playerNeeds.hydration}%
              </span>
            </div>

            <div className="h-3.5 w-px bg-[#d4963a]/25" aria-hidden="true" />

            {/* Player Health (HP) */}
            <div className="flex items-center gap-1.5" data-testid="hud-player-hp">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#f25c54] shrink-0" fill="currentColor">
                <path d="M12 21s-7.5-4.7-9.6-9.2C.7 8.1 2.9 4.5 6.6 4.5c2 0 3.7 1.1 5.4 3 1.7-1.9 3.4-3 5.4-3 3.7 0 5.9 3.6 4.2 7.3C19.5 16.3 12 21 12 21z" />
              </svg>
              <span className="text-[10px] font-semibold text-[#ffc2be] hidden sm:inline">HP</span>
              <div className="w-12 sm:w-14 h-2 rounded-full bg-black/55 border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${playerHp}%`,
                    backgroundColor: playerHp < 30 ? '#ef4444' : '#e05a5a',
                  }}
                />
              </div>
              <span className="text-[10px] font-mono-num font-semibold text-[#f8ecd9]">
                {playerHp}%
              </span>
            </div>

            {(playerNeeds.hunger < 30 || playerNeeds.hydration < 30) && (
              <span className="hidden md:inline text-[10px] font-semibold text-[#ffbf7f] animate-pulse">
                Tiffin Shop!
              </span>
            )}

            {festivalBanner?.isFestival && (
              <span className="hidden lg:inline px-2 py-0.5 rounded bg-[#f59e0b]/25 border border-[#fbbf24]/50 text-[10px] font-bold text-[#fde68a]">
                {festivalBanner.name} (1.35x Crowd +₹5 Tip)
              </span>
            )}
          </div>
        )}
        </div>

        {/* Top-Right Compact Utility Icon Stack (2 neat rows so 390px mobile never overflows) */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTimeScale();
            }}
            aria-label={`Change time speed (currently ${time.timeScale}x)`}
            title="Cycle Game Time Speed (1x / 5x / 15x)"
            className="h-7 sm:h-10 px-1.5 sm:px-2.5 rounded-lg border border-[#d4963a]/40 text-[#f5d28c] hover:bg-[#2b1e15] font-mono-num text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            {time.timeScale}x
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="hidden md:flex w-10 h-10 rounded-lg border border-[#d4963a]/40 text-[#f0dec4] hover:bg-[#2b1e15] items-center justify-center transition-colors cursor-pointer shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" strokeLinejoin="round" />
                <path d="M22 9l-6 6M16 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" strokeLinejoin="round" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" strokeLinecap="round" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-finance-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenFinance();
            }}
            aria-label="Open Business Financial Dashboard"
            title="Business Economy, Bank, Loans & Pricing (B)"
            className="w-7 h-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg border border-[#d4963a]/50 text-[#f5cb78] hover:bg-[#2b1e15] text-xs font-semibold flex items-center justify-center sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 19h16M6 16V9m4 7V5m4 11v-6m4 6V8" strokeLinecap="round" />
            </svg>
            <span className="hidden lg:inline">Finance</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-staff-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenStaff();
            }}
            aria-label="Open Employee Hiring and Staff Management"
            title="Hire & Manage 3D Staff (T)"
            className="relative w-7 h-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg border border-[#5ba395]/50 text-[#cdeee6] hover:bg-[#24403a] text-xs font-semibold flex items-center justify-center sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="9" cy="8" r="3" />
              <path d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5" strokeLinecap="round" />
              <circle cx="16.5" cy="9.5" r="2.2" />
              <path d="M15.5 14.5c2 0.4 3.5 2 3.5 4.5" strokeLinecap="round" />
            </svg>
            <span className="hidden lg:inline">Staff</span>
            {activeStaffCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 sm:static px-1 sm:px-1.5 rounded text-[9px] sm:text-[10px] font-mono-num font-bold leading-tight bg-[#225248] text-[#b4f0e1]">
                {activeStaffCount}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-store-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSupplyStore();
            }}
            aria-label="Open Grocery and Wholesale Suppliers"
            title="Grocery Store, Suppliers & Inventory Report (G)"
            className="relative w-7 h-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg border border-[#d4963a]/45 text-[#f5d28c] hover:bg-[#2b1e15] text-xs font-semibold flex items-center justify-center sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 9h16l-1.2 10H5.2L4 9z" strokeLinejoin="round" />
              <path d="M8 9V6.5a4 4 0 0 1 8 0V9" strokeLinecap="round" />
            </svg>
            <span className="hidden lg:inline">Store</span>
            {(activeDeliveriesCount > 0 || supplyAlertCount > 0) && (
              <span
                className={`absolute -top-1.5 -right-1.5 sm:static px-1 sm:px-1.5 rounded text-[9px] sm:text-[10px] font-mono-num font-bold leading-tight ${
                  activeDeliveriesCount > 0
                    ? 'bg-[#225248] text-[#b4f0e1]'
                    : 'bg-[#7d2e1e] text-[#ffe5dc]'
                }`}
              >
                {activeDeliveriesCount > 0 ? `${activeDeliveriesCount}` : supplyAlertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRecipeBook();
            }}
            aria-label="Open 13 Chai Recipes"
            title="Recipe Book & Unlocks (R)"
            className="w-7 h-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg border border-[#d4963a]/45 text-[#f5d28c] hover:bg-[#2b1e15] text-xs font-semibold flex items-center justify-center sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5z" strokeLinejoin="round" />
              <path d="M8 8h8M8 12h6" strokeLinecap="round" />
            </svg>
            <span className="hidden lg:inline">Recipes</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause (Esc / P)"
            className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg border border-[#d4963a]/40 text-[#f0dec4] hover:bg-[#2b1e15] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-5 sm:h-5" fill="currentColor">
              <rect x="6.5" y="5" width="3.8" height="14" rx="1" />
              <rect x="13.7" y="5" width="3.8" height="14" rx="1" />
            </svg>
          </button>
          </div>

          {/* Row 2: Build, Reviews, KovaiBite Online Delivery & Kovai Nagar City */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-build-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenBuild();
              }}
              aria-label="Open Equipment Construction and Customization"
              title="Equipment Store, 3D Placement & Branding (C)"
              className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg border border-[#d4963a]/45 text-[#f5d28c] hover:bg-[#2b1e15] text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
            >
              Build
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-reviews-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenReviews();
              }}
              aria-label="Open Customer Reviews and Reputation"
              title="Customer Reviews, Loyalty & Reputation (V)"
              className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg border border-[#d4963a]/45 text-[#f5cb78] hover:bg-[#2b1e15] text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
            >
              Reviews
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-delivery-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDelivery();
              }}
              aria-label="Open KovaiBite Online Orders and Delivery"
              title="KovaiBite Express Online Orders (O)"
              className="relative h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg border border-[#5ba395]/50 text-[#cdeee6] hover:bg-[#24403a] text-[10px] sm:text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
            >
              <span>Delivery</span>
              {onlineOrdersCount > 0 && (
                <span className="px-1 rounded text-[9px] font-mono-num font-bold bg-[#d49235] text-[#170f09]">
                  {onlineOrdersCount}
                </span>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-city-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCity();
              }}
              aria-label="Open Kovai Nagar City Map and Weather"
              title={`${activeDistrictName} · ${weatherLabel} (N)`}
              className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg border border-[#5ba395]/50 text-[#b4f0e1] hover:bg-[#24403a] text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
            >
              <span className="sm:hidden">City</span>
              <span className="hidden sm:inline">{activeDistrictName}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-tutorial-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenTutorial();
              }}
              aria-label="Open Full Tutorial and Game Guide"
              title="Full Tutorial & Controls Guide (H)"
              className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg border border-[#d4963a]/55 text-[#f5cb78] hover:bg-[#2b1e15] text-[10px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.88)' }}
            >
              ? Guide
            </button>
          </div>
        </div>
      </div>

      {/* Live Customer AI Order Queue Strip (or Morning Shutter Prompt before opening) */}
      <div className="px-3.5 sm:px-5 -mt-1.5 flex flex-col items-start gap-1.5" data-testid="customer-order-queue">
        {!shopShutterOpen ? (
          <div
            data-testid="shop-closed-banner"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#e3a84a]/65 text-xs shadow-md shadow-black/50"
            style={{ backgroundColor: 'rgba(24, 16, 10, 0.92)' }}
          >
            <span className="w-2 h-2 rounded-full bg-[#e3a84a] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[#f8ecd9] whitespace-nowrap">
              Shop Shutter Closed · Press Shutter [E] or Click to Open Shop
            </span>
          </div>
        ) : activeOrders.length > 0 ? (
          activeOrders.slice(0, 4).map((ord, idx) => (
            <div
              key={ord.orderId}
              data-testid={idx === 0 ? 'customer-order-ticket' : `customer-order-ticket-${idx}`}
              className={`${idx > 0 ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-2.5 px-3 py-1.5 rounded-lg border text-xs shadow-md shadow-black/45 ${
                idx === 0 ? 'border-[#d4963a]/45' : 'border-white/10 opacity-90'
              }`}
              style={{ backgroundColor: 'rgba(20, 14, 10, 0.87)' }}
            >
              <span className="font-mono-num text-[10px] font-semibold text-[#d4963a] shrink-0">
                #{idx + 1}
              </span>
              <span className="font-semibold text-[#f8ecd9] whitespace-nowrap">{ord.recipeName}</span>
              <span className="hidden sm:inline text-[#bda689] whitespace-nowrap">
                · {ord.customerName}
              </span>
              {ord.seatLabel && (
                <span className="hidden md:inline text-[11px] text-[#9ec4ba] whitespace-nowrap">
                  · {ord.seatLabel}
                </span>
              )}
              <span className="font-mono-num text-[#f5cb78] whitespace-nowrap">₹{ord.basePrice}</span>
              {idx === 0 && activeOrders.length > 1 && (
                <span className="sm:hidden text-[10px] font-mono-num text-[#9ec4ba] whitespace-nowrap">
                  +{activeOrders.length - 1}
                </span>
              )}
            </div>
          ))
        ) : currentOrder ? (
          <div
            data-testid="customer-order-ticket"
            className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs shadow-md shadow-black/45"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.84)' }}
          >
            <span className="text-[#cbb394] whitespace-nowrap">
              {servedToday > 0
                ? `${servedToday} served · Next guest approaching...`
                : 'Shop Open · Customers arriving on Coimbatore Rd...'}
            </span>
          </div>
        ) : null}

        {radarBlips.some((b) => b.kind === 'rowdy') && onDial100 && (
          <div
            className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-lg border border-[#f97316]/70 text-xs shadow-lg shadow-black/60 pointer-events-auto"
            style={{ backgroundColor: 'rgba(42, 20, 8, 0.94)' }}
          >
            <span className="h-2 w-2 rounded-full bg-[#f97316] animate-pulse shrink-0" />
            <span className="font-semibold text-[#ffedd5]">
              Rowdy Troublemaker outside Chai Adda! Fight [Click/F, Right-Click Block] or Dial 100
            </span>
            <button
              type="button"
              onClick={onDial100}
              className="px-2.5 py-1 rounded bg-[#2563eb] hover:bg-[#3b82f6] text-white font-bold text-[11px] cursor-pointer"
            >
              Dial 100 [K]
            </button>
          </div>
        )}

        {emergencyDuty?.dutyActive && (
          <div
            className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-lg border text-xs shadow-lg shadow-black/60 pointer-events-auto"
            style={{
              backgroundColor:
                emergencyDuty.dutyKind === 'ambulance' ? 'rgba(45, 14, 16, 0.94)' : 'rgba(14, 24, 48, 0.94)',
              borderColor:
                emergencyDuty.dutyKind === 'ambulance' ? 'rgba(248, 113, 113, 0.7)' : 'rgba(96, 165, 250, 0.7)',
            }}
          >
            <span
              className="h-2 w-2 rounded-full animate-pulse shrink-0"
              style={{ backgroundColor: emergencyDuty.dutyKind === 'ambulance' ? '#f87171' : '#60a5fa' }}
            />
            <span className="font-bold text-white">{emergencyDuty.title}</span>
            <span className="text-[#e2e8f0]">{emergencyDuty.subtitle}</span>
            {emergencyDuty.rewardRs > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-600/35 text-emerald-200 font-semibold">
                +₹{emergencyDuty.rewardRs}
              </span>
            )}
          </div>
        )}

        {rtoSnapshot?.activeTrackTest?.active && (
          <div
            className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-lg border border-[#22c55e]/70 text-xs shadow-lg shadow-black/60 pointer-events-auto"
            style={{ backgroundColor: 'rgba(10, 32, 22, 0.94)' }}
          >
            <span className="h-2 w-2 rounded-full bg-[#4ade80] animate-pulse shrink-0" />
            <span className="font-bold text-[#dcfce7]">
              TN-38 RTO Test ({rtoSnapshot.activeTrackTest.category}) · Checkpoint{' '}
              {rtoSnapshot.activeTrackTest.checkpointIdx + 1}/{rtoSnapshot.activeTrackTest.totalCheckpoints}
            </span>
            <span className="text-[#86efac]">
              Next: {rtoSnapshot.activeTrackTest.checkpointLabel} · Cones Hit: {rtoSnapshot.activeTrackTest.coneHits}/3
            </span>
          </div>
        )}

        {theatreSnapshot?.playerAssignedSeat && !seatedInTheatreTier && !drivingState?.active && (
          <div
            data-testid="theatre-ticket-indicator"
            className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-lg border border-[#4ade80]/70 text-xs shadow-lg shadow-black/60"
            style={{ backgroundColor: 'rgba(14, 34, 24, 0.94)' }}
          >
            <span className="h-2 w-2 rounded-full bg-[#4ade80] animate-pulse shrink-0" />
            <span className="font-semibold text-[#e2fce9]">
              🎟 Ticket: <span className="text-[#fde047] font-bold">Seat {theatreSnapshot.playerAssignedSeat.code}</span> ·{' '}
              {theatreSnapshot.playerTicketSeatLabel} ({theatreSnapshot.movie.title})
              {playerNav && (
                <span className="font-mono-num text-[#86efac]">
                  {' '}
                  · {Math.round(Math.hypot(theatreSnapshot.playerAssignedSeat.worldX - playerNav.x, theatreSnapshot.playerAssignedSeat.worldZ - playerNav.z))}m away
                </span>
              )}
            </span>
          </div>
        )}

        {jailStatus?.isJailed && (
          <div
            data-testid="jail-status-banner"
            className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-lg border border-[#ff6b6b]/70 text-xs shadow-lg shadow-black/60 pointer-events-auto"
            style={{ backgroundColor: 'rgba(34, 14, 18, 0.94)' }}
          >
            <span className="h-2 w-2 rounded-full bg-[#ff5555] animate-pulse shrink-0" />
            <span className="font-semibold text-[#ffe3e3]">
              {jailStatus.phase === 'arrest_pickup' ? (
                <>
                  Arrested · <span className="text-[#ffd166]">TN-38 Police Patrol Jeep arriving</span> ({jailStatus.reason})
                </>
              ) : jailStatus.phase === 'jeep_transit' ? (
                <>
                  Inside TN-38 Police Jeep · <span className="text-[#ffd166]">Escorting to B-2 Jail Lock-Up</span> ({jailStatus.reason})
                </>
              ) : (
                <>
                  Jailed in B-2 Police Lockup ·{' '}
                  <span className="font-mono-num text-[#ffd166]">
                    {Math.ceil(jailStatus.remainingSeconds)}s
                  </span>{' '}
                  remaining ({jailStatus.reason})
                </>
              )}
            </span>
            {onServeJailSentence && (
              <button
                type="button"
                data-testid="serve-jail-fast-btn"
                onClick={onServeJailSentence}
                className="px-2.5 py-1 rounded bg-[#e3b145] hover:bg-[#f0c25c] text-[#170f09] font-bold text-[11px] cursor-pointer"
              >
                Serve Sentence (+2h)
              </button>
            )}
          </div>
        )}

        {shopNightStatus?.closedForNight && (
          <div
            data-testid="go-home-sleep-banner"
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-[#f2c46c]/70 text-xs shadow-lg shadow-black/55"
            style={{ backgroundColor: 'rgba(28, 19, 12, 0.94)' }}
          >
            <span className="h-2 w-2 rounded-full bg-[#f2c46c] animate-pulse shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[#f8ecd9]">
              Shop Closed for Night · Walk to{' '}
              <span className="text-[#f5cb78]">#10 Kovai Chai House</span> ({shopNightStatus.homeDistanceM}m
              behind shop), go upstairs &amp; sleep in bed <span className="text-[#8cd4c1]">[E]</span> to
              complete Day {time.day}
            </span>
          </div>
        )}
      </div>

      {/* Exact Viewport Center Brass Reticle (reflects available vs unavailable state) */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
        aria-hidden="true"
      >
        <div
          className={`rounded-full transition-transform duration-150 ${
            prompt
              ? prompt.available
                ? 'w-3.5 h-3.5 border-2 border-[#f4c062] scale-110'
                : 'w-3.5 h-3.5 border-2 border-[#e05a3a] scale-110'
              : 'w-2 h-2 border border-[#f8ecd9] scale-100'
          }`}
          style={{
            backgroundColor: prompt
              ? prompt.available
                ? 'rgba(244, 192, 98, 0.34)'
                : 'rgba(224, 90, 58, 0.34)'
              : 'rgba(248, 236, 217, 0.72)',
            boxShadow: '0 0 0 1.5px rgba(18, 12, 8, 0.72)',
          }}
        />
      </div>

      {/* Contextual Camera-Centered Interaction Prompt */}
      {prompt && (
        <div
          className="fixed left-1/2 top-[56%] -translate-x-1/2 pointer-events-auto max-w-[90vw]"
          data-testid="interaction-prompt"
        >
          <div
            className={`flex flex-col gap-1.5 px-4 py-2.5 rounded-lg border shadow-xl shadow-black/65 ${
              prompt.available ? 'border-[#e3a84a]/75' : 'border-[#e05a3a]/75'
            }`}
            style={{ backgroundColor: 'rgba(22, 15, 10, 0.93)' }}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerAction('primary');
                }}
                className={`h-7 min-w-7 px-2 rounded font-mono-num font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer ${
                  prompt.available
                    ? 'bg-[#d49235] text-[#170f09]'
                    : 'bg-[#7d2e1e] text-[#ffe5dc]'
                }`}
              >
                E
              </button>
              <div className="text-left leading-tight min-w-0">
                <div className="text-sm font-semibold text-[#f8ecd9] truncate">
                  {prompt.title}
                </div>
                <div className="text-[11px] text-[#d6bc98] truncate">
                  {prompt.available
                    ? `${prompt.primaryLabel} · ${prompt.subtitle}`
                    : prompt.unavailableReason ?? prompt.subtitle}
                </div>
              </div>
            </div>

            {prompt.secondaryLabel && (
              <div className="flex items-center gap-2.5 pt-1 border-t border-white/10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerAction('secondary');
                  }}
                  className="h-6 px-2 rounded bg-[#21453e] text-[#d8f4ed] font-mono-num font-semibold text-[11px] cursor-pointer shrink-0"
                >
                  LMB
                </button>
                <span className="text-[11px] text-[#a7d7cb] truncate">
                  {prompt.secondaryLabel}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live 4-Step Chai Process & Held Item Stack (Bottom-Left on Desktop, Clear of Bottom-Right Minimap) */}
      <div className="fixed bottom-12 left-5 hidden md:flex flex-col gap-2 items-start">
        {vessel &&
          (vessel.ingredientCount > 0 ||
            vessel.flameLevel > 0 ||
            vessel.mortarCount > 0 ||
            activeOrders.length > 0 ||
            heldItem !== null) && (
          <div
            data-testid="vessel-cooking-gauge"
            className="flex flex-col gap-1.5 w-72 px-3.5 py-2.5 rounded-lg border border-[#d4963a]/50 shadow-lg shadow-black/55"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.92)' }}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#f8ecd9] truncate">
                {vessel.matchedRecipeName ??
                  (activeOrders[0]?.recipeName ? `Order: ${activeOrders[0].recipeName}` : 'Copper Patila')}
              </span>
              <span
                className={`font-mono-num font-semibold shrink-0 ${
                  vessel.stage === 'Burnt' || vessel.stage === 'Overflowing'
                    ? 'text-[#f2785c]'
                    : vessel.stage === 'Ready'
                      ? 'text-[#7fd4bc]'
                      : 'text-[#f5cb78]'
                }`}
              >
                {vessel.stage}
              </span>
            </div>

            {/* 4-Step Tea Brewing Sequence */}
            <div className="flex flex-col gap-1 pt-0.5">
              {vessel.brewSteps.map((step) => (
                <div
                  key={step.step}
                  className={`px-2 py-1 rounded border text-[11px] leading-tight transition-colors ${
                    step.status === 'done'
                      ? 'border-[#5ba395]/30 bg-[#152420]/70 text-[#86d4c0]'
                      : step.status === 'active'
                        ? 'border-[#d4963a]/60 bg-[#2a1d13] text-[#f8ecd9]'
                        : 'border-white/5 bg-[#160f0b]/60 text-[#8e7a62]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 font-semibold">
                    <span className="truncate">
                      Step {step.step}: {step.label}
                    </span>
                    <span className="shrink-0 font-mono-num text-[10px]">
                      {step.status === 'done' ? '✓' : step.status === 'active' ? '●' : ''}
                    </span>
                  </div>
                  {step.status === 'active' && (
                    <div className="text-[10px] text-[#f0ca86] mt-0.5">{step.detail}</div>
                  )}
                </div>
              ))}
            </div>

            {(vessel.ingredientCount > 0 || vessel.flameLevel > 0) && (
              <>
                <div className="flex items-center justify-between text-[11px] text-[#cbb394] font-mono-num pt-0.5">
                  <span>Burner: {vessel.stoveLit ? 'Lit' : 'Off'}</span>
                  <span>{vessel.temperatureC}°C</span>
                  <span>
                    {vessel.cookElapsedSeconds.toFixed(1)}s / {vessel.idealBoilSeconds}s
                  </span>
                </div>

                {/* Boiling Progress Bar */}
                <div className="w-full h-1.5 rounded bg-[#110c09] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${Math.round(vessel.boilProgress * 100)}%`,
                      backgroundColor:
                        vessel.stage === 'Burnt'
                          ? '#c84b31'
                          : vessel.stage === 'Ready'
                            ? '#59b89c'
                            : '#e3a84a',
                    }}
                  />
                </div>

                {vessel.overflowMeter > 15 && (
                  <div className="flex items-center justify-between text-[10px] text-[#ffb085]">
                    <span>Milk Overflow Risk (Stir w/ Ladle)</span>
                    <span className="font-mono-num">{vessel.overflowMeter}%</span>
                  </div>
                )}
                {vessel.burnMeter > 10 && (
                  <div className="flex items-center justify-between text-[10px] text-[#f2785c]">
                    <span>Burn Warning</span>
                    <span className="font-mono-num">{vessel.burnMeter}%</span>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#a79075] pt-0.5 border-t border-white/10">
              <span>Direct Pour (No Filter)</span>
              <span>{vessel.ingredientCount} items · {vessel.servingsRemaining} cup{vessel.servingsRemaining === 1 ? '' : 's'}</span>
              {vessel.ladleStirCount > 0 && (
                <span className="text-[#86d4c0]">Ladle ×{vessel.ladleStirCount}</span>
              )}
            </div>
          </div>
        )}

        {/* Compact Held Item Status Readout */}
        {heldItem && (
          <div
            data-testid="held-item-indicator"
            className="flex items-center gap-3 px-3.5 py-2 rounded-lg border border-[#d4963a]/50 shadow-lg shadow-black/55"
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.9)' }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#f4c062] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 8h10v7a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V8z" />
              <path d="M16 10h2a2 2 0 0 1 0 4h-2" />
            </svg>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-[#f8ecd9] whitespace-nowrap">
                Holding: {heldItem.displayName}
              </div>
              <div className="text-[11px] text-[#cbb394] whitespace-nowrap">
                {heldItem.preparedDrink
                  ? `${heldItem.preparedDrink.displayName} · Grade ${heldItem.preparedDrink.grade} (${heldItem.preparedDrink.qualityScore}%)`
                  : heldItem.fillState === 'ready_chai'
                    ? 'Filled · Hot Chai Ready'
                    : heldItem.category === 'ladle'
                      ? 'Aim at Copper Patila + E / LMB to stir rolling boil'
                      : heldItem.category === 'ingredient_container'
                        ? 'Aim at Copper Patila + E / Click to add (auto-returns!)'
                        : 'Aim at Patila to pour or counter to place'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Transient EventBus Notification Banner */}
      {notification && (
        <div
          data-testid="hud-notification"
          className="fixed bottom-24 md:bottom-14 left-1/2 -translate-x-1/2 pointer-events-none max-w-[92vw]"
        >
          <div
            className={`px-4 py-2 rounded-lg border text-xs sm:text-sm font-medium shadow-lg shadow-black/50 text-center ${
              notification.tone === 'success'
                ? 'border-[#5ba395]/65 text-[#d9f5ee]'
                : notification.tone === 'warning'
                  ? 'border-[#e05a3a]/75 text-[#ffe1d6]'
                  : 'border-[#d4963a]/50 text-[#f5e6cf]'
            }`}
            style={{ backgroundColor: 'rgba(20, 14, 10, 0.94)' }}
          >
            {notification.message}
          </div>
        </div>
      )}

      {/* Android / Mobile Virtual Joystick, Touch Camera Look & Contextual Action Buttons */}
      <MobileTouchControls
        prompt={prompt}
        forceShow={forceTouchControls}
        isTouchControlsActive={isTouchControlsActive}
        isCssRotatedLandscape={isCssRotatedLandscape}
        onVirtualMove={onVirtualMove}
        onTouchLookDelta={onTouchLookDelta}
        onTriggerAction={onTriggerAction}
        onJump={onJump}
        onPunch={onPunch}
      />

      {/* Theatre Seat Watch Mode Banner */}
      {seatedInTheatreTier && !drivingState?.active && (
        <div
          data-testid="theatre-seat-banner"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto max-w-[94vw] px-4 py-2.5 rounded-xl border border-[#e63946]/65 shadow-2xl shadow-black/75 flex items-center gap-3"
          style={{ backgroundColor: 'rgba(20, 10, 14, 0.92)' }}
        >
          <div className="leading-tight">
            <div className="text-xs font-bold text-[#fde68a]">
              Watching Movie · Kaveri Cinemas ({seatedInTheatreTier.toUpperCase()})
            </div>
            <div className="text-[11px] text-[#e2d4c0]">
              Look around freely with mouse · Adjust Movie &amp; Dimmers or Stand Up to exit
            </div>
          </div>
          {onOpenTheatreControls && (
            <button
              type="button"
              onClick={onOpenTheatreControls}
              className="px-2.5 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] border border-white/15 text-[#fde68a] text-xs font-bold cursor-pointer"
            >
              Movie &amp; Dimmers
            </button>
          )}
          <button
            type="button"
            onClick={onStandUpFromTheatre}
            className="px-3 py-1.5 rounded bg-[#d49235] hover:bg-[#e5a548] text-[#170f09] text-xs font-bold cursor-pointer"
          >
            Stand Up [E / Space]
          </button>
        </div>
      )}

      {/* Active 3D Construction Mode Floating Control Bar */}
      {buildPreview?.active && (
        <div
          data-testid="build-mode-banner"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto max-w-[94vw] px-4 py-3 rounded-xl border shadow-2xl shadow-black/75 flex flex-wrap items-center justify-center gap-3"
          style={{
            backgroundColor: 'rgba(20, 14, 10, 0.94)',
            borderColor: buildPreview.valid ? 'rgba(91, 199, 157, 0.7)' : 'rgba(224, 90, 58, 0.75)',
          }}
        >
          <div className="text-xs leading-tight">
            <div className="font-semibold text-[#f8ecd9]">
              3D Construction Mode: {buildPreview.blueprintName} (₹{buildPreview.cost})
            </div>
            <div className={buildPreview.valid ? 'text-[#84d6c1]' : 'text-[#ff9c8a]'}>
              {buildPreview.reason} · Grid ({buildPreview.snappedX.toFixed(1)}m, {buildPreview.snappedZ.toFixed(1)}m) · {buildPreview.rotationDeg}°
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!buildPreview.valid}
              onClick={onConfirmBuildMode}
              className="px-3 py-1.5 rounded bg-[#d49235] hover:bg-[#e5a548] disabled:opacity-40 text-[#170f09] text-xs font-bold cursor-pointer"
            >
              Place (E/Click)
            </button>
            <button
              type="button"
              onClick={onRotateBuildPreview}
              className="px-2.5 py-1.5 rounded bg-[#291d15] hover:bg-[#38271c] border border-white/15 text-[#f2e2cb] text-xs font-semibold cursor-pointer"
            >
              Rotate (R)
            </button>
            <button
              type="button"
              onClick={onCancelBuildMode}
              className="px-2.5 py-1.5 rounded bg-[#522017] hover:bg-[#6e2a1e] text-[#ffd7cf] text-xs font-semibold cursor-pointer"
            >
              Cancel (Esc)
            </button>
          </div>
        </div>
      )}

      {/* Live Vehicle Driving Speedometer & Controls Bar */}
      {drivingState?.active && (
        <div
          data-testid="driving-hud-bar"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 pointer-events-auto max-w-[94vw] px-4 py-2.5 rounded-xl border border-[#d4963a]/55 shadow-2xl shadow-black/75 flex flex-wrap items-center justify-center gap-3"
          style={{ backgroundColor: 'rgba(18, 13, 9, 0.92)' }}
        >
          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1 rounded bg-[#2a1d14] border border-[#d4963a]/35 text-sm font-bold font-mono-num text-[#f5cb78]">
              {drivingState.speedKmh} km/h
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-[#f8ecd9]">{drivingState.vehicleLabel}</div>
              <div className="text-[10px] text-[#cbb394]">
                {typeof drivingState.fuelPct === 'number'
                  ? `Fuel ${drivingState.fuelPct}% · Body ${drivingState.conditionPct ?? 100}% · `
                  : ''}
                W/S Drive &amp; Reverse · A/D Steer · Space Handbrake Drift · O Doors · X Horn
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {drivingState.canToggleDuty && onToggleEmergencyDuty && (
              <button
                type="button"
                onClick={onToggleEmergencyDuty}
                className={`px-2.5 py-1.5 rounded border text-xs font-bold cursor-pointer ${
                  drivingState.dutyActive
                    ? 'bg-[#dc2626] hover:bg-[#ef4444] border-[#fca5a5] text-white'
                    : 'bg-[#1d3557] hover:bg-[#274978] border-[#60a5fa]/50 text-[#dbeafe]'
                }`}
              >
                {drivingState.dutyActive ? 'End Duty [T]' : 'Start Duty [T]'}
              </button>
            )}
            {onToggleVehicleDoors && (
              <button
                type="button"
                onClick={onToggleVehicleDoors}
                className="px-2.5 py-1.5 rounded bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/40 text-[#f5cb78] text-xs font-semibold cursor-pointer"
              >
                {drivingState.doorsOpen ? 'Close Doors [O]' : 'Doors [O]'}
              </button>
            )}
            {onTriggerHorn && (
              <button
                type="button"
                onClick={onTriggerHorn}
                className="px-2.5 py-1.5 rounded bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/40 text-[#f5cb78] text-xs font-semibold cursor-pointer"
              >
                Horn [X]
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDrivingCamera}
              className="px-2.5 py-1.5 rounded bg-[#291d15] hover:bg-[#38271c] border border-white/15 text-[#f2e2cb] text-xs font-semibold cursor-pointer"
            >
              {drivingState.firstPersonCamera ? '3rd Person [Z]' : '1st Person [Z]'}
            </button>
            <button
              type="button"
              onClick={onExitVehicle}
              className="px-3 py-1.5 rounded bg-[#5c2519] hover:bg-[#783121] text-[#ffe1d6] text-xs font-bold cursor-pointer"
            >
              Exit [E]
            </button>
          </div>
        </div>
      )}

      {/* Interactive Medium Bottom-Right Whole-City Minimap with Set & Remove Waypoint */}
      {!buildPreview?.active && playerNav && onSetWaypoint && onClearWaypoint && (
        <Minimap
          playerX={playerNav.x}
          playerZ={playerNav.z}
          playerYaw={playerNav.yaw}
          unlockedDistrictIds={unlockedDistrictIds ?? ['central_market']}
          waypoint={waypoint}
          onSetWaypoint={onSetWaypoint}
          onClearWaypoint={onClearWaypoint}
          isTouchControlsActive={isTouchControlsActive}
          radarBlips={radarBlips}
          dutyCallout={
            emergencyDuty?.dutyActive && emergencyDuty.phase && emergencyDuty.dutyKind
              ? {
                  x: emergencyDuty.targetX,
                  z: emergencyDuty.targetZ,
                  label: emergencyDuty.title,
                  kind: emergencyDuty.dutyKind,
                }
              : null
          }
        />
      )}

      {/* Subtle Single-Line Bottom Control Hint with measured bottom scrim (Desktop) */}
      {!isTouchControlsActive && (
        <div
          className="hidden md:flex fixed inset-x-0 bottom-0 h-12 items-end justify-center pb-3 pointer-events-none"
          style={{
            background:
              'linear-gradient(0deg, rgba(16, 11, 8, 0.72) 0%, rgba(16, 11, 8, 0.0) 100%)',
          }}
        >
          <p className="text-xs text-[#f2e2ca] tracking-wide hud-text-shadow whitespace-nowrap">
            {pointerLocked
              ? 'Mouse: 360° Look · Esc: Free Cursor · WASD Move · Space Jump · Click/F Punch · E Interact · H Guide · B Finance · N City'
              : 'Click Game View: Lock Mouse Look · WASD Move · Space Jump · E Interact · H Guide · B Finance · N City'}
          </p>
        </div>
      )}
    </div>
  );
};
