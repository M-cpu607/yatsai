// Comprendre une recherche écrite comme on parle :
//   « un attaquant de moins de 18 ans à Bordeaux »
//     → poste Attaquant · jusqu'à 17 ans · Bordeaux
//
// Aucune IA distante, aucun appel réseau : des règles simples, donc un
// résultat immédiat et toujours le même. Ce qui n'est pas compris est rendu
// dans `reste`, pour que l'écran le dise au lieu de l'ignorer en silence.

import { SPORTS } from './sports.js'
import { LANGUE, tr } from './langue.js'
import { LEXIQUES } from './rechercheLangues.js'

// Les accents latins, et les signes arabes (hamza, voyelles) qu'on tape rarement.
export const sansAccents = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '')

// Le terme le plus long d'abord : « tennis de table » avant « tennis ».
const plat = (t) => sansAccents(t).replace(/[',،;.!?؟-]+/g, ' ').replace(/\s+/g, ' ').trim()
const parLongueur = (a, b) => b[0].length - a[0].length
const SPORTS_MOTS = SPORTS.flatMap(({ id, label, mots }) => [label, ...mots].map(t => [plat(t), id])).sort(parLongueur)

// Mots de tous les jours → débuts des libellés de poste du référentiel. Un mot
// large (« un milieu ») désigne plusieurs postes : on les prend tous.
const POSTES_MOTS = [
  ['Avant-centre', ['avant centre', 'numero 9'], ['avant-centre']],
  ['Attaquant', ['attaquant', 'attaquante', 'buteur', 'buteuse'], ['attaquant', 'avant-centre']],
  ['Gardien', ['gardien', 'gardienne', 'goal', 'portier'], ['gardien de but', 'gardien']],
  ['Ailier', ['ailier', 'ailiere'], ['ailier']],
  ['Latéral', ['lateral', 'laterale'], ['lateral']],
  ['Défenseur', ['defenseur', 'defenseuse', 'stoppeur'], ['defenseur']],
  ['Milieu', ['milieu'], ['milieu']],
  ['Meneur', ['meneur', 'meneuse'], ['meneur']],
  ['Pivot', ['pivot'], ['pivot']],
  ['Demi-centre', ['demi centre'], ['demi-centre']],
  ['Demi de mêlée', ['demi de melee'], ['demi de melee']],
  ["Demi d'ouverture", ['demi d ouverture', 'ouvreur'], ["demi d'ouverture"]],
  ['Pilier', ['pilier'], ['pilier']],
  ['Talonneur', ['talonneur', 'talonneuse'], ['talonneur']],
  ['Arrière', ['arriere'], ['arriere']],
  ['Libéro', ['libero'], ['libero']],
  ['Passeur', ['passeur', 'passeuse'], ['passeur']],
  ['Quarterback', ['quarterback'], ['quarterback']],
]
// Sans sport précisé, « un ailier » est d'abord un ailier de football.
const ORDRE_SPORTS = ['foot', 'basket', 'rugby', 'hand', 'volley']

// Du plus précis au plus large : « semi-pro » contient « pro ». Un niveau
// demandé se lit « à partir de » : qui cherche un gardien en Régional veut
// bien d'un gardien en National.
const SITUATIONS_MOTS = [
  ['centreFormation', ['en centre de formation', 'centre de formation', 'centre formation', 'jeune pro', 'jeunes pros', 'espoir', 'espoirs'], 'En centre de formation'],
  ['sansClub', ['sans club', 'libre de tout club'], 'Sans club'],
]
const NIVEAUX_MOTS = [
  ['national', ['semi pro', 'semipro', 'championnat de france', 'national 1', 'national 2', 'national 3', 'n1', 'n2', 'n3', 'national', 'nationale'], 'National et plus'],
  ['pro', ['professionnel', 'professionnelle', 'pro'], 'Pro'],
  ['regional', ['regional 1', 'regional 2', 'regional 3', 'r1', 'r2', 'r3', 'regional', 'regionale'], 'Régional et plus'],
  ['departemental', ['departemental', 'departementale', 'district'], 'Départemental et plus'],
]

const MOTS_VIDES = new Set(('je j un une des du de d le la les l au aux a en et ou pour avec sans qui que quoi dans sur vers pres '
  + 'cherche cherchons recherche recherchons trouve trouver veux voudrais besoin nous on mon ton son il elle est ans an age agee ages '
  + 'joueur joueuse joueurs joueuses sportif sportive athlete athletes profil profils talent talents jeune jeunes sport poste niveau '
  + 'homme hommes femme femmes garcon garcons fille filles masculin feminin feminine region ville cote plus moins minimum championnat ou').split(' '))

// Ce que le français écrit en toutes lettres plus haut, sous la même forme que
// les autres langues (rechercheLangues.js).
const FEMMES = 'femme femmes fille filles joueuse joueuses sportive feminin feminine attaquante gardienne defenseuse ailiere buteuse meneuse footballeuse basketteuse handballeuse volleyeuse rugbywoman tenniswoman'.split(' ')
const FR = {
  ages: [/ (?:entre |de )?(\d{1,2})(?: ans)? (?:a|et) (\d{1,2}) ans /, / (?:moins de (\d{1,2}) ans|u ?(\d{1,2})) /, / plus de (\d{1,2}) ans /, / (?:de )?(\d{1,2}) ans /],
  sports: SPORTS_MOTS, postes: POSTES_MOTS, situations: SITUATIONS_MOTS, niveaux: NIVEAUX_MOTS,
  femmes: FEMMES, hommes: ['homme', 'hommes', 'garcon', 'garcons', 'masculin'],
  lieu: ['a', 'vers'], lieuMaj: ['de', 'du', 'sur', 'au', 'chez'], vides: MOTS_VIDES,
}
function lexique(langue) {
  const x = LEXIQUES[langue]
  if (!x) return FR
  const plats = (l) => (l || []).map(plat).sort((a, b) => b.length - a.length)
  const femmes = plats(x.femmes), hommes = plats(x.hommes)
  // « female », déjà lu comme un genre, n'est pas un mot incompris. Un poste
  // au féminin (« portera »), si.
  const nomsDePoste = new Set(Object.values(x.postes).flat().map(plat))
  return {
    ages: x.ages, lieu: x.lieu, lieuMaj: x.lieuMaj, femmes, hommes,
    vides: new Set([...x.vides.split(' ').map(plat), ...[...femmes, ...hommes].filter((t) => !nomsDePoste.has(t))]),
    sports: SPORTS.flatMap(({ id, label }) => [label, ...(x.sports[id] || [])].map(t => [plat(t), id])).sort(parLongueur),
    postes: POSTES_MOTS.filter(([nom]) => x.postes[nom]).map(([nom, , debuts]) => [nom, plats(x.postes[nom]), debuts]),
    situations: SITUATIONS_MOTS.map(([cle, , nom]) => [cle, plats(x[cle]), nom]),
    niveaux: NIVEAUX_MOTS.map(([id, , nom]) => [id, plats(x.niveaux[id]), nom]),
  }
}

export function comprendreRecherche(phrase, { postesParSport = {}, langue = LANGUE } = {}) {
  const L = lexique(langue)
  const brut = (phrase || '').replace(/[’`]/g, "'").trim()
  // Même longueur que `brut` lettre à lettre une fois composé : on garde les
  // mots d'origine pour rendre « Bordeaux » avec sa majuscule.
  const mots = brut.split(/[\s,،;.!?؟]+/).filter(Boolean)
  let q = ` ${plat(brut)} `
  const filtres = {}
  const compris = []
  const prendre = (terme) => {
    const cle = ` ${terme} `
    if (!q.includes(cle)) return false
    q = q.replace(cle, ' ')
    return true
  }

  // Âge
  let m
  const [entre, moins, plus, exact] = L.ages
  if ((m = q.match(entre))) {
    filtres.ageMin = Math.min(+m[1], +m[2]); filtres.ageMax = Math.max(+m[1], +m[2])
  } else if ((m = q.match(moins))) {
    filtres.ageMin = 10; filtres.ageMax = +(m[1] ?? m[2]) - 1
  } else if ((m = q.match(plus))) {
    filtres.ageMin = +m[1] + 1; filtres.ageMax = 100
  } else if ((m = q.match(exact))) {
    filtres.ageMin = +m[1]; filtres.ageMax = +m[1]
  }
  if (m) {
    q = q.replace(m[0], ' ')
    compris.push(filtres.ageMin === filtres.ageMax ? tr('{0} ans', filtres.ageMin)
      : filtres.ageMin <= 10 ? tr("Jusqu'à {0} ans", filtres.ageMax)
        : filtres.ageMax >= 100 ? tr('Dès {0} ans', filtres.ageMin)
          : tr('{0} à {1} ans', filtres.ageMin, filtres.ageMax))
  }

  // Sport
  filtres.sport = L.sports.find(([terme]) => prendre(terme))?.[1]
  if (!filtres.sport) delete filtres.sport

  // Niveau
  // Les situations se lisent avant (« jeune pro » contient « pro ») mais se
  // redisent après le niveau.
  const situations = []
  for (const [cle, termes, nom] of L.situations) {
    if (termes.some(prendre)) { filtres[cle] = true; situations.push(tr(nom)) }
  }
  for (const [id, termes, nom] of L.niveaux) {
    if (termes.some(prendre)) { filtres.niveauMin = id; compris.push(tr(nom)); break }
  }
  compris.push(...situations)

  // Genre
  const tout = ` ${plat(brut)} `
  const contient = (l) => l.some(t => tout.includes(` ${t} `))
  if (contient(L.femmes)) { filtres.gender = 'F'; compris.push(tr('Femmes')) }
  else if (contient(L.hommes)) { filtres.gender = 'M'; compris.push(tr('Hommes')) }

  // Poste : dans le sport demandé, sinon dans le premier sport qui l'a.
  const sports = filtres.sport ? [filtres.sport]
    : [...ORDRE_SPORTS, ...Object.keys(postesParSport).filter(x => !ORDRE_SPORTS.includes(x))]
  for (const [nom, termes, debuts] of L.postes) {
    if (!termes.some(t => q.includes(` ${t} `))) continue
    // On reconnaît le poste à son nom d'origine, on précise avec celui affiché.
    const origine = (o) => sansAccents(o.origine ?? o.label), affiche = (o) => plat(o.label)
    let sp, postes = []
    for (sp of sports) {
      postes = (postesParSport[sp] || []).filter(o => debuts.some(d => origine(o).startsWith(d)))
      if (postes.length) break
    }
    if (!postes.length) continue
    termes.forEach(prendre)
    // « gauche », « défensif », « fort »… : le mot qui précise le poste.
    for (const w of q.trim().split(' ')) {
      if (w.length < 4) continue
      const racine = w.replace(/e$/, '')
      const precis = postes.filter(o => affiche(o).split(' ').some(x => x.replace(/e$/, '') === racine))
      if (precis.length && precis.length < postes.length) { postes = precis; prendre(w) }
    }
    filtres.sport = sp
    filtres.positionIds = postes.map(o => o.id)
    compris.unshift(postes.length === 1 ? postes[0].label : tr(nom))
    break
  }

  // Ville : le nom qui suit « à », « de », « vers », « près de »… s'il n'a
  // pas déjà servi. On reprend les mots d'origine, avec leurs majuscules.
  const plats = mots.map(x => sansAccents(x).replace(/^[dl]'/, ''))
  const restant = (w) => q.includes(` ${w.replace(/-/g, ' ')} `)
  for (let i = 1; i < mots.length && !filtres.city; i++) {
    const avant = plats[i - 1], w = plats[i]
    const annonce = L.lieu.includes(avant)
    if (!annonce && !L.lieuMaj.includes(avant) && !(i > 1 && L.lieu.includes(plats[i - 2]) && L.vides.has(avant))) continue
    if (w.length < 3 || /\d/.test(w) || L.vides.has(w) || !restant(w)) continue
    // « à » introduit un lieu ; « de » seulement devant une majuscule.
    if (!annonce && !/^\p{Lu}/u.test(mots[i].replace(/^[dl]'/i, ''))) continue
    let fin = i
    while (fin + 1 < mots.length && /^\p{Lu}/u.test(mots[fin + 1]) && restant(plats[fin + 1])) fin++
    const ville = mots.slice(i, fin + 1).join(' ').replace(/^[dl]'/i, '')
    filtres.city = ville.charAt(0).toUpperCase() + ville.slice(1)
    for (let k = i; k <= fin; k++) prendre(plats[k].replace(/-/g, ' '))
    compris.push(filtres.city)
  }

  const reste = q.trim().split(' ').filter(w => w && !L.vides.has(w)).join(' ')
  const aCompris = Object.keys(filtres).length > 0
  return { filtres, compris, reste: aCompris ? reste : '', aCompris }
}
