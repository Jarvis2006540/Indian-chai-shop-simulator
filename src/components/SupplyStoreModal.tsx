import React, { useMemo, useState } from 'react';
import type { GameManager } from '../core/Services';
import {
  computeBulkDiscountPct,
  getIngredientsByZone,
  type SupplyChainSystem,
} from '../core/supplyChain';
import type { StorageZone } from '../core/types';

interface SupplyStoreModalProps {
  gameManager: GameManager;
  supplyChain: SupplyChainSystem;
  version: number;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

type SupplyTab = 'grocery' | 'wholesale' | 'orders' | 'report';

const ZONE_LABELS: Record<StorageZone, string> = {
  DryShelf: 'Dry Shelf',
  Refrigerator: 'Refrigerator',
  PackagingRack: 'Packaging Rack',
};

export const SupplyStoreModal: React.FC<SupplyStoreModalProps> = ({
  gameManager,
  supplyChain,
  onClose,
  onActionFeedback,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<SupplyTab>('grocery');
  const [zoneFilter, setZoneFilter] = useState<StorageZone | 'All'>('All');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('sup_pollachi_dairy');
  const [cartByIngredient, setCartByIngredient] = useState<Record<string, number>>({});
  const [statusMessage, setStatusMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const cash = gameManager.economy.getBalance();
  const defs = gameManager.inventory.getIngredientDefinitions();
  const filteredDefs = useMemo(() => getIngredientsByZone(defs, zoneFilter), [defs, zoneFilter]);
  const wholesaleSuppliers = useMemo(
    () => supplyChain.getSuppliers().filter((s) => s.channel === 'Wholesale'),
    [supplyChain],
  );
  const selectedSupplier =
    wholesaleSuppliers.find((s) => s.id === selectedSupplierId) ?? wholesaleSuppliers[0];
  const selectedRel = supplyChain.getSupplierRelationship(selectedSupplier.id);

  const report = supplyChain.getInventoryReport();
  const history = supplyChain.getPurchaseHistory();
  const pendingDeliveries = supplyChain.getPendingDeliveries();

  // Compute live wholesale cart preview
  const cartEntries = useMemo(() => {
    const entries: { ingredientId: string; packs: number }[] = [];
    for (const ingId of selectedSupplier.catalogIngredientIds) {
      const packs = cartByIngredient[ingId] ?? 0;
      if (packs > 0) entries.push({ ingredientId: ingId, packs });
    }
    return entries;
  }, [selectedSupplier, cartByIngredient]);

  const cartSummary = useMemo(() => {
    const totalPacks = cartEntries.reduce((s, e) => s + e.packs, 0);
    const bulkPct = computeBulkDiscountPct(totalPacks, 'Wholesale');
    const totalPct = Math.min(
      0.4,
      selectedSupplier.baseDiscountPct + bulkPct + selectedRel.loyaltyDiscountPct,
    );
    let retailSubtotal = 0;
    let netTotal = 0;
    for (const e of cartEntries) {
      const def = defs.find((d) => d.id === e.ingredientId);
      if (!def) continue;
      const cur = gameManager.inventory.getStock(def.id);
      const inc = supplyChain.getPendingIncomingQty(def.id);
      const qty = Math.min(e.packs * def.packSize, Math.max(0, def.maxCapacity - cur - inc));
      if (qty <= 0) continue;
      const r = Math.round(qty * def.unitCost);
      const n = Math.max(1, Math.round(r * (1 - totalPct)));
      retailSubtotal += r;
      netTotal += n;
    }
    return {
      totalPacks,
      bulkPct,
      totalPct,
      retailSubtotal,
      netTotal,
      saved: Math.max(0, retailSubtotal - netTotal),
    };
  }, [cartEntries, selectedSupplier, selectedRel, defs, gameManager, supplyChain]);

  const handleRetailBuy = (ingredientId: string, packs: number) => {
    const res = supplyChain.placePurchaseOrder('sup_rspuram_mart', [{ ingredientId, packs }]);
    setStatusMessage({ text: res.message, ok: res.ok });
    if (res.ok) onActionFeedback('coin');
    onRefresh();
  };

  const handlePlaceWholesaleOrder = () => {
    if (cartEntries.length === 0) return;
    const res = supplyChain.placePurchaseOrder(selectedSupplier.id, cartEntries);
    setStatusMessage({ text: res.message, ok: res.ok });
    if (res.ok) {
      onActionFeedback('bell');
      setCartByIngredient({});
    }
    onRefresh();
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Inventory, Grocery Store & Wholesale Suppliers"
      data-testid="supply-store-modal"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              Kovai Pantry, Grocery & Wholesale Suppliers
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              Cash: <strong className="text-[#f5cb78] font-mono-num">₹{cash.toLocaleString('en-IN')}</strong>
              {' · '}Stock Asset: <strong className="text-[#f8ecd9] font-mono-num">₹{report.totalStockValue.toLocaleString('en-IN')}</strong>
              {' · '}Day {report.day}
              {pendingDeliveries.length > 0 && (
                <>
                  {' · '}
                  <strong className="text-[#84d6c1]">
                    {pendingDeliveries.length} Delivery In Transit
                  </strong>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#231811] border border-white/10">
              {(
                [
                  ['grocery', 'Grocery & Shelves'],
                  ['wholesale', 'Wholesale Suppliers'],
                  ['orders', `Orders (${history.length})`],
                  ['report', 'Inventory Report'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  data-testid={`supply-tab-${tab}`}
                  onClick={() => {
                    setActiveTab(tab);
                    onActionFeedback('tap');
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tab
                      ? 'bg-[#d49235] text-[#170f09]'
                      : 'text-[#d8c3a5] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Grocery and Supplier Store"
              className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>

        {/* Inline Feedback Strip */}
        {statusMessage && (
          <div
            data-testid="supply-status-banner"
            className={`px-5 py-2 text-xs font-medium border-b flex items-center justify-between gap-2 ${
              statusMessage.ok
                ? 'bg-[#172b26] border-[#5ba395]/35 text-[#d9f5ee]'
                : 'bg-[#311813] border-[#e05a3a]/40 text-[#ffd8cc]'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto chai-scroll p-5 space-y-4">
          {/* TAB 1: GROCERY & PHYSICAL SHELVES */}
          {activeTab === 'grocery' && (
            <>
              {/* Zone Filter & Shortage Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'DryShelf', 'Refrigerator', 'PackagingRack'] as const).map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setZoneFilter(z)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        zoneFilter === z
                          ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/50'
                          : 'bg-[#231811] text-[#cbb394] border border-white/10 hover:text-white'
                      }`}
                    >
                      {z === 'All' ? `All Storage (${defs.length})` : ZONE_LABELS[z]}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#bfa788]">
                  Coimbatore Daily Grocery Mart · Instant Counter Pickup (4% off 4+ packs)
                </span>
              </div>

              {report.alerts.length > 0 && (
                <div
                  className="p-3 rounded-lg border border-[#e05a3a]/40 text-xs flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: '#281510' }}
                >
                  <div className="text-[#ffd6c9]">
                    <strong>{report.alerts.length} Stock / Expiry Alert{report.alerts.length > 1 ? 's' : ''}:</strong>{' '}
                    {report.alerts
                      .slice(0, 3)
                      .map((a) => `${a.displayName} (${a.message})`)
                      .join(' · ')}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('report')}
                    className="text-[#f5cb78] underline cursor-pointer shrink-0"
                  >
                    View Report
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="grocery-product-grid">
                {filteredDefs.map((item) => {
                  const qty = gameManager.inventory.getStock(item.id);
                  const incoming = supplyChain.getPendingIncomingQty(item.id);
                  const pct = Math.min(100, Math.round((qty / item.maxCapacity) * 100));
                  const spaceLeft = Math.max(0, item.maxCapacity - qty - incoming);
                  const q1 = supplyChain.quoteProductOrder('sup_rspuram_mart', item.id, 1);
                  const q4 = supplyChain.quoteProductOrder('sup_rspuram_mart', item.id, 4);
                  const expiryDays = supplyChain.getNearestExpiryDays(item.id);
                  const zone = item.storageZone ?? 'DryShelf';

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-lg border border-white/10 flex flex-col justify-between gap-2.5"
                      style={{ backgroundColor: '#231811' }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#f8ecd9] truncate">
                              {item.displayName}
                            </div>
                            <div className="text-[11px] text-[#f5cb78] truncate">
                              {item.brandName} · <span className="text-[#bda689]">{item.packagingLabel}</span>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#18100c] border border-white/10 text-[#9fd7ca] whitespace-nowrap shrink-0">
                            {ZONE_LABELS[zone]}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono-num text-[#d8c1a1] mt-2">
                          <span>
                            {qty} / {item.maxCapacity} {item.unit}
                            {incoming > 0 && (
                              <span className="text-[#84d6c1]"> (+{incoming} arriving)</span>
                            )}
                          </span>
                          <span className="text-[11px] text-[#b49c7f]">
                            ₹{item.unitCost}/{item.unit.replace(/s$/, '') || 'unit'}
                          </span>
                        </div>

                        <div className="w-full h-1.5 rounded bg-[#120c08] mt-1.5 overflow-hidden">
                          <div
                            className="h-full transition-all duration-200"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct <= 15 ? '#e05a3a' : item.shelfColor,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <span
                          className={`text-[11px] ${
                            expiryDays !== null && expiryDays <= 1
                              ? 'text-[#ffad99] font-semibold'
                              : 'text-[#a79075]'
                          }`}
                        >
                          {expiryDays !== null
                            ? expiryDays <= 7
                              ? `Perishable · ${expiryDays <= 0 ? 'Expires today' : `${expiryDays}d fresh`}`
                              : `Shelf-stable · ${expiryDays}d`
                            : 'Dry / Non-perishable'}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!q1 || q1.quantity <= 0 || !gameManager.economy.canAfford(q1.finalCost)}
                            onClick={() => handleRetailBuy(item.id, 1)}
                            className="px-2.5 py-1.5 rounded text-[11px] font-semibold bg-[#d49235] hover:bg-[#e3a347] disabled:opacity-35 disabled:cursor-not-allowed text-[#170f09] cursor-pointer whitespace-nowrap"
                          >
                            {spaceLeft <= 0
                              ? 'Full'
                              : `+${q1?.quantity ?? item.packSize} (₹${q1?.finalCost ?? 0})`}
                          </button>

                          {spaceLeft > item.packSize && q4 && q4.quantity > item.packSize && (
                            <button
                              type="button"
                              disabled={!gameManager.economy.canAfford(q4.finalCost)}
                              onClick={() => handleRetailBuy(item.id, 4)}
                              className="px-2.5 py-1.5 rounded text-[11px] font-semibold bg-[#1e3d37] hover:bg-[#275149] border border-[#5ba395]/40 disabled:opacity-35 disabled:cursor-not-allowed text-[#e1f5f0] cursor-pointer whitespace-nowrap"
                            >
                              Bulk +{q4.quantity} (₹{q4.finalCost})
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: WHOLESALE SUPPLIERS & PURCHASE ORDERS */}
          {activeTab === 'wholesale' && (
            <div className="space-y-4">
              {/* Supplier Selector Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {wholesaleSuppliers.map((sup) => {
                  const rel = supplyChain.getSupplierRelationship(sup.id);
                  const active = sup.id === selectedSupplier.id;
                  return (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => {
                        setSelectedSupplierId(sup.id);
                        setCartByIngredient({});
                        onActionFeedback('tap');
                      }}
                      className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d4963a] bg-[#2a1d14]'
                          : 'border-white/10 bg-[#221710] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#f8ecd9] truncate">{sup.name}</span>
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#18332d] text-[#84d6c1] shrink-0">
                          {rel.tier}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#bda689] mt-1 leading-snug">{sup.tagline}</p>
                      <div className="flex items-center justify-between text-[11px] font-mono-num text-[#f5cb78] mt-2.5">
                        <span>-{Math.round((sup.baseDiscountPct + rel.loyaltyDiscountPct) * 100)}% Base+VIP</span>
                        <span>{sup.vehicleLabel} · {sup.deliverySeconds}s</span>
                      </div>
                      <div className="w-full h-1 rounded bg-[#120c08] mt-1.5 overflow-hidden">
                        <div
                          className="h-full bg-[#59b89c]"
                          style={{ width: `${rel.affinity}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Supplier Catalog & Cart */}
              <div
                className="p-4 rounded-lg border border-white/10 space-y-3"
                style={{ backgroundColor: '#211710' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-[#f8ecd9]">{selectedSupplier.name}</h3>
                    <p className="text-[11px] text-[#c7ae8e]">
                      Relationship: <strong className="text-[#84d6c1]">{selectedRel.tier}</strong> ({selectedRel.affinity}/100 affinity · {selectedRel.ordersPlaced} orders) · Bulk Tiers: 3+ packs (-6%), 5+ packs (-12%)
                    </p>
                  </div>
                  <div className="text-xs font-mono-num text-[#f5cb78]">
                    Active Discount: {Math.round(cartSummary.totalPct * 100)}% OFF
                  </div>
                </div>

                <div className="space-y-2.5">
                  {selectedSupplier.catalogIngredientIds.map((ingId) => {
                    const def = defs.find((d) => d.id === ingId);
                    if (!def) return null;
                    const cur = gameManager.inventory.getStock(def.id);
                    const inc = supplyChain.getPendingIncomingQty(def.id);
                    const space = Math.max(0, def.maxCapacity - cur - inc);
                    const maxPacks = Math.max(0, Math.ceil(space / def.packSize));
                    const packs = cartByIngredient[def.id] ?? 0;
                    const retailPackCost = Math.round(def.packSize * def.unitCost);
                    const netPackCost = Math.max(
                      1,
                      Math.round(retailPackCost * (1 - Math.max(selectedSupplier.baseDiscountPct + selectedRel.loyaltyDiscountPct, cartSummary.totalPct))),
                    );

                    return (
                      <div
                        key={def.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-white/10"
                        style={{ backgroundColor: '#1a120d' }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9] truncate">
                            {def.displayName}{' '}
                            <span className="text-[11px] font-normal text-[#f5cb78]">
                              ({def.brandName})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#a79075]">
                            Stock: {cur}/{def.maxCapacity} {def.unit}
                            {inc > 0 ? ` (+${inc} in transit)` : ''} · Pack: {def.packSize} {def.unit} ·{' '}
                            <span className="line-through opacity-60">₹{retailPackCost}</span>{' '}
                            <strong className="text-[#84d6c1]">₹{netPackCost}/pack</strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={packs <= 0}
                            onClick={() =>
                              setCartByIngredient((prev) => ({
                                ...prev,
                                [def.id]: Math.max(0, (prev[def.id] ?? 0) - 1),
                              }))
                            }
                            aria-label={`Decrease ${def.displayName} packs`}
                            className="w-7 h-7 rounded bg-[#2b1e15] hover:bg-[#3a291d] disabled:opacity-35 text-sm font-bold text-[#f8ecd9] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-12 text-center text-xs font-mono-num text-[#f8ecd9]">
                            {packs} pk
                          </span>
                          <button
                            type="button"
                            disabled={packs >= maxPacks || space <= 0}
                            onClick={() =>
                              setCartByIngredient((prev) => ({
                                ...prev,
                                [def.id]: Math.min(maxPacks, (prev[def.id] ?? 0) + 1),
                              }))
                            }
                            aria-label={`Increase ${def.displayName} packs`}
                            className="w-7 h-7 rounded bg-[#2b1e15] hover:bg-[#3a291d] disabled:opacity-35 text-sm font-bold text-[#f8ecd9] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Wholesale Checkout Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                  <div className="text-xs text-[#d6be9e] space-y-0.5">
                    <div>
                      Cart: <strong className="font-mono-num text-[#f8ecd9]">{cartSummary.totalPacks} packs</strong>
                      {' · '}Retail <span className="font-mono-num line-through opacity-70">₹{cartSummary.retailSubtotal}</span>
                      {' · '}Payable <strong className="font-mono-num text-[#f5cb78]">₹{cartSummary.netTotal}</strong>
                    </div>
                    <div className="text-[11px] text-[#84d6c1]">
                      Total Wholesale + Bulk + Loyalty Savings: ₹{cartSummary.saved} · Delivered by {selectedSupplier.vehicleLabel}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="place-wholesale-order-btn"
                    disabled={cartSummary.netTotal <= 0 || !gameManager.economy.canAfford(cartSummary.netTotal)}
                    onClick={handlePlaceWholesaleOrder}
                    className="px-4 py-2.5 rounded-lg bg-[#d49235] hover:bg-[#e3a347] disabled:opacity-40 disabled:cursor-not-allowed text-[#170f09] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Place Purchase Order (₹{cartSummary.netTotal})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PURCHASE ORDERS & LIVE DELIVERIES */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {pendingDeliveries.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#84d6c1]">Active Delivery Vehicles En Route</h3>
                  {pendingDeliveries.map((ord) => {
                    const pct =
                      ord.etaTotalSeconds > 0
                        ? Math.round(((ord.etaTotalSeconds - ord.etaRemainingSeconds) / ord.etaTotalSeconds) * 100)
                        : 100;
                    return (
                      <div
                        key={ord.orderId}
                        className="p-3.5 rounded-lg border border-[#5ba395]/45 space-y-2"
                        style={{ backgroundColor: '#162723' }}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#e1f5f0]">
                            {ord.orderId} · {ord.vehicleLabel} ({ord.supplierName})
                          </span>
                          <span className="font-mono-num text-[#f5cb78]">
                            ETA {Math.ceil(ord.etaRemainingSeconds)}s
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-[#0e1b18] overflow-hidden">
                          <div className="h-full bg-[#59b89c] transition-all duration-200" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[#d6bc98] mb-2">Purchase Order History</h3>
                {history.length === 0 ? (
                  <p className="text-xs text-[#9c876e] py-4">
                    No purchase orders placed yet. Buy urgent supplies from Coimbatore Grocery or dispatch a discounted Wholesale Purchase Order.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                    {history.map((ord) => (
                      <div
                        key={ord.orderId}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        style={{ backgroundColor: '#211710' }}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#f8ecd9]">
                            {ord.orderId} · {ord.supplierName}{' '}
                            <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#18100c] text-[#f5cb78]">
                              {ord.channel}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#bda689] mt-0.5 truncate">
                            Day {ord.dayPlaced} · {ord.timePlaced} ·{' '}
                            {ord.items.map((i) => `${i.quantity} ${i.unit} ${i.displayName}`).join(', ')}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono-num">
                          <div className="font-semibold text-[#f5cb78]">-₹{ord.totalPaid}</div>
                          <div className="text-[10px] text-[#84d6c1]">
                            {ord.status === 'Delivered' ? 'Delivered' : `In Transit (${Math.ceil(ord.etaRemainingSeconds)}s)`}
                            {ord.discountSaved > 0 ? ` · Saved ₹${ord.discountSaved}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: INVENTORY & STORAGE CAPACITY REPORT */}
          {activeTab === 'report' && (
            <div className="space-y-4" data-testid="inventory-report-panel">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Stock Asset Value</div>
                  <div className="text-base font-bold text-[#f8ecd9] font-mono-num mt-0.5">
                    ₹{report.totalStockValue.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Procurement Spend</div>
                  <div className="text-base font-bold text-[#f5cb78] font-mono-num mt-0.5">
                    ₹{report.totalProcurementSpend.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Discounts Saved</div>
                  <div className="text-base font-bold text-[#84d6c1] font-mono-num mt-0.5">
                    ₹{report.totalDiscountSaved.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Used Today</div>
                  <div className="text-base font-bold text-[#e8d5b8] font-mono-num mt-0.5">
                    {report.consumedUnitsToday} units
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Spoilage Loss</div>
                  <div className="text-base font-bold text-[#f28a74] font-mono-num mt-0.5">
                    ₹{report.spoiledValueLoss}
                  </div>
                </div>
              </div>

              {/* Physical Storage Zone Utilization */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#d6bc98]">
                  Physical Storage Capacity (Shelves, Refrigerator & Packaging Rack)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {report.zones.map((z) => {
                    const pct = Math.round(z.usedRatio * 100);
                    return (
                      <div
                        key={z.zone}
                        className="p-3.5 rounded-lg border border-white/10 space-y-2"
                        style={{ backgroundColor: '#231811' }}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#f8ecd9]">{z.label}</span>
                          <span className="font-mono-num text-[#f5cb78]">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-[#120c08] overflow-hidden">
                          <div
                            className="h-full bg-[#d49235]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#bda689]">
                          <span>{z.itemCount} SKUs · ₹{z.totalValue}</span>
                          <span className={z.lowCount > 0 ? 'text-[#ffad99]' : 'text-[#84d6c1]'}>
                            {z.lowCount > 0 ? `${z.lowCount} low` : 'Healthy'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Shortage & Expiry Alert List */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#d6bc98]">
                  Shortage & Perishable Expiry Alerts ({report.alerts.length})
                </h3>
                {report.alerts.length === 0 ? (
                  <p className="text-xs text-[#84d6c1] py-2">
                    All dry shelves, chilled dairy refrigerator items, and packaging racks are well stocked and fresh.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                    {report.alerts.map((a) => (
                      <div
                        key={`${a.ingredientId}-${a.severity}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                        style={{ backgroundColor: '#211710' }}
                      >
                        <div>
                          <span className="font-semibold text-[#f8ecd9]">{a.displayName}</span>{' '}
                          <span className="text-[#bda689]">({a.brandName} · {ZONE_LABELS[a.storageZone]})</span>
                        </div>
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            a.severity === 'critical'
                              ? 'text-[#f2785c]'
                              : a.severity === 'expiring'
                                ? 'text-[#ffb870]'
                                : 'text-[#f5cb78]'
                          }`}
                        >
                          {a.message}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
