import React, { useState } from 'react';
import type { CityWorldSystem, DistrictId, WeatherConditionId } from '../core/cityWorld';
import type { ConstructionSystem } from '../core/construction';
import type { EmployeeAISystem } from '../core/employees';
import type { GameManager } from '../core/Services';

interface CityMapModalProps {
  gameManager: GameManager;
  cityWorld: CityWorldSystem;
  construction: ConstructionSystem;
  employeeSystem?: EmployeeAISystem;
  version: number;
  onClose: () => void;
  onTravelToDistrict?: (districtId: DistrictId) => void;
  onOpenBranchStaff?: (districtId: DistrictId) => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

export const CityMapModal: React.FC<CityMapModalProps> = ({
  gameManager,
  cityWorld,
  construction,
  employeeSystem,
  version: _version,
  onClose,
  onTravelToDistrict,
  onOpenBranchStaff,
  onActionFeedback,
  onRefresh,
}) => {
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const districts = cityWorld.getDistricts();
  const active = cityWorld.getActiveDistrict();
  const weather = cityWorld.getWeather();
  const tier = construction.getCurrentTier();
  const rep = gameManager.progression.getSnapshot().reputation;
  const cash = gameManager.economy.getBalance();

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Kovai Nagar City Map & Weather"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              KOVAI NAGAR — Coimbatore-Inspired City & Branch Travel
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Active Location: <strong className="text-[#f5cb78]">{active.name}</strong> ({active.tamilSubtitle}) · Weather:{' '}
              <strong className="text-[#84d6c1]">
                {weather.label} ({weather.temperatureC}°C)
              </strong>{' '}
              · Combined Footfall:{' '}
              <strong className="text-[#f5cb78] font-mono-num">
                {cityWorld.getCombinedFootfallMultiplier().toFixed(2)}x
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Kovai Nagar City Map"
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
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

        <div className="p-5 overflow-y-auto chai-scroll space-y-5">
          {/* Weather & Atmosphere Strip */}
          <section className="p-4 rounded-lg border border-white/10 bg-[#221710] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-[#f8ecd9]">
                Live Kovai Weather: {weather.label} ({weather.temperatureC}°C · {weather.hotChaiDemandMultiplier.toFixed(2)}x Hot Chai Demand)
              </div>
              <div className="text-xs text-[#cbb394]">{weather.forecastNote}</div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {(
                [
                  ['clear_sun', 'Warm Sun'],
                  ['kovai_breeze', 'Kovai Breeze'],
                  ['nilgiri_mist', 'Nilgiri Mist'],
                  ['monsoon_drizzle', 'Monsoon Rain'],
                ] as [WeatherConditionId, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    cityWorld.setWeather(id);
                    onActionFeedback('tap');
                    setBanner({ text: `Kovai Nagar weather shifted to ${label}.`, tone: 'ok' });
                    onRefresh();
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                    weather.condition === id
                      ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/50'
                      : 'bg-[#150e0a] text-[#cbb394] border border-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* 6 Progressive Districts */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                {districts.length} Playable Kovai Nagar Districts ({cityWorld.getUnlockedDistrictIds().length}/{districts.length} Unlocked)
              </h3>
              <span className="text-xs text-[#a79075]">
                Your Shop Tier: {tier.title} · Reputation: {rep}/100 · Cash: ₹{cash.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {districts.map((d) => {
                const unlocked = cityWorld.isDistrictUnlocked(d.id);
                const isCurrent = active.id === d.id;
                const branch = cityWorld.getBranchStats(d.id);
                return (
                  <div
                    key={d.id}
                    className={`p-4 rounded-lg border flex flex-col justify-between gap-3 ${
                      isCurrent
                        ? 'border-[#d4963a] bg-[#2a1d13]'
                        : unlocked
                          ? 'border-[#5ba395]/40 bg-[#182622]'
                          : 'border-white/10 bg-[#211610]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-[#f8ecd9]">
                            {d.orderIndex + 1}. {d.name}
                          </div>
                          <div className="text-[11px] text-[#9ec4ba]">{d.tamilSubtitle}</div>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            isCurrent ? 'text-[#f5cb78]' : unlocked ? 'text-[#84d6c1]' : 'text-[#bfa788]'
                          }`}
                        >
                          {isCurrent ? 'Active Branch' : unlocked ? 'Unlocked' : `Lease ₹${d.unlockCost.toLocaleString('en-IN')}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#d6be9e] leading-relaxed">{d.description}</p>
                      <div className="text-[11px] font-mono-num text-[#cbb394] space-y-0.5 pt-1">
                        <div>
                          Footfall {d.footfallMultiplier}x · Price Tolerance {d.priceToleranceMultiplier}x · Online {d.onlineDemandMultiplier}x
                        </div>
                        <div>
                          Bus Stop: <span className="text-[#e6d5bc]">{d.busStopName}</span> · Supplier:{' '}
                          <span className="text-[#e6d5bc]">{d.localSupplierName}</span>
                        </div>
                        <div>
                          Rival Shop: <span className="text-[#f29e74]">{d.competitor.name}</span> ({d.competitor.starRating}★ · ₹{d.competitor.avgPrice})
                          {branch.competitorBeaten && (
                            <span className="text-[#84d6c1] font-semibold"> · Outperformed!</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <div className="text-[11px] text-[#a79075]">
                        {unlocked ? (
                          (() => {
                            const fin = employeeSystem?.getBranchFinancialSummary(d.id, branch.revenueEarnedHere);
                            const staffCnt = fin?.staffCount ?? 0;
                            const coolie = fin?.employeeCoolie ?? 0;
                            const gross = Math.max(branch.revenueEarnedHere, fin?.grossRevenue ?? 0);
                            const net = gross - coolie;
                            return (
                              <span>
                                Sales: <strong className="text-[#f5cb78] font-mono-num">₹{gross.toLocaleString('en-IN')}</strong> ({branch.ordersServedHere} orders)
                                {' · '}Staff: <strong className="text-[#84d6c1] font-mono-num">{staffCnt}</strong>
                                {coolie > 0 && (
                                  <>
                                    {' · '}Coolie: <strong className="text-[#f29e74] font-mono-num">-₹{coolie}</strong>
                                    {' · '}Net:{' '}
                                    <strong className={net >= 0 ? 'text-[#84d6c1] font-mono-num' : 'text-[#f29e74] font-mono-num'}>
                                      ₹{net.toLocaleString('en-IN')}
                                    </strong>
                                  </>
                                )}
                              </span>
                            );
                          })()
                        ) : (
                          `Requires ${d.minReputation} Rep & Tier ${d.minShopTierIndex + 1}`
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {unlocked && onOpenBranchStaff && (
                          <button
                            type="button"
                            onClick={() => {
                              onActionFeedback('tap');
                              onOpenBranchStaff(d.id);
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#2a1f16] hover:bg-[#3a2a1d] border border-[#d4963a]/35 text-[#f5d28c] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Hire Staff
                          </button>
                        )}
                        {isCurrent ? (
                          onTravelToDistrict ? (
                            <button
                              type="button"
                              onClick={() => {
                                onTravelToDistrict(d.id);
                                onActionFeedback('bell');
                                onRefresh();
                              }}
                              className="px-3 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] text-[#e1f5f0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Go to Shop
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-[#f5cb78]">Currently Here</span>
                          )
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (onTravelToDistrict) {
                                onTravelToDistrict(d.id);
                              } else {
                                const res = cityWorld.travelToDistrict(d.id);
                                setBanner({ text: res.message, tone: 'ok' });
                              }
                              onActionFeedback('bell');
                              onRefresh();
                            }}
                            className="px-3.5 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] text-[#e1f5f0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Travel Here
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const res = cityWorld.unlockDistrict(d.id, tier.index);
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              setBanner({ text: res.message, tone: res.ok ? 'ok' : 'warn' });
                              onRefresh();
                            }}
                            className="px-3.5 py-1.5 rounded bg-[#d49235] hover:bg-[#e5a548] text-[#170f09] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Unlock Lease (₹{d.unlockCost.toLocaleString('en-IN')})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
