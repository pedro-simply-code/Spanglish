import { AgentDispatchClient } from "livekit-server-sdk";
import { env } from "@/env";
import { getLiveKitApiHost, getRoomServiceClient } from "@/server/classes/livekit-api";
import { isClassroomAgentConfigured, isLiveKitConfigured } from "@/server/classes/livekit";

/** ParticipantInfo.Kind.AGENT */
const PARTICIPANT_KIND_AGENT = 4;

function isAgentParticipant(identity: string, kind?: number) {
  return kind === PARTICIPANT_KIND_AGENT || identity.startsWith("agent-");
}

async function listAgentParticipants(roomName: string) {
  const roomClient = getRoomServiceClient();
  if (!roomClient) return [];
  const participants = await roomClient.listParticipants(roomName);
  return participants.filter((row) => isAgentParticipant(row.identity, row.kind));
}

/** When old dispatches piled up, keep one transcriber in the room. */
async function pruneExtraClassroomAgents(roomName: string) {
  const agents = await listAgentParticipants(roomName);
  if (agents.length <= 1) return;
  const roomClient = getRoomServiceClient();
  if (!roomClient) return;
  for (const row of agents.slice(0, -1)) {
    await roomClient.removeParticipant(roomName, row.identity).catch(() => undefined);
  }
}

async function clearClassroomAgentDispatches(client: AgentDispatchClient, roomName: string, agentName: string) {
  const rows = await client.listDispatch(roomName);
  await Promise.all(
    rows
      .filter((row) => row.agentName === agentName && row.id)
      .map((row) => client.deleteDispatch(row.id, roomName).catch(() => undefined)),
  );
}

function getAgentDispatchClient(): AgentDispatchClient | null {
  if (!isLiveKitConfigured() || !isClassroomAgentConfigured()) return null;
  const host = getLiveKitApiHost();
  if (!host || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return null;
  return new AgentDispatchClient(host, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
}

function benignDispatchError(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  return /already exists|duplicate dispatch/i.test(text);
}

/** Disconnects the transcriber and clears pending dispatches (Transcribe off). */
export async function releaseClassroomAgentFromRoom(roomName: string): Promise<{ ok: boolean; message: string }> {
  const client = getAgentDispatchClient();
  if (!client) {
    return { ok: false, message: "Classroom agent is not configured." };
  }

  const agentName = env.CLASSROOM_AGENT_NAME!.trim();
  try {
    const agents = await listAgentParticipants(roomName);
    const roomClient = getRoomServiceClient();
    if (roomClient) {
      await Promise.all(
        agents.map((row) => roomClient.removeParticipant(roomName, row.identity).catch(() => undefined)),
      );
    }
    await clearClassroomAgentDispatches(client, roomName, agentName);
    return { ok: true, message: "Transcriber released." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not release the transcriber.";
    return { ok: false, message };
  }
}

/**
 * Sends the classroom transcriber if the room has none. Does not disconnect an
 * agent that is already connected (avoids a false “not joined” gap on Transcribe).
 */
export async function ensureClassroomAgentDispatch(
  roomName: string,
  classId: string,
): Promise<{ ok: boolean; message: string }> {
  const client = getAgentDispatchClient();
  if (!client) {
    return { ok: false, message: "Classroom agent is not configured." };
  }

  const agentName = env.CLASSROOM_AGENT_NAME!.trim();
  try {
    const inRoom = await listAgentParticipants(roomName);
    if (inRoom.length > 0) {
      await pruneExtraClassroomAgents(roomName);
      return { ok: true, message: "Transcriber already in the room." };
    }

    // Drop stale dispatches (e.g. worker restarted) so LiveKit assigns a new job.
    await clearClassroomAgentDispatches(client, roomName, agentName);
    await client.createDispatch(roomName, agentName, {
      metadata: JSON.stringify({ classId }),
    });
    return { ok: true, message: "Transcriber dispatched." };
  } catch (error) {
    if (benignDispatchError(error)) {
      return { ok: true, message: "Transcriber already requested for this room." };
    }
    const message = error instanceof Error ? error.message : "Could not request the transcriber.";
    return { ok: false, message };
  }
}