import { arenaAudio } from '../audio/arenaAudio';
import { RingEscapeConfig } from '../types/arena';

interface RingBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  bounces: number;
  trail: { x: number; y: number }[];
  escapedAll: boolean;
}

interface RingLayer {
  radius: number;
  gapAngle: number;
  gapWidth: number; // radians
  rotSpeed: number;
  color: string;
  broken: boolean;
  flash: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface RingWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface RingEscapeState {
  width: number;
  height: number;
  balls: RingBall[];
  rings: RingLayer[];
  sparks: Spark[];
  waves: RingWave[];
  brokenCount: number;
  totalBounces: number;
  elapsed: number;
  finished: boolean;
  shake: number;
}

const RING_PALETTE = [
  '#F59E0B',
  '#FB7185',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FBBF24',
  '#F472B6',
  '#22D3EE',
  '#4ADE80',
  '#818CF8',
  '#FB923C',
  '#E879F9',
];

function normAngle(a: number): number {
  let res = a % (Math.PI * 2);
  if (res < 0) res += Math.PI * 2;
  return res;
}

function angleDiff(a: number, b: number): number {
  let d = normAngle(a) - normAngle(b);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function createRingEscapeState(width: number, height: number, cfg: RingEscapeConfig): RingEscapeState {
  const cx = width * 0.5;
  const cy = height * 0.54;
  const maxR = Math.min(width, height) * 0.43;
  const minR = Math.max(54, maxR * 0.24);
  const rings: RingLayer[] = [];

  for (let i = 0; i < cfg.ringCount; i += 1) {
    const t = cfg.ringCount === 1 ? 0 : i / (cfg.ringCount - 1);
    const radius = minR + (maxR - minR) * t;
    const gapWidth = (cfg.gapDegrees * Math.PI) / 180;
    const dir = i % 2 === 0 ? 1 : -1;
    rings.push({
      radius,
      gapAngle: (i * 1.15) % (Math.PI * 2),
      gapWidth,
      rotSpeed: dir * (0.85 + i * 0.14) * cfg.baseSpeed,
      color: RING_PALETTE[i % RING_PALETTE.length],
      broken: false,
      flash: 0,
    });
  }

  const balls: RingBall[] = [];
  for (let i = 0; i < cfg.initialBalls; i += 1) {
    const ang = -Math.PI * 0.35 + i * 0.8;
    const spd = 240 * cfg.baseSpeed;
    balls.push({
      x: cx + Math.cos(ang) * 14,
      y: cy + Math.sin(ang) * 14,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: 10,
      color: i === 0 ? '#FFFFFF' : RING_PALETTE[(i + 3) % RING_PALETTE.length],
      bounces: 0,
      trail: [],
      escapedAll: false,
    });
  }

  return {
    width,
    height,
    balls,
    rings,
    sparks: [],
    waves: [],
    brokenCount: 0,
    totalBounces: 0,
    elapsed: 0,
    finished: false,
    shake: 0,
  };
}

export function spawnRingExtraBall(state: RingEscapeState, x: number, y: number, cfg: RingEscapeConfig): void {
  if (state.balls.length >= 24) return;
  const ang = Math.random() * Math.PI * 2;
  const spd = 250 * cfg.baseSpeed;
  state.balls.push({
    x,
    y,
    vx: Math.cos(ang) * spd,
    vy: Math.sin(ang) * spd,
    r: 10,
    color: RING_PALETTE[state.balls.length % RING_PALETTE.length],
    bounces: 0,
    trail: [],
    escapedAll: false,
  });
}

function emitRingShatter(state: RingEscapeState, cx: number, cy: number, ring: RingLayer) {
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    const spd = 90 + Math.random() * 190;
    state.sparks.push({
      x: cx + Math.cos(a) * ring.radius,
      y: cy + Math.sin(a) * ring.radius,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75,
      color: ring.color,
      size: 2.2 + Math.random() * 2.4,
    });
  }
  state.waves.push({
    x: cx,
    y: cy,
    r: ring.radius,
    maxR: ring.radius + 70,
    life: 0.45,
    maxLife: 0.45,
    color: ring.color,
  });
}

export function stepRingEscape(state: RingEscapeState, cfg: RingEscapeConfig, rawDt: number): void {
  const dt = Math.min(0.03, rawDt);
  if (!state.finished) {
    state.elapsed += dt;
  }
  state.shake = Math.max(0, state.shake - dt * 28);

  const cx = state.width * 0.5;
  const cy = state.height * 0.54;

  for (const r of state.rings) {
    r.gapAngle = normAngle(r.gapAngle + r.rotSpeed * dt);
    r.flash = Math.max(0, r.flash - dt * 4);
  }

  const subSteps = 3;
  const subDt = dt / subSteps;
  const g = cfg.gravity * 780;
  const spawned: RingBall[] = [];

  for (let step = 0; step < subSteps; step += 1) {
    for (const b of state.balls) {
      b.vy += g * subDt;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Active innermost unbroken ring check + outer rings
      for (const ring of state.rings) {
        if (ring.broken) continue;
        const dx = b.x - cx;
        const dy = b.y - cy;
        const dist = Math.hypot(dx, dy) || 0.001;

        // Check if ball is touching the inner wall of this ring
        const innerLimit = ring.radius - 4 - b.r;
        if (dist >= innerLimit && dist <= ring.radius + 14) {
          const theta = Math.atan2(dy, dx);
          const diff = angleDiff(theta, ring.gapAngle);

          if (diff < ring.gapWidth * 0.5) {
            // Escaped through gap! Break this ring!
            ring.broken = true;
            state.brokenCount += 1;
            state.shake = Math.min(12, state.shake + 7);
            emitRingShatter(state, cx, cy, ring);
            arenaAudio.playRingBreak(state.brokenCount);

            if (cfg.splitOnBreak && state.balls.length + spawned.length < 18) {
              const spd = Math.hypot(b.vx, b.vy);
              const baseAng = Math.atan2(b.vy, b.vx);
              spawned.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(baseAng + 0.35) * spd,
                vy: Math.sin(baseAng + 0.35) * spd,
                r: Math.max(7, b.r * 0.9),
                color: RING_PALETTE[(state.brokenCount + 2) % RING_PALETTE.length],
                bounces: b.bounces,
                trail: [],
                escapedAll: false,
              });
            }
          } else {
            // Elastic reflection off ring inner wall
            const nx = -dx / dist;
            const ny = -dy / dist;
            b.x = cx + (dx / dist) * innerLimit;
            b.y = cy + (dy / dist) * innerLimit;

            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 2 * vn * nx;
              b.vy -= 2 * vn * ny;

              // Apply speed boost
              const boost = 1 + cfg.bounceSpeedBoost * 0.035;
              const spd = Math.min(920, Math.hypot(b.vx, b.vy) * boost);
              const ang = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5) * 0.06;
              b.vx = Math.cos(ang) * spd;
              b.vy = Math.sin(ang) * spd;

              if (cfg.growOnBounce && b.r < 22) {
                b.r += 0.35;
              }

              b.bounces += 1;
              state.totalBounces += 1;
              ring.flash = 1;
              arenaAudio.playBounceStep(b.bounces);

              for (let k = 0; k < 6; k += 1) {
                const sa = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.4;
                const ss = 70 + Math.random() * 110;
                state.sparks.push({
                  x: b.x - nx * b.r,
                  y: b.y - ny * b.r,
                  vx: Math.cos(sa) * ss,
                  vy: Math.sin(sa) * ss,
                  life: 0.25,
                  maxLife: 0.25,
                  color: ring.color,
                  size: 2,
                });
              }
            }
          }
        }
      }

      // Outer screen bounds bounce (when all rings are broken or outside)
      if (b.x - b.r < 8) {
        b.x = 8 + b.r;
        b.vx = Math.abs(b.vx);
      } else if (b.x + b.r > state.width - 8) {
        b.x = state.width - 8 - b.r;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y - b.r < 90) {
        b.y = 90 + b.r;
        b.vy = Math.abs(b.vy);
      } else if (b.y + b.r > state.height - 14) {
        b.y = state.height - 14 - b.r;
        b.vy = -Math.abs(b.vy) * 0.94;
      }
    }
  }

  for (const nb of spawned) state.balls.push(nb);

  for (const b of state.balls) {
    if (cfg.trailLength > 0) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > cfg.trailLength) {
        b.trail.splice(0, b.trail.length - cfg.trailLength);
      }
    } else {
      b.trail = [];
    }
  }

  if (!state.finished && state.rings.every((r) => r.broken)) {
    state.finished = true;
    arenaAudio.playVictory();
  }

  for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
    const s = state.sparks[i];
    s.life -= dt;
    if (s.life <= 0) state.sparks.splice(i, 1);
    else {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
    }
  }

  for (let i = state.waves.length - 1; i >= 0; i -= 1) {
    const w = state.waves[i];
    w.life -= dt;
    if (w.life <= 0) state.waves.splice(i, 1);
    else {
      const t = 1 - w.life / w.maxLife;
      w.r = w.r + (w.maxR - w.r) * t * 0.25;
    }
  }
}

export function renderRingEscape(ctx: CanvasRenderingContext2D, state: RingEscapeState): void {
  const cx = state.width * 0.5;
  const cy = state.height * 0.54;

  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  // Subtle radial backdrop aura
  const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.min(state.width, state.height) * 0.55);
  bgGrad.addColorStop(0, 'rgba(56, 189, 248, 0.07)');
  bgGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, state.width, state.height);

  // Shockwaves
  for (const w of state.waves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, w.life / w.maxLife) * 0.65;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Rings
  for (const ring of state.rings) {
    if (ring.broken) continue;
    const start = ring.gapAngle + ring.gapWidth * 0.5;
    const end = ring.gapAngle + Math.PI * 2 - ring.gapWidth * 0.5;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = ring.flash > 0.15 ? '#FFFFFF' : ring.color;
    ctx.lineWidth = ring.flash > 0.15 ? 9 : 7;
    ctx.shadowColor = ring.color;
    ctx.shadowBlur = ring.flash > 0.15 ? 18 : 8;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius, start, end);
    ctx.stroke();
    ctx.restore();
  }

  // Trails & balls
  for (const b of state.balls) {
    if (b.trail.length > 1) {
      for (let i = 1; i < b.trail.length; i += 1) {
        const p0 = b.trail[i - 1];
        const p1 = b.trail[i];
        const t = i / b.trail.length;
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = t * 0.48;
        ctx.lineWidth = Math.max(2, b.r * 1.4 * t);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sparks
  for (const s of state.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Compact bottom telemetry inside frame
  const totalRings = state.rings.length;
  ctx.fillStyle = 'rgba(15, 19, 28, 0.82)';
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  const pillW = 240;
  const pillX = cx - pillW / 2;
  const pillY = state.height - 46;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, 30, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    state.finished
      ? `全部突破! 用时 ${state.elapsed.toFixed(1)}s`
      : `破环 ${state.brokenCount}/${totalRings}  ·  弹跳 ${state.totalBounces}`,
    cx,
    pillY + 15
  );

  ctx.restore();
}
