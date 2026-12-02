/** CEFR-style labels tied to the profile learning level. */
export type PathLevelCode = "a1" | "a2" | "b1" | "b2";

export type LearningPathStepId =
  | "weekly_goal"
  | "book_class"
  | "attend_class"
  | "review_words"
  | "practice_lesson"
  | "submit_assignment";

export type LearningPathStep = {
  id: LearningPathStepId;
  done: boolean;
  href: string;
};

export type LearningPathView = {
  level: PathLevelCode;
  steps: LearningPathStep[];
  nextStepId: LearningPathStepId | null;
  progressPercent: number;
};

export function pathLevelFromProfile(level: string | null | undefined): PathLevelCode {
  if (level === "advanced") return "b2";
  if (level === "intermediate") return "b1";
  return "a1";
}

/** Target class count before we suggest the next profile level. */
export function classesForNextLevel(code: PathLevelCode): number {
  if (code === "a1") return 3;
  if (code === "a2") return 8;
  if (code === "b1") return 20;
  return 40;
}