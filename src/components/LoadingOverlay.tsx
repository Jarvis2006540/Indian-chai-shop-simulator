import React from 'react';

interface LoadingOverlayProps {
  percent: number;
  label: string;
  ready: boolean;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  percent,
  label,
  ready,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      data-testid="loading-overlay"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 select-none transition-opacity duration-200 ${
        ready ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(44, 28, 17, 0.96) 0%, rgba(18, 13, 10, 0.99) 68%, #120d0a 100%)',
      }}
    >
      {/* Lightweight ambient glow backdrop (avoids duplicate boot MP4 CPU decode stutter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(249, 115, 22, 0.14) 0%, rgba(18, 13, 10, 0.94) 65%, #120d0a 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center">
        {/* Brass Samovar Emblem */}
        <svg
          viewBox="0 0 64 64"
          className="w-16 h-16 mb-4 drop-shadow-[0_6px_18px_rgba(212,150,58,0.28)]"
          role="img"
          aria-label="Chai Empire Loading"
        >
          <defs>
            <linearGradient id="loadBrass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f6d083" />
              <stop offset="55%" stopColor="#d4963a" />
              <stop offset="100%" stopColor="#945b1c" />
            </linearGradient>
          </defs>
          <path
            d="M27 16 C24 10, 31 7, 28 2"
            fill="none"
            stroke="#f2d6a7"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M36 18 C33 12, 40 9, 37 4"
            fill="none"
            stroke="#f2d6a7"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path d="M22 24 L42 24 L37 19 L27 19 Z" fill="url(#loadBrass)" />
          <circle cx="32" cy="17.5" r="2.2" fill="#f6d083" />
          <path
            d="M19 26 L45 26 C47 36, 46 47, 42 54 L22 54 C18 47, 17 36, 19 26 Z"
            fill="url(#loadBrass)"
            stroke="#23160d"
            strokeWidth="1.4"
          />
          <rect x="19" y="38" width="26" height="3.2" fill="#8b4523" />
          <path
            d="M45 43 L53 43 L53 49"
            fill="none"
            stroke="#f6d083"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M23 54 L41 54 L44 60 L20 60 Z" fill="#b8762a" />
        </svg>

        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-1">
          Coimbatore City
        </h1>
        <h2 className="text-lg sm:text-xl font-semibold text-[#f97316] tracking-wide mb-2">
          Chai shop
        </h2>
        <p className="text-xs text-[#cbb59a] mb-6">
          Open World City · Colleges · IT Parks · Vehicle Driving
        </p>

        {/* Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-[#241912] border border-[#5a3e22]/55 overflow-hidden shadow-inner mb-2.5">
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-out"
            style={{
              width: `${clamped}%`,
              background: 'linear-gradient(90deg, #b8762a 0%, #e5a94c 55%, #f6d083 100%)',
            }}
          />
        </div>

        <div className="w-full flex items-center justify-between text-xs text-[#d6bfa1]">
          <span className="truncate pr-3">{label}</span>
          <span className="font-mono-num font-semibold text-[#f3cb7b] shrink-0">{clamped}%</span>
        </div>
      </div>
    </div>
  );
};
