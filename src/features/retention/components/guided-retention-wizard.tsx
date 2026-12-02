"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconCheck, IconSparkles } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { SectionCard } from "@/components/ui/section-card";
import { dismissRetentionGuideAction } from "@/features/retention/actions";
import type { LearningPathView } from "@/lib/learning-path";

type GuidedRetentionWizardProps = {
  visible: boolean;
  welcome: boolean;
  path: LearningPathView;
};

export function GuidedRetentionWizard({ visible, welcome, path }: GuidedRetentionWizardProps) {
  const t = useTranslations("student.learn.guide");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  if (!visible) return null;

  const next = path.steps.find((step) => step.id === path.nextStepId);

  const dismiss = () =>
    startTransition(async () => {
      await dismissRetentionGuideAction();
      if (searchParams.get("welcome") === "1") {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("welcome");
        router.replace(params.size ? `/home?${params}` : "/home");
      }
      router.refresh();
    });

  return (
    <SectionCard
      title={welcome ? t("welcomeTitle") : t("title")}
      subtitle={welcome ? t("welcomeSubtitle") : t("subtitle")}
    >
      <Stack spacing={2}>
        <Alert severity="info" icon={<IconSparkles size={20} />}>
          {t("tip")}
        </Alert>
        <Stack spacing={1}>
          {path.steps.slice(0, 4).map((step) => (
            <Stack key={step.id} direction="row" spacing={1} alignItems="center">
              {step.done ? (
                <Box component="span" sx={{ color: "success.main", display: "inline-flex" }}>
                  <IconCheck size={18} />
                </Box>
              ) : null}
              <Typography variant="body2">{t(`step.${step.id}`)}</Typography>
            </Stack>
          ))}
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          {next ? (
            <Button component={Link} href={next.href} variant="contained">
              {t("start", { step: t(`stepShort.${next.id}`) })}
            </Button>
          ) : null}
          <Button variant="outlined" disabled={pending} onClick={dismiss}>
            {t("dismiss")}
          </Button>
        </Stack>
      </Stack>
    </SectionCard>
  );
}