import React, { useRef, useState } from 'react';
import { Check, LocateFixed, Map, Zap } from 'lucide-react';

interface TouchControlsProps {
  dashReadyRatio: number;
  overviewMode: boolean;
  onJoystickChange: (dx: number, dy: number) => void;
  onDash: () => void;
  onAction: () => void;
  onToggleOverview: () => void;
}

const MAX_RADIUS = 38;

export const TouchControls: React.FC<TouchControlsProps> = ({
  dashReadyRatio,
  overviewMode,
  onJoystickChange,
  onDash,
  onAction,
  onToggleOverview,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    onJoystickChange(dx / MAX_RADIUS, dy / MAX_RADIUS);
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
      {/* Left Thumb: Virtual Analog Stick */}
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

      {/* Right Thumb: Camera Toggle + Action + Sprint */}
      <div className="mobile-action-cluster">
        <button
          type="button"
          className={`touch-mini-btn ${overviewMode ? 'active' : ''}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleOverview();
          }}
          aria-label={overviewMode ? 'Suivre Lilian' : 'Vue globale gare'}
        >
          {overviewMode ? <LocateFixed size={18} /> : <Map size={18} />}
          <span>{overviewMode ? 'Zoom' : 'Plan'}</span>
        </button>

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
            <Check size={22} strokeWidth={2.6} />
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
            <Zap size={22} fill="currentColor" />
            <span>Sprint</span>
          </button>
        </div>
      </div>
    </div>
  );
};
