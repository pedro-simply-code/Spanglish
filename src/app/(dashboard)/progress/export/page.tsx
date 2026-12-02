import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { requireDashboard } from "@/server/auth/session";
import { loadStudentHomeData } from "@/server/student/home-data";
import { ProgressPrintButton } from "@/app/(dashboard)/progress/export/progress-print-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("student");
  return {
    title: t("progress.export.title"),
    description: t("progress.export.description"),
  };
}

export default async function ProgressExportPage() {
  const actor = await requireDashboard("student");
  const t = await getTranslations("student");
  const data = await loadStudentHomeData(actor);

  return (
    <Box className="progress-export-print" sx={{ maxWidth: 720, mx: "auto", p: 4 }}>
      <Typography variant="h4" gutterBottom>
        {t("progress.export.heading", { name: actor.name })}
      </Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        {t("progress.export.generated", { date: new Date().toLocaleDateString() })}
      </Typography>

      <Typography variant="h6" sx={{ mt: 3 }}>
        {t("progress.export.insights")}
      </Typography>
      <Box component="ul" sx={{ pl: 3 }}>
        <li>{t("progress.export.classes", { count: data.insights.classesCompleted })}</li>
        <li>{t("progress.export.streak", { days: data.insights.weekStreak })}</li>
        <li>{t("progress.export.words", { count: data.insights.wordsDue })}</li>
        <li>{t("progress.export.pending", { count: data.insights.assignmentsPending })}</li>
      </Box>

      {data.lastLesson ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="h6">{t("progress.export.lastLesson")}</Typography>
          <Typography variant="body1">{data.lastLesson.topic}</Typography>
        </Box>
      ) : null}

      <ProgressPrintButton label={t("progress.export.print")} />
    </Box>
  );
}