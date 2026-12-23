import React from 'react';

interface TitleOverlayProps {
  hasSavedGame: boolean;
  onStartNew: () => void;
  onContinueSave: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSavedGame,
  onStartNew,
  onContinueSave,
  onOpenTutorial,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none overflow-hidden">
      {/* Main Menu Background Video */}
      <video
        src="/videos/loading-bg.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(16, 11, 8, 0.92) 0%, rgba(16, 11, 8, 0.74) 36%, rgba(16, 11, 8, 0.22) 66%, rgba(16, 11, 8, 0.1) 100%)',
        }}
      />

      {/* Left-third negative-space hero lockup */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-16">
        <div className="max-w-md pointer-events-auto">
          {/* Bespoke inline SVG Title Crest & Wordmark */}
          <svg
            viewBox="0 0 420 158"
            className="w-full max-w-[400px] h-auto mb-5 overflow-visible"
            role="img"
            aria-label="Coimbatore City — Chai shop"
          >
            <defs>
              <linearGradient id="brassCrest" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f6d083" />
                <stop offset="55%" stopColor="#d4963a" />
                <stop offset="100%" stopColor="#945b1c" />
              </linearGradient>
            </defs>

            {/* Brass Samovar Emblem Silhouette */}
            <g transform="translate(8, 6)">
              {/* Steam wisps */}
              <path
                d="M28 16 C25 10, 32 7, 29 2"
                fill="none"
                stroke="#f2d6a7"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.75"
              />
              <path
                d="M37 18 C34 12, 41 9, 38 4"
                fill="none"
                stroke="#f2d6a7"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.55"
              />
              {/* Samovar dome & body */}
              <path
                d="M22 24 L42 24 L37 19 L27 19 Z"
                fill="url(#brassCrest)"
              />
              <circle cx="32" cy="17.5" r="2.2" fill="#f6d083" />
              <path
                d="M19 26 L45 26 C47 36, 46 47, 42 54 L22 54 C18 47, 17 36, 19 26 Z"
                fill="url(#brassCrest)"
                stroke="#23160d"
                strokeWidth="1.4"
              />
              {/* Decorative waist band */}
              <rect x="19" y="38" width="26" height="3.2" fill="#8b4523" />
              {/* Spigot */}
              <path
                d="M45 43 L53 43 L53 49"
                fill="none"
                stroke="#f6d083"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Base */}
              <path d="M23 54 L41 54 L44 60 L20 60 Z" fill="#b8762a" />
            </g>

            {/* Ornamental Divider Line */}
            <line x1="78" y1="36" x2="404" y2="36" stroke="#fb923c" strokeWidth="1" opacity="0.55" />
            <circle cx="78" cy="36" r="2.5" fill="#fb923c" />

            {/* City Tag Kicker */}
            <text
              x="88"
              y="28"
              fill="#e4c89f"
              fontSize="11"
              fontWeight="600"
              letterSpacing="2.8"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              OPEN WORLD SIMULATOR
            </text>

            {/* Bold White Primary Name */}
            <text
              x="10"
              y="88"
              fill="#ffffff"
              fontSize="41"
              fontWeight="800"
              letterSpacing="-0.5"
              fontFamily="Fraunces, Georgia, serif"
              stroke="#120b07"
              strokeWidth="4.5"
              paintOrder="stroke fill"
            >
              Coimbatore City
            </text>

            {/* Medium Size Orange Subtitle */}
            <text
              x="12"
              y="122"
              fill="#f97316"
              fontSize="26"
              fontWeight="600"
              letterSpacing="0.4"
              fontFamily="Plus Jakarta Sans, sans-serif"
              stroke="#140c07"
              strokeWidth="3.2"
              paintOrder="stroke fill"
            >
              Chai shop
            </text>

            {/* Subtitle line */}
            <text
              x="12"
              y="146"
              fill="#e4c89f"
              fontSize="12.5"
              fontWeight="500"
              letterSpacing="0.4"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Drive · Brew · Explore Colleges, IT Parks &amp; Kaveri 4K Theatre
            </text>
          </svg>

          <p className="text-sm sm:text-base text-[#dcc8ae] leading-relaxed mb-7 max-w-sm">
            Roll up the steel shutter at sunrise, fire the gas stove, boil fresh milk with crushed ginger and cardamom, and grow a beloved Coimbatore brass chai kadai.
          </p>

          {/* Primary & Secondary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={hasSavedGame ? onContinueSave : onStartNew}
              className="px-6 py-3 rounded-lg bg-[#d49235] hover:bg-[#e2a346] active:scale-[0.99] text-[#170f09] font-semibold text-sm tracking-wide transition-all cursor-pointer shadow-lg shadow-black/40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d28c]"
            >
              {hasSavedGame ? 'Continue Shop Shift' : 'Open Chai Shop'}
            </button>

            {hasSavedGame && (
              <button
                type="button"
                onClick={onStartNew}
                className="px-4 py-3 rounded-lg bg-[#241912] hover:bg-[#312219] border border-[#c9934a]/35 text-[#f2e2cb] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d28c]"
              >
                New Day 1
              </button>
            )}

            <button
              type="button"
              data-testid="title-tutorial-btn"
              onClick={onOpenTutorial}
              className="px-4 py-3 rounded-lg bg-[#241912] hover:bg-[#312219] border border-[#d4963a]/45 text-[#f5cb78] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d28c]"
            >
              How to Play (H)
            </button>

            <button
              type="button"
              data-testid="title-settings-btn"
              onClick={onOpenSettings}
              className="px-4 py-3 rounded-lg bg-[#241912] hover:bg-[#312219] border border-[#c9934a]/35 text-[#f2e2cb] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d28c]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#d4963a]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
              Settings
            </button>
            {typeof window !== 'undefined' && window.chaiDesktop?.isDesktop && (
              <>
                <button
                  type="button"
                  onClick={() => window.chaiDesktop?.toggleFullscreen()}
                  className="px-3.5 py-3 rounded-lg bg-[#241912] hover:bg-[#312219] border border-[#c9934a]/35 text-[#f2e2cb] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d28c]"
                  title="Toggle Fullscreen (F11)"
                >
                  Fullscreen (F11)
                </button>
                <button
                  type="button"
                  onClick={() => window.chaiDesktop?.quitApp()}
                  className="px-3.5 py-3 rounded-lg bg-[#3c1b14] hover:bg-[#52241b] border border-red-400/35 text-red-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
                >
                  Exit to Windows
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="relative z-10 px-6 sm:px-12 lg:px-16 pb-6">
        <p className="text-xs text-[#cbb69a] tracking-wide hud-text-shadow">
          WASD Move · Shift Sprint · 360° Mouse Look · E / Click Interact · Esc Unlock · P Pause
        </p>
      </div>
    </div>
  );
};
