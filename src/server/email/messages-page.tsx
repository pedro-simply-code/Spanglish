import { EmailMailbox } from "@/features/email";
import type { EmailFilterId } from "@/features/email";
import { parsePageParam } from "@/lib/pagination";
import { getActor } from "@/server/auth/session";
import { listMessageDrafts } from "@/server/messages/drafts";
import { listMailboxPage } from "@/server/messages/mailbox";

const filters = new Set<EmailFilterId>(["inbox", "sent", "trash", "starred", "important", "draft"]);

function parseFilter(value: string | undefined): EmailFilterId {
  if (value && filters.has(value as EmailFilterId)) return value as EmailFilterId;
  return "inbox";
}

type EmailAppContentProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function EmailAppContent({ searchParams }: EmailAppContentProps) {
  const actor = await getActor();
  const params = await searchParams;
  const folder = parseFilter(typeof params.folder === "string" ? params.folder : undefined);
  const page = parsePageParam(typeof params.page === "string" ? params.page : undefined);
  const q = typeof params.q === "string" ? params.q : "";
  const sessionId = typeof params.session === "string" ? params.session.trim() || undefined : undefined;
  const draftId = typeof params.draft === "string" ? params.draft : undefined;

  if (folder === "draft") {
    const drafts = await listMessageDrafts(actor.userId);
    return (
      <EmailMailbox
        key={`draft-${draftId ?? "all"}`}
        initialEmails={[]}
        mailboxTotal={drafts.length}
        mailboxPage={1}
        mailboxFilter="draft"
        mailboxSearch=""
        drafts={drafts}
        draftId={draftId}
      />
    );
  }

  const { emails, total, page: currentPage } = await listMailboxPage(actor.userId, {
    filter: folder,
    search: q,
    sessionId,
    page,
  });

  return (
    <EmailMailbox
      key={`${folder}-${currentPage}-${q}-${sessionId ?? ""}`}
      initialEmails={emails}
      mailboxTotal={total}
      mailboxPage={currentPage}
      mailboxFilter={folder}
      mailboxSearch={q}
      mailboxSessionId={sessionId}
    />
  );
}