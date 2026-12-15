const ASCENDING_NOTES = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98,
];

class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private enabled = false;
  private lastNoteTime = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getRecordAudioStream(): MediaStream | null {
    return this.recordDest ? this.recordDest.stream : null;
  }

  public async unlock(): Promise<boolean> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
      comp.ratio.setValueAtTime(8, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? 0.55 : 0, this.ctx.currentTime);

      this.recordDest = this.ctx.createMediaStreamDestination();

      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.recordDest);
      (this as unknown as { comp: DynamicsCompressorNode }).comp = comp;
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    return true;
  }

  public async setEnabled(on: boolean): Promise<boolean> {
    this.enabled = on;
    if (on) {
      await this.unlock();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.02);
    }
    return this.enabled;
  }

  private getComp(): AudioNode | null {
    return (this as unknown as { comp?: DynamicsCompressorNode }).comp ?? null;
  }

  public playBounceStep(stepIndex: number): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.025) return;
    this.lastNoteTime = now;

    const comp = this.getComp();
    if (!comp) return;

    const freq = ASCENDING_NOTES[stepIndex % ASCENDING_NOTES.length];
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 2, now);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.08, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    sub.connect(subGain);
    subGain.connect(gain);
    gain.connect(comp);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.3);
    sub.stop(now + 0.14);
  }

  public playRingBreak(level: number): void {
    if (!this.enabled || !this.ctx) return;
    const comp = this.getComp();
    if (!comp) return;
    const now = this.ctx.currentTime;

    // Punchy bass drop + sparkle chord
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(160, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.25);
    bassGain.gain.setValueAtTime(0.45, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    bass.connect(bassGain);
    bassGain.connect(comp);
    bass.start(now);
    bass.stop(now + 0.3);

    const chordFreq = ASCENDING_NOTES[(level + 4) % ASCENDING_NOTES.length];
    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(chordFreq, now);
    chimeGain.gain.setValueAtTime(0.2, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    chime.connect(chimeGain);
    chimeGain.connect(comp);
    chime.start(now);
    chime.stop(now + 0.42);
  }

  public playGateMultiply(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.03) return;
    this.lastNoteTime = now;

    const comp = this.getComp();
    if (!comp) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(comp);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playCapturePop(teamIdx: number): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.045) return;
    this.lastNoteTime = now;

    const comp = this.getComp();
    if (!comp) return;

    const freq = ASCENDING_NOTES[(teamIdx * 2) % 8];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.05);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(comp);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playVictory(): void {
    if (!this.enabled || !this.ctx) return;
    const comp = this.getComp();
    if (!comp) return;
    const now = this.ctx.currentTime;

    [0, 2, 4, 5, 7].forEach((idx, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(ASCENDING_NOTES[idx], t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(gain);
      gain.connect(comp);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }
}

export const arenaAudio = new ArenaAudioEngine();
