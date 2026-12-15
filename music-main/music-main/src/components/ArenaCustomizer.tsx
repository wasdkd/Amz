import { Plus, Trash2 } from 'lucide-react';
import {
  ArenaMode,
  ArenaOverlayText,
  FighterConfig,
  MultiplyConfig,
  RingEscapeConfig,
  TerritoryConfig,
} from '../types/arena';

interface ArenaCustomizerProps {
  mode: ArenaMode;
  overlayText: ArenaOverlayText;
  ringConfig: RingEscapeConfig;
  territoryConfig: TerritoryConfig;
  multiplyConfig: MultiplyConfig;
  onUpdateOverlay: (patch: Partial<ArenaOverlayText>) => void;
  onUpdateRing: (patch: Partial<RingEscapeConfig>) => void;
  onUpdateTerritory: (patch: Partial<TerritoryConfig>) => void;
  onUpdateMultiply: (patch: Partial<MultiplyConfig>) => void;
  onRestart: () => void;
}

const FIGHTER_COLORS = ['#F59E0B', '#FB7185', '#38BDF8', '#34D399', '#A78BFA', '#FB923C'];

export function ArenaCustomizer({
  mode,
  overlayText,
  ringConfig,
  territoryConfig,
  multiplyConfig,
  onUpdateOverlay,
  onUpdateRing,
  onUpdateTerritory,
  onUpdateMultiply,
  onRestart,
}: ArenaCustomizerProps) {
  const updateFighter = (idx: number, patch: Partial<FighterConfig>) => {
    const next = territoryConfig.fighters.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    onUpdateTerritory({ fighters: next });
  };

  const addFighter = () => {
    if (territoryConfig.fighters.length >= 6) return;
    const idx = territoryConfig.fighters.length;
    const next: FighterConfig[] = [
      ...territoryConfig.fighters,
      {
        id: `f_${Date.now()}`,
        name: `选手${idx + 1}`,
        color: FIGHTER_COLORS[idx % FIGHTER_COLORS.length],
      },
    ];
    onUpdateTerritory({ fighters: next });
  };

  const removeFighter = (idx: number) => {
    if (territoryConfig.fighters.length <= 2) return;
    onUpdateTerritory({ fighters: territoryConfig.fighters.filter((_, i) => i !== idx) });
  };

  return (
    <aside className="w-[288px] shrink-0 border-l border-[#232834] bg-[#11141B] flex flex-col overflow-y-auto select-none">
      {/* Douyin Hook Title Editor */}
      <div className="p-4 border-b border-[#232834] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-amber-400">短视频画面标题（直接入镜）</span>
          <button
            type="button"
            onClick={() => onUpdateOverlay({ showTextOnCanvas: !overlayText.showTextOnCanvas })}
            className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
              overlayText.showTextOnCanvas
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'bg-[#171B24] border-[#262C3A] text-slate-400'
            }`}
          >
            {overlayText.showTextOnCanvas ? '显示中' : '已隐藏'}
          </button>
        </div>

        <div className="space-y-2">
          <input
            type="text"
            value={overlayText.hookTitle}
            onChange={(e) => onUpdateOverlay({ hookTitle: e.target.value })}
            placeholder="主标题：例如 赌5毛！谁能最后赢？"
            className="w-full px-2.5 py-1.5 rounded bg-[#0C0F15] border border-[#262C3A] text-xs text-slate-100 focus:outline-none focus:border-amber-500"
          />
          <input
            type="text"
            value={overlayText.hookSubtitle}
            onChange={(e) => onUpdateOverlay({ hookSubtitle: e.target.value })}
            placeholder="引导评论副标题"
            className="w-full px-2.5 py-1.5 rounded bg-[#0C0F15] border border-[#262C3A] text-xs text-slate-300 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Mode Specific Controls */}
      {mode === 'rings' && (
        <div className="p-4 space-y-4">
          <div className="text-xs font-semibold text-slate-200">圆环逃脱参数</div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">同心圆环层数</span>
              <span className="font-mono-tabular text-amber-400">{ringConfig.ringCount} 层</span>
            </div>
            <input
              type="range"
              min={3}
              max={12}
              step={1}
              value={ringConfig.ringCount}
              onChange={(e) => onUpdateRing({ ringCount: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">缺口角度</span>
              <span className="font-mono-tabular text-slate-200">{ringConfig.gapDegrees}°</span>
            </div>
            <input
              type="range"
              min={28}
              max={95}
              step={2}
              value={ringConfig.gapDegrees}
              onChange={(e) => onUpdateRing({ gapDegrees: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">每次反弹加速</span>
              <span className="font-mono-tabular text-slate-200">+{ringConfig.bounceSpeedBoost.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.1}
              value={ringConfig.bounceSpeedBoost}
              onChange={(e) => onUpdateRing({ bounceSpeedBoost: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">初始弹珠数量</span>
              <span className="font-mono-tabular text-slate-200">{ringConfig.initialBalls} 颗</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={ringConfig.initialBalls}
              onChange={(e) => onUpdateRing({ initialBalls: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onUpdateRing({ growOnBounce: !ringConfig.growOnBounce })}
              className={`py-2 px-2 rounded text-xs border cursor-pointer ${
                ringConfig.growOnBounce
                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                  : 'bg-[#161A23] border-[#252C3A] text-slate-400'
              }`}
            >
              反弹变大：{ringConfig.growOnBounce ? '开' : '关'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateRing({ splitOnBreak: !ringConfig.splitOnBreak })}
              className={`py-2 px-2 rounded text-xs border cursor-pointer ${
                ringConfig.splitOnBreak
                  ? 'bg-sky-500/15 border-sky-500/60 text-sky-300'
                  : 'bg-[#161A23] border-[#252C3A] text-slate-400'
              }`}
            >
              破环分裂：{ringConfig.splitOnBreak ? '开' : '关'}
            </button>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            应用参数并重开本局
          </button>
        </div>
      )}

      {mode === 'territory' && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">自定义参战阵营 (2-6)</span>
            {territoryConfig.fighters.length < 6 && (
              <button
                type="button"
                onClick={addFighter}
                className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>加选手</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            {territoryConfig.fighters.map((f, idx) => (
              <div key={f.id} className="flex items-center gap-2">
                <input
                  type="color"
                  value={f.color}
                  onChange={(e) => updateFighter(idx, { color: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border border-[#2A3142] cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  maxLength={6}
                  value={f.name}
                  onChange={(e) => updateFighter(idx, { name: e.target.value })}
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#0C0F15] border border-[#262C3A] text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
                {territoryConfig.fighters.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeFighter(idx)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">移动速度</span>
              <span className="font-mono-tabular text-slate-200">{territoryConfig.orbSpeed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={2.0}
              step={0.05}
              value={territoryConfig.orbSpeed}
              onChange={(e) => onUpdateTerritory({ orbSpeed: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">单局时长</span>
              <span className="font-mono-tabular text-slate-200">{territoryConfig.matchSeconds} 秒</span>
            </div>
            <input
              type="range"
              min={15}
              max={60}
              step={5}
              value={territoryConfig.matchSeconds}
              onChange={(e) => onUpdateTerritory({ matchSeconds: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <button
            type="button"
            onClick={() => onUpdateTerritory({ chaosBoosters: !territoryConfig.chaosBoosters })}
            className={`w-full py-2 px-3 rounded text-xs border cursor-pointer ${
              territoryConfig.chaosBoosters
                ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                : 'bg-[#161A23] border-[#252C3A] text-slate-400'
            }`}
          >
            随机炸弹与分身道具：{territoryConfig.chaosBoosters ? '已开启' : '已关闭'}
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            重新开战
          </button>
        </div>
      )}

      {mode === 'multiply' && (
        <div className="p-4 space-y-4">
          <div className="text-xs font-semibold text-slate-200">百球裂变参数</div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">自动空投速率</span>
              <span className="font-mono-tabular text-amber-400">{multiplyConfig.autoDropRate.toFixed(1)} 球/秒</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.5}
              value={multiplyConfig.autoDropRate}
              onChange={(e) => onUpdateMultiply({ autoDropRate: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">核心护盾血量</span>
              <span className="font-mono-tabular text-slate-200">{multiplyConfig.bossHp} HP</span>
            </div>
            <input
              type="range"
              min={200}
              max={1500}
              step={100}
              value={multiplyConfig.bossHp}
              onChange={(e) => onUpdateMultiply({ bossHp: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs text-slate-400">倍率门强度</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateMultiply({ gatePower: 'normal' })}
                className={`py-1.5 rounded text-xs border cursor-pointer ${
                  multiplyConfig.gatePower === 'normal'
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                    : 'bg-[#161A23] border-[#252C3A] text-slate-400'
                }`}
              >
                标准 (×2)
              </button>
              <button
                type="button"
                onClick={() => onUpdateMultiply({ gatePower: 'insane' })}
                className={`py-1.5 rounded text-xs border cursor-pointer ${
                  multiplyConfig.gatePower === 'insane'
                    ? 'bg-rose-500 text-white border-rose-400 font-semibold'
                    : 'bg-[#161A23] border-[#252C3A] text-slate-400'
                }`}
              >
                狂暴 (×3 / ×4)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            应用参数并重开
          </button>
        </div>
      )}
    </aside>
  );
}
