import React from 'react';
import {
  COLLEGE_DEGREE_COURSES,
  COLLEGE_FLOOR_DIRECTORY,
  getLandmarkScheduleStatus,
  IT_OFFICE_FLOOR_DIRECTORY,
} from '../core/campusInteriorsSpec';
import { CAMPUS_AND_OFFICE_LANDMARKS } from '../core/cityMapLayout';

interface BuildingLiftModalProps {
  open: boolean;
  landmarkId: string;
  currentFloor: number; // 1-indexed
  minuteOfDay: number;
  onSelectFloor: (floorNumber: number) => void;
  onClose: () => void;
}

export const BuildingLiftModal: React.FC<BuildingLiftModalProps> = ({
  open,
  landmarkId,
  currentFloor,
  minuteOfDay,
  onSelectFloor,
  onClose,
}) => {
  if (!open) return null;

  const lm = CAMPUS_AND_OFFICE_LANDMARKS.find((l) => l.id === landmarkId);
  if (!lm) return null;

  const isCollege = lm.kind === 'college';
  const directory = isCollege ? COLLEGE_FLOOR_DIRECTORY : IT_OFFICE_FLOOR_DIRECTORY;
  const sched = getLandmarkScheduleStatus(lm.kind, minuteOfDay);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 640, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">
              {isCollege ? '4-Floor College Elevator & Directory' : '5-Floor IT Tower Elevator & Directory'}
            </div>
            <h2>{lm.title}</h2>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: sched.isOpen ? 'rgba(22, 163, 74, 0.25)' : 'rgba(217, 119, 6, 0.25)',
                  color: sched.isOpen ? '#86efac' : '#fde68a',
                  border: `1px solid ${sched.isOpen ? '#22c55e' : '#f59e0b'}`,
                }}
              >
                {sched.label}
              </span>
              <span style={{ fontSize: 11, opacity: 0.78 }}>Schedule: {sched.windowText}</span>
            </div>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {directory.map((fl) => {
            const isHere = fl.floorNumber === currentFloor;
            return (
              <div
                key={fl.code}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: isHere ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                  border: isHere ? '1px solid rgba(56, 189, 248, 0.65)' : '1px solid rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#f8fafc' }}>
                    <span style={{ color: '#facc15', marginRight: 6 }}>{fl.code}</span>
                    {fl.title}
                  </div>
                  <ul style={{ margin: '4px 0 0 16px', padding: 0, fontSize: 11.5, opacity: 0.84, lineHeight: 1.45 }}>
                    {fl.rooms.map((rm) => (
                      <li key={rm}>{rm}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  className={isHere ? 'btn btn-quiet' : 'btn btn-primary'}
                  disabled={isHere}
                  style={{ minWidth: 94 }}
                  onClick={() => onSelectFloor(fl.floorNumber)}
                >
                  {isHere ? 'Current' : `Go to ${fl.code}`}
                </button>
              </div>
            );
          })}
        </div>

        {isCollege && (
          <div
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(30, 41, 59, 0.65)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#fde68a' }}>
              10 UG &amp; PG Degree Courses (Floor 3 Rooms 301–310)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 6 }}>
              {COLLEGE_DEGREE_COURSES.map((c) => (
                <div
                  key={c.code}
                  style={{
                    fontSize: 11,
                    padding: '4px 7px',
                    borderRadius: 6,
                    background: c.level === 'UG' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(56, 189, 248, 0.14)',
                    border: `1px solid ${c.level === 'UG' ? 'rgba(245,158,11,0.35)' : 'rgba(56,189,248,0.35)'}`,
                  }}
                >
                  <strong>{c.code}</strong> ({c.level}) · {c.title}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, opacity: 0.72 }}>
            Tip: You can also walk up/down the Central Staircases anytime!
          </span>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
