"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { IconTrash } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import {
  deleteMessageDraftAction,
  getMailboxMessageAction,
  sendAcademyMessageAction,
  toggleMessageImportantAction,
  toggleMessageStarredAction,
  trashMessageAction,
} from "@/features/email/actions";
import {
  fetchMailboxPage,
  fetchMailboxRealtimeSince,
  fetchMessageThread,
  markMailboxMessageRead,
} from "@/features/email/lib/mailbox-fetch";
import { EmailBulkActions } from "@/features/email/components/email-bulk-actions";
import { EmailContent } from "@/features/email/components/email-content";
import { EmailFilter } from "@/features/email/components/email-filter";
import { EmailList } from "@/features/email/components/email-list";
import { EmailSearch } from "@/features/email/components/email-search";
import { QueryPagination } from "@/components/ui/query-pagination";
import type { Email, EmailFilterId } from "@/features/email/types";
import { DEFAULT_PAGE_SIZE, totalPages } from "@/lib/pagination";
import type { AcademyMessageAttachmentMeta } from "@/server/db/schema";
import type { MessageRecipient } from "@/server/messages/recipients";
import type { MessageDraftRow } from "@/server/messages/drafts";
import { mailboxRowsUnchanged } from "@/features/email/lib/mailbox-rows-unchanged";
import { mergeMailboxRows } from "@/features/email/lib/merge-mailbox-rows";
import { reviveEmail } from "@/features/email/lib/revive-email";
import { useAcademyRealtime, type AcademyRealtimeMessage } from "@/features/realtime";
import { useAppToast } from "@/lib/use-app-toast";

const drawerWidth = 240;
const MAILBOX_FALLBACK_SYNC_MS = 20_000;
const secdrawerWidth = 340;

function latestMailTimestamp(rows: Email[]) {
  return rows.reduce((best, row) => (row.time > best ? row.time : best), new Date(0));
}

type EmailMailboxProps = {
  initialEmails: Email[];
  mailboxTotal: number;
  mailboxPage: number;
  mailboxFilter: EmailFilterId;
  mailboxSearch: string;
  mailboxSessionId?: string;
  drafts?: MessageDraftRow[];
  draftId?: string;
};

export function EmailMailbox({
  initialEmails,
  mailboxTotal,
  mailboxPage,
  mailboxFilter,
  mailboxSearch,
  mailboxSessionId,
  drafts = [],
  draftId,
}: EmailMailboxProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("apps");
  const { showError, showSuccess } = useAppToast();
  const [pending, startTransition] = useTransition();

  const threadSessionId = mailboxSessionId ?? searchParams.get("session") ?? undefined;

  const composeInitial = useMemo(() => {
    if (searchParams.get("compose") !== "1") return null;
    return {
      to: searchParams.get("to") ?? "",
      subject: searchParams.get("subject") ?? "",
      body: searchParams.get("body") ?? "",
      sessionId: threadSessionId,
    };
  }, [searchParams, threadSessionId]);
  const composeOpen = searchParams.get("compose") === "1";

  // A deep link from a notification (?message=) to a message already in the
  // list opens it from the first render: inbox, thread selected, marked read.
  const [deepLinked] = useState(() => {
    const linkedId = searchParams.get("message");
    const linked = linkedId ? initialEmails.find((email) => email.id === linkedId) : undefined;
    return linked && !linked.trash ? linked : null;
  });
  const [emails, setEmails] = useState<Email[]>(() =>
    deepLinked?.inbox && deepLinked.unread
      ? initialEmails.map((email) => (email.id === deepLinked.id ? { ...email, unread: false } : email))
      : initialEmails,
  );
  const emailsRef = useRef(emails);
  const [filter, setFilter] = useState<EmailFilterId>(deepLinked ? "inbox" : mailboxFilter);
  const [search, setSearch] = useState(mailboxSearch);
  const pageCount = totalPages(mailboxTotal, DEFAULT_PAGE_SIZE);

  useEffect(() => {
  // Sync list rows after `router.refresh()` when folder/page/search stay the same.
    const timer = window.setTimeout(() => {
      setEmails((current) => {
        const merged = mergeMailboxRows(current, initialEmails);
        if (mailboxRowsUnchanged(current, merged)) return current;
        return merged;
      });
      setFilter(mailboxFilter);
      setSearch(mailboxSearch);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialEmails, mailboxFilter, mailboxSearch]);

  const pushMailboxQuery = (next: { folder?: EmailFilterId; page?: number; q?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.folder) params.set("folder", next.folder);
    if (next.page) params.set("page", String(next.page));
    else params.delete("page");
    const q = next.q ?? search;
    if (q.trim()) params.set("q", q.trim());
    else params.delete("q");
    params.delete("compose");
    router.push(`/apps/email?${params.toString()}`);
  };
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(deepLinked?.threadId ?? null);
  const selectedThreadIdRef = useRef<string | null>(null);
  const deepLinkHandled = useRef(false);
  const [composeDraft, setComposeDraft] = useState<{
    to?: string;
    recipients?: MessageRecipient[];
    subject?: string;
    body?: string;
    replyToMessageId?: string;
    sessionId?: string | null;
  } | null>(null);
  const [threadMessages, setThreadMessages] = useState<Email[]>([]);
  const threadMessagesRef = useRef<Email[]>([]);

  const lastMailEventCursorRef = useRef(
    (() => {
      const latest = latestMailTimestamp(initialEmails);
      return latest.getTime() > 0 ? latest.toISOString() : new Date(0).toISOString();
    })(),
  );
  const markedReadRef = useRef(new Set<string>());
  const [composeDraftId, setComposeDraftId] = useState<string | null>(draftId ?? null);

  const urlDraft = draftId ? drafts.find((row) => row.id === draftId) : undefined;
  const resolvedComposeDraft =
    composeDraft ??
    (urlDraft
      ? {
          to: urlDraft.toEmails[0],
          recipients: urlDraft.toEmails.map((email) => ({
            email,
            name: email,
            role: "student" as const,
            bounced: false,
          })),
          subject: urlDraft.subject,
          body: urlDraft.body,
        }
      : null);
  const resolvedComposeOpen = composeOpen || Boolean(urlDraft);
  const resolvedDraftId = composeDraftId ?? urlDraft?.id ?? null;
  const [isLeftSidebarOpen, setLeftSidebarOpen] = useState(false);
  const [isRightSidebarOpen, setRightSidebarOpen] = useState(Boolean(deepLinked));

  const lgUp = useMediaQuery((theme) => theme.breakpoints.up("lg"));
  const mdUp = useMediaQuery((theme) => theme.breakpoints.up("md"));

  const visibleEmails = emails;

  const activeEmail = useMemo(() => {
    if (!selectedThreadId) return undefined;
    const inThread = threadMessages.filter((row) => row.threadId === selectedThreadId);
    if (inThread.length) return inThread[inThread.length - 1];
    return emails.find((row) => row.threadId === selectedThreadId);
  }, [selectedThreadId, threadMessages, emails]);

  /** List row for the open thread — star/trash/important use this id, not the last bubble in the thread. */
  const mailboxRowForSelection = useMemo(() => {
    if (!selectedThreadId) return undefined;
    return emails.find((row) => row.threadId === selectedThreadId);
  }, [selectedThreadId, emails]);

  const toolbarTarget = useMemo(() => {
    if (mailboxRowForSelection) return mailboxRowForSelection;
    if (!selectedThreadId) return activeEmail;
    const inboxInThread = threadMessages.find((row) => row.inbox);
    return inboxInThread ?? activeEmail;
  }, [mailboxRowForSelection, selectedThreadId, threadMessages, activeEmail]);

  const loadThread = useCallback((threadId: string) => {
    void fetchMessageThread(threadId).then((rows) => {
      setThreadMessages(rows.map((row) => reviveEmail(row)));
    });
  }, []);

  const syncInFlight = useRef(false);
  const realtimeConnected = useRef(false);

  const syncMailboxList = useCallback(async () => {
    if (mailboxFilter === "draft" || document.hidden) return;
    const { emails: rows } = await fetchMailboxPage({
      filter: mailboxFilter,
      search: mailboxSearch,
      sessionId: threadSessionId ?? null,
      page: mailboxPage,
    });
    const incoming = rows.map((row) => reviveEmail(row));
    setEmails((current) => {
      const merged = mergeMailboxRows(current, incoming);
      if (mailboxRowsUnchanged(current, merged)) return current;
      return merged;
    });
    const latest = latestMailTimestamp(incoming);
    if (latest.getTime() > new Date(lastMailEventCursorRef.current).getTime()) {
      lastMailEventCursorRef.current = latest.toISOString();
    }
  }, [mailboxFilter, mailboxSearch, mailboxPage, threadSessionId]);

  const syncActiveThread = useCallback(async (threadId: string) => {
    if (!threadId || document.hidden) return;
    const rows = await fetchMessageThread(threadId);
    const revived = rows.map((row) => reviveEmail(row));
    const unchanged =
      threadMessagesRef.current.length === revived.length &&
      threadMessagesRef.current.every((message, index) => message.id === revived[index]?.id);
    if (!unchanged) {
      setThreadMessages(revived);
    }
    if (selectedThreadIdRef.current === threadId) {
      for (const msg of revived) {
        if (!msg.inbox || !msg.unread || markedReadRef.current.has(msg.id)) continue;
        markedReadRef.current.add(msg.id);
        void markMailboxMessageRead(msg.id);
      }
    }
    const latest = revived[revived.length - 1];
    if (!latest) return;
    setEmails((current) => {
      const next = current.map((row) =>
        row.threadId !== threadId
          ? row
          : {
              ...row,
              id: latest.id,
              subject: latest.subject,
              emailExcerpt: latest.emailExcerpt,
              time: latest.time,
              unread: row.threadId === selectedThreadIdRef.current ? false : latest.unread,
              threadMessageCount: revived.length,
              from: latest.from,
            },
      );
      if (mailboxRowsUnchanged(current, next)) return current;
      return next;
    });
    if (latest.time.getTime() > new Date(lastMailEventCursorRef.current).getTime()) {
      lastMailEventCursorRef.current = latest.time.toISOString();
    }
  }, []);

  const syncMailboxListRef = useRef(syncMailboxList);
  const syncActiveThreadRef = useRef(syncActiveThread);

  // Realtime handlers read the latest values through these refs; update them after each render.
  useLayoutEffect(() => {
    emailsRef.current = emails;
    threadMessagesRef.current = threadMessages;
    selectedThreadIdRef.current = selectedThreadId;
    syncMailboxListRef.current = syncMailboxList;
    syncActiveThreadRef.current = syncActiveThread;
  });

  const advanceMailCursor = (events: AcademyRealtimeMessage[]) => {
    for (const row of events) {
      if (row.createdAt > lastMailEventCursorRef.current) lastMailEventCursorRef.current = row.createdAt;
    }
  };

  const applyRealtimeMail = useCallback((messages: AcademyRealtimeMessage[]) => {
    const mail = messages.filter((row) => !row.isChat);
    if (!mail.length) return;

    const openThreadId = selectedThreadIdRef.current;
    const list = emailsRef.current;
    const threads = threadMessagesRef.current;

    const alreadySynced = mail.every((row) => {
      const listRow = list.find((item) => item.threadId === row.threadId);
      if (!listRow || listRow.id !== row.id) return false;
      if (openThreadId === row.threadId) {
        return threads.some((message) => message.id === row.id);
      }
      return true;
    });
    if (alreadySynced) {
      advanceMailCursor(mail);
      return;
    }

    advanceMailCursor(mail);
    let needsFullList = false;
    const newestByThread = new Map<string, AcademyRealtimeMessage>();
    const newCountByThread = new Map<string, number>();

    for (const row of mail) {
      const item = list.find((listRow) => listRow.threadId === row.threadId);
      if (!item) {
        needsFullList = true;
        continue;
      }
      if (item.id === row.id) continue;

      newCountByThread.set(row.threadId, (newCountByThread.get(row.threadId) ?? 0) + 1);
      const prev = newestByThread.get(row.threadId);
      if (!prev || row.createdAt > prev.createdAt) newestByThread.set(row.threadId, row);
    }

    if (needsFullList) {
      void syncMailboxListRef.current();
    } else if (newCountByThread.size > 0) {
      setEmails((current) => {
        const next = current.map((listRow) => {
          const latest = newestByThread.get(listRow.threadId);
          const added = newCountByThread.get(listRow.threadId);
          if (!latest || !added) return listRow;
          return {
            ...listRow,
            id: latest.id,
            emailExcerpt: latest.excerpt,
            time: new Date(latest.createdAt),
            unread: latest.inbound && openThreadId !== latest.threadId,
            threadMessageCount: listRow.threadMessageCount + added,
          };
        });
        if (mailboxRowsUnchanged(current, next)) return current;
        return mergeMailboxRows(current, next);
      });
    }

    if (!openThreadId) return;

    let needsThreadFetch = false;
    for (const row of mail) {
      if (row.threadId !== openThreadId) continue;
      if (threadMessagesRef.current.some((message) => message.id === row.id)) continue;
      needsThreadFetch = true;
      break;
    }

    if (needsThreadFetch) void syncActiveThreadRef.current(openThreadId);
  }, []);

  /** Full mailbox list + open thread after sends, deletes, folder changes, etc. */
  const refreshMailbox = useCallback(async () => {
    if (syncInFlight.current || document.hidden) return;
    syncInFlight.current = true;
    try {
      await syncMailboxList();
      const threadId = selectedThreadIdRef.current;
      if (threadId) await syncActiveThread(threadId);
    } finally {
      syncInFlight.current = false;
    }
  }, [syncMailboxList, syncActiveThread]);

  useAcademyRealtime({
    onConnected: () => {
      realtimeConnected.current = true;
    },
    onMessages: applyRealtimeMail,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (realtimeConnected.current) return;
      void fetchMailboxRealtimeSince(lastMailEventCursorRef.current).then((rows) => {
        if (rows.length) applyRealtimeMail(rows);
      });
    }, MAILBOX_FALLBACK_SYNC_MS);
    return () => window.clearInterval(timer);
  }, [applyRealtimeMail]);

  const refreshFromServer = () => void refreshMailbox();

  const openDraftRow = (draftRow: MessageDraftRow) => {
    setComposeDraftId(draftRow.id);
    setComposeDraft({
      to: draftRow.toEmails[0],
      recipients: draftRow.toEmails.map((email) => ({
        email,
        name: email,
        role: "student" as const,
        bounced: false,
      })),
      subject: draftRow.subject,
      body: draftRow.body,
    });
  };

  const handleDeleteDraft = (draftRowId: string) => {
    startTransition(async () => {
      await deleteMessageDraftAction(draftRowId);
      if (composeDraftId === draftRowId) {
        setComposeDraft(null);
        setComposeDraftId(null);
      }
      refreshFromServer();
    });
  };

  const patchEmail = (messageId: string, patch: Partial<Email>) => {
    setEmails((current) => current.map((email) => (email.id === messageId ? { ...email, ...patch } : email)));
    setThreadMessages((current) =>
      current.map((email) => (email.id === messageId ? { ...email, ...patch } : email)),
    );
  };

  const patchThreadListMeta = (threadId: string, patch: Pick<Partial<Email>, "starred" | "important">) => {
    setEmails((current) => current.map((email) => (email.threadId === threadId ? { ...email, ...patch } : email)));
    setThreadMessages((current) =>
      current.map((email) => (email.threadId === threadId && email.inbox ? { ...email, ...patch } : email)),
    );
  };

  const markThreadTrashed = (threadId: string) => {
    setEmails((current) =>
      current.map((email) =>
        email.threadId === threadId ? { ...email, trash: true, inbox: false, sent: false, checked: false } : email,
      ),
    );
  };

  const handleSelect = (emailId: string) => {
    const selected = emails.find((email) => email.id === emailId);
    if (!selected) return;
    setSelectedThreadId(selected.threadId);
    setRightSidebarOpen(true);
    loadThread(selected.threadId);
    if (selected.inbox && selected.unread) {
      markedReadRef.current.add(emailId);
      patchEmail(emailId, { unread: false });
      startTransition(() => {
        void markMailboxMessageRead(emailId);
      });
    }
  };

  /* Deep link from notifications: ?message= */
  useEffect(() => {
    const messageId = searchParams.get("message");
    if (!messageId || deepLinkHandled.current) return;
    deepLinkHandled.current = true;

    if (deepLinked?.id === messageId) {
      // Already open since the first render (see `deepLinked`): load the thread and tell the server it was read.
      loadThread(deepLinked.threadId);
      if (deepLinked.inbox && deepLinked.unread) {
        markedReadRef.current.add(deepLinked.id);
        startTransition(() => {
          void markMailboxMessageRead(deepLinked.id);
        });
      }
      return;
    }

    void getMailboxMessageAction(messageId).then((linked) => {
      if (!linked || linked.trash) return;
      setFilter("inbox");
      setSelectedThreadId(linked.threadId);
      setRightSidebarOpen(true);
      loadThread(linked.threadId);
      if (linked.inbox && linked.unread) void markMailboxMessageRead(linked.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot deep link
  }, [searchParams]);

  const handleStar = () => {
    const target = toolbarTarget;
    if (!target?.inbox) return;
    const next = !target.starred;
    patchThreadListMeta(target.threadId, { starred: next });
    startTransition(() => {
      void toggleMessageStarredAction(target.id);
    });
  };

  const handleImportant = () => {
    const target = toolbarTarget;
    if (!target?.inbox) return;
    const next = !target.important;
    patchThreadListMeta(target.threadId, { important: next });
    startTransition(() => {
      void toggleMessageImportantAction(target.id);
    });
  };

  const handleDelete = () => {
    const target = toolbarTarget ?? activeEmail;
    if (!target) return;
    const { threadId } = target;
    markThreadTrashed(threadId);
    startTransition(async () => {
      await trashMessageAction(target.id);
      if (selectedThreadId === threadId) {
        setSelectedThreadId(null);
        setThreadMessages([]);
        setRightSidebarOpen(false);
      }
      refreshFromServer();
    });
  };

  const handleCheckedChange = (emailId: string, checked: boolean) => {
    patchEmail(emailId, { checked });
    if (checked && !mdUp) setRightSidebarOpen(true);
  };

  const handleSend = (input: {
    toEmails: string[];
    subject: string;
    body: string;
    attachments?: AcademyMessageAttachmentMeta[];
    sessionId?: string | null;
    replyToMessageId?: string | null;
    threadId?: string | null;
    draftId?: string | null;
  }) =>
    startTransition(async () => {
      const result = await sendAcademyMessageAction({
        ...input,
        sessionId: input.sessionId ?? composeDraft?.sessionId ?? activeEmail?.sessionId ?? threadSessionId ?? null,
        replyToMessageId: input.replyToMessageId ?? composeDraft?.replyToMessageId ?? null,
        threadId: input.threadId ?? null,
      });
      if (result.ok) {
        showSuccess({ message: result.message });
        setComposeDraft(null);
        setComposeDraftId(null);
        const threadId = result.threadId ?? input.threadId ?? activeEmail?.threadId;
        if (threadId) {
          setSelectedThreadId(threadId);
          const rows = await fetchMessageThread(threadId);
          setThreadMessages(rows.map((row) => reviveEmail(row)));
        }
        setRightSidebarOpen(true);
        await syncActiveThread(threadId!);
      } else showError({ message: result.message });
    });

  const handlePickRecipient = (recipient: MessageRecipient) => {
    setComposeDraft({
      recipients: [recipient],
      subject: t("email.compose.subjectFor", { name: recipient.name }),
      body: t("email.compose.greeting", { name: recipient.name }),
    });
  };

  const handleForward = (email: Email) => {
    setComposeDraft({
      subject: email.subject.startsWith("Fwd:") ? email.subject : `Fwd: ${email.subject}`,
      body: `<p><br/></p><blockquote>${email.emailContent}</blockquote>`,
    });
  };

  const checkedEmails = useMemo(() => emails.filter((email) => email.checked), [emails]);
  const bulkMode = checkedEmails.length > 0;
  const checkedInbox = useMemo(() => checkedEmails.filter((email) => email.inbox), [checkedEmails]);
  const allCheckedStarred = checkedInbox.length > 0 && checkedInbox.every((email) => email.starred);
  const allCheckedImportant = checkedInbox.length > 0 && checkedInbox.every((email) => email.important);

  const clearCheckboxSelection = () => {
    setEmails((current) => current.map((email) => ({ ...email, checked: false })));
  };

  const handleBulkDelete = () => {
    const targets = [...checkedEmails];
    if (!targets.length) return;
    const deletedThreadIds = new Set(targets.map((row) => row.threadId));
    for (const threadId of deletedThreadIds) markThreadTrashed(threadId);
    if (selectedThreadId && deletedThreadIds.has(selectedThreadId)) {
      setSelectedThreadId(null);
      setThreadMessages([]);
      setRightSidebarOpen(false);
    }
    startTransition(async () => {
      await Promise.all(
        [...deletedThreadIds].map((threadId) => {
          const row = targets.find((item) => item.threadId === threadId);
          return row ? trashMessageAction(row.id) : Promise.resolve();
        }),
      );
      refreshFromServer();
    });
  };

  const handleBulkStar = () => {
    const inbox = checkedEmails.filter((email) => email.inbox);
    if (!inbox.length) return;
    const nextStarred = !inbox.every((email) => email.starred);
    for (const row of inbox) {
      patchThreadListMeta(row.threadId, { starred: nextStarred });
    }
    setEmails((current) =>
      current.map((email) => (email.checked && email.inbox ? { ...email, starred: nextStarred } : email)),
    );
    startTransition(() => {
      void Promise.all(
        inbox
          .filter((row) => row.starred !== nextStarred)
          .map((row) => toggleMessageStarredAction(row.id)),
      );
    });
  };

  const handleBulkImportant = () => {
    const inbox = checkedEmails.filter((email) => email.inbox);
    if (!inbox.length) return;
    const nextImportant = !inbox.every((email) => email.important);
    for (const row of inbox) {
      patchThreadListMeta(row.threadId, { important: nextImportant });
    }
    setEmails((current) =>
      current.map((email) => (email.checked && email.inbox ? { ...email, important: nextImportant } : email)),
    );
    startTransition(() => {
      void Promise.all(
        inbox
          .filter((row) => row.important !== nextImportant)
          .map((row) => toggleMessageImportantAction(row.id)),
      );
    });
  };

  const unreadInbox = emails.filter((email) => email.inbox && email.unread).length;

  const rightPanelContent = bulkMode ? (
    <EmailBulkActions
      count={checkedEmails.length}
      inboxCount={checkedInbox.length}
      allStarred={allCheckedStarred}
      allImportant={allCheckedImportant}
      pending={pending}
      onDelete={handleBulkDelete}
      onStar={handleBulkStar}
      onImportant={handleBulkImportant}
      onClearSelection={clearCheckboxSelection}
    />
  ) : (
    <EmailContent
      email={activeEmail}
      toolbarEmail={toolbarTarget}
      thread={threadMessages}
      onStar={handleStar}
      onImportant={handleImportant}
      onDelete={handleDelete}
      onForward={handleForward}
      onSendReply={handleSend}
      sendPending={pending}
    />
  );

  return (
    <Box>
      <Breadcrumb
        title={t("email.breadcrumb.title")}
        subtitle={
          threadSessionId
            ? t("email.breadcrumb.subtitleClassThread")
            : unreadInbox
              ? t("email.breadcrumb.subtitleUnread", { count: unreadInbox })
              : t("email.breadcrumb.subtitleDefault")
        }
      />

      {threadSessionId ? (
        <Box px={{ xs: 2, sm: 0 }} pb={1}>
          <Button
            size="small"
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("session");
              router.push(`/apps/email?${params.toString()}`);
            }}
          >
            {t("email.classThread.clear")}
          </Button>
        </Box>
      ) : null}

      <Card elevation={9} sx={{ display: "flex", p: 0, overflow: "hidden" }}>
        <Drawer
          open={isLeftSidebarOpen}
          onClose={() => setLeftSidebarOpen(false)}
          variant={lgUp ? "permanent" : "temporary"}
          sx={{
            width: drawerWidth,
            flexShrink: 0,
            zIndex: lgUp ? 2 : 1,
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              position: lgUp ? "relative" : "fixed",
              borderColor: "divider",
            },
          }}
        >
          <EmailFilter
            active={filter}
            onFilterChange={(next) => {
              setFilter(next);
              pushMailboxQuery({ folder: next, page: 1, q: search });
            }}
            drafts={drafts}
            onOpenDraft={openDraftRow}
            onBlankCompose={() => {
              setComposeDraft(null);
              setComposeDraftId(null);
            }}
            onDraftDeleted={() => {
              setComposeDraft(null);
              setComposeDraftId(null);
              refreshFromServer();
            }}
            onDraftSaved={() => refreshFromServer()}
            composeInitial={composeInitial}
            composeOpen={resolvedComposeOpen}
            composeDraft={resolvedComposeDraft}
            composeDraftId={resolvedDraftId}
            composeSessionId={threadSessionId ?? null}
            onSend={(input) => {
              handleSend({ ...input, draftId: input.draftId ?? resolvedDraftId });
              setComposeDraft(null);
              setComposeDraftId(null);
            }}
            sendPending={pending}
          />
        </Drawer>

        <Box
          sx={{
            minWidth: secdrawerWidth,
            width: { xs: "100%", md: secdrawerWidth, lg: secdrawerWidth },
            flexShrink: 0,
          }}
        >
          <EmailSearch
            value={search}
            onChange={setSearch}
            onSubmit={() => pushMailboxQuery({ folder: filter, page: 1, q: search })}
            onToggleSidebar={() => setLeftSidebarOpen(true)}
            onPickRecipient={handlePickRecipient}
          />

          {filter === "draft" ? (
            <Box p={3}>
              {drafts.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t("email.drafts.empty")}
                </Typography>
              ) : (
                drafts.map((draft) => (
                  <Stack key={draft.id} direction="row" spacing={0.5} alignItems="center" mb={1}>
                    <Button
                      variant="outlined"
                      fullWidth
                      sx={{ justifyContent: "flex-start" }}
                      onClick={() => openDraftRow(draft)}
                    >
                      {draft.subject || t("email.drafts.untitled")}
                    </Button>
                    <IconButton
                      size="small"
                      color="error"
                      aria-label={t("email.drafts.deleteAria")}
                      onClick={() => handleDeleteDraft(draft.id)}
                    >
                      <IconTrash size={18} />
                    </IconButton>
                  </Stack>
                ))
              )}
            </Box>
          ) : visibleEmails.length === 0 ? (
            <Box p={3}>
              <Typography variant="body2" color="text.secondary">
                {t("email.list.empty")}
              </Typography>
            </Box>
          ) : (
            <>
              <EmailList
                emails={visibleEmails}
                activeId={null}
                activeThreadId={selectedThreadId}
                onSelect={handleSelect}
                onCheckedChange={handleCheckedChange}
                onStar={(emailId) => {
                  const row = emails.find((email) => email.id === emailId);
                  if (!row?.inbox) return;
                  patchThreadListMeta(row.threadId, { starred: !row.starred });
                  startTransition(() => void toggleMessageStarredAction(emailId));
                }}
                onImportant={(emailId) => {
                  const row = emails.find((email) => email.id === emailId);
                  if (!row?.inbox) return;
                  patchThreadListMeta(row.threadId, { important: !row.important });
                  startTransition(() => void toggleMessageImportantAction(emailId));
                }}
                onDelete={(emailId) => {
                  const row = emails.find((email) => email.id === emailId);
                  if (!row) return;
                  markThreadTrashed(row.threadId);
                  startTransition(async () => {
                    await trashMessageAction(emailId);
                    if (row.threadId === selectedThreadId) {
                      setSelectedThreadId(null);
                      setThreadMessages([]);
                      setRightSidebarOpen(false);
                    }
                    refreshFromServer();
                  });
                }}
              />
              {pageCount > 1 ? (
                <Box px={2} pb={2}>
                  <QueryPagination page={mailboxPage} total={mailboxTotal} />
                </Box>
              ) : null}
            </>
          )}
        </Box>

        {mdUp ? (
          <Drawer
            anchor="right"
            variant="permanent"
            sx={{
              zIndex: 1,
              flex: "1 1 auto",
              minWidth: 0,
              "& .MuiDrawer-paper": {
                position: "relative",
                borderColor: "divider",
                width: "100%",
                overflow: "auto",
              },
            }}
          >
            <Box>{rightPanelContent}</Box>
          </Drawer>
        ) : (
          <Drawer
            anchor="right"
            open={isRightSidebarOpen}
            onClose={() => setRightSidebarOpen(false)}
            variant="temporary"
            sx={{
              width: drawerWidth,
              flexShrink: 0,
              "& .MuiDrawer-paper": { width: "85%", borderColor: "divider" },
            }}
          >
            <Box p={3}>
              <Button
                variant="outlined"
                color="primary"
                size="small"
                onClick={() => setRightSidebarOpen(false)}
                sx={{ mb: 3 }}
              >
                {t("common.back")}
              </Button>
              {rightPanelContent}
            </Box>
          </Drawer>
        )}
      </Card>
    </Box>
  );
}
