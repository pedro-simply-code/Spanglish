/*
 * "Dulces palabras" — letters mode: 102 levels (A1 → C2) built from the
 * words of "Lluvia de palabras". The candies are letters; lining up a letter
 * of the hidden word reveals it everywhere (like hangman). From A2 on, trap
 * letters fall too (b/v, s/c/z, g/j, n/ñ…), and from B1 on the accents are
 * candies of their own (á ≠ a).
 */

import { RAIN_LEVELS, type RainCefr } from "@/features/games/data/word-rain-levels";

export type LetterLevel = {
  number: number;
  cefr: RainCefr;
  emoji: string;
  topic: string;
  words: { term: string; translation: string }[];
  /** The number in saved results (old levels keep theirs; see "Lluvia de palabras"). */
  recordNumber: number;
};

export const LETTER_LEVELS: LetterLevel[] = RAIN_LEVELS.map((level) => ({ ...level }));
export const LETTER_CEFR: RainCefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const WORDS_PER_LETTER_LEVEL = 3;

/** The saved-result key of a level (by its place in the list; old levels keep their old keys). */
export const letterLevelRecord = (number: number) => `candy-letters-${LETTER_LEVELS[number - 1]?.recordNumber ?? number}`;

/** Every letter a candy can carry (its index is the candy type). */
export const ALPHABET = [..."abcdefghijklmnopqrstuvwxyzáéíóúüñ"];
export const letterType = (letter: string) => ALPHABET.indexOf(letter);

const ARTICLE = /^(el|la|los|las)\s+/;
const stripAccent = (letter: string) => letter.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Accents are candies of their own from B1 on (before, "a" also gives "á"). */
export const strictAccents = (cefr: RainCefr) => !["A1", "A2"].includes(cefr);
/** Trap letters fall from A2 on. */
export const withTraps = (cefr: RainCefr) => cefr !== "A1";

/** The candy letter that reveals a letter of the word at this level. */
export function candyLetter(letter: string, cefr: RainCefr): string {
  if (letter === "ñ") return "ñ";
  return strictAccents(cefr) ? letter : stripAccent(letter);
}

export type HiddenWord = {
  /** The article ("la"), or "": not shown while playing (it would be a hint). */
  article: string;
  /** The word to spell, lower case ("canción", "buenos días"). */
  word: string;
  translation: string;
};

export function hiddenWord(term: string, translation: string): HiddenWord {
  const lower = term.toLowerCase();
  const article = lower.match(ARTICLE)?.[1] ?? "";
  return { article, word: lower.replace(ARTICLE, ""), translation };
}

/** Letters of the word still hidden, as candy letters. */
export function missingLetters(word: string, revealed: Set<number>, cefr: RainCefr): string[] {
  const letters = new Set<string>();
  [...word].forEach((char, index) => {
    if (/\p{L}/u.test(char) && !revealed.has(index)) letters.add(candyLetter(char, cefr));
  });
  return [...letters];
}

/** Positions revealed by a candy letter. */
export function positionsOf(word: string, candy: string, cefr: RainCefr): number[] {
  return [...word].flatMap((char, index) => (/\p{L}/u.test(char) && candyLetter(char, cefr) === candy ? [index] : []));
}

/** Letters that look or sound like another one: the classic spelling traps. */
const CONFUSED: Record<string, string[]> = {
  b: ["v"],
  v: ["b"],
  s: ["c", "z"],
  c: ["s", "z"],
  z: ["s", "c"],
  g: ["j"],
  j: ["g"],
  y: ["i"],
  m: ["n"],
  n: ["m", "ñ"],
  ñ: ["n"],
  q: ["k"],
  k: ["c"],
  x: ["s"],
};

export type Trap = { letter: string; instead: string };

/** Trap letters for a word: a confused letter that is not in the word. */
export function trapsFor(word: string, cefr: RainCefr): Trap[] {
  if (!withTraps(cefr)) return [];
  const inWord = new Set([...word].filter((char) => /\p{L}/u.test(char)).map((char) => candyLetter(char, cefr)));
  const traps: Trap[] = [];
  for (const letter of inWord) {
    for (const other of CONFUSED[stripAccent(letter)] ?? []) {
      if (!inWord.has(other) && !traps.some((trap) => trap.letter === other)) traps.push({ letter: other, instead: letter });
    }
    // Accents: the plain vowel is a trap for the accented one.
    const plain = stripAccent(letter);
    if (strictAccents(cefr) && plain !== letter && letter !== "ñ" && !inWord.has(plain)) traps.push({ letter: plain, instead: letter });
  }
  // A word that starts with a vowel and has no "h": the silent h is a trap.
  if (/^[aeiouáéíóú]/.test(word) && !word.includes("h") && !traps.some((trap) => trap.letter === "h")) traps.push({ letter: "h", instead: "" });
  // The most useful lessons first: accents, then the silent h, then the rest.
  const rank = (trap: Trap) => (!trap.instead ? 1 : stripAccent(trap.instead) === trap.letter ? 0 : 2);
  return traps.sort((a, b) => rank(a) - rank(b));
}

export function trapReason(trap: Trap, word: string): string {
  if (!trap.instead) return `«${word}» no lleva h.`;
  if (stripAccent(trap.instead) === trap.letter) return `«${word}» lleva tilde: es «${trap.instead}», no «${trap.letter}».`;
  return `«${word}» se escribe con ${trap.instead}, no con ${trap.letter}.`;
}

const COMMON = [..."aeiosrnldtcmup"];

/**
 * How the new candies are chosen while a word is being spelled: mostly
 * letters still missing, some traps, some common letters.
 */
export function letterRoller(word: string, revealed: Set<number>, cefr: RainCefr, random: () => number = Math.random): () => number {
  const missing = missingLetters(word, revealed, cefr);
  // Up to 4 missing letters at a time, so lines are not too rare.
  const focus = missing.slice(0, 4);
  const traps = trapsFor(word, cefr).map((trap) => trap.letter);
  const fillers = COMMON.filter((letter) => !focus.includes(letter) && !traps.includes(letter));
  const extras = [...traps.slice(0, 2), ...fillers].slice(0, Math.max(2, 6 - focus.length));
  return () => {
    const roll = random();
    const pool = roll < 0.68 && focus.length ? focus : extras;
    return letterType(pool[Math.floor(random() * pool.length)]!);
  };
}

/** Moves for a level: enough to spell the words with a few to spare. */
export function letterMoves(words: HiddenWord[], cefr: RainCefr): number {
  const letters = words.reduce((sum, item) => sum + missingLetters(item.word, new Set(), cefr).length, 0);
  return letters + words.length * 3 + 2;
}

/** No letter is given: only spaces (in expressions) are shown from the start. */
export function startRevealed(word: string): Set<number> {
  const revealed = new Set<number>();
  [...word].forEach((char, index) => {
    if (!/\p{L}/u.test(char)) revealed.add(index);
  });
  return revealed;
}
