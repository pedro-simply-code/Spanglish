"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { IconBackspace, IconCheck, IconSearch, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

/*
 * The three kinds of puzzle shared by the story games (detective, escape
 * room): pick an option, build a sentence word by word, or type the answer.
 * The student always answers in Spanish.
 */

/** Pick the right option. */
export type ChoicePuzzle = { id: string; kind: "choice"; options: string[]; answer: number };
/** Tap the words in order to build `sentence` (words split on spaces). */
export type OrderPuzzle = { id: string; kind: "order"; sentence: string };
/** Type the answer; tildes are forgiven but pointed out. */
export type WritePuzzle = { id: string; kind: "write"; answers: string[]; hint: string };
export type Puzzle = ChoicePuzzle | OrderPuzzle | WritePuzzle;

/** Lowercase, no punctuation; `accents: false` also ignores tildes. */
export function normalize(text: string, accents = true) {
  const base = text
    .toLowerCase()
    .replace(/[¿¡.,!?;:"“”«»()…]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return accents ? base : base.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Same shuffle on server and browser (seeded by the step id), never the answer itself. */
export function seededOrder(count: number, seed: string) {
  let state = 0;
  for (const char of seed) state = (state * 31 + char.charCodeAt(0)) >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const order = Array.from({ length: count }, (_, index) => index);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (order.every((value, index) => value === index) && count > 1) order.push(order.shift()!);
  return order;
}


export type StepProps<S extends Puzzle> = {
  step: S;
  solved: boolean;
  onMistake: () => void;
  onSolved: () => void;
  /** How the write hint reads (default: «Pista: …»). */
  hintLabel?: (hint: string) => string;
};

function ChoicePlayer({ step, solved, onMistake, onSolved }: StepProps<ChoicePuzzle>) {
  const t = useTranslations("student.games.puzzle");
  const [wrong, setWrong] = useState<number[]>([]);
  return (
    <Stack spacing={1.25}>
      {step.options.map((option, index) => {
        const isAnswer = index === step.answer;
        const isWrong = wrong.includes(index);
        if (solved && !isAnswer) return null;
        return (
          <Button
            key={option}
            variant={solved && isAnswer ? "contained" : "outlined"}
            color={solved && isAnswer ? "success" : isWrong ? "error" : "primary"}
            disabled={(solved && !isAnswer) || isWrong}
            onClick={() => {
              if (solved) return;
              if (isAnswer) onSolved();
              else {
                setWrong((list) => [...list, index]);
                onMistake();
              }
            }}
            endIcon={solved && isAnswer ? <IconCheck size={18} /> : isWrong ? <IconX size={18} /> : null}
            sx={{ justifyContent: "space-between", textTransform: "none", fontSize: 16, py: 1.25, px: 2, textAlign: "left" }}
          >
            {option}
          </Button>
        );
      })}
      {wrong.length > 0 && !solved ? <Alert severity="warning">{t("wrong")}</Alert> : null}
    </Stack>
  );
}

function OrderPlayer({ step, solved, onMistake, onSolved }: StepProps<OrderPuzzle>) {
  const t = useTranslations("student.games.puzzle");
  const tokens = step.sentence.split(" ");
  const order = seededOrder(tokens.length, step.id);
  const [picked, setPicked] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);

  const built = picked.map((index) => tokens[index]).join(" ");
  const complete = picked.length === tokens.length;

  function check() {
    if (normalize(built) === normalize(step.sentence)) onSolved();
    else {
      setWrong(true);
      onMistake();
    }
  }

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          minHeight: 64,
          p: 1.5,
          borderRadius: 2,
          border: "2px dashed",
          borderColor: solved ? "success.main" : wrong ? "error.main" : "divider",
          bgcolor: solved ? "success.light" : "background.default",
          display: "flex",
          flexWrap: "wrap",
          gap: 1,
          alignItems: "center",
        }}
      >
        {picked.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t("orderHint")}
          </Typography>
        ) : (
          picked.map((index, position) => (
            <Chip
              key={`${index}-${position}`}
              label={tokens[index]}
              color={solved ? "success" : "primary"}
              onClick={
                solved
                  ? undefined
                  : () => {
                      setWrong(false);
                      setPicked((list) => list.filter((_, at) => at !== position));
                    }
              }
              sx={{ fontSize: 16, height: 36, px: 0.5 }}
            />
          ))
        )}
      </Box>
      {!solved ? (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {order
              .filter((index) => !picked.includes(index))
              .map((index) => (
                <Chip
                  key={index}
                  label={tokens[index]}
                  variant="outlined"
                  onClick={() => {
                    setWrong(false);
                    setPicked((list) => [...list, index]);
                  }}
                  sx={{ fontSize: 16, height: 36, px: 0.5, bgcolor: "background.paper" }}
                />
              ))}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="contained" disabled={!complete} onClick={check} startIcon={<IconCheck size={18} />}>
              {t("check")}
            </Button>
            <Button
              variant="text"
              disabled={picked.length === 0}
              onClick={() => {
                setWrong(false);
                setPicked([]);
              }}
              startIcon={<IconBackspace size={18} />}
            >
              {t("clear")}
            </Button>
          </Stack>
          {wrong ? <Alert severity="warning">{t("wrong")}</Alert> : null}
        </>
      ) : null}
    </Stack>
  );
}

function WritePlayer({ step, solved, onMistake, onSolved, hintLabel }: StepProps<WritePuzzle>) {
  const t = useTranslations("student.games.puzzle");
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const [accentNote, setAccentNote] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  function check() {
    const typed = normalize(text);
    if (!typed) return;
    const exact = step.answers.find((answer) => normalize(answer) === typed);
    if (exact) {
      onSolved();
      return;
    }
    const close = step.answers.find((answer) => normalize(answer, false) === normalize(text, false));
    if (close) {
      setAccentNote(close);
      onSolved();
      return;
    }
    setWrong(true);
    onMistake();
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <TextField
          value={text}
          onChange={(event) => {
            setWrong(false);
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !solved) check();
          }}
          placeholder={t("writePlaceholder")}
          disabled={solved}
          error={wrong}
          autoComplete="off"
          slotProps={{ htmlInput: { autoCapitalize: "none", spellCheck: false, lang: "es" } }}
          sx={{ flexGrow: 1 }}
        />
        {!solved ? (
          <Button variant="contained" onClick={check} disabled={!text.trim()} startIcon={<IconCheck size={18} />}>
            {t("check")}
          </Button>
        ) : null}
      </Stack>
      {!solved && step.hint ? (
        <Box>
          {showHint ? (
            <Chip label={hintLabel ? hintLabel(step.hint) : t("hint", { hint: step.hint })} color="secondary" variant="outlined" sx={{ height: "auto", py: 0.5, "& .MuiChip-label": { whiteSpace: "normal" } }} />
          ) : (
            <Button size="small" onClick={() => setShowHint(true)} startIcon={<IconSearch size={16} />}>
              {t("showHint")}
            </Button>
          )}
        </Box>
      ) : null}
      {wrong ? <Alert severity="warning">{t("wrong")}</Alert> : null}
      {solved && accentNote ? <Alert severity="info">{t("accent", { answer: accentNote })}</Alert> : null}
    </Stack>
  );
}

export function StepPlayer(props: StepProps<Puzzle>) {
  const { step } = props;
  if (step.kind === "choice") return <ChoicePlayer {...props} step={step} />;
  if (step.kind === "order") return <OrderPlayer {...props} step={step} />;
  return <WritePlayer {...props} step={step} />;
}
