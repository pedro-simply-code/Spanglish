import { env } from "@/env";
import { sendTransactionalEmail } from "@/server/email/send-transactional";
import {
  renderAuthCodeEmail,
  renderSecurityNotice,
  type AuthCodeEmailType,
  type EmailLocale,
  type SecurityNoticeType,
} from "@/server/email/templates";

export type { AuthCodeEmailType, SecurityNoticeType } from "@/server/email/templates";

/**
 * Login verification codes (sign-in, verify email, reset password) → external SMTP/Postmark only.
 * When delivery is not configured on a local dev server, the code is printed in the server
 * terminal (never returned to the browser).
 */
export async function sendAuthCodeEmail(input: {
  to: string;
  code: string;
  type: AuthCodeEmailType;
  locale: EmailLocale;
}) {
  const email = renderAuthCodeEmail({
    locale: input.locale,
    type: input.type,
    code: input.code,
    minutes: env.EMAIL_CODE_TTL_MINUTES,
  });

  const result = await sendTransactionalEmail({ to: input.to, ...email });
  if (result.delivered) return;

  if (env.NODE_ENV === "development") {
    console.info(
      `[auth] Email not delivered (${result.devMessage}). ${input.type} code for ${input.to}: ${input.code}`,
    );
    return;
  }

  console.error(`[auth] ${input.type} email to ${input.to} not delivered: ${result.devMessage}`);
}

/** Security notices → external SMTP/Postmark only (not academy peer mail in /apps/email). */
export async function sendSecurityNotice(input: {
  to: string;
  type: SecurityNoticeType;
  locale: EmailLocale;
  details?: string[];
}) {
  const email = renderSecurityNotice(input);
  const result = await sendTransactionalEmail({
    to: input.to,
    subject: email.subject,
    text: email.text,
    fallbackHint:
      "Security notice was not sent. Check email provider configuration in admin insights.",
  });

  if (result.delivered) return;

  if (env.NODE_ENV === "development") {
    console.info(`[auth] ${input.type} not delivered for ${input.to}: ${result.devMessage}`);
    console.info(`[auth] ${input.type} content:\n${email.text}`);
    return;
  }

  console.error(`[auth] ${input.type} email to ${input.to} not delivered: ${result.devMessage}`);
}