import React, { useState } from 'react';
import type {
  ConstructionSystem,
  EquipmentCategory,
  LightingPresetId,
  SignboardThemeId,
} from '../core/construction';
import type { GameManager } from '../core/Services';

interface ConstructionModalProps {
  gameManager: GameManager;
  construction: ConstructionSystem;
  version: number;
  onClose: () => void;
  onEnter3DBuildMode: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

type BuildTab = 'store' | 'installed' | 'expansion';

export const ConstructionModal: React.FC<ConstructionModalProps> = ({
  gameManager,
  construction,
  version: _version,
  onClose,
  onEnter3DBuildMode,
  onActionFeedback,
  onRefresh,
}) => {
  const [tab, setTab] = useState<BuildTab>('store');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EquipmentCategory>('All');
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const branding = construction.getBranding();
  const [shopNameDraft, setShopNameDraft] = useState(branding.shopName);
  const [taglineDraft, setTaglineDraft] = useState(branding.tagline);

  const cash = gameManager.economy.getBalance();
  const tier = construction.getCurrentTier();
  const nextTier = construction.getNextTier();
  const placed = construction.getPlacedEquipment();
  const bonuses = construction.getGameplayBonuses();
  const catalog = construction.getCatalog();
  const dash = gameManager.getFinancialDashboard();

  const filteredCatalog =
    categoryFilter === 'All' ? catalog : catalog.filter((c) => c.category === categoryFilter);

  const flash = (text: string, tone: 'ok' | 'warn') => setBanner({ text, tone });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Equipment Store, Construction & Customization"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              Equipment Store, Construction & Shop Customization
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Tier: <strong className="text-[#f5cb78]">{tier.title}</strong> · Installed:{' '}
              <strong className="text-[#84d6c1] font-mono-num">
                {placed.length}/{tier.maxPlacedEquipment}
              </strong>{' '}
              · Comfort: <strong className="text-[#84d6c1] font-mono-num">{bonuses.seatingComfortScore}%</strong> · Cook:{' '}
              <strong className="text-[#f5cb78] font-mono-num">{bonuses.cookSpeedMultiplier.toFixed(2)}x</strong> · Cash:{' '}
              <strong className="text-[#f5cb78] font-mono-num">₹{cash.toLocaleString('en-IN')}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Construction Studio"
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#150e0a]">
          {(
            [
              ['store', `Equipment Store (${catalog.length})`],
              ['installed', `Installed & Maintenance (${placed.length})`],
              ['expansion', 'Shop Expansion & Branding'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setBanner(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#d49235] text-[#170f09]'
                  : 'text-[#d8c3a5] hover:bg-[#261a12] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {banner && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b ${
              banner.tone === 'ok'
                ? 'bg-[#162d28] text-[#b4f0e1] border-[#5ba395]/30'
                : 'bg-[#361912] text-[#ffd4c7] border-[#e05a3a]/40'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto chai-scroll space-y-4">
          {tab === 'store' && (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    'All',
                    'Cooking',
                    'Beverage',
                    'Cooling',
                    'Sanitation',
                    'Storage',
                    'Counter',
                    'Furniture',
                    'Decor',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/40'
                        : 'bg-[#221811] text-[#bfa788] border border-white/10 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredCatalog.map((bp) => {
                  const locked = bp.minShopTierIndex > tier.index;
                  const canBuy = !locked && cash >= bp.cost && placed.length < tier.maxPlacedEquipment;
                  return (
                    <div
                      key={bp.id}
                      className="p-4 rounded-lg border border-white/10 bg-[#221710] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-[#f8ecd9]">{bp.name}</div>
                            <div className="text-[11px] text-[#9ec4ba]">
                              {bp.category} · {bp.footprintW}m × {bp.footprintD}m grid
                            </div>
                          </div>
                          <div className="text-sm font-bold font-mono-num text-[#f5cb78] shrink-0">
                            ₹{bp.cost.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <p className="text-xs text-[#cbb394] leading-relaxed">{bp.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <span className="text-[11px] text-[#a79075]">
                          {locked
                            ? `Unlocks at ${construction.getShopTiers()[bp.minShopTierIndex]?.title}`
                            : 'Affects live shop gameplay'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => {
                              const res = construction.enterBuildMode(bp.id);
                              if (res.ok) {
                                onActionFeedback('tap');
                                onEnter3DBuildMode();
                              } else {
                                flash(res.message, 'warn');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] disabled:opacity-40 text-[#e1f5f0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            3D Place Preview
                          </button>
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => {
                              const spot = construction.findAutoSpot(bp.id);
                              if (!spot) {
                                flash('No free auto-grid spot — use 3D Place Preview to position manually.', 'warn');
                                return;
                              }
                              const res = construction.purchaseAndPlace(bp.id, spot.x, spot.z, 0);
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#d49235] hover:bg-[#e5a548] disabled:opacity-40 text-[#170f09] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Quick Buy
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'installed' && (
            <>
              {placed.length === 0 ? (
                <div className="p-6 rounded-lg border border-white/10 bg-[#221710] text-center space-y-2">
                  <div className="text-sm font-semibold text-[#f8ecd9]">No Custom Equipment Placed Yet</div>
                  <p className="text-xs text-[#bfa788]">
                    Purchase stoves, boilers, water filters, cash registers, or teak seating from the Equipment Store to grow capacity and comfort.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {placed.map((inst) => {
                    const bp = construction.getBlueprint(inst.blueprintId);
                    const upgCost = Math.round(bp.upgradeBaseCost * inst.level);
                    const repairCost = construction.getRepairCost(inst.instanceId);
                    return (
                      <div
                        key={inst.instanceId}
                        className="p-4 rounded-lg border border-white/10 bg-[#221710] flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#f8ecd9]">{bp.name}</span>
                            <span className="text-xs font-mono-num text-[#f5cb78]">Lv.{inst.level}/3</span>
                            <span className="text-xs text-[#9ec4ba] font-mono-num">
                              ({inst.x.toFixed(1)}m, {inst.z.toFixed(1)}m · {inst.rotationDeg}°)
                            </span>
                            {inst.isBroken && (
                              <span className="text-xs font-semibold text-[#ff9b8a]">BROKEN — Repair Needed</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-[#bfa788]">
                            <span>Durability: {Math.round(inst.durability)}%</span>
                            <div className="flex-1 max-w-xs h-1.5 rounded bg-black/50 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: `${Math.round(inst.durability)}%`,
                                  backgroundColor:
                                    inst.durability < 30 ? '#e05a3a' : inst.durability < 65 ? '#e0a448' : '#58c99d',
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const res = construction.rotatePlacedEquipment(inst.instanceId);
                              onActionFeedback('tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#2c1f16] hover:bg-[#3a291d] border border-white/10 text-xs text-[#f2e2cb] cursor-pointer"
                          >
                            Rotate 90°
                          </button>
                          <button
                            type="button"
                            disabled={repairCost <= 0 || cash < repairCost}
                            onClick={() => {
                              const res = construction.repairEquipment(inst.instanceId);
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] disabled:opacity-40 text-xs text-[#e1f5f0] font-semibold cursor-pointer"
                          >
                            {repairCost > 0 ? `Repair ₹${repairCost}` : '100% Healthy'}
                          </button>
                          <button
                            type="button"
                            disabled={inst.level >= 3 || cash < upgCost}
                            onClick={() => {
                              const res = construction.upgradePlacedEquipment(inst.instanceId);
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#d49235] hover:bg-[#e5a548] disabled:opacity-40 text-xs text-[#170f09] font-semibold cursor-pointer"
                          >
                            {inst.level >= 3 ? 'Max Lv.3' : `Upgrade ₹${upgCost}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = construction.removePlacedEquipment(inst.instanceId);
                              onActionFeedback('coin');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#522017] hover:bg-[#6e2a1e] text-xs text-[#ffd7cf] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'expansion' && (
            <div className="space-y-5">
              {/* 5-Stage Shop Progression Ladder */}
              <section className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#f5cb78]">
                  01. Shop Level Progression (5 Stages)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {construction.getShopTiers().map((st) => {
                    const isCurrent = st.index === tier.index;
                    const isDone = st.index < tier.index;
                    return (
                      <div
                        key={st.id}
                        className={`p-3 rounded-lg border text-xs space-y-1 ${
                          isCurrent
                            ? 'border-[#d4963a] bg-[#2a1d13]'
                            : isDone
                              ? 'border-[#5ba395]/40 bg-[#162823]'
                              : 'border-white/10 bg-[#1e150f]'
                        }`}
                      >
                        <div className="font-semibold text-[#f8ecd9]">{st.title}</div>
                        <div className="text-[11px] text-[#9ec4ba] font-mono-num">
                          Max {st.maxPlacedEquipment} items · {st.maxSeats} seats
                        </div>
                        <div className="text-[11px] text-[#bfa788]">
                          +{st.trafficBonusPct}% traffic · {st.minReputation} Rep
                        </div>
                      </div>
                    );
                  })}
                </div>

                {nextTier && (
                  <div className="p-4 rounded-lg border border-[#d4963a]/35 bg-[#231811] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-[#f8ecd9]">
                        Next Expansion: {nextTier.title}
                      </div>
                      <div className="text-xs text-[#cbb394]">
                        Requires ₹{nextTier.upgradeCost.toLocaleString('en-IN')} · {nextTier.minReputation} Reputation (now{' '}
                        {gameManager.progression.getSnapshot().reputation}) · {nextTier.minOrdersServed} Orders Served (now{' '}
                        {dash.cumulativeOrders})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = construction.expandShopTier(dash.cumulativeOrders);
                        onActionFeedback(res.ok ? 'bell' : 'tap');
                        flash(res.message, res.ok ? 'ok' : 'warn');
                        onRefresh();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#d49235] hover:bg-[#e5a548] text-[#170f09] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Expand Shop (₹{nextTier.upgradeCost.toLocaleString('en-IN')})
                    </button>
                  </div>
                )}
              </section>

              {/* Shop Branding, Signboard & Lighting */}
              <section className="space-y-3 pt-2 border-t border-white/10">
                <h3 className="font-display text-base font-bold text-[#f5cb78]">
                  02. Live 3D Signboard Branding & Lighting Atmosphere
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg border border-white/10 bg-[#221710] space-y-3">
                    <div>
                      <label className="block text-xs text-[#cbb394] mb-1">3D Facade Shop Name</label>
                      <input
                        type="text"
                        value={shopNameDraft}
                        maxLength={28}
                        onChange={(e) => setShopNameDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#140e0a] border border-white/15 text-sm text-[#f8ecd9]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#cbb394] mb-1">Signboard Tagline</label>
                      <input
                        type="text"
                        value={taglineDraft}
                        maxLength={44}
                        onChange={(e) => setTaglineDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#140e0a] border border-white/15 text-xs text-[#f8ecd9]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        construction.updateBranding({
                          shopName: shopNameDraft,
                          tagline: taglineDraft,
                        });
                        onActionFeedback('bell');
                        flash('Updated 3D shop signboard live!', 'ok');
                        onRefresh();
                      }}
                      className="px-4 py-2 rounded bg-[#1e3d37] hover:bg-[#28524a] text-xs font-semibold text-[#e1f5f0] cursor-pointer"
                    >
                      Apply 3D Signboard Text
                    </button>
                  </div>

                  <div className="p-4 rounded-lg border border-white/10 bg-[#221710] space-y-3">
                    <div>
                      <div className="text-xs text-[#cbb394] mb-1.5">Signboard Theme</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['kovai_brass', 'Kovai Brass'],
                            ['emerald_heritage', 'Emerald Heritage'],
                            ['terracotta_modern', 'Terracotta'],
                            ['royal_gold', 'Royal Gold'],
                          ] as [SignboardThemeId, string][]
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              construction.updateBranding({ signboardTheme: id });
                              onActionFeedback('tap');
                              flash(`Signboard theme set to ${label}.`, 'ok');
                              onRefresh();
                            }}
                            className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                              branding.signboardTheme === id
                                ? 'bg-[#d49235] text-[#170f09]'
                                : 'bg-[#17100b] text-[#d8c3a5] border border-white/10'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-[#cbb394] mb-1.5">Shop Interior Lighting Preset</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['warm_kadai', 'Warm Kadai'],
                            ['cafe_amber', 'Cafe Amber (+4 Comfort)'],
                            ['festival_glow', 'Festival Glow (+4 Comfort)'],
                            ['daylight_crisp', 'Daylight Crisp'],
                          ] as [LightingPresetId, string][]
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              construction.updateBranding({ lightingPreset: id });
                              onActionFeedback('tap');
                              flash(`Lighting preset switched to ${label}.`, 'ok');
                              onRefresh();
                            }}
                            className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                              branding.lightingPreset === id
                                ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/50'
                                : 'bg-[#17100b] text-[#d8c3a5] border border-white/10'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
