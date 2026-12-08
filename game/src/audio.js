// Synthesised sound: every blip, thock and jingle is made with WebAudio oscillators and
// filtered noise, so the game needs no audio files and makes no network request. The sound
// starts on the first user gesture, as browsers require, and a mute toggle silences it.

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  /** A tiny Lagos highlife-flavoured bassline, in A minor pentatonic. */
  const BASSLINE = [110, 0, 130.81, 0, 98, 0, 130.81, 164.81, 110, 0, 130.81, 0, 146.83, 130.81, 98, 0];

  function ensureContext() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function noise(duration, volume, filterFrequency) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  function startMusic() {
    if (musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const note = BASSLINE[musicStep % BASSLINE.length];
      musicStep += 1;
      if (note > 0) tone(note, 0.22, 'triangle', 0.05);
      if (musicStep % 4 === 0) noise(0.05, 0.03, 6000);
    }, 170);
  }

  return {
    /** Call on the first user gesture: creates the audio context and starts the music. */
    unlock() {
      if (ensureContext()) startMusic();
    },
    flipper() {
      tone(220, 0.06, 'square', 0.08, 330);
    },
    bumper() {
      tone(880, 0.12, 'sine', 0.16, 1320);
      noise(0.05, 0.05, 3000);
    },
    target() {
      tone(660, 0.09, 'triangle', 0.14, 990);
    },
    ramp() {
      tone(523, 0.1, 'sine', 0.14, 784);
      window.setTimeout(() => tone(784, 0.12, 'sine', 0.14, 1046), 90);
    },
    spinner() {
      tone(1200, 0.05, 'square', 0.06, 1600);
    },
    slingshot() {
      noise(0.08, 0.1, 1200);
      tone(180, 0.08, 'square', 0.1, 90);
    },
    launch() {
      noise(0.25, 0.08, 900);
      tone(150, 0.25, 'sawtooth', 0.06, 600);
    },
    drain() {
      tone(392, 0.35, 'sine', 0.14, 98);
    },
    ballSave() {
      tone(523, 0.12, 'triangle', 0.14);
      window.setTimeout(() => tone(784, 0.18, 'triangle', 0.14), 110);
    },
    multiball() {
      [523, 659, 784, 1046].forEach((frequency, index) => {
        window.setTimeout(() => tone(frequency, 0.16, 'triangle', 0.15), index * 100);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((frequency, index) => {
        window.setTimeout(() => tone(frequency, 0.3, 'triangle', 0.14), index * 180);
      });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
