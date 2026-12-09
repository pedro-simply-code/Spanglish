/*
 * "Dulces palabras": a match-3 game (like Candy Crush) where every candy is
 * a Spanish word. A short text has blanks; to fill a blank, the student
 * swaps candies and makes a line of 3 (or more) of the word that fits.
 * Some candies are traps: words that look right but don't fit any blank
 * (wrong tense, wrong person…); matching one of those on purpose counts as
 * a mistake and explains why. Everything is in Spanish.
 */

import { MORE_CANDY_LEVELS } from "@/features/games/data/candy-texts";

export const candyLevelRecord = (levelId: string) => `candy-words-${levelId}`;

export type CandyCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type CandyLevel = {
  id: string;
  cefr: CandyCefr;
  title: string;
  /** The text; `{0}`, `{1}`… are the blanks, in order. */
  text: string;
  /** The word of each blank (lower case; it gets a capital at the start of a sentence). */
  answers: string[];
  /** Candies that fit no blank, and why. */
  traps: { word: string; why: string }[];
  /** A grammar or vocabulary tip for the text. */
  tip: { title: string; text: string };
  moves: number;
};

const FIRST_LEVELS: CandyLevel[] = [
  {
    id: "a1-family",
    cefr: "A1",
    title: "Me presento",
    text: "Hola, me {0} Ana. {1} de Guatemala. Mi hermano {2} doce años y {3} muy alto.",
    answers: ["llamo", "soy", "tiene", "es"],
    traps: [
      { word: "estoy", why: "Para decir de dónde eres usamos «ser»: soy de Guatemala." },
      { word: "tengo", why: "«Tengo» es para yo. Para mi hermano (él): tiene." },
    ],
    tip: { title: "Ser y tener", text: "Origen y cómo es alguien: ser (soy de…, es alto). La edad: tener (tiene doce años)." },
    moves: 22,
  },
  {
    id: "a1-house",
    cefr: "A1",
    title: "Mi casa",
    text: "Mi casa {0} pequeña pero bonita. En la cocina {1} una mesa y cuatro sillas. Mi gato {2} en el sofá. ¿Dónde {3} tu casa?",
    answers: ["es", "hay", "duerme", "está"],
    traps: [
      { word: "están", why: "Es una sola casa: ¿Dónde está…? «Están» es para varias cosas." },
      { word: "duermo", why: "«Duermo» es yo. El gato (él) duerme." },
    ],
    tip: { title: "Hay, es, está", text: "«Hay» dice que algo existe (hay una mesa). «Está» dice dónde (¿dónde está?). «Es» describe (es pequeña)." },
    moves: 22,
  },
  {
    id: "a2-weekend",
    cefr: "A2",
    title: "El fin de semana",
    text: "El sábado {0} al lago con mis amigos. {1} en un restaurante y después {2} en lancha. ¡Nos {3} mucho!",
    answers: ["fuimos", "comimos", "paseamos", "divertimos"],
    traps: [
      { word: "vamos", why: "«El sábado» ya pasó: usamos el pasado, fuimos." },
      { word: "comemos", why: "Habla del sábado pasado: comimos (pretérito)." },
    ],
    tip: { title: "El pretérito con nosotros", text: "-ar: paseamos · -er/-ir: comimos, nos divertimos · ir: fuimos. Con «nosotros», -ar se ve igual en presente y pasado." },
    moves: 21,
  },
  {
    id: "a2-restaurant",
    cefr: "A2",
    title: "En el restaurante",
    text: "Buenas noches, ¿me {0} la carta, por favor? Quisiera una sopa de {1} y, de postre, un {2}. La cuenta, por favor. ¿Cuánto {3}?",
    answers: ["trae", "pollo", "flan", "es"],
    traps: [
      { word: "traigo", why: "Le pides algo al mesero (usted): ¿me trae…? «Traigo» es yo." },
      { word: "cuesto", why: "«Cuesto» es yo. Para pedir el total: ¿Cuánto es?" },
    ],
    tip: { title: "Pedir con cortesía", text: "¿Me trae…?, quisiera…, la cuenta, por favor. Para el total: ¿Cuánto es?" },
    moves: 21,
  },
  {
    id: "b1-childhood",
    cefr: "B1",
    title: "Recuerdos de la infancia",
    text: "Cuando {0} niño, {1} a la playa todos los veranos. Un año {2} una tortuga enorme y desde entonces me {3} los animales del mar.",
    answers: ["era", "iba", "vi", "encantan"],
    traps: [
      { word: "fui", why: "Para costumbres del pasado (todos los veranos) usamos imperfecto: iba." },
      { word: "veía", why: "Pasó una vez (un año): pretérito, vi." },
    ],
    tip: { title: "Imperfecto o pretérito", text: "Descripciones y costumbres: era, iba. Algo que pasó una vez: vi. Gustar/encantar concuerda con lo que gusta: me encantan los animales." },
    moves: 20,
  },
  {
    id: "b1-advice",
    cefr: "B1",
    title: "Consejos de viaje",
    text: "Te recomiendo que {0} temprano al aeropuerto y que {1} el pasaporte a mano. Si {2} tiempo, visita el mercado: {3} artesanías preciosas.",
    answers: ["llegues", "tengas", "tienes", "hay"],
    traps: [
      { word: "llegas", why: "Después de «te recomiendo que» va subjuntivo: llegues." },
      { word: "tendrás", why: "Después de «si» no se usa futuro: si tienes tiempo." },
    ],
    tip: { title: "Recomendar y condiciones", text: "Recomendar que + subjuntivo (llegues, tengas). Si + presente para algo posible (si tienes tiempo)." },
    moves: 20,
  },
  {
    id: "b2-email",
    cefr: "B2",
    title: "Un correo al hotel",
    text: "Estimado señor: le escribo para que me {0} si la habitación tiene vista al lago. En caso de que no {1} disponible, le agradecería que me lo {2} cuanto antes. Quedo a la espera de su {3}.",
    answers: ["confirme", "esté", "comunicara", "respuesta"],
    traps: [
      { word: "confirma", why: "«Para que» siempre lleva subjuntivo: para que me confirme." },
      { word: "está", why: "«En caso de que» lleva subjuntivo: en caso de que no esté." },
    ],
    tip: { title: "Subjuntivo en cartas formales", text: "para que + subjuntivo, en caso de que + subjuntivo, le agradecería que + imperfecto de subjuntivo (comunicara)." },
    moves: 19,
  },
  {
    id: "b2-news",
    cefr: "B2",
    title: "Noticias del volcán",
    text: "Aunque el volcán {0} activo, los turistas pueden visitarlo con guía. Es importante que nadie {1} del camino marcado. Los expertos creen que la actividad {2} en los próximos días, así que conviene {3} atentos.",
    answers: ["sigue", "se salga", "disminuirá", "estar"],
    traps: [
      { word: "salga", why: "El verbo es pronominal: salirse del camino → que nadie se salga." },
      { word: "disminuya", why: "Con «creen que» (afirmativo) va indicativo: creen que disminuirá." },
    ],
    tip: { title: "Creer que / es importante que", text: "Creo que + indicativo (disminuirá). Es importante que + subjuntivo (se salga). Aunque + indicativo para un hecho real (aunque sigue activo)." },
    moves: 19,
  },
  {
    id: "c1-hypothesis",
    cefr: "C1",
    title: "Si lo hubiera sabido",
    text: "Si las autoridades {0} actuado antes, la erupción no {1} sorprendido a nadie. Aun así, los vecinos, {2} de lo ocurrido, exigen que se {3} un plan de emergencia.",
    answers: ["hubieran", "habría", "conscientes", "elabore"],
    traps: [
      { word: "habrían", why: "Después de «si» va pluscuamperfecto de subjuntivo: si hubieran actuado." },
      { word: "elabora", why: "«Exigir que» lleva subjuntivo: exigen que se elabore." },
    ],
    tip: { title: "Condicionales irreales", text: "Si + hubiera + participio, habría + participio. Exigir, pedir, querer que + subjuntivo." },
    moves: 18,
  },
  {
    id: "c2-sayings",
    cefr: "C2",
    title: "Refranes",
    text: "No por mucho {0} amanece más temprano. A quien {1}, Dios le ayuda. Más vale pájaro en {2} que ciento volando. En boca {3} no entran moscas.",
    answers: ["madrugar", "madruga", "mano", "cerrada"],
    traps: [
      { word: "abierta", why: "El refrán aconseja callar: en boca cerrada no entran moscas." },
      { word: "árbol", why: "El refrán dice «más vale pájaro en mano»: lo seguro vale más." },
    ],
    tip: { title: "Refranes populares", text: "Los refranes no cambian sus palabras. «A quien madruga, Dios le ayuda» y «No por mucho madrugar amanece más temprano» dicen cosas casi opuestas." },
    moves: 18,
  },
];

const CEFR_ORDER: CandyCefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** 102 texts (17 per band), A1 → C2: the first ten, then the others of each level. */
export const CANDY_LEVELS: CandyLevel[] = CEFR_ORDER.flatMap((cefr) => [...FIRST_LEVELS, ...MORE_CANDY_LEVELS].filter((level) => level.cefr === cefr));

/** The words of a level's candies: the answers first, then the traps (one candy colour each). */
export const candyWords = (level: CandyLevel) => [...level.answers, ...level.traps.map((trap) => trap.word)];

/** Stars: all blanks filled; fewer mistakes and moves left give more. */
export function candyStars(mistakes: number, movesLeft: number, moves: number) {
  if (mistakes === 0 && movesLeft >= Math.round(moves * 0.3)) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}

/** The text split into pieces: strings, and blank numbers. */
export function candyPieces(text: string): (string | number)[] {
  return text.split(/(\{\d+\})/).map((piece) => (/^\{\d+\}$/.test(piece) ? Number(piece.slice(1, -1)) : piece)).filter((piece) => piece !== "");
}

/** A blank's word as written in the text (capital letter at the start of a sentence). */
export function blankWord(level: CandyLevel, blank: number) {
  const word = level.answers[blank]!;
  const before = level.text.split(`{${blank}}`)[0]!.trimEnd();
  const startsSentence = before === "" || /[.!?¡¿:]$/.test(before);
  return startsSentence ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

/** The sentence a blank is in, with its blanks filled (for the list of complete sentences). */
export function sentenceWith(level: CandyLevel, blank: number) {
  const sentences = level.text.match(/[^.!?]+[.!?]?/g) ?? [level.text];
  const sentence = sentences.find((item) => item.includes(`{${blank}}`)) ?? level.text;
  return sentence.replace(/\{(\d+)\}/g, (_, n: string) => blankWord(level, Number(n))).trim();
}
