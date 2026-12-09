/*
 * Little game sounds for "Dulces palabras", made with the Web Audio API
 * (no sound files): pops that rise with each cascade, a chime when a blank
 * is filled, a soft buzz for a trap word, and short tunes to win or lose.
 */

export type CandySounds = {
  start: () => void;
  swap: () => void;
  nope: () => void;
  pop: (chain: number) => void;
  special: () => void;
  fill: () => void;
  wrong: () => void;
  win: () => void;
  lose: () => void;
  close: () => void;
};

export function createCandySounds(): CandySounds | null {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = 0.18;
  master.connect(context.destination);

  /** One short note: frequency glide, shape and length. */
  const tone = (from: number, to: number, seconds: number, type: OscillatorType = "sine", delay = 0, volume = 1) => {
    if (context.state === "suspended") void context.resume();
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.02);
  };
  const tune = (notes: number[], gap: number, type: OscillatorType = "triangle") => notes.forEach((note, i) => tone(note, note * 1.01, gap * 1.6, type, i * gap));

  return {
    start: () => tune([523, 659, 784], 0.08),
    swap: () => tone(380, 520, 0.08, "triangle", 0, 0.5),
    nope: () => tone(300, 200, 0.14, "triangle", 0, 0.5),
    pop: (chain) => {
      const base = 520 * Math.pow(1.12, Math.min(chain - 1, 6));
      tone(base, base * 1.8, 0.12, "sine");
      tone(base * 1.5, base * 2.2, 0.1, "sine", 0.05, 0.6);
    },
    special: () => tone(200, 900, 0.3, "sawtooth", 0, 0.35),
    fill: () => tune([784, 988, 1175, 1568], 0.07, "sine"),
    wrong: () => {
      tone(220, 180, 0.22, "square", 0, 0.35);
      tone(208, 170, 0.22, "square", 0.12, 0.3);
    },
    win: () => tune([523, 659, 784, 1047, 784, 1047], 0.11),
    lose: () => tune([440, 392, 349, 262], 0.16, "sine"),
    close: () => void context.close(),
  };
}
