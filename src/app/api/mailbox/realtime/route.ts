import { requireApiActor, json } from "@/server/api/http";
import { listAcademyRealtimeMessages } from "@/server/realtime/academy-events";

/** GET — new academy mail events since `since` (ISO). */
export async function GET(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const sinceIso = new URL(request.url).searchParams.get("since") ?? new Date(0).toISOString();
  const since = new Date(sinceIso);
  if (Number.isNaN(since.getTime())) {
    return json({ messages: [] });
  }

  const messages = await listAcademyRealtimeMessages(guard.actor.userId, since);
  return json({ messages });
}