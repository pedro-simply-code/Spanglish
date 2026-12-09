import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import {
  GAME_CATEGORY_ORDER,
  GamesCategoryOverview,
  isGameCategoryId,
  type GameCategoryId,
} from "@/features/games";
import { requireDashboard } from "@/server/auth/session";

type PageProps = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return GAME_CATEGORY_ORDER.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  if (!isGameCategoryId(category)) return { title: "Games" };
  const t = await getTranslations("student.games.hub.categories");
  return {
    title: t(`${category}.title`),
    description: t(`${category}.subtitle`),
  };
}

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<AppCardSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ category: string }> }) {
  await requireDashboard("student");
  const { category: raw } = await params;
  if (!isGameCategoryId(raw)) notFound();
  const categoryId = raw as GameCategoryId;

  return <GamesCategoryOverview categoryId={categoryId} />;
}