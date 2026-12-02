class TacticalAudio {
  private ctx: AudioContext | null = null;
  private subMixGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private volume: number = 0.88;
  private lastPlayedAt: Record<string, number> = {};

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
      const unlockHandler = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true, capture: true });
      window.addEventListener('keydown', unlockHandler, { passive: true, capture: true });
      window.addEventListener('touchstart', unlockHandler, { passive: true, capture: true });
      window.addEventListener('focus', unlockHandler, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !this.muted && this.ctx && this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
      });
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
    } else if (this.ctx.state !== 'running') {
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
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.subMixGain = this.ctx.createGain();
      this.subMixGain.gain.value = 1.0;

      // Transparent peak limiter so explosions never duck crisp UI clicks
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -6;
      this.compressor.knee.value = 10;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.075;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.subMixGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Rich pink/white noise buffer for explosions, jet plumes, and wood gavel resonance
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

    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }

    return {
      ctx: this.ctx,
      out: this.subMixGain || this.masterGain || this.ctx.destination,
      noise: this.noiseBuffer!,
    };
  }

  /**
   * Async-safe scheduler with lookahead + burst debounce so sounds never chop or drop
   * when AudioContext is resuming from suspended/interrupted states.
   */
  private withAudio(
    key: string,
    minGapMs: number,
    cb: (ctx: AudioContext, out: AudioNode, noise: AudioBuffer, t0: number) => void
  ): void {
    if (this.muted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt[key] || 0;
    if (now - prev < minGapMs) return;
    this.lastPlayedAt[key] = now;

    const audio = this.ensureOut();
    if (!audio) return;
    const { ctx, out, noise } = audio;

    if (ctx.state === 'running') {
      cb(ctx, out, noise, ctx.currentTime + 0.008);
    } else {
      ctx
        .resume()
        .then(() => {
          if (!this.muted && this.ctx && this.ctx.state === 'running') {
            cb(this.ctx, out, noise, this.ctx.currentTime + 0.014);
          }
        })
        .catch(() => {});
    }
  }

  private tone(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      type: OscillatorType;
      freq: number;
      endFreq?: number;
      start: number;
      dur: number;
      peak: number;
      attack?: number;
      lowpassHz?: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let filter: BiquadFilterNode | null = null;

    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), opts.start);
    if (opts.endFreq && opts.endFreq > 20) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.start + opts.dur);
    }

    const atk = Math.min(opts.attack ?? 0.006, opts.dur * 0.45);
    gain.gain.setValueAtTime(0.0001, opts.start);
    gain.gain.linearRampToValueAtTime(opts.peak, opts.start + atk);
    gain.gain.exponentialRampToValueAtTime(0.0004, opts.start + opts.dur);

    if (opts.lowpassHz) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.lowpassHz, opts.start);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(out);

    osc.start(opts.start);
    osc.stop(opts.start + opts.dur + 0.018);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter?.disconnect();
        gain.disconnect();
      } catch {
        // ignore cleanup race
      }
    };
  }

  private noiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    noise: AudioBuffer,
    opts: {
      start: number;
      dur: number;
      peak: number;
      attack?: number;
      filterType: BiquadFilterType;
      freq: number;
      endFreq?: number;
      q?: number;
    }
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(Math.max(40, opts.freq), opts.start);
    if (opts.endFreq && opts.endFreq >= 40) {
      filter.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.start + opts.dur);
    }
    if (opts.q !== undefined) {
      filter.Q.setValueAtTime(opts.q, opts.start);
    }

    const gain = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.008, opts.dur * 0.45);
    gain.gain.setValueAtTime(0.0001, opts.start);
    gain.gain.linearRampToValueAtTime(opts.peak, opts.start + atk);
    gain.gain.exponentialRampToValueAtTime(0.0004, opts.start + opts.dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    src.start(opts.start);
    src.stop(opts.start + opts.dur + 0.018);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore cleanup race
      }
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
      baseLatencyMs:
        this.ctx && typeof this.ctx.baseLatency === 'number'
          ? Math.round(this.ctx.baseLatency * 1000)
          : null,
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
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  public playClick(): void {
    this.withAudio('click', 22, (ctx, out, _noise, t) => {
      this.tone(ctx, out, {
        type: 'sine',
        freq: 760,
        endFreq: 380,
        start: t,
        dur: 0.055,
        peak: 0.13,
        attack: 0.004,
      });
    });
  }

  public playRadarPing(): void {
    this.withAudio('radar_ping', 45, (ctx, out, _noise, t) => {
      [1046.5, 1318.5].forEach((freq, idx) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          endFreq: freq * 0.88,
          start: t + idx * 0.038,
          dur: 0.17,
          peak: 0.085,
          attack: 0.005,
        });
      });
    });
  }

  public playOrderConfirm(): void {
    this.withAudio('order_confirm', 45, (ctx, out, _noise, t) => {
      [440, 587.33, 880].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'triangle',
          freq,
          start: t + i * 0.046,
          dur: 0.16,
          peak: 0.1,
          attack: 0.006,
        });
      });
    });
  }

  public playLevelUp(): void {
    this.withAudio('level_up', 55, (ctx, out, _noise, t) => {
      [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          start: t + i * 0.055,
          dur: 0.24,
          peak: 0.1,
          attack: 0.007,
        });
      });
    });
  }

  public playSatelliteTelemetry(): void {
    this.withAudio('sat_telemetry', 65, (ctx, out, _noise, t) => {
      [1174.66, 1567.98, 1975.53].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          start: t + i * 0.072,
          dur: 0.16,
          peak: 0.08,
          attack: 0.006,
        });
      });
    });
  }

  public playUNGavel(): void {
    this.withAudio('un_gavel', 65, (ctx, out, noise, t) => {
      [0, 0.16].forEach((offset) => {
        this.noiseBurst(ctx, out, noise, {
          start: t + offset,
          dur: 0.085,
          peak: 0.24,
          attack: 0.004,
          filterType: 'bandpass',
          freq: 420,
          q: 3.2,
        });
      });
      this.tone(ctx, out, {
        type: 'triangle',
        freq: 523.25,
        start: t + 0.26,
        dur: 0.34,
        peak: 0.095,
        attack: 0.01,
      });
    });
  }

  public playCyberPulse(): void {
    this.withAudio('cyber_pulse', 55, (ctx, out, _noise, t) => {
      [330, 660, 495, 990].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sawtooth',
          freq,
          start: t + i * 0.045,
          dur: 0.095,
          peak: 0.065,
          attack: 0.005,
          lowpassHz: 1600,
        });
      });
    });
  }

  public playDiplomacy(): void {
    this.withAudio('diplomacy', 55, (ctx, out, _noise, t) => {
      [329.63, 440, 554.37, 659.25].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          start: t + i * 0.062,
          dur: 0.24,
          peak: 0.095,
          attack: 0.008,
        });
      });
    });
  }

  public playNewsChime(): void {
    this.withAudio('news_chime', 80, (ctx, out, _noise, t) => {
      [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          start: t + i * 0.068,
          dur: 0.22,
          peak: 0.09,
          attack: 0.008,
        });
      });
    });
  }

  public playVictory(): void {
    this.withAudio('victory', 120, (ctx, out, _noise, t) => {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'triangle',
          freq,
          start: t + i * 0.085,
          dur: 0.42,
          peak: 0.11,
          attack: 0.012,
        });
      });
    });
  }

  // === STUDIO-GRADE CINEMATIC BATTLE REPLAY SOUND DESIGN ===
  public playMissileLaunch(): void {
    this.withAudio('missile_launch', 60, (ctx, out, noise, t) => {
      this.noiseBurst(ctx, out, noise, {
        start: t,
        dur: 0.45,
        peak: 0.15,
        attack: 0.012,
        filterType: 'bandpass',
        freq: 280,
        endFreq: 1650,
        q: 1.4,
      });
      this.tone(ctx, out, {
        type: 'triangle',
        freq: 140,
        endFreq: 520,
        start: t,
        dur: 0.4,
        peak: 0.075,
        attack: 0.01,
      });
    });
  }

  public playJetSortie(): void {
    this.withAudio('jet_sortie', 60, (ctx, out, noise, t) => {
      this.noiseBurst(ctx, out, noise, {
        start: t,
        dur: 0.48,
        peak: 0.16,
        attack: 0.12,
        filterType: 'bandpass',
        freq: 950,
        endFreq: 360,
        q: 2.0,
      });
    });
  }

  public playInterceptShield(): void {
    this.withAudio('intercept_shield', 50, (ctx, out, noise, t) => {
      [880, 1318.5, 1760].forEach((freq, i) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq,
          start: t + i * 0.04,
          dur: 0.22,
          peak: 0.085,
          attack: 0.006,
        });
      });
      this.noiseBurst(ctx, out, noise, {
        start: t,
        dur: 0.1,
        peak: 0.1,
        attack: 0.004,
        filterType: 'highpass',
        freq: 1200,
      });
    });
  }

  public playCinematicBoom(heavy = false): void {
    this.withAudio('cinematic_boom', 55, (ctx, out, noise, t) => {
      const dur = heavy ? 0.85 : 0.48;
      this.tone(ctx, out, {
        type: 'sine',
        freq: heavy ? 125 : 140,
        endFreq: 28,
        start: t,
        dur,
        peak: heavy ? 0.28 : 0.18,
        attack: 0.008,
      });
      this.noiseBurst(ctx, out, noise, {
        start: t,
        dur,
        peak: heavy ? 0.28 : 0.18,
        attack: 0.008,
        filterType: 'lowpass',
        freq: heavy ? 950 : 750,
        endFreq: 110,
      });
    });
  }

  public playRadarSiren(): void {
    this.withAudio('radar_siren', 90, (ctx, out, _noise, t) => {
      for (let i = 0; i < 2; i++) {
        const start = t + i * 0.36;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, start);
        osc.frequency.exponentialRampToValueAtTime(780, start + 0.17);
        osc.frequency.exponentialRampToValueAtTime(520, start + 0.33);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.34);
        osc.connect(gain);
        gain.connect(out);
        osc.start(start);
        osc.stop(start + 0.36);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {
            // ignore
          }
        };
      }
    });
  }

  public playTabSwitch(): void {
    this.withAudio('tab_switch', 22, (ctx, out, _noise, t) => {
      this.tone(ctx, out, {
        type: 'triangle',
        freq: 430,
        endFreq: 640,
        start: t,
        dur: 0.062,
        peak: 0.095,
        attack: 0.006,
      });
    });
  }

  public playNotification(): void {
    this.withAudio('notification', 90, (ctx, out, _noise, t) => {
      [659.25, 987.77].forEach((f, idx) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq: f,
          start: t + idx * 0.085,
          dur: 0.24,
          peak: 0.095,
          attack: 0.012,
        });
      });
    });
  }

  public playMissionComplete(): void {
    this.withAudio('mission_complete', 90, (ctx, out, _noise, t) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.tone(ctx, out, {
          type: 'triangle',
          freq: f,
          start: t + idx * 0.07,
          dur: 0.3,
          peak: 0.1,
          attack: 0.012,
        });
      });
    });
  }

  public playCashEarned(): void {
    this.withAudio('cash_earned', 70, (ctx, out, _noise, t) => {
      [880, 1174.66].forEach((f, idx) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq: f,
          start: t + idx * 0.06,
          dur: 0.2,
          peak: 0.09,
          attack: 0.008,
        });
      });
    });
  }

  public playTreatySigned(): void {
    this.withAudio('treaty_signed', 75, (ctx, out, _noise, t) => {
      [440, 554.37, 659.25].forEach((f, idx) => {
        this.tone(ctx, out, {
          type: 'sine',
          freq: f,
          start: t + idx * 0.055,
          dur: 0.32,
          peak: 0.095,
          attack: 0.012,
        });
      });
    });
  }

  public playVetoStamp(): void {
    this.withAudio('veto_stamp', 75, (ctx, out, noise, t) => {
      this.tone(ctx, out, {
        type: 'triangle',
        freq: 165,
        endFreq: 52,
        start: t,
        dur: 0.26,
        peak: 0.18,
        attack: 0.006,
      });
      this.noiseBurst(ctx, out, noise, {
        start: t,
        dur: 0.1,
        peak: 0.14,
        attack: 0.004,
        filterType: 'lowpass',
        freq: 520,
      });
    });
  }

  public playNavalHorn(): void {
    this.withAudio('naval_horn', 110, (ctx, out, _noise, t) => {
      [92, 138].forEach((f) => {
        this.tone(ctx, out, {
          type: 'sawtooth',
          freq: f,
          start: t,
          dur: 0.52,
          peak: 0.085,
          attack: 0.045,
          lowpassHz: 360,
        });
      });
    });
  }
}

export const sound = new TacticalAudio();
