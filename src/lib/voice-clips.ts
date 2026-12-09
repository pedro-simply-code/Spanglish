import manifest from "@/lib/voice-clips.json";

/*
 * Recorded Spanish voices (made once with Piper, free and offline: see
 * scripts/voices). Each clip is an MP3 in public/audio/voices named after the
 * text and the voice (female or male), so the same sentence always finds its
 * clip. `voice-clips.json` lists the clips that exist; anything without a
 * clip is read by the browser's voice instead (spanish-tts.ts).
 */

export type ClipGender = "female" | "male";

/** Where the clips are served from (public/audio/voices). */
export const VOICE_CLIP_URL = "/audio/voices";

const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

/** File name (without .mp3) of the clip of `text` in a voice: a short hash of both. */
export function voiceClipName(text: string, gender: ClipGender) {
  const input = `${gender}|${normalize(text)}`;
  // FNV-1a, 32 bits (same result in the browser and in the generator script).
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${gender === "female" ? "f" : "m"}-${hash.toString(16).padStart(8, "0")}-${input.length}`;
}

const AVAILABLE = new Set<string>(manifest.files);

export const hasVoiceClip = (text: string, gender: ClipGender) => AVAILABLE.has(voiceClipName(text, gender));

let current: HTMLAudioElement | null = null;

/** Stops the clip that is playing, if any (its promise resolves as finished). */
export function stopVoiceClip() {
  const audio = current;
  current = null;
  audio?.pause();
}

/**
 * Plays the recorded clip of `text` (stops any other). Resolves true when it
 * finished or was stopped, false when there is no clip or it could not play
 * (then the caller uses the browser's voice).
 */
export function playVoiceClip(text: string, gender: ClipGender, rate = 1): Promise<boolean> {
  const name = voiceClipName(text, gender);
  if (!AVAILABLE.has(name) || typeof Audio === "undefined") return Promise.resolve(false);
  stopVoiceClip();
  const audio = new Audio(`${VOICE_CLIP_URL}/${name}.mp3`);
  audio.playbackRate = rate;
  current = audio;
  return new Promise((resolve) => {
    let started = false;
    const finish = (played: boolean) => {
      audio.onended = audio.onpause = audio.onerror = null;
      if (current === audio) current = null;
      resolve(played);
    };
    audio.onended = () => finish(true);
    audio.onpause = () => finish(true);
    audio.onerror = () => finish(started);
    audio
      .play()
      .then(() => {
        started = true;
      })
      .catch(() => finish(false));
  });
}
