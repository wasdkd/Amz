import { Maximize2, Minimize2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { arenaAudio } from '../audio/arenaAudio';
import {
  createMultiplyState,
  dropMultiplyBall,
  MultiplyState,
  renderMultiplyChaos,
  stepMultiplyChaos,
} from '../engines/multiplyChaos';
import {
  createRingEscapeState,
  renderRingEscape,
  RingEscapeState,
  spawnRingExtraBall,
  stepRingEscape,
} from '../engines/ringEscape';
import {
  createTerritoryState,
  renderTerritoryWar,
  stepTerritoryWar,
  TerritoryState,
} from '../engines/territoryWar';
import {
  ArenaMode,
  ArenaOverlayText,
  AspectPreset,
  MultiplyConfig,
  RingEscapeConfig,
  TerritoryConfig,
} from '../types/arena';

interface ArenaStageProps {
  mode: ArenaMode;
  aspect: AspectPreset;
  paused: boolean;
  pureMode: boolean;
  resetToken: number;
  ringConfig: RingEscapeConfig;
  territoryConfig: TerritoryConfig;
  multiplyConfig: MultiplyConfig;
  overlayText: ArenaOverlayText;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTogglePause: () => void;
  onRestart: () => void;
  onTogglePureMode: () => void;
  onToggleAspect: () => void;
  onAudioAutoUnlock: () => void;
}

export function ArenaStage({
  mode,
  aspect,
  paused,
  pureMode,
  resetToken,
  ringConfig,
  territoryConfig,
  multiplyConfig,
  overlayText,
  canvasRef,
  onTogglePause,
  onRestart,
  onTogglePureMode,
  onToggleAspect,
  onAudioAutoUnlock,
}: ArenaStageProps) {
  const logicalW = aspect === '9:16' ? 540 : 960;
  const logicalH = aspect === '9:16' ? 960 : 540;

  const ringStateRef = useRef<RingEscapeState>(createRingEscapeState(logicalW, logicalH, ringConfig));
  const territoryStateRef = useRef<TerritoryState>(createTerritoryState(logicalW, logicalH, territoryConfig));
  const multiplyStateRef = useRef<MultiplyState>(createMultiplyState(logicalW, logicalH, multiplyConfig));

  const latestRef = useRef({
    mode,
    paused,
    ringConfig,
    territoryConfig,
    multiplyConfig,
    overlayText,
    logicalW,
    logicalH,
  });
  latestRef.current = {
    mode,
    paused,
    ringConfig,
    territoryConfig,
    multiplyConfig,
    overlayText,
    logicalW,
    logicalH,
  };

  // Re-initialize active engine whenever mode, aspect, or resetToken changes
  useEffect(() => {
    if (mode === 'rings') {
      ringStateRef.current = createRingEscapeState(logicalW, logicalH, ringConfig);
    } else if (mode === 'territory') {
      territoryStateRef.current = createTerritoryState(logicalW, logicalH, territoryConfig);
    } else {
      multiplyStateRef.current = createMultiplyState(logicalW, logicalH, multiplyConfig);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, logicalW, logicalH, resetToken]);

  // Keep canvas buffer at crisp 2x logical resolution for sharp video export
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = logicalW * 2;
    canvas.height = logicalH * 2;
  }, [canvasRef, logicalW, logicalH]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const cur = latestRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (!cur.paused) {
            if (cur.mode === 'rings') {
              stepRingEscape(ringStateRef.current, cur.ringConfig, dt);
            } else if (cur.mode === 'territory') {
              stepTerritoryWar(territoryStateRef.current, cur.territoryConfig, dt);
            } else {
              stepMultiplyChaos(multiplyStateRef.current, cur.multiplyConfig, dt);
            }
          }

          ctx.save();
          ctx.scale(2, 2);

          // Crisp obsidian studio stage background
          ctx.fillStyle = '#090B10';
          ctx.fillRect(0, 0, cur.logicalW, cur.logicalH);

          if (cur.mode === 'rings') {
            renderRingEscape(ctx, ringStateRef.current);
          } else if (cur.mode === 'territory') {
            renderTerritoryWar(ctx, territoryStateRef.current);
          } else {
            renderMultiplyChaos(ctx, multiplyStateRef.current);
          }

          // Viral Douyin Hook Title & Subtitle inside video frame
          if (cur.overlayText.showTextOnCanvas) {
            drawHookOverlay(ctx, cur.logicalW, cur.overlayText.hookTitle, cur.overlayText.hookSubtitle);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef]);

  const handleCanvasClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onAudioAutoUnlock();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * logicalW;
    const wy = ((e.clientY - rect.top) / rect.height) * logicalH;

    if (mode === 'rings') {
      spawnRingExtraBall(ringStateRef.current, wx, wy, ringConfig);
      arenaAudio.playBounceStep(4);
    } else if (mode === 'multiply') {
      for (let i = 0; i < 3; i += 1) {
        dropMultiplyBall(multiplyStateRef.current, wx + (i - 1) * 10, Math.min(wy, logicalH * 0.55));
      }
      arenaAudio.playGateMultiply();
    } else if (mode === 'territory') {
      // Nudge orbs near cursor!
      for (const o of territoryStateRef.current.orbs) {
        const dx = o.x - wx;
        const dy = o.y - wy;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 160) {
          o.vx += (dx / dist) * 180;
          o.vy += (dy / dist) * 180;
        }
      }
      arenaAudio.playCapturePop(0);
    }
  };

  return (
    <div className="relative flex-1 h-full bg-[#06080B] flex flex-col items-center justify-center p-3 overflow-hidden select-none">
      {/* Frame Container preserving exact 9:16 or 16:9 ratio */}
      <div
        className="relative flex items-center justify-center shadow-2xl rounded-xl overflow-hidden border border-[#252B3B] bg-[#090B10]"
        style={{
          aspectRatio: aspect === '9:16' ? '9 / 16' : '16 / 9',
          height: aspect === '9:16' ? 'min(100% - 52px, 840px)' : 'auto',
          width: aspect === '16:9' ? 'min(100% - 24px, 920px)' : 'auto',
          maxWidth: '100%',
          maxHeight: 'calc(100% - 52px)',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasClick}
          className="w-full h-full block cursor-pointer touch-none"
        />
      </div>

      {/* Pure Mode Exit Floating Button */}
      {pureMode && (
        <button
          type="button"
          onClick={onTogglePureMode}
          className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#131722]/90 border border-[#2B3345] text-xs text-slate-200 hover:border-amber-500 cursor-pointer"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>退出纯净模式 (Esc)</span>
        </button>
      )}

      {/* Stage Bottom Transport Strip */}
      {!pureMode && (
        <div className="mt-2.5 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#11151E] border border-[#232834]">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{paused ? '继续' : '暂停'}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#1A1F2B] hover:bg-[#232A39] border border-[#2B3242] text-slate-200 text-xs font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>一秒重开</span>
          </button>

          <button
            type="button"
            onClick={onToggleAspect}
            className="px-2.5 py-1 rounded bg-[#1A1F2B] hover:bg-[#232A39] border border-[#2B3242] text-slate-300 text-xs font-mono-tabular transition-colors cursor-pointer"
          >
            {aspect === '9:16' ? '9:16 抖音竖屏' : '16:9 横屏'}
          </button>

          <button
            type="button"
            onClick={onTogglePureMode}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1F2B] hover:bg-[#232A39] border border-[#2B3242] text-slate-300 text-xs font-medium transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
            <span>纯净录屏</span>
          </button>

          <span className="hidden md:inline-flex items-center gap-1 pl-2 border-l border-[#232834] text-[11px] text-slate-400">
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>点击画面可互动加球/震荡</span>
          </span>
        </div>
      )}
    </div>
  );
}

function drawHookOverlay(ctx: CanvasRenderingContext2D, width: number, title: string, subtitle: string) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, 94);
  grad.addColorStop(0, 'rgba(9, 11, 16, 0.95)');
  grad.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 94);

  // Main catchy title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 21px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(title, width * 0.5, 22, width - 36);

  if (subtitle.trim()) {
    ctx.fillStyle = '#FBBF24';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, width * 0.5, 54, width - 36);
  }
  ctx.restore();
}
