import type { AvatarConfig } from "@/features/games/data/avatar";
import { CREATURES } from "@/features/games/data/duel-creatures";

/*
 * What students can buy in the games store with the coins they win.
 * Names are in Spanish (the store is one more small vocabulary lesson);
 * `gloss` is the English meaning, shown in small print.
 */

export const STORE_SLOTS = ["hat", "face", "back", "outfit", "pet", "emote", "frame", "background", "title"] as const;
export type StoreSlot = (typeof STORE_SLOTS)[number];

/** Slots that are worn one at a time (emotes are all usable once owned). */
export const EQUIP_SLOTS = ["hat", "face", "back", "outfit", "pet", "frame", "background", "title"] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
export type Equipped = Partial<Record<EquipSlot, string>>;

/** "creature": the collectible partners of "Duelo de palabras" (bought inside that game, not shown in the avatar store). */
export type ItemSlot = StoreSlot | "creature";

export type StoreItem = {
  id: string;
  slot: ItemSlot;
  name: string;
  gloss: string;
  emoji: string;
  /** 0 = free for everyone. */
  price: number;
};

const item = (slot: ItemSlot, id: string, name: string, gloss: string, emoji: string, price: number): StoreItem => ({ id: `${slot}.${id}`, slot, name, gloss, emoji, price });

export const STORE_ITEMS: StoreItem[] = [
  // 3D: on the head.
  item("hat", "fiesta", "Gorro de fiesta", "party hat", "🥳", 40),
  item("hat", "chef", "Gorro de chef", "chef's hat", "👨‍🍳", 60),
  item("hat", "vaquero", "Sombrero vaquero", "cowboy hat", "🤠", 80),
  item("hat", "auriculares", "Auriculares", "headphones", "🎧", 120),
  item("hat", "vikingo", "Casco vikingo", "viking helmet", "🪖", 150),
  item("hat", "mago", "Sombrero de mago", "wizard hat", "🧙", 200),
  item("hat", "corona", "Corona", "crown", "👑", 300),
  // 3D: on the face.
  item("face", "bigote", "Bigote", "mustache", "🥸", 40),
  item("face", "gafas-sol", "Gafas de sol", "sunglasses", "🕶️", 50),
  item("face", "monoculo", "Monóculo", "monocle", "🧐", 70),
  item("face", "antifaz", "Antifaz", "eye mask", "🦹", 90),
  // 3D: on the back.
  item("back", "capa", "Capa roja", "red cape", "🦸", 120),
  item("back", "guitarra", "Guitarra", "guitar", "🎸", 150),
  item("back", "alas", "Alas de ángel", "angel wings", "🪽", 250),
  item("back", "cohete", "Mochila cohete", "jetpack", "🚀", 350),
  // 3D: clothes with a special finish.
  item("outfit", "neon", "Ropa neón", "neon clothes", "💡", 200),
  item("outfit", "galaxia", "Ropa galaxia", "galaxy clothes", "🌌", 300),
  item("outfit", "dorada", "Ropa dorada", "golden clothes", "✨", 400),
  // 3D: a pet next to the avatar.
  item("pet", "pollito", "Pollito", "chick", "🐥", 100),
  item("pet", "perro", "Perrito", "puppy", "🐶", 150),
  item("pet", "gato", "Gatito", "kitten", "🐱", 150),
  item("pet", "robot", "Robot", "robot", "🤖", 300),
  item("pet", "dragon", "Dragón", "dragon", "🐉", 500),
  // Animations.
  item("emote", "saludar", "Saludar", "wave", "👋", 0),
  item("emote", "saltar", "Saltar", "jump", "🦘", 60),
  item("emote", "girar", "Girar", "spin", "🌀", 60),
  item("emote", "bailar", "Bailar", "dance", "💃", 80),
  item("emote", "celebrar", "Celebrar", "celebrate", "🎉", 120),
  // Player card.
  item("frame", "bronce", "Marco de bronce", "bronze frame", "🥉", 50),
  item("frame", "plata", "Marco de plata", "silver frame", "🥈", 120),
  item("frame", "quetzal", "Marco quetzal", "quetzal frame", "🦜", 200),
  item("frame", "oro", "Marco de oro", "gold frame", "🥇", 250),
  item("frame", "fuego", "Marco de fuego", "fire frame", "🔥", 350),
  item("frame", "arcoiris", "Marco arcoíris", "rainbow frame", "🌈", 400),
  item("background", "atardecer", "Atardecer", "sunset", "🌅", 80),
  item("background", "playa", "Playa", "beach", "🏖️", 80),
  item("background", "nieve", "Nieve", "snow", "❄️", 120),
  item("background", "selva", "Selva", "jungle", "🌴", 120),
  item("background", "volcan", "Volcán de Antigua", "Antigua's volcano", "🌋", 150),
  item("background", "espacio", "Espacio", "outer space", "🪐", 250),
  item("title", "estrella", "Estrella en ascenso", "rising star", "⭐", 50),
  item("title", "bilingue", "Mente bilingüe", "bilingual mind", "🧠", 100),
  item("title", "cazamonstruos", "Cazamonstruos", "monster hunter", "⚔️", 150),
  item("title", "detective", "Detective de errores", "error detective", "🕵️", 150),
  item("title", "chef", "Chef de cinco estrellas", "five-star chef", "👨‍🍳", 200),
  item("title", "subjuntivo", "Maestría del subjuntivo", "subjunctive mastery", "🎓", 250),
  item("title", "leyenda", "Leyenda C2", "C2 legend", "🏆", 500),
  // The creatures of "Duelo de palabras" (the starters are free).
  ...CREATURES.map((entry) => item("creature", entry.id, entry.name, entry.gloss, entry.emoji, entry.price)),
];

const BY_ID = new Map(STORE_ITEMS.map((entry) => [entry.id, entry]));

export const storeItem = (id: string | undefined | null): StoreItem | undefined => (id ? BY_ID.get(id) : undefined);

export const FREE_ITEM_IDS = STORE_ITEMS.filter((entry) => entry.price === 0).map((entry) => entry.id);

/** The part after the slot ("hat.corona" → "corona"), used by the 3D model and the card styles. */
export const itemKey = (id: string | undefined): string | undefined => id?.split(".")[1];

/** Keeps only known items in the right slot. */
export function cleanEquipped(value: unknown, owns: (id: string) => boolean): Equipped {
  const equipped: Equipped = {};
  if (!value || typeof value !== "object") return equipped;
  for (const slot of EQUIP_SLOTS) {
    const id = (value as Record<string, unknown>)[slot];
    const found = typeof id === "string" ? storeItem(id) : undefined;
    if (found && found.slot === slot && owns(found.id)) equipped[slot] = found.id;
  }
  return equipped;
}

/* ---------------------------------------------------------------- coins */

/** New players start with a few coins to try the store. */
export const WELCOME_COINS = 50;
/** Coins per star the first time a level is passed (and per new star later). */
export const COINS_PER_STAR = 10;
/** Playing a passed level again without a new star. */
export const REPLAY_COINS = 2;
export const REPLAY_COOLDOWN_SECONDS = 60;
export const REPLAY_DAILY_CAP = 60;
/** Progress made before the store existed is paid once, up to this amount. */
export const PAST_PROGRESS_CAP = 600;

/** Card styles of the frames and backgrounds (CSS). */
export const FRAME_STYLES: Record<string, { border: string; glow?: string }> = {
  bronce: { border: "linear-gradient(135deg, #e3a869, #8a5a2b, #cd7f32)" },
  plata: { border: "linear-gradient(135deg, #ffffff, #9ea4ad, #e6e8eb)" },
  quetzal: { border: "linear-gradient(135deg, #1b9c5a, #0e6b3c, #c62828, #1b9c5a)" },
  oro: { border: "linear-gradient(135deg, #fff1a8, #d4af37, #a87d12, #ffe066)", glow: "0 0 18px rgba(255, 210, 60, .55)" },
  fuego: { border: "linear-gradient(135deg, #ffe259, #ff512f, #dd2476)", glow: "0 0 20px rgba(255, 81, 47, .6)" },
  arcoiris: { border: "conic-gradient(#ff5f6d, #ffc371, #f9f871, #5ee7df, #6a82fb, #fc5c7d, #ff5f6d)", glow: "0 0 18px rgba(255, 255, 255, .35)" },
};

export const BACKGROUND_STYLES: Record<string, { background: string; emoji: string }> = {
  atardecer: { background: "linear-gradient(180deg, #ff9a8b 0%, #ff6a88 45%, #6a4c93 100%)", emoji: "🌅" },
  playa: { background: "linear-gradient(180deg, #8fd3f4 0%, #c6f1ff 55%, #f6d365 56%, #fda085 100%)", emoji: "🏖️" },
  nieve: { background: "linear-gradient(180deg, #a1c4fd 0%, #e0eafc 60%, #ffffff 100%)", emoji: "⛄" },
  selva: { background: "linear-gradient(180deg, #56ab2f 0%, #1e5631 100%)", emoji: "🦜" },
  volcan: { background: "linear-gradient(180deg, #f6a96b 0%, #c06c84 50%, #355c7d 100%)", emoji: "🌋" },
  espacio: {
    background: "radial-gradient(circle at 20% 30%, #fff 0 1px, transparent 2px), radial-gradient(circle at 70% 20%, #fff 0 1px, transparent 2px), radial-gradient(circle at 40% 70%, #fff 0 1px, transparent 2px), radial-gradient(circle at 85% 65%, #fff 0 1px, transparent 2px), radial-gradient(ellipse at 50% 120%, #4b2c83 0%, #120d2b 60%, #05030f 100%)",
    emoji: "🪐",
  },
};

/* --------------------------------------------------------- shared types */

export type GameProgressEntry = { stars: number; score: number };

/** A student's games store: coins, avatar, items and best results. */
export type GameProfile = {
  coins: number;
  avatar: AvatarConfig | null;
  equipped: Equipped;
  owned: string[];
  progress: Record<string, GameProgressEntry>;
  pastProgressPaid: boolean;
};

export type RewardResult = { earned: number; coins: number; reason: "first" | "better" | "replay" | "none" };

export type StoreActionError = "unknown_item" | "not_enough_coins" | "not_owned" | "invalid";
