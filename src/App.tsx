import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Play, Zap } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { LandscapeGuard } from './components/LandscapeGuard';
import { MiniGameView } from './components/MiniGameView';
import { MobileHomeScreen } from './components/MobileHomeScreen';
import { Runner3DView } from './components/Runner3DView';
import {
  CarnetModal,
  EndReportOverlay,
  MeetingOverlay,
} from './components/Overlays';
import { TouchControls } from './components/TouchControls';
import { BioRailEngine } from './game/engine';
import { MiniGameId } from './game/minigames';
import { renderGame } from './game/renderer';
import { GameMode, HudSnapshot } from './game/types';

export const App: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BioRailEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [carnetOpen, setCarnetOpen] = useState(false);
  const [activeMiniGame, setActiveMiniGame] = useState<MiniGameId | null>(null);
  const [runner3DActive, setRunner3DActive] = useState(false);

  useEffect(() => {
    const engine = new BioRailEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.emitHud();

    const syncCanvasSize = () => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (!stage || !canvas) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const cssW = Math.floor(rect.width);
      const cssH = Math.floor(rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      engine.setViewportSize(cssW, cssH);
    };

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      // Always keep canvas physical size & camera viewport in sync even after returning from mini-games!
      syncCanvasSize();
      engine.update(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderGame(ctx, engine);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      engine.keys.add(e.code);

      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engine.triggerDash();
      }
      if (e.code === 'KeyE' || e.code === 'Enter') {
        engine.triggerActionBoost();
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (engine.phase === 'playing') {
          engine.togglePause();
          setPaused(engine.paused);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.keys.delete(e.code);
    };

    const onBlur = () => {
      engine.keys.clear();
      engine.setJoystick(0, 0);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleStart = (_mode: GameMode) => {
    setActiveMiniGame(null);
    setCarnetOpen(false);
    setPaused(false);
    setRunner3DActive(true);
  };

  const handleStartMiniGame = (id: MiniGameId) => {
    setCarnetOpen(false);
    setPaused(false);
    setRunner3DActive(false);
    setActiveMiniGame(id);
  };

  const handleExitMiniGame = () => {
    setActiveMiniGame(null);
    setRunner3DActive(false);
    engineRef.current?.returnToTitle();
  };

  const handleTogglePause = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.togglePause();
    setPaused(eng.paused);
  };

  const handleOpenCarnet = () => {
    const eng = engineRef.current;
    if (eng && eng.phase === 'playing' && !eng.paused) {
      eng.togglePause();
      setPaused(true);
    }
    setCarnetOpen(true);
  };

  const handleCloseCarnet = () => {
    setCarnetOpen(false);
  };

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    eng.handleCanvasTap(localX, localY);
  };

  if (runner3DActive) {
    return (
      <>
        <Runner3DView
          muted={hud?.muted ?? false}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onExitHome={handleExitMiniGame}
        />
        <LandscapeGuard />
      </>
    );
  }

  if (activeMiniGame) {
    return (
      <>
        <MiniGameView
          gameId={activeMiniGame}
          muted={hud?.muted ?? false}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onExitHome={handleExitMiniGame}
        />
        <LandscapeGuard />
      </>
    );
  }

  return (
    <div className="app-shell">
      {hud && hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          paused={paused}
          onTogglePause={handleTogglePause}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenCarnet={handleOpenCarnet}
          onToggleOverview={() => engineRef.current?.toggleOverviewMode()}
          onExitHome={() => {
            setPaused(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      <main className="stage-wrapper" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="game-canvas"
          onPointerDown={handleCanvasPointer}
          aria-label="Aire de jeu Gare de Paris-Austerlitz"
        />

        {/* Event / Act transition banner */}
        {hud?.phase === 'playing' && hud.bannerMessage && (
          <div className={`stage-banner tone-${hud.bannerMessage.tone}`}>
            <div className="stage-banner-title">{hud.bannerMessage.title}</div>
            <div className="stage-banner-sub">{hud.bannerMessage.subtitle}</div>
          </div>
        )}

        {/* Urgent ICPE / Non-conformity warning toast (shown cleanly when no act banner is active) */}
        {hud?.phase === 'playing' && hud.urgentAlert && !hud.bannerMessage && (
          <div className="urgent-toast">
            <AlertTriangle size={14} />
            <span>{hud.urgentAlert}</span>
          </div>
        )}

        {/* Mobile Touch Controls (virtual thumbstick + Sprint/Action/Plan buttons) */}
        {hud?.phase === 'playing' && !paused && !carnetOpen && (
          <TouchControls
            dashReadyRatio={hud.dashReadyRatio}
            overviewMode={hud.overviewMode}
            onJoystickChange={(dx, dy) => engineRef.current?.setJoystick(dx, dy)}
            onDash={() => engineRef.current?.triggerDash()}
            onAction={() => engineRef.current?.triggerActionBoost()}
            onToggleOverview={() => engineRef.current?.toggleOverviewMode()}
          />
        )}

        {/* Pause quick overlay */}
        {hud?.phase === 'playing' && paused && !carnetOpen && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="modal-board" style={{ maxWidth: 420, textAlign: 'center' }}>
              <h2 className="display-font" style={{ margin: '0 0 8px', fontSize: 24, color: '#fff' }}>
                Mission en pause
              </h2>
              <p style={{ margin: '0 0 20px', fontSize: 14, color: '#cbd5e1' }}>
                Gare de Paris-Austerlitz — Acte {hud.stats.act} · Valorisation à{' '}
                {hud.stats.valorisationRate.toFixed(1)} %
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
                <button type="button" className="btn-primary" onClick={handleTogglePause}>
                  <Play size={16} fill="currentColor" />
                  Reprendre
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setPaused(false);
                    engineRef.current?.returnToTitle();
                  }}
                >
                  Accueil Gare
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Desktop Footer Strip (hidden on mobile where virtual thumbstick lives) */}
      {hud?.phase === 'playing' && (
        <footer className="bottom-controls-dock">
          <button
            type="button"
            className="dash-pill-btn"
            onClick={() => engineRef.current?.triggerDash()}
            disabled={hud.dashReadyRatio < 0.99}
          >
            <Zap size={13} />
            <span>{hud.dashReadyRatio >= 0.99 ? 'Sprint prêt (Espace)' : 'Recharge...'}</span>
          </button>
          <span
            style={{
              color: hud.nearestPrompt ? '#f8fafc' : '#94a3b8',
              fontWeight: hud.nearestPrompt ? 700 : 500,
            }}
          >
            {hud.nearestPrompt ??
              'Cliquez une station ou déplacez Lilian (ZQSD / Flèches) · E pour accélérer'}
          </span>
        </footer>
      )}

      {hud?.phase === 'title' && (
        <MobileHomeScreen
          smeHighScore={hud.stats.highScore}
          muted={hud.muted}
          onStartSme={handleStart}
          onStartMiniGame={handleStartMiniGame}
          onOpenCarnet={handleOpenCarnet}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud?.phase === 'meeting' && (
        <MeetingOverlay
          hud={hud}
          onSelectUpgrade={(id) => engineRef.current?.selectUpgrade(id)}
        />
      )}

      {(hud?.phase === 'victory' || hud?.phase === 'gameover') && (
        <EndReportOverlay
          hud={hud}
          onReplay={handleStart}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud && carnetOpen && <CarnetModal hud={hud} onClose={handleCloseCarnet} />}

      <LandscapeGuard />
    </div>
  );
};
