import React, { useState } from 'react';
import type { ConstructionSystem } from '../core/construction';
import type { OnlineDeliverySystem } from '../core/onlineDelivery';
import type { GameManager } from '../core/Services';

interface OnlineOrdersModalProps {
  gameManager: GameManager;
  onlineDelivery: OnlineDeliverySystem;
  construction: ConstructionSystem;
  version: number;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

type DeliveryTab = 'orders' | 'riders' | 'zone';

export const OnlineOrdersModal: React.FC<OnlineOrdersModalProps> = ({
  gameManager,
  onlineDelivery,
  construction,
  version: _version,
  onClose,
  onActionFeedback,
  onRefresh,
}) => {
  const [tab, setTab] = useState<DeliveryTab>('orders');
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const orders = onlineDelivery.getOrders();
  const riders = onlineDelivery.getRiders();
  const candidates = onlineDelivery.getRecruitCandidates();
  const stats = onlineDelivery.getStats();
  const bonuses = construction.getGameplayBonuses();
  const cash = gameManager.economy.getBalance();
  const cupsInStock = gameManager.inventory.getStock('clay_kulhad');

  const flash = (text: string, tone: 'ok' | 'warn') => setBanner({ text, tone });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="KovaiBite Express Online Orders & Delivery"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              KovaiBite Express — Online Orders & Delivery
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Completed: <strong className="text-[#84d6c1] font-mono-num">{stats.completedCount}</strong> · Rating:{' '}
              <strong className="text-[#f5cb78] font-mono-num">{stats.averageRating.toFixed(1)}★</strong> · Riders:{' '}
              <strong className="text-[#84d6c1] font-mono-num">{riders.length}</strong> · Packaging Cups:{' '}
              <strong className="text-[#f5cb78] font-mono-num">{Math.floor(cupsInStock)}</strong> · Cash:{' '}
              <strong className="text-[#f5cb78] font-mono-num">₹{cash.toLocaleString('en-IN')}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const ord = onlineDelivery.spawnIncomingOrder();
                onActionFeedback('bell');
                flash(`New KovaiBite order ${ord.id}: ${ord.quantity}x ${ord.recipeName} for ${ord.destination.name}`, 'ok');
                onRefresh();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#1e3d37] hover:bg-[#28524a] border border-[#5ba395]/40 text-xs font-semibold text-[#e1f5f0] cursor-pointer whitespace-nowrap"
            >
              + Pull New Online Order
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close KovaiBite Delivery App"
              className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#150e0a]">
          {(
            [
              ['orders', `Order Queue (${onlineDelivery.getActiveOrderCount()} active)`],
              ['riders', `Delivery Riders (${riders.length} hired)`],
              ['zone', 'Local Delivery Zone & P&L'],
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

        <div className="p-5 overflow-y-auto chai-scroll space-y-4">
          {tab === 'orders' && (
            <>
              {orders.length === 0 ? (
                <div className="p-6 rounded-lg border border-white/10 bg-[#221710] text-center space-y-2">
                  <div className="text-sm font-semibold text-[#f8ecd9]">Waiting for KovaiBite Express Orders</div>
                  <p className="text-xs text-[#bfa788]">
                    Orders arrive automatically while your shop is open, or click &ldquo;+ Pull New Online Order&rdquo; above to accept a parcel right away.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="p-4 rounded-lg border border-white/10 bg-[#221710] flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono-num font-bold text-[#f5cb78]">{o.id}</span>
                          <span className="text-sm font-semibold text-[#f8ecd9]">
                            {o.quantity}× {o.recipeName}
                          </span>
                          <span className="text-xs text-[#9ec4ba]">· {o.customerName}</span>
                          <span className="text-xs font-semibold text-[#84d6c1]">[{o.status}]</span>
                        </div>
                        <div className="text-xs text-[#cbb394]">
                          Destination: <strong className="text-[#f2e2cb]">{o.destination.name}</strong> ({o.destination.distanceMeters}m · {o.destination.landmark})
                        </div>
                        <div className="text-[11px] font-mono-num text-[#bfa788]">
                          Items ₹{o.itemSubtotal} + Delivery Fee ₹{o.deliveryFee} − App Fee ₹{o.platformCommission} ={' '}
                          <strong className="text-[#84d6c1]">Net ₹{o.netPayout}</strong> · Pack ₹{o.packagingCost} · Timer:{' '}
                          {Math.ceil(o.timeRemainingSeconds)}s
                          {o.assignedRiderName ? ` · Rider: ${o.assignedRiderName}` : ''}
                          {o.ratingStars ? ` · Rated ${o.ratingStars.toFixed(1)}★` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {o.status === 'Incoming' && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onlineDelivery.acceptAndPrepareOrder(
                                o.id,
                                bonuses.drinkQualityBonus,
                                bonuses.cookSpeedMultiplier,
                              );
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#d49235] hover:bg-[#e5a548] text-[#170f09] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Accept & Pack (Uses Stock)
                          </button>
                        )}
                        {o.status === 'Preparing' && (
                          <span className="text-xs font-mono-num text-[#f5cb78]">
                            Brewing & Packing ({Math.ceil(o.prepSecondsRemaining)}s)...
                          </span>
                        )}
                        {o.status === 'PackedReady' && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onlineDelivery.dispatchOrderToRider(o.id);
                              onActionFeedback(res.ok ? 'bell' : 'tap');
                              flash(res.message, res.ok ? 'ok' : 'warn');
                              onRefresh();
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#1e3d37] hover:bg-[#28524a] text-[#e1f5f0] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Dispatch Rider
                          </button>
                        )}
                        {o.status === 'OutForDelivery' && (
                          <span className="text-xs font-semibold text-[#84d6c1]">Rider En Route</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'riders' && (
            <div className="space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Active Delivery Riders ({riders.length})
                </h3>
                {riders.length === 0 ? (
                  <div className="p-4 rounded-lg border border-white/10 bg-[#221710] text-xs text-[#bfa788]">
                    Recruit a rider below so packed KovaiBite orders automatically leave your storefront on a 3D delivery scooter!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {riders.map((r) => (
                      <div key={r.id} className="p-4 rounded-lg border border-white/10 bg-[#221710] space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-sm font-semibold text-[#f8ecd9]">{r.name}</div>
                            <div className="text-xs text-[#9ec4ba]">{r.vehicleLabel}</div>
                          </div>
                          <span className="text-xs font-semibold text-[#f5cb78]">{r.status}</span>
                        </div>
                        <div className="text-[11px] font-mono-num text-[#cbb394]">
                          Speed {r.speedMultiplier}x · ₹{r.perDeliveryWage}/trip · {r.deliveriesCompleted} trips · {r.averageRating.toFixed(1)}★
                        </div>
                        {r.status !== 'Available' && (
                          <div className="h-1.5 rounded bg-black/50 overflow-hidden">
                            <div
                              className="h-full bg-[#58c99d]"
                              style={{ width: `${Math.round(r.progress01 * 100)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Recruit KovaiBite Delivery Riders ({candidates.length} available)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {candidates.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-lg border border-white/10 bg-[#221710] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-[#f8ecd9]">{c.name}</div>
                        <div className="text-xs text-[#84d6c1]">{c.vehicleLabel}</div>
                        <p className="text-xs text-[#cbb394]">{c.bio}</p>
                        <div className="text-[11px] font-mono-num text-[#bfa788]">
                          Speed {c.speedMultiplier}x · ₹{c.perDeliveryWage}/delivery
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={cash < c.hiringFee}
                        onClick={() => {
                          const res = onlineDelivery.recruitRider(c.id);
                          onActionFeedback(res.ok ? 'bell' : 'tap');
                          flash(res.message, res.ok ? 'ok' : 'warn');
                          onRefresh();
                        }}
                        className="w-full py-2 rounded-lg bg-[#d49235] hover:bg-[#e5a548] disabled:opacity-40 text-[#170f09] text-xs font-bold cursor-pointer"
                      >
                        Recruit Rider (₹{c.hiringFee})
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'zone' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-lg border border-white/10 bg-[#221710]">
                  <div className="text-xs text-[#bfa788]">Online Delivery Revenue</div>
                  <div className="text-xl font-bold font-mono-num text-[#84d6c1] mt-1">
                    ₹{stats.totalRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-white/10 bg-[#221710]">
                  <div className="text-xs text-[#bfa788]">Rider & Packaging Expenses</div>
                  <div className="text-xl font-bold font-mono-num text-[#f29e74] mt-1">
                    ₹{stats.totalExpenses.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-white/10 bg-[#221710]">
                  <div className="text-xs text-[#bfa788]">Delivery Net Profit</div>
                  <div className="text-xl font-bold font-mono-num text-[#f5cb78] mt-1">
                    ₹{(stats.totalRevenue - stats.totalExpenses).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Compact Local Delivery Zone (Surrounding Your Shop · 55m – 185m)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {onlineDelivery.getDestinations().map((d) => (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-lg border border-white/10 bg-[#221710] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#f8ecd9]">{d.name}</div>
                        <div className="text-xs text-[#cbb394]">{d.landmark}</div>
                      </div>
                      <div className="text-right font-mono-num text-xs">
                        <div className="text-[#84d6c1]">{d.distanceMeters}m · {d.travelSeconds}s</div>
                        <div className="text-[#f5cb78]">Fee ₹{d.baseDeliveryFee}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
