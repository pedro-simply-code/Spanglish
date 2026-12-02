import {
  isChatSubject,
  listAcademyRealtimeMessages,
  type AcademyRealtimeMessage,
} from "@/server/realtime/academy-events";

export const REALTIME_POLL_MS = 2_500;
export const REALTIME_TICK_EVENT = "tick";

export type AcademyRealtimePayload = {
  messages: AcademyRealtimeMessage[];
};

export async function fetchAcademyRealtimePayload(
  userId: string,
  cursor: Date,
): Promise<{ payload: AcademyRealtimePayload; nextCursor: Date }> {
  const messages = await listAcademyRealtimeMessages(userId, cursor);
  const nextCursor =
    messages.length > 0
      ? new Date(messages[messages.length - 1]!.createdAt)
      : cursor;
  return { payload: { messages }, nextCursor };
}

export function formatSseEvent(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export { isChatSubject };