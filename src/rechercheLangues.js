// Les mots de la recherche, langue par langue (le français est dans
// comprendreRecherche.js). Écrits sans accents ni majuscules, comme la phrase
// quand on la lit.
//   ages  : expressions de « entre », « moins de », « plus de », âge exact
//   postes: mot de tous les jours → famille de postes (POSTES_MOTS)
//   lieu  : mots qui annoncent une ville ; lieuMaj : seulement devant une majuscule
const m = (s) => s.split('|')
export const LEXIQUES = {
  en: {
    ages: [/ (?:between |aged |from )?(\d{1,2}) (?:and|to) (\d{1,2})(?: years? olds?| years?| yo)? /, / (?:under|below|younger than|less than|u) ?(\d{1,2})s?(?: years? olds?| years?| yo)? /, / (?:over|above|older than|more than) (\d{1,2})s?(?: years? olds?| years?| yo)? /, / (\d{1,2}) (?:years? olds?|years?|yo) /],
    sports: { foot: m('soccer|footballer|football'), basket: m('basketball player'), 'football-us': m('american football|nfl') },
    postes: { Attaquant: m('striker|forward|attacker'), 'Avant-centre': m('centre forward|center forward|number 9'), Gardien: m('goalkeeper|keeper|goalie'), Ailier: m('winger'), 'Latéral': m('full back|fullback'), 'Défenseur': m('defender|centre back|center back'), Milieu: m('midfielder|midfield'), Meneur: m('point guard|playmaker'), Pivot: m('center|pivot') },
    femmes: m('women|woman|girls|girl|female|females|womens'), hommes: m('men|man|boys|boy|male|males|mens'),
    sansClub: m('without a club|without club|no club|free agent|unattached'), centreFormation: m('in an academy|in academy|academy player|academy|youth academy'),
    niveaux: { national: m('national level|national|semi pro|semi professional'), pro: m('professional|professionals|pro'), regional: m('regional level|regional'), departemental: m('county level|county|district') },
    lieu: m('in|near|around|at'), lieuMaj: m('from|of'),
    vides: 'a an the i we am looking look for search find need want who that with and or to of from in near around at level player players athlete athletes talent talents young year years old aged team sport position city region my me some any please is are plays playing',
  },
  es: {
    ages: [/ (?:entre |de )?(\d{1,2})(?: anos)? (?:y|a) (\d{1,2}) anos /, / (?:menor(?:es)? de|menos de|sub) ?(\d{1,2})(?: anos)? /, / (?:mayor(?:es)? de|mas de) (\d{1,2})(?: anos)? /, / (?:de )?(\d{1,2}) anos /],
    sports: { foot: m('futbolista|futbol'), basket: m('basquetbol|basquet|baloncesto') },
    postes: { Attaquant: m('delantero|delantera|atacante'), 'Avant-centre': m('delantero centro|numero 9|ariete'), Gardien: m('portero|portera|arquero|arquera|guardameta'), Ailier: m('extremo|extrema'), 'Latéral': m('lateral'), 'Défenseur': m('defensa|defensor|defensora|zaguero'), Milieu: m('centrocampista|mediocampista|volante|medio'), Meneur: m('base|armador|armadora'), Pivot: m('pivot|pivote') },
    femmes: m('mujeres|mujer|chicas|chica|femenino|femenina|jugadora|jugadoras|portera|arquera|delantera|futbolista femenina'), hommes: m('hombres|hombre|chicos|chico|masculino'),
    sansClub: m('sin club|sin equipo|agente libre'), centreFormation: m('en una cantera|en la cantera|en cantera|en una academia|cantera|academia'),
    niveaux: { national: m('nivel nacional|nacional|semiprofesional'), pro: m('profesional|profesionales|pro'), regional: m('nivel regional|regional|autonomico'), departemental: m('provincial|departamental') },
    lieu: m('en|cerca'), lieuMaj: m('de|por'),
    vides: 'un una el la los las de del en y o con que quien busco buscamos busca buscar necesito quiero encontrar jugador jugadora jugadores jugadoras deportista atleta atletas talento talentos joven jovenes ano anos edad nivel posicion ciudad region cerca por para mi nos',
  },
  pt: {
    ages: [/ (?:entre |de )?(\d{1,2})(?: anos)? (?:e|a) (\d{1,2}) anos /, / (?:com menos de|menor(?:es)? de|menos de|abaixo de|sub) ?(\d{1,2})(?: anos)? /, / (?:com mais de|maior(?:es)? de|mais de|acima de) (\d{1,2})(?: anos)? /, / (?:de |com )?(\d{1,2}) anos /],
    sports: { foot: m('futebolista|futebol'), basket: m('basquetebol|basquete|basquetebol') },
    postes: { Attaquant: m('avancado|avancada|atacante'), 'Avant-centre': m('ponta de lanca|centroavante|numero 9'), Gardien: m('guarda redes|goleiro|goleira|guarda-redes'), Ailier: m('extremo|extrema|ponta'), 'Latéral': m('lateral'), 'Défenseur': m('defesa|defensor|zagueiro|zagueira|central'), Milieu: m('medio|meio campo|meio campista|volante'), Meneur: m('base|armador|armadora'), Pivot: m('poste|pivo|pivot') },
    femmes: m('mulheres|mulher|raparigas|rapariga|meninas|menina|feminino|feminina|jogadora|jogadoras|uma guarda redes|goleira|avancada'), hommes: m('homens|homem|rapazes|rapaz|meninos|menino|masculino'),
    sansClub: m('sem clube|sem equipa|sem time|agente livre'), centreFormation: m('em academia|na academia|na formacao|em formacao|na base|academia'),
    niveaux: { national: m('nivel nacional|nacional|semiprofissional'), pro: m('profissional|profissionais|pro'), regional: m('nivel regional|regional|estadual'), departemental: m('distrital|departamental|municipal') },
    lieu: m('em|no|na|perto'), lieuMaj: m('de|do|da'),
    vides: 'um uma o a os as de do da dos das em no na e ou com que quem procuro procuramos procura procurar preciso quero encontrar jogador jogadora jogadores jogadoras desportista esportista atleta atletas talento talentos jovem jovens ano anos idade nivel posicao cidade regiao perto por para',
  },
  de: {
    ages: [/ (?:zwischen |von )?(\d{1,2}) (?:und|bis) (\d{1,2})(?: jahren?| jahre alt)? /, / (?:unter|junger als|u) ?(\d{1,2})(?: jahren?)? /, / (?:uber|alter als|ab) (\d{1,2})(?: jahren?)? /, / (\d{1,2}) (?:jahre alt|jahren?|jahrige[rsn]?) /],
    sports: { foot: m('fussball|fußball|fussballer|fußballer|fussballerin|fußballerin'), basket: m('basketballer|basketballerin|basketball') },
    postes: { Attaquant: m('sturmer|sturmerin|angreifer|angreiferin'), 'Avant-centre': m('mittelsturmer|mittelsturmerin|nummer 9'), Gardien: m('torwart|torhuter|torhuterin|torfrau|torwartin|keeper'), Ailier: m('flugelspieler|flugelspielerin|flugel'), 'Latéral': m('aussenverteidiger|außenverteidiger'), 'Défenseur': m('verteidiger|verteidigerin|abwehrspieler|innenverteidiger'), Milieu: m('mittelfeldspieler|mittelfeldspielerin|mittelfeld'), Meneur: m('point guard|spielmacher|spielmacherin|aufbauspieler|aufbauspielerin'), Pivot: m('center|kreislaufer') },
    femmes: m('frauen|frau|madchen|weiblich|damen|spielerin|spielerinnen|torhuterin|sturmerin|torfrau|torwartin'), hommes: m('manner|mann|jungen|junge|mannlich|herren'),
    sansClub: m('ohne verein|ohne club|vereinslos|vereinslose|vereinsloser|vereinslosen'), centreFormation: m('im leistungszentrum|im nachwuchsleistungszentrum|in einer akademie|nachwuchsleistungszentrum|leistungszentrum|akademie|nlz'),
    niveaux: { national: m('national|nationale ebene|halbprofi'), pro: m('profi|profis|professionell|pro'), regional: m('regional|regionalliga|verbandsliga'), departemental: m('kreisliga|bezirksliga|bezirk|kreis') },
    lieu: m('in|bei|nahe|um'), lieuMaj: m('aus|von'),
    vides: 'ein eine einen einer eines der die das den dem des in im bei aus von und oder mit wer suche suchen sucht finden finde brauche will mochte ich wir spieler spielerin spielerinnen sportler sportlerin athlet athletin athleten talent talente jung junge junger jungen jahr jahre jahren alt alter position stadt region nahe um niveau ab',
  },
  it: {
    ages: [/ (?:tra i |tra |fra |dai |da )?(\d{1,2})(?: anni)? (?:e i|e|ai|a) (\d{1,2}) anni /, / (?:sotto i|con meno di|meno di|under|u) ?(\d{1,2})(?: anni)? /, / (?:sopra i|con piu di|piu di|over) (\d{1,2})(?: anni)? /, / (?:di )?(\d{1,2}) anni /],
    sports: { foot: m('calciatore|calciatrice|calcio'), basket: m('pallacanestro|basket|cestista') },
    postes: { Attaquant: m('attaccante'), 'Avant-centre': m('centravanti|prima punta|numero 9'), Gardien: m('portiere|portiera'), Ailier: m('ala'), 'Latéral': m('terzino'), 'Défenseur': m('difensore|difensora'), Milieu: m('centrocampista'), Meneur: m('playmaker|play'), Pivot: m('centro|pivot') },
    femmes: m('donne|donna|ragazze|ragazza|femminile|calciatrice|giocatrice|giocatrici|portiera'), hommes: m('uomini|uomo|ragazzi|ragazzo|maschile'),
    sansClub: m('senza club|senza squadra|svincolato|svincolata|svincolati'), centreFormation: m('in un settore giovanile|nel settore giovanile|in settore giovanile|settore giovanile|in accademia|accademia'),
    niveaux: { national: m('livello nazionale|nazionale|semiprofessionista'), pro: m('professionista|professionisti|pro'), regional: m('livello regionale|regionale'), departemental: m('provinciale') },
    lieu: m('a|ad|vicino|in'), lieuMaj: m('di|da'),
    vides: 'un uno una il lo la i gli le di del della da in a ad e o con che chi cerco cerchiamo cerca cercare trovare voglio serve giocatore giocatrice giocatori giocatrici sportivo sportiva atleta atleti talento talenti giovane giovani anno anni eta livello ruolo posizione citta regione vicino per',
  },
  ar: {
    ages: [/ (?:بين |من )?(\d{1,2}) (?:و|الى|إلى|حتى) ?(\d{1,2})(?: سنة| سنوات| عاما| عام)? /, / (?:اقل من|أقل من|تحت|دون) (\d{1,2})(?: سنة| سنوات| عاما| عام)? /, / (?:اكثر من|أكثر من|فوق) (\d{1,2})(?: سنة| سنوات| عاما| عام)? /, / (?:عمره |عمرها )?(\d{1,2}) (?:سنة|سنوات|عاما|عام) /],
    sports: { foot: m('كرة القدم|كرة قدم'), basket: m('كرة السلة|كرة سلة'), hand: m('كرة اليد|كرة يد'), volley: m('الكرة الطائرة|كرة طائرة') },
    postes: { Attaquant: m('مهاجم|مهاجمة'), 'Avant-centre': m('راس حربة|رأس حربة'), Gardien: m('حارس مرمى|حارسة مرمى|حارس|حارسة'), Ailier: m('جناح'), 'Latéral': m('ظهير'), 'Défenseur': m('مدافع|مدافعة'), Milieu: m('لاعب وسط|لاعبة وسط|وسط'), Meneur: m('صانع العاب|صانع ألعاب|صانعة ألعاب|صانعة العاب'), Pivot: m('لاعب ارتكاز|ارتكاز') },
    femmes: m('نساء|سيدات|بنات|فتيات|لاعبة|لاعبات|حارسة|مهاجمة|مدافعة|صانعة'), hommes: m('رجال|ذكور|شباب|اولاد|أولاد'),
    sansClub: m('بدون نادي|بدون ناد|بلا ناد|لاعب حر'), centreFormation: m('في اكاديمية|في أكاديمية|في مركز تكوين|اكاديمية|أكاديمية'),
    niveaux: { national: m('مستوى وطني|وطني'), pro: m('محترف|محترفة|محترفين'), regional: m('مستوى جهوي|جهوي|اقليمي|إقليمي'), departemental: m('محلي|ولائي') },
    lieu: m('في|قرب|بالقرب'), lieuMaj: [],
    vides: 'في من عن الى إلى مع أو او و الذي التي ابحث أبحث نبحث اريد أريد لاعب لاعبة لاعبين لاعبات رياضي رياضية رياضيين موهبة مواهب شاب عمر عمره عمرها سنة سنوات عام عاما مستوى مركز مدينة قرب بالقرب بعمر',
  },
}
