"use client";

import { type RemoteParticipant, Room, RoomEvent, Track } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { prepareLunaLiveKitSessionAction } from "@/features/ai-practice/actions";
import type { SpeechErrorKind, SpeechRate } from "@/features/ai-practice/components/use-spanish-speech";
import { DEFAULT_VOICE_PREFS, type VoicePrefs } from "@/lib/spanish-tts";
import {
  LUNA_STT_TOPIC,
  LUNA_TTS_TOPIC,
  type LunaSttAgentMessage,
  type LunaTtsAgentMessage,
  type LunaTtsClientMessage,
} from "@/lib/luna-livekit";

const SPEED: Record<SpeechRate, "slow" | "normal" | "fast"> = {
  slow: "slow",
  normal: "normal",
  fast: "fast",
};

const TTS_TIMEOUT_MS = 90_000;
const RATE_KEY = "spanglish.luna.livekit.rate";

/** The speed the student chose last time (saved in this browser), or null. */
function readStoredRate(): SpeechRate | null {
  try {
    const rate = window.localStorage.getItem(RATE_KEY);
    return rate && rate in SPEED ? (rate as SpeechRate) : null;
  } catch {
    return null;
  }
}
const noSubscription = () => () => {};

function estimateTtsPlaybackMs(text: string, rate: SpeechRate) {
  const factor = rate === "slow" ? 1.25 : rate === "fast" ? 0.82 : 1;
  return Math.min(TTS_TIMEOUT_MS, Math.max(2500, Math.ceil(text.length * 72 * factor) + 1200));
}
/** No Deepgram text while listening → same retry path as browser `recognition.onend`. */
const LISTEN_NO_SPEECH_MS = 12_000;
/** Max wait when the student taps start before the Luna worker joins. */
const AGENT_START_WAIT_MS = 120_000;

const prepareSessionFlight = new Map<
  string,
  ReturnType<typeof prepareLunaLiveKitSessionAction>
>();

function prepareSessionOnce(conversationId: string) {
  let flight = prepareSessionFlight.get(conversationId);
  if (!flight) {
    flight = prepareLunaLiveKitSessionAction(conversationId);
    prepareSessionFlight.set(conversationId, flight);
    void flight.finally(() => {
      if (prepareSessionFlight.get(conversationId) === flight) prepareSessionFlight.delete(conversationId);
    });
  }
  return flight;
}

type ListenHandlers = {
  onText: (text: string, final: boolean) => void;
  onError: (kind: SpeechErrorKind) => void;
  onEnd: () => void;
};

/**
 * Luna LiveKit: Daniela TTS + Deepgram STT in the agent (no Web Speech API).
 */
export function useLunaLiveKitSpeech(conversationId: string) {
  const roomRef = useRef<Room | null>(null);
  const agentAudioRef = useRef<HTMLAudioElement | null>(null);
  const agentTrackRef = useRef<Track | null>(null);
  const attachedAgentTrackSidRef = useRef<string | undefined>(undefined);
  const pendingRef = useRef(new Map<string, (ok: boolean) => void>());
  const listenHandlersRef = useRef<ListenHandlers | null>(null);
  const listeningRef = useRef(false);
  const finalsRef = useRef("");
  const lastSttFinalRef = useRef("");
  const speakChainRef = useRef(Promise.resolve());
  const noSpeechTimerRef = useRef<number | null>(null);
  const agentWaitersRef = useRef<Array<(ok: boolean) => void>>([]);
  const [livekitReady, setLivekitReady] = useState(false);
  const [connectError, setConnectError] = useState(false);
  const [agentReady, setAgentReady] = useState(false);
  const [agentMissing, setAgentMissing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  // Until the student changes them, the prefs use the speed saved last time.
  const storedRate = useSyncExternalStore(noSubscription, readStoredRate, () => null);
  const [chosenPrefs, setPrefsState] = useState<VoicePrefs | null>(null);
  const prefs = useMemo<VoicePrefs>(
    () => chosenPrefs ?? (storedRate ? { ...DEFAULT_VOICE_PREFS, rate: storedRate } : DEFAULT_VOICE_PREFS),
    [chosenPrefs, storedRate],
  );

  const setPrefs = useCallback((next: VoicePrefs) => {
    setPrefsState(next);
    try {
      window.localStorage.setItem(RATE_KEY, next.rate);
    } catch {
      /* private mode */
    }
  }, []);

  const clearListenIdle = useCallback(() => {
    if (noSpeechTimerRef.current !== null) {
      window.clearTimeout(noSpeechTimerRef.current);
      noSpeechTimerRef.current = null;
    }
  }, []);

  const scheduleListenIdleCheck = useCallback(() => {
    clearListenIdle();
    if (!listeningRef.current || !listenHandlersRef.current) return;
    noSpeechTimerRef.current = window.setTimeout(() => {
      noSpeechTimerRef.current = null;
      if (!listeningRef.current || !listenHandlersRef.current) return;
      const handlers = listenHandlersRef.current;
      listeningRef.current = false;
      listenHandlersRef.current = null;
      setListening(false);
      void roomRef.current?.localParticipant.setMicrophoneEnabled(false);
      handlers.onEnd();
    }, LISTEN_NO_SPEECH_MS);
  }, [clearListenIdle]);

  const roomHasLunaAgent = useCallback(() => {
    const room = roomRef.current;
    if (!room) return false;
    return [...room.remoteParticipants.values()].some((participant) => participant.isAgent);
  }, []);

  const notifyAgentJoined = useCallback(() => {
    if (!roomHasLunaAgent()) return;
    setAgentReady(true);
    setAgentMissing(false);
    const waiters = agentWaitersRef.current.splice(0);
    for (const done of waiters) done(true);
  }, [roomHasLunaAgent]);

  const waitForAgent = useCallback(
    async (timeoutMs = AGENT_START_WAIT_MS) => {
      if (roomHasLunaAgent()) {
        setAgentReady(true);
        setAgentMissing(false);
        return true;
      }
      setAgentMissing(false);
      if (roomHasLunaAgent()) {
        notifyAgentJoined();
        return true;
      }
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const complete = (ok: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          const index = agentWaitersRef.current.indexOf(onAgentJoined);
          if (index >= 0) agentWaitersRef.current.splice(index, 1);
          if (!ok) setAgentMissing(true);
          resolve(ok);
        };
        const timer = window.setTimeout(() => complete(false), timeoutMs);
        const onAgentJoined = (ok: boolean) => complete(ok);
        agentWaitersRef.current.push(onAgentJoined);
        if (roomHasLunaAgent()) {
          notifyAgentJoined();
        }
      });
    },
    [notifyAgentJoined, roomHasLunaAgent],
  );

  useEffect(() => {
    let cancelled = false;
    // The same Map lives for the whole hook; keep it for the cleanup.
    const pending = pendingRef.current;
    agentWaitersRef.current = [];
  void (async () => {
      const prep = await prepareSessionOnce(conversationId);
      if (cancelled) return;
      if (!prep.ok) {
        setConnectError(true);
        return;
      }
      const room = new Room({ adaptiveStream: false, dynacast: true });
      try {
        await room.connect(prep.serverUrl, prep.token, { autoSubscribe: true });
      } catch {
        if (!cancelled) setConnectError(true);
        return;
      }

      const detachAgentAudio = () => {
        const track = agentTrackRef.current;
        const el = agentAudioRef.current;
        if (track && el) track.detach(el);
        attachedAgentTrackSidRef.current = undefined;
        agentTrackRef.current = null;
      };

      /** One hidden <audio> reused; track.attach() per call would spawn duplicate players. */
      const attachAgentAudio = (track: Track, participant: RemoteParticipant) => {
        if (!participant.isAgent || track.kind !== Track.Kind.Audio) return;
        const sid = track.sid;
        if (sid && attachedAgentTrackSidRef.current === sid) return;

        detachAgentAudio();

        let el = agentAudioRef.current;
        if (!el) {
          el = document.createElement("audio");
          el.autoplay = true;
          el.volume = 1;
          el.muted = false;
          el.setAttribute("playsinline", "true");
          document.body.appendChild(el);
          agentAudioRef.current = el;
        }

        track.attach(el);
        agentTrackRef.current = track;
        attachedAgentTrackSidRef.current = sid;
        void room.startAudio().catch(() => undefined);
        void el.play().catch(() => undefined);
      };

      const markAgentPresent = () => notifyAgentJoined();

      const scheduleIdle = scheduleListenIdleCheck;

      room.on(RoomEvent.ParticipantConnected, (participant) => {
        if (participant.isAgent) markAgentPresent();
      });

      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        void room.startAudio().catch(() => undefined);
        void agentAudioRef.current?.play().catch(() => undefined);
      });

      room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        if (participant.isLocal || !participant.isAgent) return;
        markAgentPresent();
        attachAgentAudio(track, participant);
      });

      const completeTtsFromAgent = (payload: Uint8Array, topic?: string) => {
        if (topic && topic !== LUNA_TTS_TOPIC) return false;
        let message: LunaTtsAgentMessage;
        try {
          message = JSON.parse(new TextDecoder().decode(payload)) as LunaTtsAgentMessage;
        } catch {
          return false;
        }
        if (message.type !== "done" || !message.requestId) return false;
        const settle = pendingRef.current.get(message.requestId);
        if (!settle) return false;
        settle(message.ok);
        return true;
      };

      room.on(RoomEvent.DataReceived, (payload, _participant, _kind, topic) => {
        if (completeTtsFromAgent(payload, topic)) return;
        if (topic !== LUNA_STT_TOPIC || !listeningRef.current || !listenHandlersRef.current) return;
        let message: LunaSttAgentMessage;
        try {
          message = JSON.parse(new TextDecoder().decode(payload)) as LunaSttAgentMessage;
        } catch {
          return;
        }
        const text = message.text?.trim();
        if (!text) return;
        if (message.type === "final") {
          if (text === lastSttFinalRef.current) return;
          lastSttFinalRef.current = text;
          const prior = finalsRef.current.trim();
          if (!prior) finalsRef.current = text;
          else if (!prior.endsWith(text)) finalsRef.current = `${prior} ${text}`.trim();
          listenHandlersRef.current.onText(finalsRef.current, true);
        } else {
          const heard = `${finalsRef.current} ${text}`.trim();
          listenHandlersRef.current.onText(heard, false);
        }
        scheduleIdle();
      });

      for (const participant of room.remoteParticipants.values()) {
        if (!participant.isAgent) continue;
        for (const publication of participant.trackPublications.values()) {
          const remoteTrack = publication.track;
          if (remoteTrack?.kind === Track.Kind.Audio) {
            attachAgentAudio(remoteTrack, participant);
            break;
          }
        }
        markAgentPresent();
      }

      if (!cancelled) {
        roomRef.current = room;
        setLivekitReady(true);
      } else {
        await room.disconnect();
      }
    })();

    return () => {
      cancelled = true;
      for (const done of agentWaitersRef.current.splice(0)) done(false);
      clearListenIdle();
      pending.forEach((resolve) => resolve(false));
      pending.clear();
      // Start clean for the next conversation (these begin as false).
      setAgentReady(false);
      setAgentMissing(false);
      setConnectError(false);
      const track = agentTrackRef.current;
      const el = agentAudioRef.current;
      if (track && el) track.detach(el);
      agentTrackRef.current = null;
      attachedAgentTrackSidRef.current = undefined;
      el?.remove();
      agentAudioRef.current = null;
      void roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, [clearListenIdle, conversationId, notifyAgentJoined, scheduleListenIdleCheck]);

  const publish = useCallback(async (message: LunaTtsClientMessage) => {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.publishData(
      new TextEncoder().encode(JSON.stringify(message)),
      { reliable: true, topic: LUNA_TTS_TOPIC },
    );
  }, []);

  const interruptClientSpeech = useCallback(() => {
    speakChainRef.current = Promise.resolve();
    pendingRef.current.forEach((done) => done(false));
    pendingRef.current.clear();
    setSpeaking(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    interruptClientSpeech();
    void publish({ type: "cancel" });
  }, [interruptClientSpeech, publish]);

  const speakOne = useCallback(
    (text: string, rate: SpeechRate) =>
      new Promise<boolean>((resolve) => {
        if (!roomRef.current || !text.trim()) {
          resolve(true);
          return;
        }
        const requestId = crypto.randomUUID();
        const speed = SPEED[rate];
        let timers: number[] = [];
        let settled = false;
        const settle = (ok: boolean) => {
          if (settled) return;
          settled = true;
          for (const id of timers) window.clearTimeout(id);
          timers = [];
          pendingRef.current.delete(requestId);
          resolve(ok);
        };
        pendingRef.current.set(requestId, settle);
        timers = [
          window.setTimeout(() => settle(true), Math.round(estimateTtsPlaybackMs(text, rate) * 1.1)),
          window.setTimeout(() => settle(false), TTS_TIMEOUT_MS),
        ];
        void publish({ type: "speak", requestId, text, rate: speed }).catch(() => settle(false));
      }),
    [publish],
  );

  const speakQueued = useCallback(
    (text: string, options?: { rate?: SpeechRate }) => {
      const rate = options?.rate ?? prefs.rate;
      const job = speakChainRef.current.then(async () => {
        setSpeaking(true);
        listeningRef.current = false;
        setListening(false);
        void roomRef.current?.localParticipant.setMicrophoneEnabled(false);
        try {
          await roomRef.current?.startAudio().catch(() => undefined);
          return await speakOne(text, rate);
        } finally {
          setSpeaking(false);
        }
      });
      speakChainRef.current = job.then(() => undefined, () => undefined);
      return job;
    },
    [prefs.rate, speakOne],
  );

  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      // Do not send agent "cancel" here — it raced with "done" and left speaking stuck.
      interruptClientSpeech();
      void speakQueued(text).then(() => onEnd?.());
    },
    [interruptClientSpeech, speakQueued],
  );

  const requestMicrophone = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return false;
    try {
      await room.startAudio();
      await room.localParticipant.setMicrophoneEnabled(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const startListening = useCallback(
    async (handlers: ListenHandlers) => {
      const room = roomRef.current;
      if (!room || listeningRef.current) return;
      clearListenIdle();
      finalsRef.current = "";
      lastSttFinalRef.current = "";
      listenHandlersRef.current = handlers;
      listeningRef.current = true;
      setListening(true);
      try {
        await room.startAudio();
        await room.localParticipant.setMicrophoneEnabled(true);
        scheduleListenIdleCheck();
      } catch {
        listeningRef.current = false;
        listenHandlersRef.current = null;
        setListening(false);
        handlers.onError("permission");
      }
    },
    [clearListenIdle, scheduleListenIdleCheck],
  );

  const stopListening = useCallback(() => {
    const room = roomRef.current;
    clearListenIdle();
    listeningRef.current = false;
    listenHandlersRef.current = null;
    setListening(false);
    void room?.localParticipant.setMicrophoneEnabled(false);
  }, [clearListenIdle]);

  const cancelListening = useCallback(() => {
    clearListenIdle();
    listeningRef.current = false;
    listenHandlersRef.current = null;
    setListening(false);
    void roomRef.current?.localParticipant.setMicrophoneEnabled(false);
  }, [clearListenIdle]);

  const ready = livekitReady && !connectError;
  const sessionReady = ready && agentReady;

  return {
    canListen: ready,
    canSpeak: sessionReady,
    listening,
    speaking,
    voices: [],
    prefs,
    setPrefs,
    speak,
    speakQueued,
    stopSpeaking,
    requestMicrophone,
    startListening,
    stopListening,
    cancelListening,
    livekitReady: ready,
    connectError,
    agentReady,
    agentMissing,
    waitForAgent,
  };
}

export type LunaLiveKitSpeech = ReturnType<typeof useLunaLiveKitSpeech>;