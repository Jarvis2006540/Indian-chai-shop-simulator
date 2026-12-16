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
            <div className="text-[11px] uppercase tracking-wider font-semibold text-[#7ecbb9]">
              {def.categoryLabel} · Live Neighborhood Shop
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

        <div className="p-5 overflow-y-auto chai-scroll space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#cbb394] mb-1">
            <span>Buy fresh supplies directly from {def.ownerName}:</span>
            <span className="font-mono-num text-[#f5cb78]">
              Your Cash: ₹{Math.round(cash).toLocaleString('en-IN')}
            </span>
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
  );
};
