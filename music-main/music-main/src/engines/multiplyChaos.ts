import { arenaAudio } from '../audio/arenaAudio';
import { MultiplyConfig } from '../types/arena';

interface ChaosBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  passedGates: Set<string>;
}

interface Peg {
  x: number;
  y: number;
  r: number;
  flash: number;
}

interface MultiplyGate {
  id: string;
  y: number;
  baseX: number;
  x: number;
  width: number;
  amp: number;
  speed: number;
  phase: number;
  mult: number;
  color: string;
  flash: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export interface MultiplyState {
  width: number;
  height: number;
  balls: ChaosBall[];
  pegs: Peg[];
  gates: MultiplyGate[];
  texts: FloatText[];
  spawnerX: number;
  spawnerPhase: number;
  dropTimer: number;
  bossHp: number;
  bossMaxHp: number;
  bossFlash: number;
  totalSpawned: number;
  victory: boolean;
}

const BALL_COLORS = ['#F59E0B', '#38BDF8', '#FB7185', '#34D399', '#A78BFA', '#FBBF24'];
const MAX_CHAOS_BALLS = 380;

export function createMultiplyState(width: number, height: number, cfg: MultiplyConfig): MultiplyState {
  const pegs: Peg[] = [];
  const startY = 185;
  const endY = height - 210;
  const rows = cfg.pegDensity === 'dense' ? 7 : 5;
  const rowStep = (endY - startY) / rows;

  for (let r = 0; r < rows; r += 1) {
    // Leave clean lanes for multiplier gates on row 1 and row 4
    if (r === 1 || r === 4) continue;
    const cols = r % 2 === 0 ? 7 : 6;
    const margin = 52;
    const span = width - margin * 2;
    for (let c = 0; c < cols; c += 1) {
      const px = margin + (c + (r % 2 === 0 ? 0 : 0.5)) * (span / (cols - (r % 2 === 0 ? 1 : 0)));
      const py = startY + r * rowStep;
      pegs.push({ x: px, y: py, r: 7, flash: 0 });
    }
  }

  const gates: MultiplyGate[] = [
    {
      id: 'g1',
      y: startY + rowStep * 1.1,
      baseX: width * 0.5,
      x: width * 0.5,
      width: 112,
      amp: width * 0.28,
      speed: 1.5,
      phase: 0,
      mult: cfg.gatePower === 'insane' ? 3 : 2,
      color: '#38BDF8',
      flash: 0,
    },
    {
      id: 'g2',
      y: startY + rowStep * 4.0,
      baseX: width * 0.5,
      x: width * 0.5,
      width: 124,
      amp: width * 0.3,
      speed: -1.8,
      phase: 1.8,
      mult: cfg.gatePower === 'insane' ? 4 : 2,
      color: '#F59E0B',
      flash: 0,
    },
  ];

  return {
    width,
    height,
    balls: [
      {
        x: width * 0.5,
        y: 118,
        vx: (Math.random() - 0.5) * 40,
        vy: 20,
        r: 7,
        color: '#F59E0B',
        passedGates: new Set(),
      },
    ],
    pegs,
    gates,
    texts: [],
    spawnerX: width * 0.5,
    spawnerPhase: 0,
    dropTimer: 0,
    bossHp: cfg.bossHp,
    bossMaxHp: cfg.bossHp,
    bossFlash: 0,
    totalSpawned: 1,
    victory: false,
  };
}

export function dropMultiplyBall(state: MultiplyState, x: number, y: number): void {
  if (state.balls.length >= MAX_CHAOS_BALLS) return;
  state.balls.push({
    x,
    y,
    vx: (Math.random() - 0.5) * 65,
    vy: 30,
    r: 6.8,
    color: BALL_COLORS[state.totalSpawned % BALL_COLORS.length],
    passedGates: new Set(),
  });
  state.totalSpawned += 1;
}

export function stepMultiplyChaos(state: MultiplyState, cfg: MultiplyConfig, rawDt: number): void {
  const dt = Math.min(0.03, rawDt);

  state.spawnerPhase += dt * 1.4;
  state.spawnerX = state.width * 0.5 + Math.sin(state.spawnerPhase) * (state.width * 0.32);
  state.bossFlash = Math.max(0, state.bossFlash - dt * 5);

  for (const p of state.pegs) p.flash = Math.max(0, p.flash - dt * 4);
  for (const g of state.gates) {
    g.phase += g.speed * dt;
    g.x = g.baseX + Math.sin(g.phase) * g.amp;
    g.flash = Math.max(0, g.flash - dt * 4);
  }

  for (let i = state.texts.length - 1; i >= 0; i -= 1) {
    state.texts[i].life -= dt;
    state.texts[i].y -= 38 * dt;
    if (state.texts[i].life <= 0) state.texts.splice(i, 1);
  }

  if (!state.victory && cfg.autoDropRate > 0) {
    state.dropTimer += dt;
    const interval = 1 / cfg.autoDropRate;
    while (state.dropTimer >= interval) {
      state.dropTimer -= interval;
      dropMultiplyBall(state, state.spawnerX, 118);
    }
  }

  const gravity = cfg.gravity * 780;
  const bossY = state.height - 86;
  const bossR = 46;
  const bossX = state.width * 0.5;
  const spawned: ChaosBall[] = [];

  for (let i = state.balls.length - 1; i >= 0; i -= 1) {
    const b = state.balls[i];
    const prevY = b.y;
    b.vy += gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Side bounds
    if (b.x - b.r < 14) {
      b.x = 14 + b.r;
      b.vx = Math.abs(b.vx) * 0.85;
    } else if (b.x + b.r > state.width - 14) {
      b.x = state.width - 14 - b.r;
      b.vx = -Math.abs(b.vx) * 0.85;
    }

    // Peg collisions
    for (const p of state.pegs) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const minD = b.r + p.r;
      const dSq = dx * dx + dy * dy;
      if (dSq < minD * minD && dSq > 0.01) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const ny = dy / d;
        b.x = p.x + nx * minD;
        b.y = p.y + ny * minD;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.72 * vn * nx;
          b.vy -= 1.72 * vn * ny;
          p.flash = 1;
          arenaAudio.playBounceStep(Math.floor(Math.random() * 10));
        }
      }
    }

    // Gate pass-through multiplication
    for (const gate of state.gates) {
      if (!b.passedGates.has(gate.id)) {
        const crossed = (prevY <= gate.y && b.y >= gate.y) || Math.abs(b.y - gate.y) < 10;
        if (crossed && Math.abs(b.x - gate.x) <= gate.width * 0.5) {
          b.passedGates.add(gate.id);
          gate.flash = 1;
          const extra = gate.mult - 1;
          for (let k = 0; k < extra; k += 1) {
            if (state.balls.length + spawned.length >= MAX_CHAOS_BALLS) break;
            const cloneSet = new Set(b.passedGates);
            spawned.push({
              x: b.x + (k - extra * 0.5) * 8,
              y: b.y,
              vx: b.vx + (Math.random() - 0.5) * 140,
              vy: Math.max(40, b.vy * 0.9),
              r: b.r,
              color: BALL_COLORS[(state.totalSpawned + k) % BALL_COLORS.length],
              passedGates: cloneSet,
            });
            state.totalSpawned += 1;
          }
          arenaAudio.playGateMultiply();
        }
      }
    }

    // Boss core impact
    if (!state.victory) {
      const dx = b.x - bossX;
      const dy = b.y - bossY;
      if (dx * dx + dy * dy < (bossR + b.r) ** 2) {
        state.bossHp = Math.max(0, state.bossHp - 1);
        state.bossFlash = 1;
        state.texts.push({
          x: b.x + (Math.random() - 0.5) * 24,
          y: bossY - bossR - 6,
          text: '-1',
          life: 0.45,
          color: b.color,
        });
        state.balls.splice(i, 1);
        arenaAudio.playCapturePop(state.bossHp % 6);

        if (state.bossHp <= 0) {
          state.victory = true;
          arenaAudio.playVictory();
        }
        continue;
      }
    }

    if (b.y > state.height + 24) {
      state.balls.splice(i, 1);
    }
  }

  for (const nb of spawned) state.balls.push(nb);
}

export function renderMultiplyChaos(ctx: CanvasRenderingContext2D, state: MultiplyState): void {
  // Spawner indicator
  ctx.save();
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(state.spawnerX, 114, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(state.spawnerX, 114, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Multiplier gates
  for (const g of state.gates) {
    ctx.save();
    ctx.fillStyle = g.flash > 0.2 ? 'rgba(255,255,255,0.28)' : `${g.color}26`;
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(g.x - g.width * 0.5, g.y - 14, g.width, 28, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${g.mult} 分裂门`, g.x, g.y);
    ctx.restore();
  }

  // Pegs
  for (const p of state.pegs) {
    ctx.fillStyle = p.flash > 0.15 ? '#FDE68A' : '#475569';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + p.flash * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Balls
  for (const b of state.balls) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boss Core
  const bossX = state.width * 0.5;
  const bossY = state.height - 86;
  const bossR = 46;
  const hpRatio = state.bossHp / Math.max(1, state.bossMaxHp);

  if (!state.victory) {
    ctx.save();
    ctx.fillStyle = state.bossFlash > 0.2 ? 'rgba(251, 113, 133, 0.45)' : 'rgba(251, 113, 133, 0.16)';
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(bossX, bossY, bossR + state.bossFlash * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFF1F2';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HP ${state.bossHp}`, bossX, bossY);

    // HP Bar
    const bw = state.width - 80;
    const bx = 40;
    const by = state.height - 24;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(0, bw * hpRatio), 10, 5);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 11, 15, 0.8)';
    ctx.fillRect(24, state.height * 0.42, state.width - 48, 108);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, state.height * 0.42, state.width - 48, 108);

    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 24px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💥 能量核心已击碎！', bossX, state.height * 0.42 + 44);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(`累计裂变能量球 ${state.totalSpawned} 颗`, bossX, state.height * 0.42 + 76);
    ctx.restore();
  }

  // Floating hits
  for (const t of state.texts) {
    ctx.globalAlpha = Math.max(0, t.life * 2);
    ctx.fillStyle = t.color;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  // Live counter top-right inside frame
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`在场 ${state.balls.length} 球 · 累计 ${state.totalSpawned}`, state.width - 20, 96);
}
