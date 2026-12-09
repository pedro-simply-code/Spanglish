import type { DuelCategory, Element } from "@/features/games/data/word-duel";

/*
 * The creatures of "Duelo de palabras". Three starters are free; the rest
 * are bought with the coins won in the games (inside the duel itself) and
 * stay in the student's collection. Rarer creatures have a little more
 * health and power, and every creature has its own attack names.
 */

export type Rarity = "common" | "rare" | "epic" | "legendary";

export type Creature = {
  /** Store item id is `creature.<id>`. */
  id: string;
  name: string;
  /** English meaning, shown in small print (like the store items). */
  gloss: string;
  emoji: string;
  element: Element;
  rarity: Rarity;
  /** Coins; 0 = a free starter. */
  price: number;
  move: Record<DuelCategory | "heal", string>;
};

/** Extra health and power by rarity. */
export const RARITY_BONUS: Record<Rarity, number> = { common: 0, rare: 0.06, epic: 0.12, legendary: 0.2 };
export const RARITY_COLOR: Record<Rarity, string> = { common: "#78909c", rare: "#1e88e5", epic: "#8e24aa", legendary: "#f9a825" };

const creature = (id: string, name: string, gloss: string, emoji: string, element: Element, rarity: Rarity, price: number, vocab: string, phrases: string): Creature => ({
  id,
  name,
  gloss,
  emoji,
  element,
  rarity,
  price,
  move: { vocab, verbs: "Rayo verbal", phrases, heal: "Merienda" },
});

export const CREATURES: Creature[] = [
  // Starters (free).
  creature("chispa", "Chispa", "spark", "🦊", "fuego", "common", 0, "Llamarada", "Volcán de frases"),
  creature("burbuja", "Burbuja", "bubble", "🐢", "agua", "common", 0, "Chorro de agua", "Ola de frases"),
  creature("brote", "Brote", "sprout", "🦎", "planta", "common", 0, "Hoja afilada", "Tormenta de frases"),
  // Fire.
  creature("chilito", "Chilito", "little chili", "🌶️", "fuego", "common", 60, "Picante", "Salsa ardiente"),
  creature("gallo-fogon", "Gallo Fogón", "stove rooster", "🐓", "fuego", "common", 80, "Kikirifuego", "Amanecer en llamas"),
  creature("brasita", "Brasita", "little ember", "🐞", "fuego", "common", 100, "Brasa rápida", "Lluvia de chispas"),
  creature("alacran-lava", "Alacrán de Lava", "lava scorpion", "🦂", "fuego", "rare", 180, "Aguijón de lava", "Río de magma"),
  creature("halcon-ardiente", "Halcón Ardiente", "blazing hawk", "🦅", "fuego", "rare", 220, "Picada en llamas", "Remolino de fuego"),
  creature("volcanito", "Volcanito", "little volcano", "🌋", "fuego", "rare", 250, "Erupción", "Lluvia de ceniza"),
  creature("leon-solar", "León Solar", "sun lion", "🦁", "fuego", "epic", 380, "Rugido solar", "Corona de fuego"),
  creature("dragoncito-brasa", "Dragoncito Brasa", "ember dragonling", "🐉", "fuego", "epic", 450, "Aliento de dragón", "Tormenta ígnea"),
  creature("jaguar-sol", "Jaguar del Sol", "sun jaguar", "🐆", "fuego", "legendary", 750, "Zarpazo solar", "Eclipse maya"),
  // Water.
  creature("pecesito", "Pecesito", "little fish", "🐠", "agua", "common", 60, "Burbujazo", "Corriente de frases"),
  creature("cangrejon", "Cangrejón", "big crab", "🦀", "agua", "common", 80, "Pinza mojada", "Marea de palabras"),
  creature("pato-chapuzon", "Pato Chapuzón", "splash duck", "🦆", "agua", "common", 100, "Chapuzón", "Lluvia de cuac"),
  creature("calamarcito", "Calamarcito", "little squid", "🦑", "agua", "rare", 180, "Chorro de tinta", "Remolino profundo"),
  creature("nutria-nube", "Nutria Nube", "cloud otter", "🦦", "agua", "rare", 220, "Salpicón", "Cascada de frases"),
  creature("foca-copo", "Foca Copo", "snowflake seal", "🦭", "agua", "rare", 250, "Bola de nieve", "Ventisca"),
  creature("delfin-veloz", "Delfín Veloz", "swift dolphin", "🐬", "agua", "epic", 380, "Sonar", "Ola gigante"),
  creature("tiburon-tilde", "Tiburón Tilde", "accent shark", "🦈", "agua", "epic", 450, "Dentellada", "Tsunami de tildes"),
  creature("ballena-sabia", "Ballena Sabia", "wise whale", "🐳", "agua", "legendary", 750, "Canto profundo", "Diluvio de sabiduría"),
  // Plant.
  creature("caracolin", "Caracolín", "little snail", "🐌", "planta", "common", 60, "Baba pegajosa", "Espiral de hojas"),
  creature("rana-verde", "Rana Verde", "green frog", "🐸", "planta", "common", 80, "Lengüetazo", "Salto de nenúfar"),
  creature("abejita", "Abejita", "little bee", "🐝", "planta", "common", 100, "Zumbido", "Enjambre de palabras"),
  creature("monarca", "Mariposa Monarca", "monarch butterfly", "🦋", "planta", "rare", 180, "Polvo de alas", "Migración"),
  creature("cactus-bravo", "Cactus Bravo", "fierce cactus", "🌵", "planta", "rare", 220, "Espinazo", "Desierto florido"),
  creature("erizo-musgo", "Erizo Musgo", "moss hedgehog", "🦔", "planta", "rare", 250, "Bola de púas", "Bosque de púas"),
  creature("perezoso-zen", "Perezoso Zen", "zen sloth", "🦥", "planta", "epic", 380, "Abrazo lento", "Siesta selvática"),
  creature("quetzal", "Quetzal", "quetzal bird", "🦜", "planta", "epic", 450, "Pluma de jade", "Vuelo de la selva"),
  creature("ceiba", "Ceiba Ancestral", "ancient ceiba tree", "🌳", "planta", "legendary", 750, "Raíz sagrada", "Bosque milenario"),
  creature("serpiente-emplumada", "Serpiente Emplumada", "feathered serpent", "🐍", "planta", "legendary", 900, "Plumas de viento", "Furia de Kukulkán"),
];

export const STARTER_ID = "chispa";
export const creatureItemId = (id: string) => `creature.${id}`;
export const findCreature = (id: string | null | undefined) => CREATURES.find((entry) => entry.id === id);
