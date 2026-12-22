import React from 'react';
import type { PoliceEncounterSnapshot } from '../core/policeAndMedical';

interface PoliceEncounterModalProps {
  encounter: PoliceEncounterSnapshot;
  cashBalance: number;
  bankBalance: number;
  onPayFine: () => void;
  onGoToJail: () => void;
}

export const PoliceEncounterModal: React.FC<PoliceEncounterModalProps> = ({
  encounter,
  cashBalance,
  bankBalance,
  onPayFine,
  onGoToJail,
}) => {
  const totalFunds = Math.round(cashBalance + bankBalance);
  const canPay = totalFunds >= encounter.fineAmount;

  return (
    <div
      data-testid="police-encounter-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm pointer-events-auto"
    >
      <div
        className="w-full max-w-md rounded-2xl border-2 border-[#e3b145]/75 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#131b2e' }}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#1a2c54] via-[#22396d] to-[#1a2c54] border-b border-[#e3b145]/40 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-[#e3b145] text-[#131b2e] font-bold flex items-center justify-center text-lg shadow shrink-0">
            ★
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#ffd166]">
              Tamil Nadu Police · Kovai City Patrol
            </div>
            <h2 className="text-lg font-bold text-white truncate">
              Police Challan &amp; Arrest Notice
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#0e1424] border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#9eb6dc]">
              <span>Intercepting Officer</span>
              <span className="font-semibold text-white">
                {encounter.officerName} ({encounter.officerRank})
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#9eb6dc]">
              <span>Offense</span>
              <span className="font-semibold text-[#ff9b85] uppercase">
                {encounter.incidentKind === 'accident' ? 'Road Accident' : 'Street Fighting'}
              </span>
            </div>
            <div className="pt-1.5 border-t border-white/10 text-sm text-[#e8eef8]">
              {encounter.reason}
            </div>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#1a243d] border border-[#e3b145]/30 text-xs">
            <span className="text-[#cbd8ee]">Your Liquid Funds (Cash + Bank)</span>
            <span className="font-mono-num font-bold text-[#ffd166]">
              ₹{totalFunds.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Exact 2 Options: Pay Fine or Go to Jail */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              data-testid="police-pay-fine-btn"
              disabled={!canPay}
              onClick={onPayFine}
              className={`px-4 py-3 rounded-xl font-bold text-sm transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                canPay
                  ? 'bg-[#e3b145] hover:bg-[#f0c25c] text-[#131b2e] shadow-lg'
                  : 'bg-[#2a3142] text-[#7e8aa3] cursor-not-allowed opacity-70'
              }`}
            >
              <span>Pay Fine</span>
              <span className="font-mono-num text-xs">
                {canPay ? `₹${encounter.fineAmount}` : `Need ₹${encounter.fineAmount}`}
              </span>
            </button>

            <button
              type="button"
              data-testid="police-go-jail-btn"
              onClick={onGoToJail}
              className="px-4 py-3 rounded-xl font-bold text-sm bg-[#a82c2c] hover:bg-[#c23838] text-white shadow-lg transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <span>Go to Jail</span>
              <span className="font-mono-num text-xs text-[#ffd6d6]">
                Police Jeep → B-2 Cell ({encounter.jailSeconds}s)
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
