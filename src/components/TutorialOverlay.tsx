import React, { useMemo, useState } from 'react';
import { DEFAULT_RECIPES } from '../core/ScriptableData';

const TUTORIAL_STORAGE_KEY = 'chai_empire_tutorial_done_v1';

export function isTutorialCompleted(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTutorialCompleted(done: boolean): void {
  try {
    if (done) {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted storage environments
  }
}

export interface TutorialLiveState {
  shopShutterOpen: boolean;
  activeOrdersCount: number;
  servedToday: number;
  vesselIngredientCount: number;
  vesselFlameLevel: number;
  vesselStage: string;
  visitedBusinessPanel: boolean;
}

export interface TutorialStepDef {
  id: string;
  title: string;
  summary: string;
  controls: string;
  tip: string;
  isComplete: (s: TutorialLiveState) => boolean;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'open_shutter',
    title: 'Roll Up the Shop Shutter',
    summary:
      'Walk up to the closed metal shutter at the storefront, aim the center reticle at it, and press E (or Click) to open your Kovai Brass Chai Kadai.',
    controls: 'WASD Move · Mouse Look · E / Click Open Shutter',
    tip: 'Customers along Coimbatore Rd only enter once the shutter is rolled up!',
    isComplete: (s) => s.shopShutterOpen,
  },
  {
    id: 'greet_customer',
    title: 'Step Behind Counter & Check Order',
    summary:
      'Walk inside behind the main counter. Guests approach the counter queue and display their order ticket in the top-left HUD and above their head.',
    controls: 'Check top-left Order Ticket (e.g. Normal Chai ₹15)',
    tip: 'Watch each customer’s patience bar — faster service earns higher tips and 5★ reviews!',
    isComplete: (s) => s.activeOrdersCount > 0 || s.servedToday > 0,
  },
  {
    id: 'add_ingredients',
    title: 'Crush Spices & Boil Tea Decoction',
    summary:
      'For Ginger or Masala Chai, crush Fresh Ginger / Cardamom / Whole Spices in the Stone Mortar & Pestle first (E) then tip into the Patila. Pour Filtered Water + Assam Tea Leaves (+ Sugar) and start heating.',
    controls: 'E Crush in Mortar · LMB/E Tip into Patila · E Open Fridge & Cabinet',
    tip: 'Normal Milk Chai starts straight with Water & Tea Leaves, then Fresh Milk!',
    isComplete: (s) => s.vesselIngredientCount >= 2 || s.servedToday > 0,
  },
  {
    id: 'boil_stove',
    title: 'Add Milk, Stir w/ Ladle & Rolling Boil',
    summary:
      'Open the Dairy Fridge (E) to pour Fresh Milk into your hot decoction. Use the Gas Burner (Off → Low → Med → High) and stir with the Steel Tea Ladle to calm boil-over froth and unlock Grade S aroma!',
    controls: 'E Cycle Burner Heat · Ladle → Patila (Rolling Boil Stir)',
    tip: 'Steeping water + tea/spices first, adding milk, and stirring with the Ladle awards big quality & tip bonuses!',
    isComplete: (s) =>
      s.vesselFlameLevel > 0 || s.vesselStage === 'Ready' || s.servedToday > 0,
  },
  {
    id: 'strain_and_serve',
    title: 'Strain Through Sieve & Serve Hot',
    summary:
      'Attach the Brass Mesh Strainer onto the Ready Patila (E). Pick up a Clay Kulhad or Cutting Glass, pour steamed chai clean (E / LMB), then aim at the customer and press E / LMB to serve!',
    controls: 'Strainer → Patila · Cup → Patila (Pour) · Customer / Bell (Serve)',
    tip: 'Strained chai in Kulhads earns peak reviews. Need to reset a batch? Use the Brass Rinse Basin on the left counter.',
    isComplete: (s) => s.servedToday >= 1,
  },
  {
    id: 'expand_empire',
    title: 'Manage Supply, Staff & Expansion',
    summary:
      'Keep milk & tea stocked via Store (G), deposit cash & watch utilities in Finance (B), hire 3D staff (T), place new equipment (C), deliver KovaiBite orders (O), and unlock districts (N).',
    controls: 'G Store · B Finance · T Staff · C Build · V Reviews · O Delivery · N City',
    tip: 'Press H anytime (or click ? Guide) to open the full Chai Empire Handbook!',
    isComplete: (s) => s.visitedBusinessPanel,
  },
];

interface TutorialCoachCardProps {
  liveState: TutorialLiveState;
  stepOffset: number;
  minimized: boolean;
  onAdvanceManual: () => void;
  onToggleMinimize: () => void;
  onDismiss: () => void;
  onOpenFullGuide: () => void;
}

export const TutorialCoachCard: React.FC<TutorialCoachCardProps> = ({
  liveState,
  stepOffset,
  minimized,
  onAdvanceManual,
  onToggleMinimize,
  onDismiss,
  onOpenFullGuide,
}) => {
  // Find first incomplete step at or after stepOffset
  let activeIndex = TUTORIAL_STEPS.length - 1;
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    if (i < stepOffset) continue;
    if (!TUTORIAL_STEPS[i].isComplete(liveState)) {
      activeIndex = i;
      break;
    }
  }
  const allComplete = TUTORIAL_STEPS.every((st) => st.isComplete(liveState));
  const step = TUTORIAL_STEPS[activeIndex];
  const completedCount = TUTORIAL_STEPS.filter((st, idx) => idx < activeIndex || st.isComplete(liveState)).length;

  if (minimized) {
    return (
      <div className="fixed top-[106px] sm:top-[110px] right-3 sm:right-5 z-10 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          data-testid="tutorial-pill"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMinimize();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#d4963a]/60 text-xs font-semibold text-[#f8ecd9] shadow-lg shadow-black/60 hover:bg-[#2b1e15] transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(20, 14, 10, 0.92)' }}
        >
          <span className="w-2 h-2 rounded-full bg-[#5ba395]" aria-hidden="true" />
          <span>Tutorial {Math.min(activeIndex + 1, TUTORIAL_STEPS.length)}/{TUTORIAL_STEPS.length}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      data-testid="tutorial-coach-card"
      aria-label="Guided Tutorial"
      className="fixed top-[106px] sm:top-[110px] right-3 sm:right-5 z-10 pointer-events-auto w-[250px] sm:w-[278px] rounded-xl border border-[#d4963a]/55 shadow-2xl shadow-black/75 overflow-hidden"
      style={{ backgroundColor: 'rgba(20, 14, 10, 0.93)' }}
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#d4963a]/25 bg-[#241811]/90">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-[#d49235] text-[#170f09] font-mono-num text-[10px] font-bold shrink-0">
            STEP {activeIndex + 1}/{TUTORIAL_STEPS.length}
          </span>
          <span className="text-xs font-semibold text-[#f8ecd9] truncate">
            {allComplete ? 'Shift Tutorial Ready!' : 'Guided First Shift'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMinimize();
            }}
            title="Minimize tutorial card"
            className="px-1.5 py-0.5 rounded text-[11px] text-[#cbb394] hover:text-[#f8ecd9] hover:bg-white/10 cursor-pointer"
          >
            –
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onDismiss();
            }}
            title="Hide tutorial walkthrough"
            className="px-1.5 py-0.5 rounded text-[11px] text-[#cbb394] hover:text-[#f8ecd9] hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Progress segmented bar */}
      <div className="grid grid-cols-6 gap-1 px-3.5 pt-2.5">
        {TUTORIAL_STEPS.map((st, idx) => {
          const done = idx < activeIndex || st.isComplete(liveState);
          const current = idx === activeIndex && !done;
          return (
            <div
              key={st.id}
              className="h-1.5 rounded-full transition-colors"
              style={{
                backgroundColor: done ? '#5ba395' : current ? '#e3a84a' : '#2e2118',
              }}
              title={st.title}
            />
          );
        })}
      </div>

      <div className="p-3.5 space-y-2">
        <h3 className="text-sm font-bold text-[#f5cb78] leading-snug">{step.title}</h3>
        <p className="text-xs text-[#e6d5be] leading-relaxed">{step.summary}</p>

        <div className="px-2.5 py-1.5 rounded-md border border-[#d4963a]/30 bg-[#140e0a] text-[11px] font-mono-num text-[#95d6c6]">
          {step.controls}
        </div>

        <p className="text-[11px] text-[#bda689] leading-snug">
          <strong className="text-[#f0c97e]">Tip:</strong> {step.tip}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenFullGuide();
            }}
            className="px-2.5 py-1.5 rounded-md bg-[#1e3d37] hover:bg-[#275048] border border-[#5ba395]/40 text-[#d8f5ed] text-[11px] font-semibold cursor-pointer"
          >
            Full Guide (H)
          </button>

          <div className="flex items-center gap-1.5">
            {activeIndex < TUTORIAL_STEPS.length - 1 ? (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAdvanceManual();
                }}
                className="px-2.5 py-1.5 rounded-md bg-[#2b1f17] hover:bg-[#3a2a1f] border border-[#d4963a]/35 text-[#f2e2cb] text-[11px] font-medium cursor-pointer"
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDismiss();
                }}
                className="px-3 py-1.5 rounded-md bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] text-[11px] font-bold cursor-pointer"
              >
                Finish ({completedCount}/{TUTORIAL_STEPS.length})
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

type TutorialTab = 'walkthrough' | 'controls' | 'brewing' | 'business' | 'expansion';

interface FullTutorialModalProps {
  liveState: TutorialLiveState;
  isPlaying: boolean;
  onClose: () => void;
  onRestartWalkthrough: () => void;
}

export const FullTutorialModal: React.FC<FullTutorialModalProps> = ({
  liveState,
  isPlaying,
  onClose,
  onRestartWalkthrough,
}) => {
  const [tab, setTab] = useState<TutorialTab>('walkthrough');

  const tabs: { id: TutorialTab; label: string }[] = [
    { id: 'walkthrough', label: '1. Walkthrough' },
    { id: 'controls', label: '2. Controls' },
    { id: 'brewing', label: '3. Brewing & Recipes' },
    { id: 'business', label: '4. Store & Staff' },
    { id: 'expansion', label: '5. Build & City' },
  ];

  const coreRecipes = useMemo(() => DEFAULT_RECIPES.slice(0, 8), []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Chai Empire Full Game Tutorial"
      data-testid="full-tutorial-modal"
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/50 shadow-2xl shadow-black/85 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#d4963a]/25">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#d4963a] font-semibold">
              Kovai Brass Chai Kadai · Complete Handbook
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f8ecd9]">
              Chai Empire Full Tutorial
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {isPlaying && (
              <button
                type="button"
                onClick={() => {
                  onRestartWalkthrough();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#1e3d37] hover:bg-[#275048] border border-[#5ba395]/45 text-xs font-semibold text-[#d9f5ee] cursor-pointer whitespace-nowrap"
              >
                Restart Live Walkthrough
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="px-3.5 py-1.5 rounded-lg bg-[#d49235] hover:bg-[#e3a347] text-xs font-bold text-[#170f09] cursor-pointer whitespace-nowrap"
            >
              Close (Esc / H)
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 sm:px-6 py-2.5 border-b border-white/10 bg-[#140e0a]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#d49235] text-[#170f09]'
                  : 'bg-[#231811] text-[#d6be9e] hover:bg-[#2f2017] border border-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto chai-scroll space-y-5 text-xs sm:text-sm text-[#e4d2b8]">
          {tab === 'walkthrough' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-[#d4963a]/35 bg-[#231811]">
                <h3 className="text-sm sm:text-base font-bold text-[#f5cb78] mb-1">
                  Your First Shift in Coimbatore
                </h3>
                <p className="text-xs text-[#cbb394] leading-relaxed">
                  You start outside your shop at 6:00 AM with ₹2,500 cash and a starter pantry. Follow these 6 steps to open your kadai, brew authentic brass-pot chai, serve customers, and build a thriving Coimbatore tea empire before closing at 10:00 PM (daily rent ₹350).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TUTORIAL_STEPS.map((st, idx) => {
                  const done = isPlaying && st.isComplete(liveState);
                  return (
                    <div
                      key={st.id}
                      className={`p-4 rounded-lg border space-y-1.5 ${
                        done ? 'border-[#5ba395]/55 bg-[#192b27]' : 'border-white/10 bg-[#231811]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] font-bold text-[#f5cb78]">
                          STEP {idx + 1}
                        </span>
                        {done && (
                          <span className="px-2 py-0.5 rounded bg-[#225248] text-[#b4f0e1] text-[10px] font-bold">
                            Completed
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-semibold text-[#f8ecd9]">{st.title}</h4>
                      <p className="text-xs text-[#d6be9e] leading-relaxed">{st.summary}</p>
                      <div className="text-[11px] font-mono-num text-[#95d6c6] pt-1">{st.controls}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2.5">
                  <h3 className="text-sm font-bold text-[#f5cb78]">First-Person Movement & Camera</h3>
                  <ul className="space-y-1.5 text-xs text-[#d6be9e]">
                    <li><strong className="text-[#f8ecd9]">W A S D / Arrow Keys:</strong> Walk around shop, veranda & Coimbatore Rd</li>
                    <li><strong className="text-[#f8ecd9]">Shift:</strong> Sprint (widens FOV slightly for brisk errands)</li>
                    <li><strong className="text-[#f8ecd9]">Mouse Move / Click Viewport:</strong> 360° camera look (click canvas to lock cursor; <strong className="text-[#f8ecd9]">Esc</strong> unlocks)</li>
                    <li><strong className="text-[#f8ecd9]">Q / Left & Right Arrows:</strong> Keyboard turning</li>
                    <li><strong className="text-[#f8ecd9]">E:</strong> Primary Interact (pick up, open fridge/cabinet, light burner, inspect station)</li>
                    <li><strong className="text-[#f8ecd9]">Left Click (LMB) / F:</strong> Secondary Action (pour ingredient into Patila, pour chai into cup, hand drink to customer)</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2.5">
                  <h3 className="text-sm font-bold text-[#f5cb78]">Shop & Business Hotkeys</h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">G</span> · Supply Store</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">B</span> · Finance & Bank</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">T</span> · Staff Hiring</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">R</span> · Recipes / Rotate Build</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">C</span> · 3D Construction</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">V</span> · Customer Reviews</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">O</span> · KovaiBite Delivery</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">N</span> · Kovai Nagar City</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">H</span> · Full Tutorial</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">P / Esc</span> · Pause Menu</div>
                    <div><span className="font-mono-num text-[#95d6c6] font-bold">M</span> · Mute / Unmute</div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-lg border border-[#5ba395]/35 bg-[#162622] space-y-1.5 text-xs">
                <h3 className="text-sm font-bold text-[#95d6c6]">Mobile Touch & Raycast Tips</h3>
                <p className="text-[#cdeee6]">
                  On touch devices (or if you toggle <strong>Android Touch Controls</strong> inside the <strong>Pause (P)</strong> menu), use the bottom-left virtual joystick to walk, swipe the right side of the screen to look 360°, and tap the contextual <strong>E / LMB</strong> buttons. You can also extend your <strong>Raycast Reach Distance</strong> (1.5m–6.0m) in Pause settings.
                </p>
              </div>
            </div>
          )}

          {tab === 'brewing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg border border-white/10 bg-[#231811] space-y-1">
                  <div className="text-xs font-bold text-[#f5cb78]">1. Crush Fresh Spices</div>
                  <p className="text-xs text-[#d6be9e]">
                    For <strong>Ginger / Masala / Elaichi Chai</strong>, carry Fresh Ginger, Cardamom, or Chai Masala to the <strong>Stone Mortar & Pestle</strong> next to the stove and press <strong>E</strong> to crush, then tip into the Patila. (Normal Chai skips straight to boiling Water & Tea!)
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10 bg-[#231811] space-y-1">
                  <div className="text-xs font-bold text-[#f5cb78]">2. Boil Decoction</div>
                  <p className="text-xs text-[#d6be9e]">
                    Add <strong>Filtered Water</strong> and <strong>Assam Tea Leaves</strong> (+ Sugar) to the <strong>Copper Patila</strong> and light the Gas Burner so the tea & crushed aromatics steep together first.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10 bg-[#231811] space-y-1">
                  <div className="text-xs font-bold text-[#f5cb78]">3. Add Milk & Rolling Boil</div>
                  <p className="text-xs text-[#d6be9e]">
                    Pour chilled <strong>Farm Milk</strong> from the Dairy Refrigerator, then pick up the <strong>Steel Tea Ladle</strong> and aim at the Patila (<strong>E / LMB</strong>) to stir & aerate the rolling/double boil without overflowing!
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10 bg-[#231811] space-y-1">
                  <div className="text-xs font-bold text-[#f5cb78]">4. Strain & Serve Hot</div>
                  <p className="text-xs text-[#d6be9e]">
                    Attach the <strong>Brass Mesh Strainer</strong> onto the Ready Patila (<strong>E</strong>), pour into a <strong>Clay Kulhad</strong> or <strong>Cutting Glass</strong>, and hand cleanly to the waiting customer!
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f5cb78]">Starter & Unlockable Chai Recipes (13 Total)</h3>
                  <span className="text-[11px] text-[#95d6c6]">
                    Press R in-game for the full live Recipe Book & Specialty Tin switcher
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {coreRecipes.map((r) => (
                    <div key={r.id} className="p-2.5 rounded border border-white/10 bg-[#17100c] flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#f8ecd9]">
                        <span>{r.displayName}</span>
                        <span className="font-mono-num text-[#f5cb78]">₹{r.basePrice} · Rank {r.unlockRank}</span>
                      </div>
                      <div className="text-[11px] text-[#bda689]">
                        {r.ingredients.map((i) => `${i.amount}× ${i.ingredientId.replace(/_/g, ' ')}`).join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-[#cbb394]">
                <strong className="text-[#f8ecd9]">Mistake Recovery & Specialty Tin:</strong> Use the <strong>Specialty Tin</strong> (inspect via Recipes or counter) to switch between Lemon, Green Tea, Filter Coffee, Sukku, Horlicks, Badam, and Saffron. If a batch overboils or burns, aim at the <strong>Brass Rinse Basin</strong> on the left counter to empty and clean the Patila or cup.
              </p>
            </div>
          )}

          {tab === 'business' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#f5cb78]">Supply Store (G)</h3>
                  <ul className="space-y-1.5 text-xs text-[#d6be9e]">
                    <li><strong>Instant Retail:</strong> Buy emergency packs immediately at market price.</li>
                    <li><strong>Wholesale Orders:</strong> Bulk discounts delivered along Coimbatore Rd by an Auto-Rickshaw!</li>
                    <li><strong>Perishables & FIFO:</strong> Fresh Milk & Ginger spoil after a few days — oldest batches are used first.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#95d6c6]">3D Employees (T)</h3>
                  <ul className="space-y-1.5 text-xs text-[#d6be9e]">
                    <li><strong>Tea Master:</strong> Automatically brews chai and places cups on the ready tray.</li>
                    <li><strong>Server & Cashier:</strong> Delivers ready cups to customers & speeds up checkout.</li>
                    <li><strong>Cleaner:</strong> Sweeps spilled tea messes so shop cleanliness & reviews stay high.</li>
                    <li><strong>Manager / Buyer / Rider:</strong> Boosts team speed, restocks low pantry items, & rides KovaiBite scooters.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#f5cb78]">Finance & Banking (B)</h3>
                  <ul className="space-y-1.5 text-xs text-[#d6be9e]">
                    <li><strong>Cash Box vs Bank:</strong> Transfer profits to your Business Account to safeguard capital.</li>
                    <li><strong>Utilities & Rent:</strong> LPG Gas burns while stove is lit; Electricity ticks while open; ₹350 daily rent settles at 10 PM.</li>
                    <li><strong>Loans & Pricing:</strong> Adjust drink prices carefully (high prices lower fairness ratings) or take growth loans.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {tab === 'expansion' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#f5cb78]">3D Construction & Branding (C)</h3>
                  <p className="text-xs text-[#d6be9e] leading-relaxed">
                    Buy seating tables, espresso/boiler upgrades, snack racks, and decor. Click <strong>3D Place Preview</strong>, walk/aim on the shop floor, press <strong>R</strong> to rotate, and click/press <strong>E</strong> to place. Upgrade your Shop Tier to expand traffic bonuses and customize your front signboard!
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#f5cb78]">Reviews & Regulars (V)</h3>
                  <p className="text-xs text-[#d6be9e] leading-relaxed">
                    Every order is scored across 8 real factors (taste, recipe accuracy, price fairness, wait time, cleanliness, staff behaviour, seating comfort, accuracy). High ratings boost customer foot-traffic up to 1.65× and turn guests into <strong>Regulars & Chai VIPs</strong> who tip generously!
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#95d6c6]">KovaiBite Online Delivery (O)</h3>
                  <p className="text-xs text-[#d6be9e] leading-relaxed">
                    While open, incoming KovaiBite Express orders arrive automatically. Recruit a scooter rider, click <strong>Accept & Pack</strong> (consumes ingredients + paper cup), and watch your 3D rider race down Coimbatore Rd to deliver hot chai parcels!
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-[#231811] space-y-2">
                  <h3 className="text-sm font-bold text-[#95d6c6]">Kovai Nagar City & Weather (N)</h3>
                  <p className="text-xs text-[#d6be9e] leading-relaxed">
                    Unlock 6 progressive Coimbatore districts (Central Coimbatore, Gandhipuram, Peelamedu, Race Course, Brookefields, Saravanampatti), open second branches, track competitors, and capitalize on <strong>Kovai Monsoon Rain</strong> (+30% hot chai demand!).
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
