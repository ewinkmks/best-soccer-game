// Tiny WebAudio bleeps, no sound files: a kick thump, the whistle, and a
// goal cheer built from a short rising arpeggio. Silent until the player
// has interacted, as browsers require.

export function createSound() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gain) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    kick() { tone(140, 0.12, 'triangle', 0.2); },
    pass() { tone(520, 0.07, 'sine', 0.08); },
    whistle() { tone(2100, 0.35, 'square', 0.06); tone(2100, 0.35, 'square', 0.06); },
    goal() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, index) => {
        setTimeout(() => tone(freq, 0.22, 'triangle', 0.14), index * 90);
      });
    },
    save() { tone(880, 0.15, 'sine', 0.1); },
  };
}
