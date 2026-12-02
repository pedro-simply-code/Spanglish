import { experimental_upgradeWebSocket } from "@vercel/functions";
import { getSession } from "@/server/auth/session";
import { latestAcademyEventTime } from "@/server/realtime/academy-events";
import { fetchAcademyRealtimePayload, REALTIME_POLL_MS } from "@/server/realtime/stream";

export async function GET() {
  const session = await getSession();
  if (!session?.profileComplete) {
    return new Response("Unauthorized", { status: 401 });
  }

  const userId = session.userId;

  return experimental_upgradeWebSocket((ws) => {
    let cursorDate = new Date(0);
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const send = (payload: Record<string, unknown>) => {
      if (closed || ws.readyState !== 1) return;
      ws.send(JSON.stringify(payload));
    };

    const poll = async () => {
      if (closed) return;
      try {
        const { payload, nextCursor } = await fetchAcademyRealtimePayload(userId, cursorDate);
        if (payload.messages.length > 0) {
          send({ type: "messages", messages: payload.messages });
          cursorDate = nextCursor;
        }
      } catch {
        send({ type: "error", message: "poll_failed" });
      }
      if (!closed) timer = setTimeout(() => void poll(), REALTIME_POLL_MS);
    };

    void (async () => {
      let cursor = await latestAcademyEventTime(userId);
      if (cursor.getTime() > Date.now()) cursor = new Date(0);
      cursorDate = cursor;
      send({ type: "ready", ok: true });
      void poll();
    })();

    const stop = () => {
      closed = true;
      if (timer) clearTimeout(timer);
    };

    ws.on("close", stop);
    ws.on("error", stop);
  });
}