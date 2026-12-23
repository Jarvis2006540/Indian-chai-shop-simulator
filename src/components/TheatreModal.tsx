import React, { useEffect, useRef, useState } from 'react';
import {
  THEATRE_MOVIES,
  THEATRE_TICKET_TIERS,
  type CinemaLightZones,
  type CinemaPlaybackState,
  type SeatTierId,
  type TheatreSnapshot,
} from '../core/theatreSystem';
import {
  BANNER_THEMES,
  type BannerSummary,
} from '../engine/theatreBannerRenderer';

interface ServerMovieItem {
  name: string;
  url: string;
  size: number;
  source: string;
}

interface TheatreModalProps {
  open: boolean;
  snapshot: TheatreSnapshot;
  cashBalance: number;
  cinemaState: CinemaPlaybackState;
  banners: BannerSummary[];
  initialTab?: 'tickets' | 'cinema' | 'banners';
  onBuyTicket: (tier: SeatTierId) => void;
  onSwitchMovie: (movieIndex: number) => void;
  onToggleHousefull: (full: boolean) => void;
  onPlayDemoReel: () => void;
  onPlayVideoUrl: (url: string, title: string) => void;
  onToggleCinemaPlay: () => void;
  onSetCinemaMuted: (muted: boolean) => void;
  onSeekCinema: (sec: number) => void;
  onSetLightZone: (zone: keyof CinemaLightZones, val: number) => void;
  onApplyLightPreset: (preset: 'showtime' | 'intermission' | 'housefull') => void;
  onSitInTier: (tier: SeatTierId) => void;
  onUpdateBannerText: (
    bannerId: string,
    patch: { title?: string; subtitle?: string; bgHex?: string; fgHex?: string; accentHex?: string },
  ) => void;
  onUploadBannerImage: (bannerId: string, dataUrl: string, fileName: string) => void;
  onResetBanner: (bannerId: string) => void;
  onClose: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const TheatreModal: React.FC<TheatreModalProps> = ({
  open,
  snapshot,
  cashBalance,
  cinemaState,
  banners,
  initialTab = 'tickets',
  onBuyTicket,
  onSwitchMovie,
  onToggleHousefull,
  onPlayDemoReel,
  onPlayVideoUrl,
  onToggleCinemaPlay,
  onSetCinemaMuted,
  onSeekCinema,
  onSetLightZone,
  onApplyLightPreset,
  onSitInTier,
  onUpdateBannerText,
  onUploadBannerImage,
  onResetBanner,
  onClose,
}) => {
  const [tab, setTab] = useState<'tickets' | 'cinema' | 'banners'>(initialTab);
  const [activeBannerId, setActiveBannerId] = useState<string>('flex');
  const [serverMovies, setServerMovies] = useState<ServerMovieItem[]>([]);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const bannerImgInputRef = useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'cinema') return;
    let cancelled = false;
    void fetch('/api/movies')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { movies?: ServerMovieItem[] } | null) => {
        if (!cancelled && data?.movies) {
          setServerMovies(data.movies);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, tab]);

  if (!open) return null;

  const activeBanner = banners.find((b) => b.id === activeBannerId) ?? banners[0] ?? null;

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadStatus(`Loading "${file.name}"...`);
    try {
      const resp = await fetch('/api/movies/upload', {
        method: 'POST',
        headers: { 'x-file-name': encodeURIComponent(file.name) },
        body: file,
      });
      if (resp.ok) {
        const res = (await resp.json()) as { movie?: ServerMovieItem };
        if (res.movie) {
          setServerMovies((prev) => [res.movie!, ...prev.filter((m) => m.name !== res.movie!.name)]);
          onPlayVideoUrl(res.movie.url, res.movie.name);
          setUploadStatus(`Uploaded & playing "${res.movie.name}" on screen!`);
          return;
        }
      }
    } catch {
      // Fallback to in-browser ObjectURL playback in preview/Electron builds
    }

    const blobUrl = URL.createObjectURL(file);
    onPlayVideoUrl(blobUrl, file.name);
    setUploadStatus(`Playing local file "${file.name}" on Kaveri 4K Screen!`);
  };

  const handleBannerImgChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeBanner) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadBannerImage(activeBanner.id, reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="station-modal"
        style={{ maxWidth: 680, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Kaveri Cinemas 4K Laser · {snapshot.activeShowSlotLabel}</div>
            <h2>{snapshot.movie.title}</h2>
            <div style={{ fontSize: 12, opacity: 0.85 }}>
              {snapshot.movie.tamilTag} · {snapshot.movie.durationLabel}
            </div>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: 8, margin: '10px 0 14px', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'tickets', label: '🎟 Box Office & Shows' },
              { id: 'cinema', label: '🎬 Movie Player & Dimmers' },
              { id: 'banners', label: '🖼 Banner & Poster Studio' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{ fontSize: 12, padding: '7px 12px' }}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'tickets' && (
          <>
            {/* Dynamic Housefull / Seat Availability Board */}
            <div
              style={{
                margin: '0 0 12px',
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
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 15,
                    color: snapshot.isHousefull ? '#fde047' : '#86efac',
                  }}
                >
                  {snapshot.isHousefull
                    ? 'SHOW HOUSEFULL (ALL 170 SEATS SOLD OUT)'
                    : `TICKETS AVAILABLE: ${snapshot.availableSeats} / ${snapshot.totalSeats}`}
                </div>
                <div style={{ fontSize: 11.5, opacity: 0.85 }}>
                  {snapshot.playerTicketSeatLabel
                    ? `Your Seat: ${snapshot.playerTicketSeatLabel} — Step through entrance glass doors!`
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
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 10,
                marginBottom: 14,
              }}
            >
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

            {/* Now Showing Selector */}
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: '#fde68a' }}>
              Now Playing Across Kaveri Screen 1 (Switch Show &amp; Trailer):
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
                      style={{
                        width: '100%',
                        height: 68,
                        objectFit: 'cover',
                        borderRadius: 6,
                        marginBottom: 6,
                      }}
                    />
                    <div style={{ fontSize: 11, fontWeight: 700, lineHeight: 1.2 }}>{m.title}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === 'cinema' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Cinema Playback Bar */}
            <div
              style={{
                padding: '12px',
                borderRadius: 10,
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fde047' }}>
                  Screen Playback: {cinemaState.title}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    onClick={onToggleCinemaPlay}
                  >
                    {cinemaState.playing ? '⏸ Pause' : '▶ Play'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    onClick={() => onSetCinemaMuted(!cinemaState.muted)}
                  >
                    {cinemaState.muted ? '🔇 Unmute' : '🔊 Sound On'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    onClick={onPlayDemoReel}
                  >
                    🎞 Demo Reel
                  </button>
                </div>
              </div>

              {/* Timeline Scrubber */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, fontFamily: 'monospace' }}>
                  {formatClock(cinemaState.currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(cinemaState.duration || 60))}
                  step={1}
                  value={Math.min(
                    Math.floor(cinemaState.currentTime),
                    Math.max(1, Math.floor(cinemaState.duration || 60)),
                  )}
                  onChange={(e) => onSeekCinema(Number(e.target.value))}
                  style={{ flex: 1, cursor: 'pointer' }}
                />
                <span style={{ fontSize: 11, fontFamily: 'monospace' }}>
                  {formatClock(cinemaState.duration || 60)}
                </span>
              </div>

              {/* Upload custom MP4/WebM + quick seat view */}
              <div
                style={{
                  marginTop: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    ref={videoFileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                    onChange={handleVideoFileSelect}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    onClick={() => videoFileInputRef.current?.click()}
                  >
                    📁 Upload / Play Local Movie (MP4/WebM)
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    style={{ fontSize: 11 }}
                    onClick={() => {
                      onSitInTier('circle');
                      onClose();
                    }}
                  >
                    👁 View from Orchestra
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    style={{ fontSize: 11 }}
                    onClick={() => {
                      onSitInTier('balcony');
                      onClose();
                    }}
                  >
                    👁 View from VIP Balcony
                  </button>
                </div>
              </div>

              {uploadStatus && (
                <div style={{ marginTop: 6, fontSize: 11, color: '#86efac' }}>{uploadStatus}</div>
              )}

              {serverMovies.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4 }}>
                    Available Videos (`movies/` &amp; Bundled Trailers):
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {serverMovies.slice(0, 8).map((mv) => (
                      <button
                        key={mv.url}
                        type="button"
                        className="btn btn-quiet"
                        style={{ fontSize: 11, padding: '4px 8px' }}
                        onClick={() => onPlayVideoUrl(mv.url, mv.name)}
                      >
                        ▶ {mv.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Stage Spotlight & House Light Multi-Zone Dimmer Panel */}
            <div
              style={{
                padding: '12px',
                borderRadius: 10,
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: '#facc15' }}>
                  Stage Spotlight &amp; House Light Dimmer
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(
                    [
                      { id: 'showtime', label: 'Showtime Dim' },
                      { id: 'intermission', label: 'Intermission' },
                      { id: 'housefull', label: 'House Full' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: 11, padding: '4px 9px' }}
                      onClick={() => onApplyLightPreset(preset.id)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(
                  [
                    {
                      key: 'stageSpot',
                      label: 'Stage Spotlights',
                      hint: 'Curtains & Proscenium',
                    },
                    {
                      key: 'screenGlow',
                      label: 'Screen Backglow',
                      hint: 'Auditorium Bounce',
                    },
                    {
                      key: 'orchestraHouse',
                      label: 'Orchestra House',
                      hint: 'GF Ceiling Wash',
                    },
                    {
                      key: 'balconyHouse',
                      label: 'Balcony & Foyer',
                      hint: '2F Tier & Lobby',
                    },
                  ] as { key: keyof CinemaLightZones; label: string; hint: string }[]
                ).map((z) => {
                  const pct = Math.round(cinemaState.lights[z.key] * 100);
                  return (
                    <div key={z.key}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 11.5,
                          marginBottom: 2,
                        }}
                      >
                        <span>
                          <strong>{z.label}</strong>{' '}
                          <span style={{ opacity: 0.7 }}>· {z.hint}</span>
                        </span>
                        <span style={{ fontFamily: 'monospace', color: '#fde047' }}>{pct}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={pct}
                        onChange={(e) => onSetLightZone(z.key, parseInt(e.target.value, 10) / 100)}
                        style={{ width: '100%', cursor: 'pointer' }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'banners' && activeBanner && (
          <div
            style={{
              padding: '12px',
              borderRadius: 10,
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid rgba(255,255,255,0.14)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fde047' }}>
              Change Kaveri Cinemas Exterior Flex Hoarding, Portico Posters &amp; Nameplate
            </div>

            {banners.length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {banners.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={b.id === activeBanner.id ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    onClick={() => setActiveBannerId(b.id)}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 11.5, marginBottom: 4, opacity: 0.85 }}>
                Banner Title
              </label>
              <input
                type="text"
                value={activeBanner.title}
                onChange={(e) => onUpdateBannerText(activeBanner.id, { title: e.target.value })}
                placeholder="Enter banner title..."
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: 6,
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: '#090d16',
                  color: '#ffffff',
                  fontSize: 12.5,
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11.5, marginBottom: 4, opacity: 0.85 }}>
                Subtitle / Showtime
              </label>
              <input
                type="text"
                value={activeBanner.subtitle}
                onChange={(e) => onUpdateBannerText(activeBanner.id, { subtitle: e.target.value })}
                placeholder="Subtitle or show timings..."
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: 6,
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: '#090d16',
                  color: '#ffffff',
                  fontSize: 12.5,
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {BANNER_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    onClick={() =>
                      onUpdateBannerText(activeBanner.id, {
                        bgHex: t.bg,
                        fgHex: t.fg,
                        accentHex: t.accent,
                      })
                    }
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 5,
                      backgroundColor: t.bg,
                      border:
                        activeBanner.bgHex === t.bg && activeBanner.mode === 'text'
                          ? '2px solid #ffffff'
                          : '1px solid rgba(255,255,255,0.3)',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  ref={bannerImgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={handleBannerImgChange}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ fontSize: 11.5, padding: '6px 10px' }}
                  onClick={() => bannerImgInputRef.current?.click()}
                >
                  🖼 Upload Custom Image
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  style={{ fontSize: 11.5, padding: '6px 10px' }}
                  onClick={() => onResetBanner(activeBanner.id)}
                >
                  ↺ Reset
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          style={{
            marginTop: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 11, opacity: 0.75 }}>
            Tip: Open front glass doors [E] to explore the Foyer, Balcony Stairs &amp; 4K Dolby Hall!
          </span>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
