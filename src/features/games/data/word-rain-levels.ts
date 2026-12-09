/*
 * "Lluvia de palabras": 102 levels from A1 to C2 (17 per CEFR band). Each
 * level has a topic and 10 words that appear in no other level. Written as "término=translation"
 * pairs separated by "|" to keep the list compact.
 */

import type { RainWord } from "@/features/games/data/word-rain";

export type RainCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type RainLevel = {
  number: number;
  cefr: RainCefr;
  emoji: string;
  topic: string;
  words: RainWord[];
  /** The number in saved results: the first 99 levels keep their old numbers, the newer ones follow (100+). */
  recordNumber: number;
};

/** `added`: a level added later (it gets a record number after the first 99). */
type Raw = [emoji: string, topic: string, words: string, added?: true];

const A1: Raw[] = [
  ["👋", "Saludos", "hola=hello|adiós=goodbye|gracias=thank you|por favor=please|buenos días=good morning|buenas noches=good night|perdón=sorry|sí=yes|no=no|de nada=you're welcome"],
  ["👪", "La familia", "la madre=mother|el padre=father|el hermano=brother|la hermana=sister|el hijo=son|la hija=daughter|el abuelo=grandfather|la abuela=grandmother|el tío=uncle|la tía=aunt"],
  ["🔢", "Los números", "uno=one|dos=two|tres=three|cuatro=four|cinco=five|seis=six|siete=seven|ocho=eight|nueve=nine|diez=ten"],
  ["🎨", "Los colores", "rojo=red|azul=blue|verde=green|amarillo=yellow|negro=black|blanco=white|morado=purple|rosado=pink|gris=gray|anaranjado=orange (color)"],
  ["🍎", "Las frutas", "la manzana=apple|el plátano=banana|la naranja=orange (fruit)|la fresa=strawberry|la uva=grape|la piña=pineapple|el mango=mango|la sandía=watermelon|el limón=lemon|la pera=pear"],
  ["🍞", "La comida", "el pan=bread|el arroz=rice|el huevo=egg|la leche=milk|el queso=cheese|la carne=meat|el pollo=chicken|el pescado=fish (food)|la sopa=soup|el agua=water"],
  ["🏠", "La casa", "la casa=house|la puerta=door|la ventana=window|la cocina=kitchen|el baño=bathroom|el dormitorio=bedroom|la mesa=table|la silla=chair|la cama=bed|el sofá=sofa"],
  ["🐶", "Los animales", "el perro=dog|el gato=cat|el pájaro=bird|el caballo=horse|la vaca=cow|el cerdo=pig|el pez=fish (animal)|el ratón=mouse|el conejo=rabbit|la gallina=hen"],
  ["👕", "La ropa", "la camisa=shirt|el pantalón=pants|el vestido=dress|la falda=skirt|los zapatos=shoes|el sombrero=hat|la chaqueta=jacket|los calcetines=socks|la gorra=cap|el suéter=sweater"],
  ["🧍", "El cuerpo", "la cabeza=head|la mano=hand|el pie=foot|el ojo=eye|la boca=mouth|la nariz=nose|la oreja=ear|el brazo=arm|la pierna=leg|el pelo=hair"],
  ["📅", "Los días", "lunes=Monday|martes=Tuesday|miércoles=Wednesday|jueves=Thursday|viernes=Friday|sábado=Saturday|domingo=Sunday|hoy=today|mañana=tomorrow|ayer=yesterday"],
  ["🏫", "La escuela", "la escuela=school|el maestro=teacher|el libro=book|el cuaderno=notebook|el lápiz=pencil|la mochila=backpack|la clase=class|el estudiante=student|la pizarra=board|el borrador=eraser"],
  ["🏃", "Verbos básicos", "comer=to eat|beber=to drink|dormir=to sleep|hablar=to speak|caminar=to walk|correr=to run|leer=to read|escribir=to write|vivir=to live|trabajar=to work"],
  ["🙂", "Cómo es", "grande=big|pequeño=small|alto=tall|bajo=short|bonito=pretty|feo=ugly|nuevo=new|viejo=old|feliz=happy|triste=sad"],
  ["🏙️", "La ciudad", "la ciudad=city|la calle=street|el parque=park|la tienda=store|el banco=bank|el hospital=hospital|la iglesia=church|el mercado=market|el hotel=hotel|el restaurante=restaurant"],
  ["☀️", "El clima", "el sol=sun|la lluvia=rain|el viento=wind|la nube=cloud|el calor=heat|el frío=cold|la nieve=snow|el cielo=sky|la luna=moon|la estrella=star"],
  ["🥤", "Bebidas y postres", "el jugo=juice|el café=coffee|el té=tea|el refresco=soda|la limonada=lemonade|el helado=ice cream|el pastel=cake|la galleta=cookie|el dulce=candy|el chocolate=chocolate", true],
];

const A2: Raw[] = [
  ["🚌", "El transporte", "el autobús=bus|el carro=car|el tren=train|el avión=airplane|la bicicleta=bicycle|el barco=boat|la moto=motorcycle|el taxi=taxi|la estación=station|el aeropuerto=airport"],
  ["💼", "Las profesiones", "el médico=doctor|la enfermera=nurse|el abogado=lawyer|el cocinero=cook|el policía=police officer|el bombero=firefighter|el ingeniero=engineer|el cartero=mail carrier|el piloto=pilot|el agricultor=farmer"],
  ["⏰", "La rutina", "despertarse=to wake up|levantarse=to get up|ducharse=to shower|vestirse=to get dressed|desayunar=to have breakfast|almorzar=to have lunch|cenar=to have dinner|acostarse=to go to bed|lavarse=to wash oneself|peinarse=to comb one's hair"],
  ["🥕", "Las verduras", "la zanahoria=carrot|la papa=potato|el tomate=tomato|la cebolla=onion|la lechuga=lettuce|el pepino=cucumber|el ajo=garlic|el maíz=corn|los frijoles=beans|el aguacate=avocado"],
  ["🛒", "De compras", "comprar=to buy|vender=to sell|pagar=to pay|el precio=price|barato=cheap|caro=expensive|el dinero=money|la tarjeta=card|el cambio=change (money)|la bolsa=bag"],
  ["🏖️", "Las vacaciones", "la playa=beach|la montaña=mountain|el lago=lake|el río=river|la maleta=suitcase|el pasaporte=passport|el boleto=ticket|viajar=to travel|la foto=photo|el mapa=map"],
  ["⚽", "Los deportes", "el fútbol=soccer|el baloncesto=basketball|nadar=to swim|la pelota=ball|el equipo=team|el partido=match|ganar=to win|perder=to lose|el gimnasio=gym|el jugador=player"],
  ["🎵", "El tiempo libre", "la música=music|bailar=to dance|cantar=to sing|la película=movie|el cine=movie theater|la fiesta=party|jugar=to play|pintar=to paint|la guitarra=guitar|el juego=game"],
  ["🍳", "En la cocina", "cocinar=to cook|el plato=plate|el vaso=glass|la taza=cup|el tenedor=fork|el cuchillo=knife|la cuchara=spoon|la olla=pot|el horno=oven|la nevera=fridge"],
  ["🏥", "La salud", "el dolor=pain|la fiebre=fever|la tos=cough|la medicina=medicine|la farmacia=pharmacy|enfermo=sick|sano=healthy|la receta=prescription|el dentista=dentist|la cita=appointment"],
  ["😊", "Las emociones", "contento=glad|enojado=angry|nervioso=nervous|cansado=tired|aburrido=bored|sorprendido=surprised|tranquilo=calm|preocupado=worried|asustado=scared|orgulloso=proud"],
  ["🗺️", "Las direcciones", "la izquierda=left|la derecha=right|derecho=straight ahead|cerca=near|lejos=far|la esquina=corner|el semáforo=traffic light|cruzar=to cross|girar=to turn|la cuadra=block"],
  ["🕰️", "El tiempo", "la hora=hour|el minuto=minute|la semana=week|el mes=month|el año=year|temprano=early|tarde=late|siempre=always|nunca=never|a veces=sometimes"],
  ["🛋️", "Objetos de la casa", "la lámpara=lamp|el espejo=mirror|la alfombra=rug|el reloj=clock|la llave=key|el armario=closet|la almohada=pillow|la toalla=towel|el jabón=soap|la escoba=broom"],
  ["🌳", "La naturaleza", "el árbol=tree|la flor=flower|el bosque=forest|la hoja=leaf|la piedra=stone|el mar=sea|la isla=island|el volcán=volcano|la selva=jungle|el campo=countryside"],
  ["📱", "La tecnología", "el teléfono=phone|la computadora=computer|la pantalla=screen|el mensaje=message|la contraseña=password|descargar=to download|enviar=to send|la aplicación=app|el correo electrónico=email|la red=network"],
  ["💬", "Conversar", "preguntar=to ask|responder=to answer|explicar=to explain|entender=to understand|repetir=to repeat|saber=to know (facts)|conocer=to know (people, places)|pensar=to think|creer=to believe|decir=to say"],
];

const B1: Raw[] = [
  ["🏢", "El trabajo", "la empresa=company|el jefe=boss|el sueldo=salary|la reunión=meeting|el horario=schedule|la entrevista=interview|el contrato=contract|el compañero=coworker|renunciar=to quit|contratar=to hire"],
  ["✈️", "Los viajes", "el equipaje=luggage|el vuelo=flight|la reserva=reservation|el alojamiento=lodging|la frontera=border|el turista=tourist|la aduana=customs|el destino=destination|el retraso=delay|despegar=to take off"],
  ["🏘️", "La vivienda", "el alquiler=rent|el vecino=neighbor|el edificio=building|el barrio=neighborhood|mudarse=to move (house)|el piso=floor (level)|el ascensor=elevator|el jardín=garden|el techo=roof|la pared=wall"],
  ["🧠", "La personalidad", "amable=kind|generoso=generous|tímido=shy|perezoso=lazy|trabajador=hardworking|sincero=honest|egoísta=selfish|paciente=patient|gracioso=funny|terco=stubborn"],
  ["🌎", "El medio ambiente", "el reciclaje=recycling|la basura=trash|la contaminación=pollution|el clima=climate|la energía=energy|desperdiciar=to waste|proteger=to protect|el planeta=planet|la sequía=drought|la tierra=earth, land"],
  ["📰", "Las noticias", "el periódico=newspaper|la noticia=piece of news|el periodista=journalist|el titular=headline|el artículo=article|la radio=radio|la televisión=television|informar=to report|el anuncio=ad|la revista=magazine"],
  ["💑", "Las relaciones", "el novio=boyfriend|la novia=girlfriend|casarse=to get married|la boda=wedding|el esposo=husband|la esposa=wife|divorciarse=to get divorced|la amistad=friendship|enamorarse=to fall in love|confiar=to trust"],
  ["🏦", "El dinero", "el ahorro=savings|la cuenta=account|el préstamo=loan|la deuda=debt|el cajero=ATM|el efectivo=cash|gastar=to spend|el impuesto=tax|la factura=bill|la moneda=coin"],
  ["🍽️", "En el restaurante", "el menú=menu|el mesero=waiter|la propina=tip|pedir=to order|el postre=dessert|la bebida=drink|el plato principal=main course|reservar=to book|la entrada=starter|picante=spicy"],
  ["🎓", "Los estudios", "la universidad=university|la carrera=degree (studies)|el examen=exam|aprobar=to pass (an exam)|reprobar=to fail (an exam)|la beca=scholarship|la nota=grade|estudiar=to study|el título=diploma|la tarea=homework"],
  ["🚗", "El carro", "el volante=steering wheel|la llanta=tire|el motor=engine|la gasolina=gasoline|el freno=brake|manejar=to drive|estacionar=to park|la licencia=driver's license|el tráfico=traffic|el choque=crash"],
  ["🎭", "La cultura", "el museo=museum|el teatro=theater|la obra=play (theater)|el concierto=concert|la exposición=exhibition|el escritor=writer|la novela=novel|el poema=poem|el artista=artist|la escultura=sculpture"],
  ["⏳", "Palabras para conectar", "sin embargo=however|además=besides|aunque=although|por eso=that's why|entonces=then|mientras=while|todavía=still|ya=already|quizás=maybe|de repente=suddenly"],
  ["🏛️", "El país", "el país=country|el gobierno=government|el presidente=president|la ley=law|votar=to vote|la elección=election|el ciudadano=citizen|la capital=capital city|la bandera=flag|el alcalde=mayor"],
  ["🔧", "Las herramientas", "el martillo=hammer|el clavo=nail|el tornillo=screw|la sierra=saw|la escalera=ladder|el cable=cable|arreglar=to fix|romper=to break|la caja=box|la cinta=tape"],
  ["💡", "Dar tu opinión", "opinar=to give an opinion|estar de acuerdo=to agree|la ventaja=advantage|la desventaja=disadvantage|la opinión=opinion|proponer=to propose|apoyar=to support|rechazar=to reject|la razón=reason|convencer=to convince"],
  ["🐾", "Animales salvajes", "el león=lion|el tigre=tiger|el elefante=elephant|el mono=monkey|la serpiente=snake|el oso=bear|la tortuga=turtle|la abeja=bee|la araña=spider|el águila=eagle"],
];

const B2: Raw[] = [
  ["💼", "Los negocios", "el cliente=client|el proveedor=supplier|la ganancia=profit|la pérdida=loss|el presupuesto=budget|la inversión=investment|la competencia=competition|negociar=to negotiate|el socio=business partner|la marca=brand"],
  ["⚖️", "La justicia", "el juez=judge|el juicio=trial|el delito=crime|la cárcel=prison|el testigo=witness|la multa=fine|acusar=to accuse|demandar=to sue|inocente=innocent|culpable=guilty"],
  ["🩺", "La medicina", "el síntoma=symptom|el diagnóstico=diagnosis|la vacuna=vaccine|la cirugía=surgery|el tratamiento=treatment|la herida=wound|el cirujano=surgeon|la alergia=allergy|contagioso=contagious|recuperarse=to recover"],
  ["🔬", "La ciencia", "el experimento=experiment|la investigación=research|el laboratorio=laboratory|la hipótesis=hypothesis|el resultado=result|la teoría=theory|el científico=scientist|descubrir=to discover|medir=to measure|el dato=piece of data"],
  ["🌋", "Los desastres", "el terremoto=earthquake|la inundación=flood|el huracán=hurricane|el incendio=fire (blaze)|la erupción=eruption|el derrumbe=landslide|la tormenta=storm|evacuar=to evacuate|el refugio=shelter|la víctima=victim"],
  ["🏭", "La economía", "la inflación=inflation|el desempleo=unemployment|la crisis=crisis|el crecimiento=growth|la exportación=export|la importación=import|la industria=industry|el consumo=consumption|la riqueza=wealth|la pobreza=poverty"],
  ["🗳️", "La política", "el diputado=congressman|la campaña=campaign|el debate=debate|la encuesta=poll|el candidato=candidate|la oposición=opposition|la democracia=democracy|la reforma=reform|el ministro=minister|la protesta=protest"],
  ["💻", "Internet", "el navegador=browser|el enlace=link|el archivo=file|el usuario=user|la seguridad=security|el virus=virus|actualizar=to update|la red social=social network|el seguidor=follower|compartir=to share"],
  ["🧳", "El turismo", "el itinerario=itinerary|la excursión=day trip|el guía=tour guide|el recorrido=route|el hospedaje=accommodation|el recuerdo=souvenir|las ruinas=ruins|el paisaje=landscape|la temporada=season|el crucero=cruise"],
  ["🏗️", "La construcción", "el cemento=cement|el ladrillo=brick|la viga=beam|el arquitecto=architect|el plano=blueprint|la grúa=crane|el andamio=scaffolding|la excavadora=excavator|el albañil=bricklayer|el cimiento=foundation"],
  ["🎬", "El cine", "el guion=script|el director=director|el actor=actor|la escena=scene|el estreno=premiere|la taquilla=box office|el doblaje=dubbing|los subtítulos=subtitles|la trama=plot|el reparto=cast"],
  ["🧘", "El bienestar", "el estrés=stress|la ansiedad=anxiety|relajarse=to relax|el descanso=rest|la meditación=meditation|el hábito=habit|la dieta=diet|el equilibrio=balance|la autoestima=self-esteem|el sueño=sleep, dream"],
  ["🗣️", "Verbos para comunicar", "afirmar=to state|negar=to deny|sugerir=to suggest|advertir=to warn|quejarse=to complain|insistir=to insist|admitir=to admit|aclarar=to clarify|mencionar=to mention|discutir=to argue"],
  ["🌾", "El campo", "la cosecha=harvest|sembrar=to sow|el cultivo=crop|el riego=irrigation|la semilla=seed|el abono=fertilizer|el ganado=livestock|la finca=farm|el tractor=tractor|la plaga=pest"],
  ["🧾", "Los trámites", "el formulario=form|la solicitud=application|el requisito=requirement|firmar=to sign|el sello=stamp|el plazo=deadline|el trámite=procedure|la oficina=office|renovar=to renew|el documento=document"],
  ["🎨", "El arte", "el pincel=paintbrush|el lienzo=canvas|el retrato=portrait|la acuarela=watercolor|el mural=mural|la galería=gallery|la obra maestra=masterpiece|el boceto=sketch|el estilo=style|la técnica=technique"],
  ["🔄", "Los cambios", "mejorar=to improve|empeorar=to get worse|aumentar=to increase|disminuir=to decrease|desarrollar=to develop|transformar=to transform|adaptarse=to adapt|evitar=to avoid|lograr=to achieve|superar=to overcome"],
];

const C1: Raw[] = [
  ["📚", "Lenguaje académico", "el análisis=analysis|la síntesis=synthesis|el enfoque=approach|el marco=framework|la premisa=premise|la conclusión=conclusion|el argumento=argument|la evidencia=evidence|plantear=to raise (an issue)|sostener=to maintain (an idea)"],
  ["🕊️", "Valores", "la libertad=freedom|la justicia=justice|la igualdad=equality|la dignidad=dignity|la ética=ethics|la responsabilidad=responsibility|el compromiso=commitment|la solidaridad=solidarity|el respeto=respect|la tolerancia=tolerance"],
  ["🧩", "Matices", "sutil=subtle|ambiguo=ambiguous|evidente=obvious|minucioso=thorough|ajeno=someone else's|inherente=inherent|imprescindible=essential|efímero=short-lived|polémico=controversial|ineludible=unavoidable"],
  ["📊", "La gestión", "liderar=to lead|delegar=to delegate|gestionar=to manage|el rendimiento=performance|la eficiencia=efficiency|el objetivo=goal|la estrategia=strategy|la meta=target|la plantilla=staff|el despido=dismissal"],
  ["🏛️", "Las instituciones", "el parlamento=parliament|el senado=senate|la constitución=constitution|el tribunal=court|el decreto=decree|la soberanía=sovereignty|el ministerio=ministry|la embajada=embassy|el tratado=treaty|la cumbre=summit"],
  ["💰", "Las finanzas", "las acciones=shares|la divisa=foreign currency|el interés=interest|la hipoteca=mortgage|el patrimonio=assets|la quiebra=bankruptcy|el accionista=shareholder|la rentabilidad=profitability|la tasa=rate|el déficit=deficit"],
  ["🧠", "La mente", "la memoria=memory|la conciencia=consciousness|el pensamiento=thought|la percepción=perception|el prejuicio=prejudice|la intuición=intuition|el razonamiento=reasoning|la creencia=belief|el inconsciente=the unconscious|la voluntad=will"],
  ["🌐", "La sociedad", "la globalización=globalization|la migración=migration|la desigualdad=inequality|la diversidad=diversity|la integración=integration|el bienestar=well-being|la vivienda=housing|la marginación=marginalization|la urbanización=urbanization|el envejecimiento=aging"],
  ["🔎", "Verbos para pensar", "analizar=to analyze|cuestionar=to question|evaluar=to evaluate|matizar=to qualify (a statement)|refutar=to refute|corroborar=to corroborate|deducir=to deduce|inferir=to infer|abordar=to tackle|vincular=to link"],
  ["📝", "La escritura", "el párrafo=paragraph|el esbozo=outline|la referencia=reference|el resumen=summary|el ensayo=essay|la tesis=thesis|la bibliografía=bibliography|el índice=table of contents|el prólogo=prologue|la redacción=writing"],
  ["🗻", "La geografía", "la cordillera=mountain range|el altiplano=high plateau|la llanura=plain|el desierto=desert|el litoral=coastline|la península=peninsula|el archipiélago=archipelago|el glaciar=glacier|la cuenca=basin|el estrecho=strait"],
  ["🧪", "La salud pública", "la epidemia=epidemic|la pandemia=pandemic|la cuarentena=quarantine|el brote=outbreak|la prevención=prevention|la higiene=hygiene|el contagio=contagion|la inmunidad=immunity|la mortalidad=mortality|la natalidad=birth rate"],
  ["🗞️", "Los medios", "la prensa=the press|la censura=censorship|la propaganda=propaganda|el sesgo=bias|la fuente=source|la difusión=spread|el bulo=hoax|el reportaje=feature story|la audiencia=audience|la cobertura=coverage"],
  ["💔", "Sentimientos complejos", "la nostalgia=nostalgia|el rencor=resentment|la envidia=envy|la culpa=guilt|el remordimiento=remorse|la gratitud=gratitude|la melancolía=melancholy|el desprecio=contempt|la ternura=tenderness|el anhelo=longing"],
  ["🏞️", "Recursos naturales", "el yacimiento=deposit (mineral)|la minería=mining|el petróleo=oil|el carbón=coal|la deforestación=deforestation|la biodiversidad=biodiversity|el ecosistema=ecosystem|la especie=species|la extinción=extinction|renovable=renewable"],
  ["🔗", "Conectores formales", "no obstante=nevertheless|por consiguiente=consequently|asimismo=likewise|en cambio=on the other hand|por ende=therefore|a pesar de=despite|dado que=given that|siempre que=as long as|puesto que=since|en definitiva=in short"],
  ["🔭", "El espacio", "la galaxia=galaxy|el telescopio=telescope|el cometa=comet|el asteroide=asteroid|el satélite=satellite|la constelación=constellation|el eclipse=eclipse|la vía láctea=Milky Way|el astronauta=astronaut|la nave espacial=spaceship", true],
];

const C2: Raw[] = [
  ["🦉", "Palabras cultas", "el paradigma=paradigm|la dicotomía=dichotomy|la falacia=fallacy|el axioma=axiom|la paradoja=paradox|el eufemismo=euphemism|la quimera=pipe dream|el escepticismo=skepticism|la entelequia=figment|la idiosincrasia=idiosyncrasy"],
  ["✍️", "Describir con precisión", "perspicaz=insightful|elocuente=eloquent|ecuánime=even-tempered|mordaz=scathing|pusilánime=cowardly|locuaz=talkative|taciturno=taciturn|altruista=altruistic|displicente=indifferent|ufano=smug"],
  ["🎯", "Verbos precisos", "dilucidar=to elucidate|soslayar=to sidestep|menoscabar=to undermine|subsanar=to remedy|propiciar=to foster|acatar=to comply with|eludir=to elude|esgrimir=to wield (an argument)|atenuar=to mitigate|vaticinar=to predict"],
  ["📜", "El derecho", "la jurisprudencia=case law|el litigio=litigation|la cláusula=clause|el fallo=ruling|la apelación=appeal|el fiscal=prosecutor|la fianza=bail|el peritaje=expert report|la prescripción=statute of limitations|el veredicto=verdict"],
  ["🇬🇹", "Hablar como chapín", "la chamba=job (slang)|chilero=cool (Guatemala)|el cuate=buddy|el pisto=money (Guatemala)|la onda=vibe|el patojo=kid (Guatemala)|chapín=Guatemalan|el chisme=gossip|la goma=hangover (Guatemala)|el relajo=fuss, mess"],
  ["🗯️", "Expresiones", "meter la pata=to put your foot in it|tomar el pelo=to pull someone's leg|echar de menos=to miss (someone)|ponerse las pilas=to get going|pasarlo bomba=to have a blast|caer gordo=to be disliked|echar una mano=to lend a hand|darse cuenta=to realize|llevarse bien=to get along|tener chispa=to be witty"],
  ["🏺", "La historia", "el virreinato=viceroyalty|la conquista=conquest|la independencia=independence|el imperio=empire|la colonia=colony|la dinastía=dynasty|el feudalismo=feudalism|la revolución=revolution|el caudillo=strongman leader|la hegemonía=hegemony"],
  ["🧬", "Ciencia avanzada", "el genoma=genome|la célula=cell|la molécula=molecule|la neurona=neuron|la gravedad=gravity|la órbita=orbit|el átomo=atom|la mutación=mutation|la fotosíntesis=photosynthesis|el algoritmo=algorithm"],
  ["📖", "La literatura", "la metáfora=metaphor|la ironía=irony|el narrador=narrator|el verso=line of verse|la estrofa=stanza|la rima=rhyme|el soneto=sonnet|el protagonista=main character|el desenlace=ending (of a story)|la hipérbole=hyperbole"],
  ["🤔", "La filosofía", "la ontología=ontology|la epistemología=epistemology|el existencialismo=existentialism|la dialéctica=dialectic|el nihilismo=nihilism|el determinismo=determinism|la metafísica=metaphysics|el empirismo=empiricism|la lógica=logic|la moral=morality"],
  ["🌫️", "Sustantivos poco comunes", "el atisbo=glimpse|el desasosiego=unease|la vorágine=whirlwind|el ápice=tiny bit|la penumbra=half-light|el resquicio=crack, loophole|la desidia=apathy|el sosiego=calm|la algarabía=uproar|el ademán=gesture"],
  ["📉", "Economía avanzada", "la deflación=deflation|el arancel=tariff|el subsidio=subsidy|la recesión=recession|la devaluación=devaluation|el monopolio=monopoly|la especulación=speculation|el superávit=surplus|la liquidez=liquidity|la privatización=privatization"],
  ["🌀", "Verbos cultos", "aquilatar=to assess carefully|desdeñar=to disdain|enaltecer=to exalt|escatimar=to skimp on|ensimismarse=to become lost in thought|amedrentar=to intimidate|apaciguar=to appease|sopesar=to weigh up|increpar=to rebuke|zanjar=to settle (an issue)"],
  ["🖋️", "Adjetivos cultos", "inefable=ineffable|inexorable=relentless|prolijo=long-winded|recóndito=hidden|soez=vulgar|lóbrego=gloomy|impertérrito=undaunted|procaz=insolent|inocuo=harmless|fehaciente=reliable (proof)"],
  ["🪅", "Cultura guatemalteca", "el mestizaje=cultural mixing|el sincretismo=syncretism|la cofradía=religious brotherhood|el aserrín=sawdust|el barrilete=giant kite|la marimba=marimba|el huipil=embroidered Mayan blouse|el corte=Mayan wrap skirt|la procesión=procession|el tamal=tamale"],
  ["🪶", "Adjetivos y verbos selectos", "baladí=trivial|denostar=to revile|acuciante=pressing|soliviantar=to stir up|zaherir=to mock|perentorio=urgent|exiguo=meager|acérrimo=staunch|timorato=timid|taimado=sly", true],
  ["🏆", "El gran final", "la serendipia=serendipity|el ostracismo=ostracism|la panacea=cure-all|la utopía=utopia|el epítome=epitome|la vehemencia=vehemence|la magnanimidad=magnanimity|la elucubración=musing|la verborrea=verbosity|el colofón=finishing touch"],
];

const BANDS: [RainCefr, Raw[]][] = [
  ["A1", A1],
  ["A2", A2],
  ["B1", B1],
  ["B2", B2],
  ["C1", C1],
  ["C2", C2],
];

let kept = 0;
let added = 99;
export const RAIN_LEVELS: RainLevel[] = BANDS.flatMap(([cefr, raws]) => raws.map((raw) => ({ cefr, raw }))).map(({ cefr, raw: [emoji, topic, list, isNew] }, index) => ({
  number: index + 1,
  recordNumber: isNew ? (added += 1) : (kept += 1),
  cefr,
  emoji,
  topic,
  words: list.split("|").map((pair) => {
    const [term, translation] = pair.split("=");
    return { term: term!.trim(), translation: translation!.trim() };
  }),
}));

export const RAIN_CEFR: RainCefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** The saved-result key of a level (by its place in the list; old levels keep their old keys). */
export const rainLevelRecord = (number: number) => `word-rain.level.${RAIN_LEVELS[number - 1]?.recordNumber ?? number}`;

/** Levels get a little faster as they go up (1 → the last one). */
export function rainLevelPace(number: number) {
  const step = (number - 1) / (RAIN_LEVELS.length - 1);
  return { fall: 30 + step * 34, every: 2500 - step * 1000 };
}

/** Stars for a finished level: one per life left. */
export const rainLevelStars = (lives: number) => Math.max(1, Math.min(3, lives));
