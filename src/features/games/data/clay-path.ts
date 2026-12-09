/*
 * "Moldea tu camino": a platformer in a world of modelling clay. The student
 * is a tourist in Guatemala finding the way to places (the hotel, the bus
 * stop, the museum, the station…). Blocked parts of the path are
 * challenges: a person there says something, the student answers in Spanish
 * and the answer shapes the clay (a bridge, a ramp, stairs, a tower, a
 * spring, a boat across the water, a barrier that lifts, a boulder that gets
 * squashed…).
 *
 * Levels go from A1 to C2, two per CEFR level. Each level is one real
 * conversation (check in at the hotel, buy at the market, report a lost
 * passport…): a person talks, the student answers and the person answers
 * back. The answers get harder: order words, choose, write a word, write
 * your own answer, listen and understand, write what you hear, and find the
 * mistake. Everything the student reads and answers is in Spanish.
 * `{name}` in a text is the student's avatar name.
 *
 * Positions are in world units (the explorer is about 1.6 tall). Levels are
 * laid out by `buildLevel` from their list of challenges.
 */

export const clayLevelRecord = (levelId: string) => `clay-path-${levelId}`;

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const CEFR_ORDER: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type ClayOption = {
  text: string;
  ok: boolean;
  /** Why it doesn't fit (shown after a wrong answer). */
  note?: string;
};

export type ClayQuestion =
  /** Put the words in order (they arrive mixed up). */
  | { type: "order"; words: string[] }
  /** Fill the blank (`___`) in `prompt`. */
  | { type: "choose"; prompt: string; hint?: string; options: ClayOption[] }
  /** Type the answer: fill the blank (`___`) or answer the prompt. Any of `answers` is right. */
  | {
      type: "write";
      prompt: string;
      hint?: string;
      answers: string[];
      note?: string;
      /** Anything the student writes is right (like their own name); `answers[0]` is the example. */
      any?: boolean;
    }
  /**
   * Write your own answer: every group of `keywords` needs one of its words.
   * `example` is a good answer (shown after a wrong try, and said aloud when solved).
   */
  | { type: "free"; prompt: string; keywords: string[][]; example: string }
  /** Listen (the text is hidden) and choose what it means, or write exactly what you heard. */
  | { type: "listen"; audio: string; prompt: string; options?: ClayOption[]; answers?: string[] }
  /** Tap the word that is wrong. */
  | { type: "fix"; words: string[]; wrong: number; correction: string; why: string };

export type ClayTip = { title: string; text: string; words: string[] };

export type ClayChallengeKind =
  /** A gap: clay slabs fall in and make a bridge (one per word when ordering words). */
  | "bridge"
  /** A gap: a lump of clay stretches across it. */
  | "stretch"
  /** A wall too high to jump: a ramp grows in front of it. */
  | "ramp"
  /** A wall too high to jump: stairs grow, step by step (jump up each one). */
  | "stairs"
  /** A high cliff: the lump you stand on rises like a tower. */
  | "tower"
  /** A high cliff: a spring appears and throws you up. */
  | "spring"
  /** Water: a little boat comes and takes you across. */
  | "boat"
  /** A barrier with a traffic light: it lifts when you answer. */
  | "gate"
  /** A huge ball of clay blocks the way: it gets squashed flat. */
  | "boulder";

/** Kinds that take the path up. */
export const RISING_KINDS: ClayChallengeKind[] = ["ramp", "stairs", "tower", "spring"];

/** The person at a challenge (a clay figure who talks with their own voice). */
export type ClayPerson = { name: string; gender: "female" | "male"; look: number };

export type ClayChallenge = {
  id: string;
  kind: ClayChallengeKind;
  /** Where the challenge is: the gap or water, the ground where the clay grows, or the blocker. */
  x0: number;
  x1: number;
  /** Height of the path after the challenge. */
  top: number;
  who: ClayPerson;
  /** What the person says first (spoken and shown). */
  line: string;
  question: ClayQuestion;
  /** What the person answers back once the student has answered (the conversation goes on). */
  reply: string;
  /** The student's answer is only written (an example like "Me llamo Juan"), not said aloud. */
  written?: boolean;
  tip: ClayTip;
};

/** The scenery behind the path (each conversation happens in its own place). */
export type ClayScene = "town" | "shops" | "antigua" | "market" | "lake" | "museum" | "city" | "river" | "beach" | "road" | "jungle" | "airport";

export type ClayLevel = {
  id: string;
  cefr: Cefr;
  /** The scene in the level map. */
  emoji: string;
  title: string;
  /** One line before playing. */
  intro: string;
  /** The place at the end (its sign). */
  place: string;
  /** What is behind the path: the colonial town, the lake with its volcanoes, the jungle of Tikal… */
  scene: ClayScene;
  /** Clay colours of this level. */
  palette: { ground: number; side: number; accent: number; sky: string };
  ground: { x0: number; x1: number; top: number }[];
  challenges: ClayChallenge[];
  goalX: number;
  width: number;
};

/** Puts the student's avatar name where a text says `{name}`. */
export const personalize = (text: string, name: string | null | undefined) => text.replaceAll("{name}", name?.trim() || "Alex");

/** A "choose" sentence with one option in the blank (said aloud when tried). */
export const chosenSentence = (prompt: string, option: string) => prompt.replace("___", option).replace(/[«»]/g, "");

/** A word of an "order" challenge as it is said when tapped (no punctuation). */
export const spokenWord = (word: string) => word.replace(/[¿?¡!.,;:]/g, "");

/** The full sentence of a solved challenge (said aloud and kept in the list). */
export function challengeSentence(challenge: ClayChallenge) {
  const question = challenge.question;
  switch (question.type) {
    case "order":
      return question.words.join(" ");
    case "choose":
      return chosenSentence(question.prompt, question.options.find((option) => option.ok)!.text);
    case "write":
      return question.prompt.includes("___") ? question.prompt.replace("___", question.answers[0]!) : question.answers[0]!;
    case "free":
      return question.example;
    case "listen":
      return question.audio;
    case "fix":
      return question.words
        .map((word, index) => (index === question.wrong ? (question.correction.startsWith("(") ? "" : question.correction) : word))
        .filter(Boolean)
        .join(" ");
  }
}

/* ------------------------------------------------------- recorded voices */

/**
 * A recorded clip can't say the student's avatar name: "Mucho gusto, {name}."
 * is recorded (and read) as "Mucho gusto."; other texts with the name are
 * not recorded (null) and are read by the browser's voice with the name.
 */
export function recordableText(text: string) {
  const plain = text.replace(/,\s*\{name\}/g, "");
  return plain.includes("{name}") ? null : plain;
}

/** Who says a recorded line: a person (their voice), the student (both voices, for the avatar) or the tips (a woman's voice). */
export type SpokenVoice = "female" | "male" | "student";

/**
 * Every sentence of a level that is said aloud: what the people say (their
 * voice), the student's sentences, the words tapped to build a sentence and
 * every option tried in a blank ("student": recorded in both voices, for
 * the avatar), and the words of the tips (a woman's voice). Used by
 * scripts/voices to record them.
 */
export function claySpokenLines(level: ClayLevel): { text: string; voice: SpokenVoice }[] {
  const lines: { text: string | null; voice: SpokenVoice }[] = [];
  for (const challenge of level.challenges) {
    const voice = challenge.who.gender;
    const question = challenge.question;
    lines.push({ text: recordableText(challenge.line), voice }, { text: recordableText(challenge.reply), voice });
    if (question.type === "listen") lines.push({ text: question.audio, voice });
    if (!challenge.written) lines.push({ text: recordableText(challengeSentence(challenge)), voice: "student" });
    if (question.type === "order") for (const word of question.words) lines.push({ text: spokenWord(word), voice: "student" });
    if (question.type === "choose") for (const option of question.options) lines.push({ text: recordableText(chosenSentence(question.prompt, option.text)), voice: "student" });
    for (const word of challenge.tip.words) lines.push({ text: word, voice: "female" });
  }
  return lines.filter((line): line is { text: string; voice: SpokenVoice } => Boolean(line.text?.trim()));
}

/* --------------------------------------------------------- checking text */

const stripAccents = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Lower case, no punctuation, single spaces. Accents are kept. */
export const normalizeAnswer = (text: string) =>
  text
    .toLowerCase()
    .replace(/[¿?¡!.,;:«»"“”()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export type AnswerCheck = "right" | "accents" | "wrong";

/**
 * Compares a typed answer with the accepted ones. A1–B1 accept missing
 * accents (with a reminder); from B2 on, accents count.
 */
export function checkWritten(typed: string, answers: string[], cefr: Cefr): AnswerCheck {
  const given = normalizeAnswer(typed);
  if (!given) return "wrong";
  if (answers.some((answer) => normalizeAnswer(answer) === given)) return "right";
  if (answers.some((answer) => stripAccents(normalizeAnswer(answer)) === stripAccents(given))) {
    return CEFR_ORDER.indexOf(cefr) <= CEFR_ORDER.indexOf("B1") ? "accents" : "wrong";
  }
  return "wrong";
}

/** Checks a free answer: every group of keywords needs one of its words (accents don't count). */
export function checkFree(typed: string, question: Extract<ClayQuestion, { type: "free" }>) {
  const words = stripAccents(normalizeAnswer(typed));
  if (!words) return false;
  return question.keywords.every((group) => group.some((word) => words.includes(stripAccents(normalizeAnswer(word)))));
}

/* --------------------------------------------------------------- layout */

type Step = Omit<ClayChallenge, "x0" | "x1" | "top">;
type LevelSpec = Omit<ClayLevel, "ground" | "challenges" | "goalX" | "width"> & { steps: Step[] };

/**
 * Lays out a level from its challenges: a flat start, then for each
 * challenge a little obstacle to jump (a step or a small hole), a flat
 * stretch where the person stands, and the challenge itself. Ramps, stairs,
 * towers and springs take the path up; when it is already high, it first
 * drops down.
 */
function buildLevel(spec: LevelSpec): ClayLevel {
  const ground: ClayLevel["ground"] = [];
  const challenges: ClayChallenge[] = [];
  let x = -4;
  let h = 0;
  const flat = (length: number) => {
    const last = ground[ground.length - 1];
    if (last && last.top === h && Math.abs(last.x1 - x) < 1e-6) last.x1 = x + length;
    else ground.push({ x0: x, x1: x + length, top: h });
    x += length;
  };
  flat(10);
  spec.steps.forEach((step, index) => {
    if (index % 2 === 0) {
      flat(2);
      h += 0.7;
      flat(1.2);
      h -= 0.7;
      flat(2.5);
    } else {
      flat(2);
      x += 1.6;
      flat(2.5);
    }
    if (RISING_KINDS.includes(step.kind) && h >= 2.6) {
      flat(1.5);
      h -= 2.6;
      flat(2);
    }
    flat(4.2);
    switch (step.kind) {
      case "bridge":
      case "stretch":
        challenges.push({ ...step, x0: x, x1: x + 5.5, top: h });
        x += 5.5;
        break;
      case "boat":
        challenges.push({ ...step, x0: x, x1: x + 7, top: h });
        x += 7;
        break;
      case "ramp":
      case "stairs":
        challenges.push({ ...step, x0: x, x1: x + 3.8, top: h + 2.6 });
        flat(3.8);
        h += 2.6;
        break;
      case "tower":
        challenges.push({ ...step, x0: x, x1: x + 1.6, top: h + 3.6 });
        x += 1.6;
        h += 3.6;
        break;
      case "spring":
        challenges.push({ ...step, x0: x, x1: x + 1.6, top: h + 3.6 });
        flat(1.6);
        h += 3.6;
        break;
      case "gate":
      case "boulder":
        challenges.push({ ...step, x0: x, x1: x + 1.4, top: h });
        flat(1.4);
        break;
    }
    flat(1.5);
  });
  flat(11);
  return { ...spec, ground, challenges, goalX: x - 4.5, width: x };
}

/* -------------------------------------------------------------- people */

const P = {
  receptionist: { name: "La recepcionista", gender: "female", look: 0 },
  guard: { name: "El guardia", gender: "male", look: 1 },
  vendor: { name: "Doña Marta", gender: "female", look: 2 },
  lady: { name: "Una señora", gender: "female", look: 2 },
  boy: { name: "Un joven", gender: "male", look: 3 },
  helper: { name: "El ayudante del bus", gender: "male", look: 4 },
  boatman: { name: "El lanchero", gender: "male", look: 2 },
  pharmacist: { name: "La farmacéutica", gender: "female", look: 5 },
  guide: { name: "La guía", gender: "female", look: 3 },
  police: { name: "La policía", gender: "female", look: 1 },
  hostel: { name: "El recepcionista", gender: "male", look: 3 },
  manager: { name: "El gerente", gender: "male", look: 0 },
  agent: { name: "La agente", gender: "female", look: 4 },
  traveler: { name: "Lucía, viajera", gender: "female", look: 5 },
  friend: { name: "Tu amigo Diego", gender: "male", look: 5 },
  airline: { name: "La agente de la aerolínea", gender: "female", look: 0 },
} satisfies Record<string, ClayPerson>;

const PALETTES = {
  peach: { ground: 0xe9a46a, side: 0xc77b45, accent: 0x7cc39a, sky: "#ffe7c7" },
  mint: { ground: 0x9fd18b, side: 0x6fa865, accent: 0xf08aa0, sky: "#e3f6ff" },
  lilac: { ground: 0xb8a3e0, side: 0x8c76bd, accent: 0xffc25c, sky: "#fbe8ff" },
  sky: { ground: 0x8fc1e3, side: 0x5f93b8, accent: 0xf6a96b, sky: "#e6f4ff" },
  sand: { ground: 0xe8cf8b, side: 0xc2a35c, accent: 0x8fb8f0, sky: "#fff6dc" },
  rose: { ground: 0xf0a3b5, side: 0xc77689, accent: 0x9ad0a6, sky: "#fff0f3" },
  /** Atitlán: green shore, deep blue lake. */
  lake: { ground: 0x9fd18b, side: 0x6fa865, accent: 0x6f9f7a, sky: "#d9efff" },
  /** Indoors: stone floor, warm walls. */
  museum: { ground: 0xd8c6a6, side: 0xb39e7a, accent: 0x6fbf9a, sky: "#f3e6cf" },
  /** Río Dulce and Tikal: dark jungle greens. */
  jungle: { ground: 0xa8c97f, side: 0x7a9e57, accent: 0x4f8f5a, sky: "#e4f5e0" },
  /** The Caribbean coast: sand and turquoise. */
  beach: { ground: 0xf2dc9b, side: 0xd2b56c, accent: 0x6cc4b0, sky: "#dff6ff" },
};

const ok = (text: string): ClayOption => ({ text, ok: true });
const no = (text: string, note?: string): ClayOption => ({ text, ok: false, note });
const tip = (title: string, text: string, ...words: string[]): ClayTip => ({ title, text, words });

/* -------------------------------------------------------------- levels */

/*
 * Two levels per CEFR band. Each level is one real conversation: the people
 * of the place talk, the student answers (the challenge) and the person
 * answers back (`reply`), so every turn moves the conversation on.
 */
export const CLAY_LEVELS: ClayLevel[] = [
  /* ---------------------------------------------------------------- A1 */
  buildLevel({
    id: "a1-hotel",
    cefr: "A1",
    emoji: "🏨",
    title: "Llegada al hotel",
    intro: "Acabas de llegar a Antigua con tu mochila. Encuentra tu hotel y haz el check-in.",
    place: "HOTEL",
    scene: "town",
    palette: PALETTES.peach,
    steps: [
      {
        id: "a1h-1",
        kind: "bridge",
        who: P.guard,
        line: "¡Buenas tardes! ¿Qué busca?",
        question: { type: "order", words: ["Busco", "el", "hotel", "Casa", "Azul."] },
        reply: "¡Está aquí mismo! Pase adelante, la recepción está a la derecha.",
        tip: tip("Decir lo que buscas", "«Busco…» = yo busco. Después va el lugar: busco el hotel, busco un banco.", "Busco el hotel", "Busco un banco"),
      },
      {
        id: "a1h-2",
        kind: "gate",
        who: P.receptionist,
        line: "¡Bienvenido! ¿Tiene una reservación?",
        question: { type: "order", words: ["Sí,", "tengo", "una", "reservación."] },
        reply: "Perfecto. Un momento, la busco en la computadora.",
        tip: tip("Tener", "Yo tengo, tú tienes, usted tiene. «Tengo una reservación» = I have a booking.", "Tengo una reservación", "¿Tiene wifi?"),
      },
      {
        id: "a1h-3",
        kind: "stairs",
        who: P.receptionist,
        line: "¿Cómo se llama usted?",
        question: { type: "write", prompt: "Me llamo ___.", hint: "tu nombre, por ejemplo: Juan", answers: ["Juan"], any: true },
        written: true,
        reply: "Mucho gusto, bienvenido. Su habitación es la número doce, en el segundo piso.",
        tip: tip("Presentarse", "Me llamo… / Mi nombre es… Para preguntar: ¿Cómo se llama usted? ¿Cómo te llamas?", "Me llamo…", "Mucho gusto"),
      },
      {
        id: "a1h-4",
        kind: "ramp",
        who: P.receptionist,
        line: "Aquí tiene la llave. ¿Necesita algo más?",
        question: {
          type: "choose",
          prompt: "Sí. ¿Cuál es la ___ del wifi?",
          options: [ok("contraseña"), no("ventana", "La ventana es para ver afuera 🪟. Para el wifi necesitas la contraseña."), no("cama", "La cama es para dormir 🛏️. Para el wifi: la contraseña.")],
        },
        reply: "Es «casaazul» todo junto. ¡Que disfrute su estadía!",
        tip: tip("Preguntar en el hotel", "¿Cuál es la contraseña del wifi? ¿A qué hora es el desayuno? ¿Dónde está el baño?", "la contraseña", "el desayuno"),
      },
    ],
  }),
  buildLevel({
    id: "a1-market",
    cefr: "A1",
    emoji: "🧺",
    title: "En el mercado",
    intro: "Es sábado y hay mercado. Compra fruta para el desayuno con Doña Marta.",
    place: "MERCADO",
    scene: "market",
    palette: PALETTES.mint,
    steps: [
      {
        id: "a1m-1",
        kind: "bridge",
        who: P.vendor,
        line: "¡Buenos días! ¿Qué le doy?",
        question: { type: "order", words: ["Quiero", "tres", "mangos,", "por", "favor."] },
        reply: "¡Claro que sí! Están bien dulces. ¿Algo más?",
        tip: tip("Pedir algo", "«Quiero…, por favor» es simple y amable. También: «Me da…, por favor».", "Quiero…", "Me da…, por favor"),
      },
      {
        id: "a1m-2",
        kind: "stretch",
        who: P.vendor,
        line: "Tengo piñas y papayas muy frescas.",
        question: {
          type: "choose",
          prompt: "¿Cuánto ___ las piñas?",
          options: [ok("cuestan"), no("cuesta", "Son varias piñas: cuestan (la piña cuesta, las piñas cuestan)."), no("es", "Para el precio usamos «costar»: ¿cuánto cuestan?")],
        },
        reply: "Diez quetzales cada una. Le doy una bien madura.",
        tip: tip("¿Cuánto cuesta?", "Una cosa: ¿cuánto cuesta? Varias: ¿cuánto cuestan?", "¿Cuánto cuesta?", "¿Cuánto cuestan?"),
      },
      {
        id: "a1m-3",
        kind: "boulder",
        who: P.vendor,
        line: "Tres mangos y una piña… Escuche el total.",
        question: {
          type: "listen",
          audio: "Son veinticinco quetzales en total.",
          prompt: "¿Cuánto pagas?",
          options: [ok("Q25"), no("Q35", "Escucha otra vez: veinti-cinco."), no("Q20", "Escucha: veinticinco, no veinte.")],
        },
        reply: "Gracias. Aquí tiene su cambio y su bolsa.",
        tip: tip("Los números", "20 veinte, 25 veinticinco, 30 treinta, 35 treinta y cinco. Del 21 al 29 se escriben juntos.", "veinticinco", "treinta y cinco"),
      },
      {
        id: "a1m-4",
        kind: "gate",
        who: P.vendor,
        line: "¡Que le vaya bien!",
        question: { type: "order", words: ["Muchas", "gracias.", "¡Igualmente,", "adiós!"] },
        reply: "¡Vuelva pronto, aquí la esperamos!",
        tip: tip("Despedirse", "«Que le vaya bien» = have a good one. Respondes: «Igualmente» (you too).", "Igualmente", "Hasta luego"),
      },
    ],
  }),

  /* ---------------------------------------------------------------- A2 */
  buildLevel({
    id: "a2-bus",
    cefr: "A2",
    emoji: "🚌",
    title: "Al lago de Atitlán",
    intro: "Quieres ir al lago de Atitlán: primero el bus a Panajachel y después la lancha.",
    place: "MUELLE",
    scene: "lake",
    palette: PALETTES.lake,
    steps: [
      {
        id: "a2b-1",
        kind: "bridge",
        who: P.lady,
        line: "¿Para dónde va, joven?",
        question: { type: "write", prompt: "Voy ___ lago de Atitlán.", hint: "a + el", answers: ["al"], note: "a + el = al: voy al lago." },
        reply: "Ah, entonces tome el bus a Panajachel. Sale de la esquina, junto a la tienda azul.",
        tip: tip("Al / a la", "a + el = al (voy al lago). Con «la» no cambia: voy a la playa.", "voy al lago", "voy a la playa"),
      },
      {
        id: "a2b-2",
        kind: "tower",
        who: P.helper,
        line: "¡Pana, Pana, Panajachel! ¿Se sube?",
        question: {
          type: "choose",
          prompt: "Sí. ¿A qué hora ___ a Panajachel?",
          options: [ok("llegamos"), no("llegué", "«Llegué» es pasado. Preguntas por el viaje de hoy: ¿a qué hora llegamos?"), no("llegando", "Necesitas un verbo conjugado: llegamos.")],
        },
        reply: "Como en tres horas, si no hay mucho tráfico.",
        tip: tip("Preguntar la hora", "¿A qué hora sale? ¿A qué hora llegamos? Respuesta: a las tres, como en dos horas.", "¿A qué hora sale?", "¿A qué hora llegamos?"),
      },
      {
        id: "a2b-3",
        kind: "ramp",
        who: P.helper,
        line: "Son treinta quetzales. ¿Tiene sencillo?",
        question: { type: "order", words: ["Lo", "siento,", "solo", "tengo", "un", "billete", "de", "cien."] },
        reply: "No hay problema. Aquí tiene su vuelto: setenta quetzales.",
        tip: tip("El dinero", "Sencillo = monedas o billetes pequeños. Vuelto o cambio = el dinero que te devuelven.", "sencillo", "el vuelto"),
      },
      {
        id: "a2b-4",
        kind: "boat",
        who: P.boatman,
        line: "¡Lancha a San Pedro! ¿Viene?",
        question: {
          type: "free",
          prompt: "Pregúntale al lanchero cuánto cuesta el viaje.",
          keywords: [["cuánto", "cuanto"], ["cuesta", "vale", "cobra", "es"]],
          example: "¿Cuánto cuesta el viaje a San Pedro?",
        },
        reply: "Veinticinco quetzales. ¡Súbase, que ya nos vamos!",
        tip: tip("Preguntar el precio", "¿Cuánto cuesta…? ¿Cuánto es? ¿Cuánto me cobra?", "¿Cuánto cuesta?", "¿Cuánto me cobra?"),
      },
    ],
  }),
  buildLevel({
    id: "a2-pharmacy",
    cefr: "A2",
    emoji: "💊",
    title: "En la farmacia",
    intro: "Caminaste mucho bajo el sol y te duele la cabeza. Busca una farmacia.",
    place: "FARMACIA",
    scene: "shops",
    palette: PALETTES.rose,
    steps: [
      {
        id: "a2p-1",
        kind: "boulder",
        who: P.boy,
        line: "¿Está bien? Se ve cansado.",
        question: { type: "write", prompt: "No mucho. Me ___ la cabeza.", hint: "doler", answers: ["duele"], note: "Me duele + una parte del cuerpo: me duele la cabeza." },
        reply: "¡Uy! Hay una farmacia aquí cerca, a la derecha. ¡Que se mejore!",
        tip: tip("Me duele…", "Me duele la cabeza / el estómago. Con plural: me duelen los pies.", "Me duele la cabeza", "Me duelen los pies"),
      },
      {
        id: "a2p-2",
        kind: "ramp",
        who: P.pharmacist,
        line: "Buenas tardes. ¿En qué le puedo ayudar?",
        question: { type: "order", words: ["¿Tiene", "algo", "para", "el", "dolor", "de", "cabeza?"] },
        reply: "Sí, tengo estas pastillas. ¿Y desde cuándo le duele?",
        tip: tip("Pedir en la farmacia", "¿Tiene algo para…? el dolor de cabeza, la tos, el estómago, las quemaduras de sol.", "¿Tiene algo para…?", "la tos"),
      },
      {
        id: "a2p-3",
        kind: "stretch",
        who: P.pharmacist,
        line: "¿Desde cuándo le duele?",
        question: {
          type: "choose",
          prompt: "Me duele ___ ayer.",
          options: [ok("desde"), no("hace", "«Hace» va con tiempo: hace dos días. Con «ayer» usamos desde."), no("por", "Para el comienzo de algo: desde ayer.")],
        },
        reply: "Seguro es por el sol. Tome mucha agua también.",
        tip: tip("Desde / hace", "Desde + un momento (desde ayer, desde el lunes). Hace + tiempo (hace dos días).", "desde ayer", "hace dos días"),
      },
      {
        id: "a2p-4",
        kind: "gate",
        who: P.pharmacist,
        line: "Escuche bien cómo tomarlas.",
        question: {
          type: "listen",
          audio: "Tome una pastilla cada ocho horas, después de comer.",
          prompt: "¿Cómo tomas las pastillas?",
          options: [ok("Una cada 8 horas, después de comer"), no("Ocho pastillas al día", "Escucha: «cada ocho horas», no ocho pastillas."), no("Una antes de comer", "Escucha: «después de comer».")],
        },
        reply: "Eso es. Son veinte quetzales. ¡Que se mejore!",
        tip: tip("Cada", "Cada = every: cada ocho horas, cada día, cada mañana.", "cada ocho horas", "después de comer"),
      },
    ],
  }),

  /* ---------------------------------------------------------------- B1 */
  buildLevel({
    id: "b1-directions",
    cefr: "B1",
    emoji: "🗺️",
    title: "¿Cómo llego al museo?",
    intro: "Quieres visitar el museo de jade, pero las calles de Antigua se parecen todas.",
    place: "MUSEO",
    scene: "antigua",
    palette: PALETTES.sand,
    steps: [
      {
        id: "b1d-1",
        kind: "bridge",
        who: P.lady,
        line: "¿Necesita ayuda? Parece que busca algo.",
        question: {
          type: "free",
          prompt: "Pregúntale con cortesía cómo llegar al museo de jade.",
          keywords: [["cómo", "como", "dónde", "donde"], ["llego", "llegar", "queda", "está", "esta"], ["museo"]],
          example: "Disculpe, ¿cómo llego al museo de jade?",
        },
        reply: "¡Ah, el museo de jade! Está cerca, pero hay que caminar un poco.",
        tip: tip("Preguntar cómo llegar", "Disculpe, ¿cómo llego a…? ¿Dónde queda…? ¿Me puede decir dónde está…?", "¿Cómo llego a…?", "¿Dónde queda…?"),
      },
      {
        id: "b1d-2",
        kind: "stairs",
        who: P.lady,
        line: "Mire, escuche con atención.",
        question: {
          type: "listen",
          audio: "Siga recto dos cuadras; en la iglesia, doble a la izquierda, y el museo está frente al parque.",
          prompt: "¿Qué haces en la iglesia?",
          options: [ok("Doblo a la izquierda"), no("Doblo a la derecha", "Escucha otra vez: «doble a la izquierda»."), no("Sigo recto", "Recto es al principio; en la iglesia doblas.")],
        },
        reply: "Exacto. Frente al parque, no tiene pérdida.",
        tip: tip("Seguir instrucciones", "Siga recto, doble a la derecha/izquierda, cruce la calle, está frente a / al lado de…", "siga recto", "doble a la izquierda"),
      },
      {
        id: "b1d-3",
        kind: "spring",
        who: P.lady,
        line: "¿Es la primera vez que viene a Antigua?",
        question: {
          type: "choose",
          prompt: "Sí, nunca ___ estado aquí.",
          options: [ok("he"), no("estuve", "Con «nunca» hasta hoy usamos el perfecto: nunca he estado."), no("había", "«Había estado» habla de antes de otro momento pasado.")],
        },
        reply: "¡Entonces le va a encantar! Pruebe el chocolate de aquí.",
        tip: tip("Experiencias", "Para tu vida hasta hoy: he estado, he visto, nunca he probado…", "nunca he estado", "ya he visto"),
      },
      {
        id: "b1d-4",
        kind: "tower",
        who: P.lady,
        line: "Y si tiene tiempo, suba al cerro de la Cruz.",
        question: { type: "write", prompt: "Si ___ tiempo, iré mañana.", hint: "tener, yo", answers: ["tengo"], note: "Si + presente, futuro: si tengo tiempo, iré." },
        reply: "¡Buena idea! Al atardecer la vista es preciosa.",
        tip: tip("Si + presente", "Para algo posible: si + presente, futuro. Si tengo tiempo, iré. Si llueve, me quedo.", "si tengo tiempo", "iré"),
      },
      {
        id: "b1d-5",
        kind: "gate",
        who: P.guard,
        line: "Buenas. El museo cierra a las cinco. ¿Va a entrar?",
        question: { type: "order", words: ["Sí,", "quisiera", "un", "boleto", "de", "estudiante."] },
        reply: "Son cuarenta quetzales. ¡Disfrute la visita!",
        tip: tip("Pedir con cortesía", "«Quisiera» es más amable que «quiero»: quisiera un boleto, quisiera pagar con tarjeta.", "quisiera", "un boleto"),
      },
    ],
  }),
  buildLevel({
    id: "b1-museum",
    cefr: "B1",
    emoji: "🏺",
    title: "Dentro del museo",
    intro: "La guía te muestra las piezas mayas de jade. Conversa con ella durante la visita.",
    place: "SALA MAYA",
    scene: "museum",
    palette: PALETTES.museum,
    steps: [
      {
        id: "b1m-1",
        kind: "tower",
        who: P.guide,
        line: "¡Bienvenido! ¿Usted ya había visitado un museo de jade?",
        question: {
          type: "choose",
          prompt: "No, es la primera vez que ___ uno.",
          options: [ok("visito"), no("visitaba", "Hablas de hoy: es la primera vez que visito."), no("visité", "Con «es la primera vez que» va el presente: visito.")],
        },
        reply: "Entonces le cuento: para los mayas, el jade valía más que el oro.",
        tip: tip("La primera vez", "Es la primera vez que + presente: es la primera vez que visito, que como, que viajo…", "es la primera vez que…"),
      },
      {
        id: "b1m-2",
        kind: "stretch",
        who: P.guide,
        line: "¿Sabía usted eso del jade?",
        question: { type: "write", prompt: "No, no lo ___. ¡Qué interesante!", hint: "saber, yo, pasado", answers: ["sabía"], note: "Para algo que no sabías antes: no lo sabía (imperfecto)." },
        reply: "Poca gente lo sabe. Mire esta máscara, es la joya del museo.",
        tip: tip("No lo sabía", "Saber en imperfecto (sabía) = conocer algo antes. «No lo sabía» = I didn't know that.", "no lo sabía", "¡qué interesante!"),
      },
      {
        id: "b1m-3",
        kind: "bridge",
        who: P.guide,
        line: "Escuche este dato y escríbalo en su cuaderno.",
        question: { type: "listen", audio: "La máscara tiene más de mil años.", prompt: "Escribe lo que oíste:", answers: ["La máscara tiene más de mil años"] },
        reply: "Así es, ¡más de mil años! La encontraron en una tumba real.",
        tip: tip("Números grandes", "Cien, doscientos, quinientos, mil, dos mil. «Más de mil» = more than a thousand.", "más de mil años", "quinientos"),
      },
      {
        id: "b1m-4",
        kind: "gate",
        who: P.guard,
        line: "Disculpe, aquí no se permiten fotos con flash.",
        question: { type: "fix", words: ["Perdón,", "no", "lo", "sabía.", "¿Puedo", "tomo", "fotos", "sin", "flash?"], wrong: 5, correction: "tomar", why: "Después de «puedo» va el infinitivo: ¿puedo tomar fotos?" },
        reply: "Sí, sin flash no hay problema.",
        tip: tip("Poder + infinitivo", "¿Puedo tomar fotos? ¿Puedo pasar? ¿Se puede entrar? Después de poder va el infinitivo.", "¿Puedo tomar fotos?", "¿Se puede pasar?"),
      },
      {
        id: "b1m-5",
        kind: "ramp",
        who: P.guide,
        line: "Bueno, la visita terminó. ¿Qué le pareció?",
        question: {
          type: "free",
          prompt: "Escríbele a la guía qué te pareció la visita.",
          keywords: [["pareció", "parecio", "gustó", "gusto", "encantó", "encanto", "fue"], ["interesante", "bonita", "bonito", "increíble", "increible", "genial", "excelente", "muy bien"]],
          example: "Me pareció muy interesante. ¡Gracias por todo!",
        },
        reply: "¡Gracias a usted! Vuelva cuando quiera.",
        tip: tip("Dar tu opinión", "Me pareció…, me gustó mucho…, fue increíble… Con plural: me gustaron las máscaras.", "me pareció interesante", "me encantó"),
      },
    ],
  }),

  /* ---------------------------------------------------------------- B2 */
  buildLevel({
    id: "b2-passport",
    cefr: "B2",
    emoji: "🛂",
    title: "Perdí mi pasaporte",
    intro: "¡No encuentras tu pasaporte! Pide ayuda y haz la denuncia en la policía.",
    place: "POLICÍA",
    scene: "city",
    palette: PALETTES.sky,
    steps: [
      {
        id: "b2p-1",
        kind: "ramp",
        who: P.boy,
        line: "¿Le pasa algo? Se ve preocupado.",
        question: {
          type: "choose",
          prompt: "Sí, perdí mi pasaporte y necesito que alguien me ___.",
          options: [ok("ayude"), no("ayuda", "Necesitar que + subjuntivo: necesito que me ayude."), no("ayudar", "Con «que» y otra persona va el subjuntivo: que me ayude.")],
        },
        reply: "La estación de policía está a dos cuadras. Le acompaño.",
        tip: tip("Necesitar que…", "Cuando quieres que otra persona haga algo: necesito que me ayude, quiero que me escuche.", "necesito que me ayude"),
      },
      {
        id: "b2p-2",
        kind: "boulder",
        who: P.police,
        line: "Buenos días. Cuénteme qué le pasó.",
        question: {
          type: "free",
          prompt: "Explica qué te pasó (qué perdiste, dónde y cuándo).",
          keywords: [["perdí", "perdi", "robaron", "perdió", "perdio"], ["pasaporte"]],
          example: "Perdí mi pasaporte esta mañana en el mercado.",
        },
        reply: "Lo siento mucho. ¿Recuerda cuándo lo vio por última vez?",
        tip: tip("Contar un problema", "Perdí…, se me perdió…, me robaron… + dónde y cuándo.", "se me perdió", "me robaron"),
      },
      {
        id: "b2p-3",
        kind: "stairs",
        who: P.police,
        line: "¿Cuándo fue la última vez que lo tuvo?",
        question: { type: "write", prompt: "Cuando ___ al mercado, todavía lo tenía.", hint: "llegar, yo, pasado", answers: ["llegué"], note: "Una acción terminada en pasado: cuando llegué…" },
        reply: "Entonces lo perdió en el mercado. Vamos a hacer el reporte.",
        tip: tip("Pretérito e imperfecto", "Pretérito para la acción (cuando llegué), imperfecto para la situación (todavía lo tenía).", "cuando llegué", "todavía lo tenía"),
      },
      {
        id: "b2p-4",
        kind: "bridge",
        who: P.police,
        line: "Lea el reporte antes de firmar. Creo que tiene un error.",
        question: { type: "fix", words: ["Es", "importante", "que", "usted", "va", "a", "la", "embajada", "mañana."], wrong: 4, correction: "vaya", why: "Después de «es importante que» va el subjuntivo: que usted vaya." },
        reply: "Muy bien visto. Firme aquí, por favor.",
        tip: tip("Es importante que…", "Es importante / necesario / mejor que + subjuntivo: que vaya, que traiga, que llame.", "es importante que vaya"),
      },
      {
        id: "b2p-5",
        kind: "gate",
        who: P.police,
        line: "Una última cosa, escuche bien.",
        question: {
          type: "listen",
          audio: "Con este reporte, la embajada le puede dar un pasaporte provisional en dos días.",
          prompt: "¿Qué te puede dar la embajada?",
          options: [ok("Un pasaporte provisional en dos días"), no("Un pasaporte nuevo hoy mismo", "Escucha: «en dos días» y «provisional»."), no("Una multa", "No hay multa: te pueden dar un pasaporte provisional.")],
        },
        reply: "¡Mucha suerte con el resto de su viaje!",
        tip: tip("Documentos", "El reporte / la denuncia, la embajada, un pasaporte provisional, una copia.", "la denuncia", "provisional"),
      },
    ],
  }),
  buildLevel({
    id: "b2-booking",
    cefr: "B2",
    emoji: "🛎️",
    title: "La reserva perdida",
    intro: "Llegas de noche a un hostal en Río Dulce… y tu reserva no aparece.",
    place: "HOSTAL",
    scene: "river",
    palette: PALETTES.jungle,
    steps: [
      {
        id: "b2r-1",
        kind: "bridge",
        who: P.hostel,
        line: "Buenas noches. ¿Tiene reserva con nosotros?",
        question: { type: "order", words: ["Sí,", "reservé", "una", "habitación", "doble", "por", "internet."] },
        reply: "Mmm… no la encuentro en el sistema. ¿Está seguro de que fue aquí?",
        tip: tip("Reservar", "Reservé una habitación sencilla / doble, por internet, para tres noches.", "reservé", "habitación doble"),
      },
      {
        id: "b2r-2",
        kind: "stairs",
        who: P.hostel,
        line: "¿Me puede mostrar la confirmación?",
        question: {
          type: "choose",
          prompt: "Claro, aquí está. Me sorprende que no ___ la reserva.",
          options: [ok("encuentren"), no("encuentran", "Me sorprende que + subjuntivo: que no encuentren."), no("encontrar", "Hay otra persona después de «que»: subjuntivo, encuentren.")],
        },
        reply: "Ya veo su correo… pero esta noche estamos llenos. Llamo al gerente.",
        tip: tip("Reacciones", "Me sorprende / me molesta / es raro que + subjuntivo.", "me sorprende que", "es raro que"),
      },
      {
        id: "b2r-3",
        kind: "boulder",
        who: P.manager,
        line: "Buenas noches. Le pido disculpas por el error. ¿Cómo le podemos ayudar?",
        question: {
          type: "free",
          prompt: "Pide una solución con amabilidad (usa «podría» o «podrían»).",
          keywords: [["podría", "podria", "podrían", "podrian", "puede", "pueden"], ["habitación", "habitacion", "hotel", "ayudar", "ayudarme", "solución", "solucion"]],
          example: "¿Podrían darme otra habitación o ayudarme a encontrar otro hotel?",
        },
        reply: "Tenemos una suite libre. Se la damos al mismo precio.",
        tip: tip("Pedir con cortesía", "¿Podría…? ¿Sería posible…? ¿Le importaría…? suenan más amables que «quiero».", "¿Podrían…?", "¿Sería posible…?"),
      },
      {
        id: "b2r-4",
        kind: "gate",
        who: P.manager,
        line: "Y por la molestia, escuche lo que le ofrecemos.",
        question: {
          type: "listen",
          audio: "Por las molestias, el desayuno de mañana corre por nuestra cuenta.",
          prompt: "¿Qué significa «corre por nuestra cuenta»?",
          options: [ok("Es gratis: lo paga el hostal"), no("Hay que correr al desayuno", "Es una expresión: «correr por cuenta de alguien» = que lo paga esa persona."), no("Se paga en la cuenta final", "Al revés: no pagas tú, paga el hostal.")],
        },
        reply: "Es lo menos que podemos hacer.",
        tip: tip("Correr por cuenta de…", "«Corre por mi cuenta» = yo lo pago. «Invita la casa» = es gratis.", "corre por nuestra cuenta", "invita la casa"),
      },
      {
        id: "b2r-5",
        kind: "spring",
        who: P.hostel,
        line: "Aquí tiene la llave de la suite.",
        question: { type: "write", prompt: "Muchas gracias. Les agradezco que me ___ tan rápido.", hint: "atender, ustedes", answers: ["hayan atendido", "atiendan", "atendieran"], note: "Agradecer que + subjuntivo: les agradezco que me hayan atendido." },
        reply: "Para eso estamos. ¡Que descanse!",
        tip: tip("Agradecer que…", "Te agradezco que + subjuntivo: que me hayas ayudado, que me atiendan, que vinieras.", "les agradezco que…"),
      },
    ],
  }),

  /* ---------------------------------------------------------------- C1 */
  buildLevel({
    id: "c1-complaint",
    cefr: "C1",
    emoji: "🧾",
    title: "Una queja en el hotel",
    intro: "Pasaste una noche terrible en el hotel de la playa. Habla con el gerente… con diplomacia.",
    place: "RECEPCIÓN",
    scene: "beach",
    palette: PALETTES.beach,
    steps: [
      {
        id: "c1q-1",
        kind: "ramp",
        who: P.receptionist,
        line: "Buenos días. ¿Qué tal durmió?",
        question: {
          type: "choose",
          prompt: "La verdad, fatal: el aire acondicionado no ___ en toda la noche.",
          options: [ok("funcionó"), no("funcione", "Es un hecho, no un deseo: indicativo, funcionó."), no("funcionará", "Hablas de anoche: pasado, funcionó.")],
        },
        reply: "¡Cuánto lo siento! Llamo al gerente ahora mismo.",
        tip: tip("Quejarse sin enojarse", "La verdad, … / Lamento decirle que… / No quisiera molestar, pero…", "lamento decirle que…"),
      },
      {
        id: "c1q-2",
        kind: "boulder",
        who: P.manager,
        line: "Me comentan que tuvo problemas. Cuénteme, por favor.",
        question: {
          type: "free",
          prompt: "Explica el problema y pide una solución con el condicional.",
          keywords: [["agradecería", "agradeceria", "gustaría", "gustaria", "podría", "podria", "quisiera"], ["habitación", "habitacion", "aire", "cambiar", "revisar", "solución", "solucion"]],
          example: "Le agradecería que revisaran el aire o que me cambiaran de habitación.",
        },
        reply: "Por supuesto. Le cambiamos a una habitación con vista al mar.",
        tip: tip("El condicional de cortesía", "Le agradecería que…, me gustaría que…, ¿sería posible…? (+ subjuntivo imperfecto).", "le agradecería que…", "¿sería posible…?"),
      },
      {
        id: "c1q-3",
        kind: "tower",
        who: P.manager,
        line: "Además, queremos compensarle. Escuche.",
        question: {
          type: "listen",
          audio: "Le descontamos la noche de ayer, siempre y cuando se quede con nosotros hasta el domingo.",
          prompt: "¿Con qué condición te hacen el descuento?",
          options: [ok("Si te quedas hasta el domingo"), no("Si pagas hoy", "Escucha: «siempre y cuando se quede hasta el domingo»."), no("Si escribes una buena reseña", "No dice nada de reseñas.")],
        },
        reply: "¿Qué le parece?",
        tip: tip("Condiciones", "Siempre y cuando, con tal de que, a condición de que + subjuntivo.", "siempre y cuando", "con tal de que"),
      },
      {
        id: "c1q-4",
        kind: "stairs",
        who: P.manager,
        line: "¿Le parece bien el trato?",
        question: { type: "write", prompt: "Me parece justo, siempre y ___ el cambio sea hoy.", hint: "conector de condición", answers: ["cuando"], note: "La expresión es «siempre y cuando»." },
        reply: "Trato hecho. En una hora su habitación está lista.",
        tip: tip("Aceptar con condiciones", "Me parece justo / razonable, siempre y cuando…, con tal de que…", "me parece justo"),
      },
      {
        id: "c1q-5",
        kind: "gate",
        who: P.manager,
        line: "Escribí una nota para el personal, pero creo que tiene un error. ¿La revisa?",
        question: { type: "fix", words: ["Si", "habríamos", "sabido", "del", "problema,", "lo", "habríamos", "resuelto", "antes."], wrong: 1, correction: "hubiéramos", why: "Después de «si» no va el condicional: si hubiéramos sabido…" },
        reply: "Tiene toda la razón: «si hubiéramos sabido». ¡Disfrute el resto de su estancia!",
        tip: tip("Si + pluscuamperfecto", "Para el pasado imposible: si hubiera sabido, habría venido. Nunca «si habría».", "si hubiera sabido", "habría venido"),
      },
    ],
  }),
  buildLevel({
    id: "c1-car",
    cefr: "C1",
    emoji: "🚗",
    title: "Alquilar un carro",
    intro: "Quieres conocer Tikal a tu ritmo. Negocia con la agente y lee bien antes de firmar.",
    place: "ALQUILER",
    scene: "road",
    palette: PALETTES.peach,
    steps: [
      {
        id: "c1c-1",
        kind: "bridge",
        who: P.agent,
        line: "Buenas tardes. ¿Qué tipo de vehículo busca?",
        question: { type: "order", words: ["Busco", "un", "carro", "que", "sea", "económico", "y", "que", "tenga", "aire."] },
        reply: "Tenemos un compacto perfecto para usted. ¿Por cuántos días lo necesita?",
        tip: tip("Buscar algo que…", "Si no sabes si existe: busco un carro que sea… que tenga… (subjuntivo).", "busco un carro que sea…"),
      },
      {
        id: "c1c-2",
        kind: "stretch",
        who: P.agent,
        line: "¿Hasta cuándo lo necesita?",
        question: { type: "write", prompt: "Lo necesito ___ el viernes, pero quizá lo devuelva antes.", hint: "until", answers: ["hasta"] },
        reply: "Perfecto. Ahora hablemos del seguro, es importante.",
        tip: tip("Quizá + subjuntivo", "Quizá / tal vez + subjuntivo cuando dudas: quizá lo devuelva antes.", "hasta el viernes", "quizá lo devuelva"),
      },
      {
        id: "c1c-3",
        kind: "spring",
        who: P.agent,
        line: "Escuche bien lo que cubre el seguro básico.",
        question: {
          type: "listen",
          audio: "El seguro básico no cubre los daños a las llantas ni al parabrisas.",
          prompt: "¿Qué NO cubre el seguro básico?",
          options: [ok("Las llantas y el parabrisas"), no("Los daños a otros carros", "Escucha otra vez: «ni las llantas ni el parabrisas»."), no("El robo del carro", "No habla de robo.")],
        },
        reply: "Por eso la mayoría de clientes toma el seguro completo.",
        tip: tip("Ni… ni…", "No cubre ni las llantas ni el parabrisas = neither… nor…", "ni… ni…", "el parabrisas"),
      },
      {
        id: "c1c-4",
        kind: "boulder",
        who: P.agent,
        line: "¿Le interesa el seguro completo?",
        question: {
          type: "free",
          prompt: "Responde que te interesa, pero pide que te expliquen cuánto cuesta.",
          keywords: [["interesa", "sí", "si"], ["cuánto", "cuanto", "precio", "costo", "cuesta"]],
          example: "Sí, me interesa, pero ¿me podría explicar cuánto cuesta?",
        },
        reply: "Son ciento cincuenta quetzales más por día, con todo incluido.",
        tip: tip("Pedir detalles", "¿Me podría explicar…? ¿Qué incluye exactamente? ¿Hay algún cargo extra?", "¿Qué incluye?", "¿Hay cargos extra?"),
      },
      {
        id: "c1c-5",
        kind: "gate",
        who: P.agent,
        line: "Firme aquí. Pero lea antes la última línea del contrato.",
        question: { type: "fix", words: ["Devolverá", "el", "carro", "con", "el", "tanque", "lleno,", "a", "menos", "que", "el", "contrato", "lo", "dice."], wrong: 13, correction: "diga", why: "«A menos que» siempre lleva subjuntivo: a menos que el contrato lo diga." },
        reply: "¡Bien visto! Lo corrijo ahora mismo. ¡Buen viaje a Tikal!",
        tip: tip("A menos que…", "A menos que, sin que, antes de que + subjuntivo siempre.", "a menos que", "antes de que"),
      },
    ],
  }),

  /* ---------------------------------------------------------------- C2 */
  buildLevel({
    id: "c2-cafe",
    cefr: "C2",
    emoji: "☕",
    title: "Charla en el café",
    intro: "En un café cerca de Tikal conoces a viajeros que hablan como nativos.",
    place: "CAFÉ",
    scene: "jungle",
    palette: PALETTES.jungle,
    steps: [
      {
        id: "c2c-1",
        kind: "ramp",
        who: P.friend,
        line: "¡Qué onda! ¿Vos también vas a Tikal mañana?",
        question: {
          type: "choose",
          prompt: "Sí, a primera hora. Me han dicho que el amanecer vale la ___.",
          options: [ok("pena"), no("vida", "La expresión es «valer la pena» = to be worth it."), no("cuenta", "La expresión es «valer la pena».")],
        },
        reply: "¡Totalmente! Eso sí, hay que madrugar.",
        tip: tip("Valer la pena", "Valer la pena = to be worth it. «No vale la pena» = it's not worth it.", "vale la pena", "madrugar"),
      },
      {
        id: "c2c-2",
        kind: "tower",
        who: P.friend,
        line: "¡Tenés que oír esto!",
        question: {
          type: "listen",
          audio: "Yo fui el año pasado y me quedé de una pieza.",
          prompt: "¿Qué quiere decir Diego?",
          options: [ok("Que se sorprendió muchísimo"), no("Que se quedó solo", "«Quedarse de una pieza» = quedarse muy sorprendido."), no("Que se lastimó", "No se lastimó: se quedó sin palabras de la sorpresa.")],
        },
        reply: "¡En serio! Los templos entre la neblina son otra cosa.",
        tip: tip("Expresiones de sorpresa", "Quedarse de una pieza, quedarse boquiabierto, no dar crédito a lo que ves.", "me quedé de una pieza", "boquiabierto"),
      },
      {
        id: "c2c-3",
        kind: "stairs",
        who: P.traveler,
        line: "Yo no pude ir porque llovía a cántaros.",
        question: { type: "write", prompt: "¡Qué lástima! Si no ___ llovido, habrías ido, ¿verdad?", hint: "haber", answers: ["hubiera", "hubiese"], note: "Pasado imposible: si no hubiera llovido…" },
        reply: "Sí… pero no hay mal que por bien no venga: así conocí este café.",
        tip: tip("Llover a cántaros", "Llover a cántaros = llover muchísimo. Si no hubiera llovido, habría ido.", "llovía a cántaros", "si no hubiera llovido"),
      },
      {
        id: "c2c-4",
        kind: "boulder",
        who: P.friend,
        line: "¿Y vos qué pensás de ese refrán: «no hay mal que por bien no venga»?",
        question: {
          type: "free",
          prompt: "Da tu opinión sobre el refrán.",
          keywords: [["creo", "pienso", "opino", "me parece", "estoy de acuerdo", "para mí", "para mi"]],
          example: "Creo que tiene razón: a veces algo malo trae algo bueno.",
        },
        reply: "¡Sos todo un filósofo! Brindemos por eso.",
        tip: tip("Opinar", "Creo que…, a mi parecer…, no creo que + subjuntivo, estoy de acuerdo en que…", "a mi parecer", "no creo que sea…"),
      },
      {
        id: "c2c-5",
        kind: "gate",
        who: P.traveler,
        line: "Le escribí esto a Diego en el diario. ¿Está bien dicho?",
        question: { type: "fix", words: ["No", "es", "que", "no", "quiero", "ir,", "es", "que", "estoy", "agotada."], wrong: 4, correction: "quiera", why: "«No es que» niega una razón y lleva subjuntivo: no es que no quiera." },
        reply: "¡Gracias, profe! Mañana me apunto, si no llueve.",
        tip: tip("No es que…", "No es que + subjuntivo, es que + indicativo: no es que no quiera, es que estoy cansada.", "no es que no quiera"),
      },
    ],
  }),
  buildLevel({
    id: "c2-goodbye",
    cefr: "C2",
    emoji: "✈️",
    title: "Adiós, Guatemala",
    intro: "Último día del viaje. Despídete de Diego y llega a tiempo al aeropuerto.",
    place: "AEROPUERTO",
    scene: "airport",
    palette: PALETTES.sky,
    steps: [
      {
        id: "c2g-1",
        kind: "bridge",
        who: P.friend,
        line: "¿Así que te vas mañana? ¡Qué rápido se pasó!",
        question: {
          type: "choose",
          prompt: "Sí, se me ___ volando estas semanas.",
          options: [ok("pasaron"), no("pasaban", "Es algo terminado: se me pasaron volando."), no("pasen", "No es un deseo: es un hecho, pasaron.")],
        },
        reply: "Bueno, ya sabés que aquí tenés tu casa.",
        tip: tip("Pasarse volando", "Se me pasó volando = time flew. Con «se me»: se me olvidó, se me perdió.", "se me pasó volando"),
      },
      {
        id: "c2g-2",
        kind: "spring",
        who: P.friend,
        line: "Prometeme que vas a volver.",
        question: {
          type: "free",
          prompt: "Promete que volverás (usa «en cuanto» + subjuntivo).",
          keywords: [["en cuanto", "cuando", "apenas", "tan pronto como"], ["pueda", "tenga", "ahorre", "termine"]],
          example: "Te lo prometo: en cuanto pueda, vuelvo.",
        },
        reply: "¡Más te vale! Te voy a extrañar, {name}.",
        tip: tip("En cuanto + subjuntivo", "Para el futuro: en cuanto pueda, cuando tenga tiempo, apenas termine.", "en cuanto pueda", "apenas termine"),
      },
      {
        id: "c2g-3",
        kind: "stretch",
        who: P.receptionist,
        line: "Le confirmo su vuelo. Escuche y anótelo, por favor.",
        question: { type: "listen", audio: "Su vuelo sale a las seis, así que le recomiendo salir del hotel a las tres.", prompt: "Escribe lo que oíste:", answers: ["Su vuelo sale a las seis, así que le recomiendo salir del hotel a las tres"] },
        reply: "Ya le pedí un taxi para las tres en punto.",
        tip: tip("Así que…", "Así que = por eso, so. «Sale a las seis, así que salga a las tres.»", "así que", "le recomiendo…"),
      },
      {
        id: "c2g-4",
        kind: "gate",
        who: P.airline,
        line: "¿Lleva algún líquido en el equipaje de mano?",
        question: { type: "write", prompt: "No. De haberlo ___, lo habría puesto en la maleta grande.", hint: "llevar", answers: ["llevado"], note: "De + haber + participio: de haberlo llevado." },
        reply: "Perfecto. Puerta número cinco. ¡Buen viaje!",
        tip: tip("De + infinitivo compuesto", "«De haberlo sabido» = si lo hubiera sabido. Es muy formal y natural en C2.", "de haberlo sabido", "de haberlo llevado"),
      },
      {
        id: "c2g-5",
        kind: "ramp",
        who: P.friend,
        line: "¡Última foto! ¿Unas palabras para el recuerdo?",
        question: { type: "order", words: ["Gracias", "por", "todo;", "me", "llevo", "Guatemala", "en", "el", "corazón."] },
        reply: "¡Buen viaje, {name}! Hasta pronto.",
        tip: tip("Despedirse con cariño", "Me llevo… en el corazón, gracias por todo, hasta pronto, te voy a extrañar.", "me llevo… en el corazón", "hasta pronto"),
      },
    ],
  }),
];

/** Stars for a level: by mistakes. */
export const clayStars = (mistakes: number) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

export const CLAY_START_TIP: ClayTip = {
  title: "¿Cómo se juega?",
  text: "Camina con ← →. Salta con ↑ o espacio: si lo mantienes presionado, saltas más alto. Cuando el camino está bloqueado, habla con la persona que está ahí y moldea la plastilina con español.",
  words: [],
};
