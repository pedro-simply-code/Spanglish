"use client";

import { useState, useTransition } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { IconPencil, IconTargetArrow } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { saveWeeklyGoalAction } from "@/features/settings";

export type WeeklyGoalView = { classGoal: number; lessonGoal: number; classes: number; lessons: number };

/** "This week: 1/2 classes · 2/3 lessons", with the goal editable in place. */
export function WeeklyGoal({ goal: initial }: { goal: WeeklyGoalView }) {
  const t = useTranslations("student.learn.home.goal");
  const [goal, setGoal] = useState(initial);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ classes: initial.classGoal, lessons: initial.lessonGoal });
  const [pending, startTransition] = useTransition();
  const done = goal.classes >= goal.classGoal && goal.lessons >= goal.lessonGoal;

  const rows = [
    { key: "classes", value: goal.classes, target: goal.classGoal },
    ...(goal.lessonGoal ? [{ key: "lessons", value: goal.lessons, target: goal.lessonGoal }] : []),
  ];

  return (
    <Box id="weekly-goal" sx={{ p: 2, mb: 2, borderRadius: 2, bgcolor: done ? "success.light" : "grey.100" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
        <Stack direction="row" spacing={1} alignItems="center">
          <IconTargetArrow size={18} />
          <Typography variant="subtitle2" fontWeight={700}>
            {done ? t("done") : t("title")}
          </Typography>
        </Stack>
        <Tooltip title={t("edit")}>
          <IconButton
            size="small"
            aria-label={t("edit")}
            onClick={() => {
              setDraft({ classes: goal.classGoal, lessons: goal.lessonGoal });
              setOpen(true);
            }}
          >
            <IconPencil size={16} />
          </IconButton>
        </Tooltip>
      </Stack>
      <Stack spacing={1}>
        {rows.map((row) => (
          <Box key={row.key}>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2">{t(row.key)}</Typography>
              <Typography variant="body2" fontWeight={600}>
                {Math.min(row.value, row.target)}/{row.target}
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={Math.min(100, (row.value / Math.max(1, row.target)) * 100)}
              color={row.value >= row.target ? "success" : "primary"}
              sx={{ height: 6, borderRadius: 3, mt: 0.5 }}
            />
          </Box>
        ))}
      </Stack>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t("dialogTitle")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              select
              label={t("classesPerWeek")}
              value={draft.classes}
              onChange={(event) => setDraft({ ...draft, classes: Number(event.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((value) => (
                <MenuItem key={value} value={value}>
                  {t("classesOption", { count: value })}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label={t("lessonsPerWeek")}
              value={draft.lessons}
              onChange={(event) => setDraft({ ...draft, lessons: Number(event.target.value) })}
            >
              {[0, 1, 2, 3, 5, 7, 10, 14].map((value) => (
                <MenuItem key={value} value={value}>
                  {t("lessonsOption", { count: value })}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t("cancel")}</Button>
          <Button
            variant="contained"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const saved = await saveWeeklyGoalAction(draft);
                setGoal({ ...goal, classGoal: saved.classes, lessonGoal: saved.lessons });
                setOpen(false);
              })
            }
          >
            {t("save")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
