/*
 * Grammar duels for "Conjugación en combate" (besides verbs): plural, singular,
 * feminine, articles, adjective agreement, diminutives, -mente adverbs and
 * -ísimo superlatives. Every answer is listed by hand; "|" separates other
 * forms that are also right.
 */

export const GRAMMAR_TOPICS = ["plural", "singular", "feminine", "article", "agreement", "diminutive", "adverb", "superlative"] as const;
export type GrammarTopic = (typeof GRAMMAR_TOPICS)[number];
/** 1 = A1, 2 = A2/B1, 3 = B2/C1, 4 = C2. */
export type Tier = 1 | 2 | 3 | 4;

export type GrammarItem = {
  key: string;
  /** The line with the gap, e.g. "el lápiz → ___". */
  prompt: string;
  /** Word in bold under the prompt and its meaning. */
  hintWord: string;
  hintMeaning: string;
  /** Main answer first. */
  answers: string[];
};

const lines = (text: string) =>
  text
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("="));

/* ------------------------------------------------------------- the words */

/** singular=plural=meaning */
const PLURALS: Record<Tier, string> = {
  1: `
    el libro=los libros=book
    la casa=las casas=house
    el gato=los gatos=cat
    la mesa=las mesas=table
    el coche=los coches=car
    la silla=las sillas=chair
    el perro=los perros=dog
    la ventana=las ventanas=window
    el niño=los niños=boy / child
    la manzana=las manzanas=apple
    el amigo=los amigos=friend
    la puerta=las puertas=door
    el zapato=los zapatos=shoe
    la camisa=las camisas=shirt
    la calle=las calles=street
    el estudiante=los estudiantes=student
    la noche=las noches=night
    el café=los cafés=coffee
  `,
  2: `
    el papel=los papeles=paper
    el reloj=los relojes=watch / clock
    la ciudad=las ciudades=city
    el árbol=los árboles=tree
    la flor=las flores=flower
    el lápiz=los lápices=pencil
    la luz=las luces=light
    el pez=los peces=fish
    la voz=las voces=voice
    el autobús=los autobuses=bus
    el camión=los camiones=truck
    la canción=las canciones=song
    el ratón=los ratones=mouse
    el mes=los meses=month
    el país=los países=country
    el inglés=los ingleses=Englishman
    el joven=los jóvenes=young man
    el examen=los exámenes=exam
    la imagen=las imágenes=image
    el jardín=los jardines=garden
    el color=los colores=color
    la vez=las veces=time (occasion)
  `,
  3: `
    el lunes=los lunes=Monday
    la crisis=las crisis=crisis
    el paraguas=los paraguas=umbrella
    el sofá=los sofás=sofa
    el menú=los menús=menu
    el champú=los champús=shampoo
    el análisis=los análisis=analysis
    la tesis=las tesis=thesis
    el cumpleaños=los cumpleaños=birthday
    el sacapuntas=los sacapuntas=pencil sharpener
    el virus=los virus=virus
    el abrelatas=los abrelatas=can opener
    el rey=los reyes=king
    la ley=las leyes=law
    el buey=los bueyes=ox
    la mamá=las mamás=mom
  `,
  4: `
    el carácter=los caracteres=character
    el régimen=los regímenes=regime / diet
    el espécimen=los especímenes=specimen
    el rubí=los rubíes|los rubís=ruby
    el hindú=los hindúes|los hindús=Hindu
    el bambú=los bambúes|los bambús=bamboo
    el club=los clubes|los clubs=club
    el álbum=los álbumes=album
    el tórax=los tórax=thorax
    el récord=los récords=record
    el esquí=los esquís|los esquíes=ski
    el jersey=los jerséis=sweater
    el espray=los espráis=spray
    el currículum=los currículums=CV
    el déficit=los déficits=deficit
    el cráter=los cráteres=crater
  `,
};

/** masculine=feminine=meaning */
const FEMININES: Record<Tier, string> = {
  1: `
    el niño=la niña=child
    el chico=la chica=boy / girl
    el hermano=la hermana=brother / sister
    el amigo=la amiga=friend
    el abuelo=la abuela=grandparent
    el tío=la tía=uncle / aunt
    el gato=la gata=cat
    el profesor=la profesora=teacher
    el doctor=la doctora=doctor
    el señor=la señora=sir / madam
    el hijo=la hija=son / daughter
    el vecino=la vecina=neighbor
  `,
  2: `
    el estudiante=la estudiante=student
    el cantante=la cantante=singer
    el periodista=la periodista=journalist
    el turista=la turista=tourist
    el pianista=la pianista=pianist
    el joven=la joven=young person
    el francés=la francesa=French person
    el alemán=la alemana=German person
    el japonés=la japonesa=Japanese person
    el león=la leona=lion / lioness
    el dentista=la dentista=dentist
    el director=la directora=director
    el bailarín=la bailarina=dancer
    el campeón=la campeona=champion
  `,
  3: `
    el actor=la actriz=actor / actress
    el rey=la reina=king / queen
    el príncipe=la princesa=prince / princess
    el padre=la madre=father / mother
    el caballo=la yegua=horse / mare
    el toro=la vaca=bull / cow
    el gallo=la gallina=rooster / hen
    el héroe=la heroína=hero / heroine
    el alcalde=la alcaldesa=mayor
    el padrino=la madrina=godfather / godmother
    el yerno=la nuera=son-in-law / daughter-in-law
    el tigre=la tigresa|la tigre=tiger / tigress
  `,
  4: `
    el emperador=la emperatriz=emperor / empress
    el duque=la duquesa=duke / duchess
    el conde=la condesa=count / countess
    el barón=la baronesa=baron / baroness
    el sacerdote=la sacerdotisa=priest / priestess
    el poeta=la poetisa|la poeta=poet
    el carnero=la oveja=ram / ewe
    el zar=la zarina=tsar / tsarina
    el macho=la hembra=male / female
    el padrastro=la madrastra=stepfather / stepmother
    el marqués=la marquesa=marquis / marchioness
    el jabalí=la jabalina=wild boar
  `,
};

/** noun=article=meaning */
const ARTICLES: Record<Tier, string> = {
  1: `
    casa=la=house
    libro=el=book
    mesa=la=table
    perro=el=dog
    ventana=la=window
    coche=el=car
    leche=la=milk
    noche=la=night
    café=el=coffee
    calle=la=street
    lápiz=el=pencil
    flor=la=flower
    hermano=el=brother
    silla=la=chair
    pan=el=bread
    playa=la=beach
  `,
  2: `
    problema=el=problem
    mapa=el=map
    día=el=day
    idioma=el=language
    planeta=el=planet
    sofá=el=sofa
    mano=la=hand
    foto=la=photo
    moto=la=motorbike
    radio=la=radio
    tema=el=topic
    clase=la=class
    nube=la=cloud
    gente=la=people
    corazón=el=heart
    canción=la=song
    ciudad=la=city
    verdad=la=truth
    árbol=el=tree
    piel=la=skin
  `,
  3: `
    sistema=el=system
    clima=el=climate
    programa=el=program
    poema=el=poem
    diploma=el=diploma
    síntoma=el=symptom
    sal=la=salt
    miel=la=honey
    puente=el=bridge
    fuente=la=fountain / source
    diente=el=tooth
    serpiente=la=snake
    aceite=el=oil
    llave=la=key
    red=la=net / network
    sed=la=thirst
    césped=el=lawn
    tribu=la=tribe
    pijama=el=pajamas
    sartén=la=frying pan
  `,
  4: `
    agua=el=water
    águila=el=eagle
    hacha=el=axe
    aula=el=classroom
    alma=el=soul
    arma=el=weapon
    hada=el=fairy
    área=el=area
    hambre=el=hunger
    ave=el=bird
    arena=la=sand
    almohada=la=pillow
    dilema=el=dilemma
    enigma=el=enigma
    esquema=el=outline
    crucigrama=el=crossword
    tranvía=el=tram
    catedral=la=cathedral
  `,
};

/** masc. sing.|fem. sing.|masc. pl.|fem. pl.=meaning=kind (p people, t things, a any) */
const ADJECTIVES: Record<1 | 2 | 3, string> = {
  1: `
    blanco|blanca|blancos|blancas=white=t
    pequeño|pequeña|pequeños|pequeñas=small=a
    bonito|bonita|bonitos|bonitas=pretty=a
    nuevo|nueva|nuevos|nuevas=new=t
    rojo|roja|rojos|rojas=red=t
    grande|grande|grandes|grandes=big=a
    viejo|vieja|viejos|viejas=old=a
    barato|barata|baratos|baratas=cheap=t
    caro|cara|caros|caras=expensive=t
    limpio|limpia|limpios|limpias=clean=t
    alto|alta|altos|altas=tall=p
    simpático|simpática|simpáticos|simpáticas=nice=p
    cansado|cansada|cansados|cansadas=tired=p
    contento|contenta|contentos|contentas=happy=p
    inteligente|inteligente|inteligentes|inteligentes=intelligent=p
  `,
  2: `
    azul|azul|azules|azules=blue=t
    verde|verde|verdes|verdes=green=t
    gris|gris|grises|grises=gray=t
    difícil|difícil|difíciles|difíciles=difficult=t
    fácil|fácil|fáciles|fáciles=easy=t
    útil|útil|útiles|útiles=useful=t
    especial|especial|especiales|especiales=special=a
    feliz|feliz|felices|felices=happy=p
    trabajador|trabajadora|trabajadores|trabajadoras=hard-working=p
    hablador|habladora|habladores|habladoras=talkative=p
    español|española|españoles|españolas=Spanish=a
    inglés|inglesa|ingleses|inglesas=English=a
    francés|francesa|franceses|francesas=French=a
    alemán|alemana|alemanes|alemanas=German=a
    joven|joven|jóvenes|jóvenes=young=p
    cortés|cortés|corteses|corteses=polite=p
    optimista|optimista|optimistas|optimistas=optimistic=p
    capaz|capaz|capaces|capaces=capable=p
  `,
  3: `
    frío|fría|fríos|frías=cold=t
    limpio|limpia|limpios|limpias=clean=t
    pequeño|pequeña|pequeños|pequeñas=small=t
    antiguo|antigua|antiguos|antiguas=ancient=t
    largo|larga|largos|largas=long=t
    moderno|moderna|modernos|modernas=modern=t
    oscuro|oscura|oscuros|oscuras=dark=t
    complicado|complicada|complicados|complicadas=complicated=t
    extraño|extraña|extraños|extrañas=strange=t
    tranquilo|tranquila|tranquilos|tranquilas=calm=t
  `,
};

/** noun phrase=gender number=meaning=kind */
const AGREEMENT_NOUNS: Record<1 | 2 | 3, string> = {
  1: `
    la casa=fs=house=t
    el libro=ms=book=t
    los coches=mp=cars=t
    las mesas=fp=tables=t
    la camisa=fs=shirt=t
    los zapatos=mp=shoes=t
    las flores=fp=flowers=t
    el chico=ms=boy=p
    la niña=fs=girl=p
    los profesores=mp=teachers=p
    las amigas=fp=friends=p
    el abuelo=ms=grandfather=p
  `,
  2: `
    el coche=ms=car=t
    las ventanas=fp=windows=t
    los libros=mp=books=t
    la mesa=fs=table=t
    las palabras=fp=words=t
    el vecino=ms=neighbor=p
    las doctoras=fp=doctors=p
    los estudiantes=mp=students=p
    la directora=fs=director=p
    los chicos=mp=boys=p
    la profesora=fs=teacher=p
  `,
  3: `
    el agua=fs=water=t
    el aula=fs=classroom=t
    el hacha=fs=axe=t
    el área=fs=area=t
    el problema=ms=problem=t
    el mapa=ms=map=t
    el día=ms=day=t
    el idioma=ms=language=t
    el sistema=ms=system=t
    la mano=fs=hand=t
    la foto=fs=photo=t
    la moto=fs=motorbike=t
    las manos=fp=hands=t
    los temas=mp=topics=t
    las aguas=fp=waters=t
    los programas=mp=programs=t
  `,
};

/** word=diminutive=meaning */
const DIMINUTIVES = `
  la casa=la casita=house
  el perro=el perrito=dog
  el gato=el gatito=cat
  el libro=el librito=book
  la mesa=la mesita=table
  el árbol=el arbolito=tree
  la flor=la florecita=flower
  el pan=el pancito|el panecito=bread
  el café=el cafecito=coffee
  el pez=el pececito=fish
  la mano=la manita|la manito=hand
  el coche=el cochecito=car
  la taza=la tacita=cup
  el amigo=el amiguito=friend
  el lápiz=el lapicito=pencil
  la abuela=la abuelita=grandmother
  el pájaro=el pajarito=bird
  la boca=la boquita=mouth
  el lago=el laguito=lake
  la luz=la lucecita=light
  el chico=el chiquito=boy
  la cama=la camita=bed
  el hermano=el hermanito=brother
  la mamá=la mamita|la mamaíta=mom
`;

/** adjective=adverb=meaning */
const ADVERBS = `
  rápido=rápidamente=quick
  fácil=fácilmente=easy
  lento=lentamente=slow
  claro=claramente=clear
  tranquilo=tranquilamente=calm
  feliz=felizmente=happy
  general=generalmente=general
  cortés=cortésmente=polite
  amable=amablemente=kind
  último=últimamente=last / lately
  reciente=recientemente=recent
  cuidadoso=cuidadosamente=careful
  sincero=sinceramente=sincere
  total=totalmente=total
  práctico=prácticamente=practical
  inmediato=inmediatamente=immediate
  actual=actualmente=current
  evidente=evidentemente=evident
  difícil=difícilmente=difficult
  frecuente=frecuentemente=frequent
  verdadero=verdaderamente=true / real
  alegre=alegremente=cheerful
`;

/** adjective=superlative=meaning */
const SUPERLATIVES: Record<3 | 4, string> = {
  3: `
    rápido=rapidísimo=fast
    rico=riquísimo=tasty / rich
    largo=larguísimo=long
    feliz=felicísimo=happy
    amable=amabilísimo=kind
    fácil=facilísimo=easy
    difícil=dificilísimo=difficult
    cansado=cansadísimo=tired
    bueno=buenísimo|bonísimo=good
    malo=malísimo=bad
    grande=grandísimo=big
    caro=carísimo=expensive
    poco=poquísimo=little
    joven=jovencísimo=young
    simpático=simpatiquísimo=nice
    limpio=limpísimo=clean
  `,
  4: `
    antiguo=antiquísimo|antigüísimo=ancient
    fuerte=fortísimo|fuertísimo=strong
    nuevo=novísimo|nuevísimo=new
    cierto=certísimo|ciertísimo=certain
    pobre=paupérrimo|pobrísimo=poor
    célebre=celebérrimo=famous
    libre=libérrimo=free
    mísero=misérrimo=miserable
    frío=friísimo|frísimo=cold
    amigo=amicísimo|amiguísimo=friendly
    sabio=sapientísimo=wise
    íntegro=integérrimo|integrísimo=upright
    áspero=aspérrimo|asperísimo=rough
    noble=nobilísimo=noble
    sagrado=sacratísimo=sacred
    fiel=fidelísimo=faithful
  `,
};

/* --------------------------------------------------------- the questions */

/** "los lápices" is also right without the article: "lápices". */
function withBare(forms: string[]): string[] {
  const bare = forms.map((form) => form.replace(/^(el|la|los|las) /, ""));
  return [...new Set([...forms, ...bare])];
}

function pairs(text: string, topic: string, makePrompt: (from: string) => string, reverse = false): GrammarItem[] {
  return lines(text).map(([left, right, meaning]) => {
    const from = reverse ? right!.split("|")[0]! : left!;
    const to = reverse ? [left!] : right!.split("|");
    const bareWord = left!.replace(/^(el|la|los|las) /, "");
    return { key: `${topic}:${from}`, prompt: makePrompt(from), hintWord: bareWord, hintMeaning: meaning!, answers: withBare(to) };
  });
}

function agreementItems(tier: 1 | 2 | 3): GrammarItem[] {
  const items: GrammarItem[] = [];
  const index = { ms: 0, fs: 1, mp: 2, fp: 3 } as const;
  for (const [phrase, gn, , nounKind] of lines(AGREEMENT_NOUNS[tier])) {
    for (const [forms, meaning, adjKind] of lines(ADJECTIVES[tier])) {
      if (adjKind !== "a" && adjKind !== nounKind) continue;
      const list = forms!.split("|");
      const answer = list[index[gn as keyof typeof index]]!;
      items.push({ key: `agreement:${phrase}:${list[0]}`, prompt: `${phrase} ___`, hintWord: `(${list[0]})`, hintMeaning: meaning!, answers: [answer] });
    }
  }
  return items;
}

const cache = new Map<string, GrammarItem[]>();

/** Every question of a topic at a tier (the items of easier tiers are not repeated). */
export function grammarItems(topic: GrammarTopic, tier: Tier): GrammarItem[] {
  const id = `${topic}:${tier}`;
  const cached = cache.get(id);
  if (cached) return cached;
  let items: GrammarItem[];
  switch (topic) {
    case "plural":
      items = pairs(PLURALS[tier], topic, (from) => `${from} → ___`);
      break;
    case "singular":
      items = pairs(PLURALS[tier], topic, (from) => `${from} → ___`, true);
      break;
    case "feminine":
      items = pairs(FEMININES[tier], topic, (from) => `${from} → ___`);
      break;
    case "article":
      items = lines(ARTICLES[tier]).map(([noun, article, meaning]) => ({
        key: `article:${noun}`,
        prompt: `___ ${noun}`,
        hintWord: noun!,
        hintMeaning: meaning!,
        answers: [article!],
      }));
      break;
    case "agreement":
      items = agreementItems(Math.min(tier, 3) as 1 | 2 | 3);
      break;
    case "diminutive":
      items = pairs(DIMINUTIVES, topic, (from) => `${from} → ___`);
      break;
    case "adverb":
      items = pairs(ADVERBS, topic, (from) => `${from} → ___`);
      break;
    case "superlative":
      items = pairs(SUPERLATIVES[tier >= 4 ? 4 : 3], topic, (from) => `${from} → ___`);
      break;
  }
  cache.set(id, items);
  return items;
}

/** A short Spanish instruction shown above the prompt. */
export const GRAMMAR_CUES: Record<GrammarTopic, string> = {
  plural: "Escribe el plural",
  singular: "Escribe el singular",
  feminine: "Escribe el femenino",
  article: "¿«el» o «la»?",
  agreement: "Concuerda el adjetivo",
  diminutive: "Escribe el diminutivo (-ito / -ita)",
  adverb: "Forma el adverbio en -mente",
  superlative: "Superlativo en -ísimo (muy…)",
};

export const GRAMMAR_EXAMPLES: Record<GrammarTopic, string> = {
  plural: "el lápiz → los lápices",
  singular: "las canciones → la canción",
  feminine: "el actor → la actriz",
  article: "el problema · la mano",
  agreement: "las casas blancas",
  diminutive: "la casa → la casita",
  adverb: "fácil → fácilmente",
  superlative: "rico → riquísimo",
};

export const GRAMMAR_COLORS: Record<GrammarTopic, { color: string; accent: string }> = {
  plural: { color: "#ffb347", accent: "#c27a15" },
  singular: { color: "#9ad0f5", accent: "#4f8fbd" },
  feminine: { color: "#f7a1c4", accent: "#c25b86" },
  article: { color: "#c3e88d", accent: "#78a33a" },
  agreement: { color: "#ffd166", accent: "#c79a1e" },
  diminutive: { color: "#b5ead7", accent: "#5fa889" },
  adverb: { color: "#c7a6f2", accent: "#8a63c2" },
  superlative: { color: "#ff9f80", accent: "#c95d3c" },
};

