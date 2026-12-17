export type SmeTargetId =
  | 'management'
  | 'dechets'
  | 'transports'
  | 'energies'
  | 'eau'
  | 'confort'
  | 'pollution'
  | 'biodiversite'
  | 'materiaux';

export type ZoneId = 'ERP' | 'ERT';

export type TraceTool = 'IMPACT' | 'HSE Perform' | 'MARGO';

export type GameMode = 'mission' | 'arcade';

export type GamePhase = 'title' | 'playing' | 'meeting' | 'gameover' | 'victory';

export interface SmeTargetDef {
  id: SmeTargetId;
  label: string;
  shortLabel: string;
  color: string;
  accent: string;
  zoneHint: ZoneId | 'BOTH';
  defaultTool: TraceTool;
  description: string;
}

export type StationKind =
  | 'waste_erp'
  | 'waste_ert'
  | 'sme_desk'
  | 'espace_vert_hub'
  | 'garden_bed'
  | 'energy_panel'
  | 'water_point'
  | 'cleanliness_zone'
  | 'mobility_hub'
  | 'icpe_depot'
  | 'materials_bay'
  | 'meeting_room'
  | 'commerce_shop';

export interface Station {
  id: string;
  name: string;
  shortName: string;
  kind: StationKind;
  zone: ZoneId;
  target: SmeTargetId;
  x: number;
  y: number;
  w: number;
  h: number;
  interactRadius: number;
  color: string;
  /** Visual bloom / health level 0..1 for biodiversity or cleanliness */
  visualState: number;
  /** Cooldown or animation pulse */
  pulse: number;
}

export interface Incident {
  id: string;
  stationId: string;
  target: SmeTargetId;
  zone: ZoneId;
  title: string;
  actionLabel: string;
  tool: TraceTool;
  urgent: boolean; // ICPE or non-conformity burst
  isNonConformity: boolean;
  needsOrder?: boolean; // Espace Vert bon de commande
  maxTime: number;
  timeLeft: number;
  workDuration: number; // seconds to complete when interacting
  progress: number; // 0..1
  valorisationDelta: number;
  points: number;
  generatesTicket: boolean;
}

export interface TraceTicket {
  id: string;
  tool: TraceTool;
  target: SmeTargetId;
  label: string;
  points: number;
}

export interface ActorNpc {
  id: string;
  role: 'locataire' | 'prestataire' | 'sncf' | 'espace_vert';
  name: string;
  zone: ZoneId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  speed: number;
  color: string;
  needsBriefing: boolean;
  briefingTimer: number;
  briefedUntil: number;
  facing: number;
  bobPhase: number;
}

export interface TrainEntity {
  id: string;
  track: 0 | 1; // Voie A (top) or Voie B (lower)
  label: string;
  color: string;
  accent: string;
  x: number;
  state: 'arriving' | 'boarded' | 'departing';
  waitTimer: number;
  length: number;
  passengersDropped: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'leaf' | 'ring' | 'steam' | 'water';
}

export interface DashGhost {
  x: number;
  y: number;
  alpha: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  viewportW: number;
  viewportH: number;
  overviewMode: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface UpgradeCard {
  id: string;
  title: string;
  tag: string;
  description: string;
  effectText: string;
  target: SmeTargetId;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  speed: number;
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  walkCycle: number;
  carryingTickets: TraceTicket[];
  maxTickets: number;
  carryingBonDeCommande: boolean;
  interactingIncidentId: string | null;
  moveTarget: { x: number; y: number } | null;
}

export interface GameStats {
  score: number;
  highScore: number;
  combo: number;
  maxCombo: number;
  valorisationRate: number; // starts ~42%, target 65%+
  nonConformitiesFixed: number;
  nonConformitiesMissed: number;
  incidentsResolved: number;
  incidentsMissed: number;
  ticketsLogged: Record<TraceTool, number>;
  bonsDeCommande: number;
  actorsSensitized: number;
  targetsCovered: Record<SmeTargetId, number>;
  ertUnlocked: boolean;
  ertEvaluated: boolean;
  biodiversityLevel: number; // 0..100
  cleanlinessHealth: number; // 0..100
  act: 1 | 2 | 3;
  timeRemaining: number;
  totalElapsed: number;
  stationIntegrity: number; // 0..100 (SME compliance gauge)
  activeUpgrades: string[];
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  stats: GameStats;
  tickets: TraceTicket[];
  maxTickets: number;
  carryingBonDeCommande: boolean;
  activeIncidentsCount: number;
  urgentAlert: string | null;
  bannerMessage: { title: string; subtitle: string; tone: 'info' | 'ert' | 'warn' | 'success' } | null;
  meetingChoices: UpgradeCard[];
  nearestPrompt: string | null;
  dashReadyRatio: number;
  muted: boolean;
  overviewMode: boolean;
}
