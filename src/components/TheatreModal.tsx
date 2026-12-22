import React from 'react';
import {
  THEATRE_MOVIES,
  THEATRE_TICKET_TIERS,
  type SeatTierId,
  type TheatreSnapshot,
} from '../core/theatreSystem';

interface TheatreModalProps {
  open: boolean;
  snapshot: TheatreSnapshot;
  cashBalance: number;
  onBuyTicket: (tier: SeatTierId) => void;
  onSwitchMovie: (movieIndex: number) => void;
  onToggleHousefull: (full: boolean) => void;
  onClose: () => void;
}

export const TheatreModal: React.FC<TheatreModalProps> = ({
  open,
  snapshot,
  cashBalance,
  onBuyTicket,
  onSwitchMovie,
  onToggleHousefull,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 620, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Shanthi Cinemas 70mm · {snapshot.activeShowSlotLabel}</div>
            <h2>{snapshot.movie.title}</h2>
            <div style={{ fontSize: 12, opacity: 0.85 }}>{snapshot.movie.tamilTag} · Auto-rotates by showtime · {snapshot.movie.durationLabel}</div>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Dynamic Housefull / Seat Availability Board */}
        <div
          style={{
            margin: '12px 0',
            padding: '10px 14px',
            borderRadius: 10,
            background: snapshot.isHousefull ? 'rgba(127, 29, 29, 0.55)' : 'rgba(20, 83, 45, 0.45)',
            border: `2px solid ${snapshot.isHousefull ? '#f87171' : '#4ade80'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: snapshot.isHousefull ? '#fde047' : '#86efac' }}>
              {snapshot.isHousefull
                ? 'SHOW HOUSEFULL (ALL SEATS SOLD OUT)'
                : `TICKETS AVAILABLE: ${snapshot.availableSeats} / ${snapshot.totalSeats}`}
            </div>
            <div style={{ fontSize: 11.5, opacity: 0.85 }}>
              {snapshot.playerTicketSeatLabel
                ? `Your Seat: ${snapshot.playerTicketSeatLabel} — Step through glass double doors into auditorium!`
                : 'Select Stalls, Deluxe Circle, or VIP Balcony below'}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-quiet"
            style={{ fontSize: 11 }}
            onClick={() => onToggleHousefull(!snapshot.isHousefull)}
          >
            {snapshot.isHousefull ? 'Open Cancellation Seats' : 'Preview Housefull Board'}
          </button>
        </div>

        {/* Ticket Tiers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginBottom: 14 }}>
          {THEATRE_TICKET_TIERS.map((t) => (
            <button
              key={t.tier}
              type="button"
              className="btn btn-secondary"
              disabled={snapshot.isHousefull || cashBalance < t.priceRs}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '10px 12px',
                textAlign: 'left',
              }}
              onClick={() => onBuyTicket(t.tier)}
            >
              <div style={{ fontWeight: 700, fontSize: 13 }}>{t.label}</div>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{t.rowsLabel}</div>
              <div style={{ marginTop: 6, fontWeight: 800, color: '#facc15', fontSize: 14 }}>
                {snapshot.isHousefull ? 'HOUSEFULL' : `Book · ₹${t.priceRs}`}
              </div>
            </button>
          ))}
        </div>

        {/* Now Showing Selector (3 Real Banners + 3 Real Movie Videos) */}
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: '#fde68a' }}>
          Now Playing Across Screen 1 (Switch Show &amp; Trailer Video):
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {THEATRE_MOVIES.map((m, idx) => {
            const active = idx === snapshot.currentMovieIndex;
            return (
              <button
                key={m.id}
                type="button"
                className={active ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  padding: 6,
                  alignItems: 'center',
                  border: active ? '2px solid #facc15' : undefined,
                }}
                onClick={() => onSwitchMovie(idx)}
              >
                <img
                  src={m.bannerUrl}
                  alt={m.title}
                  style={{ width: '100%', height: 68, objectFit: 'cover', borderRadius: 6, marginBottom: 6 }}
                />
                <div style={{ fontSize: 11, fontWeight: 700, lineHeight: 1.2 }}>{m.title}</div>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, opacity: 0.75 }}>
            Tip: Open front glass doors to watch live 70mm trailer video &amp; surround sound inside!
          </span>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
