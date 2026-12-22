import React from 'react';
import { INDIAN_HOSPITALS } from '../core/civicFacilities';
import type { PoliceAndMedicalSystem } from '../core/policeAndMedical';

interface HospitalModalProps {
  hospitalId: string;
  policeAndMedical: PoliceAndMedicalSystem;
  cashBalance: number;
  onTreatPlayer: (hospitalId: string) => void;
  onAdmitWalkIn: (hospitalId: string) => void;
  onClose: () => void;
}

export const HospitalModal: React.FC<HospitalModalProps> = ({
  hospitalId,
  policeAndMedical,
  cashBalance,
  onTreatPlayer,
  onAdmitWalkIn,
  onClose,
}) => {
  const hosp = INDIAN_HOSPITALS.find((h) => h.id === hospitalId) ?? INDIAN_HOSPITALS[0];
  const admitted = policeAndMedical.getAdmittedPatients(hosp.id);
  const playerHp = policeAndMedical.getPlayerHp();
  const isGov = hosp.id === 'hosp_kovai_general';
  const fee = isGov ? 0 : 50;
  const hasFreeBed = admitted.length < hosp.beds.length;

  return (
    <div
      data-testid="hospital-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border-2 border-[#3fa796]/70 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#0f1f22' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#103d3a] to-[#19544f] border-b border-[#3fa796]/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-white text-[#d92b2b] font-black text-2xl flex items-center justify-center shrink-0 shadow">
              +
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#84e4d6] truncate">
                {hosp.tamilTitle}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white truncate">{hosp.name}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Player Health & OPD Treatment */}
          <div className="p-3.5 rounded-xl bg-[#0a1618] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#9bd1c8]">Your Health Status</div>
              <div className="text-base font-bold font-mono-num text-white">
                {playerHp} / 100 HP{' '}
                <span className="text-xs font-normal text-[#84e4d6]">
                  · Cash ₹{Math.round(cashBalance).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="hospital-treat-btn"
                disabled={playerHp >= 100 || cashBalance < fee}
                onClick={() => onTreatPlayer(hosp.id)}
                className="px-3.5 py-2 rounded-lg bg-[#289b87] hover:bg-[#31b39c] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                {playerHp >= 100
                  ? 'Full Health (100%)'
                  : fee === 0
                    ? 'Free OPD Treatment (Heal 100%)'
                    : `OPD Treatment (₹${fee})`}
              </button>
              <button
                type="button"
                data-testid="hospital-admit-btn"
                disabled={!hasFreeBed}
                onClick={() => onAdmitWalkIn(hosp.id)}
                className="px-3 py-2 rounded-lg bg-[#1e4b5c] hover:bg-[#276075] disabled:opacity-45 text-[#d6f4ff] text-xs font-semibold cursor-pointer"
              >
                {hasFreeBed ? '+ Admit Walk-in Patient' : 'Ward Full'}
              </button>
            </div>
          </div>

          {/* Inpatient Ward Beds */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#84e4d6] mb-2">
              Inpatient Ward &amp; ICU ({admitted.length}/{hosp.beds.length} Beds Occupied)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {hosp.beds.map((bed) => {
                const occ = admitted.find((p) => p.bedId === bed.bedId);
                return (
                  <div
                    key={bed.bedId}
                    className={`p-3 rounded-xl border text-xs ${
                      occ
                        ? 'bg-[#132b2f] border-[#3fa796]/50'
                        : 'bg-[#0b1719] border-white/10 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-white mb-1">
                      <span>{bed.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          occ
                            ? 'bg-[#d9483b]/30 text-[#ffb5ad]'
                            : 'bg-[#289b87]/30 text-[#8ff2de]'
                        }`}
                      >
                        {occ ? 'Admitted' : 'Available'}
                      </span>
                    </div>
                    {occ ? (
                      <div className="space-y-1 text-[#cde8e4]">
                        <div className="font-semibold">{occ.patientName}</div>
                        <div className="text-[11px] text-[#94c4bd]">{occ.diagnosis}</div>
                        <div className="w-full h-1.5 rounded bg-black/40 overflow-hidden">
                          <div
                            className="h-full bg-[#4ad9b5]"
                            style={{
                              width: `${Math.max(
                                8,
                                Math.round(
                                  (1 - occ.recoveryRemainingSec / occ.totalRecoverySec) * 100,
                                ),
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7ea19c]">
                        Ready for 108 Ambulance &amp; walk-in admissions
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
