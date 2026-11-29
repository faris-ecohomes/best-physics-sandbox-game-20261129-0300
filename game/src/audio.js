// GritLab — tiny synthesized sounds, no audio files.
// Everything is an oscillator or a burst of filtered noise through the
// Web Audio API, created on first user gesture so browsers allow it.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastPaint = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.25;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, cutoff, gain) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start(now);
  }

  // Soft tick while painting, throttled so it never becomes a buzz.
  paint() {
    const now = performance.now();
    if (now - this.lastPaint < 70) return;
    this.lastPaint = now;
    this.tone(320 + Math.random() * 120, 0.05, 'sine', 0.08);
  }

  thud(strength) {
    this.tone(90, 0.12, 'sine', Math.min(0.5, 0.1 + strength * 0.2), 45);
  }

  splash() {
    this.noise(0.25, 900, 0.18);
  }

  ignite() {
    this.noise(0.3, 2400, 0.14);
    this.tone(220, 0.2, 'sawtooth', 0.05, 440);
  }

  boom() {
    this.noise(0.7, 420, 0.6);
    this.tone(70, 0.5, 'sine', 0.5, 28);
  }

  // Rising three-note chime when a challenge completes.
  chime() {
    this.tone(523, 0.16, 'triangle', 0.22);
    setTimeout(() => this.tone(659, 0.16, 'triangle', 0.22), 110);
    setTimeout(() => this.tone(784, 0.3, 'triangle', 0.24), 220);
  }
}
