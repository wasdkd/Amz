import { Video, Square } from 'lucide-react';
import { ArenaMode } from '../types/arena';

interface ArenaTopBarProps {
  mode: ArenaMode;
  recording: boolean;
  recordSeconds: number;
  audioEnabled: boolean;
  onSelectMode: (mode: ArenaMode) => void;
  onToggleAudio: () => void;
  onToggleRecord: () => void;
}

export function ArenaTopBar({
  mode,
  recording,
  recordSeconds,
  audioEnabled,
  onSelectMode,
  onToggleAudio,
  onToggleRecord,
}: ArenaTopBarProps) {
  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <header className="h-14 shrink-0 border-b border-[#232834] bg-[#101319] px-5 flex items-center justify-between gap-8 select-none">
      {/* Zone 1: Single wordmark */}
      <span className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
        爆款物理工坊
      </span>

      {/* Zone 2: 4 clean single-line nav links */}
      <nav className="flex items-center gap-7 text-sm font-medium">
        <button
          type="button"
          onClick={() => onSelectMode('rings')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
            mode === 'rings'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-slate-100'
          }`}
        >
          圆环破壁逃脱
        </button>
        <button
          type="button"
          onClick={() => onSelectMode('territory')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
            mode === 'territory'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-slate-100'
          }`}
        >
          阵营领土乱斗
        </button>
        <button
          type="button"
          onClick={() => onSelectMode('multiply')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
            mode === 'multiply'
              ? 'text-amber-400 border-amber-400'
              : 'text-slate-400 border-transparent hover:text-slate-100'
          }`}
        >
          百球裂变攻城
        </button>
        <button
          type="button"
          onClick={onToggleAudio}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
            audioEnabled
              ? 'text-emerald-400 border-emerald-400/60'
              : 'text-slate-400 border-transparent hover:text-slate-100'
          }`}
        >
          {audioEnabled ? '音效已开启' : '开启解压音效'}
        </button>
      </nav>

      {/* Zone 3: 1 primary CTA */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleRecord}
          className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            recording
              ? 'bg-rose-500 text-white hover:bg-rose-400'
              : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          }`}
        >
          {recording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Video className="w-3.5 h-3.5" />}
          <span>{recording ? `停止保存 (${formatTime(recordSeconds)})` : '录屏出片'}</span>
        </button>
      </div>
    </header>
  );
}
