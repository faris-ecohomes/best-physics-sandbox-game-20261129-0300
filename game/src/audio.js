// audio.js — one job: small synthesized sounds, no audio files.
// Everything is an oscillator through a gain envelope, started on the first
// user gesture so browsers allow it. Silent when the context never starts.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.06, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    pop() { blip(520 + Math.random() * 180, 0.09, 'triangle', 0.05); },
    splash() { blip(220, 0.18, 'sine', 0.04); },
    thud() { blip(90, 0.16, 'sine', 0.09); },
    crackle() { blip(900 + Math.random() * 500, 0.05, 'square', 0.02); },
    chime() {
      blip(660, 0.25, 'sine', 0.07);
      setTimeout(() => blip(990, 0.3, 'sine', 0.06), 110);
    },
    quake() {
      blip(55, 0.5, 'sawtooth', 0.1);
      setTimeout(() => blip(40, 0.5, 'sawtooth', 0.08), 120);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
