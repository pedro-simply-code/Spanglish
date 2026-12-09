"use client";

import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import { CANDY_LAST, CandyFrameContext, remember, useRemembered, type CandyMode } from "@/features/games/components/candy-words/candy-parts";
import { CandyLetters } from "@/features/games/components/candy-words/candy-letters";
import { CandyWords } from "@/features/games/components/candy-words/candy-words";

/*
 * "Dulces palabras" with its two modes (words in a text, or letters of a
 * hidden word). The mode switch, the levels and fullscreen live inside the
 * game window; fullscreen shows only the game, sized to the screen.
 */
export function CandyGame() {
  // The game opens in the mode played last time.
  const stored = useRemembered(CANDY_LAST.mode);
  const [picked, setPicked] = useState<CandyMode | null>(null);
  const mode: CandyMode = picked ?? (stored === "letters" ? "letters" : "words");
  const setMode = (next: CandyMode) => {
    setPicked(next);
    remember(CANDY_LAST.mode, next);
  };
  const [fullscreen, setFullscreen] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === holder.current && holder.current !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void holder.current?.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <CandyFrameContext.Provider value={{ mode, setMode, fullscreen, toggleFullscreen }}>
      <Box ref={holder} sx={fullscreen ? { bgcolor: "#2a1640", height: "100vh", overflow: "auto" } : undefined}>
        {mode === "words" ? <CandyWords /> : <CandyLetters />}
      </Box>
    </CandyFrameContext.Provider>
  );
}
