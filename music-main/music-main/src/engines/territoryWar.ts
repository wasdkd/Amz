import { arenaAudio } from '../audio/arenaAudio';
import { FighterConfig, TerritoryConfig } from '../types/arena';

interface TerritoryOrb {
  teamIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  isClone: boolean;
  ttl: number;
  boostTimer: number;
}

interface PowerPickup {
  x: number;
  y: number;
  kind: 'bomb' | 'clone' | 'speed';
  pulse: number;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface TerritoryState {
  width: number;
  height: number;
  cols: number;
  rows: number;
  grid: Int8Array;
  cellFlash: Float32Array;
  fighters: FighterConfig[];
  orbs: TerritoryOrb[];
  pickups: PowerPickup[];
  particles: PopParticle[];
  counts: number[];
  timeLeft: number;
  winnerIndex: number | null;
  pickupTimer: number;
  boardRect: { x: number; y: number; w: number; h: number; cellW: number; cellH: number };
}

export function createTerritoryState(width: number, height: number, cfg: TerritoryConfig): TerritoryState {
  const topOffset = 148;
  const bottomPad = 24;
  const sidePad = 20;
  const boardW = width - sidePad * 2;
  const boardH = height - topOffset - bottomPad;

  const cols = cfg.gridCols;
  const rows = cfg.gridRows;
  const cellW = boardW / cols;
  const cellH = boardH / rows;

  const grid = new Int8Array(cols * rows);
  grid.fill(-1);
  const cellFlash = new Float32Array(cols * rows);

  const fighters = cfg.fighters.slice(0, 6);
  const count = fighters.length;
  const orbs: TerritoryOrb[] = [];

  // Divide board cleanly into starting territory patches & spawn orbs
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      // Voronoi-style initial territory sectors around spawn anchors
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const ax = cols * 0.5 + Math.cos(angle) * cols * 0.34;
        const ay = rows * 0.5 + Math.sin(angle) * rows * 0.34;
        const d = (c - ax) ** 2 + (r - ay) ** 2;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      grid[r * cols + c] = bestIdx;
    }
  }

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const ox = sidePad + boardW * 0.5 + Math.cos(angle) * boardW * 0.3;
    const oy = topOffset + boardH * 0.5 + Math.sin(angle) * boardH * 0.3;
    const moveAng = angle + Math.PI + (Math.random() - 0.5) * 0.9;
    const spd = cfg.orbSpeed * 280;
    orbs.push({
      teamIndex: i,
      x: ox,
      y: oy,
      vx: Math.cos(moveAng) * spd,
      vy: Math.sin(moveAng) * spd,
      r: cfg.orbSize,
      isClone: false,
      ttl: 9999,
      boostTimer: 0,
    });
  }

  const counts = new Array(count).fill(0);
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] >= 0) counts[grid[i]] += 1;
  }

  return {
    width,
    height,
    cols,
    rows,
    grid,
    cellFlash,
    fighters,
    orbs,
    pickups: [],
    particles: [],
    counts,
    timeLeft: cfg.matchSeconds,
    winnerIndex: null,
    pickupTimer: 2.2,
    boardRect: { x: sidePad, y: topOffset, w: boardW, h: boardH, cellW, cellH },
  };
}

function paintCell(state: TerritoryState, c: number, r: number, teamIndex: number, playAudio: boolean) {
  if (c < 0 || c >= state.cols || r < 0 || r >= state.rows) return;
  const idx = r * state.cols + c;
  const prev = state.grid[idx];
  if (prev !== teamIndex) {
    if (prev >= 0) state.counts[prev] = Math.max(0, state.counts[prev] - 1);
    state.counts[teamIndex] += 1;
    state.grid[idx] = teamIndex;
    state.cellFlash[idx] = 1.0;
    if (playAudio) arenaAudio.playCapturePop(teamIndex);
  }
}

export function stepTerritoryWar(state: TerritoryState, cfg: TerritoryConfig, rawDt: number): void {
  const dt = Math.min(0.03, rawDt);

  // Decay flashes
  for (let i = 0; i < state.cellFlash.length; i += 1) {
    if (state.cellFlash[i] > 0) state.cellFlash[i] = Math.max(0, state.cellFlash[i] - dt * 3.5);
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
    else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  if (state.winnerIndex !== null) return;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const { x: bx, y: by, w: bw, h: bh, cellW, cellH } = state.boardRect;

  // Spawn chaos powerups
  if (cfg.chaosBoosters) {
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0 && state.pickups.length < 4) {
      state.pickupTimer = 2.8 + Math.random() * 1.5;
      const kinds: PowerPickup['kind'][] = ['bomb', 'clone', 'speed'];
      state.pickups.push({
        x: bx + 40 + Math.random() * (bw - 80),
        y: by + 40 + Math.random() * (bh - 80),
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        pulse: 0,
      });
    }
  }

  for (const p of state.pickups) p.pulse += dt * 4;

  const newClones: TerritoryOrb[] = [];

  for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
    const o = state.orbs[i];
    if (o.isClone) {
      o.ttl -= dt;
      if (o.ttl <= 0) {
        state.orbs.splice(i, 1);
        continue;
      }
    }
    o.boostTimer = Math.max(0, o.boostTimer - dt);
    const mult = o.boostTimer > 0 ? 1.55 : 1.0;

    o.x += o.vx * mult * dt;
    o.y += o.vy * mult * dt;

    // Slight jitter so orbs never get stuck in boring loops
    if (o.x - o.r < bx) {
      o.x = bx + o.r;
      o.vx = Math.abs(o.vx);
      o.vy += (Math.random() - 0.5) * 45;
    } else if (o.x + o.r > bx + bw) {
      o.x = bx + bw - o.r;
      o.vx = -Math.abs(o.vx);
      o.vy += (Math.random() - 0.5) * 45;
    }
    if (o.y - o.r < by) {
      o.y = by + o.r;
      o.vy = Math.abs(o.vy);
      o.vx += (Math.random() - 0.5) * 45;
    } else if (o.y + o.r > by + bh) {
      o.y = by + bh - o.r;
      o.vy = -Math.abs(o.vy);
      o.vx += (Math.random() - 0.5) * 45;
    }

    // Normalize orb speed cleanly
    const targetSpd = cfg.orbSpeed * 285;
    const curSpd = Math.hypot(o.vx, o.vy) || 1;
    o.vx = (o.vx / curSpd) * targetSpd;
    o.vy = (o.vy / curSpd) * targetSpd;

    // Paint touched grid cells
    const gc = Math.floor((o.x - bx) / cellW);
    const gr = Math.floor((o.y - by) / cellH);
    const brush = o.r > 18 ? 1 : 0;
    for (let dc = -brush; dc <= brush; dc += 1) {
      for (let dr = -brush; dr <= brush; dr += 1) {
        paintCell(state, gc + dc, gr + dr, o.teamIndex, dc === 0 && dr === 0);
      }
    }

    // Check pickups
    for (let pk = state.pickups.length - 1; pk >= 0; pk -= 1) {
      const pu = state.pickups[pk];
      if (Math.hypot(o.x - pu.x, o.y - pu.y) < o.r + 16) {
        const col = state.fighters[o.teamIndex]?.color ?? '#F59E0B';
        if (pu.kind === 'bomb') {
          const pc = Math.floor((pu.x - bx) / cellW);
          const pr = Math.floor((pu.y - by) / cellH);
          for (let dc = -2; dc <= 2; dc += 1) {
            for (let dr = -2; dr <= 2; dr += 1) {
              paintCell(state, pc + dc, pr + dr, o.teamIndex, false);
            }
          }
          arenaAudio.playRingBreak(o.teamIndex);
        } else if (pu.kind === 'clone' && state.orbs.length + newClones.length < 18) {
          newClones.push({
            teamIndex: o.teamIndex,
            x: pu.x,
            y: pu.y,
            vx: -o.vx,
            vy: o.vy,
            r: Math.max(11, o.r * 0.72),
            isClone: true,
            ttl: 6.5,
            boostTimer: 0,
          });
          arenaAudio.playGateMultiply();
        } else {
          o.boostTimer = 4.0;
          arenaAudio.playGateMultiply();
        }
        for (let k = 0; k < 14; k += 1) {
          const a = (k / 14) * Math.PI * 2;
          state.particles.push({
            x: pu.x,
            y: pu.y,
            vx: Math.cos(a) * 150,
            vy: Math.sin(a) * 150,
            life: 0.35,
            maxLife: 0.35,
            color: col,
          });
        }
        state.pickups.splice(pk, 1);
      }
    }
  }

  for (const cl of newClones) state.orbs.push(cl);

  // Orb-to-orb collisions
  for (let i = 0; i < state.orbs.length; i += 1) {
    for (let j = i + 1; j < state.orbs.length; j += 1) {
      const a = state.orbs[i];
      const b = state.orbs[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.r + b.r;
      const dSq = dx * dx + dy * dy;
      if (dSq < minDist * minDist && dSq > 0.01) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const ny = dy / d;
        const ov = (minDist - d) * 0.5;
        a.x -= nx * ov;
        a.y -= ny * ov;
        b.x += nx * ov;
        b.y += ny * ov;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          a.vx += vn * nx;
          a.vy += vn * ny;
          b.vx -= vn * nx;
          b.vy -= vn * ny;
        }
      }
    }
  }

  // Check victory by domination or timeout
  const totalCells = state.cols * state.rows;
  let maxTeam = 0;
  let maxVal = -1;
  for (let i = 0; i < state.counts.length; i += 1) {
    if (state.counts[i] > maxVal) {
      maxVal = state.counts[i];
      maxTeam = i;
    }
  }

  if (maxVal >= totalCells * 0.96 || state.timeLeft <= 0) {
    state.winnerIndex = maxTeam;
    arenaAudio.playVictory();
  }
}

export function renderTerritoryWar(ctx: CanvasRenderingContext2D, state: TerritoryState): void {
  const { x: bx, y: by, w: bw, h: bh, cellW, cellH } = state.boardRect;
  const totalCells = state.cols * state.rows;

  // Live Leaderboard Bar inside frame above the board
  const barY = 98;
  const barH = 20;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, barY, bw, barH, 6);
  ctx.clip();

  let cursorX = bx;
  state.fighters.forEach((f, idx) => {
    const ratio = state.counts[idx] / Math.max(1, totalCells);
    const segW = ratio * bw;
    ctx.fillStyle = f.color;
    ctx.fillRect(cursorX, barY, segW + 1, barH);
    if (segW > 42) {
      ctx.fillStyle = '#090B0F';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${f.name} ${Math.round(ratio * 100)}%`, cursorX + segW * 0.5, barY + barH * 0.5);
    }
    cursorX += segW;
  });
  ctx.restore();

  // Countdown badge under bar
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`倒计时 ${Math.ceil(state.timeLeft)}s`, bx + bw, barY + barH + 16);

  ctx.textAlign = 'left';
  ctx.fillText(
    state.fighters.map((f, i) => `${f.name}:${Math.round((state.counts[i] / totalCells) * 100)}%`).slice(0, 4).join('  '),
    bx,
    barY + barH + 16
  );

  // Draw Grid
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const idx = r * state.cols + c;
      const team = state.grid[idx];
      const baseColor = team >= 0 ? state.fighters[team]?.color ?? '#1E293B' : '#11151E';
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(bx + c * cellW + 0.5, by + r * cellH + 0.5, cellW - 1, cellH - 1);

      const fl = state.cellFlash[idx];
      if (fl > 0.05) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = fl * 0.45;
        ctx.fillRect(bx + c * cellW + 0.5, by + r * cellH + 0.5, cellW - 1, cellH - 1);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Board outline
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);

  // Pickups
  for (const pu of state.pickups) {
    const scale = 1 + Math.sin(pu.pulse) * 0.1;
    ctx.save();
    ctx.translate(pu.x, pu.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#0F131C';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(pu.kind === 'bomb' ? '💣' : pu.kind === 'clone' ? '×2' : '⚡', 0, 1);
    ctx.restore();
  }

  // Fighter Orbs
  for (const o of state.orbs) {
    const fighter = state.fighters[o.teamIndex];
    const col = fighter?.color ?? '#FFFFFF';

    ctx.save();
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#0B0E14';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = o.isClone ? 2 : 3.5;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(o.x, o.y, Math.max(4, o.r - 4), 0, Math.PI * 2);
    ctx.fill();

    if (!o.isClone && fighter) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(fighter.name, o.x, o.y);
      ctx.fillText(fighter.name, o.x, o.y);
    }
    ctx.restore();
  }

  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Winner Banner Overlay inside frame
  if (state.winnerIndex !== null) {
    const winner = state.fighters[state.winnerIndex];
    const pct = Math.round(((state.counts[state.winnerIndex] ?? 0) / totalCells) * 100);
    ctx.save();
    ctx.fillStyle = 'rgba(9, 11, 15, 0.78)';
    ctx.fillRect(bx, by + bh * 0.36, bw, 110);
    ctx.strokeStyle = winner?.color ?? '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by + bh * 0.36, bw, 110);

    ctx.fillStyle = winner?.color ?? '#F59E0B';
    ctx.font = '700 24px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🏆 ${winner?.name ?? '胜者'} 制霸全场`, bx + bw * 0.5, by + bh * 0.36 + 44);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`最终领土占比 ${pct}%`, bx + bw * 0.5, by + bh * 0.36 + 78);
    ctx.restore();
  }
}
