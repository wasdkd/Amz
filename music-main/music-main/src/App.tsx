import { useCallback, useEffect, useRef, useState } from 'react';
import { arenaAudio } from './audio/arenaAudio';
import { ArenaCustomizer } from './components/ArenaCustomizer';
import { ArenaStage } from './components/ArenaStage';
import { ArenaTopBar } from './components/ArenaTopBar';
import { ViralPresetSidebar } from './components/ViralPresetSidebar';
import { VIRAL_PRESETS } from './data/viralPresets';
import {
  ArenaMode,
  ArenaOverlayText,
  AspectPreset,
  MultiplyConfig,
  RingEscapeConfig,
  TerritoryConfig,
  ViralTopicPreset,
} from './types/arena';

const DEFAULT_RING_CONFIG: RingEscapeConfig = {
  ringCount: 8,
  baseSpeed: 1.05,
  gravity: 0.95,
  gapDegrees: 52,
  bounceSpeedBoost: 1.0,
  growOnBounce: false,
  splitOnBreak: false,
  initialBalls: 1,
  trailLength: 18,
};

const DEFAULT_TERRITORY_CONFIG: TerritoryConfig = {
  gridCols: 24,
  gridRows: 32,
  orbSpeed: 1.15,
  orbSize: 18,
  matchSeconds: 35,
  chaosBoosters: true,
  fighters: [
    { id: 'c1', name: '成都', color: '#F59E0B' },
    { id: 'c2', name: '重庆', color: '#FB7185' },
    { id: 'c3', name: '上海', color: '#38BDF8' },
    { id: 'c4', name: '北京', color: '#34D399' },
  ],
};

const DEFAULT_MULTIPLY_CONFIG: MultiplyConfig = {
  gravity: 0.9,
  autoDropRate: 1.6,
  bossHp: 600,
  gatePower: 'insane',
  pegDensity: 'dense',
};

export default function App() {
  const [activePresetId, setActivePresetId] = useState<string>(VIRAL_PRESETS[0].id);
  const [mode, setMode] = useState<ArenaMode>('rings');
  const [aspect, setAspect] = useState<AspectPreset>('9:16');
  const [paused, setPaused] = useState(false);
  const [pureMode, setPureMode] = useState(false);
  const [resetToken, setResetToken] = useState(0);

  const [audioEnabled, setAudioEnabled] = useState(false);
  const userMutedRef = useRef(false);

  const [ringConfig, setRingConfig] = useState<RingEscapeConfig>(DEFAULT_RING_CONFIG);
  const [territoryConfig, setTerritoryConfig] = useState<TerritoryConfig>(DEFAULT_TERRITORY_CONFIG);
  const [multiplyConfig, setMultiplyConfig] = useState<MultiplyConfig>(DEFAULT_MULTIPLY_CONFIG);

  const [overlayText, setOverlayText] = useState<ArenaOverlayText>({
    hookTitle: VIRAL_PRESETS[0].hookTitle,
    hookSubtitle: VIRAL_PRESETS[0].hookSubtitle,
    showTextOnCanvas: true,
  });

  // Video recording state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const handleToggleAudio = async () => {
    const next = !audioEnabled;
    userMutedRef.current = !next;
    await arenaAudio.setEnabled(next);
    setAudioEnabled(next);
  };

  const handleAudioAutoUnlock = useCallback(async () => {
    if (userMutedRef.current || audioEnabled) return;
    const ok = await arenaAudio.setEnabled(true);
    if (ok) setAudioEnabled(true);
  }, [audioEnabled]);

  const applyPreset = (preset: ViralTopicPreset) => {
    setActivePresetId(preset.id);
    setMode(preset.mode);
    setOverlayText((prev) => ({
      ...prev,
      hookTitle: preset.hookTitle,
      hookSubtitle: preset.hookSubtitle,
    }));

    if (preset.ringConfig) {
      setRingConfig((prev) => ({ ...prev, ...preset.ringConfig }));
    }
    if (preset.territoryConfig || preset.fighters) {
      setTerritoryConfig((prev) => ({
        ...prev,
        ...(preset.territoryConfig ?? {}),
        fighters: preset.fighters ? preset.fighters.map((f) => ({ ...f })) : prev.fighters,
      }));
    }
    if (preset.multiplyConfig) {
      setMultiplyConfig((prev) => ({ ...prev, ...preset.multiplyConfig }));
    }

    setPaused(false);
    setResetToken((t) => t + 1);
  };

  const handleSelectMode = (nextMode: ArenaMode) => {
    const match = VIRAL_PRESETS.find((p) => p.mode === nextMode);
    if (match) {
      applyPreset(match);
    } else {
      setMode(nextMode);
      setResetToken((t) => t + 1);
    }
  };

  const stopRecording = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  }, []);

  const handleToggleRecord = async () => {
    if (recording) {
      stopRecording();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;

    if (!audioEnabled) {
      userMutedRef.current = false;
      await arenaAudio.setEnabled(true);
      setAudioEnabled(true);
    } else {
      await arenaAudio.unlock();
    }

    const videoStream = canvas.captureStream(60);
    const audioStream = arenaAudio.getRecordAudioStream();
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioStream) {
      audioStream.getAudioTracks().forEach((tr) => combinedTracks.push(tr));
    }
    const mixedStream = new MediaStream(combinedTracks);

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    const chunks: BlobPart[] = [];
    const recorder = mimeType
      ? new MediaRecorder(mixedStream, { mimeType, videoBitsPerSecond: 6_000_000 })
      : new MediaRecorder(mixedStream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `douyin-arena-${mode}-${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      videoStream.getTracks().forEach((t) => t.stop());
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
    setRecordSeconds(0);
    recordTimerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' && pureMode) {
        setPureMode(false);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pureMode]);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#080A0E] text-slate-100 overflow-hidden">
      {!pureMode && (
        <ArenaTopBar
          mode={mode}
          recording={recording}
          recordSeconds={recordSeconds}
          audioEnabled={audioEnabled}
          onSelectMode={handleSelectMode}
          onToggleAudio={handleToggleAudio}
          onToggleRecord={handleToggleRecord}
        />
      )}

      <main className="flex-1 min-h-0 flex overflow-hidden">
        {!pureMode && (
          <ViralPresetSidebar
            presets={VIRAL_PRESETS}
            activePresetId={activePresetId}
            onSelectPreset={applyPreset}
          />
        )}

        <ArenaStage
          mode={mode}
          aspect={aspect}
          paused={paused}
          pureMode={pureMode}
          resetToken={resetToken}
          ringConfig={ringConfig}
          territoryConfig={territoryConfig}
          multiplyConfig={multiplyConfig}
          overlayText={overlayText}
          canvasRef={canvasRef}
          onTogglePause={() => setPaused((p) => !p)}
          onRestart={() => setResetToken((t) => t + 1)}
          onTogglePureMode={() => setPureMode((p) => !p)}
          onToggleAspect={() => setAspect((a) => (a === '9:16' ? '16:9' : '9:16'))}
          onAudioAutoUnlock={handleAudioAutoUnlock}
        />

        {!pureMode && (
          <ArenaCustomizer
            mode={mode}
            overlayText={overlayText}
            ringConfig={ringConfig}
            territoryConfig={territoryConfig}
            multiplyConfig={multiplyConfig}
            onUpdateOverlay={(patch) => setOverlayText((prev) => ({ ...prev, ...patch }))}
            onUpdateRing={(patch) => setRingConfig((prev) => ({ ...prev, ...patch }))}
            onUpdateTerritory={(patch) => setTerritoryConfig((prev) => ({ ...prev, ...patch }))}
            onUpdateMultiply={(patch) => setMultiplyConfig((prev) => ({ ...prev, ...patch }))}
            onRestart={() => setResetToken((t) => t + 1)}
          />
        )}
      </main>
    </div>
  );
}
