"use client";

import { useState } from "react";
import Link from "next/link";
import { keyframes } from "@emotion/react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconBolt,
  IconHeart,
  IconHeartFilled,
  IconLock,
  IconMap,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerTrackNext,
  IconRefresh,
  IconSword,
  IconTrophy,
  IconVolume,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { CEFR_COLORS, CandyMapDialog, remember, useGameFullscreen, useRemembered } from "@/features/games/components/candy-words/candy-parts";
import { freshGenerated, pickOne } from "@/features/games/components/fresh-picks";
import { GameLeaderboardDialog } from "@/features/games/components/game-leaderboard";
import { GamePauseDialog } from "@/features/games/components/game-pause";
import { Stars } from "@/features/games/components/game-parts";
import { saveGameRecord, useGameRecords } from "@/features/games/components/use-game-records";
import {
  acceptedForms,
  canAsk,
  CONJUGATION_LEVELS,
  conjugationLevelRecord,
  conjugationStars,
  IMPERATIVE_PERSONS,
  PERSONS,
  personsFor,
  SUBJUNCTIVE_TENSES,
  TENSE_CUES,
  taskTopics,
  tenseExample,
  topicSkin,
  verbOf,
  type BattleTopic,
  type ConjugationLevel,
  type PersonIndex,
  type Tense,
} from "@/features/games/data/conjugation";
import { GRAMMAR_CUES, GRAMMAR_EXAMPLES, grammarItems, type GrammarTopic } from "@/features/games/data/grammar-drills";
import { speakSpanish } from "@/lib/spanish-tts";

/*
 * "Conjugación en combate": 99 duels (A1 to C2), one monster per level. Some
 * levels ask verbs, others plurals, feminines, articles, agreement…
 * A right form hits the monster (more with a streak), a wrong one costs a heart.
 */

const BASE_DAMAGE = 15;
const ACCENTS = ["á", "é", "í", "ó", "ú", "ñ"];

const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-10px) rotate(-4deg); }
  40% { transform: translateX(10px) rotate(4deg); }
  60% { transform: translateX(-6px); }
  80% { transform: translateX(6px); }
`;
const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
`;
const floatUp = keyframes`
  0% { opacity: 0; transform: translateY(10px) scale(.8); }
  20% { opacity: 1; transform: translateY(0) scale(1.1); }
  100% { opacity: 0; transform: translateY(-40px) scale(1); }
`;
const flash = keyframes`
  0%, 100% { background-color: transparent; }
  30% { background-color: rgba(250, 137, 107, 0.25); }
`;

type Question = {
  key: string;
  topic: BattleTopic;
  cue: string;
  /** The line with the gap ("yo ___", "el lápiz → ___"). */
  prompt: string;
  hintWord: string;
  hintMeaning: string;
  answers: string[];
  /** What "Escuchar" reads, with the answer in place of "{answer}". */
  say: string;
};
type Result = { kind: "hit" | "accent" | "miss"; answer: string; damage: number };

const stripAccents = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");
const clean = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
const keyOf = (question: Question) => question.key;
const isTense = (topic: BattleTopic): topic is Tense => topic in TENSE_CUES;

function verbQuestion(tense: Tense, infinitive: string, person: PersonIndex): Question {
  const verb = verbOf(infinitive);
  const subjunctive = SUBJUNCTIVE_TENSES.includes(tense);
  const label = tense === "imperativo" ? `(${IMPERATIVE_PERSONS[person]})` : PERSONS[person];
  return {
    key: `${infinitive}|${tense}|${person}`,
    topic: tense,
    cue: TENSE_CUES[tense],
    prompt: `${label} ___`,
    hintWord: infinitive,
    hintMeaning: verb.meaning,
    answers: acceptedForms(verb, tense, person),
    say: tense === "imperativo" ? "{answer}" : `${subjunctive ? "que " : ""}${PERSONS[person].split(" / ")[0]} {answer}`,
  };
}

function grammarQuestion(topic: GrammarTopic, item: ReturnType<typeof grammarItems>[number]): Question {
  return {
    key: item.key,
    topic,
    cue: GRAMMAR_CUES[topic],
    prompt: item.prompt,
    hintWord: item.hintWord,
    hintMeaning: item.hintMeaning,
    answers: item.answers,
    say: item.prompt.replace("___", "{answer}"),
  };
}

/** A question of the level that was not asked recently (in this browser) nor in the last rounds. */
function makeQuestion(level: ConjugationLevel, recent: string[]): Question {
  return freshGenerated(
    `conjugation-${level.number}`,
    () => {
      const task = pickOne(level.tasks);
      if (task.kind === "grammar") return grammarQuestion(task.topic, pickOne(grammarItems(task.topic, task.tier)));
      const tense = pickOne(task.tenses);
      const infinitive = pickOne(task.verbs);
      if (!canAsk(verbOf(infinitive), tense)) return null;
      // Don't ask the same verb twice in a row.
      if (recent.at(-1)?.startsWith(`${infinitive}|`)) return null;
      return verbQuestion(tense, infinitive, pickOne(personsFor(tense)));
    },
    keyOf,
    recent,
  );
}

/** A friendly blob monster; the boss wears a crown. */
function MonsterArt({ level, hurt, defeated, size }: { level: ConjugationLevel; hurt: boolean; defeated: boolean; size?: number }) {
  const boss = level.monster === "boss";
  return (
    <Box
      component="svg"
      viewBox="0 0 200 180"
      sx={{
        width: size ?? { xs: 150, sm: 190 },
        height: "auto",
        animation: hurt ? `${shake} .45s ease` : defeated ? "none" : `${bob} 2.4s ease-in-out infinite`,
        opacity: defeated ? 0.35 : 1,
        filter: defeated ? "grayscale(1)" : "none",
        transition: "opacity .6s",
      }}
    >
      <ellipse cx="100" cy="168" rx="62" ry="9" fill="#000" opacity=".12" />
      <path
        d="M40 150 Q20 70 70 40 Q100 22 130 40 Q180 70 160 150 Q150 162 140 150 Q130 162 120 150 Q110 162 100 150 Q90 162 80 150 Q70 162 60 150 Q50 162 40 150 Z"
        fill={level.color}
        stroke={level.accent}
        strokeWidth="4"
      />
      {boss ? (
        <path d="M66 36 L72 8 L88 26 L100 4 L112 26 L128 8 L134 36 Z" fill="#f2b705" stroke="#b8860b" strokeWidth="3" strokeLinejoin="round" />
      ) : (
        <path d="M70 40 L62 14 L84 34 Z M130 40 L138 14 L116 34 Z" fill={level.accent} />
      )}
      <circle cx="78" cy="86" r="16" fill="#fff" />
      <circle cx="122" cy="86" r="16" fill="#fff" />
      {defeated ? (
        <g stroke="#2b2b2b" strokeWidth="4" strokeLinecap="round">
          <path d="M70 78 L86 94 M86 78 L70 94" />
          <path d="M114 78 L130 94 M130 78 L114 94" />
        </g>
      ) : (
        <>
          <circle cx={hurt ? 76 : 81} cy="88" r="7" fill="#2b2b2b" />
          <circle cx={hurt ? 120 : 125} cy="88" r="7" fill="#2b2b2b" />
          <path d="M62 66 L90 72 M138 66 L110 72" stroke="#2b2b2b" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      <path
        d={hurt || defeated ? "M80 126 Q100 112 120 126" : "M76 118 Q100 138 124 118"}
        stroke="#2b2b2b"
        strokeWidth="4"
        fill={hurt || defeated ? "none" : "#fff"}
        strokeLinecap="round"
      />
      {!hurt && !defeated ? <path d="M88 124 L92 132 L96 125 M104 125 L108 132 L112 124" fill="#fff" stroke="#2b2b2b" strokeWidth="2" /> : null}
    </Box>
  );
}

function useMonsterName() {
  const t = useTranslations("student.games.conjugation");
  // Each episode has its own monster: the family name of its topic plus a nickname.
  return (level: ConjugationLevel) => (level.monster === "boss" ? t("monsters.boss.name", { cefr: level.cefr }) : `${t(`monsters.${level.monster}.name`)} ${level.title}`);
}

function topicExample(topic: BattleTopic): string {
  return isTense(topic) ? tenseExample(topic) : GRAMMAR_EXAMPLES[topic];
}

/* ---------------------------------------------------------------- battle */

type BattleState = {
  question: Question;
  recent: string[];
  hp: number;
  hearts: number;
  streak: number;
  hits: number;
  round: number;
  result: Result | null;
};

function startState(level: ConjugationLevel): BattleState {
  const question = makeQuestion(level, []);
  return { question, recent: [keyOf(question)], hp: level.hp, hearts: level.hearts, streak: 0, hits: 0, round: 0, result: null };
}

function Battle({
  level,
  onExit,
  onNext,
  onPause,
  onOver,
  onLevels,
}: {
  level: ConjugationLevel;
  onExit: () => void;
  onNext: (() => void) | null;
  /** Opens the pause menu (while fighting). */
  onPause: () => void;
  /** Tells the game whether the battle is over (won or lost): then other levels can be chosen. */
  onOver: (over: boolean) => void;
  onLevels: () => void;
}) {
  const t = useTranslations("student.games.conjugation");
  const tp = useTranslations("student.games.pause");
  const monsterName = useMonsterName();
  const [state, setState] = useState<BattleState>(() => startState(level));
  const [text, setText] = useState("");
  const { question, hp, hearts, streak, hits, round, result } = state;

  const won = hp <= 0;
  const lost = hearts <= 0;
  const over = won || lost;
  const skin = topicSkin(question.topic);
  const [before, after] = question.prompt.split("___");

  function attack() {
    if (result || over || !text.trim()) return;
    const typed = clean(text);
    const answer = question.answers[0]!;
    let next: Result;
    if (question.answers.includes(typed)) {
      next = { kind: "hit", answer: typed, damage: BASE_DAMAGE + Math.min(streak, 3) * 5 };
    } else if (question.answers.some((form) => stripAccents(form) === stripAccents(typed))) {
      next = { kind: "accent", answer, damage: Math.round(BASE_DAMAGE / 2) };
    } else {
      next = { kind: "miss", answer, damage: 0 };
    }
    const nextHp = Math.max(0, hp - next.damage);
    const nextHearts = next.kind === "miss" ? hearts - 1 : hearts;
    if (nextHp <= 0) saveGameRecord(conjugationLevelRecord(level.number), conjugationStars(nextHearts, level.hearts));
    if (nextHp <= 0 || nextHearts <= 0) onOver(true);
    setState({
      ...state,
      result: next,
      round: round + 1,
      hp: nextHp,
      hearts: nextHearts,
      streak: next.kind === "miss" ? 0 : streak + 1,
      hits: next.kind === "miss" ? hits : hits + 1,
    });
  }

  function nextQuestion() {
    const recent = state.recent.slice(-6);
    const fresh = makeQuestion(level, recent);
    setState({ ...state, question: fresh, recent: [...recent, keyOf(fresh)], result: null });
    setText("");
  }

  function restart() {
    setState(startState(level));
    setText("");
    onOver(false);
  }

  const sayAnswer = (answer: string) => speakSpanish(question.say.replace("{answer}", answer));

  return (
    <Box sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", bgcolor: "background.paper" }}>
      {/* In fullscreen the arena and the question panel fill the screen. */}
      <Grid container sx={{ flex: 1 }}>
        {/* Left: the monster. */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Box
            key={result?.kind === "miss" ? `flash-${round}` : "arena"}
            sx={{
              position: "relative",
              height: "100%",
              px: 2.5,
              py: 2,
              display: "flex",
              flexDirection: "column",
              background: `linear-gradient(180deg, ${level.color}40 0%, ${level.color}10 100%)`,
              borderRight: { md: 1 },
              borderBottom: { xs: 1, md: 0 },
              borderColor: { xs: "divider", md: "divider" },
              animation: result?.kind === "miss" ? `${flash} .5s ease` : "none",
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              {over ? (
                <Box />
              ) : (
                <Button size="small" startIcon={<IconPlayerPause size={16} />} onClick={onPause}>
                  {tp("pause")}
                </Button>
              )}
              <Stack direction="row" spacing={0.25} sx={{ color: "error.main" }} aria-label={t("heartsLeft", { count: hearts })}>
                {Array.from({ length: level.hearts }, (_, index) =>
                  index < hearts ? <IconHeartFilled key={index} size={22} /> : <IconHeart key={index} size={22} />,
                )}
              </Stack>
            </Stack>
            <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ position: "relative", flexGrow: 1, py: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip size="small" label={`${level.cefr} · ${t("level", { n: level.number })}`} sx={{ bgcolor: CEFR_COLORS[level.cefr], color: "#fff", fontWeight: 800 }} />
              </Stack>
              <Typography variant="h5" align="center">
                {monsterName(level)}
              </Typography>
              <Box sx={{ width: "100%", maxWidth: 280 }}>
                <LinearProgress
                  variant="determinate"
                  value={(hp / level.hp) * 100}
                  color={hp / level.hp > 0.5 ? "success" : hp / level.hp > 0.25 ? "warning" : "error"}
                  sx={{ height: 12, borderRadius: 6 }}
                />
                <Typography variant="caption" color="text.secondary">
                  {t("hp", { hp, max: level.hp })}
                </Typography>
              </Box>
              <Box key={`m-${round}`}>
                <MonsterArt level={level} hurt={Boolean(result && result.kind !== "miss") && !won} defeated={won} />
              </Box>
              {result && result.damage > 0 ? (
                <Typography
                  key={`d-${round}`}
                  variant="h4"
                  sx={{ position: "absolute", top: "40%", right: "12%", color: "error.main", fontWeight: 800, animation: `${floatUp} 1s ease forwards` }}
                >
                  −{result.damage}
                </Typography>
              ) : null}
              <Box sx={{ minHeight: 32 }}>
                {streak >= 2 && !over ? (
                  <Chip icon={<IconBolt size={16} />} color="warning" label={t("combo", { count: streak })} sx={{ fontWeight: 700 }} />
                ) : null}
              </Box>
            </Stack>
          </Box>
        </Grid>

        {/* Right: the question and the answer. */}
        <Grid size={{ xs: 12, md: 7 }}>
          <CardContent sx={{ p: { xs: 2.5, md: 3.5 }, height: "100%", display: "flex", flexDirection: "column", justifyContent: "center" }}>
            {over ? (
              <Stack spacing={2} alignItems="center" textAlign="center">
                <Typography variant="h4">{won ? t("won") : t("lost")}</Typography>
                {won ? <Stars count={conjugationStars(hearts, level.hearts)} size={34} /> : null}
                <Typography color="text.secondary">{won ? t("wonText", { hits }) : t("lostText")}</Typography>
                <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1, justifyContent: "center" }}>
                  {won && onNext ? (
                    <Button variant="contained" endIcon={<IconArrowRight size={18} />} onClick={onNext}>
                      {t("nextLevel")}
                    </Button>
                  ) : null}
                  <Button variant={won && onNext ? "outlined" : "contained"} startIcon={<IconRefresh size={18} />} onClick={restart}>
                    {won ? t("again") : t("retry")}
                  </Button>
                  <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={onLevels}>
                    {tp("chooseLevel")}
                  </Button>
                  <Button variant="outlined" startIcon={<IconArrowLeft size={18} />} onClick={onExit}>
                    {t("map")}
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <Stack spacing={2.5}>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                  <Chip label={t(`monsters.${question.topic}.tense`)} sx={{ bgcolor: `${skin.color}55`, fontWeight: 700 }} />
                  <Chip variant="outlined" label={`${t("tip")}: ${topicExample(question.topic)}`} />
                </Stack>
                <Box sx={{ textAlign: "center", py: 1.5, borderRadius: 2, bgcolor: "grey.50" }}>
                  <Typography variant="subtitle1" color="text.secondary" sx={{ fontStyle: "italic" }}>
                    {question.cue}
                  </Typography>
                  <Typography variant="h3" component="p" sx={{ fontWeight: 800, fontSize: { xs: 30, sm: 40 } }}>
                    {before}
                    <Box component="span" sx={{ color: "primary.main" }}>
                      ___
                    </Box>
                    {after}
                  </Typography>
                  <Typography variant="h6" color="text.secondary" sx={{ mt: 1 }}>
                    <b>{question.hintWord}</b> · {question.hintMeaning}
                  </Typography>
                </Box>

                {result ? (
                  <Stack spacing={1.5}>
                    <Alert
                      severity={result.kind === "hit" ? "success" : result.kind === "accent" ? "info" : "error"}
                      action={
                        <Button size="small" color="inherit" startIcon={<IconVolume size={16} />} onClick={() => sayAnswer(result.answer)}>
                          {t("listen")}
                        </Button>
                      }
                    >
                      {result.kind === "hit"
                        ? t("hit", { answer: result.answer })
                        : result.kind === "accent"
                          ? t("accent", { answer: result.answer })
                          : t("miss", { answer: result.answer })}
                    </Alert>
                    <Box>
                      <Button variant="contained" size="large" endIcon={<IconArrowRight size={20} />} onClick={nextQuestion} autoFocus>
                        {t("next")}
                      </Button>
                    </Box>
                  </Stack>
                ) : (
                  <Stack spacing={1.25}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                      <TextField
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            // Keep the Enter from also pressing the "Siguiente" button that gets the focus.
                            event.preventDefault();
                            attack();
                          }
                        }}
                        placeholder={t("placeholder")}
                        autoFocus
                        autoComplete="off"
                        slotProps={{ htmlInput: { autoCapitalize: "none", spellCheck: false, lang: "es", "aria-label": t("placeholder"), style: { fontSize: 20 } } }}
                        sx={{ flexGrow: 1 }}
                      />
                      <Button variant="contained" size="large" color="error" startIcon={<IconSword size={20} />} onClick={attack} disabled={!text.trim()}>
                        {t("attack")}
                      </Button>
                    </Stack>
                    <Stack direction="row" spacing={0.75}>
                      {ACCENTS.map((letter) => (
                        <Button
                          key={letter}
                          size="small"
                          variant="outlined"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => setText((value) => value + letter)}
                          sx={{ minWidth: 38, fontSize: 16, textTransform: "none" }}
                        >
                          {letter}
                        </Button>
                      ))}
                    </Stack>
                  </Stack>
                )}
              </Stack>
            )}
          </CardContent>
        </Grid>
      </Grid>
    </Box>
  );
}

/* ------------------------------------------------------------------- map */

const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** The levels as small battle cards (tinted by their monster), one CEFR band at a time. */
function LevelGrid({
  current,
  unlocked,
  stars,
  onPick,
}: {
  current: number;
  unlocked: (number: number) => boolean;
  stars: (number: number) => number;
  onPick: (number: number) => void;
}) {
  const monsterName = useMonsterName();
  const [band, setBand] = useState<string | null>(null);
  const shown = band ?? CONJUGATION_LEVELS[current - 1]?.cefr ?? "A1";
  return (
    <>
      <ToggleButtonGroup exclusive size="small" fullWidth value={shown} onChange={(_, value: string | null) => value && setBand(value)} sx={{ mb: 1.5 }}>
        {BANDS.map((cefr) => (
          <ToggleButton key={cefr} value={cefr} sx={{ px: 0.5, fontWeight: 900 }}>
            {cefr}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: 1 }}>
        {CONJUGATION_LEVELS.filter((item) => item.cefr === shown).map((item) => {
          const open = unlocked(item.number);
          const boss = item.monster === "boss";
          const earned = stars(item.number);
          const selected = item.number === current;
          return (
            <ButtonBase
              key={item.number}
              disabled={!open}
              onClick={() => {
                setBand(null);
                onPick(item.number);
              }}
              title={`${item.number}. ${monsterName(item)}`}
              sx={{
                position: "relative",
                height: 68,
                borderRadius: 2,
                overflow: "hidden",
                color: open ? "#2b2b2b" : "text.disabled",
                bgcolor: open ? `${item.color}33` : "grey.100",
                border: 2,
                borderColor: selected ? item.accent : boss && open ? "#f2b705" : open ? `${item.color}99` : "grey.300",
                boxShadow: selected ? `0 0 0 3px ${item.color}66` : "none",
                transition: "transform .15s, box-shadow .15s",
                "&:hover": { transform: "translateY(-2px)", boxShadow: `0 4px 10px ${item.color}55` },
              }}
            >
              {/* A tiny monster of the level in the corner. */}
              <Box component="svg" viewBox="0 0 200 180" sx={{ position: "absolute", right: 4, bottom: 3, width: 22, opacity: open ? (earned ? 0.75 : 1) : 0.35, filter: open && !earned ? "none" : "grayscale(1)", transform: earned ? "rotate(-12deg)" : "none" }}>
                {boss ? <path d="M66 36 L72 8 L88 26 L100 4 L112 26 L128 8 L134 36 Z" fill="#f2b705" /> : <path d="M70 40 L62 14 L84 34 Z M130 40 L138 14 L116 34 Z" fill={item.accent} />}
                <path
                  d="M40 150 Q20 70 70 40 Q100 22 130 40 Q180 70 160 150 Q150 162 140 150 Q130 162 120 150 Q110 162 100 150 Q90 162 80 150 Q70 162 60 150 Q50 162 40 150 Z"
                  fill={item.color}
                  stroke={item.accent}
                  strokeWidth="10"
                />
                {earned ? (
                  // Beaten: X eyes and a flat mouth.
                  <g stroke="#2b2b2b" strokeWidth="12" strokeLinecap="round" fill="none">
                    <path d="M64 74 L92 102 M92 74 L64 102 M108 74 L136 102 M136 74 L108 102" />
                    <path d="M80 128 L120 128" />
                  </g>
                ) : (
                  <>
                    <circle cx="78" cy="88" r="18" fill="#fff" />
                    <circle cx="122" cy="88" r="18" fill="#fff" />
                    <circle cx="82" cy="90" r="8" fill="#2b2b2b" />
                    <circle cx="126" cy="90" r="8" fill="#2b2b2b" />
                  </>
                )}
              </Box>
              <Box sx={{ position: "absolute", top: 6, left: 8, color: open ? "inherit" : "text.disabled" }}>{open ? null : <IconLock size={13} />}</Box>
              <Box sx={{ position: "absolute", top: 9, left: 0, right: 0, textAlign: "center", fontSize: 20, fontWeight: 900, lineHeight: 1 }}>{item.number}</Box>
              <Box sx={{ position: "absolute", left: 0, right: 0, top: 34, textAlign: "center", fontSize: 10, lineHeight: 1, color: "#e0a800", letterSpacing: 0.5 }}>
                {earned ? "★".repeat(earned) + "☆".repeat(3 - earned) : ""}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
    </>
  );
}

/** The last level played, remembered in this browser. */
const LAST_LEVEL = "spanglish.conjugation.last";

export function ConjugationBattle() {
  const t = useTranslations("student.games.conjugation");
  const tp = useTranslations("student.games.pause");
  const monsterName = useMonsterName();
  const records = useGameRecords();
  const [chosen, setChosen] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  /** The battle on screen is over (won or lost): other levels can be chosen. */
  const [ended, setEnded] = useState(false);
  /** The pause menu is open. */
  const [paused, setPaused] = useState(false);
  const [battle, setBattle] = useState(0);
  const [mapOpen, setMapOpen] = useState(false);
  const [ranking, setRanking] = useState(false);
  const { holder, fullscreen, toggleFullscreen } = useGameFullscreen();

  const passed = (number: number) => Boolean(records[conjugationLevelRecord(number)]);
  const unlocked = (number: number) => {
    const level = CONJUGATION_LEVELS[number - 1];
    const previous = CONJUGATION_LEVELS[number - 2];
    return number === 1 || !previous || previous.cefr !== level?.cefr || passed(number - 1);
  };
  // Opens where the student left off: the last level played (or the next one, if it was passed).
  const firstOpen = CONJUGATION_LEVELS.find((item) => !passed(item.number))?.number ?? CONJUGATION_LEVELS.length;
  const last = Number(useRemembered(LAST_LEVEL) ?? Number.NaN);
  const resume = Number.isInteger(last) && last >= 1 && last <= CONJUGATION_LEVELS.length ? (passed(last) && last < CONJUGATION_LEVELS.length ? last + 1 : last) : firstOpen;
  const levelNumber = chosen ?? resume;
  const level = CONJUGATION_LEVELS[levelNumber - 1]!;
  const passedCount = CONJUGATION_LEVELS.filter((item) => passed(item.number)).length;

  const pick = (number: number) => {
    setChosen(number);
    remember(LAST_LEVEL, String(number));
  };
  function play(number: number) {
    pick(number);
    setBattle((value) => value + 1);
    setEnded(false);
    setPaused(false);
    setPlaying(true);
  }
  /** Leaves the battle (from the pause menu: the level is not passed). */
  const leave = () => {
    setPaused(false);
    setPlaying(false);
  };
  const fighting = playing && !ended;

  const record = records[conjugationLevelRecord(level.number)];
  const topics = [...new Set(level.tasks.flatMap(taskTopics))];
  const next = CONJUGATION_LEVELS[level.number];
  const barButton = { color: "#fff", borderRadius: 99, px: 1.25, fontWeight: 800, textTransform: "none", bgcolor: "rgba(255,255,255,.12)", "&:hover": { bgcolor: "rgba(255,255,255,.22)" }, "&.Mui-disabled": { color: "rgba(255,255,255,.4)" } } as const;

  return (
    <Stack spacing={3}>
      <Grid container spacing={2.5} alignItems="flex-start">
      {/* Left: the game. */}
      <Grid size={{ xs: 12, md: 8 }}>
      <Box ref={holder} sx={fullscreen ? { bgcolor: "#1d1430", height: "100vh", overflow: "auto" } : undefined}>
        <Card elevation={9} sx={{ position: "relative", borderRadius: 3, overflow: "hidden", ...(fullscreen ? { borderRadius: 0, minHeight: "100vh", display: "flex", flexDirection: "column" } : {}) }}>
          {/* Game bar: the level, the leaderboard, the levels and fullscreen. */}
          <Box sx={{ px: 2, py: 1.25, bgcolor: "#2a1d3a", color: "#fff", display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
            <Typography fontWeight={900} sx={{ flexGrow: 1 }}>
              ⚔️ {t("title")} · {level.cefr} · {t("level", { n: level.number })}
            </Typography>
            <Chip size="small" label={t("passed", { passed: passedCount, total: CONJUGATION_LEVELS.length })} sx={{ color: "#fff", bgcolor: "rgba(255,255,255,.14)", fontWeight: 700 }} />
            <Button size="small" startIcon={<IconTrophy size={17} />} onClick={() => setRanking(true)} sx={barButton}>
              {t("ranking")}
            </Button>
            {fighting ? (
              <Button size="small" startIcon={<IconPlayerPause size={17} />} onClick={() => setPaused(true)} sx={barButton}>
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

          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: playing ? "stretch" : "center", background: playing ? undefined : `linear-gradient(180deg, ${level.color}33 0%, transparent 70%)` }}>
            {playing ? (
              <Battle
                key={`${level.number}-${battle}`}
                level={level}
                onExit={() => setPlaying(false)}
                onNext={next && unlocked(next.number) ? () => play(next.number) : null}
                onPause={() => setPaused(true)}
                onOver={setEnded}
                onLevels={() => setMapOpen(true)}
              />
            ) : (
              <Stack spacing={2} alignItems="center" textAlign="center" sx={{ p: { xs: 2.5, md: 3.5 } }}>
                {chosen === null && levelNumber > 1 ? (
                  <Typography component="div" variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, py: 0.4, borderRadius: 99, bgcolor: "#e8f7ee", color: "#1b7a47", border: "2px solid #9bdcb6", fontSize: 13, fontWeight: 800 }}>
                    <IconPlayerTrackNext size={15} />
                    {t("resumeLevel", { n: levelNumber })}
                  </Typography>
                ) : null}
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip label={`${level.cefr} · ${t("level", { n: level.number })}`} sx={{ bgcolor: CEFR_COLORS[level.cefr], color: "#fff", fontWeight: 800 }} />
                  {record ? <Stars count={record.stars} size={22} /> : null}
                </Stack>
                <MonsterArt level={level} hurt={false} defeated={false} size={fullscreen ? 230 : 170} />
                <Typography variant="h4">{monsterName(level)}</Typography>
                <Typography color="text.secondary" sx={{ maxWidth: 460 }}>
                  {t(`focus.${level.focus}`)}
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", justifyContent: "center" }}>
                  {topics.map((topic) => (
                    <Chip key={topic} size="small" label={t(`monsters.${topic}.tense`)} sx={{ bgcolor: `${topicSkin(topic).color}55`, fontWeight: 700 }} />
                  ))}
                </Stack>
                {topics.length === 1 ? (
                  <Typography variant="body2" color="text.secondary">
                    {t("tip")}: {topicExample(topics[0]!)}
                  </Typography>
                ) : null}
                <Stack direction="row" spacing={2} sx={{ color: "text.secondary" }}>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <IconHeartFilled size={18} color="#e5484d" />
                    <Typography variant="body2">{t("heartsInfo", { count: level.hearts })}</Typography>
                  </Stack>
                  <Typography variant="body2">{t("hpInfo", { hp: level.hp })}</Typography>
                </Stack>
                <Button variant="contained" color="error" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={() => play(level.number)} disabled={!unlocked(level.number)}>
                  {t("start")}
                </Button>
                {levelNumber > 1 ? (
                  <Button size="small" startIcon={<IconRefresh size={16} />} onClick={() => pick(1)} sx={{ fontWeight: 800 }}>
                    {t("fromStart")}
                  </Button>
                ) : null}
              </Stack>
            )}
          </Box>

          {/* The levels (battle cards) and the leaderboard, in windows over the game. */}
          <CandyMapDialog tone="battle" open={mapOpen} onClose={() => setMapOpen(false)} title={t("levels")} summary={t("passed", { passed: passedCount, total: CONJUGATION_LEVELS.length })}>
            <LevelGrid
              current={level.number}
              unlocked={unlocked}
              stars={(number) => records[conjugationLevelRecord(number)]?.stars ?? 0}
              onPick={(number) => {
                pick(number);
                setPlaying(false);
                setMapOpen(false);
              }}
            />
          </CandyMapDialog>
          <GameLeaderboardDialog board="conjugation" tone="battle" open={ranking} onClose={() => setRanking(false)} />
          {/* The pause menu: resume, choose another level or end the battle (not passed). */}
          <GamePauseDialog
            open={paused}
            tone="battle"
            onResume={() => setPaused(false)}
            onLevels={() => {
              leave();
              setMapOpen(true);
            }}
            onQuit={leave}
          />
        </Card>
      </Box>
      </Grid>

      {/* Right: how to play and tips for this episode. */}
      <Grid size={{ xs: 12, md: 4 }}>
        <Stack spacing={2}>
          <Card elevation={9} sx={{ borderRadius: 3, background: `linear-gradient(180deg, ${level.color}22 0%, #fff 60%)` }}>
            <CardContent sx={{ p: 2.25 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                🎯 {t("episodeTitle")}
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {t(`focus.${level.focus}`)}
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1 }}>
                {topics.map((topic) => (
                  <Chip key={topic} size="small" label={t(`monsters.${topic}.tense`)} sx={{ bgcolor: `${topicSkin(topic).color}55`, fontWeight: 700 }} />
                ))}
              </Stack>
              {topics.slice(0, 3).map((topic) => (
                <Typography key={topic} variant="caption" color="text.secondary" component="div">
                  {t(`monsters.${topic}.tense`)}: {topicExample(topic)}
                </Typography>
              ))}
            </CardContent>
          </Card>
          <Card elevation={9} sx={{ borderRadius: 3, bgcolor: "#fbf8ff" }}>
            <CardContent sx={{ p: 2.25 }}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ mb: 0.75 }}>
                💡 {t("tipsTitle")}
              </Typography>
              <Stack spacing={0.75}>
                {(["tipCombo", "tipAccent", "tipHearts", "tipKeys", "tipBoss"] as const).map((key) => (
                  <Typography key={key} variant="body2">
                    {t(key)}
                  </Typography>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Grid>
      </Grid>
      {fullscreen ? null : (
        <Box>
          <Button component={Link} href="/games" startIcon={<IconArrowLeft size={18} />}>
            {t("backToGames")}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
