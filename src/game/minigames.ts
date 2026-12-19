import { audio } from './audio';

export type MiniGameId = 'waste_sort' | 'honey_hives' | 'rail_check';

export interface MiniGameHud {
  gameId: MiniGameId;
  title: string;
  score: number;
  highScore: number;
  combo: number;
  timeLeft: number;
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  prompt: string;
  dashReadyRatio: number;
  actionLabel: string;
  finished: boolean;
  rank: 'S' | 'A' | 'B' | 'C';
  summaryLines: Array<{ label: string; value: string }>;
}

export interface MiniGameController {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  setKey(code: string, down: boolean): void;
  clearKeys(): void;
  setJoystick(dx: number, dy: number): void;
  tap(localX: number, localY: number, viewW: number, viewH: number): void;
  triggerDash(): void;
  triggerAction(): void;
  restart(): void;
  getHud(): MiniGameHud;
}

export function loadMiniHighScore(id: MiniGameId): number {
  try {
    return parseInt(localStorage.getItem(`lilian_missions_hs_${id}`) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveMiniHighScore(id: MiniGameId, score: number) {
  try {
    const prev = loadMiniHighScore(id);
    if (score > prev) {
      localStorage.setItem(`lilian_missions_hs_${id}`, String(Math.floor(score)));
    }
  } catch {
    // ignore
  }
}

interface Pt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatMsg {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function drawMiniLilian(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  walk: number,
  facingX: number,
  dashing: boolean,
  hatStyle: 'normal' | 'beekeeper' | 'hardhat'
) {
  const bob = Math.sin(walk) * 2.4;
  ctx.save();
  ctx.translate(x, y);

  if (dashing) {
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const stride = Math.sin(walk) * 4.5;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-7, 5 + stride * 0.4, 5, 11, 2);
  ctx.roundRect(2, 5 - stride * 0.4, 5, 11, 2);
  ctx.fill();

  ctx.translate(0, bob);

  // Vest with crisp ink contour & swinging arms
  const arm = Math.sin(walk) * 3;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-15.5, -6 - arm * 0.5, 4.5, 12, 2);
  ctx.roundRect(11, -6 + arm * 0.5, 4.5, 12, 2);
  ctx.fill();

  const vestGrad = ctx.createLinearGradient(0, -8, 0, 12);
  if (hatStyle === 'beekeeper') {
    vestGrad.addColorStop(0, '#fef9c3');
    vestGrad.addColorStop(1, '#fde68a');
  } else {
    vestGrad.addColorStop(0, '#34d399');
    vestGrad.addColorStop(1, '#059669');
  }
  ctx.fillStyle = vestGrad;
  ctx.beginPath();
  ctx.roundRect(-12, -8, 24, 19, 7);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = hatStyle === 'beekeeper' ? '#10b981' : '#ecfdf5';
  ctx.fillRect(-11, -1, 22, 3);
  ctx.fillRect(-11, 5, 22, 3);

  // Head (Lilian : métisse & chauve) with warm gradient & crisp ink contour
  const headGrad = ctx.createRadialGradient(-2.5, -19, 1.5, 0, -15, 10.5);
  headGrad.addColorStop(0, '#cf9464');
  headGrad.addColorStop(0.65, '#b87a4b');
  headGrad.addColorStop(1, '#965d34');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -15, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (hatStyle === 'beekeeper') {
    // Beekeeper straw/white protective veil hat
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -22, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, -23, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Protective mesh tint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(-9, -19, 18, 10);
  } else if (hatStyle === 'hardhat') {
    // SNCF yellow safety helmet
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -18, 10.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-12, -19, 24, 3.5);
  } else {
    // Smooth bald crown shine
    ctx.fillStyle = 'rgba(255, 242, 224, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-3, -20, 3.6, 1.7, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes
  const ex = facingX * 2.2;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3 + ex, -14.5, 1.5, 0, Math.PI * 2);
  ctx.arc(3 + ex, -14.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/* ============================================================================
   GAME 1: TRI EXPRESS — RÉCUPÉRER LES DÉTRITUS ET LES METTRE DANS LA BONNE POUBELLE
   ============================================================================ */
type WasteType = 'plastique' | 'papier' | 'bio' | 'verre';

interface WasteBin {
  type: WasteType;
  label: string;
  short: string;
  x: number;
  y: number;
  color: string;
  lid: string;
  pulse: number;
}

interface LitterItem {
  id: number;
  type: WasteType;
  label: string;
  x: number;
  y: number;
  rot: number;
  life: number;
}

const WASTE_META: Record<WasteType, { label: string; binLabel: string; color: string; lid: string; examples: string[] }> = {
  plastique: {
    label: 'Plastique',
    binLabel: 'Bac Jaune',
    color: '#eab308',
    lid: '#fde047',
    examples: ['Bouteille', 'Gobelet', 'Canette'],
  },
  papier: {
    label: 'Papier/Carton',
    binLabel: 'Bac Bleu',
    color: '#2563eb',
    lid: '#60a5fa',
    examples: ['Journal', 'Carton café', 'Ticket'],
  },
  bio: {
    label: 'Biodéchets',
    binLabel: 'Bac Marron',
    color: '#92400e',
    lid: '#d97706',
    examples: ['Trognon', 'Peau banane', 'Marc café'],
  },
  verre: {
    label: 'Verre',
    binLabel: 'Bac Vert',
    color: '#059669',
    lid: '#34d399',
    examples: ['Bouteille verre', 'Bocal'],
  },
};

export class WasteSortGame implements MiniGameController {
  private readonly W = 960;
  private readonly H = 480;

  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private px = 480;
  private py = 270;
  private facingX = 1;
  private walk = 0;
  private dashTimer = 0;
  private dashCd = 0;
  private tapTarget: { x: number; y: number } | null = null;

  private carried: WasteType[] = [];
  private readonly maxCarry = 4;
  private bins: WasteBin[] = [];
  private litter: LitterItem[] = [];
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];

  private score = 0;
  private highScore = loadMiniHighScore('waste_sort');
  private combo = 0;
  private maxCombo = 0;
  private sortedOk = 0;
  private mistakes = 0;
  private timeLeft = 75;
  private spawnTimer = 0.6;
  private trainX = -320;
  private clock = 0;
  private nextId = 1;
  private finished = false;

  constructor() {
    this.restart();
  }

  public restart() {
    this.px = 480;
    this.py = 275;
    this.tapTarget = null;
    this.carried = [];
    this.litter = [];
    this.particles = [];
    this.floats = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.sortedOk = 0;
    this.mistakes = 0;
    this.timeLeft = 75;
    this.spawnTimer = 0.5;
    this.trainX = 120;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.finished = false;

    const types: WasteType[] = ['plastique', 'papier', 'bio', 'verre'];
    this.bins = types.map((type, idx) => ({
      type,
      label: WASTE_META[type].binLabel,
      short: WASTE_META[type].label,
      x: 165 + idx * 210,
      y: 416,
      color: WASTE_META[type].color,
      lid: WASTE_META[type].lid,
      pulse: 0,
    }));

    for (let i = 0; i < 6; i++) this.spawnLitter();
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }
  public clearKeys() {
    this.keys.clear();
    this.joy = { x: 0, y: 0 };
  }
  public setJoystick(dx: number, dy: number) {
    this.joy = { x: dx, y: dy };
    if (Math.hypot(dx, dy) > 0.1) this.tapTarget = null;
  }
  public triggerDash() {
    if (this.finished || this.dashCd > 0) return;
    this.dashTimer = 0.22;
    this.dashCd = 1.6;
    audio.playDash();
  }
  public triggerAction() {
    if (this.finished) return;
    // Quick magnet pickup nearby litter OR quick dump into nearest bin
    this.tryPickup(68);
    this.tryDeposit(76);
  }

  public tap(localX: number, localY: number, viewW: number, viewH: number) {
    if (this.finished) return;
    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;
    let wx = Math.max(36, Math.min(this.W - 36, (localX - offX) / scale));
    let wy = Math.max(115, Math.min(this.H - 36, (localY - offY) / scale));

    // Snap generously to tapped litter or sorting bin for effortless smartphone play
    let bestD = 68;
    for (const item of this.litter) {
      const d = Math.hypot(wx - item.x, wy - item.y);
      if (d < bestD) {
        bestD = d;
        wx = item.x;
        wy = item.y;
      }
    }
    for (const bin of this.bins) {
      const d = Math.hypot(wx - bin.x, wy - bin.y);
      if (d < bestD) {
        bestD = d;
        wx = bin.x;
        wy = bin.y - 12;
      }
    }

    this.tapTarget = { x: wx, y: wy };
    if (Math.hypot(wx - this.px, wy - this.py) > 240 && this.dashCd <= 0) {
      this.triggerDash();
    }
  }

  private spawnLitter() {
    if (this.litter.length >= 14) return;
    const types: WasteType[] = ['plastique', 'papier', 'bio', 'verre'];
    const type = types[Math.floor(Math.random() * types.length)];
    const ex = WASTE_META[type].examples;
    this.litter.push({
      id: this.nextId++,
      type,
      label: ex[Math.floor(Math.random() * ex.length)],
      x: 75 + Math.random() * (this.W - 150),
      y: 135 + Math.random() * 195,
      rot: (Math.random() - 0.5) * 0.7,
      life: 24,
    });
  }

  private burst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 3.5,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  public update(dt: number) {
    const cdt = Math.min(dt, 0.05);
    this.clock += cdt;

    // Background station train cruising along top track
    this.trainX += 115 * cdt;
    if (this.trainX > this.W + 180) {
      this.trainX = -460;
      // Passing train drops 2 extra litter items!
      if (!this.finished) {
        this.spawnLitter();
        this.spawnLitter();
      }
    }

    this.updateParticles(cdt);
    if (this.finished) return;

    this.timeLeft = Math.max(0, this.timeLeft - cdt);
    if (this.timeLeft <= 0) {
      this.finished = true;
      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
        saveMiniHighScore('waste_sort', this.highScore);
      }
      audio.playUnlockErt();
      return;
    }

    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - cdt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - cdt);

    // Movement
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.tapTarget = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (Math.hypot(this.joy.x, this.joy.y) > 0.1) {
      dx = this.joy.x;
      dy = this.joy.y;
    } else if (this.tapTarget) {
      const tx = this.tapTarget.x - this.px;
      const ty = this.tapTarget.y - this.py;
      const d = Math.hypot(tx, ty);
      if (d > 10) {
        dx = tx / d;
        dy = ty / d;
      } else {
        this.tapTarget = null;
      }
    }

    const spd = 275 * (this.dashTimer > 0 ? 2.05 : 1);
    this.px = Math.max(36, Math.min(this.W - 36, this.px + dx * spd * cdt));
    this.py = Math.max(112, Math.min(this.H - 36, this.py + dy * spd * cdt));
    if (Math.hypot(dx, dy) > 0.1) {
      this.facingX = dx >= 0 ? 1 : -1;
      this.walk += cdt * (this.dashTimer > 0 ? 18 : 11);
    }

    // Automatic smooth pickup & bin deposit
    this.tryPickup(42);
    this.tryDeposit(58);

    // Spawn cadence
    this.spawnTimer -= cdt;
    if (this.spawnTimer <= 0) {
      this.spawnLitter();
      this.spawnTimer = Math.max(1.1, 2.2 - (75 - this.timeLeft) * 0.015);
    }

    for (const b of this.bins) {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - cdt * 3);
    }
  }

  private tryPickup(radius: number) {
    if (this.carried.length >= this.maxCarry) return;
    for (let i = this.litter.length - 1; i >= 0; i--) {
      const item = this.litter[i];
      if (Math.hypot(this.px - item.x, this.py - item.y) <= radius) {
        this.carried.push(item.type);
        this.litter.splice(i, 1);
        audio.playActionTick();
        this.burst(item.x, item.y, WASTE_META[item.type].color, 7);
        this.floats.push({
          x: item.x,
          y: item.y - 14,
          text: `+ ${item.label}`,
          color: WASTE_META[item.type].lid,
          life: 0.85,
          maxLife: 0.85,
        });
        if (this.carried.length >= this.maxCarry) break;
      }
    }
  }

  private tryDeposit(radius: number) {
    if (this.carried.length === 0) return;
    for (const bin of this.bins) {
      if (Math.hypot(this.px - bin.x, this.py - bin.y) <= radius) {
        // Deposit all matching items in carried bag into this bin!
        const matchingIndices: number[] = [];
        this.carried.forEach((t, idx) => {
          if (t === bin.type) matchingIndices.push(idx);
        });

        if (matchingIndices.length > 0) {
          const count = matchingIndices.length;
          for (let i = matchingIndices.length - 1; i >= 0; i--) {
            this.carried.splice(matchingIndices[i], 1);
          }
          this.sortedOk += count;
          this.combo += count;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const pts = Math.round(count * 120 * (1 + Math.min(this.combo, 10) * 0.12));
          this.score += pts;
          bin.pulse = 1;
          audio.playResolve(this.combo);
          this.burst(bin.x, bin.y - 16, bin.lid, 14);
          this.floats.push({
            x: bin.x,
            y: bin.y - 44,
            text: `+${pts} pts (${count} trié${count > 1 ? 's' : ''})`,
            color: '#34d399',
            life: 1.1,
            maxLife: 1.1,
          });
        } else if (bin.pulse <= 0) {
          // Gently warn if standing on wrong bin with no matching items
          bin.pulse = 0.8;
          this.mistakes += 1;
          this.combo = 0;
          audio.playMiss();
          const needed = WASTE_META[this.carried[0]].binLabel;
          this.floats.push({
            x: bin.x,
            y: bin.y - 44,
            text: `Mauvais bac ! → ${needed}`,
            color: '#fb7185',
            life: 1.15,
            maxLife: 1.15,
          });
        }
        break;
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y -= 28 * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, viewW, viewH);

    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.roundRect(0, 0, this.W, this.H, 12);
    ctx.clip();

    // Top railway track
    ctx.fillStyle = '#1b2431';
    ctx.fillRect(0, 0, this.W, 92);
    ctx.fillStyle = '#334155';
    for (let x = 8; x < this.W; x += 20) ctx.fillRect(x, 28, 8, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 34, this.W, 3);
    ctx.fillRect(0, 56, this.W, 3);

    // Passing SNCF train with headlight beam & pantograph
    const beam = ctx.createLinearGradient(this.trainX + 355, 44, this.trainX + 460, 44);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.45)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(this.trainX + 352, 24);
    ctx.lineTo(this.trainX + 460, 8);
    ctx.lineTo(this.trainX + 460, 80);
    ctx.lineTo(this.trainX + 352, 64);
    ctx.closePath();
    ctx.fill();

    const tGrad = ctx.createLinearGradient(0, 18, 0, 70);
    tGrad.addColorStop(0, '#2b4c7e');
    tGrad.addColorStop(1, '#122642');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.roundRect(this.trainX, 18, 360, 52, 16);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.fillRect(this.trainX + 16, 58, 328, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(this.trainX + 18, 22, 324, 9, 4);
    ctx.fill();
    for (let wx = this.trainX + 26; wx < this.trainX + 320; wx += 34) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(wx, 29, 22, 15, 3.5);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(wx + 2, 31, 18, 11, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(this.trainX + 352, 32, 3.2, 0, Math.PI * 2);
    ctx.arc(this.trainX + 352, 56, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Yellow platform edge with embossed tactile dots
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 88, this.W, 7);
    ctx.fillStyle = '#ca8a04';
    for (let x = 8; x < this.W; x += 14) {
      ctx.beginPath();
      ctx.arc(x, 91.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm Austerlitz limestone concourse + ambient occlusion + sunbeams
    const bg = ctx.createLinearGradient(0, 95, 0, this.H);
    bg.addColorStop(0, '#f4efe2');
    bg.addColorStop(1, '#e1d7c2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 95, this.W, this.H - 95);

    const ao = ctx.createLinearGradient(0, 95, 0, 118);
    ao.addColorStop(0, 'rgba(15, 23, 42, 0.2)');
    ao.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 95, this.W, 23);

    // Subtle stone checkerboard + canopy diagonal light rays
    for (let tx = 0; tx < this.W; tx += 48) {
      for (let ty = 95; ty < this.H; ty += 48) {
        if ((Math.floor(tx / 48) + Math.floor(ty / 48)) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 253, 246, 0.34)';
          ctx.fillRect(tx, ty, 48, 48);
        }
        ctx.strokeStyle = 'rgba(130, 114, 88, 0.13)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, 48, 48);
      }
    }

    // Decorative corner potted trees framing the platform
    for (const [tx, ty] of [
      [34, 126],
      [this.W - 34, 126],
      [34, 344],
      [this.W - 34, 344],
    ]) {
      ctx.fillStyle = 'rgba(15,23,42,0.18)';
      ctx.beginPath();
      ctx.ellipse(tx + 2, ty + 6, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tx, ty, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(tx - 3, ty - 3, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sorting bin dock strip along bottom
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(0, 368, this.W, this.H - 368);

    // Guide highlight to matching bin(s) when carrying litter
    for (const bin of this.bins) {
      const hasMatch = this.carried.includes(bin.type);
      const lift = bin.pulse * 5;

      if (hasMatch) {
        const pulse = 0.55 + Math.sin(this.clock * 8) * 0.35;
        ctx.strokeStyle = bin.color;
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(bin.x, bin.y, 54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Bouncing down arrow beacon above matching bin
        const arrowY = bin.y - 54 + Math.sin(this.clock * 10) * 4;
        ctx.fillStyle = bin.lid;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bin.x, arrowY + 12);
        ctx.lineTo(bin.x - 10, arrowY);
        ctx.lineTo(bin.x + 10, arrowY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Bin 2.5D shadow + body
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.roundRect(bin.x - 42, bin.y - 20, 88, 56, 10);
      ctx.fill();

      ctx.fillStyle = bin.color;
      ctx.beginPath();
      ctx.roundRect(bin.x - 44, bin.y - 26 - lift, 88, 54, 10);
      ctx.fill();

      ctx.fillStyle = bin.lid;
      ctx.beginPath();
      ctx.roundRect(bin.x - 48, bin.y - 34 - lift, 96, 16, 6);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bin.x - 24, bin.y - 30 - lift, 48, 7, 3);
      ctx.fill();

      // Label plate
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bin.x - 54, bin.y + 32, 108, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bin.short.toUpperCase(), bin.x, bin.y + 45.5);
    }

    // Litter items scattered on platform
    for (const item of this.litter) {
      const meta = WASTE_META[item.type];
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rot);

      // Soft pulsing ring so litter stands out crisply
      ctx.fillStyle = `${meta.color}28`;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();

      // Litter visual per category
      ctx.fillStyle = meta.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      if (item.type === 'plastique') {
        ctx.beginPath();
        ctx.roundRect(-6, -12, 12, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, -15, 6, 4);
      } else if (item.type === 'papier') {
        ctx.beginPath();
        ctx.roundRect(-12, -9, 24, 18, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(-8, -4, 16, 2.5);
        ctx.fillRect(-8, 1, 12, 2.5);
      } else if (item.type === 'bio') {
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(4, -10, 5, 2.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.roundRect(-7, -11, 14, 21, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-3, -7, 3, 12);
      }
      ctx.restore();
    }

    // Tap waypoint + dotted guide line
    if (this.tapTarget) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(this.px, this.py);
      ctx.lineTo(this.tapTarget.x, this.tapTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.tapTarget.x, this.tapTarget.y, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Lilian + carried litter stack above head
    drawMiniLilian(ctx, this.px, this.py, this.walk, this.facingX, this.dashTimer > 0, 'normal');

    this.carried.forEach((type, idx) => {
      const cy = this.py - 38 - idx * 14;
      ctx.fillStyle = WASTE_META[type].color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(this.px - 16, cy - 6, 32, 12, 6);
      ctx.fill();
      ctx.stroke();
    });

    this.renderEffects(ctx);
    ctx.restore();
  }

  private renderEffects(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.5);
      ctx.font = '800 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(11, 18, 30, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  public getHud(): MiniGameHud {
    const total = this.sortedOk + this.mistakes;
    const valo = total > 0 ? Math.min(99, Math.round((this.sortedOk / total) * 100)) : 100;
    const rank: 'S' | 'A' | 'B' | 'C' =
      this.score >= 3200 ? 'S' : this.score >= 2100 ? 'A' : this.score >= 1200 ? 'B' : 'C';

    return {
      gameId: 'waste_sort',
      title: 'Tri Express · Quais Austerlitz',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Triés',
      primaryValue: `${this.sortedOk}`,
      secondaryLabel: 'Sac',
      secondaryValue: `${this.carried.length}/${this.maxCarry}`,
      prompt:
        this.carried.length >= this.maxCarry
          ? 'Sac plein ! Déposez dans les bacs de couleur en bas'
          : 'Ramassez les détritus au sol et triez-les dans le bon bac',
      dashReadyRatio: this.dashCd <= 0 ? 1 : 1 - this.dashCd / 1.6,
      actionLabel: 'Trier',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Détritus triés', value: `${this.sortedOk}` },
        { label: 'Précision du tri', value: `${valo} %` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
        { label: 'Erreurs de bac', value: `${this.mistakes}` },
      ],
    };
  }
}

/* ============================================================================
   GAME 2: RUCHES & MIEL — CHERCHER DU MIEL DANS LES RUCHES BIODIVERSITÉ
   ============================================================================ */
interface Beehive {
  id: number;
  x: number;
  y: number;
  honey: number; // 0..100
  ready: boolean;
  pulse: number;
}

interface BeeSwarm {
  x: number;
  y: number;
  vx: number;
  vy: number;
  calmedUntil: number;
  phase: number;
}

interface FlowerPatch {
  x: number;
  y: number;
  health: number; // 0..100
}

export class HoneyHiveGame implements MiniGameController {
  private readonly W = 960;
  private readonly H = 480;

  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private px = 170;
  private py = 240;
  private facingX = 1;
  private walk = 0;
  private dashTimer = 0;
  private dashCd = 0;
  private smokeTimer = 0;
  private smokeCd = 0;
  private hurtCd = 0;
  private tapTarget: { x: number; y: number } | null = null;

  private carriedHoney = 0;
  private readonly maxHoney = 3;
  private jarsDelivered = 0;
  private hives: Beehive[] = [];
  private swarms: BeeSwarm[] = [];
  private flowers: FlowerPatch[] = [];
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];

  private score = 0;
  private highScore = loadMiniHighScore('honey_hives');
  private combo = 0;
  private maxCombo = 0;
  private swarmsCalmed = 0;
  private timeLeft = 75;
  private clock = 0;
  private finished = false;

  private readonly standX = 105;
  private readonly standY = 240;

  constructor() {
    this.restart();
  }

  public restart() {
    this.px = 200;
    this.py = 240;
    this.tapTarget = null;
    this.carriedHoney = 0;
    this.jarsDelivered = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.swarmsCalmed = 0;
    this.timeLeft = 75;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.smokeTimer = 0;
    this.smokeCd = 0;
    this.hurtCd = 0;
    this.finished = false;
    this.particles = [];
    this.floats = [];

    this.hives = [
      { id: 1, x: 380, y: 125, honey: 88, ready: false, pulse: 0 },
      { id: 2, x: 640, y: 115, honey: 45, ready: false, pulse: 0 },
      { id: 3, x: 850, y: 215, honey: 95, ready: false, pulse: 0 },
      { id: 4, x: 650, y: 365, honey: 62, ready: false, pulse: 0 },
      { id: 5, x: 390, y: 365, honey: 30, ready: false, pulse: 0 },
    ];

    this.flowers = [
      { x: 515, y: 240, health: 90 },
      { x: 770, y: 355, health: 80 },
    ];

    this.swarms = [
      { x: 540, y: 155, vx: 68, vy: 52, calmedUntil: 0, phase: 0 },
      { x: 740, y: 295, vx: -62, vy: 58, calmedUntil: 0, phase: 2.3 },
    ];

    audio.playBloom();
  }

  public setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }
  public clearKeys() {
    this.keys.clear();
    this.joy = { x: 0, y: 0 };
  }
  public setJoystick(dx: number, dy: number) {
    this.joy = { x: dx, y: dy };
    if (Math.hypot(dx, dy) > 0.1) this.tapTarget = null;
  }
  public triggerDash() {
    if (this.finished || this.dashCd > 0) return;
    this.dashTimer = 0.22;
    this.dashCd = 1.65;
    audio.playDash();
  }
  public triggerAction() {
    if (this.finished || this.smokeCd > 0) return;
    // Gentle beekeeper smoker puff: calms nearby bee swarms & waters nearby flowers!
    this.smokeTimer = 0.45;
    this.smokeCd = 2.4;
    audio.playSensitize();

    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      this.particles.push({
        x: this.px,
        y: this.py,
        vx: Math.cos(a) * 125,
        vy: Math.sin(a) * 125,
        size: 8 + Math.random() * 6,
        color: '#f8fafc',
        life: 0.55,
        maxLife: 0.55,
      });
    }

    for (const sw of this.swarms) {
      if (Math.hypot(this.px - sw.x, this.py - sw.y) <= 165) {
        sw.calmedUntil = this.clock + 5.5;
        this.swarmsCalmed += 1;
        this.score += 75;
        this.floats.push({
          x: sw.x,
          y: sw.y - 22,
          text: 'Essaim apaisé ! +75',
          color: '#fef08a',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }

    for (const fl of this.flowers) {
      if (Math.hypot(this.px - fl.x, this.py - fl.y) <= 130) {
        fl.health = 100;
        this.floats.push({
          x: fl.x,
          y: fl.y - 24,
          text: 'Fleurs arrosées !',
          color: '#4ade80',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }
  }

  public tap(localX: number, localY: number, viewW: number, viewH: number) {
    if (this.finished) return;
    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;
    let wx = Math.max(40, Math.min(this.W - 40, (localX - offX) / scale));
    let wy = Math.max(46, Math.min(this.H - 42, (localY - offY) / scale));

    // Snap generously to tapped hive, flower bed, or Stand Miel
    let bestD = 72;
    for (const h of this.hives) {
      const d = Math.hypot(wx - h.x, wy - h.y);
      if (d < bestD) {
        bestD = d;
        wx = h.x;
        wy = h.y;
      }
    }
    for (const fl of this.flowers) {
      const d = Math.hypot(wx - fl.x, wy - fl.y);
      if (d < bestD) {
        bestD = d;
        wx = fl.x;
        wy = fl.y;
      }
    }
    if (Math.hypot(wx - this.standX, wy - this.standY) < bestD) {
      wx = this.standX;
      wy = this.standY;
    }

    this.tapTarget = { x: wx, y: wy };
    if (Math.hypot(wx - this.px, wy - this.py) > 240 && this.dashCd <= 0) {
      this.triggerDash();
    }
  }

  private burst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 45 + Math.random() * 105;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 4 + Math.random() * 3,
        color,
        life: 0.5,
        maxLife: 0.5,
      });
    }
  }

  public update(dt: number) {
    const cdt = Math.min(dt, 0.05);
    this.clock += cdt;

    // Particles & floats
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
      p.vx *= 0.93;
      p.vy *= 0.93;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 26 * cdt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }

    if (this.finished) return;

    this.timeLeft = Math.max(0, this.timeLeft - cdt);
    if (this.timeLeft <= 0) {
      this.finished = true;
      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
        saveMiniHighScore('honey_hives', this.highScore);
      }
      audio.playBloom();
      return;
    }

    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - cdt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - cdt);
    if (this.smokeTimer > 0) this.smokeTimer = Math.max(0, this.smokeTimer - cdt);
    if (this.smokeCd > 0) this.smokeCd = Math.max(0, this.smokeCd - cdt);
    if (this.hurtCd > 0) this.hurtCd = Math.max(0, this.hurtCd - cdt);

    // Move Lilian
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.tapTarget = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (Math.hypot(this.joy.x, this.joy.y) > 0.1) {
      dx = this.joy.x;
      dy = this.joy.y;
    } else if (this.tapTarget) {
      const tx = this.tapTarget.x - this.px;
      const ty = this.tapTarget.y - this.py;
      const d = Math.hypot(tx, ty);
      if (d > 10) {
        dx = tx / d;
        dy = ty / d;
      } else {
        this.tapTarget = null;
      }
    }

    const spd = 265 * (this.dashTimer > 0 ? 2.0 : 1);
    this.px = Math.max(40, Math.min(this.W - 40, this.px + dx * spd * cdt));
    this.py = Math.max(44, Math.min(this.H - 42, this.py + dy * spd * cdt));
    if (Math.hypot(dx, dy) > 0.1) {
      this.facingX = dx >= 0 ? 1 : -1;
      this.walk += cdt * (this.dashTimer > 0 ? 17 : 11);
    }

    // Flower beds nourish hive honey speed
    let flowerAvg = 0;
    for (const fl of this.flowers) {
      fl.health = Math.max(25, fl.health - cdt * 2.2);
      if (Math.hypot(this.px - fl.x, this.py - fl.y) < 58 && fl.health < 95) {
        fl.health = Math.min(100, fl.health + cdt * 55);
      }
      flowerAvg += fl.health;
    }
    const productionMult = 0.65 + (flowerAvg / (this.flowers.length * 100)) * 0.9;

    // Update hives & harvest ready honey
    for (const hive of this.hives) {
      if (hive.pulse > 0) hive.pulse = Math.max(0, hive.pulse - cdt * 2.5);
      if (!hive.ready) {
        hive.honey = Math.min(100, hive.honey + cdt * 11.5 * productionMult);
        if (hive.honey >= 100) {
          hive.ready = true;
          hive.pulse = 1;
        }
      }
      if (
        hive.ready &&
        this.carriedHoney < this.maxHoney &&
        Math.hypot(this.px - hive.x, this.py - hive.y) <= 56
      ) {
        hive.ready = false;
        hive.honey = 0;
        hive.pulse = 1;
        this.carriedHoney += 1;
        audio.playActionTick();
        this.burst(hive.x, hive.y - 8, '#f59e0b', 12);
        this.floats.push({
          x: hive.x,
          y: hive.y - 36,
          text: `Miel récolté (${this.carriedHoney}/${this.maxHoney})`,
          color: '#fbbf24',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }

    // Deliver honey at Stand Miel d'Austerlitz
    if (
      this.carriedHoney > 0 &&
      Math.hypot(this.px - this.standX, this.py - this.standY) <= 72
    ) {
      const count = this.carriedHoney;
      this.carriedHoney = 0;
      this.jarsDelivered += count;
      this.combo += count;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const batchBonus = count === 3 ? 1.5 : count === 2 ? 1.25 : 1.0;
      const pts = Math.round(count * 180 * batchBonus);
      this.score += pts;
      audio.playBloom();
      this.burst(this.standX, this.standY, '#facc15', 18);
      this.floats.push({
        x: this.standX + 20,
        y: this.standY - 40,
        text: `+${pts} pts · ${count} pot${count > 1 ? 's' : ''} !`,
        color: '#fde047',
        life: 1.2,
        maxLife: 1.2,
      });
    }

    // Update bee swarms
    for (const sw of this.swarms) {
      sw.phase += cdt * 7;
      const calmed = this.clock < sw.calmedUntil;
      const speedMult = calmed ? 0.25 : 1.0;
      sw.x += sw.vx * speedMult * cdt;
      sw.y += sw.vy * speedMult * cdt;

      if (sw.x < 250 || sw.x > this.W - 50) sw.vx *= -1;
      if (sw.y < 60 || sw.y > this.H - 60) sw.vy *= -1;

      if (
        !calmed &&
        this.hurtCd <= 0 &&
        this.dashTimer <= 0 &&
        Math.hypot(this.px - sw.x, this.py - sw.y) <= 34
      ) {
        this.hurtCd = 1.4;
        this.combo = 0;
        audio.playMiss();
        if (this.carriedHoney > 0) {
          this.carriedHoney -= 1;
          this.floats.push({
            x: this.px,
            y: this.py - 32,
            text: 'Bzz ! -1 miel (Enfumoir = Action)',
            color: '#fb7185',
            life: 1.2,
            maxLife: 1.2,
          });
        } else {
          this.floats.push({
            x: this.px,
            y: this.py - 32,
            text: 'Abeilles agitées !',
            color: '#fb7185',
            life: 1.0,
            maxLife: 1.0,
          });
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    ctx.fillStyle = '#0c1a14';
    ctx.fillRect(0, 0, viewW, viewH);

    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.roundRect(0, 0, this.W, this.H, 12);
    ctx.clip();

    // Lush Paris-Austerlitz rooftop botanical meadow
    const grass = ctx.createLinearGradient(0, 0, this.W, this.H);
    grass.addColorStop(0, '#bbf7d0');
    grass.addColorStop(0.45, '#86efac');
    grass.addColorStop(1, '#4ade80');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, this.W, this.H);

    // Subtle darker sunlit clover patches for rich organic ground texture
    ctx.fillStyle = 'rgba(21, 128, 61, 0.11)';
    for (let i = 0; i < 16; i++) {
      const gx = 240 + ((i * 137) % (this.W - 280));
      const gy = 36 + ((i * 89) % (this.H - 72));
      ctx.beginPath();
      ctx.ellipse(gx, gy, 42 + (i % 3) * 14, 24 + (i % 2) * 10, (i % 4) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Paris-Austerlitz glass canopy arch silhouette peeking along upper rooftop border
    ctx.strokeStyle = 'rgba(20, 44, 54, 0.16)';
    ctx.lineWidth = 4;
    for (let ax = 280; ax < this.W; ax += 180) {
      ctx.beginPath();
      ctx.arc(ax, 12, 74, 0, Math.PI);
      ctx.stroke();
    }

    // Wooden rooftop cedar terrace deck on left (Stand Miel d'Austerlitz)
    const deckGrad = ctx.createLinearGradient(0, 0, 210, 0);
    deckGrad.addColorStop(0, '#c89f6e');
    deckGrad.addColorStop(1, '#dfb98a');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, 0, 210, this.H);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(210, 0, 8, this.H);
    ctx.strokeStyle = 'rgba(120, 72, 24, 0.24)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < this.H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(210, y);
      ctx.stroke();
    }

    // Decorative stepping stones across garden
    ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
    for (let sx = 245; sx < 840; sx += 75) {
      ctx.beginPath();
      ctx.ellipse(sx, 240 + Math.sin(sx * 0.03) * 18, 20, 12, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flower beds
    for (const fl of this.flowers) {
      ctx.fillStyle = '#5c4028';
      ctx.beginPath();
      ctx.ellipse(fl.x, fl.y, 48, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      const ratio = fl.health / 100;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const fx = fl.x + Math.cos(a) * 26;
        const fy = fl.y + Math.sin(a) * 15;
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(fx, fy, 7 + ratio * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb7185' : '#c084fc';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.5 * ratio + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stand Miel d'Austerlitz (left)
    const standGlow = this.carriedHoney > 0;
    if (standGlow) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.standX, this.standY, 64 + Math.sin(this.clock * 7) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.roundRect(this.standX - 54, this.standY - 40, 112, 90, 12);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(this.standX - 56, this.standY - 44, 112, 88, 12);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(this.standX - 48, this.standY - 34, 96, 52, 8);
    ctx.fill();
    // Honey jars on counter
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(this.standX - 34 + j * 26, this.standY - 22, 16, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(this.standX - 35 + j * 26, this.standY - 25, 18, 5);
    }
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(this.standX - 56, this.standY + 46, 112, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '700 10px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STAND MIEL GARE', this.standX, this.standY + 59.5);

    // 5 Wooden Beehives
    for (const hive of this.hives) {
      const bounce = hive.ready ? Math.sin(this.clock * 8) * 3 : 0;

      // Glow aura when honey ready!
      if (hive.ready) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
        ctx.beginPath();
        ctx.arc(hive.x, hive.y, 44 + Math.sin(this.clock * 6) * 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hive shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(hive.x, hive.y + 24, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stacked wooden beehive boxes
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(hive.x - 24, hive.y - 18 + bounce, 48, 38, 6);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(hive.x - 24, hive.y - 6 + bounce, 48, 5);
      ctx.fillRect(hive.x - 24, hive.y + 6 + bounce, 48, 5);

      // Sloped green eco roof
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(hive.x - 28, hive.y - 26 + bounce, 56, 12, 4);
      ctx.fill();

      // Entrance slit
      ctx.fillStyle = '#451a03';
      ctx.fillRect(hive.x - 10, hive.y + 14 + bounce, 20, 4);

      // Honey fill bar above hive
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(hive.x - 26, hive.y - 40, 52, 9, 4);
      ctx.fill();
      ctx.fillStyle = hive.ready ? '#fde047' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(hive.x - 24, hive.y - 38, 48 * (hive.honey / 100), 5, 2.5);
      ctx.fill();

      if (hive.ready) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(hive.x - 32, hive.y - 59, 64, 16, 6);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = '800 9.5px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MIEL PRÊT !', hive.x, hive.y - 47.5);
      }
    }

    // Bee swarms (agitated vs calmed)
    for (const sw of this.swarms) {
      const calmed = this.clock < sw.calmedUntil;
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.fillStyle = calmed ? 'rgba(226, 232, 240, 0.35)' : 'rgba(239, 68, 68, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      for (let b = 0; b < 5; b++) {
        const ba = sw.phase + (Math.PI * 2 * b) / 5;
        const bx = Math.cos(ba) * 13;
        const by = Math.sin(ba * 1.3) * 11;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(bx, by, 5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx - 1, by - 3, 2, 6);
      }
      ctx.restore();
    }

    // Smoke ring when Action pressed
    if (this.smokeTimer > 0) {
      const prog = 1 - this.smokeTimer / 0.45;
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - prog})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 25 + prog * 130, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lilian in beekeeper hat + carried honey jars above head
    drawMiniLilian(ctx, this.px, this.py, this.walk, this.facingX, this.dashTimer > 0, 'beekeeper');
    for (let h = 0; h < this.carriedHoney; h++) {
      const hy = this.py - 40 - h * 15;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(this.px - 10, hy - 6, 20, 12, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Particles & floats
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.5);
      ctx.font = '800 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(11, 18, 30, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  public getHud(): MiniGameHud {
    const rank: 'S' | 'A' | 'B' | 'C' =
      this.score >= 2800 ? 'S' : this.score >= 1800 ? 'A' : this.score >= 1000 ? 'B' : 'C';

    return {
      gameId: 'honey_hives',
      title: 'Ruches & Miel · Biodiversité Gare',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Pots',
      primaryValue: `${this.jarsDelivered}`,
      secondaryLabel: 'Miel',
      secondaryValue: `${this.carriedHoney}/${this.maxHoney}`,
      prompt:
        this.carriedHoney >= this.maxHoney
          ? 'Plein ! Rapportez le miel au Stand à gauche'
          : 'Récoltez les ruches dorées · Action = Enfumoir doux',
      dashReadyRatio: this.dashCd <= 0 ? 1 : 1 - this.dashCd / 1.65,
      actionLabel: 'Fumée',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Pots de miel récoltés', value: `${this.jarsDelivered}` },
        { label: 'Essaims apaisés', value: `${this.swarmsCalmed}` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
        { label: 'Score final', value: `${Math.floor(this.score)}` },
      ],
    };
  }
}

/* ============================================================================
   GAME 3: RAIL CHECK — VÉRIFIER L'ÉTAT DES RAILS AVANT LE PASSAGE DES TRAINS
   ============================================================================ */
type DefectKind = 'bolt' | 'crack' | 'oil_icpe' | 'branch';

interface RailDefect {
  id: number;
  track: 0 | 1 | 2;
  x: number;
  kind: DefectKind;
  label: string;
  color: string;
  progress: number; // 0..1
}

interface IncomingTrain {
  track: 0 | 1 | 2;
  warningTime: number; // counts down to 0, then train rockets across
  x: number;
  active: boolean;
  evaluated: boolean;
  hitPlayer: boolean;
}

const TRACK_Y = [142, 244, 346];

export class RailCheckGame implements MiniGameController {
  private readonly W = 960;
  private readonly H = 480;

  private keys = new Set<string>();
  private joy = { x: 0, y: 0 };
  private px = 480;
  private py = 65; // starts safely on top platform
  private facingX = 1;
  private walk = 0;
  private dashTimer = 0;
  private dashCd = 0;
  private actionBoost = 0;
  private tapTarget: { x: number; y: number } | null = null;

  private defects: RailDefect[] = [];
  private incomingTrain: IncomingTrain | null = null;
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];

  private score = 0;
  private highScore = loadMiniHighScore('rail_check');
  private combo = 0;
  private maxCombo = 0;
  private defectsFixed = 0;
  private trainsValidated = 0;
  private safetyHealth = 100;
  private timeLeft = 75;
  private defectTimer = 1.2;
  private nextTrainTimer = 6.5;
  private clock = 0;
  private nextId = 1;
  private finished = false;

  constructor() {
    this.restart();
  }

  public restart() {
    this.px = 480;
    this.py = 64;
    this.tapTarget = null;
    this.defects = [];
    this.incomingTrain = null;
    this.particles = [];
    this.floats = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.defectsFixed = 0;
    this.trainsValidated = 0;
    this.safetyHealth = 100;
    this.timeLeft = 75;
    this.defectTimer = 1.0;
    this.nextTrainTimer = 6.5;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.actionBoost = 0;
    this.finished = false;

    this.spawnDefect(0);
    this.spawnDefect(1);
    this.spawnDefect(2);
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }
  public clearKeys() {
    this.keys.clear();
    this.joy = { x: 0, y: 0 };
  }
  public setJoystick(dx: number, dy: number) {
    this.joy = { x: dx, y: dy };
    if (Math.hypot(dx, dy) > 0.1) this.tapTarget = null;
  }
  public triggerDash() {
    if (this.finished || this.dashCd > 0) return;
    this.dashTimer = 0.22;
    this.dashCd = 1.45;
    audio.playDash();
  }
  public triggerAction() {
    if (this.finished) return;
    this.actionBoost = 0.45;
  }

  public tap(localX: number, localY: number, viewW: number, viewH: number) {
    if (this.finished) return;
    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;
    let wx = Math.max(40, Math.min(this.W - 40, (localX - offX) / scale));
    let wy = Math.max(44, Math.min(this.H - 40, (localY - offY) / scale));

    // Snap generously to tapped track defect
    let bestD = 72;
    for (const def of this.defects) {
      const dy = TRACK_Y[def.track];
      const d = Math.hypot(wx - def.x, wy - dy);
      if (d < bestD) {
        bestD = d;
        wx = def.x;
        wy = dy;
      }
    }

    this.tapTarget = { x: wx, y: wy };
    this.actionBoost = 0.35;
    if (Math.hypot(wx - this.px, wy - this.py) > 240 && this.dashCd <= 0) {
      this.triggerDash();
    }
  }

  private spawnDefect(forcedTrack?: 0 | 1 | 2) {
    if (this.defects.length >= 6) return;
    const track: 0 | 1 | 2 =
      forcedTrack !== undefined ? forcedTrack : (Math.floor(Math.random() * 3) as 0 | 1 | 2);
    const kinds: Array<{ kind: DefectKind; label: string; color: string }> = [
      { kind: 'bolt', label: 'Serrer éclisse', color: '#f59e0b' },
      { kind: 'crack', label: 'Vérifier rail', color: '#e11d48' },
      { kind: 'oil_icpe', label: 'Fuite ICPE', color: '#a855f7' },
      { kind: 'branch', label: 'Dégager voie', color: '#16a34a' },
    ];
    const pick = kinds[Math.floor(Math.random() * kinds.length)];
    const x = 130 + Math.random() * (this.W - 260);
    // Avoid overlapping existing defects on same track
    if (this.defects.some((d) => d.track === track && Math.abs(d.x - x) < 110)) return;

    this.defects.push({
      id: this.nextId++,
      track,
      x,
      kind: pick.kind,
      label: pick.label,
      color: pick.color,
      progress: 0,
    });
  }

  private burst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const spd = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 3,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  public update(dt: number) {
    const cdt = Math.min(dt, 0.05);
    this.clock += cdt;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 28 * cdt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }

    if (this.finished) return;

    this.timeLeft = Math.max(0, this.timeLeft - cdt);
    if (this.timeLeft <= 0 || this.safetyHealth <= 0) {
      this.finished = true;
      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
        saveMiniHighScore('rail_check', this.highScore);
      }
      audio.playUnlockErt();
      return;
    }

    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - cdt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - cdt);
    if (this.actionBoost > 0) this.actionBoost = Math.max(0, this.actionBoost - cdt);

    // Move Lilian
    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.tapTarget = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (Math.hypot(this.joy.x, this.joy.y) > 0.1) {
      dx = this.joy.x;
      dy = this.joy.y;
    } else if (this.tapTarget) {
      const tx = this.tapTarget.x - this.px;
      const ty = this.tapTarget.y - this.py;
      const d = Math.hypot(tx, ty);
      if (d > 10) {
        dx = tx / d;
        dy = ty / d;
      } else {
        this.tapTarget = null;
      }
    }

    const spd = 275 * (this.dashTimer > 0 ? 2.1 : 1);
    this.px = Math.max(38, Math.min(this.W - 38, this.px + dx * spd * cdt));
    this.py = Math.max(44, Math.min(this.H - 38, this.py + dy * spd * cdt));
    if (Math.hypot(dx, dy) > 0.1) {
      this.facingX = dx >= 0 ? 1 : -1;
      this.walk += cdt * (this.dashTimer > 0 ? 18 : 11);
    }

    // Repair defects on proximity
    for (let i = this.defects.length - 1; i >= 0; i--) {
      const d = this.defects[i];
      const ty = TRACK_Y[d.track];
      if (Math.hypot(this.px - d.x, this.py - ty) <= 56) {
        const rate = this.actionBoost > 0 ? 2.8 : 1.55;
        d.progress += cdt * rate;
        if (d.progress >= 1) {
          this.defects.splice(i, 1);
          this.defectsFixed += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const pts = Math.round(140 * (1 + Math.min(this.combo, 8) * 0.1));
          this.score += pts;
          audio.playResolve(this.combo);
          this.burst(d.x, ty, d.color, 14);
          this.floats.push({
            x: d.x,
            y: ty - 28,
            text: `Rail OK ! +${pts}`,
            color: '#34d399',
            life: 1.0,
            maxLife: 1.0,
          });
        }
      }
    }

    // Spawn defects
    this.defectTimer -= cdt;
    if (this.defectTimer <= 0) {
      this.spawnDefect();
      this.defectTimer = 2.6;
    }

    // Incoming train scheduler
    if (!this.incomingTrain) {
      this.nextTrainTimer -= cdt;
      if (this.nextTrainTimer <= 0) {
        const track = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        this.incomingTrain = {
          track,
          warningTime: 4.5,
          x: -440,
          active: false,
          evaluated: false,
          hitPlayer: false,
        };
        audio.playAlert();
      }
    } else {
      const tr = this.incomingTrain;
      if (!tr.active) {
        tr.warningTime -= cdt;
        if (tr.warningTime <= 0) {
          tr.active = true;
          audio.playDash();
        }
      } else {
        tr.x += 920 * cdt;
        const ty = TRACK_Y[tr.track];

        // Evaluate track condition when train reaches midpoint
        if (!tr.evaluated && tr.x + 220 > this.W * 0.45) {
          tr.evaluated = true;
          const remainingDefects = this.defects.filter((d) => d.track === tr.track);
          if (remainingDefects.length === 0) {
            this.trainsValidated += 1;
            this.combo += 2;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.score += 320;
            this.safetyHealth = Math.min(100, this.safetyHealth + 5);
            audio.playUnlockErt();
            this.floats.push({
              x: this.W / 2,
              y: ty - 34,
              text: `VOIE ${['A', 'B', 'C'][tr.track]} VALIDÉE ! +320 pts`,
              color: '#34d399',
              life: 1.35,
              maxLife: 1.35,
            });
          } else {
            this.safetyHealth = Math.max(0, this.safetyHealth - 18);
            this.combo = 0;
            audio.playMiss();
            this.floats.push({
              x: this.W / 2,
              y: ty - 34,
              text: `FREINAGE URGENCE VOIE ${['A', 'B', 'C'][tr.track]} (-18%)`,
              color: '#fb7185',
              life: 1.4,
              maxLife: 1.4,
            });
          }
        }

        // Check if Lilian didn't step off the active track!
        if (
          !tr.hitPlayer &&
          Math.abs(this.py - ty) < 30 &&
          this.px > tr.x &&
          this.px < tr.x + 410
        ) {
          tr.hitPlayer = true;
          this.safetyHealth = Math.max(0, this.safetyHealth - 15);
          this.combo = 0;
          this.py = ty < 240 ? 64 : 426; // push safely to platform refuge
          audio.playMiss();
          this.floats.push({
            x: this.px,
            y: this.py - 26,
            text: 'Dégagez la voie ! (-15%)',
            color: '#fb7185',
            life: 1.2,
            maxLife: 1.2,
          });
        }

        if (tr.x > this.W + 120) {
          this.incomingTrain = null;
          this.nextTrainTimer = 5.5;
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, viewW, viewH);

    const scale = Math.min(viewW / this.W, viewH / this.H);
    const offX = (viewW - this.W * scale) / 2;
    const offY = (viewH - this.H * scale) / 2;

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.roundRect(0, 0, this.W, this.H, 12);
    ctx.clip();

    // Ballast & rail yard background
    ctx.fillStyle = '#1b2431';
    ctx.fillRect(0, 0, this.W, this.H);

    // Top & Bottom Safe Inspection Platforms (Refuges)
    ctx.fillStyle = '#e5dcc8';
    ctx.fillRect(0, 0, this.W, 92);
    ctx.fillRect(0, 396, this.W, this.H - 396);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 86, this.W, 6);
    ctx.fillRect(0, 396, this.W, 6);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.font = '700 12px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('QUAI REFUGE NORD · PARIS-AUSTERLITZ', 22, 28);
    ctx.fillText('QUAI REFUGE SUD · ZONE SÉCURISÉE', 22, 462);

    // Draw 3 parallel railway tracks (Voie A, B, C)
    const names = ['VOIE A', 'VOIE B', 'VOIE C'];
    TRACK_Y.forEach((ty, idx) => {
      const warned = this.incomingTrain && this.incomingTrain.track === idx;
      // Ballast strip
      ctx.fillStyle = warned
        ? `rgba(225, 29, 72, ${0.18 + Math.abs(Math.sin(this.clock * 10)) * 0.2})`
        : '#273140';
      ctx.fillRect(0, ty - 34, this.W, 68);

      // Sleepers
      ctx.fillStyle = '#3b4454';
      for (let x = 10; x < this.W; x += 22) {
        ctx.fillRect(x, ty - 22, 9, 44);
      }

      // Twin metallic rails
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, ty - 14, this.W, 3.5);
      ctx.fillRect(0, ty + 10.5, this.W, 3.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, ty - 14, this.W, 1.2);
      ctx.fillRect(0, ty + 10.5, this.W, 1.2);

      // Track label plate
      ctx.fillStyle = warned ? '#9f1239' : '#0f172a';
      ctx.beginPath();
      ctx.roundRect(14, ty - 11, 62, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(names[idx], 45, ty + 4);

      if (warned && this.incomingTrain && !this.incomingTrain.active) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.roundRect(this.W - 210, ty - 14, 194, 28, 7);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `TRAIN EN APPROCHE · ${Math.ceil(this.incomingTrain.warningTime)}s`,
          this.W - 113,
          ty + 4
        );
      }
    });

    // Rail defects
    for (const d of this.defects) {
      const ty = TRACK_Y[d.track];
      const pulse = 1 + Math.sin(this.clock * 8) * 0.1;

      ctx.save();
      ctx.translate(d.x, ty);
      ctx.fillStyle = `${d.color}36`;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = d.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Label above defect
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-48, -36, 96, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, 0, -23.5);

      if (d.progress > 0.02) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-28, 18, 56, 8, 4);
        ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.roundRect(-26, 20, 52 * Math.min(1, d.progress), 4, 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // High-speed passing SNCF train with headlight beam & windows
    if (this.incomingTrain && this.incomingTrain.active) {
      const tr = this.incomingTrain;
      const ty = TRACK_Y[tr.track];
      const beam = ctx.createLinearGradient(tr.x + 405, ty, tr.x + 560, ty);
      beam.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(tr.x + 404, ty - 20);
      ctx.lineTo(tr.x + 560, ty - 38);
      ctx.lineTo(tr.x + 560, ty + 38);
      ctx.lineTo(tr.x + 404, ty + 20);
      ctx.closePath();
      ctx.fill();

      const tGrad = ctx.createLinearGradient(0, ty - 26, 0, ty + 26);
      tGrad.addColorStop(0, '#2a4d7c');
      tGrad.addColorStop(1, '#0f2036');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.roundRect(tr.x, ty - 26, 410, 52, 18);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(tr.x + 18, ty + 14, 372, 5);
      for (let wx = tr.x + 28; wx < tr.x + 360; wx += 34) {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.roundRect(wx, ty - 14, 22, 13, 3);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(tr.x + 402, ty - 10, 4, 0, Math.PI * 2);
      ctx.arc(tr.x + 402, ty + 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lilian wearing yellow SNCF safety helmet
    drawMiniLilian(ctx, this.px, this.py, this.walk, this.facingX, this.dashTimer > 0, 'hardhat');

    // Particles & floats
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.5);
      ctx.font = '800 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(11, 18, 30, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  public getHud(): MiniGameHud {
    const rank: 'S' | 'A' | 'B' | 'C' =
      this.score >= 2800 && this.safetyHealth >= 70
        ? 'S'
        : this.score >= 1800
          ? 'A'
          : this.score >= 1000
            ? 'B'
            : 'C';

    return {
      gameId: 'rail_check',
      title: 'Rail Check · Inspection des Voies',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Sécurité',
      primaryValue: `${Math.round(this.safetyHealth)}%`,
      secondaryLabel: 'Rails OK',
      secondaryValue: `${this.defectsFixed}`,
      prompt: this.incomingTrain
        ? `Train sur Voie ${['A', 'B', 'C'][this.incomingTrain.track]} ! Sécurisez et dégagez la voie !`
        : 'Inspectez les défauts sur les rails avant l’arrivée des trains',
      dashReadyRatio: this.dashCd <= 0 ? 1 : 1 - this.dashCd / 1.45,
      actionLabel: 'Vérif.',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Anomalies réparées', value: `${this.defectsFixed}` },
        { label: 'Trains sécurisés', value: `${this.trainsValidated}` },
        { label: 'Sécurité voie finale', value: `${Math.round(this.safetyHealth)} %` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
      ],
    };
  }
}

export function createMiniGame(id: MiniGameId): MiniGameController {
  switch (id) {
    case 'waste_sort':
      return new WasteSortGame();
    case 'honey_hives':
      return new HoneyHiveGame();
    case 'rail_check':
      return new RailCheckGame();
  }
}
