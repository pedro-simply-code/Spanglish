"use client";

import { LunaVoiceSession } from "@/features/ai-practice/components/luna-voice";
import { useLunaLiveKitSpeech } from "@/features/ai-practice/components/use-luna-livekit-speech";
import type { AiConversationDetail } from "@/lib/ai-practice";
import { SPEAK_LIVEKIT_PATH } from "@/lib/luna-livekit";

/** Voice practice with Luna; TTS via LiveKit (Daniela, es-MX). */
export function LunaVoiceLiveKit({ conversation }: { conversation: AiConversationDetail }) {
  const speech = useLunaLiveKitSpeech(conversation.id);
  return (
    <LunaVoiceSession
      conversation={conversation}
      speech={speech}
      backHref={SPEAK_LIVEKIT_PATH}
      voiceSettings="speed"
      micMode="livekit"
      titleSuffix="LiveKit"
    />
  );
}