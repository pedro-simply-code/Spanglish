/*
 * "Detective de errores": notes written by people in a hurry. Each note has
 * one or two mistakes; the student taps the wrong words. In the texts, a
 * mistake is written as {right|wrong|tag} or {right|wrong|tag|why}.
 * A round takes a few notes of the level at random (see fresh-picks), so a
 * new game shows other notes. 102 levels, 17 per CEFR band (A1 → C2).
 */

export type DetectiveCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type ErrorTag =
  | "mayus"
  | "signos"
  | "tilde"
  | "genero"
  | "numero"
  | "verbo"
  | "serestar"
  | "ortografia"
  | "pasado"
  | "porpara"
  | "contraccion"
  | "comparativo"
  | "pronombre"
  | "subj"
  | "condicional"
  | "haber"
  | "relativo"
  | "conector"
  | "prep"
  | "dequeismo"
  | "queismo"
  | "sino"
  | "deber"
  | "gerundio";

/** Short name of each kind of mistake (used for hints) and its general rule. */
export const ERROR_TAGS: Record<ErrorTag, { name: string; rule: string }> = {
  mayus: { name: "mayúsculas", rule: "Mayúscula al empezar una oración y en nombres propios; días, meses e idiomas van en minúscula." },
  signos: { name: "signos de pregunta", rule: "En español las preguntas y exclamaciones se abren con ¿ y ¡." },
  tilde: { name: "tildes", rule: "Falta o sobra una tilde." },
  genero: { name: "género", rule: "El artículo o el adjetivo debe concordar en género con el sustantivo." },
  numero: { name: "singular y plural", rule: "Las palabras deben concordar en número (singular o plural)." },
  verbo: { name: "forma del verbo", rule: "La forma del verbo no corresponde a la persona o al tiempo." },
  serestar: { name: "ser o estar", rule: "Estar: lugar y estados. Ser: identidad, características y eventos." },
  ortografia: { name: "ortografía", rule: "Hay una letra equivocada o la palabra se escribe de otra forma." },
  pasado: { name: "pretérito o imperfecto", rule: "Pretérito: acción terminada. Imperfecto: descripción, costumbre o acción en progreso." },
  porpara: { name: "por o para", rule: "Para: destino, finalidad, destinatario. Por: recorrido, causa, medio." },
  contraccion: { name: "contracciones", rule: "a + el = al; de + el = del." },
  comparativo: { name: "comparativos", rule: "Algunos comparativos son irregulares: bueno → mejor, malo → peor." },
  pronombre: { name: "pronombres", rule: "Le/les se convierte en «se» antes de lo, la, los, las." },
  subj: { name: "subjuntivo", rule: "Deseos, consejos, dudas y cosas no conocidas piden subjuntivo." },
  condicional: { name: "oraciones con «si»", rule: "Si + presente → futuro; si + imperfecto de subjuntivo → condicional." },
  haber: { name: "verbo haber", rule: "«Haber» impersonal (hay, hubo, había, habrá) va siempre en singular." },
  relativo: { name: "pronombres relativos", rule: "Quien/la que para personas tras preposición; «lo cual» para una idea entera." },
  conector: { name: "conectores", rule: "Algunas locuciones tienen una forma fija." },
  prep: { name: "preposiciones", rule: "La preposición no es la correcta." },
  dequeismo: { name: "«de que» de más", rule: "Pensar, creer o decir algo: «pienso que», sin «de»." },
  queismo: { name: "«de» que falta", rule: "Acordarse de algo, a pesar de algo: «me acuerdo de que», «a pesar de que»." },
  sino: { name: "sino / si no", rule: "«Sino» contrapone (no A, sino B); «si no» es una condición (en caso de que no)." },
  deber: { name: "deber / deber de", rule: "«Deber» + infinitivo es obligación; «deber de» expresa suposición." },
  gerundio: { name: "gerundio", rule: "El gerundio no expresa una acción posterior." },
};

export type DetectiveNote = { id: string; title: string; text: string };

/** A CEFR band: its rank name and all its notes. */
type DetectiveBand = { id: DetectiveCefr; name: string; emoji: string; seconds: number; notes: DetectiveNote[] };

export type DetectiveLevel = {
  number: number;
  cefr: DetectiveCefr;
  name: string;
  emoji: string;
  /** Seconds for the whole case. */
  seconds: number;
  /** Notes in one case. */
  notesPerCase: number;
  /** The notes this level picks from. */
  notes: DetectiveNote[];
};

const notes = (prefix: string, list: [string, string][]): DetectiveNote[] =>
  list.map(([title, text], index) => ({ id: `${prefix}-${index + 1}`, title, text }));

const DETECTIVE_BANDS: DetectiveBand[] = [
  {
    id: "A1",
    name: "Agente novato",
    emoji: "🔍",
    seconds: 120,
    notes: notes("a1", [
      ["✉️ Postal", "{Hola|hola|mayus} Marta: estoy en {Guatemala|guatemala|mayus}. La ciudad es muy {bonita|bonito|genero}."],
      ["📱 Chat", "{¿Dónde|Dónde|signos} estás? Yo {estoy|soy|serestar} en la casa de mi {mamá|mama|tilde}."],
      ["🛒 Lista del súper", "Necesito {una|un|genero} botella de leche, dos {manzanas|manzana|numero} y pan."],
      ["🙋 Presentación", "Me llamo Luis. {Tengo|Tiene|verbo} veinte años y {vivo|vivir|verbo} en Antigua."],
      ["🗓️ Agenda", "El {lunes|Lunes|mayus} tengo clase de {inglés|Inglés|mayus} a las nueve."],
      ["🍽️ En la cafetería", "Quiero un {café|cafe|tilde} con leche y {una|un|genero} galleta, por favor."],
      ["👪 Mi familia", "Mi hermana {es|está|serestar} alta y mis padres {son|es|verbo} simpáticos."],
      ["🌞 El clima", "Hoy {hace|hay|verbo|Con el clima decimos «hace calor» o «hace frío».} mucho calor y yo {estoy|soy|serestar} cansado."],
      ["🏠 Mi casa", "Mi casa tiene tres {habitaciones|habitacions|numero|Las palabras que terminan en consonante forman el plural con -es.} y {un|una|genero} jardín pequeño."],
      ["🐶 Mi mascota", "Mi perro se llama Toby. {Es|Está|serestar} negro y {come|comen|verbo} mucho."],
      ["⏰ Mi rutina", "Yo me {levanto|levanta|verbo} a las seis y {desayuno|desayuna|verbo} con mi familia."],
      ["🚌 En la estación", "{¿A|A|signos} qué hora sale el autobús? Muchas {gracias|grasias|ortografia}."],
    ]),
  },
  {
    id: "A2",
    name: "Detective",
    emoji: "🕵️",
    seconds: 130,
    notes: notes("a2", [
      ["🏖️ Diario de viaje", "Ayer {fuimos|vamos|pasado|«Ayer» pide pasado: fuimos.} a la playa y {comimos|comemos|pasado|«Ayer» pide pasado: comimos.} pescado."],
      ["💬 Mis gustos", "A mí me {gustan|gusta|numero|Con cosas en plural: «me gustan».} los tacos y a mi hermano le gusta el {fútbol|futbol|tilde}."],
      ["🏨 Reseña del hotel", "Esta habitación es {más|mas|tilde} grande que la otra, pero la vista es {peor|más mala|comparativo}."],
      ["📧 Correo", "{Querida|Querido|genero} Ana: te escribo desde Xela. {Estoy|Soy|serestar} muy contento aquí."],
      ["🏥 En el médico", "Me {duele|duelen|numero|«La cabeza» es singular: me duele.} la cabeza y tengo {fiebre|fievre|ortografia}."],
      ["🛍️ De compras", "Compré {estos|estas|genero} zapatos {para|por|porpara|Destinatario: «para» mi hermano.} mi hermano."],
      ["🗺️ Indicaciones", "Siga recto y {gire|gira|verbo|Con «usted», el imperativo es «gire».} a la izquierda. El banco está {al|a el|contraccion} lado del parque."],
      ["📞 Planes", "Mañana {voy a|voy|verbo|Futuro cercano: ir + a + infinitivo.} visitar a mis abuelos {en|a|prep} Cobán."],
      ["🎂 Cumpleaños", "Mis amigos me {hicieron|hacieron|verbo|«Hacer» es irregular: hicieron.} una fiesta {en|a|prep} mi casa."],
      ["🍳 Receta", "Primero lavas las verduras y {después|despues|tilde} las {cortas|cortes|verbo} en trozos pequeños."],
      ["🏙️ Mi ciudad", "En mi ciudad {hay|están|verbo|Para decir que algo existe: «hay».} muchos parques y {la|el|genero} gente es amable."],
      ["🎬 Anoche", "Anoche me {acosté|acostó|verbo} tarde porque {vi|ví|tilde|Monosílabos como «vi», «fue» o «dio» no llevan tilde.} una película."],
    ]),
  },
  {
    id: "B1",
    name: "Inspectora",
    emoji: "🧐",
    seconds: 140,
    notes: notes("b1", [
      ["🙏 Despedida", "Espero que {tengas|tienes|subj} un buen viaje y que {vuelvas|vuelves|subj} pronto."],
      ["📖 Recuerdos", "{Cuando|Cuándo|tilde|«Cuando» sin pregunta no lleva tilde.} era niño, {jugaba|jugué|pasado|Costumbre en el pasado: imperfecto.} todos los días en el parque."],
      ["🚆 Ruta", "Salimos {para|por|porpara|Destino: «para».} Cobán a las ocho y pasamos {por|para|porpara|Recorrido: «por».} muchos pueblos."],
      ["🎁 El regalo", "¿El libro de cocina? Ya {se lo|le lo|pronombre} di a María {porque|por que|ortografia|Causa: «porque», junto.} le encanta cocinar."],
      ["💼 Busco trabajo", "Busco un empleo que {sea|es|subj|Algo que todavía no conozco: subjuntivo.} interesante y que me {permita|permite|subj} viajar."],
      ["😷 Consejos", "Te recomiendo que {descanses|descansas|subj} y que {bebas|bebes|subj} mucha agua."],
      ["📰 Noticia", "El concierto {será|estará|serestar|Los eventos usan «ser»: el concierto será en el estadio.} en el estadio y las entradas ya {están|son|serestar} agotadas."],
      ["🚶 Encuentro", "Mientras {caminaba|caminé|pasado|Acción en progreso: imperfecto.} por el centro, me {encontré|encontraba|pasado|Acción puntual que interrumpe: pretérito.} con Pedro."],
      ["📦 La mudanza", "Si {tengo|tendré|condicional|Con «si» real se usa presente, no futuro.} tiempo, te {ayudaré|ayudaría|condicional|Si + presente → futuro: te ayudaré.} con la mudanza."],
      ["📝 Opinión", "No creo que {sea|es|subj|«No creo que» pide subjuntivo.} buena idea. {Además|Ademas|tilde}, ya es tarde."],
      ["🍲 Cocina", "Me encanta el pepián, pero nunca lo {he|e|ortografia|«He» viene de haber y lleva h.} preparado. ¿Me {enseñas|enseñes|verbo} la receta?"],
      ["🧭 Para el viaje", "Es importante que {lleves|llevas|subj} una chaqueta, porque en la noche {hace|está|verbo} frío."],
    ]),
  },
  {
    id: "B2",
    name: "Comisario",
    emoji: "🎩",
    seconds: 150,
    notes: notes("b2", [
      ["🤔 Si pudiera…", "Si {tuviera|tendría|condicional|Si + imperfecto de subjuntivo, nunca condicional.} más tiempo, {aprendería|aprendiera|condicional|En la consecuencia va el condicional.} a tocar la guitarra."],
      ["🏛️ Acta", "{Hubo|Hubieron|haber} muchos problemas en la reunión y nadie {supo|sabió|verbo|«Saber» es irregular: supo.} resolverlos."],
      ["📩 Correo formal", "Le escribo {a fin de|a fin que|conector|La locución es «a fin de».} solicitar información. Le agradecería que me {respondiera|responda|subj|Condicional + que → imperfecto de subjuntivo.} pronto."],
      ["🗣️ Queja", "Me molesta que la gente {hable|habla|subj} en el cine, {aunque|aún que|ortografia|«Aunque» se escribe junto y sin tilde.} sea en voz baja."],
      ["👤 En la oficina", "La mujer {con quien|con que|relativo} hablé es la directora, {cuyo|cuya|genero|«Cuyo» concuerda con lo que se posee: cuyo despacho.} despacho está arriba."],
      ["📚 Consejo de mi profe", "Me dijo que {estudiara|estudie|subj|Con «me dijo que» en pasado: imperfecto de subjuntivo.} más y que no me {preocupara|preocupe|subj} tanto."],
      ["🎉 La fiesta", "Ojalá {hubieras|habías|subj} venido a la fiesta; la música {estuvo|estubo|ortografia|«Estar» en pretérito: estuvo, con v.} increíble."],
      ["📌 Anuncio", "{Se necesitan|Se necesita|numero|Pasiva refleja: concuerda con «cocineros».} cocineros con experiencia. Los interesados {deben|debe|numero} llamar al 2233-4455."],
      ["📈 Informe", "Las ventas {han|ha|numero} aumentado {debido a|debido de|prep|La locución es «debido a».} la nueva campaña."],
      ["🚗 El accidente", "Cuando {llegué|llegue|tilde|Pretérito de llegar: llegué, con tilde.}, el accidente ya {había|habría|verbo|Algo anterior a otro pasado: pluscuamperfecto «había».} ocurrido."],
      ["💡 Yo en tu lugar", "Yo en tu lugar {hablaría|hablara|condicional|Para aconsejar: condicional.} con el jefe antes de que {sea|es|subj|«Antes de que» siempre pide subjuntivo.} tarde."],
      ["🌍 Medio ambiente", "Es necesario que {reduzcamos|reducimos|subj} el consumo de plástico; {sin embargo|sin envargo|ortografia}, no es fácil."],
    ]),
  },
  {
    id: "C1",
    name: "Leyenda del caso",
    emoji: "🏆",
    seconds: 160,
    notes: notes("c1", [
      ["🧾 Informe", "Pienso {que|de que|dequeismo} el plan no es caro, {sino|si no|sino} razonable para lo que ofrece."],
      ["🤝 Mensaje", "Me acuerdo {de que|que|queismo} prometiste llamarme. {A ver|Haber|ortografia|«A ver» (de mirar) no es el verbo «haber».} si nos vemos pronto."],
      ["🏗️ El encargo", "El informe ya está {hecho|echo|ortografia|«Hecho» (de hacer) lleva h.}; no sé {por qué|porque|tilde|Pregunta indirecta: «por qué», separado y con tilde.} no lo han enviado."],
      ["🎓 La tesis", "Le pedí que me {ayudara|ayude|subj|Verbo principal en pasado: imperfecto de subjuntivo.} con la {tesis|tésis|tilde|«Tesis» es llana y termina en s: sin tilde.}, pero no tenía tiempo."],
      ["📢 Crónica", "Contra todo pronóstico, el equipo ganó, {lo cual|la cual|relativo} sorprendió a todos, {sobre todo|sobretodo|ortografia|«Sobre todo» (especialmente) va separado; «sobretodo» es un abrigo.} a la prensa."],
      ["⚖️ Contrato", "El inquilino {debe|debe de|deber} pagar el alquiler antes del día cinco, a no ser que el contrato {diga|dice|subj|«A no ser que» pide subjuntivo.} lo contrario."],
      ["🎞️ Reseña", "La película, {aun|aún|tilde|«Aun» (= incluso) va sin tilde; «aún» (= todavía) la lleva.} siendo larga, no aburre, y el final es {conmovedor|conmovedora|genero}."],
      ["🧠 Ensayo", "{Si no|Sino|sino|Condición negativa: «si no» (= en caso de que no).} actuamos ya, las consecuencias serán graves. Es preciso que los gobiernos {tomen|toman|subj} medidas."],
      ["🏛️ Historia", "El general firmó el tratado en 1821 {y murió|muriendo|gerundio|Acción posterior: «y murió», no gerundio.} dos años después, sin ver la independencia {consolidada|consolidado|genero}."],
      ["📬 Carta", "Nunca debí decirte lo que {dije|dijí|verbo|«Decir» es irregular: dije.}. {Si hubiera sabido|Si habría sabido|condicional|Condición pasada: «si hubiera sabido».} la verdad, habría actuado de otra forma."],
      ["🗞️ Columna", "{A pesar de que|A pesar que|queismo} prometieron cambios, {cuanto|cuánto|tilde|«Cuanto más…, menos…» no lleva tilde.} más lo pienso, menos me convence su plan."],
      ["💼 Negociación", "Firmaremos el acuerdo siempre y cuando {cumplan|cumplen|subj|«Siempre y cuando» pide subjuntivo.} los plazos; de lo contrario, {habrá|habrán|haber} consecuencias."],
    ]),
  },
  {
    id: "C2",
    name: "Maestro del misterio",
    emoji: "🎩",
    seconds: 170,
    notes: notes("c2", [
      ["🏛️ Discurso", "{Habida cuenta de que|Habida cuenta que|queismo|La locución es «habida cuenta de que».} la economía crece, es imprescindible que el gobierno {invierta|invierte|subj|«Es imprescindible que» pide subjuntivo.} en educación."],
      ["📰 Editorial", "No es que el ministro {mintiera|mintió|subj|«No es que» va con subjuntivo.}, {sino que|si no que|sino|Contraposición: «no…, sino que…».} omitió datos clave."],
      ["🔬 Artículo", "Los resultados, {cuyas|cuyos|relativo|«Cuyo» concuerda con lo que se posee: cuyas conclusiones.} conclusiones son provisionales, {deben|deben de|deber|Obligación: «deben» + infinitivo, sin «de».} revisarse con cautela."],
      ["⚖️ Sentencia", "El acusado salió del juzgado {y declaró|declarando|gerundio|Acción posterior: «y declaró», no gerundio.} a la prensa que {hubo|hubieron|haber} irregularidades."],
      ["📚 Reseña literaria", "La novela, {cuyo|cuya|relativo|«Cuyo» concuerda con «argumento» (masculino).} argumento es complejo, merece {sobre todo|sobretodo|ortografia|«Sobre todo» (especialmente) va separado.} una segunda lectura."],
      ["💼 Informe", "{Con base en|En base a|prep|Forma recomendada: «con base en» los datos.} los datos, convendría que la empresa {redujera|reduciría|subj|«Convendría que» pide imperfecto de subjuntivo.} costos."],
      ["🎙️ Entrevista", "Me consta {que|de que|dequeismo|«Me consta que», sin «de».} lo intentó; de {haberlo|haberle|pronombre|«Lo» es complemento directo (lo sabido): de haberlo sabido.} sabido antes, lo habría ayudado."],
      ["✉️ Carta formal", "Le agradecería que me {enviara|enviaría|subj|«Le agradecería que» pide imperfecto de subjuntivo.} el documento, {a fin de|a fin que|conector|La locución es «a fin de» + infinitivo.} agilizar el trámite."],
      ["🗞️ Crónica", "{A medida que|A medida de que|dequeismo|«A medida que», sin «de».} se acercaba la fecha, {más|mas|tilde|«Más» de cantidad lleva tilde.} nervioso estaba el equipo."],
      ["🧾 Acta", "Se {aprobaron|aprobó|numero|Con «se» y un sujeto en plural, el verbo va en plural: se aprobaron las propuestas.} las propuestas, {si bien|sí bien|tilde|«Si bien» (= aunque) no lleva tilde.} hubo votos en contra."],
      ["🎓 Conferencia", "El ponente insistió {en que|que|queismo|«Insistir en algo»: insistió en que.} la reforma era urgente, {aunque|aún que|ortografia|«Aunque» se escribe junto.} nadie le hizo caso."],
      ["📜 Ensayo final", "{Por más que|Por más de que|dequeismo|«Por más que», sin «de».} lo intenten, no podrán evitar que la verdad {salga|sale|subj|«Evitar que» pide subjuntivo.} a la luz."],
    ]),
  },
];

/** How a band's 17 levels are made: notes per case grow, time shrinks, and each level reads its own slice of the band's notes. */
const LEVELS_PER_BAND = 17;
const SLICE = 7;

export const DETECTIVE_LEVELS: DetectiveLevel[] = DETECTIVE_BANDS.flatMap((band, bandIndex) =>
  Array.from({ length: LEVELS_PER_BAND }, (_, i) => {
    const step = i / (LEVELS_PER_BAND - 1);
    const start = (i * 5) % band.notes.length;
    return {
      number: bandIndex * LEVELS_PER_BAND + i + 1,
      cefr: band.id,
      name: band.name,
      emoji: band.emoji,
      notesPerCase: i < 6 ? 3 : i < 12 ? 4 : 5,
      // More notes and less time: about 30 seconds per note at the start of a band, 22 at the end.
      seconds: Math.round((i < 6 ? 3 : i < 12 ? 4 : 5) * (band.seconds / 4) * (1 - step * 0.25)),
      notes: Array.from({ length: SLICE }, (_, k) => band.notes[(start + k) % band.notes.length]!),
    };
  }),
);


/** A piece of a note: plain text, or a mistake to find. */
export type NotePart =
  | { kind: "word"; text: string; index: number }
  | { kind: "space"; text: string }
  | { kind: "error"; right: string; wrong: string; tag: ErrorTag; why?: string; index: number };

const MISTAKE = /\{([^|}]+)\|([^|}]+)\|([^|}]+)(?:\|([^}]+))?\}/g;

/** Splits a note into words, spaces and mistakes (every word and mistake gets an index). */
export function parseNote(text: string): NotePart[] {
  const parts: NotePart[] = [];
  let index = 0;
  const pushPlain = (plain: string) => {
    for (const piece of plain.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) parts.push({ kind: "space", text: piece });
      else parts.push({ kind: "word", text: piece, index: index++ });
    }
  };
  let last = 0;
  for (const match of text.matchAll(MISTAKE)) {
    pushPlain(text.slice(last, match.index));
    parts.push({ kind: "error", right: match[1]!, wrong: match[2]!, tag: match[3] as ErrorTag, why: match[4], index: index++ });
    last = match.index + match[0].length;
  }
  pushPlain(text.slice(last));
  return parts;
}

export function noteErrors(text: string) {
  return parseNote(text).filter((part): part is Extract<NotePart, { kind: "error" }> => part.kind === "error");
}

/** A word that is only punctuation (or a number) can't be a mistake to tap. */
export function isTappable(word: string): boolean {
  return /\p{L}/u.test(word);
}

export function detectiveRecord(level: number): string {
  return `errors.level.${level}`;
}

export function detectiveStars(wrongTaps: number, hints: number, found: number, total: number): number {
  if (found < total) return 0;
  const slips = wrongTaps + hints;
  if (slips === 0) return 3;
  if (slips <= 2) return 2;
  return 1;
}
