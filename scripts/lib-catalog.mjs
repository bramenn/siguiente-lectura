// Utilidades compartidas para construir el catálogo curado.

export const C_MEAN = 3.8;       // media global asumida (escala 5)
export const MIN_VOTES = 25;     // mínimo de votos para ponderar
export const MIN_SCORE = 6.3;    // nota mínima 1-10 (con margen sobre 6.0)

export function weightedScore(d) {
  const v = d.ratings_count || 0;
  const R = d.ratings_average || 0;
  const w = (v / (v + MIN_VOTES)) * R + (MIN_VOTES / (v + MIN_VOTES)) * C_MEAN;
  return Math.round(Math.min(10, Math.max(1, w * 2)) * 10) / 10;
}

export const normalize = (s) =>
  (s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9ñçü ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// --- Filtros ---------------------------------------------------------------

export const GUIDE_RE = /\b(summary|summaries|study guide|sparknotes|cliffsnotes|analysis|analyses|workbook|quiz|trivia|companion|reading guide|resumen|resúmenes|guía de lectura|guia de lectura|guía de estudio|análisis|analisis|book review|quicklet|shmoop|instaread|activity book|coloring book|sticker book|word search|sudoku|crossword|notebook|planner|little golden book|little people big dreams)\b/i;
export const BAD_AUTHOR_RE = /(sparknotes|bright summaries|summary station|shmoop|cliffsnotes|instaread|quicklet|bookhabits|fastreads|anthivemedia|elite summaries|readtrepreneur|getabstract|resumenes|resúmenes|libros wiki)/i;

// Títulos de sagas conocidas (se comparan sin acentos y en minúsculas).
export const SAGA_TITLE_PATTERNS = [
  /harry potter/, /\blord of the rings\b/, /senor de los anillos/, /silmarillion/, /silmarilion/, /hobbit/,
  /percy jackson/, /heroes of olympus/, /heroes del olimpo/, /kane chronicles/, /magnus chase/, /trials of apollo/, /pruebas de apolo/,
  /chronicles of narnia/, /cronicas de narnia/, /\bnarnia\b/,
  /hunger games/, /juegos del hambre/, /ballad of songbirds/, /balada de pajaros/,
  /maze runner/, /correr o morir/, /prueba de fuego/, /cura mortal/,
  /twilight saga/, /saga crepusculo/, /\btwilight\b/, /\bnew moon\b/, /\beclipse\b/, /breaking dawn/, /amanecer roto/,
  /\bdivergent\b/, /\bdivergente\b/, /\binsurgent\b/, /\binsurgente\b/, /\ballegiant\b/, /\bleal\b/,
  /cazadores de sombras/, /mortal instruments/, /instrumentos mortales/, /infernal devices/, /dark artifices/, /artificios oscuros/,
  /the maze runner/, /maze runner/, /correr o morir/, /prueba de fuego/, /cura mortal/, /the scorch trials/,
  /the hunger games/, /juegos del hambre/, /catching fire/, /en llamas/, /sinsajo/, /mockingjay/, /ballad of songbirds/, /balada de pajaros/,
  /\bpercy jackson\b/, /heroes of olympus/, /heroes del olimpo/, /kane chronicles/, /magnus chase/, /trials of apollo/, /pruebas de apolo/,
  /diary of a wimpy kid/, /diario de greg/, /dog man/, /dork diaries/, /heartstopper/, /five nights at freddy/,
  /school for good and evil/, /escuela del bien y del mal/, /the selection\b/, /la seleccion\b/, /\bdelirium\b/, /\brequiem\b/, /\bpandemonium\b/,
  /fallen\b.*(kate|lauren)/, /hush,? hush/,
  /name of the wind/, /nombre del viento/, /wise man'?s fear/, /temor del hombre sabio/, /kingkiller/, /asesino de reyes/,
  /mistborn/, /nacidos de la bruma/, /stormlight/, /archivo de las tormentas/, /way of kings/, /words of radiance/, /oathbringer/, /rhythm of war/, /hero of ages/, /well of ascension/, /final empire/, /imperio final/, /heroe de las eras/, /pozo de la ascension/,
  /wheel of time/, /rueda del tiempo/, /dune\b/, /dune messiah/, /hijos de dune/, /dios emperador de dune/, /herejes de dune/, /casa capitular dune/,
  /\bfoundation\b/, /\bfundacion\b/, /ender'?s game/, /juego de ender/, /ender in exile/, /speaker for the dead/, /xenocide/, /children of the mind/,
  /\bhyperion\b/, /fall of hyperion/, /caida de hyperion/, /endymion/, /rise of endymion/,
  /old man'?s war/, /vieja guardia/, /\bexpanse\b/, /three[- ]body/, /three[- ]body problem/, /problema de los tres cuerpos/, /bosque oscuro/, /fin de la muerte/, /recuerdos de la tierra/,
  /discworld/, /mundodisco/, /colour of magic/, /color de la magia/, /light fantastic/, /mort\b/, /guards!? guards!?/, /going postal/, /night watch/, /reaper man/, /sourcery/, /pyramids/, /small gods/, /witches abroad/, /men at arms/, /soul music/, /interesting times/, /maskerade/, /feet of clay/, /hogfather/, /jingo/, /carpe jugulum/, /the fifth elephant/, /thief of time/, /the last hero/, /the amazing maurice/, /monstrous regiment/, /a hat full of sky/, /wintersmith/, /making money/, /unseen academicals/, /snuff/, /raising steam/, /the shepherd'?s crown/,
  /\bwitcher\b/, /\bbrujo\b/, /last wish/, /ultimo deseo/, /sword of destiny/, /blood of elves/, /sangre de elfos/, /time of contempt/, /baptism of fire/, /tower of the swallow/, /lady of the lake/, /season of storms/, /saga de geralt/,
  /dark tower/, /torre oscura/, /gunslinger/, /drawing of the three/, /waste lands/, /wizard and glass/, /wolves of the calla/, /song of susannah/, /dark tower/,
  /his dark materials/, /su materia oscura/, /golden compass/, /brujula dorada/, /luces del norte/, /subtle knife/, /dagger/, /amber spyglass/, /catalejo/,
  /earthsea/, /terramar/, /tombs of atuan/, /farthest shore/, /tehanu/, /other wind/,
  /inheritance cycle/, /ciclo el legado/, /\beragon\b/, /\beldest\b/, /\bbrisingr\b/, /\binheritance\b/,
  /sword of truth/, /espada de la verdad/, /wizard'?s first rule/, /stone of tears/, /blood of the fold/, /temple of the winds/, /soul of the fire/, /faith of the fallen/, /pillars of creation/, /naked empire/, /chainfire/, /phantom/, /confessor/,
  /shannara/, /belgariad/, /mallorean/, /dragonriders of pern/, /pern\b/,
  /first law/, /primera ley/, /blade itself/, /before they are hanged/, /last argument of kings/, /best served cold/, /heroes\b/, /red country/, /sharp ends/, /age of madness/, /a little hatred/, /trouble with peace/, /wisdom of crowds/,
  /broken empire/, /prince of thorns/, /king of thorns/, /emperor of thorns/,
  /gentleman bastards/, /lies of locke lamorra/, /red seas under red skies/, /republic of thieves/, /thorn of emberlain/,
  /lightbringer/, /black prism/, /blinding knife/, /broken eye/, /blood mirror/, /burning white/,
  /demon cycle/, /warded man/, /desert spear/, /daylight war/, /skull throne/,
  /kingkiller/, /gentleman bastard/, /red queen/, /reina roja/,
  /reina roja/, /trilogia del baztan/, /baztan/, /trilogia de la ciudad blanca/, /cementerio de los libros olvidados/, /sombra del viento/, /juego del angel/, /prisionero del cielo/, /laberinto de los espiritus/,
  /los pilares de la tierra/, /pillars of the earth/, /world without end/, /column of fire/, /kingsbridge/, /sin fin/,
  /reyes malditos/, /acotar/, /court of thorns/, /court of mist/, /court of wings/, /court of frost/, /court of silver/, /corte de espinas/, /corte de niebla/, /corte de alas/, /corte de escarcha/, /corte de plata/, /crescent city/, /casa de tierra y sangre/, /house of earth and blood/, /throne of glass/, /trono de cristal/, /crown of midnight/, /heir of fire/, /queen of shadows/, /empire of storms/, /tower of dawn/, /kingdom of ash/, /assassin'?s blade/, /empyrean/, /fourth wing/, /alas de sangre/, /iron flame/, /llamas de hierro/, /onyx storm/,
  /shatter me/, /destroy me/, /unravel me/, /ignite me/, /restore me/, /defy me/, /imagine me/, /believe me/,
  /ember in the ashes/, /an ember in the ashes/, /torch against the night/, /reaper at the gates/, /sky beyond the storm/,
  /grisha/, /shadow and bone/, /sombra y hueso/, /siege and storm/, /ruin and rising/, /six of crows/, /seis de cuervos/, /crooked kingdom/, /reino de los malditos/, /king of scars/, /rule of wolves/,
  /poppy war/, /guerra de la amapola/, /dragon republic/, /burning god/,
  /priory of the orange tree/, /day of fallen night/,
  /outlander/, /forastera/, /bridgerton/, /la seleccion/, /the elite/, /the one\b/, /the heir\b/, /the crown\b/,
  /after\b/, /cincuenta sombras/, /fifty shades/, /grey\b.*(e l james|james)/,
  /millennium/, /millenium/, /hombres que no amaban a las mujeres/, /chica que sonaba con un mechero/, /castillo en el aire/, /reina en el palacio de las corrientes/,
  /cementerio de los libros olvidados/, /los juegos del hambre/,
  /it ends with us/, /it starts with us/, /romper el circulo/, /volver a empezar/,
  /cuento de la criada/, /handmaid'?s tale/, /testamentos/, /testaments/,
  /el dador/, /the giver/, /en busca del azul/, /gathering blue/,
  /maus ii/, /maus 2/, /yo antes de ti/, /me before you/, /despues de ti/, /after you/, /sigo sin ti/, /still me/,
  /ana la de/, /anne of green gables|anne of avonlea/, /avonlea/, /casa del bosque/, /little house/,
  /trilogia/, /tetralogia/, /pentalogia/, /hexalogia/, /heptalogia/, /bilogia/, /duologia/, /estuche/,
  /dragonlance/, /\bn\s+\d{1,2}\s+\d{1,2}\b/, /valle del viento helado/, /marte verde/, /marte azul/, /una odisea espacial/, /2010.*odisea/, /odisea dos/, /odisea 2\b/, /odisea tres/, /\b2061\b/, /\b3001\b/, /odyssey two/, /space odyssey/,
  /bovedas de acero/, /caves of steel/, /sol desnudo/, /naked sun/, /robots del alba/, /robots of dawn/, /robots and empire/, /hombres bicentenario/, /bicentennial man/,
  /quien pierde paga/, /finders keepers/, /\bmr\.? mercedes\b/, /end of watch/, /la guardia del inspector/,
  /\b(n|nro|num|vol|tomo|libro|book|part|parte)\s+\d{1,3}$/, /\bestuche\b/, /\bcoleccion completa\b/,
  /los mejores cuentos/, /cuentos completos/, /obras completas/, /antologia/,
];

export const SAGA_SUBJECT_PATTERNS = [
  /^(serie|series)\s*:/i,
  /discworld|mundodisco/, /dune \(imaginary place\)/i, /percy jackson|heroes of olympus|kane chronicles|magnus chase/i,
  /kingkiller|stormlight|mistborn|dark tower|middle-earth|narnia|westeros|seven kingdoms \(imaginary place\)|wheel of time|earthsea|terramar|hyborian|dirk pitt|stephanie plum|alex cross|jack reacher|kurt wallander|inspector morse|hercule poirot|miss marple|jane marple|samuel vimes|the culture|foundation \(asimov\)|robot series|ender'?s game|lord of the rings|the lord of the rings|the witcher|saga de geralt|grishaverse|shadow and bone|six of crows|the selection|bridgerton|outlander|hunger games|twilight|mortal instruments|infernal devices|cazadores de sombras|los juegos del hambre|crepusculo|el señor de los anillos|crónicas de narnia|memorias de idhún|el cementerio de los libros olvidados|kingsbridge|los reyes malditos|millennium|saga|trilogía|trilogia/i,
];

// Autoayuda / negocios: patrones de título (precisos).
export const SELF_TITLE_PATTERNS = [
  /autoayuda/, /auto-ayuda/, /desarrollo personal/, /superacion personal/, /superacion/, /motivacion/, /motivacional/,
  /habitos atomicos/, /atomic habits/, /poder de los habitos/, /power of habit/, /habito atomico/,
  /quien se ha llevado mi queso/, /who moved my cheese/, /\bikigai\b/, /metodo ikigai/,
  /martes con mi viejo profesor/, /tuesdays with morrie/, /juan salvador gaviota/, /jonathan livingston seagull/,
  /no me puedes lastimar/, /cant hurt me/, /can't hurt me/, /el club de las cinco/, /las 5 de la manana/,
  /roba como un artista/, /steal like an artist/, /hombres son de marte/, /men are from mars/, /mujeres son de venus/, /women are from venus/,
  /lenguaje secreto de los cumpleanos/, /secret language of birthdays/, /montana eres tu/, /mountain is you/,
  /psicologia oscura/, /dark psychology/, /piensalo otra vez/, /think again/, /rodeado de idiotas/, /surrounded by idiots/,
  /5 lenguajes del amor/, /cinco lenguajes del amor/, /five love languages/, /cinco anillos/, /five rings/,
  /antifragil/, /antifragile/, /cisne negro/, /black swan/, /magia del orden/, /monjo que es va vendre/,
  /juegos en que participamos/, /games people play/, /el poder de los habitos/, /los genios no nacen/,
  /jonathan livingston/,
  /hable como en ted/, /talk like ted/, /presentaciones eficaces/, /oratoria/, /el Arte de hablar en publico/,
  /mujeres que aman demasiado/, /dones de la imperfeccion/, /33 estrategias de la guerra/, /comunicacion no violenta/,
  /cuatro mil semanas/, /actitud lo es todo/, /la quietud es la clave/, /generacion dopamina/, /como asumir su propia identidad/,
  /like a river/, /sabiduria de la inseguridad/, /como leer un libro/, /vayamos adelante/, /la ultima leccion/, /lean in/,
  /el caballero de la armadura oxidada/, /la ley del exito/, /mas alla del exito/, /el poder de la autoestima/, /la autoestima/,
  /el poder de la presencia/, /el arte de no amargarse/, /terapia cognitiva/, /terapia conductual/, /inteligencia emocional/,
  /el cerebro del nino/, /educar con serenidad/, /disciplina positiva/, /padre rico/, /el juego del dinero/,
  /tu exito es inevitable/, /despierta tu gigante/, /vive tus suenos/, /la magia de pensar en grande/, /los secretos del exito/,
  /el poder de los habitos/, /el club de las 5am/, /la manana milagrosa/, /el metodo bullet/, /organizate con eficacia/,
  /getting things done/, /esencialismo/, /essentialism/,
  /el hombre mas rico/, /la ciencia de hacerse rico/, /el arte de hacer dinero/, /el inversor inteligente/, /intelligent investor/,
  /los 4 acuerdos/, /los cinco lenguajes/, /5 lenguajes del amor/, /los 7 habitos/, /7 habitos/, /como ganar amigos/,
  /el poder del ahora/, /practicando el poder del ahora/, /tus zonas erroneas/, /mujeres que corren con los lobos/,
  /hombres son de marte/, /piensa y hazte rico/, /think and grow rich/, /quien se ha llevado mi queso/, /who moved my cheese/,
  /el monje que vendio su ferrari/, /el secreto del exito/, /la semana laboral de 4/, /trabaja menos/, /gana mas/,
  /el metodo ikigai/, /metodo ikigai/, /ikigai/, /el poder de confiar en ti/, /confia en ti/, /sana tu vida/, /usted puede sanar su vida/,
  /las 8 reglas del amor/, /echo? reglas del amor/, /como ser un estoico/, /el poder del metabolismo/, /como hablar para que los ninos escuchen/,
  /como hablar con cualquier persona/, /hyperfocus/, /hiperfocus/, /una vida sin salud mental/, /cuando todo se derrumba/, /tu pareja ideal/,
  /el arte de la felicidad/, /la brujeria/, /enciclopedia de las hierbas magicas/, /el lecho de procusto/, /los cuatro amores/,
  /el poder de confiar en ti/, /como hacer que te pasen cosas buenas/, /la felicidad en el trabajo/,
  /los cuatro acuerdos/, /el quinto acuerdo/, /tus zonas erroneas/, /sabiduria de las emociones/,
  /el poder del ahora/, /practicando el poder del ahora/, /el poder de la presencia/,
  /vive tus suenos/, /tu exito es inevitable/, /despierta tu gigante interior/, /el monje que vendio su ferrari/,
  /los secretos de la mente millonaria/, /por que los ricos se vuelven mas ricos/, /el hombre mas rico de babilonia/,
  /la ciencia de hacerse rico/, /el arte de hacer dinero/, /el inversor inteligente/, /intelligent investor/,
  /padre rico/, /rich dad/, /el juego del dinero/, /money game/, /trading en bolsa/, /bolsa para principiantes/,
  /gestion de proyectos/, /administracion de empresas/, /como crear una empresa/, /el metodo lean startup/,
  /la semana laboral de 4 horas/, /la semana laboral de cuatro horas/, /trabaja 4 horas/,
  /vende como un profesional/, /el arte de cerrar ventas/, /secretos de un vendedor/, /psicologia de ventas/,
  /el poder de los supermercados/, /neuromarketing/, /influencia.*(robert cialdini|cialdini)/, /pre-suasion/, /presuasion/,
  /como ganar amigos/, /how to win friends/, /influir sobre las personas/,
  /piensa y hazte rico/, /think and grow rich/, /padre rico/, /rich dad/, /\bpadre pobre\b/, /poor dad/,
  /los 7 habitos/, /7 habitos/, /seven habits/, /7 habits/,
  /subtle art of not giving/, /arte de que todo te importe/,
  /poder del ahora/, /power of now/, /practicando el poder del ahora/,
  /los cuatro acuerdos/, /four agreements/, /quinto acuerdo/, /fifth agreement/,
  /tus zonas erroneas/, /your erroneous zones/,
  /la magia del orden/, /life-changing magic of tidying/, /magia del orden/,
  /manana milagrosa/, /miracle morning/, /club de las 5/, /5 am club/, /5am club/,
  /semana laboral de 4 horas/, /4-hour workweek/, /4 hour workweek/,
  /hombre mas rico de babilonia/, /richest man in babylon/,
  /mente millonaria/, /millionaire mind/, /codigo del dinero/, /tu dinero o tu vida/, /your money or your life/,
  /mujer que no se rompe/, /arte de no amargarse/, /gestion del tiempo/, /time management/,
  /arte de la seduccion/, /art of seduction/, /48 leyes del poder/, /48 laws of power/, /arte de la guerra/, /art of war/,
  /poder de tu mente subconsciente/, /power of your subconscious mind/, /piense y hagase rico/,
  /como hacer que te pasen cosas buenas/, /como tratar con gente dificil/, /inteligencia emocional.*(daniel goleman|coeficiente)/,
  /vendedor/, /vender mas/, /tecnicas de venta/, /arte de vender/, /cierre de ventas/, /selling to/, /sales bible/,
  /negociacion/, /negociar/, /como negociar/, /never split the difference/, /get yes/, /arte de negociar/,
  /emprendedor/, /emprendimiento/, /lean startup/, /zero to one/, /de cero a uno/, /empresa familiar/, /como montar/,
  /marketing/, /publicidad/, /branding/, /copywriting/, /growth hacking/, /redes sociales para empresas/,
  /liderazgo/, /leadership/, /coaching/, /coach\b/, /productividad/, /productive/, /getting things done/, /deep work/, /atomic habits/, /focus\b.*(cal newport)/,
  /finanzas personales/, /libertad financiera/, /independencia financiera/, /invertir en bolsa/, /bolsa para principiantes/, /trading/,
  /inteligente.*dinero/, /psicologia del dinero/, /psychology of money/, /money master the game/, /unshakeable/,
  /riqueza/, /millonario/, /millonaria/, /hazte rico/, /ganar dinero/, /dinero facil/, /trabaja menos/, /gana mas/,
];

// Materias (asuntos) que delatan autoayuda/negocios, solo si el libro NO está marcado como ficción.
export const SELF_SUBJECTS = new Set([
  'self-help', 'self help', 'self-help techniques', 'personal development', 'conduct of life', 'success',
  'success- psychological aspects', 'success in business', 'motivational', 'motivation (psychology)', 'motivational interviewing',
  'business', 'business & economics', 'businesspeople', 'businesswomen', 'sales', 'selling', 'negotiation', 'negotiation in business',
  'leadership', 'management', 'entrepreneurship', 'new business enterprises', 'small business', 'marketing', 'advertising',
  'public relations', 'customer relations', 'consumer behavior', 'corporate culture', 'organizational behavior', 'executive ability',
  'industrial management', 'office management', 'time management', 'procrastination', 'habit', 'habits', 'habit breaking', 'behavior modification',
  'new thought', 'positive psychology', 'self-actualization', 'self-realization', 'personal growth', 'life skills', 'self-esteem', 'self-confidence',
  'self-perception', 'self-help, personal growth', 'inspiration & personal growth', 'body, mind & spirit / inspiration & personal growth',
  'finance, personal', 'investments', 'wealth', 'career development', 'job hunting', 'vocational guidance', 'job satisfaction',
  'seduction', 'sex instruction', 'courtship', 'success in popular culture', 'self-culture', 'character', 'maxims', 'life change events',
  'autoayuda', 'desarrollo personal', 'superación personal', 'superacion personal', 'éxito', 'exito', 'liderazgo', 'negocios', 'ventas', 'administración', 'empresa', 'motivación', 'productividad', 'finanzas personales',
  'self-acceptance', 'self-improvement', 'emotional intelligence', 'codependency', 'relationship addiction',
  'assertiveness (psychology)', 'influence (psychology)', 'persuasion (psychology)', 'manipulative behavior',
  'impression formation (psychology)', 'social influence', 'self-management', 'self-evaluation', 'attitude change',
  'online dating', 'flirting', 'spiritual exercises', 'self-presentation', 'personal coaching', 'life coaching',
  'executive coaching', 'conducta (ética)', 'realización de sí mismo', 'autorrealización', 'autoestima',
]);

const FICTION_MARKER_RE = /(?<!non[- ])\b(fiction|novel|novels|juvenile fiction|young adult fiction|juvenile literature|short stories|science fiction|fantasy fiction|romance fiction|detective and mystery stories|horror tales|historical fiction|adventure stories|children's fiction|fiction in spanish|novela|cuentos|historietas)\b/i;

// --- Libros técnicos / académicos / de texto (de cualquier carrera) ----------------

// Títulos que por sí solos delatan un manual, tratado o libro de texto.
const TECHNICAL_STRONG_TITLE_RE = /(programaci[oó]n|programming|algoritmos|algorithms|estructuras? de datos|bases? de datos|\bsql\b|c[aá]lculo (diferencial|integral|vectorial|de una|de varias|num[eé]rico)|[aá]lgebra (lineal|superior|abstracta|elemental|moderna)|geometr[ií]a anal[ií]tica|trigonometr[ií]a|ecuaciones diferenciales|estad[ií]stica (descriptiva|inferencial|aplicada|matem[aá]tica)|probabilidad y estad[ií]stica|f[ií]sica (general|universitaria|moderna|cl[aá]sica|cu[aá]ntica)|qu[ií]mica (general|org[aá]nica|anal[ií]tica|inorg[aá]nica|f[ií]sica)|biolog[ií]a (celular|molecular|general)|anatom[ií]a|fisiolog[ií]a humana|bioqu[ií]mica|microbiolog[ií]a|histolog[ií]a|farmacolog[ií]a|enfermer[ií]a|medicina interna|cirug[ií]a|derecho (civil|penal|mercantil|constitucional|laboral|tributario|procesal|administrativo|romano|internacional|de familia)|contabilidad|auditor[ií]a|finanzas corporativas|econom[ií]a (empresarial|microeconom[ií]a|macroeconom[ií]a)|administraci[oó]n de empresas|ingenier[ií]a|resistencia de materiales|mec[aá]nica de fluidos|termodin[aá]mica|electr[oó]nica|electrotecnia|circuitos el[eé]ctricos|sistemas operativos|redes de computadoras|compiladores|machine learning|aprendizaje autom[aá]tico|ciencia de datos|data science|investigaci[oó]n de operaciones|contabilidad de costos|n[oó]minas?|impuestos?|marketing digital|seguridad industrial|salud ocupacional|primeros auxilios|normas? iso|solucionario|problemas resueltos|ejercicios resueltos|libro de texto|textbook|student'?s book|workbook|student solutions|manual de (instrucciones|usuario|referencia|programaci[oó]n|estilo)|gu[ií]a de (estudio|referencia r[aá]pida)|introducci[oó]n a la (programaci[oó]n|inform[aá]tica|ingenier[ií]a|f[ií]sica|qu[ií]mica|biolog[ií]a|estad[ií]stica|contabilidad|administraci[oó]n|derecho|medicina|enfermer[ií]a|farmacolog[ií]a|anatom[ií]a|[aá]lgebra|c[aá]lculo)|psicofarmacolog|psychopharmacolog|cardiovascular|medicamentos intravenosos|inyectables|historia de la arquitectura|curso completo de comic|\becg\b|electrocardiograma|pipe fitters|master replacement guide|estilo de vida y factores|factores de riesgo|presi[oó]n arterial|hipertensi[oó]n|\basma\b|asm[aá]tic|salud mental|psychosocial|parental depression|health risk|hypertension|blood pressure|prevalence of|risk factors|s[ií]ndrome de burnout|estres laboral|estr[eé]s laboral|gu[ií]a de combate|minecraft)/i;

// Títulos genéricos ("Introducción a…", "Fundamentos de…") solo si además hay señales técnicas.
const TECHNICAL_GENERIC_TITLE_RE = /^(introducci[oó]n a|fundamentos de|principios de|manual de|tratado de|curso de|problemas de|ejercicios de|elementos de|nociones de|iniciaci[oó]n a|m[eé]todo num[eé]rico|ecuaciones)/i;

// Materias que indican manual universitario, formación técnica o práctica profesional.
const TECHNICAL_SUBJECT_RE = /(textbooks?|problems, exercises|programmed instruction|laboratory manuals|examinations, questions|study and teaching|computer programming|programming languages?|computer program language|data structures|computer algorithms|software engineering|operating systems|computer networks|database management|calculus|algebra|mathematical analysis|geometry, analytic|trigonometry|differential equations|electrical engineering|mechanical engineering|civil engineering|chemical engineering|industrial engineering|engineering|electromagnetism|electric circuits|electronic circuits|accounting|bookkeeping|taxation|commercial law|constitutional law|criminal law|civil procedure|jurisprudence|pharmacology|nursing|surgery|anatomy|physiology|biochemistry|microbiology|clinical medicine|internal medicine|obstetrics|pediatrics|therapeutics|organic chemistry|analytical chemistry|inorganic chemistry|physical chemistry|quantum chemistry|econometrics|financial accounting|managerial accounting|cost accounting|corporate finance|business mathematics|shorthand|typewriting|mechanical drawing|engineering drawing|technical drawing|machine-shop practice|electrical machinery|signal processing|telecommunication|control theory|microprocessors|integrated circuits|semiconductors|materials science|strength of materials|fluid mechanics|heat engineering|refrigeration|automobile engineering|aerodynamics|naval architecture|shipbuilding|building construction|surveying|structural engineering|soil mechanics|hydraulic engineering|sanitary engineering|biomedical engineering|civil law|penal law|labor law|tax law|administrative law|procedural law|business law|corporation law|commercial law|patent laws|intellectual property|pharmacy|dentistry|histology|embryology|pathology|anesthesiology|radiology|oncology|cardiology|neurology|orthopedics|dermatology|ophthalmology|urology|endocrinology|gastroenterology|hematology|nephrology|rheumatology|pulmonology|emergency medicine|family medicine|veterinary medicine|agronomy|biostatistics|operations research|linear programming|numerical analysis|vector analysis|analytical geometry|business education|vocational education|technical education|industrial arts|programming|computer science|data mining|machine learning|artificial intelligence|information technology|systems engineering|computer engineering|electrical engineering|power electronics|naval engineering|mining engineering|agricultural engineering|aerospace engineering)/i;

const TECHNICAL_SYNOPSIS_RE = /(libro de texto|texto universitario|manual (pr[aá]ctico|te[oó]rico|de (programaci[oó]n|referencia|estudio))|dise[nñ]ado para estudiantes|dirigido a estudiantes|para cursos (universitarios|de grado|de posgrado)|ejercicios resueltos|problemas resueltos|solucionario|student solutions|this textbook|a textbook|intended for (students|undergraduate|graduate)|step-by-step (instructions|guide) to programming|aprender a programar|curso de (programaci[oó]n|matem[aá]ticas|f[ií]sica|qu[ií]mica))/i;

/** ¿Libro técnico, manual, tratado o de texto universitario? Se excluye de cualquier carrera. */
export function isTechnicalOrTextbook(d, synopsis = '') {
  const subsRaw = d.subject || [];
  const subs = subsRaw.join(' | ');
  // Si es ficción, no es un libro técnico (salvo que el título sea inequívocamente un manual).
  const fiction = subsRaw.some((s) => FICTION_MARKER_RE.test(s));
  const title = d.title || '';
  if (TECHNICAL_STRONG_TITLE_RE.test(title)) return true;
  if (fiction) return false;
  if (TECHNICAL_SUBJECT_RE.test(subs)) return true;
  if (TECHNICAL_GENERIC_TITLE_RE.test(title) && /(mathematics|science|physics|chemistry|biology|medicine|engineering|law|economics|finance|accounting|management|computer|technology|statistics|data)/i.test(subs)) return true;
  if (synopsis && TECHNICAL_SYNOPSIS_RE.test(synopsis)) return true;
  return false;
}

// Autores de autoayuda, motivación, liderazgo o negocios: se excluyen aunque su libro se disfrace de memoria o fábula.
export const SELF_AUTHOR_RE = /(brené brown|brene brown|robert greene|ryan holiday|oliver burkeman|jeff keller|robin norwood|marshall b\.? rosenberg|jon kabat-zinn|alan watts|charlie mackesy|anna lembke|sheryl sandberg|randy pausch|mortimer j\.? adler|dale carnegie|stephen r\.? covey|james clear|mark manson|napoleon hill|joseph murphy|cal newport|charles duhigg|morgan housel|benjamin graham|jason fung|robert kiyosaki|t\.? harv eker|brian tracy|tony robbins|anthony robbins|gary vaynerchuk|simon sinek|martin seligman|shawn achor|angela duckworth|carol dweck|adam grant|david goggins|jocko willink|dave ramsey|suze orman|ramit sethi|timothy ferriss|greg mckeown|jordan peterson|ichiro kishimi|fumitake koga|h[eé]ctor garc[ií]a|francesc miralles|robin sharma|eckhart tolle|wayne dyer|louise hay|deepak chopra|rhonda byrne|james allen|orison swett marden|earl nightingale|zig ziglar|jim rohn|john c\.? maxwell|og mandino|norman vincent peale|sean covey|chris mcchesney|david allen|laura vanderkam|gary keller|jay papasan|darren hardy|hal elrod|mel robbins|rachel hollis|jen sincero|brianna wiest|yung pueblo|mitch albom|spencer johnson|ken blanchard|sheldon bowles|patrick lencioni|tom hopkins|bob proctor|joe vitale|esther hicks|jerry hicks|walter riso|jorge bucay|bernardo stamateas|mario alonso puig|rafael santandreu|[aá]lvaro bilbao|alvaro bilbao|victor k[uü]ppers|cesar lozano|c[eé]sar lozano|daniel habif|elizabeth clap[eé]s|javier iriondo|lain garc[ií]a calvo|m[oó]nica esgueva|carlos cuauht[eé]moc s[aá]nchez|jaime barylko|enrique rojas|w. ?timothy gallwey|timothy gallwey|steven pressfield|susan jeffers|john gray|john (m\.?|mordechai )?gottman|harville hendrix|david burns|david d\.? burns|terrence real|esther perel|jay shetty|frank su[aá]rez|massimo pigliucci|adele faber|susan j\.? jeffers|chris bailey|logan ury|pema ch[oö]dr[oö]n|carlos castaneda|dalai lama|tenzin gyatso|nassim (nicholas )?taleb|larry king|alba gonz[aá]lez|scott cunningham)/i;

export function isSelfHelpOrBusiness(d) {
  const title = normalize(d.title || '');
  if (SELF_TITLE_PATTERNS.some((r) => r.test(title))) return 'autoayuda/negocios';
  const authorJoined = (d.author_name || d.authors || []).join(' | ');
  if (SELF_AUTHOR_RE.test(authorJoined)) return 'autoayuda/negocios';
  const subjects = (d.subject || []).map((s) => normalize(s));
  const hasFictionMarker = (d.subject || []).some((s) => FICTION_MARKER_RE.test(s));
  if (hasFictionMarker) return null;
  const bad = subjects.filter((s) => SELF_SUBJECTS.has(s));
  const strong = bad.filter((s) => !['wealth', 'character', 'life change events', 'courtship', 'maxims', 'morals', 'ethics'].includes(s));
  if (strong.length === 0) return null;

  // Excepciones razonables: biografías, economía divulgativa y clásicos militares no son autoayuda.
  const selfCore = ['self-help', 'self help', 'personal development', 'self-actualization', 'self-realization', 'personal growth', 'new thought', 'motivational', 'motivation (psychology)', 'self-help techniques', 'self-improvement', 'autoayuda', 'desarrollo personal', 'superación personal', 'superacion personal'];
  const coreHits = subjects.filter((s) => selfCore.includes(s));
  const hasBio = subjects.some((s) => /biography|autobiography|memoir|biografía|biografia/.test(s));
  if (hasBio && coreHits.length === 0) return null;
  if (coreHits.length > 0) return 'autoayuda/negocios';
  if (subjects.some((s) => /^economics$|^economía$|^economia$/.test(s)) && !bad.some((s) => ['self-help', 'personal development', 'self-actualization', 'personal growth', 'success', 'success- psychological aspects', 'finance, personal', 'investments', 'personal finance'].includes(s))) return null;
  if (subjects.some((s) => /military art and science|strategy/.test(s)) && !bad.some((s) => ['self-help', 'personal development', 'self-actualization', 'personal growth', 'finance, personal', 'investments', 'personal finance'].includes(s))) return null;
  return 'autoayuda/negocios';
}

export function isKidsOrPictureBook(d) {
  const subs = (d.subject || []).join(' | ');
  if (/picture books|board books|activity books|stories in rhyme|toy and movable books|coloring books|readers \(primary\)|beginner books/i.test(subs)) return true;
  const pages = d.number_of_pages_median || 0;
  // Libros ilustrados y lecturas muy cortas; el resto de libros breves (teatro, novelas cortas) sí valen.
  if (pages > 0 && pages < 56) return true;
  return false;
}

// Autores cuya obra (casi) siempre pertenece a sagas largas: no se recomiendan.
export const SAGA_AUTHOR_RE = /(jeff kinney|dav pilkey|rick riordan|sarah j\.? maas|brandon sanderson|cassandra clare|stephenie meyer|e\.? ?l\.? james|diana gabaldon|julia quinn|kiera cass|veronica roth|james dashner|suzanne collins|patrick rothfuss|george r\.? ?r\.? martin|robert jordan|terry goodkind|raymond e\.? feist|robin hobb|joe abercrombie|scott lynch|brent weeks|peter v\.? brett|andrzej sapkowski|orson scott card|dan simmons|john scalzi|james s\.? ?a\.? corey|cixin liu|liu cixin|terry pratchett|erin hunter|soman chainani|rachel renée? russell|leigh bardugo|victoria aveyard|sabaa tahir|marie lu|tahereh mafi|jennifer l\.? armentrout|rick yancey|lauren kate|becca fitzpatrick|p\.? ?c\.? cast|kristin cast|l\.? ?j\.? smith|alyson noël|richelle mead|alexandra bracken|veronica rossi|claudia gray|stieg larsson|frank herbert|h\.? ?d\.? carlton|dan brown|jeffrey deaver|lee child|james patterson|nora roberts|j\.? ?d\.? robb|debbie macomber|danielle steel|jenny han|lemony snicket|daniel handler|neal shusterman|soman chainani|holly black|kristin cashore|veronica ross|marissa meyer|lunar chronicles|tahereh mafi|sabaa tahir|renee ahdieh|rosaria munda|kalynn bayron|scott westerfeld|brian k\.? vaughan|j\.? ?r\.? ?r\.? tolkien|philip pullman|r\.? ?a\.? salvatore|kim stanley robinson|arthur c\.? clarke|timothy zahn|steven erikson|tui (t\.? )?sutherland|tomi adeyemi|v\.? ?e\.? schwab|mercedes ron|tom clancy|t\.? ?h\.? white|cressida cowell|robert charles wilson|j\.? ?k\.? rowling|robert galbraith|n\.? ?k\.? jemisin|william gibson|ellen hopkins|anne rice|beverly cleary|margaret weis|tracy hickman)/i;

// Autores de cómic / historieta / manga (se excluyen por completo).
export const COMIC_AUTHOR_RE = /(alice oseman|scott mccloud|tatsuya endo|kate beaton|ai yazawa|jeff smith|bisco hatori|bill watterson|raina telgemeier|marjane satrapi|art spiegelman|alan moore|dave gibbons|craig thompson|bryan lee o'?malley|alison bechdel|victoria jamieson|kazu kibuishi|kohei horikoshi|eiichiro oda|masashi kishimoto|akira toriyama|hirohiko araki|takehiko inoue|naoki urasawa|junji ito|rumiko takahashi|hiromu arakawa|yoshihiro togashi|kentaro miura|charles schulz|quino\b|stan lee|jack kirby|frank miller|chris ware|daniel clowes|robert kirkman|garth ennis|warren ellis|grant morrison|mark millar|ed brubaker|osamu tezuka|jiro taniguchi|zerocalcare|riyoko ikeda|shigeru mizuki|joe sacco|guy delisle)/i;

// Títulos (normalizados) de cómics, historietas o manga conocidos.
export const COMIC_TITLE_PATTERNS = [
  /^watchmen\b/, /^maus\b/, /^persepolis\b/, /^fun home\b/, /^blankets\b/, /^scott pilgrim\b/,
  /^calvin y hobbes\b/, /^super calvin\b/, /^portadora de la piedra\b/, /^sandman\b/,
  /^my hero academia\b/, /^guardianes de la noche\b/, /^kimetsu no yaiba\b/, /^demon slayer\b/,
  /^one piece\b/, /^naruto\b/, /^bleach\b/, /^attack on titan\b/, /^ataque a los titanes\b/, /^shingeki no kyojin\b/,
  /^jujutsu kaisen\b/, /^chainsaw man\b/, /^tokyo ghoul\b/, /^fullmetal alchemist\b/, /^death note\b/,
  /^dragon ball\b/, /^sailor moon\b/, /^inuyasha\b/, /^ranma\b/, /^berserk\b/, /^vagabond\b/, /^20th century boys\b/,
  /^el arte de volar\b/, /^arrugas\b/, /^logicomix\b/, /^habibi\b/, /^nimona\b/, /^heartstopper\b/,
  /^v de vendetta\b/, /^v for vendetta\b/, /^from hell\b/, /^sin city\b/, /^hellboy\b/, /^ajiaco\b/,
  /^pyongyang\b/, /^epileptico\b/, /^el fotografo\b/, /^sobre patines\b/, /^agallas\b/, /^drama\b.*telgemeier/,
  /^mi experiencia lesbiana con la soledad\b/, /^el diario de anne frank\b.*(novela grafica|adaptacion grafica)/,
  /^uzumaki\b/, /^tomie\b/, /^gyo\b/, /^gantz\b/, /^vinland saga\b/, /^slam dunk\b/, /^neon genesis evangelion\b/,
  /^one punch man\b/, /^mob psycho 100\b/, /^spy x family\b/, /^fairy tail\b/, /^black clover\b/, /^tokyo revengers\b/,
  /^dr\.? ?stone\b/, /^hunter x hunter\b/, /^yu yu hakusho\b/, /^saint seiya\b/, /^caballeros del zodiaco\b/, /^detective conan\b/,
  /^doraemon\b/, /^shin chan\b/, /^shin-chan\b/, /^cardcaptor sakura\b/, /^sakura card captor\b/, /^fruits basket\b/, /^nana\b/,
  /^ouran\b/, /^claymore\b/, /^soul eater\b/, /^blue exorcist\b/, /^noragami\b/, /^haikyuu\b/, /^haikyu\b/, /^kuroko\b/,
  /^food wars\b/, /^shokugeki no soma\b/, /^initial d\b/, /^captain tsubasa\b/, /^super campeones\b/, /^oliver y benji\b/,
  /^candy candy\b/, /^marmalade boy\b/, /^ghost in the shell\b/, /^elfen lied\b/, /^deadman wonderland\b/, /^terra formars\b/,
  /^ajin\b/, /^parasyte\b/, /^kiseijuu\b/, /^black butler\b/, /^kuroshitsuji\b/, /^the promised neverland\b/, /^yakusoku no neverland\b/,
  /^1602\b/, /^marvel 1602\b/, /^cómo se hace un cómic\b/, /^como se hace un comic\b/, /^understanding comics\b/, /^making comics\b/,
  /^spy family\b/, /^spy x family\b/, /^sm nana\b/, /^patos\b/, /^curso completo de comic\b/, /^el arte de volar\b/, /^persepolis\b/,
  /^bone\b/, /^instituto ouran\b/, /^ouran high school\b/,
];

/**
 * ¿Es un cómic, historieta, novela gráfica o manga?
 * No usamos las materias de Open Library (casi toda novela famosa tiene una adaptación en cómic),
 * sino el autor, el título y, como pista fuerte, la sinopsis.
 */
export function isComicOrGraphic(d) {
  const author = normalize((d.author_name || d.authors || []).join(' | '));
  if (COMIC_AUTHOR_RE.test(author)) return true;
  const nt = normalize(d.title || '');
  if (COMIC_TITLE_PATTERNS.some((re) => re.test(nt))) return true;
  // "La casa de muñecas" de Neil Gaiman es el volumen 2 de Sandman.
  if (/^la casa de munecas\b/.test(nt) && /gaiman/i.test(author)) return true;
  return false;
}

export function isSagaByMeta(d) {
  const subs = d.subject || [];
  const authorsJoined = (d.author_name || []).join(' | ');
  if (SAGA_AUTHOR_RE.test(authorsJoined)) return true;
  for (const s of subs) {
    if (SAGA_SUBJECT_PATTERNS.some((r) => r.test(s))) return true;
  }
  const title = normalize(d.title || '');
  if (SAGA_TITLE_PATTERNS.some((r) => r.test(title))) return true;
  // numeración explícita de serie: "Book 2", "#3", "Libro II", "Parte 2"
  if (/\b(book|libro|volume|vol\.?|tomo|part|parte)\s*(\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b/i.test(d.title || '')) return true;
  if (/\b(n[ºo°]|nro\.?|núm\.?|num\.?)\s*\d+/i.test(d.title || '')) return true;
  if (/#\s?\d+/.test(d.title || '')) return true;
  return false;
}

// --- Clasificación de género ----------------------------------------------

const FICTION_GENRES = new Set([
  'Fantasía', 'Ciencia ficción', 'Terror', 'Misterio y policial', 'Thriller y suspense', 'Romance',
  'Novela histórica', 'Aventura', 'Humor', 'Cómic y novela gráfica', 'Poesía', 'Teatro', 'Juvenil', 'Clásico', 'Narrativa contemporánea',
]);

// Dramaturgos reconocidos: sus obras se clasifican como Teatro (las materias "Drama" de Open Library
// aparecen también en novelas adaptadas, por eso no basta con mirar las materias).
const PLAYWRIGHT_RE = /(shakespeare|arthur miller|tennessee williams|george bernard shaw|molière|molier\b|jean racine|racine\b|pierre corneille|samuel beckett|eugène ionesco|eugene ionesco|bertolt brecht|antón chéjov|anton chejov|antón pavlovich chéjov|henrik ibsen|august strindberg|federico garcía lorca|lorca|calderón de la barca|pedro calderón|lope de vega|alejandro casona|miguel mihura|jardiel poncela|alfonso sastre|antonio buero vallejo|buero vallejo|edward albee|eugene o'neill|eugène o'neill|thornton wilder|jean anouilh|luigi pirandello|dario fo|carlo goldoni|wole soyinka|athol fugard|tony kushner|sophocles|sófocles|sofocles|euripides|eurípides|eschylus|esquilo|aristophanes|aristófanes|aristofanes)/i;
const PLAY_TITLE_RE = /(importancia de llamarse ernesto|importance of being earnest|esperando a godot|waiting for godot|seis personajes en busca de autor|la cantante calva|casa de muñecas|casa de munecas|sombrero de tres picos|el gran teatro del mundo|fuenteovejuna|la vida es sueño|la vida es sueno|el burlador de sevilla|don juan tenorio|los cuernos de don friolera|luces de bohemia|bajarse al moro|cinco horas con mario|\bfausto\b|\bfaust\b|el método granh sol|el metodo granh sol)/i;

const GENRE_RULES = [
  // [género, familia, regex]
  // Nota: no usamos las materias de cómic/manga para clasificar porque Open Library las mezcla
  // con adaptaciones y ediciones ajenas a la obra (casi todo libro popular tiene alguna).
  ['Poesía', 'ficcion', /\bpoetry\b|\bpoems\b|poesía|poesia|poetas/i],
  ['Fantasía', 'ficcion', /fantasy|fantasía|fantasia|wizards|dragons|magic realism|imaginary places|high fantasy|epic fantasy|paranormal fiction|fairy tales|cuentos de hadas/i],
  ['Ciencia ficción', 'ficcion', /science fiction|sci-fi|ciencia ficción|ciencia ficcion|dystopia|distop|time travel|androids?|extraterrestrial|alien|space and time|cyberpunk|post-apocalyptic|hard science|space warfare|space flight|interplanetary|utopias|dystopias/i],
  ['Terror', 'ficcion', /horror|terror|ghost stories|vampires|zombies|occult|supernatural fiction|gothic fiction|monsters|demonology|werewolves|witches/i],
  ['Thriller y suspense', 'ficcion', /thriller|suspense|espionage|spy stories|psychological fiction|crime fiction|legal stories/i],
  ['Misterio y policial', 'ficcion', /mystery|detective|policial|murder|crime\b|private investigator|police\b|forensic/i],
  ['Romance', 'ficcion', /romance|romantic fiction|love stories|contemporary romance|rom-com|chick lit|regency romance|romance fiction/i],
  ['Novela histórica', 'ficcion', /historical fiction|novela hist[oó]rica|history[^|]*fiction|fiction[^|]*history|19th century[^|]*fiction|18th century[^|]*fiction|world war, 1939-1945[^|]*fiction|holocaust[^|]*fiction|civil war[^|]*fiction|regency fiction/i],
  ['Aventura', 'ficcion', /adventure|aventura|sea stories|treasure|survival|shipwrecks|castaways|voyages and travels|quests|expeditions/i],
  ['Humor', 'ficcion', /humorous|humor\b|satire|sátira|comic science fiction|wit and humor/i],
  ['Juvenil', 'ficcion', /young adult fiction|juvenile fiction|children's fiction|adolescent|coming of age/i],
  ['Clásico', 'ficcion', /classic|classical literature|english literature|russian literature|french literature|american literature|literatura|19th century literature|18th century literature|victorian/i],
  // No ficción
  ['Biografía y memorias', 'no_ficcion', /biography|autobiography|memoir|diaries|journals|biografía|biografia|memorias|correspondence|letters\b/i],
  ['Historia', 'no_ficcion', /history|historia|world war|holocaust|nazi|revolution|civilization|chronology|antiquities|archaeology|empires|middle ages|renaissance/i],
  ['Divulgación científica', 'no_ficcion', /science|physics|cosmology|astronomy|evolution|biology|neuroscience|mathematics|genetics|chemistry|geology|natural history|ciencia|divulgación|divulgacion|quantum|relativity|anthropology|human evolution|brain|intelligence/i],
  ['Filosofía', 'no_ficcion', /philosophy|filosofía|filosofia|ethics|metaphysics|stoicism|existentialism|epistemology|logic\b|conduct of life|political philosophy|religion and philosophy/i],
  ['Psicología', 'no_ficcion', /psychology|psicología|psicologia|psychoanalysis|psychiatry|cognitive|emotions|behavior|trauma|mental illness|depression|anxiety/i],
  ['Sociología y antropología', 'no_ficcion', /sociology|anthropology|sociología|sociologia|antropología|culture|cultural|society|social conditions|social life and customs|ethnology|race relations|feminism|gender|women's studies|class\b/i],
  ['Política', 'no_ficcion', /politics|political science|government|democracy|política|politica|ideolog|nationalism|imperialism|communism|socialism|foreign relations|public administration/i],
  ['Economía', 'no_ficcion', /economics|economía|economia|capitalism|globalization|economic history|economic conditions|financial crises|debt|money|trade|commerce/i],
  ['Ensayo y crítica', 'no_ficcion', /essays|ensayos|criticism|literary criticism|social commentary|addresses|speeches|philosophy of/i],
  ['Viajes', 'no_ficcion', /travel|viajes|voyages|exploration|description and travel|expeditions/i],
  ['Cocina', 'no_ficcion', /cooking|cookbook|gastronomy|cocina|recipes|food habits|food\b/i],
  ['Arte y música', 'no_ficcion', /\bart\b|music|painting|architecture|photography|arte|música|musica|cinema|film|design|sculpture|opera|jazz/i],
  ['Religión y espiritualidad', 'no_ficcion', /religion|theology|bible|spirituality|religión|religion|teología|teologia|christianity|islam|judaism|buddhism|hinduism|catholic church|saints|mythology/i],
  ['Naturaleza', 'no_ficcion', /nature|animals|birds|ecology|plants|environment|wildlife|botany|zoology|climate|conservation/i],
  ['Medicina y salud', 'no_ficcion', /medicine|anatomy|disease|epidemic|public health|medicina|salud|surgery|physiology|nursing|pharmacology|cancer|epidemiology/i],
  ['Tecnología', 'no_ficcion', /technology|computers|internet|artificial intelligence|tecnología|tecnologia|engineering|inventions|machines|electronics|software/i],
  ['Periodismo y crónica', 'no_ficcion', /journalism|reportage|periodismo|crónica|cronica|investigative reporting|mass media|press\b/i],
];

const FICTION_SUBJECT_RE = /(?<!non[- ])\b(fiction|novels?|novela|short stories|cuentos|poetry|drama|juvenile|young adult)\b/i;
const FICTION_GENRE_FALLBACK = new Set(['Fantasía', 'Ciencia ficción', 'Terror', 'Misterio y policial', 'Thriller y suspense', 'Romance', 'Novela histórica', 'Aventura', 'Humor', 'Cómic y novela gráfica', 'Poesía', 'Teatro', 'Juvenil', 'Clásico', 'Narrativa contemporánea']);

export function classifyGenre(d) {
  const subs = (d.subject || []).join(' | ');
  const authorsJoined = (d.author_name || []).join(' | ');
  if (PLAYWRIGHT_RE.test(authorsJoined) || PLAY_TITLE_RE.test(d.title || '')) {
    return { genre: 'Teatro', family: 'ficcion' };
  }
  // ¿La obra es claramente de ficción? (evitamos que "non-fiction" cuente como ficción)
  const hasFictionSubject = (d.subject || []).some((s) => {
    // "graphic novels" / "comic books" no convierten un ensayo en ficción.
    const cleaned = s.replace(/comics?\s*&\s*graphic novels?[^|]*|graphic novels?|comic books?[^|]*/gi, ' ');
    return /(?<!non[- ])\b(fiction|novels?|novela|fictional works|juvenile fiction|young adult fiction|children's fiction)\b/i.test(cleaned);
  });
  const score = new Map();
  for (const [genre, family, re] of GENRE_RULES) {
    const m = subs.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'));
    if (m) score.set(genre, (score.get(genre) || 0) + Math.min(3, m.length));
  }
  // Si hay materias de ficción, nos quedamos solo con géneros de ficción. Los temas históricos
  // o psicológicos de una novela no deben convertirla en no ficción.
  const candidates = hasFictionSubject ? GENRE_RULES.filter(([, fam]) => fam === 'ficcion') : GENRE_RULES;
  let best = null, bestScore = 0, family = 'no_ficcion';
  for (const [genre, fam] of candidates) {
    const sc = score.get(genre) || 0;
    if (sc > bestScore) { best = genre; bestScore = sc; family = fam; }
    else if (sc === bestScore && sc > 0 && best === null) { best = genre; family = fam; }
  }
  if (!best) {
    if (hasFictionSubject || FICTION_SUBJECT_RE.test(subs)) { best = 'Narrativa contemporánea'; family = 'ficcion'; }
    else { best = 'No ficción'; family = 'no_ficcion'; }
  }
  if (FICTION_GENRE_FALLBACK.has(best)) family = 'ficcion';
  return { genre: best, family };
}

// --- Wikipedia (es) --------------------------------------------------------

export const SAGA_WIKI_RE = /(trilogía|trilogia|tetralogía|tetralogia|pentalogía|hexalogía|heptalogía|secuela|precuela|primera parte de|segunda parte de|tercera parte de|cuarta parte de|quinta parte de|saga de|serie de novelas|serie de libros|serie de fantasía|serie de ciencia ficción|continuación de|continuacion de|última entrega de|volumen de la serie|pertenece a (la|una) (serie|saga|trilogía|colección)|forma parte de (la|una) (serie|saga|trilogía|colección)|primer[oa] (libro|entrega|parte|volumen) de (la |una )?(serie|saga|trilogía|colección)|(segunda|tercera|cuarta|quinta|sexta|séptima|octava|novena|décima) (historia|entrega|parte|novela) de|libro (número |n\.? ?)?(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) de|volumen (dos|tres|cuatro|cinco|\d+)|continuará|continuara|última parte de la serie|final de la serie|cierre de la trilogía)/i;

export function sagaFlags(extract) {
  const m = (extract || '').match(new RegExp(SAGA_WIKI_RE.source, 'gi'));
  return m ? [...new Set(m.map((x) => x.toLowerCase()))] : [];
}
