import { and, desc, eq, isNull, like, lt, or, sql } from "drizzle-orm";
import { isGameRecordKey } from "@/features/games/data/game-records";
import { sanitizeAvatar } from "@/features/games/data/avatar";
import {
  cleanEquipped,
  COINS_PER_STAR,
  EQUIP_SLOTS,
  FREE_ITEM_IDS,
  PAST_PROGRESS_CAP,
  REPLAY_COINS,
  REPLAY_COOLDOWN_SECONDS,
  REPLAY_DAILY_CAP,
  storeItem,
  WELCOME_COINS,
  type EquipSlot,
  type Equipped,
  type GameProfile,
  type GameProgressEntry,
  type RewardResult,
  type StoreActionError,
} from "@/features/games/data/store-items";
import { LEADERBOARD_PREFIXES, type LeaderboardBoard, type Leaderboard, type LeaderboardRow } from "@/features/games/data/leaderboards";
import { db } from "@/server/db";
import { gameProfiles, gameProgress, gamePurchases, users } from "@/server/db/schema";

/*
 * The games store of a student: coins, avatar, bought and worn items, and
 * the best result of each level. Coins are only paid for known level keys,
 * once per new star, plus a few for replays (with a cooldown and a daily
 * cap). Statements are written so that two requests at once can't pay twice
 * or spend the same coins twice (the database has no transactions here).
 */

const clampStars = (value: unknown) => Math.max(1, Math.min(3, Math.round(Number(value) || 0)));
const clampScore = (value: unknown) => Math.max(0, Math.min(10_000_000, Math.round(Number(value) || 0)));
const today = () => new Date().toISOString().slice(0, 10);

async function ensureProfile(userId: string) {
  await db.insert(gameProfiles).values({ userId, coins: WELCOME_COINS, coinsEarned: WELCOME_COINS }).onConflictDoNothing();
}

async function addCoins(userId: string, amount: number): Promise<number> {
  const [row] = await db
    .update(gameProfiles)
    .set({ coins: sql`${gameProfiles.coins} + ${amount}`, coinsEarned: sql`${gameProfiles.coinsEarned} + ${amount}`, updatedAt: new Date() })
    .where(eq(gameProfiles.userId, userId))
    .returning({ coins: gameProfiles.coins });
  return row?.coins ?? 0;
}

async function currentCoins(userId: string): Promise<number> {
  const [row] = await db.select({ coins: gameProfiles.coins }).from(gameProfiles).where(eq(gameProfiles.userId, userId));
  return row?.coins ?? 0;
}

async function ownedItems(userId: string): Promise<string[]> {
  const rows = await db.select({ itemId: gamePurchases.itemId }).from(gamePurchases).where(eq(gamePurchases.userId, userId));
  return [...new Set([...FREE_ITEM_IDS, ...rows.map((row) => row.itemId)])];
}

export async function getGameProfile(userId: string): Promise<GameProfile> {
  await ensureProfile(userId);
  const [[profile], owned, progressRows] = await Promise.all([
    db.select().from(gameProfiles).where(eq(gameProfiles.userId, userId)),
    ownedItems(userId),
    db.select({ key: gameProgress.recordKey, stars: gameProgress.stars, score: gameProgress.score }).from(gameProgress).where(eq(gameProgress.userId, userId)),
  ]);
  const progress: Record<string, GameProgressEntry> = {};
  for (const row of progressRows) progress[row.key] = { stars: row.stars, score: row.score };
  return {
    coins: profile?.coins ?? 0,
    avatar: sanitizeAvatar(profile?.avatar),
    equipped: cleanEquipped(profile?.equipped, (id) => owned.includes(id)),
    owned,
    progress,
    pastProgressPaid: profile?.pastProgressPaid ?? false,
  };
}

/** A finished level: keeps the best result and pays the coins it earns. */
export async function reportGameResult(userId: string, key: string, starsInput: unknown, scoreInput: unknown): Promise<RewardResult> {
  if (!isGameRecordKey(key)) return { earned: 0, coins: await currentCoins(userId), reason: "none" };
  await ensureProfile(userId);
  const stars = clampStars(starsInput);
  const score = clampScore(scoreInput);

  // First time: the insert only succeeds once.
  const inserted = await db
    .insert(gameProgress)
    .values({ userId, recordKey: key, stars, score, lastRewardAt: new Date() })
    .onConflictDoNothing()
    .returning({ key: gameProgress.recordKey });
  if (inserted.length) {
    const earned = stars * COINS_PER_STAR;
    return { earned, coins: await addCoins(userId, earned), reason: "first" };
  }

  const [previous] = await db
    .select({ stars: gameProgress.stars, score: gameProgress.score })
    .from(gameProgress)
    .where(and(eq(gameProgress.userId, userId), eq(gameProgress.recordKey, key)));
  if (!previous) return { earned: 0, coins: await currentCoins(userId), reason: "none" };

  if (stars > previous.stars) {
    // Only the request that still sees the old stars pays the new ones.
    const updated = await db
      .update(gameProgress)
      .set({ stars, score: Math.max(score, previous.score), lastRewardAt: new Date(), updatedAt: new Date() })
      .where(and(eq(gameProgress.userId, userId), eq(gameProgress.recordKey, key), eq(gameProgress.stars, previous.stars)))
      .returning({ key: gameProgress.recordKey });
    if (updated.length) {
      const earned = (stars - previous.stars) * COINS_PER_STAR;
      return { earned, coins: await addCoins(userId, earned), reason: "better" };
    }
    return { earned: 0, coins: await currentCoins(userId), reason: "none" };
  }

  if (score > previous.score) {
    await db
      .update(gameProgress)
      .set({ score, updatedAt: new Date() })
      .where(and(eq(gameProgress.userId, userId), eq(gameProgress.recordKey, key)));
  }

  // A replay: a few coins, at most once a minute per level and up to a daily cap.
  const cooled = await db
    .update(gameProgress)
    .set({ lastRewardAt: new Date() })
    .where(
      and(
        eq(gameProgress.userId, userId),
        eq(gameProgress.recordKey, key),
        or(isNull(gameProgress.lastRewardAt), lt(gameProgress.lastRewardAt, sql`now() - (${REPLAY_COOLDOWN_SECONDS} * interval '1 second')`)),
      ),
    )
    .returning({ key: gameProgress.recordKey });
  if (!cooled.length) return { earned: 0, coins: await currentCoins(userId), reason: "none" };
  const day = today();
  const [paid] = await db
    .update(gameProfiles)
    .set({
      coins: sql`${gameProfiles.coins} + ${REPLAY_COINS}`,
      coinsEarned: sql`${gameProfiles.coinsEarned} + ${REPLAY_COINS}`,
      replayCoins: sql`case when ${gameProfiles.replayDay} = ${day} then ${gameProfiles.replayCoins} + ${REPLAY_COINS} else ${REPLAY_COINS} end`,
      replayDay: day,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(gameProfiles.userId, userId),
        or(isNull(gameProfiles.replayDay), sql`${gameProfiles.replayDay} <> ${day}`, lt(gameProfiles.replayCoins, REPLAY_DAILY_CAP)),
      ),
    )
    .returning({ coins: gameProfiles.coins });
  return paid ? { earned: REPLAY_COINS, coins: paid.coins, reason: "replay" } : { earned: 0, coins: await currentCoins(userId), reason: "none" };
}

/**
 * Results saved in the browser before the store existed: they are stored and
 * paid once (up to PAST_PROGRESS_CAP coins).
 */
export async function importPastProgress(userId: string, records: Record<string, { stars?: unknown; score?: unknown }>): Promise<number> {
  await ensureProfile(userId);
  const [claimed] = await db
    .update(gameProfiles)
    .set({ pastProgressPaid: true })
    .where(and(eq(gameProfiles.userId, userId), eq(gameProfiles.pastProgressPaid, false)))
    .returning({ userId: gameProfiles.userId });
  if (!claimed) return 0;
  const rows = Object.entries(records)
    .filter(([key]) => isGameRecordKey(key))
    .slice(0, 1000)
    .map(([key, value]) => ({ userId, recordKey: key, stars: clampStars(value?.stars), score: clampScore(value?.score) }));
  if (!rows.length) return 0;
  const inserted = await db.insert(gameProgress).values(rows).onConflictDoNothing().returning({ stars: gameProgress.stars });
  const earned = Math.min(
    PAST_PROGRESS_CAP,
    inserted.reduce((total, row) => total + row.stars * COINS_PER_STAR, 0),
  );
  if (earned) await addCoins(userId, earned);
  return earned;
}

export async function buyStoreItem(userId: string, itemId: string): Promise<{ ok: true } | { ok: false; error: StoreActionError }> {
  const item = storeItem(itemId);
  if (!item) return { ok: false, error: "unknown_item" };
  if (item.price === 0) return { ok: true };
  await ensureProfile(userId);
  const [already] = await db
    .select({ itemId: gamePurchases.itemId })
    .from(gamePurchases)
    .where(and(eq(gamePurchases.userId, userId), eq(gamePurchases.itemId, item.id)));
  if (already) return { ok: true };
  // Spend first (only if there are enough coins), then record the item.
  const [spent] = await db
    .update(gameProfiles)
    .set({ coins: sql`${gameProfiles.coins} - ${item.price}`, updatedAt: new Date() })
    .where(and(eq(gameProfiles.userId, userId), sql`${gameProfiles.coins} >= ${item.price}`))
    .returning({ coins: gameProfiles.coins });
  if (!spent) return { ok: false, error: "not_enough_coins" };
  const added = await db.insert(gamePurchases).values({ userId, itemId: item.id, price: item.price }).onConflictDoNothing().returning({ itemId: gamePurchases.itemId });
  // Bought twice at the same moment: give the second payment back.
  if (!added.length) {
    await db
      .update(gameProfiles)
      .set({ coins: sql`${gameProfiles.coins} + ${item.price}` })
      .where(eq(gameProfiles.userId, userId));
  }
  return { ok: true };
}

/** Wears an owned item (or takes the slot off with `null`). */
export async function equipStoreItem(userId: string, slot: string, itemId: string | null): Promise<{ ok: true } | { ok: false; error: StoreActionError }> {
  if (!(EQUIP_SLOTS as readonly string[]).includes(slot)) return { ok: false, error: "invalid" };
  const profile = await getGameProfile(userId);
  const equipped: Equipped = { ...profile.equipped };
  if (itemId === null) {
    delete equipped[slot as EquipSlot];
  } else {
    const item = storeItem(itemId);
    if (!item || item.slot !== slot) return { ok: false, error: "unknown_item" };
    if (!profile.owned.includes(item.id)) return { ok: false, error: "not_owned" };
    equipped[slot as EquipSlot] = item.id;
  }
  await db.update(gameProfiles).set({ equipped, updatedAt: new Date() }).where(eq(gameProfiles.userId, userId));
  return { ok: true };
}

export async function saveGameAvatar(userId: string, value: unknown): Promise<{ ok: true } | { ok: false; error: StoreActionError }> {
  const avatar = sanitizeAvatar(value);
  if (!avatar) return { ok: false, error: "invalid" };
  await ensureProfile(userId);
  await db.update(gameProfiles).set({ avatar, updatedAt: new Date() }).where(eq(gameProfiles.userId, userId));
  return { ok: true };
}

/* ------------------------------------------------------------ leaderboards */

/** How a player is shown: the avatar's name, or the first name and an initial. */
function publicName(name: string, avatar: unknown): string {
  const avatarName = sanitizeAvatar(avatar)?.name;
  if (avatarName) return avatarName;
  const [first = "", second = ""] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]!.toUpperCase()}.` : first || "?";
}

/**
 * Players ranked by the stars won in one game (then by points). Returns the
 * top `limit`, the student's own row (even when it is not in the top) and
 * how many players there are.
 */
export async function getGameLeaderboard(userId: string, board: LeaderboardBoard, limit: number): Promise<Leaderboard> {
  const inBoard = or(...LEADERBOARD_PREFIXES[board].map((prefix) => like(gameProgress.recordKey, `${prefix}%`)));
  const totals = db
    .select({
      userId: gameProgress.userId,
      stars: sql<number>`sum(${gameProgress.stars})::int`.as("stars"),
      score: sql<number>`sum(${gameProgress.score})::int`.as("score"),
      levels: sql<number>`count(*)::int`.as("levels"),
    })
    .from(gameProgress)
    .where(inBoard)
    .groupBy(gameProgress.userId)
    .as("totals");
  const ranked = db
    .select({
      userId: totals.userId,
      stars: totals.stars,
      score: totals.score,
      levels: totals.levels,
      rank: sql<number>`(rank() over (order by ${totals.stars} desc, ${totals.score} desc))::int`.as("rank"),
      players: sql<number>`(count(*) over ())::int`.as("players"),
    })
    .from(totals)
    .as("ranked");
  const columns = {
    userId: ranked.userId,
    stars: ranked.stars,
    score: ranked.score,
    levels: ranked.levels,
    rank: ranked.rank,
    players: ranked.players,
    name: users.name,
    avatar: gameProfiles.avatar,
  };
  const [top, mine] = await Promise.all([
    db
      .select(columns)
      .from(ranked)
      .innerJoin(users, eq(users.id, ranked.userId))
      .leftJoin(gameProfiles, eq(gameProfiles.userId, ranked.userId))
      .orderBy(ranked.rank, desc(ranked.levels))
      .limit(limit),
    db
      .select(columns)
      .from(ranked)
      .innerJoin(users, eq(users.id, ranked.userId))
      .leftJoin(gameProfiles, eq(gameProfiles.userId, ranked.userId))
      .where(eq(ranked.userId, userId)),
  ]);
  const toRow = (row: (typeof top)[number]): LeaderboardRow => ({
    rank: row.rank,
    name: publicName(row.name, row.avatar),
    stars: row.stars,
    score: row.score,
    levels: row.levels,
    me: row.userId === userId,
  });
  return { rows: top.map(toRow), me: mine[0] ? toRow(mine[0]) : null, players: top[0]?.players ?? mine[0]?.players ?? 0 };
}
