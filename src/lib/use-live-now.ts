"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";

type Anchor = { serverMs: number; clientMs: number };

function liveIso(anchor: Anchor) {
  return new Date(anchor.serverMs + (Date.now() - anchor.clientMs)).toISOString();
}

/**
 * Keeps policy cutoffs and join windows accurate on client pages by advancing
 * from the server-rendered instant with the browser clock (no full refresh).
 * Snapshots only change on the tick interval so useSyncExternalStore stays stable.
 */
export function useLiveNow(serverNow: string, tickMs = 60_000): string {
  const snapshotRef = useRef(serverNow);
  // Set for real when the clock starts (in `subscribe`), before it is ever read.
  const anchorRef = useRef<Anchor>({ serverMs: new Date(serverNow).getTime(), clientMs: 0 });

  const getSnapshot = useCallback(() => snapshotRef.current, []);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      anchorRef.current = {
        serverMs: new Date(serverNow).getTime(),
        clientMs: Date.now(),
      };
      snapshotRef.current = serverNow;

      const refresh = () => {
        snapshotRef.current = liveIso(anchorRef.current);
        onStoreChange();
      };

      const id = window.setInterval(refresh, tickMs);
      return () => window.clearInterval(id);
    },
    [serverNow, tickMs],
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => serverNow);
}