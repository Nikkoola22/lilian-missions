import { audio } from './audio';
import { getSprite, SpriteKey } from './sprites';

export type MiniGameId = 'waste_sort' | 'honey_hives' | 'rail_check' | 'gare_sme';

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
  finished: boolean;
  rank: 'S' | 'A' | 'B' | 'C';
  summaryLines: Array<{ label: string; value: string }>;
}

export interface MiniGameController {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  setKey(code: string, down: boolean): void;
  clearKeys(): void;
  pointerDown(x: number, y: number, w: number, h: number): void;
  pointerMove(x: number, y: number, w: number, h: number): void;
  pointerUp(x: number, y: number, w: number, h: number): void;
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

/** Shared bald & mixed-race Lilian portrait/bust for mini-games */
function drawLilianBust(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  style: 'vest' | 'beekeeper' | 'hardhat',
  cheer = 0
) {
  ctx.save();
  ctx.translate(x, y - Math.sin(cheer * Math.PI) * 6 * scale);
  ctx.scale(scale, scale);

  // Shoulders / vest
  const vestGrad = ctx.createLinearGradient(0, -4, 0, 22);
  if (style === 'beekeeper') {
    vestGrad.addColorStop(0, '#fef9c3');
    vestGrad.addColorStop(1, '#fde68a');
  } else {
    vestGrad.addColorStop(0, '#34d399');
    vestGrad.addColorStop(1, '#059669');
  }
  ctx.fillStyle = vestGrad;
  ctx.beginPath();
  ctx.roundRect(-16, 2, 32, 20, 8);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Reflective stripes
  ctx.fillStyle = style === 'beekeeper' ? '#10b981' : '#ecfdf5';
  ctx.fillRect(-15, 9, 30, 3);
  ctx.fillRect(-15, 15, 30, 3);

  // Bald & mixed-race head (chauve et métisse)
  const headGrad = ctx.createRadialGradient(-3, -14, 2, 0, -10, 14);
  headGrad.addColorStop(0, '#cf9464');
  headGrad.addColorStop(0.65, '#b87a4b');
  headGrad.addColorStop(1, '#965d34');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -10, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crown shine
  ctx.fillStyle = 'rgba(255, 240, 220, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-4, -17, 4, 2, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Eyes & smile
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-4.2, -10, 1.5, 0, Math.PI * 2);
  ctx.arc(4.2, -10, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -7, 4.2, 0.15, Math.PI - 0.15);
  ctx.stroke();

  if (style === 'hardhat') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -14, 13.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(-16, -15, 32, 4, 2);
    ctx.fill();
  } else if (style === 'beekeeper') {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, -19, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-10, -28, 20, 10, 4);
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore();
}

/* ============================================================================
   GAME 1: TRI EXPRESS — TAPIS ROULANT TAP-TO-SORT (100% PLEINE LARGEUR)
   ============================================================================ */
type WasteKind = 'plastique' | 'papier' | 'bio' | 'verre' | 'icpe';

interface BeltItem {
  id: number;
  kind: WasteKind;
  label: string;
  progress: number; // 0 (left) -> 1 (right exit)
  bobPhase: number;
}

interface FlyingSort {
  kind: WasteKind;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number; // 0..1
  ok: boolean;
}

const SORT_BINS: Array<{
  kind: Exclude<WasteKind, 'icpe'>;
  title: string;
  sub: string;
  color: string;
  light: string;
  key: string;
}> = [
  { kind: 'plastique', title: 'PLASTIQUE', sub: 'Bac Jaune', color: '#ca8a04', light: '#fde047', key: '1' },
  { kind: 'papier', title: 'PAPIER', sub: 'Bac Bleu', color: '#2563eb', light: '#60a5fa', key: '2' },
  { kind: 'bio', title: 'BIODÉCHETS', sub: 'Bac Marron', color: '#92400e', light: '#f59e0b', key: '3' },
  { kind: 'verre', title: 'VERRE', sub: 'Bac Vert', color: '#059669', light: '#34d399', key: '4' },
];

const WASTE_LABELS: Record<WasteKind, string[]> = {
  plastique: ['Bouteille PET', 'Gobelet', 'Canette'],
  papier: ['Journal', 'Carton café', 'Emballage'],
  bio: ['Trognon', 'Peau banane', 'Marc café'],
  verre: ['Bouteille verre', 'Bocal', 'Flacon'],
  icpe: ['BIDON ICPE !'],
};

export class WasteSortGame implements MiniGameController {
  private items: BeltItem[] = [];
  private flying: FlyingSort[] = [];
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];
  private binPulse = [0, 0, 0, 0];

  private score = 0;
  private highScore = loadMiniHighScore('waste_sort');
  private combo = 0;
  private maxCombo = 0;
  private sortedOk = 0;
  private icpeFixed = 0;
  private mistakes = 0;
  private timeLeft = 65;
  private spawnTimer = 0.4;
  private beltOffset = 0;
  private clock = 0;
  private cheerTimer = 0;
  private shakeTimer = 0;
  private nextId = 1;
  private finished = false;
  private lastW = 844;
  private lastH = 300;

  constructor() {
    this.restart();
  }

  public restart() {
    this.items = [];
    this.flying = [];
    this.particles = [];
    this.floats = [];
    this.binPulse = [0, 0, 0, 0];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.sortedOk = 0;
    this.icpeFixed = 0;
    this.mistakes = 0;
    this.timeLeft = 65;
    this.spawnTimer = 0.35;
    this.clock = 0;
    this.cheerTimer = 0;
    this.shakeTimer = 0;
    this.finished = false;

    this.spawnItem(0.55);
    this.spawnItem(0.28);
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (!down || this.finished) return;
    if (code === 'Digit1' || code === 'KeyA' || code === 'KeyQ') this.sortIntoBin(0);
    else if (code === 'Digit2' || code === 'KeyZ' || code === 'KeyW') this.sortIntoBin(1);
    else if (code === 'Digit3' || code === 'KeyE') this.sortIntoBin(2);
    else if (code === 'Digit4' || code === 'KeyR') this.sortIntoBin(3);
    else if (code === 'Space') this.tryNeutralizeIcpe();
  }

  public clearKeys() {
    // no continuous keys needed
  }

  public pointerDown(x: number, y: number, w: number, h: number) {
    if (this.finished) return;
    this.lastW = w;
    this.lastH = h;

    // 1. Check if user tapped directly on an ICPE hazard drum on the belt!
    const beltY = h * 0.44;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.kind !== 'icpe') continue;
      const ix = this.itemScreenX(it.progress, w);
      if (Math.hypot(x - ix, y - (beltY - 12)) < Math.max(52, h * 0.22)) {
        this.neutralizeIcpeAt(i, ix, beltY - 12);
        return;
      }
    }

    // 2. Check if user tapped one of the 4 giant bottom bin zones
    if (y >= h * 0.56) {
      const binIdx = Math.max(0, Math.min(3, Math.floor((x / w) * 4)));
      this.sortIntoBin(binIdx);
      return;
    }

    // 3. If tapped upper area and an ICPE is frontmost, neutralize it
    if (this.items.some((it) => it.kind === 'icpe')) {
      this.tryNeutralizeIcpe();
    }
  }

  public pointerMove() {
    // instant tap sorting
  }

  public pointerUp() {
    // instant tap sorting
  }

  private itemScreenX(progress: number, w: number): number {
    return 36 + progress * (w - 72);
  }

  private getActiveItemIndex(): number {
    if (this.items.length === 0) return -1;
    let bestIdx = 0;
    let bestProg = -1;
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].progress > bestProg) {
        bestProg = this.items[i].progress;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private tryNeutralizeIcpe() {
    const idx = this.items.findIndex((it) => it.kind === 'icpe');
    if (idx === -1) return;
    const it = this.items[idx];
    this.neutralizeIcpeAt(idx, this.itemScreenX(it.progress, this.lastW), this.lastH * 0.42);
  }

  private neutralizeIcpeAt(idx: number, sx: number, sy: number) {
    this.items.splice(idx, 1);
    this.icpeFixed += 1;
    this.sortedOk += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const pts = 220 + Math.min(this.combo, 8) * 20;
    this.score += pts;
    this.cheerTimer = 0.5;
    audio.playResolve(this.combo);
    this.burst(sx, sy, '#fb7185', 16);
    this.floats.push({
      x: sx,
      y: sy - 24,
      text: `ICPE SÉCURISÉ ! +${pts}`,
      color: '#fda4af',
      life: 1.0,
      maxLife: 1.0,
    });
  }

  private sortIntoBin(binIdx: number) {
    const idx = this.getActiveItemIndex();
    if (idx === -1) return;

    const item = this.items[idx];
    const bin = SORT_BINS[binIdx];
    const w = this.lastW;
    const h = this.lastH;
    const fromX = this.itemScreenX(item.progress, w);
    const fromY = h * 0.42;
    const toX = ((binIdx + 0.5) / 4) * w;
    const toY = h * 0.78;

    this.binPulse[binIdx] = 1;
    this.items.splice(idx, 1);

    if (item.kind === 'icpe') {
      // Mistake: put ICPE hazard into normal bin!
      this.combo = 0;
      this.mistakes += 1;
      this.score = Math.max(0, this.score - 90);
      this.shakeTimer = 0.25;
      audio.playMiss();
      this.burst(toX, toY, '#e11d48', 14);
      this.floats.push({
        x: toX,
        y: toY - 28,
        text: 'DANGER ICPE ! Touchez le bidon !',
        color: '#fda4af',
        life: 1.1,
        maxLife: 1.1,
      });
      return;
    }

    const ok = item.kind === bin.kind;
    this.flying.push({ kind: item.kind, fromX, fromY, toX, toY, t: 0, ok });

    if (ok) {
      this.sortedOk += 1;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const pts = 110 + Math.min(this.combo, 10) * 18;
      this.score += pts;
      this.cheerTimer = 0.4;
      audio.playResolve(this.combo);
      this.burst(toX, toY - 12, bin.light, 12);
      this.floats.push({
        x: toX,
        y: toY - 30,
        text: `+${pts}${this.combo >= 3 ? ` ×${this.combo}` : ''}`,
        color: bin.light,
        life: 0.85,
        maxLife: 0.85,
      });
    } else {
      this.combo = 0;
      this.mistakes += 1;
      this.score = Math.max(0, this.score - 50);
      this.shakeTimer = 0.2;
      audio.playMiss();
      this.burst(toX, toY - 10, '#f43f5e', 10);
      this.floats.push({
        x: toX,
        y: toY - 30,
        text: 'Mauvais bac !',
        color: '#fda4af',
        life: 0.9,
        maxLife: 0.9,
      });
    }
  }

  private spawnItem(forcedProgress = 0) {
    if (this.items.length >= 6) return;
    const isIcpe = this.sortedOk >= 3 && Math.random() < 0.14 && !this.items.some((i) => i.kind === 'icpe');
    const kinds: Array<Exclude<WasteKind, 'icpe'>> = ['plastique', 'papier', 'bio', 'verre'];
    const kind: WasteKind = isIcpe ? 'icpe' : kinds[Math.floor(Math.random() * kinds.length)];
    const labels = WASTE_LABELS[kind];
    this.items.push({
      id: this.nextId++,
      kind,
      label: labels[Math.floor(Math.random() * labels.length)],
      progress: forcedProgress,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 55 + Math.random() * 130;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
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
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - cdt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - cdt);
    for (let i = 0; i < 4; i++) this.binPulse[i] = Math.max(0, this.binPulse[i] - cdt * 4);

    // Update particles, floats, flying arcs
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
      p.vy += 220 * cdt;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 36 * cdt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      this.flying[i].t += cdt * 4.2;
      if (this.flying[i].t >= 1) this.flying.splice(i, 1);
    }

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

    // Conveyor speed gently ramps up with time
    const ramp = 1 + (65 - this.timeLeft) / 80;
    const beltSpeed = 0.145 * ramp;
    this.beltOffset = (this.beltOffset + beltSpeed * this.lastW * cdt) % 44;

    // Advance belt items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.progress += beltSpeed * cdt;
      if (it.progress >= 1.02) {
        this.items.splice(i, 1);
        this.combo = 0;
        this.mistakes += 1;
        this.shakeTimer = 0.22;
        audio.playMiss();
        this.floats.push({
          x: this.lastW - 70,
          y: this.lastH * 0.36,
          text: 'Déchet raté !',
          color: '#fb7185',
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }

    this.spawnTimer -= cdt;
    if (this.spawnTimer <= 0) {
      this.spawnItem(0);
      this.spawnTimer = Math.max(0.68, 1.45 - (65 - this.timeLeft) * 0.011);
    }
  }

  private drawWasteSprite(ctx: CanvasRenderingContext2D, kind: WasteKind, x: number, y: number, r: number, active: boolean) {
    ctx.save();
    ctx.translate(x, y);

    // Contact shadow on the conveyor belt
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.85, r * 0.85, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (active) {
      const pulse = 1 + Math.sin(this.clock * 9) * 0.08;
      ctx.strokeStyle = kind === 'icpe' ? '#fb7185' : '#34d399';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing scanner reticle ticks
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let a = 0; a < 4; a++) {
        const ang = (Math.PI / 2) * a + this.clock * 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.38, ang - 0.22, ang + 0.22);
        ctx.stroke();
      }
    }

    const spriteKey: SpriteKey = `waste_${kind}`;
    const img = getSprite(spriteKey);
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
    } else {
      ctx.fillStyle = kind === 'icpe' ? '#e11d48' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.lastW = w;
    this.lastH = h;
    ctx.save();

    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
    }

    // 1. Warm sunlit Paris-Austerlitz Belle Époque sorting hall
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0c1f35');
    bgGrad.addColorStop(0.36, '#1a3a5c');
    bgGrad.addColorStop(0.54, '#24476b');
    bgGrad.addColorStop(0.55, '#0f172a');
    bgGrad.addColorStop(1, '#080e1a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Arched verrière iron windows with warm morning sky glow
    const archCount = Math.max(4, Math.floor(w / 135));
    const archW = w / archCount;
    for (let i = 0; i < archCount; i++) {
      const ax = i * archW + archW / 2;
      const winGrad = ctx.createLinearGradient(0, h * 0.06, 0, h * 0.42);
      winGrad.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
      winGrad.addColorStop(1, 'rgba(254, 240, 138, 0.06)');
      ctx.fillStyle = winGrad;
      ctx.beginPath();
      ctx.arc(ax, h * 0.34, archW * 0.38, Math.PI, 0);
      ctx.lineTo(ax + archW * 0.38, h * 0.42);
      ctx.lineTo(ax - archW * 0.38, h * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Soft diagonal sunbeams streaming from the glass roof
    ctx.save();
    for (let s = 0; s < 3; s++) {
      const sx = w * (0.16 + s * 0.3);
      const beam = ctx.createLinearGradient(sx, 0, sx + 70, h * 0.55);
      beam.addColorStop(0, 'rgba(254, 249, 195, 0.12)');
      beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 60, 0);
      ctx.lineTo(sx + 130, h * 0.55);
      ctx.lineTo(sx + 50, h * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Lilian standing behind the conveyor belt cheering!
    const beltY = h * 0.44;
    const lilScale = Math.max(0.88, Math.min(1.28, h / 250));
    drawLilianBust(ctx, w * 0.87, beltY - 26 * lilScale, lilScale, 'vest', this.cheerTimer);

    // 2. Sculpted 2.5D Industrial Conveyor Belt with rotating rollers
    const beltH = Math.max(28, h * 0.125);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, beltY + beltH / 2, w, 7);

    // Brushed steel upper & lower rails
    const railGrad = ctx.createLinearGradient(0, beltY - beltH / 2, 0, beltY + beltH / 2);
    railGrad.addColorStop(0, '#64748b');
    railGrad.addColorStop(0.18, '#334155');
    railGrad.addColorStop(0.82, '#1e293b');
    railGrad.addColorStop(1, '#475569');
    ctx.fillStyle = railGrad;
    ctx.fillRect(0, beltY - beltH / 2, w, beltH);

    // Dark rubber belt track + scrolling chevron ribs
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, beltY - beltH / 2 + 5, w, beltH - 10);
    ctx.fillStyle = '#334155';
    for (let rx = -44 + this.beltOffset; rx < w + 44; rx += 44) {
      ctx.fillRect(rx, beltY - beltH / 2 + 6, 12, beltH - 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(rx + 2, beltY - beltH / 2 + 6, 3, beltH - 12);
      ctx.fillStyle = '#334155';
    }

    // Animated rotating steel rollers along bottom edge of conveyor
    for (let gx = 28; gx < w - 16; gx += 76) {
      ctx.save();
      ctx.translate(gx, beltY + beltH / 2 - 2);
      ctx.rotate(this.clock * 4.5);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }

    // Danger exit zone on right edge
    const exitGrad = ctx.createLinearGradient(w - 95, 0, w, 0);
    exitGrad.addColorStop(0, 'rgba(225, 29, 72, 0)');
    exitGrad.addColorStop(1, 'rgba(225, 29, 72, 0.48)');
    ctx.fillStyle = exitGrad;
    ctx.fillRect(w - 95, beltY - beltH / 2, 95, beltH);

    // 3. Draw Belt Items (frontmost highlighted!)
    const activeIdx = this.getActiveItemIndex();
    const itemR = Math.max(19, Math.min(30, h * 0.1));
    this.items.forEach((it, idx) => {
      const ix = this.itemScreenX(it.progress, w);
      const iy = beltY - itemR * 0.62 + Math.sin(this.clock * 6 + it.bobPhase) * 2;
      const isFront = idx === activeIdx;
      this.drawWasteSprite(ctx, it.kind, ix, iy, itemR, isFront);

      if (isFront || it.kind === 'icpe') {
        ctx.fillStyle = it.kind === 'icpe' ? '#e11d48' : 'rgba(9, 16, 29, 0.92)';
        ctx.font = '800 11px "Space Grotesk", sans-serif';
        const tw = ctx.measureText(it.label).width + 16;
        ctx.beginPath();
        ctx.roundRect(ix - tw / 2, iy - itemR - 26, tw, 20, 7);
        ctx.fill();
        ctx.strokeStyle = it.kind === 'icpe' ? '#fda4af' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.label, ix, iy - itemR - 16);
      }
    });

    // Flying sorted items
    for (const f of this.flying) {
      const fx = f.fromX + (f.toX - f.fromX) * f.t;
      const fy = f.fromY + (f.toY - f.fromY) * f.t - Math.sin(f.t * Math.PI) * 58;
      this.drawWasteSprite(ctx, f.kind, fx, fy, itemR * (1 - f.t * 0.35), false);
    }

    // 4. Four GIANT Sculpted 2.5D Recycling Bin Buttons along the bottom
    const binTop = h * 0.58;
    const binH = h - binTop - 8;
    const gap = 8;
    const binW = (w - gap * 5) / 4;
    const activeItem = activeIdx >= 0 ? this.items[activeIdx] : null;

    SORT_BINS.forEach((bin, idx) => {
      const bx = gap + idx * (binW + gap);
      const pulse = this.binPulse[idx];
      const lift = pulse * 7;
      const isMatch = activeItem && activeItem.kind === bin.kind;

      // Grounded shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.roundRect(bx + 2, binTop + 5, binW, binH, 14);
      ctx.fill();

      // Main 2.5D sculpted body
      const grad = ctx.createLinearGradient(0, binTop - lift, 0, binTop + binH);
      grad.addColorStop(0, bin.light);
      grad.addColorStop(0.22, bin.color);
      grad.addColorStop(1, '#0b1220');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx, binTop - lift, binW, binH, 14);
      ctx.fill();

      // Inner specular glass highlight on top edge
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(bx + 4, binTop + 3 - lift, binW - 8, 8, 5);
      ctx.fill();

      ctx.strokeStyle = isMatch ? '#ffffff' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isMatch ? 3 : 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, binTop - lift, binW, binH, 14);
      ctx.stroke();

      // Animated disposal slot (opens wider when pulsed!)
      const slotH = 7 + pulse * 5;
      ctx.fillStyle = 'rgba(9, 16, 29, 0.78)';
      ctx.beginPath();
      ctx.roundRect(bx + binW * 0.24, binTop + 10 - lift, binW * 0.52, slotH, 4);
      ctx.fill();

      // Crisp bin title & subtitle
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.max(12, Math.min(16, Math.round(binW * 0.095)))}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bin.title, bx + binW / 2, binTop + binH * 0.56 - lift);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(bin.sub, bx + binW / 2, binTop + binH * 0.8 - lift);
    });

    // Particles & floating texts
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
      ctx.font = '800 13.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(9, 16, 29, 0.92)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  public getHud(): MiniGameHud {
    const total = this.sortedOk + this.mistakes;
    const valo = total > 0 ? Math.min(99, Math.round((this.sortedOk / total) * 100)) : 100;
    const rank: 'S' | 'A' | 'B' | 'C' =
      this.score >= 3400 ? 'S' : this.score >= 2200 ? 'A' : this.score >= 1200 ? 'B' : 'C';

    const hasIcpe = this.items.some((i) => i.kind === 'icpe');
    return {
      gameId: 'waste_sort',
      title: 'Tri Express · Tapis Austerlitz',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Triés',
      primaryValue: `${this.sortedOk}`,
      secondaryLabel: 'Valo',
      secondaryValue: `${valo}%`,
      prompt: hasIcpe
        ? 'ALERTE ICPE : touchez directement le bidon rouge !'
        : 'Touchez le bon bac en bas pour trier le déchet encerclé',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Déchets valorisés', value: `${this.sortedOk}` },
        { label: 'Taux de valorisation', value: `${valo} %` },
        { label: 'Bidons ICPE neutralisés', value: `${this.icpeFixed}` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
      ],
    };
  }
}

/* ============================================================================
   GAME 2: RUCHES & MIEL — VOL ÉCO-ABEILLE (ONE-TOUCH SIDE-SCROLLER)
   ============================================================================ */
interface SkyCollectible {
  x: number;
  yFrac: number; // 0.14..0.84
  kind: 'pollen' | 'honey_jar' | 'water_shield';
  bob: number;
  taken: boolean;
}

interface SkyHazard {
  x: number;
  yFrac: number;
  kind: 'smog' | 'pigeon';
  r: number;
  phase: number;
  hit: boolean;
}

export class HoneyHiveGame implements MiniGameController {
  private beeYFrac = 0.5;
  private beeVy = 0; // in fraction of height per sec
  private holding = false;
  private shieldTimer = 0;
  private invulnTimer = 0;

  private collectibles: SkyCollectible[] = [];
  private hazards: SkyHazard[] = [];
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];

  private score = 0;
  private highScore = loadMiniHighScore('honey_hives');
  private combo = 0;
  private maxCombo = 0;
  private honeyCount = 0;
  private flowersCount = 0;
  private timeLeft = 65;
  private scrollX = 0;
  private spawnColTimer = 0.4;
  private spawnHazTimer = 1.6;
  private clock = 0;
  private shakeTimer = 0;
  private finished = false;
  private lastW = 844;
  private lastH = 300;

  constructor() {
    this.restart();
  }

  public restart() {
    this.beeYFrac = 0.5;
    this.beeVy = 0;
    this.holding = false;
    this.shieldTimer = 0;
    this.invulnTimer = 0;
    this.collectibles = [];
    this.hazards = [];
    this.particles = [];
    this.floats = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.honeyCount = 0;
    this.flowersCount = 0;
    this.timeLeft = 65;
    this.scrollX = 0;
    this.spawnColTimer = 0.3;
    this.spawnHazTimer = 1.8;
    this.clock = 0;
    this.shakeTimer = 0;
    this.finished = false;

    // Seed welcoming pollen arc
    this.spawnPollenArc(this.lastW * 0.65);
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') {
      this.holding = down;
    }
  }

  public clearKeys() {
    this.holding = false;
  }

  public pointerDown() {
    if (!this.finished) this.holding = true;
  }

  public pointerMove() {
    // holding state already active
  }

  public pointerUp() {
    this.holding = false;
  }

  private spawnPollenArc(startX: number) {
    const baseY = 0.24 + Math.random() * 0.48;
    const count = 4;
    for (let i = 0; i < count; i++) {
      const yFrac = Math.max(0.15, Math.min(0.84, baseY + Math.sin(i * 0.85) * 0.12));
      this.collectibles.push({
        x: startX + i * 54,
        yFrac,
        kind: i === count - 1 && Math.random() < 0.45 ? 'honey_jar' : 'pollen',
        bob: i * 0.7,
        taken: false,
      });
    }
    if (Math.random() < 0.16 && this.shieldTimer <= 0) {
      this.collectibles.push({
        x: startX + count * 54 + 40,
        yFrac: 0.25 + Math.random() * 0.5,
        kind: 'water_shield',
        bob: 0,
        taken: false,
      });
    }
  }

  private spawnHazard(x: number) {
    const kind: 'smog' | 'pigeon' = Math.random() < 0.62 ? 'smog' : 'pigeon';
    this.hazards.push({
      x,
      yFrac: 0.18 + Math.random() * 0.64,
      kind,
      r: kind === 'smog' ? 24 : 18,
      phase: Math.random() * Math.PI * 2,
      hit: false,
    });
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const spd = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  public update(dt: number) {
    const cdt = Math.min(dt, 0.05);
    this.clock += cdt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - cdt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - cdt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - cdt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 32 * cdt;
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
      audio.playUnlockErt();
      return;
    }

    // Jetpack-style smooth vertical physics (super forgiving & fun!)
    const accel = this.holding ? -2.65 : 2.15;
    this.beeVy = Math.max(-0.92, Math.min(0.88, this.beeVy + accel * cdt));
    this.beeYFrac += this.beeVy * cdt;
    if (this.beeYFrac < 0.11) {
      this.beeYFrac = 0.11;
      this.beeVy = 0;
    } else if (this.beeYFrac > 0.87) {
      this.beeYFrac = 0.87;
      this.beeVy = 0;
    }

    const speed = 250 + (65 - this.timeLeft) * 2.2;
    this.scrollX += speed * cdt;

    // Gentle pollen trail when flying upward
    const beeX = this.lastW * 0.22;
    const beeY = this.beeYFrac * this.lastH;
    if (this.holding && Math.random() < 0.45) {
      this.particles.push({
        x: beeX - 16,
        y: beeY + 4,
        vx: -90 - Math.random() * 40,
        vy: 30 + Math.random() * 35,
        size: 3.2,
        color: this.shieldTimer > 0 ? '#38bdf8' : '#fde047',
        life: 0.28,
        maxLife: 0.28,
      });
    }

    // Collectibles
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.x -= speed * cdt;
      if (c.x < -50 || c.taken) {
        this.collectibles.splice(i, 1);
        continue;
      }
      const cy = c.yFrac * this.lastH + Math.sin(this.clock * 4 + c.bob) * 6;
      if (Math.hypot(beeX - c.x, beeY - cy) < 34) {
        c.taken = true;
        if (c.kind === 'water_shield') {
          this.shieldTimer = 6.0;
          this.score += 150;
          audio.playSensitize();
          this.burst(c.x, cy, '#38bdf8', 14);
          this.floats.push({ x: c.x, y: cy - 16, text: 'Bouclier Eau 6s !', color: '#7dd3fc', life: 1.0, maxLife: 1.0 });
        } else if (c.kind === 'honey_jar') {
          this.honeyCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const pts = 200 + Math.min(this.combo, 8) * 25;
          this.score += pts;
          audio.playResolve(this.combo);
          this.burst(c.x, cy, '#f59e0b', 14);
          this.floats.push({ x: c.x, y: cy - 16, text: `MIEL +${pts}`, color: '#fde047', life: 0.9, maxLife: 0.9 });
        } else {
          this.flowersCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const pts = 65 + Math.min(this.combo, 10) * 8;
          this.score += pts;
          audio.playActionTick();
          this.burst(c.x, cy, '#fde047', 8);
        }
      }
    }

    // Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.x -= (speed * (hz.kind === 'pigeon' ? 1.28 : 1.0)) * cdt;
      if (hz.x < -70) {
        this.hazards.splice(i, 1);
        continue;
      }
      const hy = hz.yFrac * this.lastH + Math.sin(this.clock * 3.5 + hz.phase) * 8;
      if (!hz.hit && Math.hypot(beeX - hz.x, beeY - hy) < hz.r + 14) {
        hz.hit = true;
        if (this.shieldTimer > 0) {
          this.shieldTimer = 0;
          this.invulnTimer = 0.8;
          this.score += 120;
          audio.playResolve(3);
          this.burst(hz.x, hy, '#38bdf8', 16);
          this.floats.push({ x: hz.x, y: hy - 18, text: 'Nuage dissipé ! +120', color: '#7dd3fc', life: 0.9, maxLife: 0.9 });
          this.hazards.splice(i, 1);
        } else if (this.invulnTimer <= 0) {
          this.invulnTimer = 1.25;
          this.combo = 0;
          this.score = Math.max(0, this.score - 80);
          this.shakeTimer = 0.25;
          audio.playMiss();
          this.burst(beeX, beeY, '#94a3b8', 14);
          this.floats.push({ x: beeX, y: beeY - 22, text: 'Smog ! -80', color: '#fda4af', life: 0.9, maxLife: 0.9 });
        }
      }
    }

    // Spawners
    this.spawnColTimer -= cdt;
    if (this.spawnColTimer <= 0) {
      this.spawnPollenArc(this.lastW + 60);
      this.spawnColTimer = 1.55;
    }
    this.spawnHazTimer -= cdt;
    if (this.spawnHazTimer <= 0) {
      this.spawnHazard(this.lastW + 70);
      this.spawnHazTimer = Math.max(0.85, 1.85 - (65 - this.timeLeft) * 0.015);
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.lastW = w;
    this.lastH = h;
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
    }

    // 1. Golden-hour Parisian sky + radiant sun + volumetric clouds
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#0369a1');
    skyGrad.addColorStop(0.42, '#38bdf8');
    skyGrad.addColorStop(0.76, '#fde68a');
    skyGrad.addColorStop(0.92, '#fcd34d');
    skyGrad.addColorStop(1, '#15803d');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Radiant sun glow
    const sunGlow = ctx.createRadialGradient(w * 0.78, h * 0.24, 6, w * 0.78, h * 0.24, h * 0.42);
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    sunGlow.addColorStop(0.3, 'rgba(254, 240, 138, 0.45)');
    sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Layer 1 (Slow): Soft clouds + Iconic Paris skyline (Eiffel Tower & Panthéon)
    const cloudShift = (this.scrollX * 0.08) % 280;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let cx = -280 - cloudShift; cx < w + 280; cx += 280) {
      ctx.beginPath();
      ctx.arc(cx + 60, h * 0.22, 22, 0, Math.PI * 2);
      ctx.arc(cx + 85, h * 0.19, 28, 0, Math.PI * 2);
      ctx.arc(cx + 114, h * 0.23, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    const farShift = (this.scrollX * 0.14) % 420;
    ctx.fillStyle = 'rgba(30, 58, 95, 0.28)';
    for (let fx = -420 - farShift; fx < w + 420; fx += 420) {
      // Tour Eiffel silhouette
      ctx.beginPath();
      ctx.moveTo(fx + 80, h * 0.88);
      ctx.quadraticCurveTo(fx + 96, h * 0.62, fx + 99, h * 0.26);
      ctx.lineTo(fx + 103, h * 0.26);
      ctx.quadraticCurveTo(fx + 106, h * 0.62, fx + 122, h * 0.88);
      ctx.closePath();
      ctx.fill();
      // Haussmann block + Panthéon dome
      ctx.fillRect(fx + 170, h * 0.64, 95, h * 0.26);
      ctx.beginPath();
      ctx.arc(fx + 217, h * 0.64, 24, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(fx + 290, h * 0.7, 105, h * 0.2);
    }

    // Layer 2 (Mid): Paris-Austerlitz iron-and-glass verrière arches + Jardin des Plantes trees
    const midShift = (this.scrollX * 0.34) % 240;
    for (let bx = -240 - midShift; bx < w + 240; bx += 240) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx + 120, h * 0.88, 72, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(22, 101, 52, 0.55)';
      ctx.beginPath();
      ctx.arc(bx + 35, h * 0.84, 24, 0, Math.PI * 2);
      ctx.arc(bx + 56, h * 0.86, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 3 (Foreground): Scrolling rooftop biodiversity garden & wooden beehives!
    const fgShift = (this.scrollX * 0.75) % 160;
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    for (let gx = -160 - fgShift; gx < w + 160; gx += 160) {
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(gx + 34, h * 0.9, 20, Math.PI, 0);
      ctx.arc(gx + 64, h * 0.91, 16, Math.PI, 0);
      ctx.fill();
      // Mini wooden rooftop beehive
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(gx + 105, h * 0.8, 28, 22, 3);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(gx + 102, h * 0.77, 34, 6);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(gx + 28, h * 0.86, 3.5, 0, Math.PI * 2);
      ctx.arc(gx + 44, h * 0.88, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small Lilian cheering from bottom-left rooftop garden
    drawLilianBust(ctx, 44, h - 22, 0.8, 'beekeeper', this.combo > 2 ? (this.clock * 2) % 1 : 0);

    // 2. Illustrated Retina SVG Collectibles (Sunflowers, Honey Jars, Water Shield)
    for (const c of this.collectibles) {
      const cy = c.yFrac * h + Math.sin(this.clock * 4 + c.bob) * 6;
      ctx.save();
      ctx.translate(c.x, cy);
      if (c.kind === 'pollen') {
        ctx.rotate(this.clock * 0.9 + c.bob);
        const img = getSprite('sunflower');
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -18, -18, 36, 36);
        }
      } else if (c.kind === 'honey_jar') {
        const img = getSprite('honey_jar');
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -23, -23, 46, 46);
        }
      } else {
        const img = getSprite('water_shield');
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -21, -21, 42, 42);
        }
      }
      ctx.restore();
    }

    // 3. Hazards (Diesel Smog Clouds & Pigeons)
    for (const hz of this.hazards) {
      const hy = hz.yFrac * h + Math.sin(this.clock * 3.5 + hz.phase) * 8;
      ctx.save();
      ctx.translate(hz.x, hy);
      if (hz.kind === 'smog') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(-10, 2, 16, 0, Math.PI * 2);
        ctx.arc(8, -4, 18, 0, Math.PI * 2);
        ctx.arc(14, 6, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(2, 1, 23, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Urban pigeon flying left
        const flap = Math.sin(this.clock * 16 + hz.phase) * 9;
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(-2, -2);
        ctx.lineTo(10, -14 + flap);
        ctx.lineTo(14, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-15, -1);
        ctx.lineTo(-22, 2);
        ctx.lineTo(-15, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Player Eco-Bee
    const beeX = w * 0.22;
    const beeY = this.beeYFrac * h;
    ctx.save();
    ctx.translate(beeX, beeY);
    ctx.rotate(Math.max(-0.38, Math.min(0.38, this.beeVy * 0.45)));
    if (this.invulnTimer > 0 && Math.floor(this.clock * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    if (this.shieldTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Fluttering wings
    const wingY = Math.sin(this.clock * 32) * 5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-4, -14 + wingY * 0.4, 11, 6, -0.35, 0, Math.PI * 2);
    ctx.ellipse(6, -13 - wingY * 0.4, 9, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Bee body
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Black stripes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-7, -12, 4.5, 24);
    ctx.fillRect(2, -12, 4.5, 24);

    // Cute eye & smile
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(12, -3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Particles & floating texts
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
      ctx.strokeStyle = 'rgba(9, 16, 29, 0.9)';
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
      this.score >= 3600 ? 'S' : this.score >= 2300 ? 'A' : this.score >= 1200 ? 'B' : 'C';

    return {
      gameId: 'honey_hives',
      title: 'Ruches & Miel · Vol Abeille',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Miel',
      primaryValue: `${this.honeyCount}`,
      secondaryLabel: 'Fleurs',
      secondaryValue: `${this.flowersCount}`,
      prompt: 'Maintenez l’écran pour monter · Relâchez pour descendre',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Pots de miel récoltés', value: `${this.honeyCount}` },
        { label: 'Fleurs pollinisées', value: `${this.flowersCount}` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
        { label: 'Score final', value: `${Math.floor(this.score)}` },
      ],
    };
  }
}

/* ============================================================================
   GAME 3: RAIL CHECK — DRAISINE EXPRESS (RUNNER 3 VOIES TAP/SWIPE)
   ============================================================================ */
interface LaneEntity {
  id: number;
  lane: 0 | 1 | 2;
  x: number;
  kind: 'defect' | 'icpe' | 'battery' | 'train';
  label: string;
  resolved: boolean;
}

export class RailCheckGame implements MiniGameController {
  private targetLane: 0 | 1 | 2 = 1;
  private visualLane = 1;
  private swipeStartY: number | null = null;

  private entities: LaneEntity[] = [];
  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];
  private laneWarnings = [0, 0, 0]; // countdown > 0 before express train enters that lane

  private score = 0;
  private highScore = loadMiniHighScore('rail_check');
  private combo = 0;
  private maxCombo = 0;
  private defectsFixed = 0;
  private safetyHealth = 100;
  private boostTimer = 0;
  private invulnTimer = 0;
  private timeLeft = 65;
  private scrollX = 0;
  private spawnTimer = 0.7;
  private trainTimer = 3.2;
  private clock = 0;
  private shakeTimer = 0;
  private nextId = 1;
  private finished = false;
  private lastW = 844;
  private lastH = 300;

  constructor() {
    this.restart();
  }

  public restart() {
    this.targetLane = 1;
    this.visualLane = 1;
    this.swipeStartY = null;
    this.entities = [];
    this.particles = [];
    this.floats = [];
    this.laneWarnings = [0, 0, 0];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.defectsFixed = 0;
    this.safetyHealth = 100;
    this.boostTimer = 0;
    this.invulnTimer = 0;
    this.timeLeft = 65;
    this.scrollX = 0;
    this.spawnTimer = 0.5;
    this.trainTimer = 3.0;
    this.clock = 0;
    this.shakeTimer = 0;
    this.finished = false;

    this.spawnTrackItem(1, this.lastW * 0.72);
    this.spawnTrackItem(0, this.lastW * 0.96);
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (!down || this.finished) return;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') {
      this.setLane(Math.max(0, this.targetLane - 1) as 0 | 1 | 2);
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.setLane(Math.min(2, this.targetLane + 1) as 0 | 1 | 2);
    } else if (code === 'Digit1') {
      this.setLane(0);
    } else if (code === 'Digit2') {
      this.setLane(1);
    } else if (code === 'Digit3') {
      this.setLane(2);
    }
  }

  public clearKeys() {
    // discrete lane switches
  }

  private setLane(lane: 0 | 1 | 2) {
    if (lane === this.targetLane) return;
    this.targetLane = lane;
    audio.playDash();
  }

  public pointerDown(_x: number, y: number, _w: number, h: number) {
    if (this.finished) return;
    this.swipeStartY = y;
    const lane = Math.max(0, Math.min(2, Math.floor((y / h) * 3))) as 0 | 1 | 2;
    this.setLane(lane);
  }

  public pointerMove(_x: number, y: number) {
    if (this.finished || this.swipeStartY === null) return;
    const dy = y - this.swipeStartY;
    if (Math.abs(dy) > 28) {
      const next = dy < 0 ? Math.max(0, this.targetLane - 1) : Math.min(2, this.targetLane + 1);
      this.setLane(next as 0 | 1 | 2);
      this.swipeStartY = y;
    }
  }

  public pointerUp() {
    this.swipeStartY = null;
  }

  private laneCenterY(lane: number, h: number): number {
    return ((lane + 0.5) / 3) * h;
  }

  private spawnTrackItem(forcedLane?: 0 | 1 | 2, forcedX?: number) {
    const lane = forcedLane ?? (Math.floor(Math.random() * 3) as 0 | 1 | 2);
    const roll = Math.random();
    const kind: LaneEntity['kind'] = roll < 0.16 ? 'battery' : roll < 0.36 ? 'icpe' : 'defect';
    const label =
      kind === 'battery' ? 'Énergie ×2' : kind === 'icpe' ? 'Fuite ICPE' : Math.random() < 0.5 ? 'Éclisse' : 'Rail';
    this.entities.push({
      id: this.nextId++,
      lane,
      x: forcedX ?? this.lastW + 60,
      kind,
      label,
      resolved: false,
    });
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const spd = 60 + Math.random() * 130;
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
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - cdt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - cdt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - cdt);

    // Snappy spring lane transition
    this.visualLane += (this.targetLane - this.visualLane) * Math.min(1, cdt * 18);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 34 * cdt;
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

    const baseSpeed = 300 + (65 - this.timeLeft) * 2.8;
    const speed = this.boostTimer > 0 ? baseSpeed * 1.25 : baseSpeed;
    this.scrollX = (this.scrollX + speed * cdt) % 36;

    // Lane warning countdowns -> spawn oncoming red express train
    for (let l = 0; l < 3; l++) {
      if (this.laneWarnings[l] > 0) {
        this.laneWarnings[l] -= cdt;
        if (this.laneWarnings[l] <= 0) {
          this.laneWarnings[l] = 0;
          this.entities.push({
            id: this.nextId++,
            lane: l as 0 | 1 | 2,
            x: this.lastW + 170,
            kind: 'train',
            label: 'TGV EXPRESS',
            resolved: false,
          });
        }
      }
    }

    const playerX = this.lastW * 0.2;
    const playerY = this.laneCenterY(this.visualLane, this.lastH);

    // Update entities & collisions
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const ent = this.entities[i];
      const entSpd = ent.kind === 'train' ? speed * 2.15 : speed;
      ent.x -= entSpd * cdt;

      if (ent.x < -220) {
        this.entities.splice(i, 1);
        continue;
      }

      const sameLane = Math.abs(this.visualLane - ent.lane) < 0.42;
      if (!ent.resolved && sameLane) {
        if (ent.kind === 'train') {
          if (Math.abs(ent.x - playerX) < 115 && this.invulnTimer <= 0) {
            ent.resolved = true;
            this.invulnTimer = 1.4;
            this.combo = 0;
            this.safetyHealth = Math.max(0, this.safetyHealth - 25);
            this.shakeTimer = 0.35;
            audio.playMiss();
            this.burst(playerX, playerY, '#e11d48', 18);
            this.floats.push({
              x: playerX + 20,
              y: playerY - 26,
              text: 'CHOC TRAIN ! -25%',
              color: '#fda4af',
              life: 1.1,
              maxLife: 1.1,
            });
          }
        } else if (Math.abs(ent.x - playerX) < 42) {
          ent.resolved = true;
          this.entities.splice(i, 1);
          if (ent.kind === 'battery') {
            this.boostTimer = 5.0;
            this.score += 180;
            audio.playSensitize();
            this.burst(playerX + 12, playerY, '#34d399', 14);
            this.floats.push({ x: playerX + 18, y: playerY - 22, text: 'TURBO ÉCO ×2 !', color: '#6ee7b7', life: 0.95, maxLife: 0.95 });
          } else {
            this.defectsFixed += 1;
            this.combo += 1;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            const mult = this.boostTimer > 0 ? 2 : 1;
            const pts = (ent.kind === 'icpe' ? 180 : 120) * mult + Math.min(this.combo, 8) * 15;
            this.score += pts;
            audio.playResolve(this.combo);
            this.burst(playerX + 14, playerY, ent.kind === 'icpe' ? '#c084fc' : '#facc15', 12);
            this.floats.push({
              x: playerX + 18,
              y: playerY - 22,
              text: `${ent.label} OK +${pts}`,
              color: '#fde047',
              life: 0.85,
              maxLife: 0.85,
            });
          }
        }
      }
    }

    // Spawners
    this.spawnTimer -= cdt;
    if (this.spawnTimer <= 0) {
      this.spawnTrackItem();
      this.spawnTimer = Math.max(0.62, 1.18 - (65 - this.timeLeft) * 0.009);
    }

    this.trainTimer -= cdt;
    if (this.trainTimer <= 0) {
      // Pick a lane that isn't currently warned
      const candidates = [0, 1, 2].filter((l) => this.laneWarnings[l] <= 0);
      if (candidates.length > 0) {
        const lane = candidates[Math.floor(Math.random() * candidates.length)];
        this.laneWarnings[lane] = 1.65;
        audio.playAlert();
      }
      this.trainTimer = Math.max(1.85, 3.3 - (65 - this.timeLeft) * 0.022);
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.lastW = w;
    this.lastH = h;
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    }

    // Ballast background
    ctx.fillStyle = '#141c28';
    ctx.fillRect(0, 0, w, h);

    const laneH = h / 3;
    const laneNames = ['VOIE A', 'VOIE B', 'VOIE C'];

    for (let l = 0; l < 3; l++) {
      const top = l * laneH;
      const cy = top + laneH / 2;
      const warned = this.laneWarnings[l] > 0;
      const isSelected = this.targetLane === l;

      // Lane band
      ctx.fillStyle = warned
        ? `rgba(225, 29, 72, ${0.18 + Math.sin(this.clock * 18) * 0.08})`
        : isSelected
          ? '#1e2c40'
          : '#182230';
      ctx.fillRect(0, top, w, laneH);

      // Divider line between tracks
      if (l > 0) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, top - 1, w, 2);
      }

      // Scrolling wooden sleepers with metallic rail clips
      for (let sx = -36 - this.scrollX; sx < w + 36; sx += 36) {
        ctx.fillStyle = '#263140';
        ctx.fillRect(sx, cy - 24, 10, 48);
        ctx.fillStyle = '#3b485b';
        ctx.fillRect(sx, cy - 24, 10, 3);
      }

      // Beveled steel rails with bright specular top edge
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, cy - 15, w, 4);
      ctx.fillRect(0, cy + 11, w, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, cy - 15, w, 1.4);
      ctx.fillRect(0, cy + 11, w, 1.4);

      // Track badge + SNCF LED signal light on left
      ctx.fillStyle = isSelected ? '#10b981' : '#0f172a';
      ctx.beginPath();
      ctx.roundRect(10, cy - 12, 68, 24, 7);
      ctx.fill();
      ctx.fillStyle = warned ? '#f43f5e' : '#34d399';
      ctx.beginPath();
      ctx.arc(21, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isSelected ? '#03261d' : '#cbd5e1';
      ctx.font = '800 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(laneNames[l], 49, cy);

      // Flashing train warning on right edge!
      if (warned) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.roundRect(w - 134, cy - 15, 122, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11.5px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`◀ TRAIN ${this.laneWarnings[l].toFixed(1)}s`, w - 73, cy);
      }
    }

    // Draw track entities (defects, batteries, express trains)
    for (const ent of this.entities) {
      const ey = this.laneCenterY(ent.lane, h);
      ctx.save();
      ctx.translate(ent.x, ey);

      if (ent.kind === 'train') {
        // Aerodynamic SNCF TGV Express rocketing left with speed streaks
        const headGrad = ctx.createLinearGradient(-135, 0, -245, 0);
        headGrad.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
        headGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.moveTo(-115, -14);
        ctx.lineTo(-240, -38);
        ctx.lineTo(-240, 38);
        ctx.lineTo(-115, 14);
        ctx.closePath();
        ctx.fill();

        // Motion blur wind streaks trailing behind TGV
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(125, -18);
        ctx.lineTo(175, -18);
        ctx.moveTo(130, 16);
        ctx.lineTo(190, 16);
        ctx.stroke();

        // Brushed silver & crimson TGV car body
        const tgvGrad = ctx.createLinearGradient(0, -25, 0, 25);
        tgvGrad.addColorStop(0, '#f8fafc');
        tgvGrad.addColorStop(0.35, '#cbd5e1');
        tgvGrad.addColorStop(0.55, '#be123c');
        tgvGrad.addColorStop(1, '#881337');
        ctx.fillStyle = tgvGrad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-125, 0);
        ctx.quadraticCurveTo(-116, -24, -82, -24);
        ctx.lineTo(120, -24);
        ctx.lineTo(120, 24);
        ctx.lineTo(-82, 24);
        ctx.quadraticCurveTo(-116, 24, -125, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tinted aerodynamic cab visor + passenger windows
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-108, -2);
        ctx.lineTo(-86, -15);
        ctx.lineTo(-70, -15);
        ctx.lineTo(-78, -2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        for (let wx = -56; wx <= 92; wx += 30) {
          ctx.beginPath();
          ctx.roundRect(wx, -15, 20, 10, 3);
          ctx.fill();
        }
        // Twin LED nose headlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-116, -8, 3.5, 0, Math.PI * 2);
        ctx.arc(-116, 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'battery') {
        const img = getSprite('rail_battery');
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -23, -23, 46, 46);
        }
      } else {
        const col = ent.kind === 'icpe' ? '#a855f7' : '#f59e0b';
        const pulse = 1 + Math.sin(this.clock * 10) * 0.12;
        ctx.fillStyle = `${col}44`;
        ctx.beginPath();
        ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 10px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ent.kind === 'icpe' ? 'ICPE' : 'FIX', 0, 0.5);
      }
      ctx.restore();
    }

    // Draw Lilian's Electric Inspection Draisine
    const px = w * 0.2;
    const py = this.laneCenterY(this.visualLane, h);
    ctx.save();
    ctx.translate(px, py);
    if (this.invulnTimer > 0 && Math.floor(this.clock * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Headlight beam forward
    const beam = ctx.createLinearGradient(28, 0, 145, 0);
    beam.addColorStop(0, this.boostTimer > 0 ? 'rgba(52, 211, 153, 0.45)' : 'rgba(254, 240, 138, 0.36)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(28, -10);
    ctx.lineTo(145, -28);
    ctx.lineTo(145, 28);
    ctx.lineTo(28, 10);
    ctx.closePath();
    ctx.fill();

    // Draisine chassis with beveled livery, bogie wheels & animated roof beacon
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.roundRect(-30, -14, 62, 34, 9);
    ctx.fill();

    // Spinning steel rail wheels
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-24, -20, 12, 4);
    ctx.fillRect(14, -20, 12, 4);
    ctx.fillRect(-24, 16, 12, 4);
    ctx.fillRect(14, 16, 12, 4);

    const chassisGrad = ctx.createLinearGradient(0, -18, 0, 18);
    if (this.boostTimer > 0) {
      chassisGrad.addColorStop(0, '#34d399');
      chassisGrad.addColorStop(1, '#059669');
    } else {
      chassisGrad.addColorStop(0, '#fde047');
      chassisGrad.addColorStop(1, '#d97706');
    }
    ctx.fillStyle = chassisGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-32, -18, 64, 36, 10);
    ctx.fill();
    ctx.stroke();

    // Glossy cyan windshield & amber flashing roof strobe
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(14, -12, 12, 24, 4);
    ctx.fill();
    const strobe = 0.45 + Math.abs(Math.sin(this.clock * 14)) * 0.55;
    ctx.fillStyle = `rgba(251, 146, 60, ${strobe})`;
    ctx.beginPath();
    ctx.arc(-22, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Lilian driving with yellow SNCF hardhat!
    drawLilianBust(ctx, -3, 1, 0.72, 'hardhat', 0);
    ctx.restore();

    // Turbo Éco ×2 speed lines around viewport edges!
    if (this.boostTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
      ctx.lineWidth = 2;
      for (let s = 0; s < 8; s++) {
        const sy = ((s * 43 + this.clock * 120) % h);
        const sx = w - ((this.clock * 900 + s * 190) % (w + 180));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 75, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Particles & floating texts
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
      ctx.strokeStyle = 'rgba(9, 16, 29, 0.92)';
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
      this.score >= 3400 ? 'S' : this.score >= 2200 ? 'A' : this.score >= 1200 ? 'B' : 'C';

    return {
      gameId: 'rail_check',
      title: 'Rail Check · Draisine Express',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Sécurité',
      primaryValue: `${this.safetyHealth}%`,
      secondaryLabel: 'Rails OK',
      secondaryValue: `${this.defectsFixed}`,
      prompt: 'Touchez une voie (A / B / C) pour changer de rail et éviter les trains',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Défauts réparés', value: `${this.defectsFixed}` },
        { label: 'Sécurité ferroviaire', value: `${this.safetyHealth} %` },
        { label: 'Combo maximum', value: `×${this.maxCombo}` },
        { label: 'Score final', value: `${Math.floor(this.score)}` },
      ],
    };
  }
}

/* ============================================================================
   GAME 4: GARE SME 2026 — CENTRE DE PILOTAGE TACTILE (100% SMARTPHONE)
   ============================================================================ */
type SmeTool = 'IMPACT' | 'HSE' | 'MARGO';

interface SmeSectorDef {
  id: string;
  title: string;
  zone: 'ERP' | 'ERT';
  color: string;
  light: string;
  icon: string;
  tool: SmeTool;
  missions: Array<{ label: string; taps: number; valo: number; urgent?: boolean }>;
}

interface ActiveSectorMission {
  label: string;
  tapsLeft: number;
  maxTaps: number;
  timeLeft: number;
  maxTime: number;
  valo: number;
  urgent: boolean;
  tool: SmeTool;
}

const SME_SECTORS: SmeSectorDef[] = [
  {
    id: 'dechets',
    title: 'TRI & DÉCHETS',
    zone: 'ERP',
    color: '#059669',
    light: '#34d399',
    icon: '♻',
    tool: 'IMPACT',
    missions: [
      { label: 'Corriger tri quais', taps: 1, valo: 3.2 },
      { label: 'Non-conformité !', taps: 2, valo: 4.5, urgent: true },
      { label: 'Sensibiliser cafés', taps: 1, valo: 2.8 },
    ],
  },
  {
    id: 'energie_eau',
    title: 'ÉNERGIES & EAU',
    zone: 'ERP',
    color: '#d97706',
    light: '#fbbf24',
    icon: '⚡',
    tool: 'MARGO',
    missions: [
      { label: 'Sobriété éclairage', taps: 1, valo: 1.8 },
      { label: 'Fuite lavage rames', taps: 2, valo: 2.4, urgent: true },
      { label: 'Relevé compteurs', taps: 1, valo: 1.5 },
    ],
  },
  {
    id: 'proprete',
    title: 'PROPRETÉ & SANTÉ',
    zone: 'ERP',
    color: '#db2777',
    light: '#f472b6',
    icon: '✦',
    tool: 'HSE',
    missions: [
      { label: 'Audit propreté ERP', taps: 1, valo: 2.1 },
      { label: 'Brief prestataire', taps: 1, valo: 2.4 },
      { label: 'Contrôle qualité air', taps: 1, valo: 1.9 },
    ],
  },
  {
    id: 'biodiv',
    title: 'ESPACE VERT & BIO',
    zone: 'ERP',
    color: '#16a34a',
    light: '#4ade80',
    icon: '✿',
    tool: 'MARGO',
    missions: [
      { label: 'Bon de Commande', taps: 1, valo: 2.5 },
      { label: 'Planning Espace Vert', taps: 1, valo: 2.2 },
      { label: 'Entretien biodiversité', taps: 2, valo: 3.0 },
    ],
  },
  {
    id: 'icpe',
    title: 'VEILLE ICPE',
    zone: 'ERT',
    color: '#e11d48',
    light: '#fb7185',
    icon: '⚠',
    tool: 'HSE',
    missions: [
      { label: 'Alerte ICPE !', taps: 2, valo: 3.8, urgent: true },
      { label: 'Contrôle rétention', taps: 1, valo: 2.6 },
      { label: 'Évaluation ERT', taps: 1, valo: 3.2 },
    ],
  },
  {
    id: 'materiaux',
    title: 'MATÉRIAUX & ERT',
    zone: 'ERT',
    color: '#4f46e5',
    light: '#818cf8',
    icon: '◈',
    tool: 'IMPACT',
    missions: [
      { label: 'Réemploi chantier', taps: 1, valo: 3.4 },
      { label: 'Porteurs ERT', taps: 1, valo: 2.6 },
      { label: 'Mobilité douce', taps: 1, valo: 2.0 },
    ],
  },
];

export class GareSmeDispatchGame implements MiniGameController {
  private activeMissions: Array<ActiveSectorMission | null> = [null, null, null, null, null, null];
  private cardFlash = [0, 0, 0, 0, 0, 0];
  private tickets: SmeTool[] = [];
  private readonly maxTickets = 4;
  private tracePulse = 0;

  private particles: Pt[] = [];
  private floats: FloatMsg[] = [];

  private score = 0;
  private highScore = loadMiniHighScore('gare_sme');
  private combo = 0;
  private maxCombo = 0;
  private valorisation = 44.0;
  private resolvedCount = 0;
  private tracedCount = 0;
  private missedCount = 0;
  private timeLeft = 75;
  private spawnTimer = 0.6;
  private clock = 0;
  private cheerTimer = 0;
  private shakeTimer = 0;
  private finished = false;
  private lastW = 844;
  private lastH = 300;

  constructor() {
    this.restart();
  }

  public restart() {
    this.activeMissions = [null, null, null, null, null, null];
    this.cardFlash = [0, 0, 0, 0, 0, 0];
    this.tickets = [];
    this.tracePulse = 0;
    this.particles = [];
    this.floats = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.valorisation = 44.0;
    this.resolvedCount = 0;
    this.tracedCount = 0;
    this.missedCount = 0;
    this.timeLeft = 75;
    this.spawnTimer = 0.5;
    this.clock = 0;
    this.cheerTimer = 0;
    this.shakeTimer = 0;
    this.finished = false;

    this.spawnMissionOn(0);
    this.spawnMissionOn(1);
    audio.playStationJingle();
  }

  public setKey(code: string, down: boolean) {
    if (!down || this.finished) return;
    if (code === 'Digit1') this.tapSector(0);
    else if (code === 'Digit2') this.tapSector(1);
    else if (code === 'Digit3') this.tapSector(2);
    else if (code === 'Digit4') this.tapSector(3);
    else if (code === 'Digit5') this.tapSector(4);
    else if (code === 'Digit6') this.tapSector(5);
    else if (code === 'Space' || code === 'Enter') this.flushTickets();
  }

  public clearKeys() {
    // discrete taps
  }

  private getGridMetrics(w: number, h: number) {
    const pad = 8;
    const topPad = 28; // leave clean breathing room under prompt pill
    const rightPanelW = Math.max(122, Math.min(185, w * 0.22));
    const gridW = w - rightPanelW - pad * 3;
    const gridH = h - topPad - pad;
    const cardW = (gridW - pad * 2) / 3;
    const cardH = (gridH - pad) / 2;
    return { pad, topPad, rightPanelW, gridW, gridH, cardW, cardH };
  }

  private getCardRect(idx: number, w: number, h: number) {
    const { pad, topPad, cardW, cardH } = this.getGridMetrics(w, h);
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    return {
      x: pad + col * (cardW + pad),
      y: topPad + row * (cardH + pad),
      w: cardW,
      h: cardH,
    };
  }

  public pointerDown(x: number, y: number, w: number, h: number) {
    if (this.finished) return;
    this.lastW = w;
    this.lastH = h;
    const { pad, rightPanelW } = this.getGridMetrics(w, h);

    // 1. Right-hand "POSTE SME — TRACER" dock button
    if (x >= w - rightPanelW - pad) {
      this.flushTickets();
      return;
    }

    // 2. Check the 6 large sector cards
    for (let i = 0; i < 6; i++) {
      const r = this.getCardRect(i, w, h);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        this.tapSector(i);
        return;
      }
    }
  }

  public pointerMove() {
    // tap-only dispatch
  }

  public pointerUp() {
    // tap-only dispatch
  }

  private isErtUnlocked(): boolean {
    return this.timeLeft <= 56; // Act 2 unlocks ERT after 19 seconds!
  }

  private spawnMissionOn(forcedIdx?: number) {
    const ertOpen = this.isErtUnlocked();
    const candidates = [0, 1, 2, 3, 4, 5].filter((i) => {
      if (this.activeMissions[i] !== null) return false;
      if (SME_SECTORS[i].zone === 'ERT' && !ertOpen) return false;
      return true;
    });
    if (candidates.length === 0) return;

    const idx =
      forcedIdx !== undefined && candidates.includes(forcedIdx)
        ? forcedIdx
        : candidates[Math.floor(Math.random() * candidates.length)];

    const sec = SME_SECTORS[idx];
    const tpl = sec.missions[Math.floor(Math.random() * sec.missions.length)];
    const actSpeed = this.timeLeft < 25 ? 0.84 : ertOpen ? 0.92 : 1.0;
    const maxTime = (tpl.urgent ? 6.5 : 8.5) * actSpeed;

    this.activeMissions[idx] = {
      label: tpl.label,
      tapsLeft: tpl.taps,
      maxTaps: tpl.taps,
      timeLeft: maxTime,
      maxTime,
      valo: tpl.valo,
      urgent: Boolean(tpl.urgent),
      tool: sec.tool,
    };

    if (tpl.urgent) audio.playAlert();
  }

  private tapSector(idx: number) {
    const m = this.activeMissions[idx];
    const r = this.getCardRect(idx, this.lastW, this.lastH);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;

    if (!m) {
      // Friendly small feedback if tapping an idle card
      this.cardFlash[idx] = 0.4;
      return;
    }

    m.tapsLeft -= 1;
    this.cardFlash[idx] = 1;
    const sec = SME_SECTORS[idx];

    if (m.tapsLeft > 0) {
      audio.playActionTick();
      this.burst(cx, cy, sec.light, 8);
      this.floats.push({ x: cx, y: cy - 12, text: 'Encore 1 clic !', color: '#fde047', life: 0.65, maxLife: 0.65 });
      return;
    }

    // Mission resolved!
    this.activeMissions[idx] = null;
    this.resolvedCount += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.valorisation = Math.min(99, this.valorisation + m.valo);
    const pts = (m.urgent ? 220 : 140) + Math.min(this.combo, 10) * 18;
    this.score += pts;
    this.cheerTimer = 0.45;

    if (this.tickets.length < this.maxTickets) {
      this.tickets.push(m.tool);
    }

    audio.playResolve(this.combo);
    this.burst(cx, cy, sec.light, 14);
    this.floats.push({
      x: cx,
      y: cy - 10,
      text: `+${pts} · +${m.valo.toFixed(1)}%`,
      color: sec.light,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private flushTickets() {
    if (this.tickets.length === 0) return;
    const count = this.tickets.length;
    const mult = count >= 4 ? 2.0 : count === 3 ? 1.65 : count === 2 ? 1.3 : 1.0;
    const pts = Math.round(count * 130 * mult);
    const valoGain = count * 1.4;
    this.score += pts;
    this.valorisation = Math.min(99, this.valorisation + valoGain);
    this.tracedCount += count;
    this.combo += count;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.tickets = [];
    this.tracePulse = 1;
    this.cheerTimer = 0.65;

    const { pad, rightPanelW } = this.getGridMetrics(this.lastW, this.lastH);
    const rx = this.lastW - rightPanelW / 2 - pad;
    const ry = this.lastH * 0.62;
    audio.playTraceBatch(count);
    this.burst(rx, ry, '#38bdf8', 18);
    this.floats.push({
      x: rx,
      y: ry - 20,
      text: `TRACÉ ×${count} ! +${pts}`,
      color: '#7dd3fc',
      life: 1.05,
      maxLife: 1.05,
    });
  }

  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.25;
      const spd = 50 + Math.random() * 120;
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
    const wasErt = this.isErtUnlocked();
    this.clock += cdt;
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - cdt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - cdt);
    if (this.tracePulse > 0) this.tracePulse = Math.max(0, this.tracePulse - cdt * 3.5);
    for (let i = 0; i < 6; i++) this.cardFlash[i] = Math.max(0, this.cardFlash[i] - cdt * 3.5);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= cdt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * cdt;
      p.y += p.vy * cdt;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= cdt;
      f.y -= 30 * cdt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }

    if (this.finished) return;

    this.timeLeft = Math.max(0, this.timeLeft - cdt);
    if (!wasErt && this.isErtUnlocked()) {
      audio.playUnlockErt();
      this.spawnMissionOn(4);
      this.floats.push({
        x: this.lastW * 0.4,
        y: this.lastH * 0.52,
        text: 'ACTE 2 : ZONE ERT DÉBLOQUÉE !',
        color: '#a5b4fc',
        life: 1.5,
        maxLife: 1.5,
      });
    }

    if (this.timeLeft <= 0) {
      this.finished = true;
      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
        saveMiniHighScore('gare_sme', this.highScore);
      }
      audio.playUnlockErt();
      return;
    }

    // Tick active missions
    for (let i = 0; i < 6; i++) {
      const m = this.activeMissions[i];
      if (!m) continue;
      m.timeLeft -= cdt;
      if (m.timeLeft <= 0) {
        this.activeMissions[i] = null;
        this.combo = 0;
        this.missedCount += 1;
        this.valorisation = Math.max(20, this.valorisation - 2.2);
        this.shakeTimer = 0.25;
        audio.playMiss();
        const r = this.getCardRect(i, this.lastW, this.lastH);
        this.floats.push({
          x: r.x + r.w / 2,
          y: r.y + r.h / 2,
          text: 'Délai dépassé !',
          color: '#fb7185',
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }

    // Spawn new SME missions at dynamic arcade cadence
    const activeCount = this.activeMissions.filter(Boolean).length;
    const maxConcurrent = this.timeLeft < 25 ? 4 : this.isErtUnlocked() ? 3 : 2;
    this.spawnTimer -= cdt;
    if (this.spawnTimer <= 0 && activeCount < maxConcurrent) {
      this.spawnMissionOn();
      this.spawnTimer = Math.max(0.75, 1.65 - (75 - this.timeLeft) * 0.011);
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.lastW = w;
    this.lastH = h;
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
    }

    // 1. Sleek Paris-Austerlitz SME Control Center Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#0a1526');
    bgGrad.addColorStop(0.55, '#11223a');
    bgGrad.addColorStop(1, '#091220');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const ertOpen = this.isErtUnlocked();
    const { pad, topPad, rightPanelW } = this.getGridMetrics(w, h);

    // 2. Render the 6 Giant Tappable SME Sector Cards
    SME_SECTORS.forEach((sec, idx) => {
      const r = this.getCardRect(idx, w, h);
      const m = this.activeMissions[idx];
      const locked = sec.zone === 'ERT' && !ertOpen;
      const flash = this.cardFlash[idx];
      const urgentPulse = m && (m.urgent || m.timeLeft < 2.8) ? 0.5 + Math.sin(this.clock * 14) * 0.5 : 0;

      // Card surface
      const cardGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      if (locked) {
        cardGrad.addColorStop(0, 'rgba(30, 41, 59, 0.45)');
        cardGrad.addColorStop(1, 'rgba(15, 23, 42, 0.55)');
      } else if (m) {
        cardGrad.addColorStop(0, `${sec.color}55`);
        cardGrad.addColorStop(1, '#0f1b2e');
      } else {
        cardGrad.addColorStop(0, '#16253b');
        cardGrad.addColorStop(1, '#0d1726');
      }
      ctx.fillStyle = cardGrad;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 13);
      ctx.fill();

      // Highlight border
      ctx.strokeStyle = locked
        ? 'rgba(148, 163, 184, 0.16)'
        : m
          ? urgentPulse > 0.5
            ? '#ffffff'
            : sec.light
          : flash > 0
            ? sec.light
            : 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = m ? 2.6 : 1.3;
      ctx.stroke();

      // Top header strip: Icon + Title + Zone Tag
      ctx.fillStyle = locked ? '#64748b' : sec.light;
      ctx.font = '800 11px "Space Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sec.icon} ${sec.title}`, r.x + 10, r.y + 16);

      ctx.fillStyle = sec.zone === 'ERT' ? 'rgba(99, 102, 241, 0.28)' : 'rgba(16, 185, 129, 0.22)';
      ctx.beginPath();
      ctx.roundRect(r.x + r.w - 36, r.y + 7, 28, 16, 5);
      ctx.fill();
      ctx.fillStyle = sec.zone === 'ERT' ? '#c7d2fe' : '#a7f3d0';
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sec.zone, r.x + r.w - 22, r.y + 15.5);

      if (locked) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Acte 2 · Déploiement ERT', r.x + r.w / 2, r.y + r.h * 0.6);
      } else if (m) {
        // Active Mission Pill + Circular Countdown Ring!
        const ratio = Math.max(0, m.timeLeft / m.maxTime);
        const cx = r.x + 28;
        const cy = r.y + r.h * 0.62;
        const rad = Math.min(18, r.h * 0.2);

        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = ratio < 0.35 ? '#fb7185' : sec.light;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.ceil(m.timeLeft)}`, cx, cy + 0.5);

        // Action label
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.max(11.5, Math.min(14, r.w * 0.082))}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(m.label, cx + rad + 10, cy - 6);

        ctx.fillStyle = m.urgent ? '#fda4af' : '#cbd5e1';
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          m.tapsLeft > 1 ? `TOUCHEZ ×${m.tapsLeft} · ${m.tool}` : `TOUCHEZ · ${m.tool}`,
          cx + rad + 10,
          cy + 10
        );
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Conforme ✓', r.x + r.w / 2, r.y + r.h * 0.62);
      }
    });

    // 3. Right-Hand Vertical "POSTE SME" Traceability Console (with Lilian!)
    const px = w - rightPanelW - pad;
    const py = topPad;
    const ph = h - topPad - pad;

    const panelGrad = ctx.createLinearGradient(px, py, px, py + ph);
    panelGrad.addColorStop(0, '#132642');
    panelGrad.addColorStop(1, '#091426');
    ctx.fillStyle = panelGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, rightPanelW, ph, 14);
    ctx.fill();

    const hasTickets = this.tickets.length > 0;
    const readyGlow = hasTickets ? 0.5 + Math.sin(this.clock * 8) * 0.5 : 0;
    ctx.strokeStyle = hasTickets ? `rgba(56, 189, 248, ${0.55 + readyGlow * 0.45})` : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = hasTickets ? 2.6 : 1.3;
    ctx.stroke();

    // Lilian at top of the Poste SME console
    const lilScale = Math.max(0.75, Math.min(1.05, ph / 250));
    drawLilianBust(ctx, px + rightPanelW / 2, py + 38 * lilScale, lilScale, 'vest', this.cheerTimer);

    // 4 Ticket Slots (IMPACT / HSE / MARGO)
    const slotTop = py + ph * 0.36;
    const slotGap = 5;
    const slotW = (rightPanelW - 18 - slotGap * 3) / 4;
    for (let s = 0; s < this.maxTickets; s++) {
      const sx = px + 9 + s * (slotW + slotGap);
      const t = this.tickets[s];
      ctx.fillStyle = t ? '#2563eb' : 'rgba(15, 23, 42, 0.7)';
      ctx.beginPath();
      ctx.roundRect(sx, slotTop, slotW, 24, 6);
      ctx.fill();
      ctx.strokeStyle = t ? '#93c5fd' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (t) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t === 'IMPACT' ? 'IM' : t === 'MARGO' ? 'MA' : 'HS', sx + slotW / 2, slotTop + 12.5);
      }
    }

    // Giant "TRACER SME" Button inside right panel
    const btnY = slotTop + 34;
    const btnH = Math.max(46, py + ph - btnY - 10);
    const btnGrad = ctx.createLinearGradient(px, btnY, px, btnY + btnH);
    if (hasTickets) {
      btnGrad.addColorStop(0, '#38bdf8');
      btnGrad.addColorStop(1, '#2563eb');
    } else {
      btnGrad.addColorStop(0, '#1e293b');
      btnGrad.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(px + 9, btnY - this.tracePulse * 4, rightPanelW - 18, btnH, 11);
    ctx.fill();

    ctx.fillStyle = hasTickets ? '#ffffff' : '#64748b';
    ctx.font = '800 13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      hasTickets ? `TRACER ×${this.tickets.length}` : 'POSTE SME',
      px + rightPanelW / 2,
      btnY + btnH * 0.42 - this.tracePulse * 4
    );
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = hasTickets ? '#e0f2fe' : '#475569';
    ctx.fillText('IMPACT·HSE·MARGO', px + rightPanelW / 2, btnY + btnH * 0.72 - this.tracePulse * 4);

    // Particles & floating texts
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
      ctx.strokeStyle = 'rgba(9, 16, 29, 0.92)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  public getHud(): MiniGameHud {
    const goalOk = this.valorisation >= 65;
    const rank: 'S' | 'A' | 'B' | 'C' =
      this.score >= 3800 && goalOk ? 'S' : this.score >= 2500 ? 'A' : this.score >= 1400 ? 'B' : 'C';

    return {
      gameId: 'gare_sme',
      title: 'Gare SME 2026 · Pilotage Tactile',
      score: this.score,
      highScore: Math.max(this.score, this.highScore),
      combo: this.combo,
      timeLeft: this.timeLeft,
      primaryLabel: 'Valo 2026',
      primaryValue: `${this.valorisation.toFixed(1)}%`,
      secondaryLabel: 'Acte',
      secondaryValue: this.timeLeft < 25 ? '3 · Sprint' : this.isErtUnlocked() ? '2 · ERT' : '1 · ERP',
      prompt:
        this.tickets.length >= 3
          ? 'Touchez « TRACER » à droite pour saisir vos tickets IMPACT / HSE / MARGO !'
          : 'Touchez les zones actives pour piloter le SME & dépasser 65 % de valorisation',
      finished: this.finished,
      rank,
      summaryLines: [
        { label: 'Valorisation 2026', value: `${this.valorisation.toFixed(1)} %` },
        { label: 'Missions SME résolues', value: `${this.resolvedCount}` },
        { label: 'Tickets tracés (IMPACT/HSE/MARGO)', value: `${this.tracedCount}` },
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
    case 'gare_sme':
      return new GareSmeDispatchGame();
  }
}
