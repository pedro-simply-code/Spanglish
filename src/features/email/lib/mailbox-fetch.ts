import type { Email, EmailFilterId } from "@/features/email/types";
import type { AcademyRealtimeMessage } from "@/features/realtime/types";

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(`mailbox_fetch_${response.status}`);
  return (await response.json()) as T;
}

export async function fetchMailboxPage(input: {
  filter: EmailFilterId;
  search?: string;
  sessionId?: string | null;
  page?: number;
}) {
  const params = new URLSearchParams({ folder: input.filter });
  if (input.page) params.set("page", String(input.page));
  if (input.search?.trim()) params.set("q", input.search.trim());
  if (input.sessionId) params.set("session", input.sessionId);

  const payload = await readJson<{ emails: Email[]; total: number; page: number }>(
    await fetch(`/api/mailbox/page?${params.toString()}`, { credentials: "include" }),
  );
  return payload;
}

export async function fetchMessageThread(threadId: string) {
  const payload = await readJson<{ emails: Email[] }>(
    await fetch(`/api/mailbox/thread/${encodeURIComponent(threadId)}`, { credentials: "include" }),
  );
  return payload.emails;
}

export async function markMailboxMessageRead(messageId: string) {
  const response = await fetch("/api/mailbox/read", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId }),
  });
  if (!response.ok) throw new Error(`mailbox_read_${response.status}`);
}

export async function fetchMailboxRealtimeSince(sinceIso: string): Promise<AcademyRealtimeMessage[]> {
  const params = new URLSearchParams({ since: sinceIso });
  const payload = await readJson<{ messages: AcademyRealtimeMessage[] }>(
    await fetch(`/api/mailbox/realtime?${params.toString()}`, { credentials: "include" }),
  );
  return payload.messages;
}