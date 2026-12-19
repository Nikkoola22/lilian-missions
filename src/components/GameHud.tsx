import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Clock,
  LocateFixed,
  Map,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SME_TARGET_ORDER, SME_TARGETS, VALORISATION_GOAL } from '../game/constants';
import { HudSnapshot } from '../game/types';
import { SmeIcon } from './SmeIcon';

interface GameHudProps {
  hud: HudSnapshot;
  paused: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenCarnet: () => void;
  onToggleOverview: () => void;
  onExitHome: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  paused,
  onTogglePause,
  onToggleMute,
  onOpenCarnet,
  onToggleOverview,
  onExitHome,
}) => {
  const { stats, tickets, maxTickets, carryingBonDeCommande } = hud;
  const valoPct = Math.min(100, Math.max(0, stats.valorisationRate));
  const goalReached = valoPct >= VALORISATION_GOAL;
  const coveredCount = SME_TARGET_ORDER.filter((id) => stats.targetsCovered[id] > 0).length;

  return (
    <header className="hud-bar" aria-label="Tableau de bord SME Paris-Austerlitz">
      {/* Row 1 / Left on Desktop: Back + Act + Clock + Score (mobile) + Utility Buttons (mobile) */}
      <div className="hud-top-row">
        <div className="hud-left-cluster">
          <button
            type="button"
            className="icon-btn"
            onClick={onExitHome}
            title="Retour aux 4 jeux"
            aria-label="Retour à l'accueil"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="hud-brand-pill">
            <span className={`hud-act-tag act-${stats.act}`}>
              {hud.mode === 'mission' ? `ACTE ${stats.act}` : 'ARCADE'}
            </span>
            <span
              className="tabular"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 13.5,
                fontWeight: 800,
              }}
            >
              <Clock size={13} color="#94a3b8" />
              {formatClock(stats.timeRemaining)}
            </span>
          </div>
        </div>

        {/* Mobile compact SME badge + score + actions */}
        <div className="hud-mobile-right">
          <button
            type="button"
            className="hud-sme-counter-pill tabular"
            onClick={onOpenCarnet}
            title="Voir les 9 Cibles SME"
          >
            <BookOpen size={13} color="#38bdf8" />
            <span>{coveredCount}/9</span>
          </button>

          <div className="score-block compact">
            <div className="score-value tabular">
              {Math.floor(stats.score).toLocaleString('fr-FR')}
            </div>
            {stats.combo > 1 && <div className="combo-badge tabular">×{stats.combo}</div>}
          </div>

          {hud.phase === 'playing' && (
            <button
              type="button"
              className={`icon-btn ${hud.overviewMode ? 'active-cam' : ''}`}
              onClick={onToggleOverview}
              title={hud.overviewMode ? 'Vue globale gare' : 'Zoomer sur Lilian'}
              aria-label="Basculer zoom caméra"
            >
              {hud.overviewMode ? <Map size={15} /> : <LocateFixed size={15} />}
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Réactiver le son' : 'Couper le son'}
          >
            {hud.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          {hud.phase === 'playing' && (
            <button
              type="button"
              className="icon-btn"
              onClick={onTogglePause}
              aria-label={paused ? 'Reprendre' : 'Pause'}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Meters (Valorisation 65% + Conformité SME + Bag on mobile) */}
      <div className="hud-meters-row">
        <div
          className="hud-meter"
          title="Objectif 2026 : 65 % de revalorisation matière ERP & ERT"
        >
          <div className="hud-meter-top">
            <span>Valo 2026</span>
            <span className="tabular" style={{ color: goalReached ? '#34d399' : '#fbbf24' }}>
              {valoPct.toFixed(1)}% / 65%
            </span>
          </div>
          <div className="hud-meter-track">
            <div
              className="hud-meter-fill"
              style={{
                width: `${valoPct}%`,
                backgroundColor: goalReached ? '#10b981' : '#f59e0b',
              }}
            />
            <div className="hud-goal-tick" style={{ left: `${VALORISATION_GOAL}%` }} />
          </div>
        </div>

        <div
          className="hud-meter sme-integrity"
          title="Niveau de conformité SME & ICPE de la gare"
        >
          <div className="hud-meter-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={12} color="#38bdf8" />
              SME
            </span>
            <span
              className="tabular"
              style={{ color: stats.stationIntegrity < 35 ? '#fb7185' : '#e2e8f0' }}
            >
              {Math.round(stats.stationIntegrity)}%
            </span>
          </div>
          <div className="hud-meter-track">
            <div
              className="hud-meter-fill"
              style={{
                width: `${stats.stationIntegrity}%`,
                backgroundColor:
                  stats.stationIntegrity < 35
                    ? '#e11d48'
                    : stats.stationIntegrity < 65
                      ? '#f59e0b'
                      : '#38bdf8',
              }}
            />
          </div>
        </div>

        <div
          className="bag-panel"
          title="Tickets à saisir au Poste SME (IMPACT, HSE Perform, MARGO) & Bons de commande Espace Vert"
        >
          <ClipboardList size={14} color="#94a3b8" />
          {Array.from({ length: maxTickets }).map((_, idx) => {
            const t = tickets[idx];
            return (
              <div
                key={idx}
                className={`ticket-slot tabular ${t ? 'filled' : ''}`}
                title={t ? `${t.tool} : ${t.label}` : 'Emplacement ticket SME libre'}
              >
                {t ? (t.tool === 'IMPACT' ? 'IM' : t.tool === 'MARGO' ? 'MA' : 'HS') : ''}
              </div>
            );
          })}
          {carryingBonDeCommande && (
            <div className="ticket-slot bon tabular" title="Bon de commande Espace Vert en main">
              EV
            </div>
          )}
        </div>
      </div>

      {/* Desktop 9 SME Targets Strip */}
      <div className="sme-strip" aria-label="Les 9 cibles du SME">
        {SME_TARGET_ORDER.map((id) => {
          const def = SME_TARGETS[id];
          const count = stats.targetsCovered[id];
          const covered = count > 0;
          return (
            <div
              key={id}
              className={`sme-chip ${covered ? 'covered' : ''}`}
              style={covered ? { backgroundColor: def.color } : undefined}
              title={`${def.label} — ${count} action(s)`}
            >
              <SmeIcon target={id} size={14} />
              {count > 0 && <span className="sme-chip-count tabular">{count}</span>}
            </div>
          );
        })}
      </div>

      {/* Desktop Right Score & Actions */}
      <div className="hud-desktop-right">
        <div className="score-block">
          <div className="score-value tabular">
            {Math.floor(stats.score).toLocaleString('fr-FR')}
          </div>
          <div className="combo-badge tabular">
            {stats.combo > 1
              ? `COMBO ×${stats.combo}`
              : `BEST ${stats.highScore.toLocaleString('fr-FR')}`}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {hud.phase === 'playing' && (
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleOverview}
              title={hud.overviewMode ? 'Vue suivie' : 'Vue plan complet'}
              aria-label="Basculer vue caméra"
            >
              {hud.overviewMode ? <LocateFixed size={16} /> : <Map size={16} />}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenCarnet}
            title="Carnet des 9 Cibles SME & Missions de Lilian"
            aria-label="Ouvrir le carnet SME"
          >
            <BookOpen size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            title={hud.muted ? 'Réactiver le son' : 'Couper le son'}
            aria-label={hud.muted ? 'Réactiver le son' : 'Couper le son'}
          >
            {hud.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {hud.phase === 'playing' && (
            <button
              type="button"
              className="icon-btn"
              onClick={onTogglePause}
              title={paused ? 'Reprendre (P)' : 'Pause (P)'}
              aria-label={paused ? 'Reprendre' : 'Pause'}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
