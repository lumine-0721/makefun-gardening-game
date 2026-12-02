// All sound is synthesised with WebAudio: no files, no network. The context is created lazily on
// the first gesture, and every method is a no-op if AudioContext is unavailable or blocked, so
// the game is just as playable with sound switched off.

const SOUND_ON = true;

export function createSound() {
  let context = null;
  let master = null;
  let waterNoise = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.26;
      master.connect(context.destination);
      waterNoise = makeNoise(1.0);
    } catch {
      context = null;
    }
    return context;
  }

  function makeNoise(seconds) {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function resume() {
    const audio = ensure();
    if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
  }

  function tone(frequency, duration, type, volume, slide) {
    const audio = ensure();
    if (!audio || !SOUND_ON) return;
    try {
      const now = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slide), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.2, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // A browser may tear down audio while a tab closes; ignore it.
    }
  }

  function noise(duration, volume, from, to) {
    const audio = ensure();
    if (!audio || !SOUND_ON || !waterNoise) return;
    try {
      const now = audio.currentTime;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      source.buffer = waterNoise;
      filter.type = 'bandpass';
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(from, now);
      filter.frequency.linearRampToValueAtTime(to, now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
      source.stop(now + duration + 0.02);
    } catch {
      // Sound is optional; never let it break the frame.
    }
  }

  return {
    resume,
    water() {
      noise(0.42, 0.32, 1600, 520);
      tone(620, 0.16, 'sine', 0.06, 320);
    },
    plant() {
      tone(210, 0.11, 'triangle', 0.16, 320);
    },
    harvest() {
      tone(523, 0.14, 'triangle', 0.2, 660);
      window.setTimeout(() => tone(784, 0.22, 'triangle', 0.18, 990), 95);
    },
    wither() {
      tone(330, 0.4, 'sawtooth', 0.12, 90);
    },
    bug() {
      tone(180, 0.13, 'square', 0.09, 120);
    },
    bell() {
      tone(660, 0.25, 'sine', 0.16, 880);
    },
    over() {
      tone(392, 0.35, 'triangle', 0.16, 294);
      window.setTimeout(() => tone(262, 0.5, 'triangle', 0.14, 196), 210);
    },
  };
}
