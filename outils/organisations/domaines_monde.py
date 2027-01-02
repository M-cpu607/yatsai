# Les fins d'e-mail des clubs du monde, d'après leur site officiel (Wikidata, CC0).
#
#   pip install tldextract
#   python3 outils/organisations/domaines_monde.py <dossier de collecter.py>
#
# Écrit domaines-du-monde.txt : domaine | p (club professionnel) ou
# f (fédération) | noms. Est professionnel le club qui joue, ou a joué ces
# dernières saisons, dans un championnat de ligues-pro.txt, ou que nomme
# clubs-pro.txt. Une fois le
# fichier poussé, la base le charge (rien n'en est retiré) :
#   select net.http_get('https://raw.githubusercontent.com/<dépôt>/<commit>/outils/organisations/domaines-du-monde.txt');
#   select public.importer_domaines_clubs(content) from net._http_response where id = <numéro rendu>;
#
# Un recruteur
# dont l'e-mail finit ainsi reçoit le badge sans décision humaine, et le badge
# ouvre les échanges avec les mineurs : dans le doute, le club n'y est pas et
# sa demande passe par la modération. Sont écartés :
#   - les sites qui ne portent pas le nom du club (hébergeurs, ligues, journaux) ;
#   - ceux d'une entreprise, d'une ville ou d'une école : trop de monde y a une
#     adresse sans travailler au club ;
#   - les clubs peu connus dont le registre ne dit pas l'âge du nom de domaine :
#     il a pu expirer et être racheté ;
#   - les homonymes d'un club bien plus connu.
import collections, hashlib, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import tldextract

DOSSIER = sys.argv[1]
ICI = os.path.dirname(os.path.abspath(__file__))
CACHE = f'{DOSSIER}/cache-domaines'
os.makedirs(CACHE, exist_ok=True)
orgs = {x['id']: x for x in json.load(open(f'{DOSSIER}/brut.json'))['orgs']}


def demander(r):
    f = f'{CACHE}/{hashlib.md5(r.encode()).hexdigest()}.json'
    if os.path.exists(f): return json.load(open(f))
    for i in range(6):
        try:
            q = urllib.request.Request('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': r}).encode(),
                {'Accept': 'application/sparql-results+json', 'User-Agent': 'open-data-import/1.0'})
            b = json.load(urllib.request.urlopen(q, timeout=70))['results']['bindings']
            l = [{k: v['value'].replace('http://www.wikidata.org/entity/', '') for k, v in x.items()} for x in b]
            json.dump(l, open(f, 'w'))
            return l
        except urllib.error.HTTPError as e: erreur = e; time.sleep(int(e.headers.get('Retry-After') or 5 * (i + 1)))
        except Exception as e: erreur = e; time.sleep(4 * (i + 1))
    raise erreur


def par_lots(gabarit, valeurs, taille, ecrire=lambda x: f'wd:{x}'):
    lots = [' '.join(map(ecrire, valeurs[i:i + taille])) for i in range(0, len(valeurs), taille)]
    with ThreadPoolExecutor(4) as ex:
        return [x for r in ex.map(lambda v: demander(gabarit.replace('§', v)), lots) for x in r]


# ── Lire un nom, une adresse ──
LETTRES = {'ø': 'o', 'ł': 'l', 'đ': 'd', 'ß': 'ss', 'œ': 'oe', 'æ': 'ae', 'ı': 'i', 'ð': 'd', 'þ': 'th'}
def plat(t):
    t = unicodedata.normalize('NFD', ''.join(LETTRES.get(c, c) for c in t.lower()))
    return ''.join(c for c in t if not unicodedata.combining(c))
mots = lambda t: re.findall(r'[a-z0-9]+', plat(t))
colle = lambda t: re.sub(r'[^a-z0-9]', '', plat(t))
VIDES = {'de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'et'}
cle = lambda nom: ' '.join(m for m in mots(nom) if m not in VIDES)
extraire = tldextract.TLDExtract(suffix_list_urls=(), include_psl_private_domains=True, cache_dir=None)

def domaine(url):
    try: u = urllib.parse.urlsplit(url.strip() if '//' in url else '//' + url.strip()); t = extraire((u.hostname or '').lower())
    except ValueError: return None, ''
    if not t.domain or not t.suffix or t.is_private: return None, ''
    d = f'{t.domain}.{t.suffix}'
    try: return (d if d.isascii() else d.encode('idna').decode()), u.path
    except UnicodeError: return None, ''

# Des mots que porte n'importe quel club : ils ne prouvent rien.
COMMUNS = set('''fc cf ac sc sk fk nk club clube football futbol futebol calcio fussball fussballclub sport sports sporting sportive sportif
association asociacion associacao associazione athletic atletico atletica deportivo esporte union de du la le les el los of the and et e und y
basket basketball handball volley volleyball volleybal hockey rugby team women femenino feminine feminines femminile frauen ladies men
national federation federacion federazione federacao league cricket baseball softball tennis cycling ice field swimming athletics federal
society societa societe sociedad sociedade real royal city united town racing ballclub soccer verein sportverein turnverein fotball fodbold
fotboll idrottsforening boldklub svaz zwiazek saison saint san santa academy nouveau new'''.split())

def porte_le_nom(d, noms):
    lab = colle(d.split('.')[0])
    for nom in noms:
        m = mots(nom)
        if not m: continue
        if any(x not in COMMUNS and ((len(x) >= 4 and x in lab) or (len(x) >= 6 and x[:5] in lab) or (len(x) == 3 and x in lab and len(lab) <= 12)) for x in m): return True
        if ''.join(m) == lab or (len(m) == 1 and 2 <= len(m[0]) <= 5 and m[0] in lab): return True
        for ini in (''.join(x[0] for x in m), ''.join(x[0] for x in m if x not in VIDES | {'of', 'the'})):
            if len(ini) >= 2 and (lab == ini or (len(ini) >= 3 and ini in lab)): return True
        p = 0  # débuts de mots collés : manutd
        for x in m:
            k = 0
            while p < len(lab) and k < len(x) and lab[p] == x[k]: p += 1; k += 1
        if p == len(lab) >= 4: return True
    return False


# ── Ce qu'on écarte ──
ECOLE = re.compile(r'(^|\.)(edu|ac|gov|gob|gouv|go|mil|k12|school|sch|bel|gg)(\.[a-z]{2})?$')
AUTRE_MAISON = re.compile(r'business|enterprise|compan|gaisha|conglomerate|corporation|manufactur|brewery|bank|brand|airline|airport|hotel|hospital|software'
    r'|universit|college$|school|educational|academic|faculty|city|town|municipal|commune|village|settlement|district|county|province|region$'
    r'|ministry|government|agency|police|army|military|charit|religio|church|trade union|political', re.I)
MAIS_SPORT = re.compile(r'sport|football|team|athletic|stadium|arena|venue', re.I)
# Le club possède sa société, ou c'est une section du grand club : c'est bien lui.
GARDER = set('''ajax.nl hsv.de gilvicentefc.pt aabsport.dk cruzados.cl vegalta.co.jp schweriner-sc.com gostanford.com tulsahurricane.com
chertanovo-football.ru fcb-basketball.de bc-zenit.com sd-crvenazvezda.net kkzcrvenazvezda.rs okcrvenazvezda.com rkcrvenazvezda.rs cskavolley.ru jsdpartizan.rs'''.split())
ECARTER = set('''evergrande.com ferrari.com lancia.it ktm.com redbull.com redbulls.com bianchi.com trekbikes.com audi.de panasonic.co.jp suntory.co.jp nojima.co.jp
pioneer.jp rakuten.com.tw denso.com hitachi.co.jp hitachiastemo.com asahibeer.co.jp mhi.com sanix.jp krka.si gorzow.pl vitebsk.by dnipro.ua
wellington.net.nz derby.se recoleta.cl preili.lv olympics.com homenmen.org okurayama-jump.jp toyota-shokki.co.jp habibbankltd.com teamusa.org oceaniasport.com'''.split())
MARQUE = re.compile(r'fc|fk|nk|sk|hc|bc|sc|cf|cd|sv|bk|vc|rc|kk|rk|club|foot|fut|fot|voetb|calcio|ball|volley|hand|rugby|hockey|basket|sport|united|athlet|atlet|cricket'
    r'|cycl|team|tennis|judo|fed|deport|dynamo|dinamo|spart|lokomot|olymp|soccer|racing')
ENSEIGNE = re.compile(r'univers|\buni\b|college|hochschul|\bschool|polytech|police|polic|army|armée|bank|gas\b|electric|power|pipeline|airline|petrol\b|steel\b', re.I)
CHEMIN = re.compile(r'^/?((index|home|default|inicio|accueil|start|main|web|site|portal|www|news|club|[a-z]{2}([-_][a-z]{2})?)([./?_-].{0,12})?)?/?$', re.I)
# Ces registres disent depuis quand un nom de domaine existe : un domaine
# racheté se voit au moment de donner le badge (codes-email). Ailleurs, on ne
# garde que des clubs assez connus pour ne pas avoir laissé filer le leur.
CONTROLABLE = re.compile(r'\.(com|net|org|info|biz|fr|uk|nl|pl|no|fi|cz|br|ar|ca|is|si|ua|in|id|sg|tv|cc|[a-z]{4,})$')


# Les noms que propose l'application, et ceux-là seulement.
SECTION = re.compile(r'\s*\((?!Oder\))[^()]*(f[ée]m|masc|wom|\bmen|ball?\b|ball |futsal|rugby|sport|hockey|football|club|team|équipe|athlét|tennis)[^()]*\)\s*$', re.I)
proposes = {}
for f in os.listdir(f'{ICI}/../../src/organisations'):
    for l in open(f'{ICI}/../../src/organisations/{f}', encoding='utf-8'):
        nom, _, genre = (l.rstrip('\n').split('|') + ['', ''])[:3]
        proposes.setdefault(cle(nom), (nom, genre, set()))[2].add(f[:-4])

ids = sorted(k for k, x in orgs.items() if x['liens'] >= 3)
tous = sorted(orgs, key=lambda k: -orgs[k]['liens'])
sites = par_lots('SELECT ?c ?w ?fin ?l WHERE { VALUES ?c { § } ?c p:P856 ?s. ?s ps:P856 ?w; wikibase:rank ?r. FILTER(?r != wikibase:DeprecatedRank) OPTIONAL { ?s pq:P582 ?fin } OPTIONAL { ?c wdt:P118 ?l } }', tous, 400)
# L'adresse de contact que publient certains clubs : parfois un autre domaine que leur site.
sites += [{'c': x['c'], 'w': '//' + x['m'].rsplit('@', 1)[1]} for x in demander('SELECT ?c ?m WHERE { ?c wdt:P968 ?m; wdt:P641 [] }') if x['c'] in orgs and '@' in x['m']]
avec = sorted({x['c'] for x in sites})
ligues = [l.split(' ', 1)[0] for l in open(f'{ICI}/ligues-pro.txt', encoding='utf-8')]
pros = {x['c'] for g in ('SELECT ?c WHERE { VALUES ?l { § } ?c p:P118 ?s. ?s ps:P118 ?l. FILTER NOT EXISTS { ?s pq:P582 [] } }',
    'SELECT DISTINCT ?c WHERE { VALUES ?l { § } ?s wdt:P3450 ?l; wdt:P1923 ?c. { ?s wdt:P580 ?d } UNION { ?s wdt:P585 ?d } FILTER(YEAR(?d) >= 2022) }') for x in par_lots(g, ligues, 40)}
finis = {x['c'] for x in par_lots('SELECT DISTINCT ?c WHERE { VALUES ?c { § } { ?c wdt:P576 [] } UNION { ?c wdt:P3999 [] } }', avec, 250)}
alias = collections.defaultdict(set)
for x in par_lots('SELECT ?c ?a WHERE { VALUES ?c { § } ?c rdfs:label|skos:altLabel|wdt:P1813|wdt:P1448 ?a. FILTER(lang(?a) IN ("fr","en","mul","es","de","it","pt")) }', avec, 250): alias[x['c']].add(x['a'])

usagers, candidats = collections.defaultdict(set), collections.defaultdict(dict)
for x in sites:
    d, chemin = domaine(x['w'])
    if not d: continue
    c = x['c']; usagers[d].add(c)
    if 'fin' in x or c in finis: continue
    nom = SECTION.sub('', re.sub(r'\s+', ' ', (orgs[c]['nom'] or '').replace('|', ' '))).strip()
    if cle(nom) in proposes and porte_le_nom(d, [nom, *alias[c]]):
        candidats[d][c] = (*proposes[cle(nom)], bool(CHEMIN.match(chemin)) or candidats[d].get(c, (0,) * 4)[3])

# À qui d'autre ce site sert-il ?
noms_dom = sorted(candidats)
urls = lambda d: ' '.join(f'<{p}://{w}{d}{s}>' for p in ('http', 'https') for w in ('', 'www.') for s in ('', '/'))
partages = [x for x in par_lots('SELECT ?x ?w ?t WHERE { VALUES ?w { § } ?x wdt:P856 ?w. OPTIONAL { ?x wdt:P31 ?t } }', noms_dom, 100, urls) if x['x'] not in orgs and 't' in x]
genres = {x['t']: x['l'] for x in par_lots('SELECT ?t ?l WHERE { VALUES ?t { § } ?t rdfs:label ?l FILTER(lang(?l)="en") }', sorted({x['t'] for x in partages}), 300)}
ailleurs = {domaine(x['w'])[0] for x in partages if AUTRE_MAISON.search(genres.get(x['t'], '')) and not MAIS_SPORT.search(genres.get(x['t'], ''))}

plus_connu = collections.Counter()
for x in orgs.values():
    k = cle(SECTION.sub('', x['nom'] or '')); plus_connu[k] = max(plus_connu[k], x['liens'])

RESERVE = re.compile(r'\b(B|C|II|III|2|Jong|Jeunes|Jugend|Juvenil|Castilla|Atl[eè]tic B|Academy|Youth|Reserves?|réserve|Primavera|U-?\d\d|Under-\d\d)\b(?!\.)', re.I)
rejets, refus, lignes = collections.Counter(), [], []
def motif(d, clubs):
    lab = colle(d.split('.')[0]); marque = MARQUE.search(lab)
    liens = max(orgs[c]['liens'] for c in clubs); sports = set().union(*(v[2] for v in clubs.values()))
    pays = {p for c in clubs for p in orgs[c]['pays']}
    if d in ECARTER: return 'écarté'
    if ECOLE.search(d) and not all(v[1] == 'f' for v in clubs.values()): return 'école, mairie'
    if d in ailleurs and d not in GARDER: return 'autre maison'
    if sports <= {'golf'}: return 'golf'
    if not marque and liens < 20 and any(ENSEIGNE.search(orgs[c]['nom']) for c in clubs): return 'enseigne'
    fede = all(v[1] == 'f' for v in clubs.values())
    if not marque and not fede and liens < 13 and sports <= {'cyclo', 'auto', 'moto', 'karting', 'voile'}: return 'nom de sponsor'
    # Cyclisme, Japon, Corée, Taïwan, Pakistan, Bangladesh : beaucoup d'équipes portent le nom d'une
    # entreprise, et parfois son adresse. Les plus connues ont la leur.
    if not marque and not fede and liens < 13 and pays & {'Q17', 'Q884', 'Q865', 'Q843', 'Q902'} and not ('foot' in sports and liens >= 8): return 'nom de sponsor'
    if not any(v[3] for v in clubs.values()) and not marque: return 'page chez un autre'
    if liens < 5 and not CONTROLABLE.search(d) and not clubs.keys() & pros: return 'peu connu'
    # Une ligue, un hébergeur : des clubs qui n'ont pas un mot en commun.
    if len(usagers[d]) >= 3 and not (fede and liens >= 12) and liens < 30:
        n = collections.Counter(m for c in usagers[d] for m in set(mots(' '.join([orgs[c]['nom'] or '', *alias[c]]))) - COMMUNS if len(m) > 1)
        if not n or n.most_common(1)[0][1] < 0.6 * len(usagers[d]): return 'partagé'

for d, clubs in candidats.items():
    clubs = {c: v for c, v in clubs.items() if d in GARDER or 3 * orgs[c]['liens'] >= plus_connu[cle(v[0])]}
    m = motif(d, clubs) if clubs else 'homonyme'
    if m: rejets[m] += 1; refus.append((max(orgs[c]['liens'] for c in candidats[d]), d, m, orgs[next(iter(candidats[d]))]['nom'])); continue
    # Le premier nom est celui qu'affichera le profil : jamais l'équipe réserve si le club y est.
    tri = sorted(clubs, key=lambda c: (bool(RESERVE.search(clubs[c][0])), -orgs[c]['liens'], orgs[c]['nom']))
    noms = list({cle(clubs[c][0]): clubs[c][0] for c in reversed(tri)}.values())[::-1]
    lignes.append((d, 'p' if clubs.keys() & pros else 'f' if clubs[tri[0]][1] == 'f' else '', noms, orgs[tri[0]]['liens'], sorted(set().union(*(v[2] for v in clubs.values())))))
# Les corrections faites à la main.
for l in open(f'{ICI}/clubs-pro.txt', encoding='utf-8'):
    if l.startswith('#') or not l.strip(): continue
    d, _, nom = l.strip().lstrip('-').partition(' ')
    i = next((i for i, x in enumerate(lignes) if x[0] == d), None)
    if i is not None: lignes[i] = (d, '' if l[0] == '-' else 'p', *lignes[i][2:])
    elif nom: lignes.append((d, 'p', [nom], 0, []))
# fcbarcelona.es est au même club que fcbarcelona.com.
nom_de = lambda l: {(l[0].split('.')[0], cle(n)) for n in l[2]}
dores = set().union(*(nom_de(l) for l in lignes if l[1] == 'p'))
lignes = [(l[0], 'p', *l[2:]) if l[1] == '' and nom_de(l) & dores else l for l in lignes]
lignes.sort()
with open(f'{ICI}/domaines-du-monde.txt', 'w', encoding='utf-8') as f:
    for d, g, noms, _, _ in lignes: f.write('|'.join([d, g, *noms]) + '\n')
json.dump(lignes, open(f'{DOSSIER}/domaines.json', 'w'), ensure_ascii=False)
json.dump(sorted(refus, reverse=True), open(f'{DOSSIER}/refus.json', 'w'), ensure_ascii=False)
print(len(lignes), 'domaines retenus ;', dict(collections.Counter(l[1] for l in lignes)), dict(rejets))
