import { CANDY_LEVELS, candyLevelRecord } from "@/features/games/data/candy-words";
import { LETTER_LEVELS, letterLevelRecord } from "@/features/games/data/candy-letters";
import { CHEF_LEVELS, chefRecord } from "@/features/games/data/crazy-chef";
import { CITY_LEVELS, cityRecord } from "@/features/games/data/preposition-city";
import { CLAY_LEVELS, clayLevelRecord } from "@/features/games/data/clay-path";
import { CONJUGATION_LEVELS, conjugationLevelRecord } from "@/features/games/data/conjugation";
import { DETECTIVE_LEVELS, detectiveRecord } from "@/features/games/data/error-detective";
import { DUEL_LEVELS, RIVALS, duelLevelRecord, duelRecord } from "@/features/games/data/word-duel";
import { RAIN_LEVELS, rainLevelRecord } from "@/features/games/data/word-rain-levels";

/*
 * Every record key a game can save. The server only pays coins for these
 * keys, so a made-up key can't be used to mint coins.
 */

/** The endless mode of "Lluvia de palabras" (same value as `WORD_RAIN_RECORD`). */
export const WORD_RAIN_FREE_RECORD = "word-rain";

export const GAME_RECORD_KEYS: ReadonlySet<string> = new Set([
  WORD_RAIN_FREE_RECORD,
  ...RAIN_LEVELS.map((level) => rainLevelRecord(level.number)),
  ...CANDY_LEVELS.map((level) => candyLevelRecord(level.id)),
  ...LETTER_LEVELS.map((level) => letterLevelRecord(level.number)),
  ...CHEF_LEVELS.map((level) => chefRecord(level.number)),
  ...CITY_LEVELS.map((level) => cityRecord(level.number)),
  ...CLAY_LEVELS.map((level) => clayLevelRecord(level.id)),
  ...CONJUGATION_LEVELS.map((level) => conjugationLevelRecord(level.number)),
  ...DETECTIVE_LEVELS.map((level) => detectiveRecord(level.number)),
  ...RIVALS.map((rival) => duelRecord(rival.cefr)),
  ...DUEL_LEVELS.map((level) => duelLevelRecord(level.number)),
]);

export const isGameRecordKey = (key: string) => GAME_RECORD_KEYS.has(key);
