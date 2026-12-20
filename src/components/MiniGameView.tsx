import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audio } from '../game/audio';
import {
  createMiniGame,
  MiniGameController,
  MiniGameHud,
  MiniGameId,
} from '../game/minigames';

interface MiniGameViewProps {
  gameId: MiniGameId;
  muted: boolean;
  onToggleMute: () => void;
  onExitHome: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const MiniGameView: React.FC<MiniGameViewProps> = ({
  gameId,
  muted,
  onToggleMute,
  onExitHome,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<MiniGameController | null>(null);

  const [hud, setHud] = useState<MiniGameHud | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  useEffect(() => {
    const game = createMiniGame(gameId);
    gameRef.current = game;
    setHud(game.getHud());
    setPaused(false);

    let cssW = 960;
    let cssH = 480;

    const syncSize = () => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (!stage || !canvas) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      cssW = Math.floor(rect.width);
      cssH = Math.floor(rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (stageRef.current) ro.observe(stageRef.current);

    let rafId = 0;
    let last = performance.now();
    let hudAcc = 0;

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      syncSize();
      if (!pausedRef.current) {
        game.update(dt);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          game.render(ctx, cssW, cssH);
        }
      }

      hudAcc += dt;
      if (hudAcc >= 0.08) {
        hudAcc = 0;
        setHud(game.getHud());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        setPaused((p) => !p);
        return;
      }
      game.setKey(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => game.setKey(e.code, false);
    const onBlur = () => game.clearKeys();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [gameId]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const game = gameRef.current;
    if (!canvas || !game || paused) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    game.pointerDown(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const game = gameRef.current;
    if (!canvas || !game || paused) return;
    const rect = canvas.getBoundingClientRect();
    game.pointerMove(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const game = gameRef.current;
    if (!canvas || !game) return;
    const rect = canvas.getBoundingClientRect();
    game.pointerUp(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };

  const handleRestart = () => {
    setPaused(false);
    gameRef.current?.restart();
    if (gameRef.current) setHud(gameRef.current.getHud());
  };

  const rankColors: Record<'S' | 'A' | 'B' | 'C', { bg: string; fg: string }> = {
    S: { bg: '#10b981', fg: '#03261d' },
    A: { bg: '#2563eb', fg: '#ffffff' },
    B: { bg: '#f59e0b', fg: '#422006' },
    C: { bg: '#334155', fg: '#f8fafc' },
  };

  return (
    <div className="app-shell">
      {/* Slim Landscape Mini-Game HUD */}
      {hud && (
        <header className="mini-hud-bar" aria-label={hud.title}>
          <div className="mini-hud-left">
            <button
              type="button"
              className="icon-btn"
              onClick={onExitHome}
              title="Retour aux jeux"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="hud-brand-pill">
              <span className="hud-act-tag">{hud.title.split('·')[0].trim()}</span>
              <span
                className="tabular"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 800 }}
              >
                <Clock size={12} color="#94a3b8" />
                {formatClock(hud.timeLeft)}
              </span>
            </div>
          </div>

          <div className="mini-hud-stats">
            <div className="mini-stat-pill">
              <span className="mini-stat-lbl">{hud.primaryLabel}</span>
              <strong className="tabular">{hud.primaryValue}</strong>
            </div>
            <div className="mini-stat-pill">
              <span className="mini-stat-lbl">{hud.secondaryLabel}</span>
              <strong className="tabular">{hud.secondaryValue}</strong>
            </div>
          </div>

          <div className="mini-hud-right">
            <div className="score-block compact">
              <span className="score-value tabular">
                {Math.floor(hud.score).toLocaleString('fr-FR')}
              </span>
              {hud.combo > 1 && <span className="combo-badge tabular">×{hud.combo}</span>}
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                audio.muted = !muted;
                onToggleMute();
              }}
              aria-label={muted ? 'Réactiver le son' : 'Couper le son'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Reprendre' : 'Pause'}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
        </header>
      )}

      {/* Full-bleed Native-Touch Canvas Stage (Zero Virtual Joystick Clutter!) */}
      <main className="stage-wrapper" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="game-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label={hud?.title ?? 'Mini-jeu Lilian Missions'}
        />

        {/* Subtle live gameplay tip */}
        {hud && !hud.finished && !paused && hud.prompt && (
          <div className="mini-prompt-pill">{hud.prompt}</div>
        )}

        {/* Pause overlay */}
        {paused && hud && !hud.finished && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="modal-board" style={{ maxWidth: 420, textAlign: 'center' }}>
              <h2 className="display-font" style={{ margin: '0 0 8px', fontSize: 22, color: '#fff' }}>
                {hud.title}
              </h2>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#cbd5e1' }}>
                Partie en pause · Score actuel : {Math.floor(hud.score).toLocaleString('fr-FR')} pts
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn-primary" onClick={() => setPaused(false)}>
                  <Play size={16} fill="currentColor" />
                  Reprendre
                </button>
                <button type="button" className="btn-secondary" onClick={handleRestart}>
                  <RotateCcw size={15} />
                  Rejouer
                </button>
                <button type="button" className="btn-secondary" onClick={onExitHome}>
                  Autres jeux
                </button>
              </div>
            </div>
          </div>
        )}

        {/* End of Mini-Game Report */}
        {hud && hud.finished && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="modal-board" style={{ maxWidth: 660 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div
                  className="rank-stamp"
                  style={{
                    backgroundColor: rankColors[hud.rank].bg,
                    color: rankColors[hud.rank].fg,
                  }}
                >
                  {hud.rank}
                </div>
                <div>
                  <h2 className="display-font" style={{ margin: 0, fontSize: 24, color: '#fff' }}>
                    {hud.title} — Terminé !
                  </h2>
                  <p className="tabular" style={{ margin: '4px 0 0', fontSize: 13.5, color: '#cbd5e1' }}>
                    Score : <strong>{Math.floor(hud.score).toLocaleString('fr-FR')} pts</strong> · Record :{' '}
                    {Math.floor(hud.highScore).toLocaleString('fr-FR')} pts
                  </p>
                </div>
              </div>

              <div className="report-grid" style={{ marginTop: 14, marginBottom: 14 }}>
                {hud.summaryLines.map((line) => (
                  <div key={line.label} className="stat-tile">
                    <div className="stat-tile-label">{line.label}</div>
                    <div className="stat-tile-val tabular">{line.value}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn-primary" onClick={handleRestart}>
                  <RotateCcw size={16} />
                  Rejouer
                </button>
                <button type="button" className="btn-secondary" onClick={onExitHome}>
                  <ArrowLeft size={16} />
                  Choisir un autre jeu
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
