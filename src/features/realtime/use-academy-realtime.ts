"use client";

import { useEffect, useRef } from "react";
import type { AcademyRealtimeMessage } from "@/features/realtime/types";

type UseAcademyRealtimeOptions = {
  enabled?: boolean;
  onMessages: (messages: AcademyRealtimeMessage[]) => void;
  /** Called when the transport connects (WebSocket or SSE). */
  onConnected?: () => void;
};

const WS_PATH = "/api/realtime/ws";
const SSE_PATH = "/api/realtime/sse";
const RECONNECT_MS = 4_000;

export function useAcademyRealtime({
  enabled = true,
  onMessages,
  onConnected,
}: UseAcademyRealtimeOptions) {
  const onMessagesRef = useRef(onMessages);
  const onConnectedRef = useRef(onConnected);

  useEffect(() => {
    onMessagesRef.current = onMessages;
    onConnectedRef.current = onConnected;
  }, [onConnected, onMessages]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let source: EventSource | null = null;
    let reconnectTimer: number | undefined;
    let transport: "ws" | "sse" | null = null;

    const clearReconnect = () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    };

    const scheduleReconnect = (start: () => void) => {
      clearReconnect();
      if (!disposed) reconnectTimer = window.setTimeout(start, RECONNECT_MS);
    };

    const emitMessages = (messages: AcademyRealtimeMessage[]) => {
      if (messages.length) onMessagesRef.current(messages);
    };

    const markConnected = (next: "ws" | "sse") => {
      if (transport === next) return;
      transport = next;
      onConnectedRef.current?.();
    };

    const startSse = () => {
      if (disposed) return;
      source?.close();
      source = new EventSource(SSE_PATH, { withCredentials: true });

      source.addEventListener("ready", () => markConnected("sse"));
      source.addEventListener("messages", (event) => {
        const data = JSON.parse(event.data) as { messages: AcademyRealtimeMessage[] };
        emitMessages(data.messages);
      });

      source.onerror = () => {
        source?.close();
        source = null;
        scheduleReconnect(startSse);
      };
    };

    const startWebSocket = () => {
      if (disposed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(`${protocol}//${window.location.host}${WS_PATH}`);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as {
            type: string;
            messages?: AcademyRealtimeMessage[];
          };
          if (data.type === "ready") markConnected("ws");
          if (data.type === "messages" && data.messages) emitMessages(data.messages);
        } catch {
          /* ignore malformed frames */
        }
      };

      ws.onerror = () => {
        ws?.close();
        ws = null;
        startSse();
      };

      ws.onclose = () => {
        ws = null;
        if (!disposed && transport !== "sse") scheduleReconnect(startWebSocket);
      };
    };

    startWebSocket();

    return () => {
      disposed = true;
      clearReconnect();
      ws?.close();
      source?.close();
    };
  }, [enabled]);
}