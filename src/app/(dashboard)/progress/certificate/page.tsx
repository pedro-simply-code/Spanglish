import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { requireDashboard } from "@/server/auth/session";
import { getUserProfile } from "@/server/auth/user-repository";
import { getStudentInsights } from "@/server/learning/insights";
import { pathLevelFromProfile } from "@/lib/learning-path";
import { resolveTimeZone } from "@/lib/timezone";
import { ProgressPrintButton } from "@/app/(dashboard)/progress/export/progress-print-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("student");
  return {
    title: t("learn.certificate.title"),
    description: t("learn.certificate.description"),
  };
}

export default async function ProgressCertificatePage() {
  const actor = await requireDashboard("student");
  const profile = await getUserProfile(actor.userId);
  const timeZone = resolveTimeZone(profile?.timezone);
  const t = await getTranslations("student");
  const insights = await getStudentInsights(actor.userId, timeZone);
  const level = pathLevelFromProfile(profile?.level);
  const hours = Math.round((insights.minutesInClass / 60) * 10) / 10;

  return (
    <Box
      className="progress-certificate-print"
      sx={{
        maxWidth: 820,
        mx: "auto",
        p: { xs: 3, md: 5 },
        border: "4px solid",
        borderColor: "primary.main",
        borderRadius: 2,
        textAlign: "center",
      }}
    >
      <Typography variant="overline" color="text.secondary">
        {t("learn.certificate.issuer")}
      </Typography>
      <Typography variant="h3" fontWeight={700} gutterBottom>
        {t("learn.certificate.heading")}
      </Typography>
      <Typography variant="h4" color="primary" gutterBottom>
        {actor.name}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mt: 2 }}>
        {t("learn.certificate.body", {
          level: t(`learn.path.level.${level}`),
          classes: insights.classesCompleted,
          hours,
          words: insights.wordsLearned,
        })}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
        {t("learn.certificate.generated", { date: new Date().toLocaleDateString() })}
      </Typography>
      <ProgressPrintButton label={t("learn.certificate.print")} />
    </Box>
  );
}