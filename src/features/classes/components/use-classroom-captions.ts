"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ParticipantKind, RoomEvent, type Room } from "livekit-client";
import { getClassroomTranscriptAction } from "@/features/classes/classroom-actions";
import {
  CAPTION_ATTR_FINAL,
  CAPTION_ATTR_SEGMENT,
  CAPTION_ATTR_SPEAKER,
  CAPTION_ATTR_SPEAKER_NAME,
  TRANSCRIPTION_TOPIC,
} from "@/features/classes/classroom-protocol";
import { captionLineId, captionTextsLikelySame } from "@/lib/class-captions";

/*
 * Live captions from the classroom agent (agent/classroom-agent.ts). The agent
 * joins the room, transcribes each participant on its own (Deepgram Nova-3,
 * Spanish and English mixed) and publishes every line on the `lk.transcription`
 * text stream; it also saves the final lines as the class transcript, so the
 * browsers here only listen.
 */

export type CaptionLineView = {
  id: string;
  identity: string;
  name: string;
  text: string;
  final: boolean;
  /** When the line was first heard (ms). */
  at: number;
  updatedAt: number;
};

/** Lines kept in the room's transcript panel. */
const MAX_LINES = 2000;
const INTERIM_LINE_TTL_MS = 10000;
/** Extra transcribers (old dispatches) may emit the same final within this window. */
const FINAL_DUPLICATE_MS = 20_000;

function dedupeCaptionLinesForDisplay(lines: CaptionLineView[]): CaptionLineView[] {
  const out: CaptionLineView[] = [];
  for (const line of lines) {
    if (line.final) {
      const dup = out.some(
        (item) =>
          item.final &&
          item.identity === line.identity &&
          captionTextsLikelySame(item.text, line.text),
      );
      if (dup) continue;
    }
    out.push(line);
  }
  return out;
}

type UseClassroomCaptionsArgs = {
  room: Room | null;
  classId: string;
  guestJoinToken?: string | null;
};

/** Whether the classroom agent is in the room (transcribing). */
function agentPresent(room: Room | null) {
  if (!room) return false;
  return [...room.remoteParticipants.values()].some(
    (participant) =>
      participant.isAgent ||
      participant.kind === ParticipantKind.AGENT ||
      participant.identity.startsWith("agent-"),
  );
}

export function useClassroomCaptions({ room, classId, guestJoinToken }: UseClassroomCaptionsArgs) {
  const [lines, setLines] = useState<CaptionLineView[]>([]);
  // Is the agent in the room? (it joins a moment after the first person)
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!room) return () => undefined;
      room.on(RoomEvent.ParticipantConnected, onChange);
      room.on(RoomEvent.ParticipantDisconnected, onChange);
      room.on(RoomEvent.Connected, onChange);
      return () => {
        room.off(RoomEvent.ParticipantConnected, onChange);
        room.off(RoomEvent.ParticipantDisconnected, onChange);
        room.off(RoomEvent.Connected, onChange);
      };
    },
    [room],
  );
  const active = useSyncExternalStore(subscribe, () => agentPresent(room), () => false);

  /** Adds a line, or updates it in place while it is still being spoken. */
  const upsertLine = useCallback((line: Omit<CaptionLineView, "updatedAt" | "at">) => {
    setLines((prev) => {
      const now = Date.now();
      const index = prev.findIndex((item) => item.id === line.id);
      if (index >= 0) {
        const next = prev.slice();
        next[index] = { ...next[index]!, ...line, updatedAt: now };
        return next;
      }

      let working = prev;
      if (line.final) {
        working = prev.filter(
          (item) =>
            item.final ||
            item.identity !== line.identity ||
            !captionTextsLikelySame(item.text, line.text),
        );
        const dup = working.findIndex(
          (item) =>
            item.final &&
            item.identity === line.identity &&
            captionTextsLikelySame(item.text, line.text) &&
            now - item.updatedAt < FINAL_DUPLICATE_MS,
        );
        if (dup >= 0) return working;
      }

      return [...working, { ...line, at: now, updatedAt: now }].slice(-MAX_LINES);
    });
  }, []);

  const historyLoadedKey = useRef<string | null>(null);

  // What was said before this person joined (or before a reload).
  useEffect(() => {
    if (!room) {
      historyLoadedKey.current = null;
      return;
    }
    const loadKey = `${classId}:${room.name ?? ""}`;
    if (historyLoadedKey.current === loadKey) return;
    historyLoadedKey.current = loadKey;

    let cancelled = false;
    void getClassroomTranscriptAction(classId, guestJoinToken).then((saved) => {
      if (cancelled || !saved.length) return;
      setLines((prev) => {
        const knownIds = new Set(prev.map((line) => line.id));
        const history = saved
          .filter((line) => !knownIds.has(line.id))
          .map((line) => {
            const at = Date.parse(line.at);
            return {
              id: line.id,
              identity: line.speakerIdentity,
              name: line.speakerName,
              text: line.text,
              final: true,
              at,
              updatedAt: at,
            };
          });
        return [...history, ...prev].slice(-MAX_LINES);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [room, classId, guestJoinToken]);

  // Lines from the agent as they are spoken.
  useEffect(() => {
    if (!room) return;
    room.registerTextStreamHandler(TRANSCRIPTION_TOPIC, (reader) => {
      const attributes = reader.info.attributes ?? {};
      const identity = attributes[CAPTION_ATTR_SPEAKER];
      if (!identity) return;
      void reader
        .readAll()
        .then((text) => {
          const body = text.trim();
          if (!body) return;
          const segmentId = attributes[CAPTION_ATTR_SEGMENT] || reader.info.id;
          const lineId = attributes[CAPTION_ATTR_SEGMENT]
            ? captionLineId(identity, attributes[CAPTION_ATTR_SEGMENT])
            : segmentId;
          upsertLine({
            id: lineId,
            identity,
            name:
              room.getParticipantByIdentity(identity)?.name ||
              attributes[CAPTION_ATTR_SPEAKER_NAME] ||
              identity,
            text: body.slice(0, 2000),
            final: attributes[CAPTION_ATTR_FINAL] === "true",
          });
        })
        .catch(() => undefined);
    });
    return () => {
      room.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
    };
  }, [room, upsertLine]);

  // Drop half-heard lines that never became final (speaker left, mic muted).
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setLines((prev) => {
        const next = prev.filter((line) => line.final || now - line.updatedAt < INTERIM_LINE_TTL_MS);
        return next.length === prev.length ? prev : next;
      });
    }, 2000);
    return () => window.clearInterval(id);
  }, []);

  const displayLines = useMemo(() => dedupeCaptionLinesForDisplay(lines), [lines]);

  return { lines: displayLines, active };
}
