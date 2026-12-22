import React, { useState } from 'react';
import type { OtherShopId, OtherShopsSystem } from '../core/otherShops';
import type { GameManager } from '../core/Services';

interface OtherShopModalProps {
  shopId: OtherShopId;
  otherShops: OtherShopsSystem;
  gameManager: GameManager;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

export const OtherShopModal: React.FC<OtherShopModalProps> = ({
  shopId,
  otherShops,
  gameManager,
  onClose,
  onActionFeedback,
  onRefresh,
}) => {
  const [banner, setBanner] = useState<{ text: string; ok: boolean } | null>(null);

  const def = otherShops.getShopDefinition(shopId);
  const st = otherShops.getShopState(shopId);
  if (!def || !st) return null;

  const cash = gameManager.economy.getBalance();
  const needs = gameManager.getPlayerNeeds();
  const menu = def.consumableMenu ?? [];
  const isOpen = otherShops.isShopOpen(shopId);
  const scheduleLabel = otherShops.getScheduleLabel(shopId);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${def.shopName} — ${def.ownerName}`}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider font-semibold text-[#7ecbb9]">
              <span>{def.categoryLabel} · Coimbatore Hours {scheduleLabel}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  isOpen
                    ? 'bg-[#1a493e] text-[#9ff0db] border border-[#5ba395]/40'
                    : 'bg-[#4f2018] text-[#ffcabd] border border-[#e05a3a]/40'
                }`}
              >
                {isOpen ? 'Open Now' : 'Closed'}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9] mt-0.5">
              {def.shopName}
            </h2>
            <p className="text-xs text-[#cbb394] mt-0.5">
              Owner: <strong className="text-[#f5cb78]">{def.ownerName}</strong> ({def.ownerTitle}) ·{' '}
              Today: <strong className="text-[#e6f3ef]">{st.salesToday} sales</strong> (₹
              {st.revenueToday.toLocaleString('en-IN')})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="px-5 py-3 bg-[#241912] border-b border-white/10 text-xs text-[#f2dfc4] italic">
          “{def.greetingLine}”
        </div>

        {/* Live Character Hunger & Drinking Water Status Strip */}
        <div className="px-5 py-2.5 bg-[#1f150f] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 flex-1 min-w-[220px]">
            <div className="flex items-center gap-2 flex-1 max-w-[175px]">
              <span className="text-[11px] font-semibold text-[#f3ba56] whitespace-nowrap">Hunger</span>
              <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${needs.hunger}%`,
                    backgroundColor: needs.hunger < 25 ? '#e05a3a' : '#e6a038',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono-num text-[#f8ecd9]">{needs.hunger}%</span>
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-[175px]">
              <span className="text-[11px] font-semibold text-[#6bd0e8] whitespace-nowrap">Water</span>
              <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${needs.hydration}%`,
                    backgroundColor: needs.hydration < 25 ? '#e05a3a' : '#40b8d8',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono-num text-[#f8ecd9]">{needs.hydration}%</span>
            </div>
          </div>
          <span className="font-mono-num text-xs text-[#f5cb78]">
            Cash: ₹{Math.round(cash).toLocaleString('en-IN')}
          </span>
        </div>

        {banner && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b ${
              banner.ok
                ? 'bg-[#162d28] text-[#b4f0e1] border-[#5ba395]/30'
                : 'bg-[#361912] text-[#ffd4c7] border-[#e05a3a]/40'
            }`}
          >
            {banner.text}
          </div>
        )}

        <div className="p-5 overflow-y-auto chai-scroll space-y-4">
          {menu.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-[#f5cb78]">
                  Eat & Drink Here (Restores Hunger & Drinking Water)
                </span>
                <span className="text-[11px] text-[#cbb394]">{needs.statusLabel}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {menu.map((item) => {
                  const canAfford = cash >= item.priceRs;
                  const alreadyFull =
                    (item.hungerRestore > 0 ? needs.hunger >= 100 : true) &&
                    (item.hydrationRestore > 0 ? needs.hydration >= 100 : true);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg border border-[#d4963a]/25 bg-[#251912]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f8ecd9] truncate">
                          {item.kind === 'drink' ? '💧 ' : '🍽️ '}
                          {item.label}
                        </div>
                        <div className="text-[10.5px] text-[#cbb394] truncate">{item.description}</div>
                        <div className="text-[10px] font-mono-num text-[#8de0cb] mt-0.5">
                          {item.hungerRestore > 0 ? `+${item.hungerRestore}% Hunger ` : ''}
                          {item.hydrationRestore > 0 ? `+${item.hydrationRestore}% Water` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || alreadyFull}
                        onClick={() => {
                          const res = otherShops.eatOrDrinkAtShop(shopId, item.id);
                          onActionFeedback(res.ok ? 'coin' : 'tap');
                          setBanner({ text: res.message, ok: res.ok });
                          onRefresh();
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shrink-0 ${
                          !canAfford || alreadyFull
                            ? 'bg-[#2a211c] text-[#7e7062] border border-white/5 cursor-not-allowed'
                            : item.kind === 'drink'
                              ? 'bg-[#17485c] hover:bg-[#1e5c75] text-[#e6f9ff] border border-[#5cc5e6]/45'
                              : 'bg-[#5c3616] hover:bg-[#73441d] text-[#fff1d9] border border-[#e09d46]/45'
                        }`}
                      >
                        {alreadyFull ? 'Full' : `${item.kind === 'drink' ? 'Drink' : 'Eat'} ₹${item.priceRs}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#cbb394]">
              <span>Buy Shop Stock & Bulk Ingredients from {def.ownerName}:</span>
            </div>

            {def.tradeItems.map((item) => {
              const curStock = gameManager.inventory.getStock(item.ingredientId);
              const canAfford = cash >= item.priceRs;
              return (
                <div
                  key={item.ingredientId}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-white/10 bg-[#221710]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#f8ecd9]">{item.label}</div>
                    <div className="text-xs text-[#cbb394]">
                      {item.unitLabel} (+{item.packQty} units) · Your stock:{' '}
                      <span className="font-mono-num text-[#9ec4ba]">{Math.round(curStock)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const res = otherShops.buyFromOtherShop(shopId, item.ingredientId);
                      onActionFeedback(res.ok ? 'coin' : 'tap');
                      setBanner({ text: res.message, ok: res.ok });
                      onRefresh();
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                      canAfford
                        ? 'bg-[#1e463d] hover:bg-[#275c50] text-[#e8fbf6] border border-[#5ba395]/45'
                        : 'bg-[#2a211c] text-[#7e7062] border border-white/5 cursor-not-allowed'
                    }`}
                  >
                    Buy ₹{item.priceRs}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
