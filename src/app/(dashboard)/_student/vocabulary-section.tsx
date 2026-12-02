import { VocabularyOverview } from "@/features/vocabulary";
import { appNow } from "@/lib/app-clock";
import { requireDashboard } from "@/server/auth/session";
import { listStudentWords } from "@/server/learning/vocabulary";

type VocabularySectionProps = { startReviewOnMount?: boolean };

export async function VocabularySection({ startReviewOnMount = false }: VocabularySectionProps) {
  const actor = await requireDashboard("student");
  const words = await listStudentWords(actor.userId);
  return <VocabularyOverview words={words} now={appNow()} startReviewOnMount={startReviewOnMount} />;
}
