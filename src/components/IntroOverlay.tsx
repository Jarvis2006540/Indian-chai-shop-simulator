import React, { useCallback, useEffect, useRef, useState } from 'react';

interface IntroOverlayProps {
  onFinish: () => void;
}

export const IntroOverlay: React.FC<IntroOverlayProps> = ({ onFinish }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onFinish();
    }, 380);
  }, [onFinish]);

  useEffect(() => {
    const safetyTimer = window.setTimeout(finishIntro, 13000);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(safetyTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [finishIntro]);

  const toggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted && videoRef.current.paused) {
        void videoRef.current.play().catch(() => {});
      }
    }
  };

  return (
    <div
      data-testid="intro-overlay"
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#090605] select-none transition-opacity duration-400 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src="/videos/suryacs-presents-intro.mp4"
        autoPlay
        muted={muted}
        playsInline
        preload="auto"
        onCanPlay={() => setVideoReady(true)}
        onEnded={finishIntro}
        onError={finishIntro}
        className={`w-full h-full object-contain sm:object-cover transition-opacity duration-500 ${
          videoReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Fallback & brand slate while video buffers */}
      {!videoReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
          <p className="text-[11px] font-semibold tracking-[0.38em] text-[#d9b785] uppercase mb-3">
            Full Stack Web Solutions
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f8ecd9] tracking-wide mb-2">
            SURYACS WEBSOLUTIONS
          </h2>
          <p className="text-xs sm:text-sm tracking-[0.32em] text-[#e5a94c] uppercase">
            Presents
          </p>
        </div>
      )}

      {/* Subtle bottom studio bar & Skip control */}
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent">
        <div className="text-left">
          <p className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] text-[#e6c387] uppercase">
            Suryacs Websolutions Presents
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleSound}
            className="px-3.5 py-1.5 rounded-lg bg-black/55 hover:bg-black/80 border border-white/15 text-[#e8d6bc] text-xs font-medium transition-colors cursor-pointer"
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
          <button
            type="button"
            data-testid="skip-intro-btn"
            onClick={finishIntro}
            className="px-4 py-1.5 rounded-lg bg-[#d49235] hover:bg-[#e5a94c] text-[#170f09] text-xs font-semibold tracking-wide transition-colors cursor-pointer shadow-lg shadow-black/40"
          >
            Skip Intro
          </button>
        </div>
      </div>
    </div>
  );
};
