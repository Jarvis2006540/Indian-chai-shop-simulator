import React from 'react';
import type { GraphicsQualityPreset } from '../core/qualitySettings';
import type { DaySummarySnapshot, TimeSnapshot } from '../core/types';

interface PauseModalProps {
  time: TimeSnapshot;
  cash: number;
  interactionDistance: number;
  forceTouchControls: boolean;
  qualityPreset: GraphicsQualityPreset;
  qualityLabel: string;
  afterHoursMode: boolean;
  onChangeInteractionDistance: (meters: number) => void;
  onToggleForceTouchControls: () => void;
  onChangeQualityPreset: (preset: GraphicsQualityPreset) => void;
  onToggleAfterHours: () => void;
  onResume: () => void;
  onSave: () => void;
  onOpenTutorial: () => void;
  onEndDay: () => void;
  onMainMenu: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQualityPreset; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'potato', label: 'Potato' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
];

interface SettingsControlsProps {
  muted?: boolean;
  onToggleMute?: () => void;
  interactionDistance: number;
  forceTouchControls: boolean;
  qualityPreset: GraphicsQualityPreset;
  qualityLabel: string;
  afterHoursMode: boolean;
  onChangeInteractionDistance: (meters: number) => void;
  onToggleForceTouchControls: () => void;
  onChangeQualityPreset: (preset: GraphicsQualityPreset) => void;
  onToggleAfterHours: () => void;
}

const SettingsControls: React.FC<SettingsControlsProps> = ({
  muted,
  onToggleMute,
  interactionDistance,
  forceTouchControls,
  qualityPreset,
  qualityLabel,
  afterHoursMode,
  onChangeInteractionDistance,
  onToggleForceTouchControls,
  onChangeQualityPreset,
  onToggleAfterHours,
}) => (
  <div className="p-3.5 rounded-lg border border-white/10 space-y-3" style={{ backgroundColor: '#231811' }}>
    {onToggleMute && (
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <span className="text-xs text-[#d6be9e]">Game Audio &amp; Ambience</span>
        <button
          type="button"
          onClick={onToggleMute}
          className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
            !muted
              ? 'bg-[#4f9f8a] text-[#0c1a16]'
              : 'bg-[#2c1f16] text-[#d6be9e] border border-white/15'
          }`}
        >
          {muted ? 'Muted' : 'Sound On'}
        </button>
      </div>
    )}

    <div>
      <div className="flex items-center justify-between text-xs text-[#e4d2b8] mb-1.5">
        <label htmlFor="reach-slider">Raycast Reach Distance</label>
        <span className="font-mono-num text-[#f5cb78]">{interactionDistance.toFixed(1)}m</span>
      </div>
      <input
        id="reach-slider"
        type="range"
        min={1.5}
        max={6.0}
        step={0.1}
        value={interactionDistance}
        onChange={(e) => onChangeInteractionDistance(parseFloat(e.target.value))}
        className="w-full accent-[#d49235] cursor-pointer"
      />
    </div>

    <div className="flex items-center justify-between pt-1 border-t border-white/10">
      <span className="text-xs text-[#d6be9e]">Android Touch Controls Overlay</span>
      <button
        type="button"
        onClick={onToggleForceTouchControls}
        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
          forceTouchControls
            ? 'bg-[#d49235] text-[#170f09]'
            : 'bg-[#2c1f16] text-[#d6be9e] border border-white/15'
        }`}
      >
        {forceTouchControls ? 'Enabled' : 'Auto (Mobile)'}
      </button>
    </div>

    <div className="pt-2 border-t border-white/10">
      <div className="flex items-center justify-between text-xs text-[#e4d2b8] mb-1.5">
        <span>Graphics Quality (Min 30–35+ FPS Locked)</span>
        <span className="font-semibold text-[#95d6c6]">{qualityLabel}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Graphics Quality Preset">
        {QUALITY_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            data-quality-preset={opt.id}
            onClick={() => onChangeQualityPreset(opt.id)}
            className={`py-1.5 rounded text-xs font-semibold cursor-pointer transition-colors ${
              qualityPreset === opt.id
                ? 'bg-[#d49235] text-[#170f09]'
                : 'bg-[#2c1f16] hover:bg-[#3a2a1e] text-[#d6be9e] border border-white/15'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>

    <div className="flex items-center justify-between pt-2 border-t border-white/10">
      <div>
        <div className="text-xs text-[#d6be9e]">After-Hours City Roam</div>
        <div className="text-[10px] text-[#9b8468]">Keep exploring past 10:00 PM</div>
      </div>
      <button
        type="button"
        onClick={onToggleAfterHours}
        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
          afterHoursMode
            ? 'bg-[#4f9f8a] text-[#0c1a16]'
            : 'bg-[#2c1f16] text-[#d6be9e] border border-white/15'
        }`}
      >
        {afterHoursMode ? 'Roam On' : 'Close 10 PM'}
      </button>
    </div>
  </div>
);

interface MainMenuSettingsModalProps extends SettingsControlsProps {
  onClose: () => void;
}

export const MainMenuSettingsModal: React.FC<MainMenuSettingsModalProps> = ({
  onClose,
  ...settingsProps
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#d4963a]/45 p-6 shadow-2xl shadow-black/80"
        style={{ backgroundColor: '#1a120d' }}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f8ecd9]">Game Settings</h2>
            <p className="text-xs text-[#cbb394] mt-1">
              Graphics quality, audio, reach range &amp; controls
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="px-2.5 py-1 rounded-lg bg-[#251b14] hover:bg-[#32241a] border border-white/10 text-xs text-[#cbb394] cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="mb-5">
          <SettingsControls {...settingsProps} />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] font-semibold text-sm cursor-pointer transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};

export const PauseModal: React.FC<PauseModalProps> = ({
  time,
  cash,
  interactionDistance,
  forceTouchControls,
  qualityPreset,
  qualityLabel,
  afterHoursMode,
  onChangeInteractionDistance,
  onToggleForceTouchControls,
  onChangeQualityPreset,
  onToggleAfterHours,
  onResume,
  onSave,
  onOpenTutorial,
  onEndDay,
  onMainMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#d4963a]/45 p-6 shadow-2xl shadow-black/80"
        style={{ backgroundColor: '#1a120d' }}
      >
        <h2 className="font-display text-2xl font-bold text-[#f8ecd9]">Shift Paused</h2>
        <p className="text-xs text-[#cbb394] mt-1">
          Day {time.day} · {time.formattedTime} · {time.dayPhase}
        </p>

        {/* Compact Stat Readouts */}
        <div className="grid grid-cols-2 gap-3 my-4">
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">Cash Box</div>
            <div className="text-lg font-bold text-[#f5cb78] font-mono-num">
              ₹{Math.round(cash).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">Interaction Range</div>
            <div className="text-lg font-bold text-[#95d6c6] font-mono-num">
              {interactionDistance.toFixed(1)} m
            </div>
          </div>
        </div>

        {/* Phase 2 Configurable Raycast Distance & Android Touch Preview */}
        <div className="mb-5">
          <SettingsControls
            interactionDistance={interactionDistance}
            forceTouchControls={forceTouchControls}
            qualityPreset={qualityPreset}
            qualityLabel={qualityLabel}
            afterHoursMode={afterHoursMode}
            onChangeInteractionDistance={onChangeInteractionDistance}
            onToggleForceTouchControls={onToggleForceTouchControls}
            onChangeQualityPreset={onChangeQualityPreset}
            onToggleAfterHours={onToggleAfterHours}
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] font-semibold text-sm cursor-pointer transition-colors"
          >
            Resume Shift
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            className="w-full py-2 rounded-lg bg-[#251b14] hover:bg-[#32241a] border border-[#d4963a]/40 text-[#f5cb78] font-semibold text-xs cursor-pointer transition-colors"
          >
            Full Game Tutorial &amp; Controls (H)
          </button>
          <button
            type="button"
            onClick={onSave}
            className="w-full py-2.5 rounded-lg bg-[#1e3d37] hover:bg-[#275048] border border-[#5ba395]/35 text-[#e1f5f0] font-medium text-xs cursor-pointer transition-colors"
          >
            Save Progress
          </button>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onEndDay}
              className="py-2.5 rounded-lg bg-[#522418] hover:bg-[#692f20] text-[#fde5d8] font-medium text-xs cursor-pointer transition-colors"
            >
              End Day & Settle
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-2.5 rounded-lg bg-[#251b14] hover:bg-[#32241a] border border-white/10 text-[#cbb394] font-medium text-xs cursor-pointer transition-colors"
            >
              Main Menu
            </button>
          </div>

          {typeof window !== 'undefined' && window.chaiDesktop?.isDesktop && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.chaiDesktop?.toggleFullscreen()}
                className="py-2.5 rounded-lg bg-[#251b14] hover:bg-[#32241a] border border-[#c9934a]/30 text-[#f2e2cb] font-medium text-xs cursor-pointer transition-colors"
              >
                Fullscreen (F11)
              </button>
              <button
                type="button"
                onClick={() => window.chaiDesktop?.quitApp()}
                className="py-2.5 rounded-lg bg-[#3c1b14] hover:bg-[#52241b] border border-red-400/30 text-red-100 font-medium text-xs cursor-pointer transition-colors"
              >
                Quit to Windows
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: DaySummarySnapshot;
  onNextDayOrRetry: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  onNextDayOrRetry,
  onMainMenu,
}) => {
  const isBankrupt = summary.outcome === 'Bankrupt';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isBankrupt ? 'Shop Insolvent' : `Day ${summary.day} Summary`}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#d4963a]/50 p-6 shadow-2xl shadow-black/80"
        style={{ backgroundColor: '#1a120d' }}
      >
        <h2 className="font-display text-2xl font-bold text-[#f8ecd9]">
          {isBankrupt ? 'Shop Rent Unpaid' : `Day ${summary.day} Closed`}
        </h2>
        <p className="text-xs text-[#cbb394] mt-1">
          {isBankrupt
            ? 'Cash balance could not cover the daily Coimbatore shop rent.'
            : `${summary.rankTitle} · End-of-shift ledger settled cleanly.`}
        </p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">Closing Cash</div>
            <div className="text-lg font-bold text-[#f5cb78] font-mono-num">
              ₹{summary.closingCash.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">Rent Paid</div>
            <div className="text-lg font-bold text-[#f29e74] font-mono-num">
              ₹{summary.rentPaid.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">Pantry Stock Value</div>
            <div className="text-base font-semibold text-[#f8ecd9] font-mono-num">
              ₹{summary.stockValue.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
            <div className="text-[11px] text-[#b49d80]">XP Earned Today</div>
            <div className="text-base font-semibold text-[#8cd4c1] font-mono-num">
              +{summary.xpEarnedToday} XP
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onNextDayOrRetry}
            className="w-full py-2.5 rounded-lg bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] font-semibold text-sm cursor-pointer transition-colors"
          >
            {isBankrupt ? 'Try Again (Day 1)' : `Open Day ${summary.day + 1}`}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-lg bg-[#251b14] hover:bg-[#32241a] border border-white/10 text-[#cbb394] font-medium text-xs cursor-pointer transition-colors"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
