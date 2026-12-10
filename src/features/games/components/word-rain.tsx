"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import OutlinedInput from "@mui/material/OutlinedInput";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { IconArrowRight, IconArrowsMaximize, IconArrowsMinimize, IconBolt, IconBulb, IconHeart, IconHeartFilled, IconLock, IconMap, IconPlayerPause, IconPlayerPlay, IconPlayerTrackNext, IconRefresh, IconStarFilled, IconTrophy, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { CandyLevelMap, CandyMapDialog, Confetti, Fireworks, remember, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import { type RainWord } from "@/features/games/data/word-rain";
import { RAIN_LEVELS, rainLevelPace, rainLevelRecord, rainLevelStars } from "@/features/games/data/word-rain-levels";
import { createRainSounds, type RainSounds } from "@/features/games/components/rain-sounds";
import { speakSpanish } from "@/lib/spanish-tts";

/*
 * "Lluvia de palabras": words fall from the top; type them in Spanish before
 * they reach the ground. The student sees the English meaning and writes the
 * Spanish word. The game runs in a reducer (pure), driven by
 * requestAnimationFrame ticks that carry the random numbers it needs.
 * 99 levels (A1 → C2, 10 new words each; catch them all to pass). Like
 * "Dulces palabras", everything lives inside the game window: the mode,
 * the level map, fullscreen; tips and the leaderboard sit on the right.
 */

/** The old endless mode's record (still shown on the games hub). */
export const WORD_RAIN_RECORD = "word-rain";
/** The last level played, remembered in this browser. */
const LAST_LEVEL = "spanglish.rain.last";
/** Sounds and music on or off, remembered in this browser. */
const MUTED = "spanglish.rain.muted";

const FIELD_HEIGHT = 420;
const GROUND = FIELD_HEIGHT - 44;
const LIVES = 3;
const MAX_DROPS = 6;
const ACCENTS = ["á", "é", "í", "ó", "ú", "ñ"];
/** Hints per game: each one slows the lowest word and shows its first letters. */
const HINTS = 3;
const HINT_SECONDS = 4;
/** How long the answer of a missed word stays on the ground (ms). */
const REVEAL_MS = 2400;

type Pace = { fall: number; every: number };
type Drop = { id: number; word: RainWord; x: number; y: number; speed: number; hinted?: boolean; slowUntil?: number };
type Reveal = { id: number; word: RainWord; x: number; age: number };
type Pop = { id: number; x: number; y: number; points: number; age: number };

type State = {
  status: "ready" | "playing" | "over" | "won";
  pool: RainWord[];
  /** Level mode: the words not caught yet (the level ends when it is empty). */
  remaining: RainWord[] | null;
  pace: Pace | null;
  drops: Drop[];
  pops: Pop[];
  /** Missed words: their answer shows for a moment on the ground. */
  reveals: Reveal[];
  hintsLeft: number;
  hintsUsed: number;
  nextId: number;
  sinceSpawn: number;
  elapsed: number;
  score: number;
  lives: number;
  streak: number;
  caught: number;
  missed: RainWord[];
  input: string;
};

type Action =
  | { type: "start"; pool: RainWord[]; level?: Pace }
  | { type: "tick"; dt: number; r1: number; r2: number; r3: number }
  | { type: "input"; text: string }
  | { type: "reset" }
  /** Ends the level now from the pause menu (not passed). */
  | { type: "quit" }
  | { type: "hint" };

const stripAccents = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");
const clean = (text: string) =>
  text
    .toLowerCase()
    .replace(/[¿¡.,!?;:"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const ARTICLE = /^(el|la|los|las|un|una|unos|unas)\s+/;

/** The Spanish the student may type for a word (with or without the article). */
function answersFor(word: RainWord) {
  const answer = clean(word.term);
  return [...new Set([answer, answer.replace(ARTICLE, "")])];
}

/** A hint: the first letters of the Spanish word (without the article), the rest as dashes. */
function hintText(term: string) {
  const word = term.replace(/^(el|la|los|las)\s+/i, "");
  const shown = word.length <= 4 ? 1 : 2;
  return [...word].map((char, index) => (index < shown || char === " " ? char : "_")).join("");
}

/** Long words fall slower: at least about a second per letter to type them. */
const lengthFactor = (term: string) => Math.min(1, 7 / Math.max(7, term.replace(/^(el|la|los|las)\s+/i, "").length));

const spawnEvery = (elapsed: number, pace: Pace | null) => (pace ? pace.every : Math.max(1100, 2600 - elapsed * 25));
const fallSpeed = (elapsed: number, pace: Pace | null) => (pace ? Math.min(pace.fall + 25, pace.fall + elapsed * 0.4) : Math.min(110, 34 + elapsed * 0.9));

const initial = (): State => ({
  status: "ready",
  pool: [],
  remaining: null,
  pace: null,
  drops: [],
  pops: [],
  reveals: [],
  hintsLeft: HINTS,
  hintsUsed: 0,
  nextId: 1,
  sinceSpawn: 0,
  elapsed: 0,
  score: 0,
  lives: LIVES,
  streak: 0,
  caught: 0,
  missed: [],
  input: "",
});

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "start":
      return {
        ...initial(),
        status: "playing",
        pool: action.pool,
        remaining: action.level ? action.pool : null,
        pace: action.level ?? null,
        sinceSpawn: 2000,
      };
    case "reset":
      return state.status === "playing" ? state : initial();
    case "quit":
      return initial();
    case "tick": {
      if (state.status !== "playing") return state;
      const seconds = action.dt / 1000;
      const elapsed = state.elapsed + seconds;
      let { lives, streak, nextId } = state;
      const missed = [...state.missed];
      const drops: Drop[] = [];
      const reveals = state.reveals.map((item) => ({ ...item, age: item.age + action.dt })).filter((item) => item.age < REVEAL_MS);
      for (const drop of state.drops) {
        // A hinted word falls much slower for a few seconds.
        const slow = drop.slowUntil !== undefined && elapsed < drop.slowUntil ? 0.35 : 1;
        const y = drop.y + drop.speed * slow * seconds;
        if (y >= GROUND) {
          lives -= 1;
          streak = 0;
          missed.push(drop.word);
          reveals.push({ id: drop.id, word: drop.word, x: drop.x, age: 0 });
        } else drops.push({ ...drop, y });
      }
      let sinceSpawn = state.sinceSpawn + action.dt;
      // Levels only drop the words still to catch (a missed word comes back).
      const candidates = (state.remaining ?? state.pool).filter((word) => !drops.some((drop) => drop.word.term === word.term));
      if (sinceSpawn >= spawnEvery(state.elapsed, state.pace) && drops.length < MAX_DROPS && candidates.length) {
        const word = candidates[Math.floor(action.r2 * candidates.length)]!;
        drops.push({ id: nextId, word, x: 4 + action.r1 * 66, y: -10, speed: fallSpeed(elapsed, state.pace) * lengthFactor(word.term) * (0.85 + action.r3 * 0.3) });
        nextId += 1;
        sinceSpawn = 0;
      }
      const pops = state.pops.map((pop) => ({ ...pop, age: pop.age + action.dt })).filter((pop) => pop.age < 900);
      return {
        ...state,
        status: lives <= 0 ? "over" : "playing",
        drops,
        pops,
        reveals,
        nextId,
        sinceSpawn,
        elapsed,
        lives: Math.max(0, lives),
        streak,
        missed,
      };
    }
    case "hint": {
      if (state.status !== "playing" || state.hintsLeft <= 0) return state;
      // The lowest word without a hint yet (the most urgent).
      const target = [...state.drops].sort((a, b) => b.y - a.y).find((drop) => !drop.hinted);
      if (!target) return state;
      return {
        ...state,
        hintsLeft: state.hintsLeft - 1,
        hintsUsed: state.hintsUsed + 1,
        streak: 0,
        drops: state.drops.map((drop) => (drop.id === target.id ? { ...drop, hinted: true, slowUntil: state.elapsed + HINT_SECONDS } : drop)),
      };
    }
    case "input": {
      if (state.status !== "playing") return state;
      const typed = clean(action.text);
      if (!typed) return { ...state, input: action.text };
      // The lowest word that matches wins (it is the most urgent).
      const match = [...state.drops]
        .sort((a, b) => b.y - a.y)
        .find((drop) => answersFor(drop.word).some((answer) => stripAccents(answer) === stripAccents(typed)));
      if (!match) return { ...state, input: action.text };
      const exact = answersFor(match.word).includes(typed);
      const streak = state.streak + 1;
      const points = 10 + (exact ? 5 : 0) + Math.min(streak - 1, 5) * 2 + Math.round((1 - match.y / GROUND) * 10);
      const remaining = state.remaining ? state.remaining.filter((word) => word.term !== match.word.term) : null;
      return {
        ...state,
        status: remaining && !remaining.length ? "won" : state.status,
        remaining,
        input: "",
        drops: state.drops.filter((drop) => drop.id !== match.id),
        pops: [...state.pops, { id: match.id, x: match.x, y: match.y, points, age: 0 }],
        score: state.score + points,
        streak,
        caught: state.caught + 1,
      };
    }
  }
}

const reveal = keyframes`
  0% { opacity: 0; transform: translateY(10px) scale(.9); }
  10% { opacity: 1; transform: translateY(0) scale(1.05); }
  20% { transform: scale(1); }
  85% { opacity: 1; }
  100% { opacity: 0; }
`;

const popUp = keyframes`
  0% { opacity: 0; transform: translateY(0) scale(.7); }
  25% { opacity: 1; transform: translateY(-8px) scale(1.15); }
  100% { opacity: 0; transform: translateY(-36px) scale(1); }
`;

const GROUND_SHARE = `${((FIELD_HEIGHT - GROUND) / FIELD_HEIGHT) * 100}%`;
/** Vertical position inside the sky, whatever its height on screen. */
const atY = (y: number) => `${(y / FIELD_HEIGHT) * 100}%`;

export function WordRain() {
  const t = useTranslations("student.games.rain");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  const [chosen, setChosen] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  /** The pause menu is open: the rain stops until it closes. */
  const [paused, setPaused] = useState(false);
  const [ranking, setRanking] = useState(false);
  const passedLevel = (number: number) => Boolean(records[rainLevelRecord(number)]);
  // Opens where the student left off: the last level played (or the next one, if it was passed).
  const firstOpen = RAIN_LEVELS.find((item) => !passedLevel(item.number))?.number ?? RAIN_LEVELS.length;
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const resume = Number.isInteger(last) && last >= 1 && last <= RAIN_LEVELS.length ? (passedLevel(last) && last < RAIN_LEVELS.length ? last + 1 : last) : firstOpen;
  const levelNumber = chosen ?? resume;
  const level = RAIN_LEVELS[levelNumber - 1]!;
  const passed = RAIN_LEVELS.filter((item) => passedLevel(item.number)).length;
  /** Level 1, the first level of each CEFR band, and any level after a passed one. */
  const unlocked = (number: number) => number === 1 || passedLevel(number - 1) || RAIN_LEVELS[number - 2]?.cefr !== RAIN_LEVELS[number - 1]?.cefr;

  // Fullscreen shows only the game, sized to the screen.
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

  // The game loop: one tick per animation frame while playing (not while paused).
  // A new tick waits until React has finished the previous one (its effects
  // included): on fast screens (120–240 Hz) ticking every frame piled updates
  // on top of each other ("Maximum update depth exceeded").
  const settled = useRef(true);
  useEffect(() => {
    settled.current = true;
  });
  useEffect(() => {
    if (state.status !== "playing" || paused) return;
    let frame = 0;
    let previous = performance.now();
    settled.current = true;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // (Never stuck: after a quarter of a second it ticks anyway.)
      if (!settled.current && now - previous < 250) return;
      settled.current = false;
      dispatch({ type: "tick", dt: Math.min(now - previous, 60), r1: Math.random(), r2: Math.random(), r3: Math.random() });
      previous = now;
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [state.status, paused]);

  // Sounds and music: what changed in the game since the last frame plays a sound.
  const muted = useRemembered(MUTED) === "1";
  const sounds = useRef<RainSounds | null>(null);
  const seen = useRef({ nextId: 1, caught: 0, lives: LIVES, hintsUsed: 0, status: state.status });
  useEffect(() => () => sounds.current?.close(), []);
  useEffect(() => {
    const before = seen.current;
    seen.current = { nextId: state.nextId, caught: state.caught, lives: state.lives, hintsUsed: state.hintsUsed, status: state.status };
    if (muted) {
      sounds.current?.music(false);
      return;
    }
    if (state.status === "playing" && before.status !== "playing") {
      sounds.current ??= createRainSounds();
      sounds.current?.start();
    }
    const sfx = sounds.current;
    if (!sfx) return;
    sfx.music(state.status === "playing" && !paused);
    if (state.status !== "playing" && before.status === "playing") {
      if (state.status === "won") sfx.win();
      else if (state.status === "over") sfx.lose();
      return;
    }
    if (state.caught > before.caught) sfx.caught(state.streak);
    if (state.lives < before.lives) sfx.miss();
    if (state.hintsUsed > before.hintsUsed) sfx.hint();
    if (state.nextId > before.nextId && state.status === "playing") sfx.drip();
  }, [muted, paused, state.status, state.nextId, state.caught, state.lives, state.hintsUsed, state.streak]);
  const toggleMuted = () => {
    remember(MUTED, muted ? "0" : "1");
    if (muted && state.status === "playing") {
      sounds.current ??= createRainSounds();
      sounds.current?.music(true);
    }
  };

  // Stars of a level: one per life left; with hints, two at most.
  const levelStars = state.hintsUsed > 0 ? Math.min(2, rainLevelStars(state.lives)) : rainLevelStars(state.lives);

  // Save the result once a level is passed.
  useEffect(() => {
    if (state.status === "won") saveGameRecord(rainLevelRecord(levelNumber), levelStars, state.score);
  }, [state.status, state.score, levelStars, levelNumber]);

  const playing = state.status === "playing";
  const play = (number: number) => {
    const target = RAIN_LEVELS[number - 1]!;
    // Fix the level being played: passing it changes which level is "next".
    setChosen(number);
    remember(LAST_LEVEL, String(number));
    setPaused(false);
    dispatch({ type: "start", pool: target.words, level: rainLevelPace(number) });
  };
  /** From the pause menu: the level ends now (not passed) and goes back to its start screen. */
  const quit = () => {
    setPaused(false);
    dispatch({ type: "quit" });
  };
  const pickLevel = (number: number) => {
    if (playing || !unlocked(number)) return;
    setChosen(number);
    remember(LAST_LEVEL, String(number));
    dispatch({ type: "reset" });
  };
  const nextLevel = RAIN_LEVELS[levelNumber];
  const caughtCount = state.remaining ? state.pool.length - state.remaining.length : 0;
  const missedUnique = state.missed.filter((word, index, all) => all.findIndex((other) => other.term === word.term) === index);
  const tips = [t("tip1"), t("tip2"), t("tip3"), t("tip4", { n: HINTS })];

  const pill = { borderRadius: 99, fontWeight: 800, color: "#fff", bgcolor: "rgba(255,255,255,.22)", "&:hover": { bgcolor: "rgba(255,255,255,.35)" } } as const;

  return (
    <Box ref={holder} sx={fullscreen ? { bgcolor: "#1d2a52", height: "100vh", overflow: "auto" } : undefined}>
      <Grid container spacing={2.5} alignItems="flex-start">
        {/* Left: the game. */}
        <Grid size={{ xs: 12, md: fullscreen ? 12 : 8, xl: fullscreen ? 12 : 9 }}>
          <Card
            elevation={9}
            sx={{
              position: "relative",
              borderRadius: 4,
              overflow: "hidden",
              p: { xs: 1, sm: 1.5 },
              background: "linear-gradient(165deg, #6ec3ff 0%, #8fa8ff 55%, #b79bff 100%)",
              ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}),
            }}
          >
            {/* Toolbar: the mode, the level map and fullscreen. */}
            <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 0.5, pb: 1.25 }}>
              <Box sx={{ px: 1.75, py: 0.6, borderRadius: 99, bgcolor: "#fff", color: "#3a4fc4", fontWeight: 900, fontSize: 14 }}>☔ {t("readyTitle")}</Box>
              <Box sx={{ flex: 1 }} />
              <Button size="small" startIcon={<IconTrophy size={18} />} onClick={() => setRanking(true)} sx={{ ...pill, px: 1.5, textTransform: "none" }}>
                {t("ranking")}
              </Button>
              {playing ? (
                <Button size="small" startIcon={<IconPlayerPause size={18} />} onClick={() => setPaused(true)} sx={{ ...pill, px: 1.5, textTransform: "none" }}>
                  {tp("pause")}
                </Button>
              ) : null}
              <Tooltip title={playing ? tp("locked") : ""}>
                <span>
                  <Button size="small" startIcon={playing ? <IconLock size={18} /> : <IconMap size={18} />} disabled={playing} onClick={() => setMapOpen(true)} sx={{ ...pill, px: 1.5, textTransform: "none", "&.Mui-disabled": { color: "rgba(255,255,255,.55)" } }}>
                    {t("levelsTitle")}
                  </Button>
                </span>
              </Tooltip>
              <Tooltip title={muted ? t("soundOn") : t("soundOff")}>
                <IconButton size="small" onClick={toggleMuted} aria-label={muted ? t("soundOn") : t("soundOff")} sx={pill}>
                  {muted ? <IconVolumeOff size={18} /> : <IconVolume size={18} />}
                </IconButton>
              </Tooltip>
              <Tooltip title={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
                <IconButton size="small" onClick={toggleFullscreen} aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")} sx={pill}>
                  {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
                </IconButton>
              </Tooltip>
            </Stack>

            {/* HUD: the level, the words caught, lives and score. */}
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 0.5, pb: 1.25, color: "#fff" }}>
              <Box sx={{ px: 1, py: 0.25, borderRadius: 99, bgcolor: "rgba(255,255,255,.3)", fontWeight: 900, fontSize: 13 }}>{level.cefr}</Box>
              <Typography fontWeight={900} noWrap sx={{ textShadow: "0 2px 3px rgba(20,30,90,.35)", minWidth: 0 }}>
                {level.emoji} {t("levelTitle", { n: level.number, topic: level.topic })}
              </Typography>
              <Stack direction="row" spacing={0.4} sx={{ flex: 1, minWidth: 60 }}>
                {level.words.map((word, index) => (
                  <Box key={word.term} sx={{ flex: 1, height: 10, borderRadius: 5, bgcolor: index < caughtCount || state.status === "won" ? "#fff" : "rgba(255,255,255,.3)", transition: "background-color .3s" }} />
                ))}
              </Stack>
              {state.streak >= 3 ? <Chip size="small" color="warning" icon={<IconBolt size={14} />} label={t("streak", { count: state.streak })} sx={{ fontWeight: 800 }} /> : null}
              <Stack direction="row" spacing={0.25} sx={{ color: "#ff5d73" }} aria-label={t("lives", { count: state.lives })}>
                {Array.from({ length: LIVES }, (_, index) => (index < state.lives ? <IconHeartFilled key={index} size={22} /> : <IconHeart key={index} size={22} />))}
              </Stack>
              <Typography fontWeight={900} sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                {t("score", { score: state.score })}
              </Typography>
            </Stack>

            {/* The sky where the words fall. */}
            <Box
              sx={{
                position: "relative",
                height: fullscreen ? "calc(100vh - 230px)" : FIELD_HEIGHT,
                minHeight: 320,
                overflow: "hidden",
                borderRadius: 3,
                border: "3px solid rgba(255,255,255,.75)",
                boxShadow: "0 8px 24px rgba(30, 40, 110, .3)",
                background: "radial-gradient(ellipse at 15% 12%, rgba(255,255,255,.9) 0 6%, transparent 7%), radial-gradient(ellipse at 22% 10%, rgba(255,255,255,.85) 0 5%, transparent 6%), radial-gradient(ellipse at 78% 18%, rgba(255,255,255,.8) 0 6%, transparent 7%), linear-gradient(180deg, #dceefb 0%, #eef6fd 70%, #cfe8d4 100%)",
              }}
            >
              <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: GROUND_SHARE, bgcolor: "#9ccc8f", borderTop: "4px solid #7cb36d" }} />
              {state.drops.map((drop) => (
                <Box
                  key={drop.id}
                  sx={{
                    position: "absolute",
                    left: `${drop.x}%`,
                    top: atY(drop.y),
                    px: 1.75,
                    py: 0.75,
                    borderRadius: "14px 14px 14px 4px",
                    bgcolor: drop.y > GROUND * 0.7 ? "#fde3dc" : "#fff",
                    border: "2px solid",
                    borderColor: drop.hinted ? "warning.main" : drop.y > GROUND * 0.7 ? "error.main" : "primary.main",
                    boxShadow: "0 4px 10px rgba(0,0,0,.08)",
                    fontWeight: 700,
                    fontSize: fullscreen ? 21 : 17,
                    whiteSpace: "nowrap",
                  }}
                >
                  💧 {drop.word.translation}
                  {drop.hinted ? (
                    <Box sx={{ mt: 0.25, px: 0.75, borderRadius: 1, bgcolor: "#fff3c4", color: "#8a5a00", fontFamily: "monospace", fontSize: 16, letterSpacing: 2, textAlign: "center" }}>💡 {hintText(drop.word.term)}</Box>
                  ) : null}
                </Box>
              ))}
              {/* A word that touched the ground shows its answer for a moment. */}
              {state.reveals.map((item) => (
                <Box
                  key={`reveal-${item.id}`}
                  sx={{ position: "absolute", left: `${Math.min(item.x, 58)}%`, bottom: 8, zIndex: 2, px: 1.5, py: 0.5, borderRadius: 2, bgcolor: "#fff", border: "2px solid", borderColor: "error.main", fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", boxShadow: "0 4px 10px rgba(0,0,0,.15)", animation: `${reveal} ${REVEAL_MS}ms ease forwards`, pointerEvents: "none" }}
                >
                  💧 {item.word.translation} →{" "}
                  <Box component="span" sx={{ color: "success.dark" }}>
                    {item.word.term}
                  </Box>
                </Box>
              ))}
              {state.pops.map((pop) => (
                <Typography key={`pop-${pop.id}`} sx={{ position: "absolute", left: `${pop.x}%`, top: atY(pop.y), fontWeight: 800, fontSize: 22, color: "success.main", animation: `${popUp} .9s ease forwards`, pointerEvents: "none" }}>
                  +{pop.points}
                </Typography>
              ))}

              {/* Screens */}
              {!playing ? (
                <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, zIndex: 5, bgcolor: "rgba(30, 40, 110, .38)", overflow: "hidden" }}>
                  {state.status === "won" ? (
                    <>
                      <Fireworks />
                      <Confetti />
                    </>
                  ) : null}
                  <Stack alignItems="center" spacing={1.1} sx={{ position: "relative", bgcolor: "rgba(255,255,255,.97)", borderRadius: 5, px: 3, py: 2.25, maxWidth: "88%", maxHeight: "92%", overflowY: "auto", textAlign: "center", boxShadow: 10, border: "4px solid #b9c6ff" }}>
                    {state.status === "ready" ? (
                      <>
                        {chosen === null && levelNumber > 1 ? (
                          <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                            <IconPlayerTrackNext size={15} />
                            {t("resumeLevel", { n: levelNumber })}
                          </Typography>
                        ) : null}
                        <Typography variant="overline" sx={{ color: "#3a4fc4", fontWeight: 800 }}>
                          {t("levelInfo", { cefr: level.cefr, count: level.words.length })}
                        </Typography>
                        <Typography variant="h5" fontWeight={900}>
                          {level.emoji} {t("levelTitle", { n: level.number, topic: level.topic })}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 440 }}>
                          {t("readyTranslate")} {t("readyLevel")}
                        </Typography>
                        <Button variant="contained" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={() => play(levelNumber)} sx={{ borderRadius: 5, px: 4, fontWeight: 900 }}>
                          {t("start")}
                        </Button>
                        {levelNumber > 1 ? (
                          <Button size="small" startIcon={<IconRefresh size={16} />} onClick={() => pickLevel(1)} sx={{ borderRadius: 5, fontWeight: 800 }}>
                            {t("fromStart")}
                          </Button>
                        ) : null}
                      </>
                    ) : state.status === "won" ? (
                      <>
                        <Typography variant="h4" fontWeight={900} sx={{ color: "#3a4fc4" }}>
                          {t("wonTitle", { n: levelNumber })}
                        </Typography>
                        <Stack direction="row" spacing={0.5} sx={{ color: "#f5b301" }}>
                          {Array.from({ length: 3 }, (_, index) => (
                            <IconStarFilled key={index} size={index === 1 ? 44 : 34} style={{ opacity: index < levelStars ? 1 : 0.2 }} />
                          ))}
                        </Stack>
                        <Typography variant="h6">{t("score", { score: state.score })}</Typography>
                        <Typography variant="subtitle2" fontWeight={800}>
                          {t("learnedTitle")}
                        </Typography>
                        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, justifyContent: "center", maxWidth: 520 }}>
                          {state.pool.map((word) => (
                            <Chip key={word.term} size="small" color="success" variant="outlined" icon={<IconVolume size={14} />} onClick={() => speakSpanish(word.term)} label={`${word.term} — ${word.translation}`} />
                          ))}
                        </Stack>
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1, justifyContent: "center" }}>
                          {nextLevel ? (
                            <Button variant="contained" endIcon={<IconArrowRight size={18} />} onClick={() => play(nextLevel.number)} sx={{ borderRadius: 5, fontWeight: 900 }}>
                              {t("nextLevel", { n: nextLevel.number })}
                            </Button>
                          ) : (
                            <Typography variant="h6">{t("allDone")}</Typography>
                          )}
                          <Button variant="outlined" startIcon={<IconRefresh size={18} />} onClick={() => play(levelNumber)} sx={{ borderRadius: 5 }}>
                            {t("repeatLevel")}
                          </Button>
                          <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)} sx={{ borderRadius: 5 }}>
                            {tp("chooseLevel")}
                          </Button>
                        </Stack>
                      </>
                    ) : (
                      <>
                        <Typography variant="h4" fontWeight={900} sx={{ color: "#3a4fc4" }}>
                          {t("levelLost")}
                        </Typography>
                        <Typography color="text.secondary">{t("levelLostText", { caught: caughtCount, total: state.pool.length })}</Typography>
                        {missedUnique.length ? (
                          <>
                            <Typography variant="subtitle2" fontWeight={800}>
                              {t("missedTitle")}
                            </Typography>
                            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, justifyContent: "center", maxWidth: 520 }}>
                              {missedUnique.map((word) => (
                                <Chip key={word.term} size="small" variant="outlined" icon={<IconVolume size={14} />} onClick={() => speakSpanish(word.term)} label={`${word.term} — ${word.translation}`} />
                              ))}
                            </Stack>
                          </>
                        ) : null}
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1, justifyContent: "center" }}>
                          <Button variant="contained" startIcon={<IconRefresh size={18} />} onClick={() => play(levelNumber)} sx={{ borderRadius: 5, fontWeight: 900 }}>
                            {t("tryAgain")}
                          </Button>
                          <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)} sx={{ borderRadius: 5 }}>
                            {tp("chooseLevel")}
                          </Button>
                        </Stack>
                      </>
                    )}
                  </Stack>
                </Stack>
              ) : null}
            </Box>

            {/* Typing: the text box, the accent keys and the hints. */}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.25, p: 1.25, borderRadius: 3, bgcolor: "rgba(255,255,255,.92)", boxShadow: "0 6px 16px rgba(30, 40, 110, .2)" }}>
              {/* A bare OutlinedInput (no TextField/FormControl): FormControl re-syncs its
                  state from passive effects on every render, and with the game re-rendering
                  every animation frame that chain tripped React's nested-update guard. */}
              <OutlinedInput
                key={state.status}
                value={state.input}
                onChange={(event) => dispatch({ type: "input", text: event.target.value })}
                placeholder={t("placeholder")}
                disabled={!playing}
                autoFocus={playing}
                autoComplete="off"
                size="small"
                sx={{ flex: 1 }}
                slotProps={{ input: { autoCapitalize: "none", spellCheck: false, lang: "es", style: { fontSize: 19 } } }}
              />
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.5 }}>
                {ACCENTS.map((letter) => (
                  <Button
                    key={letter}
                    size="small"
                    variant="outlined"
                    disabled={!playing}
                    // Keep the focus in the text box while typing.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => dispatch({ type: "input", text: state.input + letter })}
                    sx={{ minWidth: 36, fontSize: 16, textTransform: "none" }}
                  >
                    {letter}
                  </Button>
                ))}
                <Button
                  size="small"
                  variant="contained"
                  color="warning"
                  disabled={!playing || state.hintsLeft <= 0 || !state.drops.some((drop) => !drop.hinted)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => dispatch({ type: "hint" })}
                  sx={{ flexShrink: 0, fontWeight: 800 }}
                >
                  💡 {t("hint", { n: state.hintsLeft })}
                </Button>
              </Stack>
            </Stack>

            {/* All the levels, in a window over the game. */}
            <CandyMapDialog tone="rain" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levelsTitle")} summary={t("levelsPassed", { n: passed, total: RAIN_LEVELS.length })}>
              <CandyLevelMap
                levels={RAIN_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: `${item.emoji} ${item.topic}` }))}
                marker="drop"
                current={levelNumber - 1}
                unlocked={(index) => unlocked(index + 1)}
                stars={(index) => records[rainLevelRecord(index + 1)]?.stars ?? 0}
                onPick={(index) => {
                  pickLevel(index + 1);
                  setMapOpen(false);
                }}
              />
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
                {t("unlockHint")}
              </Typography>
            </CandyMapDialog>
            <GameLeaderboardDialog board="rain" tone="rain" open={ranking} onClose={() => setRanking(false)} />
            {/* The pause menu: resume, choose another level or end this one (not passed). */}
            <GamePauseDialog
              open={paused}
              tone="rain"
              onResume={() => setPaused(false)}
              onLevels={() => {
                quit();
                setMapOpen(true);
              }}
              onQuit={quit}
            />
          </Card>
        </Grid>

        {/* Right: tips (not in fullscreen). */}
        <Grid size={{ xs: 12, md: 4, xl: 3 }} sx={{ display: fullscreen ? "none" : undefined }}>
          <Card elevation={9} sx={{ borderRadius: 4, background: "linear-gradient(180deg, #f4f8ff 0%, #f1ecff 100%)" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.25 }}>
                <IconBulb size={18} />
                <Typography variant="overline" fontWeight={800} lineHeight={1.4}>
                  {t("tipsTitle")}
                </Typography>
              </Stack>
              <Stack spacing={1.25}>
                {tips.map((tip) => (
                  <Typography key={tip} variant="body2" sx={{ display: "flex", gap: 1 }}>
                    <Box component="span" sx={{ color: "#3a4fc4", fontWeight: 900 }}>
                      •
                    </Box>
                    {tip}
                  </Typography>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
