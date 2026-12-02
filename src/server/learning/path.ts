import "server-only";

import type { WeeklyGoal } from "@/server/teaching/teacher-home";
import {
  classesForNextLevel,
  pathLevelFromProfile,
  type LearningPathStep,
  type LearningPathStepId,
  type LearningPathView,
} from "@/lib/learning-path";

export type LearningPathInput = {
  profileLevel: string | null | undefined;
  preferencesSaved: boolean;
  goal: WeeklyGoal;
  classesCompleted: number;
  wordsDue: number;
  wordsReviewedTotal: number;
  assignmentsSubmitted: number;
  practiceLessonsThisWeek: number;
  hasUpcomingClass: boolean;
  hasClassCredits: boolean;
};

export function buildLearningPath(input: LearningPathInput): LearningPathView {
  const level = pathLevelFromProfile(input.profileLevel);
  const weeklyGoalTouched =
    input.preferencesSaved &&
    (input.goal.classGoal !== 2 || input.goal.lessonGoal !== 3 || input.goal.classes > 0 || input.goal.lessons > 0);

  const steps: LearningPathStep[] = [
    {
      id: "weekly_goal",
      done: weeklyGoalTouched || input.goal.classes > 0 || input.goal.lessons > 0,
      href: "/home#weekly-goal",
    },
    {
      id: "book_class",
      done: input.hasUpcomingClass || input.classesCompleted > 0,
      href: "/classes?tab=book",
    },
    {
      id: "attend_class",
      done: input.classesCompleted >= 1,
      href: "/classes",
    },
    {
      id: "review_words",
      done: input.wordsReviewedTotal > 0 || (input.wordsDue === 0 && input.classesCompleted > 0),
      href: "/study?tab=vocabulary&review=1",
    },
    {
      id: "practice_lesson",
      done: input.practiceLessonsThisWeek > 0,
      href: "/study?tab=practice",
    },
    {
      id: "submit_assignment",
      done: input.assignmentsSubmitted > 0,
      href: "/study?tab=practice",
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;
  const nextStepId = (steps.find((step) => !step.done)?.id ?? null) as LearningPathStepId | null;
  const levelTarget = classesForNextLevel(level);
  const levelProgress = Math.min(100, Math.round((input.classesCompleted / levelTarget) * 100));
  const progressPercent = Math.round((doneCount / steps.length) * 0.7 * 100 + levelProgress * 0.3);

  return {
    level,
    steps,
    nextStepId,
    progressPercent,
  };
}