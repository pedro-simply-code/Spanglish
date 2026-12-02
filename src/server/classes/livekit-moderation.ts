import { TrackSource } from "@livekit/protocol";
import { getTranslations } from "next-intl/server";
import { isStaffGuestIdentity } from "@/lib/classroom-identities";
import { getRoomServiceClient } from "@/server/classes/livekit-api";

/** ParticipantInfo.Kind.AGENT */
const PARTICIPANT_KIND_AGENT = 4;

type MuteAllOptions = {
  /** Never mute these identities (e.g. the class teacher). */
  skipIdentities?: Iterable<string>;
};

export async function muteAllRemoteTracks(roomName: string, options: MuteAllOptions = {}) {
  const t = await getTranslations("classroom");
  const client = getRoomServiceClient();
  if (!client) {
    return { ok: false as const, message: t("moderation.apiNotConfigured") };
  }

  const skip = new Set(options.skipIdentities ?? []);
  const participants = await client.listParticipants(roomName);
  const muteJobs: Promise<unknown>[] = [];

  for (const participant of participants) {
    if (skip.has(participant.identity) || isStaffGuestIdentity(participant.identity)) {
      continue;
    }
    if (participant.kind === PARTICIPANT_KIND_AGENT || participant.identity.startsWith("agent-")) {
      continue;
    }
    for (const track of participant.tracks) {
      const isAudio =
        track.source === TrackSource.MICROPHONE ||
        track.source === TrackSource.SCREEN_SHARE_AUDIO;

      if (isAudio && !track.muted) {
        muteJobs.push(
          client
            .mutePublishedTrack(roomName, participant.identity, track.sid, true)
            .catch(() => undefined),
        );
      }
    }
  }

  await Promise.all(muteJobs);

  return {
    ok: true as const,
    message: muteJobs.length
      ? t("moderation.mutedCount", { count: muteJobs.length })
      : t("moderation.noActiveAudio"),
  };
}

export async function muteParticipantMicrophone(roomName: string, identity: string) {
  const t = await getTranslations("classroom");
  const client = getRoomServiceClient();
  if (!client) {
    return { ok: false as const, message: t("moderation.apiNotConfigured") };
  }

  if (isStaffGuestIdentity(identity.trim())) {
    return {
      ok: false as const,
      message: t("moderation.staffNotMuted"),
    };
  }

  const participants = await client.listParticipants(roomName);
  const participant = participants.find((row) => row.identity === identity);
  if (!participant) {
    return { ok: false as const, message: t("moderation.participantNotFound") };
  }

  const muteJobs = participant.tracks
    .filter((track) => track.source === TrackSource.MICROPHONE && !track.muted)
    .map((track) =>
      client
        .mutePublishedTrack(roomName, participant.identity, track.sid, true)
        .catch(() => undefined),
    );
  await Promise.all(muteJobs);

  return {
    ok: true as const,
    message: muteJobs.length ? t("moderation.participantMuted") : t("moderation.alreadyMuted"),
  };
}
/**
 * Closes the LiveKit room for everyone: every participant is disconnected
 * (reason ROOM_DELETED). Used when the teacher ends the class on purpose.
 */
export async function closeLiveKitRoom(roomName: string) {
  const client = getRoomServiceClient();
  if (!client) return false;
  try {
    await client.deleteRoom(roomName);
    return true;
  } catch {
    // Already gone (everyone left) or never created.
    return false;
  }
}
