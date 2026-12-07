// Procedural WebAudio synth for whistle, kicks, 2x volley chord, post clang, and crowd roar.
export function createSynthAudio() {
  let ctx = null;

  function ensure() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.08, endFreq = freq) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  return {
    playKick(loft = false) {
      tone(loft ? 165 : 130, 0.11, 'triangle', 0.12, 48);
    },
    playVolley() {
      tone(190, 0.18, 'sawtooth', 0.14, 52);
      tone(587, 0.24, 'triangle', 0.07, 880);
    },
    playGoal(isVolley = false) {
      tone(523, 0.16, 'triangle', 0.09, 659);
      if (isVolley) tone(784, 0.32, 'sine', 0.09, 1046);
    },
    playWhistle() {
      tone(2750, 0.22, 'sine', 0.06, 2620);
    },
    playPost() {
      tone(680, 0.22, 'square', 0.06, 420);
    },
  };
}
