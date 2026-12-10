"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import {
  IconArrowLeft,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconCheck,
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconLock,
  IconMap,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconPokeball,
  IconRefresh,
  IconShoppingBag,
  IconSwords,
  IconTrophy,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { buyStoreItemAction, getGameProfileAction } from "@/features/games/actions";
import { CEFR_COLORS, CandyLevelMap, CandyMapDialog, remember, useGameFullscreen, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { createCandySounds, type CandySounds } from "@/features/games/components/candy-words/candy-sounds";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { Stars } from "@/features/games/components/game-parts";
import { COIN_EVENT, saveGameRecord, useGameRecords, type CoinEvent } from "@/features/games/components/use-game-records";
import { CREATURES, RARITY_BONUS, RARITY_COLOR, STARTER_ID, creatureItemId, findCreature, type Creature } from "@/features/games/data/duel-creatures";
import type { GameProfile } from "@/features/games/data/store-items";
import {
  DUEL_LEVELS,
  DUEL_PER_BAND,
  WORD_BANK,
  duelLevelRecord,
  duelRecord,
  duelStars,
  effectiveness,
  judgeAnswer,
  shuffled,
  type DuelCategory,
  type DuelItem,
  type Element,
  type Hit,
} from "@/features/games/data/word-duel";

/*
 * "Duelo de palabras": a turn-based battle. 102 levels (17 per CEFR band),
 * each with its own rival; the student fights with a creature from their
 * collection (more are bought with the coins won in the games). Each turn: pick a move; the
 * move asks for a Spanish word (picture, definition, opposite, verb form or
 * sentence with a blank) against the clock. Right = full damage (critical
 * when fast, more with a streak), almost right = half, wrong = miss. Then
 * the rival attacks. Words come at random from the level's bank.
 */

type Phase = "ready" | "menu" | "question" | "busy" | "won" | "lost";
type MoveId = DuelCategory | "heal";
type Log = { item: DuelItem; hit: Hit; answer: string; typed: string };
type Fx = { id: number; who: "player" | "rival"; kind: "hit" | "lunge" | "heal" | "faint" | "miss"; text?: string; emoji?: string };

const ELEMENT_EMOJI: Record<Element, string> = { fuego: "🔥", agua: "💧", planta: "🍃" };
const ELEMENT_COLOR: Record<Element, string> = { fuego: "#ff7043", agua: "#42a5f5", planta: "#66bb6a" };
const SCENES: Record<Element, string> = {
  fuego: "linear-gradient(180deg, #ffcf9e 0%, #ffe8c8 45%, #d9b48a 46%, #c99a6b 100%)",
  agua: "linear-gradient(180deg, #a8e0ff 0%, #dff4ff 45%, #8fd0c8 46%, #6fb8a8 100%)",
  planta: "linear-gradient(180deg, #c5f0b0 0%, #eaffdf 45%, #9ccf7a 46%, #7cb85a 100%)",
};
const MOVES: { id: MoveId; power: number; pp: number }[] = [
  { id: "vocab", power: 20, pp: 99 },
  { id: "verbs", power: 26, pp: 99 },
  { id: "phrases", power: 32, pp: 5 },
  { id: "heal", power: 0, pp: 2 },
];

const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
`;
const hitFlash = keyframes`
  0%, 100% { opacity: 1; transform: translateX(0); }
  15% { opacity: .2; transform: translateX(-8px); }
  30% { opacity: 1; transform: translateX(8px); }
  45% { opacity: .2; transform: translateX(-6px); }
  60% { opacity: 1; transform: translateX(4px); }
`;
const lungeRight = keyframes`
  0%, 100% { transform: translate(0, 0); }
  40% { transform: translate(40px, -18px); }
`;
const lungeLeft = keyframes`
  0%, 100% { transform: translate(0, 0); }
  40% { transform: translate(-40px, 18px); }
`;
const faint = keyframes`
  to { transform: translateY(60px) scale(.6); opacity: 0; }
`;
const healGlow = keyframes`
  0%, 100% { filter: drop-shadow(0 0 0 rgba(120, 255, 160, 0)); }
  50% { filter: drop-shadow(0 0 18px rgba(120, 255, 160, .95)); }
`;
const flyRight = keyframes`
  from { transform: translate(0, 0) scale(.6); opacity: 1; }
  to { transform: translate(var(--fx), var(--fy)) scale(1.4); opacity: .9; }
`;
const floatUp = keyframes`
  0% { transform: translate(-50%, 0) scale(.6); opacity: 0; }
  20% { transform: translate(-50%, -8px) scale(1.2); opacity: 1; }
  100% { transform: translate(-50%, -50px) scale(1); opacity: 0; }
`;
const blink = keyframes`
  50% { opacity: 0; }
`;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Thrown by a wait of a battle that was left from the pause menu: it stops that battle's steps. */
class LeftBattle extends Error {}
/** Clock and dice, kept outside the component (they are only used in event handlers). */
const now = () => Date.now();
const randomCategory = (): DuelCategory => (["vocab", "verbs", "phrases"] as const)[Math.floor(Math.random() * 3)]!;
const jitter = (from: number, spread: number) => from + Math.random() * spread;
let fxId = 0;

/** The last level played and the chosen creature, remembered in this browser. */
const LAST_LEVEL = "spanglish.duel.last";
const PARTNER_KEY = "spanglish.duel.partner";

export function WordDuel() {
  const t = useTranslations("student.games.duel");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const { holder, fullscreen, toggleFullscreen } = useGameFullscreen();
  const [chosen, setChosen] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [ranking, setRanking] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  /** The pause menu: the question's clock stops (`pausedAt` is when it opened). */
  const [paused, setPaused] = useState(false);
  const [pausedAt, setPausedAt] = useState(0);

  // Coins and creatures bought (from the account; null = signed out or offline).
  const [profile, setProfile] = useState<GameProfile | null | undefined>(undefined);
  const [buying, setBuying] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getGameProfileAction()
      .then((value) => {
        if (live) setProfile(value);
      })
      .catch(() => {
        if (live) setProfile(null);
      });
    const onCoins = (event: Event) => {
      const { coins } = (event as CustomEvent<CoinEvent>).detail;
      setProfile((value) => (value ? { ...value, coins } : value));
    };
    window.addEventListener(COIN_EVENT, onCoins);
    return () => {
      live = false;
      window.removeEventListener(COIN_EVENT, onCoins);
    };
  }, []);
  const owns = (creature: Creature) => creature.price === 0 || Boolean(profile?.owned.includes(creatureItemId(creature.id)));
  const ownedCreatures = CREATURES.filter(owns);
  const remembered = findCreature(useRemembered(PARTNER_KEY));
  const partner = remembered && owns(remembered) ? remembered : findCreature(STARTER_ID)!;
  const bonus = RARITY_BONUS[partner.rarity];

  // Levels: the first of each band is open; the rest open when the previous one is passed.
  const passed = (number: number) => {
    const item = DUEL_LEVELS[number - 1];
    return Boolean(records[duelLevelRecord(number)] || (item?.boss && records[duelRecord(item.cefr)]));
  };
  const starsOf = (number: number) => {
    const item = DUEL_LEVELS[number - 1];
    return Math.max(records[duelLevelRecord(number)]?.stars ?? 0, item?.boss ? (records[duelRecord(item.cefr)]?.stars ?? 0) : 0);
  };
  const unlocked = (number: number) => {
    const item = DUEL_LEVELS[number - 1];
    return number === 1 || item?.step === 1 || passed(number - 1);
  };
  const firstOpen = DUEL_LEVELS.find((item) => !passed(item.number))?.number ?? DUEL_LEVELS.length;
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const resume = Number.isInteger(last) && last >= 1 && last <= DUEL_LEVELS.length ? (passed(last) && last < DUEL_LEVELS.length ? last + 1 : last) : firstOpen;
  const levelNumber = chosen ?? resume;
  const level = DUEL_LEVELS[levelNumber - 1]!;
  const passedCount = DUEL_LEVELS.filter((item) => passed(item.number)).length;
  const next = DUEL_LEVELS[level.number];

  const rival = level.rival;
  const playerMax = Math.round(level.playerHp * (1 + bonus));
  const rivalMax = level.rivalHp;
  const seconds = level.seconds;

  const [phase, setPhase] = useState<Phase>("ready");
  const [playerHp, setPlayerHp] = useState(playerMax);
  const [rivalHp, setRivalHp] = useState(rivalMax);
  const [pp, setPp] = useState<Record<MoveId, number>>({ vocab: 99, verbs: 99, phrases: 5, heal: 2 });
  const [text, setText] = useState("");
  const [question, setQuestion] = useState<{ move: MoveId; item: DuelItem; startedAt: number } | null>(null);
  const [typed, setTyped] = useState("");
  const [timeLeft, setTimeLeft] = useState(seconds);
  const [fx, setFx] = useState<Fx[]>([]);
  const [shot, setShot] = useState<{ id: number; from: "player" | "rival"; emoji: string } | null>(null);
  const [log, setLog] = useState<Log[]>([]);
  const [streak, setStreak] = useState(0);
  const [muted, setMuted] = useState(false);
  const queues = useRef<Record<DuelCategory, DuelItem[]>>({ vocab: [], verbs: [], phrases: [] });
  const hp = useRef({ player: playerMax, rival: rivalMax });
  const sounds = useRef<CandySounds | null>(null);
  const answered = useRef(false);

  useEffect(() => () => sounds.current?.close(), []);
  const sfx = () => {
    if (muted) return null;
    sounds.current ??= createCandySounds();
    return sounds.current;
  };

  /** Changes when a battle starts or is left: the waits of the old one stop it (LeftBattle). */
  const alive = useRef(0);
  const sleep = async (ms: number) => {
    const mine = alive.current;
    await wait(ms);
    if (alive.current !== mine) throw new LeftBattle();
  };
  const guard = async (run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      if (!(error instanceof LeftBattle)) throw error;
    }
  };

  /** Shows a message letter by letter, then waits a little. */
  const say = async (message: string, pause = 650) => {
    for (let i = 1; i <= message.length; i += 2) {
      setText(message.slice(0, i));
      await sleep(12);
    }
    setText(message);
    await sleep(pause);
  };

  const effect = (item: Omit<Fx, "id">) => {
    const entry = { ...item, id: ++fxId };
    setFx((list) => [...list, entry]);
    window.setTimeout(() => setFx((list) => list.filter((other) => other.id !== entry.id)), 1000);
  };

  const nextItem = (category: DuelCategory) => {
    if (!queues.current[category].length) {
      const bank = WORD_BANK[rival.cefr].filter((item) => item.category === category);
      queues.current[category] = shuffled(bank.length ? bank : WORD_BANK[rival.cefr]);
    }
    return queues.current[category].pop()!;
  };

  const start = () =>
    guard(async () => {
    alive.current++;
    setPaused(false);
    queues.current = { vocab: [], verbs: [], phrases: [] };
    hp.current = { player: playerMax, rival: rivalMax };
    setPlayerHp(playerMax);
    setRivalHp(rivalMax);
    setPp({ vocab: 99, verbs: 99, phrases: 5, heal: 2 });
    setLog([]);
    setStreak(0);
    setQuestion(null);
    setPhase("busy");
    // Fix the level (a win must not move the "resume" level under the result).
    setChosen(level.number);
    remember(LAST_LEVEL, String(level.number));
    sfx()?.start();
    await say(t("appears", { rival: rival.name }), 700);
    await say(t("go", { partner: partner.name }), 400);
    await say(t("what", { partner: partner.name }), 0);
    setPhase("menu");
    });

  const chooseMove = (move: MoveId) => {
    if (phase !== "menu" || pp[move] <= 0) return;
    const category: DuelCategory = move === "heal" ? randomCategory() : move;
    answered.current = false;
    setTyped("");
    setTimeLeft(seconds);
    setQuestion({ move, item: nextItem(category), startedAt: now() });
    setPhase("question");
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    return guard(() => answerQuestion());
  };
  const answerQuestion = async () => {
    if (!question || answered.current) return;
    answered.current = true;
    const { move, item, startedAt } = question;
    const elapsed = (now() - startedAt) / 1000;
    const timeUp = elapsed >= seconds;
    const result = timeUp ? { hit: "miss" as Hit, answer: item.answers[0]! } : judgeAnswer(typed, item.answers);
    setLog((list) => [...list, { item, hit: result.hit, answer: result.answer, typed }]);
    setPhase("busy");
    setQuestion(null);
    // Strong moves and snacks have limited uses.
    if (move === "phrases" || move === "heal") setPp((value) => ({ ...value, [move]: value[move] - 1 }));

    const moveName = partner.move[move];
    await say(t("uses", { partner: partner.name, move: moveName }), 250);

    if (move === "heal") {
      if (result.hit === "miss") {
        sfx()?.wrong();
        await say(timeUp ? t("timeUp", { answer: result.answer }) : t("healFail", { answer: result.answer }), 1100);
        setStreak(0);
      } else {
        const amount = Math.round(playerMax * (result.hit === "perfect" ? 0.35 : 0.18));
        hp.current.player = Math.min(playerMax, hp.current.player + amount);
        setPlayerHp(hp.current.player);
        sfx()?.fill();
        effect({ who: "player", kind: "heal", text: `+${amount}` });
        await say(t("healed", { partner: partner.name, amount }), 800);
        if (result.hit !== "perfect") await say(t("almost", { answer: result.answer }), 1000);
      }
    } else if (result.hit === "miss") {
      setStreak(0);
      sfx()?.wrong();
      effect({ who: "rival", kind: "miss", text: t("missShort") });
      await say(timeUp ? t("timeUp", { answer: result.answer }) : t("missed", { answer: result.answer }), 1300);
    } else {
      const power = MOVES.find((entry) => entry.id === move)!.power * level.power * (1 + bonus);
      const typeBonus = effectiveness(partner.element, rival.element);
      const perfect = result.hit === "perfect";
      const critical = perfect && elapsed <= 6;
      const newStreak = perfect ? streak + 1 : 0;
      setStreak(newStreak);
      const damage = Math.round(power * typeBonus * (perfect ? 1 : 0.5) * (critical ? 1.5 : 1) * (newStreak >= 3 ? 1.2 : 1) * jitter(0.9, 0.2));
      setShot({ id: ++fxId, from: "player", emoji: ELEMENT_EMOJI[partner.element] });
      effect({ who: "player", kind: "lunge" });
      await sleep(420);
      setShot(null);
      hp.current.rival = Math.max(0, hp.current.rival - damage);
      setRivalHp(hp.current.rival);
      effect({ who: "rival", kind: "hit", text: `-${damage}` });
      if (critical) sfx()?.special();
      else sfx()?.pop(perfect ? 2 : 1);
      await sleep(350);
      if (critical) await say(t("critical"), 600);
      if (typeBonus > 1) await say(t("superEffective"), 600);
      if (typeBonus < 1) await say(t("notEffective"), 600);
      if (!perfect) await say(result.hit === "accent" ? t("accent", { answer: result.answer }) : t("almost", { answer: result.answer }), 1100);
      if (newStreak >= 3) await say(t("streak", { n: newStreak }), 500);
    }

    if (hp.current.rival <= 0) {
      effect({ who: "rival", kind: "faint" });
      await sleep(400);
      await say(t("rivalFainted", { rival: rival.name }), 700);
      sfx()?.win();
      setPhase("won");
      return;
    }

    // The rival attacks.
    await say(t("rivalUses", { rival: rival.name, move: rival.move }), 250);
    const rivalBonus = effectiveness(rival.element, partner.element);
    const rivalDamage = Math.round(level.rivalDamage * rivalBonus * jitter(0.85, 0.3));
    setShot({ id: ++fxId, from: "rival", emoji: ELEMENT_EMOJI[rival.element] });
    effect({ who: "rival", kind: "lunge" });
    await sleep(420);
    setShot(null);
    hp.current.player = Math.max(0, hp.current.player - rivalDamage);
    setPlayerHp(hp.current.player);
    effect({ who: "player", kind: "hit", text: `-${rivalDamage}` });
    sfx()?.swap();
    await sleep(350);
    if (rivalBonus > 1) await say(t("superEffective"), 600);
    if (rivalBonus < 1) await say(t("notEffective"), 600);
    if (hp.current.player <= 0) {
      effect({ who: "player", kind: "faint" });
      await sleep(400);
      await say(t("partnerFainted", { partner: partner.name }), 700);
      sfx()?.lose();
      setPhase("lost");
      return;
    }
    await say(t("what", { partner: partner.name }), 0);
    setPhase("menu");
  };

  // The clock of the question.
  useEffect(() => {
    if (phase !== "question" || !question || paused) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, seconds - (now() - question.startedAt) / 1000);
      setTimeLeft(left);
      if (left <= 0 && !answered.current) void submit();
    }, 100);
    return () => window.clearInterval(timer);
  });

  const goodAnswers = log.filter((entry) => entry.hit !== "miss").length;
  const accuracy = log.length ? goodAnswers / log.length : 0;
  const stars = duelStars(playerHp, playerMax, accuracy);

  // Save the level when the rival is beaten.
  useEffect(() => {
    if (phase === "won") saveGameRecord(duelLevelRecord(level.number), stars);
  }, [phase, level.number, stars]);

  const pickLevel = (number: number) => {
    setChosen(number);
    remember(LAST_LEVEL, String(number));
    setPhase("ready");
    setText("");
    setLog([]);
  };
  const pickPartner = (id: string) => remember(PARTNER_KEY, id);
  const buy = async (creature: Creature) => {
    setShopError(null);
    setBuying(creature.id);
    try {
      const result = await buyStoreItemAction(creatureItemId(creature.id));
      if (result.ok) {
        setProfile(result.profile);
        pickPartner(creature.id);
        sfx()?.win();
      } else setShopError(result.error === "not_enough_coins" ? t("shop.notEnough") : t("shop.error"));
    } catch {
      setShopError(t("shop.error"));
    } finally {
      setBuying(null);
    }
  };

  const fighting = phase !== "ready" && phase !== "won" && phase !== "lost";
  const pause = () => {
    setPausedAt(now());
    setPaused(true);
  };
  const unpause = () => {
    // The time in the pause menu doesn't count against the question's clock.
    setQuestion((value) => (value ? { ...value, startedAt: value.startedAt + (now() - pausedAt) } : value));
    setPaused(false);
  };
  /** From the pause menu: the battle ends now (the level is not passed). */
  const leave = () => {
    alive.current++;
    answered.current = true;
    setPaused(false);
    setQuestion(null);
    setFx([]);
    setShot(null);
    pickLevel(level.number);
  };
  const fxFor = (who: "player" | "rival") => fx.filter((item) => item.who === who);
  const animationFor = (who: "player" | "rival") => {
    const list = fxFor(who);
    if (list.some((item) => item.kind === "faint")) return `${faint} .6s ease-in forwards`;
    if (list.some((item) => item.kind === "hit")) return `${hitFlash} .55s ease-in-out`;
    if (list.some((item) => item.kind === "lunge")) return `${who === "player" ? lungeRight : lungeLeft} .45s ease-in-out`;
    if (list.some((item) => item.kind === "heal")) return `${healGlow} .9s ease-in-out`;
    return `${bob} 2.4s ease-in-out infinite`;
  };
  const fainted = (who: "player" | "rival") => (who === "rival" ? phase === "won" : phase === "lost");
  // Before a battle the bars are full (the numbers of this level and creature).
  const shownPlayerHp = phase === "ready" ? playerMax : playerHp;
  const shownRivalHp = phase === "ready" ? rivalMax : rivalHp;
  const record = starsOf(level.number);
  const strongElement = (Object.keys(ELEMENT_EMOJI) as Element[]).find((element) => effectiveness(element, rival.element) > 1)!;
  const mapLevels = DUEL_LEVELS.map((item) => ({ key: String(item.number), cefr: item.cefr, title: item.rival.name, emoji: item.rival.emoji }));
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.12)", "&:hover": { bgcolor: "rgba(255,255,255,.22)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.4)" } } as const;

  return (
    <Stack spacing={3}>
      <Grid container spacing={2.5} alignItems="flex-start">
        {/* Left: the battle. */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Box ref={holder} sx={fullscreen ? { bgcolor: "#141c2b", height: "100vh", overflow: "auto" } : undefined}>
            <Card elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", border: "4px solid #2a3547", ...(fullscreen ? { borderRadius: 0, border: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}) }}>
              {/* Game bar: the level, the coins, the collection, the leaderboard, the levels and fullscreen. */}
              <Box sx={{ px: 2, py: 1.1, bgcolor: "#2a3547", color: "#fff", display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
                <Tooltip title={t("passed", { passed: passedCount, total: DUEL_LEVELS.length })}>
                  <Typography fontWeight={900} sx={{ flexGrow: 1 }}>
                    🐉 {level.cefr} · {t("levelN", { n: level.number })}
                  </Typography>
                </Tooltip>
                {profile ? <Chip size="small" icon={<Box component="span" sx={{ fontSize: 14, pl: 0.75 }}>🪙</Box>} label={profile.coins} sx={{ color: "#3b2a00", bgcolor: "#ffd54f", fontWeight: 900 }} /> : null}
                <Button size="small" startIcon={<IconPokeball size={17} />} disabled={fighting} onClick={() => setShopOpen(true)} sx={barButton}>
                  {t("collection")}
                </Button>
                <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
                  {t("ranking")}
                </Button>
                {fighting ? (
                  <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={pause} sx={barButton}>
                    {tp("pause")}
                  </Button>
                ) : null}
                <Tooltip title={fighting ? tp("locked") : ""}>
                  <span>
                    <Button size="small" startIcon={fighting ? <IconLock size={17} /> : <IconMap size={17} />} disabled={fighting} onClick={() => setMapOpen(true)} sx={barButton}>
                      {t("levels")}
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip title={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
                  <IconButton size="small" onClick={toggleFullscreen} sx={{ color: "#fff" }} aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
                    {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
                  </IconButton>
                </Tooltip>
              </Box>

              {/* The scene. */}
              <Box sx={{ position: "relative", aspectRatio: "16 / 9", ...(fullscreen ? { aspectRatio: "auto", flex: 1, minHeight: 360 } : {}), background: SCENES[rival.element], overflow: "hidden" }}>
                <ButtonBase onClick={() => setMuted((value) => !value)} aria-label={muted ? t("soundOn") : t("soundOff")} sx={{ position: "absolute", top: 10, right: 10, zIndex: 3, width: 34, height: 34, borderRadius: "50%", bgcolor: "rgba(255,255,255,.6)" }}>
                  {muted ? <IconVolumeOff size={18} /> : <IconVolume size={18} />}
                </ButtonBase>

                {/* Rival: info top left, creature top right. */}
                <InfoPanel name={rival.name} cefr={rival.cefr} element={rival.element} hp={shownRivalHp} max={rivalMax} sx={{ top: "7%", left: "4%" }} label={t("level")} />
                <Box sx={{ position: "absolute", right: "10%", top: "16%", width: "26%", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  {level.boss ? <Box sx={{ fontSize: { xs: 20, sm: 28 }, lineHeight: 1, mb: -0.5, zIndex: 2 }}>👑</Box> : null}
                  <Box sx={{ fontSize: { xs: 56, sm: fullscreen ? 130 : 92 }, lineHeight: 1, zIndex: 1, animation: animationFor("rival"), opacity: fainted("rival") ? 0 : 1 }}>{rival.emoji}</Box>
                  <Box sx={{ width: "100%", height: { xs: 16, sm: 26 }, mt: -1.5, borderRadius: "50%", bgcolor: "rgba(60, 40, 20, .25)", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.1)" }} />
                  {fxFor("rival").filter((item) => item.text).map((item) => (
                    <Box key={item.id} sx={{ position: "absolute", left: "50%", top: "10%", zIndex: 3, color: item.kind === "miss" ? "#fff" : "#ff3b3b", fontWeight: 900, fontSize: 26, textShadow: "0 2px 0 #000, 0 0 6px rgba(0,0,0,.4)", whiteSpace: "nowrap", animation: `${floatUp} 1s ease-out forwards` }}>
                      {item.text}
                    </Box>
                  ))}
                </Box>

                {/* Partner: creature bottom left, info bottom right. */}
                <Box sx={{ position: "absolute", left: "8%", bottom: "10%", width: "30%", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <Box sx={{ fontSize: { xs: 64, sm: fullscreen ? 150 : 112 }, lineHeight: 1, zIndex: 1, transform: "scaleX(-1)" }}>
                    <Box sx={{ animation: animationFor("player"), opacity: fainted("player") ? 0 : 1 }}>{partner.emoji}</Box>
                  </Box>
                  <Box sx={{ width: "100%", height: { xs: 18, sm: 30 }, mt: -2, borderRadius: "50%", bgcolor: "rgba(60, 40, 20, .25)" }} />
                  {fxFor("player").filter((item) => item.text).map((item) => (
                    <Box key={item.id} sx={{ position: "absolute", left: "50%", top: "0%", zIndex: 3, color: item.kind === "heal" ? "#2fdc7a" : "#ff3b3b", fontWeight: 900, fontSize: 26, textShadow: "0 2px 0 #000, 0 0 6px rgba(0,0,0,.4)", animation: `${floatUp} 1s ease-out forwards` }}>
                      {item.text}
                    </Box>
                  ))}
                </Box>
                <InfoPanel name={partner.name} element={partner.element} hp={shownPlayerHp} max={playerMax} sx={{ bottom: "8%", right: "4%" }} showNumbers label={t("level")} cefr={rival.cefr} />

                {/* The attack flying across. */}
                {shot ? (
                  <Box
                    key={shot.id}
                    sx={{
                      position: "absolute",
                      zIndex: 2,
                      fontSize: 42,
                      left: shot.from === "player" ? "26%" : "68%",
                      top: shot.from === "player" ? "62%" : "26%",
                      "--fx": shot.from === "player" ? "330%" : "-330%",
                      "--fy": shot.from === "player" ? "-200%" : "200%",
                      animation: `${flyRight} .42s ease-in forwards`,
                    }}
                  >
                    {shot.emoji}
                  </Box>
                ) : null}

                {/* Start screen: the level, the creature and "fight". */}
                {phase === "ready" ? (
                  <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, zIndex: 4, bgcolor: "rgba(20, 30, 50, .45)", p: 1, overflow: "auto" }}>
                    <Stack alignItems="center" spacing={0.75} sx={{ bgcolor: "rgba(255,255,255,.97)", borderRadius: 4, px: { xs: 1.5, sm: 3 }, py: 1.5, maxWidth: "100%", textAlign: "center", border: "4px solid #2a3547" }}>
                      {chosen === null && levelNumber > 1 ? (
                        <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.3, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 12, fontWeight: 800 }}>
                          <IconPlayerTrackNext size={14} />
                          {t("resumeLevel", { n: levelNumber })}
                        </Typography>
                      ) : null}
                      <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" sx={{ flexWrap: "wrap" }}>
                        <Chip size="small" label={`${level.cefr} · ${t("levelN", { n: level.number })}`} sx={{ bgcolor: CEFR_COLORS[level.cefr], color: "#fff", fontWeight: 800 }} />
                        <Typography variant="subtitle2" fontWeight={900} sx={{ color: ELEMENT_COLOR[rival.element] }}>
                          {level.boss ? "👑 " : ""}
                          {rival.emoji} {rival.name}
                        </Typography>
                        {record ? <Stars count={record} size={16} /> : null}
                      </Stack>
                      <Typography variant="subtitle1" fontWeight={900}>
                        {t("choosePartner")}
                      </Typography>
                      <Stack direction="row" spacing={0.75} sx={{ maxWidth: { xs: 300, sm: 520 }, overflowX: "auto", pb: 0.5, px: 0.25 }}>
                        {ownedCreatures.map((item) => (
                          <ButtonBase
                            key={item.id}
                            onClick={() => pickPartner(item.id)}
                            sx={{ flexShrink: 0, flexDirection: "column", width: 76, px: 0.5, py: 0.5, borderRadius: 3, border: "3px solid", borderColor: item.id === partner.id ? ELEMENT_COLOR[item.element] : "transparent", bgcolor: item.id === partner.id ? `${ELEMENT_COLOR[item.element]}22` : "#f5f5f5" }}
                          >
                            <Box sx={{ fontSize: 32, lineHeight: 1.1 }}>{item.emoji}</Box>
                            <Typography variant="caption" fontWeight={900} noWrap sx={{ maxWidth: "100%" }}>
                              {item.name}
                            </Typography>
                            <Typography variant="caption" sx={{ fontSize: 10, lineHeight: 1.2 }}>
                              {ELEMENT_EMOJI[item.element]} {t(`element.${item.element}`)}
                            </Typography>
                          </ButtonBase>
                        ))}
                        <ButtonBase onClick={() => setShopOpen(true)} sx={{ flexShrink: 0, flexDirection: "column", width: 76, borderRadius: 3, border: "3px dashed #c5cbd6", color: "text.secondary" }}>
                          <IconShoppingBag size={24} />
                          <Typography variant="caption" fontWeight={900}>
                            {t("more")}
                          </Typography>
                        </ButtonBase>
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 440 }}>
                        {t("matchupShort", { rival: rival.name, element: t(`element.${rival.element}`), strong: t(`element.${strongElement}`) })}
                      </Typography>
                      <Button variant="contained" size="large" startIcon={<IconSwords size={20} />} onClick={() => void start()} disabled={!unlocked(level.number)} sx={{ borderRadius: 5, px: 4, fontWeight: 900 }}>
                        {unlocked(level.number) ? t("fight") : t("locked")}
                      </Button>
                      {levelNumber > 1 ? (
                        <Button size="small" startIcon={<IconRefresh size={15} />} onClick={() => pickLevel(1)} sx={{ fontWeight: 800 }}>
                          {t("fromStart")}
                        </Button>
                      ) : null}
                    </Stack>
                  </Stack>
                ) : null}
              </Box>

              {/* The text box and the menu. */}
              <Box sx={{ bgcolor: "#fff", borderTop: "4px solid #2a3547", minHeight: 150, p: 1.5 }}>
                {phase === "question" && question ? (
                  <Box component="form" onSubmit={(event) => void submit(event)}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                      {question.item.emoji ? <Box sx={{ fontSize: 46, lineHeight: 1 }}>{question.item.emoji}</Box> : null}
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: "text.secondary" }}>
                          {partner.move[question.move]} · {t(`ask.${question.item.category}`)}
                        </Typography>
                        <Typography sx={{ fontWeight: 900, fontSize: { xs: 17, sm: 20 }, color: "#2a3547", lineHeight: 1.3 }}>{question.item.prompt}</Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <InputBase
                        autoFocus
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        placeholder={t("typeHere")}
                        inputProps={{ "aria-label": t("typeHere"), autoComplete: "off", autoCorrect: "off", spellCheck: false, lang: "es" }}
                        sx={{ flex: 1, px: 2, py: 0.75, borderRadius: 3, border: "3px solid #2a3547", fontWeight: 800, fontSize: 18 }}
                      />
                      <Button type="submit" variant="contained" startIcon={<IconCheck size={18} />} sx={{ borderRadius: 3, fontWeight: 900, height: 48 }}>
                        {t("attack")}
                      </Button>
                    </Stack>
                    {/* The clock. */}
                    <Box sx={{ mt: 1, height: 8, borderRadius: 4, bgcolor: "#eceff4", overflow: "hidden" }}>
                      <Box sx={{ height: "100%", width: `${(timeLeft / seconds) * 100}%`, bgcolor: timeLeft < 5 ? "#e53935" : timeLeft < 10 ? "#fbc02d" : "#43a047", transition: "width .1s linear" }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {t("questionHelp", { seconds: Math.ceil(timeLeft) })}
                    </Typography>
                  </Box>
                ) : phase === "menu" ? (
                  <Grid container spacing={1.25} alignItems="stretch">
                    <Grid size={{ xs: 12, sm: 5 }}>
                      <Box sx={{ height: "100%", border: "3px solid #2a3547", borderRadius: 3, p: 1.25, fontWeight: 800, fontSize: 17, color: "#2a3547" }}>{text}</Box>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 7 }}>
                      <Grid container spacing={1}>
                        {MOVES.map((move) => (
                          <Grid key={move.id} size={6}>
                            <ButtonBase
                              onClick={() => chooseMove(move.id)}
                              disabled={pp[move.id] <= 0}
                              sx={{ width: "100%", flexDirection: "column", alignItems: "flex-start", px: 1.25, py: 0.75, borderRadius: 3, border: "3px solid #2a3547", bgcolor: move.id === "heal" ? "#e8f5e9" : `${ELEMENT_COLOR[partner.element]}1f`, opacity: pp[move.id] <= 0 ? 0.45 : 1, "&:hover": { bgcolor: move.id === "heal" ? "#c8e6c9" : `${ELEMENT_COLOR[partner.element]}40` } }}
                            >
                              <Typography fontWeight={900} sx={{ fontSize: 15 }}>
                                {move.id === "heal" ? "🍪" : move.id === "verbs" ? "⚡" : ELEMENT_EMOJI[partner.element]} {partner.move[move.id]}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {t(`moveInfo.${move.id}`)}
                                {move.pp < 99 ? ` · ${pp[move.id]}/${move.pp}` : ""}
                              </Typography>
                            </ButtonBase>
                          </Grid>
                        ))}
                      </Grid>
                    </Grid>
                  </Grid>
                ) : phase === "won" || phase === "lost" ? (
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="center" justifyContent="space-between" sx={{ border: "3px solid #2a3547", borderRadius: 3, p: 1.5 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={900}>
                        {phase === "won" ? t("won", { rival: rival.name }) : t("lost")}
                      </Typography>
                      {phase === "won" ? <Stars count={stars} size={26} /> : null}
                      <Typography variant="body2" color="text.secondary">
                        {t("summary", { good: goodAnswers, total: log.length })}
                      </Typography>
                    </Box>
                    <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
                      {phase === "won" && next ? (
                        <Button variant="contained" startIcon={<IconPlayerPlay size={18} />} onClick={() => pickLevel(next.number)} sx={{ borderRadius: 3, fontWeight: 900 }}>
                          {t("nextRival")}
                        </Button>
                      ) : null}
                      <Button variant={phase === "lost" ? "contained" : "outlined"} startIcon={<IconRefresh size={18} />} onClick={() => setPhase("ready")} sx={{ borderRadius: 3 }}>
                        {t("again")}
                      </Button>
                      <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)} sx={{ borderRadius: 3 }}>
                        {tp("chooseLevel")}
                      </Button>
                    </Stack>
                  </Stack>
                ) : (
                  <Box sx={{ border: "3px solid #2a3547", borderRadius: 3, p: 1.5, minHeight: 110, fontWeight: 800, fontSize: 18, color: "#2a3547" }}>
                    {phase === "ready" ? t("readyText") : text}
                    {phase === "busy" ? <Box component="span" sx={{ ml: 0.5, animation: `${blink} .8s steps(1) infinite` }}>▼</Box> : null}
                  </Box>
                )}
              </Box>

              {/* Levels, creatures and leaderboard, in windows over the game. */}
              <CandyMapDialog tone="duel" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { passed: passedCount, total: DUEL_LEVELS.length })}>
                <CandyLevelMap
                  marker="emoji"
                  levels={mapLevels}
                  current={level.number - 1}
                  unlocked={(index) => unlocked(index + 1)}
                  stars={(index) => starsOf(index + 1)}
                  onPick={(index) => {
                    pickLevel(index + 1);
                    setMapOpen(false);
                  }}
                />
              </CandyMapDialog>
              <CandyMapDialog
                tone="duel"
                open={shopOpen}
                onClose={() => {
                  setShopOpen(false);
                  setShopError(null);
                }}
                title={t("collection")}
                summary={t("shop.summary", { owned: ownedCreatures.length, total: CREATURES.length })}
              >
                <CreatureShop profile={profile} partnerId={partner.id} owns={owns} buying={buying} error={shopError} onPick={pickPartner} onBuy={(creature) => void buy(creature)} />
              </CandyMapDialog>
              <GameLeaderboardDialog board="duel" tone="duel" open={ranking} onClose={() => setRanking(false)} />
              {/* The pause menu: resume, choose another level or end the battle (not passed). */}
              <GamePauseDialog
                open={paused}
                tone="duel"
                onResume={unpause}
                onLevels={() => {
                  leave();
                  setMapOpen(true);
                }}
                onQuit={leave}
              />
            </Card>
          </Box>
        </Grid>

        {/* Right: this level, how to fight, words of the battle. */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack spacing={2}>
            <Card elevation={9} sx={{ borderRadius: 4, background: `linear-gradient(180deg, ${ELEMENT_COLOR[rival.element]}22 0%, #fff 65%)` }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 1 }}>
                  🎯 {t("levelCard")}
                </Typography>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ fontSize: 44, lineHeight: 1 }}>{rival.emoji}</Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography fontWeight={900}>
                      {level.boss ? "👑 " : ""}
                      {rival.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="div">
                      {rival.cefr} · {rival.title} · {t("stepOf", { step: level.step, total: DUEL_PER_BAND })}
                    </Typography>
                    <Typography variant="caption" component="div">
                      {ELEMENT_EMOJI[rival.element]} {t(`element.${rival.element}`)} · ❤️ {rivalMax} PS · ⏱️ {seconds} s
                    </Typography>
                  </Box>
                </Stack>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  {t("advice", { element: t(`element.${strongElement}`), emoji: ELEMENT_EMOJI[strongElement] })}
                </Typography>
                {level.boss ? (
                  <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 700 }}>
                    {t("bossInfo")}
                  </Typography>
                ) : null}
              </CardContent>
            </Card>

            <Card elevation={9} sx={{ borderRadius: 4, bgcolor: "#f7f9ff" }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                  💡 {t("rulesTitle")}
                </Typography>
                <Stack spacing={0.4}>
                  <Typography variant="body2">✅ {t("rulePerfect")}</Typography>
                  <Typography variant="body2">🟡 {t("ruleAlmost")}</Typography>
                  <Typography variant="body2">❌ {t("ruleMiss")}</Typography>
                  <Typography variant="body2">⚡ {t("ruleCritical")}</Typography>
                  <Typography variant="body2">🔥 → 🍃 → 💧 → 🔥 {t("ruleTypes")}</Typography>
                  <Typography variant="body2">🪙 {t("ruleCoins")}</Typography>
                </Stack>
              </CardContent>
            </Card>

            <Card elevation={9} sx={{ borderRadius: 4 }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                  📒 {t("wordsTitle")}
                </Typography>
                {log.length ? (
                  <Stack spacing={0.5}>
                    {log
                      .slice()
                      .reverse()
                      .map((entry, index) => (
                        <Stack key={index} direction="row" spacing={0.75} alignItems="flex-start">
                          {entry.hit === "miss" ? <IconCircleXFilled size={18} color="#e53935" /> : <IconCircleCheckFilled size={18} color={entry.hit === "perfect" ? "#43a047" : "#fbc02d"} />}
                          <Typography variant="body2">
                            <b>{entry.answer}</b>
                            {entry.hit !== "perfect" && entry.typed ? (
                              <Typography component="span" variant="caption" color="text.secondary">
                                {" "}
                                ({t("youWrote", { typed: entry.typed })})
                              </Typography>
                            ) : null}
                            <Typography component="span" variant="caption" color="text.secondary" display="block">
                              {entry.item.emoji ? `${entry.item.emoji} ` : ""}
                              {entry.item.prompt}
                            </Typography>
                          </Typography>
                        </Stack>
                      ))}
                  </Stack>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    {t("wordsEmpty")}
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
      {fullscreen ? null : (
        <Box>
          <Button component={Link} href="/games/action" startIcon={<IconArrowLeft size={18} />}>
            {t("backToGames")}
          </Button>
        </Box>
      )}
    </Stack>
  );
}

/** The creatures to collect: buy them with coins, then pick one to fight. */
function CreatureShop({
  profile,
  partnerId,
  owns,
  buying,
  error,
  onPick,
  onBuy,
}: {
  profile: GameProfile | null | undefined;
  partnerId: string;
  owns: (creature: Creature) => boolean;
  buying: string | null;
  error: string | null;
  onPick: (id: string) => void;
  onBuy: (creature: Creature) => void;
}) {
  const t = useTranslations("student.games.duel");
  const [filter, setFilter] = useState<Element | "all" | "mine">("all");
  const shown = CREATURES.filter((item) => (filter === "all" ? true : filter === "mine" ? owns(item) : item.element === filter));
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
        <Typography component="span" sx={{ px: 1.5, py: 0.5, borderRadius: 99, bgcolor: "#ffd54f", color: "#3b2a00", fontWeight: 900 }}>🪙 {profile ? profile.coins : "—"}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 180 }}>
          {profile === null ? t("shop.signedOut") : t("shop.help")}
        </Typography>
      </Stack>
      <ToggleButtonGroup exclusive size="small" fullWidth value={filter} onChange={(_, value: typeof filter | null) => value && setFilter(value)}>
        <ToggleButton value="all" sx={{ fontWeight: 900, textTransform: "none" }}>
          {t("shop.all")}
        </ToggleButton>
        <ToggleButton value="mine" sx={{ fontWeight: 900, textTransform: "none" }}>
          {t("shop.mine")}
        </ToggleButton>
        {(Object.keys(ELEMENT_EMOJI) as Element[]).map((element) => (
          <ToggleButton key={element} value={element} sx={{ fontWeight: 900, textTransform: "none" }}>
            {ELEMENT_EMOJI[element]} {t(`element.${element}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {error ? <Alert severity="warning">{error}</Alert> : null}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))", gap: 1.25 }}>
        {shown.map((item) => {
          const mine = owns(item);
          const selected = item.id === partnerId;
          const color = RARITY_COLOR[item.rarity];
          const affordable = Boolean(profile && profile.coins >= item.price);
          return (
            <Box
              key={item.id}
              sx={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 0.25, p: 1, pt: 1.25, borderRadius: 3, bgcolor: "#fff", border: "3px solid", borderColor: selected ? ELEMENT_COLOR[item.element] : `${color}66`, boxShadow: selected ? `0 0 0 3px ${ELEMENT_COLOR[item.element]}44` : item.rarity === "legendary" ? `0 0 14px ${color}66` : "0 2px 6px rgba(20, 30, 50, .08)" }}
            >
              <Typography component="span" sx={{ position: "absolute", top: 6, left: 6, px: 0.75, borderRadius: 99, bgcolor: color, color: "#fff", fontSize: 10, fontWeight: 900, lineHeight: "16px" }}>
                {t(`rarity.${item.rarity}`)}
              </Typography>
              <Box sx={{ position: "absolute", top: 4, right: 6, fontSize: 14 }}>{ELEMENT_EMOJI[item.element]}</Box>
              <Box sx={{ fontSize: 46, lineHeight: 1.15, mt: 1, filter: mine ? "none" : "grayscale(.85) brightness(.9)", opacity: mine ? 1 : 0.75 }}>{item.emoji}</Box>
              <Typography fontWeight={900} sx={{ fontSize: 14, textAlign: "center", lineHeight: 1.15 }}>
                {item.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
                {item.gloss}
              </Typography>
              <Typography variant="caption" sx={{ fontSize: 10, color: "text.secondary", textAlign: "center", lineHeight: 1.2, minHeight: 24 }}>
                {item.move.vocab} · {item.move.phrases}
              </Typography>
              {RARITY_BONUS[item.rarity] ? (
                <Typography variant="caption" sx={{ fontSize: 10, fontWeight: 800, color }}>
                  {t("shop.bonus", { percent: Math.round(RARITY_BONUS[item.rarity] * 100) })}
                </Typography>
              ) : null}
              {mine ? (
                <Button size="small" fullWidth variant={selected ? "contained" : "outlined"} startIcon={selected ? <IconCheck size={15} /> : null} onClick={() => onPick(item.id)} sx={{ mt: 0.5, borderRadius: 99, fontWeight: 900 }}>
                  {selected ? t("shop.chosen") : t("shop.choose")}
                </Button>
              ) : (
                <Button
                  size="small"
                  fullWidth
                  variant="contained"
                  color="warning"
                  disabled={!affordable || buying !== null}
                  startIcon={!profile || affordable ? <span>🪙</span> : <IconLock size={14} />}
                  onClick={() => onBuy(item)}
                  sx={{ mt: 0.5, borderRadius: 99, fontWeight: 900 }}
                >
                  {buying === item.id ? "…" : item.price}
                </Button>
              )}
            </Box>
          );
        })}
      </Box>
      {!shown.length ? (
        <Typography variant="body2" color="text.secondary" textAlign="center">
          {t("shop.empty")}
        </Typography>
      ) : null}
    </Stack>
  );
}

/** A name plate with the health bar, like in monster-battle games. */
function InfoPanel({
  name,
  cefr,
  element,
  hp,
  max,
  sx,
  showNumbers,
  label,
}: {
  name: string;
  cefr: string;
  element: Element;
  hp: number;
  max: number;
  sx: object;
  showNumbers?: boolean;
  label: string;
}) {
  const ratio = hp / max;
  return (
    <Box sx={{ position: "absolute", zIndex: 2, width: { xs: "44%", sm: "36%" }, px: 1.25, py: 0.75, borderRadius: 3, bgcolor: "rgba(255,255,255,.95)", border: "3px solid #2a3547", boxShadow: "4px 4px 0 rgba(42, 53, 71, .35)", ...sx }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline">
        <Typography fontWeight={900} noWrap sx={{ fontSize: { xs: 13, sm: 16 } }}>
          {name} <span>{ELEMENT_EMOJI[element]}</span>
        </Typography>
        <Typography fontWeight={800} sx={{ fontSize: { xs: 11, sm: 13 } }}>
          {label} {cefr}
        </Typography>
      </Stack>
      <Stack direction="row" spacing={0.75} alignItems="center">
        <Typography sx={{ fontSize: 10, fontWeight: 900, color: "#f9a825" }}>PS</Typography>
        <Box sx={{ flex: 1, height: 9, borderRadius: 5, bgcolor: "#dfe3ea", overflow: "hidden", border: "1px solid #2a3547" }}>
          <Box sx={{ height: "100%", width: `${Math.max(0, ratio) * 100}%`, bgcolor: ratio > 0.5 ? "#43a047" : ratio > 0.2 ? "#fbc02d" : "#e53935", transition: "width .6s ease-out, background-color .3s" }} />
        </Box>
      </Stack>
      {showNumbers ? (
        <Typography sx={{ textAlign: "right", fontSize: 12, fontWeight: 900 }}>
          {hp}/{max}
        </Typography>
      ) : null}
    </Box>
  );
}
