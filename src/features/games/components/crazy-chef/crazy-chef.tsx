"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { IconArrowLeft, IconArrowRight, IconArrowsMaximize, IconArrowsMinimize, IconFlame, IconLock, IconMap, IconPlayerPause, IconPlayerPlay, IconRefresh, IconTrash, IconTrophy, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { CandyLevelMap, CandyMapDialog, useGameFullscreen } from "@/features/games/components/candy-words/candy-parts";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { freshGenerated, pickOne } from "@/features/games/components/fresh-picks";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { Stars } from "@/features/games/components/game-parts";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import {
  CHEF_LEVELS,
  DISHES,
  HEARTS,
  INGREDIENTS,
  chefRecord,
  chefStars,
  comparePlates,
  describePlate,
  ingredient,
  makeOrder,
  type ChefLevel,
  type Order,
  type Plate,
  type Station,
} from "@/features/games/data/crazy-chef";

/*
 * "El chef loco": a little food shop. Customers come in, wait in line and
 * order in Spanish at the counter. The student puts the ingredients in the
 * right station (frying pan, pot, blender or cutting board), cooks them
 * (with flames, bubbles or a spinning blender) and serves the dish before
 * the customer loses patience. 99 levels, A1 → C2.
 */

type Phase = "ready" | "order" | "cooking" | "result" | "won" | "lost";
type Result = { ok: boolean; missing: string; extra: string; timeUp: boolean; points: number };
type Served = { text: string; ok: boolean };

const now = () => Date.now();
const COOK_MS = 1700;
const CUSTOMER_FACES = ["🧑", "👩", "👨", "👵", "👴", "🧔", "👩‍🦱", "👨‍🦰", "👱‍♀️", "🧑‍🦳", "👧", "🧑‍💼", "👮", "👷", "👩‍🎓", "🧑‍🎨", "👨‍🌾", "👩‍⚕️"];
const SHIRTS = ["#e57373", "#64b5f6", "#81c784", "#ffb74d", "#ba68c8", "#4db6ac", "#f06292", "#a1887f", "#7986cb", "#fff176"];
const STATION_EMOJI: Record<Station, string> = { pan: "🍳", pot: "🍲", blender: "🥤", board: "🔪" };

/* ---------------------------------------------------------------- animations */
const walkIn = keyframes`
  0% { transform: translateX(-140%); }
  70% { transform: translateX(6%); }
  100% { transform: translateX(0); }
`;
const walkOut = keyframes`
  0% { transform: translateX(0); opacity: 1; }
  100% { transform: translateX(180%); opacity: 0; }
`;
const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
`;
const popIn = keyframes`
  0% { transform: scale(.3); opacity: 0; }
  70% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); }
`;
const flicker = keyframes`
  0%, 100% { transform: scaleY(1) translateY(0); opacity: .95; }
  50% { transform: scaleY(1.25) translateY(-2px); opacity: 1; }
`;
const panToss = keyframes`
  0%, 100% { transform: rotate(0) translateY(0); }
  25% { transform: rotate(-6deg) translateY(-4px); }
  50% { transform: rotate(3deg) translateY(0); }
  75% { transform: rotate(-4deg) translateY(-3px); }
`;
const hop = keyframes`
  0%, 100% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(-14px) rotate(25deg); }
`;
const bubble = keyframes`
  0% { transform: translateY(0) scale(.6); opacity: 0; }
  30% { opacity: 1; }
  100% { transform: translateY(-34px) scale(1.2); opacity: 0; }
`;
const spin = keyframes`
  from { transform: rotate(0); }
  to { transform: rotate(360deg); }
`;
const rattle = keyframes`
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-2px) rotate(-1deg); }
  75% { transform: translateX(2px) rotate(1deg); }
`;
const chop = keyframes`
  0%, 100% { transform: translateY(0) rotate(-20deg); }
  50% { transform: translateY(14px) rotate(-5deg); }
`;
const steamUp = keyframes`
  0% { transform: translateY(0) scale(.8); opacity: 0; }
  30% { opacity: .8; }
  100% { transform: translateY(-40px) scale(1.4); opacity: 0; }
`;
const coinUp = keyframes`
  0% { transform: translateY(0) scale(.6); opacity: 0; }
  20% { opacity: 1; transform: translateY(-6px) scale(1.2); }
  100% { transform: translateY(-50px) scale(1); opacity: 0; }
`;
const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(3px); }
`;

function newOrder(level: ChefLevel): Order {
  return freshGenerated(`chef.orders.${level.cefr}`, () => makeOrder(level), (order) => order.text);
}

export function CrazyChef() {
  const t = useTranslations("student.games.chef");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const [chosen, setChosen] = useState<number | null>(null);
  const firstOpen = CHEF_LEVELS.find((item) => !records[chefRecord(item.number)])?.number ?? CHEF_LEVELS.length;
  const levelNumber = chosen ?? firstOpen;
  const level = CHEF_LEVELS[levelNumber - 1]!;

  const [phase, setPhase] = useState<Phase>("ready");
  const [order, setOrder] = useState<Order | null>(null);
  const [plate, setPlate] = useState<Plate>({});
  const [count, setCount] = useState(0);
  const [queue, setQueue] = useState<string[]>([]);
  const [hearts, setHearts] = useState(HEARTS);
  const [served, setServed] = useState<Served[]>([]);
  const [score, setScore] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [timeLeft, setTimeLeft] = useState(level.patience);
  const [result, setResult] = useState<Result | null>(null);
  const [lastAdded, setLastAdded] = useState<{ id: string; n: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  /** The pause menu: the customer's patience stops (`pausedAt` is when it opened). */
  const [paused, setPaused] = useState(false);
  const [pausedAt, setPausedAt] = useState(0);
  /** Changes when a shift starts or is left: the waits of the old one do nothing. */
  const round = useRef(0);
  const [ranking, setRanking] = useState(false);
  const { holder, fullscreen, toggleFullscreen } = useGameFullscreen();
  const sounds = useRef<CandySounds | null>(null);

  useEffect(() => () => sounds.current?.close(), []);
  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };

  const callCustomer = () => {
    setOrder(newOrder(level));
    setPlate({});
    setResult(null);
    setLeaving(false);
    setStartedAt(now());
    setTimeLeft(level.patience);
    setPhase("order");
  };

  const start = () => {
    round.current++;
    setPaused(false);
    setChosen(level.number);
    setCount(0);
    setHearts(HEARTS);
    setServed([]);
    setScore(0);
    setQueue(Array.from({ length: level.orders }, () => pickOne(CUSTOMER_FACES)));
    sfx()?.start();
    callCustomer();
  };

  const add = (id: string) => {
    if (phase !== "order") return;
    setPlate((value) => ({ ...value, [id]: (value[id] ?? 0) + 1 }));
    setLastAdded((value) => ({ id, n: (value?.n ?? 0) + 1 }));
    sfx()?.swap();
  };

  /** Tapping an ingredient in the station takes one out (its id is in data-id). */
  const takeOut = (event: MouseEvent<HTMLElement>) => {
    const id = event.currentTarget.dataset.id;
    if (phase !== "order" || !id) return;
    setPlate((value) => {
      const next = { ...value, [id]: (value[id] ?? 0) - 1 };
      if (next[id]! <= 0) delete next[id];
      return next;
    });
    sfx()?.nope();
  };

  const judge = (timeUp: boolean, left: number) => {
    if (!order) return;
    const compared = comparePlates(plate, order.plate);
    const ok = compared.ok && !timeUp;
    const points = ok ? 100 + Math.round(left) * 3 : 0;
    setResult({ ...compared, ok, timeUp, points });
    setServed((list) => [...list, { text: order.text, ok }]);
    setScore((value) => value + points);
    if (!ok) setHearts((value) => value - 1);
    setCount((value) => value + 1);
    setPhase("result");
    if (ok) sfx()?.fill();
    else sfx()?.wrong();
  };

  /** Cook: the station works for a moment, then the dish goes to the customer. */
  const cook = () => {
    if (phase !== "order" || !order) return;
    const left = timeLeft;
    setPhase("cooking");
    sfx()?.special();
    const mine = round.current;
    window.setTimeout(() => sfx()?.pop(2), COOK_MS * 0.45);
    window.setTimeout(() => {
      if (round.current === mine) judge(false, left);
    }, COOK_MS);
  };

  const next = () => {
    if (hearts <= 0) {
      setPhase("lost");
      sfx()?.lose();
      return;
    }
    if (count >= level.orders) {
      setPhase("won");
      sfx()?.win();
      return;
    }
    setLeaving(true);
    const mine = round.current;
    window.setTimeout(() => {
      if (round.current === mine) callCustomer();
    }, 450);
  };

  // The customer's patience (it stops while the food is cooking, and in the pause menu).
  useEffect(() => {
    if (phase !== "order" || paused) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, level.patience - (now() - startedAt) / 1000);
      setTimeLeft(left);
      if (left <= 0) judge(true, 0);
    }, 200);
    return () => window.clearInterval(timer);
  });

  const good = served.filter((item) => item.ok).length;
  const stars = chefStars(good, level.orders);
  useEffect(() => {
    if (phase === "won") saveGameRecord(chefRecord(levelNumber), stars, score);
  }, [phase, levelNumber, stars, score]);

  const pickLevel = (number: number) => {
    round.current++;
    setPaused(false);
    setChosen(number);
    setPhase("ready");
    setOrder(null);
    setServed([]);
  };

  const unlocked = (number: number) => number === 1 || Boolean(records[chefRecord(number - 1)]) || CHEF_LEVELS[number - 2]?.cefr !== CHEF_LEVELS[number - 1]?.cefr;
  const inShift = phase === "order" || phase === "cooking" || phase === "result";
  const pause = () => {
    setPausedAt(now());
    setPaused(true);
  };
  const resume = () => {
    // The time in the pause menu doesn't count against the customer's patience.
    setStartedAt((value) => value + (now() - pausedAt));
    setPaused(false);
  };
  const nextLevel = CHEF_LEVELS[levelNumber];
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.12)", "&:hover": { bgcolor: "rgba(255,255,255,.22)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.4)" } } as const;
  const patience = timeLeft / level.patience;
  const mood = phase === "result" ? (result?.ok ? "😋" : "😡") : phase === "cooking" ? "🤤" : patience > 0.6 ? "🙂" : patience > 0.3 ? "😐" : "😠";
  const plateItems = Object.entries(plate).filter(([, n]) => n > 0);
  const station: Station = order?.station ?? "board";
  const cooking = phase === "cooking";
  const face = queue[count] ?? queue[queue.length - 1] ?? "🧑";
  const shirt = SHIRTS[(count * 3 + levelNumber) % SHIRTS.length]!;
  const waiting = queue.slice(count + 1, count + 3);
  const dishEmoji = order?.dish?.emoji ?? "🛍️";
  const items = (
    <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: 0.25, width: "100%", height: "100%" }}>
      {plateItems.map(([id, n]) => (
        <ButtonBase
          key={`${id}-${lastAdded?.id === id ? lastAdded.n : 0}`}
          data-id={id}
          onClick={takeOut}
          disabled={phase !== "order"}
          aria-label={t("removeOne", { name: ingredient(id).one })}
          sx={{ position: "relative", fontSize: 22, lineHeight: 1, borderRadius: 1.5, p: 0.1, animation: cooking ? `${hop} .45s ease-in-out infinite` : lastAdded?.id === id ? `${popIn} .25s ease-out` : undefined }}
        >
          {ingredient(id).emoji}
          {n > 1 ? (
            <Box component="span" sx={{ position: "absolute", right: -6, bottom: -4, minWidth: 16, height: 16, px: 0.3, borderRadius: 8, bgcolor: "#b23a2e", color: "#fff", fontSize: 10, fontWeight: 900, display: "grid", placeItems: "center" }}>
              {n}
            </Box>
          ) : null}
        </ButtonBase>
      ))}
    </Box>
  );

  return (
    <Box ref={holder} sx={fullscreen ? { bgcolor: "#2b1b17", height: "100vh", overflow: "auto" } : undefined}>
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the shop. */}
      <Grid size={{ xs: 12, md: fullscreen ? 12 : 8 }}>
        <Card elevation={9} sx={{ borderRadius: 4, overflow: "hidden", position: "relative", ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", bgcolor: "#4e342e" } : {}) }}>
          {/* Top bar. */}
          {/* Above the screens (z-index), so the levels and the leaderboard can always be opened. */}
          <Box sx={{ position: "relative", zIndex: 7, px: 2, py: 1, bgcolor: "#3e2723", color: "#fff", display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Typography fontWeight={900} sx={{ flexGrow: 1 }}>
              {level.emoji} {t("levelTitle", { n: level.number, cefr: level.cefr })} · {level.name}
            </Typography>
            {inShift ? (
              <>
                <Typography variant="body2" fontWeight={800}>
                  🧾 {t("orderCount", { n: Math.min(count + (phase === "result" ? 0 : 1), level.orders), total: level.orders })}
                </Typography>
                <Typography variant="body2" sx={{ letterSpacing: 1 }}>
                  {Array.from({ length: HEARTS }, (_, i) => (i < hearts ? "❤️" : "🤍")).join("")}
                </Typography>
                <Typography variant="body2" fontWeight={800}>
                  🪙 {score}
                </Typography>
              </>
            ) : null}
            <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
              {t("ranking")}
            </Button>
            {inShift ? (
              <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={pause} sx={barButton}>
                {tp("pause")}
              </Button>
            ) : null}
            <Tooltip title={inShift ? tp("locked") : ""}>
              <span>
                <Button size="small" startIcon={inShift ? <IconLock size={17} /> : <IconMap size={17} />} disabled={inShift} onClick={() => setMapOpen(true)} sx={barButton}>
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

          {/* The awning and the sign of the shop. */}
          <Box sx={{ position: "relative", height: 44, background: "repeating-linear-gradient(90deg, #d32f2f 0 36px, #fff 36px 72px)", boxShadow: "0 4px 0 rgba(0,0,0,.15)", zIndex: 2 }}>
            <Box sx={{ position: "absolute", left: 0, right: 0, bottom: -12, height: 14, background: "radial-gradient(circle at 18px 0, #d32f2f 17px, transparent 18px) 0 0 / 72px 14px, radial-gradient(circle at 54px 0, #fff 17px, transparent 18px) 0 0 / 72px 14px" }} />
            <Box sx={{ position: "absolute", left: "50%", top: 6, transform: "translateX(-50%)", px: 2, py: 0.25, bgcolor: "#3e2723", color: "#ffe082", fontWeight: 900, fontSize: { xs: 13, sm: 16 }, whiteSpace: "nowrap", border: "2px solid #ffca28", borderRadius: 0, fontFamily: '"Segoe Print", "Comic Sans MS", cursive' }}>
              🍳 {t("shopName")}
            </Box>
          </Box>

          {/* Dining side: the customers in line and the counter. */}
          <Box sx={{ position: "relative", height: 210, background: "linear-gradient(180deg, #fff3e0 0%, #ffe0b2 100%)", overflow: "hidden" }}>
            {/* Window with the street. */}
            <Box sx={{ position: "absolute", right: 18, top: 22, width: 120, height: 80, border: "6px solid #8d6e63", background: "linear-gradient(180deg, #81d4fa 0%, #b3e5fc 60%, #a5d6a7 60%)", display: { xs: "none", sm: "block" } }}>
              <Box sx={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 4, bgcolor: "#8d6e63" }} />
              <Box sx={{ position: "absolute", left: 10, top: 8, fontSize: 18 }}>☁️</Box>
              <Box sx={{ position: "absolute", right: 8, bottom: 4, fontSize: 18 }}>🌳</Box>
            </Box>
            {/* Menu board on the wall. */}
            <Box sx={{ position: "absolute", left: 16, top: 16, px: 1.25, py: 0.75, bgcolor: "#263238", color: "#fff", border: "4px solid #8d6e63", fontFamily: '"Segoe Print", "Comic Sans MS", cursive', fontSize: 11, lineHeight: 1.35, display: { xs: "none", sm: "block" } }}>
              <Box sx={{ fontWeight: 900, color: "#ffe082" }}>{t("menu")}</Box>
              {DISHES.slice(0, 4).map((dish) => (
                <Box key={dish.id}>
                  {dish.emoji} {dish.one}
                </Box>
              ))}
            </Box>

            {/* Waiting customers. */}
            {inShift
              ? waiting.map((emoji, index) => (
                  <Box key={`${count}-${index}`} sx={{ position: "absolute", bottom: 46, left: `${24 - index * 12}%`, opacity: 0.75 - index * 0.2, transform: `scale(${0.72 - index * 0.08})`, transformOrigin: "bottom center", animation: `${popIn} .4s ease-out`, display: { xs: "none", sm: "block" } }}>
                    <Person face={emoji} shirt={SHIRTS[(count + index + 4) % SHIRTS.length]!} mood="🙂" />
                  </Box>
                ))
              : null}

            {/* The customer at the counter, with the order. */}
            {inShift && order ? (
              <Box key={`customer-${count}-${order.text}`} sx={{ position: "absolute", bottom: 40, left: { xs: "4%", sm: "34%" }, display: "flex", alignItems: "flex-end", gap: 1.25, animation: leaving ? `${walkOut} .45s ease-in forwards` : `${walkIn} .6s ease-out` }}>
                <Box sx={{ animation: `${bob} 1.6s ease-in-out infinite` }}>
                  <Person face={face} shirt={shirt} mood={mood} angry={phase === "result" && !result?.ok} />
                </Box>
                <Box sx={{ position: "relative", mb: 6, width: { xs: 230, sm: 270 }, bgcolor: "#fffdf5", p: 1.25, boxShadow: "0 6px 16px rgba(0,0,0,.2)", border: "1px dashed #d7ccc8", "&::before": { content: '""', position: "absolute", left: -10, bottom: 18, borderWidth: "8px 10px 8px 0", borderStyle: "solid", borderColor: "transparent #fffdf5 transparent transparent" } }}>
                  <Typography variant="caption" fontWeight={900} color="text.secondary">
                    🧾 {t("order")} · {STATION_EMOJI[station]} {t(`station.${station}`)}
                  </Typography>
                  <Typography sx={{ fontSize: { xs: 14, sm: 15.5 }, fontWeight: 800, color: "#3b2a10", lineHeight: 1.3 }}>{order.text}</Typography>
                  {phase === "order" ? (
                    <LinearProgress
                      variant="determinate"
                      value={patience * 100}
                      sx={{ mt: 0.75, height: 6, bgcolor: "#eee", "& .MuiLinearProgress-bar": { bgcolor: patience > 0.6 ? "#43a047" : patience > 0.3 ? "#fbc02d" : "#e53935", transition: "transform .2s linear" } }}
                    />
                  ) : null}
                </Box>
                {phase === "result" && result?.ok ? (
                  <Box sx={{ position: "absolute", left: 20, top: -10, fontWeight: 900, color: "#f9a825", fontSize: 22, textShadow: "0 2px 0 #5d4037", animation: `${coinUp} 1.2s ease-out forwards` }}>+{result.points} 🪙</Box>
                ) : null}
              </Box>
            ) : null}

            {/* The counter. */}
            <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 44, background: "linear-gradient(180deg, #a1887f 0 10px, #6d4c41 10px)", boxShadow: "0 -3px 0 #d7ccc8 inset" }}>
              {phase === "result" && result?.ok ? (
                <Box sx={{ position: "absolute", left: { xs: "10%", sm: "40%" }, top: -30, fontSize: 40, animation: `${popIn} .4s ease-out` }}>{dishEmoji}</Box>
              ) : null}
            </Box>

          </Box>

          <Box>
          {/* Kitchen side: the stations. */}
          <Box sx={{ position: "relative", px: { xs: 1, sm: 2 }, pt: 2, pb: 1.5, backgroundColor: "#dfe6ea", backgroundImage: "linear-gradient(rgba(255,255,255,.7) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,.7) 2px, transparent 2px)", backgroundSize: "28px 28px" }}>
            <Stack direction="row" spacing={{ xs: 1, sm: 2 }} alignItems="flex-end" justifyContent="center">
              {/* Stove with the pan and the pot. */}
              <Box sx={{ position: "relative", width: { xs: 170, sm: 230 }, height: 130, bgcolor: "#37474f", boxShadow: "inset 0 -6px 0 #263238, 0 6px 12px rgba(0,0,0,.25)", border: "3px solid", borderColor: inShift && (station === "pan" || station === "pot") ? "#ffca28" : "transparent" }}>
                <Typography sx={{ position: "absolute", left: 8, top: 4, color: "#b0bec5", fontSize: 10, fontWeight: 900, letterSpacing: 1 }}>{t("stove")}</Typography>
                {(["pan", "pot"] as const).map((item, index) => {
                  const active = inShift && station === item;
                  const fire = active && cooking;
                  return (
                    <Box key={item} sx={{ position: "absolute", left: `${6 + index * 48}%`, top: 22, width: "44%", height: 90, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
                      {/* Burner and flames. */}
                      <Box sx={{ position: "absolute", bottom: 4, width: "80%", height: 14, borderRadius: "50%", bgcolor: "#212121", border: "3px solid #546e7a" }} />
                      {fire ? (
                        <Stack direction="row" spacing={0.25} sx={{ position: "absolute", bottom: 8, color: "#ff7043" }}>
                          {[0, 1, 2].map((n) => (
                            <Box key={n} sx={{ animation: `${flicker} .25s ${n * 0.08}s ease-in-out infinite`, display: "flex" }}>
                              <IconFlame size={18} fill="#ffb300" />
                            </Box>
                          ))}
                        </Stack>
                      ) : null}
                      {item === "pan" ? (
                        <Box sx={{ position: "relative", mb: 2, width: "86%", height: 52, animation: fire ? `${panToss} .5s ease-in-out infinite` : undefined, transformOrigin: "80% 50%" }}>
                          <Box sx={{ position: "absolute", right: -26, top: 20, width: 34, height: 9, borderRadius: 4, bgcolor: "#5d4037" }} />
                          <Box sx={{ position: "absolute", inset: 0, borderRadius: "50%", bgcolor: "#212121", border: "4px solid #424242", boxShadow: "inset 0 4px 8px rgba(0,0,0,.6)", overflow: "hidden", p: 0.5 }}>{active ? items : null}</Box>
                        </Box>
                      ) : (
                        <Box sx={{ position: "relative", mb: 2, width: "80%", height: 60 }}>
                          <Box sx={{ position: "absolute", left: -8, right: -8, top: 10, height: 8, borderRadius: 4, bgcolor: "#90a4ae" }} />
                          <Box sx={{ position: "absolute", inset: 0, borderRadius: "8px 8px 14px 14px", background: "linear-gradient(90deg, #b0bec5, #eceff1 40%, #90a4ae)", border: "3px solid #78909c", overflow: "hidden", p: 0.5, pt: 1 }}>
                            {active ? <Box sx={{ position: "absolute", inset: 4, top: 8, borderRadius: 2, bgcolor: cooking ? "rgba(255, 183, 77, .55)" : "rgba(129, 212, 250, .45)", transition: "background-color .5s" }} /> : null}
                            <Box sx={{ position: "relative", height: "100%" }}>{active ? items : null}</Box>
                          </Box>
                          {fire
                            ? [0, 1, 2, 3].map((n) => (
                                <Box key={n} sx={{ position: "absolute", left: `${15 + n * 22}%`, top: -6, width: 10, height: 10, borderRadius: "50%", border: "2px solid #fff", animation: `${bubble} .8s ${n * 0.2}s ease-out infinite` }} />
                              ))
                            : null}
                        </Box>
                      )}
                      {fire
                        ? [0, 1].map((n) => (
                            <Box key={n} sx={{ position: "absolute", top: -14, left: `${30 + n * 30}%`, fontSize: 18, animation: `${steamUp} 1s ${n * 0.35}s ease-out infinite` }}>
                              💨
                            </Box>
                          ))
                        : null}
                    </Box>
                  );
                })}
                {/* Knobs. */}
                <Stack direction="row" spacing={1} sx={{ position: "absolute", bottom: 4, left: "50%", transform: "translateX(-50%)" }}>
                  {[0, 1, 2, 3].map((n) => (
                    <Box key={n} sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "#cfd8dc" }} />
                  ))}
                </Stack>
              </Box>

              {/* Blender. */}
              <StationBox active={inShift && station === "blender"} label={t("station.blender")}>
                <Box sx={{ position: "relative", width: 62, height: 110, animation: cooking && station === "blender" ? `${rattle} .12s linear infinite` : undefined }}>
                  <Box sx={{ position: "absolute", left: 6, right: 6, top: 0, height: 10, borderRadius: 2, bgcolor: "#455a64" }} />
                  <Box sx={{ position: "absolute", left: 4, right: 4, top: 8, height: 70, borderRadius: "4px 4px 12px 12px", bgcolor: "rgba(225, 245, 254, .65)", border: "3px solid #90caf9", overflow: "hidden", p: 0.25 }}>
                    {inShift && station === "blender" ? (
                      cooking ? (
                        <Box sx={{ width: "100%", height: "100%", borderRadius: "50%", background: "conic-gradient(#ff8a80, #ffd180, #ccff90, #ff8a80)", animation: `${spin} .3s linear infinite`, opacity: 0.85 }} />
                      ) : (
                        items
                      )
                    ) : null}
                  </Box>
                  <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 30, borderRadius: "6px 6px 4px 4px", bgcolor: "#d32f2f", display: "grid", placeItems: "center" }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: cooking && station === "blender" ? "#76ff03" : "#ffcdd2" }} />
                  </Box>
                </Box>
              </StationBox>

              {/* Cutting board. */}
              <StationBox active={inShift && station === "board"} label={t("station.board")}>
                <Box sx={{ position: "relative", width: { xs: 96, sm: 130 }, height: 80, background: "linear-gradient(180deg, #d7a86e, #b8834a)", border: "3px solid #8d5a2b", boxShadow: "0 5px 0 #6d4321", p: 0.75 }}>
                  {inShift && station === "board" ? items : null}
                  <Box sx={{ position: "absolute", right: -6, top: -22, fontSize: 30, transformOrigin: "80% 80%", animation: cooking && station === "board" ? `${chop} .22s ease-in-out infinite` : undefined }}>🔪</Box>
                </Box>
              </StationBox>
            </Stack>

            {/* Actions. */}
            <Stack direction="row" spacing={1} justifyContent="center" alignItems="center" sx={{ mt: 1.5, minHeight: 40 }}>
              {phase === "order" ? (
                <>
                  <Button size="small" variant="outlined" color="inherit" startIcon={<IconTrash size={16} />} onClick={() => setPlate({})} disabled={!plateItems.length} sx={{ borderRadius: 0 }}>
                    {t("clear")}
                  </Button>
                  <Button variant="contained" color="error" onClick={cook} disabled={!plateItems.length} sx={{ fontWeight: 900, px: 3, borderRadius: 0 }}>
                    {STATION_EMOJI[station]} {t(`cook.${station}`)}
                  </Button>
                </>
              ) : null}
              {cooking ? (
                <Typography fontWeight={900} sx={{ color: "#bf360c", animation: `${bob} .5s ease-in-out infinite` }}>
                  {t(`cooking.${station}`)}
                </Typography>
              ) : null}
            </Stack>

          </Box>

          {/* The pantry shelves. */}
          <Box sx={{ p: { xs: 1.25, sm: 2 }, bgcolor: "#5d4037" }}>
            <Typography variant="caption" fontWeight={900} sx={{ color: "#ffe0b2", letterSpacing: 1, display: "block", mb: 1 }}>
              🧺 {t("pantry")} {level.labels ? "" : `· ${t("noLabels")}`}
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(6, 1fr)", sm: "repeat(11, 1fr)" }, gap: 0.75 }}>
              {INGREDIENTS.map((item) => (
                <ButtonBase
                  key={item.id}
                  onClick={() => add(item.id)}
                  disabled={phase !== "order"}
                  aria-label={item.one}
                  sx={{ flexDirection: "column", py: 0.75, borderRadius: 0, bgcolor: "#fff8ee", boxShadow: "0 3px 0 rgba(0,0,0,.3)", transition: "transform .08s", "&:hover:not(:disabled)": { transform: "translateY(-2px)", bgcolor: "#fff" }, "&:active": { transform: "translateY(2px)", boxShadow: "0 1px 0 rgba(0,0,0,.3)" }, "&.Mui-disabled": { opacity: 0.55 } }}
                >
                  <Box sx={{ fontSize: { xs: 24, sm: 26 }, lineHeight: 1 }}>{item.emoji}</Box>
                  {level.labels ? (
                    <Typography sx={{ fontSize: 10.5, fontWeight: 800, color: "#4e342e", mt: 0.25, lineHeight: 1.1 }} noWrap>
                      {item.one}
                    </Typography>
                  ) : null}
                </ButtonBase>
              ))}
            </Box>
          </Box>
          </Box>
          {/* The result of a plate and the end of the shift: modals in the middle of the game. */}
          {phase === "result" && result && order ? (
            <Box sx={{ position: "absolute", inset: 0, zIndex: 6, display: "grid", placeItems: "center", p: 2, bgcolor: "rgba(38, 50, 56, .45)" }}>
              <Card role="dialog" aria-modal="true" sx={{ width: "100%", maxWidth: 440, p: 2.5, borderRadius: 0, textAlign: "center", border: "3px solid", borderColor: result.ok ? "#81c784" : "#e57373", animation: result.ok ? `${popIn} .3s ease-out` : `${shake} .45s ease-in-out` }}>
                  <Box sx={{ fontSize: 44, lineHeight: 1, mb: 0.5 }}>{result.ok ? dishEmoji : result.timeUp ? "⏰" : "😡"}</Box>
                  <Typography variant="h6" fontWeight={900} sx={{ color: result.ok ? "#2e7d32" : "#c62828" }}>
                    {result.ok ? t("delicious", { points: result.points }) : result.timeUp ? t("tooSlow") : t("wrongPlate")}
                  </Typography>
                  {!result.ok ? (
                    <Box sx={{ mt: 1, textAlign: "left", display: "inline-block" }}>
                      {result.missing ? <Typography variant="body2">➕ {t("missing", { list: result.missing })}</Typography> : null}
                      {result.extra ? <Typography variant="body2">➖ {t("extra", { list: result.extra })}</Typography> : null}
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        ✅ {t("rightPlate", { list: describePlate(order.plate) })}
                      </Typography>
                    </Box>
                  ) : null}
                  <Box sx={{ mt: 1.5 }}>
                    <Button autoFocus variant="contained" color={result.ok ? "success" : "error"} endIcon={<IconArrowRight size={18} />} onClick={next}>
                      {hearts <= 0 || count >= level.orders ? t("endShift") : t("nextCustomer")}
                    </Button>
                  </Box>
                </Card>
            </Box>
          ) : null}
          {phase === "won" || phase === "lost" ? (
            <Box sx={{ position: "absolute", inset: 0, zIndex: 6, display: "grid", placeItems: "center", p: 2, bgcolor: "rgba(62, 39, 35, .45)" }}>
              <Card role="dialog" aria-modal="true" sx={{ width: "100%", maxWidth: 440, p: 3, borderRadius: 0, textAlign: "center", animation: `${popIn} .3s ease-out` }}>
          <>
                      <Typography variant="h5" fontWeight={900}>
                        {phase === "won" ? `🏆 ${t("wonTitle")}` : `🔥 ${t("lostTitle")}`}
                      </Typography>
                      {phase === "won" ? (
                        <Box sx={{ display: "flex", justifyContent: "center", my: 0.5 }}>
                          <Stars count={stars} size={30} />
                        </Box>
                      ) : null}
                      <Typography variant="body2" sx={{ my: 0.75 }}>
                        {t("summary", { good, total: served.length, score })}
                      </Typography>
                      <Stack direction="row" spacing={1} justifyContent="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
                        {phase === "won" && nextLevel ? (
                          <Button variant="contained" color="error" endIcon={<IconArrowRight size={18} />} onClick={() => pickLevel(nextLevel.number)}>
                            {t("nextLevel", { level: nextLevel.number })}
                          </Button>
                        ) : null}
                        <Button variant={phase === "won" ? "outlined" : "contained"} color="error" startIcon={<IconRefresh size={18} />} onClick={start}>
                          {t("again")}
                        </Button>
                        <Button variant="outlined" color="error" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)}>
                          {tp("chooseLevel")}
                        </Button>
                        <Button component={Link} href="/games/vocabulary" startIcon={<IconArrowLeft size={18} />}>
                          {t("backToGames")}
                        </Button>
                      </Stack>
                    </>
</Card>
            </Box>
          ) : null}
          {/* Before the shift: centered over the whole shop. */}
          {phase === "ready" ? (
            <Box sx={{ position: "absolute", inset: 0, zIndex: 6, display: "grid", placeItems: "center", p: 2, bgcolor: "rgba(62, 39, 35, .4)" }}>
              <Card sx={{ px: 3, py: 2.5, borderRadius: 0, maxWidth: 480, textAlign: "center", animation: `${popIn} .3s ease-out` }}>
                <>
                      <Typography variant="h6" fontWeight={900}>
                        👨‍🍳 {t("readyTitle")}
                      </Typography>
                      <Typography variant="body2" sx={{ my: 0.75 }}>
                        {t("readyText", { n: level.orders, hearts: HEARTS })}
                      </Typography>
                      <Button variant="contained" color="error" startIcon={<IconPlayerPlay size={20} />} onClick={start}>
                        {t("start")}
                      </Button>
                    </>
              </Card>
            </Box>
          ) : null}

          {/* The levels and the leaderboard, in windows over the shop. */}
          <CandyMapDialog tone="chef" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { n: CHEF_LEVELS.filter((item) => records[chefRecord(item.number)]).length, total: CHEF_LEVELS.length })}>
            <CandyLevelMap
              marker="plate"
              levels={CHEF_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: `${item.emoji} ${item.name}` }))}
              current={levelNumber - 1}
              unlocked={(index) => unlocked(index + 1)}
              stars={(index) => records[chefRecord(index + 1)]?.stars ?? 0}
              onPick={(index) => {
                pickLevel(index + 1);
                setMapOpen(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="chef" tone="chef" open={ranking} onClose={() => setRanking(false)} />
          {/* The pause menu: resume, choose another level or end the shift (not passed). */}
          <GamePauseDialog
            open={paused}
            tone="chef"
            onResume={resume}
            onLevels={() => {
              pickLevel(levelNumber);
              setMapOpen(true);
            }}
            onQuit={() => pickLevel(levelNumber)}
          />
        </Card>
      </Grid>

      {/* Right: menu, tickets and rules (not in fullscreen). */}
      <Grid size={{ xs: 12, md: 4 }} sx={{ display: fullscreen ? "none" : undefined }}>
        <Stack spacing={2}>

          {level.menu ? (
            <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#1f2a24", color: "#f5f0e1" }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 1, fontFamily: '"Segoe Print", "Comic Sans MS", cursive' }}>
                  📋 {t("menu")}
                </Typography>
                <Stack spacing={0.6}>
                  {DISHES.map((dish) => (
                    <Box key={dish.id}>
                      <Typography variant="body2" fontWeight={900} sx={{ fontFamily: '"Segoe Print", "Comic Sans MS", cursive' }}>
                        {dish.emoji} {dish.one}{" "}
                        <Box component="span" sx={{ opacity: 0.7, fontSize: 12 }}>
                          · {STATION_EMOJI[dish.station]}
                        </Box>
                      </Typography>
                      <Typography variant="body2" sx={{ letterSpacing: 1 }}>
                        {Object.entries(dish.recipe)
                          .map(([id, n]) => ingredient(id).emoji.repeat(n))
                          .join(" ")}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          ) : null}

          <Card elevation={9} sx={{ borderRadius: 4 }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                🧾 {t("ticketsTitle")}
              </Typography>
              {served.length ? (
                <Stack spacing={0.75}>
                  {served
                    .slice()
                    .reverse()
                    .map((entry, index) => (
                      <Typography key={index} variant="body2">
                        {entry.ok ? "✅" : "❌"} {entry.text}
                      </Typography>
                    ))}
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {t("ticketsEmpty")}
                </Typography>
              )}
            </CardContent>
          </Card>

          <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#fff8f6" }}>
            <CardContent sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                📜 {t("rulesTitle")}
              </Typography>
              <Typography variant="body2">👆 {t("ruleTap")}</Typography>
              <Typography variant="body2">🔥 {t("ruleCook")}</Typography>
              <Typography variant="body2">❤️ {t("ruleHearts", { n: HEARTS })}</Typography>
              <Typography variant="body2">⏱️ {t("ruleTime")}</Typography>
            </CardContent>
          </Card>
        </Stack>
      </Grid>
    </Grid>
    </Box>
  );
}

/** A customer: face, shirt and a mood bubble. */
function Person({ face, shirt, mood, angry }: { face: string; shirt: string; mood: string; angry?: boolean }) {
  return (
    <Box sx={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", animation: angry ? `${shake} .45s ease-in-out` : undefined }}>
      <Box sx={{ position: "absolute", right: -14, top: -6, fontSize: 20, bgcolor: "#fff", borderRadius: "50%", width: 30, height: 30, display: "grid", placeItems: "center", boxShadow: "0 2px 6px rgba(0,0,0,.2)", zIndex: 2 }}>{mood}</Box>
      <Box sx={{ fontSize: 50, lineHeight: 1, zIndex: 1 }}>{face}</Box>
      <Box sx={{ mt: -0.75, width: 64, height: 58, borderRadius: "28px 28px 8px 8px", bgcolor: shirt, boxShadow: "inset 0 -6px 0 rgba(0,0,0,.12)", position: "relative" }}>
        <Box sx={{ position: "absolute", left: "50%", top: 0, transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderTop: "12px solid #fff" }} />
      </Box>
    </Box>
  );
}

/** A kitchen station on the counter (highlighted when the order uses it). */
function StationBox({ active, label, children }: { active: boolean; label: string; children: ReactNode }) {
  return (
    <Box sx={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", p: 0.75, pt: 2, border: "3px solid", borderColor: active ? "#ffca28" : "transparent", bgcolor: active ? "rgba(255, 236, 179, .55)" : "transparent", transition: "all .3s" }}>
      <Typography sx={{ position: "absolute", top: 1, fontSize: 10, fontWeight: 900, color: "#546e7a", letterSpacing: 1 }}>{label.toUpperCase()}</Typography>
      {children}
    </Box>
  );
}
