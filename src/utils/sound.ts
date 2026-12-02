const SAMPLE_RATE = 44100;

export type SoundId =
  | 'click'
  | 'tab_switch'
  | 'radar_ping'
  | 'order_confirm'
  | 'level_up'
  | 'sat_telemetry'
  | 'un_gavel'
  | 'cyber_pulse'
  | 'diplomacy'
  | 'news_chime'
  | 'victory'
  | 'missile_launch'
  | 'jet_sortie'
  | 'intercept_shield'
  | 'boom_light'
  | 'boom_heavy'
  | 'radar_siren'
  | 'notification'
  | 'mission_complete'
  | 'cash_earned'
  | 'treaty_signed'
  | 'veto_stamp'
  | 'naval_horn';

const ALL_SOUND_IDS: SoundId[] = [
  'click',
  'tab_switch',
  'radar_ping',
  'order_confirm',
  'level_up',
  'sat_telemetry',
  'un_gavel',
  'cyber_pulse',
  'diplomacy',
  'news_chime',
  'victory',
  'missile_launch',
  'jet_sortie',
  'intercept_shield',
  'boom_light',
  'boom_heavy',
  'radar_siren',
  'notification',
  'mission_complete',
  'cash_earned',
  'treaty_signed',
  'veto_stamp',
  'naval_horn',
];

function createSeededRng(seed: number): () => number {
  let s = seed | 0 || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

function addTone(
  buf: Float32Array,
  opts: {
    wave: 'sine' | 'triangle' | 'saw' | 'warm_saw';
    freqStart: number;
    freqEnd?: number;
    startSec: number;
    durSec: number;
    amp: number;
    attackSec?: number;
  }
): void {
  const startIdx = Math.max(0, Math.floor(opts.startSec * SAMPLE_RATE));
  const lenSamples = Math.max(1, Math.floor(opts.durSec * SAMPLE_RATE));
  const endIdx = Math.min(buf.length, startIdx + lenSamples);
  const f0 = Math.max(20, opts.freqStart);
  const f1 = Math.max(20, opts.freqEnd ?? f0);
  const atkSec = Math.min(opts.attackSec ?? 0.006, opts.durSec * 0.4);
  let phase = 0;

  for (let i = startIdx; i < endIdx; i++) {
    const tLocal = (i - startIdx) / SAMPLE_RATE;
    const u = tLocal / opts.durSec;
    const freq = f0 * Math.pow(f1 / f0, u);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    if (phase > Math.PI * 2) phase -= Math.PI * 2;

    let sample = 0;
    if (opts.wave === 'sine') {
      sample = Math.sin(phase);
    } else if (opts.wave === 'triangle') {
      sample = (2 / Math.PI) * Math.asin(Math.sin(phase));
    } else if (opts.wave === 'warm_saw') {
      const p = phase / (2 * Math.PI);
      const rawSaw = 2 * p - 1;
      sample = 0.65 * Math.sin(phase) + 0.35 * rawSaw;
    } else {
      const p = phase / (2 * Math.PI);
      sample = 2 * p - 1;
    }

    const atkEnv = tLocal < atkSec ? 0.5 * (1 - Math.cos((Math.PI * tLocal) / atkSec)) : 1;
    const decU = Math.max(0, (tLocal - atkSec) / Math.max(0.005, opts.durSec - atkSec));
    const decEnv = Math.pow(1 - decU, 1.85);
    buf[i] += sample * opts.amp * atkEnv * decEnv;
  }
}

function addFilteredNoise(
  buf: Float32Array,
  seed: number,
  opts: {
    startSec: number;
    durSec: number;
    amp: number;
    attackSec?: number;
    mode: 'lowpass' | 'highpass' | 'bandpass';
    freqStart: number;
    freqEnd?: number;
    q?: number;
  }
): void {
  const rng = createSeededRng(seed);
  const startIdx = Math.max(0, Math.floor(opts.startSec * SAMPLE_RATE));
  const lenSamples = Math.max(1, Math.floor(opts.durSec * SAMPLE_RATE));
  const endIdx = Math.min(buf.length, startIdx + lenSamples);
  const f0 = Math.max(40, opts.freqStart);
  const f1 = Math.max(40, opts.freqEnd ?? f0);
  const atkSec = Math.min(opts.attackSec ?? 0.008, opts.durSec * 0.4);
  const q = Math.max(0.5, opts.q ?? 1.2);

  // Pink-tinted state-variable filter state
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let lp = 0;
  let bp = 0;

  for (let i = startIdx; i < endIdx; i++) {
    const tLocal = (i - startIdx) / SAMPLE_RATE;
    const u = tLocal / opts.durSec;
    const cutoff = Math.min(SAMPLE_RATE * 0.42, f0 * Math.pow(f1 / f0, u));

    const white = rng();
    b0 = 0.997 * b0 + white * 0.099;
    b1 = 0.963 * b1 + white * 0.296;
    b2 = 0.57 * b2 + white * 0.72;
    const pink = (b0 + b1 + b2 + white * 0.18) * 0.28;

    // Chamberlin State Variable Filter (stable at audio rate)
    const f = Math.min(0.65, 2 * Math.sin((Math.PI * cutoff) / SAMPLE_RATE));
    const damp = Math.min(1.8, 1 / q);
    const hp = pink - lp - damp * bp;
    bp += f * hp;
    lp += f * bp;
    if (!Number.isFinite(lp) || !Number.isFinite(bp)) {
      lp = 0;
      bp = 0;
    }

    const filtered = opts.mode === 'lowpass' ? lp : opts.mode === 'highpass' ? hp : bp;
    const atkEnv = tLocal < atkSec ? 0.5 * (1 - Math.cos((Math.PI * tLocal) / atkSec)) : 1;
    const decU = Math.max(0, (tLocal - atkSec) / Math.max(0.005, opts.durSec - atkSec));
    const decEnv = Math.pow(1 - decU, 1.75);
    buf[i] += filtered * opts.amp * atkEnv * decEnv;
  }
}

function finalizeBuffer(buf: Float32Array): Float32Array {
  const fadeIn = Math.min(Math.floor(0.005 * SAMPLE_RATE), Math.floor(buf.length * 0.15));
  const fadeOut = Math.min(Math.floor(0.014 * SAMPLE_RATE), Math.floor(buf.length * 0.25));

  for (let i = 0; i < buf.length; i++) {
    let x = Math.tanh(buf[i] * 1.12);
    if (i < fadeIn) {
      x *= 0.5 * (1 - Math.cos((Math.PI * i) / Math.max(1, fadeIn)));
    }
    const fromEnd = buf.length - 1 - i;
    if (fromEnd < fadeOut) {
      x *= 0.5 * (1 - Math.cos((Math.PI * fromEnd) / Math.max(1, fadeOut)));
    }
    buf[i] = Math.max(-0.92, Math.min(0.92, x));
  }
  buf[0] = 0;
  buf[buf.length - 1] = 0;
  return buf;
}

export function synthesizePcm(id: SoundId): Float32Array {
  const alloc = (sec: number) => new Float32Array(Math.max(2400, Math.ceil(sec * SAMPLE_RATE)));

  switch (id) {
    case 'click': {
      const b = alloc(0.095);
      addTone(b, { wave: 'sine', freqStart: 780, freqEnd: 340, startSec: 0, durSec: 0.088, amp: 0.42, attackSec: 0.004 });
      addTone(b, { wave: 'triangle', freqStart: 1240, freqEnd: 620, startSec: 0, durSec: 0.045, amp: 0.18, attackSec: 0.003 });
      return finalizeBuffer(b);
    }
    case 'tab_switch': {
      const b = alloc(0.11);
      addTone(b, { wave: 'triangle', freqStart: 430, freqEnd: 690, startSec: 0, durSec: 0.1, amp: 0.34, attackSec: 0.006 });
      addTone(b, { wave: 'sine', freqStart: 860, freqEnd: 1020, startSec: 0.015, durSec: 0.085, amp: 0.18, attackSec: 0.005 });
      return finalizeBuffer(b);
    }
    case 'radar_ping': {
      const b = alloc(0.26);
      [1046.5, 1318.5].forEach((freq, idx) => {
        addTone(b, { wave: 'sine', freqStart: freq, freqEnd: freq * 0.88, startSec: idx * 0.042, durSec: 0.19, amp: 0.3, attackSec: 0.006 });
      });
      return finalizeBuffer(b);
    }
    case 'order_confirm': {
      const b = alloc(0.29);
      [440, 587.33, 880].forEach((freq, i) => {
        addTone(b, { wave: 'triangle', freqStart: freq, startSec: i * 0.048, durSec: 0.18, amp: 0.32, attackSec: 0.006 });
      });
      return finalizeBuffer(b);
    }
    case 'level_up': {
      const b = alloc(0.5);
      [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
        addTone(b, { wave: 'sine', freqStart: freq, startSec: i * 0.056, durSec: 0.25, amp: 0.28, attackSec: 0.007 });
      });
      return finalizeBuffer(b);
    }
    case 'sat_telemetry': {
      const b = alloc(0.36);
      [1174.66, 1567.98, 1975.53].forEach((freq, i) => {
        addTone(b, { wave: 'sine', freqStart: freq, startSec: i * 0.072, durSec: 0.17, amp: 0.26, attackSec: 0.006 });
      });
      return finalizeBuffer(b);
    }
    case 'un_gavel': {
      const b = alloc(0.64);
      [0, 0.165].forEach((offset, idx) => {
        addFilteredNoise(b, 700 + idx, {
          startSec: offset,
          durSec: 0.09,
          amp: 0.65,
          attackSec: 0.004,
          mode: 'bandpass',
          freqStart: 420,
          q: 3.0,
        });
        addTone(b, { wave: 'triangle', freqStart: 190, freqEnd: 85, startSec: offset, durSec: 0.08, amp: 0.36, attackSec: 0.004 });
      });
      addTone(b, { wave: 'triangle', freqStart: 523.25, startSec: 0.26, durSec: 0.36, amp: 0.3, attackSec: 0.01 });
      return finalizeBuffer(b);
    }
    case 'cyber_pulse': {
      const b = alloc(0.28);
      [330, 660, 495, 990].forEach((freq, i) => {
        addTone(b, { wave: 'warm_saw', freqStart: freq, startSec: i * 0.045, durSec: 0.1, amp: 0.28, attackSec: 0.005 });
      });
      return finalizeBuffer(b);
    }
    case 'diplomacy': {
      const b = alloc(0.46);
      [329.63, 440, 554.37, 659.25].forEach((freq, i) => {
        addTone(b, { wave: 'sine', freqStart: freq, startSec: i * 0.062, durSec: 0.25, amp: 0.28, attackSec: 0.008 });
      });
      return finalizeBuffer(b);
    }
    case 'news_chime': {
      const b = alloc(0.46);
      [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        addTone(b, { wave: 'sine', freqStart: freq, startSec: i * 0.068, durSec: 0.23, amp: 0.28, attackSec: 0.008 });
      });
      return finalizeBuffer(b);
    }
    case 'victory': {
      const b = alloc(0.8);
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        addTone(b, { wave: 'triangle', freqStart: freq, startSec: i * 0.085, durSec: 0.42, amp: 0.3, attackSec: 0.012 });
      });
      return finalizeBuffer(b);
    }
    case 'missile_launch': {
      const b = alloc(0.5);
      addFilteredNoise(b, 2021, {
        startSec: 0,
        durSec: 0.46,
        amp: 0.55,
        attackSec: 0.015,
        mode: 'bandpass',
        freqStart: 280,
        freqEnd: 1680,
        q: 1.4,
      });
      addTone(b, { wave: 'triangle', freqStart: 140, freqEnd: 520, startSec: 0, durSec: 0.4, amp: 0.26, attackSec: 0.01 });
      return finalizeBuffer(b);
    }
    case 'jet_sortie': {
      const b = alloc(0.52);
      addFilteredNoise(b, 3033, {
        startSec: 0,
        durSec: 0.48,
        amp: 0.62,
        attackSec: 0.12,
        mode: 'bandpass',
        freqStart: 950,
        freqEnd: 360,
        q: 1.9,
      });
      return finalizeBuffer(b);
    }
    case 'intercept_shield': {
      const b = alloc(0.34);
      [880, 1318.5, 1760].forEach((freq, i) => {
        addTone(b, { wave: 'sine', freqStart: freq, startSec: i * 0.04, durSec: 0.22, amp: 0.28, attackSec: 0.006 });
      });
      addFilteredNoise(b, 4044, {
        startSec: 0,
        durSec: 0.1,
        amp: 0.36,
        attackSec: 0.004,
        mode: 'highpass',
        freqStart: 1200,
      });
      return finalizeBuffer(b);
    }
    case 'boom_light': {
      const b = alloc(0.52);
      addTone(b, { wave: 'sine', freqStart: 145, freqEnd: 30, startSec: 0, durSec: 0.48, amp: 0.58, attackSec: 0.008 });
      addFilteredNoise(b, 5055, {
        startSec: 0,
        durSec: 0.48,
        amp: 0.62,
        attackSec: 0.008,
        mode: 'lowpass',
        freqStart: 780,
        freqEnd: 115,
      });
      return finalizeBuffer(b);
    }
    case 'boom_heavy': {
      const b = alloc(0.9);
      addTone(b, { wave: 'sine', freqStart: 125, freqEnd: 26, startSec: 0, durSec: 0.86, amp: 0.72, attackSec: 0.008 });
      addFilteredNoise(b, 6066, {
        startSec: 0,
        durSec: 0.86,
        amp: 0.72,
        attackSec: 0.008,
        mode: 'lowpass',
        freqStart: 960,
        freqEnd: 105,
      });
      return finalizeBuffer(b);
    }
    case 'radar_siren': {
      const b = alloc(0.76);
      for (let i = 0; i < 2; i++) {
        const s = i * 0.36;
        addTone(b, { wave: 'sine', freqStart: 520, freqEnd: 780, startSec: s, durSec: 0.17, amp: 0.36, attackSec: 0.012 });
        addTone(b, { wave: 'sine', freqStart: 780, freqEnd: 520, startSec: s + 0.17, durSec: 0.17, amp: 0.36, attackSec: 0.004 });
      }
      return finalizeBuffer(b);
    }
    case 'notification': {
      const b = alloc(0.36);
      [659.25, 987.77].forEach((f, idx) => {
        addTone(b, { wave: 'sine', freqStart: f, startSec: idx * 0.085, durSec: 0.24, amp: 0.3, attackSec: 0.01 });
      });
      return finalizeBuffer(b);
    }
    case 'mission_complete': {
      const b = alloc(0.56);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        addTone(b, { wave: 'triangle', freqStart: f, startSec: idx * 0.07, durSec: 0.32, amp: 0.3, attackSec: 0.01 });
      });
      return finalizeBuffer(b);
    }
    case 'cash_earned': {
      const b = alloc(0.3);
      [880, 1174.66].forEach((f, idx) => {
        addTone(b, { wave: 'sine', freqStart: f, startSec: idx * 0.06, durSec: 0.21, amp: 0.28, attackSec: 0.008 });
      });
      return finalizeBuffer(b);
    }
    case 'treaty_signed': {
      const b = alloc(0.48);
      [440, 554.37, 659.25].forEach((f, idx) => {
        addTone(b, { wave: 'sine', freqStart: f, startSec: idx * 0.055, durSec: 0.34, amp: 0.28, attackSec: 0.01 });
      });
      return finalizeBuffer(b);
    }
    case 'veto_stamp': {
      const b = alloc(0.3);
      addTone(b, { wave: 'triangle', freqStart: 165, freqEnd: 52, startSec: 0, durSec: 0.27, amp: 0.52, attackSec: 0.006 });
      addFilteredNoise(b, 8088, {
        startSec: 0,
        durSec: 0.11,
        amp: 0.45,
        attackSec: 0.004,
        mode: 'lowpass',
        freqStart: 540,
      });
      return finalizeBuffer(b);
    }
    case 'naval_horn': {
      const b = alloc(0.56);
      [92, 138].forEach((f) => {
        addTone(b, { wave: 'warm_saw', freqStart: f, startSec: 0, durSec: 0.52, amp: 0.32, attackSec: 0.04 });
      });
      return finalizeBuffer(b);
    }
  }
}

function encodeWavBlobUrl(samples: Float32Array): string | null {
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

interface ActiveVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  priority: number;
  startedAt: number;
}

class TacticalAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private keepAliveSrc: AudioBufferSourceNode | null = null;
  private keepAliveGain: GainNode | null = null;
  private pcmCache = new Map<SoundId, Float32Array>();
  private audioBufferCache = new Map<SoundId, AudioBuffer>();
  private wavUrlCache = new Map<SoundId, string>();
  private htmlPool = new Map<SoundId, HTMLAudioElement[]>();
  private activeVoices = new Set<ActiveVoice>();
  private lastPlayedAt: Record<string, number> = {};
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
      const unlockHandler = () => {
        this.unlock();
      };
      // Include click, touchend, mouseup so iOS Safari / Chrome Android always grant audio activation
      window.addEventListener('pointerdown', unlockHandler, { passive: true, capture: true });
      window.addEventListener('click', unlockHandler, { passive: true, capture: true });
      window.addEventListener('mouseup', unlockHandler, { passive: true, capture: true });
      window.addEventListener('touchend', unlockHandler, { passive: true, capture: true });
      window.addEventListener('keydown', unlockHandler, { passive: true, capture: true });
      window.addEventListener('focus', unlockHandler, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopKeepAlive();
        } else if (!this.muted) {
          this.unlock();
        }
      });

      // Warm up PCM & WAV pool asynchronously shortly after page load
      setTimeout(() => {
        this.prewarmCommon();
      }, 60);
    }
  }

  private prewarmCommon(): void {
    const core: SoundId[] = ['click', 'tab_switch', 'radar_ping', 'order_confirm', 'notification'];
    for (const id of core) {
      this.getPcm(id);
      if (typeof Audio !== 'undefined') {
        this.getWavUrl(id);
      }
    }
  }

  private getPcm(id: SoundId): Float32Array {
    let pcm = this.pcmCache.get(id);
    if (!pcm) {
      pcm = synthesizePcm(id);
      this.pcmCache.set(id, pcm);
    }
    return pcm;
  }

  private getWebAudioBuffer(ctx: AudioContext, id: SoundId): AudioBuffer {
    let ab = this.audioBufferCache.get(id);
    if (!ab || ab.sampleRate !== ctx.sampleRate) {
      const pcm = this.getPcm(id);
      ab = ctx.createBuffer(1, pcm.length, SAMPLE_RATE);
      ab.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
      this.audioBufferCache.set(id, ab);
    }
    return ab;
  }

  private getWavUrl(id: SoundId): string | null {
    let url = this.wavUrlCache.get(id) || null;
    if (!url) {
      url = encodeWavBlobUrl(this.getPcm(id));
      if (url) this.wavUrlCache.set(id, url);
    }
    return url;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        // Larger playback ring buffer prevents OS/Bluetooth buffer underruns during SVG renders
        this.ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    return this.ctx;
  }

  /** Sub-audible (-98 dBFS) keep-alive so Windows/Bluetooth audio amplifiers never enter standby */
  private startKeepAlive(): void {
    if (
      this.keepAliveSrc ||
      this.muted ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return;
    }
    try {
      const len = SAMPLE_RATE;
      const buf = this.ctx.createBuffer(1, len, SAMPLE_RATE);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (i % 2 === 0 ? 1 : -1) * 0.000012;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 1;
      src.connect(g);
      g.connect(this.ctx.destination);
      src.start();
      this.keepAliveSrc = src;
      this.keepAliveGain = g;
    } catch {
      // ignore
    }
  }

  private stopKeepAlive(): void {
    try {
      this.keepAliveSrc?.stop();
      this.keepAliveSrc?.disconnect();
      this.keepAliveGain?.disconnect();
    } catch {
      // ignore
    }
    this.keepAliveSrc = null;
    this.keepAliveGain = null;
  }

  public unlock(): void {
    if (this.muted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.startKeepAlive();
    } else {
      ctx
        .resume()
        .then(() => {
          if (!this.muted) this.startKeepAlive();
        })
        .catch(() => {});
    }
  }

  private playHtmlFallback(id: SoundId, gainMult: number): void {
    if (typeof Audio === 'undefined') return;
    const url = this.getWavUrl(id);
    if (!url) return;
    let pool = this.htmlPool.get(id);
    if (!pool) {
      pool = [];
      this.htmlPool.set(id, pool);
    }
    let el = pool.find((a) => a.paused || a.ended);
    if (!el && pool.length < 3) {
      el = new Audio(url);
      el.preload = 'auto';
      pool.push(el);
    }
    if (!el) {
      el = pool[0];
    }
    try {
      el.volume = Math.max(0, Math.min(1, this.volume * gainMult));
      el.currentTime = 0;
      el.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  private trigger(id: SoundId, opts: { throttleMs?: number; priority?: number; gain?: number } = {}): void {
    if (this.muted || typeof window === 'undefined') return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = opts.throttleMs ?? 55;
    if (now - (this.lastPlayedAt[id] || 0) < minGap) return;
    this.lastPlayedAt[id] = now;

    const gainMult = opts.gain ?? 0.92;
    const priority = opts.priority ?? 1;
    const ctx = this.ensureContext();

    if (ctx && ctx.state === 'running' && this.masterGain) {
      this.startKeepAlive();

      // Polyphony cap (max 5 simultaneous voices) with smooth fade-out on oldest lower-priority voice
      if (this.activeVoices.size >= 5) {
        let victim: ActiveVoice | null = null;
        for (const v of this.activeVoices) {
          if (!victim || v.priority < victim.priority || (v.priority === victim.priority && v.startedAt < victim.startedAt)) {
            victim = v;
          }
        }
        if (victim) {
          this.activeVoices.delete(victim);
          try {
            const ct = ctx.currentTime;
            victim.gain.gain.cancelScheduledValues(ct);
            victim.gain.gain.setValueAtTime(victim.gain.gain.value, ct);
            victim.gain.gain.linearRampToValueAtTime(0, ct + 0.025);
            victim.src.stop(ct + 0.03);
          } catch {
            // ignore
          }
        }
      }

      try {
        const buffer = this.getWebAudioBuffer(ctx, id);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const g = ctx.createGain();
        g.gain.value = gainMult;
        src.connect(g);
        g.connect(this.masterGain);

        const voice: ActiveVoice = { src, gain: g, priority, startedAt: now };
        this.activeVoices.add(voice);
        src.onended = () => {
          this.activeVoices.delete(voice);
          try {
            src.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        };
        src.start(ctx.currentTime + 0.004);
        return;
      } catch {
        // Fall through to HTML5 WAV pool
      }
    }

    // AudioContext still suspended/initializing on first gesture -> wake WebAudio AND play synchronously via WAV pool!
    this.unlock();
    this.playHtmlFallback(id, gainMult);
  }

  /** Verifies all 23 pre-synthesized PCM sound buffers are finite, audible & click-free */
  public selfTestPcm(): { count: number; allValid: boolean; invalidIds: SoundId[] } {
    const invalidIds: SoundId[] = [];
    for (const id of ALL_SOUND_IDS) {
      const buf = synthesizePcm(id);
      let peak = 0;
      let hasNonFinite = false;
      for (let i = 0; i < buf.length; i++) {
        const s = buf[i];
        if (!Number.isFinite(s)) {
          hasNonFinite = true;
          break;
        }
        const a = Math.abs(s);
        if (a > peak) peak = a;
      }
      if (
        hasNonFinite ||
        buf.length <= 2000 ||
        peak < 0.05 ||
        peak > 0.95 ||
        Math.abs(buf[0]) >= 0.001 ||
        Math.abs(buf[buf.length - 1]) >= 0.001
      ) {
        invalidIds.push(id);
      }
    }
    return {
      count: ALL_SOUND_IDS.length,
      allValid: invalidIds.length === 0,
      invalidIds,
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
      sampleRate: this.ctx?.sampleRate || SAMPLE_RATE,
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
    if (this.muted) {
      this.stopKeepAlive();
    } else {
      this.unlock();
    }
    return this.muted;
  }

  public playClick(): void {
    this.trigger('click', { throttleMs: 32, priority: 1, gain: 0.78 });
  }

  public playRadarPing(): void {
    this.trigger('radar_ping', { throttleMs: 65, priority: 2, gain: 0.85 });
  }

  public playOrderConfirm(): void {
    this.trigger('order_confirm', { throttleMs: 55, priority: 2, gain: 0.88 });
  }

  public playLevelUp(): void {
    this.trigger('level_up', { throttleMs: 70, priority: 2, gain: 0.9 });
  }

  public playSatelliteTelemetry(): void {
    this.trigger('sat_telemetry', { throttleMs: 70, priority: 2, gain: 0.85 });
  }

  public playUNGavel(): void {
    this.trigger('un_gavel', { throttleMs: 90, priority: 3, gain: 0.95 });
  }

  public playCyberPulse(): void {
    this.trigger('cyber_pulse', { throttleMs: 65, priority: 2, gain: 0.85 });
  }

  public playDiplomacy(): void {
    this.trigger('diplomacy', { throttleMs: 70, priority: 2, gain: 0.88 });
  }

  public playNewsChime(): void {
    this.trigger('news_chime', { throttleMs: 90, priority: 3, gain: 0.88 });
  }

  public playVictory(): void {
    this.trigger('victory', { throttleMs: 140, priority: 4, gain: 0.95 });
  }

  public playMissileLaunch(): void {
    this.trigger('missile_launch', { throttleMs: 70, priority: 3, gain: 0.92 });
  }

  public playJetSortie(): void {
    this.trigger('jet_sortie', { throttleMs: 70, priority: 3, gain: 0.92 });
  }

  public playInterceptShield(): void {
    this.trigger('intercept_shield', { throttleMs: 65, priority: 3, gain: 0.9 });
  }

  public playCinematicBoom(heavy = false): void {
    this.trigger(heavy ? 'boom_heavy' : 'boom_light', {
      throttleMs: 70,
      priority: 4,
      gain: heavy ? 0.98 : 0.9,
    });
  }

  public playRadarSiren(): void {
    this.trigger('radar_siren', { throttleMs: 120, priority: 4, gain: 0.92 });
  }

  public playTabSwitch(): void {
    this.trigger('tab_switch', { throttleMs: 32, priority: 1, gain: 0.72 });
  }

  public playNotification(): void {
    this.trigger('notification', { throttleMs: 95, priority: 3, gain: 0.88 });
  }

  public playMissionComplete(): void {
    this.trigger('mission_complete', { throttleMs: 95, priority: 3, gain: 0.92 });
  }

  public playCashEarned(): void {
    this.trigger('cash_earned', { throttleMs: 80, priority: 2, gain: 0.86 });
  }

  public playTreatySigned(): void {
    this.trigger('treaty_signed', { throttleMs: 90, priority: 3, gain: 0.9 });
  }

  public playVetoStamp(): void {
    this.trigger('veto_stamp', { throttleMs: 90, priority: 3, gain: 0.94 });
  }

  public playNavalHorn(): void {
    this.trigger('naval_horn', { throttleMs: 120, priority: 3, gain: 0.9 });
  }
}

export const sound = new TacticalAudio();
