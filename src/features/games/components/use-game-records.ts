"use client";

import { useMemo, useSyncExternalStore } from "react";
import { reportGameResultAction } from "@/features/games/actions";

/*
 * Best result of each game. It is kept in this browser (so the games work
 * offline and render at once) and sent to the server, which keeps the best
 * result of the account and pays the coins of the games store.
 */

const STORAGE_KEY = "spanglish.games.records.v1";

export type GameRecord = { stars: number; completedAt: string; /** Best score, for games with points. */ score?: number };
export type GameRecords = Record<string, GameRecord>;

const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): GameRecords {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" ? (value as GameRecords) : {};
  } catch {
    return {};
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useGameRecords(): GameRecords {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parse(raw), [raw]);
}

/** Saves a finished game; keeps the best number of stars (and the best score, if any). */
export function saveGameRecord(key: string, stars: number, score?: number) {
  try {
    const records = parse(readRaw());
    const previous = records[key];
    const best = {
      stars: Math.max(stars, previous?.stars ?? 0),
      completedAt: new Date().toISOString(),
      ...(score !== undefined || previous?.score !== undefined
        ? { score: Math.max(score ?? 0, previous?.score ?? 0) }
        : {}),
    };
    records[key] = best;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage can be unavailable (private mode); the game still works.
  }
  listeners.forEach((listener) => listener());
  void reportGameResultAction(key, stars, score)
    .then((reward) => {
      if (reward && reward.earned > 0) window.dispatchEvent(new CustomEvent<CoinEvent>(COIN_EVENT, { detail: { earned: reward.earned, coins: reward.coins } }));
    })
    .catch(() => {
      // Offline or signed out: the record stays in this browser.
    });
}

/** Fired when a game pays coins (the toaster of the games layout shows it). */
export const COIN_EVENT = "spanglish:coins";
export type CoinEvent = { earned: number; coins: number };

/** Brings the results saved on the account into this browser (keeps the best of both). */
export function mergeGameRecords(progress: Record<string, { stars: number; score: number }>) {
  try {
    const records = parse(readRaw());
    let changed = false;
    for (const [key, value] of Object.entries(progress)) {
      const local = records[key];
      if (!local || local.stars < value.stars || (local.score ?? 0) < value.score) {
        records[key] = {
          stars: Math.max(local?.stars ?? 0, value.stars),
          completedAt: local?.completedAt ?? new Date().toISOString(),
          ...(value.score || local?.score ? { score: Math.max(local?.score ?? 0, value.score) } : {}),
        };
        changed = true;
      }
    }
    if (!changed) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

/** What this browser has (read once, outside React). */
export function readGameRecords(): GameRecords {
  return parse(readRaw());
}
