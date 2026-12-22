import React, { useState } from 'react';
import { RTO_QUIZ_QUESTIONS, type RtoSnapshot } from '../core/rtoLicensing';

interface RtoModalProps {
  open: boolean;
  snapshot: RtoSnapshot;
  cashBalance: number;
  onSubmitQuiz: (answers: number[]) => void;
  onStartTrackTest: (category: 'MCWG' | 'LMV') => void;
  onRenewPuc: () => void;
  onClose: () => void;
}

export const RtoModal: React.FC<RtoModalProps> = ({
  open,
  snapshot,
  cashBalance,
  onSubmitQuiz,
  onStartTrackTest,
  onRenewPuc,
  onClose,
}) => {
  const [answers, setAnswers] = useState<number[]>(() => RTO_QUIZ_QUESTIONS.map(() => 0));

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 660, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Tamil Nadu Transport Dept · Parivahan Sewa</div>
            <h2>TN-38 Coimbatore South RTO Office</h2>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Official Status Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 8,
            margin: '10px 0 14px',
          }}
        >
          <div style={{ padding: '10px', borderRadius: 10, background: 'rgba(22, 66, 110, 0.38)', border: '1px solid rgba(56,189,248,0.35)' }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>Learner&apos;s Licence (LLR)</div>
            <div style={{ fontWeight: 700, color: snapshot.hasLlr ? '#86efac' : '#fde68a', fontSize: 13 }}>
              {snapshot.hasLlr ? `Active · ${snapshot.llrNumber}` : 'Not Issued (Step 1)'}
            </div>
          </div>
          <div style={{ padding: '10px', borderRadius: 10, background: 'rgba(20, 48, 35, 0.42)', border: '1px solid rgba(34,197,94,0.35)' }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>Permanent Smart Card DL</div>
            <div style={{ fontWeight: 700, color: snapshot.hasPermanentDl ? '#86efac' : '#fca5a5', fontSize: 13 }}>
              {snapshot.hasPermanentDl ? `${snapshot.dlNumber}` : 'Required (Step 2)'}
            </div>
          </div>
          <div style={{ padding: '10px', borderRadius: 10, background: 'rgba(42, 28, 16, 0.45)', border: '1px solid rgba(250,204,21,0.3)' }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>PUC &amp; MV Compliance</div>
            <div style={{ fontWeight: 700, color: snapshot.pucValid ? '#86efac' : '#fde68a', fontSize: 13 }}>
              {snapshot.pucValid ? 'PUC Active ✓' : 'PUC Pending'} · Fines: {snapshot.violationsCount}
            </div>
          </div>
        </div>

        {/* Step 1: LLR Computer Rules Test */}
        {!snapshot.hasLlr ? (
          <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#fde68a', marginBottom: 8 }}>
              Step 1: Parivahan Learner&apos;s Licence (LLR Form 2) Quiz · Fee ₹200 (Pass ≥ 4/5)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RTO_QUIZ_QUESTIONS.map((q, qi) => (
                <div key={q.id} style={{ fontSize: 12 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    {qi + 1}. {q.question}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingLeft: 8 }}>
                    {q.options.map((opt, oi) => (
                      <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 11.5 }}>
                        <input
                          type="radio"
                          name={`rto_${q.id}`}
                          checked={answers[qi] === oi}
                          onChange={() => {
                            const next = [...answers];
                            next[qi] = oi;
                            setAnswers(next);
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={cashBalance < 200}
                onClick={() => onSubmitQuiz(answers)}
              >
                Submit LLR Rules Test (₹200)
              </button>
            </div>
          </div>
        ) : null}

        {/* Step 2: Practical Figure-8 / H-Track Driving Test */}
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#7dd3fc', marginBottom: 4 }}>
            Step 2: Practical 8-Track &amp; H-Bay Driving Test (Fee ₹500)
          </div>
          <p style={{ fontSize: 12, opacity: 0.85, margin: '0 0 10px' }}>
            {snapshot.hasPermanentDl
              ? `Permanent Smart Card DL (${snapshot.dlNumber}) issued! Valid for 2-Wheeler MCWG & 4-Wheeler LMV across Coimbatore.`
              : !snapshot.hasLlr
                ? 'Complete Step 1 (LLR Quiz) first to unlock the outdoor TN-38 driving test track.'
                : 'Drive smoothly through 4 checkpoints on the Figure-8 & H-Reverse Track right outside without hitting 3 cones!'}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!snapshot.hasLlr || snapshot.hasPermanentDl || cashBalance < 500}
              onClick={() => onStartTrackTest('MCWG')}
            >
              Start 2-Wheeler Test (MCWG · ₹500)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!snapshot.hasLlr || snapshot.hasPermanentDl || cashBalance < 500}
              onClick={() => onStartTrackTest('LMV')}
            >
              Start Car/Jeep Test (LMV · ₹500)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={snapshot.pucValid || cashBalance < 100}
              onClick={onRenewPuc}
            >
              {snapshot.pucValid ? 'PUC Certificate Valid ✓' : 'Renew PUC Certificate (₹100)'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, opacity: 0.75 }}>
            MV Act Sec 3/181: Driving without a valid licence triggers +₹1,000 police challan on stops/accidents.
          </span>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
