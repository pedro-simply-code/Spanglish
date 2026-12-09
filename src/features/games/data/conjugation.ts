/*
 * "Conjugación en combate": verbs, tenses and 99 levels (A1 to C2).
 * Some levels are grammar drills instead (see grammar-drills.ts).
 * Forms are built by rule (stem changes, spelling changes, yo-irregulars,
 * strong preterites, irregular futures and participles); the few verbs that
 * escape the rules list their forms by hand.
 */

import { GRAMMAR_COLORS, type GrammarTopic, type Tier } from "@/features/games/data/grammar-drills";

export const PERSONS = ["yo", "tú", "él / ella / usted", "nosotros", "ellos / ustedes"] as const;
/** The imperative has no "yo"; index 2 and 4 are the polite forms. */
export const IMPERATIVE_PERSONS = ["", "tú", "usted", "nosotros", "ustedes"] as const;
export type PersonIndex = 0 | 1 | 2 | 3 | 4;

export const TENSES = [
  "presente",
  "preterito",
  "imperfecto",
  "perfecto",
  "futuro",
  "condicional",
  "subjuntivo",
  "imperativo",
  "pluscuamperfecto",
  "impSubjuntivo",
  "subjPerfecto",
  "futuroPerfecto",
  "condicionalPerfecto",
  "subjPluscuamperfecto",
] as const;
export type Tense = (typeof TENSES)[number];

type Forms = readonly [string, string, string, string, string];
type Ending = "ar" | "er" | "ir";

type VerbSpec = {
  inf: string;
  meaning: string;
  /** Stem change in the stressed syllable (present, subjunctive). */
  stem?: "ie" | "ue" | "i";
  /** Irregular "yo" of the present (tengo, conozco…). */
  yo?: string;
  pres?: Forms;
  /** Strong preterite stem (tuv-, pud-…) or the five forms. */
  pret?: string | Forms;
  imp?: Forms;
  /** Irregular stem of the future and the conditional (tendr-). */
  fut?: string;
  part?: string;
  subj?: Forms;
  /** Imperative of "tú" (ten, haz…). */
  tu?: string;
  /** Compound verbs: conjugated like `like.base`, with `like.prefix` in front. */
  like?: { base: string; prefix: string; drop?: number };
};

export type Verb = { infinitive: string; meaning: string };

const SPECS: VerbSpec[] = [
  // Regular -ar
  ...(
    [
      ["hablar", "to speak"],
      ["trabajar", "to work"],
      ["estudiar", "to study"],
      ["caminar", "to walk"],
      ["cocinar", "to cook"],
      ["cantar", "to sing"],
      ["bailar", "to dance"],
      ["comprar", "to buy"],
      ["escuchar", "to listen"],
      ["mirar", "to look at"],
      ["tomar", "to take / to drink"],
      ["llamar", "to call"],
      ["necesitar", "to need"],
      ["ayudar", "to help"],
      ["viajar", "to travel"],
      ["preparar", "to prepare"],
      ["limpiar", "to clean"],
      ["nadar", "to swim"],
      ["esperar", "to wait / to hope"],
      ["terminar", "to finish"],
      ["enseñar", "to teach"],
      ["descansar", "to rest"],
      ["visitar", "to visit"],
      ["cambiar", "to change"],
      ["olvidar", "to forget"],
      ["ganar", "to win / to earn"],
      ["dejar", "to leave / to let"],
      ["lavar", "to wash"],
      ["regresar", "to come back"],
      ["buscar", "to look for"],
      ["tocar", "to touch / to play"],
      ["practicar", "to practice"],
      ["sacar", "to take out"],
      ["explicar", "to explain"],
      ["llegar", "to arrive"],
      ["pagar", "to pay"],
      ["organizar", "to organize"],
      ["cruzar", "to cross"],
      ["andar", "to walk around"],
      ["lograr", "to achieve"],
      ["superar", "to overcome"],
      ["apoyar", "to support"],
      ["aprovechar", "to make the most of"],
      ["analizar", "to analyze"],
      ["alcanzar", "to reach"],
      ["rechazar", "to reject"],
      ["destacar", "to stand out"],
      ["garantizar", "to guarantee"],
      ["abarcar", "to cover / to span"],
      ["plantear", "to raise (an issue)"],
      ["desempeñar", "to perform (a role)"],
      ["vincular", "to link"],
      ["cuestionar", "to question"],
      ["fomentar", "to promote"],
      ["reivindicar", "to demand / to claim"],
      ["dibujar", "to draw"],
      ["pintar", "to paint"],
      ["manejar", "to drive / to handle"],
      ["usar", "to use"],
      ["entrar", "to come in"],
      ["mandar", "to send / to order"],
      ["desayunar", "to have breakfast"],
      ["cenar", "to have dinner"],
      ["contestar", "to answer"],
      ["preguntar", "to ask"],
      ["saludar", "to greet"],
      ["gritar", "to shout"],
      ["bajar", "to go down"],
      ["cortar", "to cut"],
      ["firmar", "to sign"],
      ["ahorrar", "to save (money)"],
      ["invitar", "to invite"],
      ["abordar", "to tackle"],
      ["afrontar", "to face"],
      ["consolidar", "to consolidate"],
      ["desarrollar", "to develop"],
      ["implementar", "to implement"],
      ["impulsar", "to boost"],
      ["potenciar", "to strengthen"],
      ["gestionar", "to manage"],
      ["solucionar", "to solve"],
      ["priorizar", "to prioritize"],
      ["optimizar", "to optimize"],
      ["modificar", "to modify"],
      ["justificar", "to justify"],
      ["negociar", "to negotiate"],
    ] as const
  ).map(([inf, meaning]): VerbSpec => (inf === "andar" ? { inf, meaning, pret: "anduv" } : { inf, meaning })),
  // Regular -er / -ir
  ...(
    [
      ["comer", "to eat"],
      ["beber", "to drink"],
      ["aprender", "to learn"],
      ["correr", "to run"],
      ["vender", "to sell"],
      ["comprender", "to understand"],
      ["deber", "to owe / must"],
      ["responder", "to answer"],
      ["prometer", "to promise"],
      ["sorprender", "to surprise"],
      ["leer", "to read"],
      ["creer", "to believe"],
      ["vivir", "to live"],
      ["subir", "to go up"],
      ["recibir", "to receive"],
      ["decidir", "to decide"],
      ["compartir", "to share"],
      ["discutir", "to argue / to discuss"],
      ["permitir", "to allow"],
      ["asistir", "to attend"],
      ["temer", "to fear"],
      ["meter", "to put in"],
      ["barrer", "to sweep"],
      ["coser", "to sew"],
      ["cumplir", "to fulfill / to turn (age)"],
      ["unir", "to join"],
      ["partir", "to leave / to split"],
      ["sufrir", "to suffer"],
      ["añadir", "to add"],
      ["existir", "to exist"],
      ["insistir", "to insist"],
      ["admitir", "to admit"],
      ["ocurrir", "to happen"],
      ["debatir", "to debate"],
      ["difundir", "to spread"],
      ["percibir", "to perceive"],
      ["persuadir", "to persuade"],
      ["residir", "to reside"],
      ["transmitir", "to transmit"],
      ["omitir", "to omit"],
      ["prescindir", "to do without"],
    ] as const
  ).map(([inf, meaning]): VerbSpec => ({ inf, meaning })),
  { inf: "escribir", meaning: "to write", part: "escrito" },
  { inf: "describir", meaning: "to describe", part: "descrito" },
  { inf: "abrir", meaning: "to open", part: "abierto" },
  { inf: "cubrir", meaning: "to cover", part: "cubierto" },
  { inf: "descubrir", meaning: "to discover", part: "descubierto" },
  { inf: "romper", meaning: "to break", part: "roto" },
  { inf: "imprimir", meaning: "to print", part: "impreso" },
  // Stem-changing
  { inf: "pensar", meaning: "to think", stem: "ie" },
  { inf: "cerrar", meaning: "to close", stem: "ie" },
  { inf: "empezar", meaning: "to begin", stem: "ie" },
  { inf: "comenzar", meaning: "to start", stem: "ie" },
  { inf: "entender", meaning: "to understand", stem: "ie" },
  { inf: "perder", meaning: "to lose", stem: "ie" },
  { inf: "encender", meaning: "to turn on", stem: "ie" },
  { inf: "defender", meaning: "to defend", stem: "ie" },
  { inf: "preferir", meaning: "to prefer", stem: "ie" },
  { inf: "sentir", meaning: "to feel", stem: "ie" },
  { inf: "mentir", meaning: "to lie", stem: "ie" },
  { inf: "sugerir", meaning: "to suggest", stem: "ie" },
  { inf: "advertir", meaning: "to warn", stem: "ie" },
  { inf: "convertir", meaning: "to turn into", stem: "ie" },
  { inf: "encontrar", meaning: "to find", stem: "ue" },
  { inf: "recordar", meaning: "to remember", stem: "ue" },
  { inf: "contar", meaning: "to count / to tell", stem: "ue" },
  { inf: "mostrar", meaning: "to show", stem: "ue" },
  { inf: "probar", meaning: "to try / to taste", stem: "ue" },
  { inf: "volar", meaning: "to fly", stem: "ue" },
  { inf: "almorzar", meaning: "to have lunch", stem: "ue" },
  { inf: "jugar", meaning: "to play", stem: "ue" },
  { inf: "mover", meaning: "to move", stem: "ue" },
  { inf: "volver", meaning: "to return", stem: "ue", part: "vuelto" },
  { inf: "devolver", meaning: "to give back", stem: "ue", part: "devuelto" },
  { inf: "resolver", meaning: "to solve", stem: "ue", part: "resuelto" },
  { inf: "dormir", meaning: "to sleep", stem: "ue" },
  { inf: "morir", meaning: "to die", stem: "ue", part: "muerto" },
  { inf: "pedir", meaning: "to ask for", stem: "i" },
  { inf: "servir", meaning: "to serve", stem: "i" },
  { inf: "repetir", meaning: "to repeat", stem: "i" },
  { inf: "medir", meaning: "to measure", stem: "i" },
  { inf: "vestir", meaning: "to dress", stem: "i" },
  { inf: "seguir", meaning: "to follow / to keep on", stem: "i" },
  { inf: "conseguir", meaning: "to get / to manage", stem: "i" },
  { inf: "elegir", meaning: "to choose", stem: "i" },
  { inf: "corregir", meaning: "to correct", stem: "i" },
  // Spelling changes in the "yo" form
  { inf: "escoger", meaning: "to pick" },
  { inf: "recoger", meaning: "to pick up" },
  { inf: "proteger", meaning: "to protect" },
  { inf: "dirigir", meaning: "to direct" },
  { inf: "exigir", meaning: "to demand" },
  { inf: "conocer", meaning: "to know (people, places)" },
  { inf: "parecer", meaning: "to seem" },
  { inf: "ofrecer", meaning: "to offer" },
  { inf: "agradecer", meaning: "to thank" },
  { inf: "crecer", meaning: "to grow" },
  { inf: "merecer", meaning: "to deserve" },
  { inf: "establecer", meaning: "to establish" },
  { inf: "conducir", meaning: "to drive" },
  { inf: "traducir", meaning: "to translate" },
  { inf: "producir", meaning: "to produce" },
  { inf: "reducir", meaning: "to reduce" },
  { inf: "construir", meaning: "to build" },
  { inf: "destruir", meaning: "to destroy" },
  { inf: "incluir", meaning: "to include" },
  { inf: "contribuir", meaning: "to contribute" },
  // Irregular
  {
    inf: "ser",
    meaning: "to be",
    pres: ["soy", "eres", "es", "somos", "son"],
    pret: ["fui", "fuiste", "fue", "fuimos", "fueron"],
    imp: ["era", "eras", "era", "éramos", "eran"],
    subj: ["sea", "seas", "sea", "seamos", "sean"],
    tu: "sé",
  },
  {
    inf: "estar",
    meaning: "to be (state, place)",
    pres: ["estoy", "estás", "está", "estamos", "están"],
    pret: "estuv",
    subj: ["esté", "estés", "esté", "estemos", "estén"],
  },
  {
    inf: "ir",
    meaning: "to go",
    pres: ["voy", "vas", "va", "vamos", "van"],
    pret: ["fui", "fuiste", "fue", "fuimos", "fueron"],
    imp: ["iba", "ibas", "iba", "íbamos", "iban"],
    subj: ["vaya", "vayas", "vaya", "vayamos", "vayan"],
    tu: "ve",
  },
  { inf: "tener", meaning: "to have", pres: ["tengo", "tienes", "tiene", "tenemos", "tienen"], pret: "tuv", fut: "tendr", tu: "ten" },
  { inf: "venir", meaning: "to come", pres: ["vengo", "vienes", "viene", "venimos", "vienen"], pret: "vin", fut: "vendr", tu: "ven" },
  { inf: "decir", meaning: "to say", pres: ["digo", "dices", "dice", "decimos", "dicen"], pret: "dij", fut: "dir", part: "dicho", tu: "di" },
  { inf: "hacer", meaning: "to do / to make", yo: "hago", pret: ["hice", "hiciste", "hizo", "hicimos", "hicieron"], fut: "har", part: "hecho", tu: "haz" },
  { inf: "poner", meaning: "to put", yo: "pongo", pret: "pus", fut: "pondr", part: "puesto", tu: "pon" },
  { inf: "salir", meaning: "to go out", yo: "salgo", fut: "saldr", tu: "sal" },
  { inf: "traer", meaning: "to bring", yo: "traigo", pret: "traj" },
  { inf: "caer", meaning: "to fall", yo: "caigo" },
  { inf: "valer", meaning: "to be worth", yo: "valgo", fut: "valdr" },
  { inf: "poder", meaning: "to be able to", stem: "ue", pret: "pud", fut: "podr" },
  { inf: "querer", meaning: "to want", stem: "ie", pret: "quis", fut: "querr" },
  { inf: "saber", meaning: "to know (facts)", yo: "sé", pret: "sup", fut: "sabr", subj: ["sepa", "sepas", "sepa", "sepamos", "sepan"] },
  { inf: "dar", meaning: "to give", yo: "doy", pret: ["di", "diste", "dio", "dimos", "dieron"], subj: ["dé", "des", "dé", "demos", "den"] },
  { inf: "ver", meaning: "to see", yo: "veo", pret: ["vi", "viste", "vio", "vimos", "vieron"], imp: ["veía", "veías", "veía", "veíamos", "veían"], part: "visto" },
  { inf: "oír", meaning: "to hear", pres: ["oigo", "oyes", "oye", "oímos", "oyen"], fut: "oir" },
  // Compounds of irregular verbs
  { inf: "obtener", meaning: "to obtain", like: { base: "tener", prefix: "ob" }, tu: "obtén" },
  { inf: "mantener", meaning: "to keep / to maintain", like: { base: "tener", prefix: "man" }, tu: "mantén" },
  { inf: "contener", meaning: "to contain", like: { base: "tener", prefix: "con" }, tu: "contén" },
  { inf: "detener", meaning: "to stop / to arrest", like: { base: "tener", prefix: "de" }, tu: "detén" },
  { inf: "sostener", meaning: "to hold / to sustain", like: { base: "tener", prefix: "sos" }, tu: "sostén" },
  { inf: "prevenir", meaning: "to prevent", like: { base: "venir", prefix: "pre" }, tu: "prevén" },
  { inf: "intervenir", meaning: "to intervene", like: { base: "venir", prefix: "inter" }, tu: "intervén" },
  { inf: "proponer", meaning: "to propose", like: { base: "poner", prefix: "pro" }, tu: "propón" },
  { inf: "suponer", meaning: "to suppose", like: { base: "poner", prefix: "su" }, tu: "supón" },
  { inf: "componer", meaning: "to compose", like: { base: "poner", prefix: "com" }, tu: "compón" },
  { inf: "deshacer", meaning: "to undo", like: { base: "hacer", prefix: "des" } },
  { inf: "satisfacer", meaning: "to satisfy", like: { base: "hacer", prefix: "satisf", drop: 1 } },
  { inf: "atraer", meaning: "to attract", like: { base: "traer", prefix: "a" } },
  { inf: "distraer", meaning: "to distract", like: { base: "traer", prefix: "dis" } },
];

const SPEC_BY_INF = new Map(SPECS.map((spec) => [spec.inf, spec]));

export const VERBS: Verb[] = SPECS.map((spec) => ({ infinitive: spec.inf, meaning: spec.meaning }));
const VERB_BY_INF = new Map(VERBS.map((verb) => [verb.infinitive, verb]));

export function verbOf(infinitive: string): Verb {
  const verb = VERB_BY_INF.get(infinitive);
  if (!verb) throw new Error(`Unknown verb ${infinitive}`);
  return verb;
}

/* ------------------------------------------------------------ the engine */

const PRESENT: Record<Ending, Forms> = {
  ar: ["o", "as", "a", "amos", "an"],
  er: ["o", "es", "e", "emos", "en"],
  ir: ["o", "es", "e", "imos", "en"],
};
const IMPERFECT: Record<Ending, Forms> = {
  ar: ["aba", "abas", "aba", "ábamos", "aban"],
  er: ["ía", "ías", "ía", "íamos", "ían"],
  ir: ["ía", "ías", "ía", "íamos", "ían"],
};
const FUTURE: Forms = ["é", "ás", "á", "emos", "án"];
const CONDITIONAL: Forms = ["ía", "ías", "ía", "íamos", "ían"];
const HABER: Record<"perfecto" | "pluscuamperfecto" | "futuroPerfecto" | "condicionalPerfecto" | "subjPerfecto" | "subjPluscuamperfecto", Forms> = {
  perfecto: ["he", "has", "ha", "hemos", "han"],
  pluscuamperfecto: ["había", "habías", "había", "habíamos", "habían"],
  futuroPerfecto: ["habré", "habrás", "habrá", "habremos", "habrán"],
  condicionalPerfecto: ["habría", "habrías", "habría", "habríamos", "habrían"],
  subjPerfecto: ["haya", "hayas", "haya", "hayamos", "hayan"],
  subjPluscuamperfecto: ["hubiera", "hubieras", "hubiera", "hubiéramos", "hubieran"],
};

const ACCENTED: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú" };
const isVowel = (char: string | undefined) => Boolean(char && "aeo".includes(char));

function endingOf(inf: string): Ending {
  return inf.endsWith("ír") ? "ir" : (inf.slice(-2) as Ending);
}

function replaceLast(text: string, from: string, to: string): string {
  const at = text.lastIndexOf(from);
  return at < 0 ? text : text.slice(0, at) + to + text.slice(at + from.length);
}

/** The stem in the stressed persons: pens → piens, volv → vuelv, ped → pid, jug → jueg. */
function bootStem(stem: string, change: "ie" | "ue" | "i"): string {
  if (change === "ie") return replaceLast(stem, "e", "ie");
  if (change === "i") return replaceLast(stem, "e", "i");
  return stem.includes("o") ? replaceLast(stem, "o", "ue") : replaceLast(stem, "u", "ue");
}

/** The -ir stem change of the preterite 3rd persons and "nosotros" in the subjunctive. */
function weakStem(stem: string, change: "ie" | "ue" | "i"): string {
  return change === "ue" ? replaceLast(stem, "o", "u") : replaceLast(stem, "e", "i");
}

/** Spelling of a stem before e (-ar) or a (-er/-ir) in the subjunctive and the preterite "yo". */
function softSpelling(stem: string, ending: Ending): string {
  if (ending === "ar") {
    if (stem.endsWith("c")) return stem.slice(0, -1) + "qu";
    if (stem.endsWith("g")) return stem + "u";
    if (stem.endsWith("z")) return stem.slice(0, -1) + "c";
    return stem;
  }
  if (stem.endsWith("gu")) return stem.slice(0, -1); // sigu → sig
  if (stem.endsWith("g")) return stem.slice(0, -1) + "j"; // escog → escoj
  return stem;
}

function present(spec: VerbSpec): Forms {
  if (spec.pres) return spec.pres;
  const ending = endingOf(spec.inf);
  const stem = spec.inf.slice(0, -2);
  const forms = PRESENT[ending].map((end, index) => {
    let base = stem;
    const stressed = index !== 3;
    if (spec.stem && stressed) base = bootStem(stem, spec.stem);
    if (stem.endsWith("u") && !stem.endsWith("gu") && ending === "ir" && stressed) base += "y"; // construyo
    return base + end;
  }) as unknown as string[];
  if (spec.yo) forms[0] = spec.yo;
  else if (ending !== "ar") {
    const yoStem = spec.stem ? bootStem(stem, spec.stem) : stem;
    if (/[aeiou]c$/.test(stem)) forms[0] = stem.slice(0, -1) + "zco"; // conozco
    else if (stem.endsWith("u") && !stem.endsWith("gu")) forms[0] = stem + "yo";
    else forms[0] = softSpelling(yoStem, ending) + "o"; // escojo, sigo, elijo
  }
  return forms as unknown as Forms;
}

function preterite(spec: VerbSpec): Forms {
  if (Array.isArray(spec.pret)) return spec.pret as Forms;
  const ending = endingOf(spec.inf);
  const stem = spec.inf.slice(0, -2);
  const strong = typeof spec.pret === "string" ? spec.pret : stem.endsWith("duc") ? stem.slice(0, -1) + "j" : null;
  if (strong) {
    const they = strong.endsWith("j") ? "eron" : "ieron";
    return [strong + "e", strong + "iste", strong + "o", strong + "imos", strong + they];
  }
  if (ending === "ar") {
    return [softSpelling(stem, "ar") + "é", stem + "aste", stem + "ó", stem + "amos", stem + "aron"];
  }
  // -er / -ir: leer → leyó, construir → construyó, pedir → pidió.
  if (isVowel(stem.at(-1)) || (stem.endsWith("u") && !stem.endsWith("gu"))) {
    const accent = isVowel(stem.at(-1));
    return [stem + "í", stem + (accent ? "íste" : "iste"), stem + "yó", stem + (accent ? "ímos" : "imos"), stem + "yeron"];
  }
  const third = spec.stem && ending === "ir" ? weakStem(stem, spec.stem) : stem;
  return [stem + "í", stem + "iste", third + "ió", stem + "imos", third + "ieron"];
}

function imperfect(spec: VerbSpec): Forms {
  if (spec.imp) return spec.imp;
  const ending = endingOf(spec.inf);
  const stem = spec.inf.slice(0, -2);
  return IMPERFECT[ending].map((end) => stem + end) as unknown as Forms;
}

function future(spec: VerbSpec, endings: Forms): Forms {
  const stem = spec.fut ?? spec.inf;
  return endings.map((end) => stem + end) as unknown as Forms;
}

function participle(spec: VerbSpec): string {
  if (spec.part) return spec.part;
  if (spec.like) return spec.like.prefix + participle(SPEC_BY_INF.get(spec.like.base)!).slice(spec.like.drop ?? 0);
  const ending = endingOf(spec.inf);
  const stem = spec.inf.slice(0, -2);
  if (ending === "ar") return stem + "ado";
  return stem + (isVowel(stem.at(-1)) ? "ído" : "ido");
}

function subjunctive(spec: VerbSpec): Forms {
  if (spec.subj) return spec.subj;
  const ending = endingOf(spec.inf);
  const yo = present(spec)[0];
  let stem = yo.endsWith("o") ? yo.slice(0, -1) : yo;
  if (ending === "ar") stem = softSpelling(stem, "ar");
  const ends: Forms = ending === "ar" ? ["e", "es", "e", "emos", "en"] : ["a", "as", "a", "amos", "an"];
  const forms = ends.map((end) => stem + end) as unknown as string[];
  if (spec.stem) {
    // "nosotros" loses the boot change (-ir verbs keep e → i, o → u).
    const base = spec.inf.slice(0, -2);
    let us = ending === "ir" ? weakStem(base, spec.stem) : base;
    us = softSpelling(us, ending);
    forms[3] = us + ends[3];
  }
  return forms as unknown as Forms;
}

/** Imperfect subjunctive (-ra), from the "ellos" preterite. */
function pastSubjunctive(spec: VerbSpec, kind: "ra" | "se"): Forms {
  const they = preterite(spec)[4];
  const stem = they.slice(0, -3);
  const stressed = stem.slice(0, -1) + (ACCENTED[stem.at(-1)!] ?? stem.at(-1)!);
  return [stem + kind, stem + kind + "s", stem + kind, stressed + kind + "mos", stem + kind + "n"];
}

function imperative(spec: VerbSpec): Forms {
  const subj = subjunctive(spec);
  return ["", spec.tu ?? present(spec)[2], subj[2], subj[3], subj[4]];
}

function withPrefix(forms: Forms, prefix: string, drop = 0): Forms {
  return forms.map((form) => (form ? prefix + form.slice(drop) : form)) as unknown as Forms;
}

const cache = new Map<string, Forms>();

/** All the accepted forms of a tense: the first one is the main answer. */
function table(spec: VerbSpec, tense: Tense): Forms {
  const key = `${spec.inf}|${tense}`;
  const cached = cache.get(key);
  if (cached) return cached;
  let forms: Forms;
  if (tense in HABER) {
    const part = participle(spec);
    forms = HABER[tense as keyof typeof HABER].map((aux) => `${aux} ${part}`) as unknown as Forms;
  } else if (spec.like) {
    const base = SPEC_BY_INF.get(spec.like.base)!;
    forms = withPrefix(table(base, tense), spec.like.prefix, spec.like.drop);
    if (tense === "imperativo" && spec.tu) forms = ["", spec.tu, forms[2], forms[3], forms[4]];
  } else {
    switch (tense) {
      case "presente":
        forms = present(spec);
        break;
      case "preterito":
        forms = preterite(spec);
        break;
      case "imperfecto":
        forms = imperfect(spec);
        break;
      case "futuro":
        forms = future(spec, FUTURE);
        break;
      case "condicional":
        forms = future(spec, CONDITIONAL);
        break;
      case "subjuntivo":
        forms = subjunctive(spec);
        break;
      case "impSubjuntivo":
        forms = pastSubjunctive(spec, "ra");
        break;
      case "imperativo":
        forms = imperative(spec);
        break;
      default:
        throw new Error(`Unknown tense ${tense}`);
    }
  }
  cache.set(key, forms);
  return forms;
}

function specOf(verb: Verb): VerbSpec {
  return SPEC_BY_INF.get(verb.infinitive)!;
}

export function conjugate(verb: Verb, tense: Tense, person: PersonIndex): string {
  return table(specOf(verb), tense)[person];
}

/** The main answer first, then other forms that are also right (hablase, vamos…). */
export function acceptedForms(verb: Verb, tense: Tense, person: PersonIndex): string[] {
  const spec = specOf(verb);
  const answers = [conjugate(verb, tense, person)];
  // The -se forms of the imperfect subjunctive are right too (hablase, hubiese comido).
  if (tense === "impSubjuntivo") answers.push(replaceLast(answers[0]!, "ra", "se"));
  if (tense === "subjPluscuamperfecto") answers.push(answers[0]!.replace(/^hubi(e|é)ra/, "hubi$1se"));
  if (tense === "imperativo" && spec.inf === "ir" && person === 3) answers.push("vamos");
  if (tense === "imperativo" && spec.inf === "satisfacer" && person === 1) answers.push("satisface");
  if (spec.inf === "imprimir" && answers[0]!.endsWith("impreso")) answers.push(answers[0]!.replace("impreso", "imprimido"));
  return answers;
}

/** Verbs whose imperative is odd or unused; they are skipped in imperative questions. */
const NO_IMPERATIVE = new Set(["poder", "deber", "valer", "parecer", "caer", "crecer", "merecer", "querer"]);

export function personsFor(tense: Tense): PersonIndex[] {
  return tense === "imperativo" ? [1, 2, 3, 4] : [0, 1, 2, 3, 4];
}

export function canAsk(verb: Verb, tense: Tense): boolean {
  return tense !== "imperativo" || !NO_IMPERATIVE.has(verb.infinitive);
}

/* ------------------------------------------------------- tenses and cues */

export const SUBJUNCTIVE_TENSES: Tense[] = ["subjuntivo", "impSubjuntivo", "subjPerfecto", "subjPluscuamperfecto"];

/** A short Spanish lead-in that calls for the tense (shown above the person). */
export const TENSE_CUES: Record<Tense, string> = {
  presente: "Normalmente…",
  preterito: "Ayer…",
  imperfecto: "De niño, siempre…",
  perfecto: "Esta semana…",
  futuro: "Mañana…",
  condicional: "Con más tiempo…",
  subjuntivo: "Es importante que…",
  imperativo: "¡Ahora mismo!",
  pluscuamperfecto: "Antes de las ocho, ya…",
  impSubjuntivo: "Era importante que…",
  subjPerfecto: "Me alegra que…",
  futuroPerfecto: "Para el lunes, ya…",
  condicionalPerfecto: "En ese caso…",
  subjPluscuamperfecto: "Ojalá…",
};

/** One color per tense (the monster's skin). */
export const TENSE_COLORS: Record<Tense, { color: string; accent: string }> = {
  presente: { color: "#7bc47f", accent: "#3f8f4a" },
  preterito: { color: "#f29e4c", accent: "#c26a1d" },
  imperfecto: { color: "#6fa8dc", accent: "#3d78b0" },
  perfecto: { color: "#f4d35e", accent: "#b89520" },
  futuro: { color: "#b48ee0", accent: "#7d56b3" },
  condicional: { color: "#5cc8c0", accent: "#2b8d86" },
  subjuntivo: { color: "#e06c75", accent: "#a83a45" },
  imperativo: { color: "#ff8fb1", accent: "#c4507a" },
  pluscuamperfecto: { color: "#a3b86c", accent: "#6c8034" },
  impSubjuntivo: { color: "#d98cb3", accent: "#9c4f78" },
  subjPerfecto: { color: "#8fa3d9", accent: "#55689e" },
  futuroPerfecto: { color: "#c9a27e", accent: "#8a6443" },
  condicionalPerfecto: { color: "#7fb8a4", accent: "#437d69" },
  subjPluscuamperfecto: { color: "#9b7fd1", accent: "#5f4596" },
};
/** Three model forms of a tense (hablar · comer · vivir). */
export function tenseExample(tense: Tense): string {
  const people: PersonIndex[] = tense === "imperativo" ? [1, 2, 4] : [0, 1, 3];
  const lead = SUBJUNCTIVE_TENSES.includes(tense) ? "que " : "";
  return ["hablar", "comer", "vivir"].map((inf, index) => lead + conjugate(verbOf(inf), tense, people[index]!)).join(" · ");
}

/* ----------------------------------------------------------------- levels */

export type ConjugationCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

/** What a question can ask: a verb in some tenses, or a grammar drill. */
export type BattleTask = { kind: "conj"; tenses: Tense[]; verbs: string[] } | { kind: "grammar"; topic: GrammarTopic; tier: Tier };
export type BattleTopic = Tense | GrammarTopic;

export type ConjugationLevel = {
  number: number;
  cefr: ConjugationCefr;
  tasks: BattleTask[];
  /** Key in `student.games.conjugation.focus`. */
  focus: string;
  /** Topic of the monster, or "boss" for the mix at the end of a band. */
  monster: BattleTopic | "boss";
  color: string;
  accent: string;
  hp: number;
  hearts: number;
  /** The monster's nickname (each of the 17 episodes of a band has its own). */
  title: string;
  /** The number in saved results: the first 99 levels keep their old numbers, the newer ones follow (100+). */
  recordNumber: number;
};

export function taskTopics(task: BattleTask): BattleTopic[] {
  return task.kind === "conj" ? task.tenses : [task.topic];
}

export function topicSkin(topic: BattleTopic): { color: string; accent: string } {
  return topic in TENSE_COLORS ? TENSE_COLORS[topic as Tense] : GRAMMAR_COLORS[topic as GrammarTopic];
}

const words = (text: string) => text.trim().split(/\s+/);

const POOLS = {
  ar: words("hablar trabajar estudiar caminar cocinar cantar bailar comprar escuchar mirar tomar llamar necesitar ayudar viajar preparar limpiar nadar esperar terminar enseñar descansar visitar cambiar"),
  erIr: words("comer beber aprender correr vender comprender deber responder leer creer vivir escribir abrir subir recibir decidir compartir discutir permitir asistir"),
  key: words("ser estar ir tener"),
  stem: words("pensar cerrar empezar querer entender perder preferir poder volver dormir encontrar recordar contar jugar almorzar mover"),
  go: words("pedir servir repetir seguir hacer poner salir traer decir venir oír"),
  yo: words("conocer saber ver dar parecer ofrecer conducir traducir construir escoger proteger dirigir caer"),
  spelling: words("buscar tocar practicar sacar explicar llegar pagar jugar empezar almorzar organizar cruzar leer creer oír construir incluir caer"),
  strong: words("ser ir estar tener hacer poder querer decir venir poner saber traer dar ver andar conducir traducir pedir dormir servir sentir preferir seguir"),
  imperfect: words("ser ir ver hablar jugar vivir comer tener estar escribir leer trabajar"),
  participle: words("hacer decir escribir ver poner volver abrir romper morir descubrir resolver devolver cubrir describir"),
  futureIrr: words("tener venir decir hacer poner salir poder querer saber valer"),
  imperativeTu: words("tener venir decir hacer poner salir ser ir hablar comer escribir abrir cerrar pensar volver dormir pedir"),
  advanced: words("lograr superar apoyar aprovechar analizar alcanzar rechazar destacar garantizar plantear sugerir advertir convertir elegir corregir exigir merecer establecer reducir producir contribuir"),
  compound: words("obtener mantener contener detener sostener prevenir intervenir proponer suponer componer deshacer satisfacer atraer distraer"),
  /** Everyday regular verbs added later (the new A1 level, and more variety everywhere). */
  fresh: words("dibujar pintar manejar usar entrar mandar desayunar cenar contestar preguntar saludar gritar bajar cortar firmar ahorrar invitar temer meter barrer coser cumplir unir partir sufrir añadir"),
  /** Formal regular verbs (reports, debates, work): the new C1 and C2 levels. */
  formal: words("abordar afrontar consolidar desarrollar implementar impulsar potenciar gestionar solucionar priorizar optimizar modificar justificar negociar existir insistir admitir ocurrir debatir difundir percibir persuadir residir transmitir omitir prescindir"),
  rare: words("abarcar desempeñar vincular cuestionar fomentar reivindicar agradecer crecer imprimir destruir medir vestir recoger defender encender mostrar probar volar comenzar"),
};

const mix = (...lists: string[][]) => [...new Set(lists.flat())];
const all = mix(...Object.values(POOLS));
const basics = mix(POOLS.ar, POOLS.erIr, POOLS.fresh, POOLS.key, POOLS.stem, POOLS.go, POOLS.yo);

const conj = (tenses: Tense[], verbs: string[]): BattleTask => ({ kind: "conj", tenses, verbs });
const drill = (topic: GrammarTopic, tier: Tier): BattleTask => ({ kind: "grammar", topic, tier });

/** `added`: a stage added later (its levels get record numbers after the first 99). */
type Stage = { count: number; tasks: BattleTask[]; focus: string; boss?: boolean; added?: true };

const BANDS: { cefr: ConjugationCefr; hearts: number; stages: Stage[] }[] = [
  {
    cefr: "A1",
    hearts: 5,
    stages: [
      { count: 2, tasks: [conj(["presente"], POOLS.ar)], focus: "presentAr" },
      { count: 2, tasks: [drill("plural", 1)], focus: "plural1" },
      { count: 2, tasks: [conj(["presente"], POOLS.erIr)], focus: "presentErIr" },
      { count: 1, tasks: [drill("article", 1)], focus: "article1" },
      { count: 2, tasks: [drill("feminine", 1)], focus: "feminine1" },
      { count: 2, tasks: [conj(["presente"], POOLS.key)], focus: "presentKey" },
      { count: 1, tasks: [drill("agreement", 1)], focus: "agreement1" },
      { count: 1, tasks: [conj(["presente"], POOLS.stem)], focus: "presentStem" },
      { count: 1, tasks: [conj(["presente"], POOLS.go)], focus: "presentGo" },
      { count: 1, tasks: [drill("singular", 1)], focus: "singular1" },
      { count: 1, tasks: [conj(["presente"], POOLS.fresh)], focus: "presentNew", added: true },
      {
        count: 1,
        tasks: [conj(["presente"], basics), drill("plural", 1), drill("feminine", 1), drill("article", 1), drill("agreement", 1), drill("singular", 1)],
        focus: "review",
        boss: true,
      },
    ],
  },
  {
    cefr: "A2",
    hearts: 5,
    stages: [
      { count: 2, tasks: [conj(["preterito"], mix(POOLS.ar, POOLS.erIr))], focus: "pretRegular" },
      { count: 2, tasks: [drill("plural", 2)], focus: "plural2" },
      { count: 1, tasks: [conj(["preterito"], POOLS.spelling)], focus: "pretSpelling" },
      { count: 2, tasks: [conj(["preterito"], POOLS.strong)], focus: "pretIrregular" },
      { count: 1, tasks: [drill("article", 2)], focus: "article2" },
      { count: 1, tasks: [drill("feminine", 2)], focus: "feminine2" },
      { count: 1, tasks: [conj(["presente"], POOLS.yo)], focus: "presentYo" },
      { count: 2, tasks: [conj(["imperfecto"], mix(POOLS.imperfect, POOLS.ar, POOLS.erIr))], focus: "imperfect" },
      { count: 2, tasks: [drill("diminutive", 2)], focus: "diminutive" },
      { count: 2, tasks: [conj(["perfecto"], mix(POOLS.ar, POOLS.erIr, POOLS.participle))], focus: "perfect" },
      {
        count: 1,
        tasks: [conj(["preterito", "imperfecto", "perfecto"], basics), drill("plural", 2), drill("feminine", 2), drill("article", 2), drill("diminutive", 2)],
        focus: "review",
        boss: true,
      },
    ],
  },
  {
    cefr: "B1",
    hearts: 5,
    stages: [
      { count: 1, tasks: [conj(["futuro"], mix(POOLS.ar, POOLS.erIr))], focus: "futureRegular" },
      { count: 2, tasks: [conj(["futuro"], POOLS.futureIrr)], focus: "futureIrregular" },
      { count: 1, tasks: [drill("singular", 2)], focus: "singular2" },
      { count: 2, tasks: [conj(["condicional"], mix(POOLS.futureIrr, POOLS.ar, POOLS.erIr))], focus: "conditional" },
      { count: 2, tasks: [drill("agreement", 2)], focus: "agreement2" },
      { count: 2, tasks: [conj(["subjuntivo"], mix(POOLS.ar, POOLS.erIr))], focus: "subjRegular" },
      { count: 2, tasks: [conj(["subjuntivo"], mix(POOLS.key, POOLS.stem, POOLS.go, POOLS.yo))], focus: "subjIrregular" },
      { count: 2, tasks: [conj(["imperativo"], POOLS.imperativeTu)], focus: "imperative" },
      { count: 2, tasks: [drill("adverb", 2)], focus: "adverb" },
      {
        count: 1,
        tasks: [conj(["futuro", "condicional", "subjuntivo", "imperativo"], basics), drill("singular", 2), drill("agreement", 2), drill("adverb", 2)],
        focus: "review",
        boss: true,
      },
    ],
  },
  {
    cefr: "B2",
    hearts: 4,
    stages: [
      { count: 2, tasks: [conj(["impSubjuntivo"], mix(POOLS.ar, POOLS.erIr))], focus: "impSubj" },
      { count: 2, tasks: [conj(["impSubjuntivo"], mix(POOLS.strong, POOLS.spelling))], focus: "impSubjIrregular" },
      { count: 2, tasks: [drill("plural", 3)], focus: "plural3" },
      { count: 1, tasks: [conj(["pluscuamperfecto"], mix(POOLS.participle, POOLS.ar, POOLS.erIr))], focus: "pluperfect" },
      { count: 2, tasks: [conj(["subjPerfecto"], mix(POOLS.participle, POOLS.ar, POOLS.erIr))], focus: "subjPerfect" },
      { count: 2, tasks: [drill("article", 3)], focus: "article3" },
      { count: 1, tasks: [conj(["futuroPerfecto"], mix(POOLS.participle, basics))], focus: "futurePerfect" },
      { count: 1, tasks: [conj(["condicionalPerfecto"], mix(POOLS.participle, basics))], focus: "condPerfect" },
      { count: 2, tasks: [drill("feminine", 3)], focus: "feminine3" },
      { count: 1, tasks: [conj(["imperativo"], mix(POOLS.imperativeTu, POOLS.stem, POOLS.yo))], focus: "imperativeMix" },
      {
        count: 1,
        tasks: [
          conj(["impSubjuntivo", "pluscuamperfecto", "subjPerfecto", "futuroPerfecto", "condicionalPerfecto"], basics),
          drill("plural", 3),
          drill("article", 3),
          drill("feminine", 3),
        ],
        focus: "review",
        boss: true,
      },
    ],
  },
  {
    cefr: "C1",
    hearts: 4,
    stages: [
      { count: 2, tasks: [conj(["subjPluscuamperfecto"], mix(POOLS.participle, basics))], focus: "subjPluperfect" },
      { count: 2, tasks: [drill("agreement", 3)], focus: "agreement3" },
      { count: 2, tasks: [conj(["presente", "preterito", "futuro", "subjuntivo"], POOLS.compound)], focus: "compound" },
      { count: 2, tasks: [drill("superlative", 3)], focus: "superlative3" },
      { count: 2, tasks: [conj(["presente", "preterito", "subjuntivo", "impSubjuntivo"], POOLS.advanced)], focus: "advanced" },
      { count: 2, tasks: [drill("article", 4)], focus: "article4" },
      { count: 1, tasks: [conj(["pluscuamperfecto", "futuroPerfecto", "condicionalPerfecto", "subjPluscuamperfecto"], mix(POOLS.participle, POOLS.compound))], focus: "compoundTenses" },
      { count: 2, tasks: [conj(["subjuntivo", "impSubjuntivo", "subjPerfecto", "subjPluscuamperfecto"], mix(basics, POOLS.advanced))], focus: "subjMix" },
      { count: 1, tasks: [conj(["presente", "preterito", "subjuntivo", "impSubjuntivo", "condicional"], POOLS.formal)], focus: "formal", added: true },
      {
        count: 1,
        tasks: [conj([...TENSES], mix(basics, POOLS.advanced, POOLS.compound)), drill("agreement", 3), drill("superlative", 3), drill("article", 4)],
        focus: "review",
        boss: true,
      },
    ],
  },
  {
    cefr: "C2",
    hearts: 3,
    stages: [
      { count: 2, tasks: [conj(["presente", "preterito", "impSubjuntivo", "imperativo"], mix(POOLS.rare, POOLS.compound))], focus: "rare" },
      { count: 2, tasks: [drill("superlative", 4)], focus: "superlative4" },
      { count: 2, tasks: [conj(["preterito", "imperfecto", "pluscuamperfecto", "condicional", "condicionalPerfecto"], all)], focus: "narration" },
      { count: 2, tasks: [drill("plural", 4), drill("singular", 4)], focus: "plural4" },
      { count: 2, tasks: [conj(["futuro", "futuroPerfecto", "condicional", "condicionalPerfecto", "imperativo"], all)], focus: "hypothesis" },
      { count: 2, tasks: [drill("feminine", 4)], focus: "feminine4" },
      { count: 2, tasks: [conj([...TENSES], all)], focus: "master" },
      { count: 1, tasks: [conj([...TENSES], mix(POOLS.formal, POOLS.rare, POOLS.compound))], focus: "formalMaster", added: true },
      {
        count: 1,
        tasks: [drill("plural", 4), drill("singular", 4), drill("feminine", 4), drill("article", 4), drill("agreement", 3), drill("superlative", 4)],
        focus: "grammarMaster",
      },
      {
        count: 1,
        tasks: [conj([...TENSES], all), drill("plural", 4), drill("feminine", 4), drill("article", 4), drill("superlative", 4), drill("agreement", 3)],
        focus: "review",
        boss: true,
      },
    ],
  },
];

const BOSS_SKIN = { color: "#55606e", accent: "#2b323b" };

/** Nicknames of the monsters: 17 per band (one per episode), gentler at A1, legendary at C2. */
const TITLES: Record<ConjugationCefr, string[]> = {
  A1: ["del Prado", "Mofletes", "de Algodón", "Saltitos", "del Jardín", "Pompitas", "de Miel", "Cosquillas", "del Arroyo", "Ronroneo", "de Burbuja", "Pantuflas", "del Huerto", "Chispita", "de Gominola", "Bostezos", "del Columpio"],
  A2: ["del Mercado", "Trotamundos", "de Canela", "Rompecabezas", "del Faro", "Malabares", "de Papel", "Remolino", "del Puerto", "Cascabel", "de Arcilla", "Tambores", "del Molino", "Garabato", "de Azúcar", "Brincos", "de la Feria"],
  B1: ["del Bosque", "Colmillos", "de Niebla", "Trotacuevas", "del Pantano", "Rugidos", "de Musgo", "Zarpazos", "del Desierto", "Torbellino", "de Granito", "Espinas", "de la Selva", "Truenos", "de Ámbar", "Garras", "del Cañón"],
  B2: ["del Volcán", "Escamas", "de Hielo", "Tormenta", "del Glaciar", "Relámpago", "de Obsidiana", "Cuernos", "de la Tundra", "Vendaval", "de Cobre", "Huracán", "del Abismo", "Sombras", "de Basalto", "Tempestad", "de la Ventisca"],
  C1: ["de Cristal", "Sabelotodo", "de Plata", "Eclipse", "del Laberinto", "Centinela", "de Mármol", "Oráculo", "de la Biblioteca", "Alquimista", "de Bronce", "Estratega", "del Observatorio", "Pergaminos", "de Zafiro", "Escudo", "de la Torre"],
  C2: ["de Diamante", "Leyenda", "de Oro", "Supernova", "del Olimpo", "Titán", "de Platino", "Inmortal", "del Cosmos", "Mil Años", "de Esmeralda", "Corona", "de la Eternidad", "Implacable", "de Rubí", "Invencible", "del Infinito"],
};

function buildLevels(): ConjugationLevel[] {
  const levels: ConjugationLevel[] = [];
  let kept = 0;
  let added = 99;
  for (const band of BANDS) {
    let episode = 0;
    for (const stage of band.stages) {
      const topics = stage.tasks.flatMap(taskTopics);
      for (let step = 0; step < stage.count; step += 1) {
        const number = levels.length + 1;
        // Mixed stages show a different monster on each step.
        const topic = topics[step % topics.length]!;
        const skin = stage.boss ? BOSS_SKIN : topicSkin(topic);
        levels.push({
          number,
          cefr: band.cefr,
          tasks: stage.tasks,
          focus: stage.focus,
          monster: stage.boss ? "boss" : topic,
          color: skin.color,
          accent: skin.accent,
          hp: Math.round((90 + (number - 1) * 2.2 + (stage.boss ? 40 : 0)) / 10) * 10,
          hearts: band.hearts,
          title: TITLES[band.cefr][episode % 17]!,
          recordNumber: stage.added ? (added += 1) : (kept += 1),
        });
        episode += 1;
      }
    }
  }
  return levels;
}

export const CONJUGATION_LEVELS: ConjugationLevel[] = buildLevels();

/** The saved-result key of a level (by its place in the list; old levels keep their old keys). */
export const conjugationLevelRecord = (number: number) => `conjugation.level.${CONJUGATION_LEVELS[number - 1]?.recordNumber ?? number}`;

/** 3 stars without losing a heart, 2 with at least half of them left. */
export function conjugationStars(hearts: number, max: number): number {
  if (hearts >= max) return 3;
  if (hearts >= Math.ceil(max / 2)) return 2;
  return 1;
}
