import type { BoilingAudioParams, SurfaceMaterial } from '../core/realismSim';

export interface AmbientAudioUpdate {
  isPlaying: boolean;
  isIndoors: boolean;
  shutterOpen: boolean;
  isRaining: boolean;
  dayBirdMix: number;
  nightCricketMix: number;
  boil: BoilingAudioParams;
}

/**
 * 100% procedural Web Audio API sound synthesizer & real-time Coimbatore ambient soundscape.
 * Zero external MP3/WAV fetches; surface-aware footsteps, live gas flame & boiling loop,
 * outdoor breeze/rain bed, and tactile brass/ceramic/wood foley.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  // Continuous ambient nodes (lazily created on first user audio unlock)
  private ambientReady = false;
  private burnerGainNode: GainNode | null = null;
  private burnerFilter: BiquadFilterNode | null = null;
  private boilGainNode: GainNode | null = null;
  private boilFilter: BiquadFilterNode | null = null;
  private breezeGainNode: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private rainGainNode: GainNode | null = null;
  private noiseLoopSources: AudioBufferSourceNode[] = [];
  private nextChirpTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.silenceAmbience();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.silenceAmbience();
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx.state === 'running' && !this.ambientReady) {
      this.initAmbientGraph(this.ctx);
    }
    return this.ctx;
  }

  private createLoopedNoiseBuffer(ctx: AudioContext, seconds = 2.5, pink = false): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.05) * 1.8;
      } else {
        data[i] = white;
      }
    }
    return buf;
  }

  private initAmbientGraph(ctx: AudioContext): void {
    this.ambientReady = true;
    const whiteBuf = this.createLoopedNoiseBuffer(ctx, 2.5, false);
    const pinkBuf = this.createLoopedNoiseBuffer(ctx, 3.0, true);

    const makeChannel = (
      buf: AudioBuffer,
      filterType: BiquadFilterType,
      freq: number,
      q: number,
    ): { gain: GainNode; filter: BiquadFilterNode } => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.noiseLoopSources.push(src);
      return { gain, filter };
    };

    const burner = makeChannel(pinkBuf, 'bandpass', 580, 1.1);
    this.burnerGainNode = burner.gain;
    this.burnerFilter = burner.filter;

    const boil = makeChannel(whiteBuf, 'bandpass', 920, 2.4);
    this.boilGainNode = boil.gain;
    this.boilFilter = boil.filter;

    const breeze = makeChannel(pinkBuf, 'lowpass', 360, 0.7);
    this.breezeGainNode = breeze.gain;
    this.breezeFilter = breeze.filter;

    const rain = makeChannel(whiteBuf, 'bandpass', 1850, 0.85);
    this.rainGainNode = rain.gain;
    this.nextChirpTime = ctx.currentTime + 3.5;
  }

  private silenceAmbience(): void {
    if (!this.ctx || !this.ambientReady) return;
    const now = this.ctx.currentTime;
    this.burnerGainNode?.gain.setTargetAtTime(0.0001, now, 0.08);
    this.boilGainNode?.gain.setTargetAtTime(0.0001, now, 0.08);
    this.breezeGainNode?.gain.setTargetAtTime(0.0001, now, 0.08);
    this.rainGainNode?.gain.setTargetAtTime(0.0001, now, 0.08);
  }

  public updateAmbience(u: AmbientAudioUpdate): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.ambientReady) {
      this.initAmbientGraph(this.ctx);
    }
    const now = this.ctx.currentTime;
    if (!u.isPlaying) {
      this.silenceAmbience();
      return;
    }

    // Distance / enclosure attenuation: burner & boil louder indoors; street breeze louder outdoors
    const indoorMult = u.isIndoors ? 1.0 : u.shutterOpen ? 0.36 : 0.1;
    const outdoorMult = u.isIndoors ? (u.shutterOpen ? 0.48 : 0.16) : 1.0;

    this.burnerGainNode?.gain.setTargetAtTime(
      Math.max(0.0001, u.boil.burnerGain * indoorMult),
      now,
      0.12,
    );
    this.burnerFilter?.frequency.setTargetAtTime(u.boil.burnerCutoffHz, now, 0.15);

    // Subtle bubbly modulation on boiling filter
    const bubbleMod = 1 + Math.sin(now * 14.5) * 0.14 + Math.cos(now * 23.2) * 0.09;
    this.boilGainNode?.gain.setTargetAtTime(
      Math.max(0.0001, (u.boil.boilGain + u.boil.sizzleGain) * indoorMult),
      now,
      0.12,
    );
    this.boilFilter?.frequency.setTargetAtTime(u.boil.boilCutoffHz * bubbleMod, now, 0.08);

    // Warm Coimbatore outdoor air bed + monsoon rainfall shimmer
    this.breezeGainNode?.gain.setTargetAtTime(0.016 * outdoorMult, now, 0.25);
    this.breezeFilter?.frequency.setTargetAtTime(u.isIndoors ? 260 : 460, now, 0.25);
    this.rainGainNode?.gain.setTargetAtTime(
      u.isRaining ? 0.028 * outdoorMult : 0.0001,
      now,
      0.3,
    );

    // Occasional distant morning koel/sparrow chirp or dusk cricket pulse
    if (now >= this.nextChirpTime && outdoorMult > 0.25) {
      this.nextChirpTime = now + 4.5 + Math.random() * 5.5;
      if (u.dayBirdMix > 0.35 && !u.isRaining) {
        this.playDistantBirdChirp(this.ctx, outdoorMult * u.dayBirdMix);
      } else if (u.nightCricketMix > 0.35) {
        this.playDistantCricket(this.ctx, outdoorMult * u.nightCricketMix);
      }
    }
  }

  private playDistantBirdChirp(ctx: AudioContext, mix: number): void {
    const now = ctx.currentTime;
    const base = 2400 + Math.random() * 900;
    const vol = 0.012 * mix;
    [0, 0.13].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * (idx === 0 ? 1 : 1.12), now + off);
      osc.frequency.exponentialRampToValueAtTime(base * (idx === 0 ? 1.24 : 0.94), now + off + 0.085);
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.exponentialRampToValueAtTime(vol, now + off + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.095);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.1);
    });
  }

  private playDistantCricket(ctx: AudioContext, mix: number): void {
    const now = ctx.currentTime;
    const vol = 0.008 * mix;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4150, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  public playBrassBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const partials = [
      { freq: 880 * jitter, gain: 0.14, decay: 0.55 },
      { freq: 1760 * jitter, gain: 0.07, decay: 0.35 },
      { freq: 2637 * jitter, gain: 0.04, decay: 0.22 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(p.gain, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }
  }

  public playCoinClink(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 1480 * (0.95 + Math.random() * 0.1);

    [0, 0.065].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base * (i === 0 ? 1 : 1.25), now + offset);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  public playUpiSoundbox(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.085);
      g.gain.setValueAtTime(0.0001, now + i * 0.085);
      g.gain.exponentialRampToValueAtTime(0.085, now + i * 0.085 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.2);
    });
  }

  public playWoodTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210 * (0.94 + Math.random() * 0.12), now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Surface-aware realistic footstep synthesizer: combines low heel thump + filtered
   * grit/shoe transient calibrated for Athangudi tile, veranda stone, asphalt, or alley gravel.
   */
  public playFootstep(surface: SurfaceMaterial = 'tile'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;

    const heelFreq =
      surface === 'tile'
        ? 145
        : surface === 'veranda'
          ? 122
          : surface === 'asphalt'
            ? 96
            : 108;
    const gritFreq =
      surface === 'tile'
        ? 2200
        : surface === 'veranda'
          ? 1500
          : surface === 'asphalt'
            ? 950
            : 1850;
    const gritVol = surface === 'alley' ? 0.048 : surface === 'veranda' ? 0.036 : 0.026;

    // 1. Soft low heel impact
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heelFreq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.048);
    g.gain.setValueAtTime(0.036, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);

    // 2. Crisp surface grit / sole scuff transient
    const len = Math.floor(ctx.sampleRate * 0.042);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = gritFreq * jitter;
    filter.Q.value = surface === 'tile' ? 2.4 : 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(gritVol, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.044);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
  }

  public playDayCompleteChord(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 * (0.95 + Math.random() * 0.1), now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.075);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playShutterRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.85);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const slatPulse = 0.55 + 0.45 * Math.sin(t * 95);
      data[i] =
        (Math.random() * 2 - 1) * slatPulse * Math.min(1, t * 8) * Math.max(0.1, 1 - t * 0.9);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1180, now + 0.78);
    filter.Q.value = 2.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.86);

    window.setTimeout(() => this.playBrassBell(), 420);
  }

  public playPlaceDown(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 * (0.94 + Math.random() * 0.12), now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.085);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.13, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playDoorSwing(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 155 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 245 : 135, now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playGasIgnite(on: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(on ? 920 : 420, now);
    cg.gain.setValueAtTime(0.08, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    click.connect(cg);
    cg.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.035);

    if (on) {
      const len = Math.floor(ctx.sampleRate * 0.24);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 640;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      src.start(now + 0.02);
    }
  }

  public playPourStream(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.44);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const glug = 0.72 + 0.28 * Math.sin(t * 48);
      data[i] = (Math.random() * 2 - 1) * glug;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(1620, now + 0.42);
    filter.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.1, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playInvalidAction(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.095].forEach((offset) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now + offset);
      osc.frequency.exponentialRampToValueAtTime(118, now + offset + 0.07);
      g.gain.setValueAtTime(0.065, now + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  public playScoopDry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playOverflowSizzle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - (i / len) * 0.65);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.44);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playBurnAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14, 0.28].forEach((offset) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now + offset);
      osc.frequency.exponentialRampToValueAtTime(125, now + offset + 0.1);
      g.gain.setValueAtTime(0.08, now + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  public playRinseSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.27);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playServeChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playDeliveryHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [
      { offset: 0, dur: 0.12, f1: 420, f2: 530 },
      { offset: 0.16, dur: 0.19, f1: 420, f2: 530 },
    ].forEach(({ offset, dur, f1, f2 }) => {
      [f1, f2].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + offset);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1450;
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
        osc.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    });
  }

  public playMortarCrush(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 132 : 118, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.08);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);

      const len = Math.floor(ctx.sampleRate * 0.09);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 2.1;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.085, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      noise.start(t);
    });
  }

  public playLadleStir(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.06);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const swirl = 0.65 + 0.35 * Math.sin((i / ctx.sampleRate) * 28);
      data[i] = (Math.random() * 2 - 1) * swirl * (1 - (i / len) * 0.6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(540, now);
    filter.frequency.exponentialRampToValueAtTime(1050, now + 0.26);
    filter.Q.value = 2.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.075, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playLand(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPunchWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playPunchHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playPoliceWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2750, now);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(42, now);
    modGain.gain.setValueAtTime(180, now);
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.03);
    g.gain.setValueAtTime(0.085, now + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.4);
    mod.stop(now + 0.4);
  }

  public playSirenChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.24);
    osc.frequency.linearRampToValueAtTime(660, now + 0.48);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public dispose(): void {
    for (const src of this.noiseLoopSources) {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.noiseLoopSources.length = 0;
    this.ambientReady = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
