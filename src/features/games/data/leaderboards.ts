/*
 * Game leaderboards: which saved results count for each one (by record key
 * prefix). More games can get a leaderboard by adding their prefixes here.
 */

export const LEADERBOARD_PREFIXES = {
  /** "Dulces palabras": words and letters modes together. */
  candy: ["candy-words-", "candy-letters-"],
  /** "Lluvia de palabras": its 99 levels. */
  rain: ["word-rain.level."],
  /** "El chef loco": its 99 levels. */
  chef: ["chef.level."],
  /** "Ciudad de las preposiciones": its 30 levels. */
  city: ["city.level."],
  /** "Detective de errores": its 102 levels. */
  errors: ["errors.level."],
  /** "Conjugación en combate": its 102 levels. */
  conjugation: ["conjugation.level."],
  /** "Duelo de palabras": its 102 levels. */
  duel: ["word-duel.level."],
  /** "Moldea tu camino": its 12 conversations. */
  clay: ["clay-path-"],
} as const;

export type LeaderboardBoard = keyof typeof LEADERBOARD_PREFIXES;

export const isLeaderboardBoard = (value: string): value is LeaderboardBoard => value in LEADERBOARD_PREFIXES;

export type LeaderboardRow = { rank: number; name: string; stars: number; score: number; levels: number; me: boolean };

export type Leaderboard = { rows: LeaderboardRow[]; me: LeaderboardRow | null; players: number };

/** Rows in the game's side card, and in "see everyone". */
export const LEADERBOARD_TOP = 10;
export const LEADERBOARD_ALL = 200;
