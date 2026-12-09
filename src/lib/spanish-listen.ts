/*
 * Listening to the student speak Spanish with the browser's speech
 * recognition (Chrome and Edge). Nothing is recorded or sent by the app
 * itself; the browser does the recognition.
 */

type RecognitionResult = { 0: { transcript: string }; isFinal: boolean };
type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/**
 * Brave has the recognition object but blocks the service behind it (it
 * always fails with a "network" error), so it counts as not able to listen.
 */
function isBrave() {
  return typeof navigator !== "undefined" && "brave" in navigator;
}

/** Whether this browser can listen (Chrome and Edge can; Firefox and Brave can't). */
export function canListenSpanish() {
  return recognitionClass() !== null && !isBrave();
}

export type ListenHandle = { stop: () => void };

/*
 * Not every browser understands every Spanish variant (Edge's recognition,
 * for example, may not offer es-GT). These are tried in order; the first
 * one that works is remembered for the next time.
 */
const SPANISH_VARIANTS = ["es-GT", "es-MX", "es-US", "es-ES"];
let workingVariant: string | null = null;

/**
 * Starts listening. `onText` gets what was understood so far (and the final
 * text with `done`); `onError` gets the browser's error ("not-allowed" when
 * the microphone is blocked, "no-speech", "audio-capture", "network"…).
 */
export function listenSpanish(handlers: {
  onText: (text: string, done: boolean) => void;
  onError: (error: string) => void;
  onEnd: () => void;
}): ListenHandle | null {
  const Recognition = recognitionClass();
  if (!Recognition || isBrave()) return null;
  const variants = workingVariant ? [workingVariant] : SPANISH_VARIANTS;
  let current: Recognition | null = null;
  let stopped = false;

  const attempt = (index: number): boolean => {
    const recognition = new Recognition();
    current = recognition;
    const lang = variants[index]!;
    let heardSomething = false;
    let retrying = false;
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      heardSomething = true;
      workingVariant = lang;
      let text = "";
      let done = false;
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i]![0].transcript;
        done = event.results[i]!.isFinal;
      }
      handlers.onText(text.trim(), done);
    };
    recognition.onerror = (event) => {
      // This variant isn't available here: try the next one.
      if (!heardSomething && !stopped && (event.error === "language-not-supported" || event.error === "bad-grammar") && index + 1 < variants.length) {
        retrying = true;
        return;
      }
      handlers.onError(event.error);
    };
    recognition.onend = () => {
      if (retrying) {
        if (!attempt(index + 1)) handlers.onEnd();
        return;
      }
      handlers.onEnd();
    };
    try {
      recognition.start();
      return true;
    } catch {
      return false;
    }
  };

  if (!attempt(0)) return null;
  return {
    stop: () => {
      stopped = true;
      (current as Recognition | null)?.stop();
    },
  };
}
