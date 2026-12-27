export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicMuted = false;
  private musicTimer: number | null = null;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted && this.musicMuted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public startMusic(): void {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;
    this.ensureContext();
    // Warm Japanese pentatonic lo-fi progression (C major9 -> Am7 -> Fmaj7 -> G6)
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
    ];
    const melodyNotes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0];

    const playBeat = (): void => {
      if (this.musicMuted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const chord = chords[this.chordStep % chords.length] ?? chords[0]!;
      // Warm Rhodes-like chord pad
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.035);
        filter.type = 'lowpass';
        filter.frequency.value = 950;
        gain.gain.setValueAtTime(0.0001, now + i * 0.035);
        gain.gain.linearRampToValueAtTime(0.024, now + i * 0.035 + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.035);
        osc.stop(now + 2.2);
      });

      // Gentle pentatonic bell pluck on alternate beats
      const note = melodyNotes[this.chordStep % melodyNotes.length] ?? 523.25;
      const mOsc = ctx.createOscillator();
      const mGain = ctx.createGain();
      mOsc.type = 'sine';
      mOsc.frequency.setValueAtTime(note, now + 0.55);
      mGain.gain.setValueAtTime(0.0001, now + 0.55);
      mGain.gain.linearRampToValueAtTime(0.022, now + 0.6);
      mGain.gain.exponentialRampToValueAtTime(0.0006, now + 1.5);
      mOsc.connect(mGain);
      mGain.connect(ctx.destination);
      mOsc.start(now + 0.55);
      mOsc.stop(now + 1.55);

      this.chordStep = (this.chordStep + 1) % 8;
    };

    playBeat();
    this.musicTimer = window.setInterval(playBeat, 2100);
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (!this.musicMuted) {
      this.startMusic();
    }
    return this.musicMuted;
  }

  public playSizzle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  public playPop(pitch = 520): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.095);
  }

  public playBell(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.12, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.3);
    });
  }

  public playCoinServe(combo: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const baseFreq = pentatonic[Math.min(Math.max(combo - 1, 0), pentatonic.length - 1)] ?? 523.25;
    const now = ctx.currentTime;
    [baseFreq, baseFreq * 1.25, baseFreq * 1.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.14, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.24);
    });
  }

  public playBurn(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  }
}
