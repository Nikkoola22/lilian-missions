import React from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Leaf,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrainFront,
  X,
} from 'lucide-react';
import { SME_TARGET_ORDER, SME_TARGETS, VALORISATION_GOAL } from '../game/constants';
import { GameMode, HudSnapshot } from '../game/types';
import { SmeIcon } from './SmeIcon';

interface TitleOverlayProps {
  highScore: number;
  onStart: (mode: GameMode) => void;
  onOpenCarnet: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  highScore,
  onStart,
  onOpenCarnet,
}) => {
  return (
    <div className="overlay-backdrop">
      <div className="modal-board" role="dialog" aria-modal="true" aria-labelledby="title-heading">
        <div className="title-header-row">
          <div>
            <h1 id="title-heading" className="title-h1">
              BIORAIL · Austerlitz 2026
            </h1>
            <p className="title-lead">
              Incarnez <strong>Lilian</strong> (25 ans, alternant Environnement à la SNCF) au cœur de la
              Grande Halle de Paris-Austerlitz. Pilotez les 9 cibles du SME, déployez le périmètre ERT,
              tracez dans IMPACT / HSE Perform / MARGO et atteignez <strong>65 % de valorisation matière</strong>.
            </p>
          </div>
          <div className="station-badge">
            <TrainFront size={16} color="#10b981" />
            <span>SNCF · Paris-Austerlitz</span>
          </div>
        </div>

        <div className="mode-actions">
          <button type="button" className="btn-primary" onClick={() => onStart('mission')}>
            <Play size={17} fill="currentColor" />
            Lancer la Mission 2026 (3 Actes)
          </button>
          <button type="button" className="btn-secondary" onClick={() => onStart('arcade')}>
            <Flame size={17} color="#f59e0b" />
            Mode Arcade Infini
          </button>
          <button type="button" className="btn-secondary" onClick={onOpenCarnet}>
            <BookOpen size={16} color="#38bdf8" />
            Les 9 Cibles SME
          </button>
        </div>

        {highScore > 0 && (
          <div style={{ marginBottom: 16, fontSize: 13, color: '#fbbf24', fontWeight: 700 }} className="tabular">
            Record actuel de Lilian : {highScore.toLocaleString('fr-FR')} pts
          </div>
        )}

        <div className="briefing-strip">
          <div className="briefing-cell">
            <h3>
              <ClipboardCheck size={15} color="#38bdf8" />
              Traçabilité IMPACT · HSE · MARGO
            </h3>
            <p>
              Chaque intervention génère un ticket d’événement. Rapportez-les en lot au Poste SME pour
              déclencher des combos et sécuriser l’audit.
            </p>
          </div>
          <div className="briefing-cell">
            <h3>
              <ShieldAlert size={15} color="#e11d48" />
              Déploiement ERT & Veille ICPE
            </h3>
            <p>
              À l’Acte 2, la zone ERT s’ouvre : évaluation du nouveau périmètre, urgences ICPE, déchets ERT
              et nouveaux porteurs d’engagements.
            </p>
          </div>
          <div className="briefing-cell">
            <h3>
              <Leaf size={15} color="#16a34a" />
              Espace Vert & Acteurs Gare
            </h3>
            <p>
              Émettez des bons de commande au Bureau Espace Vert pour faire fleurir la gare, et sensibilisez
              commerçants & prestataires sur votre passage.
            </p>
          </div>
        </div>

        <div
          style={{
            marginTop: 16,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            fontSize: 12.5,
            color: '#94a3b8',
          }}
        >
          <span>
            <span className="kbd-chip">Joystick</span> / <span className="kbd-chip">Tap</span> ou{' '}
            <span className="kbd-chip">ZQSD</span> Déplacer Lilian
          </span>
          <span>
            <span className="kbd-chip">Sprint</span> / <span className="kbd-chip">Espace</span> Course rapide
          </span>
          <span>
            <span className="kbd-chip">Action</span> / <span className="kbd-chip">E</span> Accélérer
          </span>
        </div>
      </div>
    </div>
  );
};

interface MeetingOverlayProps {
  hud: HudSnapshot;
  onSelectUpgrade: (id: string) => void;
}

export const MeetingOverlay: React.FC<MeetingOverlayProps> = ({ hud, onSelectUpgrade }) => {
  const isErtTransition = hud.stats.act === 1;
  const heading = isErtTransition
    ? 'Réunion Environnement Mensuelle — Cap sur l’ERT !'
    : hud.stats.act === 2
      ? 'Réunion Environnement — Sprint Final Objectif 65 %'
      : 'Comité de Pilotage SME — Plan d’Action';

  const subtitle = isErtTransition
    ? 'Le périmètre ERP est lancé. Choisissez une action structurante avant d’ouvrir les barrières de la zone ERT (ateliers, ICPE, déchets ERT).'
    : 'Arbitrez la prochaine priorité du Système de Management Environnemental avec les acteurs de Paris-Austerlitz.';

  return (
    <div className="overlay-backdrop">
      <div className="modal-board" role="dialog" aria-modal="true" aria-labelledby="meeting-heading">
        <div className="title-header-row" style={{ marginBottom: 8 }}>
          <div>
            <h2 id="meeting-heading" className="display-font" style={{ margin: 0, fontSize: 26, color: '#fff' }}>
              {heading}
            </h2>
            <p className="title-lead" style={{ marginTop: 8, fontSize: 14 }}>
              {subtitle}
            </p>
          </div>
          <div className="station-badge" style={{ color: '#6ee7b7' }}>
            <Sparkles size={15} />
            <span className="tabular">Valo : {hud.stats.valorisationRate.toFixed(1)}%</span>
          </div>
        </div>

        <div className="upgrade-grid">
          {hud.meetingChoices.map((card) => {
            const targetDef = SME_TARGETS[card.target];
            return (
              <button
                key={card.id}
                type="button"
                className="upgrade-btn"
                onClick={() => onSelectUpgrade(card.id)}
              >
                <div>
                  <span
                    className="upgrade-tag"
                    style={{ backgroundColor: targetDef.color, color: '#ffffff' }}
                  >
                    <SmeIcon target={card.target} size={13} />
                    {card.tag}
                  </span>
                  <h3 className="display-font" style={{ margin: '12px 0 6px', fontSize: 17, color: '#fff' }}>
                    {card.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.48, color: '#cbd5e1' }}>
                    {card.description}
                  </p>
                </div>
                <div className="upgrade-effect">{card.effectText}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface EndReportOverlayProps {
  hud: HudSnapshot;
  onReplay: (mode: GameMode) => void;
  onTitle: () => void;
}

export const EndReportOverlay: React.FC<EndReportOverlayProps> = ({ hud, onReplay, onTitle }) => {
  const { stats, phase } = hud;
  const coveredCount = SME_TARGET_ORDER.filter((id) => stats.targetsCovered[id] > 0).length;
  const totalLogged =
    stats.ticketsLogged.IMPACT + stats.ticketsLogged['HSE Perform'] + stats.ticketsLogged.MARGO;
  const goalHit = stats.valorisationRate >= VALORISATION_GOAL;

  let rank: 'S' | 'A' | 'B' | 'C' = 'C';
  let rankColor = '#94a3b8';
  let rankBg = '#1e293b';
  if (phase === 'victory' && goalHit && coveredCount >= 7 && stats.score >= 4200) {
    rank = 'S';
    rankColor = '#042f2e';
    rankBg = '#10b981';
  } else if (goalHit || stats.score >= 3000) {
    rank = 'A';
    rankColor = '#ffffff';
    rankBg = '#2563eb';
  } else if (stats.score >= 1600) {
    rank = 'B';
    rankColor = '#422006';
    rankBg = '#f59e0b';
  }

  return (
    <div className="overlay-backdrop">
      <div className="modal-board" role="dialog" aria-modal="true" aria-labelledby="report-heading">
        <div className="title-header-row" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className="rank-stamp" style={{ backgroundColor: rankBg, color: rankColor }}>
              {rank}
            </div>
            <div>
              <h2 id="report-heading" className="display-font" style={{ margin: 0, fontSize: 27, color: '#fff' }}>
                {phase === 'gameover'
                  ? 'Audit SME interrompu — Paris-Austerlitz'
                  : goalHit
                    ? 'Objectif 2026 atteint ! Gare exemplaire'
                    : 'Réunion Environnement Annuelle — Bilan'}
              </h2>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#cbd5e1' }}>
                {goalHit
                  ? 'Bravo Lilian ! La valorisation matière franchit le cap des 65 % sur les périmètres ERP & ERT.'
                  : 'Solide pilotage terrain ! Visez encore plus d’actions déchets et combos IMPACT/HSE/MARGO pour dépasser 65 %.'}
              </p>
            </div>
          </div>
        </div>

        <div className="report-grid">
          <div className="stat-tile">
            <div className="stat-tile-label">Score Final</div>
            <div className="stat-tile-val tabular">{Math.floor(stats.score).toLocaleString('fr-FR')}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Valorisation Matière</div>
            <div
              className="stat-tile-val tabular"
              style={{ color: goalHit ? '#34d399' : '#fbbf24' }}
            >
              {stats.valorisationRate.toFixed(1)}%
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Cibles SME couvertes</div>
            <div className="stat-tile-val tabular">{coveredCount} / 9</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Traçabilité totale</div>
            <div className="stat-tile-val tabular">{totalLogged} évts</div>
          </div>
        </div>

        <div className="briefing-strip" style={{ paddingTop: 14 }}>
          <div className="briefing-cell">
            <h3>
              <ClipboardCheck size={14} color="#38bdf8" />
              Outils de Traçabilité
            </h3>
            <p className="tabular" style={{ color: '#e2e8f0', fontSize: 12.5 }}>
              IMPACT : {stats.ticketsLogged.IMPACT} · HSE Perform : {stats.ticketsLogged['HSE Perform']} ·
              MARGO : {stats.ticketsLogged.MARGO}
            </p>
          </div>
          <div className="briefing-cell">
            <h3>
              <CheckCircle2 size={14} color="#10b981" />
              Contrats & Conformité
            </h3>
            <p style={{ color: '#e2e8f0', fontSize: 12.5 }}>
              {stats.nonConformitiesFixed} non-conformités corrigées · {stats.actorsSensitized} acteurs
              sensibilisés · Combo max ×{stats.maxCombo}
            </p>
          </div>
          <div className="briefing-cell">
            <h3>
              <Award size={14} color="#16a34a" />
              Contrat Espace Vert
            </h3>
            <p style={{ color: '#e2e8f0', fontSize: 12.5 }}>
              {stats.bonsDeCommande} bon(s) de commande émis · Biodiversité gare à{' '}
              {Math.round(stats.biodiversityLevel)} %
            </p>
          </div>
        </div>

        <div className="mode-actions" style={{ marginBottom: 0 }}>
          <button type="button" className="btn-primary" onClick={() => onReplay(hud.mode)}>
            <RotateCcw size={16} />
            Rejouer ({hud.mode === 'mission' ? 'Mission 2026' : 'Arcade Infini'})
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onReplay(hud.mode === 'mission' ? 'arcade' : 'mission')}
          >
            <Flame size={16} color="#f59e0b" />
            Passer en {hud.mode === 'mission' ? 'Mode Arcade Infini' : 'Mission 2026'}
          </button>
          <button type="button" className="btn-secondary" onClick={onTitle}>
            Accueil Gare
          </button>
        </div>
      </div>
    </div>
  );
};

interface CarnetModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const CarnetModal: React.FC<CarnetModalProps> = ({ hud, onClose }) => {
  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div
        className="modal-board"
        role="dialog"
        aria-modal="true"
        aria-labelledby="carnet-heading"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="title-header-row" style={{ marginBottom: 10 }}>
          <div>
            <h2 id="carnet-heading" className="display-font" style={{ margin: 0, fontSize: 24, color: '#fff' }}>
              Carnet de Missions SME — Profil de Lilian
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#cbd5e1' }}>
              Les 9 cibles du Système de Management Environnemental de Paris-Austerlitz (ERP & ERT) et
              leur outil de traçabilité associé.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer le carnet">
            <X size={18} />
          </button>
        </div>

        <div className="sme-carnet-grid">
          {SME_TARGET_ORDER.map((id) => {
            const def = SME_TARGETS[id];
            const count = hud.stats.targetsCovered[id];
            return (
              <div key={id} className="sme-carnet-item">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 13,
                      fontWeight: 700,
                      color: '#ffffff',
                    }}
                  >
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        backgroundColor: def.color,
                        display: 'grid',
                        placeItems: 'center',
                        color: '#ffffff',
                      }}
                    >
                      <SmeIcon target={id} size={12} />
                    </span>
                    {def.shortLabel}
                  </span>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 5,
                      background: '#17253b',
                      color: '#93c5fd',
                    }}
                  >
                    {def.defaultTool}
                  </span>
                </div>
                <p style={{ margin: '7px 0 0', fontSize: 12, lineHeight: 1.4, color: '#94a3b8' }}>
                  {def.description}
                </p>
                {count > 0 && (
                  <div
                    className="tabular"
                    style={{ marginTop: 6, fontSize: 11, fontWeight: 700, color: '#34d399' }}
                  >
                    {count} action(s) validée(s)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
