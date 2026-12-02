import { requireApiActor, json } from "@/server/api/http";
import { listMessageThread } from "@/server/messages/mailbox";

/** GET — one conversation for client polling (does not trigger RSC refresh). */
export async function GET(_request: Request, context: { params: Promise<{ threadId: string }> }) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const { threadId } = await context.params;
  if (!threadId?.trim()) {
    return json({ emails: [] });
  }

  const rows = await listMessageThread(guard.actor.userId, threadId.trim());
  return json({
    emails: rows.map((email) => ({
      ...email,
      time: email.time.toISOString(),
    })),
  });
}