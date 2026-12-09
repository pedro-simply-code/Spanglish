import { playVoiceClip, stopVoiceClip } from "@/lib/voice-clips";

/*
 * The browser's Spanish voice (free), shared by Luna and the practice games.
 * Sentences with a recorded clip (voice-clips.ts) play the clip instead.
 * Default: Marta (Guatemala, Edge/Windows), then other Latin American voices.
 * The student's choice of voice and speed is saved in this browser.
 */

export const SPANISH_LANG = "es-MX";
const PREFERRED_VOICE = /marta/i;
const PREFERRED_LANGS = ["es-GT", "es-MX", "es-US", "es-419", "es-ES"];
// v2: everyone starts again on the default voice (Marta) at normal speed.
export const VOICE_PREFS_KEY = "spanglish.luna.voice.v2";

export const SPEECH_RATES = { slow: 0.85, normal: 1, fast: 1.15 } as const;
export type SpeechRate = keyof typeof SPEECH_RATES;
export type VoicePrefs = { voiceId: string | null; rate: SpeechRate };
export const DEFAULT_VOICE_PREFS: VoicePrefs = { voiceId: null, rate: "normal" };

export const hasSpeechSynthesis = () => typeof window !== "undefined" && "speechSynthesis" in window;

function voiceRank(voice: SpeechSynthesisVoice) {
  const index = PREFERRED_LANGS.findIndex((lang) => voice.lang.toLowerCase() === lang.toLowerCase());
  const quality = /natural|online|google|premium|enhanced/i.test(voice.name) ? 0 : 10;
  const favorite = PREFERRED_VOICE.test(voice.name) && voice.lang.toLowerCase() === "es-gt" ? -100 : 0;
  return favorite + (index < 0 ? PREFERRED_LANGS.length : index) + quality;
}

/** Spanish voices of this device, best first. */
export function spanishSystemVoices() {
  if (!hasSpeechSynthesis()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.toLowerCase().startsWith("es"))
    .sort((a, b) => voiceRank(a) - voiceRank(b));
}

export function readVoicePrefs(): VoicePrefs {
  try {
    const saved = JSON.parse(window.localStorage.getItem(VOICE_PREFS_KEY) ?? "null") as Partial<VoicePrefs> | null;
    return {
      voiceId: typeof saved?.voiceId === "string" ? saved.voiceId : null,
      rate: saved?.rate && saved.rate in SPEECH_RATES ? saved.rate : "normal",
    };
  } catch {
    return DEFAULT_VOICE_PREFS;
  }
}

/** A Spanish utterance with the student's voice and speed (or `rate`). */
export function spanishUtterance(text: string, prefs: VoicePrefs, rate?: SpeechRate) {
  const utterance = new SpeechSynthesisUtterance(text);
  const all = spanishSystemVoices();
  const voice = all.find((item) => item.voiceURI === prefs.voiceId) ?? all[0];
  utterance.lang = voice?.lang ?? SPANISH_LANG;
  if (voice) utterance.voice = voice;
  utterance.rate = SPEECH_RATES[rate ?? prefs.rate];
  return utterance;
}

/** Reads `text` once with the saved voice (stops anything playing). */
export function speakSpanish(text: string, rate?: SpeechRate) {
  stopVoiceClip();
  if (!hasSpeechSynthesis() || !text.trim()) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(spanishUtterance(text, readVoicePrefs(), rate));
}

/*
 * Voices by gender, for characters in the games. Browsers don't say which
 * voices are male or female, so we look at the voice name (Edge: "Microsoft
 * Marta Online (Natural) - Spanish (Guatemala)" or "Microsoft Andres …").
 * Same order as above: Guatemala first, then other Latin American voices.
 */
export type VoiceGender = "female" | "male";

const MALE_VOICE =
  /\b(andr[eé]s|jorge|alonso|[aá]lvaro|gonzalo|pablo|ra[uú]l|gerardo|emilio|federico|diego|juan|carlos|tom[aá]s|lorenzo|mateo|dar[ií]o|enrique|jos[eé]|mario|sa[uú]l|luciano|arnau|yago|liberto|marcelo|gabriel|nicol[aá]s|sebasti[aá]n|cristian|ricardo|mat[ií]as|francisco|pedro|miguel|jaime|juli[aá]n|v[ií]ctor|male|hombre)\b/i;
const FEMALE_VOICE =
  /\b(marta|dalia|paloma|elvira|helena|laura|sabina|elena|larissa|abril|camila|l[ií]a|lupe|m[oó]nica|paulina|valentina|ximena|sof[ií]a|catalina|belkys|karina|renata|beatriz|candela|irene|esperanza|estrella|vera|teresa|tania|yolanda|andrea|sara|paola|isabel|carlota|carmen|luc[ií]a|ana|mar[ií]a|female|mujer)\b/i;

/**
 * The browser lists its voices a moment after the page opens (Edge loads its
 * online voices); speaking before that uses its default voice, which may be
 * a woman's. Waits for the list (at most 2 seconds).
 */
function voicesReady(): Promise<void> {
  const synth = window.speechSynthesis;
  if (synth.getVoices().length) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(limit);
      synth.removeEventListener("voiceschanged", done);
      resolve();
    };
    const limit = window.setTimeout(done, 2000);
    synth.addEventListener("voiceschanged", done);
  });
}

/** The best Spanish voice of this device for a gender, or null if there is none. */
export function spanishVoiceFor(gender: VoiceGender) {
  const pattern = gender === "male" ? MALE_VOICE : FEMALE_VOICE;
  return spanishSystemVoices().find((voice) => pattern.test(voice.name)) ?? null;
}

/**
 * Reads `text` with a male or female Spanish voice (stops anything playing).
 * `pitch` changes the voice a little (a child, an older person). Without a
 * voice of that gender on the device, the pitch is shifted instead.
 * The promise resolves when the voice has finished (or was stopped), so a
 * conversation can wait for one speaker before the next one talks.
 */
export async function speakSpanishAs(text: string, gender: VoiceGender, options?: { pitch?: number; rate?: SpeechRate }): Promise<void> {
  if (!text.trim()) return;
  stopSpanishSpeech();
  // A recorded voice, when the sentence has one (same speed choice).
  if (await playVoiceClip(text, gender, SPEECH_RATES[options?.rate ?? readVoicePrefs().rate])) return;
  if (!hasSpeechSynthesis()) return;
  await voicesReady();
  const utterance = new SpeechSynthesisUtterance(text);
  const match = spanishVoiceFor(gender);
  const voice = match ?? spanishSystemVoices()[0];
  utterance.lang = voice?.lang ?? SPANISH_LANG;
  if (voice) utterance.voice = voice;
  utterance.rate = SPEECH_RATES[options?.rate ?? readVoicePrefs().rate];
  const pitch = options?.pitch ?? 1;
  utterance.pitch = Math.min(2, Math.max(0, match ? pitch : pitch * (gender === "male" ? 0.75 : 1.25)));
  return new Promise((resolve) => {
    // Some browsers never fire "end", so a time limit based on the text length.
    const limit = window.setTimeout(resolve, 2500 + text.length * 110);
    const done = () => {
      window.clearTimeout(limit);
      resolve();
    };
    utterance.onend = done;
    utterance.onerror = done;
    window.speechSynthesis.speak(utterance);
  });
}

/** Stops whatever is being said (a recorded clip or the browser's voice). */
export function stopSpanishSpeech() {
  stopVoiceClip();
  if (hasSpeechSynthesis()) window.speechSynthesis.cancel();
}
