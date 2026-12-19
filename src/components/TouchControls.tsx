import React, { useRef, useState } from 'react';
import { Check, Zap } from 'lucide-react';

interface TouchControlsProps {
  dashReadyRatio: number;
  overviewMode: boolean;
  onJoystickChange: (dx: number, dy: number) => void;
  onDash: () => void;
  onAction: () => void;
  onToggleOverview: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  dashReadyRatio,
  onJoystickChange,
  onDash,
  onAction,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxR = Math.max(18, rect.width * 0.36);
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy, active: true });
    onJoystickChange(dx / maxR, dy / maxR);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const resetStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onJoystickChange(0, 0);
  };

  return (
    <div className="mobile-touch-layer" aria-label="Contrôles tactiles">
      {/* Left Thumb: Translucent Compact Virtual Analog Stick */}
      <div
        ref={baseRef}
        className={`virtual-stick-base ${knob.active ? 'active' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
      >
        <div
          className="virtual-stick-knob"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb: Compact Action + Sprint */}
      <div className="mobile-action-cluster">
        <div className="mobile-main-btns">
          <button
            type="button"
            className="touch-circle-btn action"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction();
            }}
            aria-label="Action rapide"
          >
            <Check size={18} strokeWidth={2.8} />
            <span>Action</span>
          </button>

          <button
            type="button"
            className={`touch-circle-btn sprint ${dashReadyRatio >= 0.99 ? 'ready' : 'cooling'}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onDash();
            }}
            aria-label="Sprint"
          >
            <Zap size={18} fill="currentColor" />
            <span>Sprint</span>
          </button>
        </div>
      </div>
    </div>
  );
};
