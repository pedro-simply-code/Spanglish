"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { IconArrowLeft, IconArrowRight, IconArrowsMaximize, IconArrowsMinimize, IconLock, IconMap, IconPlayerPause, IconPlayerPlay, IconPlayerTrackNext, IconRefresh, IconTrophy, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { CandyLevelMap, CandyMapDialog, remember, useGameFullscreen, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { freshGenerated, pickFresh } from "@/features/games/components/fresh-picks";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { Stars } from "@/features/games/components/game-parts";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import {
  CITY_LEVELS,
  COLS,
  FALLBACK_KINDS,
  ROWS,
  SIMPLE_KINDS,
  cityRecord,
  cityStars,
  lotKey,
  makeTask,
  startCity,
  whyWrong,
  type Building,
  type City,
  type CityLevel,
  type CityTask,
  type Lot,
} from "@/features/games/data/preposition-city";

/*
 * "Ciudad de las preposiciones": the town hall asks for a new building with
 * clues ("a la derecha del banco", "entre la escuela y el cine"…). The
 * student taps the lot. Each building placed becomes a landmark for the next
 * clues. Buildings and clues are random and avoid what was seen before.
 * 30 levels (only prepositions of place); like the other games, the level
 * map, the leaderboard and fullscreen live inside the game window.
 */

/** The last level played, remembered in this browser. */
const LAST_LEVEL = "spanglish.city.last";

type Phase = "ready" | "playing" | "placed" | "won";
type Placed = { building: Building; text: string; tries: number };

const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px) rotate(-2deg); }
  50% { transform: translateX(5px) rotate(2deg); }
  75% { transform: translateX(-3px); }
`;
const drop = keyframes`
  0% { transform: translateY(-60px) scale(1.3); opacity: 0; }
  60% { transform: translateY(4px) scale(.95); opacity: 1; }
  100% { transform: translateY(0) scale(1); }
`;
const glow = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 214, 0, 0); }
  50% { box-shadow: 0 0 0 6px rgba(255, 214, 0, .85); }
`;
const popIn = keyframes`
  0% { transform: scale(.6); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
`;

function newTask(level: CityLevel, city: City, building: Building): CityTask {
  const byId = (id: string) => level.buildings.find((item) => item.id === id)!;
  // The level's own preposition first, then any of the level's, then the simple ones too, then any.
  const make = () =>
    (level.focus.length ? makeTask(city, building, level, byId, level.focus) : null) ??
    makeTask(city, building, level, byId) ??
    makeTask(city, building, { ...level, kinds: [...new Set([...level.kinds, ...SIMPLE_KINDS])] }, byId) ??
    makeTask(city, building, { ...level, kinds: FALLBACK_KINDS }, byId);
  return freshGenerated(`city.clues.${level.number}`, make, (task) => task.text);
}

/** Which prepositions each line of the cheat sheet is about (to highlight the level's ones). */
const CHEAT_KINDS = { leftRight: ["left", "right"], next: ["next"], front: ["front"], behind: ["behind", "infront"], between: ["between"], nearFar: ["near", "far"] } as const;

export function PrepositionCity() {
  const t = useTranslations("student.games.city");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const passedLevel = (number: number) => Boolean(records[cityRecord(number)]);
  // Opens where the student left off: the last level played (or the next one, if it was passed).
  const firstOpen = CITY_LEVELS.find((item) => !passedLevel(item.number))?.number ?? CITY_LEVELS.length;
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const resume = Number.isInteger(last) && last >= 1 && last <= CITY_LEVELS.length ? (passedLevel(last) && last < CITY_LEVELS.length ? last + 1 : last) : firstOpen;
  const [chosen, setChosen] = useState<number | null>(null);
  const levelNumber = chosen ?? resume;
  const level = CITY_LEVELS[levelNumber - 1]!;
  /** Level 1, the first level of each CEFR band, and any level after a passed one. */
  const unlocked = (number: number) => number === 1 || passedLevel(number - 1) || CITY_LEVELS[number - 2]?.cefr !== CITY_LEVELS[number - 1]?.cefr;
  const [mapOpen, setMapOpen] = useState(false);
  /** The pause menu is open. */
  const [paused, setPaused] = useState(false);
  /** Changes when a level starts or is left: the waits of the old one do nothing. */
  const round = useRef(0);
  const [ranking, setRanking] = useState(false);
  const { holder, fullscreen, toggleFullscreen } = useGameFullscreen();
  const byId = (id: string) => level.buildings.find((item) => item.id === id)!;

  const [phase, setPhase] = useState<Phase>("ready");
  const [lots, setLots] = useState<Record<string, Lot>>({});
  const [queue, setQueue] = useState<Building[]>([]);
  const [task, setTask] = useState<CityTask | null>(null);
  const [tries, setTries] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState(0);
  const [wrongLot, setWrongLot] = useState<string | null>(null);
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);
  const [justPlaced, setJustPlaced] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [muted, setMuted] = useState(false);
  const sounds = useRef<CandySounds | null>(null);

  useEffect(() => () => sounds.current?.close(), []);
  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };

  const city: City = new Map(Object.entries(lots));
  const occupant = new Map([...city.entries()].map(([id, lot]) => [lotKey(lot), id]));

  const start = () => {
    round.current++;
    setPaused(false);
    setChosen(level.number);
    remember(LAST_LEVEL, String(level.number));
    const pool = pickFresh(`city.${level.number}`, level.buildings, level.startWith + level.placements);
    const first = startCity(pool, level.startWith, level.focus);
    const rest = pool.slice(level.startWith);
    setLots(Object.fromEntries(first));
    setQueue(rest.slice(1));
    setTask(newTask(level, first, rest[0]!));
    setTries(0);
    setMistakes(0);
    setScore(0);
    setMessage(null);
    setPlaced([]);
    setJustPlaced(null);
    setPhase("playing");
    sfx()?.start();
  };

  const tapLot = (lot: Lot) => {
    if (phase !== "playing" || !task || occupant.has(lotKey(lot))) return;
    if (lotKey(lot) === lotKey(task.lot)) {
      const nextLots = { ...lots, [task.building.id]: lot };
      setLots(nextLots);
      setJustPlaced(task.building.id);
      setPlaced((list) => [...list, { building: task.building, text: task.text, tries: tries + 1 }]);
      setScore((value) => value + Math.max(20, 100 - 40 * tries));
      setMessage({ good: true, text: tries === 0 ? t("perfect") : t("placed") });
      setPhase("placed");
      sfx()?.fill();
      const mine = round.current;
      window.setTimeout(() => {
        if (round.current !== mine) return;
        if (!queue.length) {
          setPhase("won");
          sfx()?.win();
          return;
        }
        setTask(newTask(level, new Map(Object.entries(nextLots)), queue[0]!));
        setQueue(queue.slice(1));
        setTries(0);
        setMessage(null);
        setPhase("playing");
      }, 1100);
      return;
    }
    setTries((value) => value + 1);
    setMistakes((value) => value + 1);
    setWrongLot(lotKey(lot));
    window.setTimeout(() => setWrongLot(null), 450);
    setMessage({ good: false, text: whyWrong(task, lot, city, byId) });
    sfx()?.wrong();
  };

  const stars = cityStars(mistakes);
  useEffect(() => {
    if (phase === "won") saveGameRecord(cityRecord(levelNumber), stars, score);
  }, [phase, levelNumber, stars, score]);

  const pickLevel = (number: number) => {
    round.current++;
    setPaused(false);
    setChosen(number);
    remember(LAST_LEVEL, String(number));
    setPhase("ready");
    setLots({});
    setTask(null);
    setPlaced([]);
    setMessage(null);
  };

  const playing = phase === "playing" || phase === "placed";
  const nextLevel = CITY_LEVELS[levelNumber];
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.12)", "&:hover": { bgcolor: "rgba(255,255,255,.22)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.4)" } } as const;
  const showAnswer = phase === "playing" && tries >= 3;

  const lotTile = (row: number, col: number) => {
    const lot = { row, col };
    const key = lotKey(lot);
    const id = occupant.get(key);
    const building = id ? byId(id) : null;
    const isAnswer = showAnswer && task !== null && key === lotKey(task.lot);
    return (
      <ButtonBase
        key={key}
        onClick={() => tapLot(lot)}
        disabled={!playing || Boolean(building)}
        aria-label={building ? building.name : t("emptyLot")}
        sx={{
          aspectRatio: "1 / 1",
          borderRadius: 2.5,
          display: "flex",
          flexDirection: "column",
          gap: 0.25,
          border: building ? "2px solid rgba(0,0,0,.12)" : "2px dashed rgba(255,255,255,.75)",
          bgcolor: building ? "#fffaf0" : "#8fc96b",
          backgroundImage: building ? undefined : "radial-gradient(rgba(255,255,255,.18) 2px, transparent 2px)",
          backgroundSize: "12px 12px",
          boxShadow: building ? "0 4px 0 rgba(0,0,0,.18)" : "none",
          transition: "transform .12s, background-color .12s",
          animation: wrongLot === key ? `${shake} .4s ease-in-out` : isAnswer ? `${glow} 1.2s ease-in-out infinite` : undefined,
          "&:hover:not(:disabled)": { bgcolor: "#a9dc87", transform: "translateY(-2px)" },
          "&.Mui-disabled": { opacity: 1 },
        }}
      >
        {building ? (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", animation: justPlaced === building.id ? `${drop} .5s ease-out` : undefined }}>
            <Box sx={{ fontSize: { xs: 28, sm: 40 }, lineHeight: 1 }}>{building.emoji}</Box>
            <Typography sx={{ fontSize: { xs: 10, sm: 12.5 }, fontWeight: 800, color: "#3b2a10", textAlign: "center", lineHeight: 1.1, px: 0.25, mt: 0.25 }}>
              {building.name}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ color: "rgba(255,255,255,.85)", fontSize: { xs: 18, sm: 24 }, fontWeight: 900 }}>{isAnswer ? "⭐" : "+"}</Box>
        )}
      </ButtonBase>
    );
  };

  const row = (index: number) => (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${COLS}, 1fr)`, gap: { xs: 0.75, sm: 1.25 } }}>
      {Array.from({ length: COLS }, (_, col) => lotTile(index, col))}
    </Box>
  );

  return (
    <Box ref={holder} sx={fullscreen ? { bgcolor: "#16323d", height: "100vh", overflow: "auto" } : undefined}>
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the map. */}
      <Grid size={{ xs: 12, md: fullscreen ? 12 : 8 }}>
        <Card elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}) }}>
          <Box sx={{ px: 2, py: 1.25, bgcolor: "#1f4e5f", color: "#fff", display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
            <Typography fontWeight={900} sx={{ flexGrow: 1 }}>
              {level.emoji} {t("levelTitle", { n: level.number, cefr: level.cefr })} · {level.name}
            </Typography>
            {playing ? (
              <>
                <Typography variant="body2" fontWeight={800}>
                  🏗️ {t("progress", { n: placed.length, total: level.placements })}
                </Typography>
                <Typography variant="body2" fontWeight={800}>
                  ❌ {mistakes}
                </Typography>
                <Typography variant="body2" fontWeight={800}>
                  ⭐ {score}
                </Typography>
              </>
            ) : null}
            <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
              {t("ranking")}
            </Button>
            {playing ? (
              <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={() => setPaused(true)} sx={barButton}>
                {tp("pause")}
              </Button>
            ) : null}
            <Tooltip title={playing ? tp("locked") : ""}>
              <span>
                <Button size="small" startIcon={playing ? <IconLock size={17} /> : <IconMap size={17} />} disabled={playing} onClick={() => setMapOpen(true)} sx={barButton}>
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

          {/* The order from the town hall. */}
          <Box sx={{ px: 2, py: 1.5, bgcolor: "#fff8e1", borderBottom: "3px solid #ffe082", minHeight: 76, display: "flex", alignItems: "center", gap: 1.5 }}>
            {playing && task ? (
              <>
                <Box key={task.text} sx={{ fontSize: 40, lineHeight: 1, animation: `${popIn} .3s ease-out` }}>
                  {task.building.emoji}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    📜 {t("order")}
                  </Typography>
                  <Typography key={task.text} sx={{ fontSize: { xs: 16, sm: 19 }, fontWeight: 800, color: "#3b2a10", animation: `${popIn} .3s ease-out` }}>
                    {task.text}
                  </Typography>
                </Box>
              </>
            ) : (
              <Typography fontWeight={800} color="#5d4300">
                🏛️ {phase === "won" ? t("wonOrder") : t("readyOrder")}
              </Typography>
            )}
          </Box>

          <Box sx={{ position: "relative", p: { xs: 1.25, sm: 2.5 }, bgcolor: "#6fae55", ...(fullscreen ? { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
            {/* In fullscreen the map keeps its shape: as wide as the screen height allows. */}
            <Stack spacing={0} sx={fullscreen ? { width: "100%", maxWidth: "calc((100vh - 340px) / 0.62)" } : undefined}>
              {row(0)}
              <Box sx={{ my: { xs: 1, sm: 1.5 }, height: { xs: 34, sm: 44 }, borderRadius: 1.5, bgcolor: "#55595f", position: "relative", display: "grid", placeItems: "center", boxShadow: "inset 0 3px 0 #c8c8c8, inset 0 -3px 0 #c8c8c8" }}>
                <Box sx={{ position: "absolute", left: 8, right: 8, top: "50%", borderTop: "3px dashed #ffd54f" }} />
                <Typography sx={{ position: "relative", px: 1, bgcolor: "#55595f", color: "#fff", fontWeight: 900, fontSize: { xs: 11, sm: 13 }, letterSpacing: 1 }}>
                  {t("mainStreet")}
                </Typography>
              </Box>
              {row(1)}
              <Box sx={{ my: { xs: 0.75, sm: 1 }, height: 14, borderRadius: 1, bgcolor: "#a1887f", display: "grid", placeItems: "center" }}>
                <Typography sx={{ color: "#fff", fontWeight: 800, fontSize: 10, letterSpacing: 1, lineHeight: 1 }}>{t("backYards")}</Typography>
              </Box>
              {row(ROWS - 1)}
            </Stack>

            {phase === "ready" || phase === "won" ? (
              <Box sx={{ position: "absolute", inset: 0, bgcolor: "rgba(20, 40, 30, .55)", display: "grid", placeItems: "center", p: 2 }}>
                <Card sx={{ p: 3, borderRadius: 4, maxWidth: 440, textAlign: "center", animation: `${popIn} .3s ease-out` }}>
                  {phase === "ready" ? (
                    <>
                      {chosen === null && levelNumber > 1 ? (
                        <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, mb: 1, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                          <IconPlayerTrackNext size={15} />
                          {t("resumeLevel", { n: levelNumber })}
                        </Typography>
                      ) : null}
                      <Typography variant="overline" component="div" sx={{ color: "#1f4e5f", fontWeight: 800 }}>
                        {t("levelTitle", { n: level.number, cefr: level.cefr })}
                      </Typography>
                      <Typography variant="h5" fontWeight={900} sx={{ mb: 1 }}>
                        {level.emoji} {level.name}
                      </Typography>
                      <Typography sx={{ mb: 1 }}>{t("readyText", { n: level.placements })}</Typography>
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
                    </>
                  ) : (
                    <>
                      <Typography variant="h4" fontWeight={900} sx={{ mb: 1 }}>
                        🎉 {t("wonTitle")}
                      </Typography>
                      <Box sx={{ display: "flex", justifyContent: "center" }}>
                        <Stars count={stars} size={32} />
                      </Box>
                      <Typography sx={{ my: 1.5 }}>{t("summary", { mistakes, score })}</Typography>
                      <Stack direction="row" spacing={1} justifyContent="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
                        <Button variant="contained" startIcon={<IconRefresh size={18} />} onClick={start}>
                          {t("again")}
                        </Button>
                        {nextLevel ? (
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
                    </>
                  )}
                </Card>
              </Box>
            ) : null}
          </Box>

          <Box sx={{ px: 2, py: 1.25, minHeight: 52, display: "flex", alignItems: "center", bgcolor: message ? (message.good ? "#e8f5e9" : "#ffebee") : "#fafafa" }}>
            {message ? (
              <Typography key={message.text} fontWeight={800} sx={{ color: message.good ? "#2e7d32" : "#c62828", animation: `${popIn} .25s ease-out` }}>
                {message.good ? "✅" : "❌"} {message.text}
                {showAnswer ? ` ${t("showAnswer")}` : ""}
              </Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">
                👆 {t("tapHelp")}
              </Typography>
            )}
          </Box>

          {/* The levels and the leaderboard, in windows over the game. */}
          <CandyMapDialog tone="city" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { n: CITY_LEVELS.filter((item) => passedLevel(item.number)).length, total: CITY_LEVELS.length })}>
            <CandyLevelMap
              marker="house"
              levels={CITY_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: `${item.emoji} ${item.name}` }))}
              current={levelNumber - 1}
              unlocked={(index) => unlocked(index + 1)}
              stars={(index) => records[cityRecord(index + 1)]?.stars ?? 0}
              onPick={(index) => {
                pickLevel(index + 1);
                setMapOpen(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="city" tone="city" open={ranking} onClose={() => setRanking(false)} />
          {/* The pause menu: resume, choose another level or end this one (not completed). */}
          <GamePauseDialog
            open={paused}
            tone="city"
            onResume={() => setPaused(false)}
            onLevels={() => {
              pickLevel(levelNumber);
              setMapOpen(true);
            }}
            onQuit={() => pickLevel(levelNumber)}
          />
        </Card>
      </Grid>

      {/* Right: cheat sheet and built list (not in fullscreen). */}
      <Grid size={{ xs: 12, md: 4 }} sx={{ display: fullscreen ? "none" : undefined }}>
        <Stack spacing={2}>

          <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#f3fbfa" }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                🧭 {t("cheatTitle")}
              </Typography>
              {(Object.keys(CHEAT_KINDS) as (keyof typeof CHEAT_KINDS)[]).map((key) => {
                // The prepositions of this level stand out.
                const inLevel = CHEAT_KINDS[key].some((kind) => level.kinds.includes(kind));
                return (
                  <Typography key={key} variant="body2" sx={{ mb: 0.25, px: 0.75, py: 0.25, borderRadius: 1.5, fontWeight: inLevel ? 800 : 400, bgcolor: inLevel ? "rgba(31, 78, 95, .1)" : "transparent", opacity: inLevel ? 1 : 0.6 }}>
                    {t(`cheat.${key}`)}
                  </Typography>
                );
              })}
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                {t("cheatNote")}
              </Typography>
            </CardContent>
          </Card>

          <Card elevation={9} sx={{ borderRadius: 4 }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                🏗️ {t("builtTitle")}
              </Typography>
              {placed.length ? (
                <Stack spacing={0.75}>
                  {placed
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <Stack key={entry.building.id} direction="row" spacing={1} alignItems="flex-start">
                        <Box sx={{ fontSize: 20, lineHeight: 1.2 }}>{entry.building.emoji}</Box>
                        <Typography variant="body2">
                          {entry.text}
                          <Typography component="span" variant="caption" color="text.secondary" display="block">
                            {entry.tries === 1 ? t("firstTry") : t("tries", { n: entry.tries })}
                          </Typography>
                        </Typography>
                      </Stack>
                    ))}
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {t("builtEmpty")}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Stack>
      </Grid>
    </Grid>
    </Box>
  );
}
