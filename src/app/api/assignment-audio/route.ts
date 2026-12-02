import { connection } from "next/server";
import { MAX_PRACTICE_AUDIO_BYTES } from "@/lib/practice-games";
import { apiError, json, requireApiActor } from "@/server/api/http";
import { openAssignmentAudio, saveAssignmentAudio } from "@/server/storage/assignment-audio";

/** POST multipart `file` (students) → `{ key }`. GET `?key=` plays a submission clip. */
export async function POST(request: Request) {
  const guard = await requireApiActor();
  if (guard.response) return guard.response;
  if (!guard.actor.roles.includes("student")) return apiError(403, "FORBIDDEN", "Students only.");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || !file.size) return apiError(400, "MISSING_FILE", "Record something first.");
  if (file.size > MAX_PRACTICE_AUDIO_BYTES) return apiError(413, "TOO_LARGE", "The recording is too long.");
  const key = await saveAssignmentAudio(Buffer.from(await file.arrayBuffer()), file.type);
  if (!key) return apiError(415, "UNSUPPORTED_TYPE", "Unsupported audio format.");
  return json({ key });
}

export async function GET(request: Request) {
  await connection();
  const guard = await requireApiActor();
  if (guard.response) return guard.response;
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const audio = await openAssignmentAudio(key);
  if (!audio) return new Response("Not found", { status: 404 });
  if ("url" in audio && audio.url) return Response.redirect(audio.url, 302);
  return new Response(new Uint8Array(audio.body!), {
    headers: {
      "Content-Type": audio.contentType!,
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
    },
  });
}