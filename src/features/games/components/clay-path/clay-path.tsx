"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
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
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import {
  IconArrowBigUpLines,
  IconArrowLeft,
  IconArrowRight,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconBackspace,
  IconBulb,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCircle,
  IconCircleCheckFilled,
  IconLock,
  IconMap,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRefresh,
  IconTrophy,
  IconVolume,
  IconX,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import type * as ThreeModule from "three";
import { getGameProfileAction } from "@/features/games/actions";
import { CEFR_COLORS, CandyMapDialog, remember, useGameFullscreen, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { createClayGame, type ClayGame, type ClayState, type ClayTouch, type HeroBuilder } from "@/features/games/components/clay-path/clay-3d";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { GamePill, Keycap, Note } from "@/features/games/components/game-hud";
import { Stars } from "@/features/games/components/game-parts";
import { seededOrder } from "@/features/games/components/puzzle-players";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import type * as AvatarModelModule from "@/features/games/components/avatar/avatar-model";
import { DEFAULT_AVATAR, voiceGender, type AvatarConfig } from "@/features/games/data/avatar";
import { itemKey, type GameProfile } from "@/features/games/data/store-items";
import {
  CLAY_LEVELS,
  CLAY_START_TIP,
  challengeSentence,
  checkFree,
  checkWritten,
  clayLevelRecord,
  clayStars,
  chosenSentence,
  personalize,
  recordableText,
  spokenWord,
  type ClayChallenge,
  type ClayOption,
} from "@/features/games/data/clay-path";
import { speakSpanishAs, stopSpanishSpeech, type VoiceGender } from "@/lib/spanish-tts";
import { hasVoiceClip } from "@/lib/voice-clips";

/*
 * "Moldea tu camino": a clay platformer (Three.js, loaded only on this page).
 * The student is a tourist; at each blocked part of the path a clay person
 * talks (with their own voice) and the Spanish challenge appears over the
 * game: order words, choose, write a word or your own answer, listen, or
 * find the mistake. The right answer shapes the clay and the person answers
 * back, so each level is one real conversation. The explorer is the
 * student's own avatar (from the games room). The game bar has the levels
 * (two per CEFR band), the leaderboard and fullscreen; the right column has
 * the scene, a tip and the whole conversation.
 */

/** The last level played, remembered in this browser. */
const LAST_LEVEL = "spanglish.clay.last";

/** Three.js and the avatar model, loaded only when the game starts. */
type AvatarKit = typeof AvatarModelModule;
type ThreeKit = typeof ThreeModule;

/** One line of the conversation (the person, or the student). */
type DialogLine = { who: string; text: string; me: boolean; gender: VoiceGender; /** What is read aloud (see `spokenText`). */ speech: string };

/**
 * What is read aloud: the recorded clip when there is one (recorded without
 * the avatar's name: "Mucho gusto."), otherwise the text with the name, read
 * by the browser's voice.
 */
function spokenText(template: string, name: string | null | undefined, gender: VoiceGender) {
  const recorded = recordableText(template);
  return recorded !== null && recorded !== template && hasVoiceClip(recorded, gender) ? recorded : personalize(template, name);
}

/** Words of an "order" challenge, mixed up (never already in order). */
function mixedWords(challenge: ClayChallenge) {
  if (challenge.question.type !== "order") return [];
  let order = seededOrder(challenge.question.words.length, challenge.id);
  if (order.every((value, index) => value === index)) order = [...order.slice(1), order[0]!];
  return order;
}

/** The options of a challenge (choose, or listen and choose), if it has them. */
function optionsOf(challenge: ClayChallenge): ClayOption[] | null {
  const question = challenge.question;
  if (question.type === "choose") return question.options;
  if (question.type === "listen" && question.options) return question.options;
  return null;
}

type Attempt = {
  /** Words placed so far (order). */
  placed: number[];
  /** Options or words tried and wrong (choose, listen, fix). */
  wrong: number[];
  /** What the student typed (write a word, own answer, dictation). */
  typed: string;
  /** A hint after a wrong try. */
  note: string | null;
  tries: number;
  busy: boolean;
};

const EMPTY_ATTEMPT: Attempt = { placed: [], wrong: [], typed: "", note: null, tries: 0, busy: false };

export function ClayPath() {
  const t = useTranslations("student.games.clay");
  const tp = useTranslations("student.games.pause");
  const records = useGameRecords();
  const { holder: screen, fullscreen, toggleFullscreen } = useGameFullscreen();
  const [mapOpen, setMapOpen] = useState(false);
  /** The pause menu is open: the 3D world stops. */
  const [paused, setPaused] = useState(false);
  const [ranking, setRanking] = useState(false);
  const isDone = (index: number) => Boolean(records[clayLevelRecord(CLAY_LEVELS[index]!.id)]);
  // The first level of each CEFR band is open (start where you are); the second opens after the first.
  const unlocked = (index: number) => index === 0 || CLAY_LEVELS[index - 1]!.cefr !== CLAY_LEVELS[index]!.cefr || isDone(index - 1);
  // Opens where the student left off: the last level played (or the next one, if it was passed).
  const [chosen, setChosen] = useState<number | null>(null);
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const firstOpen = Math.max(0, CLAY_LEVELS.findIndex((_, index) => !isDone(index)));
  const resume = Number.isInteger(last) && last >= 0 && last < CLAY_LEVELS.length ? (isDone(last) && last + 1 < CLAY_LEVELS.length ? last + 1 : last) : firstOpen;
  const levelIndex = chosen ?? resume;
  const level = CLAY_LEVELS[levelIndex]!;
  const passedCount = CLAY_LEVELS.filter((_, index) => isDone(index)).length;

  // The student's avatar (made in the games room) walks the path.
  const [profile, setProfile] = useState<GameProfile | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    getGameProfileAction()
      .then((value) => {
        if (live) setProfile(value);
      })
      .catch(() => {
        if (live) setProfile(null);
      });
    return () => {
      live = false;
    };
  }, []);
  const avatar: AvatarConfig = profile?.avatar ?? DEFAULT_AVATAR;
  const equipped = profile?.equipped ?? {};
  const lookKey = JSON.stringify([avatar, { hat: itemKey(equipped.hat), face: itemKey(equipped.face), back: itemKey(equipped.back), outfit: itemKey(equipped.outfit) }]);
  const name = profile?.avatar?.name;
  const myVoice = voiceGender(avatar.gender);
  const say = (text: string) => personalize(text, name);

  const holder = useRef<HTMLDivElement>(null);
  const game = useRef<ClayGame | null>(null);
  const touch = useRef<ClayTouch>({ left: false, right: false, jump: false });
  const [state, setState] = useState<ClayState | null>(null);
  const [failed, setFailed] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [dialog, setDialog] = useState<DialogLine[]>([]);
  /** The person's answer after a challenge, shown for a moment over the game. */
  const [reply, setReply] = useState<DialogLine | null>(null);
  const [attempt, setAttempt] = useState<Attempt>(EMPTY_ATTEMPT);
  /** A short message after a challenge (why the answer was right, a missing accent…). */
  const [flash, setFlash] = useState<string | null>(null);
  const lastChallenge = useRef<string | null>(null);
  /** The avatar to build and its name (kept for the game, which is made in an effect). */
  const look = useRef(lookKey);
  const nameRef = useRef(name);
  const avatarKit = useRef<AvatarKit | null>(null);
  const threeKit = useRef<ThreeKit | null>(null);
  const heroOf = (key: string): HeroBuilder | null => {
    const kit = avatarKit.current;
    const THREE = threeKit.current;
    if (!kit || !THREE) return null;
    const [config, gear] = JSON.parse(key) as [AvatarConfig, Record<string, string | undefined>];
    return () => kit.buildAvatar(THREE, config, gear);
  };

  // The 3D level, rebuilt for each level.
  useEffect(() => {
    let cancelled = false;
    let instance: ClayGame | null = null;
    Promise.all([import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), import("@/features/games/components/avatar/avatar-model")])
      .then(([THREE, { RoundedBoxGeometry }, kit]) => {
        if (cancelled || !holder.current) return;
        threeKit.current = THREE;
        avatarKit.current = kit;
        instance = createClayGame(
          THREE,
          RoundedBoxGeometry,
          holder.current,
          {
            touch: touch.current,
            onState: (next) => {
              setState(next);
              if (next.challenge === lastChallenge.current) return;
              lastChallenge.current = next.challenge;
              setAttempt(EMPTY_ATTEMPT);
              // The person talks; in listening challenges, they then say the message.
              const item = level.challenges.find((candidate) => candidate.id === next.challenge);
              if (!item) return;
              setReply(null);
              void speakSpanishAs(spokenText(item.line, nameRef.current, item.who.gender), item.who.gender).then(() => {
                if (item.question.type === "listen" && lastChallenge.current === item.id) void speakSpanishAs(item.question.audio, item.who.gender);
              });
            },
          },
          level,
          heroOf(look.current)!,
        );
        game.current = instance;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      instance?.destroy();
      game.current = null;
      setState(null);
    };
  }, [level]);

  // A new avatar (the profile arrived, or it changed): swap it in the game.
  useEffect(() => {
    nameRef.current = name;
    if (look.current === lookKey) return;
    look.current = lookKey;
    const build = heroOf(lookKey);
    if (build) game.current?.setHero(build);
  });

  // Save the stars when the level is finished.
  useEffect(() => {
    if (state?.status === "won") saveGameRecord(clayLevelRecord(level.id), clayStars(mistakes));
  }, [state?.status, level.id, mistakes]);

  const status = state?.status ?? "ready";
  const playing = status === "playing";
  const challenge = playing && state?.challenge ? level.challenges.find((item) => item.id === state.challenge) ?? null : null;
  const question = challenge?.question ?? null;
  const words = question?.type === "order" ? question.words : [];
  const mixed = challenge ? mixedWords(challenge) : [];
  const options = challenge ? optionsOf(challenge) : null;
  const optionOrder = challenge && options ? seededOrder(options.length, challenge.id) : [];

  const showFlash = (text: string) => {
    setFlash(text);
    window.setTimeout(() => setFlash((value) => (value === text ? null : value)), 4500);
  };

  const start = () => {
    setMistakes(0);
    setDialog([]);
    setReply(null);
    setAttempt(EMPTY_ATTEMPT);
    setFlash(null);
    // Fix the level (a win must not move the "resume" level under the result).
    setChosen(levelIndex);
    remember(LAST_LEVEL, String(levelIndex));
    game.current?.start();
  };

  /** Opens or closes the pause menu (the world stops while it is open). */
  const pauseGame = (value: boolean) => {
    setPaused(value);
    game.current?.setPaused(value);
  };
  /** From the pause menu: the level ends now (not passed) and goes back to its start. */
  const quit = () => {
    pauseGame(false);
    stopSpanishSpeech();
    game.current?.reset();
    setMistakes(0);
    setDialog([]);
    setReply(null);
    setAttempt(EMPTY_ATTEMPT);
    setFlash(null);
  };

  const chooseLevel = (index: number) => {
    setChosen(index);
    remember(LAST_LEVEL, String(index));
    if (index === levelIndex) return;
    setMistakes(0);
    setDialog([]);
    setReply(null);
    setFlash(null);
  };

  /** Right answer: the student says the sentence (with the avatar's voice) and the person answers back. */
  const succeed = (item: ClayChallenge, message?: string, written?: string) => {
    const sentence = written ?? say(challengeSentence(item));
    const gender = item.who.gender;
    const mine: DialogLine = { who: name || t("you"), text: sentence, me: true, gender: myVoice, speech: spokenText(challengeSentence(item), name, myVoice) };
    const answer: DialogLine = { who: item.who.name, text: say(item.reply), me: false, gender, speech: spokenText(item.reply, name, gender) };
    setDialog((list) => [...list, { who: item.who.name, text: say(item.line), me: false, gender, speech: spokenText(item.line, name, gender) }, mine, answer]);
    setAttempt(EMPTY_ATTEMPT);
    if (message) showFlash(message);
    game.current?.solve(item.id);
    setReply(answer);
    // Written-only answers (like "Me llamo Juan") are not said aloud: the person just answers.
    const said = item.written ? Promise.resolve() : speakSpanishAs(mine.speech, myVoice);
    void said.then(() => {
      if (lastChallenge.current === null) void speakSpanishAs(answer.speech, answer.gender);
    });
    window.setTimeout(() => setReply((value) => (value === answer ? null : value)), 6500);
  };

  const miss = (item: ClayChallenge, patch: Partial<Attempt>) => {
    game.current?.fail(item.id);
    setMistakes((value) => value + 1);
    setAttempt((value) => ({ ...value, ...patch, tries: value.tries + 1 }));
  };

  /* ------------------------------------------------------------- order */
  const placeWord = (index: number) => {
    if (!challenge || attempt.busy || attempt.placed.includes(index)) return;
    const placed = [...attempt.placed, index];
    void speakSpanishAs(spokenWord(words[index]!), myVoice);
    if (placed.length < words.length) {
      setAttempt({ ...attempt, placed, note: null });
      return;
    }
    if (placed.every((value, position) => words[value] === words[position])) {
      succeed(challenge);
      return;
    }
    // Wrong order: the clay melts, the words come back.
    const note = attempt.tries + 1 >= 2 ? t("hintFirst", { word: words[0]! }) : t("wrongOrder");
    miss(challenge, { placed, busy: true, note });
    window.setTimeout(() => setAttempt((value) => ({ ...value, placed: [], busy: false })), 1100);
  };

  const removeWord = (position: number) => {
    if (attempt.busy) return;
    setAttempt({ ...attempt, placed: attempt.placed.filter((_, index) => index !== position) });
  };

  /* ---------------------------------------------------- choose / listen */
  const pickOption = (index: number) => {
    if (!challenge || !options || attempt.busy || attempt.wrong.includes(index)) return;
    const option = options[index]!;
    if (option.ok) {
      succeed(challenge);
      return;
    }
    if (question?.type === "choose") void speakSpanishAs(spokenText(chosenSentence(question.prompt, option.text), name, myVoice), myVoice);
    miss(challenge, { wrong: [...attempt.wrong, index], note: option.note ?? t("wrongOption") });
  };

  /* ------------------------------------------------- write / dictation */
  const writtenAnswers = question?.type === "write" ? question.answers : question?.type === "listen" ? question.answers ?? null : null;
  const submitTyped = (event?: FormEvent) => {
    event?.preventDefault();
    if (!challenge || !question || !attempt.typed.trim()) return;
    if (question.type === "free") {
      // Your own answer: it needs the key words (an example is shown after a wrong try).
      if (checkFree(attempt.typed, question)) succeed(challenge);
      else miss(challenge, { note: t("writeExample", { example: say(question.example) }) });
      return;
    }
    if (!writtenAnswers) return;
    // Their own answer (like their name): anything written is right, and it stays in the conversation as written.
    if (question.type === "write" && question.any) {
      succeed(challenge, undefined, question.prompt.replace("___", attempt.typed.trim()));
      return;
    }
    const result = checkWritten(attempt.typed, writtenAnswers, level.cefr);
    if (result === "right") succeed(challenge);
    else if (result === "accents") succeed(challenge, t("accentsReminder", { answer: writtenAnswers[0]! }));
    else {
      const first = writtenAnswers[0]!;
      const dictation = question.type === "listen";
      const beginning = dictation ? first.split(" ").slice(0, 3).join(" ") : first.slice(0, 2);
      const hint = attempt.tries + 1 >= 2 ? t("hintStart", { start: beginning }) : null;
      const base = question.type === "write" ? question.note ?? t("wrongWrite") : t("wrongDictation");
      miss(challenge, { note: hint ? `${base} ${hint}` : base });
    }
  };

  /* ----------------------------------------------------------------- fix */
  const pickWrongWord = (index: number) => {
    if (!challenge || question?.type !== "fix" || attempt.wrong.includes(index)) return;
    if (index === question.wrong) succeed(challenge, `✅ ${question.correction}: ${question.why}`);
    else miss(challenge, { wrong: [...attempt.wrong, index], note: t("wrongFix") });
  };

  const leave = () => {
    setAttempt(EMPTY_ATTEMPT);
    game.current?.leave();
  };

  // Keys for the challenge: numbers pick, Backspace removes the last word, Escape leaves.
  useEffect(() => {
    if (!challenge || !question) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        leave();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === "Backspace" && question.type === "order" && attempt.placed.length) {
        event.preventDefault();
        removeWord(attempt.placed.length - 1);
        return;
      }
      const number = Number(event.key);
      if (!Number.isInteger(number) || number < 1) return;
      if (question.type === "order") {
        const index = mixed.filter((item) => !attempt.placed.includes(item))[number - 1];
        if (index !== undefined) placeWord(index);
      } else if (options) {
        const index = optionOrder[number - 1];
        if (index !== undefined) pickOption(index);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const holdProps = (key: keyof ClayTouch) => ({
    onPointerDown: () => {
      touch.current[key] = true;
    },
    onPointerUp: () => {
      touch.current[key] = false;
    },
    onPointerLeave: () => {
      touch.current[key] = false;
    },
    onPointerCancel: () => {
      touch.current[key] = false;
    },
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  });

  const solved = state?.solved ?? [];
  const tip = challenge?.tip ?? level.challenges.find((item) => !solved.includes(item.id))?.tip ?? CLAY_START_TIP;
  const free = mixed.filter((index) => !attempt.placed.includes(index));
  const nextLevel = levelIndex + 1 < CLAY_LEVELS.length ? levelIndex + 1 : null;
  const record = records[clayLevelRecord(level.id)];
  const people = [...new Map(level.challenges.map((item) => [item.who.name, item.who])).values()];
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.14)", "&:hover": { bgcolor: "rgba(255,255,255,.26)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.45)" } } as const;
  const sayAgain = (slow?: boolean) => {
    if (!challenge) return;
    const text = question?.type === "listen" ? question.audio : spokenText(challenge.line, name, challenge.who.gender);
    void speakSpanishAs(text, challenge.who.gender, slow ? { rate: "slow" } : undefined);
  };

  /** The prompt with its blank drawn as a line. */
  const blanked = (prompt: string, hint?: string) => (
    <Box sx={{ px: 2, py: 0.75, borderRadius: 5, bgcolor: "rgba(255, 246, 229, 0.96)", border: "2px solid #c99a6b", color: "#5a3b28", fontWeight: 800, fontSize: 17, textAlign: "center" }}>
      {prompt.split("___").map((part, i, parts) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 ? <Box component="span" sx={{ display: "inline-block", minWidth: 70, borderBottom: "3px solid #c99a6b", mx: 0.5 }} /> : null}
        </span>
      ))}
      {hint ? (
        <Box component="span" sx={{ ml: 1, fontSize: 14, color: "#8a6a50" }}>
          ({hint})
        </Box>
      ) : null}
    </Box>
  );

  const typedForm = (placeholder: string) => (
    <Box component="form" onSubmit={submitTyped} sx={{ display: "flex", gap: 1, width: "100%", alignItems: "center" }}>
      <InputBase
        autoFocus
        value={attempt.typed}
        onChange={(event) => setAttempt({ ...attempt, typed: event.target.value })}
        placeholder={placeholder}
        inputProps={{ "aria-label": placeholder, autoComplete: "off", autoCorrect: "off", spellCheck: false, lang: "es" }}
        sx={{ flex: 1, px: 2, py: 0.75, borderRadius: 5, bgcolor: "rgba(255, 252, 245, 0.98)", border: "2px solid #c99a6b", color: "#3b2a1a", fontWeight: 700, fontSize: 17 }}
      />
      <GamePill onClick={() => submitTyped()} aria-label={t("check")}>
        <IconCheck size={18} />
        {t("check")}
      </GamePill>
    </Box>
  );

  return (
    <Stack spacing={3}>
    <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the game. */}
      <Grid size={{ xs: 12, md: 8 }}>
        <Box ref={screen} sx={fullscreen ? { bgcolor: "#3b2a1a", height: "100vh", overflow: "auto" } : undefined}>
        <Card elevation={9} sx={{ position: "relative", borderRadius: 3, overflow: "hidden", ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}) }}>
          {/* Game bar: the level, the leaderboard, the levels and fullscreen. */}
          <Box sx={{ px: 2, py: 1.1, bgcolor: "#7a4a2a", color: "#fff", display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
            <Tooltip title={t("passed", { passed: passedCount, total: CLAY_LEVELS.length })}>
              <Typography fontWeight={900} noWrap sx={{ flexGrow: 1, minWidth: 0 }}>
                {level.emoji} {level.cefr} · {level.title}
              </Typography>
            </Tooltip>
            <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
              {t("ranking")}
            </Button>
            {playing ? (
              <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={() => pauseGame(true)} sx={barButton}>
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
            <Tooltip title={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
              <IconButton size="small" onClick={toggleFullscreen} sx={{ color: "#fff" }} aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}>
                {fullscreen ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
              </IconButton>
            </Tooltip>
          </Box>
          <Box sx={{ position: "relative", aspectRatio: "16 / 9", ...(fullscreen ? { aspectRatio: "auto", flex: 1, minHeight: 360 } : {}), bgcolor: level.palette.sky }}>
            <Box ref={holder} sx={{ position: "absolute", inset: 0, "& canvas": { display: "block" } }} />

            {/* HUD */}
            {playing && !challenge ? (
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ position: "absolute", top: 12, left: 12, px: 1.75, py: 0.6, borderRadius: 5, bgcolor: "rgba(90, 59, 40, 0.55)", color: "#fff", fontWeight: 800, fontSize: 15, pointerEvents: "none" }}>
                <span>
                  🧱 {solved.length}/{level.challenges.length}
                </span>
              </Stack>
            ) : null}
            {/* The person answers back (the conversation goes on). */}
            {playing && !challenge && reply ? (
              <Stack direction="row" spacing={1} alignItems="center" sx={{ position: "absolute", top: 54, left: "50%", transform: "translateX(-50%)", width: "max-content", maxWidth: "min(620px, 90%)", px: 1.75, py: 0.75, borderRadius: 4, bgcolor: "rgba(255,255,255,.97)", border: "2px solid #2a3547", boxShadow: "0 3px 10px rgba(0,0,0,.2)" }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography component="div" sx={{ fontSize: 12, fontWeight: 800, color: "#5d87ff", lineHeight: 1.2 }}>
                    {reply.who}
                  </Typography>
                  <Typography component="div" sx={{ fontSize: 15, fontWeight: 700, color: "#2a3547", lineHeight: 1.3 }}>
                    {reply.text}
                  </Typography>
                </Box>
                <ButtonBase onClick={() => void speakSpanishAs(reply.speech, reply.gender)} aria-label={t("listen")} sx={{ borderRadius: "50%", p: 0.5, color: "#5d87ff", flexShrink: 0 }}>
                  <IconVolume size={20} />
                </ButtonBase>
              </Stack>
            ) : null}
            {playing && !challenge && flash && !reply ? (
              <Box sx={{ position: "absolute", top: 56, left: "50%", transform: "translateX(-50%)", width: "min(620px, 92%)", display: "flex", justifyContent: "center" }}>
                <Note>{flash}</Note>
              </Box>
            ) : null}

            {/* The challenge over the game. */}
            {challenge && question ? (
              <>
                <Stack spacing={0.75} alignItems="center" sx={{ position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", width: "min(660px, 84%)" }}>
                  {/* What the person says. */}
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1.75, py: 0.75, borderRadius: 4, bgcolor: "rgba(255,255,255,.97)", border: "2px solid #2a3547", boxShadow: "0 3px 10px rgba(0,0,0,.2)", maxWidth: "100%" }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography component="div" sx={{ fontSize: 12, fontWeight: 800, color: "#5d87ff", lineHeight: 1.2 }}>
                        {challenge.who.name}
                      </Typography>
                      <Typography component="div" sx={{ fontSize: 15, fontWeight: 700, color: "#2a3547", lineHeight: 1.3 }}>
                        {say(challenge.line)}
                      </Typography>
                    </Box>
                    <ButtonBase onClick={() => void speakSpanishAs(spokenText(challenge.line, name, challenge.who.gender), challenge.who.gender)} aria-label={t("listen")} sx={{ borderRadius: "50%", p: 0.5, color: "#5d87ff", flexShrink: 0 }}>
                      <IconVolume size={20} />
                    </ButtonBase>
                  </Stack>
                  {attempt.note ? <Note sx={{ bgcolor: "rgba(255, 228, 228, 0.97)", borderColor: "#d9534f" }}>💡 {attempt.note}</Note> : null}
                </Stack>
                <Box sx={{ position: "absolute", top: 12, right: 12 }}>
                  <GamePill onClick={leave} aria-label={t("leave")} sx={{ px: 1.25 }}>
                    <IconX size={18} />
                  </GamePill>
                </Box>

                <Stack spacing={1} alignItems="center" sx={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)", width: "min(700px, 94%)" }}>
                  <Note sx={{ fontSize: 12.5 }}>🧱 {t(`task.${question.type === "listen" ? (question.options ? "listen" : "dictation") : question.type}`)}</Note>

                  {question.type === "order" ? (
                    <>
                      <Stack direction="row" alignItems="center" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 0.75, minHeight: 44, px: 1.5, py: 0.75, borderRadius: 5, bgcolor: "rgba(255, 246, 229, 0.94)", border: "2px dashed #c99a6b", width: "100%" }}>
                        {attempt.placed.length ? (
                          attempt.placed.map((index, position) => <ClayWord key={index} word={words[index]!} color={position} onClick={() => removeWord(position)} melting={attempt.busy} />)
                        ) : (
                          <Typography variant="body2" sx={{ color: "#8a6a50", fontWeight: 700 }}>
                            {t("orderHere")}
                          </Typography>
                        )}
                        {attempt.placed.length && !attempt.busy ? (
                          <ButtonBase onClick={() => removeWord(attempt.placed.length - 1)} aria-label={t("clear")} sx={{ borderRadius: 2, p: 0.5, color: "#8a6a50" }}>
                            <IconBackspace size={20} />
                          </ButtonBase>
                        ) : null}
                      </Stack>
                      <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 0.75 }}>
                        {free.map((index, position) => (
                          <GamePill key={index} onClick={() => placeWord(index)} disabled={attempt.busy}>
                            <Keycap>{position + 1}</Keycap>
                            {words[index]}
                          </GamePill>
                        ))}
                      </Stack>
                    </>
                  ) : null}

                  {question.type === "choose" ? blanked(say(question.prompt), question.hint) : null}
                  {question.type === "write" ? (
                    <>
                      {blanked(say(question.prompt), question.hint)}
                      {typedForm(t("typeHere"))}
                    </>
                  ) : null}

                  {question.type === "listen" ? (
                    <>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <GamePill onClick={() => sayAgain()}>
                          <IconVolume size={18} />
                          {t("listenAgain")}
                        </GamePill>
                        <GamePill onClick={() => sayAgain(true)}>🐢 {t("slower")}</GamePill>
                      </Stack>
                      <Box sx={{ px: 2, py: 0.5, borderRadius: 5, bgcolor: "rgba(255, 246, 229, 0.96)", border: "2px solid #c99a6b", color: "#5a3b28", fontWeight: 800 }}>{question.prompt}</Box>
                      {question.answers ? typedForm(t("typeWhatYouHeard")) : null}
                    </>
                  ) : null}

                  {options ? (
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 0.75 }}>
                      {optionOrder.map((index, position) => {
                        const option = options[index]!;
                        const isWrong = attempt.wrong.includes(index);
                        return (
                          <GamePill key={option.text} onClick={() => pickOption(index)} disabled={isWrong} wrong={isWrong}>
                            <Keycap>{position + 1}</Keycap>
                            {option.text}
                          </GamePill>
                        );
                      })}
                    </Stack>
                  ) : null}

                  {question.type === "free" ? (
                    <>
                      <Box sx={{ px: 2, py: 0.75, borderRadius: 5, bgcolor: "rgba(255, 246, 229, 0.96)", border: "2px solid #c99a6b", color: "#5a3b28", fontWeight: 700, textAlign: "center" }}>
                        {question.prompt}
                      </Box>
                      {typedForm(t("typeYourAnswer"))}
                    </>
                  ) : null}

                  {question.type === "fix" ? (
                    <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 0.75, px: 1.5, py: 1, borderRadius: 5, bgcolor: "rgba(255, 246, 229, 0.94)", border: "2px solid #c99a6b" }}>
                      {question.words.map((word, index) => (
                        <ButtonBase
                          key={`${word}-${index}`}
                          onClick={() => pickWrongWord(index)}
                          disabled={attempt.wrong.includes(index)}
                          sx={{ px: 1, py: 0.25, borderRadius: 2, fontSize: 17, fontWeight: 800, color: attempt.wrong.includes(index) ? "#b0a090" : "#3b2a1a", textDecoration: attempt.wrong.includes(index) ? "line-through" : "none", "&:hover": { bgcolor: "rgba(201, 154, 107, .25)" } }}
                        >
                          {word}
                        </ButtonBase>
                      ))}
                    </Stack>
                  ) : null}
                </Stack>
              </>
            ) : null}

            {/* Screens */}
            {!playing ? (
              <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, bgcolor: "rgba(90, 59, 40, 0.25)" }}>
                <Stack alignItems="center" spacing={1.25} sx={{ bgcolor: "rgba(255, 250, 240, .96)", borderRadius: 5, px: 3.5, py: 2.5, maxWidth: 440, textAlign: "center", boxShadow: 10, border: "3px solid #e9c9a6" }}>
                  {failed ? (
                    <Alert severity="error">{t("loadError")}</Alert>
                  ) : status === "ready" ? (
                    <>
                      {chosen === null && levelIndex > 0 ? (
                        <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.3, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 12, fontWeight: 800 }}>
                          <IconPlayerTrackNext size={14} />
                          {t("resumeLevel", { n: levelIndex + 1 })}
                        </Typography>
                      ) : null}
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Chip size="small" label={t("levelLabel", { cefr: level.cefr, n: levelIndex + 1 })} sx={{ bgcolor: CEFR_COLORS[level.cefr], color: "#fff", fontWeight: 800 }} />
                        {record ? <Stars count={record.stars} size={18} /> : null}
                      </Stack>
                      <Typography variant="h5" fontWeight={800}>
                        {level.emoji} {level.title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {level.intro}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#8a6a50", fontWeight: 700 }}>
                        💬 {t("talkTo", { people: people.map((person) => person.name).join(" · ") })}
                      </Typography>
                      <Button variant="contained" startIcon={<IconPlayerPlay size={18} />} onClick={start} disabled={!state || !unlocked(levelIndex)}>
                        {!unlocked(levelIndex) ? t("locked") : state ? t("start") : t("loading")}
                      </Button>
                      {levelIndex > 0 ? (
                        <Button size="small" startIcon={<IconRefresh size={15} />} onClick={() => chooseLevel(0)} sx={{ fontWeight: 800 }}>
                          {t("fromStart")}
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Typography variant="h5" fontWeight={800}>
                        {t("won")}
                      </Typography>
                      <Stars count={clayStars(mistakes)} size={30} />
                      <Typography variant="body2" color="text.secondary">
                        {t("wonText", { mistakes })}
                      </Typography>
                      <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "center", gap: 1 }}>
                        {nextLevel !== null ? (
                          <Button variant="contained" endIcon={<IconArrowRight size={18} />} onClick={() => chooseLevel(nextLevel)}>
                            {t("nextLevel")}
                          </Button>
                        ) : null}
                        <Button variant={nextLevel === null ? "contained" : "outlined"} startIcon={<IconRefresh size={18} />} onClick={start}>
                          {t("again")}
                        </Button>
                        <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={() => setMapOpen(true)}>
                          {tp("chooseLevel")}
                        </Button>
                      </Stack>
                    </>
                  )}
                </Stack>
              </Stack>
            ) : null}
          </Box>

          {/* On-screen controls (phones and tablets). */}
          <Stack direction="row" justifyContent="space-between" sx={{ p: 1.5, display: { xs: "flex", lg: "none" }, userSelect: "none", touchAction: "none" }}>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" size="large" {...holdProps("left")} aria-label={t("moveLeft")} sx={{ minWidth: 64, height: 56 }}>
                <IconChevronLeft size={30} />
              </Button>
              <Button variant="outlined" size="large" {...holdProps("right")} aria-label={t("moveRight")} sx={{ minWidth: 64, height: 56 }}>
                <IconChevronRight size={30} />
              </Button>
            </Stack>
            <Button variant="contained" size="large" {...holdProps("jump")} aria-label={t("jump")} sx={{ minWidth: 96, height: 56 }}>
              <IconArrowBigUpLines size={30} />
            </Button>
          </Stack>

          {/* The levels and the leaderboard, in windows over the game. */}
          <CandyMapDialog tone="clay" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { passed: passedCount, total: CLAY_LEVELS.length })}>
            <ClayLevelList
              current={levelIndex}
              unlocked={unlocked}
              stars={(index) => records[clayLevelRecord(CLAY_LEVELS[index]!.id)]?.stars ?? 0}
              onPick={(index) => {
                chooseLevel(index);
                setMapOpen(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="clay" tone="clay" open={ranking} onClose={() => setRanking(false)} />
          {/* The pause menu: resume, choose another level or end this one (not completed). */}
          <GamePauseDialog
            open={paused}
            tone="clay"
            onResume={() => pauseGame(false)}
            onLevels={() => {
              quit();
              setMapOpen(true);
            }}
            onQuit={quit}
          />
        </Card>
        </Box>
      </Grid>

      {/* Right: this conversation, a tip and everything said. */}
      <Grid size={{ xs: 12, md: 4 }}>
        <Stack spacing={2}>
          <Card elevation={9} sx={{ borderRadius: 3, background: "linear-gradient(180deg, #fff1dc 0%, #fff 60%)" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 0.5 }}>
                {level.emoji} {t("scene")}
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {level.intro}
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 1.25 }}>
                {people.map((person) => (
                  <Chip key={person.name} size="small" label={`${person.gender === "female" ? "👩" : "👨"} ${person.name}`} sx={{ fontWeight: 700, bgcolor: "#fff8ee", border: "1px solid #e9c9a6" }} />
                ))}
              </Stack>
              <Stack spacing={0.75}>
                {level.challenges.map((item, index) => {
                  const ok = solved.includes(item.id);
                  return (
                    <Stack key={item.id} direction="row" spacing={1} alignItems="center" sx={{ opacity: ok ? 0.7 : 1 }}>
                      {ok ? <IconCircleCheckFilled size={18} color="#2fa36b" /> : <IconCircle size={18} />}
                      <Typography variant="body2" sx={{ textDecoration: ok ? "line-through" : "none" }}>
                        {t("turn", { n: index + 1 })} · {t(`task.${item.question.type === "listen" ? (item.question.options ? "listen" : "dictation") : item.question.type}`)}{" "}
                        <Typography component="span" variant="caption" color="text.secondary">
                          ({item.who.name.toLowerCase()})
                        </Typography>
                      </Typography>
                    </Stack>
                  );
                })}
                <Stack direction="row" spacing={1} alignItems="center">
                  {status === "won" ? <IconCircleCheckFilled size={18} color="#2fa36b" /> : <IconCircle size={18} />}
                  <Typography variant="body2">{t("missionGoal", { place: level.place.toLowerCase() })}</Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          <Card elevation={9} sx={{ borderRadius: 3, bgcolor: "#fff8ee" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.75 }}>
                <IconBulb size={20} />
                <Typography variant="overline" fontWeight={700} lineHeight={1.4}>
                  {t("tip")}
                </Typography>
              </Stack>
              <Typography variant="h6">{tip.title}</Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {tip.text}
              </Typography>
              {tip.words.length ? (
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 1.25 }}>
                  {tip.words.map((word) => (
                    <Chip key={word} size="small" icon={<IconVolume size={14} />} label={word} onClick={() => void speakSpanishAs(word, "female")} variant="outlined" />
                  ))}
                </Stack>
              ) : null}
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                🎮 {t("controlsLine")}
              </Typography>
            </CardContent>
          </Card>

          <Card elevation={9} sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>
                💬 {t("conversation")}
              </Typography>
              {dialog.length ? (
                <Stack spacing={0.75}>
                  {dialog.map((line, index) => (
                    <Stack key={index} direction="row" spacing={0.5} alignItems="flex-start" sx={{ alignSelf: line.me ? "flex-end" : "flex-start", maxWidth: "92%" }}>
                      <Box sx={{ px: 1.25, py: 0.6, borderRadius: 3, bgcolor: line.me ? "#e7f0ff" : "#fff3e2", border: "1px solid", borderColor: line.me ? "#bcd2ff" : "#efd3b0" }}>
                        <Typography component="div" sx={{ fontSize: 11, fontWeight: 800, color: line.me ? "#3a63c4" : "#b5651d" }}>
                          {line.who}
                        </Typography>
                        <Typography variant="body2">{line.text}</Typography>
                      </Box>
                      <ButtonBase onClick={() => void speakSpanishAs(line.speech, line.gender)} aria-label={t("listen")} sx={{ borderRadius: "50%", p: 0.5, color: "#5d87ff", flexShrink: 0 }}>
                        <IconVolume size={15} />
                      </ButtonBase>
                    </Stack>
                  ))}
                </Stack>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {t("conversationEmpty")}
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

/** The trip: six CEFR bands, two conversations each, every scene with its picture and stars. */
function ClayLevelList({ current, unlocked, stars, onPick }: { current: number; unlocked: (index: number) => boolean; stars: (index: number) => number; onPick: (index: number) => void }) {
  const t = useTranslations("student.games.clay");
  const bands = [...new Set(CLAY_LEVELS.map((level) => level.cefr))];
  return (
    <Stack spacing={1}>
      {bands.map((cefr) => (
        <Stack key={cefr} direction="row" spacing={1} alignItems="stretch">
          <Box sx={{ width: 44, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 2, bgcolor: CEFR_COLORS[cefr], color: "#fff", fontWeight: 900 }}>{cefr}</Box>
          {CLAY_LEVELS.map((level, index) => {
            if (level.cefr !== cefr) return null;
            const open = unlocked(index);
            const earned = stars(index);
            const selected = index === current;
            return (
              <ButtonBase
                key={level.id}
                disabled={!open}
                onClick={() => onPick(index)}
                sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 1.25, px: 1.25, py: 0.9, borderRadius: 3, textAlign: "left", bgcolor: open ? "#fff" : "rgba(255,255,255,.5)", border: "2px solid", borderColor: selected ? CEFR_COLORS[cefr] : "rgba(0,0,0,.08)", boxShadow: selected ? `0 0 0 3px ${CEFR_COLORS[cefr]}44` : "none", opacity: open ? 1 : 0.6, transition: "transform .15s", "&:hover": { transform: open ? "translateY(-2px)" : "none" } }}
              >
                <Box sx={{ fontSize: 30, lineHeight: 1, filter: open ? "none" : "grayscale(1)" }}>{level.emoji}</Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={900} noWrap>
                    {index + 1}. {level.title}
                  </Typography>
                  {open ? (
                    <Box sx={{ fontSize: 13, lineHeight: 1, color: "#ffb300", letterSpacing: 1 }}>{"★".repeat(earned) + "☆".repeat(3 - earned)}</Box>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                      <IconLock size={13} /> {t("locked")}
                    </Typography>
                  )}
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
      ))}
    </Stack>
  );
}

const WORD_COLORS = ["#f28c8c", "#f6c177", "#9ad0a6", "#8fb8f0", "#c5a3e6", "#f5a3c7"];

/** A placed word: a little ball of clay (click it to take it back). */
function ClayWord({ word, color, onClick, melting }: { word: string; color: number; onClick: () => void; melting: boolean }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        px: 1.5,
        py: 0.5,
        borderRadius: 5,
        bgcolor: WORD_COLORS[color % WORD_COLORS.length],
        color: "#3b2a1a",
        fontWeight: 800,
        fontSize: 16,
        boxShadow: "inset 0 -3px 0 rgba(0,0,0,.15), 0 2px 4px rgba(0,0,0,.15)",
        transition: "transform .5s, opacity .5s",
        transform: melting ? "translateY(10px) scaleY(.6)" : "none",
        opacity: melting ? 0.4 : 1,
      }}
    >
      {word}
    </ButtonBase>
  );
}
