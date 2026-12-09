import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import { GamesOverview, getGameProfileAction } from "@/features/games";
import { requireDashboard } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("student.games");
  return { title: t("title"), description: t("subtitle") };
}

export default function Page() {
  return (
    <Suspense fallback={<AppCardSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireDashboard("student");
  // Usually a failure means the store tables are missing (run `pnpm db:migrate`); the games still work.
  const profile = await getGameProfileAction().catch((error: unknown) => {
    console.error("[games] the games store could not be loaded", error);
    return undefined;
  });
  return <GamesOverview initialProfile={profile ?? null} loadError={profile === undefined} />;
}
