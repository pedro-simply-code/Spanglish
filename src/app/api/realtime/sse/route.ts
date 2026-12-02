import { getSession } from "@/server/auth/session";
import { latestAcademyEventTime } from "@/server/realtime/academy-events";
import { fetchAcademyRealtimePayload, formatSseEvent, REALTIME_POLL_MS } from "@/server/realtime/stream";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session?.profileComplete) {
    return new Response("Unauthorized", { status: 401 });
  }

  const userId = session.userId;
  let cursor = await latestAcademyEventTime(userId);
  if (cursor.getTime() > Date.now()) cursor = new Date(0);

  const abort = request.signal;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(formatSseEvent(event, data)));
      };

      send("ready", { ok: true });

      try {
        while (!abort.aborted) {
          const { payload, nextCursor } = await fetchAcademyRealtimePayload(userId, cursor);
          if (payload.messages.length > 0) {
            send("messages", payload);
            cursor = nextCursor;
          }
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, REALTIME_POLL_MS);
            abort.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(new DOMException("Aborted", "AbortError"));
              },
              { once: true },
            );
          });
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          send("error", { message: "stream_stopped" });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}