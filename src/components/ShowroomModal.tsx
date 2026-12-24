import React, { useMemo, useState } from 'react';
import {
  SHOWROOM_CAR_CATALOG,
  computeShowroomPayAmount,
  type ShowroomCarCatalogEntry,
  type ShowroomCarKind,
} from '../core/showroomSystem';
import type { DrivableVehicleState } from '../core/vehicles';

interface ShowroomModalProps {
  open: boolean;
  cashBalance: number;
  eligibleOldVehicles: readonly DrivableVehicleState[];
  onBuyCar: (kind: ShowroomCarKind, tradeInVehicleId: string | null) => void;
  onClose: () => void;
}

export const ShowroomModal: React.FC<ShowroomModalProps> = ({
  open,
  cashBalance,
  eligibleOldVehicles,
  onBuyCar,
  onClose,
}) => {
  const [selectedKind, setSelectedKind] = useState<ShowroomCarKind>('swift');
  const [tradeInId, setTradeInId] = useState<string>('');

  const effectiveTradeInId = useMemo(() => {
    if (!tradeInId) return null;
    return eligibleOldVehicles.some((v) => v.id === tradeInId) ? tradeInId : null;
  }, [eligibleOldVehicles, tradeInId]);

  if (!open) return null;

  const selectedCar: ShowroomCarCatalogEntry =
    SHOWROOM_CAR_CATALOG.find((c) => c.kind === selectedKind) ?? SHOWROOM_CAR_CATALOG[0];
  const usingExchange = effectiveTradeInId !== null;
  const finalPay = computeShowroomPayAmount(selectedCar, usingExchange);
  const canAfford = cashBalance >= finalPay;
  const tradedVehicle = usingExchange
    ? eligibleOldVehicles.find((v) => v.id === effectiveTradeInId) ?? null
    : null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Maruti Suzuki Car Showroom" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 820, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Maruti Suzuki Arena &amp; Partner Motors · Kovai Nagar</div>
            <h2>New Car Sales &amp; 50% Old-Car Exchange Counter</h2>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close Showroom">
            ✕
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            margin: '12px 0',
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.72)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Available Wallet Cash</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#86efac' }}>
              ₹{cashBalance.toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 230 }}>
            <label
              htmlFor="showroom-tradein-select"
              style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#fde047', marginBottom: 4 }}
            >
              Exchange Old Vehicle for 50% Half-Price Discount
            </label>
            <select
              id="showroom-tradein-select"
              value={effectiveTradeInId ?? ''}
              onChange={(e) => setTradeInId(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: 8,
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid rgba(250, 204, 21, 0.45)',
                fontSize: 12,
              }}
            >
              <option value="">No Exchange (Pay Full Showroom Price)</option>
              {eligibleOldVehicles.map((ov) => (
                <option key={ov.id} value={ov.id}>
                  Trade In: {ov.label} → Pay Only 50%!
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: 10,
          }}
        >
          {SHOWROOM_CAR_CATALOG.map((car) => {
            const active = car.kind === selectedCar.kind;
            const payNow = computeShowroomPayAmount(car, usingExchange);
            return (
              <button
                key={car.kind}
                type="button"
                onClick={() => setSelectedKind(car.kind)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  background: active ? 'rgba(30, 58, 138, 0.45)' : 'rgba(15, 23, 42, 0.55)',
                  border: active ? '2px solid #38bdf8' : '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#f8fafc',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 11, color: '#93c5fd', fontWeight: 700 }}>{car.segment}</span>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      background: car.swatchHex,
                      border: '1px solid rgba(255,255,255,0.5)',
                    }}
                  />
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, marginTop: 3 }}>{car.name}</div>
                <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>
                  Top Speed {car.topSpeedKmh} km/h · {car.seats} Seats · GTA Handling
                </div>
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: '#fde047' }}>
                    ₹{payNow.toLocaleString('en-IN')}
                  </span>
                  {usingExchange && (
                    <span style={{ fontSize: 11, textDecoration: 'line-through', color: '#94a3b8' }}>
                      ₹{car.priceRs.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 14,
            padding: '12px 14px',
            borderRadius: 10,
            background: 'rgba(2, 6, 23, 0.65)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#f8fafc' }}>
              {selectedCar.name} — {selectedCar.brand}
            </div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>{selectedCar.tagline}</div>
            {tradedVehicle ? (
              <div style={{ fontSize: 12, color: '#86efac', marginTop: 4, fontWeight: 600 }}>
                50% Exchange Applied: Trading in {tradedVehicle.label} · Pay ₹
                {finalPay.toLocaleString('en-IN')} (Save ₹
                {(selectedCar.priceRs - finalPay).toLocaleString('en-IN')})
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#fde68a', marginTop: 4 }}>
                Select an old vehicle above to get 50% off (₹
                {selectedCar.exchangePriceRs.toLocaleString('en-IN')} instead of ₹
                {selectedCar.priceRs.toLocaleString('en-IN')})!
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-quiet" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canAfford}
              onClick={() => onBuyCar(selectedCar.kind, effectiveTradeInId)}
            >
              {usingExchange
                ? `Exchange & Buy (₹${finalPay.toLocaleString('en-IN')})`
                : `Buy Car (₹${finalPay.toLocaleString('en-IN')})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
