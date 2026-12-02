/**
 * Luna voice agent: Cartesia Daniela (TTS) + Deepgram (student mic STT) via LiveKit Inference.
 * The app still runs LLM turns; this agent handles audio in and out of the room.
 */
import { fileURLToPath } from "node:url";
import {
  AutoSubscribe,
  cli,
  defineAgent,
  inference,
  log,
  ServerOptions,
  stt,
} from "@livekit/agents";
import { TrackSource } from "@livekit/protocol";
import {
  AudioSource,
  AudioStream,
  LocalAudioTrack,
  ParticipantKind,
  RoomEvent,
  TrackKind,
  TrackPublishOptions,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
  type Room,
} from "@livekit/rtc-node";

const AGENT_NAME = process.env.LUNA_VOICE_AGENT_NAME || "spanglish-luna-voice";
const TTS_TOPIC = "spanglish.luna.tts";
const STT_TOPIC = "spanglish.luna.stt";
const DANIELA_VOICE =
  process.env.LUNA_LIVEKIT_VOICE || "cartesia/sonic-3:5c5ad5e7-1020-476b-8b91-fdcbe9cc313c";
const TTS_LINE_TIMEOUT_MS = 60_000;
const STT_MODEL = process.env.LUNA_STT_MODEL || process.env.STT_MODEL || "deepgram/nova-3";
const STT_LANGUAGE = process.env.LUNA_STT_LANGUAGE || "es";
const INTERIM_EVERY_MS = 300;

type SpeakMessage = {
  type: "speak";
  requestId: string;
  text: string;
  rate?: "slow" | "normal" | "fast";
};
type CancelMessage = { type: "cancel" };
type ClientMessage = SpeakMessage | CancelMessage;

const SPEED: Record<NonNullable<SpeakMessage["rate"]>, number> = {
  slow: 0.85,
  normal: 1,
  fast: 1.15,
};

function publishStt(room: Room, body: { type: "interim" | "final"; text: string }) {
  void room.localParticipant?.publishData(new TextEncoder().encode(JSON.stringify(body)), {
    reliable: body.type === "final",
    topic: STT_TOPIC,
  });
}

/** Deepgram on the student mic → data channel for the browser UI. */
function transcribeStudent(room: Room, participant: RemoteParticipant, track: RemoteTrack) {
  const recognizer = new inference.STT({
    model: STT_MODEL,
    language: STT_LANGUAGE,
    modelOptions: { punctuate: true, smart_format: true, interim_results: true },
  });
  const speech = recognizer.stream();
  const audio = new AudioStream(track, { sampleRate: 16000, numChannels: 1 });
  let stopped = false;
  let lastInterimAt = 0;

  void (async () => {
    try {
      for await (const frame of audio) {
        if (stopped) break;
        speech.pushFrame(frame);
      }
    } catch (error) {
      if (!stopped) log().warn({ error, identity: participant.identity }, "luna student audio ended");
    } finally {
      if (!stopped) {
        try {
          speech.endInput();
        } catch {
          /* stream already closed */
        }
      }
    }
  })();

  void (async () => {
    try {
      for await (const event of speech) {
        const alternative = event.alternatives?.[0];
        const text = alternative?.text?.trim();
        if (!text) continue;
        if (event.type === stt.SpeechEventType.INTERIM_TRANSCRIPT) {
          const now = Date.now();
          if (now - lastInterimAt < INTERIM_EVERY_MS) continue;
          lastInterimAt = now;
          publishStt(room, { type: "interim", text });
        } else if (event.type === stt.SpeechEventType.FINAL_TRANSCRIPT) {
          publishStt(room, { type: "final", text });
          lastInterimAt = 0;
        }
      }
    } catch (error) {
      if (!stopped) log().error({ error, identity: participant.identity }, "luna stt stopped");
    }
  })();

  return async () => {
    stopped = true;
    try {
      speech.endInput();
    } catch {
      /* closed */
    }
    await audio.cancel().catch(() => undefined);
    try {
      speech.close();
    } catch {
      /* closed */
    }
  };
}

export default defineAgent({
  entry: async (ctx) => {
    const [ttsModel, ttsVoice] = (() => {
      const colon = DANIELA_VOICE.lastIndexOf(":");
      if (colon > 0 && DANIELA_VOICE.includes("/")) {
        return [DANIELA_VOICE.slice(0, colon), DANIELA_VOICE.slice(colon + 1)];
      }
      return ["cartesia/sonic-3", DANIELA_VOICE];
    })();

    const tts = new inference.TTS({
      model: ttsModel,
      voice: ttsVoice,
      language: "es",
    });

    await ctx.connect(undefined, AutoSubscribe.AUDIO_ONLY);
    const { room } = ctx;
    log().info({ room: room.name, ttsModel, ttsVoice }, "luna voice agent in room");

    const source = new AudioSource(tts.sampleRate, tts.numChannels);
    const track = LocalAudioTrack.createAudioTrack("luna-voice", source);
    await room.localParticipant?.publishTrack(
      track,
      new TrackPublishOptions({ source: TrackSource.SOURCE_MICROPHONE }),
    );

    const active = new Map<string, () => Promise<void>>();

    const stopStudent = async (participantKey: string) => {
      const end = active.get(participantKey);
      active.delete(participantKey);
      await end?.();
    };

    const startStudentTrack = (
      studentTrack: RemoteTrack,
      publication: RemoteTrackPublication,
      participant: RemoteParticipant,
    ) => {
      if (studentTrack.kind !== TrackKind.KIND_AUDIO || participant.kind === ParticipantKind.AGENT) return;
      const micSource = publication.source;
      if (micSource !== undefined && micSource !== TrackSource.MICROPHONE) return;
      const participantKey = participant.identity;
      void (async () => {
        await stopStudent(participantKey);
        const stop = transcribeStudent(room, participant, studentTrack);
        active.set(participantKey, stop);
      })();
    };

    room.on(RoomEvent.TrackSubscribed, (studentTrack, publication, participant) => {
      startStudentTrack(studentTrack as RemoteTrack, publication as RemoteTrackPublication, participant);
    });
    room.on(RoomEvent.TrackUnsubscribed, (_t, _publication, participant) => {
      void stopStudent(participant.identity);
    });
    room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
      void stopStudent(participant.identity);
    });
    for (const participant of room.remoteParticipants.values()) {
      for (const publication of participant.trackPublications.values()) {
        if (publication.track) {
          startStudentTrack(
            publication.track as RemoteTrack,
            publication as RemoteTrackPublication,
            participant,
          );
        }
      }
    }

    let cancelGeneration = 0;
    let chain: Promise<void> = Promise.resolve();

    const speakDone = async (requestId: string, ok: boolean) => {
      await room.localParticipant?.publishData(
        new TextEncoder().encode(JSON.stringify({ type: "done", requestId, ok })),
        { reliable: true, topic: TTS_TOPIC },
      );
    };

    const speakLine = async (message: SpeakMessage) => {
      const generation = cancelGeneration;
      const rate = message.rate ?? "normal";
      const stream = tts.stream();
      stream.updateOptions({ modelOptions: { speed: SPEED[rate] } });
      stream.pushText(message.text);
      stream.endInput();

      let spoke = false;
      let frameCount = 0;
      const cancelled = () => generation !== cancelGeneration;
      const timedOut = { value: false };
      const timer = setTimeout(() => {
        timedOut.value = true;
      }, TTS_LINE_TIMEOUT_MS);

      try {
        for await (const event of stream) {
          if (cancelled() || timedOut.value) break;
          const frame = typeof event === "object" && event !== null && "frame" in event ? event.frame : undefined;
          if (!frame) continue;
          await source.captureFrame(frame);
          spoke = true;
          frameCount += 1;
        }
        if (timedOut.value && !cancelled()) {
          log().warn(
            { requestId: message.requestId, frameCount, preview: message.text.slice(0, 80) },
            "luna tts timed out",
          );
        } else if (!spoke && !cancelled()) {
          log().warn(
            { requestId: message.requestId, preview: message.text.slice(0, 80) },
            "luna tts produced no audio frames",
          );
        }
      } catch (error) {
        log().error({ error, requestId: message.requestId }, "luna tts failed");
        spoke = false;
      } finally {
        clearTimeout(timer);
        try {
          const closed = stream.close();
          if (closed && typeof (closed as Promise<void>).then === "function") {
            await (closed as Promise<void>).catch(() => undefined);
          }
        } catch {
          /* ignore */
        }
        await speakDone(message.requestId, spoke && generation === cancelGeneration && !timedOut.value);
      }
    };

    room.on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
      if (topic !== TTS_TOPIC) return;
      let parsed: ClientMessage;
      try {
        parsed = JSON.parse(new TextDecoder().decode(payload)) as ClientMessage;
      } catch {
        return;
      }
      if (parsed.type === "cancel") {
        cancelGeneration += 1;
        return;
      }
      if (parsed.type !== "speak" || !parsed.text?.trim() || !parsed.requestId) return;
      log().info(
        {
          requestId: parsed.requestId,
          chars: parsed.text.length,
          from: participant?.identity,
        },
        "luna tts speak requested",
      );
      chain = chain
        .then(() => speakLine(parsed))
        .catch((error) => log().error({ error, requestId: parsed.requestId }, "luna speak chain error"));
    });

    ctx.addShutdownCallback(async () => {
      cancelGeneration += 1;
      await Promise.all([...active.keys()].map((key) => stopStudent(key)));
      await chain;
      await tts.close();
    });
  },
});

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: AGENT_NAME }));