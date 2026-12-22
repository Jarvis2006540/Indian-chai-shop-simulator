import React from 'react';
import { DISTRICT_BUS_STOPS } from '../core/cityMapLayout';

interface BusTravelModalProps {
  open: boolean;
  currentStopId: string | null;
  playerX: number;
  playerZ: number;
  cashBalance: number;
  ticketFare: number;
  onSelectDestination: (stopId: string) => void;
  onClose: () => void;
}

export const BusTravelModal: React.FC<BusTravelModalProps> = ({
  open,
  currentStopId,
  playerX,
  playerZ,
  cashBalance,
  ticketFare,
  onSelectDestination,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Kovai Town Bus Transit" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 480 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Kovai Town Bus Transit</div>
            <h2>Select Destination Stop</h2>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        <p style={{ fontSize: 12, opacity: 0.85, margin: '8px 0 12px' }}>
          Board any TNSTC Kovai Town Bus across the city. Flat express ticket: <strong>₹{ticketFare}</strong>.
          {cashBalance < ticketFare && (
            <span style={{ display: 'block', marginTop: 4, color: '#fca5a5', fontWeight: 600 }}>
              Insufficient cash (need ₹{ticketFare} — withdraw from Kovai Co-op Bank ATM).
            </span>
          )}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {DISTRICT_BUS_STOPS.map((stop) => {
            const isHere = stop.id === currentStopId;
            const distM = Math.round(Math.hypot(stop.x - playerX, stop.z - playerZ));
            const disabled = isHere || cashBalance < ticketFare;
            return (
              <button
                key={stop.id}
                type="button"
                className="btn btn-secondary"
                disabled={disabled}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  textAlign: 'left',
                  padding: '10px 14px',
                }}
                onClick={() => onSelectDestination(stop.id)}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{stop.label}</div>
                  <div style={{ fontSize: 11, opacity: 0.78 }}>{distM}m from here</div>
                </div>
                <span style={{ fontWeight: 700, color: isHere ? '#9ca3af' : '#facc15' }}>
                  {isHere ? 'Current Stop' : `Board · ₹${ticketFare}`}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
