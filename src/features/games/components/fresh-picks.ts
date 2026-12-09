/*
 * "Fresh" random content for the games: what a student already saw is kept
 * in this browser (per game and level), so playing again shows other items.
 * When everything was seen, the cycle starts over (avoiding the last round).
 * Only call these from event handlers: they read the clock, dice and storage.
 */

const STORAGE_KEY = "spanglish.games.seen.v1";
/** How many generated items (orders, clues…) are remembered per bucket. */
const RECENT_LIMIT = 80;

type SeenStore = Record<string, string[]>;

function readStore(): SeenStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const value = raw ? (JSON.parse(raw) as unknown) : null;
    return value && typeof value === "object" ? (value as SeenStore) : {};
  } catch {
    return {};
  }
}

function writeStore(store: SeenStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage can be unavailable (private mode); the game still works.
  }
}

export function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function pickOne<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

export function shuffle<T>(list: readonly T[]): T[] {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Picks `count` items from a fixed pool, preferring the ones this browser has
 * not shown yet for `bucket`. Saves the picks as seen.
 */
export function pickFresh<T extends { id: string }>(bucket: string, pool: readonly T[], count: number): T[] {
  const store = readStore();
  let seen = store[bucket] ?? [];
  let unseen = pool.filter((item) => !seen.includes(item.id));
  if (unseen.length < count) {
    // Start a new cycle, but don't repeat the round that was just played.
    const lastRound = seen.slice(-count);
    seen = lastRound;
    unseen = pool.filter((item) => !lastRound.includes(item.id));
  }
  let picks = shuffle(unseen).slice(0, count);
  if (picks.length < count) {
    const rest = shuffle(pool.filter((item) => !picks.includes(item)));
    picks = [...picks, ...rest.slice(0, count - picks.length)];
  }
  store[bucket] = [...seen, ...picks.map((item) => item.id)].slice(-pool.length);
  writeStore(store);
  return picks;
}

/**
 * Makes a generated item (an order, a clue…) whose `key` was not used
 * recently in `bucket`; after a few tries it accepts a repeat.
 */
export function freshGenerated<T>(bucket: string, make: () => T | null, keyOf: (item: T) => string, avoid: string[] = []): T {
  const store = readStore();
  const recent = store[bucket] ?? [];
  let fallback: T | null = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const item = make();
    if (!item) continue;
    fallback ??= item;
    const key = keyOf(item);
    if (!recent.includes(key) && !avoid.includes(key)) {
      store[bucket] = [...recent, key].slice(-RECENT_LIMIT);
      writeStore(store);
      return item;
    }
  }
  if (fallback) return fallback;
  // The generator can fail now and then; give it more tries.
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const item = make();
    if (item) return item;
  }
  throw new Error(`No item could be generated for ${bucket}`);
}
