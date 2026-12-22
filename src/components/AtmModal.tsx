import React from 'react';

interface AtmModalProps {
  open: boolean;
  bankLabel: string;
  cashBalance: number;
  bankBalance: number;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onClose: () => void;
}

export const AtmModal: React.FC<AtmModalProps> = ({
  open,
  bankLabel,
  cashBalance,
  bankBalance,
  onDeposit,
  onWithdraw,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">24x7 Kovai Co-op Bank ATM</div>
            <h2>{bankLabel}</h2>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '12px 0' }}>
          <div className="panel-card" style={{ padding: '10px 12px', background: 'rgba(15, 35, 25, 0.45)', borderRadius: 10 }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>Cash in Hand</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#86efac' }}>₹{cashBalance.toLocaleString('en-IN')}</div>
          </div>
          <div className="panel-card" style={{ padding: '10px 12px', background: 'rgba(15, 35, 48, 0.45)', borderRadius: 10 }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>Bank Balance</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#7dd3fc' }}>₹{bankBalance.toLocaleString('en-IN')}</div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Deposit Cash to Bank</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[100, 500, 1000].map((amt) => (
              <button
                key={`dep_${amt}`}
                type="button"
                className="btn btn-secondary"
                disabled={cashBalance < amt}
                onClick={() => onDeposit(amt)}
              >
                +₹{amt}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-primary"
              disabled={cashBalance <= 0}
              onClick={() => onDeposit(cashBalance)}
            >
              Deposit All
            </button>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Withdraw Cash from ATM</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[100, 500, 1000].map((amt) => (
              <button
                key={`wd_${amt}`}
                type="button"
                className="btn btn-secondary"
                disabled={bankBalance < amt}
              onClick={() => onWithdraw(amt)}
              >
                -₹{amt}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={bankBalance <= 0}
              onClick={() => onWithdraw(bankBalance)}
            >
              Withdraw All
            </button>
          </div>
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
