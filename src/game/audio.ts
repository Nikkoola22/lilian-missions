class ArcadeAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.09,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Iconic 4-note French railway station chime */
  public playStationJingle() {
    const notes = [523.25, 783.99, 880.0, 659.25]; // C5 - G5 - A5 - E5
    notes.forEach((n, idx) => {
      this.playTone(n, 0.32, 'triangle', 0.1, idx * 0.14);
      this.playTone(n * 2, 0.24, 'sine', 0.035, idx * 0.14);
    });
  }

  public playDash() {
    this.playTone(220, 0.13, 'triangle', 0.08, 0, 520);
  }

  public playActionTick() {
    this.playTone(440, 0.05, 'sine', 0.04, 0, 520);
  }

  public playResolve(combo: number) {
    const base = 440 * Math.pow(1.06, Math.min(combo, 10));
    this.playTone(base, 0.12, 'triangle', 0.09, 0);
    this.playTone(base * 1.25, 0.18, 'triangle', 0.09, 0.07);
  }

  public playTraceBatch(count: number) {
    for (let i = 0; i < Math.min(count, 5); i++) {
      this.playTone(620 + i * 110, 0.14, 'sine', 0.085, i * 0.065);
    }
  }

  public playBloom() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, 0.22, 'sine', 0.07, i * 0.055);
    });
  }

  public playAlert() {
    this.playTone(740, 0.12, 'sawtooth', 0.065, 0);
    this.playTone(580, 0.14, 'sawtooth', 0.065, 0.14);
  }

  public playMiss() {
    this.playTone(240, 0.18, 'sawtooth', 0.07, 0, 140);
  }

  public playUnlockErt() {
    const chord = [329.63, 440, 554.37, 659.25, 880];
    chord.forEach((n, i) => {
      this.playTone(n, 0.35, 'triangle', 0.09, i * 0.08);
    });
  }

  public playSensitize() {
    this.playTone(587.33, 0.1, 'sine', 0.07, 0);
    this.playTone(880, 0.16, 'sine', 0.07, 0.06);
  }
}

export const audio = new ArcadeAudio();
