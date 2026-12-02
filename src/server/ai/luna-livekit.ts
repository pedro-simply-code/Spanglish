import { RoomConfiguration } from "@livekit/protocol";
import { AccessToken, AgentDispatchClient } from "livekit-server-sdk";
import { env } from "@/env";
import { getAiConversation } from "@/server/ai/conversations";
import {
  getLiveKitServerUrl,
  isLiveKitConfigured,
  sanitizeLiveKitRoomName,
} from "@/server/classes/livekit";
import { getLiveKitApiHost, getRoomServiceClient } from "@/server/classes/livekit-api";

/** ParticipantInfo.Kind.AGENT */
const PARTICIPANT_KIND_AGENT = 4;

function lunaDispatchClient(): AgentDispatchClient | null {
  const host = getLiveKitApiHost();
  if (!host || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return null;
  return new AgentDispatchClient(host, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
}

function benignDispatchError(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  return /already exists|duplicate dispatch/i.test(text);
}

function isAgentParticipant(identity: string, kind?: number) {
  return kind === PARTICIPANT_KIND_AGENT || identity.startsWith("agent-");
}

async function pruneExtraLunaAgents(roomName: string) {
  const roomClient = getRoomServiceClient();
  if (!roomClient) return;
  const participants = await roomClient.listParticipants(roomName).catch(() => []);
  const agents = participants.filter((row) => isAgentParticipant(row.identity, row.kind));
  if (agents.length <= 1) return;
  for (const row of agents.slice(0, -1)) {
    await roomClient.removeParticipant(roomName, row.identity).catch(() => undefined);
  }
}

/**
 * Like classroom Transcribe: explicit dispatch so the local `pnpm dev:luna` worker
 * gets a job. JWT room agents alone often never fire for Luna voice rooms.
 */
async function ensureLunaVoiceAgentDispatch(roomName: string, conversationId: string) {
  const agentName = env.LUNA_VOICE_AGENT_NAME!.trim();
  const client = lunaDispatchClient();
  if (!client) {
    throw new Error("LiveKit agent dispatch client not configured");
  }

  const roomClient = getRoomServiceClient();
  if (roomClient) {
    await roomClient
      .createRoom({ name: roomName, emptyTimeout: 300, departureTimeout: 30 })
      .catch(() => undefined);
    const participants = await roomClient.listParticipants(roomName).catch(() => []);
    const agentsInRoom = participants.filter((row) => isAgentParticipant(row.identity, row.kind));
    if (agentsInRoom.length > 0) {
      await pruneExtraLunaAgents(roomName);
      return;
    }
  }

  const rows = await client.listDispatch(roomName);
  await Promise.all(
    rows
      .filter((row) => row.agentName === agentName && row.id)
      .map((row) => client.deleteDispatch(row.id!, roomName).catch(() => undefined)),
  );

  try {
    await client.createDispatch(roomName, agentName, {
      metadata: JSON.stringify({ conversationId }),
    });
  } catch (error) {
    if (!benignDispatchError(error)) throw error;
  }
}

export function lunaVoiceRoomName(conversationId: string) {
  return sanitizeLiveKitRoomName(`luna-voice-${conversationId}`);
}

export function isLunaVoiceLiveKitConfigured() {
  return Boolean(isLiveKitConfigured() && env.LUNA_VOICE_AGENT_NAME);
}

type SessionActor = { userId: string; displayName: string };

export async function createLunaLiveKitSession(actor: SessionActor, conversationId: string) {
  if (!isLunaVoiceLiveKitConfigured()) {
    return { ok: false as const, error: "livekit" as const };
  }

  const conversation = await getAiConversation(actor.userId, conversationId);
  if (!conversation || conversation.mode !== "voice") {
    return { ok: false as const, error: "invalid" as const };
  }

  const roomName = lunaVoiceRoomName(conversationId);
  const ttlSeconds = env.MEETING_TOKEN_TTL_MINUTES * 60;
  const identity = sanitizeLiveKitRoomName(`student-${actor.userId}`).slice(0, 60);

  const token = new AccessToken(env.LIVEKIT_API_KEY!, env.LIVEKIT_API_SECRET!, {
    identity,
    name: actor.displayName,
    ttl: ttlSeconds,
    metadata: JSON.stringify({ conversationId, kind: "luna-voice" }),
  });

  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canUpdateOwnMetadata: false,
  });

  token.roomConfig = new RoomConfiguration({
    emptyTimeout: 300,
    departureTimeout: 30,
  });

  try {
    await ensureLunaVoiceAgentDispatch(roomName, conversationId);
  } catch {
    return { ok: false as const, error: "livekit" as const };
  }

  const jwt = await token.toJwt();

  return {
    ok: true as const,
    data: {
      roomName,
      token: jwt,
      serverUrl: getLiveKitServerUrl()!,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    },
  };
}