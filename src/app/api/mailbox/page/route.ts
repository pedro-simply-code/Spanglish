import { DEFAULT_PAGE_SIZE, parsePageParam } from "@/lib/pagination";
import { requireApiActor, json } from "@/server/api/http";
import { listMailboxPage } from "@/server/messages/mailbox";
import type { EmailFilterId } from "@/features/email/types";

const folders = new Set<EmailFilterId>(["inbox", "sent", "trash", "starred", "important"]);

/** GET — mailbox page for client polling (does not trigger RSC refresh). */
export async function GET(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const url = new URL(request.url);
  const folderParam = url.searchParams.get("folder") ?? "inbox";
  const folder = folders.has(folderParam as EmailFilterId) ? (folderParam as EmailFilterId) : "inbox";
  const page = parsePageParam(url.searchParams.get("page") ?? undefined);
  const q = url.searchParams.get("q") ?? "";
  const sessionId = url.searchParams.get("session")?.trim() || undefined;

  const result = await listMailboxPage(guard.actor.userId, {
    filter: folder,
    search: q,
    sessionId,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  return json({
    emails: result.emails.map((email) => ({
      ...email,
      time: email.time.toISOString(),
    })),
    total: result.total,
    page: result.page,
  });
}