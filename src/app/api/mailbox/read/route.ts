import { requireApiActor, json, apiError } from "@/server/api/http";
import { markMessageRead } from "@/server/messages/mailbox";

/** POST { messageId } — mark one inbox message read without RSC refresh. */
export async function POST(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const body = (await request.json().catch(() => null)) as { messageId?: string } | null;
  const messageId = body?.messageId?.trim();
  if (!messageId) return apiError(400, "INVALID_BODY", "messageId is required.");

  await markMessageRead(guard.actor.userId, messageId);
  return json({ ok: true });
}