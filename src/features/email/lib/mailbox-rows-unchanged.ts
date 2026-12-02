import type { Email } from "@/features/email/types";

export function mailboxRowsUnchanged(previous: Email[], next: Email[]) {
  if (previous.length !== next.length) return false;
  return previous.every(
    (row, index) =>
      row.id === next[index]?.id &&
      row.emailExcerpt === next[index]?.emailExcerpt &&
      row.unread === next[index]?.unread &&
      row.threadMessageCount === next[index]?.threadMessageCount &&
      row.time.getTime() === next[index]?.time.getTime(),
  );
}