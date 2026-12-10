/*
 * The student's 3D avatar (shared by every game and the games store): choices,
 * gender-specific options, and Spanish phrases for descriptions.
 */

export type AvatarColor = {
  id: string;
  hex: number;
  /** Adjective forms: masculine, feminine, masculine plural. */
  m: string;
  f: string;
  mp: string;
  /** English name, for the interface when it is in English. */
  en: string;
};

export const AVATAR_COLORS: AvatarColor[] = [
  { id: "rojo", hex: 0xd63031, m: "rojo", f: "roja", mp: "rojos", en: "red" },
  { id: "azul", hex: 0x2f6fd6, m: "azul", f: "azul", mp: "azules", en: "blue" },
  { id: "verde", hex: 0x2fa36b, m: "verde", f: "verde", mp: "verdes", en: "green" },
  { id: "amarillo", hex: 0xf2c14e, m: "amarillo", f: "amarilla", mp: "amarillos", en: "yellow" },
  { id: "anaranjado", hex: 0xf29e4c, m: "anaranjado", f: "anaranjada", mp: "anaranjados", en: "orange" },
  { id: "morado", hex: 0x8e5bd0, m: "morado", f: "morada", mp: "morados", en: "purple" },
  { id: "rosado", hex: 0xe86fa0, m: "rosado", f: "rosada", mp: "rosados", en: "pink" },
  { id: "blanco", hex: 0xf2f2f2, m: "blanco", f: "blanca", mp: "blancos", en: "white" },
  { id: "negro", hex: 0x2b2b2b, m: "negro", f: "negra", mp: "negros", en: "black" },
  { id: "cafe", hex: 0x7a4e2d, m: "café", f: "café", mp: "cafés", en: "brown" },
  { id: "gris", hex: 0x8e959c, m: "gris", f: "gris", mp: "grises", en: "gray" },
];

export const SKIN_TONES = [
  { id: "clara", hex: 0xf1c7a1, label: "piel clara", en: "light skin" },
  { id: "triguena", hex: 0xd9a074, label: "piel trigueña", en: "olive skin" },
  { id: "morena", hex: 0xb9784f, label: "piel morena", en: "brown skin" },
  { id: "oscura", hex: 0x7d4f33, label: "piel oscura", en: "dark skin" },
];

export const HAIR_STYLES = [
  { id: "corto", label: "pelo corto", en: "short hair", emoji: "✂️", genders: ["hombre", "mujer"] as const },
  { id: "degradado", label: "corte degradado", en: "fade cut", emoji: "💈", genders: ["hombre"] as const },
  { id: "largo", label: "pelo largo", en: "long hair", emoji: "🦱", genders: ["hombre", "mujer"] as const },
  { id: "rizado", label: "pelo rizado", en: "curly hair", emoji: "🌀", genders: ["hombre", "mujer"] as const },
  { id: "rapado", label: "pelo rapado", en: "buzz cut", emoji: "🧑", genders: ["hombre"] as const },
  { id: "coleta", label: "coleta", en: "ponytail", emoji: "🎀", genders: ["mujer"] as const },
  { id: "trenzas", label: "trenzas", en: "braids", emoji: "🪢", genders: ["mujer"] as const },
] as const;

export const HAIR_COLORS = [
  { id: "negro", hex: 0x1e1410, label: "negro", en: "black" },
  { id: "cafe", hex: 0x5a3a1c, label: "café", en: "brown" },
  { id: "rubio", hex: 0xd9b24a, label: "rubio", en: "blond" },
  { id: "pelirrojo", hex: 0xb5532a, label: "pelirrojo", en: "red" },
  { id: "gris", hex: 0xb8b8b8, label: "gris", en: "gray" },
];

export const HATS = [
  { id: "ninguno", label: "sin sombrero", en: "no hat", emoji: "—", genders: ["hombre", "mujer"] as const },
  { id: "sombrero", label: "un sombrero", en: "a hat", emoji: "🤠", genders: ["hombre", "mujer"] as const },
  { id: "gorra", label: "una gorra", en: "a cap", emoji: "🧢", genders: ["hombre", "mujer"] as const },
  { id: "boina", label: "una boina", en: "a beret", emoji: "🎩", genders: ["mujer"] as const },
] as const;

/** Who the avatar is; it also picks the voice (a man's or a woman's). */
export const GENDERS = [
  { id: "hombre", voice: "male", label: "un chico", en: "a boy", emoji: "👦" },
  { id: "mujer", voice: "female", label: "una chica", en: "a girl", emoji: "👧" },
] as const;

export type HairStyle = (typeof HAIR_STYLES)[number]["id"];
export type AvatarGender = (typeof GENDERS)[number]["id"];
export type HatStyle = (typeof HATS)[number]["id"];

export const OUTFIT_PRESETS = [
  { id: "escolar", label: "look escolar", en: "school look", emoji: "📚", shirt: "blanco", pants: "azul", shoes: "negro" },
  { id: "deportivo", label: "look deportivo", en: "sporty look", emoji: "⚽", shirt: "verde", pants: "negro", shoes: "blanco" },
  { id: "verano", label: "look de verano", en: "summer look", emoji: "☀️", shirt: "amarillo", pants: "azul", shoes: "anaranjado" },
  { id: "fiesta", label: "look de fiesta", en: "party look", emoji: "🎉", shirt: "morado", pants: "negro", shoes: "rosado" },
  { id: "natural", label: "colores tierra", en: "earth tones", emoji: "🌿", shirt: "anaranjado", pants: "cafe", shoes: "gris" },
  { id: "clasico", label: "azul y rojo", en: "blue and red", emoji: "🇲🇽", shirt: "rojo", pants: "azul", shoes: "negro" },
] as const;

const hairStyleIds = () => HAIR_STYLES.map((style) => style.id);
const hatIds = () => HATS.map((hat) => hat.id);

export function hairStylesForGender(gender: AvatarGender) {
  return HAIR_STYLES.filter((style) => (style.genders as readonly string[]).includes(gender));
}

export function hatsForGender(gender: AvatarGender) {
  return HATS.filter((hat) => (hat.genders as readonly string[]).includes(gender));
}

/** Base look when opening the creator; store gear is equipped separately. */
export const CREATOR_ACCESSORIES_OFF: Pick<AvatarConfig, "hat" | "hatColor" | "glasses" | "backpack"> = {
  hat: "ninguno",
  hatColor: "negro",
  glasses: false,
  backpack: false,
};

const GENDER_STARTERS: Record<AvatarGender, Pick<AvatarConfig, "hair" | "shirt" | "pants" | "shoes">> = {
  hombre: { hair: "degradado", shirt: "azul", pants: "gris", shoes: "negro" },
  mujer: { hair: "largo", shirt: "rosado", pants: "azul", shoes: "blanco" },
};

const HAIR_RANDOM_WEIGHTS: Record<AvatarGender, Partial<Record<HairStyle, number>>> = {
  mujer: { largo: 4, coleta: 3, trenzas: 3, rizado: 2, corto: 1 },
  hombre: { degradado: 4, corto: 3, rizado: 2, largo: 1, rapado: 1 },
};

const OUTFIT_RANDOM_WEIGHTS: Record<AvatarGender, Partial<Record<(typeof OUTFIT_PRESETS)[number]["id"], number>>> = {
  mujer: { fiesta: 2, verano: 2, escolar: 2, natural: 1, deportivo: 1, clasico: 1 },
  hombre: { deportivo: 3, escolar: 2, clasico: 2, natural: 2, verano: 1, fiesta: 1 },
};

function weightedPick<T extends string>(weights: Partial<Record<T, number>>, allowed: readonly T[]): T {
  const scored = allowed.map((id) => ({ id, w: weights[id] ?? 1 }));
  const total = scored.reduce((sum, row) => sum + row.w, 0);
  let roll = Math.random() * total;
  for (const row of scored) {
    roll -= row.w;
    if (roll <= 0) return row.id;
  }
  return allowed[0]!;
}

const pickOne = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** Keeps hair valid for the gender; optional starter outfit when switching. No creator hats/backpack. */
export function applyGenderChange(avatar: AvatarConfig, gender: AvatarGender, useStarterOutfit: boolean): AvatarConfig {
  const allowedHair = hairStylesForGender(gender).map((style) => style.id);
  const hair = allowedHair.includes(avatar.hair) ? avatar.hair : (GENDER_STARTERS[gender].hair as HairStyle);
  const starter = useStarterOutfit ? GENDER_STARTERS[gender] : null;
  return {
    ...avatar,
    ...CREATOR_ACCESSORIES_OFF,
    gender,
    hair,
    ...(starter ? { shirt: starter.shirt, pants: starter.pants, shoes: starter.shoes } : {}),
  };
}

export function normalizeCreatorAvatar(avatar: AvatarConfig): AvatarConfig {
  return { ...avatar, ...CREATOR_ACCESSORIES_OFF };
}

/** Random look coherent with gender (long hair for chica, presets that match, no store extras). */
export function randomAvatarLook(keep: Pick<AvatarConfig, "name" | "gender">): AvatarConfig {
  const gender = keep.gender;
  const allowedHair = hairStylesForGender(gender).map((style) => style.id as HairStyle);
  const hair = weightedPick(HAIR_RANDOM_WEIGHTS[gender], allowedHair);
  const presetId = weightedPick(
    OUTFIT_RANDOM_WEIGHTS[gender],
    OUTFIT_PRESETS.map((preset) => preset.id),
  );
  const preset = OUTFIT_PRESETS.find((row) => row.id === presetId) ?? OUTFIT_PRESETS[0]!;
  return normalizeCreatorAvatar({
    name: keep.name,
    gender,
    skin: pickOne(SKIN_TONES).id,
    hair,
    hairColor: pickOne(HAIR_COLORS).id,
    shirt: preset.shirt,
    pants: preset.pants,
    shoes: preset.shoes,
    ...CREATOR_ACCESSORIES_OFF,
  });
}

export type AvatarConfig = {
  name: string;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  hat: HatStyle;
  hatColor: string;
  shirt: string;
  pants: string;
  shoes: string;
  backpack: boolean;
  glasses: boolean;
  gender: AvatarGender;
};

export const DEFAULT_AVATAR: AvatarConfig = {
  name: "",
  skin: "triguena",
  hair: "degradado",
  hairColor: "negro",
  shirt: "azul",
  pants: "gris",
  shoes: "negro",
  gender: "hombre",
  ...CREATOR_ACCESSORIES_OFF,
};

export const MAX_AVATAR_NAME = 14;

export const voiceGender = (gender: AvatarGender) => (gender === "mujer" ? "female" : "male");

export const colorById = (id: string) => AVATAR_COLORS.find((color) => color.id === id) ?? AVATAR_COLORS[0]!;
export const skinById = (id: string) => SKIN_TONES.find((tone) => tone.id === id) ?? SKIN_TONES[1]!;
export const hairColorById = (id: string) => HAIR_COLORS.find((color) => color.id === id) ?? HAIR_COLORS[0]!;

/** A Spanish description of the avatar, read aloud in the creator. */
export function describeAvatar(avatar: AvatarConfig) {
  const hairLabel = HAIR_STYLES.find((style) => style.id === avatar.hair)?.label ?? "pelo";
  const hair =
    avatar.hair === "rapado" || avatar.hair === "degradado"
      ? `el ${hairLabel}`
      : `${hairLabel} y color ${hairColorById(avatar.hairColor).label}`;
  const clothes = `Llevo una camisa ${colorById(avatar.shirt).f}, un pantalón ${colorById(avatar.pants).m} y zapatos ${colorById(avatar.shoes).mp}.`;
  const extras = [
    avatar.hat === "sombrero"
      ? `un sombrero ${colorById(avatar.hatColor).m}`
      : avatar.hat === "gorra"
        ? `una gorra ${colorById(avatar.hatColor).f}`
        : avatar.hat === "boina"
          ? `una boina ${colorById(avatar.hatColor).f}`
          : "",
    avatar.glasses ? "lentes" : "",
    avatar.backpack ? "una mochila" : "",
  ].filter(Boolean);
  const who = `Soy ${avatar.gender === "mujer" ? "una chica" : "un chico"}. `;
  const intro = (avatar.name.trim() ? `Me llamo ${avatar.name.trim()}. ` : "") + who;
  const more = extras.length
    ? ` También llevo ${extras.length > 1 ? `${extras.slice(0, -1).join(", ")} y ${extras.at(-1)}` : extras[0]}.`
    : "";
  return `${intro}Tengo ${hair}. ${clothes}${more}`;
}

/** The same description in English, shown when the interface is in English. */
export function describeAvatarEnglish(avatar: AvatarConfig) {
  const style = HAIR_STYLES.find((row) => row.id === avatar.hair);
  const hair =
    avatar.hair === "rapado" || avatar.hair === "degradado"
      ? `a ${style?.en ?? "haircut"}`
      : avatar.hair === "coleta"
        ? `a ${hairColorById(avatar.hairColor).en} ponytail`
        : avatar.hair === "trenzas"
          ? `${hairColorById(avatar.hairColor).en} braids`
          : `${(style?.en ?? "hair").replace(" hair", "")} ${hairColorById(avatar.hairColor).en} hair`;
  const clothes = `I'm wearing a ${colorById(avatar.shirt).en} shirt, ${colorById(avatar.pants).en} pants and ${colorById(avatar.shoes).en} shoes.`;
  const extras = [
    avatar.hat === "sombrero" || avatar.hat === "gorra" || avatar.hat === "boina"
      ? `a ${colorById(avatar.hatColor).en} ${avatar.hat === "sombrero" ? "hat" : avatar.hat === "gorra" ? "cap" : "beret"}`
      : "",
    avatar.glasses ? "glasses" : "",
    avatar.backpack ? "a backpack" : "",
  ].filter(Boolean);
  const who = `I'm ${avatar.gender === "mujer" ? "a girl" : "a boy"}. `;
  const intro = (avatar.name.trim() ? `My name is ${avatar.name.trim()}. ` : "") + who;
  const more = extras.length
    ? ` I also have ${extras.length > 1 ? `${extras.slice(0, -1).join(", ")} and ${extras.at(-1)}` : extras[0]}.`
    : "";
  return `${intro}I have ${hair}. ${clothes}${more}`;
}

const pickId = (value: unknown, ids: readonly string[], fallback: string) => (typeof value === "string" && ids.includes(value) ? value : fallback);

/** A safe avatar from untrusted JSON (the browser or the database). */
export function sanitizeAvatar(value: unknown): AvatarConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const colors = AVATAR_COLORS.map((color) => color.id);
  const name = String(raw.name ?? "").trim().slice(0, MAX_AVATAR_NAME);
  if (!name) return null;
  const gender = pickId(raw.gender, GENDERS.map((g) => g.id), DEFAULT_AVATAR.gender) as AvatarGender;
  const base: AvatarConfig = {
    name,
    skin: pickId(raw.skin, SKIN_TONES.map((tone) => tone.id), DEFAULT_AVATAR.skin),
    hair: pickId(raw.hair, hairStyleIds(), DEFAULT_AVATAR.hair) as HairStyle,
    hairColor: pickId(raw.hairColor, HAIR_COLORS.map((color) => color.id), DEFAULT_AVATAR.hairColor),
    hat: pickId(raw.hat, hatIds(), DEFAULT_AVATAR.hat) as HatStyle,
    hatColor: pickId(raw.hatColor, colors, DEFAULT_AVATAR.hatColor),
    shirt: pickId(raw.shirt, colors, DEFAULT_AVATAR.shirt),
    pants: pickId(raw.pants, colors, DEFAULT_AVATAR.pants),
    shoes: pickId(raw.shoes, colors, DEFAULT_AVATAR.shoes),
    backpack: raw.backpack === true,
    glasses: raw.glasses === true,
    gender,
  };
  return applyGenderChange(base, gender, false);
}
