import { DEFAULT_PAGE_SIZE, parsePageParam } from "@/lib/pagination";
import { apiError, json, requireApiActor } from "@/server/api/http";
import { sendAcademyMessage, listMailboxPage } from "@/server/messages/mailbox";
import type { EmailFilterId } from "@/features/email";

const folders = new Set<EmailFilterId>(["inbox", "sent", "trash", "starred", "important"]);

/** GET /api/v1/messages?folder=inbox&page=1&q= */
export async function GET(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const url = new URL(request.url);
  const folderParam = url.searchParams.get("folder") ?? "inbox";
  const folder = folders.has(folderParam as EmailFilterId) ? (folderParam as EmailFilterId) : "inbox";
  const page = parsePageParam(url.searchParams.get("page") ?? undefined);
  const q = url.searchParams.get("q") ?? "";

  const result = await listMailboxPage(guard.actor.userId, {
    filter: folder,
    search: q,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  return json({
    folder,
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
    messages: result.emails.map((email) => ({
      id: email.id,
      subject: email.subject,
      excerpt: email.emailExcerpt,
      from: email.from,
      counterpartEmail: email.counterpartEmail,
      createdAt: email.time.toISOString(),
      unread: email.unread,
      mailbox: email.mailbox,
      hasAttachments: email.attachments.length > 0,
    })),
  });
}

/** POST /api/v1/messages — send academy mail */
export async function POST(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;

  const body = (await request.json().catch(() => null)) as {
    toEmails?: string[];
    subject?: string;
    body?: string;
    sessionId?: string | null;
    replyToMessageId?: string | null;
  } | null;

  if (!body?.toEmails?.length || !body.subject || !body.body) {
    return apiError(400, "INVALID_BODY", "toEmails, subject, and body are required.");
  }

  const result = await sendAcademyMessage(guard.actor, {
    toEmails: body.toEmails,
    subject: body.subject,
    body: body.body,
    sessionId: body.sessionId ?? null,
    replyToMessageId: body.replyToMessageId ?? null,
  });

  if (!result.ok) return apiError(400, "SEND_FAILED", result.message);

  return json({ ok: true, messageId: result.messageId, message: result.message });
}