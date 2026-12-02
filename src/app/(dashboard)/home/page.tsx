import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import { getJoinState } from "@/features/classes";
import { HomeOverview } from "@/features/home";
import { requireDashboard } from "@/server/auth/session";
import { loadStudentHomeData } from "@/server/student/home-data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("student");
  return {
    title: t("meta.home.title"),
    description: t("meta.home.description"),
  };
}

type PageProps = { searchParams: Promise<{ welcome?: string }> };

export default function HomePage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<AppCardSkeleton />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: PageProps) {
  const actor = await requireDashboard("student");
  const query = await searchParams;
  const data = await loadStudentHomeData(actor);
  const next = data.next;

  return (
    <HomeOverview
      firstName={data.firstName}
      timeZone={data.timeZone}
      nextClass={
        next
          ? {
              id: next.id,
              topic: next.topic,
              teacherName: next.teacherName,
              teacherAvatar: next.teacherAvatar,
              startsAt: next.startsAt,
              durationMinutes: next.duration,
              type: next.type,
              canJoin: getJoinState(next, data.now, data.policy).canJoin,
              live: getJoinState(next, data.now, { ...data.policy, relaxJoinWindow: false }).canJoin,
            }
          : null
      }
      upcomingCount={data.upcoming.length}
      balances={data.balances
        .filter((item) => item.balance > 0)
        .map((item) => ({
          classType: item.classType,
          durationMinutes: item.durationMinutes,
          balance: item.balance,
          shared: item.shared,
        }))}
      insights={data.insights}
      pendingAssignments={data.pendingAssignments}
      lastLesson={data.lastLesson}
      practice={data.practice}
      goal={data.goal}
      learningPath={data.learningPath}
      retentionGuideCompleted={data.retentionGuideCompleted}
      welcome={query.welcome === "1"}
      profileReminder={data.profileReminder}
    />
  );
}
