/**
 * Procedural Fairytale ("Fairy") Romantic Music-Box & Strings Synthesizer
 * Provides a lush, continuous, dreamy soundtrack using Web Audio API whenever
 * an external MP3 track has not yet been loaded. Zero external file dependencies.
 */

// Frequencies (Hz) in a tender romantic D-minor / F-major waltz palette
const NOTE: Record<string, number> = {
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

interface MelodyEvent {
  step: number; // 16th-note step index in 64-step (16-beat) loop
  note: keyof typeof NOTE;
  duration: number; // seconds
  velocity: number;
}

interface PadChord {
  step: number;
  notes: (keyof typeof NOTE)[];
  duration: number;
}

const MELODY_PHRASE: MelodyEvent[] = [
  // Bar 1 (Dm9 dreamy rising fairytale motif)
  { step: 0, note: 'A4', duration: 0.9, velocity: 0.24 },
  { step: 3, note: 'D5', duration: 0.8, velocity: 0.28 },
  { step: 6, note: 'F5', duration: 1.1, velocity: 0.3 },
  { step: 10, note: 'E5', duration: 0.7, velocity: 0.25 },
  { step: 12, note: 'D5', duration: 0.9, velocity: 0.24 },
  { step: 14, note: 'C5', duration: 0.7, velocity: 0.22 },

  // Bar 2 (BbMaj7 tender cascade)
  { step: 16, note: 'D5', duration: 1.2, velocity: 0.29 },
  { step: 20, note: 'A4', duration: 0.8, velocity: 0.22 },
  { step: 22, note: 'F4', duration: 0.8, velocity: 0.2 },
  { step: 24, note: 'A4', duration: 0.9, velocity: 0.24 },
  { step: 28, note: 'C5', duration: 1.1, velocity: 0.27 },

  // Bar 3 (Fmaj7 luminous lift)
  { step: 32, note: 'A5', duration: 1.3, velocity: 0.28 },
  { step: 36, note: 'G5', duration: 0.8, velocity: 0.25 },
  { step: 38, note: 'F5', duration: 0.9, velocity: 0.26 },
  { step: 42, note: 'E5', duration: 0.8, velocity: 0.24 },
  { step: 44, note: 'C5', duration: 1.0, velocity: 0.23 },

  // Bar 4 (Cadd9 -> A7sus4 glowing turnaround)
  { step: 48, note: 'E5', duration: 1.0, velocity: 0.26 },
  { step: 52, note: 'D5', duration: 0.9, velocity: 0.24 },
  { step: 56, note: 'C5', duration: 0.9, velocity: 0.23 },
  { step: 59, note: 'D5', duration: 0.8, velocity: 0.24 },
  { step: 61, note: 'E5', duration: 0.9, velocity: 0.25 },
];

const HARP_ARPEGGIO: (keyof typeof NOTE)[] = [
  'D4', 'A4', 'F4', 'D5', 'A4', 'F4', 'D4', 'A4',
  'Bb3', 'F4', 'D4', 'Bb4', 'F4', 'D4', 'Bb3', 'F4',
  'F3', 'C4', 'A4', 'F4', 'C4', 'A4', 'F4', 'C5',
  'C4', 'G4', 'E4', 'C5', 'A3', 'E4', 'A4', 'E5',
];

const PAD_CHORDS: PadChord[] = [
  { step: 0, notes: ['D3', 'A3', 'F4'], duration: 4.8 },
  { step: 16, notes: ['Bb3', 'F4', 'D4'], duration: 4.8 },
  { step: 32, notes: ['F3', 'C4', 'A4'], duration: 4.8 },
  { step: 48, notes: ['C4', 'G4', 'E4'], duration: 4.8 },
];

export class FairySynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private isPlaying = false;
  private isMuted = false;
  private intensity = 0.25; // Starts soft during ASCII prelude, swells to 1.0 after ASCII eye photo
  private readonly stepDurationMs = 285; // Tender ~52.6 BPM dreamy pulse

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.72;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.intensity;

      // Lush soft stereo-like echo tail for fairytale atmosphere
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.42;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.34;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;

      this.musicGain.connect(this.masterGain);
      this.musicGain.connect(this.delayNode);
      this.delayNode.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /** Play a gentle sparkling harp flourish on the first entrance click */
  public playEntranceSparkle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const notes: (keyof typeof NOTE)[] = ['D4', 'A4', 'D5', 'F5', 'A5'];
    const now = ctx.currentTime;
    notes.forEach((n, idx) => {
      this.triggerBell(ctx, NOTE[n], now + idx * 0.095, 1.4, 0.14);
    });
  }

  public start(initialIntensity = 0.32): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.intensity = initialIntensity;
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(this.intensity, ctx.currentTime, 0.4);

    if (this.isPlaying) return;
    this.isPlaying = true;
    this.scheduleLoop();
  }

  /** Smoothly blooms "Fairy" into full lush melody right after the ASCII eye reveal */
  public swellToFull(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.intensity = 1.0;
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(1.0, ctx.currentTime, 0.85);
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.scheduleLoop();
    }
  }

  /** Restarts the synth soundtrack cleanly from beat 0 */
  public restart(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.step = 0;
    this.intensity = 1.0;
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(1.0, ctx.currentTime, 0.25);
    this.isPlaying = true;
    this.scheduleLoop();
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
  }

  public resume(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(this.intensity, ctx.currentTime, 0.25);
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.scheduleLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.12);
    }
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private scheduleLoop(): void {
    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.tickStep();
    this.timerId = window.setInterval(() => {
      if (this.isPlaying) this.tickStep();
    }, this.stepDurationMs);
  }

  private tickStep(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const currentStep = this.step % 64;

    // 1. Warm string pad chords on bar starts
    const chord = PAD_CHORDS.find((c) => c.step === currentStep);
    if (chord) {
      chord.notes.forEach((n) => {
        this.triggerPad(ctx, NOTE[n], now, chord.duration, 0.048);
      });
    }

    // 2. Gentle fairytale harp arpeggio every 2 steps
    if (currentStep % 2 === 0) {
      const arpNote = HARP_ARPEGGIO[(currentStep / 2) % HARP_ARPEGGIO.length];
      this.triggerHarp(ctx, NOTE[arpNote], now, 1.35, 0.075);
    }

    // 3. Lead celesta / music-box Fairy melody (only prominent when intensity > 0.5)
    if (this.intensity > 0.45) {
      const lead = MELODY_PHRASE.find((m) => m.step === currentStep);
      if (lead) {
        this.triggerBell(ctx, NOTE[lead.note], now, lead.duration, lead.velocity * 0.65);
      }
    }

    this.step = (this.step + 1) % 64;
  }

  private triggerBell(ctx: AudioContext, freq: number, start: number, dur: number, vol: number): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, start);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.16;

    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(vol, start + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(this.musicGain);

    osc.start(start);
    overtone.start(start);
    osc.stop(start + dur + 0.05);
    overtone.stop(start + dur + 0.05);
  }

  private triggerHarp(ctx: AudioContext, freq: number, start: number, dur: number, vol: number): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, start);
    filter.frequency.exponentialRampToValueAtTime(600, start + dur);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(vol, start + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private triggerPad(ctx: AudioContext, freq: number, start: number, dur: number, vol: number): void {
    if (!this.musicGain) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.value = 950;

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 1.1);
    env.gain.linearRampToValueAtTime(vol * 0.85, start + dur - 1.2);
    env.gain.linearRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc.start(start);
    osc.stop(start + dur + 0.1);
  }
}
