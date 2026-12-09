/*
 * "Ciudad de las preposiciones": a little town map with 3 rows of 5 lots.
 * Row 0 and row 1 face each other across the main street; row 2 is behind
 * row 1. Each turn the town hall asks for a new building with clues like
 * "a la derecha del banco" or "entre la escuela y el cine". The clues are
 * generated from the buildings already on the map, so every game is new;
 * the generator checks that exactly one free lot fits all the clues.
 * Only prepositions of place are used (izquierda, derecha, al lado, junto a,
 * enfrente, delante, detrás, entre, cerca, lejos), in 36 levels from A1 to
 * C2: each level brings one preposition or a new mix, then more clues per
 * building and richer phrasing.
 */

import { pickOne, shuffle } from "@/features/games/components/fresh-picks";

export type CityCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type Building = { id: string; name: string; article: "el" | "la"; emoji: string };

export const ROWS = 3;
export const COLS = 5;

export type Lot = { row: number; col: number };

export const lotKey = (lot: Lot) => `${lot.row}-${lot.col}`;

const BASIC: Building[] = [
  { id: "banco", name: "banco", article: "el", emoji: "🏦" },
  { id: "escuela", name: "escuela", article: "la", emoji: "🏫" },
  { id: "hospital", name: "hospital", article: "el", emoji: "🏥" },
  { id: "iglesia", name: "iglesia", article: "la", emoji: "⛪" },
  { id: "hotel", name: "hotel", article: "el", emoji: "🏨" },
  { id: "tienda", name: "tienda", article: "la", emoji: "🏪" },
  { id: "cine", name: "cine", article: "el", emoji: "🎬" },
  { id: "farmacia", name: "farmacia", article: "la", emoji: "💊" },
  { id: "restaurante", name: "restaurante", article: "el", emoji: "🍽️" },
  { id: "casa", name: "casa", article: "la", emoji: "🏠" },
  { id: "parque", name: "parque", article: "el", emoji: "🌳" },
  { id: "panaderia", name: "panadería", article: "la", emoji: "🥖" },
];

const MORE: Building[] = [
  { id: "mercado", name: "mercado", article: "el", emoji: "🛒" },
  { id: "biblioteca", name: "biblioteca", article: "la", emoji: "📚" },
  { id: "museo", name: "museo", article: "el", emoji: "🏛️" },
  { id: "gasolinera", name: "gasolinera", article: "la", emoji: "⛽" },
  { id: "gimnasio", name: "gimnasio", article: "el", emoji: "🏋️" },
  { id: "peluqueria", name: "peluquería", article: "la", emoji: "💈" },
  { id: "estadio", name: "estadio", article: "el", emoji: "🏟️" },
  { id: "universidad", name: "universidad", article: "la", emoji: "🎓" },
  { id: "correo", name: "correo", article: "el", emoji: "📮" },
  { id: "floristeria", name: "floristería", article: "la", emoji: "💐" },
  { id: "cafe", name: "café", article: "el", emoji: "☕" },
  { id: "comisaria", name: "comisaría", article: "la", emoji: "🚓" },
  { id: "ayuntamiento", name: "ayuntamiento", article: "el", emoji: "🏢" },
  { id: "libreria", name: "librería", article: "la", emoji: "📖" },
];

type Kind = "left" | "right" | "next" | "front" | "behind" | "infront" | "between" | "near" | "far";

export type CityLevel = {
  number: number;
  cefr: CityCefr;
  name: string;
  emoji: string;
  /** The prepositions of the level. */
  kinds: Kind[];
  /** Number of clues for each building. */
  clues: [min: number, max: number];
  /** One clue in C1 and C2 says where the building must NOT go. */
  negative: boolean;
  /** 0 = basic phrases, 1 = varied, 2 = formal / elaborate. */
  tier: 0 | 1 | 2;
  buildings: Building[];
  /** Buildings already on the map when the game starts. */
  startWith: number;
  /** Buildings to place to pass the level. */
  placements: number;
  /** The level's new preposition(s): when possible, every order uses one of them. */
  focus: Kind[];
};

const LR: Kind[] = ["left", "right"];
const FB: Kind[] = ["infront", "behind"];
const SIMPLE: Kind[] = ["left", "right", "next", "front", "infront", "behind"];
const ALL: Kind[] = [...SIMPLE, "between", "near", "far"];

type LevelRow = [cefr: CityCefr, name: string, emoji: string, kinds: Kind[], clues: [number, number], tier: 0 | 1 | 2, more: boolean, startWith: number, placements: number, negative?: boolean];
const LEVEL_ROWS: LevelRow[] = [
  // A1: one preposition at a time, one clue.
  ["A1", "Izquierda y derecha", "⬅️", LR, [1, 1], 0, false, 4, 5],
  ["A1", "Delante y detrás", "↕️", FB, [1, 1], 0, false, 4, 5],
  ["A1", "Enfrente", "🛣️", ["front"], [1, 1], 0, false, 4, 5],
  ["A1", "Al lado", "↔️", ["next"], [1, 1], 0, false, 4, 5],
  ["A1", "Repaso: a los lados", "🧱", [...LR, "next"], [1, 1], 0, false, 4, 6],
  ["A1", "Repaso A1", "🏘️", SIMPLE, [1, 1], 0, false, 4, 6],
  // A2: entre, cerca, lejos; then two clues.
  ["A2", "Entre", "🔀", ["between", ...LR], [1, 1], 0, false, 6, 5],
  ["A2", "Cerca de", "📍", ["near", ...LR], [1, 2], 0, false, 4, 5],
  ["A2", "Lejos de", "🧭", ["far", "next", ...LR], [2, 2], 0, false, 4, 5],
  ["A2", "Cerca y lejos", "🗺️", ["near", "far", "front"], [2, 2], 0, false, 4, 6],
  ["A2", "Dos pistas", "✌️", SIMPLE, [2, 2], 0, false, 4, 6],
  ["A2", "Repaso A2", "🏗️", ALL, [1, 2], 0, false, 4, 6],
  // B1: two clues, more buildings.
  ["B1", "Barrio nuevo", "🏙️", SIMPLE, [2, 2], 0, true, 4, 6],
  ["B1", "Entre dos", "🧩", ["between", "front", "infront", "behind"], [2, 2], 0, true, 6, 6],
  ["B1", "Cerca del centro", "🎯", ["near", "far", ...LR], [2, 2], 0, true, 4, 6],
  ["B1", "Cruzando la calle", "🚸", ["front", "next", "near"], [2, 2], 0, true, 4, 6],
  ["B1", "Patios traseros", "🏡", [...FB, "between", "far"], [2, 2], 0, true, 5, 6],
  ["B1", "Repaso B1", "📐", ALL, [2, 2], 0, true, 5, 7],
  // B2: varied phrasing (junto a, frente a, a mano derecha…).
  ["B2", "Otras palabras", "🗣️", SIMPLE, [2, 2], 1, true, 4, 6],
  ["B2", "Justo en medio", "⚖️", ["between", "near", "front"], [2, 2], 1, true, 6, 6],
  ["B2", "A pocos pasos", "👣", ["near", "far", "next", "behind"], [2, 2], 1, true, 5, 6],
  ["B2", "Tres pistas", "🧠", SIMPLE, [2, 3], 1, true, 5, 6],
  ["B2", "Ciudad grande", "🌆", ALL, [2, 3], 1, true, 5, 7],
  ["B2", "Repaso B2", "🏛️", ALL, [3, 3], 1, true, 5, 7],
  // C1: formal phrasing and one clue that says where it must NOT go.
  ["C1", "Lenguaje formal", "🎩", SIMPLE, [2, 3], 2, true, 5, 6],
  ["C1", "Pero no allí", "🚫", ["next", "front", "near", ...LR], [2, 3], 2, true, 5, 6, true],
  ["C1", "En medio de todo", "🎡", ["between", "near", "far", "infront", "behind"], [3, 3], 2, true, 6, 6, true],
  ["C1", "El plano del alcalde", "🗂️", ALL, [3, 3], 2, true, 5, 7, true],
  ["C1", "Ciudad de expertos", "🏆", ALL, [3, 3], 2, true, 6, 7, true],
  ["C1", "Gran final del C1", "🎖️", ALL, [3, 3], 2, true, 6, 7, true],
  // C2: three clues every time, a "no" clue, a busy map and the longest phrasing.
  ["C2", "Arquitectura maestra", "🏛️", ALL, [3, 3], 2, true, 6, 7, true],
  ["C2", "Sin margen de error", "🎯", ["between", "near", "far", "front", "behind", "infront"], [3, 3], 2, true, 6, 7, true],
  ["C2", "Laberinto urbano", "🌀", ALL, [3, 3], 2, true, 6, 7, true],
  ["C2", "El plano imposible", "🧩", ALL, [3, 3], 2, true, 6, 7, true],
  ["C2", "Leyenda de la ciudad", "🌟", ALL, [3, 3], 2, true, 6, 8, true],
  ["C2", "Gran final", "👑", ALL, [3, 3], 2, true, 6, 8, true],
];

/** The preposition(s) each level is about (level number → kinds). */
const FOCUS: Record<number, Kind[]> = { 1: LR, 2: FB, 3: ["front"], 4: ["next"], 7: ["between"], 8: ["near"], 9: ["far"], 10: ["near", "far"], 14: ["between"], 15: ["near", "far"], 16: ["front"], 17: FB, 20: ["between"], 21: ["near", "far"], 27: ["between"], 32: ["between"] };

export const CITY_LEVELS: CityLevel[] = LEVEL_ROWS.map(([cefr, name, emoji, kinds, clues, tier, more, startWith, placements, negative], index) => ({
  number: index + 1,
  cefr,
  name,
  emoji,
  kinds,
  clues,
  tier,
  negative: Boolean(negative),
  buildings: more ? [...BASIC, ...MORE] : BASIC,
  startWith,
  placements,
  focus: FOCUS[index + 1] ?? [],
}));

/**
 * When a level's prepositions can't describe any free lot, the clues may use
 * the simple ones too (`SIMPLE_KINDS`), and as a last resort all of them.
 */
export const SIMPLE_KINDS: Kind[] = SIMPLE;
export const FALLBACK_KINDS: Kind[] = ALL;

/* ---------- Spanish helpers ---------- */

const the = (b: Building) => `${b.article} ${b.name}`;
const de = (b: Building) => (b.article === "el" ? `del ${b.name}` : `de la ${b.name}`);
const a = (b: Building) => (b.article === "el" ? `al ${b.name}` : `a la ${b.name}`);
export const theBuilding = the;
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export type City = Map<string, Lot>;
export type Fact = { kind: Kind; refs: string[]; negative?: boolean };

function holds(fact: Fact, lot: Lot, city: City): boolean {
  const r = fact.refs[0] ? city.get(fact.refs[0])! : null;
  const result = (() => {
    switch (fact.kind) {
      case "left":
        return lot.row === r!.row && lot.col === r!.col - 1;
      case "right":
        return lot.row === r!.row && lot.col === r!.col + 1;
      case "next":
        return lot.row === r!.row && Math.abs(lot.col - r!.col) === 1;
      case "front":
        return lot.row <= 1 && r!.row <= 1 && lot.row !== r!.row && lot.col === r!.col;
      case "behind":
        return r!.row === 1 && lot.row === 2 && lot.col === r!.col;
      case "infront":
        return r!.row === 2 && lot.row === 1 && lot.col === r!.col;
      case "between": {
        const r2 = city.get(fact.refs[1]!)!;
        return lot.row === r!.row && lot.row === r2.row && Math.min(r!.col, r2.col) === lot.col - 1 && Math.max(r!.col, r2.col) === lot.col + 1;
      }
      case "near":
        // Touching it on any side (the street and the yards count as one step).
        return Math.abs(lot.row - r!.row) <= 1 && Math.abs(lot.col - r!.col) <= 1;
      case "far":
        return Math.abs(lot.col - r!.col) >= 3;
    }
  })();
  return fact.negative ? !result : result;
}

/** The clue in words. `target` is the building to place (for agreement). */
function phrase(fact: Fact, tier: number, byId: (id: string) => Building, target: Building): string {
  const r = fact.refs[0] ? byId(fact.refs[0]) : null;
  const o = target.article === "la" ? "a" : "o";
  switch (fact.kind) {
    case "left":
      return [`a la izquierda ${de(r!)}`, `a mano izquierda ${de(r!)}`, `inmediatamente a la izquierda ${de(r!)}`][tier]!;
    case "right":
      return [`a la derecha ${de(r!)}`, `a mano derecha ${de(r!)}`, `inmediatamente a la derecha ${de(r!)}`][tier]!;
    case "next":
      return [`al lado ${de(r!)}`, `junto ${a(r!)}`, `pegad${o} ${a(r!)}`][tier]!;
    case "front":
      return [`enfrente ${de(r!)}`, `frente ${a(r!)}`, `justo enfrente ${de(r!)}, al otro lado de la calle`][tier]!;
    case "behind":
      return [`detrás ${de(r!)}`, `justo detrás ${de(r!)}`, `a espaldas ${de(r!)}`][tier]!;
    case "infront":
      return [`delante ${de(r!)}`, `justo delante ${de(r!)}`, `inmediatamente delante ${de(r!)}`][tier]!;
    case "between": {
      const r2 = byId(fact.refs[1]!);
      return [`entre ${the(r!)} y ${the(r2)}`, `entre ${the(r!)} y ${the(r2)}`, `justo en medio ${de(r!)} y ${de(r2)}`][tier]!;
    }
    case "near":
      return [`cerca ${de(r!)}`, `muy cerca ${de(r!)}`, `a pocos pasos ${de(r!)}`][tier]!;
    case "far":
      return [`lejos ${de(r!)}`, `bastante lejos ${de(r!)}`, `alejad${o} ${de(r!)}`][tier]!;
  }
}

export function freeLots(city: City): Lot[] {
  const taken = new Set([...city.values()].map(lotKey));
  const lots: Lot[] = [];
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) if (!taken.has(`${row}-${col}`)) lots.push({ row, col });
  return lots;
}

/** Every true (and, for C1, false) fact about a lot, relative to the buildings on the map. */
function factsAbout(lot: Lot, city: City, level: CityLevel): { positive: Fact[]; negative: Fact[] } {
  const ids = [...city.keys()];
  const positive: Fact[] = [];
  const negative: Fact[] = [];
  const consider = (fact: Fact) => {
    if (holds(fact, lot, city)) positive.push(fact);
    else if (level.negative && ["next", "front", "near", "left", "right"].includes(fact.kind)) negative.push({ ...fact, negative: true });
  };
  for (const kind of level.kinds) {
    if (kind === "between") {
      for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) consider({ kind, refs: [ids[i]!, ids[j]!] });
    } else for (const id of ids) consider({ kind, refs: [id] });
  }
  // "between" is only useful when it is true.
  return { positive, negative: negative.filter((fact) => fact.kind !== "between") };
}

const fits = (facts: Fact[], lot: Lot, city: City) => facts.every((fact) => holds(fact, lot, city));
const matching = (facts: Fact[], lots: Lot[], city: City) => lots.filter((lot) => fits(facts, lot, city));

export type CityTask = { building: Building; lot: Lot; facts: Fact[]; text: string };

/** Finds a free lot and a set of clues that point to it (and only to it). */
export function makeTask(city: City, building: Building, level: CityLevel, byId: (id: string) => Building, mustUse: Kind[] = []): CityTask | null {
  const free = freeLots(city);
  const counts = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => to - i);
  // Best: the level's number of clues, each one needed. Then the same number with some overlap, then fewer.
  const passes: { counts: number[]; necessary: boolean }[] = [
    { counts: counts(level.clues[0], level.clues[1]), necessary: true },
    { counts: counts(level.clues[0], level.clues[1]), necessary: false },
    { counts: counts(1, level.clues[1]), necessary: false },
  ];
  for (const pass of passes) {
    for (const lot of shuffle(free)) {
      const { positive, negative } = factsAbout(lot, city, level);
      if (!positive.length) continue;
      for (const count of pass.counts) {
        for (let attempt = 0; attempt < 120; attempt += 1) {
          const useNegative = level.negative && count >= 3 && negative.length > 0;
          const size = useNegative ? count - 1 : count;
          const picked = shuffle(positive).slice(0, size);
          if (picked.length < size) break;
          const facts = useNegative ? [...picked, pickOne(negative)] : picked;
          // Varied clues: no kind twice, no building twice, not only "no" clues.
          if (new Set(facts.map((fact) => fact.kind)).size !== facts.length) continue;
          if (facts.every((fact) => fact.negative)) continue;
          // The level's own preposition must be in the order (when asked).
          if (mustUse.length && !facts.some((fact) => !fact.negative && mustUse.includes(fact.kind))) continue;
          const refs = facts.flatMap((fact) => fact.refs);
          if (new Set(refs).size !== refs.length) continue;
          if (matching(facts, free, city).length !== 1) continue;
          // Every clue must matter (no clue that the others already imply).
          const needed = facts.length === 1 || facts.every((_, i) => matching(facts.filter((__, j) => j !== i), free, city).length > 1);
          if (pass.necessary && !needed) continue;
          return { building, lot, facts, text: sentence(building, facts, level, byId) };
        }
      }
    }
  }
  return null;
}

function sentence(building: Building, facts: Fact[], level: CityLevel, byId: (id: string) => Building): string {
  const target = the(building);
  const positives = facts.filter((fact) => !fact.negative).map((fact) => phrase(fact, level.tier, byId, building));
  const negatives = facts.filter((fact) => fact.negative).map((fact) => phrase(fact, Math.min(level.tier, 1), byId, building));
  const list = positives.length > 1 ? `${positives.slice(0, -1).join(", ")} y ${positives.at(-1)}` : positives[0]!;
  if (level.tier === 0) {
    return pickOne([`Pon ${target} ${list}.`, `Construye ${target} ${list}.`, `${capitalize(target)} va ${list}.`]);
  }
  if (!negatives.length) {
    return pickOne([
      `Queremos ${target} ${list}.`,
      `${capitalize(target)} tiene que quedar ${list}.`,
      `La alcaldía ha decidido construir ${target} ${list}.`,
    ]);
  }
  return pickOne([
    `${capitalize(target)} debe quedar ${list}, pero no ${negatives[0]}.`,
    `Construyan ${target} ${list}; eso sí, no ${negatives[0]}.`,
    `Se levantará ${target} ${list}, aunque no ${negatives[0]}.`,
  ]);
}

/** Why a lot is wrong, in simple words (the first clue it breaks). */
export function whyWrong(task: CityTask, lot: Lot, city: City, byId: (id: string) => Building): string {
  const broken = task.facts.find((fact) => !holds(fact, lot, city));
  if (!broken) return "";
  if (broken.negative) return `Ese lote está ${phrase({ ...broken, negative: false }, 0, byId, task.building)}, y no podía.`;
  return `Ese lote no está ${phrase(broken, 0, byId, task.building)}.`;
}

/**
 * Starting maps that leave room for a level's preposition: buildings with
 * one free lot between them ("entre"), buildings with a free yard behind or
 * in front ("detrás" / "delante"), or with a free lot across the street
 * ("enfrente"). Mirrored at random so they don't repeat.
 */
const LAYOUTS: Partial<Record<Kind, [row: number, col: number][]>> = {
  between: [[0, 0], [0, 2], [0, 4], [1, 0], [1, 2], [1, 4]],
  behind: [[1, 0], [1, 3], [2, 1], [2, 4], [0, 2], [0, 4]],
  infront: [[1, 0], [1, 3], [2, 1], [2, 4], [0, 2], [0, 4]],
  front: [[0, 0], [0, 3], [1, 1], [1, 4], [2, 2], [0, 4]],
};

/** Puts the first buildings on the map: at least one in each row (or a layout for the level's preposition). */
export function startCity(buildings: Building[], count: number, focus: Kind[] = []): City {
  const city: City = new Map();
  const layout = focus.map((kind) => LAYOUTS[kind]).find(Boolean);
  if (layout && count <= layout.length) {
    const mirror = Math.random() < 0.5;
    buildings.slice(0, count).forEach((building, i) => {
      const [row, col] = layout[i]!;
      city.set(building.id, { row, col: mirror ? COLS - 1 - col : col });
    });
    return city;
  }
  const lots = shuffle(freeLots(city));
  const rows = [0, 1, 2];
  const chosen: Lot[] = rows.map((row) => lots.find((lot) => lot.row === row)!);
  for (const lot of lots) if (chosen.length < count && !chosen.includes(lot)) chosen.push(lot);
  buildings.slice(0, count).forEach((building, i) => city.set(building.id, chosen[i]!));
  return city;
}

export function cityRecord(level: number): string {
  return `city.level.${level}`;
}

export function cityStars(mistakes: number): number {
  if (mistakes === 0) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}
