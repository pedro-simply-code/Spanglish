"use server";

import { hasRole } from "@/lib/auth-roles";
import { getSession } from "@/server/auth/session";
import {
  buyStoreItem,
  equipStoreItem,
  getGameProfile,
  importPastProgress,
  reportGameResult,
  getGameLeaderboard,
  saveGameAvatar,
} from "@/features/games/server/game-store";
import { isLeaderboardBoard, LEADERBOARD_ALL, type Leaderboard } from "@/features/games/data/leaderboards";
import type { GameProfile, RewardResult, StoreActionError } from "@/features/games/data/store-items";

/*
 * Games store actions. Only signed-in students with a finished profile can
 * earn or spend coins; everything they send is checked on the server.
 */

async function studentId(): Promise<string | null> {
  const actor = await getSession();
  if (!actor || !actor.profileComplete || !hasRole(actor.roles, "student")) return null;
  return actor.userId;
}

/** The store of the signed-in student (null for anyone else). */
export async function getGameProfileAction(): Promise<GameProfile | null> {
  const userId = await studentId();
  return userId ? getGameProfile(userId) : null;
}

export type StoreResult = { ok: true; profile: GameProfile } | { ok: false; error: StoreActionError | "forbidden" };

export async function reportGameResultAction(key: string, stars: number, score?: number): Promise<RewardResult | null> {
  const userId = await studentId();
  if (!userId) return null;
  return reportGameResult(userId, String(key), stars, score ?? 0);
}

export async function importPastProgressAction(records: Record<string, { stars?: number; score?: number }>): Promise<{ earned: number; profile: GameProfile } | null> {
  const userId = await studentId();
  if (!userId || !records || typeof records !== "object") return null;
  const earned = await importPastProgress(userId, records);
  return { earned, profile: await getGameProfile(userId) };
}

export async function buyStoreItemAction(itemId: string): Promise<StoreResult> {
  const userId = await studentId();
  if (!userId) return { ok: false, error: "forbidden" };
  const result = await buyStoreItem(userId, String(itemId));
  return result.ok ? { ok: true, profile: await getGameProfile(userId) } : result;
}

export async function equipStoreItemAction(slot: string, itemId: string | null): Promise<StoreResult> {
  const userId = await studentId();
  if (!userId) return { ok: false, error: "forbidden" };
  const result = await equipStoreItem(userId, String(slot), itemId === null ? null : String(itemId));
  return result.ok ? { ok: true, profile: await getGameProfile(userId) } : result;
}

export async function saveGameAvatarAction(avatar: unknown): Promise<StoreResult> {
  const userId = await studentId();
  if (!userId) return { ok: false, error: "forbidden" };
  const result = await saveGameAvatar(userId, avatar);
  return result.ok ? { ok: true, profile: await getGameProfile(userId) } : result;
}

/** A game's leaderboard (only students see it); `limit` is capped. */
export async function getLeaderboardAction(board: string, limit: number): Promise<Leaderboard | null> {
  const userId = await studentId();
  const name = String(board);
  if (!userId || !isLeaderboardBoard(name)) return null;
  return getGameLeaderboard(userId, name, Math.max(1, Math.min(LEADERBOARD_ALL, Math.round(Number(limit) || 10))));
}
