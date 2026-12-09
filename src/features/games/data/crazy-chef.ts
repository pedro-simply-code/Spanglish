/*
 * "El chef loco": customers order food in Spanish and the student builds the
 * plate by tapping ingredients. Orders are generated (dish, numbers and
 * changes like "sin cebolla", "cámbiale X por Y", "tantos X como Y"), so
 * every shift is different. 102 levels from A1 to C2: harder levels use
 * richer language, more customers and less patience. Each dish is made at
 * its station (pan, pot, blender or cutting board).
 */

import { pickOne, randomInt, shuffle } from "@/features/games/components/fresh-picks";

export type ChefCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type Ingredient = { id: string; one: string; many: string; female: boolean; emoji: string };

export const INGREDIENTS: Ingredient[] = [
  { id: "tomate", one: "tomate", many: "tomates", female: false, emoji: "🍅" },
  { id: "cebolla", one: "cebolla", many: "cebollas", female: true, emoji: "🧅" },
  { id: "huevo", one: "huevo", many: "huevos", female: false, emoji: "🥚" },
  { id: "pan", one: "pan", many: "panes", female: false, emoji: "🍞" },
  { id: "aguacate", one: "aguacate", many: "aguacates", female: false, emoji: "🥑" },
  { id: "limon", one: "limón", many: "limones", female: false, emoji: "🍋" },
  { id: "papa", one: "papa", many: "papas", female: true, emoji: "🥔" },
  { id: "chile", one: "chile", many: "chiles", female: false, emoji: "🌶️" },
  { id: "zanahoria", one: "zanahoria", many: "zanahorias", female: true, emoji: "🥕" },
  { id: "champinon", one: "champiñón", many: "champiñones", female: false, emoji: "🍄" },
  { id: "fresa", one: "fresa", many: "fresas", female: true, emoji: "🍓" },
  { id: "manzana", one: "manzana", many: "manzanas", female: true, emoji: "🍎" },
  { id: "platano", one: "plátano", many: "plátanos", female: false, emoji: "🍌" },
  { id: "lechuga", one: "lechuga", many: "lechugas", female: true, emoji: "🥬" },
  { id: "pepino", one: "pepino", many: "pepinos", female: false, emoji: "🥒" },
  { id: "elote", one: "elote", many: "elotes", female: false, emoji: "🌽" },
  { id: "pimiento", one: "pimiento", many: "pimientos", female: false, emoji: "🫑" },
  { id: "mango", one: "mango", many: "mangos", female: false, emoji: "🥭" },
  { id: "pina", one: "piña", many: "piñas", female: true, emoji: "🍍" },
  { id: "uva", one: "uva", many: "uvas", female: true, emoji: "🍇" },
  { id: "tortilla", one: "tortilla", many: "tortillas", female: true, emoji: "🫓" },
  { id: "camaron", one: "camarón", many: "camarones", female: false, emoji: "🦐" },
];

const ING = new Map(INGREDIENTS.map((item) => [item.id, item]));
export const ingredient = (id: string) => ING.get(id)!;

/** Where a dish is made: frying pan, pot, blender or cutting board. */
export type Station = "pan" | "pot" | "blender" | "board";

export type Dish = { id: string; one: string; many: string; female: boolean; emoji: string; station: Station; recipe: Record<string, number> };

export const DISHES: Dish[] = [
  { id: "ensalada", station: "board", one: "ensalada", many: "ensaladas", female: true, emoji: "🥗", recipe: { lechuga: 1, tomate: 2, pepino: 1, cebolla: 1 } },
  { id: "taco", station: "pan", one: "taco", many: "tacos", female: false, emoji: "🌮", recipe: { tortilla: 1, aguacate: 1, cebolla: 1, chile: 1 } },
  { id: "licuado", station: "blender", one: "licuado", many: "licuados", female: false, emoji: "🥤", recipe: { platano: 1, fresa: 3, mango: 1 } },
  { id: "guacamole", station: "board", one: "guacamole", many: "guacamoles", female: false, emoji: "🥣", recipe: { aguacate: 2, tomate: 1, cebolla: 1, limon: 1 } },
  { id: "sopa", station: "pot", one: "sopa", many: "sopas", female: true, emoji: "🍲", recipe: { papa: 2, zanahoria: 2, cebolla: 1, elote: 1 } },
  { id: "desayuno", station: "pan", one: "desayuno típico", many: "desayunos típicos", female: false, emoji: "🍳", recipe: { huevo: 2, pan: 1, tomate: 1, platano: 1 } },
  { id: "frutas", station: "board", one: "ensalada de frutas", many: "ensaladas de frutas", female: true, emoji: "🍧", recipe: { manzana: 1, fresa: 2, pina: 1, uva: 3 } },
  { id: "revueltos", station: "pan", one: "plato de huevos revueltos", many: "platos de huevos revueltos", female: false, emoji: "🥘", recipe: { huevo: 3, tomate: 1, cebolla: 1, chile: 1 } },
  { id: "crema", station: "pot", one: "crema de elote", many: "cremas de elote", female: true, emoji: "🍜", recipe: { elote: 3, papa: 1, cebolla: 1 } },
  { id: "tropical", station: "blender", one: "licuado tropical", many: "licuados tropicales", female: false, emoji: "🍹", recipe: { pina: 2, mango: 1, platano: 1 } },
  { id: "salteado", station: "pan", one: "salteado de champiñones", many: "salteados de champiñones", female: false, emoji: "🍄", recipe: { champinon: 4, pimiento: 1, cebolla: 1 } },
  { id: "pico", station: "board", one: "pico de gallo", many: "picos de gallo", female: false, emoji: "🫙", recipe: { tomate: 2, cebolla: 1, chile: 1, limon: 1 } },
  { id: "papas", station: "pan", one: "plato de papas fritas", many: "platos de papas fritas", female: false, emoji: "🍟", recipe: { papa: 3, chile: 1 } },
  { id: "ceviche", station: "board", one: "ceviche", many: "ceviches", female: false, emoji: "🍤", recipe: { camaron: 4, limon: 2, tomate: 1, cebolla: 1 } },
];

export type ChefLevel = {
  number: number;
  cefr: ChefCefr;
  /** The title of the cook at this level. */
  name: string;
  emoji: string;
  /** Seconds of patience for each customer. */
  patience: number;
  /** Customers in the shift. */
  orders: number;
  /** Ingredient names under the buttons (the first levels). */
  labels: boolean;
  /** The menu with the recipes is shown. */
  menu: boolean;
  /** The number in saved results: the first 99 levels keep their old numbers, the newer ones follow (100+). */
  recordNumber: number;
};

/** `before`: how many levels the band had when the game had 99 (the rest were added later). */
const BANDS: { cefr: ChefCefr; count: number; before: number; name: string; emoji: string; patience: number; labels: boolean; menu: boolean }[] = [
  { cefr: "A1", count: 17, before: 16, name: "Pinche de cocina", emoji: "🥄", patience: 48, labels: true, menu: false },
  { cefr: "A2", count: 17, before: 17, name: "Ayudante", emoji: "🍳", patience: 56, labels: true, menu: true },
  { cefr: "B1", count: 17, before: 17, name: "Cocinera", emoji: "👩‍🍳", patience: 62, labels: false, menu: true },
  { cefr: "B2", count: 17, before: 17, name: "Jefe de cocina", emoji: "👨‍🍳", patience: 70, labels: false, menu: true },
  { cefr: "C1", count: 17, before: 16, name: "Chef estrella", emoji: "⭐", patience: 78, labels: false, menu: true },
  { cefr: "C2", count: 17, before: 16, name: "Gran chef", emoji: "👑", patience: 85, labels: false, menu: true },
];

/** 102 levels (17 per band): inside each CEFR band, more customers and less patience as you go. */
let addedLevels = 99;
export const CHEF_LEVELS: ChefLevel[] = BANDS.flatMap((band, bandIndex) =>
  Array.from({ length: band.count }, (_, i) => {
    const step = i / (band.count - 1);
    const number = BANDS.slice(0, bandIndex).reduce((sum, item) => sum + item.count, 0) + i + 1;
    const keptBefore = BANDS.slice(0, bandIndex).reduce((sum, item) => sum + item.before, 0);
    return {
      number,
      recordNumber: i < band.before ? keptBefore + i + 1 : (addedLevels += 1),
      cefr: band.cefr,
      name: band.name,
      emoji: band.emoji,
      patience: Math.round(band.patience - step * 14),
      orders: 4 + Math.round(step * 3),
      labels: band.labels,
      menu: band.menu,
    };
  }),
);
export const CHEF_CEFR: ChefCefr[] = BANDS.map((band) => band.cefr);

export const HEARTS = 3;

export type Plate = Record<string, number>;
export type Order = { text: string; plate: Plate; dish?: Dish; customer: string; station: Station };

const CUSTOMERS = ["🧑", "👩", "👨", "👵", "👴", "🧔", "👩‍🦱", "👨‍🦰", "👱‍♀️", "🧑‍🦳", "👧", "🧑‍💼", "👮", "👷"];
const NUMBERS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];

/* ---------- Spanish helpers ---------- */

/** "un tomate", "una cebolla", "tres papas". */
export function amount(item: { one: string; many: string; female: boolean }, n: number): string {
  if (n === 1) return `${item.female ? "una" : "un"} ${item.one}`;
  return `${NUMBERS[n] ?? n} ${item.many}`;
}
/** Bare noun, singular or plural as in the recipe: "sin cebolla", "sin fresas". */
const bare = (id: string, plate: Plate) => ((plate[id] ?? 1) > 1 ? ingredient(id).many : ingredient(id).one);
/** With article: "el pepino", "los tomates". */
const withArticle = (id: string, plate: Plate) => {
  const item = ingredient(id);
  const many = (plate[id] ?? 1) > 1;
  return `${item.female ? (many ? "las" : "la") : many ? "los" : "el"} ${many ? item.many : item.one}`;
};
const joinList = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : parts[0]!);
const dishAmount = (dish: Dish, n: number) => amount(dish, n);

export function describePlate(plate: Plate): string {
  const parts = Object.entries(plate)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => amount(ingredient(id), n));
  return parts.length ? joinList(parts) : "nada";
}

/* ---------- Order generators ---------- */

const notIn = (plate: Plate, exclude: string[] = []) => INGREDIENTS.filter((item) => !(item.id in plate) && !exclude.includes(item.id));

function a1(): Order {
  const items = shuffle(INGREDIENTS).slice(0, randomInt(2, 3));
  const plate: Plate = {};
  for (const item of items) plate[item.id] = randomInt(1, 4);
  const list = joinList(items.map((item) => amount(item, plate[item.id]!)));
  const text = pickOne([`Quiero ${list}, por favor.`, `Para mí, ${list}.`, `¿Me das ${list}?`, `Hola. ${list.charAt(0).toUpperCase()}${list.slice(1)}, por favor.`]);
  return { text, plate, customer: pickOne(CUSTOMERS), station: "board" };
}

function a2(): Order {
  const dish = pickOne(DISHES);
  const plate: Plate = { ...dish.recipe };
  const inside = Object.keys(plate);
  const mod = randomInt(0, 2);
  let change: string;
  if (mod === 0) {
    const id = pickOne(inside);
    change = `sin ${bare(id, plate)}`;
    delete plate[id];
  } else if (mod === 1) {
    const id = pickOne(inside);
    change = `con ${amount(ingredient(id), 1)} más`;
    plate[id]! += 1;
  } else {
    const item = pickOne(notIn(plate));
    const n = randomInt(1, 2);
    change = `con ${amount(item, n)}`;
    plate[item.id] = n;
  }
  const text = pickOne([`${cap(dishAmount(dish, 1))} ${change}, por favor.`, `Quiero ${dishAmount(dish, 1)} ${change}.`, `¿Me das ${dishAmount(dish, 1)} ${change}?`]);
  return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
}

function b1(): Order {
  const dish = pickOne(DISHES);
  const plate: Plate = { ...dish.recipe };
  const inside = shuffle(Object.keys(plate));
  if (Math.random() < 0.35) {
    // Two dishes without something: everything doubles.
    const id = inside[0]!;
    for (const key of Object.keys(plate)) plate[key]! *= 2;
    delete plate[id];
    const text = pickOne([
      `${cap(dishAmount(dish, 2))} sin ${bare(id, dish.recipe)}, por favor. Son para compartir.`,
      `¿Nos trae ${dishAmount(dish, 2)}? ${dish.female ? "Las" : "Los"} dos sin ${bare(id, dish.recipe)}.`,
    ]);
    return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
  }
  const without = inside[0]!;
  const more = inside[1]!;
  const changes: string[] = [`sin ${bare(without, plate)}`];
  delete plate[without];
  if (Math.random() < 0.5) {
    const n = randomInt(1, 3);
    changes.push(`con ${amount(ingredient(more), n)} más`);
    plate[more]! += n;
  } else {
    const item = pickOne(notIn(plate, [without]));
    const n = randomInt(1, 3);
    changes.push(`con ${amount(item, n)}`);
    plate[item.id] = n;
  }
  const order = shuffle(changes);
  const text = pickOne([
    `¿Me trae ${dishAmount(dish, 1)} ${order[0]} y ${order[1]}?`,
    `Para la mesa ${NUMBERS[randomInt(2, 9)]}: ${dishAmount(dish, 1)} ${order[0]} y ${order[1]}.`,
    `Me gustaría ${dishAmount(dish, 1)} ${order[0]} y ${order[1]}, por favor.`,
  ]);
  return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
}

type Change = (plate: Plate, used: string[]) => string | null;

/** B2 changes: they read the plate as it is and change it. */
const B2_CHANGES: Change[] = [
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key)));
    if (!id) return null;
    const other = pickOne(notIn(plate, used));
    const n = plate[id]!;
    const text = `cámbiale ${withArticle(id, plate)} por ${n > 1 ? other.many : other.one}`;
    delete plate[id];
    plate[other.id] = n;
    used.push(id, other.id);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key)));
    if (!id) return null;
    const text = `ponle el doble de ${bare(id, plate)}`;
    plate[id]! *= 2;
    used.push(id);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key) && plate[key]! >= 2));
    if (!id) return null;
    const text = `que lleve solo ${amount(ingredient(id), 1)}`;
    plate[id] = 1;
    used.push(id);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key)));
    if (!id) return null;
    const text = `quítale ${withArticle(id, plate)}`;
    delete plate[id];
    used.push(id);
    return text;
  },
];

function b2(): Order {
  const dish = pickOne(DISHES);
  const plate: Plate = { ...dish.recipe };
  const used: string[] = [];
  const changes: string[] = [];
  for (const change of shuffle(B2_CHANGES)) {
    if (changes.length === 2) break;
    const text = change(plate, used);
    if (text) changes.push(text);
  }
  const text = pickOne([
    `Quisiera ${dishAmount(dish, 1)}, pero ${changes[0]} y ${changes[1]}.`,
    `Tráigame ${dishAmount(dish, 1)}; eso sí, ${changes[0]} y ${changes[1]}.`,
    `${cap(dishAmount(dish, 1))}, por favor: ${changes[0]} y, además, ${changes[1]}.`,
  ]);
  return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
}

/** C1 changes: richer structures. "tantos X como Y" is applied last. */
const C1_CHANGES: Change[] = [
  (plate, used) => {
    const ids = shuffle(Object.keys(plate).filter((key) => !used.includes(key))).slice(0, 2);
    if (ids.length < 2 || Object.keys(plate).length < 4) return null;
    const text = `que no lleve ni ${bare(ids[0]!, plate)} ni ${bare(ids[1]!, plate)}`;
    ids.forEach((id) => delete plate[id]);
    used.push(...ids);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key) && plate[key]! <= 2));
    if (!id) return null;
    const text = `con el triple de ${bare(id, plate)}`;
    plate[id]! *= 3;
    used.push(id);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key) && plate[key]! >= 2));
    if (!id) return null;
    const text = `con ${amount(ingredient(id), 1)} menos`;
    plate[id]! -= 1;
    used.push(id);
    return text;
  },
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key)));
    if (!id) return null;
    const other = pickOne(notIn(plate, used));
    const n = plate[id]!;
    const text = `que en lugar de ${bare(id, plate)} lleve ${amount(other, n)}`;
    delete plate[id];
    plate[other.id] = n;
    used.push(id, other.id);
    return text;
  },
];

function asManyAs(plate: Plate, used: string[]): string | null {
  // X gets as many as Y has; Y is not changed by anything else.
  const ys = Object.keys(plate).filter((key) => !used.includes(key) && plate[key]! >= 2);
  const y = pickOne(ys);
  if (!y) return null;
  const xs = INGREDIENTS.filter((item) => item.id !== y && !used.includes(item.id) && (plate[item.id] ?? 0) !== plate[y]);
  const x = pickOne(xs);
  if (!x) return null;
  const text = `que tenga tant${x.female ? "as" : "os"} ${x.many} como ${ingredient(y).many}`;
  plate[x.id] = plate[y]!;
  used.push(x.id, y);
  return text;
}

function c1(): Order {
  const dish = pickOne(DISHES);
  const plate: Plate = { ...dish.recipe };
  const used: string[] = [];
  const changes: string[] = [];
  const want = randomInt(1, 2);
  for (const change of shuffle(C1_CHANGES)) {
    if (changes.length === want) break;
    const text = change(plate, used);
    if (text) changes.push(text);
  }
  const last = asManyAs(plate, used);
  // A C1 order always has at least two changes.
  if (changes.length + (last ? 1 : 0) < 2) return c1();
  const list = joinList(last ? [...changes, last] : changes);
  const text = pickOne([
    `Para la mesa del fondo: ${dishAmount(dish, 1)}, ${list}.`,
    `Quisiera ${dishAmount(dish, 1)}; eso sí, ${list}.`,
    `Si no es molestia, prepáreme ${dishAmount(dish, 1)} ${list}.`,
  ]);
  return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
}

/** C2 changes: the C1 ones plus "todo menos X" and "el doble de X que de Y". */
const C2_CHANGES: Change[] = [
  ...C1_CHANGES,
  (plate, used) => {
    const id = pickOne(Object.keys(plate).filter((key) => !used.includes(key)));
    if (!id || Object.keys(plate).length < 3) return null;
    const text = `con todo menos ${bare(id, plate)}`;
    delete plate[id];
    used.push(id);
    return text;
  },
  (plate, used) => {
    const y = pickOne(Object.keys(plate).filter((key) => !used.includes(key) && plate[key]! <= 3));
    if (!y) return null;
    const x = pickOne(INGREDIENTS.filter((item) => item.id !== y && !used.includes(item.id)));
    if (!x) return null;
    const text = `con el doble de ${x.many} que de ${ingredient(y).many}`;
    plate[x.id] = plate[y]! * 2;
    used.push(x.id, y);
    return text;
  },
];

function c2(): Order {
  const dish = pickOne(DISHES);
  const plate: Plate = { ...dish.recipe };
  const used: string[] = [];
  const changes: string[] = [];
  const want = randomInt(2, 3);
  for (const change of shuffle(C2_CHANGES)) {
    if (changes.length === want) break;
    const text = change(plate, used);
    if (text) changes.push(text);
  }
  if (changes.length < 2) return c2();
  const list = joinList(changes);
  const text = pickOne([
    `Para la mesa del rincón, si fuera tan amable: ${dishAmount(dish, 1)}, ${list}.`,
    `Me encantaría ${dishAmount(dish, 1)}; ahora bien, ${list}.`,
    `Le encargo ${dishAmount(dish, 1)}, ${list}, y que no se demore, por favor.`,
  ]);
  return { text, plate, dish, customer: pickOne(CUSTOMERS), station: dish.station };
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const GENERATORS: Record<ChefCefr, () => Order> = { A1: a1, A2: a2, B1: b1, B2: b2, C1: c1, C2: c2 };

/** An order for a level: mostly of its band, sometimes of the band before (for variety). */
export function makeOrder(level: ChefLevel): Order {
  const index = CHEF_CEFR.indexOf(level.cefr);
  const band = index > 0 && Math.random() < 0.25 ? CHEF_CEFR[index - 1]! : level.cefr;
  const order = GENERATORS[band]();
  // Clean empty entries.
  for (const [id, n] of Object.entries(order.plate)) if (n <= 0) delete order.plate[id];
  return order;
}

/** What is missing and what is extra on the plate, in Spanish. */
export function comparePlates(made: Plate, wanted: Plate): { ok: boolean; missing: string; extra: string } {
  const missing: Plate = {};
  const extra: Plate = {};
  for (const id of new Set([...Object.keys(made), ...Object.keys(wanted)])) {
    const diff = (wanted[id] ?? 0) - (made[id] ?? 0);
    if (diff > 0) missing[id] = diff;
    if (diff < 0) extra[id] = -diff;
  }
  const ok = !Object.keys(missing).length && !Object.keys(extra).length;
  return { ok, missing: Object.keys(missing).length ? describePlate(missing) : "", extra: Object.keys(extra).length ? describePlate(extra) : "" };
}

/** The saved-result key of a level (by its place in the list; old levels keep their old keys). */
export function chefRecord(number: number): string {
  return `chef.level.${CHEF_LEVELS[number - 1]?.recordNumber ?? number}`;
}

export function chefStars(served: number, total: number): number {
  if (served >= total) return 3;
  if (served >= total - 1) return 2;
  return 1;
}
