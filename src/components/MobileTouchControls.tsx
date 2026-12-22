import React, { useRef, useState } from 'react';
import type { InteractionActionType, InteractionPromptView } from '../core/interaction';
import { transformJoystickVector, transformTouchLookDelta } from '../core/viewportOrientation';

interface MobileTouchControlsProps {
  prompt: InteractionPromptView | null;
  forceShow: boolean;
  isTouchControlsActive: boolean;
  isCssRotatedLandscape: boolean;
  onVirtualMove: (x: number, y: number) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
  onTriggerAction: (action: InteractionActionType) => void;
  onJump?: () => void;
  onPunch?: () => void;
}

const MAX_JOYSTICK_RADIUS = 36;

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  prompt,
  forceShow,
  isTouchControlsActive,
  isCssRotatedLandscape,
  onVirtualMove,
  onTouchLookDelta,
  onTriggerAction,
  onJump,
  onPunch,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const visible = forceShow || isTouchControlsActive;
  if (!visible) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vec = transformJoystickVector(
      clientX - cx,
      clientY - cy,
      MAX_JOYSTICK_RADIUS,
      isCssRotatedLandscape,
    );
    setKnobOffset({ x: vec.knobX, y: vec.knobY });
    onVirtualMove(vec.moveX, vec.moveY);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };

  return (
    <div className="block" data-testid="mobile-touch-controls">
      {/* Right-Half Touch Camera Look Surface (360-degree swipe rotation in landscape) */}
      <div
        aria-label="Touch camera look pad"
        data-testid="touch-look-zone"
        className="fixed top-16 right-0 bottom-28 left-1/2 pointer-events-auto touch-none"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const rawDx = e.clientX - lastLookPos.current.x;
          const rawDy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          const delta = transformTouchLookDelta(rawDx, rawDy, isCssRotatedLandscape);
          onTouchLookDelta(delta.dx, delta.dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={() => {
          lookPointerId.current = null;
        }}
      />

      {/* Bottom-Left Analog Virtual Joystick (Sized cleanly for Landscape Mobile) */}
      <div
        ref={baseRef}
        role="group"
        aria-label="Virtual movement joystick"
        data-testid="virtual-joystick"
        className="fixed bottom-4 left-4 w-24 h-24 rounded-full border-2 border-[#d4963a]/50 pointer-events-auto touch-none flex items-center justify-center shadow-xl shadow-black/55"
        style={{ backgroundColor: 'rgba(20, 14, 10, 0.72)' }}
        onPointerDown={(e) => {
          if (joyPointerId.current !== null) return;
          joyPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={resetJoystick}
      >
        <div className="w-14 h-14 rounded-full border border-[#d4963a]/20 pointer-events-none" />
        <div
          className="absolute w-10 h-10 rounded-full border-2 border-[#f6d083] shadow-md pointer-events-none"
          style={{
            backgroundColor: '#b97b28',
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Bottom-Right Contextual Action, Jump & Punch Buttons */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          {onPunch && (
            <button
              type="button"
              data-testid="mobile-punch-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPunch();
              }}
              aria-label="Punch or Fight"
              className="h-10 px-3 rounded-lg border border-[#e05a3a]/70 bg-[#521e16]/90 text-[#ffe1d6] text-xs font-bold shadow-lg active:scale-95 cursor-pointer"
            >
              Punch
            </button>
          )}
          {onJump && (
            <button
              type="button"
              data-testid="mobile-jump-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onJump();
              }}
              aria-label="Jump"
              className="h-10 px-3 rounded-lg border border-[#5ba395]/70 bg-[#1a3a35]/90 text-[#d9f5ee] text-xs font-bold shadow-lg active:scale-95 cursor-pointer"
            >
              Jump
            </button>
          )}
        </div>
        {prompt?.secondaryLabel && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerAction('secondary');
            }}
            aria-label={`Action: ${prompt.secondaryLabel}`}
            className="min-h-10 px-3.5 py-2 rounded-lg border border-[#5ba395]/65 text-[#e2f7f2] text-xs font-semibold shadow-lg shadow-black/60 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 52, 46, 0.94)' }}
          >
            {prompt.secondaryLabel}
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerAction('primary');
          }}
          aria-label={prompt ? `Interact: ${prompt.primaryLabel}` : 'Interact'}
          data-testid="mobile-interact-btn"
          className={`min-h-11 min-w-[112px] px-4 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold shadow-lg shadow-black/65 active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap ${
            prompt
              ? prompt.available
                ? 'border-[#f4c062] text-[#170f09]'
                : 'border-[#e05a3a] text-[#ffe5dc]'
              : 'border-[#d4963a]/35 text-[#bfa98d]'
          }`}
          style={{
            backgroundColor: prompt
              ? prompt.available
                ? '#d9993c'
                : 'rgba(92, 32, 22, 0.92)'
              : 'rgba(20, 14, 10, 0.82)',
          }}
        >
          {prompt ? prompt.primaryLabel : 'Interact'}
        </button>
      </div>
    </div>
  );
};
