# Récolte les clubs, fédérations et centres de formation de Wikidata (CC0).
#
#   python3 outils/organisations/collecter.py <dossier de travail>
#   node    outils/organisations/generer.mjs  <dossier de travail>
#
# Chaque réponse est gardée dans le dossier de travail : relancer reprend là
# où l'on s'est arrêté. Le serveur accepte peu de requêtes à la fois, d'où
# les quatre fils et les pauses.
import hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

DOSSIER = sys.argv[1]
os.makedirs(f'{DOSSIER}/cache', exist_ok=True)

SPORTS = {
  'foot': 'Q2736 Q606060', 'futsal': 'Q171401', 'basket': 'Q5372 Q2887217 Q210550', 'volley': 'Q1734', 'beach-volley': 'Q4543',
  'hand': 'Q8418', 'rugby': 'Q5849 Q5378 Q270102', 'rugby-13': 'Q10962', 'football-us': 'Q41323 Q692853',
  'foot-aus': 'Q50776', 'gaelique': 'Q204632 Q213711 Q601972', 'baseball': 'Q5369', 'softball': 'Q171038', 'cricket': 'Q5375',
  'hockey': 'Q41466', 'hockey-gazon': 'Q1455', 'rink-hockey': 'Q1748406', 'floorball': 'Q206763', 'crosse': 'Q185851',
  'netball': 'Q231200', 'water-polo': 'Q7707', 'kabaddi': 'Q148636',
  'tennis': 'Q847', 'padel': 'Q1582389', 'badminton': 'Q7291', 'pingpong': 'Q3930', 'squash': 'Q133201',
  'athle': 'Q542', 'nat': 'Q31920 Q6388', 'triathlon': 'Q10980', 'cyclo': 'Q3609 Q2215841 Q335638 Q520611 Q221635 Q215184',
  'aviron': 'Q159354', 'canoe': 'Q213934 Q20856109', 'voile': 'Q14085739 Q192520', 'escalade': 'Q1541373',
  'gym': 'Q43450 Q326827 Q61465', 'haltero': 'Q83462', 'equitation': 'Q902378 Q211773', 'golf': 'Q5377',
  'tir': 'Q206989', 'tir-arc': 'Q108429', 'box': 'Q32112', 'mma': 'Q114466', 'kickboxing': 'Q178678 Q120931',
  'judo': 'Q11420', 'karate': 'Q11419', 'taekwondo': 'Q36389', 'lutte': 'Q42486 Q327223', 'escrime': 'Q12100', 'sumo': 'Q40561',
  'ski': 'Q130949 Q186222 Q15621650 Q179687 Q7718 Q189472 Q201965', 'snow': 'Q178131', 'biathlon': 'Q166788',
  'patinage': 'Q192431 Q38108 Q193654', 'bobsleigh': 'Q177275 Q186190', 'curling': 'Q136851',
  'karting': 'Q192420 Q5386 Q5367', 'moto': 'Q328716 Q215862 Q17163326 Q750080', 'skate': 'Q842284', 'surf': 'Q159992',
  'esport': 'Q300920',
}
# Ce qu'on garde : des organisations où l'on s'inscrit, jamais une saison, un
# match ou une équipe nationale (les sélections passent par les fédérations).
GARDER = re.compile(r'\b(club|team|federation|association|governing body|sports organi[sz]ation|franchise|sports? school|sports academy|'
                    r'football academy|swimming school|ski school|martial arts school|training cent(re|er)|sports program|athletics program)\b', re.I)
ECARTER = re.compile(r'national (?!sport|training).*(team|football)|olympic|world cup|uefa|fifa|cup\b|season|match|game|defunct|former|venue|list|league|'
                     r'competition|tournament|championship|honorary|rivalry|supporters|booster|stadium|award|template|edition|final|draft|anniversary|'
                     r'\bopen\b|speedway at|at auto club|challenger|classic$|club med|trophy|fictional|superhero|wrestling stable|tag team|davis|all-team|'
                     r'all-america|chess|media|social|private|gentlemen|country club|health|beach club|car club|relocation|proposed|youth association|'
                     r'type of|clubhouse|anthem|creators|team sport|jersey|trial|pursuit|race$|sprint$|scratch|u-?1[79]|under-|reserve|referee|'
                     r'representation|neighborhood|cultural|professional association|trade association|disability|deerlijk|boyac|team europe|'
                     r'team north|national sports team|multinational|team event|team tennis|fan club|history of|club names|relay|auto club 400|association football (?!club|team|academy|federation)|association football$', re.I)

def demander(requete, essais=4):
    nom = f"{DOSSIER}/cache/{hashlib.md5(requete.encode()).hexdigest()}.json"
    if os.path.exists(nom): return json.load(open(nom))
    corps = urllib.parse.urlencode({'query': requete}).encode()
    for i in range(essais):
        try:
            r = urllib.request.Request('https://query.wikidata.org/sparql', corps,
                                       {'Accept': 'application/sparql-results+json', 'User-Agent': 'open-data-import/1.0'})
            brut = json.load(urllib.request.urlopen(r, timeout=70))['results']['bindings']
            lignes = [{k: v['value'].replace('http://www.wikidata.org/entity/', '') for k, v in b.items()} for b in brut]
            with open(nom + '.tmp', 'w') as f: json.dump(lignes, f)
            os.replace(nom + '.tmp', nom)
            return lignes
        except urllib.error.HTTPError as e:
            erreur = e; time.sleep(int(e.headers.get('Retry-After') or 5 * (i + 1)))
        except Exception as e:
            erreur = e; time.sleep(4 * (i + 1))
    print('ABANDON', erreur, requete[:150], flush=True)
    return None

wd = lambda ids: ' '.join('wd:' + x for x in ids)
def nature(label):
    if re.search(r'federation|governing body|football association|sports? association|(ball|tennis|badminton|bandy|hockey|swimming|rowing|skiing|biathlon|gymnastics|athletics|shooting sport) associations?\b|athletic association', label, re.I): return 'f'
    return 'a' if re.search(r'academy|school|training cent', label, re.I) else 'c'

def types_de(q):
    return q, demander(f'SELECT ?t (COUNT(?c) AS ?n) WHERE {{ ?c wdt:P641 wd:{q}; wdt:P31 ?t }} GROUP BY ?t') or []

CHAMPS = 'OPTIONAL { ?c wdt:P17 ?p } OPTIONAL { ?c wikibase:sitelinks ?s } FILTER NOT EXISTS { ?c wdt:P576 [] }'
def membres(tache):
    cle, condition, genre = tache
    return cle, genre, demander(f"SELECT ?c {'' if genre else '?t '}?p ?s WHERE {{ {condition} {CHAMPS} }}")

def noms(ids):
    langues = 'fr,mul,en,es,pt,it,de,nl,pl,sv,nb,nn,da,fi,cs,sk,hr,sl,hu,ro,tr,id,vi,ca,eu,gl,et,lv,lt,is,ga,cy,sq,az,sr,bg,ru,uk,el,ar,fa,he,ja,ko,zh,th'
    return demander(f'SELECT ?c ?cLabel WHERE {{ VALUES ?c {{ {wd(ids)} }} SERVICE wikibase:label {{ bd:serviceParam wikibase:language "{langues}" }} }}') or []

with ThreadPoolExecutor(4) as ex:
    debut = time.time()
    tous_q = [(s, q) for s, qs in SPORTS.items() for q in qs.split()]
    types = dict(ex.map(types_de, [q for _, q in tous_q]))
    ids = sorted({x['t'] for v in types.values() for x in v if re.fullmatch(r'Q\d+', x['t'])})
    L = {}
    for r in ex.map(lambda l: demander(f'SELECT ?t ?l WHERE {{ VALUES ?t {{ {wd(l)} }} ?t rdfs:label ?l FILTER(lang(?l)="en") }}') or [],
                    [ids[i:i + 300] for i in range(0, len(ids), 300)]):
        L.update({x['t']: x['l'] for x in r})
    bons = {t: nature(l) for t, l in L.items() if GARDER.search(l) and not ECARTER.search(l)}
    print(f'{time.time() - debut:.0f}s, {len(bons)} genres gardés sur {len(ids)}', flush=True)
    json.dump({t: [L[t], g] for t, g in bons.items()}, open(f'{DOSSIER}/genres.json', 'w'), ensure_ascii=False, indent=0)

    taches = []
    for s, q in tous_q:
        siens = [x for x in types[q] if x['t'] in bons]
        if sum(int(x['n']) for x in types[q]) < 150000:
            # Sans l'optimiseur, qui partait des genres et non du sport.
            taches.append((s, f"hint:Query hint:optimizer 'None'. ?c wdt:P641 wd:{q}. ?c wdt:P31 ?t. FILTER(?t IN ({','.join('wd:' + x['t'] for x in siens)}))", None))
        else:
            taches += [(s, f"?c wdt:P31 wd:{x['t']}; wdt:P641 wd:{q}.", bons[x['t']]) for x in siens if int(x['n']) > 3]
    print(len(taches), 'requêtes', flush=True)
    sans = 'FILTER NOT EXISTS { ?c wdt:P641 [] }'
    taches += [('foot', f'?c wdt:P31 wd:Q476028. {sans}', 'c'), ('omnisports', f'?c wdt:P31 wd:Q847017. {sans}', 'c'),
               ('omnisports', '?c wdt:P31 wd:Q13580678.', 'c'), ('omnisports', f'?c wdt:P31/wdt:P279* wd:Q2485448. {sans}', 'f')]
    orgs = {}
    for s, g, lignes in ex.map(membres, taches):
        for x in lignes or []:
            if not re.fullmatch(r'Q\d+', x['c']): continue
            o = orgs.setdefault(x['c'], {'sports': set(), 'pays': set(), 'liens': 0, 'genres': set()})
            o['sports'].add(s); o['genres'].add(g or bons[x['t']]); o['liens'] = max(o['liens'], int(x.get('s', 0)))
            if x.get('p'): o['pays'].add(x['p'])
    print(f'{time.time() - debut:.0f}s, {len(orgs)} organisations', flush=True)

    cles = sorted(orgs)
    for r in ex.map(noms, [cles[i:i + 400] for i in range(0, len(cles), 400)]):
        for x in r: orgs[x['c']]['nom'] = x['cLabel']
    pays = {x['p']: x['iso'] for x in demander('SELECT ?p ?iso WHERE { ?p wdt:P297 ?iso }')}
    connus = [k for k in cles if orgs[k]['liens'] >= 8]
    sigles = {}
    def alias(l): return demander(f'SELECT ?c ?a WHERE {{ VALUES ?c {{ {wd(l)} }} ?c skos:altLabel|wdt:P1813 ?a. FILTER(strlen(?a) < 6 && (lang(?a) IN ("fr", "en", "mul", "es", "de", "it", "pt"))) }}') or []
    for r in ex.map(alias, [connus[i:i + 300] for i in range(0, len(connus), 300)]):
        for x in r:
            a = x['a'].replace('.', '').strip()
            if re.fullmatch(r'[A-ZÀ-Ý0-9]{2,5}', a) and a not in sigles.setdefault(x['c'], []): sigles[x['c']].append(a)
    json.dump({k: v[:3] for k, v in sigles.items() if v}, open(f'{DOSSIER}/sigles.json', 'w'), ensure_ascii=False)
    print(f'{time.time() - debut:.0f}s, fini', flush=True)

json.dump({'pays': pays, 'orgs': [{'id': k, 'nom': o.get('nom'), 'pays': sorted(o['pays']), 'sports': sorted(o['sports']),
           'genres': sorted(o['genres']), 'liens': o['liens']} for k, o in orgs.items()]},
          open(f'{DOSSIER}/brut.json', 'w'), ensure_ascii=False)
