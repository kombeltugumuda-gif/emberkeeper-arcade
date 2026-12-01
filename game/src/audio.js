// Every sound is a synthesised WebAudio tone: no audio files, no network, and
// the game stays silent until the first key press builds the audio context.
// A pickup's pitch climbs with the streak, so a hot run sounds hot.
const VOICES = {
  pickup: { base: 660, dur: 0.12, type: 'sine', vol: 0.16, glide: 1.6 },
  sun: { base: 880, dur: 0.28, type: 'triangle', vol: 0.2, glide: 2 },
  hit: { base: 110, dur: 0.3, type: 'sawtooth', vol: 0.22, glide: 0.5 },
  dash: { base: 300, dur: 0.12, type: 'sine', vol: 0.08, glide: 2.13 },
  wave: { base: 523, dur: 0.14, type: 'triangle', vol: 0.16, glide: 1 },
  over: { base: 330, dur: 0.5, type: 'triangle', vol: 0.2, glide: 0.33 },
};

export function createAudio() {
  let ctx = null;
  let muted = false;

  function acquire() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** One tone: an oscillator through a gain that falls to silence. */
  function play(freq, seconds, type, volume, glideTo, delay = 0) {
    if (muted) return;
    const ac = acquire();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const at = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + seconds);
    amp.gain.setValueAtTime(volume, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(at);
    osc.stop(at + seconds);
  }

  function voice(name, freqScale = 1, delay = 0) {
    const v = VOICES[name];
    play(v.base * freqScale, v.dur, v.type, v.vol, v.base * v.glide * freqScale, delay);
  }

  return {
    unlock() {
      acquire();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    pickup(combo) {
      voice('pickup', 1 + 0.09 * Math.min(combo, 8));
    },
    sun() {
      voice('sun');
      play(VOICES.sun.base * 1.5, 0.34, 'sine', 0.1, VOICES.sun.base * 2.2);
    },
    heart() {
      play(523, 0.16, 'sine', 0.16, 784);
      play(784, 0.22, 'sine', 0.14, 1046, 0.07);
    },
    hit() {
      voice('hit');
    },
    dash() {
      voice('dash');
    },
    wave() {
      voice('wave');
      play(784, 0.2, 'triangle', 0.16, 784, 0.11);
    },
    over() {
      voice('over');
      play(220, 0.7, 'triangle', 0.16, 82, 0.18);
    },
  };
}
