// Comprendre une recherche écrite comme on parle :
//   « un attaquant de moins de 18 ans à Bordeaux »
//     → poste Attaquant · jusqu'à 17 ans · Bordeaux
//
// Aucune IA distante, aucun appel réseau : des règles simples, donc un
// résultat immédiat et toujours le même. Ce qui n'est pas compris est rendu
// dans `reste`, pour que l'écran le dise au lieu de l'ignorer en silence.

export const sansAccents = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const SPORTS_MOTS = {
  'football-us': ['football americain', 'foot americain', 'foot us', 'nfl'],
  foot: ['football', 'foot', 'footballeur', 'footballeuse', 'soccer'],
  basket: ['basketball', 'basket', 'basketteur', 'basketteuse'],
  rugby: ['rugby', 'rugbyman', 'rugbywoman'],
  hand: ['handball', 'hand', 'handballeur', 'handballeuse'],
  volley: ['volleyball', 'volley', 'volleyeur', 'volleyeuse'],
  tennis: ['tennis', 'tennisman', 'tenniswoman'],
  baseball: ['baseball'],
  cyclo: ['cyclisme', 'cycliste', 'velo', 'bmx', 'vtt'],
  kite: ['kitesurf', 'kite'],
  surf: ['surf', 'surfeur', 'surfeuse'],
  skate: ['skateboard', 'skate', 'skateur', 'skateuse'],
  snow: ['snowboard', 'snow', 'snowboardeur', 'snowboardeuse'],
  ski: ['ski', 'skieur', 'skieuse'],
  ultimate: ['ultimate', 'frisbee'],
}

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

// Du plus précis au plus large : « semi-pro » contient « pro ».
const NIVEAUX_MOTS = [
  [['semi pro', 'semipro'], ['senior_semi_pro'], 'Semi-pro'],
  [['jeune pro', 'jeunes pros', 'young pro', 'espoir', 'espoirs'], ['young_pro'], 'Jeune pro'],
  [['sans club', 'libre de tout club'], ['no_club'], 'Sans club'],
  [['professionnel', 'professionnelle', 'pro'], ['senior_pro', 'young_pro'], 'Pro'],
  [['amateur', 'amateurs', 'amatrice'], ['amateur', 'senior_amateur'], 'Amateur'],
]

const MOTS_VIDES = new Set(('je j un une des du de d le la les l au aux a en et ou pour avec sans qui que quoi dans sur vers pres '
  + 'cherche cherchons recherche recherchons trouve trouver veux voudrais besoin nous on mon ton son il elle est ans an age agee ages '
  + 'joueur joueuse joueurs joueuses sportif sportive athlete athletes profil profils talent talents jeune jeunes sport poste niveau '
  + 'homme hommes femme femmes garcon garcons fille filles masculin feminin feminine region ville cote').split(' '))

export function comprendreRecherche(phrase, { postesParSport = {} } = {}) {
  const brut = (phrase || '').replace(/[’`]/g, "'").trim()
  // Même longueur que `brut` lettre à lettre une fois composé : on garde les
  // mots d'origine pour rendre « Bordeaux » avec sa majuscule.
  const mots = brut.split(/[\s,;.!?]+/).filter(Boolean)
  let q = ' ' + sansAccents(brut).replace(/[',;.!?-]+/g, ' ').replace(/\s+/g, ' ') + ' '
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
  if ((m = q.match(/ (?:entre |de )?(\d{1,2})(?: ans)? (?:a|et) (\d{1,2}) ans /))) {
    filtres.ageMin = Math.min(+m[1], +m[2]); filtres.ageMax = Math.max(+m[1], +m[2])
  } else if ((m = q.match(/ moins de (\d{1,2}) ans /)) || (m = q.match(/ u ?(\d{1,2}) /))) {
    filtres.ageMin = 10; filtres.ageMax = +m[1] - 1
  } else if ((m = q.match(/ plus de (\d{1,2}) ans /))) {
    filtres.ageMin = +m[1] + 1; filtres.ageMax = 100
  } else if ((m = q.match(/ (?:de )?(\d{1,2}) ans /))) {
    filtres.ageMin = +m[1]; filtres.ageMax = +m[1]
  }
  if (m) {
    q = q.replace(m[0], ' ')
    compris.push(filtres.ageMin === filtres.ageMax ? `${filtres.ageMin} ans`
      : filtres.ageMin <= 10 ? `Jusqu'à ${filtres.ageMax} ans`
        : filtres.ageMax >= 100 ? `Dès ${filtres.ageMin} ans`
          : `${filtres.ageMin} à ${filtres.ageMax} ans`)
  }

  // Sport
  for (const [id, termes] of Object.entries(SPORTS_MOTS)) {
    const t = termes.find(prendre)
    if (t) { filtres.sport = id; break }
  }

  // Niveau
  for (const [termes, ids, nom] of NIVEAUX_MOTS) {
    if (termes.some(prendre)) { filtres.levels = ids; compris.push(nom); break }
  }

  // Genre
  const F = / (femme|femmes|fille|filles|joueuse|joueuses|sportive|feminin|feminine|attaquante|gardienne|defenseuse|ailiere|buteuse|meneuse|footballeuse|basketteuse|handballeuse|volleyeuse|rugbywoman|tenniswoman) /
  const H = / (homme|hommes|garcon|garcons|masculin) /
  const tout = ' ' + sansAccents(brut).replace(/[',;.!?-]+/g, ' ') + ' '
  if (F.test(tout)) { filtres.gender = 'F'; compris.push('Femmes') }
  else if (H.test(tout)) { filtres.gender = 'M'; compris.push('Hommes') }

  // Poste : dans le sport demandé, sinon dans le premier sport qui l'a.
  const sports = filtres.sport ? [filtres.sport]
    : [...ORDRE_SPORTS, ...Object.keys(postesParSport).filter(x => !ORDRE_SPORTS.includes(x))]
  for (const [nom, termes, debuts] of POSTES_MOTS) {
    if (!termes.some(t => q.includes(` ${t} `))) continue
    const plat = (o) => sansAccents(o.label)
    let sp, postes = []
    for (sp of sports) {
      postes = (postesParSport[sp] || []).filter(o => debuts.some(d => plat(o).startsWith(d)))
      if (postes.length) break
    }
    if (!postes.length) continue
    termes.forEach(prendre)
    // « gauche », « défensif », « fort »… : le mot qui précise le poste.
    for (const w of q.trim().split(' ')) {
      if (w.length < 4) continue
      const racine = w.replace(/e$/, '')
      const precis = postes.filter(o => plat(o).split(' ').some(x => x.replace(/e$/, '') === racine))
      if (precis.length && precis.length < postes.length) { postes = precis; prendre(w) }
    }
    filtres.sport = sp
    filtres.positionIds = postes.map(o => o.id)
    compris.unshift(postes.length === 1 ? postes[0].label : nom)
    break
  }

  // Ville : le nom qui suit « à », « de », « vers », « près de »… s'il n'a
  // pas déjà servi. On reprend les mots d'origine, avec leurs majuscules.
  const plats = mots.map(x => sansAccents(x).replace(/^[dl]'/, ''))
  const restant = (w) => q.includes(` ${w.replace(/-/g, ' ')} `)
  for (let i = 1; i < mots.length && !filtres.city; i++) {
    const avant = plats[i - 1], w = plats[i]
    if (!['a', 'de', 'du', 'vers', 'sur', 'au', 'chez'].includes(avant)) continue
    if (w.length < 3 || /\d/.test(w) || MOTS_VIDES.has(w) || !restant(w)) continue
    // « à » introduit un lieu ; « de » seulement devant une majuscule.
    if (avant !== 'a' && avant !== 'vers' && !/^\p{Lu}/u.test(mots[i].replace(/^[dl]'/i, ''))) continue
    let fin = i
    while (fin + 1 < mots.length && /^\p{Lu}/u.test(mots[fin + 1]) && restant(plats[fin + 1])) fin++
    const ville = mots.slice(i, fin + 1).join(' ').replace(/^[dl]'/i, '')
    filtres.city = ville.charAt(0).toUpperCase() + ville.slice(1)
    for (let k = i; k <= fin; k++) prendre(plats[k].replace(/-/g, ' '))
    compris.push(filtres.city)
  }

  const reste = q.trim().split(' ').filter(w => w && !MOTS_VIDES.has(w)).join(' ')
  const aCompris = Object.keys(filtres).length > 0
  return { filtres, compris, reste: aCompris ? reste : '', aCompris }
}
