/** Hub sections for the student's "Juegos" page (order = top to bottom). */
export type GameCategoryId = "action" | "grammar" | "vocabulary";

export const GAME_CATEGORY_ORDER: GameCategoryId[] = ["action", "grammar", "vocabulary"];

const GAME_CATEGORY_SET = new Set<string>(GAME_CATEGORY_ORDER);

export function isGameCategoryId(value: string): value is GameCategoryId {
  return GAME_CATEGORY_SET.has(value);
}

/** The games of the student's "Juegos" section. Titles and texts live in `student.games.catalog.<id>`. */
export type GameId = "clay" | "duel" | "conjugation" | "errors" | "city" | "rain" | "candy" | "chef";

export type GameCard = {
  id: GameId;
  emoji: string;
  href: string;
  image: string;
  level: string;
  minutes: number;
  category: GameCategoryId;
  /** Order within the category (lower first). */
  sortOrder: number;
  /** Uses Luna (spends one voice conversation). */
  usesAi?: boolean;
};

export const GAMES: GameCard[] = [
  {
    id: "clay",
    emoji: "🏺",
    href: "/games/arcilla",
    image: "/games/clay/cover.svg",
    level: "A1–A2",
    minutes: 8,
    category: "action",
    sortOrder: 1,
  },
  {
    id: "duel",
    emoji: "🐉",
    href: "/games/duelo",
    image: "/games/duel/cover.svg",
    level: "A1–C2",
    minutes: 6,
    category: "action",
    sortOrder: 2,
  },
  {
    id: "conjugation",
    emoji: "⚔️",
    href: "/games/conjugacion",
    image: "/games/conjugation/cover.svg",
    level: "A1–B1",
    minutes: 5,
    category: "grammar",
    sortOrder: 1,
  },
  {
    id: "errors",
    emoji: "🕵️",
    href: "/games/errores",
    image: "/games/errors/cover.svg",
    level: "A1–C1",
    minutes: 4,
    category: "grammar",
    sortOrder: 2,
  },
  {
    id: "city",
    emoji: "🏙️",
    href: "/games/ciudad",
    image: "/games/city/cover.svg",
    level: "A1–C1",
    minutes: 5,
    category: "grammar",
    sortOrder: 3,
  },
  {
    id: "rain",
    emoji: "🌧️",
    href: "/games/lluvia",
    image: "/games/rain/cover.svg",
    level: "A1+",
    minutes: 3,
    category: "vocabulary",
    sortOrder: 1,
  },
  {
    id: "candy",
    emoji: "🍬",
    href: "/games/dulces",
    image: "/games/candy/cover.svg",
    level: "A1–C2",
    minutes: 5,
    category: "vocabulary",
    sortOrder: 2,
  },
  {
    id: "chef",
    emoji: "👨‍🍳",
    href: "/games/chef",
    image: "/games/chef/cover.svg",
    level: "A1–C1",
    minutes: 5,
    category: "vocabulary",
    sortOrder: 3,
  },
];

export function gamesInCategory(categoryId: GameCategoryId): GameCard[] {
  return GAMES.filter((game) => game.category === categoryId).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Hero image for the category card (first game in that category for now). */
export function categoryCoverImage(categoryId: GameCategoryId): string | undefined {
  return gamesInCategory(categoryId)[0]?.image;
}

export function getGameById(id: GameId): GameCard | undefined {
  return GAMES.find((game) => game.id === id);
}