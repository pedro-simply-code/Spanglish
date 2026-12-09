import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import { ClayPath } from "@/features/games";
import { requireDashboard } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("student.games.catalog.clay");
  return { title: t("title"), description: t("description") };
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
  return <ClayPath />;
}
