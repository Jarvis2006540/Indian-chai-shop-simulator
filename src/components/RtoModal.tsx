import React, { useEffect, useState } from 'react';
import { RTO_QUIZ_QUESTIONS, type RtoSnapshot } from '../core/rtoLicensing';

interface RtoModalProps {
  open: boolean;
  snapshot: RtoSnapshot;
  cashBalance: number;
  onSubmitQuiz: (
    answers: number[],
    applicantName?: string,
  ) => { passed: boolean; score: number; message: string } | undefined;
  onStartTrackTest: (category: 'MCWG' | 'LMV') => { ok: boolean; message: string } | undefined;
  onCancelTrackTest: () => void;
  onRenewPuc: () => { ok: boolean; message: string } | undefined;
  onClose: () => void;
}

export const RtoModal: React.FC<RtoModalProps> = ({
  open,
  snapshot,
  cashBalance,
  onSubmitQuiz,
  onStartTrackTest,
  onCancelTrackTest,
  onRenewPuc,
  onClose,
}) => {
  const [answers, setAnswers] = useState<number[]>(() => RTO_QUIZ_QUESTIONS.map(() => 0));
  const [applicantName, setApplicantName] = useState<string>(() =>
    snapshot.applicantName && snapshot.applicantName !== 'Kovai Citizen' ? snapshot.applicantName : '',
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      if (snapshot.applicantName && snapshot.applicantName !== 'Kovai Citizen') {
        setApplicantName(snapshot.applicantName);
      }
    }
  }, [open, snapshot.applicantName]);

  if (!open) return null;

  const trimmedName = applicantName.trim();
  const validName = trimmedName.length >= 2;
  const activeTrack = snapshot.activeTrackTest;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="TN-38 Coimbatore South RTO Office" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') e.stopPropagation();
        }}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Tamil Nadu Transport Dept · Parivahan Sewa</div>
            <h2>TN-38 Coimbatore South RTO Office</h2>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕ Close
          </button>
        </div>

        {/* Desk Process Flow Stepper */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 8,
            marginTop: 12,
            marginBottom: 10,
          }}
        >
          <div
            style={{
              padding: '7px 10px',
              borderRadius: 8,
              background: validName || snapshot.hasLlr ? 'rgba(22, 163, 74, 0.2)' : 'rgba(15, 23, 42, 0.72)',
              border: `1px solid ${validName || snapshot.hasLlr ? 'rgba(74, 222, 128, 0.5)' : 'rgba(148, 163, 184, 0.3)'}`,
              fontSize: 11,
            }}
          >
            <div style={{ fontWeight: 700, color: '#fde68a' }}>1. Form-2 &amp; Name</div>
            <div style={{ opacity: 0.85 }}>{snapshot.hasLlr ? `✓ ${snapshot.applicantName}` : 'LLR Clerk Desk'}</div>
          </div>
          <div
            style={{
              padding: '7px 10px',
              borderRadius: 8,
              background: snapshot.hasLlr ? 'rgba(22, 163, 74, 0.2)' : 'rgba(15, 23, 42, 0.72)',
              border: `1px solid ${snapshot.hasLlr ? 'rgba(74, 222, 128, 0.5)' : 'rgba(148, 163, 184, 0.3)'}`,
              fontSize: 11,
            }}
          >
            <div style={{ fontWeight: 700, color: '#7dd3fc' }}>2. Biometric &amp; LLR Quiz</div>
            <div style={{ opacity: 0.85 }}>{snapshot.hasLlr ? '✓ Passed (4/5+)' : 'Fee ₹200'}</div>
          </div>
          <div
            style={{
              padding: '7px 10px',
              borderRadius: 8,
              background: snapshot.hasPermanentDl ? 'rgba(22, 163, 74, 0.2)' : 'rgba(15, 23, 42, 0.72)',
              border: `1px solid ${snapshot.hasPermanentDl ? 'rgba(74, 222, 128, 0.5)' : 'rgba(148, 163, 184, 0.3)'}`,
              fontSize: 11,
            }}
          >
            <div style={{ fontWeight: 700, color: '#86efac' }}>3. 8-Track &amp; Smart DL</div>
            <div style={{ opacity: 0.85 }}>
              {snapshot.hasPermanentDl ? '✓ DL Issued' : activeTrack?.active ? 'In Progress' : 'Inspector Test ₹500'}
            </div>
          </div>
        </div>

        {/* Inline Feedback Banner */}
        {feedback && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 8,
              marginBottom: 10,
              fontSize: 12,
              fontWeight: 600,
              background: feedback.ok ? 'rgba(20, 83, 45, 0.55)' : 'rgba(127, 29, 29, 0.55)',
              border: `1px solid ${feedback.ok ? '#4ade80' : '#f87171'}`,
              color: feedback.ok ? '#dcfce7' : '#fee2e2',
            }}
          >
            {feedback.text}
          </div>
        )}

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
            <div style={{ fontSize: 10.5, opacity: 0.78, marginTop: 2 }}>
              Holder: {snapshot.applicantName}
            </div>
          </div>
          <div style={{ padding: '10px', borderRadius: 10, background: 'rgba(20, 48, 35, 0.42)', border: '1px solid rgba(34,197,94,0.35)' }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>Permanent Smart Card DL</div>
            <div style={{ fontWeight: 700, color: snapshot.hasPermanentDl ? '#86efac' : '#fca5a5', fontSize: 13 }}>
              {snapshot.hasPermanentDl ? `${snapshot.dlNumber}` : 'Required (Step 2)'}
            </div>
            <div style={{ fontSize: 10.5, opacity: 0.78, marginTop: 2 }}>
              Cash Available: ₹{Math.round(cashBalance).toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ padding: '10px', borderRadius: 10, background: 'rgba(42, 28, 16, 0.45)', border: '1px solid rgba(250,204,21,0.3)' }}>
            <div style={{ fontSize: 11, opacity: 0.78 }}>PUC &amp; MV Compliance</div>
            <div style={{ fontWeight: 700, color: snapshot.pucValid ? '#86efac' : '#fde68a', fontSize: 13 }}>
              {snapshot.pucValid ? 'PUC Active ✓' : 'PUC Pending'} · Fines: {snapshot.violationsCount}
            </div>
          </div>
        </div>

        {/* Step 1: Enter Applicant Name & LLR Computer Rules Test */}
        {!snapshot.hasLlr ? (
          <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#fde68a', marginBottom: 8 }}>
              Step 1: Applicant Registration &amp; Parivahan LLR Form 2 Quiz · Fee ₹200 (Pass ≥ 4/5)
            </div>
            <div style={{ marginBottom: 12 }}>
              <label
                htmlFor="rto_applicant_name"
                style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#7dd3fc', marginBottom: 4 }}
              >
                Enter Your Full Name (for LLR &amp; Permanent Driving Licence):
              </label>
              <input
                id="rto_applicant_name"
                type="text"
                value={applicantName}
                maxLength={32}
                placeholder="e.g. Karthik Subramanian"
                onChange={(e) => setApplicantName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') e.stopPropagation();
                }}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(125, 211, 252, 0.45)',
                  backgroundColor: 'rgba(15, 23, 42, 0.88)',
                  color: '#ffffff',
                  fontSize: 13,
                  outline: 'none',
                }}
              />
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
            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, color: validName ? '#86efac' : '#fca5a5' }}>
                {cashBalance < 200
                  ? 'Need ₹200 cash (withdraw from Kovai Co-op ATM if short)'
                  : validName
                    ? `Clerk Ready: Issuing in name "${trimmedName}"`
                    : 'Enter your name above to submit Form 2'}
              </span>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!validName || cashBalance < 200}
                onClick={() => {
                  const res = onSubmitQuiz(answers, trimmedName);
                  if (res) {
                    setFeedback({ ok: res.passed, text: res.message });
                  }
                }}
              >
                Submit LLR Application &amp; Quiz (₹200)
              </button>
            </div>
          </div>
        ) : null}

        {/* Active Practical Test Banner + Cancel Option */}
        {activeTrack?.active && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'rgba(14, 116, 144, 0.25)',
              border: '1px solid rgba(56, 189, 248, 0.55)',
              marginBottom: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: 12 }}>
              <div style={{ fontWeight: 700, color: '#7dd3fc' }}>
                Active {activeTrack.category} Track Test · Checkpoint {activeTrack.checkpointIdx + 1}/{activeTrack.totalCheckpoints}
              </div>
              <div style={{ opacity: 0.9 }}>
                Next: {activeTrack.checkpointLabel} · Cone Hits: {activeTrack.coneHits}/3 · {activeTrack.elapsedSec}s
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                onCancelTrackTest();
                setFeedback({ ok: true, text: 'Active track test reset. Start a fresh test whenever ready.' });
              }}
            >
              Reset Track Test
            </button>
          </div>
        )}

        {/* Step 2: Practical Figure-8 / H-Track Driving Test */}
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#7dd3fc', marginBottom: 4 }}>
            Step 2: Practical 8-Track &amp; H-Bay Driving Test (Fee ₹500)
          </div>
          <p style={{ fontSize: 12, opacity: 0.85, margin: '0 0 10px' }}>
            {snapshot.hasPermanentDl
              ? `Permanent Smart Card DL (${snapshot.dlNumber}) issued to ${snapshot.applicantName}! Valid for 2-Wheeler MCWG & 4-Wheeler LMV across Coimbatore.`
              : !snapshot.hasLlr
                ? 'Complete Step 1 (LLR Quiz) first to unlock the outdoor TN-38 driving test track.'
                : 'Drive smoothly through 4 glowing checkpoints on the Figure-8 & H-Reverse Track right outside without hitting 3 cones!'}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!snapshot.hasLlr || snapshot.hasPermanentDl || Boolean(activeTrack?.active) || cashBalance < 500}
              onClick={() => {
                const res = onStartTrackTest('MCWG');
                if (res && !res.ok) setFeedback({ ok: false, text: res.message });
              }}
            >
              Start 2-Wheeler Test (MCWG · ₹500)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!snapshot.hasLlr || snapshot.hasPermanentDl || Boolean(activeTrack?.active) || cashBalance < 500}
              onClick={() => {
                const res = onStartTrackTest('LMV');
                if (res && !res.ok) setFeedback({ ok: false, text: res.message });
              }}
            >
              Start Car/Jeep Test (LMV · ₹500)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={snapshot.pucValid || cashBalance < 100}
              onClick={() => {
                const res = onRenewPuc();
                if (res) setFeedback({ ok: res.ok, text: res.message });
              }}
            >
              {snapshot.pucValid ? 'PUC Certificate Valid ✓' : 'Renew PUC Certificate (₹100)'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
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
