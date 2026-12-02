"use server";

import { getActor } from "@/server/auth/session";
import { listAcademyRealtimeMessages } from "@/server/realtime/academy-events";

/** Fallback when WebSocket/SSE is down: only rows newer than `sinceIso`. */
export async function listAcademyRealtimeSinceAction(sinceIso: string) {
  const actor = await getActor();
  const since = new Date(sinceIso);
  if (Number.isNaN(since.getTime())) return [];
  return listAcademyRealtimeMessages(actor.userId, since);
}