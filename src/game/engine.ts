import { audio } from './audio';
import {
  createInitialStations,
  ERT_DIVIDER_X,
  INCIDENT_TEMPLATES,
  SME_TARGET_ORDER,
  SME_TARGETS,
  TRAIN_LINES,
  UPGRADE_POOL,
  VALORISATION_GOAL,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import {
  ActorNpc,
  CameraState,
  DashGhost,
  FloatingText,
  GameMode,
  GamePhase,
  GameStats,
  HudSnapshot,
  Incident,
  Particle,
  PlayerState,
  SmeTargetId,
  Station,
  TraceTicket,
  TraceTool,
  TrainEntity,
  UpgradeCard,
} from './types';

const HIGH_SCORE_KEY = 'biorail_austerlitz_highscore_v1';
const MISSION_DURATION = 180; // 3 minutes for the full 3-act 2026 mission

function makeEmptyTargets(): Record<SmeTargetId, number> {
  return {
    management: 0,
    dechets: 0,
    transports: 0,
    energies: 0,
    eau: 0,
    confort: 0,
    pollution: 0,
    biodiversite: 0,
    materiaux: 0,
  };
}

function loadHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // ignore storage failures
  }
}

export class BioRailEngine {
  public phase: GamePhase = 'title';
  public mode: GameMode = 'mission';
  public paused = false;

  public stations: Station[] = createInitialStations();
  public incidents: Incident[] = [];
  public actors: ActorNpc[] = [];
  public trains: TrainEntity[] = [];
  public particles: Particle[] = [];
  public dashGhosts: DashGhost[] = [];
  public floatingTexts: FloatingText[] = [];

  public player: PlayerState;
  public stats: GameStats;
  public camera: CameraState = {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    zoom: 1,
    viewportW: WORLD_WIDTH,
    viewportH: WORLD_HEIGHT,
    overviewMode: false,
  };

  public keys = new Set<string>();
  public joystickVector = { x: 0, y: 0 };
  public shakeTime = 0;
  public shakeMagnitude = 0;
  public ertBarrierProgress = 0; // 0 = closed, 1 = open
  public clockTime = 0;

  public bannerMessage: HudSnapshot['bannerMessage'] = null;
  private bannerTimer = 0;
  public meetingChoices: UpgradeCard[] = [];
  private nextMeetingAt = 55;

  private spawnTimer = 2.0;
  private trainTimer = 2.5;
  private npcBriefTimer = 7.0;
  private idCounter = 1;
  private actionBoostPulse = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private hudThrottle = 0;

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.player = this.createInitialPlayer();
    this.stats = this.createInitialStats();
    this.actors = this.createInitialActors();
    this.trains = [this.spawnTrainEntity(0, 260)];
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}_${this.idCounter}`;
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: 415,
      y: 350,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      speed: 285,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: 1.75,
      walkCycle: 0,
      carryingTickets: [],
      maxTickets: 3,
      carryingBonDeCommande: false,
      interactingIncidentId: null,
      moveTarget: null,
    };
  }

  private createInitialStats(): GameStats {
    return {
      score: 0,
      highScore: loadHighScore(),
      combo: 0,
      maxCombo: 0,
      valorisationRate: 41.5,
      nonConformitiesFixed: 0,
      nonConformitiesMissed: 0,
      incidentsResolved: 0,
      incidentsMissed: 0,
      ticketsLogged: {
        IMPACT: 0,
        'HSE Perform': 0,
        MARGO: 0,
      },
      bonsDeCommande: 0,
      actorsSensitized: 0,
      targetsCovered: makeEmptyTargets(),
      ertUnlocked: false,
      ertEvaluated: false,
      biodiversityLevel: 32,
      cleanlinessHealth: 85,
      act: 1,
      timeRemaining: MISSION_DURATION,
      totalElapsed: 0,
      stationIntegrity: 100,
      activeUpgrades: [],
    };
  }

  private createInitialActors(): ActorNpc[] {
    return [
      {
        id: 'npc_locataire_1',
        role: 'locataire',
        name: 'Commerçant Halle',
        zone: 'ERP',
        x: 340,
        y: 315,
        homeX: 415,
        homeY: 310,
        targetX: 360,
        targetY: 320,
        speed: 44,
        color: '#F97316',
        needsBriefing: false,
        briefingTimer: 0,
        briefedUntil: 0,
        facing: 0,
        bobPhase: 0.4,
      },
      {
        id: 'npc_prestataire_1',
        role: 'prestataire',
        name: 'Prestataire Propreté',
        zone: 'ERP',
        x: 590,
        y: 330,
        homeX: 615,
        homeY: 335,
        targetX: 560,
        targetY: 350,
        speed: 52,
        color: '#EC4899',
        needsBriefing: false,
        briefingTimer: 0,
        briefedUntil: 0,
        facing: 0,
        bobPhase: 1.9,
      },
      {
        id: 'npc_espace_vert',
        role: 'espace_vert',
        name: 'Équipe Espace Vert',
        zone: 'ERP',
        x: 280,
        y: 620,
        homeX: 290,
        homeY: 618,
        targetX: 410,
        targetY: 618,
        speed: 58,
        color: '#16A34A',
        needsBriefing: false,
        briefingTimer: 0,
        briefedUntil: 0,
        facing: 0,
        bobPhase: 3.1,
      },
      {
        id: 'npc_sncf_ert',
        role: 'sncf',
        name: 'Porteur Engagement ERT',
        zone: 'ERT',
        x: 985,
        y: 360,
        homeX: 985,
        homeY: 360,
        targetX: 940,
        targetY: 380,
        speed: 48,
        color: '#6366F1',
        needsBriefing: false,
        briefingTimer: 0,
        briefedUntil: 0,
        facing: 0,
        bobPhase: 4.2,
      },
    ];
  }

  public startNewGame(mode: GameMode) {
    this.mode = mode;
    this.phase = 'playing';
    this.paused = false;
    this.stations = createInitialStations();
    this.incidents = [];
    this.particles = [];
    this.dashGhosts = [];
    this.floatingTexts = [];
    this.player = this.createInitialPlayer();
    this.stats = this.createInitialStats();
    this.actors = this.createInitialActors();
    this.trains = [this.spawnTrainEntity(0, 120)];
    this.ertBarrierProgress = 0;
    this.nextMeetingAt = mode === 'mission' ? 55 : 50;
    this.spawnTimer = 1.1;
    this.trainTimer = 5.5;
    this.npcBriefTimer = 8.0;
    this.shakeTime = 0;

    if (mode === 'arcade') {
      this.stats.timeRemaining = 0;
    }

    audio.playStationJingle();
    this.showBanner(
      'ACTE 1 · PÉRIMÈTRE ERP ENGAGÉ',
      'Gare de Paris-Austerlitz — Pilotez le SME & visez 65 % de valorisation matière',
      'info',
      4.5
    );

    // Seed two starter incidents so gameplay starts immediately with clear goals
    this.spawnIncidentByKind('waste_erp');
    this.spawnIncidentByKind('energy_panel');
    this.emitHud();
  }

  public togglePause() {
    if (this.phase !== 'playing') return;
    this.paused = !this.paused;
    this.emitHud();
  }

  public toggleMute(): boolean {
    audio.muted = !audio.muted;
    this.emitHud();
    return audio.muted;
  }

  public returnToTitle() {
    this.phase = 'title';
    this.paused = false;
    this.incidents = [];
    this.bannerMessage = null;
    this.emitHud();
  }

  public triggerDash() {
    if (this.phase !== 'playing' || this.paused) return;
    if (this.player.dashCooldown > 0) return;
    this.player.dashTimer = 0.22;
    this.player.dashCooldown = this.player.dashMaxCooldown;
    audio.playDash();
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: this.player.x,
        y: this.player.y + 8,
        vx: (Math.random() - 0.5) * 120 - this.player.facingX * 90,
        vy: (Math.random() - 0.5) * 120 - this.player.facingY * 90,
        size: 4 + Math.random() * 5,
        color: '#10B981',
        alpha: 0.9,
        life: 0.35,
        maxLife: 0.35,
        shape: 'circle',
      });
    }
  }

  public triggerActionBoost() {
    if (this.phase !== 'playing' || this.paused) return;
    this.actionBoostPulse = 0.35;
    this.tryInstantInteractions();
  }

  public setViewportSize(width: number, height: number) {
    this.camera.viewportW = Math.max(1, width);
    this.camera.viewportH = Math.max(1, height);
  }

  public toggleOverviewMode() {
    this.camera.overviewMode = !this.camera.overviewMode;
    this.emitHud();
  }

  public setJoystick(dx: number, dy: number) {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.joystickVector.x = dx / mag;
      this.joystickVector.y = dy / mag;
    } else {
      this.joystickVector.x = dx;
      this.joystickVector.y = dy;
    }
    if (mag > 0.12) {
      this.player.moveTarget = null;
    }
  }

  public screenToWorld(localX: number, localY: number): { x: number; y: number } {
    const { x, y, zoom, viewportW, viewportH } = this.camera;
    return {
      x: (localX - viewportW / 2) / zoom + x,
      y: (localY - viewportH / 2) / zoom + y,
    };
  }

  public handleCanvasTap(localX: number, localY: number) {
    if (this.phase !== 'playing' || this.paused) return;

    // Check if user tapped an off-screen radar arrow (near viewport edges)
    const margin = 44;
    const isNearEdge =
      localX < margin ||
      localX > this.camera.viewportW - margin ||
      localY < margin ||
      localY > this.camera.viewportH - margin;

    const worldPt = this.screenToWorld(localX, localY);

    if (isNearEdge && this.incidents.length > 0) {
      // Find incident closest to the tapped direction
      let bestStation: Station | null = null;
      let bestScore = Infinity;
      const tapAngle = Math.atan2(
        localY - this.camera.viewportH / 2,
        localX - this.camera.viewportW / 2
      );
      for (const inc of this.incidents) {
        const st = this.stations.find((s) => s.id === inc.stationId);
        if (!st) continue;
        const ang = Math.atan2(st.y - this.camera.y, st.x - this.camera.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - tapAngle), Math.cos(ang - tapAngle)));
        if (diff < bestScore) {
          bestScore = diff;
          bestStation = st;
        }
      }
      if (bestStation && bestScore < 0.65) {
        this.setClickTarget(bestStation.x, bestStation.y);
        return;
      }
    }

    this.setClickTarget(worldPt.x, worldPt.y);
  }

  public setClickTarget(worldX: number, worldY: number) {
    if (this.phase !== 'playing' || this.paused) return;
    const maxX = this.stats.ertUnlocked ? WORLD_WIDTH - 36 : ERT_DIVIDER_X - 30;
    let targetX = Math.max(40, Math.min(maxX, worldX));
    let targetY = Math.max(198, Math.min(WORLD_HEIGHT - 36, worldY));

    // Snap generously to a tapped station or active NPC for effortless smartphone play
    let bestSnapDist = 72;
    for (const st of this.stations) {
      if (st.zone === 'ERT' && !this.stats.ertUnlocked) continue;
      const d = Math.hypot(worldX - st.x, worldY - st.y);
      if (d < bestSnapDist) {
        bestSnapDist = d;
        targetX = st.x;
        targetY = st.y;
      }
    }
    for (const npc of this.actors) {
      if (!npc.needsBriefing) continue;
      if (npc.zone === 'ERT' && !this.stats.ertUnlocked) continue;
      const d = Math.hypot(worldX - npc.x, worldY - npc.y);
      if (d < bestSnapDist) {
        bestSnapDist = d;
        targetX = npc.x;
        targetY = npc.y;
      }
    }

    this.player.moveTarget = { x: targetX, y: targetY };

    // Auto-sprint if tapping a faraway station and sprint is ready
    const travelDist = Math.hypot(targetX - this.player.x, targetY - this.player.y);
    if (travelDist > 290 && this.player.dashCooldown <= 0) {
      this.triggerDash();
    }

    // Ripple visual feedback at click target
    this.particles.push({
      x: targetX,
      y: targetY,
      vx: 0,
      vy: 0,
      size: 16,
      color: '#10B981',
      alpha: 0.75,
      life: 0.32,
      maxLife: 0.32,
      shape: 'ring',
    });

    this.triggerActionBoost();
  }

  public selectUpgrade(upgradeId: string) {
    if (this.phase !== 'meeting') return;
    const card = UPGRADE_POOL.find((u) => u.id === upgradeId);
    if (!card) return;

    this.stats.activeUpgrades.push(card.id);
    this.stats.targetsCovered.management += 1;

    switch (card.id) {
      case 'macro_trace':
        this.player.maxTickets += 2;
        break;
      case 'turbo_boots':
        this.player.speed = Math.round(this.player.speed * 1.22);
        this.player.dashMaxCooldown = Math.max(0.95, this.player.dashMaxCooldown * 0.65);
        break;
      case 'planning_espace_vert':
        this.stats.biodiversityLevel = Math.min(100, this.stats.biodiversityLevel + 14);
        const garden = this.stations.find((s) => s.kind === 'garden_bed');
        if (garden) garden.visualState = Math.min(1, garden.visualState + 0.25);
        break;
      case 'pilotage_proprete':
        this.stats.stationIntegrity = Math.min(100, this.stats.stationIntegrity + 20);
        this.stats.cleanlinessHealth = Math.min(100, this.stats.cleanlinessHealth + 15);
        break;
      default:
        break;
    }

    this.phase = 'playing';
    this.meetingChoices = [];
    audio.playResolve(5);

    if (this.stats.act === 1) {
      this.unlockErtZone();
    } else if (this.stats.act === 2) {
      this.stats.act = 3;
      this.showBanner(
        'ACTE 3 · SPRINT OBJECTIF 65 % (2026)',
        'Cadence trains maximale ! Maintenez toutes les cibles SME & franchissez 65 %',
        'warn',
        4.8
      );
      audio.playStationJingle();
    } else {
      this.showBanner(
        'PLAN D’ACTION VALIDÉ',
        `${card.title} déployé sur Paris-Austerlitz`,
        'success',
        3.2
      );
    }

    this.emitHud();
  }

  private unlockErtZone() {
    this.stats.act = 2;
    this.stats.ertUnlocked = true;
    audio.playUnlockErt();
    this.triggerShake(0.35, 6);
    this.showBanner(
      'ACTE 2 · DÉPLOIEMENT SME ZONE ERT !',
      'Évaluation ERT, Veille ICPE, Déchets ERT & nouveaux porteurs d’engagements activés',
      'ert',
      5.2
    );

    // Burst particles along the ERT barrier line
    for (let y = 210; y < 680; y += 34) {
      this.particles.push({
        x: ERT_DIVIDER_X,
        y,
        vx: (Math.random() - 0.3) * 140,
        vy: (Math.random() - 0.5) * 90,
        size: 6 + Math.random() * 5,
        color: Math.random() > 0.5 ? '#6366F1' : '#10B981',
        alpha: 0.95,
        life: 0.75,
        maxLife: 0.75,
        shape: 'spark',
      });
    }

    // Trigger immediate ERT discovery missions
    this.spawnIncidentByKind('meeting_room');
    this.spawnIncidentByKind('icpe_depot');
  }

  private hasUpgrade(id: string): boolean {
    return this.stats.activeUpgrades.includes(id);
  }

  private showBanner(
    title: string,
    subtitle: string,
    tone: 'info' | 'ert' | 'warn' | 'success',
    duration = 3.5
  ) {
    this.bannerMessage = { title, subtitle, tone };
    this.bannerTimer = duration;
  }

  private triggerShake(duration: number, magnitude: number) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  private spawnTrainEntity(track: 0 | 1, startX = -460): TrainEntity {
    const line = TRAIN_LINES[Math.floor(Math.random() * TRAIN_LINES.length)];
    return {
      id: this.nextId('train'),
      track,
      label: line.label,
      color: line.color,
      accent: line.accent,
      x: startX,
      state: 'arriving',
      waitTimer: 5.5 + Math.random() * 3.5,
      length: 410,
      passengersDropped: false,
    };
  }

  private spawnIncidentByKind(kind: Station['kind']) {
    const candidates = this.stations.filter(
      (s) =>
        s.kind === kind &&
        (s.zone === 'ERP' || this.stats.ertUnlocked) &&
        !this.incidents.some((inc) => inc.stationId === s.id)
    );
    if (candidates.length === 0) return;
    const station = candidates[Math.floor(Math.random() * candidates.length)];
    const matchingTemplates = INCIDENT_TEMPLATES.filter((t) => t.stationKinds.includes(station.kind));
    if (matchingTemplates.length === 0) return;
    const tpl = matchingTemplates[Math.floor(Math.random() * matchingTemplates.length)];

    const actSpeedScale = this.stats.act === 3 ? 0.86 : this.stats.act === 2 ? 0.93 : 1.0;
    const icpeBonus = tpl.target === 'pollution' && this.hasUpgrade('veille_icpe') ? 6 : 0;
    const maxTime = Math.max(12, tpl.maxTime * actSpeedScale + icpeBonus);

    const incident: Incident = {
      id: this.nextId('inc'),
      stationId: station.id,
      target: tpl.target,
      zone: station.zone,
      title: tpl.title,
      actionLabel: tpl.actionLabel,
      tool: tpl.tool,
      urgent: tpl.urgent,
      isNonConformity: tpl.isNonConformity,
      needsOrder: tpl.needsOrder,
      maxTime,
      timeLeft: maxTime,
      workDuration: this.hasUpgrade('veille_icpe') ? tpl.workDuration * 0.72 : tpl.workDuration,
      progress: 0,
      valorisationDelta: tpl.valorisationDelta,
      points: tpl.points,
      generatesTicket: tpl.generatesTicket,
    };

    this.incidents.push(incident);
    station.pulse = 1;

    if (incident.urgent) {
      audio.playAlert();
      this.triggerShake(0.18, 3.5);
    }
  }

  private spawnRandomIncident() {
    const maxConcurrent =
      this.mode === 'arcade'
        ? Math.min(7, 3 + Math.floor(this.stats.totalElapsed / 35))
        : this.stats.act === 1
          ? 4
          : this.stats.act === 2
            ? 5
            : 6;

    if (this.incidents.length >= maxConcurrent) return;

    const availableStations = this.stations.filter(
      (s) =>
        s.kind !== 'sme_desk' &&
        s.kind !== 'espace_vert_hub' &&
        (s.zone === 'ERP' || this.stats.ertUnlocked) &&
        !this.incidents.some((inc) => inc.stationId === s.id)
    );
    if (availableStations.length === 0) return;

    // Slight bias toward targets not yet covered so players experience all 9 SME targets!
    availableStations.sort((a, b) => {
      const covA = this.stats.targetsCovered[a.target] + Math.random() * 2.5;
      const covB = this.stats.targetsCovered[b.target] + Math.random() * 2.5;
      return covA - covB;
    });

    const chosen = availableStations[0];
    this.spawnIncidentByKind(chosen.kind);
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    this.clockTime += clampedDt;

    // Always animate background trains & particles even on title screen for living station atmosphere
    this.updateTrains(clampedDt);
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);
    this.updateCamera(clampedDt);

    if (this.phase !== 'playing' || this.paused) {
      if (this.phase === 'title') {
        this.updateActorsIdle(clampedDt);
      }
      return;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - clampedDt);
    }
    if (this.actionBoostPulse > 0) {
      this.actionBoostPulse = Math.max(0, this.actionBoostPulse - clampedDt);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = null;
      }
    }

    // Animate ERT barrier opening smoothly
    const targetBarrier = this.stats.ertUnlocked ? 1 : 0;
    this.ertBarrierProgress += (targetBarrier - this.ertBarrierProgress) * Math.min(1, clampedDt * 4.5);

    // Update clocks
    this.stats.totalElapsed += clampedDt;
    if (this.mode === 'mission') {
      this.stats.timeRemaining = Math.max(0, this.stats.timeRemaining - clampedDt);
      if (this.stats.timeRemaining <= 0) {
        this.finishGame(this.stats.valorisationRate >= VALORISATION_GOAL ? 'victory' : 'victory');
        return;
      }
    } else {
      this.stats.timeRemaining = this.stats.totalElapsed;
      // In Arcade mode, unlock ERT automatically at 25 seconds
      if (!this.stats.ertUnlocked && this.stats.totalElapsed >= 25) {
        this.unlockErtZone();
      }
    }

    // Check Environmental Meeting milestone (Acts 1 -> 2, 2 -> 3, or periodic in Arcade)
    if (this.stats.totalElapsed >= this.nextMeetingAt) {
      this.openEnvironmentalMeeting();
      return;
    }

    // Update player movement & interactions
    this.updatePlayer(clampedDt);
    this.updateIncidents(clampedDt);
    this.updateActors(clampedDt);
    this.updateAmbientIncidentParticles();

    // Spawn incidents at dynamic arcade cadence
    this.spawnTimer -= clampedDt;
    if (this.spawnTimer <= 0) {
      this.spawnRandomIncident();
      const baseInterval =
        this.mode === 'arcade'
          ? Math.max(2.1, 4.4 - this.stats.totalElapsed * 0.012)
          : this.stats.act === 1
            ? 4.6
            : this.stats.act === 2
              ? 3.8
              : 3.1;
      this.spawnTimer = baseInterval;
    }

    // Station integrity check
    if (this.stats.stationIntegrity <= 0) {
      this.finishGame('gameover');
      return;
    }

    // Update station pulses
    for (const s of this.stations) {
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - clampedDt * 2.2);
    }

    // Emit HUD snapshot at ~12Hz for smooth React UI without overhead
    this.hudThrottle += clampedDt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private openEnvironmentalMeeting() {
    const remainingPool = UPGRADE_POOL.filter((u) => !this.stats.activeUpgrades.includes(u.id));
    const source = remainingPool.length >= 3 ? remainingPool : UPGRADE_POOL;
    const shuffled = [...source].sort(() => Math.random() - 0.5);
    this.meetingChoices = shuffled.slice(0, 3);
    this.phase = 'meeting';
    this.nextMeetingAt += this.mode === 'mission' ? 60 : 55;
    audio.playStationJingle();
    this.emitHud();
  }

  private finishGame(result: 'victory' | 'gameover') {
    this.phase = result;
    if (this.stats.score > this.stats.highScore) {
      this.stats.highScore = Math.floor(this.stats.score);
      saveHighScore(this.stats.highScore);
    }
    if (result === 'victory') {
      audio.playUnlockErt();
    } else {
      audio.playMiss();
    }
    this.emitHud();
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      p.moveTarget = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (Math.hypot(this.joystickVector.x, this.joystickVector.y) > 0.1) {
      p.moveTarget = null;
      dx = this.joystickVector.x;
      dy = this.joystickVector.y;
    } else if (p.moveTarget) {
      const tx = p.moveTarget.x - p.x;
      const ty = p.moveTarget.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 10) {
        dx = tx / dist;
        dy = ty / dist;
      } else {
        p.moveTarget = null;
      }
    }

    const mult = p.dashTimer > 0 ? 2.15 : 1.0;
    p.vx = dx * p.speed * mult;
    p.vy = dy * p.speed * mult;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Record sprint afterimage ghosts
    if (p.dashTimer > 0 && Math.random() < 0.75) {
      this.dashGhosts.push({ x: p.x, y: p.y, alpha: 0.55 });
    }
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].alpha -= dt * 2.6;
      if (this.dashGhosts[i].alpha <= 0) this.dashGhosts.splice(i, 1);
    }

    // Clamp to Paris-Austerlitz playable concourse
    const maxX = this.stats.ertUnlocked ? WORLD_WIDTH - 34 : ERT_DIVIDER_X - 28;
    p.x = Math.max(36, Math.min(maxX, p.x));
    p.y = Math.max(196, Math.min(WORLD_HEIGHT - 34, p.y));

    if (Math.hypot(p.vx, p.vy) > 12) {
      p.facingX = dx;
      p.facingY = dy;
      p.walkCycle += dt * (p.dashTimer > 0 ? 18 : 11);
    }

    // Track ERT evaluation milestone when Lilian first steps into ERT
    if (this.stats.ertUnlocked && !this.stats.ertEvaluated && p.x > ERT_DIVIDER_X + 20) {
      this.stats.ertEvaluated = true;
      this.addScore(350, p.x, p.y - 30, '+350 pts', 'Évaluation périmètre ERT !', '#6366F1');
      audio.playResolve(4);
    }

    // Auto-handle instant stations (Poste SME ticket dropoff, Espace Vert Bon de Commande pickup, NPC briefing)
    this.tryInstantInteractions();
  }

  private tryInstantInteractions() {
    const p = this.player;

    // 1. Poste SME: dump all carried tickets to IMPACT / HSE Perform / MARGO!
    const smeDesk = this.stations.find((s) => s.kind === 'sme_desk');
    if (smeDesk && p.carryingTickets.length > 0) {
      const dist = Math.hypot(p.x - smeDesk.x, p.y - smeDesk.y);
      if (dist <= smeDesk.interactRadius) {
        const count = p.carryingTickets.length;
        const toolsUsed = new Set<TraceTool>();
        let batchPoints = 0;

        for (const t of p.carryingTickets) {
          toolsUsed.add(t.tool);
          this.stats.ticketsLogged[t.tool] += 1;
          batchPoints += t.points;
        }
        const batchMultiplier = count >= 3 ? 1.6 : count === 2 ? 1.25 : 1.0;
        const upgradeBonus = this.hasUpgrade('macro_trace') ? 1.4 : 1.0;
        const totalPts = Math.round(batchPoints * batchMultiplier * upgradeBonus);

        this.stats.targetsCovered.management += count;
        this.stats.stationIntegrity = Math.min(100, this.stats.stationIntegrity + count * 3.5);
        this.stats.combo += count;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
        p.carryingTickets = [];
        smeDesk.pulse = 1;

        audio.playTraceBatch(count);
        this.spawnBurst(smeDesk.x, smeDesk.y, '#3B82F6', 16);
        this.addScore(
          totalPts,
          smeDesk.x,
          smeDesk.y - 36,
          `+${totalPts} pts (${count} tracés)`,
          Array.from(toolsUsed).join(' · '),
          '#2563EB'
        );
      }
    }

    // 2. Bureau Espace Vert: pick up Bon de Commande if needed by biodiversity or empty
    const evHub = this.stations.find((s) => s.kind === 'espace_vert_hub');
    if (evHub && !p.carryingBonDeCommande) {
      const dist = Math.hypot(p.x - evHub.x, p.y - evHub.y);
      const gardenNeedsOrder = this.incidents.some((inc) => inc.needsOrder);
      if (dist <= evHub.interactRadius && (gardenNeedsOrder || this.actionBoostPulse > 0)) {
        p.carryingBonDeCommande = true;
        evHub.pulse = 1;
        audio.playActionTick();
        this.spawnBurst(evHub.x, evHub.y, '#16A34A', 10);
        this.floatingTexts.push({
          x: evHub.x,
          y: evHub.y - 34,
          text: 'Bon de Commande prêt !',
          subtext: 'Direction Parvis Biodiversité',
          color: '#15803D',
          life: 1.45,
          maxLife: 1.45,
        });
      }
    }

    // 3. Sensibilisation / Animation des acteurs (locataires, prestataires, SNCF)
    for (const npc of this.actors) {
      if (!npc.needsBriefing) continue;
      if (npc.zone === 'ERT' && !this.stats.ertUnlocked) continue;
      const dist = Math.hypot(p.x - npc.x, p.y - npc.y);
      if (dist <= 62) {
        npc.needsBriefing = false;
        npc.briefedUntil = this.clockTime + 24;
        this.stats.actorsSensitized += 1;
        this.stats.targetsCovered.management += 1;
        this.stats.valorisationRate = Math.min(92, this.stats.valorisationRate + 1.2);
        this.stats.combo += 1;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
        audio.playSensitize();
        this.spawnBurst(npc.x, npc.y, '#6366F1', 12);
        this.addScore(
          190,
          npc.x,
          npc.y - 30,
          '+190 pts',
          `${npc.name} sensibilisé !`,
          '#4F46E5'
        );
      }
    }
  }

  private updateIncidents(dt: number) {
    const p = this.player;
    p.interactingIncidentId = null;

    for (let i = this.incidents.length - 1; i >= 0; i--) {
      const inc = this.incidents[i];
      const station = this.stations.find((s) => s.id === inc.stationId);
      if (!station) continue;

      const dist = Math.hypot(p.x - station.x, p.y - station.y);
      const inRange = dist <= station.interactRadius;

      // Check if Lilian can work on this incident
      const canWork = inRange && (!inc.needsOrder || p.carryingBonDeCommande);

      if (canWork) {
        p.interactingIncidentId = inc.id;
        const speedBoost = this.actionBoostPulse > 0 ? 1.85 : 1.0;
        inc.progress += (dt * speedBoost) / inc.workDuration;

        // Subtle work sparks
        if (Math.random() < 0.35) {
          this.particles.push({
            x: station.x + (Math.random() - 0.5) * 40,
            y: station.y + (Math.random() - 0.5) * 24,
            vx: (Math.random() - 0.5) * 60,
            vy: -30 - Math.random() * 45,
            size: 3.5,
            color: SME_TARGETS[inc.target].color,
            alpha: 0.9,
            life: 0.35,
            maxLife: 0.35,
            shape: inc.target === 'biodiversite' ? 'leaf' : 'spark',
          });
        }

        if (inc.progress >= 1) {
          this.resolveIncident(inc, station);
          this.incidents.splice(i, 1);
          continue;
        }
      } else {
        // Decay progress slowly if stepped away
        inc.progress = Math.max(0, inc.progress - dt * 0.25);
        const timerRate = this.hasUpgrade('pilotage_proprete') ? 0.88 : 1.0;
        inc.timeLeft -= dt * timerRate;

        if (inc.timeLeft <= 0) {
          this.missIncident(inc, station);
          this.incidents.splice(i, 1);
        }
      }
    }
  }

  private resolveIncident(inc: Incident, station: Station) {
    const p = this.player;
    this.stats.incidentsResolved += 1;
    this.stats.combo += 1;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
    this.stats.targetsCovered[inc.target] += 1;

    if (inc.isNonConformity) {
      this.stats.nonConformitiesFixed += 1;
    }

    // Valorisation matière gain
    const wasteBonus =
      inc.target === 'dechets' && this.hasUpgrade('campagne_locataires') ? 1.35 : 1.0;
    const valoGain = inc.valorisationDelta * wasteBonus;
    this.stats.valorisationRate = Math.min(95, this.stats.valorisationRate + valoGain);
    this.stats.stationIntegrity = Math.min(100, this.stats.stationIntegrity + 4);

    // Biodiversity & Espace Vert special handling
    let pts = inc.points;
    if (inc.needsOrder && p.carryingBonDeCommande) {
      p.carryingBonDeCommande = false;
      this.stats.bonsDeCommande += 1;
      this.stats.biodiversityLevel = Math.min(100, this.stats.biodiversityLevel + 16);
      station.visualState = Math.min(1, station.visualState + 0.22);
      if (this.hasUpgrade('planning_espace_vert')) pts = Math.round(pts * 1.5);
      audio.playBloom();
      this.spawnBurst(station.x, station.y, '#16A34A', 22, 'leaf');

      // Send Espace Vert gardener NPC directly to the garden bed!
      const gardener = this.actors.find((a) => a.role === 'espace_vert');
      if (gardener) {
        gardener.targetX = station.x + (Math.random() - 0.5) * 40;
        gardener.targetY = station.y - 12;
      }
    } else {
      audio.playResolve(this.stats.combo);
      this.spawnBurst(station.x, station.y, SME_TARGETS[inc.target].color, 14);
    }

    // Generate traceability ticket if applicable and bag has room
    let ticketNote = `+${valoGain.toFixed(1)} % valo`;
    if (inc.generatesTicket) {
      if (p.carryingTickets.length < p.maxTickets) {
        const ticket: TraceTicket = {
          id: this.nextId('tkt'),
          tool: inc.tool,
          target: inc.target,
          label: SME_TARGETS[inc.target].shortLabel,
          points: inc.urgent ? 180 : 120,
        };
        p.carryingTickets.push(ticket);
        ticketNote = `À tracer → ${inc.tool}`;
      } else {
        ticketNote = 'Sacoche pleine → Poste SME !';
      }
    }

    const comboMult = 1 + Math.min(this.stats.combo - 1, 8) * 0.1;
    const awarded = Math.round(pts * comboMult);
    station.pulse = 1;

    this.addScore(
      awarded,
      station.x,
      station.y - 32,
      `+${awarded} pts`,
      ticketNote,
      SME_TARGETS[inc.target].color
    );
  }

  private missIncident(inc: Incident, station: Station) {
    this.stats.incidentsMissed += 1;
    this.stats.combo = 0;
    if (inc.isNonConformity) {
      this.stats.nonConformitiesMissed += 1;
    }

    const integrityLoss = inc.urgent ? 16 : 9;
    const valoLoss = inc.isNonConformity ? 2.4 : 1.0;
    this.stats.stationIntegrity = Math.max(0, this.stats.stationIntegrity - integrityLoss);
    this.stats.valorisationRate = Math.max(25, this.stats.valorisationRate - valoLoss);

    audio.playMiss();
    this.triggerShake(0.24, 5.5);
    this.floatingTexts.push({
      x: station.x,
      y: station.y - 26,
      text: inc.urgent ? 'ÉCART ICPE !' : 'Non-conformité !',
      subtext: `-${integrityLoss} % conformité SME`,
      color: '#E11D48',
      life: 1.5,
      maxLife: 1.5,
    });
  }

  private addScore(
    points: number,
    x: number,
    y: number,
    text: string,
    subtext: string,
    color: string
  ) {
    this.stats.score += points;
    if (this.stats.score > this.stats.highScore) {
      this.stats.highScore = Math.floor(this.stats.score);
    }
    this.floatingTexts.push({
      x,
      y,
      text,
      subtext,
      color,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  private updateTrains(dt: number) {
    this.trainTimer -= dt;
    if (this.trainTimer <= 0 && this.trains.length < 2) {
      const usedTracks = new Set(this.trains.map((t) => t.track));
      const freeTrack: 0 | 1 | null = !usedTracks.has(0) ? 0 : !usedTracks.has(1) ? 1 : null;
      if (freeTrack !== null) {
        this.trains.push(this.spawnTrainEntity(freeTrack));
        this.trainTimer = this.stats.act === 3 ? 6.5 : 9.5;
      }
    }

    for (let i = this.trains.length - 1; i >= 0; i--) {
      const tr = this.trains[i];
      const stopX = tr.track === 0 ? 150 : 340;

      if (tr.state === 'arriving') {
        const dist = stopX - tr.x;
        tr.x += Math.max(110, dist * 2.2) * dt;
        // Soft brake steam puffs as train decelerates
        if (dist < 140 && Math.random() < 0.35) {
          this.particles.push({
            x: tr.x + tr.length - 16 - Math.random() * 140,
            y: (tr.track === 0 ? 45 : 123) + 20,
            vx: -20 - Math.random() * 30,
            vy: 12 + Math.random() * 16,
            size: 5 + Math.random() * 6,
            color: '#E2E8F0',
            alpha: 0.45,
            life: 0.65,
            maxLife: 0.65,
            shape: 'steam',
          });
        }
        if (tr.x >= stopX) {
          tr.x = stopX;
          tr.state = 'boarded';
          // Arriving train brings passengers & fresh station flux
          if (this.phase === 'playing' && !this.paused && !tr.passengersDropped) {
            tr.passengersDropped = true;
            this.spawnRandomIncident();
          }
        }
      } else if (tr.state === 'boarded') {
        tr.waitTimer -= dt;
        if (tr.waitTimer <= 0) {
          tr.state = 'departing';
        }
      } else if (tr.state === 'departing') {
        tr.x += 340 * dt;
        if (tr.x > WORLD_WIDTH + 120) {
          this.trains.splice(i, 1);
        }
      }
    }
  }

  private updateActorsIdle(dt: number) {
    for (const npc of this.actors) {
      npc.bobPhase += dt * 4;
      const dx = npc.targetX - npc.x;
      const dy = npc.targetY - npc.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        npc.x += (dx / d) * npc.speed * dt;
        npc.y += (dy / d) * npc.speed * dt;
      } else if (Math.random() < 0.02) {
        npc.targetX = npc.homeX + (Math.random() - 0.5) * 140;
        npc.targetY = npc.homeY + (Math.random() - 0.5) * 90;
      }
    }
  }

  private updateActors(dt: number) {
    this.npcBriefTimer -= dt;
    if (this.npcBriefTimer <= 0) {
      const eligible = this.actors.filter(
        (a) =>
          !a.needsBriefing &&
          this.clockTime > a.briefedUntil &&
          (a.zone === 'ERP' || this.stats.ertUnlocked)
      );
      if (eligible.length > 0) {
        const pick = eligible[Math.floor(Math.random() * eligible.length)];
        pick.needsBriefing = true;
        pick.briefingTimer = 18;
      }
      this.npcBriefTimer = 11.5;
    }

    for (const npc of this.actors) {
      npc.bobPhase += dt * 6;
      const dx = npc.targetX - npc.x;
      const dy = npc.targetY - npc.y;
      const d = Math.hypot(dx, dy);
      if (d > 5) {
        npc.x += (dx / d) * npc.speed * dt;
        npc.y += (dy / d) * npc.speed * dt;
        npc.facing = Math.atan2(dy, dx);
      } else if (Math.random() < 0.025) {
        const minX = npc.zone === 'ERP' ? 120 : ERT_DIVIDER_X + 60;
        const maxX = npc.zone === 'ERP' ? ERT_DIVIDER_X - 70 : WORLD_WIDTH - 65;
        npc.targetX = Math.max(minX, Math.min(maxX, npc.homeX + (Math.random() - 0.5) * 180));
        npc.targetY = Math.max(240, Math.min(640, npc.homeY + (Math.random() - 0.5) * 120));
      }

      if (npc.needsBriefing) {
        npc.briefingTimer -= dt;
        if (npc.briefingTimer <= 0) {
          npc.needsBriefing = false;
        }
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: Particle['shape'] = 'spark'
  ) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3.5 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        shape,
      });
    }
  }

  private updateCamera(dt: number) {
    const { viewportW, viewportH, overviewMode } = this.camera;
    const fitZoom = Math.min(viewportW / WORLD_WIDTH, viewportH / WORLD_HEIGHT);

    // Playable concourse band (y = 148..720): keeps a slim peek of Voie B + trains
    // while giving 100% visibility to all ERP/ERT stations on short iPhone Safari screens!
    const concourseTop = 148;
    const concourseH = WORLD_HEIGHT - concourseTop; // 572
    const activeWorldW = this.stats.ertUnlocked ? WORLD_WIDTH : ERT_DIVIDER_X + 75;
    const concourseFitZoom = Math.min(viewportW / activeWorldW, viewportH / concourseH);

    const isShortLandscape = viewportW > viewportH && viewportH < 440;
    const isCompactViewport = viewportW < 920 || viewportH < 500;

    let targetZoom: number;
    let targetX: number;
    let targetY: number;

    if (this.phase === 'title' || !isCompactViewport) {
      targetZoom = fitZoom * 0.985;
      targetX = WORLD_WIDTH / 2;
      targetY = WORLD_HEIGHT / 2;
    } else if (isShortLandscape) {
      if (!overviewMode) {
        // Default on smartphone landscape: tactical full-hall view (all active stations visible at once!)
        targetZoom = concourseFitZoom * 0.985;
        targetX = activeWorldW / 2;
        targetY = concourseTop + concourseH / 2;
      } else {
        // Toggled "Zoom" mode: closer follow-camera that trims empty tracks at top
        targetZoom = Math.min(Math.max(concourseFitZoom * 1.38, 0.56), 0.92);
        const halfVisW = viewportW / (2 * targetZoom);
        const halfVisH = viewportH / (2 * targetZoom);
        const minX = Math.min(activeWorldW / 2, halfVisW);
        const maxX = Math.max(activeWorldW / 2, activeWorldW - halfVisW);
        const minY = Math.min(concourseTop + concourseH / 2, concourseTop + halfVisH);
        const maxY = Math.max(concourseTop + concourseH / 2, WORLD_HEIGHT - halfVisH);
        targetX = Math.max(minX, Math.min(maxX, this.player.x));
        targetY = Math.max(minY, Math.min(maxY, this.player.y));
      }
    } else if (overviewMode) {
      targetZoom = fitZoom * 0.985;
      targetX = WORLD_WIDTH / 2;
      targetY = WORLD_HEIGHT / 2;
    } else {
      // Standard tablet / taller mobile follow-camera
      const desiredZoom = Math.max(concourseFitZoom * 1.25, 0.68);
      targetZoom = Math.min(desiredZoom, 1.0);
      const halfVisW = viewportW / (2 * targetZoom);
      const halfVisH = viewportH / (2 * targetZoom);
      const minX = Math.min(activeWorldW / 2, halfVisW);
      const maxX = Math.max(activeWorldW / 2, activeWorldW - halfVisW);
      const minY = Math.min(concourseTop + concourseH / 2, concourseTop + halfVisH);
      const maxY = Math.max(concourseTop + concourseH / 2, WORLD_HEIGHT - halfVisH);
      targetX = Math.max(minX, Math.min(maxX, this.player.x));
      targetY = Math.max(minY, Math.min(maxY, this.player.y));
    }

    const lerp = Math.min(1, dt * 8.0);
    this.camera.zoom += (targetZoom - this.camera.zoom) * lerp;
    this.camera.x += (targetX - this.camera.x) * lerp;
    this.camera.y += (targetY - this.camera.y) * lerp;
  }

  private updateAmbientIncidentParticles() {
    for (const inc of this.incidents) {
      const st = this.stations.find((s) => s.id === inc.stationId);
      if (!st) continue;
      if (inc.target === 'eau' && Math.random() < 0.28) {
        this.particles.push({
          x: st.x + (Math.random() - 0.5) * 32,
          y: st.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 55,
          vy: -35 - Math.random() * 35,
          size: 3.5,
          color: '#38BDF8',
          alpha: 0.85,
          life: 0.45,
          maxLife: 0.45,
          shape: 'water',
        });
      } else if (inc.target === 'energies' && Math.random() < 0.16) {
        this.particles.push({
          x: st.x + (Math.random() - 0.5) * 34,
          y: st.y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 80,
          vy: (Math.random() - 0.5) * 80,
          size: 2.8,
          color: '#FACC15',
          alpha: 0.95,
          life: 0.25,
          maxLife: 0.25,
          shape: 'spark',
        });
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.shape === 'ring') {
        pt.size += dt * 75;
      } else if (pt.shape === 'steam') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.size += dt * 14;
      } else if (pt.shape === 'water') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 180 * dt;
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
      }
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  public getNearestPrompt(): string | null {
    const p = this.player;
    for (const inc of this.incidents) {
      const st = this.stations.find((s) => s.id === inc.stationId);
      if (!st) continue;
      if (Math.hypot(p.x - st.x, p.y - st.y) <= st.interactRadius + 16) {
        if (inc.needsOrder && !p.carryingBonDeCommande) {
          return 'Prenez d’abord un Bon de Commande au Bureau Espace Vert !';
        }
        return `${inc.actionLabel} (${SME_TARGETS[inc.target].shortLabel})`;
      }
    }
    const smeDesk = this.stations.find((s) => s.kind === 'sme_desk');
    if (smeDesk && p.carryingTickets.length > 0 && Math.hypot(p.x - smeDesk.x, p.y - smeDesk.y) <= 130) {
      return `Tracer ${p.carryingTickets.length} événement(s) dans IMPACT / HSE / MARGO`;
    }
    return null;
  }

  public getCoveredTargetsCount(): number {
    return SME_TARGET_ORDER.filter((id) => this.stats.targetsCovered[id] > 0).length;
  }

  public emitHud() {
    const urgent = this.incidents.find((i) => i.urgent || i.timeLeft < 6);
    const urgentAlert = urgent
      ? `${urgent.title} (${Math.ceil(urgent.timeLeft)}s)`
      : null;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      stats: {
        ...this.stats,
        ticketsLogged: { ...this.stats.ticketsLogged },
        targetsCovered: { ...this.stats.targetsCovered },
        activeUpgrades: [...this.stats.activeUpgrades],
      },
      tickets: [...this.player.carryingTickets],
      maxTickets: this.player.maxTickets,
      carryingBonDeCommande: this.player.carryingBonDeCommande,
      activeIncidentsCount: this.incidents.length,
      urgentAlert,
      bannerMessage: this.bannerMessage ? { ...this.bannerMessage } : null,
      meetingChoices: [...this.meetingChoices],
      nearestPrompt: this.getNearestPrompt(),
      dashReadyRatio:
        this.player.dashCooldown <= 0
          ? 1
          : 1 - this.player.dashCooldown / this.player.dashMaxCooldown,
      muted: audio.muted,
      overviewMode: this.camera.overviewMode,
    });
  }
}
