import React, { useCallback, useEffect, useRef, useState } from 'react';

interface IntroOverlayProps {
  onFinish: () => void;
}

export const IntroOverlay: React.FC<IntroOverlayProps> = ({ onFinish }) => {
  const finishedRef = useRef(false);
  const [exiting, setExiting] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onFinish();
    }, 380);
  }, [onFinish]);

  useEffect(() => {
    const autoTimer = window.setTimeout(finishIntro, 2400);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [finishIntro]);

  return (
    <div
      data-testid="intro-overlay"
      onClick={finishIntro}
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#090605] select-none transition-opacity duration-400 cursor-pointer ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center justify-center px-6 text-center pointer-events-none">
        <h2
          className="font-display text-3xl sm:text-5xl font-bold tracking-wide mb-3"
          style={{ color: '#ff7a18' }}
        >
          Suryacs websolutions
        </h2>
        <p
          className="text-sm sm:text-base font-medium tracking-[0.35em] uppercase"
          style={{ color: '#ffffff' }}
        >
          Presents
        </p>
      </div>

      <button
        type="button"
        data-testid="skip-intro-btn"
        onClick={(e) => {
          e.stopPropagation();
          finishIntro();
        }}
        className="absolute bottom-6 right-6 px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold tracking-wide transition-colors cursor-pointer"
      >
        Skip
      </button>
    </div>
  );
};
