"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconArrowLeft, IconArrowRight, IconBulb, IconMap, IconPlayerPlay, IconPlayerTrackNext, IconRefresh, IconStarFilled, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  SIZE,
  adjacent,
  createBoard,
  findMove,
  resolveStep,
  settle,
  shuffle,
  swapCells,
  type Board,
  type Cell,
  type Tile,
} from "@/features/games/components/candy-words/candy-board";
import {
  CANDY_STYLES,
  CEFR_COLORS,
  COMBO_WORDS,
  Candy,
  Confetti,
  CandyToolbar,
  Chalkboard,
  ChalkBurst,
  Fireworks,
  Teacher,
  chalkHeight,
  CandyLevelMap,
  CandyMapDialog,
  CANDY_LAST,
  remember,
  useRemembered,
  useCandyFrame,
  useCandySize,
  pop,
  shine,
  glow,
  spark,
  floatUp,
  banner,
  shake,
  shakeAgain,
  starIn,
  pulse,
} from "@/features/games/components/candy-words/candy-parts";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import {
  CANDY_LEVELS,
  blankWord,
  candyLevelRecord,
  candyPieces,
  candyStars,
  candyWords,
  sentenceWith,
  type CandyLevel,
} from "@/features/games/data/candy-words";

/*
 * "Dulces palabras": a match-3 game. The board is made of word candies;
 * above it, a text with blanks, filled in order: lining up 3 candies of
 * the next blank's word fills it; lining up a trap word on purpose is a
 * mistake, and the game explains why. Game feel: candies fall and pop with
 * sparkles, cascades say "¡Dulce!", points float up, specials shake the
 * board, little sounds (can be muted), confetti and stars at the end. The
 * right column is a level map like in candy games, plus the tips.
 */

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

type Phase = "ready" | "playing" | "won" | "lost";
type Ghost = { id: number; tile: Tile; r: number; c: number };
type Float = { id: number; text: string; x: number; y: number; color: string };
let floatId = 0;

export function CandyWords() {
  const t = useTranslations("student.games.candy");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  // Opens where the student left off: the last text played (or the next one, if it was completed).
  // The text is remembered by its id (an old number still works), so adding texts doesn't move it.
  const stored = useRemembered(CANDY_LAST.words);
  const byId = CANDY_LEVELS.findIndex((item) => item.id === stored);
  const last = byId >= 0 ? byId : Number(stored ?? Number.NaN);
  const completed = (index: number) => Boolean(records[candyLevelRecord(CANDY_LEVELS[index]!.id)]);
  const firstOpen = CANDY_LEVELS.findIndex((_, index) => !completed(index));
  const resume =
    Number.isInteger(last) && last >= 0 && last < CANDY_LEVELS.length
      ? completed(last) && last + 1 < CANDY_LEVELS.length
        ? last + 1
        : last
      : firstOpen < 0
        ? CANDY_LEVELS.length - 1
        : firstOpen;
  const [chosen, setChosen] = useState<number | null>(null);
  const levelIndex = chosen ?? resume;
  const level = CANDY_LEVELS[levelIndex]!;
  const words = candyWords(level);

  const [board, setBoard] = useState<Board | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  /** The pause menu is open (the level goes on when it closes). */
  const [paused, setPaused] = useState(false);
  /** Changes when a level starts or is left: stops the animations of the old one. */
  const round = useRef(0);
  const [filled, setFilled] = useState<number[]>([]);
  const [cheer, setCheer] = useState(0);
  const [moves, setMoves] = useState(level.moves);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [floats, setFloats] = useState<Float[]>([]);
  const [combo, setCombo] = useState<{ id: number; text: string } | null>(null);
  const [shaking, setShaking] = useState(0);
  const [hint, setHint] = useState<[Cell, Cell] | null>(null);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);
  const [traps, setTraps] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);
  const busy = useRef(false);
  const boardRef = useRef<Board | null>(null);
  const filledRef = useRef<number[]>([]);
  const sounds = useRef<CandySounds | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const { fullscreen } = useCandyFrame();
  const size = useCandySize(area, SIZE, fullscreen);
  const [allLevels, setAllLevels] = useState(false);
  const [ranking, setRanking] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ cell: Cell; x: number; y: number } | null>(null);

  // A hint (a possible move wiggles) after a few seconds without playing.
  useEffect(() => {
    if (phase !== "playing" || !board) return;
    const timer = window.setTimeout(() => setHint(findMove(board)), 7000);
    return () => window.clearTimeout(timer);
  }, [board, phase]);

  useEffect(() => () => sounds.current?.close(), []);

  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };

  const show = (text: string, good: boolean) => {
    setMessage({ text, good });
    window.setTimeout(() => setMessage((value) => (value?.text === text ? null : value)), good ? 3200 : 6000);
  };

  const addFloat = (text: string, x: number, y: number, color: string) => {
    const item = { id: ++floatId, text, x, y, color };
    setFloats((list) => [...list, item]);
    window.setTimeout(() => setFloats((list) => list.filter((entry) => entry.id !== item.id)), 900);
  };

  const put = (next: Board) => {
    boardRef.current = next;
    setBoard(next);
  };

  const start = (index = levelIndex) => {
    round.current++;
    setPaused(false);
    const next = CANDY_LEVELS[index]!;
    setChosen(index);
    remember(CANDY_LAST.words, CANDY_LEVELS[index]!.id);
    let fresh = createBoard(candyWords(next).length);
    if (!findMove(fresh)) fresh = shuffle(fresh);
    put(fresh);
    filledRef.current = [];
    setFilled([]);
    setMoves(next.moves);
    setScore(0);
    setMistakes(0);
    setTraps([]);
    setSelected(null);
    setGhosts([]);
    setFloats([]);
    setHint(null);
    setMessage(null);
    busy.current = false;
    sfx()?.start();
    setPhase("playing");
  };

  const chooseLevel = (index: number) => {
    round.current++;
    busy.current = false;
    setPaused(false);
    setChosen(index);
    remember(CANDY_LAST.words, CANDY_LEVELS[index]!.id);
    setMoves(CANDY_LEVELS[index]!.moves);
    setPhase("ready");
    setBoard(null);
    boardRef.current = null;
  };

  /**
   * Words lined up. The blanks are filled in order: only the word of the
   * next blank fills it (a cascade can do it too, by luck). A word for a
   * later blank waits; a trap word lined up on purpose is a mistake.
   */
  const judge = (matched: number[], byPlayer: boolean) => {
    for (const type of new Set(matched)) {
      const word = words[type]!;
      const next = level.answers.findIndex((_, index) => !filledRef.current.includes(index));
      if (next < 0) return;
      if (level.answers[next] === word) {
        filledRef.current = [...filledRef.current, next];
        setFilled(filledRef.current);
        setCheer((value) => value + 1);
        setScore((value) => value + 100);
        sfx()?.fill();
        addFloat("+100", 50, 40, "#14a35a");
        show(byPlayer ? t("filled", { word: blankWord(level, next) }) : t("lucky", { word: blankWord(level, next) }), true);
        continue;
      }
      if (!byPlayer) continue;
      const trap = level.traps.find((item) => item.word === word);
      if (trap) {
        setMistakes((value) => value + 1);
        setTraps((list) => (list.includes(trap.word) ? list : [...list, trap.word]));
        sfx()?.wrong();
        show(`«${trap.word}»: ${trap.why}`, false);
      } else if (level.answers.includes(word)) {
        show(t("later", { n: next + 1 }), false);
      }
    }
  };

  const play = async (a: Cell, b: Cell) => {
    const current = boardRef.current;
    if (!current || busy.current || phase !== "playing" || paused) return;
    busy.current = true;
    // A level ended from the pause menu stops this move's animations.
    const mine = round.current;
    setSelected(null);
    setHint(null);
    sfx()?.swap();
    let next = swapCells(current, a, b);
    put(next);
    await wait(190);
    if (round.current !== mine) return;
    let step = resolveStep(next, [a, b]);
    if (!step.cleared.length && !step.created.length) {
      // No line: the candies go back.
      sfx()?.nope();
      put(current);
      await wait(190);
      if (round.current !== mine) return;
      busy.current = false;
      return;
    }
    const left = moves - 1;
    setMoves(left);
    let chain = 0;
    while (step.cleared.length || step.created.length) {
      chain++;
      judge(step.matched, chain === 1);
      const points = step.cleared.length * 10 * chain;
      setScore((value) => value + points);
      sfx()?.pop(chain);
      if (step.created.length) sfx()?.special();
      if (chain >= 2) {
        setCombo({ id: ++floatId, text: COMBO_WORDS[Math.min(chain, COMBO_WORDS.length - 1)]! });
      }
      // Specials that went off (a whole row, column or word) shake the board.
      if (step.cleared.length >= 7) setShaking((value) => value + 1);
      if (step.cleared.length) {
        const cx = step.cleared.reduce((sum, cell) => sum + cell.c, 0) / step.cleared.length;
        const cy = step.cleared.reduce((sum, cell) => sum + cell.r, 0) / step.cleared.length;
        addFloat(`+${points}`, ((cx + 0.5) / SIZE) * 100, ((cy + 0.5) / SIZE) * 100, "#fff");
      }
      setGhosts(step.cleared.map((cell) => ({ id: next[cell.r]![cell.c]!.id, tile: next[cell.r]![cell.c]!, ...cell })));
      const emptied = settle(next, step, words.length);
      const holes = next.map((row) => row.slice());
      for (const cell of step.cleared) holes[cell.r]![cell.c] = null;
      for (const { cell, tile } of step.created) holes[cell.r]![cell.c] = tile;
      put(holes);
      await wait(280);
      if (round.current !== mine) return;
      setGhosts([]);
      next = emptied;
      put(next);
      await wait(330);
      if (round.current !== mine) return;
      step = resolveStep(next);
    }
    if (!findMove(next)) {
      show(t("shuffled"), true);
      next = shuffle(next);
      put(next);
      await wait(300);
      if (round.current !== mine) return;
    }
    busy.current = false;
    if (filledRef.current.length === level.answers.length) {
      sfx()?.win();
      setPhase("won");
    } else if (left <= 0) {
      sfx()?.lose();
      setPhase("lost");
    }
  };

  // Save the stars when the text is complete.
  useEffect(() => {
    if (phase === "won") saveGameRecord(candyLevelRecord(level.id), candyStars(mistakes, moves, level.moves), score);
  }, [phase, level.id, level.moves, mistakes, moves, score]);

  /* -------------------------------------------------------------- input */
  const onDown = (cell: Cell) => (event: PointerEvent) => {
    drag.current = { cell, x: event.clientX, y: event.clientY };
  };
  const onMove = (event: PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < size * 0.35) return;
    drag.current = null;
    const target = Math.abs(dx) > Math.abs(dy) ? { r: from.cell.r, c: from.cell.c + Math.sign(dx) } : { r: from.cell.r + Math.sign(dy), c: from.cell.c };
    if (target.r < 0 || target.r >= SIZE || target.c < 0 || target.c >= SIZE) return;
    void play(from.cell, target);
  };
  const onUp = (cell: Cell) => () => {
    if (!drag.current) return;
    drag.current = null;
    // A tap: select, or swap with the selected neighbour.
    if (selected && adjacent(selected, cell)) void play(selected, cell);
    else setSelected(selected && selected.r === cell.r && selected.c === cell.c ? null : cell);
  };

  // The first text of each level (A1, A2…) is open; the next ones open in order.
  const unlocked = (index: number) => index === 0 || CANDY_LEVELS[index - 1]!.cefr !== CANDY_LEVELS[index]!.cefr || completed(index - 1);
  const nextLevel = levelIndex + 1 < CANDY_LEVELS.length ? levelIndex + 1 : null;
  const boardPx = size * SIZE;
  const playing = phase === "playing";
  const active = playing ? level.answers.findIndex((_, index) => !filled.includes(index)) : -1;
  const stars = candyStars(mistakes, moves, level.moves);

  return (
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the game. */}
      <Grid size={{ xs: 12, md: fullscreen ? 12 : 8, xl: fullscreen ? 12 : 9 }}>
        <Card ref={cardRef} elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", background: "linear-gradient(165deg, #ff9ec7 0%, #c59bff 50%, #7fd3ff 100%)", p: { xs: 1, sm: 1.5 }, ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center" } : {}) }}>
          <CandyToolbar onLevels={() => setAllLevels(true)} onRanking={() => setRanking(true)} playing={phase === "playing"} onPause={() => setPaused(true)} />
          {/* Game bar: level, moves, blanks, points, sound. */}
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 1, pb: 1.25 }}>
            <Box sx={{ width: 62, height: 62, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: "radial-gradient(circle at 35% 30%, #fff 0 10%, #ffd1e6 30%, #ff4f9a 75%)", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.18), 0 4px 10px rgba(90, 20, 80, .35)", color: "#fff", textShadow: "0 2px 3px rgba(0,0,0,.35)", animation: playing && moves <= 5 ? `${pulse} .8s ease-in-out infinite` : "none" }}>
              <Box sx={{ textAlign: "center", lineHeight: 1 }}>
                <Box sx={{ fontSize: 24, fontWeight: 900 }}>{phase === "ready" ? level.moves : moves}</Box>
                <Box sx={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase" }}>{t("moves")}</Box>
              </Box>
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ color: "#fff", textShadow: "0 2px 3px rgba(60,0,60,.4)" }}>
                <Box sx={{ px: 1, borderRadius: 2, bgcolor: CEFR_COLORS[level.cefr], fontWeight: 900, fontSize: 13 }}>{level.cefr}</Box>
                <Typography fontWeight={900} noWrap sx={{ fontSize: 18 }}>
                  {level.title}
                </Typography>
              </Stack>
              {/* The blanks as a candy progress bar. */}
              <Box sx={{ mt: 0.6, height: 16, borderRadius: 8, bgcolor: "rgba(255,255,255,.45)", overflow: "hidden", boxShadow: "inset 0 2px 4px rgba(60,0,60,.2)" }}>
                <Box sx={{ height: "100%", width: `${(filled.length / level.answers.length) * 100}%`, borderRadius: 8, background: "repeating-linear-gradient(-45deg, #ff5d73 0 10px, #ff8fa3 10px 20px)", transition: "width .5s cubic-bezier(.3,1.4,.6,1)" }} />
              </Box>
            </Box>
            <Box sx={{ textAlign: "right", color: "#fff", textShadow: "0 2px 3px rgba(60,0,60,.4)" }}>
              <Box sx={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{score}</Box>
              <Box sx={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase" }}>{t("points")}</Box>
            </Box>
            <ButtonBase onClick={() => setMuted((value) => !value)} aria-label={muted ? t("soundOn") : t("soundOff")} sx={{ width: 36, height: 36, borderRadius: "50%", bgcolor: "rgba(255,255,255,.3)", color: "#fff" }}>
              {muted ? <IconVolumeOff size={20} /> : <IconVolume size={20} />}
            </ButtonBase>
          </Stack>

          {/* The text on a chalkboard (left) and the board (right); stacked on small screens. */}
          <Box sx={{ position: "relative", display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: "stretch", gap: { xs: 1.25, md: "20px" }, "@media (min-width: 1401px)": { gap: "100px" }, px: { md: 0.5 } }}>
            <Box sx={{ flex: { md: "1 1 0" }, minWidth: { md: 220 }, display: "flex", flexDirection: "column", gap: 1 }}>
              <StoryText level={level} filled={filled} active={active} height={chalkHeight(fullscreen)} />
              <Teacher
                mood={phase === "won" ? "cheer" : phase === "lost" ? "sad" : "point"}
                cheer={cheer}
                size={fullscreen ? 285 : 225}
                says={phase === "won" ? t("teacherWon") : phase === "lost" ? t("teacherLost") : playing && active >= 0 ? t("teacherBlank", { n: active + 1 }) : t("teacherReady")}
              />
            </Box>

          {/* The board. */}
          <Box ref={area} sx={{ flex: { xs: "1 1 auto", md: fullscreen ? "0 0 50%" : "0 1 522px" }, minWidth: 0, display: "flex", justifyContent: "flex-start", alignItems: "flex-start", position: "relative" }}>
            <Box
              onPointerMove={onMove}
              onPointerLeave={() => (drag.current = null)}
              sx={{
                position: "relative",
                boxSizing: "content-box",
                width: boardPx,
                height: boardPx,
                p: "8px",
                borderRadius: 5,
                background: "rgba(255,255,255,.28)",
                border: "3px solid rgba(255,255,255,.7)",
                boxShadow: "0 8px 24px rgba(80, 20, 90, .35), inset 0 0 18px rgba(255,255,255,.4)",
                touchAction: "none",
                userSelect: "none",
                // Two copies of the same shake, so it plays again on every big pop.
                animation: shaking ? `${shaking % 2 ? shake : shakeAgain} .35s ease-in-out` : "none",
              }}
            >
              <Box sx={{ position: "relative", width: boardPx, height: boardPx }}>
                {/* Checkered jelly cells. */}
                <Box sx={{ position: "absolute", inset: 0, borderRadius: 3, overflow: "hidden", background: `repeating-conic-gradient(rgba(70, 20, 110, .22) 0 25%, rgba(70, 20, 110, .1) 0 50%) 0 0 / ${size * 2}px ${size * 2}px` }} />
                {board?.map((row, r) =>
                  row.map((tile, c) =>
                    tile ? (
                      <Box
                        key={tile.id}
                        onPointerDown={onDown({ r, c })}
                        onPointerUp={onUp({ r, c })}
                        sx={{ position: "absolute", top: r * size, left: c * size, width: size, height: size, p: `${Math.round(size * 0.06)}px`, transition: "top .26s cubic-bezier(.3,1.4,.6,1), left .18s", cursor: playing ? "pointer" : "default", zIndex: 1 }}
                      >
                        <Candy tile={tile} word={words[tile.type]!} size={size} selected={Boolean(selected && selected.r === r && selected.c === c)} hinted={Boolean(hint && hint.some((cell) => cell.r === r && cell.c === c))} />
                      </Box>
                    ) : null,
                  ),
                )}
                {ghosts.map((ghost) => (
                  <Box key={`ghost-${ghost.id}`} sx={{ position: "absolute", top: ghost.r * size, left: ghost.c * size, width: size, height: size, pointerEvents: "none", zIndex: 2 }}>
                    <Box sx={{ width: "100%", height: "100%", p: `${Math.round(size * 0.06)}px`, animation: `${pop} .28s ease-in forwards` }}>
                      <Candy tile={{ ...ghost.tile, drop: 0 }} word={words[ghost.tile.type]!} size={size} />
                    </Box>
                    {/* Sparkles. */}
                    {[0, 1, 2, 3, 4].map((n) => {
                      const angle = (n / 5) * Math.PI * 2 + ghost.id;
                      return (
                        <Box
                          key={n}
                          sx={{ position: "absolute", left: "50%", top: "50%", width: 8, height: 8, ml: "-4px", mt: "-4px", borderRadius: "50%", bgcolor: n % 2 ? "#fff" : CANDY_STYLES[ghost.tile.type % CANDY_STYLES.length]!.light, "--dx": `${Math.cos(angle) * size * 0.7}px`, "--dy": `${Math.sin(angle) * size * 0.7}px`, animation: `${spark} .45s ease-out forwards` }}
                        />
                      );
                    })}
                  </Box>
                ))}
                {floats.map((item) => (
                  <Box key={item.id} sx={{ position: "absolute", left: `${item.x}%`, top: `${item.y}%`, zIndex: 4, pointerEvents: "none", color: item.color, fontWeight: 900, fontSize: 22, textShadow: "0 2px 0 rgba(90,20,80,.6), 0 0 8px rgba(0,0,0,.25)", animation: `${floatUp} .9s ease-out forwards`, whiteSpace: "nowrap" }}>
                    {item.text}
                  </Box>
                ))}
                {combo ? (
                  <Box
                    key={combo.id}
                    onAnimationEnd={() => setCombo(null)}
                    sx={{ position: "absolute", left: "50%", top: "50%", zIndex: 4, pointerEvents: "none", fontSize: { xs: 34, sm: 46 }, fontWeight: 900, color: "#fff", WebkitTextStroke: "2px #c2185b", textShadow: "0 5px 0 #8e1450, 0 8px 18px rgba(0,0,0,.3)", whiteSpace: "nowrap", animation: `${banner} 1.1s ease-out forwards` }}
                  >
                    {combo.text}
                  </Box>
                ) : null}

              </Box>
            </Box>

            {/* Messages float over the top of the board. */}
            {message && playing ? (
              <Box sx={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 6, width: "min(560px, 92%)", display: "flex", justifyContent: "center", pointerEvents: "none" }}>
                <Box sx={{ px: 1.75, py: 0.75, borderRadius: 5, textAlign: "center", fontWeight: 800, fontSize: 14, bgcolor: message.good ? "rgba(230, 255, 233, .97)" : "rgba(255, 233, 236, .97)", border: "3px solid", borderColor: message.good ? "#2fa36b" : "#e2566b", color: "#3b2a1a", boxShadow: "0 6px 16px rgba(60, 20, 90, .3)", animation: `${shine} .35s ease-out` }}>
                  {message.good ? "🍬 " : "⚠️ "}
                  {message.text}
                </Box>
              </Box>
            ) : null}
          </Box>
          {/* Screens: over the whole game (chalkboard and board), centered. */}
          {!playing ? (
            <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, zIndex: 5, borderRadius: 3, bgcolor: "rgba(60, 20, 90, .45)", overflow: "hidden" }}>
              {phase === "won" ? (
                <>
                  <Fireworks />
                  <Confetti />
                </>
              ) : null}
              <Stack alignItems="center" spacing={1.1} sx={{ position: "relative", bgcolor: "rgba(255,255,255,.97)", borderRadius: 5, px: 3, py: 2.25, maxWidth: "min(560px, 88%)", textAlign: "center", boxShadow: 10, border: "4px solid #ffb3d4" }}>
                {phase === "ready" ? (
                  <>
                    {chosen === null && levelIndex > 0 ? (
                      <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                        <IconPlayerTrackNext size={15} />
                        {t("resumeText", { n: levelIndex + 1 })}
                      </Typography>
                    ) : null}
                    <Typography variant="overline" sx={{ color: "#c2185b", fontWeight: 800 }}>
                      {level.cefr} · {t("textN", { n: levelIndex + 1, total: CANDY_LEVELS.length })}
                    </Typography>
                    <Typography variant="h5" fontWeight={900}>
                      🍬 {level.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("intro", { moves: level.moves })}
                    </Typography>
                    <Button variant="contained" color="secondary" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={() => start()} sx={{ borderRadius: 5, px: 4, fontWeight: 900 }}>
                      {t("start")}
                    </Button>
                    {levelIndex > 0 ? (
                      <Button size="small" color="secondary" startIcon={<IconRefresh size={16} />} onClick={() => chooseLevel(0)} sx={{ borderRadius: 5, fontWeight: 800 }}>
                        {t("fromStart")}
                      </Button>
                    ) : null}
                  </>
                ) : phase === "won" ? (
                  <>
                    <Typography variant="h4" fontWeight={900} sx={{ color: "#c2185b" }}>
                      {t("won")}
                    </Typography>
                    <Stack direction="row" spacing={0.5}>
                      {[1, 2, 3].map((n) => (
                        <Box key={n} sx={{ color: n <= stars ? "#ffc107" : "#e0d4e8", animation: n <= stars ? `${starIn} .5s ${0.2 + n * 0.25}s both` : "none", filter: n <= stars ? "drop-shadow(0 3px 2px rgba(160, 90, 0, .4))" : "none" }}>
                          <IconStarFilled size={n === 2 ? 46 : 36} />
                        </Box>
                      ))}
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {t("wonText", { score, mistakes, moves })}
                    </Typography>
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
                      {nextLevel !== null ? (
                        <Button variant="contained" color="secondary" endIcon={<IconArrowRight size={18} />} onClick={() => chooseLevel(nextLevel)} sx={{ borderRadius: 5, fontWeight: 900 }}>
                          {t("nextLevel")}
                        </Button>
                      ) : null}
                      <Button variant="outlined" color="secondary" startIcon={<IconRefresh size={18} />} onClick={() => start()} sx={{ borderRadius: 5 }}>
                        {t("again")}
                      </Button>
                      <Button variant="outlined" color="secondary" startIcon={<IconMap size={18} />} onClick={() => setAllLevels(true)} sx={{ borderRadius: 5 }}>
                        {tp("chooseLevel")}
                      </Button>
                      {nextLevel === null ? (
                        <Button variant="outlined" component={Link} href="/games/vocabulary" startIcon={<IconArrowLeft size={18} />} sx={{ borderRadius: 5 }}>
                          {t("backToGames")}
                        </Button>
                      ) : null}
                    </Stack>
                  </>
                ) : (
                  <>
                    <Typography variant="h5" fontWeight={900}>
                      {t("lost")}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("lostText", { done: filled.length, total: level.answers.length })}
                    </Typography>
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
                      <Button variant="contained" color="secondary" startIcon={<IconRefresh size={18} />} onClick={() => start()} sx={{ borderRadius: 5, fontWeight: 900 }}>
                        {t("tryAgain")}
                      </Button>
                      <Button variant="outlined" color="secondary" startIcon={<IconMap size={18} />} onClick={() => setAllLevels(true)} sx={{ borderRadius: 5 }}>
                        {tp("chooseLevel")}
                      </Button>
                    </Stack>
                  </>
                )}
              </Stack>
            </Stack>
          ) : null}
          </Box>

          {/* The pause menu: resume, choose another level or end this one (not completed). */}
          <GamePauseDialog
            open={paused}
            tone="candy"
            onResume={() => setPaused(false)}
            onLevels={() => {
              chooseLevel(levelIndex);
              setAllLevels(true);
            }}
            onQuit={() => chooseLevel(levelIndex)}
          />

          {/* All the levels, in a window. */}
          <CandyMapDialog open={allLevels} onClose={() => setAllLevels(false)} title={t("map")} summary={t("mapSummary", { done: CANDY_LEVELS.filter((_, index) => completed(index)).length, total: CANDY_LEVELS.length })}>
            <CandyLevelMap
              levels={CANDY_LEVELS.map((item) => ({ key: item.id, cefr: item.cefr, title: item.title }))}
              current={levelIndex}
              unlocked={unlocked}
              stars={(index) => records[candyLevelRecord(CANDY_LEVELS[index]!.id)]?.stars ?? 0}
              onPick={(index) => {
                chooseLevel(index);
                setAllLevels(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="candy" open={ranking} onClose={() => setRanking(false)} />
        </Card>
      </Grid>

      {/* Right: the tips (not in fullscreen). */}
      <Grid size={{ xs: 12, md: 4, xl: 3 }} sx={{ display: fullscreen ? "none" : undefined }}>
        <Stack spacing={2}>
          <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#fff8fb" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
                <IconBulb size={20} />
                <Typography variant="overline" fontWeight={700} lineHeight={1.4}>
                  {t("tip")}
                </Typography>
              </Stack>
              <Typography variant="h6">{level.tip.title}</Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {level.tip.text}
              </Typography>
              {traps.length ? (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    ⚠️ {t("trapsTitle")}
                  </Typography>
                  {level.traps
                    .filter((trap) => traps.includes(trap.word))
                    .map((trap) => (
                      <Typography key={trap.word} variant="body2" sx={{ mt: 0.5 }}>
                        <b>{trap.word}</b>: {trap.why}
                      </Typography>
                    ))}
                </Box>
              ) : null}
              {filled.length ? (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    ⭐ {t("sentences")}
                  </Typography>
                  {[...new Set(filled.map((blank) => sentenceWith(level, blank)))].map((sentence) => (
                    <Typography key={sentence} variant="body2" sx={{ mt: 0.25 }}>
                      {sentence}
                    </Typography>
                  ))}
                </Box>
              ) : null}
            </CardContent>
          </Card>
        </Stack>
      </Grid>
    </Grid>
  );
}

/** The text: filled blanks shine in green, the next blank glows, the others are numbered slots. */
function StoryText({ level, filled, active, height }: { level: CandyLevel; filled: number[]; active: number; height: number }) {
  return (
    <Chalkboard height={height} fit={height > 300 ? 26 : 18}>
      <Box sx={{ fontSize: 18, lineHeight: 2, fontWeight: 600 }}>
      {candyPieces(level.text).map((piece, index) =>
        typeof piece === "string" ? (
          <span key={index}>{piece}</span>
        ) : filled.includes(piece) ? (
          <Box key={index} component="span" sx={{ position: "relative", display: "inline-block", px: 0.6, mx: 0.25, lineHeight: 1.5, color: "#ffe27a", fontWeight: 900, borderBottom: "2px solid rgba(255, 226, 122, .7)", animation: `${shine} .5s ease-out` }}>
            {blankWord(level, piece)}
            <ChalkBurst />
          </Box>
        ) : (
          <Box
            key={index}
            component="span"
            sx={{ display: "inline-block", minWidth: 70, mx: 0.25, px: 0.75, lineHeight: 1.5, borderRadius: 1.5, border: "2px dashed", borderColor: piece === active ? "#ff9ecb" : "rgba(245, 242, 232, .45)", bgcolor: piece === active ? "rgba(255, 158, 203, .14)" : "transparent", color: piece === active ? "#ffb8d8" : "rgba(245, 242, 232, .6)", textAlign: "center", fontSize: 13, fontWeight: 900, verticalAlign: "middle", animation: piece === active ? `${glow} 1.4s ease-in-out infinite` : "none" }}
          >
            {piece === active ? `👉 ${piece + 1}` : piece + 1}
          </Box>
        ),
      )}
      </Box>
    </Chalkboard>
  );
}

