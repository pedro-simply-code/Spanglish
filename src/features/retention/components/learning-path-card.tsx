"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconArrowRight, IconRoute } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { LearningPathView } from "@/lib/learning-path";
import { SectionCard } from "@/components/ui/section-card";

type LearningPathCardProps = {
  path: LearningPathView;
};

export function LearningPathCard({ path }: LearningPathCardProps) {
  const t = useTranslations("student.learn.path");
  const next = path.steps.find((step) => step.id === path.nextStepId);

  return (
    <SectionCard
      title={t("title")}
      subtitle={t("subtitle", { level: t(`level.${path.level}`) })}
      action={
        <Button component={Link} href="/progress" size="small" variant="text" endIcon={<IconArrowRight size={16} />}>
          {t("progress")}
        </Button>
      }
    >
      <Stack spacing={2}>
        <Box>
          <Stack direction="row" justifyContent="space-between" mb={0.75}>
            <Typography variant="body2" color="text.secondary">
              {t("overall")}
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {path.progressPercent}%
            </Typography>
          </Stack>
          <LinearProgress variant="determinate" value={path.progressPercent} sx={{ height: 8, borderRadius: 4 }} />
        </Box>
        <Stack spacing={1}>
          {path.steps.map((step) => (
            <Stack key={step.id} direction="row" spacing={1} alignItems="center">
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  bgcolor: step.done ? "success.main" : "grey.400",
                  flexShrink: 0,
                }}
              />
              <Typography variant="body2" color={step.done ? "text.secondary" : "text.primary"} sx={{ flex: 1 }}>
                {t(`step.${step.id}`)}
              </Typography>
            </Stack>
          ))}
        </Stack>
        {next ? (
          <Button
            component={Link}
            href={next.href}
            variant="contained"
            startIcon={<IconRoute size={18} />}
            sx={{ alignSelf: "flex-start" }}
          >
            {t("next", { step: t(`step.${next.id}`) })}
          </Button>
        ) : (
          <Typography variant="body2" color="success.main">
            {t("complete")}
          </Typography>
        )}
      </Stack>
    </SectionCard>
  );
}