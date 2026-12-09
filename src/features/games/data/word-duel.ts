/*
 * "Duelo de palabras": a turn-based battle game (in the style of classic
 * monster-battle RPGs). The student's creature attacks by writing Spanish:
 * each move asks for a word (from a picture, a definition, an opposite, a
 * verb form or a sentence with a blank). Written right = full damage
 * (critical if fast); almost right (a missing accent or one wrong letter) =
 * half damage; wrong or too slow = the attack misses. Then the rival
 * attacks. 102 levels with their own rivals (17 per CEFR band, A1–C2); the
 * words are picked at random from a bigger bank, so every battle is different.
 */

export type DuelCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type Element = "fuego" | "agua" | "planta";
export type DuelCategory = "vocab" | "verbs" | "phrases";

/** One question: what the student sees, and the accepted answers. */
export type DuelItem = {
  category: DuelCategory;
  /** A picture (emoji) to name, if any. */
  emoji?: string;
  /** The question (a definition, "lo contrario de…", a verb to conjugate, a sentence with ___). */
  prompt: string;
  answers: string[];
};

export type Rival = {
  cefr: DuelCefr;
  name: string;
  emoji: string;
  element: Element;
  /** The rival's attack. */
  move: string;
  title: string;
};

/** Badge of the first version of the game (one rival per band); still counts as that band's boss beaten. */
export const duelRecord = (cefr: DuelCefr) => `word-duel-${cefr}`;

export const RIVALS: Rival[] = [
  { cefr: "A1", name: "Palabrín", emoji: "🐛", element: "planta", move: "Mordisco", title: "Bosque de las palabras" },
  { cefr: "A2", name: "Verbosaurio", emoji: "🦖", element: "fuego", move: "Conjugazo", title: "Cueva de los verbos" },
  { cefr: "B1", name: "Pulpo Plural", emoji: "🐙", element: "agua", move: "Tinta confusa", title: "Lago de Atitlán" },
  { cefr: "B2", name: "Subjuntivus", emoji: "🦂", element: "planta", move: "Aguijón modal", title: "Desierto del subjuntivo" },
  { cefr: "C1", name: "Búho Condicional", emoji: "🦉", element: "agua", move: "Hipótesis aérea", title: "Torre de las hipótesis" },
  { cefr: "C2", name: "Dragón del Refrán", emoji: "🐉", element: "fuego", move: "Llama proverbial", title: "Volcán de Fuego" },
];

/** fuego beats planta, planta beats agua, agua beats fuego. */
export function effectiveness(attacker: Element, defender: Element) {
  const beats: Record<Element, Element> = { fuego: "planta", planta: "agua", agua: "fuego" };
  if (beats[attacker] === defender) return 1.5;
  if (beats[defender] === attacker) return 0.75;
  return 1;
}

/* ------------------------------------------------------------ word bank */

const pic = (emoji: string, ...answers: string[]): DuelItem => ({ category: "vocab", emoji, prompt: "¿Cómo se llama?", answers });
const opp = (word: string, ...answers: string[]): DuelItem => ({ category: "vocab", prompt: `Lo contrario de «${word}»`, answers });
const def = (clue: string, ...answers: string[]): DuelItem => ({ category: "vocab", prompt: clue, answers });
const conj = (subject: string, verb: string, tense: string, ...answers: string[]): DuelItem => ({ category: "verbs", prompt: `${subject} ___ (${verb}, ${tense})`, answers });
const fill = (sentence: string, ...answers: string[]): DuelItem => ({ category: "phrases", prompt: sentence, answers });

export const WORD_BANK: Record<DuelCefr, DuelItem[]> = {
  A1: [
    pic("🍎", "manzana"),
    pic("🐶", "perro"),
    pic("🐱", "gato"),
    pic("🏠", "casa"),
    pic("☀️", "sol"),
    pic("📖", "libro"),
    pic("🍞", "pan"),
    pic("🌸", "flor"),
    pic("🚗", "carro", "coche", "auto"),
    pic("🌙", "luna"),
    pic("🐟", "pez"),
    pic("🌳", "árbol"),
    pic("🥛", "leche"),
    opp("grande", "pequeño", "chico"),
    opp("frío", "caliente", "calor"),
    opp("día", "noche"),
    opp("abrir", "cerrar"),
    conj("Yo", "hablar", "presente", "hablo"),
    conj("Tú", "comer", "presente", "comes"),
    conj("Ella", "vivir", "presente", "vive"),
    conj("Nosotros", "ser", "presente", "somos"),
    conj("Yo", "tener", "presente", "tengo"),
    conj("Ellos", "ir", "presente", "van"),
    conj("Yo", "estar", "presente", "estoy"),
    conj("Tú", "querer", "presente", "quieres"),
    fill("Hola, me ___ Ana.", "llamo"),
    fill("Tengo diez ___.", "años"),
    fill("¿Cómo ___ usted?", "está"),
    fill("Buenos ___, señora.", "días"),
    fill("Mi casa ___ grande.", "es"),
    fill("En la mesa ___ dos libros.", "hay"),
  ],
  A2: [
    pic("🚌", "autobús", "bus", "camioneta"),
    pic("✈️", "avión"),
    pic("🎂", "pastel"),
    pic("🌧️", "lluvia"),
    pic("🍌", "plátano", "banano", "banana"),
    pic("🐴", "caballo"),
    pic("🧀", "queso"),
    pic("🎒", "mochila"),
    pic("🔑", "llave"),
    def("Lugar donde compras medicinas.", "farmacia"),
    def("Persona que enseña en una escuela.", "maestro", "maestra", "profesor", "profesora"),
    def("La comida de la mañana.", "desayuno"),
    opp("rápido", "lento"),
    opp("barato", "caro"),
    opp("fácil", "difícil"),
    conj("Yo", "hablar", "pretérito", "hablé"),
    conj("Tú", "comer", "pretérito", "comiste"),
    conj("Ella", "ir", "pretérito", "fue"),
    conj("Ellos", "hacer", "pretérito", "hicieron"),
    conj("Yo", "tener", "pretérito", "tuve"),
    conj("Yo", "jugar", "imperfecto", "jugaba"),
    conj("Nosotros", "ser", "imperfecto", "éramos"),
    conj("Usted", "poner", "pretérito", "puso"),
    fill("Ayer ___ al cine con mis amigos.", "fui"),
    fill("¿A qué hora ___ el bus?", "sale"),
    fill("Me ___ la cabeza.", "duele"),
    fill("¿Cuánto ___ estos zapatos?", "cuestan"),
    fill("Estoy ___ porque no dormí.", "cansado", "cansada"),
    fill("Hoy hace mucho ___.", "calor", "frío", "sol", "viento"),
  ],
  B1: [
    pic("🌋", "volcán"),
    pic("🦜", "loro", "guacamaya", "perico"),
    pic("🏔️", "montaña"),
    def("Documento para viajar a otro país.", "pasaporte"),
    def("Dinero que pagas cada mes por vivir en una casa ajena.", "alquiler", "renta"),
    def("Persona que viaja para conocer lugares.", "turista", "viajero", "viajera"),
    def("Lugar donde se toman los trenes.", "estación"),
    def("Sentimiento de extrañar tu país o tu casa.", "nostalgia", "añoranza"),
    opp("aburrido", "divertido", "entretenido"),
    opp("generoso", "tacaño"),
    opp("éxito", "fracaso"),
    conj("Yo", "tener", "futuro", "tendré"),
    conj("Ella", "poder", "condicional", "podría"),
    conj("Nosotros", "salir", "futuro", "saldremos"),
    conj("Tú", "decir", "condicional", "dirías"),
    conj("Ellos", "hacer", "futuro", "harán"),
    conj("Yo", "ver", "pretérito perfecto", "he visto"),
    conj("Usted", "abrir", "pretérito perfecto", "ha abierto"),
    conj("Que tú", "venir", "presente de subjuntivo", "vengas"),
    fill("Si tengo tiempo, ___ al museo.", "iré"),
    fill("Cuando era niño, ___ en el campo.", "vivía"),
    fill("Te recomiendo que ___ temprano.", "llegues", "salgas"),
    fill("Nunca he ___ a Tikal.", "ido", "estado"),
    fill("Me gustaría ___ mejor el español.", "hablar", "aprender", "entender"),
    fill("Mientras yo cocinaba, ella ___ la mesa.", "ponía", "limpiaba", "arreglaba"),
  ],
  B2: [
    def("Persona que vive en tu mismo edificio o calle.", "vecino", "vecina"),
    def("Acuerdo escrito y firmado entre dos partes.", "contrato"),
    def("Situación de peligro que necesita ayuda inmediata.", "emergencia"),
    def("Persona que dirige una empresa o un hotel.", "gerente", "director", "directora", "jefe", "jefa"),
    def("Cuando un vuelo no sale a la hora, tiene un…", "retraso", "atraso"),
    opp("escaso", "abundante"),
    opp("mejorar", "empeorar"),
    opp("permitir", "prohibir"),
    opp("aumentar", "disminuir", "reducir", "bajar"),
    conj("Yo", "tener", "imperfecto de subjuntivo", "tuviera", "tuviese"),
    conj("Ellos", "hacer", "imperfecto de subjuntivo", "hicieran", "hiciesen"),
    conj("Tú", "ir", "imperfecto de subjuntivo", "fueras", "fueses"),
    conj("Nosotros", "decir", "imperfecto de subjuntivo", "dijéramos", "dijésemos"),
    conj("Él", "llegar", "pluscuamperfecto", "había llegado"),
    conj("Que yo", "saber", "presente de subjuntivo", "sepa"),
    conj("Que ellos", "conducir", "presente de subjuntivo", "conduzcan", "manejen"),
    conj("Yo", "ver", "condicional perfecto", "habría visto"),
    fill("Ojalá que mañana ___ buen tiempo.", "haga"),
    fill("Es importante que ___ el pasaporte.", "lleves", "lleve", "traigas", "traiga"),
    fill("No creo que el tren ___ tarde.", "llegue", "salga", "venga"),
    fill("Me pidió que la ___ al aeropuerto.", "llevara", "llevase"),
    fill("En cuanto ___ a casa, te llamo.", "llegue"),
    fill("Aunque ___ cansado, fui a la fiesta.", "estaba"),
  ],
  C1: [
    def("Que dura muy poco tiempo.", "efímero", "efímera", "fugaz", "breve", "pasajero"),
    def("Que no se puede evitar.", "inevitable"),
    def("Persona que nunca cambia de opinión.", "terco", "terca", "testarudo", "testaruda", "obstinado", "obstinada", "cabezón", "cabezona"),
    def("Hacer que algo sea menos grave o intenso.", "mitigar", "atenuar", "aliviar", "suavizar"),
    def("Falta de interés y de energía.", "apatía", "desgana", "desinterés"),
    def("Que puede entenderse de dos maneras.", "ambiguo", "ambigua"),
    def("Persona que habla muy bien en público.", "orador", "oradora"),
    opp("efímero", "duradero", "permanente", "eterno"),
    opp("escasez", "abundancia"),
    conj("Si yo", "saber", "pluscuamperfecto de subjuntivo", "hubiera sabido", "hubiese sabido"),
    conj("Ellos", "poder", "condicional perfecto", "habrían podido"),
    conj("Que tú", "terminar", "pretérito perfecto de subjuntivo", "hayas terminado"),
    conj("Nosotros", "satisfacer", "presente", "satisfacemos"),
    conj("Yo", "prever", "pretérito", "preví"),
    conj("Ellos", "andar", "pretérito", "anduvieron"),
    conj("Yo", "caber", "presente", "quepo"),
    fill("Si lo ___ sabido, no habría venido.", "hubiera", "hubiese"),
    fill("No es que no quiera, ___ que no puedo.", "sino"),
    fill("Por mucho que ___, no lo convencerás.", "insistas"),
    fill("Le agradecería que me ___ una respuesta.", "enviara", "enviase", "diera", "diese", "mandara", "mandase"),
    fill("A medida que ___ el tiempo, mejorarás.", "pase"),
    fill("Lo hizo sin que nadie se ___ cuenta.", "diera", "diese"),
  ],
  C2: [
    def("Que no se puede expresar con palabras.", "inefable", "indescriptible", "inexpresable"),
    def("Persona que alaba a otra para conseguir algo.", "adulador", "aduladora", "lisonjero", "lisonjera", "zalamero", "zalamera", "lambiscón", "lambiscona"),
    def("Que ya no se usa por ser antiguo.", "obsoleto", "obsoleta", "anticuado", "anticuada", "arcaico", "arcaica"),
    def("Palabra o frase que se lee igual al revés.", "palíndromo"),
    def("Muy cuidadoso con cada detalle.", "meticuloso", "meticulosa", "minucioso", "minuciosa"),
    def("Desorden total.", "caos", "desbarajuste", "batiburrillo", "desmadre"),
    conj("Yo", "asir", "presente", "asgo"),
    conj("Ellos", "yacer", "pretérito", "yacieron"),
    conj("Quien", "ser", "futuro de subjuntivo", "fuere"),
    conj("Yo", "bendecir", "pretérito", "bendije"),
    conj("Ellos", "satisfacer", "pretérito", "satisficieron"),
    conj("El ministro", "proveer", "participio", "provisto", "proveído"),
    conj("Tú", "erguirse", "presente", "te yergues", "te irgues", "yergues", "irgues"),
    fill("Ese tour cuesta un ojo de la ___.", "cara"),
    fill("Aunque todos insistieron, no dio su brazo a ___.", "torcer"),
    fill("No te oyó porque estaba en las ___.", "nubes"),
    fill("¡No me tomes el ___! (no te burles)", "pelo"),
    fill("Metió la ___ en la reunión. (se equivocó)", "pata"),
    fill("Ese examen fue pan ___. (muy fácil)", "comido"),
    fill("Mi tía habla por los ___. (habla muchísimo)", "codos"),
    fill("A buen entendedor, pocas ___ bastan.", "palabras"),
  ],
};

/* ------------------------------------------------------------ checking */

const stripAccents = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[¿?¡!.,;:«»"“”()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Letters to change to turn one word into the other. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length]!;
}

export type Hit = "perfect" | "accent" | "typo" | "miss";

/**
 * How good the answer is: perfect (full damage), a missing accent or one
 * wrong letter in a long word (half damage), or a miss (no damage).
 */
export function judgeAnswer(typed: string, answers: string[]): { hit: Hit; answer: string } {
  const given = normalize(typed);
  const best = answers[0]!;
  if (!given) return { hit: "miss", answer: best };
  for (const answer of answers) if (normalize(answer) === given) return { hit: "perfect", answer };
  for (const answer of answers) if (stripAccents(normalize(answer)) === stripAccents(given)) return { hit: "accent", answer };
  for (const answer of answers) {
    const target = normalize(answer);
    if (target.length >= 5 && distance(stripAccents(target), stripAccents(given)) === 1) return { hit: "typo", answer };
  }
  return { hit: "miss", answer: best };
}

/** A shuffled copy (each battle gets different words). */
export function shuffled<T>(items: T[], random: () => number = Math.random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Stars for a won battle: by health left and good answers. */
export function duelStars(hpLeft: number, hpMax: number, accuracy: number) {
  if (hpLeft / hpMax >= 0.5 && accuracy >= 0.85) return 3;
  if (hpLeft / hpMax >= 0.2 || accuracy >= 0.7) return 2;
  return 1;
}

/* --------------------------------------------------------------- levels */

/**
 * 102 levels: 17 per CEFR band. Every level has its own rival; the 17th of
 * each band is the band's boss (the original six rivals). Health, damage
 * and the clock grow little by little.
 */
export type DuelLevel = {
  number: number;
  cefr: DuelCefr;
  /** Position in the band (1–17). */
  step: number;
  boss: boolean;
  rival: Rival;
  rivalHp: number;
  rivalDamage: number;
  playerHp: number;
  seconds: number;
  /** Multiplies the power of the student's moves. */
  power: number;
};

export const DUEL_BANDS: DuelCefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const DUEL_PER_BAND = 17;

const ELEMENTS: Record<string, Element> = { f: "fuego", a: "agua", p: "planta" };

/** "emoji|name|element (f, a, p)|move", 16 per band (the boss is the 17th). */
const RIVAL_LINES: Record<DuelCefr, string[]> = {
  A1: [
    "🐜|Hormiga Hola|p|Pellizco",
    "🐞|Mariquita Uno|f|Puntito",
    "🐸|Sapo Saludo|a|Lengüetazo",
    "🐰|Conejo Color|p|Salto",
    "🐭|Ratón Número|p|Mordisquito",
    "🐤|Pollito Pan|f|Picotazo",
    "🐟|Pez Pez|a|Coletazo",
    "🐌|Caracol Casa|p|Baba lenta",
    "🐹|Hámster Hoy|f|Rueda loca",
    "🦆|Pato Patio|a|Chapoteo",
    "🐝|Abeja Abecé|p|Zumbido",
    "🐈|Gato Gris|f|Arañazo",
    "🐕|Perro Pelota|f|Ladrido",
    "🐑|Oveja Ojo|p|Lanazo",
    "🐦|Pájaro Pío|a|Aletazo",
    "🦔|Erizo Erre|p|Púas",
  ],
  A2: [
    "🦇|Murciélago Ayer|a|Eco del pasado",
    "🐊|Caimán Comí|a|Mordida pretérita",
    "🦎|Lagarto Fui|f|Latigazo",
    "🐍|Serpiente Siseo|p|Siseo verbal",
    "🦡|Tejón Tuve|p|Excavada",
    "🦨|Zorrillo Hice|f|Nube olorosa",
    "🐗|Jabalí Jugué|p|Embestida",
    "🦉|Lechuza Leí|a|Ulular",
    "🐺|Lobo Llegué|f|Aullido",
    "🦝|Mapache Mañana|a|Robo rápido",
    "🐿️|Ardilla Andaba|p|Bellotazo",
    "🦙|Llama Llamé|f|Escupitajo",
    "🐐|Cabra Cabía|p|Cabezazo",
    "🦃|Pavo Pude|f|Plumazo",
    "🦀|Cangrejo Corrí|a|Pinza",
    "🐻|Oso Ocupado|p|Zarpazo",
  ],
  B1: [
    "🦦|Nutria Narradora|a|Remolino",
    "🐢|Tortuga Tiempo|a|Caparazón",
    "🦩|Flamenco Futuro|f|Pata firme",
    "🐡|Pez Globo Por|a|Espinas para",
    "🦭|Foca Frase|a|Aplauso",
    "🐋|Ballena Brava|a|Ola gigante",
    "🦢|Cisne Ser|p|Elegancia",
    "🦜|Loro Lo|p|Repetición",
    "🦞|Langosta Le|a|Tenaza",
    "🐠|Pez Payaso Pero|a|Burbujas",
    "🦈|Tiburón Tal|a|Dentellada",
    "🐳|Cachalote Cuando|a|Chorro",
    "🦤|Dodo Donde|p|Torpeza",
    "🦫|Castor Conector|p|Dique",
    "🦚|Pavo Real Pronombre|f|Abanico",
    "🦐|Camarón Comparativo|a|Coletazo doble",
  ],
  B2: [
    "🐪|Camello Quizás|f|Escupida modal",
    "🐫|Dromedario Ojalá|f|Joroba",
    "🐍|Cascabel Cuando|f|Cascabeleo",
    "🦅|Águila Aunque|f|Picada",
    "🐆|Guepardo Quiera|f|Carrera",
    "🦬|Bisonte Busque|p|Estampida",
    "🐃|Búfalo Hubiera|p|Cornada",
    "🦏|Rinoceronte Rogar|p|Embestida modal",
    "🦛|Hipopótamo Haya|a|Bostezo",
    "🐘|Elefante Esperar|p|Trompazo",
    "🦒|Jirafa Juzgar|p|Cuello largo",
    "🦓|Cebra Sea|f|Rayas",
    "🦘|Canguro Conque|f|Patada doble",
    "🐜|Hormiga Hasta Que|p|Ejército",
    "🦗|Grillo Para Que|p|Chirrido",
    "🦟|Mosquito Mande|f|Picadura",
  ],
  C1: [
    "🦇|Vampiro Habría|a|Mordida nocturna",
    "🦚|Pavo Real Retórico|f|Cola brillante",
    "🦢|Cisne Si Hubiera|a|Vuelo hipotético",
    "🐺|Lobo Lógico|p|Argumento",
    "🦊|Zorro Matiz|f|Astucia",
    "🦄|Unicornio Utópico|a|Rayo ideal",
    "🕷️|Araña Abstracta|p|Telaraña de ideas",
    "🦁|León Locución|f|Rugido formal",
    "🐯|Tigre Tesis|f|Zarpazo crítico",
    "🦅|Halcón Hipótesis|a|Picada mental",
    "🦜|Guacamaya Giro|p|Grito idiomático",
    "🐧|Pingüino Pese A|a|Deslizón",
    "🐬|Delfín Discurso|a|Sonar",
    "🦈|Tiburón Tecnicismo|a|Dentellada culta",
    "🦎|Camaleón Connotación|p|Cambio de color",
    "🐻‍❄️|Oso Polar Pasiva|a|Ventisca",
  ],
  C2: [
    "🐲|Serpiente Sentencia|f|Sentencia ardiente",
    "🦖|Rex Retranca|f|Ironía",
    "🦕|Saurio Sinécdoque|p|Cola de figura",
    "🦑|Calamar Catacresis|a|Tinta culta",
    "🦅|Cóndor Coloquial|f|Vuelo andino",
    "🐊|Caimán Calambur|a|Juego de palabras",
    "🦂|Escorpión Elipsis|f|Picadura omitida",
    "🐆|Jaguar Jerga|f|Zarpazo regional",
    "🦍|Gorila Giro|p|Golpe idiomático",
    "🐍|Serpiente Sarcasmo|p|Veneno irónico",
    "🐂|Toro Torero|f|Cornada castiza",
    "🦉|Lechuza Lírica|a|Verso nocturno",
    "🦇|Murciélago Metáfora|a|Eco figurado",
    "🦔|Erizo Eufemismo|p|Púas suaves",
    "🦁|León Lunfardo|f|Rugido porteño",
    "🐋|Ballena Barroca|a|Ola culterana",
  ],
};

export const DUEL_LEVELS: DuelLevel[] = DUEL_BANDS.flatMap((cefr, band) => {
  const boss = RIVALS.find((rival) => rival.cefr === cefr)!;
  const rivals: Rival[] = RIVAL_LINES[cefr].map((line) => {
    const [emoji, name, element, move] = line.split("|") as [string, string, string, string];
    return { cefr, name, emoji, element: ELEMENTS[element]!, move, title: boss.title };
  });
  return [...rivals, boss].map((rival, index) => {
    const step = index + 1;
    const isBoss = step === DUEL_PER_BAND;
    const g = band + index / DUEL_PER_BAND;
    return {
      number: band * DUEL_PER_BAND + step,
      cefr,
      step,
      boss: isBoss,
      rival,
      rivalHp: Math.round((90 + 30 * band + 3 * index) * (isBoss ? 1.15 : 1)),
      rivalDamage: Math.round((9 + 3 * g) * (isBoss ? 1.15 : 1)),
      playerHp: Math.round(100 + 12 * g),
      seconds: Math.round(18 + 2 * band),
      power: 1 + 0.15 * band,
    };
  });
});

/** Saved result of a level (stable: one key per level number). */
export const duelLevelRecord = (number: number) => `word-duel.level.${number}`;
