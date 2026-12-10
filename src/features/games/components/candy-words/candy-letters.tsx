"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconArrowRight, IconBulb, IconMap, IconPlayerPlay, IconPlayerTrackNext, IconRefresh, IconStarFilled, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  SIZE,
  adjacent,
  createBoard,
  findMove,
  plantMove,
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
  CandyToolbar,
  CHALK_FONT,
  Chalkboard,
  CANDY_LAST,
  remember,
  useRemembered,
  Fireworks,
  Teacher,
  chalkHeight,
  Confetti,
  CandyLevelMap,
  CandyMapDialog,
  banner,
  floatUp,
  pop,
  pulse,
  shake,
  shakeAgain,
  shine,
  spark,
  starIn,
  useCandyFrame,
  useCandySize,
} from "@/features/games/components/candy-words/candy-parts";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { pickFresh } from "@/features/games/components/fresh-picks";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import { candyStars } from "@/features/games/data/candy-words";
import {
  ALPHABET,
  LETTER_LEVELS,
  WORDS_PER_LETTER_LEVEL,
  hiddenWord,
  letterLevelRecord,
  letterMoves,
  letterRoller,
  letterType,
  missingLetters,
  positionsOf,
  startRevealed,
  trapReason,
  trapsFor,
  withTraps,
  type HiddenWord,
} from "@/features/games/data/candy-letters";

/*
 * "Dulces palabras" — letters mode. The candies are letters. A hidden word
 * waits above the board (with its English meaning as the clue); lining up
 * a letter that is in the word reveals it everywhere, like hangman. Trap
 * letters (b/v, s/c/z, a/á…) cost a move and explain the spelling. No hints:
 * the only clue is the English meaning. Three
 * words per level, picked among the level's ten (new ones on every replay).
 */

/** First letter in capitals: "mother" → "Mother". */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

type Phase = "ready" | "playing" | "won" | "lost";
type Ghost = { id: number; tile: Tile; r: number; c: number };
type Float = { id: number; text: string; x: number; y: number; color: string };
let floatId = 0;

export function CandyLetters() {
  const t = useTranslations("student.games.candy.letters");
  const tc = useTranslations("student.games.candy");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();

  const [chosen, setChosen] = useState<number | null>(null);
  const firstOpen = LETTER_LEVELS.find((item) => !records[letterLevelRecord(item.number)])?.number ?? LETTER_LEVELS.length;
  // Opens where the student left off: the last level played (or the next one, if it was completed).
  const last = Number(useRemembered(CANDY_LAST.letters) ?? Number.NaN);
  const resume =
    Number.isInteger(last) && last >= 1 && last <= LETTER_LEVELS.length
      ? records[letterLevelRecord(last)] && last < LETTER_LEVELS.length
        ? last + 1
        : last
      : firstOpen;
  const levelNumber = chosen ?? resume;
  const level = LETTER_LEVELS[levelNumber - 1]!;

  const [phase, setPhase] = useState<Phase>("ready");
  /** The pause menu is open (the level goes on when it closes). */
  const [paused, setPaused] = useState(false);
  /** Changes when a level starts or is left: stops the animations of the old one. */
  const round = useRef(0);
  const [board, setBoard] = useState<Board | null>(null);
  const [words, setWords] = useState<HiddenWord[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [cheer, setCheer] = useState(0);
  const [fresh, setFresh] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [totalMoves, setTotalMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [traps, setTraps] = useState<string[]>([]);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [floats, setFloats] = useState<Float[]>([]);
  const [combo, setCombo] = useState<{ id: number; text: string } | null>(null);
  const [shaking, setShaking] = useState(0);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);
  const [muted, setMuted] = useState(false);
  const busy = useRef(false);
  const boardRef = useRef<Board | null>(null);
  const game = useRef<{ words: HiddenWord[]; index: number; revealed: Set<number>; moves: number }>({ words: [], index: 0, revealed: new Set(), moves: 0 });
  const sounds = useRef<CandySounds | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const { fullscreen } = useCandyFrame();
  const size = useCandySize(area, SIZE, fullscreen);
  const [allLevels, setAllLevels] = useState(false);
  const [ranking, setRanking] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ cell: Cell; x: number; y: number } | null>(null);

  useEffect(() => () => sounds.current?.close(), []);

  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };
  const show = (text: string, good: boolean) => {
    setMessage({ text, good });
    window.setTimeout(() => setMessage((value) => (value?.text === text ? null : value)), good ? 2600 : 5000);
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

  /** Types (letters) that still help with the current word. */
  const usefulTypes = () => {
    const current = game.current.words[game.current.index];
    return current ? missingLetters(current.word, game.current.revealed, level.cefr).map(letterType) : [];
  };
  const roll = () => {
    const current = game.current.words[game.current.index]!;
    return letterRoller(current.word, game.current.revealed, level.cefr);
  };
  /** A board where at least one useful line can be made. */
  const ready = (next: Board) => {
    let result = next;
    if (!findMove(result)) result = shuffle(result);
    return plantMove(result, usefulTypes());
  };

  const setWord = (index: number) => {
    const current = game.current.words[index]!;
    game.current.index = index;
    game.current.revealed = startRevealed(current.word);
    setWordIndex(index);
    setRevealed([...game.current.revealed]);
    setFresh([]);
  };

  const start = () => {
    round.current++;
    setPaused(false);
    const number = levelNumber;
    const target = level;
    setChosen(number);
    remember(CANDY_LAST.letters, String(number));
    const picks = pickFresh(
      `candy-letters.${number}`,
      target.words.map((word) => ({ id: word.term, ...word })),
      WORDS_PER_LETTER_LEVEL,
    ).map((word) => hiddenWord(word.term, word.translation));
    const total = letterMoves(picks, target.cefr);
    game.current = { words: picks, index: 0, revealed: new Set(), moves: total };
    setWords(picks);
    setWord(0);
    put(ready(createBoard(letterRoller(picks[0]!.word, startRevealed(picks[0]!.word), target.cefr))));
    setMoves(total);
    setTotalMoves(total);
    setScore(0);
    setMistakes(0);
    setTraps([]);
    setSelected(null);
    setGhosts([]);
    setFloats([]);
    setMessage(null);
    busy.current = false;
    sfx()?.start();
    setPhase("playing");
  };

  const pickLevel = (number: number) => {
    round.current++;
    busy.current = false;
    setPaused(false);
    setChosen(number);
    remember(CANDY_LAST.letters, String(number));
    setPhase("ready");
    setBoard(null);
    boardRef.current = null;
  };

  /** Letters lined up: reveal them in the word; trap letters (lined up by the player) are mistakes. */
  const judge = (letters: number[], byPlayer: boolean) => {
    const current = game.current.words[game.current.index];
    if (!current) return false;
    let shown = 0;
    const newly: number[] = [];
    for (const type of new Set(letters)) {
      const letter = ALPHABET[type]!;
      const positions = positionsOf(current.word, letter, level.cefr).filter((index) => !game.current.revealed.has(index));
      if (positions.length) {
        positions.forEach((index) => game.current.revealed.add(index));
        newly.push(...positions);
        shown += positions.length;
        continue;
      }
      if (!byPlayer) continue;
      const trap = trapsFor(current.word, level.cefr).find((item) => item.letter === letter);
      if (trap) {
        setMistakes((value) => value + 1);
        game.current.moves = Math.max(0, game.current.moves - 1);
        setMoves(game.current.moves);
        const reason = trapReason(trap, current.word);
        setTraps((list) => (list.includes(reason) ? list : [...list, reason]));
        sfx()?.wrong();
        show(`${t("trapPrefix")} ${reason}`, false);
      }
    }
    if (shown) {
      setRevealed([...game.current.revealed]);
      setFresh(newly);
      setScore((value) => value + shown * 50);
      sfx()?.fill();
      addFloat(`+${shown * 50}`, 50, 30, "#14a35a");
    }
    return missingLetters(current.word, game.current.revealed, level.cefr).length === 0;
  };

  const play = async (a: Cell, b: Cell) => {
    const current = boardRef.current;
    if (!current || busy.current || phase !== "playing" || paused) return;
    busy.current = true;
    // A level ended from the pause menu stops this move's animations.
    const mine = round.current;
    setSelected(null);
    sfx()?.swap();
    let next = swapCells(current, a, b);
    put(next);
    await wait(190);
    if (round.current !== mine) return;
    let step = resolveStep(next, [a, b]);
    if (!step.cleared.length && !step.created.length) {
      sfx()?.nope();
      put(current);
      await wait(190);
      if (round.current !== mine) return;
      busy.current = false;
      return;
    }
    game.current.moves -= 1;
    setMoves(game.current.moves);
    let chain = 0;
    let solved = false;
    while (step.cleared.length || step.created.length) {
      chain++;
      // A special that went off (row, column, bomb) also gives the letters it cleared.
      const blast = step.cleared.length >= 7 ? step.cleared.map((cell) => next[cell.r]![cell.c]!.type) : [];
      if (!solved) solved = judge([...step.matched, ...blast], chain === 1);
      const points = step.cleared.length * 10 * chain;
      setScore((value) => value + points);
      sfx()?.pop(chain);
      if (step.created.length) sfx()?.special();
      if (chain >= 2) setCombo({ id: ++floatId, text: COMBO_WORDS[Math.min(chain, COMBO_WORDS.length - 1)]! });
      if (step.cleared.length >= 7) setShaking((value) => value + 1);
      if (step.cleared.length) {
        const cx = step.cleared.reduce((sum, cell) => sum + cell.c, 0) / step.cleared.length;
        const cy = step.cleared.reduce((sum, cell) => sum + cell.r, 0) / step.cleared.length;
        addFloat(`+${points}`, ((cx + 0.5) / SIZE) * 100, ((cy + 0.5) / SIZE) * 100, "#fff");
      }
      setGhosts(step.cleared.map((cell) => ({ id: next[cell.r]![cell.c]!.id, tile: next[cell.r]![cell.c]!, ...cell })));
      const emptied = settle(next, step, solved ? 6 : roll());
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

    const { words: list, index } = game.current;
    if (solved) {
      setCheer((value) => value + 1);
      setScore((value) => value + 200);
      show(t("wordDone", { word: list[index]!.word }), true);
      await wait(900);
      if (round.current !== mine) return;
      if (index + 1 >= list.length) {
        busy.current = false;
        sfx()?.win();
        setPhase("won");
        return;
      }
      // A new word: new letters fall on a fresh board.
      setWord(index + 1);
      put(ready(createBoard(roll())));
      await wait(300);
      if (round.current !== mine) return;
    } else {
      const helped = ready(next);
      if (helped !== next) {
        if (!findMove(next)) show(tc("shuffled"), true);
        put(helped);
        await wait(250);
        if (round.current !== mine) return;
      }
    }
    busy.current = false;
    if (game.current.moves <= 0) {
      sfx()?.lose();
      setPhase("lost");
    }
  };

  const stars = candyStars(mistakes, moves, totalMoves);
  useEffect(() => {
    if (phase === "won") saveGameRecord(letterLevelRecord(levelNumber), stars, score);
  }, [phase, levelNumber, stars, score]);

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
    if (selected && adjacent(selected, cell)) void play(selected, cell);
    else setSelected(selected && selected.r === cell.r && selected.c === cell.c ? null : cell);
  };

  const unlocked = (number: number) =>
    number === 1 || Boolean(records[letterLevelRecord(number - 1)]) || LETTER_LEVELS[number - 2]?.cefr !== LETTER_LEVELS[number - 1]?.cefr;
  const passed = LETTER_LEVELS.filter((item) => records[letterLevelRecord(item.number)]).length;
  const nextLevel = LETTER_LEVELS[levelNumber];
  const boardPx = size * SIZE;
  const playing = phase === "playing";
  const current = words[wordIndex];

  return (
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the game. */}
      <Grid size={{ xs: 12, md: fullscreen ? 12 : 8, xl: fullscreen ? 12 : 9 }}>
        <Card ref={cardRef} elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", background: "linear-gradient(165deg, #ffb37f 0%, #ff8fc7 50%, #9f8bff 100%)", p: { xs: 1, sm: 1.5 }, ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center" } : {}) }}>
          <CandyToolbar onLevels={() => setAllLevels(true)} onRanking={() => setRanking(true)} playing={phase === "playing"} onPause={() => setPaused(true)} />
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 1, pb: 1.25 }}>
            <Box sx={{ width: 62, height: 62, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: "radial-gradient(circle at 35% 30%, #fff 0 10%, #ffd1e6 30%, #ff4f9a 75%)", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.18), 0 4px 10px rgba(90, 20, 80, .35)", color: "#fff", textShadow: "0 2px 3px rgba(0,0,0,.35)", animation: playing && moves <= 5 ? `${pulse} .8s ease-in-out infinite` : "none" }}>
              <Box sx={{ textAlign: "center", lineHeight: 1 }}>
                <Box sx={{ fontSize: 24, fontWeight: 900 }}>{playing || phase !== "ready" ? moves : "–"}</Box>
                <Box sx={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase" }}>{tc("moves")}</Box>
              </Box>
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ color: "#fff", textShadow: "0 2px 3px rgba(60,0,60,.4)" }}>
                <Box sx={{ px: 1, borderRadius: 2, bgcolor: CEFR_COLORS[level.cefr], fontWeight: 900, fontSize: 13 }}>{level.cefr}</Box>
                <Typography fontWeight={900} noWrap sx={{ fontSize: 18 }}>
                  {level.emoji} {t("levelTitle", { n: level.number, topic: level.topic })}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} sx={{ mt: 0.6 }}>
                {Array.from({ length: WORDS_PER_LETTER_LEVEL }, (_, index) => (
                  <Box key={index} sx={{ flex: 1, height: 14, borderRadius: 7, bgcolor: index < wordIndex || phase === "won" ? "#ff5d73" : index === wordIndex && playing ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.4)", boxShadow: "inset 0 2px 4px rgba(60,0,60,.2)", transition: "background-color .4s" }} />
                ))}
              </Stack>
            </Box>
            <Box sx={{ textAlign: "right", color: "#fff", textShadow: "0 2px 3px rgba(60,0,60,.4)" }}>
              <Box sx={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{score}</Box>
              <Box sx={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase" }}>{tc("points")}</Box>
            </Box>
            <ButtonBase onClick={() => setMuted((value) => !value)} aria-label={muted ? tc("soundOn") : tc("soundOff")} sx={{ width: 36, height: 36, borderRadius: "50%", bgcolor: "rgba(255,255,255,.3)", color: "#fff" }}>
              {muted ? <IconVolumeOff size={20} /> : <IconVolume size={20} />}
            </ButtonBase>
          </Stack>

          {/* The text on a chalkboard (left) and the board (right); stacked on small screens. */}
          <Box sx={{ position: "relative", display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: "stretch", gap: { xs: 1.25, md: "20px" }, "@media (min-width: 1401px)": { gap: "100px" }, px: { md: 0.5 } }}>
            <Box sx={{ flex: { md: "1 1 0" }, minWidth: { md: 220 }, display: "flex", flexDirection: "column", gap: 1 }}>
            <Chalkboard height={chalkHeight(fullscreen)}>
            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1 }}>
              {current && phase !== "ready" ? (
                <>
                  <Typography variant="body2" sx={{ color: "#ffe27a", fontWeight: 800, fontFamily: CHALK_FONT, fontSize: 16, textAlign: "center" }}>
                    💡 {capitalize(current.translation)}
                    <Box component="span" sx={{ color: "rgba(245, 242, 232, .6)", fontWeight: 700 }}>
                      {" "}
                      · {t("wordN", { n: wordIndex + 1, total: words.length })}
                    </Box>
                  </Typography>
                  {/* One box per letter, grouped by word so a line only breaks between words; the boxes shrink to fit the longest word. */}
                  <Box sx={{ width: "100%", containerType: "inline-size" }}>
                    <Stack direction="row" alignItems="center" sx={{ flexWrap: "wrap", justifyContent: "center", columnGap: "calc(var(--slot) * .6)", rowGap: 1, "--slot": `min(42px, calc((100cqw - 8px) / ${Math.max(...current.word.split(" ").map((part) => part.length)) * 1.12}))` }}>
                      {current.word.split(" ").map((part, partIndex, parts) => {
                        const offset = parts.slice(0, partIndex).reduce((sum, item) => sum + item.length + 1, 0);
                        return (
                          <Stack key={partIndex} direction="row" sx={{ gap: "calc(var(--slot) * .12)" }}>
                            {[...part].map((char, charIndex) => {
                              const index = offset + charIndex;
                              const shown = revealed.includes(index);
                              const missed = !shown && phase === "lost";
                              return (
                                <Box
                                  key={index}
                                  sx={{
                                    width: "var(--slot)",
                                    height: "calc(var(--slot) * 1.25)",
                                    display: "grid",
                                    placeItems: "center",
                                    borderRadius: "8px",
                                    border: "2px dashed",
                                    borderColor: shown ? "#ffe27a" : "rgba(245, 242, 232, .55)",
                                    borderStyle: shown ? "solid" : "dashed",
                                    bgcolor: shown ? "rgba(255, 226, 122, .12)" : "rgba(255,255,255,.04)",
                                    fontSize: "calc(var(--slot) * .7)",
                                    lineHeight: 1,
                                    fontWeight: 900,
                                    fontFamily: CHALK_FONT,
                                    color: missed ? "#ffb8d8" : "#fdfbf3",
                                    textShadow: "0 0 1px rgba(255,255,255,.35)",
                                    animation: fresh.includes(index) ? `${shine} .45s ease-out` : "none",
                                  }}
                                >
                                  {shown || missed ? (index === 0 ? char.toUpperCase() : char) : ""}
                                </Box>
                              );
                            })}
                          </Stack>
                        );
                      })}
                    </Stack>
                  </Box>
                </>
              ) : (
                <Typography sx={{ color: "#f5f2e8", fontWeight: 800, textAlign: "center", fontFamily: CHALK_FONT, fontSize: 17 }}>🔤 {t("readyLine")}</Typography>
              )}
            </Box>
            </Chalkboard>
            <Teacher
              mood={phase === "won" ? "cheer" : phase === "lost" ? "sad" : "point"}
              cheer={cheer}
              size={fullscreen ? 285 : 225}
              says={phase === "won" ? tc("teacherWon") : phase === "lost" ? tc("teacherLost") : tc("teacherLetters")}
            />
          </Box>

          {/* The board. */}
          <Box ref={area} sx={{ flex: { xs: "1 1 auto", md: fullscreen ? "0 0 50%" : "0 1 522px" }, minWidth: 0, display: "flex", justifyContent: "flex-start", alignItems: "flex-start", position: "relative" }}>
            <Box
              onPointerMove={onMove}
              onPointerLeave={() => (drag.current = null)}
              sx={{ position: "relative", boxSizing: "content-box", width: boardPx, height: boardPx, p: "8px", borderRadius: 5, background: "rgba(255,255,255,.28)", border: "3px solid rgba(255,255,255,.7)", boxShadow: "0 8px 24px rgba(80, 20, 90, .35), inset 0 0 18px rgba(255,255,255,.4)", touchAction: "none", userSelect: "none", animation: shaking ? `${shaking % 2 ? shake : shakeAgain} .35s ease-in-out` : "none" }}
            >
              <Box sx={{ position: "relative", width: boardPx, height: boardPx }}>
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
                        <Candy tile={tile} word={ALPHABET[tile.type]!} size={size} selected={Boolean(selected && selected.r === r && selected.c === c)} />
                      </Box>
                    ) : null,
                  ),
                )}
                {ghosts.map((ghost) => (
                  <Box key={`ghost-${ghost.id}`} sx={{ position: "absolute", top: ghost.r * size, left: ghost.c * size, width: size, height: size, pointerEvents: "none", zIndex: 2 }}>
                    <Box sx={{ width: "100%", height: "100%", p: `${Math.round(size * 0.06)}px`, animation: `${pop} .28s ease-in forwards` }}>
                      <Candy tile={{ ...ghost.tile, drop: 0 }} word={ALPHABET[ghost.tile.type]!} size={size} />
                    </Box>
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
                  <Box key={combo.id} onAnimationEnd={() => setCombo(null)} sx={{ position: "absolute", left: "50%", top: "50%", zIndex: 4, pointerEvents: "none", fontSize: { xs: 34, sm: 46 }, fontWeight: 900, color: "#fff", WebkitTextStroke: "2px #c2185b", textShadow: "0 5px 0 #8e1450, 0 8px 18px rgba(0,0,0,.3)", whiteSpace: "nowrap", animation: `${banner} 1.1s ease-out forwards` }}>
                    {combo.text}
                  </Box>
                ) : null}

              </Box>
            </Box>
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
                    {chosen === null && levelNumber > 1 ? (
                      <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                        <IconPlayerTrackNext size={15} />
                        {tc("resumeLevel", { n: levelNumber })}
                      </Typography>
                    ) : null}
                    <Typography variant="overline" sx={{ color: "#c2185b", fontWeight: 800 }}>
                      {level.cefr} · {t("levelN", { n: level.number, total: LETTER_LEVELS.length })}
                    </Typography>
                    <Typography variant="h5" fontWeight={900}>
                      {level.emoji} {level.topic}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("intro", { n: WORDS_PER_LETTER_LEVEL })} {withTraps(level.cefr) ? t("introTraps") : ""}
                    </Typography>
                    <Button variant="contained" color="secondary" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={() => start()} sx={{ borderRadius: 5, px: 4, fontWeight: 900 }}>
                      {tc("start")}
                    </Button>
                    {levelNumber > 1 ? (
                      <Button size="small" color="secondary" startIcon={<IconRefresh size={16} />} onClick={() => pickLevel(1)} sx={{ borderRadius: 5, fontWeight: 800 }}>
                        {tc("fromStart")}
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
                        <Box key={n} sx={{ color: n <= stars ? "#ffc107" : "#e0d4e8", animation: n <= stars ? `${starIn} .5s ${0.2 + n * 0.25}s both` : "none" }}>
                          <IconStarFilled size={n === 2 ? 46 : 36} />
                        </Box>
                      ))}
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {tc("wonText", { score, mistakes, moves })}
                    </Typography>
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
                      {nextLevel ? (
                        <Button variant="contained" color="secondary" endIcon={<IconArrowRight size={18} />} onClick={() => pickLevel(nextLevel.number)} sx={{ borderRadius: 5, fontWeight: 900 }}>
                          {t("nextLevel", { n: nextLevel.number })}
                        </Button>
                      ) : null}
                      <Button variant="outlined" color="secondary" startIcon={<IconRefresh size={18} />} onClick={() => start()} sx={{ borderRadius: 5 }}>
                        {t("again")}
                      </Button>
                      <Button variant="outlined" color="secondary" startIcon={<IconMap size={18} />} onClick={() => setAllLevels(true)} sx={{ borderRadius: 5 }}>
                        {tp("chooseLevel")}
                      </Button>
                    </Stack>
                  </>
                ) : (
                  <>
                    <Typography variant="h5" fontWeight={900}>
                      {tc("lost")}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t("lostText", { word: current?.word ?? "", done: wordIndex, total: words.length })}
                    </Typography>
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
                      <Button variant="contained" color="secondary" startIcon={<IconRefresh size={18} />} onClick={() => start()} sx={{ borderRadius: 5, fontWeight: 900 }}>
                        {tc("tryAgain")}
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
              pickLevel(levelNumber);
              setAllLevels(true);
            }}
            onQuit={() => pickLevel(levelNumber)}
          />

          {/* All the levels, in a window. */}
          <CandyMapDialog open={allLevels} onClose={() => setAllLevels(false)} title={tc("map")} summary={t("passed", { n: passed, total: LETTER_LEVELS.length })}>
            <CandyLevelMap
              levels={LETTER_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: `${item.emoji} ${item.topic}` }))}
              current={levelNumber - 1}
              unlocked={(index) => unlocked(index + 1)}
              stars={(index) => records[letterLevelRecord(index + 1)]?.stars ?? 0}
              onPick={(index) => {
                pickLevel(index + 1);
                setAllLevels(false);
              }}
            />
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
              {t("unlockHint")}
            </Typography>
          </CandyMapDialog>
          <GameLeaderboardDialog board="candy" open={ranking} onClose={() => setRanking(false)} />
        </Card>
      </Grid>

      {/* Right: the tips and the spelling traps (not in fullscreen). */}
      <Grid size={{ xs: 12, md: 4, xl: 3 }} sx={{ display: fullscreen ? "none" : undefined }}>
        <Stack spacing={2}>
          <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#fff8fb" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
                <IconBulb size={20} />
                <Typography variant="overline" fontWeight={700} lineHeight={1.4}>
                  {tc("tip")}
                </Typography>
              </Stack>
              <Typography variant="body2">🔤 {t("tipLetters")}</Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {level.cefr === "A1" ? `🎁 ${t("tipA1")}` : level.cefr === "A2" ? `⚠️ ${t("tipA2")}` : `✍️ ${t("tipAccents")}`}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                💣 {t("tipSpecials")}
              </Typography>
              {traps.length ? (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    ⚠️ {t("trapsTitle")}
                  </Typography>
                  {traps.map((reason) => (
                    <Typography key={reason} variant="body2" sx={{ mt: 0.5 }}>
                      {reason}
                    </Typography>
                  ))}
                </Box>
              ) : null}
              {wordIndex > 0 || phase === "won" ? (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    ⭐ {t("wordsTitle")}
                  </Typography>
                  {words.slice(0, phase === "won" ? words.length : wordIndex).map((item) => (
                    <Typography key={item.word} variant="body2" sx={{ mt: 0.25 }}>
                      <b>{capitalize(item.article ? `${item.article} ${item.word}` : item.word)}</b> — {capitalize(item.translation)}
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
