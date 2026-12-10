"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { IconArrowLeft, IconArrowRight, IconArrowsMaximize, IconArrowsMinimize, IconBulb, IconLock, IconMap, IconPlayerPause, IconPlayerPlay, IconPlayerTrackNext, IconRefresh, IconTrophy, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { CandyLevelMap, CandyMapDialog, remember, useGameFullscreen, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { pickFresh } from "@/features/games/components/fresh-picks";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { Stars } from "@/features/games/components/game-parts";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import {
  DETECTIVE_LEVELS,
  ERROR_TAGS,
  detectiveRecord,
  detectiveStars,
  isTappable,
  noteErrors,
  parseNote,
  type DetectiveNote,
  type ErrorTag,
} from "@/features/games/data/error-detective";

/*
 * "Detective de errores": a case is a few notes (picked at random among the
 * ones not seen yet). The student taps the wrong words before the time runs
 * out. A correct word tapped by mistake costs a magnifying glass; a hint
 * tells what kind of mistake to look for. 102 levels (17 per CEFR band); like
 * the other games, the level map, the leaderboard and fullscreen live inside
 * the game window.
 */

/** The last level played, remembered in this browser. */
const LAST_LEVEL = "spanglish.errors.last";

type Phase = "ready" | "playing" | "solved" | "won" | "lost";
type Found = { noteTitle: string; wrong: string; right: string; tag: ErrorTag; why?: string };

const LENSES = 3;
const now = () => Date.now();

const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px); }
  40% { transform: translateX(4px); }
  60% { transform: translateX(-3px); }
  80% { transform: translateX(2px); }
`;
const stamp = keyframes`
  0% { transform: scale(2.4) rotate(-14deg); opacity: 0; }
  60% { transform: scale(.92) rotate(-14deg); opacity: 1; }
  100% { transform: scale(1) rotate(-14deg); opacity: 1; }
`;
const popIn = keyframes`
  0% { transform: scale(.4); opacity: 0; }
  70% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); }
`;
const pulse = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 193, 7, .0); }
  50% { box-shadow: 0 0 0 6px rgba(255, 193, 7, .45); }
`;

export function ErrorDetective() {
  const t = useTranslations("student.games.errors");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const passedLevel = (number: number) => Boolean(records[detectiveRecord(number)]);
  // Opens where the student left off: the last level played (or the next one, if it was passed).
  const firstOpen = DETECTIVE_LEVELS.find((item) => !passedLevel(item.number))?.number ?? DETECTIVE_LEVELS.length;
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const resume = Number.isInteger(last) && last >= 1 && last <= DETECTIVE_LEVELS.length ? (passedLevel(last) && last < DETECTIVE_LEVELS.length ? last + 1 : last) : firstOpen;
  const [chosen, setChosen] = useState<number | null>(null);
  const levelNumber = chosen ?? resume;
  const level = DETECTIVE_LEVELS[levelNumber - 1]!;
  /** Level 1, the first level of each CEFR band, and any level after a passed one. */
  const unlocked = (number: number) => number === 1 || passedLevel(number - 1) || DETECTIVE_LEVELS[number - 2]?.cefr !== DETECTIVE_LEVELS[number - 1]?.cefr;
  const [mapOpen, setMapOpen] = useState(false);
  /** The pause menu: the clock stops (`pausedAt` is when it opened). */
  const [paused, setPaused] = useState(false);
  const [pausedAt, setPausedAt] = useState(0);
  /** Changes when a case starts or is left: the waits of the old one do nothing. */
  const round = useRef(0);
  const [ranking, setRanking] = useState(false);
  const { holder, fullscreen, toggleFullscreen } = useGameFullscreen();

  const [phase, setPhase] = useState<Phase>("ready");
  const [caseNotes, setCaseNotes] = useState<DetectiveNote[]>([]);
  const [noteIndex, setNoteIndex] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const [slips, setSlips] = useState<number[]>([]);
  const [shaking, setShaking] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [lenses, setLenses] = useState(LENSES);
  const [wrongTaps, setWrongTaps] = useState(0);
  const [hints, setHints] = useState(0);
  const [log, setLog] = useState<Found[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [timeLeft, setTimeLeft] = useState(level.seconds);
  const [score, setScore] = useState(0);
  const [muted, setMuted] = useState(false);
  const sounds = useRef<CandySounds | null>(null);

  useEffect(() => () => sounds.current?.close(), []);
  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };

  const note = caseNotes[noteIndex];
  const parts = note ? parseNote(note.text) : [];
  const errors = note ? noteErrors(note.text) : [];
  const totalErrors = caseNotes.reduce((sum, item) => sum + noteErrors(item.text).length, 0);
  const foundTotal = log.length;

  const start = () => {
    round.current++;
    setPaused(false);
    setChosen(level.number);
    remember(LAST_LEVEL, String(level.number));
    setCaseNotes(pickFresh(`errors.${level.number}`, level.notes, level.notesPerCase));
    setNoteIndex(0);
    setFound([]);
    setSlips([]);
    setHint(null);
    setLenses(LENSES);
    setWrongTaps(0);
    setHints(0);
    setLog([]);
    setScore(0);
    setStartedAt(now());
    setTimeLeft(level.seconds);
    setPhase("playing");
    sfx()?.start();
  };

  const finish = (won: boolean) => {
    setPhase(won ? "won" : "lost");
    if (won) sfx()?.win();
    else sfx()?.lose();
  };

  const tapError = (index: number) => {
    if (phase !== "playing" || found.includes(index) || !note) return;
    const error = errors.find((item) => item.index === index)!;
    const nextFound = [...found, index];
    setFound(nextFound);
    setHint(null);
    setLog((list) => [...list, { noteTitle: note.title, wrong: error.wrong, right: error.right, tag: error.tag, why: error.why }]);
    setScore((value) => value + 100);
    sfx()?.fill();
    if (nextFound.length === errors.length) {
      setPhase("solved");
      if (noteIndex === caseNotes.length - 1) {
        // Time left becomes bonus points.
        setScore((value) => value + Math.round(timeLeft) * 5);
        const mine = round.current;
        window.setTimeout(() => {
          if (round.current === mine) finish(true);
        }, 900);
      }
    }
  };

  const tapWord = (index: number) => {
    if (phase !== "playing" || slips.includes(index)) return;
    setSlips((list) => [...list, index]);
    setShaking(index);
    window.setTimeout(() => setShaking((value) => (value === index ? null : value)), 450);
    setWrongTaps((value) => value + 1);
    setScore((value) => Math.max(0, value - 30));
    sfx()?.wrong();
    const left = lenses - 1;
    setLenses(left);
    if (left <= 0) finish(false);
  };

  const askHint = () => {
    if (phase !== "playing" || hint) return;
    const missing = errors.find((item) => !found.includes(item.index));
    if (!missing) return;
    setHint(ERROR_TAGS[missing.tag].name);
    setHints((value) => value + 1);
    setScore((value) => Math.max(0, value - 20));
  };

  const nextNote = () => {
    setNoteIndex((value) => value + 1);
    setFound([]);
    setSlips([]);
    setHint(null);
    setPhase("playing");
  };

  // The clock of the case (it stops in the pause menu).
  useEffect(() => {
    if ((phase !== "playing" && phase !== "solved") || paused) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, level.seconds - (now() - startedAt) / 1000);
      setTimeLeft(left);
      if (left <= 0 && phase === "playing") finish(false);
    }, 200);
    return () => window.clearInterval(timer);
  });

  const stars = detectiveStars(wrongTaps, hints, foundTotal, totalErrors);
  useEffect(() => {
    if (phase === "won") saveGameRecord(detectiveRecord(levelNumber), Math.max(1, stars), score);
  }, [phase, levelNumber, stars, score]);

  const pickLevel = (number: number) => {
    round.current++;
    setPaused(false);
    setChosen(number);
    remember(LAST_LEVEL, String(number));
    setPhase("ready");
    setCaseNotes([]);
    setLog([]);
    setTimeLeft(DETECTIVE_LEVELS[number - 1]!.seconds);
  };

  const inCase = phase === "playing" || phase === "solved";
  const pause = () => {
    setPausedAt(now());
    setPaused(true);
  };
  const unpause = () => {
    // The time in the pause menu doesn't count.
    setStartedAt((value) => value + (now() - pausedAt));
    setPaused(false);
  };
  const nextLevel = DETECTIVE_LEVELS[levelNumber];
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.12)", "&:hover": { bgcolor: "rgba(255,255,255,.22)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.4)" } } as const;
  const timeRatio = timeLeft / level.seconds;

  return (
    <Box ref={holder} sx={fullscreen ? { bgcolor: "#1f1811", height: "100vh", overflow: "auto" } : undefined}>
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the desk with the notes. */}
      <Grid size={{ xs: 12, md: fullscreen ? 12 : 8 }}>
        <Card elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}) }}>
          {/* Case bar. */}
          <Box sx={{ px: 2, py: 1.25, bgcolor: "#2b2118", color: "#fff", display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
            <Typography fontWeight={900} sx={{ flexGrow: 1 }}>
              {level.emoji} {t("caseTitle", { level: `${level.number} · ${level.cefr}`, name: level.name })}
            </Typography>
            {inCase ? (
              <>
                <Typography variant="body2" fontWeight={800}>
                  📄 {t("noteCount", { n: noteIndex + 1, total: caseNotes.length })}
                </Typography>
                <Typography variant="body2" fontWeight={800}>
                  ✔ {foundTotal}/{totalErrors}
                </Typography>
                <Tooltip title={t("lensesHelp")}>
                  <Typography variant="body2" sx={{ letterSpacing: 2 }}>
                    {Array.from({ length: LENSES }, (_, i) => (i < lenses ? "🔍" : "▫️")).join("")}
                  </Typography>
                </Tooltip>
                <Typography variant="body2" fontWeight={800}>
                  ⭐ {score}
                </Typography>
              </>
            ) : null}
            <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
              {t("ranking")}
            </Button>
            {inCase ? (
              <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={pause} sx={barButton}>
                {tp("pause")}
              </Button>
            ) : null}
            <Tooltip title={inCase ? tp("locked") : ""}>
              <span>
                <Button size="small" startIcon={inCase ? <IconLock size={17} /> : <IconMap size={17} />} disabled={inCase} onClick={() => setMapOpen(true)} sx={barButton}>
                  {t("levels")}
                </Button>
              </span>
            </Tooltip>
            <Tooltip title={muted ? t("soundOn") : t("soundOff")}>
              <IconButton size="small" onClick={() => setMuted((value) => !value)} sx={{ color: "#fff" }} aria-label={muted ? t("soundOn") : t("soundOff")}>
                {muted ? <IconVolumeOff size={18} /> : <IconVolume size={18} />}
              </IconButton>
            </Tooltip>
            <Tooltip title={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
              <IconButton size="small" onClick={toggleFullscreen} sx={{ color: "#fff" }} aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
                {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
              </IconButton>
            </Tooltip>
          </Box>
          {inCase ? (
            <LinearProgress
              variant="determinate"
              value={timeRatio * 100}
              sx={{ height: 8, bgcolor: "#5a4632", "& .MuiLinearProgress-bar": { bgcolor: timeRatio > 0.35 ? "#ffca28" : "#ef5350", transition: "transform .2s linear" } }}
            />
          ) : null}

          <Box
            sx={{
              minHeight: 430,
              ...(fullscreen ? { flex: 1 } : {}),
              p: { xs: 2, sm: 4 },
              background: "radial-gradient(circle at 30% 20%, #8a6a48 0%, #6d5136 55%, #57402a 100%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              position: "relative",
            }}
          >
            {phase === "ready" ? (
              <Paper rotate={-1.5}>
                {chosen === null && levelNumber > 1 ? (
                  <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, mb: 1, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                    <IconPlayerTrackNext size={15} />
                    {t("resumeLevel", { n: levelNumber })}
                  </Typography>
                ) : null}
                <Typography variant="overline" component="div" sx={{ color: "#5d4037", fontWeight: 800 }}>
                  {t("levelTitle", { n: level.number, cefr: level.cefr })}
                </Typography>
                <Typography variant="h5" fontWeight={900} sx={{ mb: 1 }}>
                  🕵️ {t("readyTitle")}
                </Typography>
                <Typography sx={{ mb: 1.5 }}>{t("readyText", { n: level.notesPerCase, seconds: level.seconds })}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {t("freshText")}
                </Typography>
                <Button variant="contained" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={start}>
                  {t("start")}
                </Button>
                {levelNumber > 1 ? (
                  <Box sx={{ mt: 1 }}>
                    <Button size="small" startIcon={<IconRefresh size={16} />} onClick={() => pickLevel(1)} sx={{ fontWeight: 800 }}>
                      {t("fromStart")}
                    </Button>
                  </Box>
                ) : null}
              </Paper>
            ) : null}

            {inCase && note ? (
              <>
                <Paper rotate={noteIndex % 2 ? 1.2 : -1.2} key={note.id}>
                  <Box sx={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%) rotate(-2deg)", px: 2, py: 0.3, bgcolor: "rgba(255, 236, 160, .85)", fontWeight: 800, fontSize: 14, boxShadow: "0 1px 3px rgba(0,0,0,.2)" }}>
                    {note.title}
                  </Box>
                  <Box
                    sx={{
                      fontSize: { xs: 18, sm: 22 },
                      lineHeight: "48px",
                      fontFamily: '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive',
                      color: "#1f2a44",
                      mt: 1,
                      background: "repeating-linear-gradient(180deg, transparent 0 44px, #c9dcf0 44px 46px, transparent 46px 48px)",
                    }}
                  >
                    {parts.map((part, i) => {
                      if (part.kind === "space") return <span key={i}>{part.text}</span>;
                      if (part.kind === "error") {
                        const isFound = found.includes(part.index);
                        if (isFound) {
                          return (
                            <Box key={i} component="span" sx={{ position: "relative", display: "inline-block", animation: `${popIn} .35s ease-out` }}>
                              <Box component="span" sx={{ color: "#c62828", textDecoration: "line-through", textDecorationThickness: 3 }}>
                                {part.wrong}
                              </Box>
                              <Box component="span" sx={{ position: "absolute", left: "50%", bottom: "78%", transform: "translateX(-50%)", whiteSpace: "nowrap", fontSize: "0.82em", color: "#2e7d32", fontWeight: 800, lineHeight: 1 }}>
                                {part.right}
                              </Box>
                            </Box>
                          );
                        }
                        return (
                          <Word key={i} onClick={() => tapError(part.index)} disabled={phase !== "playing"}>
                            {part.wrong}
                          </Word>
                        );
                      }
                      if (!isTappable(part.text)) return <span key={i}>{part.text}</span>;
                      const slipped = slips.includes(part.index);
                      return (
                        <Word key={i} onClick={() => tapWord(part.index)} disabled={phase !== "playing" || slipped} slipped={slipped} shaking={shaking === part.index}>
                          {part.text}
                        </Word>
                      );
                    })}
                  </Box>
                  {phase === "solved" ? (
                    <Box sx={{ position: "absolute", right: 18, bottom: 12, px: 1.5, py: 0.25, border: "3px solid #2e7d32", color: "#2e7d32", borderRadius: 1.5, fontWeight: 900, fontSize: 18, letterSpacing: 1, animation: `${stamp} .4s ease-out forwards` }}>
                      {t("solvedStamp")}
                    </Box>
                  ) : null}
                </Paper>

                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minHeight: 44, flexWrap: "wrap", justifyContent: "center", rowGap: 1 }}>
                  <Typography sx={{ color: "#fff3d6", fontWeight: 800 }}>
                    {t("errorsInNote", { found: found.length, total: errors.length })}
                  </Typography>
                  {phase === "playing" ? (
                    <Button
                      size="small"
                      variant="contained"
                      color="warning"
                      startIcon={<IconBulb size={18} />}
                      onClick={askHint}
                      disabled={Boolean(hint)}
                      sx={{ animation: hint ? undefined : `${pulse} 2.4s ease-in-out infinite` }}
                    >
                      {t("hint")}
                    </Button>
                  ) : null}
                  {phase === "solved" && noteIndex < caseNotes.length - 1 ? (
                    <Button variant="contained" endIcon={<IconArrowRight size={18} />} onClick={nextNote}>
                      {t("nextNote")}
                    </Button>
                  ) : null}
                </Stack>
                {hint ? (
                  <Box sx={{ px: 2, py: 0.75, borderRadius: 3, bgcolor: "#fff3c4", color: "#4a3500", fontWeight: 800, animation: `${popIn} .3s ease-out` }}>
                    💡 {t("hintText", { kind: hint })}
                  </Box>
                ) : null}
              </>
            ) : null}

            {phase === "won" || phase === "lost" ? (
              <Paper rotate={1}>
                <Typography variant="h4" fontWeight={900} sx={{ mb: 1 }}>
                  {phase === "won" ? `🏆 ${t("wonTitle")}` : timeLeft <= 0 ? `⏰ ${t("timeUpTitle")}` : `🔍 ${t("lostTitle")}`}
                </Typography>
                {phase === "won" ? <Stars count={Math.max(1, stars)} size={32} /> : null}
                <Typography sx={{ my: 1.5 }}>{t("summary", { found: foundTotal, total: totalErrors, slips: wrongTaps, hints })}</Typography>
                <Typography fontWeight={900} sx={{ mb: 2 }}>
                  ⭐ {t("points", { score })}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                  <Button variant="contained" startIcon={<IconRefresh size={18} />} onClick={start}>
                    {t("newCase")}
                  </Button>
                  {phase === "won" && nextLevel ? (
                    <Button variant="outlined" endIcon={<IconArrowRight size={18} />} onClick={() => pickLevel(nextLevel.number)} disabled={!unlocked(nextLevel.number)}>
                      {t("nextLevel", { level: nextLevel.number })}
                    </Button>
                  ) : null}
                  <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)}>
                    {tp("chooseLevel")}
                  </Button>
                  <Button component={Link} href="/games/grammar" startIcon={<IconArrowLeft size={18} />}>
                    {t("backToGames")}
                  </Button>
                </Stack>
              </Paper>
            ) : null}
          </Box>

          {/* The levels and the leaderboard, in windows over the game. */}
          <CandyMapDialog tone="detective" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { n: DETECTIVE_LEVELS.filter((item) => passedLevel(item.number)).length, total: DETECTIVE_LEVELS.length })}>
            <CandyLevelMap
              marker="folder"
              levels={DETECTIVE_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: `${item.emoji} ${item.name}` }))}
              current={levelNumber - 1}
              unlocked={(index) => unlocked(index + 1)}
              stars={(index) => records[detectiveRecord(index + 1)]?.stars ?? 0}
              onPick={(index) => {
                pickLevel(index + 1);
                setMapOpen(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="errors" tone="detective" open={ranking} onClose={() => setRanking(false)} />
          {/* The pause menu: resume, choose another level or end the case (not solved). */}
          <GamePauseDialog
            open={paused}
            tone="detective"
            onResume={unpause}
            onLevels={() => {
              pickLevel(levelNumber);
              setMapOpen(true);
            }}
            onQuit={() => pickLevel(levelNumber)}
          />
        </Card>
      </Grid>

      {/* Right: case file and rules (not in fullscreen). */}
      <Grid size={{ xs: 12, md: 4 }} sx={{ display: fullscreen ? "none" : undefined }}>
        <Stack spacing={2}>
          <Card elevation={9} sx={{ borderRadius: 4 }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                📁 {t("caseFile")}
              </Typography>
              {log.length ? (
                <Stack spacing={1}>
                  {log
                    .slice()
                    .reverse()
                    .map((entry, index) => (
                      <Box key={index} sx={{ p: 1, borderRadius: 2, bgcolor: "#faf6f0", border: "1px solid #eadfce" }}>
                        <Typography variant="body2">
                          <Box component="span" sx={{ color: "#c62828", textDecoration: "line-through" }}>
                            {entry.wrong}
                          </Box>{" "}
                          →{" "}
                          <Box component="b" sx={{ color: "#2e7d32" }}>
                            {entry.right}
                          </Box>
                        </Typography>
                        <Typography variant="caption" color="text.secondary" component="div">
                          {entry.why ?? ERROR_TAGS[entry.tag].rule}
                        </Typography>
                      </Box>
                    ))}
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {t("caseFileEmpty")}
                </Typography>
              )}
            </CardContent>
          </Card>

          <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#fbf8f3" }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                📜 {t("rulesTitle")}
              </Typography>
              <Typography variant="body2">👆 {t("ruleTap")}</Typography>
              <Typography variant="body2">🔍 {t("ruleLens", { n: LENSES })}</Typography>
              <Typography variant="body2">💡 {t("ruleHint")}</Typography>
              <Typography variant="body2">⏰ {t("ruleTime")}</Typography>
            </CardContent>
          </Card>
        </Stack>
      </Grid>
    </Grid>
    </Box>
  );
}

/** A sheet of lined notebook paper. */
function Paper({ children, rotate }: { children: ReactNode; rotate: number }) {
  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        maxWidth: 640,
        px: { xs: 2.5, sm: 4 },
        py: { xs: 3, sm: 3.5 },
        borderRadius: 1,
        transform: `rotate(${rotate}deg)`,
        bgcolor: "#fffdf4",
        boxShadow: "0 12px 30px rgba(0,0,0,.35)",
        borderLeft: "4px double #e8a3a3",
        animation: `${popIn} .35s ease-out`,
      }}
    >
      {children}
    </Box>
  );
}

function Word({ children, onClick, disabled, slipped, shaking }: { children: ReactNode; onClick: () => void; disabled?: boolean; slipped?: boolean; shaking?: boolean }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      disabled={disabled}
      sx={{
        font: "inherit",
        color: slipped ? "#90a4ae" : "inherit",
        background: "none",
        border: 0,
        p: "0 2px",
        m: 0,
        borderRadius: 1,
        cursor: disabled ? "default" : "zoom-in",
        display: "inline-block",
        lineHeight: "inherit",
        animation: shaking ? `${shake} .4s ease-in-out` : undefined,
        bgcolor: shaking ? "rgba(239, 83, 80, .25)" : "transparent",
        textDecoration: slipped ? "underline dotted #90a4ae" : "none",
        transition: "background-color .12s",
        "&:hover:not(:disabled)": { bgcolor: "rgba(255, 213, 79, .45)" },
      }}
    >
      {children}
    </Box>
  );
}
