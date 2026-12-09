"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { IconFlag, IconStar, IconTrash } from "@tabler/icons-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { EmailLabelChip } from "@/features/email/components/email-label-chip";
import type { AcademyMessageAttachmentMeta } from "@/server/db/schema";
import type { Email, EmailAttachment } from "@/features/email/types";

type EmailContentProps = {
  email?: Email;
  /** Row used for star / important / delete (mailbox list anchor). */
  toolbarEmail?: Email;
  thread?: Email[];
  onStar: () => void;
  onImportant: () => void;
  onDelete: () => void;
  onForward?: (email: Email) => void;
  onSendReply?: (input: {
    toEmails: string[];
    subject: string;
    body: string;
    attachments?: AcademyMessageAttachmentMeta[];
    sessionId?: string | null;
    replyToMessageId?: string | null;
    threadId?: string | null;
  }) => void;
  sendPending?: boolean;
};

function plainSubject(subject: string) {
  return subject.replace(/^(re:\s*)+/i, "").trim() || subject;
}

export function EmailContent({
  email,
  toolbarEmail,
  thread = [],
  onStar,
  onImportant,
  onDelete,
  onForward,
  onSendReply,
  sendPending,
}: EmailContentProps) {
  const t = useTranslations("apps");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<EmailAttachment | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastThreadTail = thread[thread.length - 1]?.id ?? "";

  const conversation = useMemo(() => {
    if (thread.length > 0) return thread;
    return email ? [email] : [];
  }, [email, thread]);

  const replyTarget = conversation[conversation.length - 1] ?? email;

  const theme = useTheme();
  const warningColor = theme.palette.warning.main;
  const inactiveColor = theme.palette.text.secondary;
  const activeColor = theme.palette.primary.main;

  // A new message in the thread clears the reply box…
  const [seenThreadTail, setSeenThreadTail] = useState(lastThreadTail);
  if (seenThreadTail !== lastThreadTail) {
    setSeenThreadTail(lastThreadTail);
    setText("");
  }

  // …and scrolls to it.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastThreadTail]);

  if (!email) {
    return (
      <Box
        p={3}
        height="50vh"
        display="flex"
        justifyContent="center"
        alignItems="center"
      >
        <Box>
          <Typography variant="h4">{t("email.content.emptyTitle")}</Typography>
          <br />
          <Image
            src="/images/breadcrumb/emailSv.png"
            alt={t("email.content.emptyImageAlt")}
            width={250}
            height={250}
          />
        </Box>
      </Box>
    );
  }

  const threadSubject = plainSubject(conversation[0]?.subject ?? email.subject);
  const replySubject = replyTarget?.subject.startsWith("Re:")
    ? replyTarget.subject
    : t("email.compose.replySubject", { subject: threadSubject });

  const actions = toolbarEmail ?? email;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "50vh", position: "relative" }}>
      <Stack
        p={2}
        gap={0}
        direction="row"
        alignItems="center"
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 3,
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        {actions.inbox ? (
          <Tooltip title={actions.starred ? t("email.content.unstar") : t("email.content.star")}>
            <IconButton
              aria-label={
                actions.starred ? t("email.content.unstarAria") : t("email.content.starAria")
              }
              onClick={onStar}
            >
              <IconStar
                stroke={1.3}
                size={18}
                style={{
                  fill: actions.starred ? warningColor : "",
                  stroke: actions.starred ? warningColor : "",
                }}
              />
            </IconButton>
          </Tooltip>
        ) : null}

        {actions.inbox ? (
          <Tooltip
            title={
              actions.important ? t("email.content.notImportant") : t("email.content.important")
            }
          >
            <IconButton
              aria-label={
                actions.important
                  ? t("email.content.markNotImportant")
                  : t("email.content.markImportant")
              }
              onClick={onImportant}
              sx={{
                color: actions.important ? activeColor : inactiveColor,
                "&:hover": { color: activeColor },
              }}
            >
              <IconFlag
                size={18}
                stroke={1.3}
                style={{
                  stroke: actions.important ? activeColor : inactiveColor,
                  fill: actions.important ? activeColor : "none",
                }}
              />
            </IconButton>
          </Tooltip>
        ) : null}

        <Tooltip title={t("email.content.delete")}>
          <IconButton aria-label={t("email.content.deleteAria")} onClick={onDelete}>
            <IconTrash size={18} stroke={1.3} />
          </IconButton>
        </Tooltip>
      </Stack>

      <Box p={3} flex={1} sx={{ position: "relative", zIndex: 0, overflow: "hidden" }}>
        <Box display="flex" alignItems="center" sx={{ pb: 2 }}>
          <Avatar alt={email.from} src={email.thumbnail} sx={{ width: 40, height: 40 }} />
          <Box sx={{ ml: 2, minWidth: 0, flex: 1 }}>
            <Typography variant="h5" fontWeight={700} noWrap title={threadSubject}>
              {threadSubject}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {replyTarget?.To ?? email.To}
            </Typography>
            {conversation.length > 1 ? (
              <Typography variant="body2" color="text.secondary" mt={0.5}>
                {t("email.content.threadCount", { count: conversation.length })}
              </Typography>
            ) : null}
          </Box>
          <EmailLabelChip label={email.label} sx={{ ml: 1, height: "21px" }} />
        </Box>

        <Stack spacing={2}>
          {conversation.map((entry) => (
            <Paper key={entry.id} variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5} gap={1}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar
                    alt={entry.from}
                    src={entry.thumbnail}
                    sx={{ width: 32, height: 32 }}
                  />
                  <Box>
                    <Typography variant="subtitle2" fontWeight={600}>
                      {entry.sent ? t("email.content.youSent") : entry.from}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {entry.time.toLocaleString()}
                    </Typography>
                  </Box>
                </Stack>
              </Stack>
              <Box
                sx={{
                  overflowWrap: "anywhere",
                  "& a": { pointerEvents: "auto" },
                  "& img": { maxWidth: "100%", height: "auto" },
                }}
                dangerouslySetInnerHTML={{ __html: entry.emailContent }}
              />
            </Paper>
          ))}
        </Stack>
      </Box>

      <Divider />

      <Box p={3}>
        <Stack direction="row" gap={2} mb={2}>
          <Button variant="outlined" size="small" onClick={() => replyTarget && onForward?.(replyTarget)}>
            {t("email.content.forward")}
          </Button>
        </Stack>

        {replyTarget ? (
          <Paper variant="outlined">
            <TextField
              value={text}
              placeholder={t("email.content.replyPlaceholder")}
              multiline
              fullWidth
              minRows={4}
              variant="standard"
              onChange={(event) => setText(event.target.value)}
              slotProps={{
                input: {
                  disableUnderline: true,
                  sx: { px: 2, py: 1.5 },
                },
              }}
            />
            <Box px={2} pb={2} display="flex" justifyContent="flex-end">
              <Button
                variant="contained"
                size="small"
                disabled={sendPending || !text.trim()}
                onClick={() =>
                  onSendReply?.({
                    toEmails: [replyTarget.counterpartEmail],
                    subject: replySubject,
                    body: text,
                    sessionId: replyTarget.sessionId,
                    replyToMessageId: replyTarget.id,
                    threadId: replyTarget.threadId,
                  })
                }
              >
                {t("common.send")}
              </Button>
            </Box>
          </Paper>
        ) : null}
        <div ref={bottomRef} />
      </Box>

      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} fullWidth maxWidth="md">
        <DialogTitle>{preview?.title}</DialogTitle>
        <DialogContent>
          {preview?.href ? (
            <Box
              component="iframe"
              title={preview.title}
              src={preview.href}
              sx={{ width: "100%", minHeight: 480, border: 0 }}
            />
          ) : null}
          {preview?.href ? (
            <Button href={preview.href} target="_blank" rel="noopener noreferrer" sx={{ mt: 2 }}>
              {t("email.content.downloadAttachment")}
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>
    </Box>
  );
}