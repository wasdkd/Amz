import { Flame } from 'lucide-react';
import { ViralTopicPreset } from '../types/arena';

interface ViralPresetSidebarProps {
  presets: ViralTopicPreset[];
  activePresetId: string;
  onSelectPreset: (preset: ViralTopicPreset) => void;
}

export function ViralPresetSidebar({ presets, activePresetId, onSelectPreset }: ViralPresetSidebarProps) {
  return (
    <aside className="w-[248px] shrink-0 border-r border-[#232834] bg-[#11141B] flex flex-col overflow-y-auto select-none">
      <div className="p-4 border-b border-[#232834]">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
          <Flame className="w-4 h-4 text-amber-400" />
          <span>抖音爆款选题模板</span>
        </div>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          一键切换高完播、高评论率热门题材，支持直接改标题并导出带音效视频。
        </p>
      </div>

      <div className="p-3 space-y-2">
        {presets.map((preset) => {
          const active = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`w-full p-3 rounded-md border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-500/12 border-amber-500/60'
                  : 'bg-[#161A23] border-[#242A37] hover:border-slate-500'
              }`}
            >
              <div className="text-[11px] font-medium text-amber-400">{preset.badge}</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100">{preset.label}</div>
              <div className="mt-1 text-[11px] text-slate-400 line-clamp-2">{preset.hookTitle}</div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
