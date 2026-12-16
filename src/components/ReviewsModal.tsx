import React, { useState } from 'react';
import type { ReputationSystem } from '../core/reputation';

interface ReviewsModalProps {
  reputation: ReputationSystem;
  version: number;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

type ReviewTab = 'dashboard' | 'loyalty' | 'events';

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  reputation,
  version: _version,
  onClose,
  onActionFeedback,
  onRefresh,
}) => {
  const [tab, setTab] = useState<ReviewTab>('dashboard');
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const dash = reputation.getDashboardSnapshot();

  const factorRows: { label: string; score: number }[] = [
    { label: 'Tea Taste', score: dash.factorAverages.teaTaste },
    { label: 'Recipe Quality', score: dash.factorAverages.recipeQuality },
    { label: 'Price Fairness', score: dash.factorAverages.priceFairness },
    { label: 'Waiting Time', score: dash.factorAverages.waitingTime },
    { label: 'Shop Cleanliness', score: dash.factorAverages.cleanliness },
    { label: 'Staff Behaviour', score: dash.factorAverages.staffBehaviour },
    { label: 'Seating Comfort', score: dash.factorAverages.seatingComfort },
    { label: 'Order Accuracy', score: dash.factorAverages.orderAccuracy },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Customer Reviews & Shop Reputation"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              Customer Reviews & Business Reputation
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Reputation: <strong className="text-[#84d6c1] font-mono-num">{dash.overallReputation}/100</strong> · Rating:{' '}
              <strong className="text-[#f5cb78] font-mono-num">{dash.averageStars.toFixed(1)}★</strong> ({dash.totalReviews}{' '}
              verified orders) · Traffic Boost:{' '}
              <strong className="text-[#84d6c1] font-mono-num">{dash.trafficMultiplier.toFixed(2)}x</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Reviews Dashboard"
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#150e0a]">
          {(
            [
              ['dashboard', `Daily Review Dashboard (${dash.totalReviews})`],
              ['loyalty', `Regulars & VIP Tiers (${dash.loyalCustomers.length})`],
              ['events', `Complaints & Achievements (${dash.negativeEvents.filter((e) => !e.resolved).length})`],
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

        <div className="p-5 overflow-y-auto chai-scroll space-y-5">
          {tab === 'dashboard' && (
            <>
              {/* 8 Evaluated Factors Grid */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  8 Live Experience Factors (Derived from Real Completed Orders)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {factorRows.map((row) => (
                    <div
                      key={row.label}
                      className="p-3 rounded-lg border border-white/10 bg-[#221710] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#cbb394]">{row.label}</span>
                        <span className="font-mono-num font-bold text-[#f5cb78]">
                          {row.score.toFixed(1)}★
                        </span>
                      </div>
                      <div className="h-1.5 rounded bg-black/50 overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${Math.round((row.score / 5) * 100)}%`,
                            backgroundColor: row.score >= 4.0 ? '#58c99d' : row.score >= 3.0 ? '#e0a448' : '#e05a3a',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Recent Verified Written Reviews */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Recent Customer Reviews ({dash.recentReviews.length})
                </h3>
                {dash.recentReviews.length === 0 ? (
                  <div className="p-5 rounded-lg border border-white/10 bg-[#221710] text-xs text-[#bfa788]">
                    Serve your first customer at the counter or complete a KovaiBite delivery order to receive verified, gameplay-derived reviews here.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {dash.recentReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3.5 rounded-lg border border-white/10 bg-[#221710] space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-[#f8ecd9]">
                            {rev.headline} · <span className="text-[#f5cb78] font-mono-num">{rev.overallStars.toFixed(1)}★</span>
                          </div>
                          <div className="text-[11px] text-[#9ec4ba]">
                            {rev.customerName} · {rev.recipeName} · {rev.channel === 'OnlineDelivery' ? 'KovaiBite' : 'Shop'} · Day {rev.day} {rev.timestamp}
                          </div>
                        </div>
                        <p className="text-xs text-[#d6be9e] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                        <div className="text-[11px] text-[#a79075]">
                          Served by {rev.servedBy} · Taste {rev.factors.teaTaste}★ · Price {rev.factors.priceFairness}★ · Cleanliness {rev.factors.cleanliness}★ · Accuracy {rev.factors.orderAccuracy}★
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'loyalty' && (
            <div className="space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Unlockable Premium Customer Segments
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {dash.premiumCustomers.map((pc) => (
                    <div
                      key={pc.id}
                      className={`p-4 rounded-lg border space-y-1.5 ${
                        pc.unlocked
                          ? 'border-[#5ba395]/50 bg-[#152823]'
                          : 'border-white/10 bg-[#221710]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-[#f8ecd9]">{pc.title}</div>
                        <span className={`text-[11px] font-semibold ${pc.unlocked ? 'text-[#84d6c1]' : 'text-[#d4963a]'}`}>
                          {pc.unlocked ? 'Unlocked' : `${pc.minReputation} Rep`}
                        </span>
                      </div>
                      <p className="text-xs text-[#cbb394]">{pc.description}</p>
                      <div className="text-[11px] font-mono-num text-[#f5cb78]">
                        Tips {pc.tipMultiplier}x · Min {pc.minStarAverage}★
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Regular Customer Loyalty Ledger
                </h3>
                {dash.loyalCustomers.length === 0 ? (
                  <div className="p-4 rounded-lg border border-white/10 bg-[#221710] text-xs text-[#bfa788]">
                    Repeat guests automatically build loyalty tiers (Regular → Loyal Patron → Chai VIP) with automatic bonus tips.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {dash.loyalCustomers.map((c) => (
                      <div
                        key={c.customerName}
                        className="p-3.5 rounded-lg border border-white/10 bg-[#221710] flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f8ecd9]">{c.customerName}</div>
                          <div className="text-[11px] text-[#cbb394]">
                            {c.tier} · {c.visits} visits · Favorite: {c.favoriteDrink}
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="text-xs font-bold text-[#f5cb78]">{c.avgRatingGiven.toFixed(1)}★</div>
                          <div className="text-[11px] text-[#84d6c1]">+₹{c.bonusTipRupees} loyalty tip</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Negative Feedback Incidents & Service Recovery
                </h3>
                {dash.negativeEvents.length === 0 ? (
                  <div className="p-4 rounded-lg border border-[#5ba395]/30 bg-[#152823] text-xs text-[#b4f0e1]">
                    Zero negative feedback incidents! Keep prices fair, tables spotless, and orders accurate.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dash.negativeEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-lg border border-white/10 bg-[#221710] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[#f8ecd9]">
                            {ev.category} Complaint · {ev.customerName} (Day {ev.day} {ev.timestamp})
                          </div>
                          <div className="text-xs text-[#d6be9e]">{ev.summary}</div>
                        </div>
                        <button
                          type="button"
                          disabled={ev.resolved}
                          onClick={() => {
                            const res = reputation.resolveNegativeEvent(ev.id);
                            onActionFeedback(res.ok ? 'bell' : 'tap');
                            setBanner({ text: res.message, tone: res.ok ? 'ok' : 'warn' });
                            onRefresh();
                          }}
                          className="px-3 py-1.5 rounded bg-[#1e3d37] hover:bg-[#28524a] disabled:opacity-45 text-xs font-semibold text-[#e1f5f0] cursor-pointer whitespace-nowrap"
                        >
                          {ev.resolved ? 'Resolved (+3 Rep)' : `Send Apology Voucher (₹${ev.recoveryCost})`}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#f5cb78]">
                  Reputation Achievements
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {dash.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-lg border flex items-center justify-between gap-2 ${
                        ach.unlocked
                          ? 'border-[#5ba395]/50 bg-[#152823]'
                          : 'border-white/10 bg-[#221710]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#f8ecd9]">{ach.title}</div>
                        <div className="text-xs text-[#cbb394]">{ach.description}</div>
                      </div>
                      <div className="text-right font-mono-num shrink-0">
                        <div className={`text-xs font-bold ${ach.unlocked ? 'text-[#84d6c1]' : 'text-[#f5cb78]'}`}>
                          {ach.unlocked ? 'Claimed' : `+₹${ach.rewardCash}`}
                        </div>
                        <div className="text-[11px] text-[#bfa788]">+{ach.rewardXp} XP</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
