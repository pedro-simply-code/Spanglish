/** Shared by the classroom (client) and the transcript repository (server). */

import type { TranscriptSpeakerRole } from "@/lib/lesson-summary";

/**
 * Text-stream topic the classroom agent publishes live captions on (the
 * LiveKit convention). Attributes: `lk.transcription_final` ("true"/"false"),
 * `lk.segment_id`, and `spanglish.speaker` / `spanglish.speaker_name` for who spoke.
 */
export const TRANSCRIPTION_TOPIC = "lk.transcription";
export const CAPTION_ATTR_FINAL = "lk.transcription_final";
export const CAPTION_ATTR_SEGMENT = "lk.segment_id";
export const CAPTION_ATTR_SPEAKER = "spanglish.speaker";
export const CAPTION_ATTR_SPEAKER_NAME = "spanglish.speaker_name";

/** Stable id for a caption line (must match agent/classroom-agent.ts uploader ids). */
export function captionLineId(speakerIdentity: string, segmentId: string) {
  return `${speakerIdentity}-${segmentId}`.slice(0, 160);
}

export function normalizeCaptionText(text: string) {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Parallel transcribers often differ only by punctuation or a trailing word. */
export function captionTextsLikelySame(a: string, b: string) {
  const left = normalizeCaptionText(a);
  const right = normalizeCaptionText(b);
  if (!left || !right) return false;
  if (left === right) return true;
  return left.includes(right) || right.includes(left);
}

/** A saved line of the class transcript. */
export type ClassTranscriptLine = {
  id: string;
  speakerIdentity: string;
  speakerName: string;
  speakerRole: TranscriptSpeakerRole | null;
  text: string;
  lang: string;
  at: string;
};
