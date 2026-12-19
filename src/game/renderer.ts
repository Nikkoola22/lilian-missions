import { ERT_DIVIDER_X, SME_TARGETS, WORLD_HEIGHT, WORLD_WIDTH } from './constants';
import { BioRailEngine } from './engine';
import { ActorNpc, Incident, Station, TrainEntity } from './types';
import { extendSides } from '../fullscreen';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderGame(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  const canvasEl = ctx.canvas;
  const { x: camX, y: camY, zoom, viewportW, viewportH } = engine.camera;

  // Deep rail slate backdrop behind the station bounds
  ctx.fillStyle = '#0d1522';
  ctx.fillRect(0, 0, viewportW, viewportH);

  ctx.save();

  // Apply dynamic follow-camera + zoom transform
  ctx.translate(viewportW / 2, viewportH / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // Subtle camera shake on alerts / unlocks
  if (engine.shakeTime > 0) {
    const dx = (Math.random() - 0.5) * engine.shakeMagnitude * 2;
    const dy = (Math.random() - 0.5) * engine.shakeMagnitude * 2;
    ctx.translate(dx, dy);
  }

  // Outer architectural frame shadow around world
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRect(ctx, -8, -8, WORLD_WIDTH + 16, WORLD_HEIGHT + 16, 18);
  ctx.fill();

  // Clip world to crisp rounded architectural slab
  ctx.save();
  roundRect(ctx, 0, 0, WORLD_WIDTH, WORLD_HEIGHT, 12);
  ctx.clip();

  drawStationArchitecture(ctx, engine);
  drawTrains(ctx, engine.trains, engine.clockTime);
  drawTapWaypoint(ctx, engine);
  drawGuideLines(ctx, engine);

  // Draw all 2.5D interactive stations
  for (const st of engine.stations) {
    const locked = st.zone === 'ERT' && !engine.stats.ertUnlocked;
    const inc = engine.incidents.find((i) => i.stationId === st.id) || null;
    drawStation(ctx, st, inc, engine, locked);
  }

  // Draw ERT motorized barrier if still locked or sliding open
  if (engine.ertBarrierProgress < 0.98) {
    drawErtBarrier(ctx, engine.ertBarrierProgress, engine.clockTime);
  }

  // Draw depth-sorted characters (NPCs + Lilian)
  const renderables: Array<{ y: number; draw: () => void }> = [];
  for (const npc of engine.actors) {
    if (npc.zone === 'ERT' && engine.ertBarrierProgress < 0.25) continue;
    renderables.push({
      y: npc.y,
      draw: () => drawActorNpc(ctx, npc, engine.clockTime),
    });
  }
  renderables.push({
    y: engine.player.y,
    draw: () => drawLilian(ctx, engine),
  });
  renderables.sort((a, b) => a.y - b.y);
  for (const item of renderables) {
    item.draw();
  }

  // Atmospheric Belle Époque glass canopy sunbeams & drifting motes on top
  drawVerriereAtmosphere(ctx, engine.clockTime);

  // Draw incident countdown callouts above stations
  for (const inc of engine.incidents) {
    const st = engine.stations.find((s) => s.id === inc.stationId);
    if (st) {
      drawIncidentBeacon(ctx, st, inc, engine);
    }
  }

  drawParticles(ctx, engine);
  drawFloatingTexts(ctx, engine);

  ctx.restore(); // end world clip
  ctx.restore(); // end camera transform

  // Extend the world edges to the screen borders: game uses 100% of the width
  if (canvasEl) {
    const left = viewportW / 2 - camX * zoom;
    const right = left + WORLD_WIDTH * zoom;
    extendSides(ctx, canvasEl, Math.max(0, left), Math.min(viewportW, right), viewportW);
  }

  // Screen-space off-screen radar arrows (vital for mobile zoomed follow-camera!)
  if (engine.phase === 'playing') {
    drawOffscreenRadarArrows(ctx, engine);
  }
}

function drawStationArchitecture(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  // === 1. TRACKS ZONE (Top 0..180) ===
  const trackGrad = ctx.createLinearGradient(0, 0, 0, 178);
  trackGrad.addColorStop(0, '#131922');
  trackGrad.addColorStop(0.5, '#1d2532');
  trackGrad.addColorStop(1, '#161d27');
  ctx.fillStyle = trackGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, 180);

  // Ballast beds with subtle gravel speckles
  const trackYs = [46, 124];
  for (const ty of trackYs) {
    ctx.fillStyle = '#26303d';
    ctx.fillRect(0, ty - 25, WORLD_WIDTH, 50);

    // Subtle stone gravel noise (deterministic pattern)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let gx = 10; gx < WORLD_WIDTH; gx += 19) {
      const gy = ty - 21 + ((gx * 37) % 40);
      ctx.fillRect(gx, gy, 3, 2);
    }

    // Beveled railway sleepers
    for (let x = 10; x < WORLD_WIDTH; x += 22) {
      ctx.fillStyle = '#333b47';
      ctx.fillRect(x, ty - 19, 9, 38);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, ty - 19, 9, 2);
    }

    // Steel rails with metallic top specular glint
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, ty - 13, WORLD_WIDTH, 4);
    ctx.fillRect(0, ty + 9, WORLD_WIDTH, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, ty - 13, WORLD_WIDTH, 1.5);
    ctx.fillRect(0, ty + 9, WORLD_WIDTH, 1.5);
  }

  // Track signals (green when clear, amber/red when train boarded)
  for (let i = 0; i < 2; i++) {
    const ty = trackYs[i];
    const hasTrain = engine.trains.some((t) => t.track === i && t.state !== 'departing');
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, WORLD_WIDTH - 42, ty - 14, 24, 14, 4);
    ctx.fill();
    ctx.fillStyle = hasTrain ? '#ef4444' : '#22c55e';
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH - 30, ty - 7, 4, 0, Math.PI * 2);
    ctx.fill();
    // Signal glow
    ctx.fillStyle = hasTrain ? 'rgba(239,68,68,0.28)' : 'rgba(34,197,94,0.28)';
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH - 30, ty - 7, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp SNCF platform signage plates
  const drawTrackPlate = (label: string, y: number) => {
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, 12, y, 58, 17, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, 12, y, 58, 17, 4);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, 41, y + 12);
  };
  drawTrackPlate('VOIE A', 10);
  drawTrackPlate('VOIE B', 88);

  // Platform coping curb + embossed tactile yellow safety strip
  const curbGrad = ctx.createLinearGradient(0, 162, 0, 186);
  curbGrad.addColorStop(0, '#475569');
  curbGrad.addColorStop(0.5, '#334155');
  curbGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = curbGrad;
  ctx.fillRect(0, 162, WORLD_WIDTH, 20);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 173, WORLD_WIDTH, 7);
  ctx.fillStyle = '#ca8a04';
  for (let x = 6; x < WORLD_WIDTH; x += 12) {
    ctx.beginPath();
    ctx.arc(x, 176.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // === 2. ZONE ERP — GRANDE HALLE PARIS-AUSTERLITZ (Warm Travertine Limestone) ===
  const erpGrad = ctx.createLinearGradient(0, 180, 0, WORLD_HEIGHT);
  erpGrad.addColorStop(0, '#f3eee2');
  erpGrad.addColorStop(0.5, '#ebe4d4');
  erpGrad.addColorStop(1, '#e4dbc8');
  ctx.fillStyle = erpGrad;
  ctx.fillRect(0, 180, ERT_DIVIDER_X, WORLD_HEIGHT - 180);

  // Alternating warm Parisian limestone flagstones
  const tileSize = 52;
  for (let tx = 0; tx < ERT_DIVIDER_X; tx += tileSize) {
    for (let ty = 180; ty < WORLD_HEIGHT; ty += tileSize) {
      if ((Math.floor(tx / tileSize) + Math.floor(ty / tileSize)) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 252, 245, 0.36)';
        ctx.fillRect(tx, ty, Math.min(tileSize, ERT_DIVIDER_X - tx), tileSize);
      }
      ctx.strokeStyle = 'rgba(130, 114, 88, 0.13)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, Math.min(tileSize, ERT_DIVIDER_X - tx), tileSize);
    }
  }

  // Ambient occlusion shadow below platform edge
  const aoGrad = ctx.createLinearGradient(0, 180, 0, 204);
  aoGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
  aoGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(0, 180, WORLD_WIDTH, 24);

  // Architectural concourse walkways with subtle bordered stone bands
  const drawCorridor = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(120, 108, 88, 0.10)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120, 108, 88, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  };
  drawCorridor(24, 344, ERT_DIVIDER_X - 48, 30);
  drawCorridor(24, 514, ERT_DIVIDER_X - 48, 30);
  drawCorridor(282, 198, 30, 488);
  drawCorridor(534, 198, 30, 488);

  // Decorative Paris-Austerlitz brass compass medallion in central hall floor
  ctx.save();
  ctx.translate(415, 359);
  ctx.strokeStyle = 'rgba(161, 130, 74, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(161, 130, 74, 0.2)';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a + Math.PI / 4) * 6, Math.sin(a + Math.PI / 4) * 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Warm wooden Paris-Austerlitz station benches + potted concourse trees + glowing Belle Époque lamps
  drawBench(ctx, 297, 430);
  drawBench(ctx, 549, 430);
  drawConcourseTree(ctx, 46, 232, engine.clockTime, 0);
  drawConcourseTree(ctx, 46, 514, engine.clockTime, 1.8);
  drawConcourseTree(ctx, 738, 212, engine.clockTime, 3.1);
  drawConcourseTree(ctx, 738, 526, engine.clockTime, 4.4);
  drawStationLamp(ctx, 297, 206, engine.clockTime);
  drawStationLamp(ctx, 549, 206, engine.clockTime);
  drawStationLamp(ctx, 297, 528, engine.clockTime);
  drawStationLamp(ctx, 549, 528, engine.clockTime);

  // Floor signage watermark neatly positioned in quiet concourse corridor
  ctx.save();
  ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRANDE HALLE PARIS-AUSTERLITZ · PÉRIMÈTRE ERP', 32, 363);
  ctx.restore();

  // === 3. ZONE ERT — LOCAUX TECHNIQUES & ATELIERS (Brushed Epoxy Slate) ===
  const ertGrad = ctx.createLinearGradient(ERT_DIVIDER_X, 180, WORLD_WIDTH, WORLD_HEIGHT);
  if (engine.stats.ertUnlocked) {
    ertGrad.addColorStop(0, '#dde6ef');
    ertGrad.addColorStop(1, '#cdd9e5');
  } else {
    ertGrad.addColorStop(0, '#cbd5e1');
    ertGrad.addColorStop(1, '#bcc7d6');
  }
  ctx.fillStyle = ertGrad;
  ctx.fillRect(ERT_DIVIDER_X, 180, WORLD_WIDTH - ERT_DIVIDER_X, WORLD_HEIGHT - 180);

  // Industrial technical tile grid
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.11)';
  ctx.lineWidth = 1;
  for (let x = ERT_DIVIDER_X; x <= WORLD_WIDTH; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 180);
    ctx.lineTo(x, WORLD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 180; y <= WORLD_HEIGHT; y += 42) {
    ctx.beginPath();
    ctx.moveTo(ERT_DIVIDER_X, y);
    ctx.lineTo(WORLD_WIDTH, y);
    ctx.stroke();
  }

  // ERT emerald safety lane + hatched ICPE perimeter marking
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fillRect(ERT_DIVIDER_X + 18, 344, WORLD_WIDTH - ERT_DIVIDER_X - 36, 26);
  ctx.fillRect(ERT_DIVIDER_X + 18, 514, WORLD_WIDTH - ERT_DIVIDER_X - 36, 26);

  // Hatched yellow/black floor safety bay around ICPE depot (1085, 274)
  ctx.save();
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  roundRect(ctx, 1015, 224, 140, 104, 10);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PÉRIMÈTRE ERT · ATELIERS & ICPE', ERT_DIVIDER_X + 26, 362);
  ctx.restore();

  // Metallic threshold strip between ERP & ERT
  ctx.fillStyle = engine.stats.ertUnlocked ? '#059669' : '#d97706';
  ctx.fillRect(ERT_DIVIDER_X - 4, 180, 8, WORLD_HEIGHT - 180);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(ERT_DIVIDER_X - 1, 180, 2, WORLD_HEIGHT - 180);

  // Lush living biodiversity border along bottom parvis (grows dynamically with biodiversityLevel!)
  const bioRatio = engine.stats.biodiversityLevel / 100;
  const bushCount = Math.floor(8 + bioRatio * 20);
  for (let i = 0; i < bushCount; i++) {
    const bx = 28 + ((i * 57) % (ERT_DIVIDER_X - 56));
    const by = WORLD_HEIGHT - 10;
    const sway = Math.sin(engine.clockTime * 1.8 + i) * 1.5;
    const r = 8 + bioRatio * 6;
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.beginPath();
    ctx.arc(bx + 2, by + 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 3 === 0 ? '#15803d' : i % 3 === 1 ? '#16a34a' : '#22c55e';
    ctx.beginPath();
    ctx.arc(bx + sway, by, r, 0, Math.PI * 2);
    ctx.fill();
    // Specular foliage highlight
    ctx.fillStyle = 'rgba(187, 247, 208, 0.35)';
    ctx.beginPath();
    ctx.arc(bx + sway - 2, by - 3, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    if (bioRatio > 0.38 && i % 2 === 0) {
      ctx.fillStyle = i % 4 === 0 ? '#fde047' : i % 6 === 0 ? '#c084fc' : '#fb7185';
      ctx.beginPath();
      ctx.arc(bx + sway + 2, by - 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBench(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  roundRect(ctx, x - 9, y - 24, 22, 52, 4);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  roundRect(ctx, x - 11, y - 26, 18, 48, 4);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x - 11, y - 26, 18, 48, 4);
  ctx.stroke();
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x - 9, y - 22, 5, 40);
  ctx.fillRect(x - 2, y - 22, 5, 40);
  // Cast-iron armrests
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x - 11, y - 26, 18, 4);
  ctx.fillRect(x - 11, y + 18, 18, 4);
  ctx.restore();
}

function drawConcourseTree(ctx: CanvasRenderingContext2D, x: number, y: number, clock: number, seed: number) {
  const sway = Math.sin(clock * 1.9 + seed) * 1.3;
  ctx.save();
  // Cast shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 7, 17, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Terracotta / slate planter pot
  ctx.fillStyle = '#9a3412';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y + 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Layered lush tree crown
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.arc(x + sway, y - 2, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(x - 2 + sway, y - 4, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(x - 4 + sway, y - 6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStationLamp(ctx: CanvasRenderingContext2D, x: number, y: number, clock: number) {
  const glow = 0.22 + Math.sin(clock * 2.5 + x) * 0.04;
  ctx.save();
  // Warm golden pool of light on stone floor
  const grad = ctx.createRadialGradient(x, y, 2, x, y, 32);
  grad.addColorStop(0, `rgba(253, 224, 71, ${glow})`);
  grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, 32, 0, Math.PI * 2);
  ctx.fill();
  // Cast-iron lamp base & glowing glass globe
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y - 1, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTrains(ctx: CanvasRenderingContext2D, trains: TrainEntity[], clock: number) {
  for (const tr of trains) {
    const ty = tr.track === 0 ? 46 : 124;
    const h = 44;
    const y = ty - h / 2;

    // Soft glowing headlight beams ahead of train nose
    const beamGrad = ctx.createLinearGradient(tr.x + tr.length, ty, tr.x + tr.length + 115, ty);
    beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(tr.x + tr.length - 4, y + 8);
    ctx.lineTo(tr.x + tr.length + 115, y - 10);
    ctx.lineTo(tr.x + tr.length + 115, y + h + 10);
    ctx.lineTo(tr.x + tr.length - 4, y + h - 8);
    ctx.closePath();
    ctx.fill();

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    roundRect(ctx, tr.x + 5, y + 7, tr.length + 4, h, 18);
    ctx.fill();

    // Train aerodynamic body with vertical metallic gradient
    const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
    bodyGrad.addColorStop(0, tr.color);
    bodyGrad.addColorStop(0.55, tr.color);
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, tr.x, y, tr.length, h, 18);
    ctx.fill();

    // Articulated car coupling joint lines
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(tr.x + tr.length * 0.48, y + 2, 5, h - 4);

    // Metallic roof strip + pantograph frame
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRect(ctx, tr.x + 16, y + 4, tr.length - 36, 12, 6);
    ctx.fill();

    // Pantograph detail on roof
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    const px = tr.x + tr.length * 0.68;
    ctx.beginPath();
    ctx.moveTo(px - 10, y + 10);
    ctx.lineTo(px, y + 5);
    ctx.lineTo(px + 10, y + 10);
    ctx.lineTo(px, y + 15);
    ctx.closePath();
    ctx.stroke();

    // SNCF crimson/accent livery stripe
    ctx.fillStyle = tr.accent;
    ctx.fillRect(tr.x + 18, y + h - 9, tr.length - 40, 4.5);

    // Panoramic passenger windows with warm lit cabin glow
    for (let wx = tr.x + 26; wx < tr.x + tr.length - 46; wx += 32) {
      if (Math.abs(wx - (tr.x + tr.length * 0.48)) < 14) continue;
      ctx.fillStyle = '#0f172a';
      roundRect(ctx, wx, y + 18, 22, 12, 3.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      roundRect(ctx, wx + 2, y + 20, 18, 8, 2);
      ctx.fill();
      // Glass reflection slash
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(wx + 3, y + 19, 10, 2);
    }

    // Tapered cab windshield at front
    ctx.fillStyle = '#020617';
    roundRect(ctx, tr.x + tr.length - 32, y + 9, 18, h - 18, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
    roundRect(ctx, tr.x + tr.length - 29, y + 11, 7, h - 22, 3);
    ctx.fill();

    // Dual warm LED headlights
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(tr.x + tr.length - 6, y + 12, 3.4, 0, Math.PI * 2);
    ctx.arc(tr.x + tr.length - 6, y + h - 12, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Destination LED signboard
    ctx.fillStyle = '#090e18';
    roundRect(ctx, tr.x + 20, y + 4, 184, 14, 4);
    ctx.fill();
    ctx.fillStyle = tr.state === 'boarded' && Math.floor(clock * 2) % 2 === 0 ? '#fde047' : '#fef08a';
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(tr.label, tr.x + 26, y + 14);
  }
}

function drawVerriereAtmosphere(ctx: CanvasRenderingContext2D, clock: number) {
  ctx.save();
  // Belle Époque wrought-iron glass canopy shadow ribs
  ctx.strokeStyle = 'rgba(20, 34, 46, 0.05)';
  ctx.lineWidth = 12;
  for (let x = 110; x < WORLD_WIDTH; x += 250) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, WORLD_HEIGHT);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 8, 0);
    ctx.lineTo(x + 56, WORLD_HEIGHT);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20, 34, 46, 0.05)';
    ctx.lineWidth = 12;
  }

  // Diagonal volumetric sunlight shaft drifting through the Verrière
  const drift = Math.sin(clock * 0.2) * 35;
  const sunGrad = ctx.createLinearGradient(220 + drift, 175, 480 + drift, 650);
  sunGrad.addColorStop(0, 'rgba(255, 250, 226, 0.14)');
  sunGrad.addColorStop(0.5, 'rgba(255, 250, 226, 0.05)');
  sunGrad.addColorStop(1, 'rgba(255, 250, 226, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 180, WORLD_WIDTH, WORLD_HEIGHT - 180);

  // Floating sunlit dust/pollen motes
  ctx.fillStyle = 'rgba(255, 251, 235, 0.45)';
  for (let i = 0; i < 14; i++) {
    const mx = ((i * 197 + clock * (8 + (i % 4) * 3)) % (WORLD_WIDTH - 40)) + 20;
    const my = 200 + ((i * 89 + Math.sin(clock * 0.9 + i) * 24) % 480);
    ctx.beginPath();
    ctx.arc(mx, my, 1.5 + (i % 2) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTapWaypoint(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  const target = engine.player.moveTarget;
  if (!target) return;
  const pulse = 1 + Math.sin(engine.clockTime * 9) * 0.16;
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGuideLines(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  const p = engine.player;
  if (p.carryingBonDeCommande) {
    const garden = engine.stations.find((s) => s.kind === 'garden_bed');
    if (garden) {
      drawDashedGuide(ctx, p.x, p.y, garden.x, garden.y, '#16a34a', engine.clockTime);
    }
  }
  if (p.carryingTickets.length >= Math.min(2, p.maxTickets)) {
    const desk = engine.stations.find((s) => s.kind === 'sme_desk');
    if (desk) {
      drawDashedGuide(ctx, p.x, p.y, desk.x, desk.y, '#2563eb', engine.clockTime);
    }
  }
}

function drawDashedGuide(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  clock: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.58;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([9, 8]);
  ctx.lineDashOffset = -clock * 36;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawStation(
  ctx: CanvasRenderingContext2D,
  st: Station,
  inc: Incident | null,
  engine: BioRailEngine,
  locked: boolean
) {
  const left = st.x - st.w / 2;
  const top = st.y - st.h / 2;
  const depth = 9; // 2.5D vertical architectural plinth extrusion

  ctx.save();
  if (locked) {
    ctx.globalAlpha = 0.45;
  }

  // Animated proximity / active-action floor ring
  const dist = Math.hypot(engine.player.x - st.x, engine.player.y - st.y);
  const highlight =
    !locked &&
    (dist <= st.interactRadius ||
      (st.kind === 'sme_desk' && engine.player.carryingTickets.length > 0) ||
      (st.kind === 'espace_vert_hub' &&
        !engine.player.carryingBonDeCommande &&
        engine.incidents.some((i) => i.needsOrder)));

  if (highlight) {
    const pulseR = st.interactRadius * (0.72 + Math.sin(engine.clockTime * 5.5) * 0.04);
    ctx.fillStyle = `${st.color}18`;
    ctx.beginPath();
    ctx.arc(st.x, st.y + 4, pulseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = st.color;
    ctx.globalAlpha = locked ? 0.2 : 0.55;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(st.x, st.y + 4, pulseR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = locked ? 0.45 : 1;
  }

  // Soft cast drop shadow beneath the 2.5D plinth
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  roundRect(ctx, left + 4, top + depth + 5, st.w, st.h, 13);
  ctx.fill();

  // 2.5D Extruded front plinth wall (darker shaded base)
  const plinthColor =
    st.kind === 'garden_bed'
      ? '#451a03'
      : st.kind === 'sme_desk'
        ? '#020617'
        : st.kind === 'icpe_depot'
          ? '#111827'
          : '#94a3b8';
  ctx.fillStyle = plinthColor;
  roundRect(ctx, left, top + depth, st.w, st.h, 12);
  ctx.fill();

  // Top face of station with subtle vertical gradient
  const topGrad = ctx.createLinearGradient(0, top, 0, top + st.h);
  if (st.kind === 'garden_bed') {
    topGrad.addColorStop(0, '#5c4028');
    topGrad.addColorStop(1, '#3f2a1a');
  } else if (st.kind === 'sme_desk') {
    topGrad.addColorStop(0, '#1e293b');
    topGrad.addColorStop(1, '#0f172a');
  } else if (st.kind === 'icpe_depot') {
    topGrad.addColorStop(0, '#374151');
    topGrad.addColorStop(1, '#1f2937');
  } else {
    topGrad.addColorStop(0, '#ffffff');
    topGrad.addColorStop(1, '#f1f5f9');
  }
  ctx.fillStyle = topGrad;
  roundRect(ctx, left, top, st.w, st.h, 12);
  ctx.fill();

  // Top specular rim highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, left + 1, top + 1, st.w - 2, st.h - 2, 11);
  ctx.stroke();

  // Highlight Poste SME when carrying tickets, or Bureau Espace Vert when a Bon de Commande is needed
  const isSmeDropTarget = st.kind === 'sme_desk' && engine.player.carryingTickets.length > 0;
  const isEvOrderTarget =
    st.kind === 'espace_vert_hub' &&
    !engine.player.carryingBonDeCommande &&
    engine.incidents.some((i) => i.needsOrder);
  if (isSmeDropTarget || isEvOrderTarget) {
    const pulseRing = 0.55 + Math.sin(engine.clockTime * 7) * 0.45;
    ctx.strokeStyle = isSmeDropTarget
      ? `rgba(59, 130, 246, ${0.5 + pulseRing * 0.5})`
      : `rgba(22, 163, 74, ${0.5 + pulseRing * 0.5})`;
    ctx.lineWidth = 4.5;
    roundRect(ctx, left - 6, top - 6, st.w + 12, st.h + 12, 16);
    ctx.stroke();
  }

  // Crisp perimeter status border
  ctx.strokeStyle = inc
    ? inc.urgent
      ? '#e11d48'
      : SME_TARGETS[inc.target].color
    : isSmeDropTarget
      ? '#3b82f6'
      : isEvOrderTarget
        ? '#16a34a'
        : '#cbd5e1';
  ctx.lineWidth = inc || isSmeDropTarget || isEvOrderTarget ? 3.5 : 1.8;
  roundRect(ctx, left, top, st.w, st.h, 12);
  ctx.stroke();

  // Bespoke 2.5D illustrated station interior
  drawStationDetails(ctx, st, inc, engine);

  // Crisp architectural name plate nestled cleanly below the 2.5D plinth
  const plateW = Math.max(st.w * 1.02, 96);
  const plateY = top + st.h + depth + 4;
  ctx.fillStyle = '#09101d';
  roundRect(ctx, st.x - plateW / 2, plateY, plateW, 20, 6);
  ctx.fill();
  ctx.strokeStyle = inc ? SME_TARGETS[inc.target].color : 'rgba(148,163,184,0.42)';
  ctx.lineWidth = inc ? 1.5 : 1;
  roundRect(ctx, st.x - plateW / 2, plateY, plateW, 20, 6);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.shortName, st.x, plateY + 14);

  ctx.restore();
}

function drawStationDetails(
  ctx: CanvasRenderingContext2D,
  st: Station,
  inc: Incident | null,
  engine: BioRailEngine
) {
  const left = st.x - st.w / 2;
  const top = st.y - st.h / 2;

  switch (st.kind) {
    case 'waste_erp':
    case 'waste_ert': {
      // 4 3D color-coded recycling bins with lids, slots & glossy rims
      const bins = [
        { body: '#eab308', lid: '#fde047' },
        { body: '#2563eb', lid: '#60a5fa' },
        { body: '#059669', lid: '#34d399' },
        { body: '#78350f', lid: '#b45309' },
      ];
      const bw = (st.w - 22) / 4;
      bins.forEach((b, idx) => {
        const bx = left + 8 + idx * (bw + 2);
        const by = top + 10;
        const bh = st.h - 20;
        // Bin body
        ctx.fillStyle = b.body;
        roundRect(ctx, bx, by + 4, bw - 2, bh - 4, 4);
        ctx.fill();
        // Sloped top lid
        ctx.fillStyle = b.lid;
        roundRect(ctx, bx, by, bw - 2, 11, 3);
        ctx.fill();
        // Disposal slot
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        roundRect(ctx, bx + 3, by + 3, bw - 8, 4.5, 2);
        ctx.fill();
        // Recycling dot emblem
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(bx + (bw - 2) / 2, by + bh - 10, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'commerce_shop': {
      // Scalloped Parisian café awning with drop shadow
      const stripes = 6;
      const sw = (st.w - 12) / stripes;
      ctx.fillStyle = 'rgba(67, 20, 7, 0.22)';
      ctx.fillRect(left + 6, top + 24, st.w - 12, 6);
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ea580c' : '#fff7ed';
        ctx.fillRect(left + 6 + i * sw, top + 6, sw, 18);
        ctx.beginPath();
        ctx.arc(left + 6 + i * sw + sw / 2, top + 24, sw / 2, 0, Math.PI);
        ctx.fill();
      }
      // Espresso counter & warm display
      ctx.fillStyle = '#431407';
      roundRect(ctx, left + 10, top + 33, st.w - 20, 21, 5);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 8.8px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCATAIRES · CAFÉ', st.x, top + 46.5);
      break;
    }
    case 'sme_desk': {
      // 3 glowing curved glass monitors with animated live data wave bars
      const screens = [
        { label: 'IMPACT', color: '#10b981' },
        { label: 'HSE', color: '#f43f5e' },
        { label: 'MARGO', color: '#38bdf8' },
      ];
      screens.forEach((sc, idx) => {
        const sx = left + 9 + idx * 45;
        ctx.fillStyle = '#090f1d';
        roundRect(ctx, sx, top + 9, 41, 31, 5);
        ctx.fill();
        ctx.strokeStyle = sc.color;
        ctx.lineWidth = 1.6;
        roundRect(ctx, sx, top + 9, 41, 31, 5);
        ctx.stroke();

        // Animated mini telemetry bars on screen
        for (let b = 0; b < 4; b++) {
          const bh = 4 + Math.abs(Math.sin(engine.clockTime * 3 + idx * 2 + b)) * 7;
          ctx.fillStyle = `${sc.color}66`;
          ctx.fillRect(sx + 6 + b * 7.5, top + 36 - bh, 5, bh);
        }

        ctx.fillStyle = sc.color;
        ctx.font = '800 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(sc.label, sx + 20.5, top + 21);
      });

      const hasTickets = engine.player.carryingTickets.length > 0;
      ctx.fillStyle = hasTickets ? '#60a5fa' : '#94a3b8';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        hasTickets
          ? `SAISIR ${engine.player.carryingTickets.length} TICKET(S)`
          : 'TRAÇABILITÉ SME',
        st.x,
        top + 58
      );
      break;
    }
    case 'espace_vert_hub': {
      // Sloped glass greenhouse kiosk with potted saplings
      const ghGrad = ctx.createLinearGradient(left, top, left + st.w, top + st.h);
      ghGrad.addColorStop(0, '#dcfce7');
      ghGrad.addColorStop(1, '#bbf7d0');
      ctx.fillStyle = ghGrad;
      roundRect(ctx, left + 6, top + 6, st.w - 12, st.h - 12, 8);
      ctx.fill();
      // Glass roof mullions
      ctx.strokeStyle = 'rgba(21, 128, 61, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(st.x, top + 6);
      ctx.lineTo(st.x, top + st.h - 6);
      ctx.stroke();

      ctx.fillStyle = '#14532d';
      ctx.font = '800 10px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BON DE COMMANDE', st.x, top + 28);
      ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#15803d';
      ctx.fillText('Contrat Espace Vert', st.x, top + 44);
      break;
    }
    case 'garden_bed': {
      // Cedar wood rim + textured mulch + swaying multi-layered shrubs + wooden insect hotel
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 4;
      roundRect(ctx, left + 4, top + 4, st.w - 8, st.h - 8, 9);
      ctx.stroke();

      const bloom = Math.max(0.22, engine.stats.biodiversityLevel / 100);
      const shrubCount = 5;
      for (let i = 0; i < shrubCount; i++) {
        const gx = left + 22 + i * ((st.w - 44) / (shrubCount - 1));
        const gy = st.y + (i % 2 === 0 ? -5 : 6);
        const sway = Math.sin(engine.clockTime * 2.2 + i * 1.4) * 1.4;
        const r = 9 + bloom * 11;
        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.arc(gx + 2, gy + 3, r, 0, Math.PI * 2);
        ctx.fill();
        // Outer dark foliage
        ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
        ctx.beginPath();
        ctx.arc(gx + sway, gy, r, 0, Math.PI * 2);
        ctx.fill();
        // Inner bright foliage
        ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#4ade80';
        ctx.beginPath();
        ctx.arc(gx + sway - 2, gy - 2, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        // Blossoms
        if (bloom > 0.32) {
          ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb7185' : '#c084fc';
          ctx.beginPath();
          ctx.arc(gx + sway + 3, gy - 3, 3.2, 0, Math.PI * 2);
          ctx.fill();
          if (bloom > 0.6) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(gx + sway - 4, gy + 2, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Animated butterfly fluttering over blooming biodiversity
      if (bloom > 0.4) {
        const bx = st.x + Math.sin(engine.clockTime * 2.4) * 52;
        const by = st.y + Math.cos(engine.clockTime * 3.7) * 14;
        const flap = Math.abs(Math.sin(engine.clockTime * 16)) * 3 + 1.5;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(bx - 3, by, flap, 2.5, 0.3, 0, Math.PI * 2);
        ctx.ellipse(bx + 3, by, flap, 2.5, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'icpe_depot': {
      // Galvanized yellow retention bund + 3 beveled industrial drums + rotating crimson strobe on alert
      ctx.fillStyle = '#eab308';
      roundRect(ctx, left + 7, top + 9, st.w - 14, st.h - 18, 6);
      ctx.fill();
      // Grating stripes
      ctx.strokeStyle = 'rgba(15,23,42,0.2)';
      ctx.lineWidth = 1;
      for (let gx = left + 14; gx < left + st.w - 10; gx += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, top + 10);
        ctx.lineTo(gx, top + st.h - 10);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const dx = left + 26 + i * 31;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(dx, st.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(dx - 1, st.y - 1, 9, 0, Math.PI * 2);
        ctx.fill();
        // Hazard diamond center
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.moveTo(dx, st.y - 5);
        ctx.lineTo(dx + 5, st.y);
        ctx.lineTo(dx, st.y + 5);
        ctx.lineTo(dx - 5, st.y);
        ctx.closePath();
        ctx.fill();
      }
      // Rotating crimson strobe beam when ICPE incident is active!
      if (inc) {
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(engine.clockTime * 6);
        const strobe = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
        strobe.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
        strobe.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = strobe;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 58, -0.45, 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'energy_panel': {
      const eGrad = ctx.createLinearGradient(left, top, left, top + st.h);
      eGrad.addColorStop(0, '#fef3c7');
      eGrad.addColorStop(1, '#fde68a');
      ctx.fillStyle = eGrad;
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      // Status LEDs
      ctx.fillStyle = inc ? '#ef4444' : '#10b981';
      ctx.beginPath();
      ctx.arc(left + 16, top + 16, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Bolt emblem
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(st.x + 3, top + 13);
      ctx.lineTo(st.x - 10, st.y + 2);
      ctx.lineTo(st.x - 1, st.y + 2);
      ctx.lineTo(st.x - 5, top + st.h - 13);
      ctx.lineTo(st.x + 11, st.y - 2);
      ctx.lineTo(st.x + 1, st.y - 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'water_point': {
      const wGrad = ctx.createLinearGradient(left, top, left, top + st.h);
      wGrad.addColorStop(0, '#e0f2fe');
      wGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = wGrad;
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      // Animated ripple ring inside basin
      const rip = ((engine.clockTime * 12) % 14) + 5;
      ctx.strokeStyle = 'rgba(8, 145, 178, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(st.x, st.y + 2, rip, 0, Math.PI * 2);
      ctx.stroke();
      // Droplet icon
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(st.x, top + 14);
      ctx.quadraticCurveTo(st.x + 13, st.y + 4, st.x, top + st.h - 13);
      ctx.quadraticCurveTo(st.x - 13, st.y + 4, st.x, top + 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(st.x - 3, st.y + 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cleanliness_zone': {
      ctx.fillStyle = '#fdf2f8';
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      ctx.fillStyle = '#db2777';
      ctx.font = '800 10px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PROPRETÉ', st.x, st.y + 4);
      // Sparkling clean stars
      const sp = 0.55 + Math.sin(engine.clockTime * 5) * 0.45;
      ctx.fillStyle = `rgba(236, 72, 153, ${sp})`;
      ctx.beginPath();
      ctx.arc(left + 18, top + 16, 2.5, 0, Math.PI * 2);
      ctx.arc(left + st.w - 18, top + st.h - 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mobility_hub': {
      const mGrad = ctx.createLinearGradient(left, top, left, top + st.h);
      mGrad.addColorStop(0, '#e0f2fe');
      mGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = mGrad;
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      // Stylized bicycle frame under translucent shelter
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(st.x - 16, st.y + 5, 9, 0, Math.PI * 2);
      ctx.arc(st.x + 16, st.y + 5, 9, 0, Math.PI * 2);
      ctx.moveTo(st.x - 16, st.y + 5);
      ctx.lineTo(st.x - 2, st.y - 8);
      ctx.lineTo(st.x + 16, st.y + 5);
      ctx.stroke();
      // Shelter skylight bar
      ctx.fillStyle = 'rgba(2, 132, 199, 0.25)';
      ctx.fillRect(left + 10, top + 9, st.w - 20, 6);
      break;
    }
    case 'materials_bay': {
      ctx.fillStyle = '#fef3c7';
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      // Stacked strapped timber & steel reuse beams
      ctx.fillStyle = '#92400e';
      roundRect(ctx, left + 15, top + 14, st.w - 30, 9, 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      roundRect(ctx, left + 19, top + 26, st.w - 38, 9, 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      roundRect(ctx, left + 15, top + 38, st.w - 30, 9, 2);
      ctx.fill();
      // Steel tie straps
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(st.x - 18, top + 14, 3, 33);
      ctx.fillRect(st.x + 15, top + 14, 3, 33);
      break;
    }
    case 'meeting_room': {
      ctx.fillStyle = '#eef2ff';
      roundRect(ctx, left + 7, top + 7, st.w - 14, st.h - 14, 7);
      ctx.fill();
      // Oak conference oval table + 6 chairs
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, 28, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#818cf8';
      ctx.beginPath();
      ctx.ellipse(st.x, st.y - 2, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#312e81';
      for (let a = 0; a < 6; a++) {
        const ang = (Math.PI * 2 * a) / 6;
        ctx.beginPath();
        ctx.arc(st.x + Math.cos(ang) * 36, st.y + Math.sin(ang) * 19, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

function drawErtBarrier(ctx: CanvasRenderingContext2D, progress: number, clock: number) {
  ctx.save();
  const alpha = 1 - progress;
  ctx.globalAlpha = alpha;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.fillRect(ERT_DIVIDER_X, 180, WORLD_WIDTH - ERT_DIVIDER_X, WORLD_HEIGHT - 180);

  // Motorized sliding steel caution gate
  const slideY = progress * 340;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ERT_DIVIDER_X - 8, 180, 16, WORLD_HEIGHT - 180);
  ctx.clip();
  for (let y = 160 - slideY; y < WORLD_HEIGHT + 40; y += 26) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ERT_DIVIDER_X - 7, y, 14, 13);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ERT_DIVIDER_X - 7, y + 13, 14, 13);
  }
  ctx.restore();

  // Flashing amber gate beacons
  const flash = 0.45 + Math.abs(Math.sin(clock * 4)) * 0.55;
  for (const by of [215, 675]) {
    ctx.fillStyle = `rgba(250, 204, 21, ${flash * 0.45})`;
    ctx.beginPath();
    ctx.arc(ERT_DIVIDER_X, by, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(ERT_DIVIDER_X, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Architectural sign in center of locked ERT zone
  const cx = ERT_DIVIDER_X + (WORLD_WIDTH - ERT_DIVIDER_X) / 2;
  const cy = 432 + Math.sin(clock * 2) * 2.5;
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, cx - 156, cy - 42, 312, 84, 12);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 156, cy - 42, 312, 84, 12);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONE ERT · DÉPLOIEMENT ACTE 2', cx, cy - 10);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Évaluation environnementale, ICPE &', cx, cy + 12);
  ctx.fillText('nouveaux porteurs d’engagements', cx, cy + 28);

  ctx.restore();
}

function drawActorNpc(ctx: CanvasRenderingContext2D, npc: ActorNpc, clock: number) {
  const bob = Math.sin(npc.bobPhase) * 2;
  ctx.save();
  ctx.translate(npc.x, npc.y + bob);

  // Soft oval shadow
  ctx.fillStyle = 'rgba(15,23,42,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 15 - bob, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, -6, 6, 4.5, 8, 2);
  ctx.fill();
  roundRect(ctx, 1.5, 6, 4.5, 8, 2);
  ctx.fill();

  // Shaded torso
  ctx.fillStyle = npc.color;
  roundRect(ctx, -10, -5, 20, 15, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -8, -4, 16, 4, 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#fcd9b6';
  ctx.beginPath();
  ctx.arc(0, -11, 8.2, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Cap
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -13, 8.4, Math.PI, Math.PI * 2);
  ctx.fill();

  // Briefed emerald halo
  if (clock < npc.briefedUntil) {
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sensitization callout bubble
  if (npc.needsBriefing) {
    const floatY = -36 + Math.sin(clock * 6) * 3;
    ctx.fillStyle = '#4f46e5';
    roundRect(ctx, -45, floatY - 12, 90, 22, 11);
    ctx.fill();
    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 1.5;
    roundRect(ctx, -45, floatY - 12, 90, 22, 11);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sensibiliser !', 0, floatY + 2);
  }

  ctx.restore();
}

function drawLilian(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  const p = engine.player;

  // Draw glowing emerald sprint afterimage ghosts
  for (const ghost of engine.dashGhosts) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.45;
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y - 2, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const isMoving = Math.hypot(p.vx, p.vy) > 12;
  const bob = isMoving ? Math.sin(p.walkCycle) * 2.6 : Math.sin(engine.clockTime * 3) * 0.9;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Dash speed ring
  if (p.dashTimer > 0) {
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 2, 25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 15, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated sneakers & navy trousers
  const stride = isMoving ? Math.sin(p.walkCycle) * 5.5 : 0;
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, -7.5, 6 + stride * 0.4, 5.5, 11, 2.5);
  ctx.fill();
  roundRect(ctx, 2, 6 - stride * 0.4, 5.5, 11, 2.5);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-7.5, 15 + stride * 0.4, 5.5, 2.5);
  ctx.fillRect(2, 15 - stride * 0.4, 5.5, 2.5);

  ctx.translate(0, bob);

  // Swinging arms
  const armSwing = isMoving ? Math.sin(p.walkCycle) * 3.5 : 0;
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, -16, -6 - armSwing * 0.5, 5, 13, 2.5);
  ctx.fill();
  roundRect(ctx, 11, -6 + armSwing * 0.5, 5, 13, 2.5);
  ctx.fill();

  // High-vis SNCF Eco safety vest with reflective bands, collar & crisp ink outline
  const vestGrad = ctx.createLinearGradient(0, -9, 0, 12);
  vestGrad.addColorStop(0, '#34d399');
  vestGrad.addColorStop(1, '#059669');
  ctx.fillStyle = vestGrad;
  roundRect(ctx, -12.5, -8.5, 25, 20, 7);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -12.5, -8.5, 25, 20, 7);
  ctx.stroke();
  // Reflective silver stripes
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(-11, -1, 22, 3);
  ctx.fillRect(-11, 5.5, 22, 3);
  // Center zip line
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(-0.8, -8, 1.6, 19);

  // Glowing SME Tablet in right hand
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, 10, -4 + armSwing * 0.4, 9, 12, 2.5);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(11.5, -2.5 + armSwing * 0.4, 6, 9);

  // Head (Lilian, 25 ans — métisse & chauve) with warm gradient & crisp ink contour
  const headGrad = ctx.createRadialGradient(-2.5, -20, 1.5, 0, -16, 11);
  headGrad.addColorStop(0, '#cf9464');
  headGrad.addColorStop(0.65, '#b87a4b');
  headGrad.addColorStop(1, '#965d34');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle bald crown shine
  ctx.fillStyle = 'rgba(255, 242, 224, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-3, -21, 3.8, 1.8, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Directional expressive eyes
  const ex = p.facingX * 2.5;
  const ey = Math.max(-1, p.facingY * 1.5);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-3.2 + ex, -15 + ey, 1.5, 0, Math.PI * 2);
  ctx.arc(3.2 + ex, -15 + ey, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp name badge pill below Lilian
  ctx.fillStyle = 'rgba(11, 18, 30, 0.9)';
  roundRect(ctx, -27, 21 - bob, 54, 15, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, -27, 21 - bob, 54, 15, 5);
  ctx.stroke();
  ctx.fillStyle = '#6ee7b7';
  ctx.font = '800 9px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LILIAN', 0, 31.5 - bob);

  // Floating carried badges above head
  let stackY = -36;
  if (p.carryingBonDeCommande) {
    ctx.fillStyle = '#15803d';
    roundRect(ctx, -44, stackY - 12, 88, 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.2;
    roundRect(ctx, -44, stackY - 12, 88, 18, 9);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.fillText('BON ESP. VERT', 0, stackY);
    stackY -= 22;
  }

  if (p.carryingTickets.length > 0) {
    ctx.fillStyle = '#1d4ed8';
    roundRect(ctx, -38, stackY - 12, 76, 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.2;
    roundRect(ctx, -38, stackY - 12, 76, 18, 9);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.fillText(`SME ×${p.carryingTickets.length}`, 0, stackY);
  }

  ctx.restore();
}

function drawIncidentBeacon(
  ctx: CanvasRenderingContext2D,
  st: Station,
  inc: Incident,
  engine: BioRailEngine
) {
  const def = SME_TARGETS[inc.target];
  const ratio = Math.max(0, inc.timeLeft / inc.maxTime);
  const bx = st.x;
  const by = st.y - st.h / 2 - 20;
  const urgentPulse = inc.urgent || inc.timeLeft < 6;
  const scale = urgentPulse ? 1 + Math.sin(engine.clockTime * 10) * 0.07 : 1;

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  const pillW = 152;
  const pillH = 26;

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  roundRect(ctx, -pillW / 2 + 2, -pillH / 2 - 11, pillW, pillH, 9);
  ctx.fill();

  // Pill body
  ctx.fillStyle = urgentPulse ? '#9f1239' : '#0f172a';
  roundRect(ctx, -pillW / 2, -pillH / 2 - 14, pillW, pillH, 9);
  ctx.fill();
  ctx.strokeStyle = urgentPulse ? '#fb7185' : def.color;
  ctx.lineWidth = 2;
  roundRect(ctx, -pillW / 2, -pillH / 2 - 14, pillW, pillH, 9);
  ctx.stroke();

  // Radial countdown dial
  const cx = -pillW / 2 + 14;
  const cy = -14;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ratio < 0.3 ? '#fb7185' : def.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 7.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  const label =
    inc.needsOrder && !engine.player.carryingBonDeCommande
      ? 'Bon de Commande req.'
      : inc.actionLabel;
  ctx.fillText(label, cx + 14, cy + 3.5);

  ctx.restore();

  // Active work progress bar on station
  if (inc.progress > 0.01) {
    const barW = 90;
    const barH = 10;
    const px = st.x - barW / 2;
    const py = st.y - 4;
    ctx.fillStyle = 'rgba(11, 18, 30, 0.92)';
    roundRect(ctx, px - 2, py - 2, barW + 4, barH + 4, 6);
    ctx.fill();
    ctx.fillStyle = '#10b981';
    roundRect(ctx, px, py, barW * Math.min(1, inc.progress), barH, 4);
    ctx.fill();
  }
}

/** Draw directional edge radar arrows for off-screen incidents (essential for mobile zoom!) */
function drawOffscreenRadarArrows(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  const { x: camX, y: camY, zoom, viewportW, viewportH } = engine.camera;
  const margin = 28;

  const pointsOfInterest: Array<{ x: number; y: number; color: string; urgent: boolean; label: string }> = [];

  for (const inc of engine.incidents) {
    const st = engine.stations.find((s) => s.id === inc.stationId);
    if (!st) continue;
    pointsOfInterest.push({
      x: st.x,
      y: st.y,
      color: inc.urgent || inc.timeLeft < 6 ? '#e11d48' : SME_TARGETS[inc.target].color,
      urgent: inc.urgent || inc.timeLeft < 6,
      label: SME_TARGETS[inc.target].shortLabel,
    });
  }

  // Also point to Poste SME if bag is full and off-screen
  if (engine.player.carryingTickets.length >= engine.player.maxTickets) {
    const desk = engine.stations.find((s) => s.kind === 'sme_desk');
    if (desk) {
      pointsOfInterest.push({
        x: desk.x,
        y: desk.y,
        color: '#2563eb',
        urgent: false,
        label: 'Poste SME',
      });
    }
  }

  for (const poi of pointsOfInterest) {
    const sx = (poi.x - camX) * zoom + viewportW / 2;
    const sy = (poi.y - camY) * zoom + viewportH / 2;

    if (sx > 18 && sx < viewportW - 18 && sy > 18 && sy < viewportH - 18) {
      continue; // Already visible on screen
    }

    const angle = Math.atan2(sy - viewportH / 2, sx - viewportW / 2);
    const halfW = viewportW / 2 - margin;
    const halfH = viewportH / 2 - margin;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tx = cos !== 0 ? halfW / Math.abs(cos) : Infinity;
    const ty = sin !== 0 ? halfH / Math.abs(sin) : Infinity;
    const t = Math.min(tx, ty);
    const ex = viewportW / 2 + cos * t;
    const ey = viewportH / 2 + sin * t;

    const pulse = poi.urgent ? 1 + Math.sin(engine.clockTime * 11) * 0.14 : 1;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(pulse, pulse);

    // Badge circle
    ctx.fillStyle = poi.color;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Directional chevron arrow
    ctx.rotate(angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  for (const pt of engine.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'leaf') {
      ctx.fillStyle = pt.color;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 6);
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * 1.35, pt.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'steam') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'water') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: BioRailEngine) {
  for (const ft of engine.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    ctx.font = '800 14.5px "Space Grotesk", sans-serif';
    ctx.strokeStyle = 'rgba(11, 18, 30, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);

    if (ft.subtext) {
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.strokeText(ft.subtext, ft.x, ft.y + 15);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(ft.subtext, ft.x, ft.y + 15);
    }
    ctx.restore();
  }
}
