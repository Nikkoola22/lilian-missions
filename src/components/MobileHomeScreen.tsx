import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Hexagon,
  Maximize2,
  Recycle,
  TrainFront,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { loadMiniHighScore, MiniGameId } from '../game/minigames';
import { GameMode } from '../game/types';
import { toggleFullscreen } from '../fullscreen';
import { getRunner3DHighScore } from './Runner3DView';

const HINT_KEY = 'lilian_install_hint_v1';

/** iPhone Safari cannot hide its tabs with a web API: only the installed web-app is truly fullscreen. */
const InstallHint: React.FC = () => {
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const [open, setOpen] = React.useState(() => {
    try {
      return !localStorage.getItem(HINT_KEY);
    } catch {
      return true;
    }
  });
  if (!isIos || standalone || !open) return null;
  const close = () => {
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };
  return (
    <div className="install-hint" role="dialog" aria-label="Activer le vrai plein écran">
      <strong>Vrai plein écran sur iPhone</strong>
      <span>
        Safari ne permet pas de masquer ses onglets. Touchez <b>Partager</b> (carré ↑) →{' '}
        <b>Sur l’écran d’accueil</b>, puis lancez « Lilian Missions » depuis l’icône.
      </span>
      <button type="button" onClick={close}>
        OK, compris
      </button>
    </div>
  );
};

interface MobileHomeScreenProps {
  smeHighScore: number;
  muted: boolean;
  onStartSme: (mode: GameMode) => void;
  onStartMiniGame: (id: MiniGameId) => void;
  onOpenCarnet: () => void;
  onToggleMute: () => void;
}

export const MobileHomeScreen: React.FC<MobileHomeScreenProps> = ({
  smeHighScore,
  muted,
  onStartSme,
  onStartMiniGame,
  onOpenCarnet,
  onToggleMute,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    const startTime = performance.now();

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const drawScene = (now: number) => {
      const t = (now - startTime) / 1000;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderHomeIllustration(ctx, w, h, t);
      rafId = requestAnimationFrame(drawScene);
    };

    rafId = requestAnimationFrame(drawScene);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, []);

  const handleFullscreen = () => {
    void toggleFullscreen();
  };

  const wasteBest = loadMiniHighScore('waste_sort');
  const honeyBest = loadMiniHighScore('honey_hives');
  const railBest = loadMiniHighScore('rail_check');
  const runner3dBest = getRunner3DHighScore();

  return (
    <div className="home-screen" role="main" aria-label="Accueil Lilian Missions">
      <InstallHint />
      {/* Full-bleed panoramic animated illustration (Station, Train, Trees, Lilian) */}
      <canvas ref={canvasRef} className="home-hero-canvas" aria-hidden="true" />

      {/* Top horizontal utility bar */}
      <header className="home-top-bar">
        <div className="home-location-pill">
          <span className="home-location-dot" />
          <span>SNCF · Paris-Austerlitz</span>
        </div>

        <div className="home-top-actions">
          <button
            type="button"
            className="home-carnet-pill"
            onClick={onOpenCarnet}
          >
            <BookOpen size={14} color="#38bdf8" />
            <span>9 Cibles SME</span>
          </button>
          <button
            type="button"
            className="home-mute-btn"
            onClick={handleFullscreen}
            title="Plein écran paysage"
            aria-label="Basculer plein écran"
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            className="home-mute-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Réactiver le son' : 'Couper le son'}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      {/* Hero Title cleanly framed in upper sky */}
      <section className="home-title-hero">
        <h1 className="home-main-title">Lilian Missions</h1>
        <p className="home-subtitle">
          4 jeux d’arcade SNCF · Paris-Austerlitz (Objectif 65 % · 2026)
        </p>
      </section>

      {/* Bottom Horizontal 4-Game Selector Bar (1 row in landscape!) */}
      <section className="home-action-dock" aria-label="Choisir un jeu">
        <div className="home-games-grid">
          <button
            type="button"
            className="home-game-card tone-emerald"
            onClick={() => onStartMiniGame('waste_sort')}
          >
            <span className="home-game-icon" style={{ background: '#10b981', color: '#03261d' }}>
              <Recycle size={18} strokeWidth={2.4} />
            </span>
            <span className="home-game-meta">
              <strong>Tri Express</strong>
              <small>Tapis Roulant · Tap</small>
              {wasteBest > 0 && <em className="tabular">★ {wasteBest}</em>}
            </span>
          </button>

          <button
            type="button"
            className="home-game-card tone-amber"
            onClick={() => onStartMiniGame('honey_hives')}
          >
            <span className="home-game-icon" style={{ background: '#f59e0b', color: '#422006' }}>
              <Hexagon size={18} strokeWidth={2.4} />
            </span>
            <span className="home-game-meta">
              <strong>Ruches & Miel</strong>
              <small>Vol Abeille · 1 Doigt</small>
              {honeyBest > 0 && <em className="tabular">★ {honeyBest}</em>}
            </span>
          </button>

          <button
            type="button"
            className="home-game-card tone-crimson"
            onClick={() => onStartMiniGame('rail_check')}
          >
            <span className="home-game-icon" style={{ background: '#e11d48', color: '#ffffff' }}>
              <Wrench size={18} strokeWidth={2.3} />
            </span>
            <span className="home-game-meta">
              <strong>Rail Check</strong>
              <small>Draisine · 3 Voies</small>
              {railBest > 0 && <em className="tabular">★ {railBest}</em>}
            </span>
          </button>

          <button
            type="button"
            className="home-game-card tone-sky"
            onClick={() => onStartSme('mission')}
          >
            <span className="home-game-icon" style={{ background: '#0284c7', color: '#ffffff' }}>
              <TrainFront size={18} strokeWidth={2.3} />
            </span>
            <span className="home-game-meta">
              <strong>Austerlitz Run 3D</strong>
              <small>Course 3D Infinie</small>
              {runner3dBest > 0 && <em className="tabular">★ {runner3dBest}</em>}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
   PANORAMIC HORIZONTAL ILLUSTRATION: PARIS-AUSTERLITZ STATION + TRAIN + TREES
   ============================================================================ */
function renderHomeIllustration(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number
) {
  const isCompactLandscape = h < 480;
  const dockReserve = isCompactLandscape ? 104 : 122;
  const horizonY = Math.max(h * 0.56, h - dockReserve - 24);
  const cx = w / 2;

  // === 1. GOLDEN MORNING PARISIAN SKY ===
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#0c2038');
  skyGrad.addColorStop(0.32, '#1d4d72');
  skyGrad.addColorStop(0.68, '#5ea7b8');
  skyGrad.addColorStop(0.92, '#e6d8b5');
  skyGrad.addColorStop(1, '#f4d99b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Rising warm sun halo behind the glass vault
  const sunX = cx + w * 0.12;
  const sunY = horizonY - h * 0.22;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.36);
  sunGlow.addColorStop(0, 'rgba(255, 248, 214, 0.72)');
  sunGlow.addColorStop(0.38, 'rgba(253, 224, 150, 0.24)');
  sunGlow.addColorStop(1, 'rgba(253, 224, 150, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, horizonY + 40);

  // === 2. DRIFTING CLOUDS ===
  drawCloud(ctx, ((t * 10 + w * 0.08) % (w + 200)) - 100, horizonY * 0.28, 48, 0.24);
  drawCloud(ctx, ((t * 7 + w * 0.72) % (w + 220)) - 110, horizonY * 0.36, 62, 0.26);
  drawCloud(ctx, ((t * 12 + w * 0.35) % (w + 180)) - 90, horizonY * 0.18, 38, 0.18);

  // === 3. DISTANT PARISIAN HAUSSMANN SKYLINE & PARK TREELINE ===
  ctx.fillStyle = 'rgba(20, 48, 66, 0.34)';
  const bldgHeights = [38, 54, 44, 62, 48, 36, 56, 46, 58, 42, 50, 40];
  const bw = w / bldgHeights.length;
  bldgHeights.forEach((bh, i) => {
    const bx = i * bw;
    const scaledH = isCompactLandscape ? bh * 0.72 : bh;
    ctx.fillRect(bx - 1, horizonY - scaledH, bw + 2, scaledH);
    // Mansard roofline bevel
    ctx.fillRect(bx + 4, horizonY - scaledH - 6, bw - 8, 6);
  });

  // Soft misty foliage ridge in front of skyline
  ctx.fillStyle = 'rgba(22, 68, 66, 0.38)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w + 40; x += 36) {
    const hill = Math.sin(x * 0.013 + 1.2) * 11 + Math.cos(x * 0.028) * 6;
    ctx.lineTo(x, horizonY - (isCompactLandscape ? 26 : 38) - hill);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Golden sunbeams radiating gently behind the station arch
  ctx.save();
  ctx.translate(sunX, sunY);
  for (let r = 0; r < 5; r++) {
    ctx.rotate(0.28 + Math.sin(t * 0.15) * 0.02);
    const rayGrad = ctx.createLinearGradient(0, 0, 0, h * 0.55);
    rayGrad.addColorStop(0, 'rgba(255, 251, 220, 0.11)');
    rayGrad.addColorStop(1, 'rgba(255, 251, 220, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(52, h * 0.55);
    ctx.lineTo(-52, h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // === 4. GRANDE HALLE PARIS-AUSTERLITZ (BELLE ÉPOQUE ARCH) ===
  const stW = Math.min(w * 0.56, 520);
  const stH = isCompactLandscape ? Math.min(h * 0.41, 158) : Math.min(h * 0.34, 225);
  const stLeft = cx - stW / 2;
  const stBaseY = horizonY - 8;

  // Translucent glass vault fill
  const glassGrad = ctx.createLinearGradient(0, stBaseY - stH, 0, stBaseY);
  glassGrad.addColorStop(0, 'rgba(186, 230, 253, 0.56)');
  glassGrad.addColorStop(0.58, 'rgba(224, 242, 254, 0.36)');
  glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.52)');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(stLeft + 18, stBaseY);
  ctx.lineTo(stLeft + 18, stBaseY - stH * 0.52);
  ctx.quadraticCurveTo(cx, stBaseY - stH * 1.18, stLeft + stW - 18, stBaseY - stH * 0.52);
  ctx.lineTo(stLeft + stW - 18, stBaseY);
  ctx.closePath();
  ctx.fill();

  // Radial Verrière iron mullions
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(stLeft + 18, stBaseY);
  ctx.lineTo(stLeft + 18, stBaseY - stH * 0.52);
  ctx.quadraticCurveTo(cx, stBaseY - stH * 1.18, stLeft + stW - 18, stBaseY - stH * 0.52);
  ctx.lineTo(stLeft + stW - 18, stBaseY);
  ctx.closePath();
  ctx.clip();

  ctx.strokeStyle = 'rgba(20, 42, 54, 0.38)';
  ctx.lineWidth = 1.5;
  const fanOriginY = stBaseY - stH * 0.18;
  for (let i = -6; i <= 6; i++) {
    const ang = -Math.PI / 2 + i * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx, fanOriginY);
    ctx.lineTo(cx + Math.cos(ang) * stW * 0.78, fanOriginY + Math.sin(ang) * stH * 1.25);
    ctx.stroke();
  }
  for (let r = 0.45; r <= 0.85; r += 0.2) {
    ctx.beginPath();
    ctx.ellipse(
      cx,
      stBaseY - stH * 0.34,
      stW * 0.48 * r,
      stH * 0.65 * r,
      0,
      Math.PI,
      Math.PI * 2
    );
    ctx.stroke();
  }
  ctx.restore();

  // Wrought-iron arch rim
  ctx.strokeStyle = '#142c36';
  ctx.lineWidth = isCompactLandscape ? 7 : 9;
  ctx.beginPath();
  ctx.moveTo(stLeft + 16, stBaseY);
  ctx.lineTo(stLeft + 16, stBaseY - stH * 0.52);
  ctx.quadraticCurveTo(cx, stBaseY - stH * 1.18, stLeft + stW - 16, stBaseY - stH * 0.52);
  ctx.lineTo(stLeft + stW - 16, stBaseY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 210, 189, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(stLeft + 16, stBaseY - stH * 0.52);
  ctx.quadraticCurveTo(cx, stBaseY - stH * 1.18, stLeft + stW - 16, stBaseY - stH * 0.52);
  ctx.stroke();

  // Parisian limestone side pavilions
  const drawPavilion = (px: number, pw: number, ph: number) => {
    const stoneGrad = ctx.createLinearGradient(px, stBaseY - ph, px + pw, stBaseY);
    stoneGrad.addColorStop(0, '#f4ead7');
    stoneGrad.addColorStop(1, '#d8c7aa');
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.roundRect(px, stBaseY - ph, pw, ph, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#253944';
    ctx.beginPath();
    ctx.roundRect(px - 3, stBaseY - ph - 7, pw + 6, 9, 3);
    ctx.fill();

    ctx.fillStyle = '#1b3545';
    const winW = pw * 0.44;
    const winH = ph * 0.3;
    ctx.beginPath();
    ctx.roundRect(
      px + (pw - winW) / 2,
      stBaseY - ph + 14,
      winW,
      winH,
      [winW / 2, winW / 2, 2, 2]
    );
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.beginPath();
    ctx.roundRect(
      px + (pw - winW) / 2 + 3,
      stBaseY - ph + 17,
      winW - 6,
      winH - 6,
      [winW / 2, winW / 2, 1, 1]
    );
    ctx.fill();
  };

  const pavW = Math.max(36, stW * 0.13);
  const pavH = stH * 0.72;
  drawPavilion(stLeft - 6, pavW, pavH);
  drawPavilion(stLeft + stW - pavW + 6, pavW, pavH);

  // Iconic Station Clock
  const clockY = stBaseY - stH * 0.74;
  const clockR = isCompactLandscape ? 14 : Math.max(17, Math.min(23, stW * 0.05));
  ctx.fillStyle = '#142c36';
  ctx.beginPath();
  ctx.arc(cx, clockY, clockR + 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(cx, clockY, clockR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, clockY);
  ctx.lineTo(
    cx + Math.cos(-Math.PI / 3) * clockR * 0.5,
    clockY + Math.sin(-Math.PI / 3) * clockR * 0.5
  );
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, clockY);
  const minAng = -Math.PI / 2 + t * 0.18;
  ctx.lineTo(cx + Math.cos(minAng) * clockR * 0.72, clockY + Math.sin(minAng) * clockR * 0.72);
  ctx.stroke();

  // Fascia nameplate
  const signW = Math.min(stW * 0.52, 206);
  const signY = stBaseY - stH * 0.47;
  ctx.fillStyle = '#0f1e2e';
  ctx.beginPath();
  ctx.roundRect(cx - signW / 2, signY, signW, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 9.5px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GARE DE PARIS-AUSTERLITZ', cx, signY + 12.5);

  // === 5. RAILWAY TRACKS ===
  const railY = horizonY + 8;
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(0, stBaseY, w, 34);
  ctx.fillStyle = '#334155';
  for (let x = 0; x < w; x += 18) {
    ctx.fillRect(x, railY - 5, 8, 14);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, railY - 2, w, 2.2);
  ctx.fillRect(0, railY + 6, w, 2.2);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, railY - 2, w, 1);

  // === 6. ANIMATED PANORAMIC SNCF ECO TRAIN ===
  const trainLen = Math.min(Math.max(320, w * 0.52), 540);
  const cycleW = w + trainLen + 160;
  // Starts visibly centered in front of the station on frame 0!
  const rawPhase = (t * 64 + trainLen + w * 0.24) % cycleW;
  const trainX = rawPhase - trainLen - 50;
  const trainH = isCompactLandscape ? 38 : 52;
  const trainY = railY - trainH + 5;
  drawHeroTrain(ctx, trainX, trainY, trainLen, trainH, t);

  // === 7. FOREGROUND QUAI & PARVIS ===
  const platY = railY + 10;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, platY, w, 4.5);

  const groundGrad = ctx.createLinearGradient(0, platY + 4, 0, h);
  groundGrad.addColorStop(0, '#e5dcc8');
  groundGrad.addColorStop(0.28, '#cfc4ad');
  groundGrad.addColorStop(0.58, '#162738');
  groundGrad.addColorStop(0.82, '#0c1624');
  groundGrad.addColorStop(1, '#08101c');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, platY + 4.5, w, h - platY);

  // Perspective flagstones on quai
  ctx.strokeStyle = 'rgba(100, 88, 70, 0.16)';
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 54, platY + 5);
    ctx.lineTo(cx + i * 96, platY + 52);
    ctx.stroke();
  }

  // === 8. LUSH SWAYING PARISIAN TREES FRAMING BOTH SIDES ===
  const treeScale = isCompactLandscape ? 38 : 56;
  drawIllustratedTree(ctx, w * 0.06, platY + 22, treeScale * 1.05, t, 0);
  drawIllustratedTree(ctx, w * 0.15, platY + 15, treeScale * 0.78, t, 1.3);
  drawIllustratedTree(ctx, w * 0.23, platY + 12, treeScale * 0.62, t, 2.7);

  drawIllustratedTree(ctx, w * 0.94, platY + 23, treeScale * 1.08, t, 2.1);
  drawIllustratedTree(ctx, w * 0.85, platY + 15, treeScale * 0.8, t, 3.5);
  drawIllustratedTree(ctx, w * 0.77, platY + 12, treeScale * 0.62, t, 4.2);

  // Foreground flower bushes
  drawFlowerBush(ctx, w * 0.11, platY + 34, isCompactLandscape ? 19 : 26, t, 0.5);
  drawFlowerBush(ctx, w * 0.89, platY + 35, isCompactLandscape ? 20 : 28, t, 2.1);

  // Glowing vintage Parisian station lampposts along the platform edge
  for (const lx of [w * 0.31, w * 0.69]) {
    const lampH = isCompactLandscape ? 38 : 54;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, platY + 6);
    ctx.lineTo(lx, platY + 6 - lampH);
    ctx.stroke();
    // Warm amber halo
    const lg = ctx.createRadialGradient(lx, platY + 6 - lampH, 2, lx, platY + 6 - lampH, 22);
    lg.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, platY + 6 - lampH, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(lx, platY + 6 - lampH, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // === 9. LILIAN ON THE PLATFORM (100% visible above bottom dock!) ===
  drawHeroLilian(ctx, cx, platY + (isCompactLandscape ? 12 : 28), t, isCompactLandscape ? 0.82 : 1.05);

  // === 10. BIRDS & BUTTERFLY ===
  for (let i = 0; i < 3; i++) {
    const bx = ((t * (24 + i * 8) + i * 190) % (w + 60)) - 30;
    const by = horizonY * (0.24 + i * 0.11) + Math.sin(t * 3 + i * 2) * 7;
    const wing = Math.sin(t * 9 + i * 3) * 3.5;
    ctx.strokeStyle = 'rgba(15, 35, 50, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by + wing);
    ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 3, bx + 6, by + wing);
    ctx.stroke();
  }

  const bfx = w * 0.72 + Math.sin(t * 2.1) * 24;
  const bfy = platY + 2 + Math.cos(t * 3.4) * 11;
  const flap = Math.abs(Math.sin(t * 15)) * 3.2 + 1.4;
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(bfx - 3, bfy, flap, 2.4, 0.3, 0, Math.PI * 2);
  ctx.ellipse(bfx + 3, bfy, flap, 2.4, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number
) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 250, 238, ${alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.42, 0, Math.PI * 2);
  ctx.arc(x + size * 0.36, y - size * 0.1, size * 0.34, 0, Math.PI * 2);
  ctx.arc(x + size * 0.7, y + size * 0.02, size * 0.28, 0, Math.PI * 2);
  ctx.arc(x - size * 0.34, y + size * 0.05, size * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeroTrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  h: number,
  t: number
) {
  ctx.save();

  const beam = ctx.createLinearGradient(x + len - 6, y + h * 0.6, x + len + 120, y + h * 0.6);
  beam.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
  beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x + len - 4, y + h * 0.46);
  ctx.lineTo(x + len + 120, y + h * 0.12);
  ctx.lineTo(x + len + 120, y + h * 1.05);
  ctx.lineTo(x + len - 4, y + h * 0.86);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + h - 4, len, 7, 4);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
  bodyGrad.addColorStop(0, '#f1f5f9');
  bodyGrad.addColorStop(0.45, '#e2e8f0');
  bodyGrad.addColorStop(0.5, '#1e3a5f');
  bodyGrad.addColorStop(1, '#0f2137');

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + h);
  ctx.lineTo(x + 6, y + 8);
  ctx.quadraticCurveTo(x + 6, y, x + 20, y);
  ctx.lineTo(x + len - 40, y);
  ctx.quadraticCurveTo(x + len - 10, y + 2, x + len, y + h * 0.72);
  ctx.quadraticCurveTo(x + len + 3, y + h, x + len - 14, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#10b981';
  ctx.fillRect(x + 12, y + h * 0.54, len - 28, 4);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(x + 12, y + h * 0.65, len - 24, 2.8);

  const pantoX = x + len * 0.54;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pantoX - 12, y);
  ctx.lineTo(pantoX - 2, y - 9);
  ctx.lineTo(pantoX + 10, y - 9);
  ctx.lineTo(pantoX + 4, y);
  ctx.stroke();

  const winH = Math.max(9, h * 0.28);
  for (let wx = x + 20; wx < x + len - 58; wx += 28) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(wx, y + h * 0.2, 19, winH, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 243, 199, 0.8)';
    ctx.beginPath();
    ctx.roundRect(wx + 2, y + h * 0.2 + 2, 15, winH - 4, 2);
    ctx.fill();
  }

  ctx.fillStyle = '#09111f';
  ctx.beginPath();
  ctx.moveTo(x + len - 42, y + 5);
  ctx.lineTo(x + len - 20, y + 6);
  ctx.lineTo(x + len - 8, y + h * 0.54);
  ctx.lineTo(x + len - 42, y + h * 0.54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
  ctx.beginPath();
  ctx.moveTo(x + len - 35, y + 8);
  ctx.lineTo(x + len - 22, y + 9);
  ctx.lineTo(x + len - 14, y + h * 0.46);
  ctx.lineTo(x + len - 27, y + h * 0.46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x + len - 6, y + h * 0.72, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  for (const wPos of [0.16, 0.24, 0.74, 0.82]) {
    ctx.beginPath();
    ctx.arc(x + len * wPos, y + h + 1, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(x + len * wPos, y + h + 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.4;
  const breeze = (t * 85) % 28;
  ctx.beginPath();
  ctx.moveTo(x - 16 - breeze, y + 12);
  ctx.lineTo(x + 12 - breeze, y + 12);
  ctx.stroke();

  ctx.restore();
}

function drawIllustratedTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  t: number,
  seed: number
) {
  const sway = Math.sin(t * 1.7 + seed) * 2.3;
  const trunkH = scale * 0.92;
  const trunkW = Math.max(6, scale * 0.18);

  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 28, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, scale * 0.54, scale * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5c3a21';
  ctx.beginPath();
  ctx.moveTo(x - trunkW * 0.65, groundY);
  ctx.lineTo(x - trunkW * 0.35 + sway * 0.3, groundY - trunkH);
  ctx.lineTo(x + trunkW * 0.35 + sway * 0.3, groundY - trunkH);
  ctx.lineTo(x + trunkW * 0.65, groundY);
  ctx.closePath();
  ctx.fill();

  const canopyY = groundY - trunkH;
  const puffs = [
    { ox: -0.36, oy: 0.05, r: 0.44, c: '#14532d' },
    { ox: 0.36, oy: 0.08, r: 0.42, c: '#166534' },
    { ox: 0, oy: -0.28, r: 0.52, c: '#15803d' },
    { ox: -0.22, oy: -0.14, r: 0.38, c: '#22c55e' },
    { ox: 0.22, oy: -0.16, r: 0.36, c: '#4ade80' },
  ];

  for (const p of puffs) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(x + p.ox * scale + sway, canopyY + p.oy * scale, p.r * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(220, 252, 231, 0.38)';
  ctx.beginPath();
  ctx.arc(x + 0.12 * scale + sway, canopyY - 0.36 * scale, 0.22 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFlowerBush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t: number,
  seed: number
) {
  const sway = Math.sin(t * 2.1 + seed) * 1.3;
  ctx.save();
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(x - r * 0.55 + sway, y, r * 0.72, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55 + sway, y + 2, r * 0.68, 0, Math.PI * 2);
  ctx.arc(x + sway, y - r * 0.32, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(x - r * 0.15 + sway, y - r * 0.38, r * 0.52, 0, Math.PI * 2);
  ctx.fill();

  const flowers = [
    { ox: -0.4, oy: -0.1, c: '#fde047' },
    { ox: 0.15, oy: -0.45, c: '#fb7185' },
    { ox: 0.45, oy: -0.05, c: '#fef08a' },
  ];
  for (const f of flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(x + f.ox * r + sway, y + f.oy * r, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeroLilian(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  scale = 1
) {
  const breath = Math.sin(t * 3.2) * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-8, -4, 6, 15, 3);
  ctx.roundRect(2, -4, 6, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-8, 9, 6, 3);
  ctx.fillRect(2, 9, 6, 3);

  ctx.translate(0, breath);

  // Left arm waving gently
  const wave = Math.sin(t * 4.5) * 0.18;
  ctx.save();
  ctx.translate(-13, -20);
  ctx.rotate(-0.45 + wave);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-3, 0, 6, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#b87a4b';
  ctx.beginPath();
  ctx.arc(0, 16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right arm holding SME tablet
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(11, -21, 6, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(14, -14, 10, 13, 2.5);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(15.5, -12.5, 7, 10);

  const vest = ctx.createLinearGradient(0, -24, 0, -2);
  vest.addColorStop(0, '#34d399');
  vest.addColorStop(1, '#059669');
  ctx.fillStyle = vest;
  ctx.beginPath();
  ctx.roundRect(-13, -24, 26, 22, 7);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(-12, -16, 24, 3);
  ctx.fillRect(-12, -9, 24, 3);

  // Head (Lilian : métisse & chauve, warm golden-caramel skin + clean bald highlight)
  const headGrad = ctx.createRadialGradient(-3, -38, 2, 0, -33, 12);
  headGrad.addColorStop(0, '#cf9464');
  headGrad.addColorStop(0.65, '#b87a4b');
  headGrad.addColorStop(1, '#965d34');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -33.5, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle bald head crown shine
  ctx.fillStyle = 'rgba(255, 242, 224, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-3.5, -39.5, 4.2, 2.1, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyebrows, eyes & warm smile
  ctx.strokeStyle = '#2b1810';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-6, -36);
  ctx.lineTo(-2, -36.5);
  ctx.moveTo(2, -36.5);
  ctx.lineTo(6, -36);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3.6, -33, 1.55, 0, Math.PI * 2);
  ctx.arc(3.6, -33, 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3b1f14';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -30, 3.4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}
