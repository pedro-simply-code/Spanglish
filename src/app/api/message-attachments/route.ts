import { connection } from "next/server";
import { getActor } from "@/server/auth/session";
import { canAccessMessageAttachment } from "@/server/messages/attachment-access";
import { openMessageAttachment } from "@/server/storage/message-attachments";

export async function GET(request: Request) {
  await connection();
  const actor = await getActor().catch(() => null);
  if (!actor) return new Response("Unauthorized", { status: 401 });

  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!(await canAccessMessageAttachment(actor.userId, key))) {
    return new Response("Forbidden", { status: 403 });
  }

  const file = await openMessageAttachment(key);
  if (!file) return new Response("Not found", { status: 404 });

  if ("url" in file && file.url) return Response.redirect(file.url, 302);

  return new Response(new Uint8Array(file.body!), {
    headers: {
      "Content-Type": file.contentType!,
      "Cache-Control": "private, max-age=300",
    },
  });
}