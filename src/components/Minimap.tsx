import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BRIDGE_BOUNDS,
  CAMPUS_AND_OFFICE_LANDMARKS,
  CANAL_BOUNDS,
  CITY_BUILDING_BLOCKS,
  CITY_ROADS,
  CITY_WORLD_BOUNDS,
  DISTRICT_BUS_STOPS,
  DISTRICT_KIOSK_SPOTS,
  getDistrictAtPosition,
  SOUTH_BRIDGE_BOUNDS,
} from '../core/cityMapLayout';
import type { DistrictId } from '../core/cityWorld';
import type { RadarBlipSnapshot } from '../core/policeAndMedical';
import { INDIAN_HOSPITALS, INDIAN_POLICE_STATION } from '../core/civicFacilities';
import { LIVING_HOUSES } from '../core/livingHouses';

export interface MinimapWaypoint {
  x: number;
  z: number;
  label: string;
}

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  unlockedDistrictIds: readonly DistrictId[];
  waypoint: MinimapWaypoint | null;
  onSetWaypoint: (wp: MinimapWaypoint) => void;
  onClearWaypoint: () => void;
  isTouchControlsActive: boolean;
  radarBlips?: readonly RadarBlipSnapshot[];
  dutyCallout?: { x: number; z: number; label: string; kind: 'ambulance' | 'police' } | null;
}

function resolveNearestLabel(wx: number, wz: number): string {
  if (Math.hypot(wx, wz) < 16) return 'Chai Adda Main Shop';
  if (Math.hypot(wx - INDIAN_POLICE_STATION.centerX, wz - INDIAN_POLICE_STATION.centerZ) < 14) {
    return 'Kovai City Police Station (B-2)';
  }
  for (const h of INDIAN_HOSPITALS) {
    if (Math.hypot(wx - h.centerX, wz - h.centerZ) < 16) return h.name;
  }
  if (Math.hypot(wx - 3.5, wz + 22.2) < 14) return '#10 Kovai Chai House (Home)';
  for (const lm of CAMPUS_AND_OFFICE_LANDMARKS) {
    if (Math.hypot(wx - lm.centerX, wz - lm.centerZ) < 22) {
      return lm.title;
    }
  }
  for (const bs of DISTRICT_BUS_STOPS) {
    if (Math.hypot(wx - bs.x, wz - bs.z) < 12) {
      return bs.label;
    }
  }
  const distName = getDistrictAtPosition(wx, wz).replace(/_/g, ' ');
  return `Waypoint (${Math.round(wx)}m, ${Math.round(wz)}m · ${distName})`;
}

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  unlockedDistrictIds,
  waypoint,
  onSetWaypoint,
  onClearWaypoint,
  isTouchControlsActive,
  radarBlips = [],
  dutyCallout = null,
}) => {
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const widthPx = expanded ? 376 : 228;
  const heightPx = expanded ? 304 : 172;

  const worldSpanX = CITY_WORLD_BOUNDS.maxX - CITY_WORLD_BOUNDS.minX;
  const worldSpanZ = CITY_WORLD_BOUNDS.maxZ - CITY_WORLD_BOUNDS.minZ;

  const toCanvas = useMemo(
    () => (wx: number, wz: number) => ({
      cx: ((wx - CITY_WORLD_BOUNDS.minX) / worldSpanX) * widthPx,
      cy: ((wz - CITY_WORLD_BOUNDS.minZ) / worldSpanZ) * heightPx,
    }),
    [widthPx, heightPx, worldSpanX, worldSpanZ],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sx = widthPx / worldSpanX;
    const sz = heightPx / worldSpanZ;

    // 1. Background City Terrain
    ctx.fillStyle = '#181410';
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Subtle district quadrants
    ctx.fillStyle = 'rgba(65, 118, 92, 0.14)'; // College/University South
    ctx.fillRect(0, ((54 - CITY_WORLD_BOUNDS.minZ) * sz), ((CANAL_BOUNDS.minX - CITY_WORLD_BOUNDS.minX) * sx), heightPx);
    ctx.fillStyle = 'rgba(54, 108, 168, 0.14)'; // IT Park / Commercial East
    ctx.fillRect((CANAL_BOUNDS.maxX - CITY_WORLD_BOUNDS.minX) * sx, 0, widthPx, (52 - CITY_WORLD_BOUNDS.minZ) * sz);

    // 2. Kovai Canal River + Bridges
    ctx.fillStyle = '#1c5f75';
    ctx.fillRect(
      (CANAL_BOUNDS.minX - CITY_WORLD_BOUNDS.minX) * sx,
      0,
      (CANAL_BOUNDS.maxX - CANAL_BOUNDS.minX) * sx,
      heightPx,
    );
    ctx.fillStyle = '#6c655c';
    for (const br of [BRIDGE_BOUNDS, SOUTH_BRIDGE_BOUNDS]) {
      ctx.fillRect(
        (br.minX - CITY_WORLD_BOUNDS.minX) * sx,
        (br.minZ - CITY_WORLD_BOUNDS.minZ) * sz,
        (br.maxX - br.minX) * sx,
        (br.maxZ - br.minZ) * sz,
      );
    }

    // 3. Road Network
    ctx.fillStyle = '#393a3f';
    for (const r of CITY_ROADS) {
      if (r.axis === 'x') {
        const x1 = (r.start - CITY_WORLD_BOUNDS.minX) * sx;
        const w = (r.end - r.start) * sx;
        const y1 = (r.centerCoord - r.width * 0.5 - CITY_WORLD_BOUNDS.minZ) * sz;
        ctx.fillRect(x1, y1, w, Math.max(1.6, r.width * sz));
      } else {
        const x1 = (r.centerCoord - r.width * 0.5 - CITY_WORLD_BOUNDS.minX) * sx;
        const y1 = (r.start - CITY_WORLD_BOUNDS.minZ) * sz;
        const h = (r.end - r.start) * sz;
        ctx.fillRect(x1, y1, Math.max(1.6, r.width * sx), h);
      }
    }

    // 4. City Building Blocks & Living Houses
    ctx.fillStyle = 'rgba(182, 165, 142, 0.34)';
    for (const b of CITY_BUILDING_BLOCKS) {
      if (b.replacedByGlb) continue;
      ctx.fillRect(
        (b.centerX - b.width * 0.5 - CITY_WORLD_BOUNDS.minX) * sx,
        (b.centerZ - b.depth * 0.5 - CITY_WORLD_BOUNDS.minZ) * sz,
        Math.max(2, b.width * sx),
        Math.max(2, b.depth * sz),
      );
    }
    for (const h of LIVING_HOUSES) {
      const p = toCanvas(h.x, h.z);
      ctx.fillStyle = h.isPlayerHome ? '#f4c062' : 'rgba(210, 178, 138, 0.65)';
      ctx.fillRect(p.cx - (h.isPlayerHome ? 2.6 : 1.5), p.cy - (h.isPlayerHome ? 2.6 : 1.5), h.isPlayerHome ? 5.2 : 3, h.isPlayerHome ? 5.2 : 3);
    }

    // 5. Major Colleges, IT Offices, Bank, Showroom & Shopping Malls
    for (const lm of CAMPUS_AND_OFFICE_LANDMARKS) {
      const p = toCanvas(lm.centerX, lm.centerZ);
      ctx.fillStyle =
        lm.kind === 'college'
          ? '#4cd4a9'
          : lm.kind === 'it_office'
            ? '#5cb8ff'
            : lm.kind === 'bank'
              ? '#34d399'
              : lm.kind === 'showroom'
                ? '#38bdf8'
                : '#f29e74';
      const rw = Math.max(4, lm.width * sx);
      const rd = Math.max(4, lm.depth * sz);
      ctx.fillRect(p.cx - rw * 0.5, p.cy - rd * 0.5, rw, rd);

      if (expanded) {
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8ecd9';
        const short =
          lm.id === 'campus_psg'
            ? 'PSG College'
            : lm.id === 'campus_hindustan'
              ? 'Hindustan'
              : lm.id === 'campus_ramakrishna'
                ? 'Ramakrishna'
                : lm.id === 'office_tcs'
                  ? 'TCS'
                  : lm.id === 'office_infosys'
                    ? 'Infosys'
                    : lm.id === 'office_google'
                      ? 'Google'
                      : lm.id === 'office_cognizant'
                        ? 'Cognizant'
                        : lm.id === 'mall_crosscut'
                          ? 'Cross-Cut'
                          : lm.id === 'mall_brookefields'
                            ? 'Brookefields'
                            : lm.id === 'bank_kvb'
                              ? 'KVB Bank'
                              : lm.id === 'showroom_maruti'
                                ? 'Maruti Arena'
                                : 'Campus';
        ctx.fillText(short, p.cx, p.cy - rd * 0.5 - 2);
      }
    }

    // 6. Bus Stops, Police Station (B-2) & Indian Hospitals
    ctx.fillStyle = '#efb422';
    for (const bs of DISTRICT_BUS_STOPS) {
      const p = toCanvas(bs.x, bs.z);
      ctx.fillRect(p.cx - 1.5, p.cy - 1.5, 3, 3);
    }

    // Police Station Badge (Blue)
    const psPt = toCanvas(INDIAN_POLICE_STATION.centerX, INDIAN_POLICE_STATION.centerZ);
    ctx.fillStyle = '#2b67e6';
    ctx.fillRect(psPt.cx - (expanded ? 5 : 3.5), psPt.cy - (expanded ? 5 : 3.5), expanded ? 10 : 7, expanded ? 10 : 7);
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold ${expanded ? 8 : 6}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', psPt.cx, psPt.cy + 0.5);
    if (expanded) {
      ctx.fillStyle = '#9ec4ff';
      ctx.fillText('Police B-2', psPt.cx, psPt.cy - 9);
    }

    // Indian Hospitals Crosses (Red/White)
    for (const h of INDIAN_HOSPITALS) {
      const hp = toCanvas(h.centerX, h.centerZ);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(hp.cx - (expanded ? 5 : 3.5), hp.cy - (expanded ? 5 : 3.5), expanded ? 10 : 7, expanded ? 10 : 7);
      ctx.fillStyle = '#e03131';
      ctx.fillRect(hp.cx - (expanded ? 3.5 : 2.5), hp.cy - 1.2, expanded ? 7 : 5, 2.4);
      ctx.fillRect(hp.cx - 1.2, hp.cy - (expanded ? 3.5 : 2.5), 2.4, expanded ? 7 : 5);
      if (expanded) {
        ctx.fillStyle = '#ffb3b3';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(h.id === 'hosp_kovai_general' ? 'Gov Hospital' : 'Kovai Hospital', hp.cx, hp.cy - 9);
      }
    }
    ctx.textBaseline = 'alphabetic';

    // 7. Chai Adda Main Shop & Unlocked Branches
    const shopPt = toCanvas(0, 0);
    ctx.fillStyle = '#ffcb63';
    ctx.beginPath();
    ctx.arc(shopPt.cx, shopPt.cy, expanded ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (expanded) {
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdf8e';
      ctx.fillText('Chai Adda', shopPt.cx, shopPt.cy - 7);
    }

    for (const k of DISTRICT_KIOSK_SPOTS) {
      const unlocked = unlockedDistrictIds.includes(k.districtId);
      const pt = toCanvas(k.x, k.z);
      ctx.fillStyle = unlocked ? '#64e3b8' : 'rgba(180, 165, 145, 0.35)';
      ctx.beginPath();
      ctx.arc(pt.cx, pt.cy, expanded ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Active Waypoint Line + Beacon Marker
    const playerPt = toCanvas(playerX, playerZ);
    if (waypoint) {
      const wpPt = toCanvas(waypoint.x, waypoint.z);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#ff7b54';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(playerPt.cx, playerPt.cy);
      ctx.lineTo(wpPt.cx, wpPt.cy);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#ff6542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wpPt.cx, wpPt.cy, expanded ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(wpPt.cx, wpPt.cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8c. Kovai Petrol Bunk (F) and Bank ATMs (₹)
    {
      const fPt = toCanvas(-111.0, 19.5);
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(fPt.cx, fPt.cy, expanded ? 4.8 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (expanded) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('F', fPt.cx, fPt.cy + 0.5);
      }
      for (const atm of [
        { x: -50.5, z: 3.8 },
        { x: 100.5, z: 16.5 },
      ]) {
        const aPt = toCanvas(atm.x, atm.z);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(aPt.cx - 2.5, aPt.cy - 2.5, 5, 5);
      }
      // TN-38 RTO Office (R) & Kaveri Cinemas Theatre (T)
      const rtoPt = toCanvas(-72.0, -25.5);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(rtoPt.cx - 3.5, rtoPt.cy - 3.5, 7, 7);
      const thPt = toCanvas(-135.0, 31.2);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(thPt.cx - 3.5, thPt.cy - 3.5, 7, 7);
      if (expanded) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 6.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('R', rtoPt.cx, rtoPt.cy + 0.4);
        ctx.fillText('T', thPt.cx, thPt.cy + 0.4);
      }
    }

    // 8d. Live Police, 108 Ambulance & Combatant Radar Blips
    for (const blip of radarBlips) {
      const bPt = toCanvas(blip.x, blip.z);
      ctx.save();
      if (blip.kind === 'police') {
        ctx.fillStyle = blip.alert ? '#ff3b3b' : '#38bdf8';
        ctx.strokeStyle = '#0c1b33';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bPt.cx, bPt.cy, expanded ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'ambulance') {
        ctx.fillStyle = blip.alert ? '#ffffff' : '#f87171';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bPt.cx, bPt.cy, expanded ? 3.8 : 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = blip.kind === 'rowdy' ? '#f97316' : '#facc15';
        ctx.beginPath();
        ctx.arc(bPt.cx, bPt.cy, expanded ? 4.0 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8e. Active 108 Ambulance / Police Duty Callout Beacon
    if (dutyCallout) {
      const dPt = toCanvas(dutyCallout.x, dutyCallout.z);
      ctx.save();
      ctx.strokeStyle = dutyCallout.kind === 'ambulance' ? '#ff3b3b' : '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dPt.cx, dPt.cy, expanded ? 8 : 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = dutyCallout.kind === 'ambulance' ? '#ff6b6b' : '#60a5fa';
      ctx.beginPath();
      ctx.arc(dPt.cx, dPt.cy, expanded ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Player Arrow (forward direction in Three.js is (-sin(yaw), -cos(yaw)))
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    const angle = Math.atan2(fz, fx);
    ctx.save();
    ctx.translate(playerPt.cx, playerPt.cy);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(expanded ? 7 : 5.5, 0);
    ctx.lineTo(expanded ? -4.5 : -3.5, expanded ? -4.2 : -3.2);
    ctx.lineTo(expanded ? -2 : -1.5, 0);
    ctx.lineTo(expanded ? -4.5 : -3.5, expanded ? 4.2 : 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, playerYaw, unlockedDistrictIds, waypoint, expanded, widthPx, heightPx, worldSpanX, worldSpanZ, toCanvas, radarBlips, dutyCallout]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const rz = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const wx = CITY_WORLD_BOUNDS.minX + rx * worldSpanX;
    const wz = CITY_WORLD_BOUNDS.minZ + rz * worldSpanZ;

    // Clicking right near an existing waypoint toggles/removes it
    if (waypoint && Math.hypot(wx - waypoint.x, wz - waypoint.z) <= 14) {
      onClearWaypoint();
      return;
    }

    onSetWaypoint({
      x: Math.round(wx * 10) / 10,
      z: Math.round(wz * 10) / 10,
      label: resolveNearestLabel(wx, wz),
    });
  };

  const wpDist = waypoint ? Math.round(Math.hypot(waypoint.x - playerX, waypoint.z - playerZ)) : null;

  return (
    <div
      data-testid="minimap-widget"
      className={`fixed ${isTouchControlsActive ? 'bottom-44 right-3' : 'bottom-11 right-3'} z-20 pointer-events-auto rounded-xl border border-[#d4963a]/55 shadow-2xl shadow-black/75 overflow-hidden select-none`}
      style={{ backgroundColor: 'rgba(18, 13, 9, 0.92)' }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/10 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="h-2 w-2 rounded-full bg-[#64e3b8] shrink-0" />
          <span className="font-semibold text-[#f8ecd9] truncate">Kovai Nagar Map</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {waypoint && (
            <button
              type="button"
              data-testid="clear-waypoint-btn"
              onClick={onClearWaypoint}
              title="Remove active waypoint"
              className="px-1.5 py-0.5 rounded bg-[#5c2519] hover:bg-[#783121] text-[#ffd9ce] font-semibold cursor-pointer"
            >
              Remove Pin
            </button>
          )}
          <button
            type="button"
            data-testid="toggle-minimap-size-btn"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Shrink minimap' : 'Expand full Kovai Nagar map to set waypoint'}
            className="px-1.5 py-0.5 rounded bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/35 text-[#f5cb78] font-semibold cursor-pointer"
          >
            {expanded ? 'Shrink' : 'Expand'}
          </button>
        </div>
      </div>

      {/* Interactive Map Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="minimap-canvas"
        width={widthPx}
        height={heightPx}
        onClick={handleCanvasClick}
        onContextMenu={(e) => {
          e.preventDefault();
          onClearWaypoint();
        }}
        className="block cursor-crosshair"
        style={{ width: widthPx, height: heightPx }}
        title="Click anywhere on map to set waypoint · Click pin or Right-Click to remove"
      />

      {/* Footer: Legend or Waypoint Distance */}
      <div className="px-2.5 py-1 border-t border-white/10 text-[10px] flex items-center justify-between gap-2 text-[#cbb394]">
        {waypoint ? (
          <span className="truncate text-[#ffd27a] font-medium" title={waypoint.label}>
            Pin: {waypoint.label} · <strong className="font-mono-num">{wpDist}m</strong>
          </span>
        ) : (
          <span className="truncate">Click map to set waypoint</span>
        )}
        <span className="hidden sm:inline text-[9px] text-[#9ec4ba] shrink-0">
          {expanded ? 'Right-click clears' : 'Green=College · Blue=IT'}
        </span>
      </div>
    </div>
  );
};
