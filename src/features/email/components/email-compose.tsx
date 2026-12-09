"use client";

import dynamic from "next/dynamic";
import { forwardRef, useState, type ReactElement, type Ref } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormLabel from "@mui/material/FormLabel";
import Slide from "@mui/material/Slide";
import { styled } from "@mui/material/styles";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { TransitionProps } from "@mui/material/transitions";
import { useTranslations } from "next-intl";
import { deleteMessageDraftAction, saveMessageDraftAction } from "@/features/email/actions";
import { useAppToast } from "@/lib/use-app-toast";
import { EmailComposeAttachments } from "@/features/email/components/email-compose-attachments";
import { RecipientEmailField } from "@/features/email/components/recipient-email-field";

const EmailRichEditor = dynamic(
  () => import("@/features/email/components/email-rich-editor").then((mod) => mod.EmailRichEditor),
  { ssr: false },
);
import { plainTextFromMessageBody } from "@/lib/sanitize-message-html";
import type { AcademyMessageAttachmentMeta } from "@/server/db/schema";
import type { MessageRecipient } from "@/server/messages/recipients";

export type EmailComposeInitial = {
  to?: string | string[];
  recipients?: MessageRecipient[];
  subject?: string;
  body?: string;
  sessionId?: string | null;
  replyToMessageId?: string;
};

const Transition = forwardRef(function Transition(
  props: TransitionProps & { children: ReactElement<unknown> },
  ref: Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

const ComposeFormLabel = styled(FormLabel)(() => ({
  marginBottom: "5px",
  marginTop: "25px",
  display: "block",
  fontWeight: 600,
}));

type EmailComposeProps = {
  initial?: EmailComposeInitial | null;
  openOnMount?: boolean;
  draft?: EmailComposeInitial | null;
  draftId?: string | null;
  onSend?: (input: {
    toEmails: string[];
    subject: string;
    body: string;
    attachments?: AcademyMessageAttachmentMeta[];
    sessionId?: string | null;
    replyToMessageId?: string | null;
    draftId?: string | null;
  }) => void;
  sessionId?: string | null;
  sendPending?: boolean;
  /** Clear parent draft state before a blank compose. */
  onBlankCompose?: () => void;
  onDraftDeleted?: () => void;
  onDraftSaved?: () => void;
};

function bodyToEditorHtml(body: string) {
  const trimmed = body.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("<")) return body;
  return trimmed
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replaceAll("\n", "<br/>")}</p>`)
    .join("");
}

function recipientsFromDraft(draft: EmailComposeInitial): MessageRecipient[] {
  if (draft.recipients?.length) return draft.recipients;
  const emails = draft.to
    ? Array.isArray(draft.to)
      ? draft.to
      : [draft.to]
    : [];
  return emails
    .map((email) => email.trim())
    .filter(Boolean)
    .map((email) => ({
      email,
      name: email,
      role: "student" as const,
      bounced: false,
    }));
}

function seedFromCompose(initial?: EmailComposeInitial | null, draft?: EmailComposeInitial | null) {
  const source = draft ?? initial;
  return {
    recipients: source ? recipientsFromDraft(source) : [],
    subject: source?.subject ?? "",
    body: bodyToEditorHtml(source?.body ?? ""),
  };
}

export function EmailCompose({
  initial,
  openOnMount,
  draft,
  draftId,
  onSend,
  sendPending,
  sessionId: sessionIdProp,
  onBlankCompose,
  onDraftDeleted,
  onDraftSaved,
}: EmailComposeProps) {
  const t = useTranslations("apps");
  const { showSuccess, showError } = useAppToast();
  const seeded = seedFromCompose(initial, draft);
  const [open, setOpen] = useState(Boolean(openOnMount) || Boolean(draft));
  const [recipients, setRecipients] = useState<MessageRecipient[]>(seeded.recipients);
  const [toValid, setToValid] = useState<boolean | null>(null);
  const [subject, setSubject] = useState(seeded.subject);
  const [body, setBody] = useState(seeded.body);
  const [attachments, setAttachments] = useState<AcademyMessageAttachmentMeta[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(draftId ?? null);
  const [discarding, setDiscarding] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // A different draft from the parent becomes the active one.
  const [seenDraftId, setSeenDraftId] = useState(draftId);
  if (seenDraftId !== draftId) {
    setSeenDraftId(draftId);
    setActiveDraftId(draftId ?? null);
  }

  const hasDraftContent =
    recipients.length > 0 ||
    subject.trim().length > 0 ||
    plainTextFromMessageBody(body).length > 0 ||
    attachments.length > 0;

  const saveDraft = () => {
    if (!hasDraftContent) return;
    void (async () => {
      setSavingDraft(true);
      const result = await saveMessageDraftAction({
        draftId: activeDraftId,
        toEmails: recipients.map((r) => r.email),
        subject,
        body,
        attachments,
        sessionId: sessionIdProp ?? initial?.sessionId ?? null,
      });
      setSavingDraft(false);
      if (result.ok && result.draftId) {
        setActiveDraftId(result.draftId);
        showSuccess({ message: t("email.drafts.saved") });
        onDraftSaved?.();
      } else {
        showError({ message: t("email.drafts.saveFailed") });
      }
    })();
  };

  const resetBlankFields = () => {
    setRecipients([]);
    setSubject("");
    setBody("");
    setAttachments([]);
    setActiveDraftId(null);
  };

  const discardDraft = () => {
    void (async () => {
      if (!activeDraftId) {
        setOpen(false);
        return;
      }
      setDiscarding(true);
      const result = await deleteMessageDraftAction(activeDraftId);
      setDiscarding(false);
      if (result.ok) {
        resetBlankFields();
        onDraftDeleted?.();
        setOpen(false);
      }
    })();
  };

  const send = () => {
    if (!onSend) {
      setOpen(false);
      return;
    }
    const toEmails = recipients.map((r) => r.email.trim()).filter(Boolean);
    const replySource = draft ?? initial;
    onSend({
      toEmails,
      subject: subject.trim(),
      body,
      attachments,
      sessionId: sessionIdProp ?? replySource?.sessionId ?? null,
      replyToMessageId: replySource?.replyToMessageId ?? null,
      draftId: activeDraftId,
    });
    setOpen(false);
  };

  const canSend =
    recipients.length > 0 &&
    toValid !== false &&
    (plainTextFromMessageBody(body).length > 0 || attachments.length > 0);

  return (
    <Box>
      <Box p={3} pb={1}>
        <Button
          variant="contained"
          fullWidth
          color="primary"
          onClick={() => {
            onBlankCompose?.();
            resetBlankFields();
            setOpen(true);
          }}
        >
          {t("email.compose.button")}
        </Button>
      </Box>

      <Dialog
        open={open}
        TransitionComponent={Transition}
        keepMounted
        onClose={() => setOpen(false)}
        fullWidth
        aria-labelledby="compose-dialog-title"
        aria-describedby="compose-dialog-description"
      >
        <DialogTitle id="compose-dialog-title" variant="h5">
          {t("email.compose.title")}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="compose-dialog-description" component="div">
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t("email.compose.notice")}
            </Typography>
            <ComposeFormLabel htmlFor="compose-to" sx={{ mt: 2 }}>
              {t("email.compose.toMany")}
            </ComposeFormLabel>
            <RecipientEmailField
              id="compose-to"
              value={recipients}
              onChange={setRecipients}
              onValidityChange={setToValid}
              disabled={sendPending}
            />

            <ComposeFormLabel htmlFor="compose-subject">
              {t("email.compose.subject")}
            </ComposeFormLabel>
            <TextField
              id="compose-subject"
              fullWidth
              size="small"
              variant="outlined"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />

            <ComposeFormLabel id="compose-message-label">
              {t("email.compose.message")}
            </ComposeFormLabel>
            <EmailRichEditor
              value={body}
              onChange={setBody}
              disabled={sendPending}
              placeholder={t("email.compose.messagePlaceholder")}
            />
            <EmailComposeAttachments
              value={attachments}
              onChange={setAttachments}
              disabled={sendPending}
            />
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
          <Box display="flex" gap={1} flexWrap="wrap">
            <Button
              variant="outlined"
              onClick={saveDraft}
              disabled={sendPending || savingDraft || !hasDraftContent}
            >
              {t("email.drafts.save")}
            </Button>
            {activeDraftId ? (
              <Button color="error" onClick={discardDraft} disabled={sendPending || discarding}>
                {t("email.drafts.delete")}
              </Button>
            ) : null}
          </Box>
          <Box display="flex" gap={1}>
            <Button
              onClick={send}
              color="primary"
              variant="contained"
              disabled={sendPending || !canSend}
            >
              {t("common.send")}
            </Button>
            <Button onClick={() => setOpen(false)} color="secondary" disabled={sendPending}>
              {t("common.cancel")}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>
    </Box>
  );
}