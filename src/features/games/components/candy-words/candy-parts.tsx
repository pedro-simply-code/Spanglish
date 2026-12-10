"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { keyframes } from "@mui/material/styles";
import { IconArrowsMaximize, IconArrowsMinimize, IconLock, IconMap, IconPlayerPause, IconTrophy, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import type { Tile } from "@/features/games/components/candy-words/candy-board";

/* Shared look of "Dulces palabras" (words and letters modes): candy styles, animations, candies and confetti. */

export const CANDY_STYLES = [
  { color: "#ff5d73", light: "#ffb3c0", radius: "50%" },
  { color: "#ffa62b", light: "#ffd79a", radius: "28%" },
  { color: "#3ec46d", light: "#a8f0c0", radius: "50% 50% 50% 14%" },
  { color: "#3d8bfd", light: "#a9cbff", radius: "40% 40% 50% 50% / 30% 30% 70% 70%" },
  { color: "#a35cf0", light: "#dcc0ff", radius: "50%" },
  { color: "#f2c200", light: "#fff0a3", radius: "22%" },
];
export const CEFR_COLORS: Record<string, string> = { A1: "#ff8fb1", A2: "#ffb347", B1: "#57d18a", B2: "#5aa9ff", C1: "#b07cff", C2: "#ff6b6b" };
export const COMBO_WORDS = ["", "", "¡Dulce!", "¡Delicioso!", "¡Divino!", "¡Increíble!"];

export const pop = keyframes`
  0% { transform: scale(1); opacity: 1; }
  40% { transform: scale(1.3); opacity: 1; }
  100% { transform: scale(0); opacity: 0; }
`;
export const fall = keyframes`
  from { transform: translateY(var(--drop)); }
  to { transform: translateY(0); }
`;
export const wiggle = keyframes`
  0%, 100% { transform: rotate(0); }
  25% { transform: rotate(-9deg) scale(1.08); }
  75% { transform: rotate(9deg) scale(1.08); }
`;
export const shine = keyframes`
  0% { transform: scale(.4); opacity: 0; }
  60% { transform: scale(1.25); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
`;
export const glow = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(226, 54, 107, 0); }
  50% { box-shadow: 0 0 0 5px rgba(226, 54, 107, .3); }
`;
export const spark = keyframes`
  from { transform: translate(0, 0) scale(1); opacity: 1; }
  to { transform: translate(var(--dx), var(--dy)) scale(.2); opacity: 0; }
`;
export const floatUp = keyframes`
  0% { transform: translate(-50%, 0) scale(.6); opacity: 0; }
  20% { transform: translate(-50%, -6px) scale(1.15); opacity: 1; }
  100% { transform: translate(-50%, -46px) scale(1); opacity: 0; }
`;
export const banner = keyframes`
  0% { transform: translate(-50%, -50%) scale(.2) rotate(-12deg); opacity: 0; }
  25% { transform: translate(-50%, -50%) scale(1.2) rotate(4deg); opacity: 1; }
  70% { transform: translate(-50%, -50%) scale(1) rotate(0); opacity: 1; }
  100% { transform: translate(-50%, -70%) scale(.9); opacity: 0; }
`;
export const shake = keyframes`
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(-6px, 3px); }
  40% { transform: translate(5px, -4px); }
  60% { transform: translate(-4px, 2px); }
  80% { transform: translate(3px, -2px); }
`;
export const shakeAgain = keyframes`
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(6px, -3px); }
  40% { transform: translate(-5px, 4px); }
  60% { transform: translate(4px, -2px); }
  80% { transform: translate(-3px, 2px); }
`;
export const confettiFall = keyframes`
  from { transform: translateY(-20px) rotate(0); opacity: 1; }
  to { transform: translateY(520px) rotate(720deg); opacity: .9; }
`;
export const starIn = keyframes`
  0% { transform: scale(0) rotate(-90deg); }
  70% { transform: scale(1.35) rotate(10deg); }
  100% { transform: scale(1) rotate(0); }
`;
export const pulse = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.12); }
`;

/** Pieces of confetti falling over the board. */
export function Confetti() {
  const colors = ["#ff5d73", "#ffa62b", "#3ec46d", "#3d8bfd", "#a35cf0", "#f2c200"];
  return (
    <>
      {Array.from({ length: 36 }, (_, i) => (
        <Box
          key={i}
          sx={{ position: "absolute", top: 0, left: `${(i * 37) % 100}%`, width: 8, height: 12, borderRadius: 1, bgcolor: colors[i % colors.length], animation: `${confettiFall} ${1.6 + (i % 5) * 0.3}s ${(i % 7) * 0.12}s ease-in infinite`, pointerEvents: "none" }}
        />
      ))}
    </>
  );
}

/** A candy with its word. Striped candies clear a row or column; bombs clear every candy of a word. */
export function Candy({ tile, word, size, selected, hinted }: { tile: Tile; word: string; size: number; selected?: boolean; hinted?: boolean }) {
  const style = CANDY_STYLES[tile.type % CANDY_STYLES.length]!;
  const bomb = tile.special === "bomb";
  const stripes =
    tile.special === "row"
      ? "repeating-linear-gradient(0deg, rgba(255,255,255,.55) 0 4px, transparent 4px 9px),"
      : tile.special === "col"
        ? "repeating-linear-gradient(90deg, rgba(255,255,255,.55) 0 4px, transparent 4px 9px),"
        : "";
  // A single letter (letters mode) is big; words shrink to fit.
  const fontSize = word.length === 1 ? size * 0.5 : Math.max(9, Math.min(size * 0.24, (size * 1.55) / Math.max(4, word.length)));
  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        display: "grid",
        placeItems: "center",
        borderRadius: style.radius,
        background: bomb
          ? "radial-gradient(circle at 35% 30%, #8a5a3c, #4a2a18 70%)"
          : `${stripes} radial-gradient(circle at 32% 28%, #fff 0 8%, ${style.light} 22%, ${style.color} 62%, ${style.color} 100%)`,
        boxShadow: selected ? `0 0 0 3px #fff, 0 0 0 6px ${style.color}, 0 6px 12px rgba(0,0,0,.3)` : "inset 0 -4px 0 rgba(0,0,0,.18), 0 3px 6px rgba(60, 20, 90, .3)",
        transform: selected ? "scale(1.1)" : "none",
        transition: "transform .12s",
        animation: hinted ? `${wiggle} .6s ease-in-out infinite` : tile.drop ? `${fall} ${0.22 + tile.drop * 0.05}s cubic-bezier(.3,1.3,.6,1)` : "none",
        "--drop": `${-(tile.drop ?? 0) * size}px`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {bomb ? (
        <Box sx={{ position: "absolute", inset: 0, background: "radial-gradient(circle, #ff5d73 2px, transparent 3px) 0 0 / 12px 12px, radial-gradient(circle, #ffe14d 2px, transparent 3px) 6px 6px / 12px 12px", opacity: 0.9 }} />
      ) : null}
      <Box component="span" sx={{ position: "relative", color: "#fff", fontWeight: 900, fontFamily: '"Arial Rounded MT Bold", "Nunito", "Segoe UI", Arial, sans-serif', fontSize, lineHeight: 1.05, textAlign: "center", px: 0.25, textShadow: "0 1px 2px rgba(0,0,0,.55), 0 0 6px rgba(0,0,0,.25)", wordBreak: "break-word", pointerEvents: "none" }}>
        {word}
      </Box>
    </Box>
  );
}

export type MapLevel = { key: string; cefr: string; title: string; /** For the "emoji" marker: the picture of the level. */ emoji?: string };

const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** The levels as round candies, one CEFR band at a time (tabs A1…C2). */
export function LevelMap({
  levels,
  current,
  disabled,
  unlocked,
  stars,
  onPick,
}: {
  levels: MapLevel[];
  current: number;
  disabled: boolean;
  unlocked: (index: number) => boolean;
  stars: (index: number) => number;
  onPick: (index: number) => void;
}) {
  const [band, setBand] = useState<string | null>(null);
  // Without a choice, the tab of the current level.
  const shown = band ?? levels[current]?.cefr ?? BANDS[0]!;
  return (
    <>
      <ToggleButtonGroup exclusive size="small" fullWidth value={shown} onChange={(_, value: string | null) => value && setBand(value)} sx={{ mb: 1.5 }}>
        {BANDS.map((cefr) => (
          <ToggleButton key={cefr} value={cefr} sx={{ px: 0.5, fontWeight: 900 }}>
            {cefr}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 0.75 }}>
        {levels.map((item, index) =>
          item.cefr !== shown ? null : (
            <ButtonBase
              key={item.key}
              disabled={!unlocked(index) || disabled}
              onClick={() => {
                setBand(null);
                onPick(index);
              }}
              title={`${index + 1}. ${item.title}`}
              sx={{
                aspectRatio: "1 / 1",
                flexDirection: "column",
                borderRadius: "50%",
                color: "#fff",
                fontWeight: 900,
                background: unlocked(index) ? `radial-gradient(circle at 35% 30%, #fff 0 8%, ${CEFR_COLORS[item.cefr]} 60%)` : "radial-gradient(circle at 35% 30%, #fff 0 8%, #b9aec4 60%)",
                boxShadow: index === current ? "0 0 0 3px #fff, 0 0 0 5px #ff4f9a" : "inset 0 -3px 0 rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.2)",
                textShadow: "0 1px 2px rgba(0,0,0,.4)",
              }}
            >
              {unlocked(index) ? <Box sx={{ fontSize: 14, lineHeight: 1 }}>{index + 1}</Box> : <IconLock size={14} />}
              <Box sx={{ fontSize: 8, lineHeight: 1.1, color: "#fff59d", minHeight: 9 }}>{stars(index) ? "★".repeat(stars(index)) : ""}</Box>
            </ButtonBase>
          ),
        )}
      </Box>
    </>
  );
}

/* ---------------------------------------------------- candy level map */

const bob = keyframes`
  0%, 100% { transform: translateY(0) scale(1.12); }
  50% { transform: translateY(-4px) scale(1.12); }
`;
const currentGlow = keyframes`
  0%, 100% { box-shadow: 0 0 0 3px #fff, 0 0 12px 4px rgba(255, 79, 154, .55); }
  50% { box-shadow: 0 0 0 3px #fff, 0 0 20px 8px rgba(255, 79, 154, .8); }
`;

/** One wrapped candy (bonbon) of the map. */
const dropGlow = keyframes`
  0%, 100% { filter: drop-shadow(0 0 0 #fff) drop-shadow(0 0 6px rgba(80, 120, 255, .6)); }
  50% { filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 12px rgba(80, 120, 255, .9)); }
`;

/** A raindrop with its level number (the level map of "Lluvia de palabras"). */
function RainDrop({ color, state, number }: { color: string; state: "locked" | "open" | "current" | "done"; number: number }) {
  const locked = state === "locked";
  const base = locked ? "#c9cfdc" : color;
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, display: "grid", placeItems: "center", animation: state === "current" ? `${bob} 1.4s ease-in-out infinite, ${dropGlow} 1.4s ease-in-out infinite` : "none" }}>
      {/* A rotated rounded square with one sharp corner makes the drop shape. */}
      <Box
        sx={{
          position: "absolute",
          top: 6,
          width: 34,
          height: 34,
          borderRadius: "50% 0 50% 50%",
          transform: "rotate(-45deg)",
          background: locked
            ? "linear-gradient(135deg, #eef0f5, #b7bfcf)"
            : `radial-gradient(circle at 30% 70%, rgba(255,255,255,.55) 0 14%, transparent 15%), linear-gradient(200deg, ${base}aa 0%, ${base} 70%)`,
          boxShadow: state === "current" ? "0 0 0 3px #fff" : "inset 0 -3px 0 rgba(0,0,0,.12), 0 3px 6px rgba(30, 50, 120, .25)",
          opacity: state === "open" ? 0.85 : 1,
        }}
      />
      {/* The number sits on the round part of the drop (a little below its middle, away from the tip). */}
      <Box sx={{ position: "absolute", left: 0, right: 0, top: 15, height: 20, display: "grid", placeItems: "center", lineHeight: 1, color: "#fff", fontWeight: 900, fontSize: 16, textShadow: "0 1px 2px rgba(0,0,0,.35)" }}>{locked ? <IconLock size={15} color="#7d869a" /> : number}</Box>
    </Box>
  );
}

const plateGlow = keyframes`
  0%, 100% { box-shadow: 0 0 0 3px #fff, 0 0 10px 3px rgba(255, 152, 0, .55); }
  50% { box-shadow: 0 0 0 3px #fff, 0 0 18px 7px rgba(255, 152, 0, .85); }
`;

/** A plate with its level number (the level map of "El chef loco"). */
function ChefPlate({ color, state, number }: { color: string; state: "locked" | "open" | "current" | "done"; number: number }) {
  const locked = state === "locked";
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, animation: state === "current" ? `${bob} 1.4s ease-in-out infinite` : "none" }}>
      {/* The white plate with its rim, and the food (the band color) in the middle. */}
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: locked ? "radial-gradient(circle, #e6e2e8 0 52%, #d2ccd6 53% 60%, #ebe7ee 61%)" : "radial-gradient(circle, #ffffff 0 56%, #e8e3dc 57% 62%, #fbf9f6 63%)",
          boxShadow: state === "current" ? undefined : "0 3px 6px rgba(80, 40, 20, .25), inset 0 -2px 0 rgba(0,0,0,.08)",
          animation: state === "current" ? `${plateGlow} 1.4s ease-in-out infinite` : "none",
        }}
      />
      <Box
        sx={{
          position: "absolute",
          inset: 9,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          lineHeight: 1,
          color: "#fff",
          fontWeight: 900,
          fontSize: 15,
          textShadow: "0 1px 2px rgba(0,0,0,.35)",
          background: locked ? "transparent" : `radial-gradient(circle at 35% 30%, rgba(255,255,255,.5) 0 12%, transparent 13%), ${color}`,
          opacity: state === "open" ? 0.85 : 1,
        }}
      >
        {locked ? <IconLock size={14} color="#8f839c" /> : number}
      </Box>
    </Box>
  );
}

const houseGlow = keyframes`
  0%, 100% { filter: drop-shadow(0 0 0 #fff) drop-shadow(0 0 5px rgba(0, 150, 136, .6)); }
  50% { filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 11px rgba(0, 150, 136, .9)); }
`;

/** A little house with its level number (the level map of "Ciudad de las preposiciones"). */
function CityHouse({ color, state, number }: { color: string; state: "locked" | "open" | "current" | "done"; number: number }) {
  const locked = state === "locked";
  const base = locked ? "#cfc9d6" : color;
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, animation: state === "current" ? `${bob} 1.4s ease-in-out infinite, ${houseGlow} 1.4s ease-in-out infinite` : "none" }}>
      {/* The roof (a triangle) and the walls, with the number on the wall. */}
      <Box sx={{ position: "absolute", left: 2, right: 2, top: 2, height: 18, clipPath: "polygon(50% 0, 100% 100%, 0 100%)", background: locked ? "#a9a2b3" : `linear-gradient(180deg, ${base}, ${base}cc)`, filter: "brightness(.85)" }} />
      <Box
        sx={{
          position: "absolute",
          left: 7,
          right: 7,
          top: 19,
          bottom: 2,
          borderRadius: "3px",
          display: "grid",
          placeItems: "center",
          lineHeight: 1,
          color: "#fff",
          fontWeight: 900,
          fontSize: 14,
          textShadow: "0 1px 2px rgba(0,0,0,.35)",
          background: locked ? "linear-gradient(180deg, #eeeaf1, #c9c2d0)" : `linear-gradient(180deg, ${base}, ${base}dd)`,
          boxShadow: state === "current" ? "0 0 0 2px #fff" : "inset 0 -3px 0 rgba(0,0,0,.12), 0 3px 6px rgba(30, 60, 70, .25)",
          opacity: state === "open" ? 0.85 : 1,
        }}
      >
        {locked ? <IconLock size={13} color="#8f839c" /> : number}
      </Box>
    </Box>
  );
}

const folderGlow = keyframes`
  0%, 100% { filter: drop-shadow(0 0 0 #fff) drop-shadow(0 0 5px rgba(255, 179, 0, .6)); }
  50% { filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 11px rgba(255, 179, 0, .9)); }
`;

/** A case folder with its level number (the level map of "Detective de errores"). */
function CaseFolder({ color, state, number }: { color: string; state: "locked" | "open" | "current" | "done"; number: number }) {
  const locked = state === "locked";
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, animation: state === "current" ? `${bob} 1.4s ease-in-out infinite, ${folderGlow} 1.4s ease-in-out infinite` : "none" }}>
      {/* The tab, the manila folder and a colored label (the band) with the number. */}
      <Box sx={{ position: "absolute", left: 4, top: 6, width: 18, height: 8, borderRadius: "4px 4px 0 0", bgcolor: locked ? "#c9c2b8" : "#d9a95b" }} />
      <Box
        sx={{
          position: "absolute",
          left: 2,
          right: 2,
          top: 11,
          bottom: 4,
          borderRadius: "3px 5px 5px 5px",
          display: "grid",
          placeItems: "center",
          background: locked ? "linear-gradient(180deg, #e8e3dc, #cfc8be)" : "linear-gradient(180deg, #f3cf8c, #e3b062)",
          boxShadow: state === "current" ? "0 0 0 2px #fff" : "inset 0 -3px 0 rgba(0,0,0,.1), 0 3px 6px rgba(70, 45, 20, .3)",
          opacity: state === "open" ? 0.85 : 1,
        }}
      >
        <Box sx={{ minWidth: 22, px: 0.4, py: 0.1, borderRadius: 1, display: "grid", placeItems: "center", lineHeight: 1.1, color: "#fff", fontWeight: 900, fontSize: 13, textShadow: "0 1px 2px rgba(0,0,0,.35)", bgcolor: locked ? "transparent" : color }}>
          {locked ? <IconLock size={13} color="#8f839c" /> : number}
        </Box>
      </Box>
    </Box>
  );
}

/** A level as its emoji in a round badge, with its number (the duel's rivals, the scenes of "Moldea tu camino"). */
function EmojiBadge({ color, state, number, emoji }: { color: string; state: "locked" | "open" | "current" | "done"; number: number; emoji: string }) {
  const locked = state === "locked";
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, animation: state === "current" ? `${bob} 1.4s ease-in-out infinite` : "none" }}>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          fontSize: 24,
          lineHeight: 1,
          border: "3px solid",
          borderColor: locked ? "#c8ccd4" : color,
          background: locked ? "linear-gradient(180deg, #eef0f4, #d9dde4)" : `radial-gradient(circle at 50% 70%, ${color}33 0 55%, #fff 56%)`,
          boxShadow: state === "current" ? `0 0 0 3px ${color}55, 0 0 14px ${color}99` : "0 3px 6px rgba(20, 30, 50, .2)",
          filter: locked ? "grayscale(1)" : state === "done" ? "saturate(.7)" : "none",
          opacity: locked ? 0.6 : 1,
        }}
      >
        {locked ? <IconLock size={16} color="#8f839c" /> : emoji}
      </Box>
      <Box sx={{ position: "absolute", right: -6, bottom: -4, minWidth: 20, px: 0.4, borderRadius: 99, bgcolor: locked ? "#b0b6c0" : color, color: "#fff", fontSize: 10, fontWeight: 900, lineHeight: "16px", textAlign: "center", border: "2px solid #fff", fontFamily: "inherit" }}>{number}</Box>
    </Box>
  );
}

function WrappedCandy({ color, state, number }: { color: string; state: "locked" | "open" | "current" | "done"; number: number }) {
  const locked = state === "locked";
  const base = locked ? "#cfc6d8" : color;
  // The twisted wrapper on both sides, a fan shape.
  const wrapper = (side: "left" | "right") => ({
    position: "absolute",
    top: "50%",
    [side]: -9,
    width: 13,
    height: 22,
    mt: "-11px",
    background: `linear-gradient(${side === "left" ? 90 : 270}deg, ${base}aa, ${base})`,
    clipPath: side === "left" ? "polygon(0 0, 100% 38%, 100% 62%, 0 100%, 22% 50%)" : "polygon(100% 0, 0 38%, 0 62%, 100% 100%, 78% 50%)",
    filter: locked ? "grayscale(.6)" : "none",
  });
  return (
    <Box sx={{ position: "relative", width: 44, height: 44, animation: state === "current" ? `${bob} 1.4s ease-in-out infinite` : "none" }}>
      <Box sx={wrapper("left")} />
      <Box sx={wrapper("right")} />
      <Box
        sx={{
          position: "relative",
          width: 44,
          height: 44,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          color: "#fff",
          fontWeight: 900,
          fontSize: 18,
          textShadow: "0 1px 2px rgba(0,0,0,.35)",
          // Glossy candy with stripes.
          background: locked
            ? "radial-gradient(circle at 35% 28%, rgba(255,255,255,.9) 0 9%, transparent 10%), linear-gradient(145deg, #e9e3ef, #b9aec4)"
            : `radial-gradient(circle at 35% 28%, rgba(255,255,255,.95) 0 9%, transparent 10%), repeating-linear-gradient(45deg, rgba(255,255,255,.28) 0 5px, transparent 5px 11px), radial-gradient(circle at 50% 60%, ${color} 40%, ${color}cc 100%)`,
          boxShadow: state === "current" ? undefined : "inset 0 -4px 0 rgba(0,0,0,.15), 0 3px 6px rgba(90, 30, 80, .25)",
          animation: state === "current" ? `${currentGlow} 1.4s ease-in-out infinite` : "none",
        }}
      >
        {locked ? <IconLock size={16} color="#8f839c" /> : number}
      </Box>
    </Box>
  );
}

const BAND_NAMES: Record<string, string> = { A1: "Principiante", A2: "Elemental", B1: "Intermedio", B2: "Intermedio alto", C1: "Avanzado", C2: "Maestría" };

/**
 * The candy map of "Dulces palabras": every level as a wrapped candy, band
 * by band (A1 to C2, each with its progress), stars under every candy and
 * the current level glowing. Any open level can be picked.
 */
export function CandyLevelMap({
  levels,
  current,
  unlocked,
  stars,
  onPick,
  marker = "candy",
}: {
  levels: MapLevel[];
  current: number;
  unlocked: (index: number) => boolean;
  stars: (index: number) => number;
  onPick: (index: number) => void;
  /** Wrapped candies ("Dulces palabras"), raindrops ("Lluvia de palabras") or plates ("El chef loco"). */
  marker?: "candy" | "drop" | "plate" | "house" | "folder" | "emoji";
}) {
  // One band at a time, in tidy rows of tiles (up to 9 per row, like the battle cards).
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const columns = width ? Math.max(4, Math.min(9, Math.floor((width + 8) / 72))) : 9;
  // One CEFR band at a time (the current level's band first), chosen with the tabs.
  const bands = BANDS.filter((cefr) => levels.some((item) => item.cefr === cefr));
  const [band, setBand] = useState<string | null>(null);
  const shown = band ?? levels[current]?.cefr ?? bands[0];
  return (
    <Stack ref={box} spacing={1.5}>
      <ToggleButtonGroup exclusive size="small" fullWidth value={shown} onChange={(_, value: string | null) => value && setBand(value)}>
        {bands.map((cefr) => {
          const inBand = levels.map((item, index) => ({ item, index })).filter(({ item }) => item.cefr === cefr);
          const done = inBand.filter(({ index }) => stars(index) > 0).length;
          const color = CEFR_COLORS[cefr]!;
          return (
            <ToggleButton key={cefr} value={cefr} sx={{ px: 0.5, py: 0.5, flexDirection: "column", lineHeight: 1.1, fontWeight: 900, color, "&.Mui-selected": { bgcolor: `${color}26`, color, borderColor: `${color}88` } }}>
              {cefr}
              <Box component="span" sx={{ fontSize: 10, fontWeight: 700, opacity: 0.8 }}>
                {done}/{inBand.length}
              </Box>
            </ToggleButton>
          );
        })}
      </ToggleButtonGroup>
      {bands.filter((cefr) => cefr === shown).map((cefr) => {
        const entries = levels.map((item, index) => ({ item, index })).filter(({ item }) => item.cefr === cefr);
        if (!entries.length) return null;
        const done = entries.filter(({ index }) => stars(index) > 0).length;
        const color = CEFR_COLORS[cefr]!;
        return (
          <Box key={cefr}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 0.75 }}>
              <Box sx={{ px: 1.25, py: 0.25, borderRadius: 99, color: "#fff", fontWeight: 900, fontSize: 14, background: `repeating-linear-gradient(-45deg, ${color} 0 8px, ${color}d9 8px 16px)`, boxShadow: `0 3px 8px ${color}66`, textShadow: "0 1px 2px rgba(0,0,0,.3)" }}>
                {cefr}
              </Box>
              <Typography fontWeight={800} sx={{ color: "#5b2a6e" }}>
                {BAND_NAMES[cefr]}
              </Typography>
              <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "rgba(120, 60, 160, .12)", overflow: "hidden" }}>
                <Box sx={{ width: `${(done / entries.length) * 100}%`, height: "100%", borderRadius: 4, background: `repeating-linear-gradient(-45deg, ${color} 0 6px, ${color}bb 6px 12px)` }} />
              </Box>
              <Typography variant="caption" fontWeight={800} sx={{ color: "#8a5a9c" }}>
                {done}/{entries.length}
              </Typography>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 1 }}>
              {entries.map(({ item, index }) => {
                const open = unlocked(index);
                const earned = stars(index);
                const state = !open ? "locked" : index === current ? "current" : earned ? "done" : "open";
                return (
                  <Tooltip key={item.key} title={`${index + 1}. ${item.title}`} arrow>
                    <span>
                      <ButtonBase
                        disabled={!open}
                        onClick={() => onPick(index)}
                        aria-current={index === current ? "true" : undefined}
                        sx={{ width: "100%", flexDirection: "column", gap: 0.5, pt: 1, pb: 0.75, borderRadius: 3, bgcolor: open ? "rgba(255,255,255,.65)" : "rgba(255,255,255,.3)", border: "1px solid", borderColor: index === current ? `${color}` : "rgba(0,0,0,.06)", boxShadow: index === current ? `0 0 0 2px ${color}55` : "none", transition: "transform .15s, box-shadow .15s", "&:hover": { transform: open ? "translateY(-2px)" : "none", boxShadow: open ? `0 4px 10px ${color}44` : "none" } }}
                      >
                        <Box>
                          {marker === "drop" ? <RainDrop color={color} state={state} number={index + 1} /> : marker === "plate" ? <ChefPlate color={color} state={state} number={index + 1} /> : marker === "house" ? <CityHouse color={color} state={state} number={index + 1} /> : marker === "folder" ? <CaseFolder color={color} state={state} number={index + 1} /> : marker === "emoji" ? <EmojiBadge color={color} state={state} number={index + 1} emoji={item.emoji ?? "👾"} /> : <WrappedCandy color={color} state={state} number={index + 1} />}
                        </Box>
                        <Stack direction="row" spacing={0.1} sx={{ fontSize: 11, lineHeight: 1, minHeight: 12 }}>
                          {open
                            ? [1, 2, 3].map((n) => (
                                <Box key={n} component="span" sx={{ color: n <= earned ? "#ffb300" : "rgba(120, 80, 140, .25)", textShadow: n <= earned ? "0 1px 1px rgba(160, 90, 0, .4)" : "none" }}>
                                  ★
                                </Box>
                              ))
                            : null}
                        </Stack>
                      </ButtonBase>
                    </span>
                  </Tooltip>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
}


/** Every level of the game in a window (inside the game, so it works in fullscreen too). */
/** Colors of the game windows (level map, leaderboard) for each game. */
export type GameTone = "candy" | "rain" | "chef" | "city" | "detective" | "battle" | "duel" | "clay";
export const GAME_TONES: Record<GameTone, { emoji: string; border: string; paper: string; title: string; text: string; backdrop: string; mine: string; mineBorder: string; avatar: string }> = {
  candy: { emoji: "🗺️", border: "#ffb3d4", paper: "linear-gradient(180deg, #fff6fb 0%, #f6ecff 100%)", title: "#c2185b", text: "#8a5a9c", backdrop: "rgba(60, 20, 90, .5)", mine: "rgba(194, 24, 91, .1)", mineBorder: "#f48fb1", avatar: "linear-gradient(135deg, #ff7eb3, #a35cf0)" },
  rain: { emoji: "☔", border: "#b9c6ff", paper: "linear-gradient(180deg, #f2f8ff 0%, #e9efff 100%)", title: "#3a4fc4", text: "#5b6aa8", backdrop: "rgba(20, 35, 100, .5)", mine: "rgba(58, 79, 196, .1)", mineBorder: "#8fa3ff", avatar: "linear-gradient(135deg, #6ec3ff, #8f7bff)" },
  city: { emoji: "🏙️", border: "#80cbc4", paper: "linear-gradient(180deg, #f3fbfa 0%, #e6f4f1 100%)", title: "#1f4e5f", text: "#4f7b80", backdrop: "rgba(16, 45, 52, .55)", mine: "rgba(31, 78, 95, .1)", mineBorder: "#5fb3a8", avatar: "linear-gradient(135deg, #4db6ac, #1f4e5f)" },
  detective: { emoji: "🗂️", border: "#d7b98a", paper: "linear-gradient(180deg, #fffdf4 0%, #f5ead6 100%)", title: "#5d4037", text: "#8d6e63", backdrop: "rgba(43, 33, 24, .6)", mine: "rgba(93, 64, 55, .1)", mineBorder: "#c9a06a", avatar: "linear-gradient(135deg, #a1887f, #5d4037)" },
  battle: { emoji: "⚔️", border: "#c7a4ff", paper: "linear-gradient(180deg, #fbf8ff 0%, #f1e9ff 100%)", title: "#4a2a7a", text: "#7a64a0", backdrop: "rgba(29, 20, 48, .6)", mine: "rgba(74, 42, 122, .1)", mineBorder: "#a985e8", avatar: "linear-gradient(135deg, #e5484d, #4a2a7a)" },
  duel: { emoji: "🐉", border: "#9fc5ff", paper: "linear-gradient(180deg, #f6fbff 0%, #e8f2ff 100%)", title: "#2a3547", text: "#5a6b85", backdrop: "rgba(20, 30, 50, .6)", mine: "rgba(42, 53, 71, .1)", mineBorder: "#7aa7e8", avatar: "linear-gradient(135deg, #ff7043, #42a5f5)" },
  clay: { emoji: "🧳", border: "#e9c9a6", paper: "linear-gradient(180deg, #fffaf2 0%, #fff1dc 100%)", title: "#7a4a2a", text: "#8a6a50", backdrop: "rgba(59, 42, 26, .55)", mine: "rgba(122, 74, 42, .1)", mineBorder: "#d9a877", avatar: "linear-gradient(135deg, #f4a259, #7a4a2a)" },
  chef: { emoji: "🍽️", border: "#ffcc80", paper: "linear-gradient(180deg, #fffaf2 0%, #fff0dc 100%)", title: "#b23a2e", text: "#8d6e63", backdrop: "rgba(62, 39, 35, .55)", mine: "rgba(178, 58, 46, .1)", mineBorder: "#ef9a7a", avatar: "linear-gradient(135deg, #ff8a65, #d84315)" },
};

/**
 * Where an in-game dialog opens: the element it is written in (the game card).
 * Rendering the dialog into the card (instead of in place) keeps it readable
 * by screen readers: MUI hides the card's other children, not the whole page.
 * Put `<span ref={anchor} hidden />` next to the dialog and pass `host` as its container.
 */
export function useDialogHost() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const anchor = useCallback((node: HTMLElement | null) => setHost(node?.parentElement ?? null), []);
  return { anchor, host };
}

export function CandyMapDialog({ open, onClose, title, summary, children, tone = "candy" }: { open: boolean; onClose: () => void; title: string; summary: string; children: ReactNode; tone?: GameTone }) {
  const colors = GAME_TONES[tone];
  const t = useTranslations("student.games.candy");
  const { anchor, host } = useDialogHost();
  // Rendered into the game card and positioned over it, not the whole site.
  return (
    <>
    <span ref={anchor} hidden />
    <Dialog
      open={open && Boolean(host)}
      onClose={onClose}
      container={host}
      disableScrollLock
      fullWidth
      maxWidth={false}
      scroll="paper"
      sx={{ position: "absolute", zIndex: 20 }}
      slotProps={{
        backdrop: { sx: { position: "absolute", bgcolor: colors.backdrop, backdropFilter: "blur(2px)" } },
        paper: { sx: { m: { xs: 1, sm: 2 }, width: "100%", maxWidth: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }, maxHeight: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }, borderRadius: 5, border: `4px solid ${colors.border}`, background: colors.paper } },
      }}
    >
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900, color: colors.title, py: 1.25 }}>
        {colors.emoji} {title}
        <Typography variant="body2" fontWeight={700} sx={{ color: colors.text, flex: 1 }}>
          {summary}
        </Typography>
        <IconButton onClick={onClose} aria-label={t("closeMap")}>
          <IconX size={18} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 1, sm: 1.5 } }}>
        {children}
      </DialogContent>
    </Dialog>
    </>
  );
}

/* ------------------------------------------------------------- chalkboard */

/** Chalk lettering for the texts written on the board. */
export const CHALK_FONT = '"Chalkboard SE", "Segoe Print", "Comic Neue", "Comic Sans MS", "Bradley Hand", cursive';

const FIT_MIN = 12;

/** The fixed height of the chalkboard text (px). */
export const chalkHeight = (fullscreen: boolean) => (fullscreen ? 340 : 250);

/** A school chalkboard (wooden frame, green slate, chalk tray) for the texts of the game. */
export function Chalkboard({ children, height, fit }: { children: ReactNode; height: number; fit?: number }) {
  // The board keeps one size; with `fit` (the largest font size), the text shrinks until it fits.
  const slate = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = slate.current;
    if (!fit || !element) return;
    const text = element.firstElementChild as HTMLElement | null;
    if (!text) return;
    const adjust = () => {
      let size = fit;
      text.style.fontSize = `${size}px`;
      while (size > FIT_MIN && text.scrollHeight > element.clientHeight - 4) {
        size -= 0.5;
        text.style.fontSize = `${size}px`;
      }
    };
    adjust();
    const resize = new ResizeObserver(adjust);
    resize.observe(element);
    const changes = new MutationObserver(adjust);
    changes.observe(text, { childList: true, subtree: true, characterData: true });
    return () => {
      resize.disconnect();
      changes.disconnect();
    };
  }, [fit]);
  return (
    <Box sx={{ position: "relative", p: "10px", pb: "18px", borderRadius: 3, background: "linear-gradient(160deg, #b07a45 0%, #8a5a2f 45%, #a8703d 100%)", boxShadow: "0 8px 20px rgba(70, 30, 60, .35), inset 0 2px 0 rgba(255,255,255,.25), inset 0 -2px 0 rgba(0,0,0,.25)" }}>
      <Box
        ref={slate}
        sx={{
          position: "relative",
          height,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          px: { xs: 1.75, sm: 2.25 },
          py: { xs: 1.5, sm: 2 },
          borderRadius: 1.5,
          color: "#f5f2e8",
          fontFamily: CHALK_FONT,
          // Green slate with old chalk smudges.
          background:
            "radial-gradient(ellipse at 20% 25%, rgba(255,255,255,.09), transparent 45%), radial-gradient(ellipse at 75% 70%, rgba(255,255,255,.07), transparent 40%), radial-gradient(ellipse at 60% 15%, rgba(255,255,255,.05), transparent 35%), linear-gradient(160deg, #2f5b45 0%, #264c3a 55%, #1f4031 100%)",
          boxShadow: "inset 0 0 18px rgba(0,0,0,.45)",
          textShadow: "0 0 1px rgba(255,255,255,.35)",
        }}
      >
        {children}
      </Box>
      {/* The chalk tray with two chalks and an eraser. */}
      <Box sx={{ position: "absolute", left: 18, right: 18, bottom: 4, height: 8, borderRadius: 1, bgcolor: "#6e4422", boxShadow: "inset 0 2px 2px rgba(0,0,0,.3)" }}>
        <Box sx={{ position: "absolute", left: "12%", top: -3, width: 26, height: 7, borderRadius: 4, bgcolor: "#fbfaf4" }} />
        <Box sx={{ position: "absolute", left: "24%", top: -3, width: 18, height: 7, borderRadius: 4, bgcolor: "#ffb3d4" }} />
        <Box sx={{ position: "absolute", right: "14%", top: -7, width: 40, height: 11, borderRadius: 1, background: "linear-gradient(180deg, #4a4a58 0 45%, #f2e6c9 45%)" }} />
      </Box>
    </Box>
  );
}

/* ------------------------------------------------- frame of the game window */

export type CandyMode = "words" | "letters";

/** What the game window shares with both modes: the mode switch and fullscreen. */
export type CandyFrame = { mode: CandyMode; setMode: (mode: CandyMode) => void; fullscreen: boolean; toggleFullscreen: () => void };

export const CandyFrameContext = createContext<CandyFrame>({ mode: "words", setMode: () => {}, fullscreen: false, toggleFullscreen: () => {} });
export const useCandyFrame = () => useContext(CandyFrameContext);

const toolButton = { height: 34, px: 1.25, borderRadius: 99, bgcolor: "rgba(255,255,255,.3)", color: "#fff", fontWeight: 900, fontSize: 13, gap: 0.5, "&:hover": { bgcolor: "rgba(255,255,255,.45)" } } as const;

/** The top row of the game window: Palabras / Letras, the levels and fullscreen. */
export function CandyToolbar({ onLevels, onRanking, playing = false, onPause }: { onLevels: () => void; onRanking: () => void; playing?: boolean; onPause?: () => void }) {
  const t = useTranslations("student.games.candy");
  const tp = useTranslations("student.games.pause");
  const { mode, setMode, fullscreen, toggleFullscreen } = useCandyFrame();
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, pb: 1 }}>
      <Stack direction="row" sx={{ p: 0.4, borderRadius: 99, bgcolor: "rgba(255,255,255,.25)" }}>
        {(["words", "letters"] as const).map((item) => (
          <ButtonBase
            key={item}
            onClick={() => setMode(item)}
            aria-pressed={mode === item}
            sx={{ height: 30, px: 1.5, borderRadius: 99, fontWeight: 900, fontSize: 13, color: mode === item ? "#c2185b" : "#fff", bgcolor: mode === item ? "#fff" : "transparent", boxShadow: mode === item ? "0 2px 6px rgba(80,20,90,.3)" : "none" }}
          >
            {item === "words" ? "🍬" : "🔤"}&nbsp;{t(item === "words" ? "modeWords" : "modeLetters")}
          </ButtonBase>
        ))}
      </Stack>
      <Box sx={{ flex: 1 }} />
      <ButtonBase onClick={onRanking} sx={toolButton}>
        <IconTrophy size={18} />
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          {t("ranking")}
        </Box>
      </ButtonBase>
      {/* While a level is being played, the levels are locked: the pause menu is the way out. */}
      {playing && onPause ? (
        <ButtonBase onClick={onPause} sx={toolButton}>
          <IconPlayerPause size={18} />
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {tp("pause")}
          </Box>
        </ButtonBase>
      ) : null}
      <Tooltip title={playing ? tp("locked") : ""}>
        <span>
          <ButtonBase onClick={onLevels} disabled={playing} sx={{ ...toolButton, opacity: playing ? 0.5 : 1 }}>
            {playing ? <IconLock size={18} /> : <IconMap size={18} />}
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              {t("map")}
            </Box>
          </ButtonBase>
        </span>
      </Tooltip>
      <Tooltip title={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
        <ButtonBase onClick={toggleFullscreen} aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")} sx={{ ...toolButton, px: 0, width: 34 }}>
          {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
        </ButtonBase>
      </Tooltip>
    </Stack>
  );
}

/**
 * The candy size: it follows the width of the board area and, in
 * fullscreen, the height left under the board's top edge too.
 */
export function useCandySize(area: RefObject<HTMLDivElement | null>, columns: number, fullscreen: boolean) {
  const [size, setSize] = useState(64);
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const measure = () => {
      // The frame around the cells: 8px padding and a 3px border on each side.
      const byWidth = (element.clientWidth - 22) / columns;
      const byHeight = fullscreen ? (window.innerHeight - element.getBoundingClientRect().top - 64) / columns : Infinity;
      setSize(Math.max(36, Math.min(fullscreen ? 120 : 72, Math.floor(Math.min(byWidth, byHeight)))));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [area, columns, fullscreen]);
  return size;
}

/* ---------------------------------------------------------------- teacher */

const teacherBob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
`;
const teacherTap = keyframes`
  0%, 100% { transform: rotate(0deg); }
  15% { transform: rotate(-9deg); }
  30% { transform: rotate(2deg); }
  45% { transform: rotate(-9deg); }
  60% { transform: rotate(2deg); }
`;
const teacherBlink = keyframes`
  0%, 92%, 100% { transform: scaleY(1); }
  95% { transform: scaleY(.1); }
`;
const teacherJump = keyframes`
  0%, 100% { transform: translateY(0) rotate(0); }
  25% { transform: translateY(-16px) rotate(-4deg); }
  50% { transform: translateY(0) rotate(0); }
  70% { transform: translateY(-9px) rotate(3deg); }
`;
const teacherWave = keyframes`
  0%, 100% { transform: rotate(-10deg); }
  50% { transform: rotate(-38deg); }
`;
const bubbleIn = keyframes`
  0% { transform: scale(.6); opacity: 0; }
  70% { transform: scale(1.06); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
`;
const starPop = keyframes`
  0% { transform: translate(0, 0) scale(.2) rotate(0); opacity: 0; }
  30% { opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(1) rotate(160deg); opacity: 0; }
`;

export type TeacherMood = "point" | "cheer" | "sad";

/**
 * The teacher under the chalkboard, a Maya teacher from Guatemala in her
 * traje (red huipil, indigo corte, woven faja and a tocoyal ribbon in her
 * hair). She taps the board with her pointer
 * while there is a blank to fill, jumps for joy (with stars) on every
 * right answer — `cheer` changes to replay it — and dances when the text
 * is complete. Her speech bubble says what to do.
 */
export function Teacher({ mood, says, cheer, size = 118 }: { mood: TeacherMood; says: string; cheer: number; size?: number }) {
  const happy = mood === "cheer";
  const sad = mood === "sad";
  return (
    <Stack direction="row" alignItems="flex-end" sx={{ minHeight: size, pl: 0.5 }}>
      {/* Replaying the jump: a new key restarts the animation. */}
      <Box key={cheer} sx={{ position: "relative", flexShrink: 0, width: size * 0.8, height: size, animation: happy ? `${teacherJump} .9s ease-in-out infinite` : cheer ? `${teacherJump} .9s ease-in-out 1, ${teacherBob} 2.6s .9s ease-in-out infinite` : `${teacherBob} 2.6s ease-in-out infinite` }}>
        {happy || cheer ? (
          <Box sx={{ position: "absolute", left: "45%", top: "18%", zIndex: 1, pointerEvents: "none" }}>
            {Array.from({ length: 8 }, (_, n) => {
              const angle = (n / 8) * Math.PI * 2;
              return (
                <Box
                  key={n}
                  component="span"
                  sx={{ position: "absolute", fontSize: 14, color: ["#ffe27a", "#ff9ecb", "#9fe7ff", "#b6ffb0"][n % 4], "--dx": `${Math.cos(angle) * 46}px`, "--dy": `${Math.sin(angle) * 38}px`, animation: `${starPop} 1s ${(n % 3) * 0.08}s ease-out ${happy ? "infinite" : "1"} both` }}
                >
                  ★
                </Box>
              );
            })}
          </Box>
        ) : null}
        <svg viewBox="0 0 96 120" width="100%" height="100%" aria-hidden>
          {/* Shadow */}
          <ellipse cx="46" cy="116" rx="27" ry="4" fill="rgba(60, 20, 90, .25)" />
          {/* Sandals */}
          <ellipse cx="38" cy="112.5" rx="6.5" ry="3" fill="#7a4a24" />
          <ellipse cx="54" cy="112.5" rx="6.5" ry="3" fill="#7a4a24" />
          {/* Braid down the back */}
          <path d="M60 40 Q66 52 62 66" stroke="#1b1414" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M60 46 l5 2 M61 52 l5 1 M61 58 l4 1" stroke="#3a2a2a" strokeWidth="1" />
          <circle cx="62" cy="68" r="2.6" fill="#e83e8c" />
          {/* Corte: the long indigo wrap skirt with its "jaspe" threads and an embroidered seam */}
          <path d="M27 84 L65 84 L67 110 L25 110 Z" fill="#233e7a" />
          <line x1="30" y1="86" x2="29.0" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="34" y1="86" x2="33.3" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="38" y1="86" x2="37.5" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="42" y1="86" x2="41.8" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="46" y1="86" x2="46.0" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="50" y1="86" x2="50.2" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="54" y1="86" x2="54.5" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="58" y1="86" x2="58.7" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <line x1="62" y1="86" x2="63.0" y2="109" stroke="#5f84cf" strokeWidth=".8" strokeDasharray="3 2" />
          <polyline points="27,97 30,100 33,97 36,100 39,97 42,100 45,97 48,100 51,97 54,100 57,97 60,100 63,97 66,100" stroke="#f4c430" strokeWidth="1.6" fill="none" />
          <polyline points="27,97 30,100 33,97 36,100 39,97 42,100 45,97 48,100 51,97 54,100 57,97 60,100 63,97 66,100" stroke="#e83e8c" strokeWidth="0.8" fill="none" transform="translate(0 1.5)" />
          {/* Huipil: a red woven blouse with an embroidered yoke */}
          <path d="M29 55 Q46 49 63 55 L65 84 L27 84 Z" fill="#c8243a" />
          <path d="M29 70 h36 M28 76 h37" stroke="#9e1a2d" strokeWidth=".8" />
          <rect x="33" y="56" width="26" height="9" rx="1.5" fill="#f4c430" />
          <polyline points="34,59 36,62 38,59 40,62 42,59 44,62 46,59 48,62 50,59 52,62 54,59 56,62 58,59" stroke="#2a9d8f" strokeWidth="1.4" fill="none" />
          <path d="M37 64 l2 -2 l2 2 l-2 2 Z M45 64 l2 -2 l2 2 l-2 2 Z M53 64 l2 -2 l2 2 l-2 2 Z" fill="#6a4c93" transform="translate(0 -5)" />
          <path d="M41 54 Q46 60 51 54" fill="#7a3b2a" />
          <path d="M35 72 l3 -3 l3 3 l-3 3 Z M53 72 l3 -3 l3 3 l-3 3 Z" fill="#f4c430" />
          {/* Faja: the woven belt */}
          <rect x="27" y="81" width="38" height="5" fill="#2a9d8f" />
          <rect x="27" y="82.2" width="38" height="1.2" fill="#f4c430" />
          <rect x="27" y="84" width="38" height=".9" fill="#e83e8c" />
          {/* Left arm holding a book */}
          <g>
            <path d="M31 58 Q23 68 26 80" stroke="#c8243a" strokeWidth="7.5" strokeLinecap="round" fill="none" />
            <path d="M27.5 70 l-6 1" stroke="#f4c430" strokeWidth="2" />
            <rect x="17" y="74" width="15" height="11" rx="1.5" fill="#3d8bfd" transform="rotate(-12 25 79)" />
            <rect x="18" y="75.5" width="13" height="2" fill="#a9cbff" transform="rotate(-12 25 79)" />
            <circle cx="27" cy="81" r="3.4" fill="#b37a52" />
          </g>
          {/* Right arm with the pointer, tapping the board (or waving) */}
          <g style={{ transformOrigin: "61px 58px", animation: happy ? `${teacherWave} .45s ease-in-out infinite` : sad ? "none" : `${teacherTap} 2.2s ease-in-out infinite` }}>
            <path d="M61 58 Q71 50 75 38" stroke="#c8243a" strokeWidth="7.5" strokeLinecap="round" fill="none" />
            <path d="M68 49 l4 4" stroke="#f4c430" strokeWidth="2" />
            <line x1="76" y1="36" x2="94" y2="2" stroke="#8a5a2f" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="94" cy="2" r="2" fill="#fbfaf4" />
            <circle cx="76" cy="36" r="3.6" fill="#b37a52" />
          </g>
          {/* Neck and head */}
          <rect x="43" y="46" width="6" height="7" fill="#a56d47" />
          <g style={{ transformOrigin: "46px 46px", transform: sad ? "rotate(-8deg)" : "none" }}>
            <path d="M29 38 Q27 14 46 14 Q65 14 63 38 L63 42 L29 42 Z" fill="#1b1414" />
            <ellipse cx="46" cy="34" rx="15" ry="16" fill="#b37a52" />
            <path d="M31 31 Q33 19 46 19 Q59 19 61 31 Q55 22 46 23 Q37 22 31 31 Z" fill="#1b1414" />
            {/* Tocoyal: the ribbon wrapped around the head, with pompoms */}
            <ellipse cx="46" cy="19" rx="16.5" ry="5.2" fill="none" stroke="#e83e8c" strokeWidth="4" />
            <ellipse cx="46" cy="19" rx="16.5" ry="5.2" fill="none" stroke="#f4c430" strokeWidth="1.3" strokeDasharray="3 3" />
            <circle cx="62" cy="21" r="3" fill="#2a9d8f" />
            <circle cx="65" cy="25" r="2.6" fill="#f4c430" />
            <circle cx="61" cy="26" r="2.4" fill="#6a4c93" />
            {/* Eyebrows and eyes (blinking) */}
            <path d="M36.5 29 q3.5 -2 7 0 M48.5 29 q3.5 -2 7 0" stroke="#1b1414" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <g style={{ transformOrigin: "46px 34px", animation: `${teacherBlink} 3.8s infinite` }}>
              <ellipse cx="40" cy="34" rx="2" ry="2.3" fill="#2a1a14" />
              <ellipse cx="52" cy="34" rx="2" ry="2.3" fill="#2a1a14" />
              <circle cx="40.7" cy="33.2" r=".7" fill="#fff" />
              <circle cx="52.7" cy="33.2" r=".7" fill="#fff" />
            </g>
            <ellipse cx="35" cy="40" rx="2.8" ry="1.7" fill="#d9707a" opacity=".55" />
            <ellipse cx="57" cy="40" rx="2.8" ry="1.7" fill="#d9707a" opacity=".55" />
            {/* Earrings */}
            <circle cx="30.5" cy="38" r="1.5" fill="#f4c430" />
            <circle cx="61.5" cy="38" r="1.5" fill="#f4c430" />
            {happy ? (
              <path d="M40 41 Q46 48 52 41 Z" fill="#7d2238" />
            ) : sad ? (
              <path d="M41 45 Q46 41 51 45" stroke="#7d2238" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            ) : (
              <path d="M41 42 Q46 46 51 42" stroke="#7d2238" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            )}
          </g>
        </svg>
      </Box>
      {/* Speech bubble */}
      <Box
        key={says}
        sx={{
          position: "relative",
          top: `${-size * 0.58}px`,
          ml: `${-size * 0.32}px`,
          flex: "0 1 auto",
          minWidth: 0,
          maxWidth: 230,
          px: 1.5,
          py: 1,
          borderRadius: 3,
          bgcolor: "#fffdf6",
          color: "#5b2a6e",
          fontFamily: CHALK_FONT,
          fontWeight: 800,
          fontSize: 14,
          lineHeight: 1.3,
          boxShadow: "0 6px 14px rgba(70, 20, 90, .25)",
          border: "2px solid #ffd0e4",
          transformOrigin: "left bottom",
          animation: `${bubbleIn} .35s ease-out both`,
          "&::before": { content: '""', position: "absolute", left: -10, bottom: 10, borderWidth: "7px 11px 7px 0", borderStyle: "solid", borderColor: "transparent #ffd0e4 transparent transparent" },
          "&::after": { content: '""', position: "absolute", left: -7, bottom: 11, borderWidth: "6px 9px 6px 0", borderStyle: "solid", borderColor: "transparent #fffdf6 transparent transparent" },
        }}
      >
        {says}
      </Box>
    </Stack>
  );
}

/* ------------------------------------------------------------ celebrations */

const fireBurst = keyframes`
  0% { transform: translate(0, 0) scale(.4); opacity: 0; }
  10% { opacity: 1; }
  70% { opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(1); opacity: 0; }
`;

/** Fireworks over the board when the level is complete. */
export function Fireworks() {
  const colors = ["#ffe27a", "#ff5d73", "#9fe7ff", "#b6ffb0", "#ff9ecb", "#c9a7ff"];
  const spots = [
    { x: 22, y: 24, delay: 0 },
    { x: 76, y: 20, delay: 0.5 },
    { x: 50, y: 12, delay: 1 },
    { x: 18, y: 70, delay: 1.4 },
    { x: 82, y: 66, delay: 0.8 },
  ];
  return (
    <>
      {spots.map((spot, s) => (
        <Box key={s} sx={{ position: "absolute", left: `${spot.x}%`, top: `${spot.y}%`, pointerEvents: "none" }}>
          {Array.from({ length: 14 }, (_, n) => {
            const angle = (n / 14) * Math.PI * 2;
            return (
              <Box
                key={n}
                sx={{ position: "absolute", width: 7, height: 7, ml: "-3.5px", mt: "-3.5px", borderRadius: "50%", bgcolor: colors[(s + n) % colors.length], boxShadow: `0 0 8px ${colors[(s + n) % colors.length]}`, "--dx": `${Math.cos(angle) * 60}px`, "--dy": `${Math.sin(angle) * 60}px`, animation: `${fireBurst} 1.6s ${spot.delay}s ease-out infinite both` }}
              />
            );
          })}
        </Box>
      ))}
    </>
  );
}

/** Chalk stars bursting out of a word that has just been written on the board. */
export function ChalkBurst() {
  return (
    <Box component="span" aria-hidden sx={{ position: "absolute", left: "50%", top: "50%", pointerEvents: "none" }}>
      {Array.from({ length: 10 }, (_, n) => {
        const angle = (n / 10) * Math.PI * 2;
        return (
          <Box
            key={n}
            component="span"
            sx={{ position: "absolute", left: -5, top: -8, fontSize: 12, lineHeight: 1, color: n % 2 ? "#ffe27a" : "#fdfbf3", "--dx": `${Math.cos(angle) * 34}px`, "--dy": `${Math.sin(angle) * 24}px`, animation: `${starPop} .8s ease-out both` }}
          >
            ✦
          </Box>
        );
      })}
    </Box>
  );
}

/* ---------------------------------------------------------- last position */

const positionListeners = new Set<() => void>();
const subscribePosition = (listener: () => void) => {
  positionListeners.add(listener);
  return () => positionListeners.delete(listener);
};
const readPosition = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Keys of what is remembered in this browser: the last mode and the last level of each mode. */
export const CANDY_LAST = { mode: "spanglish.candy.last.mode", words: "spanglish.candy.last.words", letters: "spanglish.candy.last.letters" } as const;

/** A value remembered in this browser (null on the server and until it is read). */
export function useRemembered(key: string): string | null {
  return useSyncExternalStore(
    subscribePosition,
    () => readPosition(key),
    () => null,
  );
}

export function remember(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: the game just starts from the first open level next time.
  }
  for (const listener of positionListeners) listener();
}

/* ------------------------------------------------------------- fullscreen */

/**
 * Fullscreen for a game: put `holder` on the box around the whole game;
 * `fullscreen` says whether that box fills the screen right now.
 */
export function useGameFullscreen() {
  const holder = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === holder.current && holder.current !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void holder.current?.requestFullscreen?.().catch(() => undefined);
  };
  return { holder, fullscreen, toggleFullscreen };
}
