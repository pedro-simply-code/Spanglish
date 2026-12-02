import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import { ChatsOverview } from "@/features/chats";
import { getActor } from "@/server/auth/session";
import { loadAcademyChats, markAcademyChatRead } from "@/server/messages/academy-chat";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("apps");
  return {
    title: t("metadata.chat.title"),
    description: t("metadata.chat.description"),
  };
}

type ChatsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ChatsPage({ searchParams }: ChatsPageProps) {
  return (
    <Suspense fallback={<AppCardSkeleton />}>
      <ChatsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ChatsContent({ searchParams }: ChatsPageProps) {
  const actor = await getActor();
  if (actor.activeRole === "admin") redirect("/admin");

  const params = await searchParams;
  const peerParam = typeof params.u === "string" ? params.u.trim() : "";
  const { threads } = await loadAcademyChats(actor, null);
  const initialActive =
    (peerParam && threads.some((thread) => thread.id === peerParam) ? peerParam : threads[0]?.id) ?? "";
  const { threads: chats } = await loadAcademyChats(actor, initialActive || null);

  if (initialActive) {
    await markAcademyChatRead(actor.userId, initialActive);
  }

  return (
    <ChatsOverview
      key={`${initialActive}-${chats.find((c) => c.id === initialActive)?.messages.length ?? 0}`}
      initialChats={chats}
      initialActiveChatId={initialActive}
    />
  );
}
