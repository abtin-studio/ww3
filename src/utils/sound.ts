class TacticalAudio {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private volume: number = 0.88;

  constructor() {
    try {
      this.muted = localStorage.getItem('ww3_muted') === '1';
      const rawVol = localStorage.getItem('madar_volume_v2');
      if (rawVol !== null && rawVol !== '') {
        const parsed = Number(rawVol);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) {
          this.volume = parsed;
        }
      }
    } catch {
      this.muted = false;
    }

    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlockOnce, { passive: true, capture: true });
      window.addEventListener('keydown', unlockOnce, { passive: true, capture: true });
      window.addEventListener('touchstart', unlockOnce, { passive: true, capture: true });
    }
  }

  public unlock(): void {
    if (this.muted || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ensureOut();
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ensureOut(): { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Build rich pink/white hybrid noise buffer for realistic explosions, jet afterburners & rocket plumes
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.25;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    return {
      ctx: this.ctx,
      out: this.masterGain || this.ctx.destination,
      noise: this.noiseBuffer!,
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isSoundEnabled(): boolean {
    return !this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(v: number): number {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem('madar_volume_v2', String(this.volume));
    } catch {
      // ignore
    }
    if (this.masterGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, t);
    }
    return this.volume;
  }

  public getAudioDiagnostics(): {
    state: string;
    sampleRate: number;
    baseLatencyMs: number | null;
    enabled: boolean;
    volumePct: number;
  } {
    return {
      state: this.ctx?.state || 'uninitialized',
      sampleRate: this.ctx?.sampleRate || 0,
      baseLatencyMs: this.ctx && typeof this.ctx.baseLatency === 'number' ? Math.round(this.ctx.baseLatency * 1000) : null,
      enabled: !this.muted,
      volumePct: Math.round(this.volume * 100),
    };
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('ww3_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.masterGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, t);
    }
    return this.muted;
  }

  public playClick(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, t);
    osc.frequency.exponentialRampToValueAtTime(360, t + 0.048);
    gain.gain.setValueAtTime(0.068, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.052);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.056);
  }

  public playRadarPing(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime;
    [1046.5, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.035;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, st + 0.16);
      gain.gain.setValueAtTime(0.032, st);
      gain.gain.exponentialRampToValueAtTime(0.0008, st + 0.19);
      osc.connect(gain);
      gain.connect(out);
      osc.start(st);
      osc.stop(st + 0.2);
    });
  }

  public playOrderConfirm(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [440, 587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = ctx.currentTime + i * 0.048;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playLevelUp(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playSatelliteTelemetry(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [1174.66, 1567.98, 1975.53].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.036, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playUNGavel(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t = ctx.currentTime;

    // Resonant wood gavel double-tap + diplomatic chime
    [0, 0.16].forEach((offset) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, t + offset);
      filter.Q.value = 3.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.08);
      src.connect(filter);
      filter.connect(g);
      g.connect(out);
      src.start(t + offset);
      src.stop(t + offset + 0.09);
    });

    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, t + 0.26);
    cg.gain.setValueAtTime(0.042, t + 0.26);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);
    chime.connect(cg);
    cg.connect(out);
    chime.start(t + 0.26);
    chime.stop(t + 0.6);
  }

  public playCyberPulse(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [330, 660, 495, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      const t = ctx.currentTime + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.026, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playDiplomacy(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [329.63, 440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.044, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playNewsChime(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.068;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playVictory(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = ctx.currentTime + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.058, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.43);
    });
  }

  // === STUDIO-GRADE CINEMATIC BATTLE REPLAY SOUND DESIGN ===
  public playMissileLaunch(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t = ctx.currentTime;

    // 1. Filtered Rocket Plume Whoosh (Noise sweep)
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, t);
    bp.frequency.exponentialRampToValueAtTime(1650, t + 0.42);
    bp.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.08, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    src.start(t);
    src.stop(t + 0.46);

    // 2. Booster Turbine Pitch Rise
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.38);
    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.4);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.41);
  }

  public playJetSortie(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, t);
    bp.frequency.exponentialRampToValueAtTime(360, t + 0.48);
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.005, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + 0.52);
  }

  public playInterceptShield(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t = ctx.currentTime;

    [880, 1318.5, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.04;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.042, st);
      gain.gain.exponentialRampToValueAtTime(0.0008, st + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(st);
      osc.stop(st + 0.23);
    });

    // Mid-air intercept pop
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.05, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(out);
    src.start(t);
    src.stop(t + 0.11);
  }

  public playCinematicBoom(heavy = false): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t = ctx.currentTime;
    const dur = heavy ? 0.85 : 0.48;

    // 1. Deep Sub-Bass Shockwave Drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 125 : 140, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + dur);
    subGain.gain.setValueAtTime(heavy ? 0.18 : 0.11, t);
    subGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(t);
    sub.stop(t + dur + 0.02);

    // 2. Filtered Low-Pass Explosion Rumble
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 950 : 750, t);
    lp.frequency.exponentialRampToValueAtTime(110, t + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.18 : 0.11, t);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(out);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  public playRadarSiren(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.36;
      osc.frequency.setValueAtTime(520, start);
      osc.frequency.exponentialRampToValueAtTime(780, start + 0.18);
      osc.frequency.exponentialRampToValueAtTime(520, start + 0.33);
      gain.gain.setValueAtTime(0.065, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.35);
    }
  }

  public playTabSwitch(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.055);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.025, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.065);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playNotification(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const notes = [659.25, 987.77]; // E5 -> B5 soft diplomatic chime
    notes.forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.048, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0006, start + 0.24);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public playMissionComplete(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.052, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0006, start + 0.3);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  public playCashEarned(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [880, 1174.66].forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.04, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, start + 0.2);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  public playTreatySigned(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    [440, 554.37, 659.25].forEach((f, idx) => {
      const start = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.042, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, start + 0.34);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playVetoStamp(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.24);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playNavalHorn(): void {
    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime;
    [92, 138].forEach((f) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const sound = new TacticalAudio();
