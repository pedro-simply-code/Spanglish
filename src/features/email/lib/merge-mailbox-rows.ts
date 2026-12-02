import type { Email } from "@/features/email/types";

/** Keeps UI checkbox state when the mailbox list is refreshed from the server. */
export function mergeMailboxRows(previous: Email[], incoming: Email[]): Email[] {
  const checkedThreadIds = new Set(previous.filter((row) => row.checked).map((row) => row.threadId));
  const checkedIds = new Set(previous.filter((row) => row.checked).map((row) => row.id));

  return incoming.map((row) => ({
    ...row,
    checked: checkedThreadIds.has(row.threadId) || checkedIds.has(row.id),
  }));
}