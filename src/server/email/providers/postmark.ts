import { getTranslations } from "next-intl/server";
import { ServerClient } from "postmark";
import { env } from "@/env";

export async function sendViaPostmark(input: {
  to: string;
  subject: string;
  text: string;
  attachments?: { filename: string; content: string; contentType: string }[];
}) {
  const t = await getTranslations("ops.providers");
  if (!env.POSTMARK_SERVER_TOKEN || !env.EMAIL_FROM) {
    return {
      ok: false as const,
      error: t("postmarkNotConfigured"),
    };
  }

  const client = new ServerClient(env.POSTMARK_SERVER_TOKEN);

  try {
    await client.sendEmail({
      From: env.EMAIL_FROM,
      To: input.to,
      Subject: input.subject,
      TextBody: input.text,
      MessageStream: env.POSTMARK_MESSAGE_STREAM,
      Attachments: (input.attachments ?? []).map((file) => ({
        Name: file.filename,
        Content: Buffer.from(file.content).toString("base64"),
        ContentType: file.contentType,
        ContentID: null,
      })),
    });
    return { ok: true as const };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : t("postmarkSendFailed");
    return { ok: false as const, error: message };
  }
}