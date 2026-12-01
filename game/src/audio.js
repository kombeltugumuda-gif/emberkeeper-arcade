// Every sound is a synthesised WebAudio tone: no audio files, no network, and
// the game stays silent until the first key press builds the audio context.
// A pickup's pitch climbs with the streak, so a hot run sounds hot.
const PITCH = { pickup: 660, sun: 880, hit: 110, wave: 523, over: 330, dash: 300 };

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

  function blip(freq, seconds, type, volume, slideTo) {
    if (muted) return;
    const ac = acquire();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
    amp.gain.setValueAtTime(volume, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  function after(ms, fn) {
    setTimeout(fn, ms);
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
      const base = PITCH.pickup * (1 + 0.09 * Math.min(combo, 8));
      blip(base, 0.12, 'sine', 0.16, PITCH.pickup * 1.6);
    },
    sun() {
      blip(PITCH.sun, 0.28, 'triangle', 0.2, PITCH.sun * 2);
      blip(PITCH.sun * 1.5, 0.34, 'sine', 0.1, PITCH.sun * 2.2);
    },
    heart() {
      blip(523, 0.16, 'sine', 0.16, 784);
      blip(784, 0.22, 'sine', 0.14, 1046);
    },
    hit() {
      blip(PITCH.hit, 0.3, 'sawtooth', 0.22, 55);
    },
    dash() {
      blip(PITCH.dash, 0.12, 'sine', 0.08, 640);
    },
    wave() {
      blip(PITCH.wave, 0.14, 'triangle', 0.16);
      after(110, () => blip(784, 0.2, 'triangle', 0.16));
    },
    over() {
      blip(PITCH.over, 0.5, 'triangle', 0.2, 110);
      after(180, () => blip(220, 0.7, 'triangle', 0.16, 82));
    },
  };
}
