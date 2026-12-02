/** Reliable data topic: client sends speak/cancel; agent sends done acks. */
export const LUNA_TTS_TOPIC = "spanglish.luna.tts";
/** Agent → client: student speech from Deepgram in the Luna room. */
export const LUNA_STT_TOPIC = "spanglish.luna.stt";

/** Cartesia Daniela (es-MX) via LiveKit Inference. */
export const LUNA_LIVEKIT_VOICE = "cartesia/sonic-3:5c5ad5e7-1020-476b-8b91-fdcbe9cc313c";

export const SPEAK_LIVEKIT_PATH = "/speak-livekit";

export type LunaTtsClientMessage =
  | { type: "speak"; requestId: string; text: string; rate?: "slow" | "normal" | "fast" }
  | { type: "cancel" };

export type LunaTtsAgentMessage = { type: "done"; requestId: string; ok: boolean };

export type LunaSttAgentMessage =
  | { type: "interim"; text: string }
  | { type: "final"; text: string };