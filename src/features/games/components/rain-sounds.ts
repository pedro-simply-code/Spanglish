/*
 * Sounds for "Lluvia de palabras", made with the Web Audio API (no sound
 * files): a soft rain in the background with a calm marimba-like tune,
 * a drip when a word starts to fall, a bright "pling" for every word
 * caught (higher with the streak), a plop when one hits the ground, and
 * short tunes to win or lose.
 */

export type RainSounds = {
  music: (on: boolean) => void;
  start: () => void;
  drip: () => void;
  caught: (streak: number) => void;
  miss: () => void;
  hint: () => void;
  win: () => void;
  lose: () => void;
  close: () => void;
};

/** A calm tune in C major pentatonic (Hz), one note per step; 0 is a rest. */
const MELODY = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 440, 523, 0, 587, 659, 0, 784, 0, 880, 784, 0, 659, 587, 0, 523, 0, 587, 440, 0, 392, 440, 0];
const BASS = [131, 131, 110, 110, 98, 98, 110, 131];
const STEP = 0.32;

export function createRainSounds(): RainSounds | null {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = 0.2;
  master.connect(context.destination);
  const wake = () => {
    if (context.state === "suspended") void context.resume();
  };

  /** One note: frequency glide, shape, length and volume, sent to `out`. */
  const tone = (from: number, to: number, seconds: number, type: OscillatorType = "sine", delay = 0, volume = 1, out: AudioNode = master, at = context.currentTime + delay) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.02);
  };
  const tune = (notes: number[], gap: number, type: OscillatorType = "triangle") =>
    notes.forEach((note, i) => {
      wake();
      tone(note, note * 1.01, gap * 1.6, type, i * gap);
    });

  // Background: filtered noise (rain) and the tune, on their own volume.
  const music = context.createGain();
  music.gain.value = 0;
  music.connect(master);
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  let rain: AudioBufferSourceNode | null = null;
  let timer: number | null = null;
  let step = 0;
  let nextAt = 0;

  const schedule = () => {
    // Plan the notes a little ahead, so the tune keeps time.
    while (nextAt < context.currentTime + 0.4) {
      const note = MELODY[step % MELODY.length]!;
      if (note) tone(note, note * 0.999, STEP * 1.8, "sine", 0, 0.32, music, nextAt);
      if (step % 4 === 0) tone(BASS[(step / 4) % BASS.length]!, BASS[(step / 4) % BASS.length]! * 0.999, STEP * 3.5, "triangle", 0, 0.22, music, nextAt);
      step += 1;
      nextAt += STEP;
    }
  };

  const setMusic = (on: boolean) => {
    if (on && timer === null) {
      wake();
      rain = context.createBufferSource();
      rain.buffer = noise;
      rain.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400;
      filter.Q.value = 0.6;
      const rainVolume = context.createGain();
      rainVolume.gain.value = 0.18;
      rain.connect(filter).connect(rainVolume).connect(music);
      rain.start();
      music.gain.cancelScheduledValues(context.currentTime);
      music.gain.setTargetAtTime(0.9, context.currentTime, 0.4);
      nextAt = context.currentTime + 0.1;
      schedule();
      timer = window.setInterval(schedule, 120);
    } else if (!on && timer !== null) {
      window.clearInterval(timer);
      timer = null;
      music.gain.setTargetAtTime(0, context.currentTime, 0.25);
      const source = rain;
      rain = null;
      window.setTimeout(() => source?.stop(), 900);
    }
  };

  return {
    music: setMusic,
    start: () => tune([523, 659, 784, 1047], 0.08),
    drip: () => {
      wake();
      tone(1400, 700, 0.07, "sine", 0, 0.25);
    },
    caught: (streak) => {
      wake();
      const base = 784 * Math.pow(1.06, Math.min(streak - 1, 8));
      tone(base, base * 1.5, 0.12, "sine");
      tone(base * 1.5, base * 2, 0.16, "triangle", 0.06, 0.5);
    },
    miss: () => {
      wake();
      tone(260, 90, 0.25, "sine", 0, 0.8);
      tone(140, 60, 0.2, "triangle", 0.03, 0.4);
    },
    hint: () => tune([1047, 1319, 1568], 0.05, "sine"),
    win: () => tune([523, 659, 784, 1047, 784, 1047, 1319], 0.1),
    lose: () => tune([392, 349, 330, 262], 0.17, "sine"),
    close: () => {
      setMusic(false);
      void context.close();
    },
  };
}
